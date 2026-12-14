const GPT_OSS_120B = '@cf/openai/gpt-oss-120b';
const GEMMA_4_26B = '@cf/google/gemma-4-26b-a4b-it';
const QWEN_38_27B = '@cf/qwen/qwen3.8-27b';

const ALLOWED_ORIGINS = new Set([
  'https://learnwithkk.pages.dev',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:8788',
]);

const MAX_SYSTEM_CHARS = 6500;
const MAX_PROMPT_CHARS = 16000;
const MAX_IMAGE_CHARS = 3_500_000;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQ = 25;
const ipBuckets = new Map();

function isAllowedOrigin(origin) {
  if (!origin) return true;
  if (ALLOWED_ORIGINS.has(origin)) return true;
  try {
    const url = new URL(origin);
    return url.protocol === 'https:' && url.hostname.endsWith('.learnwithkk.pages.dev');
  } catch {
    return false;
  }
}

function corsHeadersFor(request) {
  const origin = request?.headers?.get('Origin') || '';
  const allowOrigin = origin && isAllowedOrigin(origin) ? origin : 'https://learnwithkk.pages.dev';
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin',
  };
}

function checkRateLimit(request) {
  const ip =
    request?.headers?.get('CF-Connecting-IP') ||
    request?.headers?.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
    'unknown';
  const now = Date.now();
  const entry = ipBuckets.get(ip);
  if (!entry || now - entry.windowStart >= RATE_LIMIT_WINDOW_MS) {
    if (ipBuckets.size > 500) ipBuckets.clear();
    ipBuckets.set(ip, { windowStart: now, count: 1 });
    return true;
  }
  if (entry.count >= RATE_LIMIT_MAX_REQ) {
    return false;
  }
  entry.count += 1;
  return true;
}

function jsonResponse(data, status = 200, request = null) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      ...corsHeadersFor(request),
    },
  });
}

function cleanModelText(raw) {
  return String(raw || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/<thought>[\s\S]*?<\/thought>/gi, '')
    .trim();
}

function extractWorkersAiText(result) {
  if (!result) return '';
  if (typeof result === 'string') return cleanModelText(result);
  if (typeof result.response === 'string' && result.response.trim()) {
    return cleanModelText(result.response);
  }
  if (typeof result.output_text === 'string' && result.output_text.trim()) {
    return cleanModelText(result.output_text);
  }

  // OpenAI Responses API style (returned by gpt-oss-120b in some Workers AI runtimes)
  if (Array.isArray(result.output)) {
    const messageItem =
      result.output.find((item) => item?.type === 'message' && Array.isArray(item?.content)) ||
      result.output.find((item) => Array.isArray(item?.content));
    if (messageItem) {
      const joined = messageItem.content
        .map((part) => {
          if (typeof part === 'string') return part;
          if (part?.type === 'output_text' || part?.type === 'text') return part?.text || '';
          return part?.text || '';
        })
        .join('')
        .trim();
      if (joined) return cleanModelText(joined);
    }
  }

  // OpenAI Chat Completions style
  const choice = Array.isArray(result.choices) ? result.choices[0] : null;
  const msg = choice?.message;
  if (msg) {
    if (typeof msg.content === 'string' && msg.content.trim()) {
      return cleanModelText(msg.content);
    }
    if (Array.isArray(msg.content)) {
      const joined = msg.content
        .map((part) => (typeof part === 'string' ? part : part?.text || ''))
        .join('')
        .trim();
      if (joined) return cleanModelText(joined);
    }
    if (typeof msg.reasoning_content === 'string' && msg.reasoning_content.trim()) {
      return cleanModelText(msg.reasoning_content);
    }
    if (typeof msg.reasoning === 'string' && msg.reasoning.trim()) {
      return cleanModelText(msg.reasoning);
    }
  }
  return '';
}

async function runWorkersAiModel(
  env,
  modelId,
  modelLabel,
  { systemPrompt, userPrompt, imageDataUrl, maxTokens }
) {
  const clampedTokens = Math.min(Math.max(Number(maxTokens) || 2200, 400), 3800);
  let payload;

  if (modelId === GPT_OSS_120B) {
    payload = {
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      max_tokens: clampedTokens,
      temperature: 0.4,
    };
  } else {
    const userContent = imageDataUrl
      ? [
          { type: 'text', text: userPrompt },
          { type: 'image_url', image_url: { url: imageDataUrl } },
        ]
      : userPrompt;

    const messages = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userContent },
    ];

    payload =
      modelId === QWEN_38_27B
        ? {
            messages,
            max_completion_tokens: clampedTokens,
            temperature: 0.35,
            reasoning_effort: 'low',
            chat_template_kwargs: {
              enable_thinking: false,
            },
          }
        : {
            messages,
            max_completion_tokens: clampedTokens,
            temperature: 0.38,
            chat_template_kwargs: {
              enable_thinking: false,
            },
          };
  }

  const result = await env.AI.run(modelId, payload);
  const text = extractWorkersAiText(result);
  if (!text) {
    throw new Error(`${modelId} returned an empty response.`);
  }

  return {
    text,
    provider: 'cloudflare-workers-ai',
    model: modelId,
    modelLabel,
  };
}

async function runOptionalGeminiFallback(env, { systemPrompt, userPrompt, imageDataUrl, maxTokens }) {
  const apiKey = env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const model = env.GEMINI_MODEL || 'gemini-3.1-flash-lite';
  const parts = [{ text: userPrompt }];
  if (imageDataUrl && imageDataUrl.startsWith('data:')) {
    const match = imageDataUrl.match(/^data:([^;]+);base64,(.+)$/);
    if (match) {
      parts.unshift({
        inline_data: {
          mime_type: match[1],
          data: match[2],
        },
      });
    }
  }

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts }],
        generationConfig: {
          temperature: 0.38,
          maxOutputTokens: Math.min(Math.max(Number(maxTokens) || 2200, 400), 4000),
        },
      }),
    }
  );

  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`Gemini API failed (${res.status}): ${detail.slice(0, 180)}`);
  }

  const data = await res.json();
  const text = cleanModelText(
    data?.candidates?.[0]?.content?.parts?.map((p) => p?.text || '').join('') || ''
  );
  if (!text) throw new Error('Gemini API returned an empty response.');

  return {
    text,
    provider: 'gemini-api',
    model,
    modelLabel: `${model} (Cloud API)`,
  };
}

function selectModelChain(taskType, hasImage) {
  if (hasImage) {
    return [
      { id: GEMMA_4_26B, label: 'Gemma 4 26B Vision (Cloudflare Edge)' },
      { id: QWEN_38_27B, label: 'Qwen 3.8 27B Vision (Cloudflare Edge)' },
    ];
  }
  if (taskType === 'fun') {
    return [
      { id: GEMMA_4_26B, label: 'Gemma 4 26B (Cloudflare Edge)' },
      { id: GPT_OSS_120B, label: 'GPT-OSS 120B (Cloudflare Edge)' },
      { id: QWEN_38_27B, label: 'Qwen 3.8 27B (Cloudflare Edge)' },
    ];
  }
  // Office, Lesson, Homework (text), General -> 120B flagship first (4.2x cheaper than Qwen 3.8 27B!), then Gemma 4 (10.7x cheaper!)
  return [
    { id: GPT_OSS_120B, label: 'GPT-OSS 120B (Cloudflare Edge)' },
    { id: GEMMA_4_26B, label: 'Gemma 4 26B (Cloudflare Edge)' },
    { id: QWEN_38_27B, label: 'Qwen 3.8 27B (Cloudflare Edge)' },
  ];
}

export async function onRequestOptions(context) {
  const { request } = context;
  const origin = request.headers.get('Origin') || '';
  if (origin && !isAllowedOrigin(origin)) {
    return new Response(null, { status: 403 });
  }
  return new Response(null, { status: 204, headers: corsHeadersFor(request) });
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const hasWorkersAi = Boolean(env && env.AI);
  const hasGemini = Boolean(env && env.GEMINI_API_KEY);
  return jsonResponse(
    {
      ok: hasWorkersAi || hasGemini,
      provider: hasWorkersAi ? 'cloudflare-workers-ai' : hasGemini ? 'gemini-api' : 'none',
      model: hasWorkersAi
        ? GPT_OSS_120B
        : hasGemini
        ? env.GEMINI_MODEL || 'gemini-3.1-flash-lite'
        : null,
      modelLabel: hasWorkersAi
        ? 'GPT-OSS 120B · Gemma 4 26B (Cloudflare Edge)'
        : hasGemini
        ? `${env.GEMINI_MODEL || 'gemini-3.1-flash-lite'} (Cloud API)`
        : 'Unbound',
    },
    200,
    request
  );
}

export async function onRequestPost(context) {
  const { request, env } = context;

  const origin = request.headers.get('Origin') || '';
  if (origin && !isAllowedOrigin(origin)) {
    return jsonResponse({ error: 'Origin not allowed.' }, 403, request);
  }

  if (!checkRateLimit(request)) {
    return jsonResponse(
      { error: 'Too many requests. Please wait a minute and try again.', fallbackSuggested: true },
      429,
      request
    );
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400, request);
  }

  const systemPrompt =
    typeof body?.systemPrompt === 'string' ? body.systemPrompt.trim().slice(0, MAX_SYSTEM_CHARS) : '';
  const userPrompt =
    typeof body?.userPrompt === 'string' ? body.userPrompt.trim().slice(0, MAX_PROMPT_CHARS) : '';
  const rawImage =
    typeof body?.imageDataUrl === 'string' && body.imageDataUrl.startsWith('data:image/')
      ? body.imageDataUrl
      : undefined;
  if (rawImage && rawImage.length > MAX_IMAGE_CHARS) {
    return jsonResponse(
      { error: 'Image is too large. Please upload a smaller image (under 2.5 MB).' },
      413,
      request
    );
  }
  const imageDataUrl = rawImage;
  const maxTokens = body?.maxTokens || 2400;
  const taskType = typeof body?.taskType === 'string' ? body.taskType : 'general';

  if (!userPrompt && !imageDataUrl) {
    return jsonResponse({ error: 'Prompt or image is required.' }, 400, request);
  }

  const errors = [];

  if (env && env.AI) {
    const reqArgs = {
      systemPrompt: systemPrompt || 'You are a helpful assistant.',
      userPrompt: userPrompt || 'Analyze this image.',
      imageDataUrl,
      maxTokens,
    };

    const chain = selectModelChain(taskType, Boolean(imageDataUrl));
    for (const candidate of chain) {
      try {
        const output = await runWorkersAiModel(env, candidate.id, candidate.label, reqArgs);
        return jsonResponse(output, 200, request);
      } catch (err) {
        errors.push(`${candidate.label}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
  } else {
    errors.push('Workers AI binding (AI) is not attached in this environment.');
  }

  if (env && env.GEMINI_API_KEY) {
    try {
      const output = await runOptionalGeminiFallback(env, {
        systemPrompt: systemPrompt || 'You are a helpful assistant.',
        userPrompt: userPrompt || 'Analyze this image.',
        imageDataUrl,
        maxTokens,
      });
      if (output) return jsonResponse(output, 200, request);
    } catch (err) {
      errors.push(`Gemini: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  return jsonResponse(
    {
      error: errors.join(' | ') || 'Cloud AI backend is not configured.',
      fallbackSuggested: true,
    },
    503,
    request
  );
}

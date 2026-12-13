const PRIMARY_MODEL = '@cf/qwen/qwen3.8-27b';
const SECONDARY_MODEL = '@cf/google/gemma-4-26b-a4b-it';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...CORS_HEADERS,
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

async function runWorkersAiModel(env, modelId, modelLabel, { systemPrompt, userPrompt, imageDataUrl, maxTokens }) {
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

  const clampedTokens = Math.min(Math.max(Number(maxTokens) || 1400, 320), 2200);
  const payload =
    modelId === PRIMARY_MODEL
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
          temperature: 0.35,
          chat_template_kwargs: {
            enable_thinking: false,
          },
        };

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
          temperature: 0.35,
          maxOutputTokens: Math.min(Math.max(Number(maxTokens) || 1600, 320), 3200),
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

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function onRequestGet(context) {
  const { env } = context;
  const hasWorkersAi = Boolean(env && env.AI);
  const hasGemini = Boolean(env && env.GEMINI_API_KEY);
  return jsonResponse({
    ok: hasWorkersAi || hasGemini,
    provider: hasWorkersAi ? 'cloudflare-workers-ai' : hasGemini ? 'gemini-api' : 'none',
    model: hasWorkersAi ? PRIMARY_MODEL : hasGemini ? env.GEMINI_MODEL || 'gemini-3.1-flash-lite' : null,
    modelLabel: hasWorkersAi
      ? 'Qwen 3.8 27B (Cloudflare Edge)'
      : hasGemini
      ? `${env.GEMINI_MODEL || 'gemini-3.1-flash-lite'} (Cloud API)`
      : 'Unbound',
  });
}

export async function onRequestPost(context) {
  const { request, env } = context;

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const systemPrompt = typeof body?.systemPrompt === 'string' ? body.systemPrompt.trim() : '';
  const userPrompt = typeof body?.userPrompt === 'string' ? body.userPrompt.trim() : '';
  const imageDataUrl =
    typeof body?.imageDataUrl === 'string' && body.imageDataUrl.startsWith('data:image/')
      ? body.imageDataUrl
      : undefined;
  const maxTokens = body?.maxTokens || 1800;

  if (!userPrompt && !imageDataUrl) {
    return jsonResponse({ error: 'Prompt or image is required.' }, 400);
  }

  const errors = [];

  if (env && env.AI) {
    const reqArgs = {
      systemPrompt: systemPrompt || 'You are a helpful assistant.',
      userPrompt: userPrompt || 'Analyze this image.',
      imageDataUrl,
      maxTokens,
    };

    try {
      const output = await runWorkersAiModel(
        env,
        PRIMARY_MODEL,
        'Qwen 3.8 27B (Cloudflare Edge)',
        reqArgs
      );
      return jsonResponse(output, 200);
    } catch (err) {
      errors.push(`Qwen 3.8 27B: ${err instanceof Error ? err.message : String(err)}`);
    }

    try {
      const fallbackOutput = await runWorkersAiModel(
        env,
        SECONDARY_MODEL,
        'Gemma 4 26B (Cloudflare Edge)',
        reqArgs
      );
      return jsonResponse(fallbackOutput, 200);
    } catch (err) {
      errors.push(`Gemma 4 26B: ${err instanceof Error ? err.message : String(err)}`);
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
      if (output) return jsonResponse(output, 200);
    } catch (err) {
      errors.push(`Gemini: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  return jsonResponse(
    {
      error: errors.join(' | ') || 'Cloud AI backend is not configured.',
      fallbackSuggested: true,
    },
    503
  );
}

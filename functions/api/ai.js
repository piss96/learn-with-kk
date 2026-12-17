import {
  checkRateLimit,
  enforcePostSecurity,
  handleOptionsPreflight,
  issueClientToken,
  jsonResponse,
  parseBoundedJsonBody,
  sanitizePromptText,
  validateSafeImageDataUrl,
  verifyClientTokenIfConfigured,
} from '../_shared/security.js';

// Frontier 552B–594B Multimodal MoE models (auto-used on Workers Paid / AI Gateway credits,
// with automatic zero-delay cooldown skip if account is on Workers Free tier).
const DEEPSEEK_V41_FLASH = '@cf/deepseek-ai/deepseek-v4.1-flash-1214';
const INKLING_2_SMALL = '@cf/thinkingmachines/inkling-2-small';

// Strongest Free-Tier-Eligible models on Cloudflare Workers AI
const QWEN_38_27B = '@cf/qwen/qwen3.8-27b';
const GPT_OSS_120B = '@cf/openai/gpt-oss-120b';
const GEMMA_4_26B = '@cf/google/gemma-4-26b-a4b-it';
const LLAMA_4_SCOUT = '@cf/meta/llama-4-scout-17b-16e-instruct';

const PAID_TIER_MODELS = new Set([DEEPSEEK_V41_FLASH, INKLING_2_SMALL]);
const PAID_COOLDOWN_MS = 10 * 60 * 1000;
let paidModelsBlockedUntil = 0;

const MAX_SYSTEM_CHARS = 8500;
const MAX_PROMPT_CHARS = 18000;
const MAX_IMAGE_CHARS = 3_500_000;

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

function isPaidPlanError(errMsg) {
  return /paid|billing|payment|credit|402|403|not available.*free|upgrade/i.test(String(errMsg || ''));
}

async function runWorkersAiModel(
  env,
  modelId,
  modelLabel,
  { systemPrompt, userPrompt, imageDataUrl, maxTokens, taskType }
) {
  const clampedTokens = Math.min(Math.max(Number(maxTokens) || 2600, 400), 4600);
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

  let payload;
  if (modelId === DEEPSEEK_V41_FLASH || modelId === INKLING_2_SMALL) {
    payload = {
      messages,
      max_completion_tokens: clampedTokens,
      temperature: taskType === 'office' || taskType === 'poster' ? 0.42 : 0.32,
      reasoning_effort: taskType === 'homework' ? 'high' : 'low',
    };
  } else if (modelId === GPT_OSS_120B) {
    payload = {
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      max_tokens: clampedTokens,
      temperature: taskType === 'office' || taskType === 'poster' ? 0.45 : 0.35,
      reasoning_effort: taskType === 'homework' ? 'high' : 'medium',
    };
  } else if (modelId === QWEN_38_27B) {
    payload = {
      messages,
      max_completion_tokens: clampedTokens,
      temperature: taskType === 'office' || taskType === 'poster' ? 0.38 : 0.3,
      reasoning_effort: taskType === 'homework' ? 'medium' : 'low',
      chat_template_kwargs: {
        enable_thinking: taskType === 'homework',
      },
    };
  } else if (modelId === GEMMA_4_26B) {
    payload = {
      messages,
      max_completion_tokens: clampedTokens,
      temperature: 0.38,
      chat_template_kwargs: {
        enable_thinking: false,
      },
    };
  } else {
    payload = {
      messages,
      max_tokens: clampedTokens,
      temperature: 0.38,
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

  const model = env.GEMINI_MODEL || 'gemini-2.5-pro';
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

  // Send API key strictly in header (never in URL query string)
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts }],
        generationConfig: {
          temperature: 0.38,
          maxOutputTokens: Math.min(Math.max(Number(maxTokens) || 2600, 400), 4800),
        },
      }),
    }
  );

  if (!res.ok) {
    throw new Error(`Gemini upstream error (${res.status}).`);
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
  const allowPaid = Date.now() >= paidModelsBlockedUntil;
  const frontier = allowPaid
    ? [
        { id: DEEPSEEK_V41_FLASH, label: 'DeepSeek V4.1 Flash 552B (Cloudflare Edge)' },
        { id: INKLING_2_SMALL, label: 'Inkling 2 Small 594B (Cloudflare Edge)' },
      ]
    : [];

  if (hasImage) {
    return [
      ...frontier,
      { id: QWEN_38_27B, label: 'Qwen 3.8 27B Vision (Cloudflare Edge)' },
      { id: GEMMA_4_26B, label: 'Gemma 4 26B Vision (Cloudflare Edge)' },
      { id: LLAMA_4_SCOUT, label: 'Llama 4 Scout Vision (Cloudflare Edge)' },
    ];
  }

  if (taskType === 'fun') {
    return [
      { id: GEMMA_4_26B, label: 'Gemma 4 26B (Cloudflare Edge)' },
      { id: GPT_OSS_120B, label: 'GPT-OSS 120B (Cloudflare Edge)' },
      { id: QWEN_38_27B, label: 'Qwen 3.8 27B (Cloudflare Edge)' },
    ];
  }

  if (taskType === 'homework') {
    return [
      ...frontier,
      { id: QWEN_38_27B, label: 'Qwen 3.8 27B Reasoning (Cloudflare Edge)' },
      { id: GPT_OSS_120B, label: 'GPT-OSS 120B Reasoning (Cloudflare Edge)' },
      { id: GEMMA_4_26B, label: 'Gemma 4 26B (Cloudflare Edge)' },
    ];
  }

  // Office, Poster, Lesson, General: Frontier 552B/594B MoE -> GPT-OSS 120B -> Qwen 3.8 27B -> Gemma 4 26B
  return [
    ...frontier,
    { id: GPT_OSS_120B, label: 'GPT-OSS 120B (Cloudflare Edge)' },
    { id: QWEN_38_27B, label: 'Qwen 3.8 27B (Cloudflare Edge)' },
    { id: GEMMA_4_26B, label: 'Gemma 4 26B (Cloudflare Edge)' },
    { id: LLAMA_4_SCOUT, label: 'Llama 4 Scout 109B (Cloudflare Edge)' },
  ];
}

export async function onRequestOptions(context) {
  return handleOptionsPreflight(context.request);
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const hasWorkersAi = Boolean(env && env.AI);
  const hasGemini = Boolean(env && env.GEMINI_API_KEY);
  const clientToken = await issueClientToken(env, request);

  return jsonResponse(
    {
      ok: hasWorkersAi || hasGemini,
      provider: hasWorkersAi ? 'cloudflare-workers-ai' : hasGemini ? 'gemini-api' : 'none',
      model: hasWorkersAi
        ? DEEPSEEK_V41_FLASH
        : hasGemini
        ? env.GEMINI_MODEL || 'gemini-2.5-pro'
        : null,
      modelLabel: hasWorkersAi
        ? 'DeepSeek V4.1 552B · GPT-OSS 120B · Qwen 3.8 (Cloudflare Edge)'
        : hasGemini
        ? `${env.GEMINI_MODEL || 'gemini-2.5-pro'} (Cloud API)`
        : 'Unbound',
      imageCapable: hasWorkersAi,
      imageModelLabel: hasWorkersAi ? 'FLUX.2 Klein 4B · FLUX.1 Schnell' : 'Puter Cloud Image',
      ...(clientToken ? { clientToken } : {}),
    },
    200,
    request
  );
}

export async function onRequestPost(context) {
  const { request, env } = context;

  const secErr = enforcePostSecurity(request);
  if (secErr) return secErr;

  const tokenOk = await verifyClientTokenIfConfigured(env, request);
  if (!tokenOk) {
    return jsonResponse({ error: 'Invalid or expired client session token. Please refresh.' }, 401, request);
  }

  const rl = checkRateLimit(request, 'ai_text', 24, 60_000);
  if (!rl.allowed) {
    return jsonResponse(
      { error: 'Too many requests. Please wait a minute and try again.', fallbackSuggested: true },
      429,
      request,
      { 'Retry-After': String(rl.retryAfterSec) }
    );
  }

  const parsed = await parseBoundedJsonBody(request, 4_200_000);
  if (parsed.error) {
    return jsonResponse({ error: parsed.error }, parsed.status, request);
  }

  const body = parsed.data;
  const systemPrompt = sanitizePromptText(body.systemPrompt, MAX_SYSTEM_CHARS);
  const userPrompt = sanitizePromptText(body.userPrompt, MAX_PROMPT_CHARS);
  const imgCheck = validateSafeImageDataUrl(body.imageDataUrl, MAX_IMAGE_CHARS);
  if (!imgCheck.ok) {
    return jsonResponse({ error: imgCheck.error }, imgCheck.status, request);
  }
  const imageDataUrl = imgCheck.value;
  const maxTokens = body.maxTokens || 2800;
  const allowedTasks = new Set(['office', 'poster', 'lesson', 'fun', 'homework', 'general']);
  const taskType = typeof body.taskType === 'string' && allowedTasks.has(body.taskType) ? body.taskType : 'general';

  if (!userPrompt && !imageDataUrl) {
    return jsonResponse({ error: 'Prompt or image is required.' }, 400, request);
  }

  let attempted = 0;

  if (env && env.AI) {
    const reqArgs = {
      systemPrompt: systemPrompt || 'You are a helpful assistant.',
      userPrompt: userPrompt || 'Analyze this image.',
      imageDataUrl,
      maxTokens,
      taskType,
    };

    const chain = selectModelChain(taskType, Boolean(imageDataUrl));
    for (const candidate of chain) {
      if (PAID_TIER_MODELS.has(candidate.id) && Date.now() < paidModelsBlockedUntil) {
        continue;
      }
      attempted += 1;
      try {
        const output = await runWorkersAiModel(env, candidate.id, candidate.label, reqArgs);
        return jsonResponse(output, 200, request);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (PAID_TIER_MODELS.has(candidate.id) && isPaidPlanError(msg)) {
          paidModelsBlockedUntil = Date.now() + PAID_COOLDOWN_MS;
        }
      }
    }
  }

  if (env && env.GEMINI_API_KEY) {
    attempted += 1;
    try {
      const output = await runOptionalGeminiFallback(env, {
        systemPrompt: systemPrompt || 'You are a helpful assistant.',
        userPrompt: userPrompt || 'Analyze this image.',
        imageDataUrl,
        maxTokens,
      });
      if (output) return jsonResponse(output, 200, request);
    } catch {
      // Handled by safe generic fallback error below
    }
  }

  return jsonResponse(
    {
      error:
        attempted > 0
          ? 'Cloud AI edge models are temporarily busy. Switching to backup cloud.'
          : 'Cloud AI backend is not configured in this environment.',
      fallbackSuggested: true,
    },
    503,
    request
  );
}

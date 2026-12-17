import {
  checkRateLimit,
  enforcePostSecurity,
  handleOptionsPreflight,
  jsonResponse,
  parseBoundedJsonBody,
  sanitizePromptText,
  verifyClientTokenIfConfigured,
} from '../_shared/security.js';

const FLUX_2_KLEIN_4B = '@cf/black-forest-labs/flux-2-klein-4b';
const FLUX_1_SCHNELL = '@cf/black-forest-labs/flux-1-schnell';

const RATIO_DIMENSIONS = {
  '9:16': { width: 768, height: 1344 },
  '1:1': { width: 1024, height: 1024 },
  '16:9': { width: 1344, height: 768 },
  '4:3': { width: 1024, height: 768 },
};

function uint8ToBase64(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

async function normalizeImageOutput(resp) {
  if (!resp) return null;
  if (typeof resp === 'object' && typeof resp.image === 'string' && resp.image.trim()) {
    const raw = resp.image.trim();
    if (raw.startsWith('data:image/')) return raw;
    // Detect PNG header (iVBOR) vs JPEG (/9j/)
    const mime = raw.startsWith('iVBOR') ? 'image/png' : 'image/jpeg';
    return `data:${mime};base64,${raw}`;
  }

  if (resp instanceof Uint8Array) {
    const mime = resp[0] === 0x89 && resp[1] === 0x50 ? 'image/png' : 'image/jpeg';
    return `data:${mime};base64,${uint8ToBase64(resp)}`;
  }

  if (resp instanceof ArrayBuffer) {
    const bytes = new Uint8Array(resp);
    const mime = bytes[0] === 0x89 && bytes[1] === 0x50 ? 'image/png' : 'image/jpeg';
    return `data:${mime};base64,${uint8ToBase64(bytes)}`;
  }

  if (typeof ReadableStream !== 'undefined' && resp instanceof ReadableStream) {
    const buf = await new Response(resp).arrayBuffer();
    const bytes = new Uint8Array(buf);
    if (bytes.length === 0) return null;
    const mime = bytes[0] === 0x89 && bytes[1] === 0x50 ? 'image/png' : 'image/jpeg';
    return `data:${mime};base64,${uint8ToBase64(bytes)}`;
  }

  return null;
}

async function runFlux2Klein(env, prompt, width, height) {
  const form = new FormData();
  form.append('prompt', prompt);
  form.append('width', String(width));
  form.append('height', String(height));

  const formResponse = new Response(form);
  const contentType = formResponse.headers.get('content-type') || 'multipart/form-data';

  const result = await env.AI.run(FLUX_2_KLEIN_4B, {
    multipart: {
      body: formResponse.body,
      contentType,
    },
  });

  const dataUrl = await normalizeImageOutput(result);
  if (!dataUrl) throw new Error('FLUX.2 Klein returned empty image.');
  return {
    imageDataUrl: dataUrl,
    model: FLUX_2_KLEIN_4B,
    modelLabel: 'FLUX.2 Klein 4B (Cloudflare Edge)',
  };
}

async function runFlux1Schnell(env, prompt) {
  const result = await env.AI.run(FLUX_1_SCHNELL, {
    prompt,
    steps: 4,
  });

  const dataUrl = await normalizeImageOutput(result);
  if (!dataUrl) throw new Error('FLUX.1 Schnell returned empty image.');
  return {
    imageDataUrl: dataUrl,
    model: FLUX_1_SCHNELL,
    modelLabel: 'FLUX.1 Schnell (Cloudflare Edge)',
  };
}

export async function onRequestOptions(context) {
  return handleOptionsPreflight(context.request);
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const hasWorkersAi = Boolean(env && env.AI);
  return jsonResponse(
    {
      ok: hasWorkersAi,
      models: hasWorkersAi ? [FLUX_2_KLEIN_4B, FLUX_1_SCHNELL] : [],
      modelLabel: hasWorkersAi ? 'FLUX.2 Klein 4B · FLUX.1 Schnell (Cloudflare Edge)' : 'Unbound',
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
    return jsonResponse({ error: 'Invalid or expired client session token.' }, 401, request);
  }

  const rl = checkRateLimit(request, 'ai_image', 12, 60_000);
  if (!rl.allowed) {
    return jsonResponse(
      { error: 'Too many image requests. Please wait a moment and try again.', fallbackSuggested: true },
      429,
      request,
      { 'Retry-After': String(rl.retryAfterSec) }
    );
  }

  const parsed = await parseBoundedJsonBody(request, 12_000);
  if (parsed.error) {
    return jsonResponse({ error: parsed.error }, parsed.status, request);
  }

  const rawPrompt = sanitizePromptText(parsed.data.prompt, 800);
  if (!rawPrompt || rawPrompt.length < 3) {
    return jsonResponse({ error: 'Image prompt is required.' }, 400, request);
  }

  const aspect =
    typeof parsed.data.aspectRatio === 'string' && parsed.data.aspectRatio in RATIO_DIMENSIONS
      ? parsed.data.aspectRatio
      : '16:9';
  const dims = RATIO_DIMENSIONS[aspect];

  // Ensure clean editorial visual quality without random gibberish text artifacts
  const enhancedPrompt = `${rawPrompt}, high-craft editorial visual design, crisp composition, clean studio lighting, no watermark, no messy text`;

  if (env && env.AI) {
    try {
      const out = await runFlux2Klein(env, enhancedPrompt, dims.width, dims.height);
      return jsonResponse({ ...out, aspectRatio: aspect }, 200, request);
    } catch {
      try {
        const fallback = await runFlux1Schnell(env, enhancedPrompt);
        return jsonResponse({ ...fallback, aspectRatio: aspect }, 200, request);
      } catch {
        // Fall through to graceful 503 so client uses backup generator
      }
    }
  }

  return jsonResponse(
    {
      error: 'Cloudflare image model unavailable in this environment.',
      fallbackSuggested: true,
    },
    503,
    request
  );
}

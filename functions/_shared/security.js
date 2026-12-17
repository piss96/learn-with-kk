const ALLOWED_ORIGINS = new Set([
  'https://learnwithkk.pages.dev',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
  'http://localhost:8788',
  'http://127.0.0.1:8788',
]);

const SAFE_IMAGE_DATA_URL_RE = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=\s]+$/i;
const rateBuckets = new Map();

export function isLocalhostOrigin(origin) {
  return /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin || '');
}

export function isAllowedOrigin(origin) {
  if (!origin) return false;
  if (ALLOWED_ORIGINS.has(origin)) return true;
  try {
    const url = new URL(origin);
    return url.protocol === 'https:' && url.hostname.endsWith('.learnwithkk.pages.dev');
  } catch {
    return false;
  }
}

export function isSameHostRequest(request) {
  try {
    const reqUrl = new URL(request.url);
    const origin = request.headers.get('Origin') || '';
    if (origin) {
      return isAllowedOrigin(origin) || origin === reqUrl.origin;
    }
    const referer = request.headers.get('Referer') || '';
    if (referer) {
      const refOrigin = new URL(referer).origin;
      return isAllowedOrigin(refOrigin) || refOrigin === reqUrl.origin;
    }
    // Allow direct localhost testing tools, reject blind cross-site requests on production
    return isLocalhostOrigin(reqUrl.origin);
  } catch {
    return false;
  }
}

export function isCrossSiteBrowserRequest(request) {
  const fetchSite = (request?.headers?.get('Sec-Fetch-Site') || '').toLowerCase();
  return fetchSite === 'cross-site';
}

export function securityHeadersFor(request) {
  const origin = request?.headers?.get('Origin') || '';
  let allowOrigin = 'https://learnwithkk.pages.dev';
  if (origin) {
    try {
      const reqOrigin = new URL(request.url).origin;
      if (isAllowedOrigin(origin) || origin === reqOrigin) {
        allowOrigin = origin;
      }
    } catch {
      if (isAllowedOrigin(origin)) allowOrigin = origin;
    }
  }

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-KK-Client-Token',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
    'Cache-Control': 'no-store, max-age=0',
    Pragma: 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  };
}

export function jsonResponse(data, status = 200, request = null, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...securityHeadersFor(request),
      ...extraHeaders,
    },
  });
}

export function getClientIp(request) {
  return (
    request?.headers?.get('CF-Connecting-IP') ||
    request?.headers?.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
    'unknown'
  );
}

/**
 * Sliding-window per-IP + scope rate limiter.
 * Returns { allowed, remaining, retryAfterSec }.
 */
export function checkRateLimit(request, scope = 'ai', maxRequests = 24, windowMs = 60_000) {
  const ip = getClientIp(request);
  const key = `${scope}:${ip}`;
  const now = Date.now();
  const entry = rateBuckets.get(key);

  if (!entry || now - entry.windowStart >= windowMs) {
    if (rateBuckets.size > 1000) {
      // Prune expired entries before clearing
      for (const [k, v] of rateBuckets.entries()) {
        if (now - v.windowStart >= windowMs) rateBuckets.delete(k);
      }
      if (rateBuckets.size > 1000) rateBuckets.clear();
    }
    rateBuckets.set(key, { windowStart: now, count: 1 });
    return { allowed: true, remaining: maxRequests - 1, retryAfterSec: 0 };
  }

  if (entry.count >= maxRequests) {
    const retryAfterSec = Math.max(1, Math.ceil((entry.windowStart + windowMs - now) / 1000));
    return { allowed: false, remaining: 0, retryAfterSec };
  }

  entry.count += 1;
  return { allowed: true, remaining: Math.max(0, maxRequests - entry.count), retryAfterSec: 0 };
}

/**
 * Validates and safely reads JSON body with an explicit byte limit before parsing.
 */
export async function parseBoundedJsonBody(request, maxBytes = 4_200_000) {
  const contentType = (request.headers.get('Content-Type') || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    return { error: 'Content-Type must be application/json.', status: 415 };
  }

  const contentLength = Number(request.headers.get('Content-Length') || '0');
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    return { error: 'Request payload is too large.', status: 413 };
  }

  let rawText = '';
  try {
    rawText = await request.text();
  } catch {
    return { error: 'Could not read request body.', status: 400 };
  }

  if (rawText.length > maxBytes) {
    return { error: 'Request payload exceeds maximum allowed size.', status: 413 };
  }

  try {
    const data = JSON.parse(rawText);
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return { error: 'Request body must be a JSON object.', status: 400 };
    }
    return { data };
  } catch {
    return { error: 'Invalid JSON request body.', status: 400 };
  }
}

/**
 * Strips null bytes and unsafe control characters while keeping normal whitespace/newlines.
 */
export function sanitizePromptText(value, maxChars) {
  if (typeof value !== 'string') return '';
  let out = '';
  const limit = Math.min(value.length, maxChars + 64);
  for (let i = 0; i < limit; i++) {
    const code = value.charCodeAt(i);
    if (code === 9 || code === 10 || code === 13 || (code >= 32 && code !== 127)) {
      out += value[i];
    }
  }
  return out.trim().slice(0, maxChars);
}

/**
 * Strictly validates an uploaded image data URL (rejects SVG / scripts / invalid base64).
 */
export function validateSafeImageDataUrl(raw, maxChars = 3_500_000) {
  if (typeof raw !== 'string' || !raw) return { ok: true, value: undefined };
  if (raw.length > maxChars) {
    return {
      ok: false,
      status: 413,
      error: 'Image is too large. Please upload a smaller image (under 2.5 MB).',
    };
  }
  if (!SAFE_IMAGE_DATA_URL_RE.test(raw)) {
    return {
      ok: false,
      status: 400,
      error: 'Unsupported image format. Only PNG, JPEG, and WebP images are allowed.',
    };
  }
  return { ok: true, value: raw };
}

/**
 * Optional HMAC-SHA256 stateless token (used when env.API_SIGNING_SECRET is configured,
 * and harmlessly validated on GET -> POST flows).
 */
async function hmacHex(secret, message) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function constantTimeEqualHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function issueClientToken(env, request) {
  const secret = env?.API_SIGNING_SECRET;
  if (!secret) return null;
  const issuedAt = Date.now();
  const nonce = crypto.randomUUID().replace(/-/g, '').slice(0, 12);
  const host = (() => {
    try {
      return new URL(request.url).hostname;
    } catch {
      return 'learnwithkk';
    }
  })();
  const payload = `${issuedAt}.${nonce}.${host}`;
  const sig = await hmacHex(secret, payload);
  return `${payload}.${sig}`;
}

export async function verifyClientTokenIfConfigured(env, request) {
  const secret = env?.API_SIGNING_SECRET;
  if (!secret) return true;
  const token = request.headers.get('X-KK-Client-Token') || '';
  const parts = token.split('.');
  if (parts.length !== 4) return false;
  const [issuedAtStr, nonce, host, sig] = parts;
  const issuedAt = Number(issuedAtStr);
  if (!Number.isFinite(issuedAt)) return false;
  // Valid for 6 hours
  if (Math.abs(Date.now() - issuedAt) > 6 * 60 * 60 * 1000) return false;
  const expected = await hmacHex(secret, `${issuedAtStr}.${nonce}.${host}`);
  return constantTimeEqualHex(sig, expected);
}

/**
 * Guard preflight & POST origin/site security checks uniformly across API routes.
 */
export function enforcePostSecurity(request) {
  if (isCrossSiteBrowserRequest(request)) {
    return jsonResponse({ error: 'Cross-site requests are not permitted.' }, 403, request);
  }
  if (!isSameHostRequest(request)) {
    return jsonResponse({ error: 'Origin not allowed.' }, 403, request);
  }
  return null;
}

export function handleOptionsPreflight(request) {
  const origin = request.headers.get('Origin') || '';
  if (origin && !isAllowedOrigin(origin)) {
    try {
      const reqOrigin = new URL(request.url).origin;
      if (origin !== reqOrigin) {
        return new Response(null, { status: 403 });
      }
    } catch {
      return new Response(null, { status: 403 });
    }
  }
  return new Response(null, { status: 204, headers: securityHeadersFor(request) });
}

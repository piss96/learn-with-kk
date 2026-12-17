import type { Language } from '../types/app';

const COMMON_WEAK_PASSWORDS = new Set([
  '123456',
  '1234567',
  '12345678',
  '123456789',
  '1234567890',
  'password',
  'password1',
  'password123',
  'qwerty',
  'qwerty123',
  'abc12345',
  '11111111',
  '00000000',
  'admin123',
  'letmein1',
  'iloveyou',
  'matkhau1',
  'matkhau123',
]);

const SAFE_RASTER_DATA_URL_RE = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=\s]+$/i;
const THROTTLE_STORAGE_KEY = 'kkstudio_login_throttle_v1';

export function constantTimeEqual(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function generateCryptoHexSalt(byteLen = 16): string {
  const buf = new Uint8Array(byteLen);
  crypto.getRandomValues(buf);
  return Array.from(buf)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export interface PasswordAssessment {
  score: 0 | 1 | 2 | 3 | 4;
  valid: boolean;
  label: string;
  hint: string;
}

export function evaluatePasswordStrength(password: string, lang: Language): PasswordAssessment {
  const p = password || '';
  const lower = p.toLowerCase().trim();
  const isVi = lang === 'vi';

  if (p.length === 0) {
    return {
      score: 0,
      valid: false,
      label: isVi ? 'Chưa nhập' : 'Empty',
      hint: isVi ? 'Tối thiểu 8 ký tự gồm chữ và số.' : 'Minimum 8 characters with letters and numbers.',
    };
  }

  if (COMMON_WEAK_PASSWORDS.has(lower)) {
    return {
      score: 1,
      valid: false,
      label: isVi ? 'Quá phổ biến' : 'Too common',
      hint: isVi
        ? 'Mật khẩu này quá dễ đoán. Hãy kết hợp chữ cái, số hoặc ký hiệu.'
        : 'This password is too easy to guess. Mix letters, numbers, or symbols.',
    };
  }

  const hasLower = /[a-z]/.test(p);
  const hasUpper = /[A-Z]/.test(p);
  const hasDigit = /\d/.test(p);
  const hasSymbol = /[^a-zA-Z0-9\s]/.test(p);
  const classes = [hasLower, hasUpper, hasDigit, hasSymbol].filter(Boolean).length;

  if (p.length < 8) {
    return {
      score: 1,
      valid: false,
      label: isVi ? 'Quá ngắn' : 'Too short',
      hint: isVi ? 'Cần ít nhất 8 ký tự để bảo vệ tài khoản.' : 'Use at least 8 characters to protect your account.',
    };
  }

  // Allow strong passphrases (>= 12 chars) or 8+ chars with letters + digits/symbols
  const meetsPolicy = p.length >= 12 || ((hasLower || hasUpper) && (hasDigit || hasSymbol));
  if (!meetsPolicy) {
    return {
      score: 2,
      valid: false,
      label: isVi ? 'Cần thêm số / ký hiệu' : 'Add a number or symbol',
      hint: isVi
        ? 'Hãy thêm ít nhất 1 chữ số hoặc ký hiệu (hoặc dùng cụm từ >= 12 ký tự).'
        : 'Include at least 1 number or symbol (or use a 12+ character passphrase).',
    };
  }

  let score: 2 | 3 | 4 = 2;
  if (p.length >= 12 && classes >= 3) score = 4;
  else if (p.length >= 10 && classes >= 2) score = 3;
  else if (classes >= 3) score = 3;

  return {
    score,
    valid: true,
    label:
      score === 4
        ? isVi
          ? 'Rất mạnh'
          : 'Very strong'
        : score === 3
        ? isVi
          ? 'Mạnh'
          : 'Strong'
        : isVi
        ? 'Đạt chuẩn'
        : 'Good',
    hint:
      score >= 3
        ? isVi
          ? 'Mật khẩu đạt độ an toàn cao (PBKDF2 210k vòng).'
          : 'High-entropy password (protected with 210k-round PBKDF2).'
        : isVi
        ? 'Có thể thêm chữ hoa hoặc ký hiệu để mạnh hơn nữa.'
        : 'Add uppercase letters or symbols for even stronger protection.',
  };
}

interface ThrottleRecord {
  failures: number;
  lockedUntil: number;
}

function readThrottleMap(): Record<string, ThrottleRecord> {
  try {
    const raw = sessionStorage.getItem(THROTTLE_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, ThrottleRecord>) : {};
  } catch {
    return {};
  }
}

function writeThrottleMap(map: Record<string, ThrottleRecord>): void {
  try {
    sessionStorage.setItem(THROTTLE_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore private browsing quota errors
  }
}

export function checkLoginThrottle(emailKey: string): { allowed: boolean; waitSeconds: number } {
  const map = readThrottleMap();
  const rec = map[emailKey];
  if (!rec) return { allowed: true, waitSeconds: 0 };
  const remainingMs = rec.lockedUntil - Date.now();
  if (remainingMs > 0) {
    return { allowed: false, waitSeconds: Math.ceil(remainingMs / 1000) };
  }
  return { allowed: true, waitSeconds: 0 };
}

export function recordLoginFailure(emailKey: string): { locked: boolean; waitSeconds: number } {
  const map = readThrottleMap();
  const prev = map[emailKey] || { failures: 0, lockedUntil: 0 };
  const failures = prev.failures + 1;
  let waitSeconds = 0;
  if (failures >= 5) {
    // Progressive exponential cooldown: 30s, 60s, 120s, max 300s
    const exp = Math.min(4, failures - 5);
    waitSeconds = Math.min(300, 30 * Math.pow(2, exp));
  }
  map[emailKey] = {
    failures,
    lockedUntil: waitSeconds > 0 ? Date.now() + waitSeconds * 1000 : 0,
  };
  writeThrottleMap(map);
  return { locked: waitSeconds > 0, waitSeconds };
}

export function clearLoginFailures(emailKey: string): void {
  const map = readThrottleMap();
  if (emailKey in map) {
    delete map[emailKey];
    writeThrottleMap(map);
  }
}

export function isSafeRasterDataUrl(url: string | undefined, maxChars = 3_500_000): boolean {
  if (!url || typeof url !== 'string') return false;
  if (url.length > maxChars) return false;
  return SAFE_RASTER_DATA_URL_RE.test(url);
}

export function isSafeDisplayImageSrc(url: string | undefined): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (isSafeRasterDataUrl(trimmed, 4_500_000)) return true;
  if (trimmed.startsWith('https://')) {
    try {
      const u = new URL(trimmed);
      return u.protocol === 'https:';
    } catch {
      return false;
    }
  }
  return false;
}

export function sanitizeControlChars(value: string, maxLen = 4000): string {
  const str = String(value || '');
  let out = '';
  const limit = Math.min(str.length, maxLen + 64);
  for (let i = 0; i < limit; i++) {
    const code = str.charCodeAt(i);
    if (code === 9 || code === 10 || code === 13 || (code >= 32 && code !== 127)) {
      out += str[i];
    }
  }
  return out.trim().slice(0, maxLen);
}

/**
 * Strict DOM HTML sanitizer for imported .docx content (strips scripts, SVG/MathML,
 * iframes, forms, event handlers, srcdoc, and dangerous URI schemes).
 */
export function sanitizeHtmlStrict(rawHtml: string): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawHtml || '', 'text/html');
  doc
    .querySelectorAll('script,style,iframe,object,embed,svg,math,form,input,button,meta,link,base,template')
    .forEach((el) => el.remove());

  doc.querySelectorAll('*').forEach((el) => {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      const val = attr.value.trim().toLowerCase();
      if (
        name.startsWith('on') ||
        name === 'srcdoc' ||
        name === 'formaction' ||
        val.startsWith('javascript:') ||
        val.startsWith('vbscript:') ||
        val.startsWith('data:text/html') ||
        val.startsWith('data:image/svg')
      ) {
        el.removeAttribute(attr.name);
      }
      if ((name === 'src' || name === 'href') && val.startsWith('data:') && !isSafeRasterDataUrl(attr.value)) {
        el.removeAttribute(attr.name);
      }
    }
  });

  return doc.body.innerHTML || '<p></p>';
}

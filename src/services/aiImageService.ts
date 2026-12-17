import type { PosterAspectRatio } from '../types/app';

export type ImageAspectOption = PosterAspectRatio | '4:3';

interface PuterImageWindow extends Window {
  puter?: {
    ai?: {
      txt2img?: (
        prompt: string,
        options?: Record<string, unknown>
      ) => Promise<HTMLImageElement | { src?: string }>;
    };
  };
}

let cachedClientToken: string | null = null;
let imageApiUnavailable = false;

export function setApiClientToken(token: string | null): void {
  cachedClientToken = token;
}

export function getApiClientToken(): string | null {
  return cachedClientToken;
}

function targetSizeForAspect(aspect: ImageAspectOption, qualityMode: 'slide' | 'poster'): { w: number; h: number } {
  const maxLong = qualityMode === 'poster' ? 1120 : 860;
  if (aspect === '9:16') return { w: Math.round((maxLong * 9) / 16), h: maxLong };
  if (aspect === '1:1') return { w: Math.round(maxLong * 0.86), h: Math.round(maxLong * 0.86) };
  if (aspect === '4:3') return { w: maxLong, h: Math.round((maxLong * 3) / 4) };
  return { w: maxLong, h: Math.round((maxLong * 9) / 16) };
}

/**
 * Re-encodes any loaded image URL / HTMLImageElement into an optimized JPEG data URL
 * so it works reliably inside canvas poster exports and native .pptx embeds without CORS taint.
 */
async function compressImageSrcToDataUrl(
  src: string,
  aspect: ImageAspectOption,
  qualityMode: 'slide' | 'poster'
): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const target = targetSizeForAspect(aspect, qualityMode);
        const scale = Math.min(1, target.w / img.naturalWidth, target.h / img.naturalHeight);
        const w = Math.max(240, Math.round(img.naturalWidth * scale));
        const h = Math.max(240, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const q = qualityMode === 'poster' ? 0.86 : 0.8;
        resolve(canvas.toDataURL('image/jpeg', q));
      } catch {
        resolve(src);
      }
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Generates high-craft editorial artwork directly on HTML5 Canvas when cloud image GPUs
 * are unreachable (offline / local static dev), tuned to the prompt topic and palette.
 */
export function synthesizeStudioArtwork(params: {
  prompt: string;
  aspectRatio: ImageAspectOption;
  palette?: { bg?: string; accent?: string; secondary?: string; isDark?: boolean };
}): string {
  const { prompt, aspectRatio, palette } = params;
  const dims = targetSizeForAspect(aspectRatio, 'poster');
  const canvas = document.createElement('canvas');
  canvas.width = dims.w;
  canvas.height = dims.h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const seed = hashSeed(`${prompt}|${aspectRatio}`);
  const rand = seededRand(seed);
  const hue = seed % 360;
  const isDark = palette?.isDark ?? true;
  const baseBg = palette?.bg || (isDark ? `hsl(${hue}, 34%, 11%)` : `hsl(${hue}, 30%, 93%)`);
  const accent = palette?.accent || `hsl(${(hue + 28) % 360}, 78%, 58%)`;
  const accent2 = palette?.secondary || `hsl(${(hue + 195) % 360}, 72%, 56%)`;

  // Layered directional backdrop
  const bgGrad = ctx.createLinearGradient(0, 0, dims.w, dims.h);
  bgGrad.addColorStop(0, baseBg);
  bgGrad.addColorStop(
    1,
    isDark ? `hsl(${(hue + 26) % 360}, 38%, 17%)` : `hsl(${(hue + 18) % 360}, 34%, 85%)`
  );
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, dims.w, dims.h);

  // Atmospheric volumetric light orbs
  for (let i = 0; i < 4; i++) {
    const cx = dims.w * (0.15 + rand() * 0.72);
    const cy = dims.h * (0.12 + rand() * 0.74);
    const r = Math.min(dims.w, dims.h) * (0.35 + rand() * 0.45);
    const orb = ctx.createRadialGradient(cx, cy, r * 0.04, cx, cy, r);
    const col = i % 2 === 0 ? accent : accent2;
    orb.addColorStop(0, col);
    orb.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.globalAlpha = isDark ? 0.34 - i * 0.04 : 0.28 - i * 0.03;
    ctx.fillStyle = orb;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Sculptural geometric composition (waves + rings + subtle architectural planes)
  ctx.save();
  ctx.globalAlpha = isDark ? 0.22 : 0.16;
  ctx.strokeStyle = accent;
  ctx.lineWidth = Math.max(2, dims.w * 0.0028);
  const ringX = dims.w * (0.55 + (rand() - 0.5) * 0.24);
  const ringY = dims.h * (0.45 + (rand() - 0.5) * 0.22);
  for (let k = 0; k < 5; k++) {
    const rad = Math.min(dims.w, dims.h) * (0.14 + k * 0.095);
    ctx.beginPath();
    ctx.arc(ringX, ringY, rad, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Flowing horizon wave ribbons
  for (let layer = 0; layer < 3; layer++) {
    ctx.save();
    const baseY = dims.h * (0.56 + layer * 0.12);
    const amp = dims.h * (0.05 + rand() * 0.05);
    ctx.beginPath();
    ctx.moveTo(0, dims.h);
    ctx.lineTo(0, baseY);
    for (let x = 0; x <= dims.w; x += 24) {
      const t = x / dims.w;
      const y = baseY + Math.sin(t * Math.PI * (1.8 + layer * 0.6) + seed) * amp;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(dims.w, dims.h);
    ctx.closePath();
    const waveGrad = ctx.createLinearGradient(0, baseY - amp, dims.w, dims.h);
    waveGrad.addColorStop(0, layer % 2 === 0 ? accent : accent2);
    waveGrad.addColorStop(1, baseBg);
    ctx.globalAlpha = 0.22 + layer * 0.08;
    ctx.fillStyle = waveGrad;
    ctx.fill();
    ctx.restore();
  }

  // Crisp luminous focal accents (stars / sparks)
  ctx.save();
  for (let p = 0; p < 28; p++) {
    const px = rand() * dims.w;
    const py = rand() * dims.h;
    const pr = 1.2 + rand() * 2.8;
    ctx.globalAlpha = 0.15 + rand() * 0.45;
    ctx.fillStyle = isDark ? '#FFFFFF' : accent;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  return canvas.toDataURL('image/jpeg', 0.88);
}

/**
 * Generates an AI image via Cloudflare Workers AI (/api/image: FLUX.2 Klein 4B -> FLUX.1 Schnell),
 * falling back to Puter Cloud txt2img (GPT Image 2.6 Flare / Gemini 3.1 Flash Image),
 * and finally guaranteed editorial Canvas artwork if offline.
 */
export async function generateAiVisual(params: {
  prompt: string;
  aspectRatio?: ImageAspectOption;
  qualityMode?: 'slide' | 'poster';
  palette?: { bg?: string; accent?: string; secondary?: string; isDark?: boolean };
}): Promise<{ imageDataUrl: string; source: 'cloudflare' | 'puter' | 'studio'; modelLabel: string }> {
  const aspectRatio: ImageAspectOption = params.aspectRatio || '16:9';
  const qualityMode = params.qualityMode || 'slide';
  const cleanPrompt = params.prompt.trim().slice(0, 700);

  if (!cleanPrompt) {
    return {
      imageDataUrl: synthesizeStudioArtwork({
        prompt: 'modern studio abstract composition',
        aspectRatio,
        palette: params.palette,
      }),
      source: 'studio',
      modelLabel: 'KK Studio Generative Art',
    };
  }

  // 1. Primary: Cloudflare Edge FLUX.2 Klein 4B / FLUX.1 Schnell
  if (!imageApiUnavailable) {
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (cachedClientToken) headers['X-KK-Client-Token'] = cachedClientToken;

      const res = await fetch('/api/image', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          prompt: cleanPrompt,
          aspectRatio,
        }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        imageApiUnavailable = true;
      } else if (res.ok) {
        const data = (await res.json()) as { imageDataUrl?: string; modelLabel?: string };
        if (data.imageDataUrl && data.imageDataUrl.startsWith('data:image/')) {
          const optimized = await compressImageSrcToDataUrl(data.imageDataUrl, aspectRatio, qualityMode);
          return {
            imageDataUrl: optimized,
            source: 'cloudflare',
            modelLabel: data.modelLabel || 'FLUX.2 Klein 4B (Cloudflare Edge)',
          };
        }
      }
    } catch {
      // Proceed to Puter / Studio fallback
    }
  }

  // 2. Backup: Puter Cloud txt2img (if Puter SDK is already available or reachable)
  try {
    const win = window as PuterImageWindow;
    if (win.puter?.ai?.txt2img) {
      const ratioObj =
        aspectRatio === '9:16'
          ? { w: 9, h: 16 }
          : aspectRatio === '1:1'
          ? { w: 1, h: 1 }
          : aspectRatio === '4:3'
          ? { w: 4, h: 3 }
          : { w: 16, h: 9 };
      const imgEl = await win.puter.ai.txt2img(
        `${cleanPrompt}, crisp modern editorial visual, no messy text or watermarks`,
        {
          model: 'gpt-image-2.6-flare',
          quality: 'low',
          ratio: ratioObj,
        }
      );
      const src = imgEl?.src;
      if (typeof src === 'string' && (src.startsWith('data:image/') || src.startsWith('https://'))) {
        const optimized = await compressImageSrcToDataUrl(src, aspectRatio, qualityMode);
        return {
          imageDataUrl: optimized,
          source: 'puter',
          modelLabel: 'GPT Image 2.6 Flare (Puter Cloud)',
        };
      }
    }
  } catch {
    // Fall through to guaranteed studio artwork
  }

  // 3. Guaranteed Offline-Safe High-Craft Artwork
  return {
    imageDataUrl: synthesizeStudioArtwork({
      prompt: cleanPrompt,
      aspectRatio,
      palette: params.palette,
    }),
    source: 'studio',
    modelLabel: 'KK Studio Generative Art',
  };
}

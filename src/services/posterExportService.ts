import type { PosterAspectRatio, PosterData, PosterElement } from '../types/app';
import { adaptPosterToRatio, getPosterPalette } from './posterThemes';

export const POSTER_EXPORT_DIMS: Record<PosterAspectRatio, { width: number; height: number; label: string }> = {
  '9:16': { width: 1080, height: 1920, label: '1080 × 1920' },
  '1:1': { width: 1080, height: 1080, label: '1080 × 1080' },
  '16:9': { width: 1920, height: 1080, label: '1920 × 1080' },
};

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawFittedImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number,
  fit: 'cover' | 'contain',
  radius: number
): void {
  ctx.save();
  drawRoundedRectPath(ctx, x, y, w, h, radius);
  ctx.clip();

  const imgRatio = img.naturalWidth / Math.max(1, img.naturalHeight);
  const boxRatio = w / Math.max(1, h);

  let drawW = w;
  let drawH = h;
  let drawX = x;
  let drawY = y;

  if (fit === 'cover') {
    if (imgRatio > boxRatio) {
      drawH = h;
      drawW = h * imgRatio;
      drawX = x - (drawW - w) / 2;
    } else {
      drawW = w;
      drawH = w / imgRatio;
      drawY = y - (drawH - h) / 2;
    }
  } else {
    if (imgRatio > boxRatio) {
      drawW = w;
      drawH = w / imgRatio;
      drawY = y + (h - drawH) / 2;
    } else {
      drawH = h;
      drawW = h * imgRatio;
      drawX = x + (w - drawW) / 2;
    }
  }

  ctx.drawImage(img, drawX, drawY, drawW, drawH);
  ctx.restore();
}

function canvasFontFamily(family?: 'sans' | 'serif' | 'mono'): string {
  if (family === 'serif') return 'Georgia, "Times New Roman", serif';
  if (family === 'mono') return '"JetBrains Mono", ui-monospace, monospace';
  return '"Plus Jakarta Sans", "Be Vietnam Pro", -apple-system, BlinkMacSystemFont, sans-serif';
}

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const paragraphs = String(text || '').split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const next = `${current} ${words[i]}`;
      if (ctx.measureText(next).width <= maxWidth) {
        current = next;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

function drawTextBlock(params: {
  ctx: CanvasRenderingContext2D;
  text: string;
  x: number;
  y: number;
  w: number;
  h: number;
  fontSizePx: number;
  fontFamily: string;
  fontWeight: string;
  italic?: boolean;
  color: string;
  align: 'left' | 'center' | 'right';
  lineHeightRatio?: number;
  vAlign?: 'top' | 'middle';
  uppercase?: boolean;
  shadow?: boolean;
}): void {
  const {
    ctx,
    text,
    x,
    y,
    w,
    h,
    fontSizePx,
    fontFamily,
    fontWeight,
    italic,
    color,
    align,
    lineHeightRatio = 1.24,
    vAlign = 'top',
    uppercase,
    shadow,
  } = params;

  const content = uppercase ? text.toUpperCase() : text;
  if (!content.trim()) return;

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  // Auto-shrink slightly if long heading exceeds vertical box
  let size = fontSizePx;
  let lines: string[] = [];
  for (let attempt = 0; attempt < 6; attempt++) {
    ctx.font = `${italic ? 'italic ' : ''}${fontWeight} ${Math.round(size)}px ${fontFamily}`;
    lines = wrapTextLines(ctx, content, Math.max(20, w));
    if (lines.length * size * lineHeightRatio <= h + size * 0.25 || size <= 16) break;
    size *= 0.88;
  }

  const lh = size * lineHeightRatio;
  const totalH = lines.length * lh;
  let startY = vAlign === 'middle' ? y + Math.max(0, (h - totalH) / 2) : y;
  startY += size * 0.84;

  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  if (shadow) {
    ctx.shadowColor = 'rgba(0,0,0,0.34)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 4;
  }

  const drawX = align === 'center' ? x + w / 2 : align === 'right' ? x + w : x;
  for (let i = 0; i < lines.length; i++) {
    const ly = startY + i * lh;
    if (ly - size > y + h) break;
    ctx.fillText(lines[i], drawX, ly);
  }
  ctx.restore();
}

/**
 * Renders a PosterData object into a high-resolution PNG or JPEG Blob in the requested
 * aspect ratio (9:16 = 1080x1920, 1:1 = 1080x1080, 16:9 = 1920x1080).
 */
export async function renderPosterToBlob(
  poster: PosterData,
  targetRatio: PosterAspectRatio = poster.aspectRatio,
  mimeType: 'image/png' | 'image/jpeg' = 'image/png'
): Promise<Blob> {
  const adapted = adaptPosterToRatio(poster, targetRatio);
  const { width, height } = POSTER_EXPORT_DIMS[targetRatio];
  const pal = getPosterPalette(adapted);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context is unavailable.');

  // 1. Background gradient
  const bgGrad = ctx.createLinearGradient(0, 0, width, height);
  bgGrad.addColorStop(0, pal.bg);
  bgGrad.addColorStop(1, pal.bgSecondary);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // 2. Full-bleed background image (if present)
  if (adapted.backgroundImageUrl) {
    const bgImg = await loadImage(adapted.backgroundImageUrl);
    if (bgImg) {
      drawFittedImage(ctx, bgImg, 0, 0, width, height, adapted.backgroundFit || 'cover', 0);
    }
  }

  // 3. Readability gradient overlay scrim
  const ovOp = typeof adapted.overlayOpacity === 'number' ? adapted.overlayOpacity : 0;
  if (ovOp > 0.01) {
    ctx.save();
    const scrim = ctx.createLinearGradient(0, 0, 0, height);
    scrim.addColorStop(0, pal.overlayColor);
    scrim.addColorStop(0.45, pal.overlayColor);
    scrim.addColorStop(1, pal.overlayColor);
    ctx.globalAlpha = Math.min(0.88, Math.max(0, ovOp));
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, width, height);

    // Subtle bottom legibility gradient boost over photos
    if (adapted.backgroundImageUrl) {
      const bottomBoost = ctx.createLinearGradient(0, height * 0.28, 0, height);
      bottomBoost.addColorStop(0, 'rgba(0,0,0,0)');
      bottomBoost.addColorStop(1, pal.overlayColor);
      ctx.globalAlpha = Math.min(0.75, ovOp + 0.22);
      ctx.fillStyle = bottomBoost;
      ctx.fillRect(0, 0, width, height);
    }
    ctx.restore();
  }

  // Scale factor mapping editor pt/px sizes cleanly onto HD canvas
  const unitScale = Math.min(width, height) / 480;
  const sorted = [...(adapted.elements || [])].sort((a, b) => (a.zIndex ?? 1) - (b.zIndex ?? 1));

  for (const el of sorted) {
    await drawPosterElement(ctx, el, width, height, unitScale, pal, Boolean(adapted.backgroundImageUrl));
  }

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Could not encode poster image.'));
      },
      mimeType,
      mimeType === 'image/jpeg' ? 0.93 : undefined
    );
  });
}

async function drawPosterElement(
  ctx: CanvasRenderingContext2D,
  el: PosterElement,
  canvasW: number,
  canvasH: number,
  unitScale: number,
  pal: ReturnType<typeof getPosterPalette>,
  hasBgPhoto: boolean
): Promise<void> {
  const x = (el.x / 100) * canvasW;
  const y = (el.y / 100) * canvasH;
  const w = (el.w / 100) * canvasW;
  const h = (el.h / 100) * canvasH;
  const rad = (el.borderRadius ?? 14) * (unitScale * 0.72);
  const fontFam = canvasFontFamily(el.fontFamily || pal.font);

  ctx.save();
  ctx.globalAlpha = typeof el.opacity === 'number' ? Math.max(0.05, Math.min(1, el.opacity)) : 1;

  if (el.kind === 'shape') {
    ctx.fillStyle = el.bgColor || pal.accent;
    if (el.shapeType === 'circle') {
      ctx.beginPath();
      ctx.ellipse(x + w / 2, y + h / 2, Math.abs(w / 2), Math.abs(h / 2), 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      drawRoundedRectPath(ctx, x, y, w, h, el.shapeType === 'line' ? h / 2 : rad);
      ctx.fill();
    }
  } else if (el.kind === 'image' && el.imageUrl) {
    const img = await loadImage(el.imageUrl);
    if (img) {
      drawFittedImage(ctx, img, x, y, w, h, el.imageFit || 'cover', rad);
      if (el.borderColor) {
        ctx.strokeStyle = el.borderColor;
        ctx.lineWidth = Math.max(2, unitScale * 1.1);
        drawRoundedRectPath(ctx, x, y, w, h, rad);
        ctx.stroke();
      }
    }
  } else if (el.kind === 'badge' || el.kind === 'cta') {
    const fill = el.bgColor || pal.accent;
    const pillRadius = el.kind === 'cta' || el.kind === 'badge' ? Math.min(w, h) / 2 : rad;
    drawRoundedRectPath(ctx, x, y, w, h, pillRadius);
    ctx.fillStyle = fill;
    ctx.fill();
    if (el.borderColor && el.kind === 'badge') {
      ctx.strokeStyle = el.borderColor;
      ctx.lineWidth = Math.max(1.5, unitScale * 0.9);
      ctx.stroke();
    }
    drawTextBlock({
      ctx,
      text: el.text || '',
      x: x + w * 0.08,
      y: y + h * 0.08,
      w: w * 0.84,
      h: h * 0.84,
      fontSizePx: (el.fontSize || 14) * unitScale * 1.08,
      fontFamily: fontFam,
      fontWeight: '800',
      color: el.textColor || pal.accentText,
      align: el.align || 'center',
      vAlign: 'middle',
      uppercase: el.kind === 'badge',
    });
  } else if (el.kind === 'card') {
    drawRoundedRectPath(ctx, x, y, w, h, rad);
    ctx.fillStyle = el.bgColor || pal.surface;
    ctx.fill();
    ctx.strokeStyle = el.borderColor || pal.surfaceBorder;
    ctx.lineWidth = Math.max(1.5, unitScale * 0.9);
    ctx.stroke();

    // Accent strip
    const padX = Math.max(18, w * 0.055);
    const padY = Math.max(14, h * 0.14);
    ctx.fillStyle = el.accentColor || pal.accent;
    drawRoundedRectPath(ctx, x + padX, y + padY, Math.min(64 * unitScale * 0.5, w * 0.18), 5 * unitScale * 0.55, 4);
    ctx.fill();

    let curY = y + padY + 12 * unitScale * 0.55;
    if (el.label?.trim()) {
      const labelSize = Math.max(16, (el.fontSize || 14) * unitScale * 0.95);
      drawTextBlock({
        ctx,
        text: el.label,
        x: x + padX,
        y: curY,
        w: w - padX * 2,
        h: labelSize * 1.4,
        fontSizePx: labelSize,
        fontFamily: fontFam,
        fontWeight: '800',
        color: el.accentColor || pal.accent,
        align: el.align || 'left',
        uppercase: true,
      });
      curY += labelSize * 1.38;
    }
    if (el.text?.trim()) {
      const bodySize = Math.max(18, (el.fontSize || 15) * unitScale * 1.08);
      drawTextBlock({
        ctx,
        text: el.text,
        x: x + padX,
        y: curY,
        w: w - padX * 2,
        h: Math.max(20, y + h - curY - padY * 0.5),
        fontSizePx: bodySize,
        fontFamily: fontFam,
        fontWeight: '600',
        color: el.textColor || pal.text,
        align: el.align || 'left',
      });
    }
  } else if (el.kind === 'heading' || el.kind === 'text') {
    const scaleMult = el.kind === 'heading' ? 1.24 : 1.08;
    drawTextBlock({
      ctx,
      text: el.text || '',
      x,
      y,
      w,
      h,
      fontSizePx: (el.fontSize || (el.kind === 'heading' ? 38 : 17)) * unitScale * scaleMult,
      fontFamily: fontFam,
      fontWeight: el.kind === 'heading' ? (el.fontWeight === 'normal' ? '500' : '800') : el.fontWeight === 'bold' ? '700' : '400',
      italic: Boolean(el.italic),
      color: el.textColor || (el.kind === 'heading' ? pal.text : pal.muted),
      align: el.align || 'left',
      lineHeightRatio: el.kind === 'heading' ? 1.12 : 1.34,
      shadow: hasBgPhoto && el.kind === 'heading',
    });
  }

  ctx.restore();
}

export async function downloadPosterImage(
  poster: PosterData,
  title: string,
  ratio: PosterAspectRatio = poster.aspectRatio,
  format: 'png' | 'jpg' = 'png'
): Promise<void> {
  const mimeType = format === 'jpg' ? 'image/jpeg' : 'image/png';
  const blob = await renderPosterToBlob(poster, ratio, mimeType);
  const ratioSlug = ratio.replace(':', 'x');
  const slug =
    title
      .trim()
      .replace(/[^a-zA-Z0-9à-ỹÀ-Ỹ_\s-]+/g, '')
      .replace(/\s+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'kk-poster';
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${slug}-${ratioSlug}.${format}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

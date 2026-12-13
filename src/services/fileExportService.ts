import type { CreatedArtifact, DocSectionItem, ImageStudioState, Language, SheetData, SlideItem } from '../types/app';

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function safeFileSlug(title: string): string {
  return (
    title
      .trim()
      .replace(/[^a-zA-Z0-9à-ỹÀ-Ỹ_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'learn-with-kk'
  );
}

/* --------------------------------------------------------------------------
   1. PowerPoint (.pptx) Export & Import
   -------------------------------------------------------------------------- */

export async function exportArtifactToPptx(artifact: CreatedArtifact): Promise<void> {
  const PptxGenJSMod = await import('pptxgenjs');
  const PptxGenJS = PptxGenJSMod.default || PptxGenJSMod;
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_16x9';
  pptx.author = 'Learn with KK (Local AI)';
  pptx.title = artifact.title;

  const isLight = artifact.themePalette === 'paper';
  const bgHex = isLight ? 'F8F6F0' : '121418';
  const titleHex = isLight ? '15181E' : 'F4F2EA';
  const bodyHex = isLight ? '3C424E' : 'B8BEC9';
  const accentHex = artifact.themePalette === 'amber' ? 'F0A93E' : artifact.themePalette === 'sage' ? '2EBD8E' : 'D9F05B';

  const slides = artifact.slides || [];
  slides.forEach((sl, idx) => {
    const slide = pptx.addSlide();
    slide.background = { color: bgHex };

    // Top accent bar
    slide.addShape(pptx.ShapeType.rect, {
      x: 0.6,
      y: 0.55,
      w: 1.1,
      h: 0.08,
      fill: { color: accentHex },
    });

    slide.addText(sl.title, {
      x: 0.6,
      y: 0.8,
      w: 11.8,
      h: 0.85,
      fontSize: idx === 0 ? 30 : 24,
      bold: true,
      color: titleHex,
      fontFace: 'Arial',
    });

    if (sl.subtitle) {
      slide.addText(sl.subtitle, {
        x: 0.6,
        y: 1.65,
        w: 11.5,
        h: 0.45,
        fontSize: 13,
        color: accentHex,
        fontFace: 'Arial',
      });
    }

    const bulletObjects = sl.bullets.map((b) => ({
      text: b,
      options: { bullet: true, breakLine: true, paraSpaceAfter: 10 },
    }));

    if (bulletObjects.length > 0) {
      slide.addText(bulletObjects, {
        x: 0.7,
        y: 2.35,
        w: 11.6,
        h: 4.3,
        fontSize: 16,
        color: bodyHex,
        valign: 'top',
        fontFace: 'Arial',
      });
    }

    if (sl.notes) {
      slide.addNotes(sl.notes);
    }
  });

  await pptx.writeFile({ fileName: `${safeFileSlug(artifact.title)}.pptx` });
}

/* --------------------------------------------------------------------------
   2. Word (.docx) & Google Docs Export
   -------------------------------------------------------------------------- */

export async function exportArtifactToDocx(artifact: CreatedArtifact): Promise<void> {
  const docx = await import('docx');
  const { Document, Packer, Paragraph, TextRun, HeadingLevel } = docx;

  const children: InstanceType<typeof Paragraph>[] = [
    new Paragraph({
      text: artifact.title,
      heading: HeadingLevel.TITLE,
      spacing: { after: 240 },
    }),
  ];

  for (const sec of artifact.docSections || []) {
    children.push(
      new Paragraph({
        text: sec.heading,
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 280, after: 140 },
      })
    );

    for (const p of sec.paragraphs) {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: p, size: 24 })],
          spacing: { after: 140 },
        })
      );
    }

    if (sec.callout) {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: `★ ${sec.callout}`, italics: true, bold: true, size: 23 })],
          spacing: { before: 100, after: 160 },
        })
      );
    }

    for (const b of sec.bullets || []) {
      children.push(
        new Paragraph({
          text: b,
          bullet: { level: 0 },
          spacing: { after: 90 },
        })
      );
    }
  }

  const doc = new Document({
    creator: 'Learn with KK',
    title: artifact.title,
    sections: [{ children }],
  });

  const blob = await Packer.toBlob(doc);
  triggerDownload(blob, `${safeFileSlug(artifact.title)}.docx`);
}

export function buildGoogleDocsRichHtml(artifact: CreatedArtifact): string {
  const sectionsHtml = (artifact.docSections || [])
    .map((sec) => {
      const paras = sec.paragraphs.map((p) => `<p style="line-height:1.6;margin:8px 0;">${p}</p>`).join('');
      const callout = sec.callout
        ? `<blockquote style="border-left:4px solid #2ebd8e;padding:8px 14px;background:#f4f7f5;margin:12px 0;"><strong>${sec.callout}</strong></blockquote>`
        : '';
      const bullets =
        sec.bullets && sec.bullets.length > 0
          ? `<ul>${sec.bullets.map((b) => `<li style="margin:6px 0;">${b}</li>`).join('')}</ul>`
          : '';
      return `<h2 style="margin-top:22px;color:#15181e;">${sec.heading}</h2>${paras}${callout}${bullets}`;
    })
    .join('');

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${artifact.title}</title></head><body style="font-family:Arial,sans-serif;max-width:760px;margin:32px auto;color:#1c2026;"><h1>${artifact.title}</h1>${sectionsHtml}</body></html>`;
}

export async function copyRichDocAndOpenGoogleDocs(artifact: CreatedArtifact): Promise<void> {
  const html = buildGoogleDocsRichHtml(artifact);
  const plain = [
    artifact.title,
    ...(artifact.docSections || []).flatMap((s) => [s.heading, ...s.paragraphs, ...(s.bullets || []).map((b) => `• ${b}`)]),
  ].join('\n\n');

  try {
    if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
      const item = new ClipboardItem({
        'text/html': new Blob([html], { type: 'text/html' }),
        'text/plain': new Blob([plain], { type: 'text/plain' }),
      });
      await navigator.clipboard.write([item]);
    } else {
      await navigator.clipboard.writeText(plain);
    }
  } catch {
    // clipboard permission fallback
  }

  window.open('https://docs.new', '_blank', 'noopener,noreferrer');
}

/* --------------------------------------------------------------------------
   3. Excel (.xlsx) Export
   -------------------------------------------------------------------------- */

export async function exportArtifactToXlsx(artifact: CreatedArtifact): Promise<void> {
  const XLSX = await import('xlsx');
  const sheetData = artifact.sheet || { sheetName: 'Study_Sheet', headers: ['Term', 'Definition'], rows: [] };
  const aoa = [sheetData.headers, ...sheetData.rows];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = sheetData.headers.map((_, idx) => ({ wch: idx === 4 ? 54 : idx === 1 ? 28 : 18 }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, (sheetData.sheetName || 'Study').slice(0, 31));
  XLSX.writeFile(wb, `${safeFileSlug(artifact.title)}.xlsx`);
}

/* --------------------------------------------------------------------------
   4. High-DPI Canvas Image Studio Renderer & PNG Export (No Video)
   -------------------------------------------------------------------------- */

export async function renderImageStudioToCanvas(
  canvas: HTMLCanvasElement,
  state: ImageStudioState
): Promise<void> {
  const width = state.aspectRatio === '1:1' ? 1080 : state.aspectRatio === '4:3' ? 1200 : 1440;
  const height = state.aspectRatio === '1:1' ? 1080 : state.aspectRatio === '4:3' ? 900 : 810;
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const palettes = {
    citrus: { bg1: '#101216', bg2: '#1A1E24', accent: '#D9F05B', secondary: '#2EBD8E', ink: '#F5F3EC', sub: '#A3AAB8', card: '#1E222A' },
    amber: { bg1: '#14110E', bg2: '#211B15', accent: '#F0A93E', secondary: '#E07A48', ink: '#F7F3EB', sub: '#B8ACA0', card: '#251F19' },
    sage: { bg1: '#0E1513', bg2: '#16221F', accent: '#2EBD8E', secondary: '#9CE37D', ink: '#F1F7F4', sub: '#9DB5AC', card: '#1B2A26' },
    alabaster: { bg1: '#F7F5EE', bg2: '#EAE6DA', accent: '#156F54', secondary: '#C96A1B', ink: '#14171C', sub: '#4E5561', card: '#FFFFFF' },
  };
  const pal = palettes[state.palette] || palettes.citrus;

  ctx.save();
  ctx.filter = `brightness(${state.filters.brightness}%) contrast(${state.filters.contrast}%) saturate(${state.filters.saturate}%) invert(${state.filters.invert}%)`;

  // If user uploaded an image for editing, render it with smart framing + overlays
  if (state.baseImageDataUrl) {
    const img = await new Promise<HTMLImageElement | null>((resolve) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => resolve(null);
      el.src = state.baseImageDataUrl!;
    });

    ctx.fillStyle = pal.bg1;
    ctx.fillRect(0, 0, width, height);

    if (img) {
      const scale = Math.min((width * 0.92) / img.width, (height * 0.72) / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      const dx = (width - dw) / 2;
      const dy = 110 + (height * 0.72 - dh) / 2;
      ctx.drawImage(img, dx, dy, dw, dh);
    }

    // Top studio title bar & bottom AI annotation strip
    ctx.fillStyle = pal.card;
    ctx.fillRect(0, 0, width, 96);
    ctx.fillStyle = pal.accent;
    ctx.font = 'bold 28px "Space Grotesk", sans-serif';
    ctx.fillText(state.title.slice(0, 56), 44, 58);

    if (state.captionBadge) {
      ctx.fillStyle = pal.card;
      ctx.fillRect(44, height - 92, width - 88, 60);
      ctx.strokeStyle = pal.accent;
      ctx.lineWidth = 2;
      ctx.strokeRect(44, height - 92, width - 88, 60);
      ctx.fillStyle = pal.ink;
      ctx.font = '600 20px "Be Vietnam Pro", sans-serif';
      ctx.fillText(`★ ${state.captionBadge}`, 68, height - 54);
    }
    ctx.restore();
    return;
  }

  // Synthesized Educational Visual (Infographic / Mindmap / Diagram / Poster)
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, pal.bg1);
  grad.addColorStop(1, pal.bg2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle decorative studio circles
  ctx.beginPath();
  ctx.arc(width - 140, 130, 190, 0, Math.PI * 2);
  ctx.fillStyle = pal.accent + '14';
  ctx.fill();

  // Header
  ctx.fillStyle = pal.accent;
  ctx.fillRect(64, 54, 72, 6);

  ctx.fillStyle = pal.ink;
  ctx.font = '700 38px "Space Grotesk", sans-serif';
  ctx.fillText(state.title.slice(0, 48), 64, 110);

  ctx.fillStyle = pal.sub;
  ctx.font = '500 19px "Be Vietnam Pro", sans-serif';
  ctx.fillText(state.subtitle.slice(0, 92), 64, 146);

  const nodes = state.nodes.slice(0, 5);

  if (state.style === 'mindmap') {
    const cx = width / 2;
    const cy = height / 2 + 45;
    const angles = [-2.4, -0.7, 0.55, 2.35, 1.52];

    nodes.forEach((node, idx) => {
      const ang = angles[idx % angles.length];
      const rx = cx + Math.cos(ang) * (width * 0.29);
      const ry = cy + Math.sin(ang) * (height * 0.25);

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(rx, ry);
      ctx.strokeStyle = pal.accent + '77';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      const bw = 310;
      const bh = 112;
      ctx.fillStyle = pal.card;
      ctx.beginPath();
      ctx.roundRect(rx - bw / 2, ry - bh / 2, bw, bh, 16);
      ctx.fill();
      ctx.strokeStyle = pal.accent + '55';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = pal.accent;
      ctx.font = '700 17px "Be Vietnam Pro", sans-serif';
      ctx.fillText(node.label.slice(0, 28), rx - bw / 2 + 18, ry - bh / 2 + 32);

      ctx.fillStyle = pal.ink;
      ctx.font = '400 13.5px "Be Vietnam Pro", sans-serif';
      wrapCanvasText(ctx, node.detail, rx - bw / 2 + 18, ry - bh / 2 + 56, bw - 34, 19, 2);
    });

    // Center hub
    ctx.fillStyle = pal.accent;
    ctx.beginPath();
    ctx.roundRect(cx - 135, cy - 46, 270, 92, 46);
    ctx.fill();
    ctx.fillStyle = '#101216';
    ctx.font = '700 19px "Space Grotesk", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.title.slice(0, 24), cx, cy + 7);
    ctx.textAlign = 'left';
  } else {
    // Structured Infographic / Diagram Grid
    const cols = nodes.length <= 3 ? nodes.length : 2;
    const startY = 186;
    const gap = 22;
    const cardW = (width - 128 - gap * (cols - 1)) / cols;
    const rows = Math.ceil(nodes.length / cols);
    const cardH = Math.min(185, (height - startY - 90 - gap * (rows - 1)) / Math.max(1, rows));

    nodes.forEach((node, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const x = 64 + col * (cardW + gap);
      const y = startY + row * (cardH + gap);

      ctx.fillStyle = pal.card;
      ctx.beginPath();
      ctx.roundRect(x, y, cardW, cardH, 18);
      ctx.fill();
      ctx.strokeStyle = pal.sub + '33';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = idx % 2 === 0 ? pal.accent : pal.secondary;
      ctx.font = '700 20px "Space Grotesk", sans-serif';
      ctx.fillText(`0${idx + 1} · ${node.label.slice(0, 32)}`, x + 24, y + 40);

      ctx.fillStyle = pal.ink;
      ctx.font = '400 16px "Be Vietnam Pro", sans-serif';
      wrapCanvasText(ctx, node.detail, x + 24, y + 74, cardW - 48, 24, 3);
    });
  }

  // Footer badge
  ctx.fillStyle = pal.sub;
  ctx.font = '500 14px "JetBrains Mono", monospace';
  ctx.fillText(state.captionBadge || 'Learn with KK · Free & Open-Source Local AI', 64, height - 32);

  ctx.restore();
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
): void {
  const words = text.split(' ');
  let line = '';
  let lineIdx = 0;

  for (let n = 0; n < words.length; n++) {
    const testLine = line + words[n] + ' ';
    if (ctx.measureText(testLine).width > maxWidth && n > 0) {
      ctx.fillText(line.trim(), x, y + lineIdx * lineHeight);
      line = words[n] + ' ';
      lineIdx++;
      if (lineIdx >= maxLines) return;
    } else {
      line = testLine;
    }
  }
  if (line.trim() && lineIdx < maxLines) {
    ctx.fillText(line.trim(), x, y + lineIdx * lineHeight);
  }
}

export function downloadCanvasAsPng(canvas: HTMLCanvasElement, title: string): void {
  canvas.toBlob((blob) => {
    if (blob) triggerDownload(blob, `${safeFileSlug(title)}.png`);
  }, 'image/png');
}

/* --------------------------------------------------------------------------
   5. Upload & Parse Existing Files for Local AI Editing (No Video!)
   -------------------------------------------------------------------------- */

export async function parseUploadedFileToArtifact(
  file: File,
  lang: Language
): Promise<CreatedArtifact> {
  const lowerName = file.name.toLowerCase();
  if (file.type.startsWith('video/') || /\.(mp4|mov|avi|mkv|webm|flv|m4v)$/.test(lowerName)) {
    throw new Error('VIDEO_NOT_SUPPORTED');
  }

  const now = Date.now();
  const baseTitle = file.name.replace(/\.[^.]+$/, '');

  // PPTX Upload Parser
  if (lowerName.endsWith('.pptx')) {
    const JSZipMod = await import('jszip');
    const JSZip = JSZipMod.default || JSZipMod;
    const zip = await JSZip.loadAsync(await file.arrayBuffer());
    const slideFiles = Object.keys(zip.files)
      .filter((k) => /^ppt\/slides\/slide\d+\.xml$/.test(k))
      .sort((a, b) => {
        const na = parseInt(a.match(/\d+/)?.[0] || '0', 10);
        const nb = parseInt(b.match(/\d+/)?.[0] || '0', 10);
        return na - nb;
      });

    const slides: SlideItem[] = [];
    for (let i = 0; i < slideFiles.length; i++) {
      const xml = await zip.files[slideFiles[i]].async('string');
      const matches = Array.from(xml.matchAll(/<a:t>([^<]+)<\/a:t>/g)).map((m) => m[1].trim()).filter(Boolean);
      slides.push({
        id: `up_sl_${i + 1}`,
        title: matches[0] || `Slide ${i + 1}`,
        bullets: matches.slice(1).length > 0 ? matches.slice(1, 7) : [lang === 'vi' ? '(Nội dung slide đã tải lên)' : '(Uploaded slide content)'],
      });
    }

    return {
      id: `art_up_${crypto.randomUUID().slice(0, 8)}`,
      title: baseTitle,
      format: 'pptx',
      mode: 'edited',
      prompt: `Uploaded ${file.name}`,
      slides: slides.length > 0 ? slides : [{ id: 'sl_1', title: baseTitle, bullets: ['Ready for AI editing'] }],
      themePalette: 'obsidian',
      editCount: 0,
      createdAt: now,
      updatedAt: now,
    };
  }

  // DOCX Upload Parser
  if (lowerName.endsWith('.docx')) {
    const mammoth = await import('mammoth/mammoth.browser').catch(() => import('mammoth'));
    const extracted = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
    const lines = extracted.value
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean);

    const docSections: DocSectionItem[] = [
      {
        id: 'up_sec_1',
        heading: lines[0] || baseTitle,
        paragraphs: lines.slice(1, 10).length > 0 ? lines.slice(1, 10) : [extracted.value.slice(0, 600) || baseTitle],
      },
    ];

    return {
      id: `art_up_${crypto.randomUUID().slice(0, 8)}`,
      title: baseTitle,
      format: 'docx',
      mode: 'edited',
      prompt: `Uploaded ${file.name}`,
      docSections,
      editCount: 0,
      createdAt: now,
      updatedAt: now,
    };
  }

  // XLSX / CSV Upload Parser
  if (lowerName.endsWith('.xlsx') || lowerName.endsWith('.xls') || lowerName.endsWith('.csv')) {
    const XLSX = await import('xlsx');
    const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
    const firstSheetName = wb.SheetNames[0] || 'Sheet1';
    const ws = wb.Sheets[firstSheetName];
    const aoa = XLSX.utils.sheet_to_json<string[]>(ws, { header: 1 });
    const headers = (aoa[0] || ['Column A', 'Column B']).map((c) => String(c ?? ''));
    const rows = aoa.slice(1, 40).map((r) => headers.map((_, idx) => String(r?.[idx] ?? '')));

    const sheet: SheetData = {
      sheetName: firstSheetName,
      headers,
      rows,
    };

    return {
      id: `art_up_${crypto.randomUUID().slice(0, 8)}`,
      title: baseTitle,
      format: 'xlsx',
      mode: 'edited',
      prompt: `Uploaded ${file.name}`,
      sheet,
      editCount: 0,
      createdAt: now,
      updatedAt: now,
    };
  }

  // Image Upload Parser (.png, .jpg, .jpeg, .webp, .svg)
  if (file.type.startsWith('image/') || /\.(png|jpg|jpeg|webp|svg|gif)$/.test(lowerName)) {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Failed to read image'));
      reader.readAsDataURL(file);
    });

    return {
      id: `art_up_${crypto.randomUUID().slice(0, 8)}`,
      title: baseTitle,
      format: 'image',
      mode: 'edited',
      prompt: `Uploaded ${file.name}`,
      imageState: {
        style: 'photo_edit',
        title: baseTitle,
        subtitle: file.name,
        nodes: [],
        palette: 'citrus',
        aspectRatio: '16:9',
        baseImageDataUrl: dataUrl,
        filters: { brightness: 100, contrast: 100, saturate: 100, invert: 0 },
        captionBadge: lang === 'vi' ? 'Ảnh đã tải lên · Sẵn sàng chỉnh sửa AI' : 'Uploaded Image · Ready for AI Editing',
      },
      editCount: 0,
      createdAt: now,
      updatedAt: now,
    };
  }

  // HTML / TXT / Markdown -> Google Docs Studio format
  const text = await file.text();
  const stripped = text.replace(/<[^>]+>/g, '\n');
  const paras = stripped
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .slice(0, 14);

  return {
    id: `art_up_${crypto.randomUUID().slice(0, 8)}`,
    title: baseTitle,
    format: 'gdocs',
    mode: 'edited',
    prompt: `Uploaded ${file.name}`,
    docSections: [
      {
        id: 'up_gdoc_1',
        heading: baseTitle,
        paragraphs: paras.length > 0 ? paras : [baseTitle],
      },
    ],
    editCount: 0,
    createdAt: now,
    updatedAt: now,
  };
}

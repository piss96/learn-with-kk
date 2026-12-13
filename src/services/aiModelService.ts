import type { AiEngineStatus, Language, OfficeDocument, OfficeFormat, SheetData, SlideData } from '../types/app';

export const CLOUDFLARE_MODEL_ID = '@cf/google/gemma-4-26b-a4b-it';
export const PUTER_FALLBACK_MODEL = 'google/gemini-3.8-flash';
const PUTER_SCRIPT_URL = 'https://js.puter.com/v2/';

interface PuterWindow extends Window {
  puter?: {
    ai?: {
      chat: (...args: unknown[]) => Promise<unknown>;
    };
  };
}

let puterLoadPromise: Promise<void> | null = null;
let cloudflareAvailable: boolean | null = null;
let activeCloudLabel = 'Gemma 4 26B (Cloudflare Edge)';
let activeCloudModelId = CLOUDFLARE_MODEL_ID;

export function getInitialAiStatus(): AiEngineStatus {
  return {
    phase: 'checking',
    backend: 'none',
    statusText: 'Connecting to cloud AI...',
    modelId: CLOUDFLARE_MODEL_ID,
    modelLabel: 'Gemma 4 26B (Cloudflare Edge)',
  };
}

export async function probeCloudAiStatus(onStatus: (status: AiEngineStatus) => void): Promise<void> {
  try {
    const res = await fetch('/api/ai', { method: 'GET', cache: 'no-store' });
    if (res.ok) {
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        const data = (await res.json()) as {
          ok?: boolean;
          model?: string;
          modelLabel?: string;
        };
        if (data.ok) {
          cloudflareAvailable = true;
          activeCloudLabel = data.modelLabel || 'Gemma 4 26B (Cloudflare Edge)';
          activeCloudModelId = data.model || CLOUDFLARE_MODEL_ID;
          onStatus({
            phase: 'ready',
            backend: 'cloudflare',
            statusText: 'Instant cloud GPU inference — zero local downloads.',
            modelId: activeCloudModelId,
            modelLabel: activeCloudLabel,
          });
          return;
        }
      }
    }
  } catch {
    // Endpoint not mounted (e.g. static localhost dev or third-party host)
  }

  cloudflareAvailable = false;
  activeCloudLabel = 'Gemini 3.8 Flash (Puter Cloud)';
  activeCloudModelId = PUTER_FALLBACK_MODEL;
  onStatus({
    phase: 'ready',
    backend: 'puter',
    statusText: 'Cloud AI standby via Puter Serverless (zero download, runs remotely).',
    modelId: PUTER_FALLBACK_MODEL,
    modelLabel: activeCloudLabel,
  });
}

function loadPuterSdk(): Promise<void> {
  const win = window as PuterWindow;
  if (win.puter?.ai?.chat) return Promise.resolve();
  if (puterLoadPromise) return puterLoadPromise;

  puterLoadPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${PUTER_SCRIPT_URL}"]`);
    if (existing) {
      const check = () => {
        if ((window as PuterWindow).puter?.ai?.chat) resolve();
        else setTimeout(check, 80);
      };
      check();
      return;
    }

    const script = document.createElement('script');
    script.src = PUTER_SCRIPT_URL;
    script.async = true;
    script.onload = () => {
      if ((window as PuterWindow).puter?.ai?.chat) resolve();
      else reject(new Error('Puter Cloud SDK loaded without AI interface.'));
    };
    script.onerror = () => reject(new Error('Could not reach Puter Cloud SDK (js.puter.com).'));
    document.head.appendChild(script);
  }).finally(() => {
    if (!(window as PuterWindow).puter?.ai?.chat) {
      puterLoadPromise = null;
    }
  });

  return puterLoadPromise;
}

function extractPuterResponseText(raw: unknown): string {
  if (!raw) return '';
  if (typeof raw === 'string') return raw.trim();
  const obj = raw as {
    text?: string;
    message?: { content?: string | Array<{ text?: string }> };
    choices?: Array<{ message?: { content?: string } }>;
  };
  if (typeof obj.text === 'string' && obj.text.trim()) return obj.text.trim();
  if (typeof obj.message?.content === 'string' && obj.message.content.trim()) {
    return obj.message.content.trim();
  }
  if (Array.isArray(obj.message?.content)) {
    const joined = obj.message.content.map((p) => p?.text || '').join('').trim();
    if (joined) return joined;
  }
  const choiceContent = obj.choices?.[0]?.message?.content;
  if (typeof choiceContent === 'string' && choiceContent.trim()) return choiceContent.trim();
  return String(raw).trim();
}

async function runViaCloudflareApi(params: {
  systemPrompt: string;
  userPrompt: string;
  imageDataUrl?: string;
  maxTokens: number;
}): Promise<{ text: string; modelLabel: string }> {
  const res = await fetch('/api/ai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemPrompt: params.systemPrompt,
      userPrompt: params.userPrompt,
      imageDataUrl: params.imageDataUrl,
      maxTokens: params.maxTokens,
    }),
  });

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error('CLOUDFLARE_API_UNAVAILABLE');
  }

  const data = (await res.json()) as {
    text?: string;
    modelLabel?: string;
    error?: string;
  };

  if (!res.ok || !data.text) {
    throw new Error(data.error || `Cloudflare AI error (${res.status})`);
  }

  return {
    text: data.text.trim(),
    modelLabel: data.modelLabel || 'Gemma 4 26B (Cloudflare Edge)',
  };
}

async function runViaPuterCloud(params: {
  systemPrompt: string;
  userPrompt: string;
  imageDataUrl?: string;
}): Promise<{ text: string; modelLabel: string }> {
  await loadPuterSdk();
  const puterAi = (window as PuterWindow).puter?.ai;
  if (!puterAi?.chat) {
    throw new Error('Puter Cloud AI is unavailable in this browser.');
  }

  let response: unknown;
  if (params.imageDataUrl) {
    const combinedPrompt = `${params.systemPrompt}\n\n${params.userPrompt}`;
    response = await puterAi.chat(combinedPrompt, params.imageDataUrl, {
      model: PUTER_FALLBACK_MODEL,
      normalize: true,
    });
  } else {
    response = await puterAi.chat(
      [
        { role: 'system', content: params.systemPrompt },
        { role: 'user', content: params.userPrompt },
      ],
      {
        model: PUTER_FALLBACK_MODEL,
        normalize: true,
      }
    );
  }

  const text = extractPuterResponseText(response)
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/<thought>[\s\S]*?<\/thought>/gi, '')
    .trim();

  if (!text) {
    throw new Error('Puter Cloud returned an empty response.');
  }

  return {
    text,
    modelLabel: 'Gemini 3.8 Flash (Puter Cloud)',
  };
}

async function runCloudAiInference(params: {
  systemPrompt: string;
  userPrompt: string;
  imageDataUrl?: string;
  maxTokens: number;
  onStatus: (status: AiEngineStatus) => void;
}): Promise<{ text: string; modelLabel: string }> {
  const preferredBackend = cloudflareAvailable === false ? 'puter' : 'cloudflare';
  params.onStatus({
    phase: 'running',
    backend: preferredBackend,
    statusText:
      preferredBackend === 'cloudflare'
        ? 'Running on Cloudflare Edge GPU (Gemma 4 26B)...'
        : 'Running on Puter Cloud (Gemini 3.8 Flash)...',
    modelId: preferredBackend === 'cloudflare' ? activeCloudModelId : PUTER_FALLBACK_MODEL,
    modelLabel: preferredBackend === 'cloudflare' ? activeCloudLabel : 'Gemini 3.8 Flash (Puter Cloud)',
  });

  // 1. Primary: Cloudflare Pages Function -> Cloudflare Workers AI (Gemma 4 26B)
  let cfError = '';
  if (cloudflareAvailable !== false) {
    try {
      const result = await runViaCloudflareApi(params);
      cloudflareAvailable = true;
      activeCloudLabel = result.modelLabel;
      params.onStatus({
        phase: 'ready',
        backend: 'cloudflare',
        statusText: 'Instant cloud GPU inference — zero local downloads.',
        modelId: activeCloudModelId,
        modelLabel: result.modelLabel,
      });
      return result;
    } catch (err) {
      cfError = err instanceof Error ? err.message : String(err);
      if (cfError === 'CLOUDFLARE_API_UNAVAILABLE') {
        cloudflareAvailable = false;
      }
    }
  }

  // 2. Automatic Cloud Backup: Puter Cloud AI (Gemini 3.8 Flash)
  try {
    params.onStatus({
      phase: 'running',
      backend: 'puter',
      statusText: 'Routing via Puter Cloud backup (Gemini 3.8 Flash)...',
      modelId: PUTER_FALLBACK_MODEL,
      modelLabel: 'Gemini 3.8 Flash (Puter Cloud)',
    });
    const backup = await runViaPuterCloud(params);
    params.onStatus({
      phase: 'ready',
      backend: 'puter',
      statusText: 'Connected via Puter Cloud backup — zero local downloads.',
      modelId: PUTER_FALLBACK_MODEL,
      modelLabel: backup.modelLabel,
    });
    return backup;
  } catch (puterErr) {
    const puterMsg = puterErr instanceof Error ? puterErr.message : String(puterErr);
    const combined = cfError && cfError !== 'CLOUDFLARE_API_UNAVAILABLE'
      ? `Cloudflare Edge: ${cfError}. Backup cloud: ${puterMsg}`
      : `Cloud AI request failed: ${puterMsg}`;
    params.onStatus({
      phase: 'error',
      backend: 'none',
      statusText: combined,
      modelId: activeCloudModelId,
      modelLabel: activeCloudLabel,
    });
    throw new Error(combined);
  }
}

/* --------------------------------------------------------------------------
   Tolerant Parsers for Clean Structured Office & Homework Outputs
   -------------------------------------------------------------------------- */

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function inlineMarkdownToHtml(line: string): string {
  return escapeHtml(line)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>');
}

function stripCodeFences(raw: string): string {
  return raw.replace(/^```[a-zA-Z0-9_-]*\s*/gm, '').replace(/^```\s*$/gm, '').trim();
}

function parseSlidesFromText(raw: string, fallbackTitle: string): SlideData[] {
  const lines = stripCodeFences(raw)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const slides: SlideData[] = [];
  let current: SlideData | null = null;

  for (const line of lines) {
    if (line === '---' || line === '***') continue;
    const headingMatch = line.match(/^#{1,3}\s+(.+)$/) || line.match(/^slide\s*\d+[:.-]\s*(.+)$/i);
    if (headingMatch) {
      if (current) slides.push(current);
      current = {
        id: `sl_${slides.length + 1}_${crypto.randomUUID().slice(0, 4)}`,
        title: headingMatch[1].replace(/\*\*/g, '').trim(),
        subtitle: '',
        bullets: [],
        theme: 'obsidian',
      };
      continue;
    }

    if (!current) {
      current = {
        id: `sl_1_${crypto.randomUUID().slice(0, 4)}`,
        title: fallbackTitle,
        subtitle: '',
        bullets: [],
        theme: 'obsidian',
      };
    }

    if (line.startsWith('>') && !current.subtitle) {
      current.subtitle = line.replace(/^>\s*/, '').replace(/\*\*/g, '').trim();
    } else if (/^[-*•]\s+|^\d+[.)]\s+/.test(line)) {
      current.bullets.push(line.replace(/^[-*•]\s+|^\d+[.)]\s+/, '').replace(/\*\*/g, '').trim());
    } else if (!current.subtitle && current.bullets.length === 0 && line.length < 95) {
      current.subtitle = line.replace(/\*\*/g, '').trim();
    } else {
      current.bullets.push(line.replace(/\*\*/g, '').trim());
    }
  }

  if (current) slides.push(current);

  const cleaned = slides
    .filter((s) => s.title || s.bullets.length > 0)
    .map((s, idx) => ({
      ...s,
      title: s.title || `Slide ${idx + 1}`,
      bullets: s.bullets.length > 0 ? s.bullets.slice(0, 6) : [fallbackTitle],
    }));

  return cleaned.length > 0
    ? cleaned
    : [{ id: 'sl_1', title: fallbackTitle, subtitle: '', bullets: [raw.slice(0, 220) || fallbackTitle], theme: 'obsidian' }];
}

function parseMarkdownToWordHtml(raw: string, fallbackTitle: string): string {
  const lines = stripCodeFences(raw).split(/\r?\n/);
  const parts: string[] = [];
  let inUl = false;
  let inOl = false;

  const closeLists = () => {
    if (inUl) {
      parts.push('</ul>');
      inUl = false;
    }
    if (inOl) {
      parts.push('</ol>');
      inOl = false;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      closeLists();
      continue;
    }

    if (line.startsWith('### ')) {
      closeLists();
      parts.push(`<h3>${inlineMarkdownToHtml(line.slice(4))}</h3>`);
    } else if (line.startsWith('## ')) {
      closeLists();
      parts.push(`<h2>${inlineMarkdownToHtml(line.slice(3))}</h2>`);
    } else if (line.startsWith('# ')) {
      closeLists();
      parts.push(`<h1>${inlineMarkdownToHtml(line.slice(2))}</h1>`);
    } else if (/^[-*•]\s+/.test(line)) {
      if (inOl) {
        parts.push('</ol>');
        inOl = false;
      }
      if (!inUl) {
        parts.push('<ul>');
        inUl = true;
      }
      parts.push(`<li>${inlineMarkdownToHtml(line.replace(/^[-*•]\s+/, ''))}</li>`);
    } else if (/^\d+[.)]\s+/.test(line)) {
      if (inUl) {
        parts.push('</ul>');
        inUl = false;
      }
      if (!inOl) {
        parts.push('<ol>');
        inOl = true;
      }
      parts.push(`<li>${inlineMarkdownToHtml(line.replace(/^\d+[.)]\s+/, ''))}</li>`);
    } else {
      closeLists();
      parts.push(`<p>${inlineMarkdownToHtml(line)}</p>`);
    }
  }

  closeLists();
  return parts.length > 0 ? parts.join('') : `<h1>${escapeHtml(fallbackTitle)}</h1><p>${escapeHtml(raw)}</p>`;
}

function parseSheetFromText(raw: string, fallbackTitle: string): SheetData {
  const lines = stripCodeFences(raw)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !/^\|?[\s:-]+\|?$/.test(l));

  const parsedRows: string[][] = [];
  for (const line of lines) {
    if (line.includes('|')) {
      const cells = line
        .replace(/^\|/, '')
        .replace(/\|$/, '')
        .split('|')
        .map((c) => c.trim());
      if (cells.some(Boolean)) parsedRows.push(cells);
    } else if (line.includes(',')) {
      const cells = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
      if (cells.length >= 2) parsedRows.push(cells);
    }
  }

  if (parsedRows.length === 0) {
    return {
      sheetName: fallbackTitle.slice(0, 24) || 'Sheet1',
      rows: [
        ['Item', 'Notes'],
        [fallbackTitle, raw.slice(0, 180)],
      ],
    };
  }

  const maxCols = Math.max(2, ...parsedRows.map((r) => r.length));
  const normalized = parsedRows.slice(0, 40).map((r) => {
    const padded = [...r];
    while (padded.length < maxCols) padded.push('');
    return padded.slice(0, maxCols);
  });

  return {
    sheetName: fallbackTitle.replace(/[^a-zA-Z0-9_ ]/g, '').slice(0, 24) || 'Sheet1',
    rows: normalized,
  };
}

function serializeDocumentForAiEdit(doc: OfficeDocument): string {
  if (doc.format === 'pptx') {
    return (doc.slides || [])
      .map((s) => {
        const sub = s.subtitle ? `> ${s.subtitle}\n` : '';
        const bullets = s.bullets.map((b) => `- ${b}`).join('\n');
        return `# ${s.title}\n${sub}${bullets}`;
      })
      .join('\n\n');
  }
  if (doc.format === 'docx') {
    const parser = new DOMParser();
    const parsed = parser.parseFromString(doc.word?.html || '', 'text/html');
    return parsed.body.innerText.slice(0, 5000);
  }
  return (doc.sheet?.rows || [])
    .slice(0, 35)
    .map((r) => r.join(' | '))
    .join('\n');
}

/* --------------------------------------------------------------------------
   Public High-Level Cloud AI Operations (Office + Homework)
   -------------------------------------------------------------------------- */

export async function generateOfficeDocWithAi(params: {
  format: OfficeFormat;
  prompt: string;
  lang: Language;
  onStatus: (status: AiEngineStatus) => void;
}): Promise<OfficeDocument> {
  const { format, prompt, onStatus } = params;
  const formatInstruction =
    format === 'pptx'
      ? 'Create a crisp, presentation-ready 5 to 7 slide deck in the EXACT same language as the user prompt (Vietnamese or English). Format each slide strictly as:\n# Slide Title\n> Short subtitle\n- Bullet point 1\n- Bullet point 2\n- Bullet point 3\nOutput ONLY the slides with no intro or outro chatter.'
      : format === 'docx'
      ? 'Write a well-structured, polished document in the EXACT same language as the user prompt (Vietnamese or English) using clean Markdown (# Main Title, ## Section Headings, clear paragraphs, and - bullet lists). Output ONLY the document content with no preamble.'
      : 'Create a practical, accurate spreadsheet table in the EXACT same language as the user prompt (Vietnamese or English) using pipe-separated rows (Col1 | Col2 | Col3). Include a clear header row and 6-12 meaningful rows. Use Excel formulas like =SUM(B2:B7) or =B2*C2 where numeric totals apply. Output ONLY the table rows with no extra commentary.';

  const { text: raw } = await runCloudAiInference({
    systemPrompt: `You are KK Studio Office AI. Produce clean, ready-to-export office content.\n${formatInstruction}`,
    userPrompt: prompt,
    maxTokens: 1500,
    onStatus,
  });

  const now = Date.now();
  const shortTitle = prompt.trim().split(/\n/)[0].slice(0, 48) || 'AI Document';

  if (format === 'pptx') {
    const slides = parseSlidesFromText(raw, shortTitle);
    return {
      id: `doc_ai_${crypto.randomUUID().slice(0, 8)}`,
      title: slides[0]?.title?.slice(0, 48) || shortTitle,
      format: 'pptx',
      source: 'generated',
      prompt,
      slides,
      aiEditCount: 0,
      createdAt: now,
      updatedAt: now,
    };
  }

  if (format === 'docx') {
    return {
      id: `doc_ai_${crypto.randomUUID().slice(0, 8)}`,
      title: shortTitle,
      format: 'docx',
      source: 'generated',
      prompt,
      word: { html: parseMarkdownToWordHtml(raw, shortTitle) },
      aiEditCount: 0,
      createdAt: now,
      updatedAt: now,
    };
  }

  return {
    id: `doc_ai_${crypto.randomUUID().slice(0, 8)}`,
    title: shortTitle,
    format: 'xlsx',
    source: 'generated',
    prompt,
    sheet: parseSheetFromText(raw, shortTitle),
    aiEditCount: 0,
    createdAt: now,
    updatedAt: now,
  };
}

export async function editOfficeDocWithAi(params: {
  doc: OfficeDocument;
  instruction: string;
  lang: Language;
  onStatus: (status: AiEngineStatus) => void;
}): Promise<OfficeDocument> {
  const { doc, instruction, onStatus } = params;
  const currentSerialized = serializeDocumentForAiEdit(doc);

  const formatRule =
    doc.format === 'pptx'
      ? 'Return the FULL revised presentation using "# Slide Title", optional "> Subtitle", and "- Bullet" lines. Output ONLY the slides.'
      : doc.format === 'docx'
      ? 'Return the FULL revised document in clean Markdown (# Title, ## Headings, paragraphs, - bullets). Output ONLY the document.'
      : 'Return the FULL revised table using pipe-separated rows (Col1 | Col2 | Col3) with Excel formulas preserved/updated where appropriate. Output ONLY the table rows.';

  const { text: raw } = await runCloudAiInference({
    systemPrompt: `You are KK Studio Office AI editor. Apply the user's requested edit cleanly in the same language as the document/instruction. ${formatRule}`,
    userPrompt: `Current file ("${doc.title}"):\n${currentSerialized}\n\nEdit instruction:\n${instruction}`,
    maxTokens: 1500,
    onStatus,
  });

  const now = Date.now();
  if (doc.format === 'pptx') {
    const existingTheme = doc.slides?.[0]?.theme || 'obsidian';
    const slides = parseSlidesFromText(raw, doc.title).map((s) => ({ ...s, theme: existingTheme }));
    return { ...doc, slides, aiEditCount: doc.aiEditCount + 1, updatedAt: now };
  }
  if (doc.format === 'docx') {
    return {
      ...doc,
      word: { html: parseMarkdownToWordHtml(raw, doc.title) },
      aiEditCount: doc.aiEditCount + 1,
      updatedAt: now,
    };
  }
  return {
    ...doc,
    sheet: parseSheetFromText(raw, doc.sheet?.sheetName || doc.title),
    aiEditCount: doc.aiEditCount + 1,
    updatedAt: now,
  };
}

function parseHomeworkResponse(raw: string, lang: Language): { answer: string; whyAndHow: string } {
  const normalized = stripCodeFences(raw).trim();
  const match = normalized.match(
    /(?:^|\n)(?:\*\*|#{1,3}\s*)?(?:ANSWER|ĐÁP ÁN)(?:\*\*)?\s*:?\s*([\s\S]*?)(?:\n(?:\*\*|#{1,3}\s*)?(?:WHY\s*(?:&|AND)\s*HOW|WHY_AND_HOW|GIẢI THÍCH|TẠI SAO\s*(?:&|VÀ)\s*CÁCH LÀM)(?:\*\*)?\s*:?\s*([\s\S]*))$/i
  );

  if (match && match[1]?.trim() && match[2]?.trim()) {
    return {
      answer: match[1].trim(),
      whyAndHow: match[2].trim(),
    };
  }

  const splitIdx = normalized.search(/\n\s*(?:\*\*|#{1,3}\s*)?(?:Why|How|Explanation|Step\s*1|Giải thích|Cách làm|Bước\s*1)/i);
  if (splitIdx > 12) {
    return {
      answer: normalized.slice(0, splitIdx).replace(/^(?:\*\*|#{1,3}\s*)?(?:ANSWER|ĐÁP ÁN)(?:\*\*)?\s*:?\s*/i, '').trim(),
      whyAndHow: normalized.slice(splitIdx).trim(),
    };
  }

  const paras = normalized.split(/\n{2,}/).filter(Boolean);
  if (paras.length >= 2) {
    return {
      answer: paras[0].trim(),
      whyAndHow: paras.slice(1).join('\n\n').trim(),
    };
  }

  return {
    answer: normalized || (lang === 'vi' ? 'Không thể trích xuất đáp án.' : 'Could not generate an answer.'),
    whyAndHow:
      lang === 'vi'
        ? 'Hãy thử tải ảnh rõ nét hơn hoặc mô tả thêm đề bài để AI giải thích từng bước chi tiết hơn.'
        : 'Try uploading a sharper photo or adding a brief text description so the AI can walk through each step in detail.',
  };
}

export async function solveHomeworkWithAi(params: {
  question: string;
  imageDataUrl?: string;
  lang: Language;
  onStatus: (status: AiEngineStatus) => void;
}): Promise<{ answer: string; whyAndHow: string; modelLabel: string }> {
  const { question, imageDataUrl, lang, onStatus } = params;
  const userText =
    question.trim() ||
    (lang === 'vi'
      ? 'Hãy đọc kỹ đề bài tập trong ảnh này, đưa ra đáp án chính xác trước, rồi giải thích tại sao và cách làm từng bước thật rõ ràng.'
      : 'Carefully read the homework problem in this image, give the direct final answer first, and then explain why it is correct and how to solve it step by step.');

  const { text: raw, modelLabel } = await runCloudAiInference({
    systemPrompt:
      'You are KK Studio Homework Solver. Respond in the same language as the student question or image text (Vietnamese or English). Write math in clean, easy-to-read plain text with Unicode symbols (×, ÷, ², √, ≠, ≤, ≥) — do NOT use LaTeX $...$ or \\frac syntax. Always structure your response into EXACTLY two clearly labeled sections:\nANSWER:\n<direct, clear final answer>\n\nWHY_AND_HOW:\n<clear step-by-step explanation of why this answer is correct and how to solve the problem>',
    userPrompt: userText,
    imageDataUrl,
    maxTokens: 1400,
    onStatus,
  });

  const parsed = parseHomeworkResponse(raw, lang);
  return {
    ...parsed,
    modelLabel,
  };
}

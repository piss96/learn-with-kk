import type { AiEngineStatus, Language, OfficeDocument, OfficeFormat, SheetData, SlideData } from '../types/app';

export const SINGLE_MODEL_ID = 'onnx-community/Qwen3.5-0.8B-ONNX-OPT';
const TRANSFORMERS_CDN = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/+esm';

interface TransformersModule {
  AutoProcessor: {
    from_pretrained: (modelId: string, opts?: Record<string, unknown>) => Promise<LoadedProcessor>;
  };
  Qwen3_5ForConditionalGeneration: {
    from_pretrained: (modelId: string, opts?: Record<string, unknown>) => Promise<LoadedModel>;
  };
  RawImage: {
    fromURL: (url: string) => Promise<LoadedImage>;
  };
  TextStreamer: new (
    tokenizer: unknown,
    opts: { skip_prompt?: boolean; skip_special_tokens?: boolean; callback_function?: (text: string) => void }
  ) => unknown;
}

interface LoadedImage {
  width: number;
  height: number;
  resize: (width: number, height: number) => Promise<LoadedImage>;
}

interface LoadedProcessor {
  tokenizer: unknown;
  apply_chat_template: (
    conversation: Array<{
      role: string;
      content: string | Array<{ type: 'text'; text: string } | { type: 'image' }>;
    }>,
    opts: { add_generation_prompt?: boolean; enable_thinking?: boolean }
  ) => string;
  (text: string, images?: LoadedImage | null): Promise<{
    input_ids: { dims: number[] };
    [key: string]: unknown;
  }>;
  batch_decode: (
    tokens: unknown,
    opts: { skip_special_tokens?: boolean }
  ) => string[];
}

interface LoadedModel {
  generate: (opts: Record<string, unknown>) => Promise<{
    slice: (a: null, b: [number, null]) => unknown;
  }>;
}

let cachedMod: TransformersModule | null = null;
let cachedProcessor: LoadedProcessor | null = null;
let cachedModel: LoadedModel | null = null;
let activeBackend: 'webgpu' | 'wasm' | 'none' = 'none';
let loadPromise: Promise<void> | null = null;

async function detectBestBackend(): Promise<'webgpu' | 'wasm'> {
  try {
    const nav = navigator as Navigator & {
      gpu?: { requestAdapter: () => Promise<unknown | null> };
    };
    if (nav.gpu) {
      const adapter = await nav.gpu.requestAdapter();
      if (adapter) return 'webgpu';
    }
  } catch {
    // Fallback to WASM
  }
  return 'wasm';
}

export function getInitialAiStatus(): AiEngineStatus {
  return {
    phase: 'idle',
    backend: 'none',
    progress: 0,
    statusText: '',
    modelId: SINGLE_MODEL_ID,
  };
}

export async function ensureSingleModelLoaded(
  onStatus: (status: AiEngineStatus) => void
): Promise<void> {
  if (cachedProcessor && cachedModel) {
    onStatus({
      phase: 'ready',
      backend: activeBackend,
      progress: 100,
      statusText: `Cached locally (${activeBackend.toUpperCase()})`,
      modelId: SINGLE_MODEL_ID,
    });
    return;
  }

  if (loadPromise) {
    return loadPromise;
  }

  loadPromise = (async () => {
    try {
      const preferred = await detectBestBackend();
      onStatus({
        phase: 'loading',
        backend: preferred,
        progress: 3,
        statusText: `Loading Transformers.js runtime (${preferred.toUpperCase()})...`,
        modelId: SINGLE_MODEL_ID,
      });

      const mod = (await import(/* @vite-ignore */ TRANSFORMERS_CDN)) as unknown as TransformersModule;
      cachedMod = mod;

      const fileProgress = new Map<string, number>();
      const handleProgress = (info: { status?: string; file?: string; progress?: number }) => {
        if (info.file && typeof info.progress === 'number') {
          fileProgress.set(info.file, info.progress);
        }
        const vals = Array.from(fileProgress.values());
        const avg =
          vals.length > 0
            ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length)
            : typeof info.progress === 'number'
            ? Math.round(info.progress)
            : 12;
        const shortFile = info.file ? info.file.split('/').pop() : '';
        onStatus({
          phase: 'loading',
          backend: preferred,
          progress: Math.min(99, Math.max(5, avg)),
          statusText: `${info.status || 'Downloading'} ${shortFile}`.trim(),
          modelId: SINGLE_MODEL_ID,
        });
      };

      const processor = await mod.AutoProcessor.from_pretrained(SINGLE_MODEL_ID, {
        progress_callback: handleProgress,
      });

      let model: LoadedModel;
      let usedBackend: 'webgpu' | 'wasm' = preferred;
      try {
        model = await mod.Qwen3_5ForConditionalGeneration.from_pretrained(SINGLE_MODEL_ID, {
          dtype: {
            embed_tokens: 'q4',
            vision_encoder: 'q4',
            decoder_model_merged: 'q4',
          },
          device: preferred,
          progress_callback: handleProgress,
        });
      } catch (gpuErr) {
        if (preferred === 'webgpu') {
          usedBackend = 'wasm';
          onStatus({
            phase: 'loading',
            backend: 'wasm',
            progress: 50,
            statusText: 'WebGPU unavailable for this device — switching to CPU/WASM...',
            modelId: SINGLE_MODEL_ID,
          });
          model = await mod.Qwen3_5ForConditionalGeneration.from_pretrained(SINGLE_MODEL_ID, {
            dtype: {
              embed_tokens: 'q4',
              vision_encoder: 'q4',
              decoder_model_merged: 'q4',
            },
            device: 'wasm',
            progress_callback: handleProgress,
          });
        } else {
          throw gpuErr;
        }
      }

      cachedProcessor = processor;
      cachedModel = model;
      activeBackend = usedBackend;
      onStatus({
        phase: 'ready',
        backend: usedBackend,
        progress: 100,
        statusText: `Cached locally (${usedBackend.toUpperCase()})`,
        modelId: SINGLE_MODEL_ID,
      });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Failed to load Qwen3.5-0.8B in this browser. Check available RAM or network access to Hugging Face.';
      onStatus({
        phase: 'error',
        backend: 'none',
        progress: 0,
        statusText: msg,
        modelId: SINGLE_MODEL_ID,
      });
      throw new Error(msg);
    } finally {
      loadPromise = null;
    }
  })();

  return loadPromise;
}

async function runSingleModelInference(params: {
  systemPrompt: string;
  userPrompt: string;
  imageDataUrl?: string;
  maxNewTokens: number;
  onStatus: (status: AiEngineStatus) => void;
}): Promise<string> {
  await ensureSingleModelLoaded(params.onStatus);
  if (!cachedMod || !cachedProcessor || !cachedModel) {
    throw new Error('AI model is not loaded.');
  }

  params.onStatus({
    phase: 'running',
    backend: activeBackend,
    progress: 100,
    statusText: 'Thinking locally with Qwen3.5-0.8B...',
    modelId: SINGLE_MODEL_ID,
  });

  try {
    let resizedImg: LoadedImage | null = null;
    const userContent: Array<{ type: 'text'; text: string } | { type: 'image' }> = [];

    if (params.imageDataUrl) {
      const rawImg = await cachedMod.RawImage.fromURL(params.imageDataUrl);
      const maxDim = 448;
      const scale = Math.min(1, maxDim / Math.max(rawImg.width, rawImg.height));
      const targetW = Math.max(28, Math.round((rawImg.width * scale) / 28) * 28);
      const targetH = Math.max(28, Math.round((rawImg.height * scale) / 28) * 28);
      resizedImg = await rawImg.resize(targetW, targetH);
      userContent.push({ type: 'image' });
    }

    userContent.push({ type: 'text', text: params.userPrompt });

    const conversation = [
      { role: 'system', content: params.systemPrompt },
      { role: 'user', content: userContent },
    ];

    const promptText = cachedProcessor.apply_chat_template(conversation, {
      add_generation_prompt: true,
      enable_thinking: false,
    });

    const inputs = resizedImg
      ? await cachedProcessor(promptText, resizedImg)
      : await cachedProcessor(promptText);

    const outputs = await cachedModel.generate({
      ...inputs,
      max_new_tokens: params.maxNewTokens,
      do_sample: true,
      temperature: 0.45,
      top_p: 0.9,
      repetition_penalty: 1.08,
    });

    const promptLen = inputs.input_ids.dims[inputs.input_ids.dims.length - 1];
    const decoded = cachedProcessor.batch_decode(outputs.slice(null, [promptLen, null]), {
      skip_special_tokens: true,
    });

    const text = (decoded[0] || '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim();

    params.onStatus({
      phase: 'ready',
      backend: activeBackend,
      progress: 100,
      statusText: `Ready (${activeBackend.toUpperCase()})`,
      modelId: SINGLE_MODEL_ID,
    });

    return text;
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Local AI inference failed.';
    params.onStatus({
      phase: 'error',
      backend: activeBackend,
      progress: 0,
      statusText: msg,
      modelId: SINGLE_MODEL_ID,
    });
    throw new Error(msg);
  }
}

/* --------------------------------------------------------------------------
   Tolerant Parsers for Simple Line-Based AI Outputs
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

function parseSlidesFromText(raw: string, fallbackTitle: string): SlideData[] {
  const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const slides: SlideData[] = [];
  let current: SlideData | null = null;

  for (const line of lines) {
    if (line === '---') continue;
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
      current.subtitle = line.replace(/^>\s*/, '').trim();
    } else if (/^[-*•\d+.)]\s+/.test(line)) {
      current.bullets.push(line.replace(/^[-*•]\s+|^\d+[.)]\s+/, '').replace(/\*\*/g, '').trim());
    } else if (!current.subtitle && current.bullets.length === 0 && line.length < 90) {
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
  const lines = raw.split(/\r?\n/);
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
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !/^\|?[\s:-]+\|?$/.test(l) && !l.startsWith('```'));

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
  const normalized = parsedRows.slice(0, 35).map((r) => {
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
    return parsed.body.innerText.slice(0, 3200);
  }
  return (doc.sheet?.rows || [])
    .slice(0, 25)
    .map((r) => r.join(' | '))
    .join('\n');
}

/* --------------------------------------------------------------------------
   Public High-Level Single-Model AI Operations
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
      ? 'Create a clear 4 to 6 slide presentation in the same language as the user prompt. Format each slide STRICTLY as:\n# Slide Title\n> Optional short subtitle\n- Bullet point 1\n- Bullet point 2\n- Bullet point 3\nOutput ONLY the slides.'
      : format === 'docx'
      ? 'Write a clean, well-structured document in the same language as the user prompt using Markdown headings (# Title, ## Section), paragraphs, and bullet lists (- item). Output ONLY the document content.'
      : 'Create a practical spreadsheet table in the same language as the user prompt using pipe-separated rows (Col1 | Col2 | Col3). Include a header row and 5-10 useful rows; use simple =SUM(...) formulas where helpful. Output ONLY the table rows.';

  const raw = await runSingleModelInference({
    systemPrompt: `You are KK Studio Office AI. Follow formatting instructions concisely and accurately.\n${formatInstruction}`,
    userPrompt: prompt,
    maxNewTokens: 640,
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
      ? 'Return the FULL revised presentation using "# Slide Title", optional "> Subtitle", and "- Bullet" lines.'
      : doc.format === 'docx'
      ? 'Return the FULL revised document in clean Markdown (# Title, ## Headings, paragraphs, - bullets).'
      : 'Return the FULL revised table using pipe-separated rows (Col1 | Col2 | Col3).';

  const raw = await runSingleModelInference({
    systemPrompt: `You are KK Studio Office AI editor. Apply the user's requested edit cleanly in the same language. ${formatRule}`,
    userPrompt: `Current file ("${doc.title}"):\n${currentSerialized}\n\nEdit instruction:\n${instruction}`,
    maxNewTokens: 640,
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
  const normalized = raw.trim();
  const match = normalized.match(
    /(?:^|\n)(?:\*\*)?(?:ANSWER|ĐÁP ÁN)(?:\*\*)?\s*:?\s*([\s\S]*?)(?:\n(?:\*\*)?(?:WHY\s*(?:&|AND)\s*HOW|WHY_AND_HOW|GIẢI THÍCH|TẠI SAO\s*(?:&|VÀ)\s*CÁCH LÀM)(?:\*\*)?\s*:?\s*([\s\S]*))$/i
  );

  if (match && match[1]?.trim() && match[2]?.trim()) {
    return {
      answer: match[1].trim(),
      whyAndHow: match[2].trim(),
    };
  }

  const splitIdx = normalized.search(/\n\s*(?:Why|How|Explanation|Step\s*1|Giải thích|Cách làm|Bước\s*1)/i);
  if (splitIdx > 12) {
    return {
      answer: normalized.slice(0, splitIdx).replace(/^(?:\*\*)?(?:ANSWER|ĐÁP ÁN)(?:\*\*)?\s*:?\s*/i, '').trim(),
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
        : 'Try uploading a sharper photo or adding a brief text description so the model can walk through each step in detail.',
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
      ? 'Hãy đọc bài tập trong ảnh này, đưa ra đáp án chính xác rồi giải thích tại sao và cách làm từng bước.'
      : 'Read the homework problem in this image, give the final answer first, and then explain why and how step by step.');

  const raw = await runSingleModelInference({
    systemPrompt:
      'You are KK Studio Homework Helper. Respond in the same language as the student question (Vietnamese or English). Always format your reply with EXACTLY two sections:\nANSWER:\n<direct, clear final answer>\n\nWHY_AND_HOW:\n<step-by-step explanation of why this answer is right and how to solve it>',
    userPrompt: userText,
    imageDataUrl,
    maxNewTokens: 580,
    onStatus,
  });

  const parsed = parseHomeworkResponse(raw, lang);
  return {
    ...parsed,
    modelLabel: `Qwen3.5-0.8B (${activeBackend.toUpperCase()})`,
  };
}

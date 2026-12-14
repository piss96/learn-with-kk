import type {
  AiEngineStatus,
  CellNumFormat,
  CellStyle,
  FunAbcdQuestion,
  FunGamePack,
  FunMemoryPair,
  FunScrambleItem,
  FunTrueFalseItem,
  Language,
  LessonFocus,
  OfficeDocument,
  OfficeFormat,
  SheetData,
  SheetKpi,
  SheetTab,
  SheetThemeId,
  SlideData,
  SlideLayout,
  SlideThemeId,
  WordBlock,
  WordDocData,
  WordThemeId,
} from '../types/app';
import { buildLanguageDirective, detectPromptLanguage } from '../utils/detectLanguage';
import {
  buildDefaultRowStyles,
  compileDraftToSlide,
  ensureSheetTabs,
  ensureSlideElements,
  ensureWordBlocks,
  normalizeSlideTheme,
  SHEET_PALETTES,
  WORD_PALETTES,
  wordBlocksToHtml,
  type AiSlideDraft,
} from './officeThemes';

export const CLOUDFLARE_MODEL_ID = '@cf/openai/gpt-oss-120b';
export const PUTER_FALLBACK_MODEL = 'google/gemini-3.8-flash';
const PUTER_SCRIPT_URL = 'https://js.puter.com/v2/';

type AiTaskType = 'office' | 'lesson' | 'fun' | 'homework' | 'general';

interface PuterWindow extends Window {
  puter?: {
    ai?: {
      chat: (...args: unknown[]) => Promise<unknown>;
    };
  };
}

let puterLoadPromise: Promise<void> | null = null;
let cloudflareAvailable: boolean | null = null;
let activeCloudLabel = 'GPT-OSS 120B · Gemma 4 26B (Cloudflare Edge)';
let activeCloudModelId = CLOUDFLARE_MODEL_ID;

export function getInitialAiStatus(): AiEngineStatus {
  return {
    phase: 'checking',
    backend: 'none',
    statusText: 'Connecting to cloud AI...',
    modelId: CLOUDFLARE_MODEL_ID,
    modelLabel: activeCloudLabel,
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
          activeCloudLabel = data.modelLabel || 'GPT-OSS 120B · Gemma 4 26B (Cloudflare Edge)';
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
  taskType: AiTaskType;
}): Promise<{ text: string; modelLabel: string }> {
  const res = await fetch('/api/ai', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemPrompt: params.systemPrompt,
      userPrompt: params.userPrompt,
      imageDataUrl: params.imageDataUrl,
      maxTokens: params.maxTokens,
      taskType: params.taskType,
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
    modelLabel: data.modelLabel || 'GPT-OSS 120B (Cloudflare Edge)',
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
  taskType: AiTaskType;
  onStatus: (status: AiEngineStatus) => void;
}): Promise<{ text: string; modelLabel: string }> {
  const preferredBackend = cloudflareAvailable === false ? 'puter' : 'cloudflare';
  params.onStatus({
    phase: 'running',
    backend: preferredBackend,
    statusText:
      preferredBackend === 'cloudflare'
        ? params.imageDataUrl
          ? 'Analyzing image on Cloudflare Edge (Gemma 4 26B Vision)...'
          : params.taskType === 'fun'
          ? 'Generating on Cloudflare Edge (Gemma 4 26B)...'
          : 'Designing & thinking on Cloudflare Edge (GPT-OSS 120B)...'
        : 'Running on Puter Cloud (Gemini 3.8 Flash)...',
    modelId: preferredBackend === 'cloudflare' ? activeCloudModelId : PUTER_FALLBACK_MODEL,
    modelLabel: preferredBackend === 'cloudflare' ? activeCloudLabel : 'Gemini 3.8 Flash (Puter Cloud)',
  });

  // 1. Primary: Cloudflare Pages Function smart router (GPT-OSS 120B / Gemma 4 26B / Qwen 3.8 27B)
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
    const combined =
      cfError && cfError !== 'CLOUDFLARE_API_UNAVAILABLE'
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
   Tolerant Parsers (Rich Aesthetic JSON + Markdown/Table Fallbacks)
   -------------------------------------------------------------------------- */

function stripCodeFences(raw: string): string {
  return raw.replace(/^```[a-zA-Z0-9_-]*\s*/gm, '').replace(/^```\s*$/gm, '').trim();
}

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const cleaned = stripCodeFences(raw);
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end <= start) return null;
  const candidate = cleaned.slice(start, end + 1);
  try {
    return JSON.parse(candidate) as Record<string, unknown>;
  } catch {
    // Try stripping trailing commas before } or ]
    try {
      const repaired = candidate.replace(/,\s*([}\]])/g, '$1');
      return JSON.parse(repaired) as Record<string, unknown>;
    } catch {
      return null;
    }
  }
}

function guessSlideThemeFromPrompt(prompt: string): SlideThemeId {
  const p = prompt.toLowerCase();
  if (/nature|eco|green|plant|bio|environment|health|forest|môi trường|sinh học|thiên nhiên|sức khỏe|cây/.test(p)) {
    return 'botanical';
  }
  if (/ocean|sea|space|ai|tech|software|cyber|cloud|data|robot|công nghệ|trí tuệ nhân tạo|dữ liệu|vũ trụ/.test(p)) {
    return 'ocean';
  }
  if (/history|literature|art|culture|book|poetry|lịch sử|văn học|nghệ thuật|văn hóa|di sản/.test(p)) {
    return 'editorial';
  }
  if (/food|travel|coffee|cuisine|fashion|du lịch|ẩm thực|cà phê|thời trang/.test(p)) {
    return 'terracotta';
  }
  if (/finance|business|report|strategy|marketing|startup|kinh doanh|tài chính|chiến lược|báo cáo/.test(p)) {
    return 'slate';
  }
  if (/game|music|future|innovation|sáng tạo|âm nhạc|tương lai/.test(p)) {
    return 'midnight';
  }
  return 'obsidian';
}

function parseRichSlidesFromAi(raw: string, fallbackTitle: string, prompt: string): {
  deckTitle: string;
  slides: SlideData[];
} {
  const parsed = extractJsonObject(raw);
  const validLayouts = new Set<SlideLayout>([
    'hero',
    'split',
    'cards',
    'metrics',
    'timeline',
    'comparison',
    'quote',
    'content',
  ]);

  if (parsed && Array.isArray(parsed.slides) && parsed.slides.length > 0) {
    const rawTheme = typeof parsed.theme === 'string' ? (parsed.theme as SlideThemeId) : guessSlideThemeFromPrompt(prompt);
    const theme = normalizeSlideTheme(rawTheme);
    const deckTitle =
      typeof parsed.deckTitle === 'string' && parsed.deckTitle.trim()
        ? parsed.deckTitle.trim().slice(0, 64)
        : fallbackTitle;

    const slides: SlideData[] = parsed.slides.slice(0, 10).map((item, idx) => {
      const obj = (item || {}) as Record<string, unknown>;
      const requestedLayout = typeof obj.layout === 'string' ? (obj.layout as SlideLayout) : undefined;
      const layout: SlideLayout =
        requestedLayout && validLayouts.has(requestedLayout)
          ? requestedLayout
          : idx === 0
          ? 'hero'
          : 'content';

      const draft: AiSlideDraft = {
        layout,
        eyebrow: typeof obj.eyebrow === 'string' ? obj.eyebrow.trim() : undefined,
        title: typeof obj.title === 'string' && obj.title.trim() ? obj.title.trim() : `Slide ${idx + 1}`,
        subtitle: typeof obj.subtitle === 'string' ? obj.subtitle.trim() : '',
        bullets: Array.isArray(obj.bullets) ? obj.bullets.map((b) => String(b).trim()).filter(Boolean) : [],
        cards: Array.isArray(obj.cards)
          ? obj.cards
              .map((c) => {
                const co = (c || {}) as Record<string, unknown>;
                return {
                  title: String(co.title || '').trim(),
                  body: String(co.body || '').trim(),
                  tag: typeof co.tag === 'string' ? co.tag.trim() : undefined,
                };
              })
              .filter((c) => c.title || c.body)
          : undefined,
        metrics: Array.isArray(obj.metrics)
          ? obj.metrics
              .map((m) => {
                const mo = (m || {}) as Record<string, unknown>;
                return {
                  value: String(mo.value || '').trim(),
                  label: String(mo.label || '').trim(),
                  note: typeof mo.note === 'string' ? mo.note.trim() : undefined,
                };
              })
              .filter((m) => m.value || m.label)
          : undefined,
        steps: Array.isArray(obj.steps)
          ? obj.steps
              .map((st, sIdx) => {
                const so = (st || {}) as Record<string, unknown>;
                return {
                  step: typeof so.step === 'string' ? so.step.trim() : `0${sIdx + 1}`,
                  title: String(so.title || '').trim(),
                  body: String(so.body || '').trim(),
                };
              })
              .filter((s) => s.title || s.body)
          : undefined,
        columns: Array.isArray(obj.columns)
          ? obj.columns
              .map((col) => {
                const co = (col || {}) as Record<string, unknown>;
                return {
                  title: String(co.title || '').trim(),
                  points: Array.isArray(co.points) ? co.points.map((p) => String(p).trim()).filter(Boolean) : [],
                };
              })
              .filter((c) => c.title || c.points.length > 0)
          : undefined,
        quote:
          obj.quote && typeof obj.quote === 'object'
            ? {
                text: String((obj.quote as Record<string, unknown>).text || '').trim(),
                author: String((obj.quote as Record<string, unknown>).author || '').trim(),
              }
            : undefined,
        progressItems: Array.isArray(obj.progressItems)
          ? obj.progressItems
              .map((pi) => {
                const po = (pi || {}) as Record<string, unknown>;
                return {
                  label: String(po.label || '').trim(),
                  value: Number(po.value) || 70,
                };
              })
              .filter((p) => p.label)
          : undefined,
        callout: typeof obj.callout === 'string' ? obj.callout.trim() : undefined,
        notes: typeof obj.notes === 'string' ? obj.notes.trim() : undefined,
      };

      return compileDraftToSlide(draft, theme, idx);
    });

    if (slides.length > 0) {
      return { deckTitle, slides };
    }
  }

  // Fallback markdown parser -> still compiled into rich Canva SlideElement[]!
  const theme = guessSlideThemeFromPrompt(prompt);
  const lines = stripCodeFences(raw)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const drafts: AiSlideDraft[] = [];
  let current: AiSlideDraft | null = null;

  for (const line of lines) {
    if (line === '---' || line === '***') continue;
    const headingMatch = line.match(/^#{1,3}\s+(.+)$/) || line.match(/^slide\s*\d+[:.-]\s*(.+)$/i);
    if (headingMatch) {
      if (current) drafts.push(current);
      current = {
        title: headingMatch[1].replace(/\*\*/g, '').trim(),
        subtitle: '',
        bullets: [],
      };
      continue;
    }
    if (!current) {
      current = { title: fallbackTitle, subtitle: '', bullets: [] };
    }
    if (line.startsWith('>') && !current.subtitle) {
      current.subtitle = line.replace(/^>\s*/, '').replace(/\*\*/g, '').trim();
    } else if (/^[-*•]\s+|^\d+[.)]\s+/.test(line)) {
      current.bullets?.push(line.replace(/^[-*•]\s+|^\d+[.)]\s+/, '').replace(/\*\*/g, '').trim());
    } else if (!current.subtitle && (current.bullets?.length || 0) === 0 && line.length < 100) {
      current.subtitle = line.replace(/\*\*/g, '').trim();
    } else {
      current.bullets?.push(line.replace(/\*\*/g, '').trim());
    }
  }
  if (current) drafts.push(current);

  const cycleLayouts: SlideLayout[] = ['hero', 'cards', 'split', 'metrics', 'timeline', 'content'];
  const slides =
    drafts.length > 0
      ? drafts.slice(0, 8).map((d, idx) =>
          compileDraftToSlide({ ...d, layout: cycleLayouts[idx % cycleLayouts.length] }, theme, idx)
        )
      : [
          compileDraftToSlide(
            { layout: 'hero', title: fallbackTitle, subtitle: raw.slice(0, 180) || fallbackTitle },
            theme,
            0
          ),
        ];

  return { deckTitle: slides[0]?.title?.slice(0, 60) || fallbackTitle, slides };
}

function parseRichWordFromAi(raw: string, fallbackTitle: string): {
  title: string;
  word: WordDocData;
} {
  const parsed = extractJsonObject(raw);
  if (parsed && Array.isArray(parsed.blocks) && parsed.blocks.length > 0) {
    const rawTheme = typeof parsed.theme === 'string' && parsed.theme in WORD_PALETTES ? (parsed.theme as WordThemeId) : 'executive';
    const docTitle =
      typeof parsed.docTitle === 'string' && parsed.docTitle.trim() ? parsed.docTitle.trim() : fallbackTitle;
    const docSubtitle = typeof parsed.docSubtitle === 'string' ? parsed.docSubtitle.trim() : '';
    const categoryBadge = typeof parsed.categoryBadge === 'string' ? parsed.categoryBadge.trim() : 'DOCUMENT';
    const authorLine = typeof parsed.authorLine === 'string' ? parsed.authorLine.trim() : 'KK Studio';

    const blocks: WordBlock[] = parsed.blocks
      .slice(0, 40)
      .map((item, idx): WordBlock | null => {
        const obj = (item || {}) as Record<string, unknown>;
        const kind = String(obj.kind || 'paragraph') as WordBlock['kind'];
        const id = `wb_${idx + 1}_${crypto.randomUUID().slice(0, 4)}`;

        if (kind === 'h1' || kind === 'h2' || kind === 'paragraph') {
          const text = String(obj.text || '').trim();
          return text ? { id, kind, text } : null;
        }
        if (kind === 'callout') {
          const text = String(obj.text || '').trim();
          const toneRaw = String(obj.calloutTone || 'accent');
          const calloutTone: WordBlock['calloutTone'] =
            toneRaw === 'info' || toneRaw === 'tip' || toneRaw === 'warn' ? toneRaw : 'accent';
          return text
            ? { id, kind: 'callout', label: String(obj.label || 'Highlight').trim(), text, calloutTone }
            : null;
        }
        if (kind === 'quote') {
          const text = String(obj.text || '').trim();
          return text ? { id, kind: 'quote', text, label: String(obj.label || '').trim() } : null;
        }
        if (kind === 'bullets' || kind === 'numbered') {
          const items = Array.isArray(obj.items) ? obj.items.map((x) => String(x).trim()).filter(Boolean) : [];
          return items.length > 0 ? { id, kind, items } : null;
        }
        if (kind === 'table') {
          const rows = Array.isArray(obj.rows)
            ? obj.rows
                .map((r) => (Array.isArray(r) ? r.map((c) => String(c ?? '').trim()) : []))
                .filter((r) => r.length > 0)
            : [];
          if (rows.length === 0) return null;
          const maxCols = Math.max(2, ...rows.map((r) => r.length));
          const normRows = rows.map((r) => {
            const p = [...r];
            while (p.length < maxCols) p.push('');
            return p.slice(0, maxCols);
          });
          return { id, kind: 'table', rows: normRows };
        }
        if (kind === 'divider') return { id, kind: 'divider' };
        return null;
      })
      .filter((b): b is WordBlock => Boolean(b));

    if (blocks.length > 0) {
      const word: WordDocData = {
        html: '',
        theme: rawTheme,
        fontFamily: WORD_PALETTES[rawTheme].font,
        pageWidth: 'standard',
        categoryBadge,
        docTitle,
        docSubtitle,
        authorLine,
        blocks,
      };
      word.html = wordBlocksToHtml(word);
      return { title: docTitle.slice(0, 60), word };
    }
  }

  // Fallback Markdown -> structured Word blocks
  const lines = stripCodeFences(raw).split(/\r?\n/);
  const blocks: WordBlock[] = [];
  let title = fallbackTitle;
  let listBuf: string[] = [];
  let listKind: 'bullets' | 'numbered' | null = null;

  const flushList = () => {
    if (listKind && listBuf.length > 0) {
      blocks.push({ id: `wb_${crypto.randomUUID().slice(0, 6)}`, kind: listKind, items: [...listBuf] });
    }
    listBuf = [];
    listKind = null;
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushList();
      continue;
    }
    if (line.startsWith('# ') && title === fallbackTitle) {
      flushList();
      title = line.slice(2).replace(/\*\*/g, '').trim();
    } else if (line.startsWith('# ')) {
      flushList();
      blocks.push({ id: `wb_${crypto.randomUUID().slice(0, 6)}`, kind: 'h1', text: line.slice(2).replace(/\*\*/g, '').trim() });
    } else if (line.startsWith('## ') || line.startsWith('### ')) {
      flushList();
      blocks.push({ id: `wb_${crypto.randomUUID().slice(0, 6)}`, kind: 'h2', text: line.replace(/^#{2,3}\s+/, '').replace(/\*\*/g, '').trim() });
    } else if (/^[-*•]\s+/.test(line)) {
      if (listKind !== 'bullets') flushList();
      listKind = 'bullets';
      listBuf.push(line.replace(/^[-*•]\s+/, '').replace(/\*\*/g, '').trim());
    } else if (/^\d+[.)]\s+/.test(line)) {
      if (listKind !== 'numbered') flushList();
      listKind = 'numbered';
      listBuf.push(line.replace(/^\d+[.)]\s+/, '').replace(/\*\*/g, '').trim());
    } else if (line.startsWith('> ')) {
      flushList();
      blocks.push({ id: `wb_${crypto.randomUUID().slice(0, 6)}`, kind: 'callout', label: 'Note', text: line.slice(2).replace(/\*\*/g, '').trim(), calloutTone: 'accent' });
    } else {
      flushList();
      blocks.push({ id: `wb_${crypto.randomUUID().slice(0, 6)}`, kind: 'paragraph', text: line.replace(/\*\*/g, '').trim() });
    }
  }
  flushList();

  const word: WordDocData = {
    html: '',
    theme: 'executive',
    fontFamily: 'sans',
    pageWidth: 'standard',
    categoryBadge: 'DOCUMENT',
    docTitle: title,
    docSubtitle: '',
    authorLine: 'KK Studio',
    blocks: blocks.length > 0 ? blocks : [{ id: 'wb_1', kind: 'paragraph', text: raw.slice(0, 800) }],
  };
  word.html = wordBlocksToHtml(word);
  return { title: title.slice(0, 60), word };
}

function parseRichSheetFromAi(raw: string, fallbackTitle: string): {
  title: string;
  sheet: SheetData;
} {
  const parsed = extractJsonObject(raw);
  const validFormats = new Set<CellNumFormat>(['auto', 'number', 'currency_usd', 'currency_vnd', 'percent']);

  if (parsed && Array.isArray(parsed.rows) && parsed.rows.length > 0) {
    const rawRows = parsed.rows
      .slice(0, 50)
      .map((r) => (Array.isArray(r) ? r.map((c) => String(c ?? '').trim()) : []))
      .filter((r) => r.length > 0);

    if (rawRows.length > 0) {
      const maxCols = Math.max(2, ...rawRows.map((r) => r.length));
      const rows = rawRows.map((r) => {
        const padded = [...r];
        while (padded.length < maxCols) padded.push('');
        return padded.slice(0, maxCols);
      });

      const themeRaw = typeof parsed.theme === 'string' && parsed.theme in SHEET_PALETTES ? (parsed.theme as SheetThemeId) : 'emerald';
      const sheetName =
        typeof parsed.sheetName === 'string' && parsed.sheetName.trim()
          ? parsed.sheetName.trim().slice(0, 28)
          : fallbackTitle.replace(/[^a-zA-Z0-9à-ỹÀ-Ỹ_ ]/g, '').slice(0, 24) || 'Sheet1';
      const title =
        typeof parsed.title === 'string' && parsed.title.trim() ? parsed.title.trim().slice(0, 60) : fallbackTitle;
      const subtitle = typeof parsed.subtitle === 'string' ? parsed.subtitle.trim() : '';
      const totalRowIndex = typeof parsed.totalRowIndex === 'number' ? parsed.totalRowIndex : undefined;

      const styles: Record<string, CellStyle> = buildDefaultRowStyles(rows, totalRowIndex);
      const colFormats = Array.isArray(parsed.columnFormats)
        ? parsed.columnFormats.map((f) => (validFormats.has(String(f) as CellNumFormat) ? (String(f) as CellNumFormat) : 'auto'))
        : [];

      for (let r = 1; r < rows.length; r++) {
        for (let c = 0; c < maxCols; c++) {
          const fmt = colFormats[c];
          if (fmt && fmt !== 'auto') {
            styles[`${r}:${c}`] = {
              ...(styles[`${r}:${c}`] || {}),
              numFormat: fmt,
              align: 'right',
            };
          }
        }
      }

      const kpis: SheetKpi[] = Array.isArray(parsed.kpis)
        ? parsed.kpis
            .slice(0, 4)
            .map((k): SheetKpi | null => {
              const ko = (k || {}) as Record<string, unknown>;
              const label = String(ko.label || '').trim();
              const formula = String(ko.formula || '').trim();
              if (!label || !formula) return null;
              const fmtRaw = String(ko.format || 'auto') as CellNumFormat;
              return { label, formula, format: validFormats.has(fmtRaw) ? fmtRaw : 'auto' };
            })
            .filter((k): k is SheetKpi => Boolean(k))
        : [];

      const chartTitle = typeof parsed.chartTitle === 'string' ? parsed.chartTitle.trim() : undefined;
      const chartLabelCol = typeof parsed.chartLabelCol === 'number' ? parsed.chartLabelCol : 0;
      const chartValueCol = typeof parsed.chartValueCol === 'number' ? parsed.chartValueCol : undefined;

      const mainTab: SheetTab = {
        id: 'tab_main',
        name: sheetName,
        rows,
        styles,
        kpis,
        chartTitle,
        chartLabelCol,
        chartValueCol,
      };

      return {
        title,
        sheet: {
          sheetName,
          subtitle,
          theme: themeRaw,
          rows,
          styles,
          kpis,
          tabs: [mainTab],
          activeTabId: mainTab.id,
          chartTitle,
          chartLabelCol,
          chartValueCol,
        },
      };
    }
  }

  // Fallback pipe/CSV table parser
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

  const normalized =
    parsedRows.length > 0
      ? (() => {
          const maxCols = Math.max(2, ...parsedRows.map((r) => r.length));
          return parsedRows.slice(0, 40).map((r) => {
            const p = [...r];
            while (p.length < maxCols) p.push('');
            return p.slice(0, maxCols);
          });
        })()
      : [
          ['Item', 'Notes'],
          [fallbackTitle, raw.slice(0, 180)],
        ];

  const sheetName = fallbackTitle.replace(/[^a-zA-Z0-9à-ỹÀ-Ỹ_ ]/g, '').slice(0, 24) || 'Sheet1';
  const styles = buildDefaultRowStyles(normalized);
  const mainTab: SheetTab = { id: 'tab_main', name: sheetName, rows: normalized, styles };

  return {
    title: fallbackTitle,
    sheet: {
      sheetName,
      theme: 'emerald',
      rows: normalized,
      styles,
      tabs: [mainTab],
      activeTabId: mainTab.id,
    },
  };
}

function serializeDocumentForAiEdit(doc: OfficeDocument): string {
  if (doc.format === 'pptx') {
    return (doc.slides || [])
      .map((rawSl, idx) => {
        const sl = ensureSlideElements(rawSl, idx);
        const texts = (sl.elements || [])
          .map((el) => {
            if (el.kind === 'heading') return `# ${el.text || ''}`;
            if (el.kind === 'badge') return `[${el.text || ''}]`;
            if (el.kind === 'text') return el.text || '';
            if (el.kind === 'bullets') return (el.bullets || []).map((b) => `- ${b}`).join('\n');
            if (el.kind === 'card') return `* ${el.label || ''}: ${el.text || ''}`;
            if (el.kind === 'metric') return `* KPI ${el.value || ''} (${el.label || ''}): ${el.text || ''}`;
            if (el.kind === 'progress') return `* Progress ${el.label || ''}: ${el.value || ''}%`;
            return '';
          })
          .filter(Boolean)
          .join('\n');
        return `Slide ${idx + 1} (layout: ${sl.layout || 'content'}, theme: ${sl.theme}):\n${texts}`;
      })
      .join('\n\n')
      .slice(0, 6000);
  }
  if (doc.format === 'docx') {
    const word = ensureWordBlocks(doc.word, doc.title);
    const lines = [
      `Title: ${word.docTitle || doc.title}`,
      word.docSubtitle ? `Subtitle: ${word.docSubtitle}` : '',
      ...(word.blocks || []).map((b) => {
        if (b.kind === 'h1') return `# ${b.text || ''}`;
        if (b.kind === 'h2') return `## ${b.text || ''}`;
        if (b.kind === 'paragraph') return b.text || '';
        if (b.kind === 'callout') return `[CALLOUT: ${b.label || ''}] ${b.text || ''}`;
        if (b.kind === 'quote') return `> "${b.text || ''}" — ${b.label || ''}`;
        if (b.kind === 'bullets') return (b.items || []).map((x) => `- ${x}`).join('\n');
        if (b.kind === 'numbered') return (b.items || []).map((x, i) => `${i + 1}. ${x}`).join('\n');
        if (b.kind === 'table') return (b.rows || []).map((r) => r.join(' | ')).join('\n');
        return '';
      }),
    ].filter(Boolean);
    return lines.join('\n\n').slice(0, 6000);
  }
  const { activeTab } = ensureSheetTabs(doc.sheet);
  return activeTab.rows
    .slice(0, 40)
    .map((r) => r.join(' | '))
    .join('\n');
}

/* --------------------------------------------------------------------------
   1. Aesthetic Prompt-Driven Office Generation & Editing
   -------------------------------------------------------------------------- */

export async function generateOfficeDocWithAi(params: {
  format: OfficeFormat;
  prompt: string;
  lang: Language;
  onStatus: (status: AiEngineStatus) => void;
}): Promise<OfficeDocument> {
  const { format, prompt, lang, onStatus } = params;
  const targetLang = detectPromptLanguage(prompt, lang);
  const langRule = buildLanguageDirective(targetLang);

  let systemPrompt = '';
  if (format === 'pptx') {
    systemPrompt = `You are an elite presentation designer (Canva / Apple Keynote quality) for KK Studio.
${langRule}
Design a visually rich, cohesive 6-slide presentation tailored specifically to the user's prompt.
Pick the visual theme that best matches the subject mood from:
"obsidian" (tech/startup/bold dark), "editorial" (literature/history/art/warm ivory), "ocean" (AI/science/data/engineering dark blue), "botanical" (nature/ecology/health fresh green), "slate" (business/finance/executive), "terracotta" (travel/food/culture warm sand), "midnight" (gaming/space/innovation dark mint), "minimal" (clean modern academic white).

Use a RICH VARIETY of layouts across slides — NEVER repeat the same plain bullet list on every slide!
Available slide layouts:
- "hero" (slide 1 cover: eyebrow, big title, subtitle, callout)
- "cards" (3 or 4 cards: cards: [{ "tag": "01", "title": "...", "body": "..." }])
- "metrics" (3 big KPI stats: metrics: [{ "value": "85%", "label": "...", "note": "..." }], plus optional bullets)
- "timeline" (3 or 4 sequential phases: steps: [{ "step": "01", "title": "...", "body": "..." }])
- "split" (left bullets + right highlight card OR progressItems: [{ "label": "...", "value": 85 }])
- "comparison" (2 side-by-side columns: columns: [{ "title": "...", "points": ["...", "..."] }, { "title": "...", "points": ["...", "..."] }])
- "quote" (memorable pull-quote: quote: { "text": "...", "author": "..." })
- "content" (title, subtitle, 3-5 crisp bullets, plus optional callout)

Return ONLY valid JSON (no markdown fences or commentary):
{
  "deckTitle": "Crisp deck title",
  "theme": "ocean",
  "slides": [
    {
      "layout": "hero",
      "eyebrow": "SHORT CATEGORY TAG",
      "title": "Main Headline",
      "subtitle": "Compelling one-line subtitle",
      "callout": "Short key highlight strip",
      "notes": "Brief presenter speaking note"
    }
  ]
}`;
  } else if (format === 'docx') {
    systemPrompt = `You are a publication-grade document designer for KK Studio Word Studio.
${langRule}
Create a rich, deeply structured, visually appealing document tailored to the user's prompt (report, proposal, essay, study guide, plan, or resume).
Pick the best visual theme from: "executive" (business/professional blue), "editorial" (creative/history/magazine terracotta), "academic" (research/study guide slate serif), "botanical" (health/nature green), "minimal" (clean modern monochrome).

Include diverse block types so the exported .docx looks professionally designed:
- Start with an executive summary or highlight "callout" (calloutTone: "accent" | "info" | "tip" | "warn")
- Structured "h1" and "h2" headings
- Well-written "paragraph" blocks
- Concise "bullets" and/or "numbered" lists
- At least ONE practical structured "table" (e.g. schedule, comparison, specs, metrics, or checklist)
- Optional inspiring "quote" block where fitting

Return ONLY valid JSON (no markdown fences or commentary):
{
  "theme": "executive",
  "categoryBadge": "SHORT UPPERCASE TYPE (e.g. STRATEGIC REPORT)",
  "docTitle": "Document Headline",
  "docSubtitle": "Polished subtitle summarizing the document",
  "authorLine": "KK Studio · 2026",
  "blocks": [
    { "kind": "callout", "calloutTone": "accent", "label": "Executive Summary", "text": "..." },
    { "kind": "h1", "text": "1. Section Title" },
    { "kind": "paragraph", "text": "..." },
    { "kind": "bullets", "items": ["...", "..."] },
    { "kind": "h2", "text": "Key Breakdown" },
    { "kind": "table", "rows": [["Col 1", "Col 2", "Col 3"], ["...", "...", "..."]] },
    { "kind": "quote", "text": "...", "label": "Author / Source" }
  ]
}`;
  } else {
    systemPrompt = `You are an expert spreadsheet & dashboard designer for KK Studio Excel Studio.
${langRule}
Create an aesthetic, practical, formula-driven spreadsheet tailored to the user's prompt.
Pick the best visual theme from: "emerald" (finance/budget/savings), "cobalt" (analytics/SaaS/sales/data), "slate" (project management/operations), "amber" (inventory/retail/events), "rose" (marketing/performance).

Requirements:
- Row 0 MUST be clear column headers (4 to 6 columns).
- Rows 1..N (6 to 10 meaningful, realistic data rows) with raw numbers (NO currency symbols inside numeric cells so Excel formulas work!).
- Include real Excel formulas in calculated columns (e.g. "=B2*C2", "=D2-C2", "=ROUND(C2/B2, 2)") AND a final Total/Summary row using "=SUM(...)" / "=AVERAGE(...)".
- Provide "columnFormats" matching each column: "auto" | "number" | "currency_usd" | "currency_vnd" | "percent" (use "currency_vnd" for Vietnamese VND budgets, "currency_usd" for USD).
- Provide 3 live-formula "kpis" cards referencing the table cells (e.g. "=SUM(D2:D8)", "=AVERAGE(D2:D8)", "=MAX(D2:D8)").
- Specify "chartTitle", "chartLabelCol" (0-indexed text column), and "chartValueCol" (0-indexed numeric column) for the live visual bar chart.

Return ONLY valid JSON (no markdown fences or commentary):
{
  "title": "Spreadsheet Title",
  "subtitle": "Short description of this tracker",
  "sheetName": "ShortTabName",
  "theme": "emerald",
  "totalRowIndex": 7,
  "columnFormats": ["auto", "number", "currency_vnd", "currency_vnd", "auto"],
  "kpis": [
    { "label": "Total", "formula": "=SUM(D2:D7)", "format": "currency_vnd" },
    { "label": "Average", "formula": "=AVERAGE(D2:D7)", "format": "currency_vnd" },
    { "label": "Maximum", "formula": "=MAX(D2:D7)", "format": "currency_vnd" }
  ],
  "chartTitle": "Visual Breakdown",
  "chartLabelCol": 0,
  "chartValueCol": 3,
  "rows": [
    ["Item", "Qty", "Unit Cost", "Total", "Status"],
    ["Item 1", "2", "150000", "=B2*C2", "Active"]
  ]
}`;
  }

  const { text: raw } = await runCloudAiInference({
    systemPrompt,
    userPrompt: prompt,
    maxTokens: 3200,
    taskType: 'office',
    onStatus,
  });

  const now = Date.now();
  const shortTitle = prompt.trim().split(/\n/)[0].slice(0, 52) || 'AI Document';

  if (format === 'pptx') {
    const { deckTitle, slides } = parseRichSlidesFromAi(raw, shortTitle, prompt);
    return {
      id: `doc_ai_${crypto.randomUUID().slice(0, 8)}`,
      title: deckTitle || shortTitle,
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
    const { title, word } = parseRichWordFromAi(raw, shortTitle);
    return {
      id: `doc_ai_${crypto.randomUUID().slice(0, 8)}`,
      title: title || shortTitle,
      format: 'docx',
      source: 'generated',
      prompt,
      word,
      aiEditCount: 0,
      createdAt: now,
      updatedAt: now,
    };
  }

  const { title, sheet } = parseRichSheetFromAi(raw, shortTitle);
  return {
    id: `doc_ai_${crypto.randomUUID().slice(0, 8)}`,
    title: title || shortTitle,
    format: 'xlsx',
    source: 'generated',
    prompt,
    sheet,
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
  const { doc, instruction, lang, onStatus } = params;
  const currentSerialized = serializeDocumentForAiEdit(doc);
  const targetLang = detectPromptLanguage(instruction, detectPromptLanguage(doc.title, lang));
  const langRule = buildLanguageDirective(targetLang);

  const schemaRule =
    doc.format === 'pptx'
      ? `Return the FULL revised deck as valid JSON matching: { "deckTitle": "...", "theme": "obsidian|editorial|ocean|botanical|slate|terracotta|midnight|minimal", "slides": [{ "layout": "hero|cards|metrics|timeline|split|comparison|quote|content", "eyebrow": "...", "title": "...", "subtitle": "...", "bullets": [...], "cards": [...], "metrics": [...], "steps": [...], "columns": [...], "quote": {...}, "callout": "...", "notes": "..." }] }. Preserve visual diversity and apply the edit thoroughly.`
      : doc.format === 'docx'
      ? `Return the FULL revised document as valid JSON matching: { "theme": "executive|editorial|academic|botanical|minimal", "categoryBadge": "...", "docTitle": "...", "docSubtitle": "...", "authorLine": "...", "blocks": [{ "kind": "h1|h2|paragraph|callout|bullets|numbered|table|quote|divider", ... }] }.`
      : `Return the FULL revised spreadsheet as valid JSON matching: { "title": "...", "subtitle": "...", "sheetName": "...", "theme": "emerald|cobalt|slate|amber|rose", "totalRowIndex": number, "columnFormats": [...], "kpis": [...], "chartTitle": "...", "chartLabelCol": 0, "chartValueCol": number, "rows": [[...]] }. Keep Excel formulas accurate.`;

  const { text: raw } = await runCloudAiInference({
    systemPrompt: `You are KK Studio Office AI designer & editor. Apply the user's requested edit cleanly and aesthetically. ${langRule} Output ONLY valid JSON (no markdown fences). ${schemaRule}`,
    userPrompt: `Current file ("${doc.title}"):\n${currentSerialized}\n\nRequested edit:\n${instruction}`,
    maxTokens: 3200,
    taskType: 'office',
    onStatus,
  });

  const now = Date.now();
  if (doc.format === 'pptx') {
    const existingTheme = doc.slides?.[0]?.theme || 'obsidian';
    const { deckTitle, slides } = parseRichSlidesFromAi(raw, doc.title, instruction);
    const keepTheme = /theme|color|màu|giao diện|phong cách|dark|light|sáng|tối/i.test(instruction);
    const finalSlides = keepTheme
      ? slides
      : slides.map((s) => ({ ...s, theme: normalizeSlideTheme(existingTheme) }));
    return {
      ...doc,
      title: deckTitle || doc.title,
      slides: finalSlides,
      aiEditCount: doc.aiEditCount + 1,
      updatedAt: now,
    };
  }
  if (doc.format === 'docx') {
    const { title, word } = parseRichWordFromAi(raw, doc.title);
    return {
      ...doc,
      title: title || doc.title,
      word,
      aiEditCount: doc.aiEditCount + 1,
      updatedAt: now,
    };
  }

  const { title, sheet } = parseRichSheetFromAi(raw, doc.title);
  return {
    ...doc,
    title: title || doc.title,
    sheet,
    aiEditCount: doc.aiEditCount + 1,
    updatedAt: now,
  };
}

/* --------------------------------------------------------------------------
   2. Homework Solver (Text + Photo -> Answer + Why & How)
   -------------------------------------------------------------------------- */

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

  const splitIdx = normalized.search(
    /\n\s*(?:\*\*|#{1,3}\s*)?(?:Why|How|Explanation|Step\s*1|Giải thích|Cách làm|Bước\s*1)/i
  );
  if (splitIdx > 12) {
    return {
      answer: normalized
        .slice(0, splitIdx)
        .replace(/^(?:\*\*|#{1,3}\s*)?(?:ANSWER|ĐÁP ÁN)(?:\*\*)?\s*:?\s*/i, '')
        .trim(),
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
  const hasText = question.trim().length > 0;
  const targetLang = detectPromptLanguage(question, lang);
  const langRule = buildLanguageDirective(targetLang, !hasText && Boolean(imageDataUrl));

  const userText =
    question.trim() ||
    (targetLang === 'vi'
      ? 'Hãy đọc kỹ đề bài tập trong ảnh này, đưa ra đáp án chính xác trước, rồi giải thích tại sao và cách làm từng bước thật rõ ràng.'
      : 'Carefully read the homework problem in this image, give the direct final answer first, and then explain why it is correct and how to solve it step by step.');

  const { text: raw, modelLabel } = await runCloudAiInference({
    systemPrompt: `You are KK Studio Homework Solver. ${langRule} Write math in clean, easy-to-read plain text with Unicode symbols (×, ÷, ², ³, √, ≠, ≤, ≥, π) — do NOT use LaTeX $...$ or \\frac syntax. Always structure your response into EXACTLY two clearly labeled sections:
ANSWER:
<direct, clear final answer>

WHY_AND_HOW:
<clear step-by-step explanation of why this answer is correct and how to solve the problem>`,
    userPrompt: userText,
    imageDataUrl,
    maxTokens: 1800,
    taskType: 'homework',
    onStatus,
  });

  const parsed = parseHomeworkResponse(raw, targetLang);
  return {
    ...parsed,
    modelLabel,
  };
}

/* --------------------------------------------------------------------------
   3. Lesson Coach (Topic / Subject -> Answer + How To Do It + How To Improve)
   -------------------------------------------------------------------------- */

function parseLessonResponse(raw: string, lang: Language): {
  answer: string;
  howToDo: string;
  howToImprove: string;
} {
  const text = stripCodeFences(raw).trim();
  const ansMatch = text.match(
    /(?:^|\n)(?:\*\*|#{1,3}\s*)?(?:ANSWER|EXPLANATION|GIẢI ĐÁP|KIẾN THỨC)(?:\*\*)?\s*:?\s*([\s\S]*?)(?=\n(?:\*\*|#{1,3}\s*)?(?:HOW_TO_DO|HOW TO DO IT|CÁCH LÀM|HƯỚNG DẪN)|$)/i
  );
  const howMatch = text.match(
    /(?:^|\n)(?:\*\*|#{1,3}\s*)?(?:HOW_TO_DO|HOW TO DO IT|CÁCH LÀM|HƯỚNG DẪN)(?:\*\*)?\s*:?\s*([\s\S]*?)(?=\n(?:\*\*|#{1,3}\s*)?(?:HOW_TO_IMPROVE|WHAT TO DO TO IMPROVE|CÁCH CẢI THIỆN|NÂNG CAO)|$)/i
  );
  const impMatch = text.match(
    /(?:^|\n)(?:\*\*|#{1,3}\s*)?(?:HOW_TO_IMPROVE|WHAT TO DO TO IMPROVE|CÁCH CẢI THIỆN|NÂNG CAO)(?:\*\*)?\s*:?\s*([\s\S]*)$/i
  );

  if (ansMatch?.[1]?.trim() && (howMatch?.[1]?.trim() || impMatch?.[1]?.trim())) {
    return {
      answer: ansMatch[1].trim(),
      howToDo:
        howMatch?.[1]?.trim() ||
        (lang === 'vi'
          ? 'Áp dụng các khái niệm ở phần trên vào một ví dụ thực tế nhỏ trước khi mở rộng.'
          : 'Apply the core ideas above on one small hands-on example first, then scale up.'),
      howToImprove:
        impMatch?.[1]?.trim() ||
        (lang === 'vi'
          ? 'Ôn lại khái niệm chính bằng cách tự giảng lại bằng lời của bạn và luyện tập ở mục Giải trí.'
          : 'Strengthen mastery by explaining the concept in your own words and practicing in the Fun section.'),
    };
  }

  const blocks = text.split(/\n{2,}/).filter(Boolean);
  return {
    answer: blocks[0] || text,
    howToDo:
      blocks[1] ||
      (lang === 'vi'
        ? 'Hãy chia nhỏ chủ đề thành từng bước thực hành ngắn.'
        : 'Break the topic into small hands-on steps and test each one.'),
    howToImprove:
      blocks.slice(2).join('\n\n') ||
      (lang === 'vi'
        ? 'Luyện tập đều đặn và kiểm tra lại kiến thức qua các trò chơi tương tác ở mục Giải trí.'
        : 'Practice consistently and test your retention with interactive games in Fun.'),
  };
}

export async function askLessonCoachWithAi(params: {
  topic: string;
  question: string;
  focus: LessonFocus;
  lang: Language;
  onStatus: (status: AiEngineStatus) => void;
}): Promise<{ answer: string; howToDo: string; howToImprove: string; modelLabel: string }> {
  const { topic, question, focus, lang, onStatus } = params;
  const combinedInput = `${topic} ${question}`.trim();
  const targetLang = detectPromptLanguage(combinedInput, lang);
  const langRule = buildLanguageDirective(targetLang);

  const focusHint =
    focus === 'explain'
      ? 'Put extra depth into clear conceptual explanation and relatable examples.'
      : focus === 'how_to'
      ? 'Put extra depth into actionable, numbered step-by-step execution.'
      : focus === 'improve'
      ? 'Put extra depth into concrete improvement habits, common pitfalls to avoid, and practice drills.'
      : 'Balance all three sections thoroughly and practically.';

  const userPrompt = question.trim()
    ? `Topic / Subject: ${topic.trim()}\nQuestion / Goal: ${question.trim()}`
    : `Topic / Subject: ${topic.trim()}\nGive me a clear lesson overview, how to apply/do it step by step, and what to do to improve.`;

  const { text: raw, modelLabel } = await runCloudAiInference({
    systemPrompt: `You are KK Studio Lesson Coach, a friendly, practical expert mentor. ${langRule} Write math/symbols in plain Unicode (no LaTeX $...$). ${focusHint}

ALWAYS structure your response into EXACTLY these three labeled sections:
ANSWER:
<clear direct answer and core explanation of the topic/subject>

HOW_TO_DO:
<practical numbered steps or examples showing how to do or apply it>

HOW_TO_IMPROVE:
<actionable tips, common mistakes to avoid, and concrete practice actions to improve>`,
    userPrompt,
    maxTokens: 2000,
    taskType: 'lesson',
    onStatus,
  });

  const parsed = parseLessonResponse(raw, targetLang);
  return {
    ...parsed,
    modelLabel,
  };
}

/* --------------------------------------------------------------------------
   4. Fun Arcade Pack Generator (Jigsaw Poster + ABCD + Memory + T/F + Scramble)
   -------------------------------------------------------------------------- */

function hashTopicHue(topic: string): number {
  let h = 0;
  for (let i = 0; i < topic.length; i++) {
    h = (h * 31 + topic.charCodeAt(i)) % 360;
  }
  return h;
}

export async function generateFunGamePackWithAi(params: {
  topic: string;
  lang: Language;
  onStatus: (status: AiEngineStatus) => void;
}): Promise<FunGamePack> {
  const { topic, lang, onStatus } = params;
  const cleanTopic = topic.trim();
  const targetLang = detectPromptLanguage(cleanTopic, lang);
  const langRule = buildLanguageDirective(targetLang);

  const { text: raw, modelLabel } = await runCloudAiInference({
    systemPrompt: `You are KK Studio Fun Game Designer. Given a topic or subject, create an engaging educational game pack. ${langRule}
Return ONLY valid JSON (no markdown commentary) with this exact structure:
{
  "subtitle": "Short catchy tagline (max 60 chars)",
  "posterFacts": ["Concise visual fact 1", "Concise visual fact 2", "Concise visual fact 3", "Concise visual fact 4"],
  "abcd": [
    {
      "question": "Clear question about the topic",
      "options": ["Choice A", "Choice B", "Choice C", "Choice D"],
      "correctIndex": 0,
      "explanation": "Short why-it-is-correct explanation"
    }
  ],
  "memory": [
    { "term": "Short Term 1", "definition": "Crisp short definition (max 55 chars)" }
  ],
  "trueFalse": [
    { "statement": "Clear factual or false statement", "isTrue": true, "explanation": "Short explanation" }
  ],
  "scramble": [
    { "word": "KEYWORD", "hint": "Short clue for this keyword" }
  ]
}
Requirements:
- abcd: exactly 5 distinct multiple-choice questions with 4 options each and accurate correctIndex (0..3).
- memory: exactly 6 term/definition pairs (short & snappy).
- trueFalse: exactly 6 statements (mix of true and false).
- scramble: exactly 5 single words (4-12 letters, no spaces, letters only — for Vietnamese use simple unspaced keywords or key English/subject terms related to the topic).`,
    userPrompt: `Generate a fun interactive learning game pack for the topic: "${cleanTopic}"`,
    maxTokens: 2400,
    taskType: 'fun',
    onStatus,
  });

  const parsed = extractJsonObject(raw);
  const subtitle =
    typeof parsed?.subtitle === 'string' && parsed.subtitle.trim()
      ? parsed.subtitle.trim()
      : targetLang === 'vi'
      ? `Khám phá & luyện tập: ${cleanTopic}`
      : `Explore & master: ${cleanTopic}`;

  const posterFacts = Array.isArray(parsed?.posterFacts)
    ? parsed.posterFacts.map((f) => String(f).trim()).filter(Boolean).slice(0, 5)
    : [];

  const abcd: FunAbcdQuestion[] = Array.isArray(parsed?.abcd)
    ? parsed.abcd
        .map((item) => {
          const obj = item as Record<string, unknown>;
          const opts = Array.isArray(obj.options) ? obj.options.map((o) => String(o).trim()) : [];
          if (!obj.question || opts.length < 4) return null;
          const idx = Number(obj.correctIndex);
          return {
            question: String(obj.question).trim(),
            options: [opts[0], opts[1], opts[2], opts[3]] as [string, string, string, string],
            correctIndex: Number.isInteger(idx) && idx >= 0 && idx < 4 ? idx : 0,
            explanation: String(obj.explanation || '').trim(),
          };
        })
        .filter((q): q is FunAbcdQuestion => Boolean(q))
        .slice(0, 6)
    : [];

  const memory: FunMemoryPair[] = Array.isArray(parsed?.memory)
    ? parsed.memory
        .map((item) => {
          const obj = item as Record<string, unknown>;
          const term = String(obj.term || '').trim();
          const definition = String(obj.definition || '').trim();
          return term && definition ? { term, definition } : null;
        })
        .filter((p): p is FunMemoryPair => Boolean(p))
        .slice(0, 6)
    : [];

  const trueFalse: FunTrueFalseItem[] = Array.isArray(parsed?.trueFalse)
    ? parsed.trueFalse
        .map((item) => {
          const obj = item as Record<string, unknown>;
          const statement = String(obj.statement || '').trim();
          if (!statement) return null;
          return {
            statement,
            isTrue: Boolean(obj.isTrue),
            explanation: String(obj.explanation || '').trim(),
          };
        })
        .filter((it): it is FunTrueFalseItem => Boolean(it))
        .slice(0, 6)
    : [];

  const scramble: FunScrambleItem[] = Array.isArray(parsed?.scramble)
    ? parsed.scramble
        .map((item) => {
          const obj = item as Record<string, unknown>;
          const word = String(obj.word || '')
            .trim()
            .replace(/\s+/g, '')
            .toUpperCase();
          const hint = String(obj.hint || '').trim();
          return word.length >= 3 && word.length <= 14 && hint ? { word, hint } : null;
        })
        .filter((it): it is FunScrambleItem => Boolean(it))
        .slice(0, 5)
    : [];

  if (abcd.length === 0 && memory.length === 0 && trueFalse.length === 0) {
    throw new Error(
      targetLang === 'vi'
        ? 'AI không tạo đủ dữ liệu trò chơi. Hãy thử nhập lại chủ đề rõ hơn!'
        : 'AI did not return enough game items. Please try submitting the topic again.'
    );
  }

  return {
    id: `fun_${crypto.randomUUID().slice(0, 10)}`,
    topic: cleanTopic,
    subtitle,
    posterFacts:
      posterFacts.length >= 3
        ? posterFacts
        : memory.slice(0, 4).map((m) => `${m.term}: ${m.definition}`),
    accentHue: hashTopicHue(cleanTopic),
    abcd,
    memory,
    trueFalse,
    scramble,
    modelLabel,
    createdAt: Date.now(),
  };
}

import type {
  CellNumFormat,
  Language,
  OfficeDocument,
  OfficeFormat,
  PosterAspectRatio,
  SheetData,
  SheetTab,
  SlideData,
  WordDocData,
} from '../types/app';
import { isSafeDisplayImageSrc, sanitizeHtmlStrict } from '../utils/security';
import { synthesizeStudioArtwork } from './aiImageService';
import {
  buildDefaultRowStyles,
  compileDraftToSlide,
  ensureSheetTabs,
  ensureSlideElements,
  ensureWordBlocks,
  getSlidePalette,
  WORD_PALETTES,
  wordBlocksToHtml,
} from './officeThemes';
import { downloadPosterImage } from './posterExportService';
import { compilePosterDraft } from './posterThemes';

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

function safeSlug(title: string): string {
  return (
    title
      .trim()
      .replace(/[^a-zA-Z0-9à-ỹÀ-Ỹ_\s-]+/g, '')
      .replace(/\s+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 52) || 'kk-studio-file'
  );
}

function hexNoHash(color: string | undefined, fallback: string): string {
  if (!color) return fallback;
  const trimmed = color.trim();
  if (/^#[0-9a-f]{6}$/i.test(trimmed)) return trimmed.slice(1).toUpperCase();
  if (/^#[0-9a-f]{3}$/i.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return fallback;
}

export function colIndexToLetter(col: number): string {
  let n = col;
  let result = '';
  while (n >= 0) {
    result = String.fromCharCode((n % 26) + 65) + result;
    n = Math.floor(n / 26) - 1;
  }
  return result;
}

export function letterToColIndex(letters: string): number {
  let res = 0;
  const up = letters.toUpperCase();
  for (let i = 0; i < up.length; i++) {
    res = res * 26 + (up.charCodeAt(i) - 64);
  }
  return res - 1;
}

/* --------------------------------------------------------------------------
   Safe Spreadsheet Formula Evaluator (SUM, AVERAGE, MIN, MAX, COUNT, ROUND, IF, +-*\/)
   -------------------------------------------------------------------------- */

function getNumericCell(rows: string[][], rowIdx: number, colIdx: number, depth: number): number {
  if (depth > 8) return 0;
  const raw = rows[rowIdx]?.[colIdx];
  if (!raw) return 0;
  const evaluated = raw.startsWith('=') ? evaluateFormula(raw, rows, depth + 1) : raw;
  const num = Number(String(evaluated).replace(/[$,₫%\s,]/g, '').trim());
  return Number.isFinite(num) ? num : 0;
}

function expandRangeValues(rangeExpr: string, rows: string[][], depth: number): number[] {
  const values: number[] = [];
  const parts = rangeExpr.split(',').map((p) => p.trim()).filter(Boolean);
  for (const part of parts) {
    const rangeMatch = part.match(/^([A-Z]+)(\d+):([A-Z]+)(\d+)$/i);
    if (rangeMatch) {
      const c1 = letterToColIndex(rangeMatch[1]);
      const r1 = parseInt(rangeMatch[2], 10) - 1;
      const c2 = letterToColIndex(rangeMatch[3]);
      const r2 = parseInt(rangeMatch[4], 10) - 1;
      const rMin = Math.min(r1, r2);
      const rMax = Math.max(r1, r2);
      const cMin = Math.min(c1, c2);
      const cMax = Math.max(c1, c2);
      for (let r = rMin; r <= rMax; r++) {
        for (let c = cMin; c <= cMax; c++) {
          const raw = rows[r]?.[c];
          if (raw !== undefined && raw.trim() !== '') {
            values.push(getNumericCell(rows, r, c, depth));
          }
        }
      }
    } else {
      const cellMatch = part.match(/^([A-Z]+)(\d+)$/i);
      if (cellMatch) {
        const c = letterToColIndex(cellMatch[1]);
        const r = parseInt(cellMatch[2], 10) - 1;
        values.push(getNumericCell(rows, r, c, depth));
      } else {
        const n = Number(part);
        if (Number.isFinite(n)) values.push(n);
      }
    }
  }
  return values;
}

function evaluateBasicArithmetic(expr: string): number | null {
  const cleaned = expr.replace(/\s+/g, '');
  if (!/^[0-9.+\-*/()]+$/.test(cleaned)) return null;
  let idx = 0;

  const parseExpr = (): number => {
    let val = parseTerm();
    while (idx < cleaned.length && (cleaned[idx] === '+' || cleaned[idx] === '-')) {
      const op = cleaned[idx++];
      const rhs = parseTerm();
      val = op === '+' ? val + rhs : val - rhs;
    }
    return val;
  };

  const parseTerm = (): number => {
    let val = parseFactor();
    while (idx < cleaned.length && (cleaned[idx] === '*' || cleaned[idx] === '/')) {
      const op = cleaned[idx++];
      const rhs = parseFactor();
      val = op === '*' ? val * rhs : rhs === 0 ? 0 : val / rhs;
    }
    return val;
  };

  const parseFactor = (): number => {
    if (cleaned[idx] === '+') {
      idx++;
      return parseFactor();
    }
    if (cleaned[idx] === '-') {
      idx++;
      return -parseFactor();
    }
    if (cleaned[idx] === '(') {
      idx++;
      const val = parseExpr();
      if (cleaned[idx] === ')') idx++;
      return val;
    }
    const start = idx;
    while (idx < cleaned.length && /[0-9.]/.test(cleaned[idx])) idx++;
    const num = Number(cleaned.slice(start, idx));
    return Number.isFinite(num) ? num : 0;
  };

  const result = parseExpr();
  return Number.isFinite(result) ? result : null;
}

function splitTopLevelArgs(input: string): string[] {
  const args: string[] = [];
  let depth = 0;
  let inQuotes = false;
  let current = '';
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch === '"') inQuotes = !inQuotes;
    if (!inQuotes) {
      if (ch === '(') depth++;
      else if (ch === ')') depth = Math.max(0, depth - 1);
      else if (ch === ',' && depth === 0) {
        args.push(current.trim());
        current = '';
        continue;
      }
    }
    current += ch;
  }
  if (current.trim()) args.push(current.trim());
  return args;
}

function evaluateScalarValue(expr: string, rows: string[][], depth: number): string {
  const trimmed = expr.trim();
  if (/^".*"$/.test(trimmed)) return trimmed.slice(1, -1);
  return evaluateFormula(`=${trimmed}`, rows, depth + 1);
}

function evaluateFormula(raw: string, rows: string[][], depth = 0): string {
  if (!raw.startsWith('=')) return raw;
  const body = raw.slice(1).trim();
  if (!body) return '';

  // IF(cond, trueVal, falseVal)
  const ifMatch = body.match(/^IF\((.+)\)$/i);
  if (ifMatch) {
    const args = splitTopLevelArgs(ifMatch[1]);
    if (args.length >= 3) {
      const condMatch = args[0].match(/^(.+?)(>=|<=|<>|!=|=|>|<)(.+)$/);
      if (condMatch) {
        const left = Number(evaluateScalarValue(condMatch[1], rows, depth));
        const right = Number(evaluateScalarValue(condMatch[3], rows, depth));
        const op = condMatch[2];
        let pass = false;
        if (op === '>=') pass = left >= right;
        else if (op === '<=') pass = left <= right;
        else if (op === '>') pass = left > right;
        else if (op === '<') pass = left < right;
        else if (op === '=') pass = left === right;
        else if (op === '<>' || op === '!=') pass = left !== right;
        return evaluateScalarValue(pass ? args[1] : args[2], rows, depth);
      }
    }
  }

  // ROUND(expr, digits)
  const roundMatch = body.match(/^ROUND\((.+)\)$/i);
  if (roundMatch) {
    const args = splitTopLevelArgs(roundMatch[1]);
    if (args.length >= 1) {
      const val = Number(evaluateScalarValue(args[0], rows, depth));
      const digits = Number(args[1] ?? 0) || 0;
      if (Number.isFinite(val)) {
        const f = Math.pow(10, Math.max(0, Math.min(6, digits)));
        return String(Math.round(val * f) / f);
      }
    }
  }

  const fnMatch = body.match(/^(SUM|AVERAGE|AVG|MIN|MAX|COUNT)\((.+)\)$/i);
  if (fnMatch) {
    const fn = fnMatch[1].toUpperCase();
    const nums = expandRangeValues(fnMatch[2], rows, depth);
    if (nums.length === 0) return '0';
    let out = 0;
    if (fn === 'SUM') out = nums.reduce((a, b) => a + b, 0);
    else if (fn === 'AVERAGE' || fn === 'AVG') out = nums.reduce((a, b) => a + b, 0) / nums.length;
    else if (fn === 'MIN') out = Math.min(...nums);
    else if (fn === 'MAX') out = Math.max(...nums);
    else if (fn === 'COUNT') out = nums.length;
    return Number.isInteger(out) ? String(out) : out.toFixed(2).replace(/\.?0+$/, '');
  }

  // Inline aggregate replacement inside arithmetic (e.g. =SUM(B2:B5)/COUNT(B2:B5))
  const withFnsResolved = body.replace(
    /\b(SUM|AVERAGE|AVG|MIN|MAX|COUNT)\(([^()]+)\)/gi,
    (_, fnName: string, inner: string) => evaluateFormula(`=${fnName}(${inner})`, rows, depth + 1)
  );

  // Substitute cell references (A1, B2) then evaluate arithmetic safely
  const substituted = withFnsResolved.replace(/\b([A-Z]+)(\d+)\b/gi, (_, colStr: string, rowStr: string) => {
    const c = letterToColIndex(colStr);
    const r = parseInt(rowStr, 10) - 1;
    return String(getNumericCell(rows, r, c, depth + 1));
  });

  const arith = evaluateBasicArithmetic(substituted);
  if (arith === null) return '#ERR';
  return Number.isInteger(arith) ? String(arith) : arith.toFixed(2).replace(/\.?0+$/, '');
}

export function evaluateCellDisplay(raw: string, rows: string[][], numFormat?: CellNumFormat): string {
  if (!raw) return '';
  const evaluated = raw.startsWith('=') ? evaluateFormula(raw, rows, 0) : raw;
  if (!numFormat || numFormat === 'auto') return evaluated;

  const num = Number(String(evaluated).replace(/[$,₫%\s,]/g, '').trim());
  if (!Number.isFinite(num)) return evaluated;

  if (numFormat === 'number') {
    return num.toLocaleString('en-US', { maximumFractionDigits: 2 });
  }
  if (numFormat === 'currency_usd') {
    return `$${num.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
  }
  if (numFormat === 'currency_vnd') {
    return `${Math.round(num).toLocaleString('vi-VN')} ₫`;
  }
  if (numFormat === 'percent') {
    const pct = Math.abs(num) <= 1 && num !== 0 ? num * 100 : num;
    return `${pct.toFixed(1).replace(/\.0$/, '')}%`;
  }
  return evaluated;
}

/* --------------------------------------------------------------------------
   Rich Aesthetic Starter / Blank Document Factory
   -------------------------------------------------------------------------- */

export function createBlankDocument(
  format: OfficeFormat,
  lang: Language,
  posterRatio: PosterAspectRatio = '9:16'
): OfficeDocument {
  const now = Date.now();
  const id = `doc_${crypto.randomUUID().slice(0, 10)}`;

  if (format === 'poster') {
    const isVi = lang === 'vi';
    const artUrl = synthesizeStudioArtwork({
      prompt: 'modern creative design showcase golden amber lighting editorial poster',
      aspectRatio: posterRatio,
      palette: { bg: '#0D1017', accent: '#E87342', secondary: '#243B55', isDark: true },
    });
    const poster = compilePosterDraft(
      {
        theme: 'editorial_dark',
        layout: 'hero_bleed',
        badge: isVi ? 'KK POSTER STUDIO' : 'KK POSTER STUDIO',
        headline: isVi ? 'Thiết kế Poster Chuyên nghiệp' : 'Design Stunning Posters Fast',
        subtitle: isVi
          ? 'Thay đổi hình ảnh tùy thích, chỉnh sửa văn bản trực tiếp và tải xuống ngay chuẩn 9:16, 1:1 hoặc 16:9.'
          : 'Swap any photo or generate AI artwork, edit text inline, and download directly in 9:16, 1:1, or 16:9.',
        detailsTitle: isVi ? 'THÔNG TIN SỰ KIỆN' : 'EVENT DETAILS',
        detailsBody: isVi
          ? 'Thứ Bảy · 19:00 · Sảnh Chính KK Studio'
          : 'Saturday · 7:00 PM · KK Studio Main Hall',
        ctaText: isVi ? 'KHÁM PHÁ NGAY' : 'EXPLORE NOW',
        backgroundImageUrl: artUrl,
        backgroundImagePrompt: 'dramatic studio editorial lighting, modern abstract sculpture, poster photography',
      },
      posterRatio
    );
    return {
      id,
      title: isVi ? 'Poster mới' : 'Untitled Poster',
      format: 'poster',
      source: 'blank',
      prompt: '',
      poster,
      aiEditCount: 0,
      createdAt: now,
      updatedAt: now,
    };
  }

  if (format === 'pptx') {
    const isVi = lang === 'vi';
    const coverArt = synthesizeStudioArtwork({
      prompt: 'modern minimalist architecture warm amber sunlight presentation cover',
      aspectRatio: '4:3',
      palette: { bg: '#0E1117', accent: '#E67A45', secondary: '#1D293B', isDark: true },
    });
    const slides: SlideData[] = [
      compileDraftToSlide(
        {
          layout: 'visual_hero',
          eyebrow: isVi ? 'KK STUDIO DECK' : 'KK STUDIO DECK',
          title: isVi ? 'Tiêu đề Bài thuyết trình' : 'Presentation Title',
          subtitle: isVi
            ? 'Nhấp vào bất kỳ chữ hay hình ảnh nào để thay đổi, tạo ảnh AI mới hoặc kéo thả bố cục.'
            : 'Click any text or image to edit, replace with AI visuals, or drag & resize elements freely.',
          callout: isVi ? 'Chủ đề Obsidian · Kèm hình ảnh AI & xuất .pptx chuẩn' : 'Obsidian Theme · AI Visuals & Native .pptx Export',
          imageUrl: coverArt,
          imagePrompt: 'modern minimalist architecture warm amber lighting editorial photography',
          notes: isVi ? 'Slide mở đầu giới thiệu chủ đề chính.' : 'Opening cover slide introducing your topic.',
        },
        'obsidian',
        0
      ),
      compileDraftToSlide(
        {
          layout: 'cards',
          eyebrow: isVi ? 'TRỌNG TÂM 01' : 'OVERVIEW 01',
          title: isVi ? 'Ba Trụ cột Chính' : 'Three Key Pillars',
          subtitle: isVi ? 'Mỗi thẻ có thể di chuyển, đổi màu nền hoặc nhân bản tự do' : 'Each card can be moved, resized, recolored, or duplicated freely',
          cards: isVi
            ? [
                { tag: '01', title: 'Ý tưởng rõ ràng', body: 'Trình bày thông điệp cốt lõi ngắn gọn và trực quan.' },
                { tag: '02', title: 'Hình ảnh & Dữ liệu', body: 'Kết hợp ảnh AI minh họa, con số KPI và biểu đồ tiến độ.' },
                { tag: '03', title: 'Hành động cụ thể', body: 'Kết thúc bằng lộ trình thực hiện và mục tiêu đo được.' },
              ]
            : [
                { tag: '01', title: 'Clear Narrative', body: 'Present core ideas cleanly with visual hierarchy.' },
                { tag: '02', title: 'Visuals & Metrics', body: 'Pair AI-generated imagery with KPI cards and progress bars.' },
                { tag: '03', title: 'Actionable Next Steps', body: 'Close with a concrete roadmap and measurable goals.' },
              ],
        },
        'obsidian',
        1
      ),
      compileDraftToSlide(
        {
          layout: 'metrics',
          eyebrow: isVi ? 'SỐ LIỆU 02' : 'IMPACT 02',
          title: isVi ? 'Kết quả Nổi bật' : 'Headline Highlights',
          metrics: isVi
            ? [
                { value: '98%', label: 'Mức độ rõ ràng', note: 'Bố cục chuẩn thiết kế' },
                { value: '3x', label: 'Nhanh hơn', note: 'Tạo và chỉnh sửa tức thì' },
                { value: '100%', label: 'Xuất .pptx chuẩn', note: 'Mở trực tiếp trên PowerPoint' },
              ]
            : [
                { value: '98%', label: 'Visual Clarity', note: 'Balanced widescreen grid' },
                { value: '3x', label: 'Faster Creation', note: 'AI + Canva-style editing' },
                { value: '100%', label: 'Native .pptx Export', note: 'Opens cleanly in PowerPoint' },
              ],
          bullets: isVi
            ? ['Thử đổi chủ đề màu hoặc tạo thêm hình ảnh AI ngay trong thanh công cụ bên trái.']
            : ['Try switching themes or generating new AI images directly from the left studio rail.'],
        },
        'obsidian',
        2
      ),
    ];

    return {
      id,
      title: isVi ? 'Bài thuyết trình mới' : 'Untitled Presentation',
      format: 'pptx',
      source: 'blank',
      prompt: '',
      slides,
      aiEditCount: 0,
      createdAt: now,
      updatedAt: now,
    };
  }

  if (format === 'docx') {
    const isVi = lang === 'vi';
    const wordData: WordDocData = {
      html: '',
      theme: 'executive',
      fontFamily: 'sans',
      pageWidth: 'standard',
      categoryBadge: isVi ? 'BÁO CÁO CHUYÊN NGHIỆP' : 'EXECUTIVE BRIEF',
      docTitle: isVi ? 'Tiêu đề Tài liệu' : 'Document Title',
      docSubtitle: isVi
        ? 'Tóm tắt ngắn gọn mục tiêu tài liệu và đối tượng người đọc'
        : 'Concise summary of the document purpose and key takeaways',
      authorLine: isVi ? 'KK Studio · Tháng 12, 2026' : 'KK Studio · December 2026',
      blocks: isVi
        ? [
            {
              id: 'wb_1',
              kind: 'callout',
              calloutTone: 'accent',
              label: 'Tóm tắt nhanh',
              text: 'Nhấp trực tiếp vào từng khối để chỉnh sửa, đổi giao diện màu, chèn bảng dữ liệu, hình ảnh hoặc dùng AI Edit ở phía trên.',
            },
            { id: 'wb_2', kind: 'h1', text: '1. Tổng quan & Mục tiêu' },
            {
              id: 'wb_3',
              kind: 'paragraph',
              text: 'Trình soạn thảo Word Studio cho phép bạn xây dựng báo cáo, bài luận hoặc kế hoạch dự án có bố cục đẹp mắt và xuất ra tệp .docx hoàn chỉnh.',
            },
            {
              id: 'wb_4',
              kind: 'bullets',
              items: [
                'Cấu trúc tiêu đề phân cấp rõ ràng kèm khung nhấn mạnh',
                'Bảng dữ liệu chỉnh sửa trực tiếp từng ô và tự động tạo kiểu khi xuất .docx',
                'Chuyển đổi nhanh giữa 5 bộ phong cách thiết kế tài liệu',
              ],
            },
            { id: 'wb_5', kind: 'h2', text: '2. Kế hoạch Thực hiện' },
            {
              id: 'wb_6',
              kind: 'table',
              rows: [
                ['Giai đoạn', 'Hạng mục chính', 'Trạng thái'],
                ['Tuần 1', 'Nghiên cứu & lập dàn ý', 'Hoàn thành'],
                ['Tuần 2', 'Hoàn thiện nội dung & số liệu', 'Đang làm'],
                ['Tuần 3', 'Rà soát & xuất bản .docx', 'Kế hoạch'],
              ],
            },
          ]
        : [
            {
              id: 'wb_1',
              kind: 'callout',
              calloutTone: 'accent',
              label: 'Executive Summary',
              text: 'Click any block to edit directly, switch document themes, add tables or images, or use the AI Edit bar above to rewrite sections.',
            },
            { id: 'wb_2', kind: 'h1', text: '1. Overview & Objectives' },
            {
              id: 'wb_3',
              kind: 'paragraph',
              text: 'Word Studio helps you craft publication-ready reports, study guides, and proposals with structured callouts, styled tables, and clean .docx export.',
            },
            {
              id: 'wb_4',
              kind: 'bullets',
              items: [
                'Clear typographic hierarchy with custom document accent themes',
                'Inline editable data tables that export with styled headers and zebra rows',
                'One-click insertion for callouts, pull quotes, checklists, and images',
              ],
            },
            { id: 'wb_5', kind: 'h2', text: '2. Implementation Milestones' },
            {
              id: 'wb_6',
              kind: 'table',
              rows: [
                ['Phase', 'Deliverable', 'Status'],
                ['Week 1', 'Research & Outline', 'Done'],
                ['Week 2', 'Drafting & Data Validation', 'In Progress'],
                ['Week 3', 'Final Review & .docx Export', 'Planned'],
              ],
            },
          ],
    };
    wordData.html = wordBlocksToHtml(wordData);

    return {
      id,
      title: isVi ? 'Tài liệu Word mới' : 'Untitled Document',
      format: 'docx',
      source: 'blank',
      prompt: '',
      word: wordData,
      aiEditCount: 0,
      createdAt: now,
      updatedAt: now,
    };
  }

  const isVi = lang === 'vi';
  const rows = isVi
    ? [
        ['Hạng mục', 'Số lượng', 'Đơn giá', 'Thành tiền', 'Ghi chú'],
        ['Thiết bị học tập', '2', '350000', '=B2*C2', 'Ưu tiên'],
        ['Tài liệu & Sách', '4', '120000', '=B3*C3', 'Học kỳ mới'],
        ['Phần mềm / Cloud', '1', '250000', '=B4*C4', 'Gói năm'],
        ['Di chuyển & Ăn uống', '6', '95000', '=B5*C5', 'Dự kiến'],
        ['Tổng cộng', '=SUM(B2:B5)', '=AVERAGE(C2:C5)', '=SUM(D2:D5)', 'Tự động tính'],
      ]
    : [
        ['Category', 'Qty', 'Unit Cost', 'Subtotal', 'Notes'],
        ['Study Gear', '2', '45', '=B2*C2', 'Priority'],
        ['Books & Guides', '4', '18', '=B3*C3', 'Core reading'],
        ['Cloud & Tools', '1', '36', '=B4*C4', 'Annual plan'],
        ['Events & Labs', '3', '25', '=B5*C5', 'Estimated'],
        ['Total', '=SUM(B2:B5)', '=AVERAGE(C2:C5)', '=SUM(D2:D5)', 'Auto-calculated'],
      ];

  const currencyFmt: CellNumFormat = isVi ? 'currency_vnd' : 'currency_usd';
  const styles = buildDefaultRowStyles(rows, 5);
  for (let r = 1; r <= 5; r++) {
    styles[`${r}:2`] = { ...(styles[`${r}:2`] || {}), numFormat: currencyFmt, align: 'right' };
    styles[`${r}:3`] = { ...(styles[`${r}:3`] || {}), numFormat: currencyFmt, align: 'right' };
    styles[`${r}:1`] = { ...(styles[`${r}:1`] || {}), numFormat: 'number', align: 'right' };
  }

  const mainTab: SheetTab = {
    id: 'tab_main',
    name: isVi ? 'Ngân sách' : 'Budget',
    rows,
    styles,
    kpis: isVi
      ? [
          { label: 'Tổng ngân sách', formula: '=SUM(D2:D5)', format: 'currency_vnd' },
          { label: 'Tổng số lượng', formula: '=SUM(B2:B5)', format: 'number' },
          { label: 'Chi phí cao nhất', formula: '=MAX(D2:D5)', format: 'currency_vnd' },
        ]
      : [
          { label: 'Total Budget', formula: '=SUM(D2:D5)', format: 'currency_usd' },
          { label: 'Total Units', formula: '=SUM(B2:B5)', format: 'number' },
          { label: 'Highest Line Item', formula: '=MAX(D2:D5)', format: 'currency_usd' },
        ],
    chartTitle: isVi ? 'Phân bổ chi phí theo hạng mục' : 'Cost Breakdown by Category',
    chartLabelCol: 0,
    chartValueCol: 3,
  };

  return {
    id,
    title: isVi ? 'Bảng tính mới' : 'Untitled Spreadsheet',
    format: 'xlsx',
    source: 'blank',
    prompt: '',
    sheet: {
      sheetName: mainTab.name,
      subtitle: isVi ? 'Bảng tính có công thức tự động & biểu đồ trực quan' : 'Formula-powered tracker with live KPI cards & chart',
      theme: 'emerald',
      rows,
      styles,
      kpis: mainTab.kpis,
      tabs: [mainTab],
      activeTabId: mainTab.id,
      chartTitle: mainTab.chartTitle,
      chartLabelCol: 0,
      chartValueCol: 3,
    },
    aiEditCount: 0,
    createdAt: now,
    updatedAt: now,
  };
}

/* --------------------------------------------------------------------------
   Upload Parsers (.pptx, .docx, .xlsx / .csv)
   -------------------------------------------------------------------------- */

export async function parseUploadedOfficeFile(file: File, lang: Language): Promise<OfficeDocument> {
  const lower = file.name.toLowerCase();
  const baseTitle = file.name.replace(/\.[^.]+$/, '') || 'Uploaded File';
  const now = Date.now();
  const id = `doc_up_${crypto.randomUUID().slice(0, 8)}`;

  if (lower.endsWith('.pptx')) {
    const JSZipMod = await import('jszip');
    const JSZip = JSZipMod.default || JSZipMod;
    const zip = await JSZip.loadAsync(await file.arrayBuffer());

    const slidePaths = Object.keys(zip.files)
      .filter((k) => /^ppt\/slides\/slide\d+\.xml$/.test(k))
      .sort((a, b) => {
        const na = parseInt(a.match(/\d+/)?.[0] || '0', 10);
        const nb = parseInt(b.match(/\d+/)?.[0] || '0', 10);
        return na - nb;
      });

    const xmlParser = new DOMParser();
    const slides: SlideData[] = [];

    for (let i = 0; i < slidePaths.length; i++) {
      const xmlStr = await zip.files[slidePaths[i]].async('string');
      const xmlDoc = xmlParser.parseFromString(xmlStr, 'application/xml');
      const shapes = Array.from(xmlDoc.getElementsByTagName('p:sp'));

      let title = '';
      let subtitle = '';
      const bullets: string[] = [];

      for (const sp of shapes) {
        const ph = sp.getElementsByTagName('p:ph')[0];
        const phType = ph?.getAttribute('type') || '';
        const paragraphs = Array.from(sp.getElementsByTagName('a:p'))
          .map((p) =>
            Array.from(p.getElementsByTagName('a:t'))
              .map((tNode) => tNode.textContent || '')
              .join('')
              .trim()
          )
          .filter(Boolean);

        if (paragraphs.length === 0) continue;

        if ((phType === 'title' || phType === 'ctrTitle') && !title) {
          title = paragraphs.join(' ');
        } else if (phType === 'subTitle' && !subtitle) {
          subtitle = paragraphs.join(' ');
        } else {
          if (!title && bullets.length === 0) {
            title = paragraphs[0];
            bullets.push(...paragraphs.slice(1));
          } else {
            bullets.push(...paragraphs);
          }
        }
      }

      const compiled = compileDraftToSlide(
        {
          layout: i === 0 ? 'hero' : 'content',
          eyebrow: `SLIDE ${String(i + 1).padStart(2, '0')}`,
          title: title || `Slide ${i + 1}`,
          subtitle,
          bullets: bullets.length > 0 ? bullets : [lang === 'vi' ? '(Trống)' : '(Empty slide)'],
        },
        'editorial',
        i
      );
      slides.push({ ...compiled, id: `up_sl_${i + 1}` });
    }

    return {
      id,
      title: baseTitle,
      format: 'pptx',
      source: 'uploaded',
      prompt: `Uploaded ${file.name}`,
      slides:
        slides.length > 0
          ? slides
          : [compileDraftToSlide({ layout: 'hero', title: baseTitle, subtitle: '', bullets: ['Slide 1'] }, 'editorial', 0)],
      aiEditCount: 0,
      createdAt: now,
      updatedAt: now,
    };
  }

  if (lower.endsWith('.docx')) {
    const mammoth = await import('mammoth/mammoth.browser').catch(() => import('mammoth'));
    const result = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
    const html = sanitizeHtmlStrict(result.value || `<h1>${baseTitle}</h1><p></p>`);
    const structured = ensureWordBlocks({ html }, baseTitle);
    return {
      id,
      title: baseTitle,
      format: 'docx',
      source: 'uploaded',
      prompt: `Uploaded ${file.name}`,
      word: structured,
      aiEditCount: 0,
      createdAt: now,
      updatedAt: now,
    };
  }

  if (lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.csv')) {
    const XLSX = await import('xlsx');
    const wb = XLSX.read(await file.arrayBuffer(), { type: 'array', cellFormula: true });
    const tabs: SheetTab[] = wb.SheetNames.slice(0, 6).map((sheetName, idx) => {
      const ws = wb.Sheets[sheetName];
      const ref = ws['!ref'];
      let rows: string[][] = [];

      if (ref) {
        const range = XLSX.utils.decode_range(ref);
        const maxR = Math.min(range.e.r, 80);
        const maxC = Math.min(range.e.c, 20);
        for (let r = range.s.r; r <= maxR; r++) {
          const rowVals: string[] = [];
          for (let c = range.s.c; c <= maxC; c++) {
            const addr = XLSX.utils.encode_cell({ r, c });
            const cell = ws[addr];
            if (!cell) rowVals.push('');
            else if (cell.f) rowVals.push(`=${cell.f}`);
            else rowVals.push(String(cell.v ?? ''));
          }
          rows.push(rowVals);
        }
      }

      if (rows.length === 0) {
        rows = [
          ['Column A', 'Column B', 'Column C'],
          ['', '', ''],
        ];
      }

      return {
        id: `tab_up_${idx + 1}`,
        name: sheetName || `Sheet${idx + 1}`,
        rows,
        styles: buildDefaultRowStyles(rows),
      };
    });

    const first = tabs[0];
    const sheet: SheetData = {
      sheetName: first.name,
      rows: first.rows,
      styles: first.styles,
      theme: 'emerald',
      tabs,
      activeTabId: first.id,
    };

    return {
      id,
      title: baseTitle,
      format: 'xlsx',
      source: 'uploaded',
      prompt: `Uploaded ${file.name}`,
      sheet,
      aiEditCount: 0,
      createdAt: now,
      updatedAt: now,
    };
  }

  throw new Error(
    lang === 'vi'
      ? 'Chỉ hỗ trợ tải lên các định dạng .pptx, .docx, .xlsx hoặc .csv.'
      : 'Only .pptx, .docx, .xlsx, and .csv files are supported.'
  );
}

/* --------------------------------------------------------------------------
   High-Fidelity Designer Export Generators (.pptx, .docx, .xlsx)
   -------------------------------------------------------------------------- */

function fontFamilyForPptx(font?: 'sans' | 'serif' | 'mono'): string {
  if (font === 'serif') return 'Georgia';
  if (font === 'mono') return 'Courier New';
  return 'Calibri';
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array | null {
  try {
    const base64 = dataUrl.split(',')[1];
    if (!base64) return null;
    const bin = atob(base64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

export async function exportOfficeDocument(doc: OfficeDocument): Promise<void> {
  if (doc.format === 'poster' && doc.poster) {
    await downloadPosterImage(doc.poster, doc.title, doc.poster.aspectRatio, 'png');
    return;
  }

  if (doc.format === 'pptx') {
    const PptxGenJSMod = await import('pptxgenjs');
    const PptxGenJS = PptxGenJSMod.default || PptxGenJSMod;
    const pptx = new PptxGenJS();
    pptx.layout = 'LAYOUT_16x9'; // 13.333" x 7.5"
    pptx.author = 'KK Studio';
    pptx.title = doc.title;

    const SLIDE_W = 13.333;
    const SLIDE_H = 7.5;
    const rawSlides = doc.slides || [];

    rawSlides.forEach((rawSl, slIdx) => {
      const sl = ensureSlideElements(rawSl, slIdx);
      const pal = getSlidePalette(sl.theme, sl.accentColor, sl.bgColor, sl.customDesign);
      const slide = pptx.addSlide();
      slide.background = { color: hexNoHash(pal.bg, '0E1117') };

      const sortedEls = [...(sl.elements || [])].sort((a, b) => (a.zIndex ?? 1) - (b.zIndex ?? 1));

      for (const el of sortedEls) {
        const x = Number(((el.x / 100) * SLIDE_W).toFixed(2));
        const y = Number(((el.y / 100) * SLIDE_H).toFixed(2));
        const w = Math.max(0.2, Number(((el.w / 100) * SLIDE_W).toFixed(2)));
        const h = Math.max(0.08, Number(((el.h / 100) * SLIDE_H).toFixed(2)));
        const fontFace = fontFamilyForPptx(el.fontFamily || pal.font);
        const align = el.align || 'left';
        const transparency = typeof el.opacity === 'number' ? Math.round((1 - Math.min(1, Math.max(0.05, el.opacity))) * 100) : 0;

        if (el.kind === 'shape') {
          const shapeColor = hexNoHash(el.bgColor || pal.accent, 'E67A45');
          const st =
            el.shapeType === 'circle'
              ? pptx.ShapeType.ellipse
              : el.shapeType === 'rounded'
              ? pptx.ShapeType.roundRect
              : pptx.ShapeType.rect;
          slide.addShape(st, {
            x,
            y,
            w,
            h: el.shapeType === 'line' ? Math.max(0.03, h) : h,
            fill: { color: shapeColor, transparency },
            line: { color: shapeColor, transparency: 100 },
          });
        } else if (el.kind === 'badge') {
          const badgeAccent = hexNoHash(el.textColor || pal.accent, 'E67A45');
          slide.addShape(pptx.ShapeType.roundRect, {
            x,
            y,
            w,
            h,
            rectRadius: 0.45,
            fill: { color: badgeAccent, transparency: 84 },
            line: { color: badgeAccent, pt: 0.75, transparency: 35 },
          });
          slide.addText((el.text || '').toUpperCase(), {
            x,
            y,
            w,
            h,
            fontSize: Math.max(9, Math.min(14, el.fontSize || 10)),
            bold: true,
            color: badgeAccent,
            align: 'center',
            valign: 'middle',
            fontFace,
            margin: 2,
          });
        } else if (el.kind === 'heading' || el.kind === 'text') {
          slide.addText(el.text || '', {
            x,
            y,
            w,
            h,
            fontSize: el.fontSize || (el.kind === 'heading' ? 28 : 15),
            bold: el.kind === 'heading' ? el.fontWeight !== 'normal' : el.fontWeight === 'bold',
            italic: Boolean(el.italic),
            underline: el.underline ? { style: 'sng' } : undefined,
            color: hexNoHash(el.textColor, hexNoHash(pal.text, 'F5F7FB')),
            align,
            valign: 'top',
            fontFace,
            margin: 2,
          });
        } else if (el.kind === 'bullets') {
          const items = (el.bullets || [])
            .map((b) => b.trim())
            .filter(Boolean)
            .map((text) => ({
              text,
              options: {
                bullet: { code: '2022', color: hexNoHash(el.accentColor || pal.accent, 'E67A45') },
                breakLine: true,
                paraSpaceAfter: 9,
              },
            }));
          if (items.length > 0) {
            slide.addText(items, {
              x,
              y,
              w,
              h,
              fontSize: el.fontSize || 14,
              bold: el.fontWeight === 'bold',
              italic: Boolean(el.italic),
              color: hexNoHash(el.textColor, hexNoHash(pal.text, 'F5F7FB')),
              align,
              valign: 'top',
              fontFace,
            });
          }
        } else if (el.kind === 'card') {
          const fillHex = hexNoHash(el.bgColor || pal.surface, '19202C');
          const accentHex = hexNoHash(el.accentColor || pal.accent, 'E67A45');
          const textHex = hexNoHash(el.textColor || pal.text, 'F5F7FB');
          slide.addShape(pptx.ShapeType.roundRect, {
            x,
            y,
            w,
            h,
            rectRadius: 0.14,
            fill: { color: fillHex },
            line: { color: accentHex, pt: 0.75, transparency: 55 },
          });
          // Accent top strip inside card
          slide.addShape(pptx.ShapeType.rect, {
            x: x + 0.18,
            y: y + 0.16,
            w: Math.min(0.65, w * 0.25),
            h: 0.05,
            fill: { color: accentHex },
            line: { color: accentHex, transparency: 100 },
          });
          const cardRuns: Array<{ text: string; options: Record<string, unknown> }> = [];
          if (el.value?.trim()) {
            cardRuns.push({
              text: `${el.value.trim()}\n`,
              options: { fontSize: 10, bold: true, color: accentHex, breakLine: false },
            });
          }
          if (el.label?.trim()) {
            cardRuns.push({
              text: `${el.label.trim()}\n`,
              options: { fontSize: Math.min(18, (el.fontSize || 13) + 3), bold: true, color: textHex, paraSpaceAfter: 5 },
            });
          }
          if (el.text?.trim()) {
            cardRuns.push({
              text: el.text.trim(),
              options: { fontSize: Math.max(10, el.fontSize || 12), color: hexNoHash(pal.muted, '9AA6BC') },
            });
          }
          if (cardRuns.length > 0) {
            slide.addText(cardRuns, {
              x: x + 0.18,
              y: y + 0.3,
              w: Math.max(0.4, w - 0.36),
              h: Math.max(0.3, h - 0.4),
              valign: 'top',
              fontFace,
              margin: 2,
            });
          }
        } else if (el.kind === 'metric') {
          const fillHex = hexNoHash(el.bgColor || pal.surface, '19202C');
          const accentHex = hexNoHash(el.accentColor || pal.accent, 'E67A45');
          const textHex = hexNoHash(el.textColor || pal.text, 'F5F7FB');
          slide.addShape(pptx.ShapeType.roundRect, {
            x,
            y,
            w,
            h,
            rectRadius: 0.16,
            fill: { color: fillHex },
            line: { color: accentHex, pt: 1, transparency: 45 },
          });
          slide.addText(
            [
              {
                text: `${el.value || '0'}\n`,
                options: { fontSize: Math.max(24, el.fontSize || 30), bold: true, color: accentHex, paraSpaceAfter: 4 },
              },
              {
                text: `${el.label || ''}${el.text ? '\n' : ''}`,
                options: { fontSize: 13, bold: true, color: textHex, paraSpaceAfter: 2 },
              },
              ...(el.text
                ? [{ text: el.text, options: { fontSize: 11, color: hexNoHash(pal.muted, '9AA6BC') } }]
                : []),
            ],
            {
              x: x + 0.2,
              y: y + 0.18,
              w: Math.max(0.4, w - 0.4),
              h: Math.max(0.4, h - 0.3),
              valign: 'middle',
              align: el.align || 'left',
              fontFace,
            }
          );
        } else if (el.kind === 'progress') {
          const fillHex = hexNoHash(el.bgColor || pal.surface, '19202C');
          const accentHex = hexNoHash(el.accentColor || pal.accent, 'E67A45');
          const textHex = hexNoHash(el.textColor || pal.text, 'F5F7FB');
          const pct = Math.max(0, Math.min(100, Number(el.value) || 65));
          slide.addShape(pptx.ShapeType.roundRect, {
            x,
            y,
            w,
            h,
            rectRadius: 0.14,
            fill: { color: fillHex },
            line: { color: accentHex, pt: 0.5, transparency: 65 },
          });
          slide.addText(`${el.label || 'Progress'} — ${pct}%`, {
            x: x + 0.18,
            y: y + 0.12,
            w: Math.max(0.4, w - 0.36),
            h: 0.36,
            fontSize: 12,
            bold: true,
            color: textHex,
            fontFace,
          });
          const trackW = Math.max(0.4, w - 0.36);
          slide.addShape(pptx.ShapeType.roundRect, {
            x: x + 0.18,
            y: y + h - 0.36,
            w: trackW,
            h: 0.16,
            rectRadius: 0.5,
            fill: { color: hexNoHash(pal.bg, '0E1117') },
          });
          slide.addShape(pptx.ShapeType.roundRect, {
            x: x + 0.18,
            y: y + h - 0.36,
            w: Math.max(0.16, (trackW * pct) / 100),
            h: 0.16,
            rectRadius: 0.5,
            fill: { color: accentHex },
          });
        } else if (el.kind === 'image' && el.imageUrl && isSafeDisplayImageSrc(el.imageUrl)) {
          try {
            const imgOpt = el.imageUrl.startsWith('data:image/')
              ? { data: el.imageUrl }
              : { path: el.imageUrl };
            slide.addImage({
              ...imgOpt,
              x,
              y,
              w,
              h,
              rounding: Boolean(el.borderRadius && el.borderRadius >= 18),
              sizing: { type: el.imageFit === 'contain' ? 'contain' : 'cover', w, h },
            });
          } catch {
            // Skip broken external image gracefully
          }
        }
      }

      // Clean subtle slide counter footer
      slide.addText(`${slIdx + 1} / ${rawSlides.length}`, {
        x: SLIDE_W - 1.2,
        y: SLIDE_H - 0.42,
        w: 0.85,
        h: 0.28,
        fontSize: 9,
        color: hexNoHash(pal.muted, '9AA6BC'),
        align: 'right',
        fontFace: 'Calibri',
      });

      if (sl.notes?.trim()) {
        slide.addNotes(sl.notes.trim());
      }
    });

    await pptx.writeFile({ fileName: `${safeSlug(doc.title)}.pptx` });
    return;
  }

  if (doc.format === 'docx') {
    const docx = await import('docx');
    const {
      AlignmentType,
      BorderStyle,
      Document,
      HeadingLevel,
      ImageRun,
      Packer,
      Paragraph,
      ShadingType,
      Table,
      TableCell,
      TableRow,
      TextRun,
      WidthType,
    } = docx;

    const wordData = ensureWordBlocks(doc.word, doc.title);
    const pal = WORD_PALETTES[wordData.theme || 'executive'];
    const accentHex = hexNoHash(wordData.accentColor || pal.accent, '2359B8');
    const tintHex = hexNoHash(pal.tint, 'EFF5FF');
    const headingHex = hexNoHash(pal.headingColor, '0F1B33');
    const fontName =
      wordData.fontFamily === 'serif'
        ? 'Georgia'
        : wordData.fontFamily === 'mono'
        ? 'Consolas'
        : 'Calibri';

    const mapAlign = (a?: 'left' | 'center' | 'right') =>
      a === 'center' ? AlignmentType.CENTER : a === 'right' ? AlignmentType.RIGHT : AlignmentType.LEFT;

    const children: Array<InstanceType<typeof Paragraph> | InstanceType<typeof Table>> = [];

    // Styled Publication Cover Header
    if (wordData.categoryBadge?.trim()) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: wordData.categoryBadge.trim().toUpperCase(),
              bold: true,
              size: 18,
              color: accentHex,
              font: fontName,
            }),
          ],
          spacing: { after: 80 },
        })
      );
    }

    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: wordData.docTitle || doc.title,
            bold: true,
            size: 48,
            color: headingHex,
            font: fontName,
          }),
        ],
        spacing: { after: 120 },
      })
    );

    if (wordData.docSubtitle?.trim()) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: wordData.docSubtitle.trim(),
              size: 24,
              color: '556070',
              italics: true,
              font: fontName,
            }),
          ],
          spacing: { after: 140 },
        })
      );
    }

    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: wordData.authorLine?.trim() || 'KK Studio',
            size: 19,
            color: '6B7280',
            font: fontName,
          }),
        ],
        border: {
          bottom: { color: accentHex, style: BorderStyle.SINGLE, size: 12, space: 8 },
        },
        spacing: { after: 280 },
      })
    );

    for (const block of wordData.blocks || []) {
      if (block.kind === 'h1') {
        children.push(
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            alignment: mapAlign(block.align),
            children: [
              new TextRun({
                text: block.text || '',
                bold: true,
                size: 32,
                color: accentHex,
                font: fontName,
              }),
            ],
            spacing: { before: 280, after: 120 },
          })
        );
      } else if (block.kind === 'h2') {
        children.push(
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            alignment: mapAlign(block.align),
            children: [
              new TextRun({
                text: block.text || '',
                bold: true,
                size: 26,
                color: headingHex,
                font: fontName,
              }),
            ],
            spacing: { before: 220, after: 100 },
          })
        );
      } else if (block.kind === 'paragraph') {
        children.push(
          new Paragraph({
            alignment: mapAlign(block.align),
            children: [
              new TextRun({
                text: block.text || '',
                bold: Boolean(block.bold),
                italics: Boolean(block.italic),
                size: 22,
                color: hexNoHash(block.textColor, '1F2937'),
                font: fontName,
              }),
            ],
            spacing: { after: 150, line: 310 },
          })
        );
      } else if (block.kind === 'callout') {
        const toneColor =
          block.calloutTone === 'warn'
            ? 'C48412'
            : block.calloutTone === 'tip'
            ? '1E7E4E'
            : block.calloutTone === 'info'
            ? '2563EB'
            : accentHex;
        const boxFill =
          block.calloutTone === 'warn'
            ? 'FEF9EC'
            : block.calloutTone === 'tip'
            ? 'ECFDF3'
            : block.calloutTone === 'info'
            ? 'EFF6FF'
            : tintHex;

        children.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    shading: { type: ShadingType.CLEAR, fill: boxFill, color: 'auto' },
                    borders: {
                      left: { style: BorderStyle.SINGLE, size: 24, color: toneColor },
                      top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                      right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                      bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                    },
                    margins: { top: 140, bottom: 140, left: 200, right: 180 },
                    children: [
                      ...(block.label?.trim()
                        ? [
                            new Paragraph({
                              children: [
                                new TextRun({
                                  text: block.label.trim().toUpperCase(),
                                  bold: true,
                                  size: 19,
                                  color: toneColor,
                                  font: fontName,
                                }),
                              ],
                              spacing: { after: 60 },
                            }),
                          ]
                        : []),
                      new Paragraph({
                        children: [
                          new TextRun({
                            text: block.text || '',
                            size: 21,
                            color: '1F2937',
                            font: fontName,
                          }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
          new Paragraph({ text: '', spacing: { after: 140 } })
        );
      } else if (block.kind === 'quote') {
        children.push(
          new Paragraph({
            indent: { left: 360 },
            border: {
              left: { color: accentHex, style: BorderStyle.SINGLE, size: 18, space: 12 },
            },
            children: [
              new TextRun({
                text: `“${block.text || ''}”`,
                italics: true,
                size: 23,
                color: '374151',
                font: 'Georgia',
              }),
              ...(block.label?.trim()
                ? [
                    new TextRun({
                      text: `\n— ${block.label.trim()}`,
                      size: 19,
                      color: '6B7280',
                      font: fontName,
                    }),
                  ]
                : []),
            ],
            spacing: { before: 140, after: 180 },
          })
        );
      } else if (block.kind === 'bullets' || block.kind === 'numbered') {
        (block.items || []).forEach((item, idx) => {
          if (block.kind === 'bullets') {
            children.push(
              new Paragraph({
                bullet: { level: 0 },
                children: [new TextRun({ text: item, size: 22, color: '1F2937', font: fontName })],
                spacing: { after: 80 },
              })
            );
          } else {
            children.push(
              new Paragraph({
                children: [
                  new TextRun({ text: `${idx + 1}. `, bold: true, size: 22, color: accentHex, font: fontName }),
                  new TextRun({ text: item, size: 22, color: '1F2937', font: fontName }),
                ],
                spacing: { after: 80 },
              })
            );
          }
        });
        children.push(new Paragraph({ text: '', spacing: { after: 80 } }));
      } else if (block.kind === 'table' && block.rows && block.rows.length > 0) {
        const tableRows = block.rows.map(
          (row, rIdx) =>
            new TableRow({
              tableHeader: rIdx === 0,
              children: row.map(
                (cellText) =>
                  new TableCell({
                    shading:
                      rIdx === 0
                        ? { type: ShadingType.CLEAR, fill: accentHex, color: 'auto' }
                        : rIdx % 2 === 0
                        ? { type: ShadingType.CLEAR, fill: tintHex, color: 'auto' }
                        : undefined,
                    margins: { top: 100, bottom: 100, left: 140, right: 140 },
                    borders: {
                      top: { style: BorderStyle.SINGLE, size: 4, color: 'DCE2EB' },
                      bottom: { style: BorderStyle.SINGLE, size: 4, color: 'DCE2EB' },
                      left: { style: BorderStyle.SINGLE, size: 4, color: 'DCE2EB' },
                      right: { style: BorderStyle.SINGLE, size: 4, color: 'DCE2EB' },
                    },
                    children: [
                      new Paragraph({
                        children: [
                          new TextRun({
                            text: cellText || '',
                            bold: rIdx === 0,
                            size: 20,
                            color: rIdx === 0 ? 'FFFFFF' : '1F2937',
                            font: fontName,
                          }),
                        ],
                      }),
                    ],
                  })
              ),
            })
        );

        children.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: tableRows,
          }),
          new Paragraph({ text: '', spacing: { after: 160 } })
        );
      } else if (block.kind === 'divider') {
        children.push(
          new Paragraph({
            border: { bottom: { color: 'D1D5DB', style: BorderStyle.SINGLE, size: 6, space: 4 } },
            spacing: { before: 120, after: 180 },
          })
        );
      } else if (block.kind === 'image' && block.imageUrl?.startsWith('data:image/')) {
        const bytes = dataUrlToUint8Array(block.imageUrl);
        if (bytes) {
          const imgType = block.imageUrl.includes('image/png') ? 'png' : 'jpg';
          children.push(
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                new ImageRun({
                  data: bytes,
                  transformation: { width: 460, height: 280 },
                  type: imgType,
                }),
              ],
              spacing: { before: 120, after: 160 },
            })
          );
        }
      }
    }

    const fileDoc = new Document({
      creator: 'KK Studio',
      title: doc.title,
      sections: [{ children }],
    });
    const blob = await Packer.toBlob(fileDoc);
    triggerDownload(blob, `${safeSlug(doc.title)}.docx`);
    return;
  }

  // Multi-Sheet XLSX Export with real Excel formulas & column widths preserved
  const XLSX = await import('xlsx');
  const { tabs } = ensureSheetTabs(doc.sheet);
  const wb = XLSX.utils.book_new();
  const usedNames = new Set<string>();

  for (const tab of tabs) {
    const rows = tab.rows && tab.rows.length > 0 ? tab.rows : [['']];
    const aoa = rows.map((row) =>
      row.map((val) => {
        const trimmed = (val ?? '').trim();
        if (trimmed.startsWith('=')) {
          return { t: 'n', f: trimmed.slice(1) };
        }
        if (trimmed !== '' && !Number.isNaN(Number(trimmed))) {
          return Number(trimmed);
        }
        return val ?? '';
      })
    );
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    const maxCols = Math.max(1, ...rows.map((r) => r.length));
    ws['!cols'] = Array.from({ length: maxCols }, (_, c) => {
      const longest = Math.max(13, ...rows.map((r) => String(r[c] || '').length + 4));
      return { wch: Math.min(longest, 46) };
    });

    let cleanName = (tab.name || 'Sheet').replace(/[\\/?*[\]:]/g, '').slice(0, 28) || 'Sheet';
    let suffix = 2;
    while (usedNames.has(cleanName)) {
      cleanName = `${cleanName.slice(0, 25)}_${suffix++}`;
    }
    usedNames.add(cleanName);
    XLSX.utils.book_append_sheet(wb, ws, cleanName);
  }

  XLSX.writeFile(wb, `${safeSlug(doc.title)}.xlsx`);
}

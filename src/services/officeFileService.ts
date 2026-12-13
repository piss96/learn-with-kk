import type { Language, OfficeDocument, OfficeFormat, SheetData, SlideData } from '../types/app';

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
   Safe Spreadsheet Formula Evaluator (SUM, AVERAGE, MIN, MAX, COUNT, +-*\/)
   -------------------------------------------------------------------------- */

function getNumericCell(rows: string[][], rowIdx: number, colIdx: number, depth: number): number {
  if (depth > 8) return 0;
  const raw = rows[rowIdx]?.[colIdx];
  if (!raw) return 0;
  const evaluated = raw.startsWith('=') ? evaluateFormula(raw, rows, depth + 1) : raw;
  const num = Number(String(evaluated).replace(/,/g, '').trim());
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

function evaluateFormula(raw: string, rows: string[][], depth = 0): string {
  if (!raw.startsWith('=')) return raw;
  const body = raw.slice(1).trim();
  if (!body) return '';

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

  // Substitute cell references (A1, B2) then evaluate arithmetic safely
  const substituted = body.replace(/\b([A-Z]+)(\d+)\b/gi, (_, colStr: string, rowStr: string) => {
    const c = letterToColIndex(colStr);
    const r = parseInt(rowStr, 10) - 1;
    return String(getNumericCell(rows, r, c, depth + 1));
  });

  const arith = evaluateBasicArithmetic(substituted);
  if (arith === null) return '#ERR';
  return Number.isInteger(arith) ? String(arith) : arith.toFixed(2).replace(/\.?0+$/, '');
}

export function evaluateCellDisplay(raw: string, rows: string[][]): string {
  if (!raw) return '';
  if (!raw.startsWith('=')) return raw;
  return evaluateFormula(raw, rows, 0);
}

/* --------------------------------------------------------------------------
   Blank Document Factory
   -------------------------------------------------------------------------- */

export function createBlankDocument(format: OfficeFormat, lang: Language): OfficeDocument {
  const now = Date.now();
  const id = `doc_${crypto.randomUUID().slice(0, 10)}`;

  if (format === 'pptx') {
    return {
      id,
      title: lang === 'vi' ? 'Bài thuyết trình mới' : 'Untitled Presentation',
      format: 'pptx',
      source: 'blank',
      prompt: '',
      slides: [
        {
          id: 'sl_1',
          title: lang === 'vi' ? 'Tiêu đề bài thuyết trình' : 'Presentation Title',
          subtitle: lang === 'vi' ? 'Phụ đề hoặc tên người trình bày' : 'Subtitle or presenter name',
          bullets: [
            lang === 'vi' ? 'Nhấp trực tiếp để chỉnh sửa nội dung' : 'Click directly to edit slide text',
            lang === 'vi' ? 'Dùng thanh công cụ phía trên để thêm slide mới' : 'Use the toolbar above to add or reorder slides',
          ],
          theme: 'obsidian',
        },
        {
          id: 'sl_2',
          title: lang === 'vi' ? 'Nội dung chính' : 'Key Points',
          subtitle: lang === 'vi' ? 'Mục 01' : 'Section 01',
          bullets: [
            lang === 'vi' ? 'Ý chính đầu tiên' : 'First key takeaway',
            lang === 'vi' ? 'Ý chính thứ hai' : 'Second key takeaway',
            lang === 'vi' ? 'Ý chính thứ ba' : 'Third key takeaway',
          ],
          theme: 'obsidian',
        },
      ],
      aiEditCount: 0,
      createdAt: now,
      updatedAt: now,
    };
  }

  if (format === 'docx') {
    return {
      id,
      title: lang === 'vi' ? 'Tài liệu Word mới' : 'Untitled Document',
      format: 'docx',
      source: 'blank',
      prompt: '',
      word: {
        html:
          lang === 'vi'
            ? '<h1>Tiêu đề tài liệu</h1><p>Bắt đầu nhập văn bản của bạn tại đây hoặc dùng khung <b>Sửa bằng AI</b> phía trên để chỉnh sửa nội dung tự động.</p><h2>Mục 1</h2><ul><li>Ghi chú đầu tiên</li><li>Ghi chú thứ hai</li></ul>'
            : '<h1>Document Title</h1><p>Start typing directly on this page, or use the <b>AI Edit</b> bar above to refine and expand your document.</p><h2>Section 1</h2><ul><li>First key point</li><li>Second key point</li></ul>',
      },
      aiEditCount: 0,
      createdAt: now,
      updatedAt: now,
    };
  }

  return {
    id,
    title: lang === 'vi' ? 'Bảng tính mới' : 'Untitled Spreadsheet',
    format: 'xlsx',
    source: 'blank',
    prompt: '',
    sheet: {
      sheetName: 'Sheet1',
      rows:
        lang === 'vi'
          ? [
              ['Hạng mục', 'Số lượng', 'Đơn giá', 'Thành tiền'],
              ['Mục A', '2', '150000', '=B2*C2'],
              ['Mục B', '3', '85000', '=B3*C3'],
              ['Mục C', '1', '220000', '=B4*C4'],
              ['Tổng cộng', '=SUM(B2:B4)', '', '=SUM(D2:D4)'],
              ['', '', '', ''],
            ]
          : [
              ['Item', 'Qty', 'Unit Price', 'Total'],
              ['Item A', '2', '25', '=B2*C2'],
              ['Item B', '4', '15', '=B3*C3'],
              ['Item C', '1', '60', '=B4*C4'],
              ['Total', '=SUM(B2:B4)', '', '=SUM(D2:D4)'],
              ['', '', '', ''],
            ],
    },
    aiEditCount: 0,
    createdAt: now,
    updatedAt: now,
  };
}

/* --------------------------------------------------------------------------
   Upload Parsers (.pptx, .docx, .xlsx / .csv)
   -------------------------------------------------------------------------- */

function sanitizeHtmlBasic(rawHtml: string): string {
  const parser = new DOMParser();
  const doc = parser.parseFromString(rawHtml, 'text/html');
  doc.querySelectorAll('script,style,iframe,object,embed').forEach((el) => el.remove());
  doc.querySelectorAll('*').forEach((el) => {
    for (const attr of Array.from(el.attributes)) {
      if (attr.name.toLowerCase().startsWith('on') || attr.value.toLowerCase().startsWith('javascript:')) {
        el.removeAttribute(attr.name);
      }
    }
  });
  return doc.body.innerHTML || '<p></p>';
}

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

      slides.push({
        id: `up_sl_${i + 1}`,
        title: title || `Slide ${i + 1}`,
        subtitle,
        bullets: bullets.length > 0 ? bullets : [lang === 'vi' ? '(Trống)' : '(Empty slide)'],
        theme: 'paper',
      });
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
          : [{ id: 'up_sl_1', title: baseTitle, subtitle: '', bullets: ['Slide 1'], theme: 'paper' }],
      aiEditCount: 0,
      createdAt: now,
      updatedAt: now,
    };
  }

  if (lower.endsWith('.docx')) {
    const mammoth = await import('mammoth/mammoth.browser').catch(() => import('mammoth'));
    const result = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
    const html = sanitizeHtmlBasic(result.value || `<h1>${baseTitle}</h1><p></p>`);
    return {
      id,
      title: baseTitle,
      format: 'docx',
      source: 'uploaded',
      prompt: `Uploaded ${file.name}`,
      word: { html },
      aiEditCount: 0,
      createdAt: now,
      updatedAt: now,
    };
  }

  if (lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.csv')) {
    const XLSX = await import('xlsx');
    const wb = XLSX.read(await file.arrayBuffer(), { type: 'array', cellFormula: true });
    const sheetName = wb.SheetNames[0] || 'Sheet1';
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
        ['', '', ''],
      ];
    }

    const sheet: SheetData = { sheetName, rows };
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
   Export Generators (.pptx, .docx, .xlsx)
   -------------------------------------------------------------------------- */

export async function exportOfficeDocument(doc: OfficeDocument): Promise<void> {
  if (doc.format === 'pptx') {
    const PptxGenJSMod = await import('pptxgenjs');
    const PptxGenJS = PptxGenJSMod.default || PptxGenJSMod;
    const pptx = new PptxGenJS();
    pptx.layout = 'LAYOUT_16x9';
    pptx.author = 'KK Studio';
    pptx.title = doc.title;

    const paletteMap = {
      obsidian: { bg: '12151C', title: 'F4F6FA', sub: 'A6B0C2', body: 'D5DCE8', bar: 'E66B43' },
      paper: { bg: 'FCFBF8', title: '141821', sub: '556072', body: '28303D', bar: 'D24B22' },
      slate: { bg: '1A2432', title: 'F2F6FC', sub: '9BB2CE', body: 'D5E0EE', bar: '4D8EF7' },
      sand: { bg: 'F4EFE6', title: '1F1B16', sub: '6C6155', body: '3A3229', bar: 'B47632' },
    } as const;

    for (const sl of doc.slides || []) {
      const pal = paletteMap[sl.theme || 'obsidian'] || paletteMap.obsidian;
      const slide = pptx.addSlide();
      slide.background = { color: pal.bg };

      slide.addShape(pptx.ShapeType.rect, {
        x: 0.65,
        y: 0.52,
        w: 0.9,
        h: 0.07,
        fill: { color: pal.bar },
      });

      slide.addText(sl.title || 'Slide', {
        x: 0.65,
        y: 0.78,
        w: 11.9,
        h: 0.9,
        fontSize: 28,
        bold: true,
        color: pal.title,
        fontFace: 'Arial',
      });

      if (sl.subtitle?.trim()) {
        slide.addText(sl.subtitle, {
          x: 0.65,
          y: 1.65,
          w: 11.8,
          h: 0.48,
          fontSize: 14,
          color: pal.sub,
          fontFace: 'Arial',
        });
      }

      const bulletItems = (sl.bullets || [])
        .map((b) => b.trim())
        .filter(Boolean)
        .map((text) => ({
          text,
          options: { bullet: true, breakLine: true, paraSpaceAfter: 10 },
        }));

      if (bulletItems.length > 0) {
        slide.addText(bulletItems, {
          x: 0.72,
          y: sl.subtitle?.trim() ? 2.3 : 1.95,
          w: 11.6,
          h: 4.5,
          fontSize: 16,
          color: pal.body,
          valign: 'top',
          fontFace: 'Arial',
        });
      }
    }

    await pptx.writeFile({ fileName: `${safeSlug(doc.title)}.pptx` });
    return;
  }

  if (doc.format === 'docx') {
    const docx = await import('docx');
    const { AlignmentType, Document, HeadingLevel, Packer, Paragraph, TextRun } = docx;

    const parser = new DOMParser();
    const parsed = parser.parseFromString(doc.word?.html || '<p></p>', 'text/html');
    const paragraphs: InstanceType<typeof Paragraph>[] = [];

    const collectRuns = (
      node: Node,
      marks: { bold?: boolean; italics?: boolean; underline?: boolean } = {}
    ): InstanceType<typeof TextRun>[] => {
      if (node.nodeType === Node.TEXT_NODE) {
        const text = node.textContent || '';
        if (!text) return [];
        return [
          new TextRun({
            text,
            bold: marks.bold,
            italics: marks.italics,
            underline: marks.underline ? {} : undefined,
            size: 24,
          }),
        ];
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return [];
      const el = node as HTMLElement;
      const tag = el.tagName.toLowerCase();
      if (tag === 'br') return [new TextRun({ break: 1 })];
      const nextMarks = {
        bold: marks.bold || tag === 'b' || tag === 'strong',
        italics: marks.italics || tag === 'i' || tag === 'em',
        underline: marks.underline || tag === 'u',
      };
      return Array.from(el.childNodes).flatMap((child) => collectRuns(child, nextMarks));
    };

    const getAlignment = (el: HTMLElement) => {
      const align = el.style?.textAlign?.toLowerCase();
      if (align === 'center') return AlignmentType.CENTER;
      if (align === 'right') return AlignmentType.RIGHT;
      return AlignmentType.LEFT;
    };

    const walkBlocks = (parent: HTMLElement) => {
      for (const child of Array.from(parent.childNodes)) {
        if (child.nodeType === Node.TEXT_NODE) {
          const txt = child.textContent?.trim();
          if (txt) {
            paragraphs.push(new Paragraph({ children: [new TextRun({ text: txt, size: 24 })], spacing: { after: 140 } }));
          }
          continue;
        }
        if (child.nodeType !== Node.ELEMENT_NODE) continue;
        const el = child as HTMLElement;
        const tag = el.tagName.toLowerCase();

        if (tag === 'h1' || tag === 'h2' || tag === 'h3') {
          const level =
            tag === 'h1'
              ? HeadingLevel.HEADING_1
              : tag === 'h2'
              ? HeadingLevel.HEADING_2
              : HeadingLevel.HEADING_3;
          paragraphs.push(
            new Paragraph({
              text: el.textContent?.trim() || '',
              heading: level,
              alignment: getAlignment(el),
              spacing: { before: 240, after: 120 },
            })
          );
        } else if (tag === 'ul' || tag === 'ol') {
          const items = Array.from(el.querySelectorAll(':scope > li'));
          items.forEach((li, idx) => {
            const runs = collectRuns(li);
            if (tag === 'ul') {
              paragraphs.push(
                new Paragraph({
                  children: runs.length > 0 ? runs : [new TextRun({ text: li.textContent || '', size: 24 })],
                  bullet: { level: 0 },
                  spacing: { after: 80 },
                })
              );
            } else {
              paragraphs.push(
                new Paragraph({
                  children: [
                    new TextRun({ text: `${idx + 1}. `, bold: true, size: 24 }),
                    ...(runs.length > 0 ? runs : [new TextRun({ text: li.textContent || '', size: 24 })]),
                  ],
                  spacing: { after: 80 },
                })
              );
            }
          });
        } else {
          const runs = collectRuns(el);
          if (runs.length > 0) {
            paragraphs.push(
              new Paragraph({
                children: runs,
                alignment: getAlignment(el),
                spacing: { after: 140 },
              })
            );
          }
        }
      }
    };

    walkBlocks(parsed.body);
    if (paragraphs.length === 0) {
      paragraphs.push(new Paragraph({ text: doc.title }));
    }

    const fileDoc = new Document({
      creator: 'KK Studio',
      title: doc.title,
      sections: [{ children: paragraphs }],
    });
    const blob = await Packer.toBlob(fileDoc);
    triggerDownload(blob, `${safeSlug(doc.title)}.docx`);
    return;
  }

  // XLSX Export with real Excel formulas preserved
  const XLSX = await import('xlsx');
  const rows = doc.sheet?.rows || [['']];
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
    const longest = Math.max(12, ...rows.map((r) => String(r[c] || '').length + 3));
    return { wch: Math.min(longest, 44) };
  });
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, (doc.sheet?.sheetName || 'Sheet1').slice(0, 31));
  XLSX.writeFile(wb, `${safeSlug(doc.title)}.xlsx`);
}

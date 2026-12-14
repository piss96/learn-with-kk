import { useRef, useState, type ChangeEvent } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Bold,
  Copy,
  Download,
  Heading1,
  Heading2,
  ImagePlus,
  Italic,
  List,
  ListOrdered,
  MessageSquareQuote,
  Minus,
  Pilcrow,
  Plus,
  Printer,
  Quote,
  Redo2,
  Table2,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { t } from '../../i18n/strings';
import { ensureWordBlocks, WORD_PALETTES, WORD_THEME_LIST, wordBlocksToHtml } from '../../services/officeThemes';
import type { Language, OfficeDocument, WordBlock, WordBlockKind, WordDocData, WordThemeId } from '../../types/app';

interface WordGuiEditorProps {
  doc: OfficeDocument;
  lang: Language;
  onChange: (updated: OfficeDocument) => void;
  onExport: () => void;
}

const CALLOUT_TONES: Array<{ id: NonNullable<WordBlock['calloutTone']>; labelEn: string; labelVi: string }> = [
  { id: 'accent', labelEn: 'Theme', labelVi: 'Chủ đề' },
  { id: 'info', labelEn: 'Info', labelVi: 'Thông tin' },
  { id: 'tip', labelEn: 'Tip', labelVi: 'Mẹo hay' },
  { id: 'warn', labelEn: 'Note', labelVi: 'Lưu ý' },
];

function compressDocImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 840;
        const scale = Math.min(1, maxW / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas error'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.onerror = () => reject(new Error('Invalid image'));
      img.src = String(reader.result || '');
    };
    reader.onerror = () => reject(new Error('Read error'));
    reader.readAsDataURL(file);
  });
}

export function WordGuiEditor({ doc, lang, onChange, onExport }: WordGuiEditorProps) {
  const copy = t(lang);
  const isVi = lang === 'vi';
  const wordData = ensureWordBlocks(doc.word, doc.title);
  const blocks = wordData.blocks || [];
  const palette = WORD_PALETTES[wordData.theme || 'executive'];
  const accent = wordData.accentColor || palette.accent;

  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(blocks[0]?.id || null);
  const [undoStack, setUndoStack] = useState<WordDocData[]>([]);
  const [redoStack, setRedoStack] = useState<WordDocData[]>([]);
  const imgInputRef = useRef<HTMLInputElement | null>(null);

  const selectedBlock = blocks.find((b) => b.id === selectedBlockId) || null;
  const selectedIdx = blocks.findIndex((b) => b.id === selectedBlockId);

  const wordCount = [
    wordData.docTitle || '',
    wordData.docSubtitle || '',
    ...blocks.flatMap((b) => [b.text || '', b.label || '', ...(b.items || []), ...(b.rows?.flat() || [])]),
  ]
    .join(' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;

  const commitWord = (nextWord: WordDocData, recordUndo = true) => {
    if (recordUndo) {
      setUndoStack((prev) => [...prev.slice(-24), wordData]);
      setRedoStack([]);
    }
    const synced: WordDocData = {
      ...nextWord,
      html: wordBlocksToHtml(nextWord),
    };
    onChange({
      ...doc,
      title: synced.docTitle?.trim() ? synced.docTitle.trim().slice(0, 64) : doc.title,
      word: synced,
      updatedAt: Date.now(),
    });
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((r) => [...r, wordData]);
    onChange({ ...doc, word: prev, updatedAt: Date.now() });
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((u) => [...u, wordData]);
    onChange({ ...doc, word: next, updatedAt: Date.now() });
  };

  const updateBlock = (blockId: string, patch: Partial<WordBlock>, recordUndo = false) => {
    const nextBlocks = blocks.map((b) => (b.id === blockId ? { ...b, ...patch } : b));
    commitWord({ ...wordData, blocks: nextBlocks }, recordUndo);
  };

  const insertBlock = (kind: WordBlockKind, imageUrl?: string) => {
    const id = `wb_${crypto.randomUUID().slice(0, 6)}`;
    let created: WordBlock;
    if (kind === 'h1') created = { id, kind: 'h1', text: isVi ? 'Tiêu đề mục mới' : 'New Section Heading' };
    else if (kind === 'h2') created = { id, kind: 'h2', text: isVi ? 'Tiêu đề phụ' : 'Subsection Heading' };
    else if (kind === 'callout') {
      created = {
        id,
        kind: 'callout',
        calloutTone: 'accent',
        label: isVi ? 'Điểm nhấn quan trọng' : 'Key Highlight',
        text: isVi ? 'Nhập nội dung tóm tắt hoặc ghi chú nổi bật tại đây.' : 'Write an executive summary or highlighted takeaway here.',
      };
    } else if (kind === 'bullets' || kind === 'numbered') {
      created = {
        id,
        kind,
        items: isVi ? ['Mục đầu tiên', 'Mục thứ hai'] : ['First item', 'Second item'],
      };
    } else if (kind === 'table') {
      created = {
        id,
        kind: 'table',
        rows: isVi
          ? [
              ['Hạng mục', 'Chi tiết', 'Ghi chú'],
              ['Mục 1', 'Mô tả ngắn', 'Hoàn tất'],
              ['Mục 2', 'Mô tả ngắn', 'Đang xử lý'],
            ]
          : [
              ['Item', 'Details', 'Status'],
              ['Item 1', 'Short summary', 'Complete'],
              ['Item 2', 'Short summary', 'Active'],
            ],
      };
    } else if (kind === 'quote') {
      created = {
        id,
        kind: 'quote',
        text: isVi ? 'Một trích dẫn hoặc nhận định sâu sắc giúp tăng sức thuyết phục.' : 'A thoughtful pull quote adds clarity and editorial impact.',
        label: isVi ? 'Nguồn / Tác giả' : 'Author / Source',
      };
    } else if (kind === 'image' && imageUrl) {
      created = { id, kind: 'image', imageUrl };
    } else if (kind === 'divider') {
      created = { id, kind: 'divider' };
    } else {
      created = {
        id,
        kind: 'paragraph',
        text: isVi ? 'Nhập nội dung đoạn văn bản tại đây...' : 'Write your paragraph content here...',
      };
    }

    const insertPos = selectedIdx >= 0 ? selectedIdx + 1 : blocks.length;
    const nextBlocks = [...blocks];
    nextBlocks.splice(insertPos, 0, created);
    commitWord({ ...wordData, blocks: nextBlocks }, true);
    setSelectedBlockId(id);
  };

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressDocImage(file);
      insertBlock('image', dataUrl);
    } catch {
      // ignore invalid file
    }
  };

  const moveBlock = (dir: -1 | 1) => {
    if (selectedIdx < 0) return;
    const target = selectedIdx + dir;
    if (target < 0 || target >= blocks.length) return;
    const nextBlocks = [...blocks];
    [nextBlocks[selectedIdx], nextBlocks[target]] = [nextBlocks[target], nextBlocks[selectedIdx]];
    commitWord({ ...wordData, blocks: nextBlocks }, true);
  };

  const duplicateBlock = () => {
    if (!selectedBlock || selectedIdx < 0) return;
    const clone: WordBlock = {
      ...selectedBlock,
      id: `wb_${crypto.randomUUID().slice(0, 6)}`,
      items: selectedBlock.items ? [...selectedBlock.items] : undefined,
      rows: selectedBlock.rows ? selectedBlock.rows.map((r) => [...r]) : undefined,
    };
    const nextBlocks = [...blocks];
    nextBlocks.splice(selectedIdx + 1, 0, clone);
    commitWord({ ...wordData, blocks: nextBlocks }, true);
    setSelectedBlockId(clone.id);
  };

  const deleteBlock = () => {
    if (!selectedBlock || blocks.length <= 1) return;
    const nextBlocks = blocks.filter((b) => b.id !== selectedBlock.id);
    commitWord({ ...wordData, blocks: nextBlocks }, true);
    setSelectedBlockId(nextBlocks[Math.max(0, selectedIdx - 1)]?.id || null);
  };

  const applyWordTheme = (themeId: WordThemeId) => {
    const th = WORD_PALETTES[themeId];
    commitWord({ ...wordData, theme: themeId, accentColor: undefined, fontFamily: th.font }, true);
  };

  const paperFont =
    wordData.fontFamily === 'serif'
      ? 'Georgia, "Times New Roman", serif'
      : wordData.fontFamily === 'mono'
      ? 'var(--font-mono)'
      : 'var(--font-sans)';

  const headingsOutline = blocks.filter((b) => b.kind === 'h1' || b.kind === 'h2');

  return (
    <div id="word-gui-editor" className="office-gui-window canva-studio-window">
      {/* Titlebar */}
      <div className="office-gui-titlebar">
        <div className="office-gui-brand">
          <span className="office-app-badge docx">Word Studio</span>
          <input
            id="word-doc-title-input"
            type="text"
            className="doc-title-inline"
            value={doc.title}
            onChange={(e) => commitWord({ ...wordData, docTitle: e.target.value }, false)}
            aria-label="Document title"
          />
          <span className="studio-meta-chip">
            {wordCount} {isVi ? 'từ' : 'words'}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <button id="word-undo-btn" type="button" className="ribbon-btn" onClick={handleUndo} disabled={undoStack.length === 0} title="Undo">
            <Undo2 size={14} />
          </button>
          <button id="word-redo-btn" type="button" className="ribbon-btn" onClick={handleRedo} disabled={redoStack.length === 0} title="Redo">
            <Redo2 size={14} />
          </button>
          <button id="word-print-btn" type="button" className="ribbon-btn" onClick={() => window.print()} title={isVi ? 'In / Lưu PDF' : 'Print / Save PDF'}>
            <Printer size={14} />
          </button>
          <button id="word-export-btn" type="button" className="btn btn-primary btn-sm" onClick={onExport}>
            <Download size={14} />
            <span>{copy.exportBtn} .docx</span>
          </button>
        </div>
      </div>

      {/* Block Formatting Ribbon */}
      <div className="office-ribbon canva-context-ribbon" role="toolbar" aria-label="Word formatting tools">
        {selectedBlock ? (
          <>
            <span className="studio-sel-tag">{selectedBlock.kind.toUpperCase()}</span>
            {(selectedBlock.kind === 'paragraph' || selectedBlock.kind === 'h1' || selectedBlock.kind === 'h2') && (
              <>
                <button
                  id="word-bold-btn"
                  type="button"
                  className={`ribbon-btn compact ${selectedBlock.bold ? 'active' : ''}`}
                  onClick={() => updateBlock(selectedBlock.id, { bold: !selectedBlock.bold }, true)}
                  title="Bold"
                >
                  <Bold size={13} />
                </button>
                <button
                  id="word-italic-btn"
                  type="button"
                  className={`ribbon-btn compact ${selectedBlock.italic ? 'active' : ''}`}
                  onClick={() => updateBlock(selectedBlock.id, { italic: !selectedBlock.italic }, true)}
                  title="Italic"
                >
                  <Italic size={13} />
                </button>
                <span className="ribbon-sep" />
                <button
                  id="word-align-left-btn"
                  type="button"
                  className={`ribbon-btn compact ${(selectedBlock.align || 'left') === 'left' ? 'active' : ''}`}
                  onClick={() => updateBlock(selectedBlock.id, { align: 'left' }, true)}
                >
                  <AlignLeft size={13} />
                </button>
                <button
                  id="word-align-center-btn"
                  type="button"
                  className={`ribbon-btn compact ${selectedBlock.align === 'center' ? 'active' : ''}`}
                  onClick={() => updateBlock(selectedBlock.id, { align: 'center' }, true)}
                >
                  <AlignCenter size={13} />
                </button>
                <button
                  id="word-align-right-btn"
                  type="button"
                  className={`ribbon-btn compact ${selectedBlock.align === 'right' ? 'active' : ''}`}
                  onClick={() => updateBlock(selectedBlock.id, { align: 'right' }, true)}
                >
                  <AlignRight size={13} />
                </button>
              </>
            )}

            {selectedBlock.kind === 'callout' && (
              <>
                {CALLOUT_TONES.map((tone) => (
                  <button
                    key={tone.id}
                    id={`word-callout-tone-${tone.id}`}
                    type="button"
                    className={`ribbon-btn compact ${(selectedBlock.calloutTone || 'accent') === tone.id ? 'active' : ''}`}
                    onClick={() => updateBlock(selectedBlock.id, { calloutTone: tone.id }, true)}
                  >
                    {isVi ? tone.labelVi : tone.labelEn}
                  </button>
                ))}
              </>
            )}

            <span className="ribbon-sep" />
            <button id="word-block-up" type="button" className="ribbon-btn compact" onClick={() => moveBlock(-1)} disabled={selectedIdx <= 0} title="Move up">
              <ArrowUp size={13} />
            </button>
            <button id="word-block-down" type="button" className="ribbon-btn compact" onClick={() => moveBlock(1)} disabled={selectedIdx >= blocks.length - 1} title="Move down">
              <ArrowDown size={13} />
            </button>
            <button id="word-block-dup" type="button" className="ribbon-btn compact" onClick={duplicateBlock} title="Duplicate block">
              <Copy size={13} />
            </button>
            <button id="word-block-del" type="button" className="ribbon-btn compact danger" onClick={deleteBlock} disabled={blocks.length <= 1} title="Delete block">
              <Trash2 size={13} />
            </button>
          </>
        ) : (
          <span className="ribbon-label-muted">
            {isVi ? 'Nhấp vào một khối trên trang để tùy chỉnh' : 'Click any block on the page to style or reorder'}
          </span>
        )}
      </div>

      {/* 2-Pane Word Studio Body */}
      <div className="canva-studio-body">
        <aside className="canva-left-panel word-left-panel" aria-label="Word studio tools">
          <div className="canva-rail-scroll">
            <div className="canva-pane-label">{isVi ? 'Chèn khối nội dung' : 'Insert Block'}</div>
            <input
              ref={imgInputRef}
              id="word-image-upload-input"
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              style={{ display: 'none' }}
            />
            <div className="canva-insert-grid">
              <button id="word-insert-h1" type="button" className="canva-insert-tile" onClick={() => insertBlock('h1')}>
                <Heading1 size={15} />
                <span>{isVi ? 'Mục H1' : 'Heading 1'}</span>
              </button>
              <button id="word-insert-h2" type="button" className="canva-insert-tile" onClick={() => insertBlock('h2')}>
                <Heading2 size={15} />
                <span>{isVi ? 'Mục H2' : 'Heading 2'}</span>
              </button>
              <button id="word-insert-p" type="button" className="canva-insert-tile" onClick={() => insertBlock('paragraph')}>
                <Pilcrow size={15} />
                <span>{isVi ? 'Đoạn văn' : 'Paragraph'}</span>
              </button>
              <button id="word-insert-callout" type="button" className="canva-insert-tile" onClick={() => insertBlock('callout')}>
                <MessageSquareQuote size={15} />
                <span>{isVi ? 'Khung nhấn' : 'Callout'}</span>
              </button>
              <button id="word-insert-ul" type="button" className="canva-insert-tile" onClick={() => insertBlock('bullets')}>
                <List size={15} />
                <span>{isVi ? 'Gạch đầu dòng' : 'Bullets'}</span>
              </button>
              <button id="word-insert-ol" type="button" className="canva-insert-tile" onClick={() => insertBlock('numbered')}>
                <ListOrdered size={15} />
                <span>{isVi ? 'Đánh số' : 'Numbered'}</span>
              </button>
              <button id="word-insert-table" type="button" className="canva-insert-tile" onClick={() => insertBlock('table')}>
                <Table2 size={15} />
                <span>{isVi ? 'Bảng dữ liệu' : 'Table'}</span>
              </button>
              <button id="word-insert-quote" type="button" className="canva-insert-tile" onClick={() => insertBlock('quote')}>
                <Quote size={15} />
                <span>{isVi ? 'Trích dẫn' : 'Quote'}</span>
              </button>
              <button id="word-insert-img" type="button" className="canva-insert-tile" onClick={() => imgInputRef.current?.click()}>
                <ImagePlus size={15} />
                <span>{isVi ? 'Hình ảnh' : 'Image'}</span>
              </button>
              <button id="word-insert-divider" type="button" className="canva-insert-tile" onClick={() => insertBlock('divider')}>
                <Minus size={15} />
                <span>{isVi ? 'Đường kẻ' : 'Divider'}</span>
              </button>
            </div>

            <div className="canva-pane-label" style={{ marginTop: 16 }}>
              {isVi ? 'Phong cách tài liệu' : 'Document Style'}
            </div>
            <div className="canva-layout-grid">
              {WORD_THEME_LIST.map((th) => (
                <button
                  key={th.id}
                  id={`word-theme-${th.id}`}
                  type="button"
                  className={`canva-layout-chip ${wordData.theme === th.id ? 'active' : ''}`}
                  onClick={() => applyWordTheme(th.id)}
                >
                  <span className="word-theme-dot" style={{ background: th.accent }} />
                  <span>{isVi ? th.nameVi : th.name}</span>
                </button>
              ))}
            </div>

            <div className="canva-custom-colors" style={{ marginTop: 10 }}>
              <label className="canva-color-row">
                <span>{isVi ? 'Màu chủ đạo' : 'Accent Color'}</span>
                <input
                  id="word-accent-color-input"
                  type="color"
                  value={accent}
                  onChange={(e) => commitWord({ ...wordData, accentColor: e.target.value }, false)}
                />
              </label>
              <div className="canva-color-row">
                <span>{isVi ? 'Phông chữ' : 'Typography'}</span>
                <select
                  id="word-font-select"
                  className="ribbon-select"
                  value={wordData.fontFamily || 'sans'}
                  onChange={(e) => commitWord({ ...wordData, fontFamily: e.target.value as 'sans' | 'serif' | 'mono' }, true)}
                >
                  <option value="sans">Modern Sans</option>
                  <option value="serif">Editorial Serif</option>
                  <option value="mono">Technical Mono</option>
                </select>
              </div>
              <div className="canva-color-row">
                <span>{isVi ? 'Khổ trang' : 'Page Width'}</span>
                <select
                  id="word-width-select"
                  className="ribbon-select"
                  value={wordData.pageWidth || 'standard'}
                  onChange={(e) => commitWord({ ...wordData, pageWidth: e.target.value as 'standard' | 'wide' }, true)}
                >
                  <option value="standard">{isVi ? 'Chuẩn A4' : 'Standard'}</option>
                  <option value="wide">{isVi ? 'Mở rộng' : 'Wide'}</option>
                </select>
              </div>
            </div>

            {headingsOutline.length > 0 && (
              <>
                <div className="canva-pane-label" style={{ marginTop: 16 }}>
                  {isVi ? 'Mục lục nhanh' : 'Outline'}
                </div>
                <div className="word-outline-list">
                  {headingsOutline.map((h) => (
                    <button
                      key={`out-${h.id}`}
                      type="button"
                      className={`word-outline-item ${h.kind === 'h2' ? 'sub' : ''} ${selectedBlockId === h.id ? 'active' : ''}`}
                      onClick={() => setSelectedBlockId(h.id)}
                    >
                      {h.text}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </aside>

        {/* Interactive Styled Document Paper */}
        <div className="word-well">
          <div
            id="word-editable-page"
            className={`word-paper studio-paper ${wordData.pageWidth === 'wide' ? 'wide' : ''}`}
            style={{ background: palette.paperBg, fontFamily: paperFont }}
          >
            {/* Cover Header Banner */}
            <header className="word-cover-header" style={{ borderBottomColor: accent }}>
              <input
                id="word-category-input"
                type="text"
                className="word-cover-badge-input"
                value={wordData.categoryBadge || ''}
                onChange={(e) => commitWord({ ...wordData, categoryBadge: e.target.value }, false)}
                placeholder={isVi ? 'PHÂN LOẠI TÀI LIỆU' : 'DOCUMENT CATEGORY'}
                style={{ color: accent }}
              />
              <input
                id="word-cover-title-input"
                type="text"
                className="word-cover-title-input"
                value={wordData.docTitle || ''}
                onChange={(e) => commitWord({ ...wordData, docTitle: e.target.value }, false)}
                placeholder={isVi ? 'Tiêu đề tài liệu...' : 'Document title...'}
                style={{ color: palette.headingColor }}
              />
              <input
                id="word-cover-subtitle-input"
                type="text"
                className="word-cover-sub-input"
                value={wordData.docSubtitle || ''}
                onChange={(e) => commitWord({ ...wordData, docSubtitle: e.target.value }, false)}
                placeholder={isVi ? 'Phụ đề hoặc mô tả ngắn...' : 'Optional subtitle or summary...'}
              />
              <input
                id="word-author-input"
                type="text"
                className="word-cover-meta-input"
                value={wordData.authorLine || ''}
                onChange={(e) => commitWord({ ...wordData, authorLine: e.target.value }, false)}
                placeholder="KK Studio · 2026"
              />
            </header>

            {/* Editable Blocks */}
            <div className="word-blocks-stack">
              {blocks.map((block) => {
                const isSel = block.id === selectedBlockId;
                return (
                  <div
                    key={block.id}
                    className={`word-block-wrap ${isSel ? 'selected' : ''}`}
                    onClick={() => setSelectedBlockId(block.id)}
                  >
                    {block.kind === 'h1' && (
                      <input
                        id={`wb-h1-${block.id}`}
                        type="text"
                        className="wb-h1-input"
                        value={block.text || ''}
                        onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                        style={{ color: accent, textAlign: block.align || 'left' }}
                      />
                    )}

                    {block.kind === 'h2' && (
                      <input
                        id={`wb-h2-${block.id}`}
                        type="text"
                        className="wb-h2-input"
                        value={block.text || ''}
                        onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                        style={{ color: palette.headingColor, textAlign: block.align || 'left' }}
                      />
                    )}

                    {block.kind === 'paragraph' && (
                      <textarea
                        id={`wb-p-${block.id}`}
                        className="wb-p-textarea"
                        rows={Math.max(2, Math.ceil((block.text?.length || 1) / 84))}
                        value={block.text || ''}
                        onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                        style={{
                          textAlign: block.align || 'left',
                          fontWeight: block.bold ? 700 : 400,
                          fontStyle: block.italic ? 'italic' : 'normal',
                        }}
                      />
                    )}

                    {block.kind === 'callout' && (
                      <div
                        className={`wb-callout tone-${block.calloutTone || 'accent'}`}
                        style={
                          (block.calloutTone || 'accent') === 'accent'
                            ? { borderLeftColor: accent, background: palette.tint }
                            : undefined
                        }
                      >
                        <input
                          id={`wb-callout-lbl-${block.id}`}
                          type="text"
                          className="wb-callout-label"
                          value={block.label || ''}
                          onChange={(e) => updateBlock(block.id, { label: e.target.value })}
                          style={(block.calloutTone || 'accent') === 'accent' ? { color: accent } : undefined}
                        />
                        <textarea
                          id={`wb-callout-txt-${block.id}`}
                          className="wb-callout-text"
                          rows={2}
                          value={block.text || ''}
                          onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                        />
                      </div>
                    )}

                    {block.kind === 'quote' && (
                      <div className="wb-quote" style={{ borderLeftColor: accent }}>
                        <textarea
                          id={`wb-quote-txt-${block.id}`}
                          className="wb-quote-text"
                          rows={2}
                          value={block.text || ''}
                          onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                        />
                        <input
                          id={`wb-quote-author-${block.id}`}
                          type="text"
                          className="wb-quote-author"
                          value={block.label || ''}
                          onChange={(e) => updateBlock(block.id, { label: e.target.value })}
                          placeholder={isVi ? '— Tác giả / Nguồn' : '— Author / Source'}
                        />
                      </div>
                    )}

                    {(block.kind === 'bullets' || block.kind === 'numbered') && (
                      <div className="wb-list">
                        {(block.items || []).map((item, iIdx) => (
                          <div key={`${block.id}-li-${iIdx}`} className="wb-list-row">
                            <span className="wb-list-marker" style={{ color: accent }}>
                              {block.kind === 'bullets' ? '•' : `${iIdx + 1}.`}
                            </span>
                            <input
                              id={`wb-li-${block.id}-${iIdx}`}
                              type="text"
                              className="wb-list-input"
                              value={item}
                              onChange={(e) => {
                                const nextItems = [...(block.items || [])];
                                nextItems[iIdx] = e.target.value;
                                updateBlock(block.id, { items: nextItems });
                              }}
                            />
                            {isSel && (block.items?.length || 0) > 1 && (
                              <button
                                type="button"
                                className="wb-mini-btn"
                                onClick={() =>
                                  updateBlock(
                                    block.id,
                                    { items: (block.items || []).filter((_, idx) => idx !== iIdx) },
                                    true
                                  )
                                }
                                aria-label="Remove list item"
                              >
                                <X size={12} />
                              </button>
                            )}
                          </div>
                        ))}
                        {isSel && (
                          <button
                            id={`wb-add-li-${block.id}`}
                            type="button"
                            className="wb-add-inline"
                            style={{ color: accent }}
                            onClick={() => updateBlock(block.id, { items: [...(block.items || []), ''] }, true)}
                          >
                            <Plus size={12} /> {isVi ? 'Thêm mục' : 'Add item'}
                          </button>
                        )}
                      </div>
                    )}

                    {block.kind === 'table' && block.rows && (
                      <div className="wb-table-wrap">
                        <table className="wb-table">
                          <tbody>
                            {block.rows.map((row, rIdx) => (
                              <tr
                                key={`${block.id}-r-${rIdx}`}
                                style={
                                  rIdx === 0
                                    ? { background: accent, color: '#ffffff' }
                                    : rIdx % 2 === 0
                                    ? { background: palette.tint }
                                    : undefined
                                }
                              >
                                {row.map((cell, cIdx) => (
                                  <td key={`${block.id}-${rIdx}-${cIdx}`}>
                                    <input
                                      id={`wb-cell-${block.id}-${rIdx}-${cIdx}`}
                                      type="text"
                                      className={`wb-table-input ${rIdx === 0 ? 'head' : ''}`}
                                      value={cell}
                                      onChange={(e) => {
                                        const nextRows = (block.rows || []).map((r, ri) =>
                                          ri === rIdx
                                            ? r.map((cv, ci) => (ci === cIdx ? e.target.value : cv))
                                            : r
                                        );
                                        updateBlock(block.id, { rows: nextRows });
                                      }}
                                    />
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        {isSel && (
                          <div className="wb-table-actions">
                            <button
                              type="button"
                              className="wb-add-inline"
                              style={{ color: accent }}
                              onClick={() => {
                                const cols = block.rows?.[0]?.length || 3;
                                updateBlock(
                                  block.id,
                                  { rows: [...(block.rows || []), Array.from({ length: cols }, () => '')] },
                                  true
                                );
                              }}
                            >
                              <Plus size={12} /> {isVi ? 'Dòng' : 'Row'}
                            </button>
                            <button
                              type="button"
                              className="wb-add-inline"
                              style={{ color: accent }}
                              onClick={() => {
                                updateBlock(
                                  block.id,
                                  { rows: (block.rows || []).map((r) => [...r, '']) },
                                  true
                                );
                              }}
                            >
                              <Plus size={12} /> {isVi ? 'Cột' : 'Col'}
                            </button>
                            {(block.rows?.length || 0) > 2 && (
                              <button
                                type="button"
                                className="wb-add-inline"
                                onClick={() =>
                                  updateBlock(block.id, { rows: (block.rows || []).slice(0, -1) }, true)
                                }
                              >
                                <Minus size={12} /> {isVi ? 'Bớt dòng' : 'Row'}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {block.kind === 'image' && block.imageUrl && (
                      <div className="wb-img-wrap">
                        <img src={block.imageUrl} alt="Document visual" className="wb-img" />
                      </div>
                    )}

                    {block.kind === 'divider' && <hr className="wb-divider" />}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

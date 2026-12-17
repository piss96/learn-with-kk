import { useRef, useState, type ChangeEvent, type PointerEvent as ReactPointerEvent } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Bold,
  Circle,
  Copy,
  Download,
  Heading,
  Image as ImageIcon,
  ImagePlus,
  Italic,
  LayoutTemplate,
  Loader2,
  Minus,
  Move,
  Palette,
  Plus,
  Redo2,
  RefreshCw,
  Shapes,
  Sparkles,
  Square,
  Tag,
  Trash2,
  Type,
  Undo2,
  Upload,
  Wand2,
} from 'lucide-react';
import { generateAiVisual } from '../../services/aiImageService';
import { downloadPosterImage, POSTER_EXPORT_DIMS } from '../../services/posterExportService';
import {
  adaptPosterToRatio,
  applyThemeToPoster,
  compilePosterDraft,
  getPosterPalette,
  POSTER_THEME_LIST,
} from '../../services/posterThemes';
import type {
  Language,
  OfficeDocument,
  PosterAspectRatio,
  PosterData,
  PosterElement,
  PosterLayoutId,
  PosterThemeId,
} from '../../types/app';

interface PosterGuiEditorProps {
  doc: OfficeDocument;
  lang: Language;
  onChange: (updated: OfficeDocument) => void;
}

type PosterRailTab = 'images' | 'design' | 'elements';

const ASPECT_OPTIONS: Array<{ id: PosterAspectRatio; labelEn: string; labelVi: string }> = [
  { id: '9:16', labelEn: '9:16 Story', labelVi: '9:16 Dọc' },
  { id: '1:1', labelEn: '1:1 Square', labelVi: '1:1 Vuông' },
  { id: '16:9', labelEn: '16:9 Wide', labelVi: '16:9 Ngang' },
];

const POSTER_LAYOUTS: Array<{ id: PosterLayoutId; labelEn: string; labelVi: string }> = [
  { id: 'hero_bleed', labelEn: 'Full-Bleed Hero', labelVi: 'Ảnh Tràn Viền' },
  { id: 'editorial_split', labelEn: 'Editorial Split', labelVi: 'Chia Đôi Ảnh' },
  { id: 'framed_showcase', labelEn: 'Framed Showcase', labelVi: 'Khung Trưng Bày' },
  { id: 'bold_type', labelEn: 'Bold Typography', labelVi: 'Chữ Đồ Họa' },
];

const QUICK_SWATCHES = ['#FFFFFF', '#0D1017', '#E87342', '#38BDF8', '#34D399', '#F59E0B', '#E11D48', '#2563EB'];

function compressPosterImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 1400;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.88));
      };
      img.onerror = () => reject(new Error('Invalid image'));
      img.src = String(reader.result || '');
    };
    reader.onerror = () => reject(new Error('Read error'));
    reader.readAsDataURL(file);
  });
}

export function PosterGuiEditor({ doc, lang, onChange }: PosterGuiEditorProps) {
  const isVi = lang === 'vi';
  const poster: PosterData = doc.poster || compilePosterDraft({ headline: doc.title }, '9:16');
  const palette = getPosterPalette(poster);
  const elements = poster.elements || [];

  const [railTab, setRailTab] = useState<PosterRailTab>('images');
  const [selectedElId, setSelectedElId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(100);
  const [exportFmt, setExportFmt] = useState<'png' | 'jpg'>('png');
  const [exportingRatio, setExportingRatio] = useState<PosterAspectRatio | null>(null);
  const [bgPrompt, setBgPrompt] = useState(poster.backgroundImagePrompt || '');
  const [fgPrompt, setFgPrompt] = useState('');
  const [imgBusy, setImgBusy] = useState(false);
  const [undoStack, setUndoStack] = useState<PosterData[]>([]);
  const [redoStack, setRedoStack] = useState<PosterData[]>([]);

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const bgUploadRef = useRef<HTMLInputElement | null>(null);
  const fgUploadRef = useRef<HTMLInputElement | null>(null);
  const replaceElUploadRef = useRef<HTMLInputElement | null>(null);

  const dragStateRef = useRef<{
    mode: 'move' | 'resize';
    elId: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    canvasW: number;
    canvasH: number;
  } | null>(null);

  const selectedEl = elements.find((e) => e.id === selectedElId) || null;

  const commitPoster = (nextPoster: PosterData, recordUndo = true) => {
    if (recordUndo) {
      setUndoStack((prev) => [...prev.slice(-24), poster]);
      setRedoStack([]);
    }
    onChange({
      ...doc,
      poster: nextPoster,
      updatedAt: Date.now(),
    });
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((r) => [...r, poster]);
    onChange({ ...doc, poster: prev, updatedAt: Date.now() });
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((u) => [...u, poster]);
    onChange({ ...doc, poster: next, updatedAt: Date.now() });
  };

  const updatePoster = (patch: Partial<PosterData>, recordUndo = true) => {
    commitPoster({ ...poster, ...patch }, recordUndo);
  };

  const updateElement = (elId: string, patch: Partial<PosterElement>, recordUndo = true) => {
    const nextEls = elements.map((el) => (el.id === elId ? { ...el, ...patch } : el));
    commitPoster({ ...poster, elements: nextEls }, recordUndo);
  };

  const handleRatioChange = (nextRatio: PosterAspectRatio) => {
    if (nextRatio === poster.aspectRatio) return;
    commitPoster(adaptPosterToRatio(poster, nextRatio));
    setSelectedElId(null);
  };

  const handleSwitchLayout = (nextLayout: PosterLayoutId) => {
    const badge = elements.find((e) => e.kind === 'badge')?.text;
    const heading = elements.find((e) => e.kind === 'heading')?.text || doc.title;
    const subtitle = elements.find((e) => e.kind === 'text')?.text;
    const card = elements.find((e) => e.kind === 'card');
    const cta = elements.find((e) => e.kind === 'cta')?.text;
    const existingImg =
      poster.backgroundImageUrl || elements.find((e) => e.kind === 'image' && e.imageUrl)?.imageUrl;
    const existingImgPrompt =
      poster.backgroundImagePrompt || elements.find((e) => e.kind === 'image')?.imagePrompt || heading;
    const isSplit = nextLayout === 'editorial_split' || nextLayout === 'framed_showcase';

    const rebuilt = compilePosterDraft(
      {
        theme: poster.theme,
        layout: nextLayout,
        badge,
        headline: heading,
        subtitle,
        detailsTitle: card?.label,
        detailsBody: card?.text,
        ctaText: cta,
        bgColor: poster.bgColor,
        bgSecondary: poster.bgSecondary,
        accentColor: poster.accentColor,
        backgroundImageUrl: isSplit || nextLayout === 'bold_type' ? undefined : existingImg,
        featureImageUrl: isSplit ? existingImg : undefined,
        backgroundImagePrompt: existingImgPrompt,
        featureImagePrompt: existingImgPrompt,
      },
      poster.aspectRatio
    );
    commitPoster(rebuilt);
    setSelectedElId(null);
  };

  const handleDirectDownload = async (ratio: PosterAspectRatio) => {
    if (exportingRatio) return;
    setExportingRatio(ratio);
    try {
      await downloadPosterImage(poster, doc.title, ratio, exportFmt);
    } finally {
      setExportingRatio(null);
    }
  };

  /* -------------------- Drag & Resize -------------------- */
  const startPointerOp = (e: ReactPointerEvent, el: PosterElement, mode: 'move' | 'resize') => {
    e.stopPropagation();
    e.preventDefault();
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    setSelectedElId(el.id);
    setUndoStack((prev) => [...prev.slice(-24), poster]);
    setRedoStack([]);
    dragStateRef.current = {
      mode,
      elId: el.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: el.x,
      origY: el.y,
      origW: el.w,
      origH: el.h,
      canvasW: rect.width,
      canvasH: rect.height,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: ReactPointerEvent) => {
    const st = dragStateRef.current;
    if (!st) return;
    const dxPct = ((e.clientX - st.startX) / st.canvasW) * 100;
    const dyPct = ((e.clientY - st.startY) / st.canvasH) * 100;
    if (st.mode === 'move') {
      const nextX = Math.max(-4, Math.min(95, Number((st.origX + dxPct).toFixed(1))));
      const nextY = Math.max(-4, Math.min(95, Number((st.origY + dyPct).toFixed(1))));
      updateElement(st.elId, { x: nextX, y: nextY }, false);
    } else {
      const nextW = Math.max(8, Math.min(100 - st.origX, Number((st.origW + dxPct).toFixed(1))));
      const nextH = Math.max(3.5, Math.min(100 - st.origY, Number((st.origH + dyPct).toFixed(1))));
      updateElement(st.elId, { w: nextW, h: nextH }, false);
    }
  };

  const handlePointerUp = () => {
    dragStateRef.current = null;
  };

  /* -------------------- Image Upload & AI Generation -------------------- */
  const handleBgUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const url = await compressPosterImageFile(file);
      updatePoster({
        backgroundImageUrl: url,
        overlayOpacity: poster.overlayOpacity && poster.overlayOpacity > 0.15 ? poster.overlayOpacity : 0.48,
      });
    } catch {
      // ignore invalid file
    }
  };

  const handleFgUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const url = await compressPosterImageFile(file);
      insertElement('image', undefined, url);
    } catch {
      // ignore
    }
  };

  const handleReplaceElUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !selectedEl || selectedEl.kind !== 'image') return;
    try {
      const url = await compressPosterImageFile(file);
      updateElement(selectedEl.id, { imageUrl: url });
    } catch {
      // ignore
    }
  };

  const handleGenerateBgAi = async () => {
    const promptText = (bgPrompt || poster.backgroundImagePrompt || doc.title || 'modern graphic poster artwork').trim();
    if (!promptText || imgBusy) return;
    setImgBusy(true);
    try {
      const res = await generateAiVisual({
        prompt: promptText,
        aspectRatio: poster.aspectRatio,
        qualityMode: 'poster',
        palette: {
          bg: palette.bg,
          accent: palette.accent,
          secondary: palette.bgSecondary,
          isDark: palette.isDark,
        },
      });
      // If using split/framed layout and there's a primary photo slot, update it; otherwise update background
      const primaryPhoto = elements.find((el) => el.kind === 'image');
      if ((poster.layout === 'editorial_split' || poster.layout === 'framed_showcase') && primaryPhoto) {
        updateElement(primaryPhoto.id, { imageUrl: res.imageDataUrl, imagePrompt: promptText });
      } else {
        updatePoster({
          backgroundImageUrl: res.imageDataUrl,
          backgroundImagePrompt: promptText,
          overlayOpacity: poster.overlayOpacity && poster.overlayOpacity > 0.12 ? poster.overlayOpacity : 0.5,
        });
      }
    } finally {
      setImgBusy(false);
    }
  };

  const handleGenerateFgAi = async (targetElId?: string, promptOverride?: string) => {
    const promptText = (promptOverride || fgPrompt || selectedEl?.imagePrompt || doc.title).trim();
    if (!promptText || imgBusy) return;
    setImgBusy(true);
    try {
      const res = await generateAiVisual({
        prompt: promptText,
        aspectRatio: poster.aspectRatio === '9:16' ? '1:1' : poster.aspectRatio,
        qualityMode: 'poster',
        palette: {
          bg: palette.bg,
          accent: palette.accent,
          secondary: palette.bgSecondary,
          isDark: palette.isDark,
        },
      });
      if (targetElId) {
        updateElement(targetElId, { imageUrl: res.imageDataUrl, imagePrompt: promptText });
      } else {
        insertElement('image', undefined, res.imageDataUrl, promptText);
        setFgPrompt('');
      }
    } finally {
      setImgBusy(false);
    }
  };

  /* -------------------- Element CRUD -------------------- */
  const insertElement = (
    kind: PosterElement['kind'],
    shapeType?: PosterElement['shapeType'],
    imageUrl?: string,
    imagePrompt?: string
  ) => {
    const maxZ = elements.reduce((acc, el) => Math.max(acc, el.zIndex ?? 1), 1);
    const id = `pel_${crypto.randomUUID().slice(0, 6)}`;
    const overPhoto = Boolean(poster.backgroundImageUrl && (poster.overlayOpacity ?? 0.4) >= 0.25);
    let created: PosterElement;

    if (kind === 'heading') {
      created = {
        id,
        kind: 'heading',
        x: 10,
        y: 26,
        w: 80,
        h: 16,
        zIndex: maxZ + 1,
        text: isVi ? 'Tiêu đề Nổi bật' : 'Bold Poster Headline',
        textColor: overPhoto ? '#FFFFFF' : palette.text,
        fontSize: 38,
        fontFamily: palette.font,
        fontWeight: 'bold',
        align: 'left',
      };
    } else if (kind === 'text') {
      created = {
        id,
        kind: 'text',
        x: 10,
        y: 46,
        w: 76,
        h: 11,
        zIndex: maxZ + 1,
        text: isVi ? 'Nhấp vào đây để chỉnh sửa văn bản poster của bạn...' : 'Click here to customize your poster message...',
        textColor: overPhoto ? 'rgba(241,245,255,0.88)' : palette.muted,
        fontSize: 17,
        fontFamily: palette.font,
        align: 'left',
      };
    } else if (kind === 'badge') {
      created = {
        id,
        kind: 'badge',
        x: 10,
        y: 12,
        w: 36,
        h: 5.5,
        zIndex: maxZ + 1,
        text: isVi ? 'SỰ KIỆN ĐẶC BIỆT' : 'SPECIAL EVENT',
        bgColor: palette.accent,
        textColor: palette.accentText,
        borderColor: palette.accent,
        fontSize: 12,
        fontWeight: 'bold',
        align: 'center',
      };
    } else if (kind === 'cta') {
      created = {
        id,
        kind: 'cta',
        x: 10,
        y: 84,
        w: 44,
        h: 6.5,
        zIndex: maxZ + 1,
        text: isVi ? 'ĐĂNG KÝ NGAY' : 'GET STARTED',
        bgColor: palette.accent,
        textColor: palette.accentText,
        fontSize: 14,
        fontWeight: 'bold',
        borderRadius: 999,
        align: 'center',
      };
    } else if (kind === 'card') {
      created = {
        id,
        kind: 'card',
        x: 10,
        y: 66,
        w: 80,
        h: 13,
        zIndex: maxZ + 1,
        label: isVi ? 'THỜI GIAN & ĐỊA ĐIỂM' : 'DATE & LOCATION',
        text: isVi ? '20/12/2026 · 18:30 · Hội trường A' : 'Dec 20, 2026 · 6:30 PM · Main Hall',
        bgColor: overPhoto ? 'rgba(10,14,22,0.74)' : palette.surface,
        borderColor: palette.surfaceBorder,
        textColor: overPhoto ? '#F8FAFC' : palette.text,
        accentColor: palette.accent,
        borderRadius: 16,
        fontSize: 14,
      };
    } else if (kind === 'image' && imageUrl) {
      created = {
        id,
        kind: 'image',
        x: 16,
        y: 20,
        w: 68,
        h: 38,
        zIndex: maxZ + 1,
        imageUrl,
        imagePrompt,
        imageFit: 'cover',
        borderRadius: 18,
      };
    } else {
      created = {
        id,
        kind: 'shape',
        shapeType: shapeType || 'rounded',
        x: 12,
        y: 22,
        w: shapeType === 'line' ? 36 : 26,
        h: shapeType === 'line' ? 1.2 : 18,
        zIndex: maxZ + 1,
        bgColor: palette.accent,
        borderRadius: shapeType === 'rounded' ? 16 : 0,
        opacity: shapeType === 'line' ? 0.9 : 0.3,
      };
    }

    commitPoster({ ...poster, elements: [...elements, created] });
    setSelectedElId(id);
  };

  const duplicateSelectedEl = () => {
    if (!selectedEl) return;
    const maxZ = elements.reduce((acc, el) => Math.max(acc, el.zIndex ?? 1), 1);
    const clone: PosterElement = {
      ...selectedEl,
      id: `pel_${crypto.randomUUID().slice(0, 6)}`,
      x: Math.min(82, selectedEl.x + 3),
      y: Math.min(82, selectedEl.y + 3),
      zIndex: maxZ + 1,
    };
    commitPoster({ ...poster, elements: [...elements, clone] });
    setSelectedElId(clone.id);
  };

  const deleteSelectedEl = () => {
    if (!selectedEl) return;
    commitPoster({ ...poster, elements: elements.filter((e) => e.id !== selectedEl.id) });
    setSelectedElId(null);
  };

  const shiftZIndex = (delta: number) => {
    if (!selectedEl) return;
    updateElement(selectedEl.id, { zIndex: Math.max(1, (selectedEl.zIndex ?? 1) + delta) });
  };

  const fontCss = (family?: 'sans' | 'serif' | 'mono') =>
    family === 'serif'
      ? 'Georgia, "Times New Roman", serif'
      : family === 'mono'
      ? 'var(--font-mono)'
      : 'var(--font-display)';

  const aspectMaxWidth =
    poster.aspectRatio === '9:16'
      ? Math.round(390 * (zoom / 100))
      : poster.aspectRatio === '1:1'
      ? Math.round(540 * (zoom / 100))
      : Math.round(820 * (zoom / 100));

  const aspectCss =
    poster.aspectRatio === '9:16' ? '9 / 16' : poster.aspectRatio === '1:1' ? '1 / 1' : '16 / 9';

  const bgPreviewUrl =
    poster.backgroundImageUrl || elements.find((e) => e.kind === 'image' && e.imageUrl)?.imageUrl;

  return (
    <div id="poster-gui-editor" className="office-gui-window canva-studio-window poster-studio-window">
      <input
        ref={bgUploadRef}
        id="poster-bg-upload-input"
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleBgUpload}
        style={{ display: 'none' }}
      />
      <input
        ref={fgUploadRef}
        id="poster-fg-upload-input"
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleFgUpload}
        style={{ display: 'none' }}
      />
      <input
        ref={replaceElUploadRef}
        id="poster-replace-el-upload-input"
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleReplaceElUpload}
        style={{ display: 'none' }}
      />

      {/* Titlebar with Aspect Ratio Switcher + Direct Download in 9:16 / 1:1 / 16:9 */}
      <div className="office-gui-titlebar">
        <div className="office-gui-brand">
          <span className="office-app-badge poster">Poster Studio</span>
          <input
            id="poster-doc-title-input"
            type="text"
            className="doc-title-inline"
            value={doc.title}
            onChange={(e) => onChange({ ...doc, title: e.target.value, updatedAt: Date.now() })}
            aria-label="Poster title"
          />
          <div className="poster-ratio-pills" role="group" aria-label="Poster aspect ratio">
            {ASPECT_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                id={`poster-ratio-btn-${opt.id.replace(':', 'x')}`}
                type="button"
                className={`poster-ratio-pill ${poster.aspectRatio === opt.id ? 'active' : ''}`}
                onClick={() => handleRatioChange(opt.id)}
              >
                {opt.id}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <button
            id="poster-undo-btn"
            type="button"
            className="ribbon-btn"
            onClick={handleUndo}
            disabled={undoStack.length === 0}
            title="Undo"
          >
            <Undo2 size={14} />
          </button>
          <button
            id="poster-redo-btn"
            type="button"
            className="ribbon-btn"
            onClick={handleRedo}
            disabled={redoStack.length === 0}
            title="Redo"
          >
            <Redo2 size={14} />
          </button>
          <select
            id="poster-export-fmt-select"
            className="ribbon-select"
            value={exportFmt}
            onChange={(e) => setExportFmt(e.target.value as 'png' | 'jpg')}
            aria-label="Download image format"
          >
            <option value="png">PNG</option>
            <option value="jpg">JPG</option>
          </select>

          <div className="poster-export-group" role="group" aria-label="Direct poster downloads">
            {(['9:16', '1:1', '16:9'] as PosterAspectRatio[]).map((r) => {
              const isActiveRatio = r === poster.aspectRatio;
              return (
                <button
                  key={`dl-${r}`}
                  id={`poster-download-${r.replace(':', 'x')}-btn`}
                  type="button"
                  className={isActiveRatio ? 'btn btn-primary btn-sm' : 'ribbon-btn'}
                  disabled={exportingRatio !== null}
                  onClick={() => void handleDirectDownload(r)}
                  title={`${isVi ? 'Tải trực tiếp' : 'Download directly'} ${r} (${POSTER_EXPORT_DIMS[r].label})`}
                >
                  {exportingRatio === r ? (
                    <Loader2 size={13} style={{ animation: 'spin 1s linear infinite' }} />
                  ) : (
                    <Download size={13} />
                  )}
                  <span>{r}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Contextual Formatting Ribbon */}
      <div className="office-ribbon canva-context-ribbon" role="toolbar" aria-label="Poster studio toolbar">
        {selectedEl ? (
          <>
            <span className="studio-sel-tag">{selectedEl.kind.toUpperCase()}</span>

            {selectedEl.kind === 'image' && (
              <>
                <button
                  id="poster-el-replace-img-btn"
                  type="button"
                  className="ribbon-btn"
                  onClick={() => replaceElUploadRef.current?.click()}
                >
                  <Upload size={13} />
                  <span>{isVi ? 'Đổi ảnh' : 'Change Image'}</span>
                </button>
                <button
                  id="poster-el-regen-img-btn"
                  type="button"
                  className="ribbon-btn"
                  disabled={imgBusy}
                  onClick={() =>
                    void handleGenerateFgAi(selectedEl.id, selectedEl.imagePrompt || doc.title)
                  }
                >
                  {imgBusy ? (
                    <Loader2 size={13} style={{ animation: 'spin 1s linear infinite' }} />
                  ) : (
                    <RefreshCw size={13} />
                  )}
                  <span>{isVi ? 'Tạo ảnh AI' : 'AI Regenerate'}</span>
                </button>
                <select
                  id="poster-el-fit-select"
                  className="ribbon-select"
                  value={selectedEl.imageFit || 'cover'}
                  onChange={(e) =>
                    updateElement(selectedEl.id, { imageFit: e.target.value as 'cover' | 'contain' })
                  }
                >
                  <option value="cover">{isVi ? 'Phủ khung' : 'Cover'}</option>
                  <option value="contain">{isVi ? 'Vừa khung' : 'Contain'}</option>
                </select>
                <select
                  id="poster-el-radius-select"
                  className="ribbon-select"
                  value={selectedEl.borderRadius ?? 18}
                  onChange={(e) => updateElement(selectedEl.id, { borderRadius: Number(e.target.value) })}
                >
                  <option value={0}>{isVi ? 'Vuông' : 'Sharp'}</option>
                  <option value={16}>{isVi ? 'Bo góc' : 'Rounded'}</option>
                  <option value={28}>{isVi ? 'Bo lớn' : 'Soft'}</option>
                </select>
              </>
            )}

            {(selectedEl.kind === 'heading' ||
              selectedEl.kind === 'text' ||
              selectedEl.kind === 'badge' ||
              selectedEl.kind === 'cta' ||
              selectedEl.kind === 'card') && (
              <>
                <select
                  id="poster-font-select"
                  className="ribbon-select"
                  value={selectedEl.fontFamily || palette.font}
                  onChange={(e) =>
                    updateElement(selectedEl.id, { fontFamily: e.target.value as 'sans' | 'serif' | 'mono' })
                  }
                >
                  <option value="sans">Sans</option>
                  <option value="serif">Serif</option>
                  <option value="mono">Mono</option>
                </select>
                <div className="ribbon-stepper">
                  <button
                    id="poster-fontsize-dec"
                    type="button"
                    className="ribbon-btn compact"
                    onClick={() => updateElement(selectedEl.id, { fontSize: Math.max(10, (selectedEl.fontSize || 18) - 2) })}
                  >
                    <Minus size={12} />
                  </button>
                  <span className="ribbon-stepper-val">{selectedEl.fontSize || 18}</span>
                  <button
                    id="poster-fontsize-inc"
                    type="button"
                    className="ribbon-btn compact"
                    onClick={() => updateElement(selectedEl.id, { fontSize: Math.min(72, (selectedEl.fontSize || 18) + 2) })}
                  >
                    <Plus size={12} />
                  </button>
                </div>
                <button
                  id="poster-bold-btn"
                  type="button"
                  className={`ribbon-btn compact ${selectedEl.fontWeight === 'bold' ? 'active' : ''}`}
                  onClick={() =>
                    updateElement(selectedEl.id, {
                      fontWeight: selectedEl.fontWeight === 'bold' ? 'normal' : 'bold',
                    })
                  }
                >
                  <Bold size={13} />
                </button>
                <button
                  id="poster-italic-btn"
                  type="button"
                  className={`ribbon-btn compact ${selectedEl.italic ? 'active' : ''}`}
                  onClick={() => updateElement(selectedEl.id, { italic: !selectedEl.italic })}
                >
                  <Italic size={13} />
                </button>
                <span className="ribbon-sep" />
                <button
                  id="poster-align-left"
                  type="button"
                  className={`ribbon-btn compact ${(selectedEl.align || 'left') === 'left' ? 'active' : ''}`}
                  onClick={() => updateElement(selectedEl.id, { align: 'left' })}
                >
                  <AlignLeft size={13} />
                </button>
                <button
                  id="poster-align-center"
                  type="button"
                  className={`ribbon-btn compact ${selectedEl.align === 'center' ? 'active' : ''}`}
                  onClick={() => updateElement(selectedEl.id, { align: 'center' })}
                >
                  <AlignCenter size={13} />
                </button>
                <button
                  id="poster-align-right"
                  type="button"
                  className={`ribbon-btn compact ${selectedEl.align === 'right' ? 'active' : ''}`}
                  onClick={() => updateElement(selectedEl.id, { align: 'right' })}
                >
                  <AlignRight size={13} />
                </button>
              </>
            )}

            {selectedEl.kind !== 'image' && (
              <>
                <span className="ribbon-sep" />
                <label className="ribbon-color-picker" title={isVi ? 'Màu chữ' : 'Text color'}>
                  <span>A</span>
                  <input
                    id="poster-el-textcolor"
                    type="color"
                    value={selectedEl.textColor?.startsWith('#') ? selectedEl.textColor : '#FFFFFF'}
                    onChange={(e) => updateElement(selectedEl.id, { textColor: e.target.value })}
                  />
                </label>
                {(selectedEl.kind === 'badge' ||
                  selectedEl.kind === 'cta' ||
                  selectedEl.kind === 'card' ||
                  selectedEl.kind === 'shape') && (
                  <label className="ribbon-color-picker" title={isVi ? 'Màu nền' : 'Fill color'}>
                    <Square size={12} />
                    <input
                      id="poster-el-bgcolor"
                      type="color"
                      value={selectedEl.bgColor?.startsWith('#') ? selectedEl.bgColor : palette.accent}
                      onChange={(e) => updateElement(selectedEl.id, { bgColor: e.target.value })}
                    />
                  </label>
                )}
              </>
            )}

            <label className="ribbon-slider-label" title={isVi ? 'Độ mờ' : 'Opacity'}>
              <span>α</span>
              <input
                id="poster-el-opacity"
                type="range"
                min={10}
                max={100}
                value={Math.round((selectedEl.opacity ?? 1) * 100)}
                onChange={(e) => updateElement(selectedEl.id, { opacity: Number(e.target.value) / 100 }, false)}
              />
            </label>

            <span className="ribbon-sep" />
            <button id="poster-layer-up" type="button" className="ribbon-btn compact" onClick={() => shiftZIndex(1)}>
              <ArrowUp size={13} />
            </button>
            <button id="poster-layer-down" type="button" className="ribbon-btn compact" onClick={() => shiftZIndex(-1)}>
              <ArrowDown size={13} />
            </button>
            <button id="poster-el-dup" type="button" className="ribbon-btn compact" onClick={duplicateSelectedEl}>
              <Copy size={13} />
            </button>
            <button id="poster-el-del" type="button" className="ribbon-btn compact danger" onClick={deleteSelectedEl}>
              <Trash2 size={13} />
            </button>
          </>
        ) : (
          <>
            <button id="poster-ribbon-change-bg" type="button" className="ribbon-btn" onClick={() => bgUploadRef.current?.click()}>
              <Upload size={13} />
              <span>{isVi ? 'Đổi ảnh nền' : 'Change Background Photo'}</span>
            </button>
            <button id="poster-ribbon-add-img" type="button" className="ribbon-btn" onClick={() => fgUploadRef.current?.click()}>
              <ImagePlus size={13} />
              <span>{isVi ? 'Chèn ảnh mới' : 'Add Photo'}</span>
            </button>
            <span className="ribbon-sep" />
            <span className="ribbon-label-muted">{isVi ? 'Bố cục:' : 'Layout:'}</span>
            <select
              id="poster-layout-select"
              className="ribbon-select"
              value={poster.layout || 'hero_bleed'}
              onChange={(e) => handleSwitchLayout(e.target.value as PosterLayoutId)}
            >
              {POSTER_LAYOUTS.map((lo) => (
                <option key={lo.id} value={lo.id}>
                  {isVi ? lo.labelVi : lo.labelEn}
                </option>
              ))}
            </select>
            <span className="ribbon-sep" />
            <label className="ribbon-slider-label" title={isVi ? 'Lớp phủ làm rõ chữ' : 'Overlay readability scrim'}>
              <span>{isVi ? 'Phủ tối' : 'Scrim'}</span>
              <input
                id="poster-overlay-range"
                type="range"
                min={0}
                max={85}
                value={Math.round((poster.overlayOpacity ?? 0.45) * 100)}
                onChange={(e) => updatePoster({ overlayOpacity: Number(e.target.value) / 100 }, false)}
              />
            </label>
            <span className="ribbon-sep" />
            <div className="ribbon-stepper">
              <button id="poster-zoom-out" type="button" className="ribbon-btn compact" onClick={() => setZoom((z) => Math.max(70, z - 15))}>
                <Minus size={12} />
              </button>
              <span className="ribbon-stepper-val">{zoom}%</span>
              <button id="poster-zoom-in" type="button" className="ribbon-btn compact" onClick={() => setZoom((z) => Math.min(120, z + 15))}>
                <Plus size={12} />
              </button>
            </div>
          </>
        )}
      </div>

      {/* Main 2-Pane Poster Studio Body */}
      <div className="canva-studio-body">
        <aside className="canva-left-panel" aria-label="Poster studio sidebar">
          <div className="canva-rail-tabs" role="tablist">
            <button
              id="poster-tab-images"
              type="button"
              role="tab"
              aria-selected={railTab === 'images'}
              className={`canva-rail-tab ${railTab === 'images' ? 'active' : ''}`}
              onClick={() => setRailTab('images')}
            >
              <ImageIcon size={15} />
              <span>{isVi ? 'Hình ảnh' : 'Images'}</span>
            </button>
            <button
              id="poster-tab-design"
              type="button"
              role="tab"
              aria-selected={railTab === 'design'}
              className={`canva-rail-tab ${railTab === 'design' ? 'active' : ''}`}
              onClick={() => setRailTab('design')}
            >
              <Palette size={15} />
              <span>{isVi ? 'Thiết kế' : 'Design'}</span>
            </button>
            <button
              id="poster-tab-elements"
              type="button"
              role="tab"
              aria-selected={railTab === 'elements'}
              className={`canva-rail-tab ${railTab === 'elements' ? 'active' : ''}`}
              onClick={() => setRailTab('elements')}
            >
              <Shapes size={15} />
              <span>{isVi ? 'Chữ & Khối' : 'Elements'}</span>
            </button>
          </div>

          <div className="canva-rail-scroll">
            {railTab === 'images' && (
              <div className="canva-design-pane">
                <div className="canva-pane-label">{isVi ? 'Ảnh Chính / Ảnh Nền Poster' : 'Hero / Background Image'}</div>
                {bgPreviewUrl && (
                  <div className="poster-bg-preview-box">
                    <img src={bgPreviewUrl} alt="Poster visual" className="poster-bg-preview-img" />
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 8 }}>
                  <button
                    id="poster-sidebar-upload-bg"
                    type="button"
                    className="btn btn-sm"
                    onClick={() => bgUploadRef.current?.click()}
                  >
                    <Upload size={13} />
                    <span>{isVi ? 'Đổi ảnh nền' : 'Swap Photo'}</span>
                  </button>
                  {poster.backgroundImageUrl && (
                    <button
                      id="poster-sidebar-remove-bg"
                      type="button"
                      className="btn btn-sm"
                      onClick={() => updatePoster({ backgroundImageUrl: undefined, overlayOpacity: 0 })}
                    >
                      <Trash2 size={13} />
                      <span>{isVi ? 'Bỏ nền' : 'Clear BG'}</span>
                    </button>
                  )}
                </div>

                <div className="canva-ai-img-box" style={{ marginTop: 12 }}>
                  <div className="canva-pane-label" style={{ marginBottom: 6 }}>
                    {isVi ? 'Tạo ảnh nền AI mới (FLUX.2)' : 'Generate New AI Backdrop'}
                  </div>
                  <textarea
                    id="poster-ai-bg-prompt"
                    className="glass-textarea"
                    style={{ minHeight: 62, padding: '7px 9px', fontSize: '0.78rem' }}
                    value={bgPrompt}
                    onChange={(e) => setBgPrompt(e.target.value)}
                    placeholder={isVi ? 'Mô tả ảnh nền mới cho poster...' : 'Describe a new hero visual for this poster...'}
                  />
                  <button
                    id="poster-ai-bg-gen-btn"
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ width: '100%', marginTop: 6 }}
                    disabled={imgBusy}
                    onClick={() => void handleGenerateBgAi()}
                  >
                    {imgBusy ? (
                      <Loader2 size={13} style={{ animation: 'spin 1s linear infinite' }} />
                    ) : (
                      <Wand2 size={13} />
                    )}
                    <span>{isVi ? `Tạo ảnh (${poster.aspectRatio})` : `Generate (${poster.aspectRatio})`}</span>
                  </button>
                </div>

                <div className="canva-ai-img-box" style={{ marginTop: 12 }}>
                  <div className="canva-pane-label" style={{ marginBottom: 6 }}>
                    {isVi ? 'Chèn thêm ảnh nổi trên poster' : 'Insert Overlay Photo Frame'}
                  </div>
                  <input
                    id="poster-ai-fg-prompt"
                    type="text"
                    className="glass-input"
                    style={{ padding: '7px 9px', fontSize: '0.78rem' }}
                    value={fgPrompt}
                    onChange={(e) => setFgPrompt(e.target.value)}
                    placeholder={isVi ? 'VD: Cốc cà phê đá nghệ thuật...' : 'e.g. Iced latte on marble table...'}
                  />
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginTop: 6 }}>
                    <button
                      id="poster-ai-fg-gen-btn"
                      type="button"
                      className="btn btn-sm"
                      disabled={imgBusy}
                      onClick={() => void handleGenerateFgAi()}
                    >
                      <Sparkles size={13} />
                      <span>{isVi ? 'Tạo AI' : 'AI Add'}</span>
                    </button>
                    <button
                      id="poster-upload-fg-btn"
                      type="button"
                      className="btn btn-sm"
                      onClick={() => fgUploadRef.current?.click()}
                    >
                      <ImagePlus size={13} />
                      <span>{isVi ? 'Tải ảnh' : 'Upload'}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {railTab === 'design' && (
              <div className="canva-design-pane">
                <div className="canva-pane-label">{isVi ? 'Tỷ lệ khung hình tải xuống' : 'Aspect Ratio'}</div>
                <div className="canva-layout-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
                  {ASPECT_OPTIONS.map((opt) => (
                    <button
                      key={`side-r-${opt.id}`}
                      type="button"
                      className={`canva-layout-chip ${poster.aspectRatio === opt.id ? 'active' : ''}`}
                      style={{ justifyContent: 'center' }}
                      onClick={() => handleRatioChange(opt.id)}
                    >
                      <span>{opt.id}</span>
                    </button>
                  ))}
                </div>

                <div className="canva-pane-label" style={{ marginTop: 14 }}>
                  {isVi ? 'Bảng màu Poster' : 'Poster Themes'}
                </div>
                <div className="canva-theme-grid">
                  {POSTER_THEME_LIST.map((th) => (
                    <button
                      key={th.id}
                      id={`poster-theme-${th.id}`}
                      type="button"
                      className={`canva-theme-swatch ${poster.theme === th.id ? 'active' : ''}`}
                      onClick={() => commitPoster(applyThemeToPoster(poster, th.id as PosterThemeId))}
                    >
                      <span
                        className="canva-swatch-preview"
                        style={{ background: `linear-gradient(145deg, ${th.bg} 0%, ${th.bgSecondary} 100%)` }}
                      >
                        <span className="canva-swatch-dot" style={{ background: th.accent }} />
                        <span className="canva-swatch-line" style={{ background: th.text }} />
                      </span>
                      <span className="canva-swatch-name">{isVi ? th.nameVi : th.name}</span>
                    </button>
                  ))}
                </div>

                <div className="canva-pane-label" style={{ marginTop: 14 }}>
                  {isVi ? 'Tùy chỉnh màu nền & điểm nhấn' : 'Custom Poster Colors'}
                </div>
                <div className="canva-custom-colors">
                  <label className="canva-color-row">
                    <span>{isVi ? 'Màu nền 1' : 'Base Color'}</span>
                    <input
                      type="color"
                      value={palette.bg}
                      onChange={(e) => updatePoster({ bgColor: e.target.value })}
                    />
                  </label>
                  <label className="canva-color-row">
                    <span>{isVi ? 'Màu nền 2' : 'Gradient End'}</span>
                    <input
                      type="color"
                      value={palette.bgSecondary}
                      onChange={(e) => updatePoster({ bgSecondary: e.target.value })}
                    />
                  </label>
                  <label className="canva-color-row">
                    <span>{isVi ? 'Màu nhấn' : 'Accent'}</span>
                    <input
                      type="color"
                      value={palette.accent}
                      onChange={(e) => updatePoster({ accentColor: e.target.value })}
                    />
                  </label>
                </div>

                <div className="canva-pane-label" style={{ marginTop: 14 }}>
                  {isVi ? 'Mẫu bố cục Poster' : 'Layout Presets'}
                </div>
                <div className="canva-layout-grid">
                  {POSTER_LAYOUTS.map((lo) => (
                    <button
                      key={lo.id}
                      id={`poster-layout-btn-${lo.id}`}
                      type="button"
                      className={`canva-layout-chip ${poster.layout === lo.id ? 'active' : ''}`}
                      onClick={() => handleSwitchLayout(lo.id)}
                    >
                      <LayoutTemplate size={12} />
                      <span>{isVi ? lo.labelVi : lo.labelEn}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {railTab === 'elements' && (
              <div className="canva-elements-pane">
                <div className="canva-pane-label">{isVi ? 'Chèn văn bản & khối vào Poster' : 'Insert Text & Shapes'}</div>
                <div className="canva-insert-grid">
                  <button id="poster-add-heading" type="button" className="canva-insert-tile" onClick={() => insertElement('heading')}>
                    <Heading size={16} />
                    <span>{isVi ? 'Tiêu đề lớn' : 'Headline'}</span>
                  </button>
                  <button id="poster-add-text" type="button" className="canva-insert-tile" onClick={() => insertElement('text')}>
                    <Type size={16} />
                    <span>{isVi ? 'Đoạn văn' : 'Body Text'}</span>
                  </button>
                  <button id="poster-add-badge" type="button" className="canva-insert-tile" onClick={() => insertElement('badge')}>
                    <Tag size={16} />
                    <span>{isVi ? 'Nhãn Pill' : 'Pill Tag'}</span>
                  </button>
                  <button id="poster-add-cta" type="button" className="canva-insert-tile" onClick={() => insertElement('cta')}>
                    <Sparkles size={16} />
                    <span>{isVi ? 'Nút Kêu gọi' : 'CTA Pill'}</span>
                  </button>
                  <button id="poster-add-card" type="button" className="canva-insert-tile" onClick={() => insertElement('card')}>
                    <LayoutTemplate size={16} />
                    <span>{isVi ? 'Thẻ Thông tin' : 'Info Card'}</span>
                  </button>
                  <button id="poster-add-photo" type="button" className="canva-insert-tile" onClick={() => fgUploadRef.current?.click()}>
                    <ImagePlus size={16} />
                    <span>{isVi ? 'Chèn ảnh' : 'Add Photo'}</span>
                  </button>
                  <button id="poster-add-rect" type="button" className="canva-insert-tile" onClick={() => insertElement('shape', 'rounded')}>
                    <Square size={16} />
                    <span>{isVi ? 'Khối Bo góc' : 'Box Shape'}</span>
                  </button>
                  <button id="poster-add-circle" type="button" className="canva-insert-tile" onClick={() => insertElement('shape', 'circle')}>
                    <Circle size={16} />
                    <span>{isVi ? 'Hình Tròn' : 'Circle'}</span>
                  </button>
                </div>

                {selectedEl && selectedEl.kind !== 'image' && (
                  <>
                    <div className="canva-pane-label" style={{ marginTop: 14 }}>
                      {isVi ? 'Màu nhanh' : 'Quick Color Swatches'}
                    </div>
                    <div className="canva-swatch-row">
                      {QUICK_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          className="canva-color-dot"
                          style={{ background: hex }}
                          onClick={() =>
                            updateElement(
                              selectedEl.id,
                              selectedEl.kind === 'heading' || selectedEl.kind === 'text'
                                ? { textColor: hex }
                                : { bgColor: hex }
                            )
                          }
                          aria-label={`Apply color ${hex}`}
                        />
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </aside>

        {/* Center Interactive Poster Canvas */}
        <div className="canva-stage-well" onClick={() => setSelectedElId(null)}>
          <div className="canva-stage-scaler" style={{ maxWidth: `${aspectMaxWidth}px` }}>
            <div
              ref={canvasRef}
              id="poster-stage-canvas"
              className="poster-canvas-frame"
              style={{
                aspectRatio: aspectCss,
                background: `linear-gradient(145deg, ${palette.bg} 0%, ${palette.bgSecondary} 100%)`,
              }}
            >
              {/* Full-bleed background photo layer */}
              {poster.backgroundImageUrl && (
                <img
                  src={poster.backgroundImageUrl}
                  alt="Poster background"
                  className="poster-bg-layer-img"
                  style={{ objectFit: poster.backgroundFit === 'contain' ? 'contain' : 'cover' }}
                  draggable={false}
                />
              )}

              {/* Readability gradient overlay */}
              {(poster.overlayOpacity ?? 0) > 0.01 && (
                <div
                  className="poster-overlay-scrim"
                  style={{
                    background: poster.backgroundImageUrl
                      ? `linear-gradient(180deg, ${palette.overlayColor} 0%, ${palette.overlayColor} 45%, ${palette.overlayColor} 100%)`
                      : palette.overlayColor,
                    opacity: Math.min(0.88, Math.max(0, poster.overlayOpacity ?? 0)),
                  }}
                />
              )}

              {/* Interactive Draggable / Resizable Poster Elements */}
              {elements.map((el) => {
                const isSel = el.id === selectedElId;
                return (
                  <div
                    key={el.id}
                    className={`canva-el interactive ${isSel ? 'selected' : ''}`}
                    style={{
                      position: 'absolute',
                      left: `${el.x}%`,
                      top: `${el.y}%`,
                      width: `${el.w}%`,
                      height: `${el.h}%`,
                      zIndex: el.zIndex ?? 3,
                      fontFamily: fontCss(el.fontFamily || palette.font),
                      textAlign: el.align || 'left',
                      opacity: el.opacity ?? 1,
                    }}
                    onClick={(ev) => {
                      ev.stopPropagation();
                      setSelectedElId(el.id);
                    }}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                  >
                    {isSel && (
                      <>
                        <button
                          type="button"
                          className="canva-drag-handle"
                          onPointerDown={(ev) => startPointerOp(ev, el, 'move')}
                          title={isVi ? 'Kéo để di chuyển' : 'Drag to move'}
                        >
                          <Move size={11} />
                        </button>
                        <button
                          type="button"
                          className="canva-resize-handle"
                          onPointerDown={(ev) => startPointerOp(ev, el, 'resize')}
                          title={isVi ? 'Kéo để đổi kích thước' : 'Drag to resize'}
                        />
                      </>
                    )}

                    {el.kind === 'shape' && (
                      <div
                        className="canva-el-shape"
                        onPointerDown={(ev) => startPointerOp(ev, el, 'move')}
                        style={{
                          background: el.bgColor || palette.accent,
                          borderRadius: el.shapeType === 'circle' ? '50%' : `${el.borderRadius ?? 14}px`,
                        }}
                      />
                    )}

                    {el.kind === 'image' &&
                      (el.imageUrl ? (
                        <img
                          src={el.imageUrl}
                          alt={el.imagePrompt || 'Poster photo'}
                          className="canva-el-img"
                          style={{
                            borderRadius: `${el.borderRadius ?? 18}px`,
                            objectFit: el.imageFit === 'contain' ? 'contain' : 'cover',
                          }}
                          draggable={false}
                        />
                      ) : (
                        <div
                          className="canva-img-empty-slot"
                          style={{
                            borderRadius: `${el.borderRadius ?? 18}px`,
                            background: palette.surface,
                            borderColor: palette.surfaceBorder,
                            color: palette.muted,
                          }}
                        >
                          <ImagePlus size={22} />
                          <button
                            type="button"
                            className="btn btn-sm"
                            onClick={(ev) => {
                              ev.stopPropagation();
                              setSelectedElId(el.id);
                              replaceElUploadRef.current?.click();
                            }}
                          >
                            <Upload size={12} /> {isVi ? 'Chọn ảnh' : 'Choose Image'}
                          </button>
                        </div>
                      ))}

                    {(el.kind === 'badge' || el.kind === 'cta') && (
                      <div
                        className={el.kind === 'cta' ? 'poster-el-cta' : 'canva-el-badge'}
                        style={{
                          background: el.bgColor || palette.accent,
                          color: el.textColor || palette.accentText,
                          borderColor: el.borderColor || palette.accent,
                          borderRadius: '999px',
                          fontSize: `clamp(9px, ${((el.fontSize || 13) * (poster.aspectRatio === '16:9' ? 0.145 : 0.215)).toFixed(2)}cqi, ${Math.round((el.fontSize || 13) * 0.92)}px)`,
                        }}
                      >
                        <input
                          type="text"
                          className={`canva-inline-input center ${el.kind === 'badge' ? 'uppercase' : ''}`}
                          value={el.text || ''}
                          onChange={(e) => updateElement(el.id, { text: e.target.value }, false)}
                          style={{
                            color: el.textColor || palette.accentText,
                            fontWeight: 800,
                          }}
                        />
                      </div>
                    )}

                    {(el.kind === 'heading' || el.kind === 'text') && (
                      <textarea
                        className="canva-inline-textarea"
                        value={el.text || ''}
                        onChange={(e) => updateElement(el.id, { text: e.target.value }, false)}
                        style={{
                          color: el.textColor || (el.kind === 'heading' ? palette.text : palette.muted),
                          fontSize:
                            poster.aspectRatio === '16:9'
                              ? `clamp(${el.kind === 'heading' ? 16 : 10}px, ${((el.fontSize || 16) * (el.kind === 'heading' ? 0.125 : 0.135)).toFixed(2)}cqi, ${Math.round((el.fontSize || 16) * 0.85)}px)`
                              : `clamp(${el.kind === 'heading' ? 18 : 11}px, ${((el.fontSize || 18) * 0.205).toFixed(2)}cqi, ${Math.round((el.fontSize || 18) * 0.92)}px)`,
                          lineHeight: el.kind === 'heading' ? 1.14 : 1.32,
                          fontWeight:
                            el.kind === 'heading'
                              ? el.fontWeight === 'normal'
                                ? 500
                                : 800
                              : el.fontWeight === 'bold'
                              ? 700
                              : 400,
                          fontStyle: el.italic ? 'italic' : 'normal',
                          textAlign: el.align || 'left',
                          textShadow:
                            poster.backgroundImageUrl && el.kind === 'heading'
                              ? '0 3px 16px rgba(0,0,0,0.42)'
                              : 'none',
                        }}
                      />
                    )}

                    {el.kind === 'card' && (
                      <div
                        className="canva-el-card"
                        style={{
                          background: el.bgColor || palette.surface,
                          borderColor: el.borderColor || palette.surfaceBorder,
                          borderRadius: `${el.borderRadius ?? 16}px`,
                          color: el.textColor || palette.text,
                          backdropFilter: 'blur(12px)',
                        }}
                      >
                        <div className="canva-card-accent-bar" style={{ background: el.accentColor || palette.accent }} />
                        <input
                          type="text"
                          className="canva-inline-input canva-card-tag"
                          value={el.label || ''}
                          onChange={(e) => updateElement(el.id, { label: e.target.value }, false)}
                          style={{
                            color: el.accentColor || palette.accent,
                            fontSize: `clamp(8.5px, ${poster.aspectRatio === '16:9' ? '1.6cqi' : '2.4cqi'}, 11px)`,
                          }}
                        />
                        <textarea
                          className="canva-inline-textarea canva-card-body"
                          value={el.text || ''}
                          onChange={(e) => updateElement(el.id, { text: e.target.value }, false)}
                          style={{
                            color: el.textColor || palette.text,
                            fontSize: `clamp(9.5px, ${poster.aspectRatio === '16:9' ? '1.95cqi' : '2.9cqi'}, 13.5px)`,
                          }}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="poster-stage-meta-bar">
              <span>
                {poster.aspectRatio} · {POSTER_EXPORT_DIMS[poster.aspectRatio].label} px · {exportFmt.toUpperCase()}
              </span>
              <span>
                {isVi
                  ? 'Bấm nút 9:16, 1:1 hoặc 16:9 ở góc trên để tải trực tiếp!'
                  : 'Click 9:16, 1:1, or 16:9 above to download directly!'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

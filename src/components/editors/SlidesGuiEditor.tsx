import { useEffect, useRef, useState, type ChangeEvent, type PointerEvent as ReactPointerEvent } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  BarChart3,
  Bold,
  ChevronLeft,
  ChevronRight,
  Circle,
  Copy,
  Download,
  Heading,
  ImagePlus,
  Italic,
  Layers,
  LayoutTemplate,
  List,
  Loader2,
  Maximize2,
  Minus,
  Move,
  Palette,
  Play,
  Plus,
  Redo2,
  RefreshCw,
  Shapes,
  Sparkles,
  Square,
  StickyNote,
  Tag,
  Trash2,
  Type,
  Underline,
  Undo2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { t } from '../../i18n/strings';
import { generateAiVisual } from '../../services/aiImageService';
import {
  applyThemeToSlide,
  compileDraftToSlide,
  ensureSlideElements,
  getSlidePalette,
  SLIDE_THEME_LIST,
} from '../../services/officeThemes';
import type {
  Language,
  OfficeDocument,
  SlideData,
  SlideElement,
  SlideLayout,
  SlideThemeId,
} from '../../types/app';

interface SlidesGuiEditorProps {
  doc: OfficeDocument;
  lang: Language;
  onChange: (updated: OfficeDocument) => void;
  onExport: () => void;
}

type LeftRailTab = 'slides' | 'design' | 'elements';

// Quote layout removed; replaced with visual_hero and visual_split with AI image slots
const LAYOUT_OPTIONS: Array<{ id: SlideLayout; labelEn: string; labelVi: string }> = [
  { id: 'visual_hero', labelEn: 'Visual Cover', labelVi: 'Bìa + Ảnh' },
  { id: 'hero', labelEn: 'Cover Hero', labelVi: 'Bìa Hero' },
  { id: 'visual_split', labelEn: 'Visual Split', labelVi: 'Chia Đôi + Ảnh' },
  { id: 'cards', labelEn: 'Cards Grid', labelVi: 'Lưới Thẻ' },
  { id: 'metrics', labelEn: 'KPI Metrics', labelVi: 'Chỉ số KPI' },
  { id: 'split', labelEn: 'Split Panel', labelVi: 'Chia Đôi' },
  { id: 'timeline', labelEn: 'Timeline', labelVi: 'Lộ trình' },
  { id: 'comparison', labelEn: 'Compare A/B', labelVi: 'So sánh A/B' },
  { id: 'content', labelEn: 'Structured', labelVi: 'Tiêu chuẩn' },
];

const QUICK_SWATCHES = ['#FFFFFF', '#0E1117', '#E67A45', '#38BDF8', '#34D399', '#4D8EF7', '#F59E0B', '#E11D48'];

function compressSlideImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 960;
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
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => reject(new Error('Invalid image'));
      img.src = String(reader.result || '');
    };
    reader.onerror = () => reject(new Error('Read error'));
    reader.readAsDataURL(file);
  });
}

export function SlidesGuiEditor({ doc, lang, onChange, onExport }: SlidesGuiEditorProps) {
  const copy = t(lang);
  const isVi = lang === 'vi';
  const slides = (doc.slides && doc.slides.length > 0 ? doc.slides : []).map((s, i) => ensureSlideElements(s, i));

  const [selectedIdx, setSelectedIdx] = useState(0);
  const [selectedElId, setSelectedElId] = useState<string | null>(null);
  const [railTab, setRailTab] = useState<LeftRailTab>('slides');
  const [zoom, setZoom] = useState(100);
  const [showNotes, setShowNotes] = useState(false);
  const [presenting, setPresenting] = useState(false);
  const [undoStack, setUndoStack] = useState<SlideData[][]>([]);
  const [redoStack, setRedoStack] = useState<SlideData[][]>([]);
  const [aiImgPrompt, setAiImgPrompt] = useState('');
  const [imgBusy, setImgBusy] = useState(false);

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const imgInputRef = useRef<HTMLInputElement | null>(null);
  const replaceImgInputRef = useRef<HTMLInputElement | null>(null);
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

  const safeIdx = Math.min(selectedIdx, Math.max(0, slides.length - 1));
  const activeSlide = slides[safeIdx];
  const palette = getSlidePalette(
    activeSlide?.theme,
    activeSlide?.accentColor,
    activeSlide?.bgColor,
    activeSlide?.customDesign
  );
  const elements = activeSlide?.elements || [];
  const selectedEl = elements.find((e) => e.id === selectedElId) || null;

  const commitSlides = (nextSlides: SlideData[], recordUndo = true) => {
    if (recordUndo) {
      setUndoStack((prev) => [...prev.slice(-24), slides]);
      setRedoStack([]);
    }
    onChange({
      ...doc,
      slides: nextSlides,
      updatedAt: Date.now(),
    });
  };

  const handleUndo = () => {
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    setRedoStack((r) => [...r, slides]);
    onChange({ ...doc, slides: prev, updatedAt: Date.now() });
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((r) => r.slice(0, -1));
    setUndoStack((u) => [...u, slides]);
    onChange({ ...doc, slides: next, updatedAt: Date.now() });
  };

  const updateActiveSlide = (patch: Partial<SlideData>, recordUndo = true) => {
    const next = slides.map((s, idx) => (idx === safeIdx ? { ...s, ...patch } : s));
    commitSlides(next, recordUndo);
  };

  const updateElement = (elId: string, patch: Partial<SlideElement>, recordUndo = true) => {
    if (!activeSlide) return;
    const nextEls = elements.map((el) => (el.id === elId ? { ...el, ...patch } : el));
    const firstHeading = nextEls.find((e) => e.kind === 'heading')?.text;
    updateActiveSlide(
      {
        elements: nextEls,
        title: firstHeading !== undefined ? firstHeading : activeSlide.title,
      },
      recordUndo
    );
  };

  // Fullscreen presentation keyboard navigation
  useEffect(() => {
    if (!presenting) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPresenting(false);
      else if (e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        setSelectedIdx((i) => Math.min(slides.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setSelectedIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [presenting, slides.length]);

  /* -------------------- Drag & Resize Handlers -------------------- */
  const startPointerOp = (
    e: ReactPointerEvent,
    el: SlideElement,
    mode: 'move' | 'resize'
  ) => {
    e.stopPropagation();
    e.preventDefault();
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;
    setSelectedElId(el.id);
    setUndoStack((prev) => [...prev.slice(-24), slides]);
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
      const nextX = Math.max(-5, Math.min(96, Number((st.origX + dxPct).toFixed(1))));
      const nextY = Math.max(-5, Math.min(96, Number((st.origY + dyPct).toFixed(1))));
      updateElement(st.elId, { x: nextX, y: nextY }, false);
    } else {
      const nextW = Math.max(8, Math.min(100 - st.origX, Number((st.origW + dxPct).toFixed(1))));
      const nextH = Math.max(4, Math.min(100 - st.origY, Number((st.origH + dyPct).toFixed(1))));
      updateElement(st.elId, { w: nextW, h: nextH }, false);
    }
  };

  const handlePointerUp = () => {
    dragStateRef.current = null;
  };

  /* -------------------- Slide CRUD -------------------- */
  const addSlideWithLayout = (layout: SlideLayout = 'content') => {
    const newSlide = compileDraftToSlide(
      {
        layout,
        eyebrow: `SLIDE ${String(slides.length + 1).padStart(2, '0')}`,
        title: isVi ? `Tiêu đề Slide ${slides.length + 1}` : `Slide ${slides.length + 1} Headline`,
        subtitle: isVi ? 'Nhấp để chỉnh sửa hoặc kéo thả các khối tự do' : 'Click to edit text or drag & resize any block',
        bullets: isVi
          ? ['Ý chính đầu tiên', 'Ý chính thứ hai', 'Ý chính thứ ba']
          : ['First key takeaway', 'Second key takeaway', 'Third key takeaway'],
      },
      activeSlide?.theme || 'obsidian',
      slides.length,
      activeSlide?.customDesign
    );
    const next = [...slides];
    next.splice(safeIdx + 1, 0, newSlide);
    commitSlides(next);
    setSelectedIdx(safeIdx + 1);
    setSelectedElId(null);
  };

  const duplicateSlide = () => {
    if (!activeSlide) return;
    const clone: SlideData = {
      ...activeSlide,
      id: `sl_${crypto.randomUUID().slice(0, 8)}`,
      elements: elements.map((el) => ({
        ...el,
        id: `el_${crypto.randomUUID().slice(0, 6)}`,
        bullets: el.bullets ? [...el.bullets] : undefined,
      })),
    };
    const next = [...slides];
    next.splice(safeIdx + 1, 0, clone);
    commitSlides(next);
    setSelectedIdx(safeIdx + 1);
    setSelectedElId(null);
  };

  const moveSlide = (dir: -1 | 1) => {
    const target = safeIdx + dir;
    if (target < 0 || target >= slides.length) return;
    const next = [...slides];
    [next[safeIdx], next[target]] = [next[target], next[safeIdx]];
    commitSlides(next);
    setSelectedIdx(target);
  };

  const deleteSlide = () => {
    if (slides.length <= 1) return;
    const next = slides.filter((_, idx) => idx !== safeIdx);
    commitSlides(next);
    setSelectedIdx(Math.max(0, safeIdx - 1));
    setSelectedElId(null);
  };

  const switchSlideLayout = (layout: SlideLayout) => {
    if (!activeSlide) return;
    const headingText = elements.find((e) => e.kind === 'heading')?.text || activeSlide.title;
    const textBody = elements.find((e) => e.kind === 'text')?.text || activeSlide.subtitle;
    const bulletItems = elements.find((e) => e.kind === 'bullets')?.bullets || activeSlide.bullets;
    const badgeText = elements.find((e) => e.kind === 'badge')?.text || activeSlide.eyebrow;
    const existingImg = elements.find((e) => e.kind === 'image');

    const rebuilt = compileDraftToSlide(
      {
        layout,
        eyebrow: badgeText,
        title: headingText,
        subtitle: textBody,
        bullets: bulletItems,
        notes: activeSlide.notes,
        imageUrl: existingImg?.imageUrl,
        imagePrompt: existingImg?.imagePrompt || activeSlide.imagePrompt || headingText,
      },
      activeSlide.theme,
      safeIdx,
      activeSlide.customDesign
    );
    updateActiveSlide({
      ...rebuilt,
      id: activeSlide.id,
      bgColor: activeSlide.bgColor,
      accentColor: activeSlide.accentColor,
      customDesign: activeSlide.customDesign,
    });
    setSelectedElId(null);
  };

  const applyTheme = (themeId: SlideThemeId, toAll: boolean) => {
    if (toAll) {
      commitSlides(slides.map((s) => applyThemeToSlide(s, themeId)));
    } else if (activeSlide) {
      const updated = applyThemeToSlide(activeSlide, themeId);
      commitSlides(slides.map((s, i) => (i === safeIdx ? updated : s)));
    }
  };

  /* -------------------- Element Insertion & AI Images -------------------- */
  const insertElement = (
    kind: SlideElement['kind'],
    shapeType?: SlideElement['shapeType'],
    imageUrl?: string,
    imagePrompt?: string
  ) => {
    if (!activeSlide) return;
    const maxZ = elements.reduce((acc, el) => Math.max(acc, el.zIndex ?? 1), 1);
    const id = `el_${crypto.randomUUID().slice(0, 6)}`;
    let created: SlideElement;

    if (kind === 'heading') {
      created = {
        id,
        kind: 'heading',
        x: 12,
        y: 16,
        w: 66,
        h: 14,
        zIndex: maxZ + 1,
        text: isVi ? 'Tiêu đề mới' : 'New Heading',
        textColor: palette.text,
        fontSize: 28,
        fontFamily: palette.font,
        fontWeight: 'bold',
      };
    } else if (kind === 'text') {
      created = {
        id,
        kind: 'text',
        x: 12,
        y: 34,
        w: 54,
        h: 14,
        zIndex: maxZ + 1,
        text: isVi ? 'Nhấp để nhập đoạn văn bản của bạn...' : 'Click to edit your body text...',
        textColor: palette.muted,
        fontSize: 15,
        fontFamily: palette.font,
      };
    } else if (kind === 'bullets') {
      created = {
        id,
        kind: 'bullets',
        x: 10,
        y: 42,
        w: 52,
        h: 34,
        zIndex: maxZ + 1,
        bullets: isVi ? ['Điểm nổi bật 1', 'Điểm nổi bật 2', 'Điểm nổi bật 3'] : ['Key point 1', 'Key point 2', 'Key point 3'],
        textColor: palette.text,
        accentColor: palette.accent,
        fontSize: 14,
      };
    } else if (kind === 'badge') {
      created = {
        id,
        kind: 'badge',
        x: 10,
        y: 10,
        w: 22,
        h: 7,
        zIndex: maxZ + 1,
        text: isVi ? 'NỔI BẬT' : 'HIGHLIGHT',
        bgColor: palette.accentSoft,
        textColor: palette.accent,
        borderColor: palette.accent,
        fontSize: 10,
        fontWeight: 'bold',
      };
    } else if (kind === 'card') {
      created = {
        id,
        kind: 'card',
        x: 56,
        y: 26,
        w: 36,
        h: 36,
        zIndex: maxZ + 1,
        value: '01',
        label: isVi ? 'Thẻ thông tin' : 'Feature Card',
        text: isVi ? 'Mô tả ngắn gọn điểm nhấn quan trọng tại đây.' : 'Add concise supporting insight inside this card.',
        bgColor: palette.surface,
        borderColor: palette.surfaceBorder,
        textColor: palette.text,
        accentColor: palette.accent,
        borderRadius: 16,
        fontSize: 13,
      };
    } else if (kind === 'metric') {
      created = {
        id,
        kind: 'metric',
        x: 60,
        y: 26,
        w: 32,
        h: 32,
        zIndex: maxZ + 1,
        value: '95%',
        label: isVi ? 'Chỉ số chính' : 'Key Metric',
        text: isVi ? '+24% so với quý trước' : '+24% vs last quarter',
        bgColor: palette.surface,
        borderColor: palette.surfaceBorder,
        textColor: palette.text,
        accentColor: palette.accent,
        borderRadius: 18,
        fontSize: 32,
      };
    } else if (kind === 'progress') {
      created = {
        id,
        kind: 'progress',
        x: 56,
        y: 62,
        w: 36,
        h: 16,
        zIndex: maxZ + 1,
        label: isVi ? 'Tiến độ hoàn thành' : 'Completion Rate',
        value: '78',
        bgColor: palette.surface,
        borderColor: palette.surfaceBorder,
        textColor: palette.text,
        accentColor: palette.accent,
        borderRadius: 14,
        fontSize: 13,
      };
    } else if (kind === 'image' && imageUrl) {
      created = {
        id,
        kind: 'image',
        x: 54,
        y: 16,
        w: 40,
        h: 64,
        zIndex: maxZ + 1,
        imageUrl,
        imagePrompt,
        imageFit: 'cover',
        borderRadius: 16,
      };
    } else {
      created = {
        id,
        kind: 'shape',
        shapeType: shapeType || 'rounded',
        x: 64,
        y: 24,
        w: shapeType === 'line' ? 32 : 22,
        h: shapeType === 'line' ? 1.2 : 28,
        zIndex: maxZ + 1,
        bgColor: palette.accent,
        borderRadius: shapeType === 'rounded' ? 18 : 0,
        opacity: shapeType === 'line' ? 0.9 : 0.25,
      };
    }

    updateActiveSlide({ elements: [...elements, created] });
    setSelectedElId(id);
  };

  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressSlideImage(file);
      insertElement('image', undefined, dataUrl);
    } catch {
      // ignore invalid image
    }
  };

  const handleReplaceImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !selectedEl || selectedEl.kind !== 'image') return;
    try {
      const dataUrl = await compressSlideImage(file);
      updateElement(selectedEl.id, { imageUrl: dataUrl });
    } catch {
      // ignore invalid image
    }
  };

  const handleGenerateAiSlideImage = async (targetElId?: string, customPrompt?: string) => {
    const promptText =
      (customPrompt || aiImgPrompt || selectedEl?.imagePrompt || activeSlide?.title || 'modern editorial presentation visual').trim();
    if (!promptText || imgBusy) return;
    setImgBusy(true);
    try {
      const res = await generateAiVisual({
        prompt: promptText,
        aspectRatio: '4:3',
        qualityMode: 'slide',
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
        setAiImgPrompt('');
      }
    } finally {
      setImgBusy(false);
    }
  };

  const duplicateSelectedEl = () => {
    if (!selectedEl) return;
    const maxZ = elements.reduce((acc, el) => Math.max(acc, el.zIndex ?? 1), 1);
    const clone: SlideElement = {
      ...selectedEl,
      id: `el_${crypto.randomUUID().slice(0, 6)}`,
      x: Math.min(82, selectedEl.x + 3),
      y: Math.min(82, selectedEl.y + 4),
      zIndex: maxZ + 1,
      bullets: selectedEl.bullets ? [...selectedEl.bullets] : undefined,
    };
    updateActiveSlide({ elements: [...elements, clone] });
    setSelectedElId(clone.id);
  };

  const deleteSelectedEl = () => {
    if (!selectedEl) return;
    updateActiveSlide({ elements: elements.filter((e) => e.id !== selectedEl.id) });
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

  /* -------------------- Render Canvas Element (Interactive or Present) -------------------- */
  const renderSlideElement = (el: SlideElement, interactive: boolean) => {
    const isSel = interactive && el.id === selectedElId;
    const style: React.CSSProperties = {
      position: 'absolute',
      left: `${el.x}%`,
      top: `${el.y}%`,
      width: `${el.w}%`,
      height: `${el.h}%`,
      zIndex: el.zIndex ?? 1,
      fontFamily: fontCss(el.fontFamily || palette.font),
      textAlign: el.align || 'left',
      opacity: el.opacity ?? 1,
    };

    const stopSel = (e: React.MouseEvent) => {
      if (!interactive) return;
      e.stopPropagation();
      setSelectedElId(el.id);
    };

    return (
      <div
        key={el.id}
        className={`canva-el ${interactive ? 'interactive' : ''} ${isSel ? 'selected' : ''}`}
        style={style}
        onClick={stopSel}
        onPointerMove={interactive ? handlePointerMove : undefined}
        onPointerUp={interactive ? handlePointerUp : undefined}
      >
        {isSel && (
          <>
            <button
              id={`canva-drag-${el.id}`}
              type="button"
              className="canva-drag-handle"
              title={isVi ? 'Kéo để di chuyển' : 'Drag to move'}
              onPointerDown={(e) => startPointerOp(e, el, 'move')}
            >
              <Move size={11} />
            </button>
            <button
              id={`canva-resize-${el.id}`}
              type="button"
              className="canva-resize-handle"
              title={isVi ? 'Kéo để đổi kích thước' : 'Drag to resize'}
              onPointerDown={(e) => startPointerOp(e, el, 'resize')}
            />
          </>
        )}

        {el.kind === 'shape' && (
          <div
            className="canva-el-shape"
            onPointerDown={interactive ? (e) => startPointerOp(e, el, 'move') : undefined}
            style={{
              background: el.bgColor || palette.accent,
              borderRadius: el.shapeType === 'circle' ? '50%' : `${el.borderRadius ?? 12}px`,
            }}
          />
        )}

        {el.kind === 'badge' && (
          <div
            className="canva-el-badge"
            style={{
              background: el.bgColor || palette.accentSoft,
              color: el.textColor || palette.accent,
              borderColor: el.borderColor || palette.accent,
              fontSize: `${Math.max(9, (el.fontSize || 10) * 0.95)}px`,
            }}
          >
            {interactive ? (
              <input
                id={`el-badge-input-${el.id}`}
                type="text"
                className="canva-inline-input center uppercase"
                value={el.text || ''}
                onChange={(e) => updateElement(el.id, { text: e.target.value }, false)}
                style={{ color: el.textColor || palette.accent }}
              />
            ) : (
              <span>{(el.text || '').toUpperCase()}</span>
            )}
          </div>
        )}

        {(el.kind === 'heading' || el.kind === 'text') &&
          (interactive ? (
            <textarea
              id={`el-text-input-${el.id}`}
              className="canva-inline-textarea"
              value={el.text || ''}
              onChange={(e) => updateElement(el.id, { text: e.target.value }, false)}
              style={{
                color: el.textColor || (el.kind === 'heading' ? palette.text : palette.muted),
                fontSize: `clamp(${Math.max(11, Math.round((el.fontSize || 16) * 0.52))}px, ${((el.fontSize || 16) * 0.095).toFixed(2)}vw, ${el.fontSize || 16}px)`,
                fontWeight:
                  el.kind === 'heading'
                    ? el.fontWeight === 'normal'
                      ? 500
                      : 800
                    : el.fontWeight === 'bold'
                    ? 700
                    : 400,
                fontStyle: el.italic ? 'italic' : 'normal',
                textDecoration: el.underline ? 'underline' : 'none',
                textAlign: el.align || 'left',
              }}
            />
          ) : (
            <div
              className="canva-present-text"
              style={{
                color: el.textColor || (el.kind === 'heading' ? palette.text : palette.muted),
                fontSize: `${Math.round((el.fontSize || 16) * 1.12)}px`,
                fontWeight:
                  el.kind === 'heading'
                    ? el.fontWeight === 'normal'
                      ? 500
                      : 800
                    : el.fontWeight === 'bold'
                    ? 700
                    : 400,
                fontStyle: el.italic ? 'italic' : 'normal',
                textDecoration: el.underline ? 'underline' : 'none',
                textAlign: el.align || 'left',
              }}
            >
              {el.text}
            </div>
          ))}

        {el.kind === 'bullets' && (
          <div
            className="canva-el-bullets"
            style={{
              color: el.textColor || palette.text,
              fontSize: `clamp(11px, ${((el.fontSize || 14) * 0.085).toFixed(2)}vw, ${el.fontSize || 14}px)`,
              fontWeight: el.fontWeight === 'bold' ? 700 : 400,
              fontStyle: el.italic ? 'italic' : 'normal',
            }}
          >
            {(el.bullets || []).map((b, bIdx) => (
              <div key={`${el.id}-b-${bIdx}`} className="canva-bullet-row">
                <span className="canva-bullet-dot" style={{ background: el.accentColor || palette.accent }} />
                {interactive ? (
                  <>
                    <input
                      id={`el-bullet-${el.id}-${bIdx}`}
                      type="text"
                      className="canva-inline-input"
                      value={b}
                      onChange={(e) => {
                        const nextB = [...(el.bullets || [])];
                        nextB[bIdx] = e.target.value;
                        updateElement(el.id, { bullets: nextB }, false);
                      }}
                      style={{ color: el.textColor || palette.text }}
                    />
                    {isSel && (el.bullets?.length || 0) > 1 && (
                      <button
                        type="button"
                        className="canva-mini-x"
                        onClick={() => updateElement(el.id, { bullets: (el.bullets || []).filter((_, i) => i !== bIdx) })}
                        aria-label="Remove bullet"
                      >
                        <X size={10} />
                      </button>
                    )}
                  </>
                ) : (
                  <span>{b}</span>
                )}
              </div>
            ))}
            {isSel && (
              <button
                id={`el-add-bullet-${el.id}`}
                type="button"
                className="canva-inline-add-btn"
                onClick={() => updateElement(el.id, { bullets: [...(el.bullets || []), ''] })}
                style={{ color: el.accentColor || palette.accent }}
              >
                <Plus size={11} /> {isVi ? 'Thêm ý' : 'Add point'}
              </button>
            )}
          </div>
        )}

        {el.kind === 'card' && (
          <div
            className="canva-el-card"
            style={{
              background: el.bgColor || palette.surface,
              borderColor: el.borderColor || palette.surfaceBorder,
              borderRadius: `${el.borderRadius ?? 16}px`,
              color: el.textColor || palette.text,
            }}
          >
            <div className="canva-card-accent-bar" style={{ background: el.accentColor || palette.accent }} />
            {interactive ? (
              <>
                {el.value !== undefined && (
                  <input
                    id={`el-card-tag-${el.id}`}
                    type="text"
                    className="canva-inline-input canva-card-tag"
                    value={el.value}
                    onChange={(e) => updateElement(el.id, { value: e.target.value }, false)}
                    style={{ color: el.accentColor || palette.accent }}
                  />
                )}
                <input
                  id={`el-card-title-${el.id}`}
                  type="text"
                  className="canva-inline-input canva-card-title"
                  value={el.label || ''}
                  onChange={(e) => updateElement(el.id, { label: e.target.value }, false)}
                  style={{ color: el.textColor || palette.text }}
                />
                <textarea
                  id={`el-card-body-${el.id}`}
                  className="canva-inline-textarea canva-card-body"
                  value={el.text || ''}
                  onChange={(e) => updateElement(el.id, { text: e.target.value }, false)}
                  style={{ color: palette.muted }}
                />
              </>
            ) : (
              <>
                {el.value && (
                  <div className="canva-card-tag" style={{ color: el.accentColor || palette.accent }}>
                    {el.value}
                  </div>
                )}
                {el.label && <div className="canva-card-title">{el.label}</div>}
                {el.text && (
                  <div className="canva-card-body" style={{ color: palette.muted }}>
                    {el.text}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {el.kind === 'metric' && (
          <div
            className="canva-el-metric"
            style={{
              background: el.bgColor || palette.surface,
              borderColor: el.borderColor || palette.surfaceBorder,
              borderRadius: `${el.borderRadius ?? 18}px`,
              color: el.textColor || palette.text,
            }}
          >
            {interactive ? (
              <>
                <input
                  id={`el-metric-val-${el.id}`}
                  type="text"
                  className="canva-inline-input canva-metric-val"
                  value={el.value || ''}
                  onChange={(e) => updateElement(el.id, { value: e.target.value }, false)}
                  style={{ color: el.accentColor || palette.accent }}
                />
                <input
                  id={`el-metric-lbl-${el.id}`}
                  type="text"
                  className="canva-inline-input canva-metric-lbl"
                  value={el.label || ''}
                  onChange={(e) => updateElement(el.id, { label: e.target.value }, false)}
                  style={{ color: el.textColor || palette.text }}
                />
                <input
                  id={`el-metric-note-${el.id}`}
                  type="text"
                  className="canva-inline-input canva-metric-note"
                  value={el.text || ''}
                  onChange={(e) => updateElement(el.id, { text: e.target.value }, false)}
                  style={{ color: palette.muted }}
                  placeholder={isVi ? 'Ghi chú...' : 'Note...'}
                />
              </>
            ) : (
              <>
                <div className="canva-metric-val" style={{ color: el.accentColor || palette.accent }}>
                  {el.value}
                </div>
                <div className="canva-metric-lbl">{el.label}</div>
                {el.text && (
                  <div className="canva-metric-note" style={{ color: palette.muted }}>
                    {el.text}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {el.kind === 'progress' && (
          <div
            className="canva-el-progress"
            style={{
              background: el.bgColor || palette.surface,
              borderColor: el.borderColor || palette.surfaceBorder,
              borderRadius: `${el.borderRadius ?? 14}px`,
              color: el.textColor || palette.text,
            }}
          >
            <div className="canva-progress-head">
              {interactive ? (
                <input
                  id={`el-prog-lbl-${el.id}`}
                  type="text"
                  className="canva-inline-input"
                  value={el.label || ''}
                  onChange={(e) => updateElement(el.id, { label: e.target.value }, false)}
                  style={{ color: el.textColor || palette.text, fontWeight: 700, fontSize: '0.82rem' }}
                />
              ) : (
                <span style={{ fontWeight: 700, fontSize: '0.85rem' }}>{el.label}</span>
              )}
              <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: el.accentColor || palette.accent }}>
                {Math.max(0, Math.min(100, Number(el.value) || 0))}%
              </span>
            </div>
            <div className="canva-progress-track">
              <div
                className="canva-progress-fill"
                style={{
                  width: `${Math.max(0, Math.min(100, Number(el.value) || 0))}%`,
                  background: el.accentColor || palette.accent,
                }}
              />
            </div>
          </div>
        )}

        {el.kind === 'image' &&
          (el.imageUrl ? (
            <img
              src={el.imageUrl}
              alt={el.imagePrompt || 'Slide visual'}
              className="canva-el-img"
              style={{
                borderRadius: `${el.borderRadius ?? 14}px`,
                objectFit: el.imageFit === 'contain' ? 'contain' : 'cover',
              }}
              draggable={false}
            />
          ) : (
            <div
              className="canva-img-empty-slot"
              style={{
                borderRadius: `${el.borderRadius ?? 14}px`,
                background: palette.surface,
                borderColor: palette.surfaceBorder,
                color: palette.muted,
              }}
            >
              <ImagePlus size={22} />
              <span style={{ fontSize: '0.72rem', fontWeight: 600 }}>
                {isVi ? 'Chưa có ảnh' : 'Empty visual slot'}
              </span>
              {interactive && (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      setSelectedElId(el.id);
                      void handleGenerateAiSlideImage(el.id, el.imagePrompt || activeSlide?.title);
                    }}
                    disabled={imgBusy}
                  >
                    <Wand2 size={12} /> {isVi ? 'Tạo ảnh AI' : 'AI Image'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={(ev) => {
                      ev.stopPropagation();
                      setSelectedElId(el.id);
                      replaceImgInputRef.current?.click();
                    }}
                  >
                    <Upload size={12} /> {isVi ? 'Tải ảnh' : 'Upload'}
                  </button>
                </div>
              )}
            </div>
          ))}
      </div>
    );
  };

  return (
    <div id="slides-gui-editor" className="office-gui-window canva-studio-window">
      <input
        ref={replaceImgInputRef}
        id="canva-replace-image-input"
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleReplaceImageUpload}
        style={{ display: 'none' }}
      />

      {/* Titlebar */}
      <div className="office-gui-titlebar">
        <div className="office-gui-brand">
          <span className="office-app-badge pptx">Canva · PowerPoint</span>
          <input
            id="slides-doc-title-input"
            type="text"
            className="doc-title-inline"
            value={doc.title}
            onChange={(e) => onChange({ ...doc, title: e.target.value, updatedAt: Date.now() })}
            aria-label="Presentation title"
          />
          <span className="studio-meta-chip">
            {safeIdx + 1} / {slides.length}
          </span>
          {activeSlide?.customDesign?.styleLabel && (
            <span className="studio-meta-chip">{activeSlide.customDesign.styleLabel}</span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <button
            id="slides-undo-btn"
            type="button"
            className="ribbon-btn"
            onClick={handleUndo}
            disabled={undoStack.length === 0}
            title="Undo"
          >
            <Undo2 size={14} />
          </button>
          <button
            id="slides-redo-btn"
            type="button"
            className="ribbon-btn"
            onClick={handleRedo}
            disabled={redoStack.length === 0}
            title="Redo"
          >
            <Redo2 size={14} />
          </button>
          <button
            id="slides-notes-toggle-btn"
            type="button"
            className={`ribbon-btn ${showNotes ? 'active' : ''}`}
            onClick={() => setShowNotes((v) => !v)}
            title={isVi ? 'Ghi chú diễn giả' : 'Speaker notes'}
          >
            <StickyNote size={14} />
            <span>{isVi ? 'Ghi chú' : 'Notes'}</span>
          </button>
          <button
            id="slides-present-btn"
            type="button"
            className="ribbon-btn"
            onClick={() => setPresenting(true)}
            title={isVi ? 'Trình chiếu toàn màn hình' : 'Present fullscreen'}
          >
            <Play size={14} />
            <span>{isVi ? 'Trình chiếu' : 'Present'}</span>
          </button>
          <button id="slides-export-btn" type="button" className="btn btn-primary btn-sm" onClick={onExport}>
            <Download size={14} />
            <span>{copy.exportBtn} .pptx</span>
          </button>
        </div>
      </div>

      {/* Contextual Canva Formatting Ribbon */}
      <div className="office-ribbon canva-context-ribbon" role="toolbar" aria-label="Canva slide toolbar">
        {selectedEl ? (
          <>
            <span className="studio-sel-tag">{selectedEl.kind.toUpperCase()}</span>

            {selectedEl.kind === 'image' && (
              <>
                <button
                  id="canva-img-replace-btn"
                  type="button"
                  className="ribbon-btn"
                  onClick={() => replaceImgInputRef.current?.click()}
                >
                  <Upload size={13} />
                  <span>{isVi ? 'Đổi ảnh' : 'Replace Photo'}</span>
                </button>
                <button
                  id="canva-img-ai-regen-btn"
                  type="button"
                  className="ribbon-btn"
                  disabled={imgBusy}
                  onClick={() =>
                    void handleGenerateAiSlideImage(
                      selectedEl.id,
                      selectedEl.imagePrompt || activeSlide?.title
                    )
                  }
                >
                  {imgBusy ? (
                    <Loader2 size={13} style={{ animation: 'spin 1s linear infinite' }} />
                  ) : (
                    <RefreshCw size={13} />
                  )}
                  <span>{isVi ? 'Tạo ảnh AI mới' : 'AI Regenerate'}</span>
                </button>
                <select
                  id="canva-img-fit-select"
                  className="ribbon-select"
                  value={selectedEl.imageFit || 'cover'}
                  onChange={(e) =>
                    updateElement(selectedEl.id, { imageFit: e.target.value as 'cover' | 'contain' })
                  }
                  aria-label="Image fit"
                >
                  <option value="cover">{isVi ? 'Phủ khung' : 'Cover'}</option>
                  <option value="contain">{isVi ? 'Vừa khung' : 'Contain'}</option>
                </select>
                <select
                  id="canva-img-radius-select"
                  className="ribbon-select"
                  value={selectedEl.borderRadius ?? 16}
                  onChange={(e) => updateElement(selectedEl.id, { borderRadius: Number(e.target.value) })}
                  aria-label="Corner radius"
                >
                  <option value={0}>{isVi ? 'Góc vuông' : 'Sharp'}</option>
                  <option value={14}>{isVi ? 'Bo nhẹ' : 'Rounded'}</option>
                  <option value={24}>{isVi ? 'Bo mạnh' : 'Soft Pill'}</option>
                </select>
              </>
            )}

            {(selectedEl.kind === 'heading' ||
              selectedEl.kind === 'text' ||
              selectedEl.kind === 'bullets' ||
              selectedEl.kind === 'card' ||
              selectedEl.kind === 'metric') && (
              <>
                <select
                  id="canva-font-select"
                  className="ribbon-select"
                  value={selectedEl.fontFamily || palette.font}
                  onChange={(e) =>
                    updateElement(selectedEl.id, { fontFamily: e.target.value as 'sans' | 'serif' | 'mono' })
                  }
                  aria-label="Font family"
                >
                  <option value="sans">Sans</option>
                  <option value="serif">Serif</option>
                  <option value="mono">Mono</option>
                </select>
                <div className="ribbon-stepper">
                  <button
                    id="canva-fontsize-dec"
                    type="button"
                    className="ribbon-btn compact"
                    onClick={() => updateElement(selectedEl.id, { fontSize: Math.max(10, (selectedEl.fontSize || 16) - 2) })}
                  >
                    <Minus size={12} />
                  </button>
                  <span className="ribbon-stepper-val">{selectedEl.fontSize || 16}</span>
                  <button
                    id="canva-fontsize-inc"
                    type="button"
                    className="ribbon-btn compact"
                    onClick={() => updateElement(selectedEl.id, { fontSize: Math.min(58, (selectedEl.fontSize || 16) + 2) })}
                  >
                    <Plus size={12} />
                  </button>
                </div>
                <button
                  id="canva-bold-btn"
                  type="button"
                  className={`ribbon-btn compact ${selectedEl.fontWeight === 'bold' ? 'active' : ''}`}
                  onClick={() =>
                    updateElement(selectedEl.id, {
                      fontWeight: selectedEl.fontWeight === 'bold' ? 'normal' : 'bold',
                    })
                  }
                  title="Bold"
                >
                  <Bold size={13} />
                </button>
                <button
                  id="canva-italic-btn"
                  type="button"
                  className={`ribbon-btn compact ${selectedEl.italic ? 'active' : ''}`}
                  onClick={() => updateElement(selectedEl.id, { italic: !selectedEl.italic })}
                  title="Italic"
                >
                  <Italic size={13} />
                </button>
                <button
                  id="canva-underline-btn"
                  type="button"
                  className={`ribbon-btn compact ${selectedEl.underline ? 'active' : ''}`}
                  onClick={() => updateElement(selectedEl.id, { underline: !selectedEl.underline })}
                  title="Underline"
                >
                  <Underline size={13} />
                </button>
                <span className="ribbon-sep" />
                <button
                  id="canva-align-left"
                  type="button"
                  className={`ribbon-btn compact ${(selectedEl.align || 'left') === 'left' ? 'active' : ''}`}
                  onClick={() => updateElement(selectedEl.id, { align: 'left' })}
                >
                  <AlignLeft size={13} />
                </button>
                <button
                  id="canva-align-center"
                  type="button"
                  className={`ribbon-btn compact ${selectedEl.align === 'center' ? 'active' : ''}`}
                  onClick={() => updateElement(selectedEl.id, { align: 'center' })}
                >
                  <AlignCenter size={13} />
                </button>
                <button
                  id="canva-align-right"
                  type="button"
                  className={`ribbon-btn compact ${selectedEl.align === 'right' ? 'active' : ''}`}
                  onClick={() => updateElement(selectedEl.id, { align: 'right' })}
                >
                  <AlignRight size={13} />
                </button>
              </>
            )}

            {selectedEl.kind === 'progress' && (
              <label className="ribbon-slider-label">
                <span>%</span>
                <input
                  id="canva-progress-range"
                  type="range"
                  min={0}
                  max={100}
                  value={Number(selectedEl.value) || 0}
                  onChange={(e) => updateElement(selectedEl.id, { value: e.target.value }, false)}
                />
              </label>
            )}

            {selectedEl.kind !== 'image' && (
              <>
                <span className="ribbon-sep" />
                <label className="ribbon-color-picker" title={isVi ? 'Màu chữ / điểm nhấn' : 'Text / Accent color'}>
                  <span>A</span>
                  <input
                    id="canva-el-textcolor"
                    type="color"
                    value={selectedEl.textColor?.startsWith('#') ? selectedEl.textColor : '#FFFFFF'}
                    onChange={(e) =>
                      updateElement(selectedEl.id, {
                        textColor: e.target.value,
                        accentColor: selectedEl.kind === 'badge' ? e.target.value : selectedEl.accentColor,
                      })
                    }
                  />
                </label>
                {(selectedEl.kind === 'card' ||
                  selectedEl.kind === 'metric' ||
                  selectedEl.kind === 'progress' ||
                  selectedEl.kind === 'shape' ||
                  selectedEl.kind === 'badge') && (
                  <label className="ribbon-color-picker" title={isVi ? 'Màu nền khối' : 'Fill color'}>
                    <Square size={12} />
                    <input
                      id="canva-el-bgcolor"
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
                id="canva-el-opacity"
                type="range"
                min={10}
                max={100}
                value={Math.round((selectedEl.opacity ?? 1) * 100)}
                onChange={(e) => updateElement(selectedEl.id, { opacity: Number(e.target.value) / 100 }, false)}
              />
            </label>

            <span className="ribbon-sep" />
            <button
              id="canva-layer-up"
              type="button"
              className="ribbon-btn compact"
              onClick={() => shiftZIndex(1)}
              title={isVi ? 'Đưa lên trên' : 'Bring forward'}
            >
              <ArrowUp size={13} />
            </button>
            <button
              id="canva-layer-down"
              type="button"
              className="ribbon-btn compact"
              onClick={() => shiftZIndex(-1)}
              title={isVi ? 'Đưa xuống dưới' : 'Send backward'}
            >
              <ArrowDown size={13} />
            </button>
            <button
              id="canva-el-dup"
              type="button"
              className="ribbon-btn compact"
              onClick={duplicateSelectedEl}
              title={isVi ? 'Nhân bản phần tử' : 'Duplicate element'}
            >
              <Copy size={13} />
            </button>
            <button
              id="canva-el-delete"
              type="button"
              className="ribbon-btn compact danger"
              onClick={deleteSelectedEl}
              title={isVi ? 'Xóa phần tử' : 'Delete element'}
            >
              <Trash2 size={13} />
            </button>
          </>
        ) : (
          <>
            <button id="slides-add-btn" type="button" className="ribbon-btn" onClick={() => addSlideWithLayout('visual_split')}>
              <Plus size={14} />
              <span>{isVi ? 'Thêm slide' : 'New Slide'}</span>
            </button>
            <button id="slides-dup-btn" type="button" className="ribbon-btn" onClick={duplicateSlide} disabled={!activeSlide}>
              <Copy size={14} />
              <span>{isVi ? 'Nhân đôi' : 'Duplicate'}</span>
            </button>
            <button id="slides-up-btn" type="button" className="ribbon-btn compact" onClick={() => moveSlide(-1)} disabled={safeIdx <= 0} title="Move slide up">
              <ArrowUp size={13} />
            </button>
            <button id="slides-down-btn" type="button" className="ribbon-btn compact" onClick={() => moveSlide(1)} disabled={safeIdx >= slides.length - 1} title="Move slide down">
              <ArrowDown size={13} />
            </button>
            <button id="slides-delete-btn" type="button" className="ribbon-btn compact danger" onClick={deleteSlide} disabled={slides.length <= 1} title="Delete slide">
              <Trash2 size={13} />
            </button>
            <span className="ribbon-sep" />
            <span className="ribbon-label-muted">{isVi ? 'Bố cục:' : 'Layout:'}</span>
            <select
              id="slides-layout-select"
              className="ribbon-select"
              value={activeSlide?.layout || 'content'}
              onChange={(e) => switchSlideLayout(e.target.value as SlideLayout)}
              aria-label="Slide layout"
            >
              {LAYOUT_OPTIONS.map((lo) => (
                <option key={lo.id} value={lo.id}>
                  {isVi ? lo.labelVi : lo.labelEn}
                </option>
              ))}
            </select>
            <span className="ribbon-sep" />
            <div className="ribbon-stepper">
              <button id="slides-zoom-out" type="button" className="ribbon-btn compact" onClick={() => setZoom((z) => Math.max(70, z - 15))}>
                <Minus size={12} />
              </button>
              <span className="ribbon-stepper-val">{zoom}%</span>
              <button id="slides-zoom-in" type="button" className="ribbon-btn compact" onClick={() => setZoom((z) => Math.min(115, z + 15))}>
                <Plus size={12} />
              </button>
            </div>
          </>
        )}
      </div>

      {/* Main Canva 2-Pane Studio Body */}
      <div className="canva-studio-body">
        {/* Left Canva Tool Sidebar */}
        <aside className="canva-left-panel" aria-label="Slide studio sidebar">
          <div className="canva-rail-tabs" role="tablist">
            <button
              id="canva-tab-slides"
              type="button"
              role="tab"
              aria-selected={railTab === 'slides'}
              className={`canva-rail-tab ${railTab === 'slides' ? 'active' : ''}`}
              onClick={() => setRailTab('slides')}
            >
              <Layers size={15} />
              <span>{isVi ? 'Slide' : 'Slides'}</span>
            </button>
            <button
              id="canva-tab-design"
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
              id="canva-tab-elements"
              type="button"
              role="tab"
              aria-selected={railTab === 'elements'}
              className={`canva-rail-tab ${railTab === 'elements' ? 'active' : ''}`}
              onClick={() => setRailTab('elements')}
            >
              <Shapes size={15} />
              <span>{isVi ? 'Thành phần' : 'Elements'}</span>
            </button>
          </div>

          <div className="canva-rail-scroll">
            {railTab === 'slides' && (
              <div className="canva-slides-list">
                {slides.map((sl, idx) => {
                  const p = getSlidePalette(sl.theme, sl.accentColor, sl.bgColor, sl.customDesign);
                  return (
                    <button
                      key={sl.id}
                      id={`slide-thumb-${idx}`}
                      type="button"
                      className={`canva-slide-thumb ${idx === safeIdx ? 'active' : ''}`}
                      onClick={() => {
                        setSelectedIdx(idx);
                        setSelectedElId(null);
                      }}
                    >
                      <div
                        className="canva-thumb-preview"
                        style={{ background: p.bgGradient, color: p.text }}
                      >
                        <span className="canva-thumb-bar" style={{ background: p.accent }} />
                        <span className="canva-thumb-headline">{sl.title || `Slide ${idx + 1}`}</span>
                        <span className="canva-thumb-layout">{sl.layout || 'content'}</span>
                      </div>
                      <div className="canva-thumb-meta">
                        <span className="slide-thumb-num">#{idx + 1}</span>
                        <span className="slide-thumb-title">{sl.title || `Slide ${idx + 1}`}</span>
                      </div>
                    </button>
                  );
                })}
                <button
                  id="canva-rail-add-slide"
                  type="button"
                  className="btn btn-sm"
                  style={{ width: '100%' }}
                  onClick={() => addSlideWithLayout('cards')}
                >
                  <Plus size={14} />
                  <span>{isVi ? 'Thêm slide mới' : 'Add Slide'}</span>
                </button>
              </div>
            )}

            {railTab === 'design' && (
              <div className="canva-design-pane">
                <div className="canva-pane-label">{isVi ? 'Chủ đề màu (Áp dụng toàn bộ)' : 'Deck Themes (Apply All)'}</div>
                <div className="canva-theme-grid">
                  {SLIDE_THEME_LIST.map((th) => (
                    <button
                      key={th.id}
                      id={`slides-theme-${th.id}`}
                      type="button"
                      className={`canva-theme-swatch ${activeSlide?.theme === th.id && !activeSlide?.customDesign ? 'active' : ''}`}
                      onClick={() => applyTheme(th.id, true)}
                    >
                      <span className="canva-swatch-preview" style={{ background: th.bgGradient }}>
                        <span className="canva-swatch-dot" style={{ background: th.accent }} />
                        <span className="canva-swatch-line" style={{ background: th.text }} />
                      </span>
                      <span className="canva-swatch-name">{isVi ? th.nameVi : th.name}</span>
                    </button>
                  ))}
                </div>

                <div className="canva-pane-label" style={{ marginTop: 14 }}>
                  {isVi ? 'Tùy chỉnh slide hiện tại' : 'Custom Slide Colors'}
                </div>
                <div className="canva-custom-colors">
                  <label className="canva-color-row">
                    <span>{isVi ? 'Màu nền' : 'Background'}</span>
                    <input
                      id="slides-custom-bg-input"
                      type="color"
                      value={palette.bg}
                      onChange={(e) => updateActiveSlide({ bgColor: e.target.value })}
                    />
                  </label>
                  <label className="canva-color-row">
                    <span>{isVi ? 'Màu điểm nhấn' : 'Accent'}</span>
                    <input
                      id="slides-custom-accent-input"
                      type="color"
                      value={palette.accent}
                      onChange={(e) => updateActiveSlide({ accentColor: e.target.value })}
                    />
                  </label>
                </div>

                <div className="canva-pane-label" style={{ marginTop: 14 }}>
                  {isVi ? 'Chuyển mẫu bố cục' : 'Switch Layout Template'}
                </div>
                <div className="canva-layout-grid">
                  {LAYOUT_OPTIONS.map((lo) => (
                    <button
                      key={lo.id}
                      id={`slides-layout-btn-${lo.id}`}
                      type="button"
                      className={`canva-layout-chip ${activeSlide?.layout === lo.id ? 'active' : ''}`}
                      onClick={() => switchSlideLayout(lo.id)}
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
                {/* AI Image Insert Box right inside PowerPoint Studio */}
                <div className="canva-ai-img-box">
                  <div className="canva-pane-label" style={{ marginBottom: 6 }}>
                    {isVi ? 'Tạo & chèn ảnh AI (FLUX.2)' : 'Generate & Insert AI Image'}
                  </div>
                  <input
                    id="slides-ai-image-prompt"
                    type="text"
                    className="glass-input"
                    style={{ padding: '7px 10px', fontSize: '0.78rem' }}
                    value={aiImgPrompt}
                    onChange={(e) => setAiImgPrompt(e.target.value)}
                    placeholder={isVi ? 'VD: Thành phố xanh tương lai...' : 'e.g. Modern green city at sunrise...'}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && aiImgPrompt.trim() && !imgBusy) {
                        void handleGenerateAiSlideImage(undefined, aiImgPrompt);
                      }
                    }}
                  />
                  <button
                    id="slides-ai-image-gen-btn"
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ width: '100%', marginTop: 6 }}
                    disabled={imgBusy}
                    onClick={() => void handleGenerateAiSlideImage(undefined, aiImgPrompt || activeSlide?.title)}
                  >
                    {imgBusy ? (
                      <Loader2 size={13} style={{ animation: 'spin 1s linear infinite' }} />
                    ) : (
                      <Wand2 size={13} />
                    )}
                    <span>{isVi ? 'Tạo & Chèn ảnh AI' : 'Generate & Insert Image'}</span>
                  </button>
                </div>

                <div className="canva-pane-label" style={{ marginTop: 12 }}>
                  {isVi ? 'Chèn phần tử vào slide' : 'Insert onto Canvas'}
                </div>
                <input
                  ref={imgInputRef}
                  id="canva-image-upload-input"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleImageUpload}
                  style={{ display: 'none' }}
                />
                <div className="canva-insert-grid">
                  <button id="canva-add-heading" type="button" className="canva-insert-tile" onClick={() => insertElement('heading')}>
                    <Heading size={16} />
                    <span>{isVi ? 'Tiêu đề' : 'Heading'}</span>
                  </button>
                  <button id="canva-add-text" type="button" className="canva-insert-tile" onClick={() => insertElement('text')}>
                    <Type size={16} />
                    <span>{isVi ? 'Văn bản' : 'Text Box'}</span>
                  </button>
                  <button id="canva-add-bullets" type="button" className="canva-insert-tile" onClick={() => insertElement('bullets')}>
                    <List size={16} />
                    <span>{isVi ? 'Danh sách' : 'Bullets'}</span>
                  </button>
                  <button id="canva-add-badge" type="button" className="canva-insert-tile" onClick={() => insertElement('badge')}>
                    <Tag size={16} />
                    <span>{isVi ? 'Nhãn Pill' : 'Pill Badge'}</span>
                  </button>
                  <button id="canva-add-card" type="button" className="canva-insert-tile" onClick={() => insertElement('card')}>
                    <Sparkles size={16} />
                    <span>{isVi ? 'Thẻ Nội dung' : 'Info Card'}</span>
                  </button>
                  <button id="canva-add-metric" type="button" className="canva-insert-tile" onClick={() => insertElement('metric')}>
                    <Maximize2 size={16} />
                    <span>{isVi ? 'Thẻ KPI' : 'KPI Stat'}</span>
                  </button>
                  <button id="canva-add-progress" type="button" className="canva-insert-tile" onClick={() => insertElement('progress')}>
                    <BarChart3 size={16} />
                    <span>{isVi ? 'Thanh Tiến độ' : 'Progress'}</span>
                  </button>
                  <button id="canva-add-image" type="button" className="canva-insert-tile" onClick={() => imgInputRef.current?.click()}>
                    <ImagePlus size={16} />
                    <span>{isVi ? 'Tải ảnh' : 'Upload Photo'}</span>
                  </button>
                  <button id="canva-add-rect" type="button" className="canva-insert-tile" onClick={() => insertElement('shape', 'rounded')}>
                    <Square size={16} />
                    <span>{isVi ? 'Khối Bo góc' : 'Box Shape'}</span>
                  </button>
                  <button id="canva-add-circle" type="button" className="canva-insert-tile" onClick={() => insertElement('shape', 'circle')}>
                    <Circle size={16} />
                    <span>{isVi ? 'Hình Tròn' : 'Circle'}</span>
                  </button>
                </div>

                {selectedEl && selectedEl.kind !== 'image' && (
                  <>
                    <div className="canva-pane-label" style={{ marginTop: 14 }}>
                      {isVi ? 'Màu nhanh cho phần tử chọn' : 'Quick Color Swatches'}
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
                              selectedEl.kind === 'shape'
                                ? { bgColor: hex }
                                : {
                                    accentColor: hex,
                                    textColor:
                                      selectedEl.kind === 'heading' || selectedEl.kind === 'text'
                                        ? hex
                                        : selectedEl.textColor,
                                  }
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

        {/* Center Interactive Canva Stage */}
        <div className="canva-stage-well" onClick={() => setSelectedElId(null)}>
          {activeSlide && (
            <div className="canva-stage-scaler" style={{ maxWidth: `${Math.round(860 * (zoom / 100))}px` }}>
              <div
                ref={canvasRef}
                id="canva-slide-canvas"
                className="canva-canvas-16x9"
                style={{ background: palette.bgGradient }}
              >
                {elements.map((el) => renderSlideElement(el, true))}
                <span className="canva-slide-counter" style={{ color: palette.muted }}>
                  {safeIdx + 1} / {slides.length}
                </span>
              </div>

              <div className="canva-stage-hint">
                {isVi
                  ? 'Mẹo: Nhấp vào chữ để sửa trực tiếp, nhấp vào ảnh để đổi ảnh hoặc tạo ảnh AI mới, kéo góc để thay đổi kích thước.'
                  : 'Tip: Click text to edit inline, click any image to upload a replacement or regenerate with AI, and drag handles to reposition or resize.'}
              </div>

              {showNotes && (
                <div className="canva-notes-box">
                  <label htmlFor="slide-notes-textarea" className="field-label">
                    {isVi ? `Ghi chú diễn giả — Slide #${safeIdx + 1}` : `Speaker Notes — Slide #${safeIdx + 1}`}
                  </label>
                  <textarea
                    id="slide-notes-textarea"
                    className="glass-textarea"
                    style={{ minHeight: 68 }}
                    value={activeSlide.notes || ''}
                    onChange={(e) => updateActiveSlide({ notes: e.target.value }, false)}
                    placeholder={isVi ? 'Nhập lời thuyết trình cho slide này...' : 'Write talking points for this slide...'}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Fullscreen Present Mode */}
      {presenting && activeSlide && (
        <div id="slides-present-overlay" className="present-overlay" role="dialog" aria-modal="true" aria-label="Presentation mode">
          <div className="present-stage-wrap">
            <div className="canva-canvas-16x9 present-canvas" style={{ background: palette.bgGradient }}>
              {elements.map((el) => renderSlideElement(el, false))}
              <span className="canva-slide-counter" style={{ color: palette.muted }}>
                {safeIdx + 1} / {slides.length}
              </span>
            </div>
          </div>
          <div className="present-controls glass-panel-strong">
            <button
              id="present-prev-btn"
              type="button"
              className="ribbon-btn"
              disabled={safeIdx <= 0}
              onClick={() => setSelectedIdx((i) => Math.max(0, i - 1))}
            >
              <ChevronLeft size={16} />
            </button>
            <span className="studio-meta-chip">
              {safeIdx + 1} / {slides.length}
            </span>
            <button
              id="present-next-btn"
              type="button"
              className="ribbon-btn"
              disabled={safeIdx >= slides.length - 1}
              onClick={() => setSelectedIdx((i) => Math.min(slides.length - 1, i + 1))}
            >
              <ChevronRight size={16} />
            </button>
            <span className="ribbon-sep" />
            <button id="present-exit-btn" type="button" className="ribbon-btn" onClick={() => setPresenting(false)}>
              <X size={15} />
              <span>{isVi ? 'Thoát' : 'Exit'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

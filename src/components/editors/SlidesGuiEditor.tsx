import { useState } from 'react';
import { ArrowDown, ArrowUp, Copy, Download, Plus, Trash2, X } from 'lucide-react';
import { t } from '../../i18n/strings';
import type { Language, OfficeDocument, SlideData } from '../../types/app';

interface SlidesGuiEditorProps {
  doc: OfficeDocument;
  lang: Language;
  onChange: (updated: OfficeDocument) => void;
  onExport: () => void;
}

const SLIDE_THEMES: Array<{ id: SlideData['theme']; label: string }> = [
  { id: 'obsidian', label: 'Obsidian' },
  { id: 'paper', label: 'Paper' },
  { id: 'slate', label: 'Slate' },
  { id: 'sand', label: 'Sand' },
];

export function SlidesGuiEditor({ doc, lang, onChange, onExport }: SlidesGuiEditorProps) {
  const copy = t(lang);
  const slides = doc.slides && doc.slides.length > 0 ? doc.slides : [];
  const [selectedIdx, setSelectedIdx] = useState(0);
  const safeIdx = Math.min(selectedIdx, Math.max(0, slides.length - 1));
  const activeSlide = slides[safeIdx];

  const updateSlides = (nextSlides: SlideData[]) => {
    onChange({
      ...doc,
      slides: nextSlides,
      updatedAt: Date.now(),
    });
  };

  const updateActiveSlide = (patch: Partial<SlideData>) => {
    const next = slides.map((s, idx) => (idx === safeIdx ? { ...s, ...patch } : s));
    updateSlides(next);
  };

  const addSlide = () => {
    const newSlide: SlideData = {
      id: `sl_${crypto.randomUUID().slice(0, 8)}`,
      title: lang === 'vi' ? `Slide ${slides.length + 1}` : `Slide ${slides.length + 1}`,
      subtitle: '',
      bullets: [lang === 'vi' ? 'Nhập nội dung chính tại đây' : 'Enter your main point here'],
      theme: activeSlide?.theme || 'obsidian',
    };
    const next = [...slides];
    next.splice(safeIdx + 1, 0, newSlide);
    updateSlides(next);
    setSelectedIdx(safeIdx + 1);
  };

  const duplicateSlide = () => {
    if (!activeSlide) return;
    const clone: SlideData = {
      ...activeSlide,
      id: `sl_${crypto.randomUUID().slice(0, 8)}`,
      bullets: [...activeSlide.bullets],
    };
    const next = [...slides];
    next.splice(safeIdx + 1, 0, clone);
    updateSlides(next);
    setSelectedIdx(safeIdx + 1);
  };

  const moveSlide = (dir: -1 | 1) => {
    const target = safeIdx + dir;
    if (target < 0 || target >= slides.length) return;
    const next = [...slides];
    [next[safeIdx], next[target]] = [next[target], next[safeIdx]];
    updateSlides(next);
    setSelectedIdx(target);
  };

  const deleteSlide = () => {
    if (slides.length <= 1) return;
    const next = slides.filter((_, idx) => idx !== safeIdx);
    updateSlides(next);
    setSelectedIdx(Math.max(0, safeIdx - 1));
  };

  const applyThemeAll = (theme: SlideData['theme']) => {
    updateSlides(slides.map((s) => ({ ...s, theme })));
  };

  return (
    <div id="slides-gui-editor" className="office-gui-window">
      <div className="office-gui-titlebar">
        <div className="office-gui-brand">
          <span className="office-app-badge pptx">PowerPoint GUI</span>
          <input
            id="slides-doc-title-input"
            type="text"
            className="doc-title-inline"
            value={doc.title}
            onChange={(e) => onChange({ ...doc, title: e.target.value, updatedAt: Date.now() })}
            aria-label="Presentation title"
          />
        </div>
        <button id="slides-export-btn" type="button" className="btn btn-primary btn-sm" onClick={onExport}>
          <Download size={14} />
          <span>{copy.exportBtn} .pptx</span>
        </button>
      </div>

      <div className="office-ribbon" role="toolbar" aria-label="Slide tools">
        <button id="slides-add-btn" type="button" className="ribbon-btn" onClick={addSlide}>
          <Plus size={14} />
          <span>{lang === 'vi' ? 'Thêm slide' : 'New Slide'}</span>
        </button>
        <button id="slides-dup-btn" type="button" className="ribbon-btn" onClick={duplicateSlide} disabled={!activeSlide}>
          <Copy size={14} />
          <span>{lang === 'vi' ? 'Nhân đôi' : 'Duplicate'}</span>
        </button>
        <span className="ribbon-sep" />
        <button id="slides-up-btn" type="button" className="ribbon-btn" onClick={() => moveSlide(-1)} disabled={safeIdx <= 0}>
          <ArrowUp size={14} />
        </button>
        <button
          id="slides-down-btn"
          type="button"
          className="ribbon-btn"
          onClick={() => moveSlide(1)}
          disabled={safeIdx >= slides.length - 1}
        >
          <ArrowDown size={14} />
        </button>
        <button
          id="slides-delete-btn"
          type="button"
          className="ribbon-btn"
          onClick={deleteSlide}
          disabled={slides.length <= 1}
        >
          <Trash2 size={14} />
        </button>
        <span className="ribbon-sep" />
        {SLIDE_THEMES.map((th) => (
          <button
            key={th.id}
            id={`slides-theme-${th.id}`}
            type="button"
            className="ribbon-btn"
            style={{
              borderColor: activeSlide?.theme === th.id ? 'var(--accent-ppt)' : undefined,
              background: activeSlide?.theme === th.id ? 'var(--glass-pill-bg)' : undefined,
            }}
            onClick={() => applyThemeAll(th.id)}
          >
            {th.label}
          </button>
        ))}
      </div>

      <div className="slides-workspace">
        <div className="slides-rail" role="listbox" aria-label="Slides list">
          {slides.map((sl, idx) => (
            <button
              key={sl.id}
              id={`slide-thumb-${idx}`}
              type="button"
              className={`slide-thumb ${idx === safeIdx ? 'active' : ''}`}
              onClick={() => setSelectedIdx(idx)}
            >
              <span className="slide-thumb-num">#{idx + 1}</span>
              <span className="slide-thumb-title">{sl.title || `Slide ${idx + 1}`}</span>
            </button>
          ))}
        </div>

        <div className="slide-stage-wrap">
          {activeSlide && (
            <div className="slide-canvas-16x9" data-slide-theme={activeSlide.theme || 'obsidian'}>
              <input
                id="slide-active-title-input"
                type="text"
                className="slide-title-input"
                value={activeSlide.title}
                onChange={(e) => updateActiveSlide({ title: e.target.value })}
                placeholder={lang === 'vi' ? 'Tiêu đề slide...' : 'Slide title...'}
              />
              <input
                id="slide-active-subtitle-input"
                type="text"
                className="slide-subtitle-input"
                value={activeSlide.subtitle}
                onChange={(e) => updateActiveSlide({ subtitle: e.target.value })}
                placeholder={lang === 'vi' ? 'Phụ đề (tùy chọn)...' : 'Subtitle (optional)...'}
              />

              <div className="slide-bullets-editor">
                {activeSlide.bullets.map((bullet, bIdx) => (
                  <div key={`${activeSlide.id}-b-${bIdx}`} className="slide-bullet-row">
                    <span className="slide-bullet-dot" aria-hidden="true" />
                    <input
                      id={`slide-bullet-input-${bIdx}`}
                      type="text"
                      className="slide-bullet-input"
                      value={bullet}
                      onChange={(e) => {
                        const nextBullets = [...activeSlide.bullets];
                        nextBullets[bIdx] = e.target.value;
                        updateActiveSlide({ bullets: nextBullets });
                      }}
                      placeholder={lang === 'vi' ? 'Nội dung gạch đầu dòng...' : 'Bullet point...'}
                    />
                    {activeSlide.bullets.length > 1 && (
                      <button
                        id={`slide-bullet-remove-${bIdx}`}
                        type="button"
                        className="doc-tab-remove"
                        onClick={() => {
                          const nextBullets = activeSlide.bullets.filter((_, idx) => idx !== bIdx);
                          updateActiveSlide({ bullets: nextBullets });
                        }}
                        aria-label="Remove bullet"
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>
                ))}

                <button
                  id="slide-add-bullet-btn"
                  type="button"
                  className="ribbon-btn"
                  style={{ alignSelf: 'flex-start', marginTop: 4, opacity: 0.85 }}
                  onClick={() => updateActiveSlide({ bullets: [...activeSlide.bullets, ''] })}
                >
                  <Plus size={13} />
                  <span>{lang === 'vi' ? 'Thêm dòng' : 'Add bullet'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

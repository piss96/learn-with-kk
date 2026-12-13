import React, { useEffect, useRef, useState } from 'react';
import {
  Ban,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  PenTool,
  Presentation,
  Sparkles,
  Upload,
} from 'lucide-react';
import { t } from '../i18n/translations';
import {
  copyRichDocAndOpenGoogleDocs,
  downloadCanvasAsPng,
  exportArtifactToDocx,
  exportArtifactToPptx,
  exportArtifactToXlsx,
  parseUploadedFileToArtifact,
  renderImageStudioToCanvas,
} from '../services/fileExportService';
import { consumeDailyQuota } from '../services/firebaseService';
import { editArtifactWithLocalAi, synthesizeArtifactWithLocalAi } from '../services/localAiService';
import {
  DAILY_EDIT_LIMIT,
  DAILY_GENERATION_LIMIT,
  type ArtifactFormat,
  type CreatedArtifact,
  type DailyQuota,
  type Language,
  type LearningProject,
  type UserProfile,
} from '../types/app';

interface CreateWorkspaceProps {
  lang: Language;
  user: UserProfile;
  project: LearningProject;
  quota: DailyQuota;
  onQuotaUpdated: (q: DailyQuota) => void;
  onUpdateProject: (updated: LearningProject) => void;
}

export const CreateWorkspace: React.FC<CreateWorkspaceProps> = ({
  lang,
  user,
  project,
  quota,
  onQuotaUpdated,
  onUpdateProject,
}) => {
  const [workMode, setWorkMode] = useState<'create' | 'edit'>('create');
  const [selectedFormat, setSelectedFormat] = useState<ArtifactFormat>('pptx');
  const [prompt, setPrompt] = useState('');
  const [activeArtifact, setActiveArtifact] = useState<CreatedArtifact | null>(
    project.artifacts[0] || null
  );
  const [slideIndex, setSlideIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (activeArtifact?.format === 'image' && activeArtifact.imageState && canvasRef.current) {
      renderImageStudioToCanvas(canvasRef.current, activeArtifact.imageState);
    }
  }, [activeArtifact]);

  const formats: Array<{ id: ArtifactFormat; label: string; icon: React.ReactNode }> = [
    { id: 'pptx', label: t(lang, 'formatPptx'), icon: <Presentation size={16} /> },
    { id: 'docx', label: t(lang, 'formatDocx'), icon: <FileText size={16} /> },
    { id: 'xlsx', label: t(lang, 'formatXlsx'), icon: <FileSpreadsheet size={16} /> },
    { id: 'gdocs', label: t(lang, 'formatGdocs'), icon: <ExternalLink size={16} /> },
    { id: 'image', label: t(lang, 'formatImage'), icon: <ImageIcon size={16} /> },
  ];

  const handleGenerateNew = async (e: React.FormEvent) => {
    e.preventDefault();
    setBannerError(null);

    if (/\b(video|mp4|movie|clip|animation video)\b/i.test(prompt)) {
      setBannerError(t(lang, 'videoBlockedMsg'));
      return;
    }

    if (quota.generationsUsed >= DAILY_GENERATION_LIMIT) {
      setBannerError(t(lang, 'quotaGenReached'));
      return;
    }

    setBusy(true);
    try {
      const check = await consumeDailyQuota(user.uid, 'generation');
      onQuotaUpdated(check.quota);
      if (!check.allowed) {
        setBannerError(t(lang, 'quotaGenReached'));
        return;
      }

      const created = await synthesizeArtifactWithLocalAi({
        format: selectedFormat,
        prompt,
        project,
        lang,
      });

      setActiveArtifact(created);
      setSlideIndex(0);
      setPrompt('');
      onUpdateProject({
        ...project,
        artifacts: [created, ...project.artifacts],
        updatedAt: Date.now(),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleApplyEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBannerError(null);

    if (!activeArtifact) {
      setBannerError(
        lang === 'vi'
          ? 'Vui lòng tải một tệp lên hoặc chọn sản phẩm bên dưới để chỉnh sửa.'
          : 'Please upload a file or select a project deliverable first to edit.'
      );
      return;
    }

    if (!prompt.trim()) return;

    if (quota.editsUsed >= DAILY_EDIT_LIMIT) {
      setBannerError(t(lang, 'quotaEditReached'));
      return;
    }

    setBusy(true);
    try {
      const check = await consumeDailyQuota(user.uid, 'edit');
      onQuotaUpdated(check.quota);
      if (!check.allowed) {
        setBannerError(t(lang, 'quotaEditReached'));
        return;
      }

      const edited = await editArtifactWithLocalAi({
        artifact: activeArtifact,
        editInstruction: prompt,
        project,
        lang,
      });

      setActiveArtifact(edited);
      setPrompt('');

      const exists = project.artifacts.some((a) => a.id === edited.id);
      const nextList = exists
        ? project.artifacts.map((a) => (a.id === edited.id ? edited : a))
        : [edited, ...project.artifacts];

      onUpdateProject({
        ...project,
        artifacts: nextList,
        updatedAt: Date.now(),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBannerError(null);

    try {
      const parsed = await parseUploadedFileToArtifact(file, lang);
      setActiveArtifact(parsed);
      setSelectedFormat(parsed.format);
      setWorkMode('edit');
      setSlideIndex(0);
      onUpdateProject({
        ...project,
        artifacts: [parsed, ...project.artifacts],
        updatedAt: Date.now(),
      });
    } catch (err) {
      if (err instanceof Error && err.message === 'VIDEO_NOT_SUPPORTED') {
        setBannerError(t(lang, 'videoBlockedMsg'));
      } else {
        setBannerError(err instanceof Error ? err.message : 'Failed to parse file');
      }
    }
  };

  const handleDownloadActive = async () => {
    if (!activeArtifact) return;
    if (activeArtifact.format === 'pptx') {
      await exportArtifactToPptx(activeArtifact);
    } else if (activeArtifact.format === 'docx' || activeArtifact.format === 'gdocs') {
      await exportArtifactToDocx(activeArtifact);
    } else if (activeArtifact.format === 'xlsx') {
      await exportArtifactToXlsx(activeArtifact);
    } else if (activeArtifact.format === 'image' && canvasRef.current) {
      downloadCanvasAsPng(canvasRef.current, activeArtifact.title);
    }
  };

  const genRemaining = Math.max(0, DAILY_GENERATION_LIMIT - quota.generationsUsed);
  const editRemaining = Math.max(0, DAILY_EDIT_LIMIT - quota.editsUsed);

  return (
    <div className="section-container" id="create-workspace-container">
      {/* Header & Non-Profit Daily Quota Strip */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 style={{ fontSize: 23 }}>{t(lang, 'createHeaderTitle')}</h1>
          <p style={{ color: 'var(--ink-secondary)', fontSize: 13.5, maxWidth: 680, marginTop: 4 }}>
            {t(lang, 'createHeaderSub')}
          </p>
        </div>
        <span className="chip chip-warm" style={{ gap: 6 }}>
          <Ban size={13} />
          <span>{t(lang, 'noVideoBadge')}</span>
        </span>
      </div>

      {/* 10 Generations / 15 Edits Daily Meters */}
      <div className="quota-strip" id="create-quota-meters">
        <div className="quota-meter-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
            <span style={{ fontWeight: 600 }}>{t(lang, 'quotaGenLabel')}</span>
            <span>
              <strong>{quota.generationsUsed}</strong> / {DAILY_GENERATION_LIMIT} (
              {genRemaining} {lang === 'vi' ? 'còn lại' : 'left'})
            </span>
          </div>
          <div className="progress-track">
            <div
              className="progress-fill"
              style={{ width: `${(quota.generationsUsed / DAILY_GENERATION_LIMIT) * 100}%` }}
            />
          </div>
        </div>

        <div className="quota-meter-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
            <span style={{ fontWeight: 600 }}>{t(lang, 'quotaEditLabel')}</span>
            <span>
              <strong>{quota.editsUsed}</strong> / {DAILY_EDIT_LIMIT} (
              {editRemaining} {lang === 'vi' ? 'còn lại' : 'left'})
            </span>
          </div>
          <div className="progress-track">
            <div
              className="progress-fill warm"
              style={{ width: `${(quota.editsUsed / DAILY_EDIT_LIMIT) * 100}%` }}
            />
          </div>
        </div>
      </div>

      <p style={{ fontSize: 12, color: 'var(--ink-tertiary)', marginTop: -10 }}>
        {t(lang, 'quotaSustainabilityNote')}
      </p>

      {bannerError && (
        <div className="alert-banner alert-error" id="create-error-banner">
          {bannerError}
        </div>
      )}

      {/* Create vs Edit Switcher & Format Pills */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div className="flow-segmented">
          <button
            type="button"
            id="btn-mode-create-new"
            className={`flow-segment-btn ${workMode === 'create' ? 'active' : ''}`}
            onClick={() => {
              setWorkMode('create');
              setBannerError(null);
            }}
          >
            <Sparkles size={15} />
            <span>{t(lang, 'modeCreateNew')}</span>
          </button>
          <button
            type="button"
            id="btn-mode-edit-existing"
            className={`flow-segment-btn ${workMode === 'edit' ? 'active' : ''}`}
            onClick={() => {
              setWorkMode('edit');
              setBannerError(null);
            }}
          >
            <PenTool size={15} />
            <span>{t(lang, 'modeEditExisting')}</span>
          </button>
        </div>

        <div className="format-selector-bar">
          {formats.map((f) => (
            <button
              key={f.id}
              type="button"
              id={`format-pill-${f.id}`}
              className={`format-pill ${selectedFormat === f.id ? 'active' : ''}`}
              onClick={() => setSelectedFormat(f.id)}
            >
              {f.icon}
              <span>{f.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Main Workbench: Left Control Composer + Right Live Deliverable Stage */}
      <div className="create-workbench">
        <div className="studio-panel" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {workMode === 'edit' && (
            <div className="field-group" style={{ gap: 8 }}>
              <span className="field-label">{t(lang, 'uploadFileLabel')}</span>
              <label
                htmlFor="input-upload-edit-file"
                className="btn btn-secondary"
                style={{ width: '100%', cursor: 'pointer', padding: '12px 14px' }}
              >
                <Upload size={15} />
                <span>{lang === 'vi' ? 'Chọn tệp từ máy tính...' : 'Choose File from Device...'}</span>
              </label>
              <input
                id="input-upload-edit-file"
                type="file"
                accept=".pptx,.docx,.xlsx,.xls,.csv,.html,.txt,.md,.png,.jpg,.jpeg,.webp,.svg"
                style={{ display: 'none' }}
                onChange={handleFileUpload}
              />
            </div>
          )}

          <form
            onSubmit={workMode === 'create' ? handleGenerateNew : handleApplyEdit}
            style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
          >
            <div className="field-group">
              <label className="field-label" htmlFor="input-create-prompt">
                {workMode === 'create' ? t(lang, 'createPromptLabel') : t(lang, 'editPromptLabel')}
              </label>
              <textarea
                id="input-create-prompt"
                className="input-textarea"
                style={{ minHeight: 115 }}
                placeholder={
                  workMode === 'create'
                    ? t(lang, 'createPromptPlaceholder')
                    : t(lang, 'editPromptPlaceholder')
                }
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
              />
            </div>

            {workMode === 'create' ? (
              <button
                type="submit"
                id="btn-generate-deliverable"
                className="btn btn-primary"
                disabled={busy || genRemaining <= 0}
                style={{ width: '100%', padding: '12px 18px' }}
              >
                <Sparkles size={15} />
                <span>{t(lang, 'generateNowBtn')}</span>
              </button>
            ) : (
              <button
                type="submit"
                id="btn-apply-ai-edit"
                className="btn btn-primary"
                disabled={busy || editRemaining <= 0 || !activeArtifact || !prompt.trim()}
                style={{ width: '100%', padding: '12px 18px' }}
              >
                <PenTool size={15} />
                <span>{t(lang, 'applyEditBtn')}</span>
              </button>
            )}
          </form>

          {/* Saved Project Deliverables List */}
          {project.artifacts.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 10, borderTop: '1px solid var(--border-subtle)' }}>
              <span className="field-label">{t(lang, 'orPickProjectFile')}</span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 220, overflowY: 'auto' }}>
                {project.artifacts.map((art) => {
                  const isCurrent = activeArtifact?.id === art.id;
                  return (
                    <button
                      key={art.id}
                      type="button"
                      id={`artifact-item-${art.id}`}
                      onClick={() => {
                        setActiveArtifact(art);
                        setSelectedFormat(art.format);
                        setSlideIndex(0);
                      }}
                      style={{
                        textAlign: 'left',
                        padding: '9px 12px',
                        borderRadius: 12,
                        background: isCurrent ? 'var(--accent-primary-soft)' : 'var(--bg-elevated)',
                        border: `1px solid ${isCurrent ? 'var(--accent-primary)' : 'var(--border-subtle)'}`,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <span style={{ fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {art.title}
                      </span>
                      <span className="chip" style={{ fontSize: 10.5, padding: '2px 7px' }}>
                        {art.format.toUpperCase()}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Live Deliverable Preview & Export Stage */}
        <div className="preview-stage" id="deliverable-preview-stage">
          {!activeArtifact ? (
            <div style={{ margin: 'auto', textAlign: 'center', color: 'var(--ink-tertiary)', maxWidth: 380 }}>
              <Sparkles size={28} style={{ marginBottom: 10, opacity: 0.6 }} />
              <p style={{ fontSize: 14 }}>
                {lang === 'vi'
                  ? 'Chọn định dạng (PPTX, DOCX, XLSX, Google Docs hoặc Hình ảnh) và bấm Tạo mới hoặc Tải tệp lên để xem trước & xuất file.'
                  : 'Select a format (PPTX, DOCX, XLSX, Google Docs, or Images) and generate or upload a file to preview and export.'}
              </p>
            </div>
          ) : (
            <>
              {/* Preview Top Toolbar */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, paddingBottom: 12, borderBottom: '1px solid var(--border-subtle)' }}>
                <div>
                  <h2 style={{ fontSize: 17 }}>{activeArtifact.title}</h2>
                  <span style={{ fontSize: 12, color: 'var(--ink-tertiary)' }}>
                    {activeArtifact.format.toUpperCase()} ·{' '}
                    {activeArtifact.editCount > 0
                      ? `${activeArtifact.editCount} AI edit(s)`
                      : 'Generated locally'}
                  </span>
                </div>

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {activeArtifact.format === 'gdocs' && (
                    <button
                      type="button"
                      id="btn-open-google-docs"
                      className="btn btn-primary"
                      onClick={() => copyRichDocAndOpenGoogleDocs(activeArtifact)}
                    >
                      <ExternalLink size={15} />
                      <span>{t(lang, 'openInGoogleDocsBtn')}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    id="btn-download-artifact"
                    className={`btn ${activeArtifact.format === 'gdocs' ? 'btn-secondary' : 'btn-primary'}`}
                    onClick={handleDownloadActive}
                  >
                    <Download size={15} />
                    <span>
                      {activeArtifact.format === 'gdocs'
                        ? t(lang, 'downloadGdocHtmlBtn')
                        : `${t(lang, 'downloadBtn')} (.${activeArtifact.format === 'image' ? 'png' : activeArtifact.format})`}
                    </span>
                  </button>
                </div>
              </div>

              {/* 1. PPTX Slide Deck Preview */}
              {activeArtifact.format === 'pptx' && activeArtifact.slides && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {(() => {
                    const slides = activeArtifact.slides!;
                    const cur = slides[Math.min(slideIndex, slides.length - 1)] || slides[0];
                    return (
                      <>
                        <div className="slide-preview-card">
                          <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--accent-warm)' }}>
                            SLIDE {slideIndex + 1} OF {slides.length} {cur.subtitle ? `· ${cur.subtitle}` : ''}
                          </span>
                          <h3 style={{ fontSize: 24 }}>{cur.title}</h3>
                          <ul style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 8, color: 'var(--ink-secondary)' }}>
                            {cur.bullets.map((b, i) => (
                              <li key={i}>{b}</li>
                            ))}
                          </ul>
                        </div>

                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            disabled={slideIndex <= 0}
                            onClick={() => setSlideIndex((i) => Math.max(0, i - 1))}
                          >
                            <ChevronLeft size={15} />
                            <span>Prev Slide</span>
                          </button>
                          <div style={{ display: 'flex', gap: 6 }}>
                            {slides.map((sl, idx) => (
                              <button
                                key={sl.id}
                                type="button"
                                className={`chip ${idx === slideIndex ? 'chip-accent' : ''}`}
                                onClick={() => setSlideIndex(idx)}
                              >
                                {idx + 1}
                              </button>
                            ))}
                          </div>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            disabled={slideIndex >= slides.length - 1}
                            onClick={() => setSlideIndex((i) => Math.min(slides.length - 1, i + 1))}
                          >
                            <span>Next Slide</span>
                            <ChevronRight size={15} />
                          </button>
                        </div>
                      </>
                    );
                  })()}
                </div>
              )}

              {/* 2. DOCX / Google Docs Rich Document Preview */}
              {(activeArtifact.format === 'docx' || activeArtifact.format === 'gdocs') &&
                activeArtifact.docSections && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 18, padding: '8px 6px' }}>
                    {activeArtifact.docSections.map((sec) => (
                      <div key={sec.id} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <h3 style={{ fontSize: 17.5 }}>{sec.heading}</h3>
                        {sec.paragraphs.map((p, idx) => (
                          <p key={idx} style={{ color: 'var(--ink-secondary)', fontSize: 14, lineHeight: 1.65 }}>
                            {p}
                          </p>
                        ))}
                        {sec.callout && (
                          <div
                            style={{
                              padding: '10px 14px',
                              borderRadius: 12,
                              background: 'var(--accent-sage-soft)',
                              color: 'var(--accent-sage)',
                              fontWeight: 600,
                              fontSize: 13,
                            }}
                          >
                            ★ {sec.callout}
                          </div>
                        )}
                        {sec.bullets && sec.bullets.length > 0 && (
                          <ul style={{ margin: 0, paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13.5 }}>
                            {sec.bullets.map((b, idx) => (
                              <li key={idx}>{b}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ))}
                  </div>
                )}

              {/* 3. XLSX Spreadsheet Preview */}
              {activeArtifact.format === 'xlsx' && activeArtifact.sheet && (
                <div className="sheet-table-wrap">
                  <table className="sheet-table">
                    <thead>
                      <tr>
                        {activeArtifact.sheet.headers.map((h, i) => (
                          <th key={i}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {activeArtifact.sheet.rows.map((row, rIdx) => (
                        <tr key={rIdx}>
                          {row.map((cell, cIdx) => (
                            <td key={cIdx}>{cell}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* 4. High-DPI Local Image & Diagram Canvas Studio */}
              {activeArtifact.format === 'image' && activeArtifact.imageState && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <canvas
                    ref={canvasRef}
                    style={{
                      width: '100%',
                      height: 'auto',
                      borderRadius: 16,
                      border: '1px solid var(--border-subtle)',
                    }}
                  />
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {(['citrus', 'amber', 'sage', 'alabaster'] as const).map((pal) => (
                      <button
                        key={pal}
                        type="button"
                        className={`chip ${activeArtifact.imageState?.palette === pal ? 'chip-accent' : ''}`}
                        onClick={() =>
                          setActiveArtifact({
                            ...activeArtifact,
                            imageState: { ...activeArtifact.imageState!, palette: pal },
                          })
                        }
                      >
                        Palette: {pal}
                      </button>
                    ))}
                    {(['infographic', 'mindmap', 'diagram'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        className={`chip ${activeArtifact.imageState?.style === st ? 'chip-warm' : ''}`}
                        onClick={() =>
                          setActiveArtifact({
                            ...activeArtifact,
                            imageState: { ...activeArtifact.imageState!, style: st },
                          })
                        }
                      >
                        Layout: {st}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

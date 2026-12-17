import { useRef, useState, type ChangeEvent } from 'react';
import {
  FilePlus2,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  ImagePlus,
  Loader2,
  Palette,
  Presentation,
  Sparkles,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { t } from '../i18n/strings';
import { createBlankDocument, exportOfficeDocument, parseUploadedOfficeFile } from '../services/officeFileService';
import {
  DAILY_EDIT_LIMIT,
  DAILY_GENERATION_LIMIT,
  type AiEngineStatus,
  type DailyQuota,
  type Language,
  type OfficeDocument,
  type OfficeFormat,
  type PosterAspectRatio,
  type StudioProject,
} from '../types/app';
import { AiStatusBar } from './AiStatusBar';
import { PosterGuiEditor } from './editors/PosterGuiEditor';
import { SheetGuiEditor } from './editors/SheetGuiEditor';
import { SlidesGuiEditor } from './editors/SlidesGuiEditor';
import { WordGuiEditor } from './editors/WordGuiEditor';

export interface OfficeGeneratePayload {
  format: OfficeFormat;
  prompt: string;
  designPrompt?: string;
  slideCount?: number;
  includeImages?: boolean;
  posterAspectRatio?: PosterAspectRatio;
}

interface OfficeSectionProps {
  project: StudioProject;
  lang: Language;
  quota: DailyQuota;
  aiStatus: AiEngineStatus;
  onRecheckAi: () => void;
  onGenerateWithAi: (payload: OfficeGeneratePayload) => Promise<void>;
  onEditWithAi: (doc: OfficeDocument, instruction: string) => Promise<void>;
  onAddDocument: (doc: OfficeDocument) => void;
  onUpdateDocument: (doc: OfficeDocument) => void;
  onSelectDocument: (docId: string) => void;
  onRemoveDocument: (docId: string) => void;
}

export function OfficeSection({
  project,
  lang,
  quota,
  aiStatus,
  onRecheckAi,
  onGenerateWithAi,
  onEditWithAi,
  onAddDocument,
  onUpdateDocument,
  onSelectDocument,
  onRemoveDocument,
}: OfficeSectionProps) {
  const copy = t(lang);
  const isVi = lang === 'vi';

  const [format, setFormat] = useState<OfficeFormat>('pptx');
  const [prompt, setPrompt] = useState('');
  const [designPrompt, setDesignPrompt] = useState('');
  const [slideCount, setSlideCount] = useState<number>(7);
  const [includeImages, setIncludeImages] = useState<boolean>(true);
  const [posterAspectRatio, setPosterAspectRatio] = useState<PosterAspectRatio>('9:16');
  const [aiEditPrompt, setAiEditPrompt] = useState('');
  const [busyMode, setBusyMode] = useState<'idle' | 'generate' | 'edit' | 'upload'>('idle');
  const [feedback, setFeedback] = useState<{ kind: 'error' | 'success'; text: string } | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);

  const activeDoc =
    project.documents.find((d) => d.id === project.activeDocId) || project.documents[0] || null;

  const gensLeft = Math.max(0, DAILY_GENERATION_LIMIT - quota.generationsUsed);
  const editsLeft = Math.max(0, DAILY_EDIT_LIMIT - quota.editsUsed);

  const handleGenerate = async () => {
    if (!prompt.trim()) return;
    setFeedback(null);
    setBusyMode('generate');
    try {
      await onGenerateWithAi({
        format,
        prompt: prompt.trim(),
        designPrompt: designPrompt.trim() || undefined,
        slideCount: format === 'pptx' ? slideCount : undefined,
        includeImages: format === 'pptx' ? includeImages : undefined,
        posterAspectRatio: format === 'poster' ? posterAspectRatio : undefined,
      });
      setPrompt('');
      setFeedback({
        kind: 'success',
        text:
          format === 'poster'
            ? isVi
              ? 'Đã tạo Poster mới kèm hình ảnh AI — bạn có thể đổi ảnh, sửa chữ và tải ngay 9:16, 1:1 hoặc 16:9.'
              : 'Generated your Poster with AI artwork — swap images, edit text, and download in 9:16, 1:1, or 16:9.'
            : isVi
            ? 'Đã tạo tài liệu mới trong trình chỉnh sửa bên dưới.'
            : 'Generated new file in the visual editor below.',
      });
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Generation failed.' });
    } finally {
      setBusyMode('idle');
    }
  };

  const handleAiEdit = async () => {
    if (!activeDoc || !aiEditPrompt.trim()) return;
    setFeedback(null);
    setBusyMode('edit');
    try {
      await onEditWithAi(activeDoc, aiEditPrompt.trim());
      setAiEditPrompt('');
      setFeedback({
        kind: 'success',
        text: isVi ? 'AI đã cập nhật thiết kế của bạn.' : 'AI updated your design.',
      });
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'AI edit failed.' });
    } finally {
      setBusyMode('idle');
    }
  };

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFeedback(null);
    setBusyMode('upload');
    try {
      const parsed = await parseUploadedOfficeFile(file, lang);
      onAddDocument(parsed);
      setFeedback({
        kind: 'success',
        text: isVi
          ? `Đã mở "${file.name}" trong giao diện chỉnh sửa.`
          : `Opened "${file.name}" in the visual editor.`,
      });
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Upload failed.' });
    } finally {
      setBusyMode('idle');
    }
  };

  const handleCreateBlank = () => {
    setFeedback(null);
    const blank = createBlankDocument(format, lang, posterAspectRatio);
    onAddDocument(blank);
  };

  const handleExport = async () => {
    if (!activeDoc) return;
    try {
      await exportOfficeDocument(activeDoc);
    } catch (err) {
      setFeedback({ kind: 'error', text: err instanceof Error ? err.message : 'Export failed.' });
    }
  };

  const pptxDesignPresets = isVi
    ? [
        'Tối giản sang trọng kiểu Apple Keynote nền trắng điểm nhấn xanh cobalt',
        'Công nghệ tương lai nền tối sâu kèm điểm nhấn xanh cyan sắc nét',
        'Biên tập tạp chí giấy ngà chữ serif ấm áp, tinh tế',
        'Thiên nhiên sinh thái nền xanh lá thảo mộc dịu mắt hiện đại',
      ]
    : [
        'Apple Keynote minimalist white background with sharp cobalt blue accents',
        'Bold dark futuristic tech look with electric cyan accents and clean geometry',
        'Warm editorial ivory magazine style with serif headings and terracotta accents',
        'Fresh botanical green & cream aesthetic with clean modern layout',
      ];

  const posterDesignPresets = isVi
    ? [
        'Tạp chí nghệ thuật nền tối tương phản mạnh, ánh sáng điện ảnh',
        'Sự kiện âm nhạc hiện đại điểm nhấn xanh điện tử nổi bật',
        'Quán cà phê & ẩm thực tông đất nung ấm áp thanh lịch',
        'Đồ họa Thụy Sĩ tối giản nền trắng chữ đậm hiện đại',
      ]
    : [
        'Cinematic dark editorial magazine aesthetic with dramatic studio lighting',
        'Vibrant modern music & tech event look with electric cyan accents',
        'Warm artisanal terracotta cafe & lifestyle photography style',
        'Bold Swiss graphic poster with crisp typography and clean framing',
      ];

  const samplePrompts =
    format === 'pptx'
      ? isVi
        ? [
            'Thiết kế 7 slide về Năng lượng Tái tạo 2026 kèm hình ảnh minh họa, số liệu KPI & lộ trình',
            'Pitch deck khởi nghiệp ứng dụng học tập AI kèm ảnh trực quan & so sánh lợi thế',
            'Create a 7-slide Ocean-themed deck about Deep Sea Exploration with vivid visuals',
          ]
        : [
            '7-slide startup pitch deck for an AI Study App with visuals, KPIs & roadmap',
            'Botanical-themed presentation on Climate Tech & Renewable Energy 2026 with images',
            'Thiết kế 7 slide về Kiến trúc & Di sản Việt Nam kèm ảnh minh họa phong cách biên tập',
          ]
      : format === 'poster'
      ? isVi
        ? [
            'Poster Lễ hội Âm nhạc Mùa hè 2026 tại TP.HCM — Thứ Bảy 20/12 lúc 19:00, vé vào cửa miễn phí',
            'Poster Khai trương Quán Cà phê Rang Xay Thủ công — Giảm 30% tuần đầu tiên',
            'Tech Innovation & AI Hackathon 2026 event poster — Register free before Dec 25',
          ]
        : [
            'Summer Indie Music Night 2026 poster — Saturday Dec 20, 7 PM, Rooftop Stage, Free Entry',
            'Artisanal Matcha & Specialty Coffee Grand Opening poster — 30% off opening weekend',
            'Poster Ngày hội Khoa học & AI Trường học 2026 — Khám phá Robot & Sáng tạo',
          ]
      : format === 'docx'
      ? isVi
        ? [
            'Viết báo cáo kế hoạch Marketing Quý 4 có khung tóm tắt & bảng tiến độ',
            'Tài liệu ôn tập Sinh học tế bào có bảng so sánh & ghi chú quan trọng',
            'Write an Executive Project Proposal for a Smart Campus App with timeline table',
          ]
        : [
            'Executive Project Proposal for a Smart Campus App with milestone table',
            'Academic Study Guide on Modern AI Architectures with comparison table',
            'Viết báo cáo phân tích thị trường cà phê Việt Nam 2026 có bảng số liệu',
          ]
      : isVi
      ? [
          'Bảng quản lý chi tiêu sinh viên tháng 12 có công thức SUM & thẻ KPI',
          'Bảng theo dõi doanh số bán hàng Q4 có công thức doanh thu & biểu đồ',
          'SaaS Q4 Sales Revenue Tracker in USD with commission formulas & KPIs',
        ]
      : [
          'Monthly Personal Budget Tracker in USD with =SUM, =AVERAGE & live chart',
          'Q4 E-Commerce Sales Dashboard with unit revenue formulas & KPIs',
          'Bảng quản lý chi tiêu gia đình tháng 12 bằng VND có công thức tự tính',
        ];

  return (
    <div id="office-section" className="section-stack">
      <div className="page-header-row">
        <div>
          <h1>{copy.officeHeader}</h1>
          <p className="page-header-sub">
            {project.title} — {copy.officeSubtitle}
          </p>
        </div>

        <div className="quota-pills">
          <span className="pill-badge">
            {copy.genRemaining}: <strong>{gensLeft}/{DAILY_GENERATION_LIMIT}</strong>
          </span>
          <span className="pill-badge">
            {copy.editRemaining}: <strong>{editsLeft}/{DAILY_EDIT_LIMIT}</strong>
          </span>
          <span className="pill-badge">{copy.manualUnlimited}</span>
        </div>
      </div>

      <AiStatusBar status={aiStatus} lang={lang} onRecheck={onRecheckAi} />

      {feedback && (
        <div id="office-feedback-banner" className={`alert-banner ${feedback.kind}`} role="status">
          {feedback.text}
        </div>
      )}

      {/* Generate / Upload / New Blank Command Panel */}
      <section className="glass-panel office-command-card" aria-label="Create or upload Office file">
        <div className="format-tabs" role="radiogroup" aria-label="File type">
          <button
            id="office-format-pptx"
            type="button"
            className={`format-chip ${format === 'pptx' ? 'active' : ''}`}
            onClick={() => setFormat('pptx')}
          >
            <Presentation size={15} />
            <span>PowerPoint (.pptx)</span>
          </button>
          <button
            id="office-format-poster"
            type="button"
            className={`format-chip ${format === 'poster' ? 'active' : ''}`}
            onClick={() => setFormat('poster')}
          >
            <ImageIcon size={15} />
            <span>Poster (9:16 · 1:1 · 16:9)</span>
          </button>
          <button
            id="office-format-docx"
            type="button"
            className={`format-chip ${format === 'docx' ? 'active' : ''}`}
            onClick={() => setFormat('docx')}
          >
            <FileText size={15} />
            <span>Word (.docx)</span>
          </button>
          <button
            id="office-format-xlsx"
            type="button"
            className={`format-chip ${format === 'xlsx' ? 'active' : ''}`}
            onClick={() => setFormat('xlsx')}
          >
            <FileSpreadsheet size={15} />
            <span>Excel (.xlsx)</span>
          </button>
        </div>

        <div className="office-inspiration-row" aria-label="Prompt suggestions">
          {samplePrompts.map((sample, idx) => (
            <button
              key={`insp-${format}-${idx}`}
              id={`office-sample-prompt-${idx}`}
              type="button"
              className="office-insp-chip"
              onClick={() => setPrompt(sample)}
            >
              <Sparkles size={11} />
              <span>{sample}</span>
            </button>
          ))}
        </div>

        <textarea
          id="office-prompt-textarea"
          className="glass-textarea"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder={
            format === 'poster'
              ? isVi
                ? 'Mô tả poster bạn muốn tạo: chủ đề, sự kiện, ngày giờ, địa điểm, lời kêu gọi hành động...'
                : 'Describe your poster: event or topic, headline idea, date/venue details, call to action...'
              : copy.promptPlaceholder
          }
        />

        {/* Custom Design Prompt + Smart Controls for PowerPoint & Poster */}
        {(format === 'pptx' || format === 'poster') && (
          <div className="office-design-panel">
            <div className="office-design-input-row">
              <Palette size={15} style={{ flexShrink: 0, opacity: 0.72 }} />
              <input
                id="office-design-prompt-input"
                type="text"
                className="office-design-input"
                value={designPrompt}
                onChange={(e) => setDesignPrompt(e.target.value)}
                placeholder={
                  format === 'pptx'
                    ? isVi
                      ? 'Phong cách thiết kế riêng (tùy chọn): VD "Nền kem ấm, chữ serif sang trọng, nhấn màu xanh ngọc, bố cục tối giản"...'
                      : 'Custom presentation design prompt (optional): e.g. "Warm ivory palette, serif headlines, forest green accents, minimalist layout"...'
                    : isVi
                    ? 'Phong cách thiết kế Poster (tùy chọn): VD "Ánh sáng neon điện ảnh, chữ đậm căn trái, cảm giác hiện đại"...'
                    : 'Custom poster art direction (optional): e.g. "Cinematic twilight glow, bold modern typography, clean high-contrast layout"...'
                }
              />
              {designPrompt && (
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: 26, height: 26 }}
                  onClick={() => setDesignPrompt('')}
                  aria-label="Clear design prompt"
                >
                  <X size={12} />
                </button>
              )}
            </div>

            <div className="office-design-presets">
              {(format === 'pptx' ? pptxDesignPresets : posterDesignPresets).map((preset, idx) => (
                <button
                  key={`dp-${format}-${idx}`}
                  id={`office-design-preset-${idx}`}
                  type="button"
                  className={`office-preset-pill ${designPrompt === preset ? 'active' : ''}`}
                  onClick={() => setDesignPrompt(preset)}
                >
                  {preset}
                </button>
              ))}
            </div>

            <div className="office-options-bar">
              {format === 'pptx' ? (
                <>
                  <label className="office-opt-group">
                    <span>{isVi ? 'Số slide:' : 'Slides:'}</span>
                    <select
                      id="office-slide-count-select"
                      className="ribbon-select"
                      value={slideCount}
                      onChange={(e) => setSlideCount(Number(e.target.value))}
                    >
                      <option value={5}>5</option>
                      <option value={6}>6</option>
                      <option value={7}>7 ({isVi ? 'Khuyên dùng' : 'Recommended'})</option>
                      <option value={8}>8</option>
                      <option value={10}>10</option>
                    </select>
                  </label>

                  <button
                    id="office-include-images-toggle"
                    type="button"
                    role="switch"
                    aria-checked={includeImages}
                    className={`office-toggle-chip ${includeImages ? 'active' : ''}`}
                    onClick={() => setIncludeImages((v) => !v)}
                  >
                    <ImagePlus size={14} />
                    <span>
                      {isVi
                        ? `AI tự tạo & chèn ảnh vào slide: ${includeImages ? 'BẬT' : 'TẮT'}`
                        : `AI Auto-Insert Images on Slides: ${includeImages ? 'ON' : 'OFF'}`}
                    </span>
                  </button>
                </>
              ) : (
                <div className="office-opt-group">
                  <span>{isVi ? 'Kích thước Poster:' : 'Poster Ratio:'}</span>
                  <div className="poster-ratio-pills" role="radiogroup" aria-label="Initial poster ratio">
                    {(['9:16', '1:1', '16:9'] as PosterAspectRatio[]).map((r) => (
                      <button
                        key={`gen-ratio-${r}`}
                        id={`office-poster-ratio-${r.replace(':', 'x')}`}
                        type="button"
                        className={`poster-ratio-pill ${posterAspectRatio === r ? 'active' : ''}`}
                        onClick={() => setPosterAspectRatio(r)}
                      >
                        {r === '9:16'
                          ? isVi
                            ? '9:16 Dọc'
                            : '9:16 Vertical'
                          : r === '1:1'
                          ? isVi
                            ? '1:1 Vuông'
                            : '1:1 Square'
                          : isVi
                          ? '16:9 Ngang'
                          : '16:9 Wide'}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        <div className="prompt-action-row">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <input
              ref={uploadInputRef}
              id="office-upload-file-input"
              type="file"
              accept=".pptx,.docx,.xlsx,.xls,.csv"
              onChange={handleUpload}
              style={{ display: 'none' }}
            />
            {format !== 'poster' && (
              <button
                id="office-upload-btn"
                type="button"
                className="btn"
                onClick={() => uploadInputRef.current?.click()}
                disabled={busyMode !== 'idle'}
              >
                <Upload size={15} />
                <span>{copy.uploadFileBtn} (.pptx / .docx / .xlsx)</span>
              </button>
            )}

            <button
              id="office-blank-btn"
              type="button"
              className="btn"
              onClick={handleCreateBlank}
              disabled={busyMode !== 'idle'}
            >
              <FilePlus2 size={15} />
              <span>
                {format === 'poster'
                  ? isVi
                    ? `Tạo Poster mẫu (${posterAspectRatio})`
                    : `Blank Poster (${posterAspectRatio})`
                  : copy.blankDocBtn}
              </span>
            </button>
          </div>

          <button
            id="office-generate-btn"
            type="button"
            className="btn btn-primary"
            onClick={handleGenerate}
            disabled={busyMode !== 'idle' || !prompt.trim()}
          >
            {busyMode === 'generate' ? (
              <Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} />
            ) : (
              <Sparkles size={15} />
            )}
            <span>
              {format === 'poster'
                ? isVi
                  ? 'Tạo Poster bằng AI'
                  : 'Create Poster with AI'
                : copy.generateBtn}
            </span>
          </button>
        </div>
      </section>

      {/* Open Documents Strip */}
      {project.documents.length > 0 && (
        <div className="doc-tabs-strip" role="tablist" aria-label="Project Office files">
          {project.documents.map((d) => (
            <div key={d.id} className={`doc-tab-pill ${activeDoc?.id === d.id ? 'active' : ''}`}>
              <button
                id={`office-doc-tab-${d.id}`}
                type="button"
                style={{
                  border: 'none',
                  background: 'transparent',
                  padding: 0,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontWeight: 'inherit',
                }}
                onClick={() => onSelectDocument(d.id)}
              >
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', opacity: 0.75 }}>
                  {d.format === 'poster' ? `poster ${d.poster?.aspectRatio || '9:16'}` : `.${d.format}`}
                </span>
                <span>{d.title}</span>
              </button>
              <button
                id={`office-doc-close-${d.id}`}
                type="button"
                className="doc-tab-remove"
                onClick={() => onRemoveDocument(d.id)}
                aria-label={`Remove ${d.title}`}
              >
                <X size={13} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* AI Edit Bar + Separate Visual GUI Editor */}
      {activeDoc ? (
        <>
          <div className="glass-panel ai-edit-strip">
            <input
              id="office-ai-edit-input"
              type="text"
              className="glass-input"
              value={aiEditPrompt}
              onChange={(e) => setAiEditPrompt(e.target.value)}
              placeholder={
                activeDoc.format === 'poster'
                  ? isVi
                    ? 'Yêu cầu AI chỉnh sửa poster này (VD: "Đổi sang phong cách neon và tạo ảnh nền bãi biển hoàng hôn")...'
                    : 'Ask AI to redesign this poster (e.g. "Switch to vibrant neon look and generate a sunset beach backdrop")...'
                  : copy.aiEditPlaceholder
              }
              onKeyDown={(e) => {
                if (e.key === 'Enter' && aiEditPrompt.trim() && busyMode === 'idle') {
                  void handleAiEdit();
                }
              }}
            />
            <button
              id="office-ai-edit-btn"
              type="button"
              className="btn btn-primary"
              onClick={handleAiEdit}
              disabled={busyMode !== 'idle' || !aiEditPrompt.trim()}
            >
              {busyMode === 'edit' ? (
                <Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} />
              ) : (
                <Wand2 size={15} />
              )}
              <span>{copy.applyAiEditBtn}</span>
            </button>
          </div>

          {activeDoc.format === 'pptx' && (
            <SlidesGuiEditor doc={activeDoc} lang={lang} onChange={onUpdateDocument} onExport={handleExport} />
          )}
          {activeDoc.format === 'poster' && (
            <PosterGuiEditor doc={activeDoc} lang={lang} onChange={onUpdateDocument} />
          )}
          {activeDoc.format === 'docx' && (
            <WordGuiEditor doc={activeDoc} lang={lang} onChange={onUpdateDocument} onExport={handleExport} />
          )}
          {activeDoc.format === 'xlsx' && (
            <SheetGuiEditor doc={activeDoc} lang={lang} onChange={onUpdateDocument} onExport={handleExport} />
          )}
        </>
      ) : (
        <div className="glass-panel" style={{ padding: '36px 20px', textAlign: 'center', color: 'var(--text-muted)' }}>
          {copy.noDocYet}
        </div>
      )}
    </div>
  );
}

import { useRef, useState, type ChangeEvent } from 'react';
import {
  FilePlus2,
  FileSpreadsheet,
  FileText,
  Loader2,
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
  type StudioProject,
} from '../types/app';
import { AiStatusBar } from './AiStatusBar';
import { SheetGuiEditor } from './editors/SheetGuiEditor';
import { SlidesGuiEditor } from './editors/SlidesGuiEditor';
import { WordGuiEditor } from './editors/WordGuiEditor';

interface OfficeSectionProps {
  project: StudioProject;
  lang: Language;
  quota: DailyQuota;
  aiStatus: AiEngineStatus;
  onRecheckAi: () => void;
  onGenerateWithAi: (format: OfficeFormat, prompt: string) => Promise<void>;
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
  const [format, setFormat] = useState<OfficeFormat>('pptx');
  const [prompt, setPrompt] = useState('');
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
      await onGenerateWithAi(format, prompt.trim());
      setPrompt('');
      setFeedback({
        kind: 'success',
        text: lang === 'vi' ? 'Đã tạo tài liệu mới trong trình chỉnh sửa bên dưới.' : 'Generated new file in the visual editor below.',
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
        text: lang === 'vi' ? 'AI đã cập nhật tài liệu của bạn.' : 'AI updated your document.',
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
        text:
          lang === 'vi'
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
    const blank = createBlankDocument(format, lang);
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
          {(format === 'pptx'
            ? lang === 'vi'
              ? [
                  'Thiết kế 6 slide về Năng lượng Tái tạo 2026 kèm số liệu KPI & lộ trình',
                  'Pitch deck khởi nghiệp ứng dụng học tập AI phong cách hiện đại',
                  'Create a 6-slide Ocean-themed deck about Deep Sea Exploration',
                ]
              : [
                  '6-slide startup pitch deck for an AI Study App with KPIs & roadmap',
                  'Botanical-themed deck on Climate Tech & Renewable Energy 2026',
                  'Thiết kế 6 slide về Lịch sử Nghệ thuật Việt Nam phong cách biên tập',
                ]
            : format === 'docx'
            ? lang === 'vi'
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
            : lang === 'vi'
            ? [
                'Bảng quản lý chi tiêu sinh viên tháng 12 có công thức SUM & thẻ KPI',
                'Bảng theo dõi doanh số bán hàng Q4 có công thức doanh thu & biểu đồ',
                'SaaS Q4 Sales Revenue Tracker in USD with commission formulas & KPIs',
              ]
            : [
                'Monthly Personal Budget Tracker in USD with =SUM, =AVERAGE & live chart',
                'Q4 E-Commerce Sales Dashboard with unit revenue formulas & KPIs',
                'Bảng quản lý chi tiêu gia đình tháng 12 bằng VND có công thức tự tính',
              ]
          ).map((sample, idx) => (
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
          placeholder={copy.promptPlaceholder}
        />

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

            <button
              id="office-blank-btn"
              type="button"
              className="btn"
              onClick={handleCreateBlank}
              disabled={busyMode !== 'idle'}
            >
              <FilePlus2 size={15} />
              <span>{copy.blankDocBtn}</span>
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
            <span>{copy.generateBtn}</span>
          </button>
        </div>
      </section>

      {/* Open Documents Strip */}
      {project.documents.length > 0 && (
        <div className="doc-tabs-strip" role="tablist" aria-label="Project Office files">
          {project.documents.map((d) => (
            <div
              key={d.id}
              className={`doc-tab-pill ${activeDoc?.id === d.id ? 'active' : ''}`}
            >
              <button
                id={`office-doc-tab-${d.id}`}
                type="button"
                style={{ border: 'none', background: 'transparent', padding: 0, display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 'inherit' }}
                onClick={() => onSelectDocument(d.id)}
              >
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', opacity: 0.75 }}>
                  .{d.format}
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
              placeholder={copy.aiEditPlaceholder}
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

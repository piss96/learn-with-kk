import { useRef, useState, type ChangeEvent } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  ImagePlus,
  Lightbulb,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';
import { t } from '../i18n/strings';
import type { AiEngineStatus, HomeworkEntry, Language, StudioProject } from '../types/app';
import { AiStatusBar } from './AiStatusBar';

interface HomeworkSectionProps {
  project: StudioProject;
  lang: Language;
  aiStatus: AiEngineStatus;
  onRecheckAi: () => void;
  onSolveHomework: (question: string, imageDataUrl?: string, imageName?: string) => Promise<HomeworkEntry>;
  onDeleteHomeworkEntry: (entryId: string) => void;
}

async function readCompressedHomeworkImage(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const maxDim = 960;
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.84);
}

function renderFormattedProse(text: string) {
  const cleaned = text
    .replace(/\$\$([^$]+)\$\$/g, '$1')
    .replace(/\$([^$\n]+)\$/g, '$1');
  const lines = cleaned.split(/\r?\n/);

  return lines.map((line, lineIdx) => {
    const trimmed = line.replace(/^#{1,3}\s+/, '');
    const tokens = trimmed.split(/(\*\*[^*]+\*\*)/g);
    return (
      <span key={`line-${lineIdx}`}>
        {tokens.map((tok, tokIdx) =>
          tok.startsWith('**') && tok.endsWith('**') && tok.length > 4 ? (
            <strong key={`tok-${tokIdx}`}>{tok.slice(2, -2)}</strong>
          ) : (
            <span key={`tok-${tokIdx}`}>{tok}</span>
          )
        )}
        {lineIdx < lines.length - 1 && '\n'}
      </span>
    );
  });
}

export function HomeworkSection({
  project,
  lang,
  aiStatus,
  onRecheckAi,
  onSolveHomework,
  onDeleteHomeworkEntry,
}: HomeworkSectionProps) {
  const copy = t(lang);
  const [question, setQuestion] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState<string | undefined>(undefined);
  const [imageName, setImageName] = useState<string | undefined>(undefined);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [solving, setSolving] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeEntry =
    project.homework.find((h) => h.id === selectedId) || project.homework[0] || null;

  const handleImagePick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    try {
      const dataUrl = await readCompressedHomeworkImage(file);
      setImageDataUrl(dataUrl);
      setImageName(file.name);
    } catch {
      setError(lang === 'vi' ? 'Không thể đọc tệp hình ảnh này.' : 'Could not read that image file.');
    }
  };

  const handleSolve = async () => {
    if (!question.trim() && !imageDataUrl) return;
    setError('');
    setSolving(true);
    try {
      const created = await onSolveHomework(question.trim(), imageDataUrl, imageName);
      setSelectedId(created.id);
      setQuestion('');
      setImageDataUrl(undefined);
      setImageName(undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Homework solving failed.');
    } finally {
      setSolving(false);
    }
  };

  const copyAnswer = async () => {
    if (!activeEntry) return;
    try {
      await navigator.clipboard.writeText(`${activeEntry.answer}\n\n${activeEntry.whyAndHow}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore clipboard restrictions
    }
  };

  return (
    <div id="homework-section" className="section-stack">
      <div className="page-header-row">
        <div>
          <h1>{copy.homeworkHeader}</h1>
          <p className="page-header-sub">
            {project.title} — {copy.homeworkSubtitle}
          </p>
        </div>
        <span className="pill-badge">
          {copy.savedSolves}: <strong>{project.homework.length}</strong>
        </span>
      </div>

      <AiStatusBar status={aiStatus} lang={lang} onRecheck={onRecheckAi} />

      {error && (
        <div id="homework-error-banner" className="alert-banner error" role="alert">
          {error}
        </div>
      )}

      {/* Input Card (Text description + Homework Picture upload) */}
      <section className="glass-panel homework-input-card" aria-label="Homework input">
        <textarea
          id="homework-question-textarea"
          className="glass-textarea"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={copy.homeworkPlaceholder}
        />

        <div className="photo-dropzone">
          <input
            ref={fileInputRef}
            id="homework-photo-file-input"
            type="file"
            accept="image/*"
            onChange={handleImagePick}
            style={{ display: 'none' }}
          />

          {imageDataUrl ? (
            <div className="photo-preview-wrap">
              <img src={imageDataUrl} alt="Homework preview" className="photo-preview-img" />
              <div>
                <div style={{ fontSize: '0.86rem', fontWeight: 600 }}>{imageName || 'homework.jpg'}</div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  {lang === 'vi' ? 'Sẵn sàng gửi lên AI đám mây phân tích' : 'Ready for fast cloud vision AI'}
                </div>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div className="feature-icon-box" style={{ width: 38, height: 38 }}>
                <ImagePlus size={18} />
              </div>
              <div>
                <div style={{ fontSize: '0.88rem', fontWeight: 600 }}>{copy.uploadPhotoLabel}</div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{copy.uploadPhotoHint}</div>
              </div>
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              id="homework-upload-photo-btn"
              type="button"
              className="btn btn-sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={solving}
            >
              {copy.uploadPhotoLabel}
            </button>
            {imageDataUrl && (
              <button
                id="homework-remove-photo-btn"
                type="button"
                className="icon-btn"
                style={{ width: 32, height: 32 }}
                onClick={() => {
                  setImageDataUrl(undefined);
                  setImageName(undefined);
                }}
                aria-label="Remove homework picture"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button
            id="homework-solve-btn"
            type="button"
            className="btn btn-primary"
            onClick={handleSolve}
            disabled={solving || (!question.trim() && !imageDataUrl)}
          >
            {solving ? (
              <Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} />
            ) : (
              <Sparkles size={15} />
            )}
            <span>{copy.solveBtn}</span>
          </button>
        </div>
      </section>

      {/* Saved Homework Entry Selector inside current project */}
      {project.homework.length > 0 && (
        <div className="homework-saved-strip" role="tablist" aria-label="Solved homework entries">
          {project.homework.map((entry, idx) => (
            <div
              key={entry.id}
              className={`doc-tab-pill ${activeEntry?.id === entry.id ? 'active' : ''}`}
            >
              <button
                id={`homework-entry-tab-${entry.id}`}
                type="button"
                style={{ border: 'none', background: 'transparent', padding: 0, fontWeight: 'inherit' }}
                onClick={() => setSelectedId(entry.id)}
              >
                #{project.homework.length - idx} · {(entry.question || entry.imageName || 'Photo').slice(0, 28)}
              </button>
              <button
                id={`homework-entry-del-${entry.id}`}
                type="button"
                className="doc-tab-remove"
                onClick={() => onDeleteHomeworkEntry(entry.id)}
                aria-label="Delete homework entry"
              >
                <X size={13} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Structured Two-Box Output: Answer Box + Why & How Box Directly Below */}
      {activeEntry ? (
        <div id="homework-result-stack" className="homework-result-stack">
          <section id="homework-answer-box" className="glass-panel-strong homework-answer-box" aria-label={copy.answerBoxTitle}>
            <div className="box-label-row">
              <span className="box-label-pill">
                <CheckCircle2 size={16} />
                <span>{copy.answerBoxTitle}</span>
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                  {activeEntry.modelLabel}
                </span>
                <button
                  id="homework-copy-btn"
                  type="button"
                  className="btn btn-sm"
                  onClick={copyAnswer}
                >
                  {copied ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>

            {activeEntry.imageDataUrl && (
              <img
                src={activeEntry.imageDataUrl}
                alt="Uploaded homework"
                style={{
                  maxHeight: 200,
                  maxWidth: '100%',
                  objectFit: 'contain',
                  borderRadius: 12,
                  alignSelf: 'flex-start',
                  border: '1px solid var(--glass-border)',
                }}
              />
            )}

            <div className="homework-prose">{renderFormattedProse(activeEntry.answer)}</div>
          </section>

          <section id="homework-why-how-box" className="glass-panel homework-why-box" aria-label={copy.whyHowBoxTitle}>
            <div className="box-label-row">
              <span className="box-label-pill">
                <Lightbulb size={16} />
                <span>{copy.whyHowBoxTitle}</span>
              </span>
            </div>
            <div className="homework-prose">{renderFormattedProse(activeEntry.whyAndHow)}</div>
          </section>
        </div>
      ) : (
        <div className="homework-result-stack">
          <section id="homework-answer-placeholder" className="glass-panel homework-answer-box">
            <span className="box-label-pill">
              <CheckCircle2 size={16} />
              <span>{copy.answerBoxTitle}</span>
            </span>
            <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>{copy.homeworkEmpty}</div>
          </section>

          <section id="homework-why-how-placeholder" className="glass-panel homework-why-box">
            <span className="box-label-pill">
              <Lightbulb size={16} />
              <span>{copy.whyHowBoxTitle}</span>
            </span>
            <div style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
              {lang === 'vi'
                ? 'Khung này sẽ giải thích chi tiết tại sao đáp án đúng và từng bước cách làm.'
                : 'This dedicated box below the answer explains step by step why the answer is right and how to reach it.'}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  Compass,
  Copy,
  Gamepad2,
  Loader2,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { t } from '../i18n/strings';
import type { AiEngineStatus, Language, LessonEntry, LessonFocus, StudioProject } from '../types/app';
import { renderFormattedProse } from '../utils/formatProse';
import { AiStatusBar } from './AiStatusBar';

interface LessonSectionProps {
  project: StudioProject;
  lang: Language;
  aiStatus: AiEngineStatus;
  onRecheckAi: () => void;
  onAskLesson: (topic: string, question: string, focus: LessonFocus) => Promise<LessonEntry>;
  onDeleteLesson: (lessonId: string) => void;
  onPracticeTopicInFun: (topic: string) => void;
}

export function LessonSection({
  project,
  lang,
  aiStatus,
  onRecheckAi,
  onAskLesson,
  onDeleteLesson,
  onPracticeTopicInFun,
}: LessonSectionProps) {
  const copy = t(lang);
  const [topic, setTopic] = useState('');
  const [question, setQuestion] = useState('');
  const [focus, setFocus] = useState<LessonFocus>('complete');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const lessons = project.lessons || [];
  const activeEntry = lessons.find((l) => l.id === selectedId) || lessons[0] || null;

  const focusOptions: Array<{ id: LessonFocus; label: string }> = [
    { id: 'complete', label: copy.lessonFocusComplete },
    { id: 'explain', label: copy.lessonFocusExplain },
    { id: 'how_to', label: copy.lessonFocusHowTo },
    { id: 'improve', label: copy.lessonFocusImprove },
  ];

  const handleSubmit = async () => {
    if (!topic.trim() && !question.trim()) return;
    setError('');
    setBusy(true);
    try {
      const effectiveTopic = topic.trim() || question.trim().slice(0, 48);
      const created = await onAskLesson(effectiveTopic, question.trim(), focus);
      setSelectedId(created.id);
      setTopic('');
      setQuestion('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lesson request failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async () => {
    if (!activeEntry) return;
    try {
      await navigator.clipboard.writeText(
        `${activeEntry.topic}\n\n${copy.lessonBoxAnswer}:\n${activeEntry.answer}\n\n${copy.lessonBoxHow}:\n${activeEntry.howToDo}\n\n${copy.lessonBoxImprove}:\n${activeEntry.howToImprove}`
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore clipboard restrictions
    }
  };

  return (
    <div id="lesson-section" className="section-stack">
      <div className="page-header-row">
        <div>
          <h1>{copy.lessonHeader}</h1>
          <p className="page-header-sub">
            {project.title} — {copy.lessonSubtitle}
          </p>
        </div>
        <span className="pill-badge">
          {copy.lessonSavedCount}: <strong>{lessons.length}</strong>
        </span>
      </div>

      <AiStatusBar status={aiStatus} lang={lang} onRecheck={onRecheckAi} />

      {error && (
        <div id="lesson-error-banner" className="alert-banner error" role="alert">
          {error}
        </div>
      )}

      <section className="glass-panel office-command-card" aria-label="Lesson topic input">
        <input
          id="lesson-topic-input"
          type="text"
          className="glass-input"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder={copy.lessonTopicPlaceholder}
        />

        <div className="format-tabs" role="radiogroup" aria-label="Lesson focus">
          {focusOptions.map((opt) => (
            <button
              key={opt.id}
              id={`lesson-focus-${opt.id}`}
              type="button"
              className={`format-chip ${focus === opt.id ? 'active' : ''}`}
              onClick={() => setFocus(opt.id)}
            >
              <span>{opt.label}</span>
            </button>
          ))}
        </div>

        <textarea
          id="lesson-question-textarea"
          className="glass-textarea"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={copy.lessonQuestionPlaceholder}
        />

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button
            id="lesson-ask-btn"
            type="button"
            className="btn btn-primary"
            onClick={handleSubmit}
            disabled={busy || (!topic.trim() && !question.trim())}
          >
            {busy ? (
              <Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} />
            ) : (
              <Sparkles size={15} />
            )}
            <span>{copy.lessonAskBtn}</span>
          </button>
        </div>
      </section>

      {lessons.length > 0 && (
        <div className="homework-saved-strip" role="tablist" aria-label="Saved lessons">
          {lessons.map((entry, idx) => (
            <div key={entry.id} className={`doc-tab-pill ${activeEntry?.id === entry.id ? 'active' : ''}`}>
              <button
                id={`lesson-entry-tab-${entry.id}`}
                type="button"
                style={{ border: 'none', background: 'transparent', padding: 0, fontWeight: 'inherit' }}
                onClick={() => setSelectedId(entry.id)}
              >
                #{lessons.length - idx} · {entry.topic.slice(0, 30)}
              </button>
              <button
                id={`lesson-entry-del-${entry.id}`}
                type="button"
                className="doc-tab-remove"
                onClick={() => onDeleteLesson(entry.id)}
                aria-label={`Delete lesson ${entry.topic}`}
              >
                <X size={13} />
              </button>
            </div>
          ))}
        </div>
      )}

      {activeEntry ? (
        <div id="lesson-result-stack" className="homework-result-stack">
          {/* Box 1: Answer & Explanation */}
          <section id="lesson-answer-box" className="glass-panel-strong homework-answer-box" aria-label={copy.lessonBoxAnswer}>
            <div className="box-label-row">
              <span className="box-label-pill">
                <BookOpen size={16} />
                <span>{copy.lessonBoxAnswer} — {activeEntry.topic}</span>
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                  {activeEntry.modelLabel}
                </span>
                <button
                  id="lesson-copy-btn"
                  type="button"
                  className="btn btn-sm"
                  onClick={handleCopy}
                >
                  {copied ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  id="lesson-practice-fun-btn"
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => onPracticeTopicInFun(activeEntry.topic)}
                >
                  <Gamepad2 size={13} />
                  <span>{copy.lessonPracticeInFun}</span>
                  <ArrowRight size={13} />
                </button>
              </div>
            </div>
            <div className="homework-prose">{renderFormattedProse(activeEntry.answer)}</div>
          </section>

          {/* Box 2: How to Do It */}
          <section id="lesson-how-box" className="glass-panel homework-why-box" aria-label={copy.lessonBoxHow}>
            <div className="box-label-row">
              <span className="box-label-pill">
                <Compass size={16} />
                <span>{copy.lessonBoxHow}</span>
              </span>
            </div>
            <div className="homework-prose">{renderFormattedProse(activeEntry.howToDo)}</div>
          </section>

          {/* Box 3: What to Do to Improve */}
          <section id="lesson-improve-box" className="glass-panel homework-why-box" aria-label={copy.lessonBoxImprove}>
            <div className="box-label-row">
              <span className="box-label-pill">
                <TrendingUp size={16} />
                <span>{copy.lessonBoxImprove}</span>
              </span>
            </div>
            <div className="homework-prose">{renderFormattedProse(activeEntry.howToImprove)}</div>
          </section>
        </div>
      ) : (
        <div className="homework-result-stack">
          <section id="lesson-placeholder-answer" className="glass-panel homework-answer-box">
            <span className="box-label-pill">
              <BookOpen size={16} />
              <span>{copy.lessonBoxAnswer}</span>
            </span>
            <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>{copy.lessonEmpty}</div>
          </section>
          <div className="cards-grid-2">
            <section className="glass-panel homework-why-box">
              <span className="box-label-pill">
                <Compass size={16} />
                <span>{copy.lessonBoxHow}</span>
              </span>
              <div style={{ color: 'var(--text-muted)', fontSize: '0.86rem' }}>
                {lang === 'vi'
                  ? 'Các bước thực hành cụ thể sẽ xuất hiện ở đây.'
                  : 'Step-by-step instructions and worked examples appear here.'}
              </div>
            </section>
            <section className="glass-panel homework-why-box">
              <span className="box-label-pill">
                <TrendingUp size={16} />
                <span>{copy.lessonBoxImprove}</span>
              </span>
              <div style={{ color: 'var(--text-muted)', fontSize: '0.86rem' }}>
                {lang === 'vi'
                  ? 'Các mẹo, lỗi hay gặp và bài luyện tập nâng cao sẽ xuất hiện ở đây.'
                  : 'Actionable tips, common pitfalls, and practice drills appear here.'}
              </div>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}

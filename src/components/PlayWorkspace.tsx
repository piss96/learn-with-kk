import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Gamepad2,
  Headphones,
  Link2,
  ListChecks,
  PenLine,
  Play,
  RotateCcw,
  ToggleLeft,
  Trophy,
  Volume2,
  XCircle,
} from 'lucide-react';
import { t } from '../i18n/translations';
import { generateProjectQuizzes, gradeWrittenAnswer } from '../services/localAiService';
import type { Language, LearningProject, QuizQuestion, QuizQuestionType, QuizSessionResult } from '../types/app';
import { MiniGamesArcade } from './MiniGamesArcade';

interface PlayWorkspaceProps {
  lang: Language;
  project: LearningProject;
  onUpdateProject: (updated: LearningProject) => void;
}

export const PlayWorkspace: React.FC<PlayWorkspaceProps> = ({
  lang,
  project,
  onUpdateProject,
}) => {
  const [subMode, setSubMode] = useState<'quizzes' | 'games'>('quizzes');

  // Quiz Configurator State
  const [quizCount, setQuizCount] = useState<number>(6);
  const [selectedTypes, setSelectedTypes] = useState<QuizQuestionType[]>([
    'abcd',
    'listening',
    'writing',
    'true_false',
    'matching',
  ]);

  // Active Quiz Session State
  const [questions, setQuestions] = useState<QuizQuestion[] | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string>('');
  const [writtenAnswer, setWrittenAnswer] = useState<string>('');
  const [selectedLeftMatch, setSelectedLeftMatch] = useState<string | null>(null);
  const [matchedMap, setMatchedMap] = useState<Record<string, string>>({});
  const [checkedState, setCheckedState] = useState<{ answered: boolean; correct: boolean } | null>(null);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  const toggleType = (qt: QuizQuestionType) => {
    setSelectedTypes((prev) => {
      if (prev.includes(qt)) {
        return prev.length > 1 ? prev.filter((item) => item !== qt) : prev;
      }
      return [...prev, qt];
    });
  };

  const startSession = () => {
    const safeCount = Math.min(25, Math.max(1, quizCount));
    const generated = generateProjectQuizzes({
      project,
      count: safeCount,
      types: selectedTypes,
      lang,
    });
    setQuestions(generated);
    setCurrentIndex(0);
    setSelectedOption('');
    setWrittenAnswer('');
    setSelectedLeftMatch(null);
    setMatchedMap({});
    setCheckedState(null);
    setScore(0);
    setFinished(false);
  };

  const currentQuestion = questions ? questions[currentIndex] : null;

  const shuffledRightMatches = useMemo(() => {
    if (!currentQuestion?.matchingPairs) return [];
    const arr = currentQuestion.matchingPairs.map((p) => p.right);
    return [...arr].sort((a, b) => a.localeCompare(b));
  }, [currentQuestion]);

  const speakListeningAudio = (rate = 1.0) => {
    if (!currentQuestion?.audioText || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(currentQuestion.audioText);
    utter.lang = lang === 'vi' ? 'vi-VN' : 'en-US';
    utter.rate = rate;
    window.speechSynthesis.speak(utter);
  };

  const handleCheckAnswer = () => {
    if (!currentQuestion || checkedState?.answered) return;
    let isCorrect = false;

    if (
      currentQuestion.type === 'abcd' ||
      currentQuestion.type === 'listening' ||
      currentQuestion.type === 'true_false'
    ) {
      if (!selectedOption) return;
      isCorrect = selectedOption === currentQuestion.correctAnswer;
    } else if (currentQuestion.type === 'writing') {
      if (!writtenAnswer.trim()) return;
      isCorrect = gradeWrittenAnswer(writtenAnswer, currentQuestion).passed;
    } else if (currentQuestion.type === 'matching') {
      const pairs = currentQuestion.matchingPairs || [];
      if (Object.keys(matchedMap).length < pairs.length) return;
      isCorrect = pairs.every((p) => matchedMap[p.left] === p.right);
    }

    if (isCorrect) setScore((s) => s + 1);
    setCheckedState({ answered: true, correct: isCorrect });
  };

  const handleNext = () => {
    if (!questions) return;
    if (currentIndex + 1 >= questions.length) {
      setFinished(true);
      const record: QuizSessionResult = {
        id: `qres_${crypto.randomUUID().slice(0, 8)}`,
        score,
        total: questions.length,
        types: selectedTypes,
        completedAt: Date.now(),
      };
      onUpdateProject({
        ...project,
        quizHistory: [record, ...project.quizHistory],
        updatedAt: Date.now(),
      });
    } else {
      setCurrentIndex((i) => i + 1);
      setSelectedOption('');
      setWrittenAnswer('');
      setSelectedLeftMatch(null);
      setMatchedMap({});
      setCheckedState(null);
    }
  };

  const varietyOptions: Array<{ id: QuizQuestionType; label: string; icon: React.ReactNode }> = [
    { id: 'abcd', label: t(lang, 'typeAbcd'), icon: <ListChecks size={16} /> },
    { id: 'listening', label: t(lang, 'typeListening'), icon: <Headphones size={16} /> },
    { id: 'writing', label: t(lang, 'typeWriting'), icon: <PenLine size={16} /> },
    { id: 'true_false', label: t(lang, 'typeTrueFalse'), icon: <ToggleLeft size={16} /> },
    { id: 'matching', label: t(lang, 'typeMatching'), icon: <Link2 size={16} /> },
  ];

  return (
    <div className="section-container" id="play-workspace-container">
      {/* Sub-mode Toggle: Quizzes vs Mini-Games */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div className="flow-segmented">
          <button
            type="button"
            id="btn-play-submode-quizzes"
            className={`flow-segment-btn ${subMode === 'quizzes' ? 'active' : ''}`}
            onClick={() => setSubMode('quizzes')}
          >
            <ListChecks size={15} />
            <span>{t(lang, 'playModeQuizzes')}</span>
          </button>
          <button
            type="button"
            id="btn-play-submode-games"
            className={`flow-segment-btn ${subMode === 'games' ? 'active' : ''}`}
            onClick={() => setSubMode('games')}
          >
            <Gamepad2 size={15} />
            <span>{t(lang, 'playModeGames')}</span>
          </button>
        </div>

        <span className="chip">
          {project.memory.length} {t(lang, 'itemsCount')} · {project.quizHistory.length} {t(lang, 'quizzesCount')}
        </span>
      </div>

      {subMode === 'games' ? (
        <MiniGamesArcade lang={lang} project={project} />
      ) : !questions ? (
        /* Quiz Session Configurator */
        <section className="studio-panel" style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div>
            <h1 style={{ fontSize: 22 }}>{t(lang, 'quizSetupTitle')}</h1>
            <p style={{ color: 'var(--ink-secondary)', marginTop: 4, fontSize: 14 }}>
              {t(lang, 'quizSetupSub')}
            </p>
          </div>

          {/* Choose How Many Quizzes to Answer */}
          <div className="field-group" style={{ gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label className="field-label" htmlFor="input-quiz-count-slider" style={{ fontSize: 14 }}>
                {t(lang, 'quizCountLabel')}
              </label>
              <span className="chip chip-accent" style={{ fontSize: 14, fontWeight: 700 }}>
                {quizCount} {lang === 'vi' ? 'câu hỏi' : 'questions'}
              </span>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {[3, 5, 8, 10, 15, 20, 25].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  id={`btn-quiz-count-${preset}`}
                  className={`topic-choice ${quizCount === preset ? 'selected' : ''}`}
                  onClick={() => setQuizCount(preset)}
                >
                  {preset}
                </button>
              ))}
            </div>

            <input
              id="input-quiz-count-slider"
              type="range"
              min={1}
              max={25}
              value={quizCount}
              onChange={(e) => setQuizCount(Number(e.target.value))}
              style={{ width: '100%', accentColor: 'var(--accent-primary)' }}
            />
          </div>

          {/* Choose Quiz Varieties */}
          <div className="field-group" style={{ gap: 10 }}>
            <span className="field-label" style={{ fontSize: 14 }}>
              {t(lang, 'quizTypesLabel')}
            </span>
            <div className="quiz-types-grid">
              {varietyOptions.map((opt) => {
                const active = selectedTypes.includes(opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    id={`toggle-quiz-type-${opt.id}`}
                    className={`quiz-type-toggle ${active ? 'selected' : ''}`}
                    onClick={() => toggleType(opt.id)}
                  >
                    <span style={{ color: active ? 'var(--accent-primary)' : 'var(--ink-tertiary)' }}>
                      {opt.icon}
                    </span>
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button
              type="button"
              id="btn-start-quiz-session"
              className="btn btn-primary"
              style={{ padding: '12px 24px', fontSize: 14.5 }}
              onClick={startSession}
            >
              <Play size={16} />
              <span>{t(lang, 'startQuizBtn')}</span>
            </button>
          </div>
        </section>
      ) : finished ? (
        /* Quiz Results Summary */
        <section
          className="studio-panel"
          id="quiz-results-panel"
          style={{ textAlign: 'center', padding: '40px 24px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}
        >
          <Trophy size={42} style={{ color: 'var(--accent-warm)' }} />
          <h2 style={{ fontSize: 26 }}>{t(lang, 'quizCompleteTitle')}</h2>
          <p style={{ fontSize: 18, color: 'var(--ink-secondary)' }}>
            {t(lang, 'scoreLabel')}:{' '}
            <strong style={{ color: 'var(--accent-primary)', fontSize: 24 }}>
              {score} / {questions.length}
            </strong>{' '}
            ({Math.round((score / questions.length) * 100)}%)
          </p>
          <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
            <button
              type="button"
              id="btn-new-quiz-config"
              className="btn btn-secondary"
              onClick={() => setQuestions(null)}
            >
              {lang === 'vi' ? 'Đổi cấu hình Quiz' : 'Customize Quiz'}
            </button>
            <button type="button" id="btn-replay-quiz" className="btn btn-primary" onClick={startSession}>
              <RotateCcw size={15} />
              <span>{t(lang, 'playAgainBtn')}</span>
            </button>
          </div>
        </section>
      ) : (
        /* Active Quiz Question Card */
        currentQuestion && (
          <section className="studio-panel" id="active-quiz-card" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="chip chip-warm">{currentQuestion.type.toUpperCase()}</span>
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-secondary)' }}>
                {t(lang, 'questionProgress')} {currentIndex + 1} / {questions.length}
              </span>
            </div>

            <div className="progress-track">
              <div
                className="progress-fill"
                style={{ width: `${((currentIndex + 1) / questions.length) * 100}%` }}
              />
            </div>

            <h2 style={{ fontSize: 19, whiteSpace: 'pre-wrap', lineHeight: 1.45 }}>
              {currentQuestion.prompt}
            </h2>

            {/* Listening Audio Controls */}
            {currentQuestion.type === 'listening' && (
              <div
                style={{
                  padding: '16px 18px',
                  borderRadius: 16,
                  background: 'var(--bg-elevated)',
                  border: '1px solid var(--border-subtle)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  flexWrap: 'wrap',
                }}
              >
                <button
                  type="button"
                  id="btn-play-listening-audio"
                  className="btn btn-primary"
                  onClick={() => speakListeningAudio(1.0)}
                >
                  <Volume2 size={16} />
                  <span>{t(lang, 'playAudioPrompt')}</span>
                </button>
                <button
                  type="button"
                  id="btn-play-listening-slow"
                  className="btn btn-secondary"
                  onClick={() => speakListeningAudio(0.75)}
                >
                  <span>{t(lang, 'playSlowAudio')}</span>
                </button>
              </div>
            )}

            {/* ABCD / Listening / True-False Options */}
            {(currentQuestion.type === 'abcd' ||
              currentQuestion.type === 'listening' ||
              currentQuestion.type === 'true_false') &&
              currentQuestion.options && (
                <div className="quiz-options-list">
                  {currentQuestion.options.map((opt, idx) => {
                    const letter = String.fromCharCode(65 + idx);
                    const isSelected = selectedOption === opt;
                    const showCorrect = checkedState?.answered && opt === currentQuestion.correctAnswer;
                    const showWrong =
                      checkedState?.answered && isSelected && opt !== currentQuestion.correctAnswer;

                    return (
                      <button
                        key={idx}
                        type="button"
                        id={`quiz-option-${idx}`}
                        disabled={Boolean(checkedState?.answered)}
                        className={`quiz-option-btn ${
                          showCorrect ? 'correct' : showWrong ? 'wrong' : isSelected ? 'selected' : ''
                        }`}
                        onClick={() => setSelectedOption(opt)}
                      >
                        <span
                          className="chip"
                          style={{
                            minWidth: 28,
                            justifyContent: 'center',
                            fontWeight: 700,
                          }}
                        >
                          {letter}
                        </span>
                        <span>{opt}</span>
                      </button>
                    );
                  })}
                </div>
              )}

            {/* Writing / Short Answer Input */}
            {currentQuestion.type === 'writing' && (
              <textarea
                id="input-quiz-writing"
                className="input-textarea"
                placeholder={t(lang, 'writingPlaceholder')}
                value={writtenAnswer}
                disabled={Boolean(checkedState?.answered)}
                onChange={(e) => setWrittenAnswer(e.target.value)}
              />
            )}

            {/* Matching Pairs UI */}
            {currentQuestion.type === 'matching' && currentQuestion.matchingPairs && (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {currentQuestion.matchingPairs.map((pair, idx) => {
                    const active = selectedLeftMatch === pair.left;
                    const paired = Boolean(matchedMap[pair.left]);
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={Boolean(checkedState?.answered)}
                        className={`quiz-option-btn ${active ? 'selected' : paired ? 'correct' : ''}`}
                        onClick={() => setSelectedLeftMatch(pair.left)}
                      >
                        <strong>{pair.left}</strong>
                      </button>
                    );
                  })}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {shuffledRightMatches.map((rightText, idx) => {
                    const linkedLeft = Object.entries(matchedMap).find(([, r]) => r === rightText)?.[0];
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={Boolean(checkedState?.answered)}
                        className={`quiz-option-btn ${linkedLeft ? 'selected' : ''}`}
                        onClick={() => {
                          if (!selectedLeftMatch) return;
                          setMatchedMap((prev) => ({ ...prev, [selectedLeftMatch]: rightText }));
                          setSelectedLeftMatch(null);
                        }}
                      >
                        <span style={{ fontSize: 13 }}>
                          {linkedLeft ? `[${linkedLeft}] → ` : ''}
                          {rightText}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Explanation Feedback */}
            {checkedState?.answered && (
              <div
                className={`alert-banner ${checkedState.correct ? 'alert-info' : 'alert-error'}`}
                style={{ display: 'flex', flexDirection: 'column', gap: 6 }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                  {checkedState.correct ? <CheckCircle2 size={17} /> : <XCircle size={17} />}
                  <span>
                    {checkedState.correct ? t(lang, 'correctLabel') : t(lang, 'incorrectLabel')}
                  </span>
                </div>
                <p style={{ whiteSpace: 'pre-wrap' }}>{currentQuestion.explanation}</p>
              </div>
            )}

            {/* Bottom Actions */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setQuestions(null)}
              >
                {t(lang, 'cancelBtn')}
              </button>

              {!checkedState?.answered ? (
                <button
                  type="button"
                  id="btn-check-quiz-answer"
                  className="btn btn-primary"
                  onClick={handleCheckAnswer}
                >
                  {t(lang, 'checkAnswerBtn')}
                </button>
              ) : (
                <button
                  type="button"
                  id="btn-next-quiz-question"
                  className="btn btn-primary"
                  onClick={handleNext}
                >
                  {currentIndex + 1 >= questions.length
                    ? t(lang, 'finishQuizBtn')
                    : t(lang, 'nextQuestionBtn')}
                </button>
              )}
            </div>
          </section>
        )
      )}
    </div>
  );
};

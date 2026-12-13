import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Dices,
  Gamepad2,
  Grid2x2,
  HelpCircle,
  Lightbulb,
  Loader2,
  Puzzle,
  RotateCcw,
  Sparkles,
  Type,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { t } from '../i18n/strings';
import type {
  AiEngineStatus,
  FunGameKind,
  FunGamePack,
  Language,
  StudioProject,
} from '../types/app';
import { AiStatusBar } from './AiStatusBar';
import { JigsawPuzzleGame } from './games/JigsawPuzzleGame';

interface FunSectionProps {
  project: StudioProject;
  lang: Language;
  aiStatus: AiEngineStatus;
  topicDraft: string;
  onChangeTopicDraft: (value: string) => void;
  onRecheckAi: () => void;
  onGenerateFunPack: (topic: string) => Promise<FunGamePack>;
  onDeleteFunPack: (packId: string) => void;
}

const ALL_GAMES: FunGameKind[] = ['jigsaw', 'abcd', 'memory', 'true_false', 'scramble'];

function pickRandomGame(exclude?: FunGameKind, pack?: FunGamePack | null): FunGameKind {
  const available = ALL_GAMES.filter((g) => {
    if (!pack) return true;
    if (g === 'abcd') return pack.abcd.length > 0;
    if (g === 'memory') return pack.memory.length >= 2;
    if (g === 'true_false') return pack.trueFalse.length > 0;
    if (g === 'scramble') return pack.scramble.length > 0;
    return true;
  });
  const pool = available.filter((g) => g !== exclude);
  const list = pool.length > 0 ? pool : available;
  return list[Math.floor(Math.random() * list.length)] || 'jigsaw';
}

/* --------------------------------------------------------------------------
   ABCD Quiz Mini-Game
   -------------------------------------------------------------------------- */
function AbcdQuizGame({ pack, lang }: { pack: FunGamePack; lang: Language }) {
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);

  const questions = pack.abcd;
  const current = questions[index];

  const reset = () => {
    setIndex(0);
    setPicked(null);
    setScore(0);
    setDone(false);
  };

  if (!current) {
    return <div className="alert-banner">{lang === 'vi' ? 'Không có câu hỏi ABCD trong bộ này.' : 'No ABCD questions in this pack.'}</div>;
  }

  const handlePick = (optIdx: number) => {
    if (picked !== null) return;
    setPicked(optIdx);
    if (optIdx === current.correctIndex) {
      setScore((s) => s + 1);
    }
  };

  const handleNext = () => {
    if (index + 1 >= questions.length) {
      setDone(true);
    } else {
      setIndex((i) => i + 1);
      setPicked(null);
    }
  };

  if (done) {
    return (
      <div id="fun-abcd-complete" className="fun-complete-card">
        <CheckCircle2 size={34} />
        <h3>
          {lang === 'vi' ? 'Hoàn thành trắc nghiệm ABCD!' : 'ABCD Quiz Complete!'}
        </h3>
        <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
          {lang === 'vi'
            ? `Điểm của bạn: ${score} / ${questions.length} câu đúng.`
            : `Your score: ${score} / ${questions.length} correct answers.`}
        </p>
        <button id="abcd-restart-btn" type="button" className="btn btn-primary" onClick={reset}>
          <RotateCcw size={14} />
          <span>{lang === 'vi' ? 'Chơi lại' : 'Play Again'}</span>
        </button>
      </div>
    );
  }

  const letters = ['A', 'B', 'C', 'D'];

  return (
    <div id="fun-abcd-game" className="fun-game-stage">
      <div className="fun-game-toolbar">
        <span className="pill-badge">
          {lang === 'vi' ? 'Câu' : 'Question'} <strong>{index + 1}/{questions.length}</strong>
        </span>
        <span className="pill-badge">
          {lang === 'vi' ? 'Điểm' : 'Score'}: <strong>{score}</strong>
        </span>
      </div>

      <h3 className="fun-question-text">{current.question}</h3>

      <div className="abcd-grid">
        {current.options.map((opt, idx) => {
          const isCorrect = idx === current.correctIndex;
          const isPicked = picked === idx;
          let stateClass = '';
          if (picked !== null) {
            if (isCorrect) stateClass = 'correct';
            else if (isPicked) stateClass = 'wrong';
          }
          return (
            <button
              key={`opt-${idx}`}
              id={`abcd-option-${idx}`}
              type="button"
              className={`abcd-option-btn ${stateClass}`}
              onClick={() => handlePick(idx)}
              disabled={picked !== null}
            >
              <span className="abcd-letter">{letters[idx]}</span>
              <span>{opt}</span>
            </button>
          );
        })}
      </div>

      {picked !== null && (
        <div className={`alert-banner ${picked === current.correctIndex ? 'success' : 'error'}`}>
          <div style={{ fontWeight: 700, marginBottom: 4 }}>
            {picked === current.correctIndex
              ? lang === 'vi'
                ? 'Chính xác!'
                : 'Correct!'
              : lang === 'vi'
              ? `Chưa đúng — đáp án là ${letters[current.correctIndex]}`
              : `Not quite — correct answer is ${letters[current.correctIndex]}`}
          </div>
          {current.explanation && <div>{current.explanation}</div>}
          <div style={{ marginTop: 10 }}>
            <button id="abcd-next-btn" type="button" className="btn btn-primary btn-sm" onClick={handleNext}>
              {index + 1 >= questions.length
                ? lang === 'vi'
                  ? 'Xem kết quả'
                  : 'See Score'
                : lang === 'vi'
                ? 'Câu tiếp theo'
                : 'Next Question'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* --------------------------------------------------------------------------
   Memory Match Mini-Game (Term <-> Definition flip cards)
   -------------------------------------------------------------------------- */
interface MemoryCard {
  uid: string;
  pairId: number;
  kind: 'term' | 'def';
  text: string;
}

function buildShuffledCards(pack: FunGamePack): MemoryCard[] {
  const cards: MemoryCard[] = [];
  pack.memory.slice(0, 6).forEach((pair, idx) => {
    cards.push({ uid: `t-${idx}`, pairId: idx, kind: 'term', text: pair.term });
    cards.push({ uid: `d-${idx}`, pairId: idx, kind: 'def', text: pair.definition });
  });
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

function MemoryMatchGame({ pack, lang }: { pack: FunGamePack; lang: Language }) {
  const [cards, setCards] = useState<MemoryCard[]>(() => buildShuffledCards(pack));
  const [flipped, setFlipped] = useState<string[]>([]);
  const [matchedPairs, setMatchedPairs] = useState<number[]>([]);
  const [moves, setMoves] = useState(0);
  const [locked, setLocked] = useState(false);

  const totalPairs = Math.min(6, pack.memory.length);
  const allMatched = matchedPairs.length === totalPairs && totalPairs > 0;

  const reset = () => {
    setCards(buildShuffledCards(pack));
    setFlipped([]);
    setMatchedPairs([]);
    setMoves(0);
    setLocked(false);
  };

  const handleFlip = (card: MemoryCard) => {
    if (locked || flipped.includes(card.uid) || matchedPairs.includes(card.pairId)) return;
    const nextFlipped = [...flipped, card.uid];
    setFlipped(nextFlipped);

    if (nextFlipped.length === 2) {
      setMoves((m) => m + 1);
      const first = cards.find((c) => c.uid === nextFlipped[0]);
      if (first && first.pairId === card.pairId && first.uid !== card.uid) {
        setMatchedPairs((prev) => [...prev, card.pairId]);
        setFlipped([]);
      } else {
        setLocked(true);
        setTimeout(() => {
          setFlipped([]);
          setLocked(false);
        }, 780);
      }
    }
  };

  return (
    <div id="fun-memory-game" className="fun-game-stage">
      <div className="fun-game-toolbar">
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <span className="pill-badge">
            {lang === 'vi' ? 'Đã ghép' : 'Matched'}: <strong>{matchedPairs.length}/{totalPairs}</strong>
          </span>
          <span className="pill-badge">
            {lang === 'vi' ? 'Lượt lật' : 'Moves'}: <strong>{moves}</strong>
          </span>
        </div>
        <button id="memory-reset-btn" type="button" className="btn btn-sm" onClick={reset}>
          <RotateCcw size={14} />
          <span>{lang === 'vi' ? 'Xáo lại' : 'Reset'}</span>
        </button>
      </div>

      {allMatched && (
        <div className="alert-banner success">
          {lang === 'vi'
            ? `Tuyệt vời! Bạn đã ghép đúng tất cả ${totalPairs} cặp trong ${moves} lượt!`
            : `Great memory! Matched all ${totalPairs} term-definition pairs in ${moves} moves.`}
        </div>
      )}

      <div className="memory-grid">
        {cards.map((card, idx) => {
          const isMatched = matchedPairs.includes(card.pairId);
          const isRevealed = isMatched || flipped.includes(card.uid);
          return (
            <button
              key={card.uid}
              id={`memory-card-${idx}`}
              type="button"
              className={`memory-card ${isRevealed ? 'revealed' : ''} ${isMatched ? 'matched' : ''}`}
              onClick={() => handleFlip(card)}
              disabled={isMatched}
            >
              {isRevealed ? (
                <>
                  <span className="memory-tag">
                    {card.kind === 'term'
                      ? lang === 'vi'
                        ? 'Khái niệm'
                        : 'Term'
                      : lang === 'vi'
                      ? 'Định nghĩa'
                      : 'Meaning'}
                  </span>
                  <span className="memory-text">{card.text}</span>
                </>
              ) : (
                <span className="memory-back">?</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* --------------------------------------------------------------------------
   True / False Blitz Mini-Game
   -------------------------------------------------------------------------- */
function TrueFalseGame({ pack, lang }: { pack: FunGamePack; lang: Language }) {
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<boolean | null>(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [done, setDone] = useState(false);

  const items = pack.trueFalse;
  const current = items[index];

  const reset = () => {
    setIndex(0);
    setChoice(null);
    setScore(0);
    setStreak(0);
    setDone(false);
  };

  if (!current) {
    return <div className="alert-banner">{lang === 'vi' ? 'Không có câu hỏi Đúng/Sai.' : 'No True/False statements in this pack.'}</div>;
  }

  const answer = (val: boolean) => {
    if (choice !== null) return;
    setChoice(val);
    if (val === current.isTrue) {
      setScore((s) => s + 1);
      setStreak((st) => st + 1);
    } else {
      setStreak(0);
    }
  };

  const next = () => {
    if (index + 1 >= items.length) setDone(true);
    else {
      setIndex((i) => i + 1);
      setChoice(null);
    }
  };

  if (done) {
    return (
      <div id="fun-tf-complete" className="fun-complete-card">
        <Zap size={32} />
        <h3>{lang === 'vi' ? 'Hoàn thành Đúng / Sai!' : 'True / False Blitz Complete!'}</h3>
        <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
          {lang === 'vi' ? `Kết quả: ${score} / ${items.length} câu đúng.` : `Final Score: ${score} / ${items.length}.`}
        </p>
        <button id="tf-restart-btn" type="button" className="btn btn-primary" onClick={reset}>
          <RotateCcw size={14} />
          <span>{lang === 'vi' ? 'Chơi lại' : 'Play Again'}</span>
        </button>
      </div>
    );
  }

  return (
    <div id="fun-tf-game" className="fun-game-stage">
      <div className="fun-game-toolbar">
        <span className="pill-badge">
          {index + 1} / {items.length}
        </span>
        <div style={{ display: 'flex', gap: 8 }}>
          <span className="pill-badge">
            {lang === 'vi' ? 'Chuỗi đúng' : 'Streak'}: <strong>{streak}</strong>
          </span>
          <span className="pill-badge">
            {lang === 'vi' ? 'Điểm' : 'Score'}: <strong>{score}</strong>
          </span>
        </div>
      </div>

      <div className="glass-panel" style={{ padding: '24px 20px', textAlign: 'center', fontSize: '1.05rem', fontWeight: 600, lineHeight: 1.55 }}>
        “{current.statement}”
      </div>

      <div className="tf-btn-row">
        <button
          id="tf-true-btn"
          type="button"
          className={`btn tf-btn ${choice === true ? (current.isTrue ? 'correct' : 'wrong') : ''}`}
          onClick={() => answer(true)}
          disabled={choice !== null}
        >
          <CheckCircle2 size={18} />
          <span>{lang === 'vi' ? 'ĐÚNG' : 'TRUE'}</span>
        </button>
        <button
          id="tf-false-btn"
          type="button"
          className={`btn tf-btn ${choice === false ? (!current.isTrue ? 'correct' : 'wrong') : ''}`}
          onClick={() => answer(false)}
          disabled={choice !== null}
        >
          <XCircle size={18} />
          <span>{lang === 'vi' ? 'SAI' : 'FALSE'}</span>
        </button>
      </div>

      {choice !== null && (
        <div className={`alert-banner ${choice === current.isTrue ? 'success' : 'error'}`}>
          <div>{current.explanation}</div>
          <div style={{ marginTop: 10 }}>
            <button id="tf-next-btn" type="button" className="btn btn-primary btn-sm" onClick={next}>
              {index + 1 >= items.length
                ? lang === 'vi'
                  ? 'Xem điểm'
                  : 'Finish'
                : lang === 'vi'
                ? 'Tiếp theo'
                : 'Next'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* --------------------------------------------------------------------------
   Word Scramble Mini-Game (Tap letter tiles — mobile & PC friendly)
   -------------------------------------------------------------------------- */
function scrambleLetters(word: string): string[] {
  const letters = Array.from(word);
  for (let i = letters.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [letters[i], letters[j]] = [letters[j], letters[i]];
  }
  if (letters.join('') === word && letters.length >= 2) {
    [letters[0], letters[1]] = [letters[1], letters[0]];
  }
  return letters;
}

function WordScrambleGame({ pack, lang }: { pack: FunGamePack; lang: Language }) {
  const items = pack.scramble;
  const [index, setIndex] = useState(0);
  const [pickedIndices, setPickedIndices] = useState<number[]>([]);
  const [score, setScore] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [done, setDone] = useState(false);

  const current = items[index];
  const letters = useMemo(() => (current ? scrambleLetters(current.word) : []), [current]);

  if (!current) {
    return <div className="alert-banner">{lang === 'vi' ? 'Không có từ ghép chữ trong bộ này.' : 'No scramble words in this pack.'}</div>;
  }

  const builtWord = pickedIndices.map((i) => letters[i]).join('');
  const isCorrect = builtWord === current.word;

  const tapTile = (tileIdx: number) => {
    if (isCorrect || revealed || pickedIndices.includes(tileIdx)) return;
    const next = [...pickedIndices, tileIdx];
    setPickedIndices(next);
    if (next.map((i) => letters[i]).join('') === current.word) {
      setScore((s) => s + 1);
    }
  };

  const nextWord = () => {
    if (index + 1 >= items.length) {
      setDone(true);
    } else {
      setIndex((i) => i + 1);
      setPickedIndices([]);
      setRevealed(false);
    }
  };

  const restart = () => {
    setIndex(0);
    setPickedIndices([]);
    setScore(0);
    setRevealed(false);
    setDone(false);
  };

  if (done) {
    return (
      <div id="fun-scramble-complete" className="fun-complete-card">
        <Type size={32} />
        <h3>{lang === 'vi' ? 'Hoàn thành Ghép chữ!' : 'Word Scramble Complete!'}</h3>
        <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
          {lang === 'vi' ? `Bạn đã giải đúng ${score} / ${items.length} từ khóa.` : `Solved ${score} / ${items.length} keywords.`}
        </p>
        <button id="scramble-restart-btn" type="button" className="btn btn-primary" onClick={restart}>
          <RotateCcw size={14} />
          <span>{lang === 'vi' ? 'Chơi lại' : 'Play Again'}</span>
        </button>
      </div>
    );
  }

  return (
    <div id="fun-scramble-game" className="fun-game-stage">
      <div className="fun-game-toolbar">
        <span className="pill-badge">
          {index + 1} / {items.length}
        </span>
        <span className="pill-badge">
          {lang === 'vi' ? 'Điểm' : 'Score'}: <strong>{score}</strong>
        </span>
      </div>

      <div className="alert-banner" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <Lightbulb size={16} style={{ flexShrink: 0 }} />
        <span>{current.hint}</span>
      </div>

      <div className="scramble-slots" aria-label="Answer slots">
        {Array.from(current.word).map((_, slotIdx) => {
          const ch = revealed ? Array.from(current.word)[slotIdx] : builtWord[slotIdx] || '';
          return (
            <span key={`slot-${slotIdx}`} className={`scramble-slot ${isCorrect ? 'correct' : ''}`}>
              {ch}
            </span>
          );
        })}
      </div>

      <div className="scramble-tiles">
        {letters.map((ch, idx) => {
          const used = pickedIndices.includes(idx);
          return (
            <button
              key={`tile-${idx}`}
              id={`scramble-letter-${idx}`}
              type="button"
              className={`scramble-tile-btn ${used ? 'used' : ''}`}
              onClick={() => tapTile(idx)}
              disabled={used || isCorrect || revealed}
            >
              {ch}
            </button>
          );
        })}
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
        {!isCorrect && !revealed && (
          <>
            <button
              id="scramble-clear-btn"
              type="button"
              className="btn btn-sm"
              onClick={() => setPickedIndices([])}
              disabled={pickedIndices.length === 0}
            >
              {lang === 'vi' ? 'Xóa chữ' : 'Clear'}
            </button>
            <button
              id="scramble-reveal-btn"
              type="button"
              className="btn btn-sm"
              onClick={() => setRevealed(true)}
            >
              {lang === 'vi' ? 'Hiện đáp án' : 'Reveal Word'}
            </button>
          </>
        )}

        {(isCorrect || revealed) && (
          <button id="scramble-next-btn" type="button" className="btn btn-primary btn-sm" onClick={nextWord}>
            {index + 1 >= items.length
              ? lang === 'vi'
                ? 'Hoàn thành'
                : 'Finish'
              : lang === 'vi'
              ? 'Từ tiếp theo'
              : 'Next Word'}
          </button>
        )}
      </div>
    </div>
  );
}

/* --------------------------------------------------------------------------
   Main FunSection Container
   -------------------------------------------------------------------------- */
export function FunSection({
  project,
  lang,
  aiStatus,
  topicDraft,
  onChangeTopicDraft,
  onRecheckAi,
  onGenerateFunPack,
  onDeleteFunPack,
}: FunSectionProps) {
  const copy = t(lang);
  const [selectedPackId, setSelectedPackId] = useState<string | null>(null);
  const [activeGame, setActiveGame] = useState<FunGameKind>('jigsaw');
  const [gameSeed, setGameSeed] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const packs = project.funPacks || [];
  const activePack = packs.find((p) => p.id === selectedPackId) || packs[0] || null;

  const launchTopic = async (pickRandom: boolean) => {
    if (!topicDraft.trim()) return;
    setError('');
    setBusy(true);
    try {
      const created = await onGenerateFunPack(topicDraft.trim());
      setSelectedPackId(created.id);
      onChangeTopicDraft('');
      setActiveGame(pickRandom ? pickRandomGame(undefined, created) : 'jigsaw');
      setGameSeed((s) => s + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to build fun games.');
    } finally {
      setBusy(false);
    }
  };

  const switchToRandomGame = () => {
    if (!activePack) return;
    setActiveGame((prev) => pickRandomGame(prev, activePack));
    setGameSeed((s) => s + 1);
  };

  const gameTabs: Array<{ id: FunGameKind; label: string; icon: typeof Puzzle }> = [
    { id: 'jigsaw', label: copy.funGameJigsaw, icon: Puzzle },
    { id: 'abcd', label: copy.funGameAbcd, icon: HelpCircle },
    { id: 'memory', label: copy.funGameMemory, icon: Grid2x2 },
    { id: 'true_false', label: copy.funGameTrueFalse, icon: Zap },
    { id: 'scramble', label: copy.funGameScramble, icon: Type },
  ];

  return (
    <div id="fun-section" className="section-stack">
      <div className="page-header-row">
        <div>
          <h1>{copy.funHeader}</h1>
          <p className="page-header-sub">
            {project.title} — {copy.funSubtitle}
          </p>
        </div>
        <span className="pill-badge">
          {copy.funSavedPacks}: <strong>{packs.length}</strong>
        </span>
      </div>

      <AiStatusBar status={aiStatus} lang={lang} onRecheck={onRecheckAi} />

      {error && (
        <div id="fun-error-banner" className="alert-banner error" role="alert">
          {error}
        </div>
      )}

      {/* Topic Box + Random Game Launch */}
      <section className="glass-panel office-command-card" aria-label="Fun topic input">
        <input
          id="fun-topic-input"
          type="text"
          className="glass-input"
          value={topicDraft}
          onChange={(e) => onChangeTopicDraft(e.target.value)}
          placeholder={copy.funTopicPlaceholder}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && topicDraft.trim() && !busy) {
              void launchTopic(true);
            }
          }}
        />

        <div className="prompt-action-row">
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            {lang === 'vi'
              ? 'Gồm 5 trò chơi tự tạo: Ghép hình Jigsaw · Trắc nghiệm ABCD · Lật thẻ · Đúng/Sai · Ghép chữ'
              : 'Generates 5 games at once: Jigsaw Puzzle · ABCD Quiz · Memory Match · True/False · Word Scramble'}
          </span>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button
              id="fun-generate-random-btn"
              type="button"
              className="btn btn-primary"
              onClick={() => void launchTopic(true)}
              disabled={busy || !topicDraft.trim()}
            >
              {busy ? (
                <Loader2 size={15} style={{ animation: 'spin 1s linear infinite' }} />
              ) : (
                <Dices size={15} />
              )}
              <span>{copy.funGenerateRandomBtn}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Saved Topic Packs Strip */}
      {packs.length > 0 && (
        <div className="homework-saved-strip" role="tablist" aria-label="Saved Fun topic packs">
          {packs.map((pack) => (
            <div key={pack.id} className={`doc-tab-pill ${activePack?.id === pack.id ? 'active' : ''}`}>
              <button
                id={`fun-pack-tab-${pack.id}`}
                type="button"
                style={{ border: 'none', background: 'transparent', padding: 0, fontWeight: 'inherit', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                onClick={() => {
                  setSelectedPackId(pack.id);
                  setGameSeed((s) => s + 1);
                }}
              >
                <Gamepad2 size={13} />
                <span>{pack.topic}</span>
              </button>
              <button
                id={`fun-pack-del-${pack.id}`}
                type="button"
                className="doc-tab-remove"
                onClick={() => onDeleteFunPack(pack.id)}
                aria-label={`Remove topic ${pack.topic}`}
              >
                <X size={13} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Active Interactive Game Arcade */}
      {activePack ? (
        <section id="fun-arcade-board" className="glass-panel-strong fun-arcade-card">
          <div className="fun-arcade-head">
            <div>
              <h2 style={{ margin: 0, fontFamily: 'var(--font-display)', fontSize: '1.2rem' }}>
                {activePack.topic}
              </h2>
              <p style={{ margin: '3px 0 0', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                {activePack.subtitle}
              </p>
            </div>
            <button
              id="fun-random-switch-btn"
              type="button"
              className="btn btn-primary btn-sm"
              onClick={switchToRandomGame}
            >
              <Dices size={14} />
              <span>{copy.funRandomSwitchBtn}</span>
            </button>
          </div>

          <div className="format-tabs" role="tablist" aria-label="Choose mini-game">
            {gameTabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  id={`fun-tab-${tab.id}`}
                  type="button"
                  className={`format-chip ${activeGame === tab.id ? 'active' : ''}`}
                  onClick={() => {
                    setActiveGame(tab.id);
                    setGameSeed((s) => s + 1);
                  }}
                >
                  <Icon size={14} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div key={`${activePack.id}-${activeGame}-${gameSeed}`}>
            {activeGame === 'jigsaw' && <JigsawPuzzleGame pack={activePack} lang={lang} />}
            {activeGame === 'abcd' && <AbcdQuizGame pack={activePack} lang={lang} />}
            {activeGame === 'memory' && <MemoryMatchGame pack={activePack} lang={lang} />}
            {activeGame === 'true_false' && <TrueFalseGame pack={activePack} lang={lang} />}
            {activeGame === 'scramble' && <WordScrambleGame pack={activePack} lang={lang} />}
          </div>
        </section>
      ) : (
        <div className="glass-panel" style={{ padding: '40px 22px', textAlign: 'center', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
          <Sparkles size={22} />
          <span>{copy.funEmpty}</span>
        </div>
      )}
    </div>
  );
}

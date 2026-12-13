import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Grid2X2, RotateCcw, Shuffle, Sparkles, Target, Trophy } from 'lucide-react';
import { t } from '../i18n/translations';
import { getEffectiveStudyPool } from '../services/localAiService';
import type { Language, LearningProject } from '../types/app';

interface MiniGamesArcadeProps {
  lang: Language;
  project: LearningProject;
}

type ActiveGameId = 'flip' | 'catcher' | 'scramble';

interface FlipCard {
  uid: string;
  pairId: string;
  kind: 'term' | 'def';
  text: string;
}

function shuffleArr<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export const MiniGamesArcade: React.FC<MiniGamesArcadeProps> = ({ lang, project }) => {
  const [activeGame, setActiveGame] = useState<ActiveGameId>('flip');
  const pool = useMemo(() => getEffectiveStudyPool(project, lang), [project, lang]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div className="games-tabs">
        <button
          type="button"
          id="btn-game-flip"
          className={`game-select-card ${activeGame === 'flip' ? 'active' : ''}`}
          onClick={() => setActiveGame('flip')}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
            <Grid2X2 size={16} style={{ color: 'var(--accent-primary)' }} />
            <span>{t(lang, 'gameFlipTitle')}</span>
          </div>
          <span style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>{t(lang, 'gameFlipDesc')}</span>
        </button>

        <button
          type="button"
          id="btn-game-catcher"
          className={`game-select-card ${activeGame === 'catcher' ? 'active' : ''}`}
          onClick={() => setActiveGame('catcher')}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
            <Target size={16} style={{ color: 'var(--accent-warm)' }} />
            <span>{t(lang, 'gameCatcherTitle')}</span>
          </div>
          <span style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>{t(lang, 'gameCatcherDesc')}</span>
        </button>

        <button
          type="button"
          id="btn-game-scramble"
          className={`game-select-card ${activeGame === 'scramble' ? 'active' : ''}`}
          onClick={() => setActiveGame('scramble')}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
            <Shuffle size={16} style={{ color: 'var(--accent-sage)' }} />
            <span>{t(lang, 'gameScrambleTitle')}</span>
          </div>
          <span style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>{t(lang, 'gameScrambleDesc')}</span>
        </button>
      </div>

      {activeGame === 'flip' && <MemoryFlipGame lang={lang} pool={pool} />}
      {activeGame === 'catcher' && <KnowledgeCatcherGame lang={lang} pool={pool} />}
      {activeGame === 'scramble' && <ConceptScrambleGame lang={lang} pool={pool} />}
    </div>
  );
};

/* --------------------------------------------------------------------------
   Mini-Game 1: Memory Flip Card Match
   -------------------------------------------------------------------------- */

const MemoryFlipGame: React.FC<{
  lang: Language;
  pool: ReturnType<typeof getEffectiveStudyPool>;
}> = ({ lang, pool }) => {
  const buildDeck = () => {
    const selected = shuffleArr(pool).slice(0, 6);
    const cards: FlipCard[] = selected.flatMap((m, idx) => [
      { uid: `t_${idx}`, pairId: `p_${idx}`, kind: 'term', text: m.term },
      {
        uid: `d_${idx}`,
        pairId: `p_${idx}`,
        kind: 'def',
        text: m.definition.length > 88 ? m.definition.slice(0, 86) + '…' : m.definition,
      },
    ]);
    return shuffleArr(cards);
  };

  const [cards, setCards] = useState<FlipCard[]>(() => buildDeck());
  const [flipped, setFlipped] = useState<string[]>([]);
  const [matchedPairs, setMatchedPairs] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);

  const reset = () => {
    setCards(buildDeck());
    setFlipped([]);
    setMatchedPairs([]);
    setMoves(0);
  };

  const handleFlip = (card: FlipCard) => {
    if (flipped.length >= 2 || flipped.includes(card.uid) || matchedPairs.includes(card.pairId)) return;
    const next = [...flipped, card.uid];
    setFlipped(next);

    if (next.length === 2) {
      setMoves((m) => m + 1);
      const first = cards.find((c) => c.uid === next[0]);
      const second = cards.find((c) => c.uid === next[1]);
      if (first && second && first.pairId === second.pairId) {
        setMatchedPairs((prev) => [...prev, first.pairId]);
        setFlipped([]);
      } else {
        setTimeout(() => setFlipped([]), 850);
      }
    }
  };

  const totalPairs = Math.floor(cards.length / 2);
  const won = matchedPairs.length === totalPairs && totalPairs > 0;

  return (
    <div className="studio-panel" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <span className="chip chip-accent">
            {t(lang, 'movesLabel')}: <strong>{moves}</strong>
          </span>
          <span className="chip chip-sage">
            {matchedPairs.length} / {totalPairs} {lang === 'vi' ? 'cặp' : 'pairs'}
          </span>
        </div>
        <button type="button" className="btn btn-secondary" onClick={reset}>
          <RotateCcw size={14} />
          <span>{t(lang, 'restartGameBtn')}</span>
        </button>
      </div>

      {won && (
        <div className="alert-banner alert-info" style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 600 }}>
          <Trophy size={18} />
          <span>
            {lang === 'vi'
              ? `Xuất sắc! Bạn đã ghép đúng toàn bộ ${totalPairs} cặp kiến thức chỉ sau ${moves} lượt!`
              : `Brilliant! You matched all ${totalPairs} concept pairs in ${moves} moves!`}
          </span>
        </div>
      )}

      <div className="flip-cards-grid">
        {cards.map((card, idx) => {
          const isMatched = matchedPairs.includes(card.pairId);
          const isRevealed = isMatched || flipped.includes(card.uid);
          return (
            <button
              key={card.uid}
              type="button"
              id={`flip-tile-${idx}`}
              className={`flip-tile ${isMatched ? 'matched' : isRevealed ? 'revealed' : ''}`}
              onClick={() => handleFlip(card)}
            >
              {isRevealed ? (
                <span>{card.text}</span>
              ) : (
                <span style={{ fontSize: 18, color: 'var(--ink-tertiary)', fontWeight: 700 }}>?</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

/* --------------------------------------------------------------------------
   Mini-Game 2: Knowledge Orbit Catcher (Interactive Arcade Canvas)
   -------------------------------------------------------------------------- */

const KnowledgeCatcherGame: React.FC<{
  lang: Language;
  pool: ReturnType<typeof getEffectiveStudyPool>;
}> = ({ lang, pool }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [targetIdx, setTargetIdx] = useState(0);
  const paddleXRef = useRef(0.5); // 0..1 normalized

  const targetItem = pool[targetIdx % pool.length];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') paddleXRef.current = Math.max(0.12, paddleXRef.current - 0.08);
      if (e.key === 'ArrowRight') paddleXRef.current = Math.min(0.88, paddleXRef.current + 0.08);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    if (lives <= 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    interface Orb {
      x: number;
      y: number;
      vy: number;
      label: string;
      isCorrect: boolean;
    }

    const spawnWave = (): Orb[] => {
      const distractors = shuffleArr(pool.filter((p) => p.term !== targetItem.term)).slice(0, 2);
      const choices = shuffleArr([
        { label: targetItem.term, isCorrect: true },
        ...distractors.map((d) => ({ label: d.term, isCorrect: false })),
      ]);
      return choices.map((c, idx) => ({
        x: ((idx + 0.5) / choices.length) * canvas.width,
        y: -35 - idx * 55,
        vy: 1.35 + Math.random() * 0.45,
        label: c.label,
        isCorrect: c.isCorrect,
      }));
    };

    let orbs = spawnWave();

    const loop = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Subtle starfield studio dots
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      for (let i = 0; i < 16; i++) {
        ctx.beginPath();
        ctx.arc((i * 97) % w, (i * 53) % h, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw Collector Paddle
      const pw = 175;
      const ph = 16;
      const px = paddleXRef.current * w - pw / 2;
      const py = h - 34;

      ctx.fillStyle = '#D9F05B';
      ctx.beginPath();
      ctx.roundRect(px, py, pw, ph, 8);
      ctx.fill();

      // Update & Draw Falling Concept Orbs
      for (let i = orbs.length - 1; i >= 0; i--) {
        const orb = orbs[i];
        orb.y += orb.vy;

        const boxW = 190;
        const boxH = 38;
        ctx.fillStyle = '#1E222A';
        ctx.beginPath();
        ctx.roundRect(orb.x - boxW / 2, orb.y - boxH / 2, boxW, boxH, 19);
        ctx.fill();
        ctx.strokeStyle = 'rgba(217, 240, 91, 0.38)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = '#F5F3EC';
        ctx.font = '600 12.5px "Be Vietnam Pro", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(orb.label.slice(0, 22), orb.x, orb.y + 4);
        ctx.textAlign = 'left';

        // Collision with collector paddle
        const hitPaddle =
          orb.y + boxH / 2 >= py &&
          orb.y - boxH / 2 <= py + ph &&
          Math.abs(orb.x - paddleXRef.current * w) < pw / 2 + 55;

        if (hitPaddle) {
          if (orb.isCorrect) {
            setScore((s) => s + 100);
            setTargetIdx((idx) => idx + 1);
            return;
          } else {
            setLives((l) => Math.max(0, l - 1));
            orbs.splice(i, 1);
          }
        } else if (orb.y > h + 30) {
          if (orb.isCorrect) {
            setLives((l) => Math.max(0, l - 1));
            orbs = spawnWave();
            break;
          } else {
            orbs.splice(i, 1);
          }
        }
      }

      if (orbs.length === 0) {
        orbs = spawnWave();
      }

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [targetItem, pool, lives]);

  return (
    <div className="studio-panel" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', gap: 10 }}>
          <span className="chip chip-accent">
            {t(lang, 'scoreLabel')}: <strong>{score}</strong>
          </span>
          <span className="chip chip-warm">
            {lang === 'vi' ? 'Mạng' : 'Lives'}: {'♥ '.repeat(lives) || '0'}
          </span>
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => {
            setScore(0);
            setLives(3);
            setTargetIdx((i) => i + 1);
          }}
        >
          <RotateCcw size={14} />
          <span>{t(lang, 'restartGameBtn')}</span>
        </button>
      </div>

      <div
        style={{
          padding: '12px 16px',
          borderRadius: 14,
          background: 'var(--bg-elevated)',
          border: '1px solid var(--border-subtle)',
          fontSize: 13.5,
        }}
      >
        <strong style={{ color: 'var(--accent-warm)' }}>
          {lang === 'vi' ? 'Gợi ý cần bắt: ' : 'Catch the concept matching: '}
        </strong>
        <span>{targetItem.definition}</span>
      </div>

      {lives <= 0 ? (
        <div style={{ padding: 32, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
          <h3>{lang === 'vi' ? 'Kết thúc lượt chơi!' : 'Round Over!'}</h3>
          <p style={{ color: 'var(--ink-secondary)' }}>
            {t(lang, 'scoreLabel')}: <strong>{score}</strong>
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setScore(0);
              setLives(3);
              setTargetIdx((i) => i + 1);
            }}
          >
            {t(lang, 'restartGameBtn')}
          </button>
        </div>
      ) : (
        <canvas
          ref={canvasRef}
          width={760}
          height={320}
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            paddleXRef.current = Math.min(0.88, Math.max(0.12, (e.clientX - rect.left) / rect.width));
          }}
          onTouchMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const touch = e.touches[0];
            if (touch) {
              paddleXRef.current = Math.min(0.88, Math.max(0.12, (touch.clientX - rect.left) / rect.width));
            }
          }}
          style={{
            width: '100%',
            height: 300,
            borderRadius: 16,
            background: '#111419',
            border: '1px solid var(--border-subtle)',
            cursor: 'ew-resize',
          }}
        />
      )}
    </div>
  );
};

/* --------------------------------------------------------------------------
   Mini-Game 3: 60-Second Concept Unscramble Sprint
   -------------------------------------------------------------------------- */

const ConceptScrambleGame: React.FC<{
  lang: Language;
  pool: ReturnType<typeof getEffectiveStudyPool>;
}> = ({ lang, pool }) => {
  const [idx, setIdx] = useState(0);
  const [guess, setGuess] = useState('');
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(60);
  const [feedback, setFeedback] = useState<string | null>(null);

  const current = pool[idx % pool.length];
  // Extract primary clean keyword from term (before parentheses)
  const targetWord = useMemo(() => {
    return current.term.split('(')[0].trim();
  }, [current]);

  const scrambled = useMemo(() => {
    return targetWord
      .split(' ')
      .map((word) => shuffleArr(word.split('')).join(''))
      .join('   ');
  }, [targetWord]);

  useEffect(() => {
    if (timeLeft <= 0) return;
    const timer = setInterval(() => setTimeLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(timer);
  }, [timeLeft]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (timeLeft <= 0) return;
    if (guess.trim().toLowerCase() === targetWord.toLowerCase()) {
      setScore((s) => s + 150);
      setGuess('');
      setFeedback(lang === 'vi' ? 'Chính xác! +150 điểm' : 'Spot on! +150 pts');
      setIdx((i) => i + 1);
    } else {
      setFeedback(
        lang === 'vi'
          ? `Gợi ý chữ cái đầu: "${targetWord.slice(0, 2)}..."`
          : `Hint — starts with: "${targetWord.slice(0, 2)}..."`
      );
    }
  };

  return (
    <div className="studio-panel" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ display: 'flex', gap: 10 }}>
          <span className="chip chip-accent">
            {t(lang, 'scoreLabel')}: <strong>{score}</strong>
          </span>
          <span className="chip chip-warm">
            {t(lang, 'timeLeftLabel')}: <strong>{timeLeft}s</strong>
          </span>
        </div>
        <button
          type="button"
          className="btn btn-secondary"
          onClick={() => {
            setTimeLeft(60);
            setScore(0);
            setGuess('');
            setFeedback(null);
            setIdx((i) => i + 1);
          }}
        >
          <RotateCcw size={14} />
          <span>{t(lang, 'restartGameBtn')}</span>
        </button>
      </div>

      {timeLeft <= 0 ? (
        <div style={{ textAlign: 'center', padding: 24 }}>
          <h3>{lang === 'vi' ? 'Hết giờ!' : 'Time is up!'}</h3>
          <p style={{ color: 'var(--ink-secondary)', marginTop: 6 }}>
            {t(lang, 'scoreLabel')}: <strong>{score}</strong>
          </p>
        </div>
      ) : (
        <>
          <p style={{ fontSize: 14, color: 'var(--ink-secondary)' }}>{current.definition}</p>
          <div
            className="mono"
            style={{
              padding: '18px 20px',
              borderRadius: 16,
              background: 'var(--bg-elevated)',
              fontSize: 22,
              fontWeight: 700,
              letterSpacing: '0.14em',
              textAlign: 'center',
              color: 'var(--accent-primary)',
            }}
          >
            {scrambled.toUpperCase()}
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', gap: 10 }}>
            <input
              id="input-scramble-guess"
              className="input-text"
              placeholder={lang === 'vi' ? 'Nhập từ khóa đã giải mã...' : 'Type the unscrambled concept...'}
              value={guess}
              onChange={(e) => setGuess(e.target.value)}
            />
            <button type="submit" className="btn btn-primary">
              <Sparkles size={15} />
              <span>{t(lang, 'checkAnswerBtn')}</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setGuess('');
                setFeedback(null);
                setIdx((i) => i + 1);
              }}
            >
              {lang === 'vi' ? 'Bỏ qua' : 'Skip'}
            </button>
          </form>

          {feedback && <span style={{ fontSize: 13, color: 'var(--accent-sage)', fontWeight: 600 }}>{feedback}</span>}
        </>
      )}
    </div>
  );
};

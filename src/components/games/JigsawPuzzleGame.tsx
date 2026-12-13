import { useMemo, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, RotateCcw, Shuffle } from 'lucide-react';
import type { FunGamePack, Language } from '../../types/app';

interface JigsawPuzzleGameProps {
  pack: FunGamePack;
  lang: Language;
  onComplete?: () => void;
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
) {
  const words = text.split(/\s+/);
  let line = '';
  let row = 0;
  for (let i = 0; i < words.length; i++) {
    const test = line ? `${line} ${words[i]}` : words[i];
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y + row * lineHeight);
      line = words[i];
      row++;
      if (row >= maxLines) return;
    } else {
      line = test;
    }
  }
  if (line && row < maxLines) {
    ctx.fillText(line, x, y + row * lineHeight);
  }
}

function buildTopicPosterPieces(pack: FunGamePack, gridSize: number): {
  fullDataUrl: string;
  pieceUrls: string[];
} {
  const size = 720;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { fullDataUrl: '', pieceUrls: [] };

  const hue = pack.accentHue % 360;
  const hue2 = (hue + 48) % 360;

  // Rich editorial poster background with distinct geometric quadrants so every jigsaw piece has unique visual cues
  const bgGrad = ctx.createLinearGradient(0, 0, size, size);
  bgGrad.addColorStop(0, `hsl(${hue}, 38%, 16%)`);
  bgGrad.addColorStop(0.55, `hsl(${hue2}, 34%, 13%)`);
  bgGrad.addColorStop(1, `hsl(${(hue + 95) % 360}, 32%, 11%)`);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, size, size);

  // Decorative orbital rings & geometric accents in distinct corners (makes visual matching intuitive!)
  ctx.strokeStyle = `hsla(${hue}, 82%, 70%, 0.28)`;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(size - 90, 95, 130, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = `hsla(${hue2}, 82%, 65%, 0.22)`;
  ctx.beginPath();
  ctx.arc(105, size - 95, 115, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = `hsla(${hue}, 88%, 68%, 0.9)`;
  ctx.fillRect(46, 46, 86, 8);

  // Header
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 42px "Plus Jakarta Sans", "Be Vietnam Pro", sans-serif';
  wrapText(ctx, pack.topic, 46, 108, size - 92, 48, 2);

  ctx.fillStyle = `hsl(${hue}, 85%, 78%)`;
  ctx.font = '600 22px "Be Vietnam Pro", sans-serif';
  wrapText(ctx, pack.subtitle, 46, 206, size - 92, 30, 2);

  // Visual 2x2 fact cards with distinct accent colors so players can read & assemble logically
  const facts = pack.posterFacts.slice(0, 4);
  const cardW = 304;
  const cardH = 186;
  const startX = 46;
  const startY = 274;
  const gap = 20;

  facts.forEach((fact, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = startX + col * (cardW + gap);
    const y = startY + row * (cardH + gap);
    const cardHue = (hue + idx * 72) % 360;

    ctx.fillStyle = `hsla(${cardHue}, 36%, 22%, 0.88)`;
    ctx.beginPath();
    ctx.roundRect(x, y, cardW, cardH, 20);
    ctx.fill();

    ctx.strokeStyle = `hsla(${cardHue}, 80%, 72%, 0.55)`;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = `hsl(${cardHue}, 90%, 76%)`;
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.fillText(`0${idx + 1}`, x + 20, y + 38);

    ctx.fillStyle = '#f1f5f9';
    ctx.font = '500 18px "Be Vietnam Pro", sans-serif';
    wrapText(ctx, fact, x + 20, y + 72, cardW - 40, 26, 4);
  });

  // Footer band
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.fillText('KK STUDIO · VISUAL STUDY PUZZLE', 46, size - 24);

  const fullDataUrl = canvas.toDataURL('image/png');

  // Slice into gridSize x gridSize crisp pieces
  const piecePx = size / gridSize;
  const pieceUrls: string[] = [];
  for (let r = 0; r < gridSize; r++) {
    for (let c = 0; c < gridSize; c++) {
      const pCanvas = document.createElement('canvas');
      pCanvas.width = piecePx;
      pCanvas.height = piecePx;
      const pCtx = pCanvas.getContext('2d');
      if (pCtx) {
        pCtx.drawImage(canvas, c * piecePx, r * piecePx, piecePx, piecePx, 0, 0, piecePx, piecePx);
        pieceUrls.push(pCanvas.toDataURL('image/png'));
      }
    }
  }

  return { fullDataUrl, pieceUrls };
}

function createShuffledOrder(count: number): number[] {
  const arr = Array.from({ length: count }, (_, i) => i);
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  // Guarantee puzzle is not already solved
  if (arr.every((v, idx) => v === idx) && arr.length >= 2) {
    [arr[0], arr[1]] = [arr[1], arr[0]];
  }
  return arr;
}

export function JigsawPuzzleGame({ pack, lang, onComplete }: JigsawPuzzleGameProps) {
  const [gridSize, setGridSize] = useState<3 | 4>(3);
  const total = gridSize * gridSize;
  const [board, setBoard] = useState<number[]>(() => createShuffledOrder(9));
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [moves, setMoves] = useState(0);
  const [peek, setPeek] = useState(false);

  const assets = useMemo(() => buildTopicPosterPieces(pack, gridSize), [pack, gridSize]);

  const handleGridSizeChange = (nextSize: 3 | 4) => {
    setGridSize(nextSize);
    setBoard(createShuffledOrder(nextSize * nextSize));
    setSelectedSlot(null);
    setMoves(0);
    setPeek(false);
  };

  const correctCount = board.filter((pieceId, slotIdx) => pieceId === slotIdx).length;
  const isSolved = board.length === total && correctCount === total;
  const progressPct = Math.round((correctCount / total) * 100);

  const swapSlots = (a: number, b: number) => {
    if (a === b) return;
    setBoard((prev) => {
      const next = [...prev];
      [next[a], next[b]] = [next[b], next[a]];
      const nowSolved = next.every((val, idx) => val === idx);
      if (nowSolved) onComplete?.();
      return next;
    });
    setMoves((m) => m + 1);
  };

  const handleTileClick = (slotIdx: number) => {
    if (isSolved || peek) return;
    if (selectedSlot === null) {
      setSelectedSlot(slotIdx);
      return;
    }
    if (selectedSlot === slotIdx) {
      setSelectedSlot(null);
      return;
    }
    swapSlots(selectedSlot, slotIdx);
    setSelectedSlot(null);
  };

  const reshuffle = () => {
    setBoard(createShuffledOrder(total));
    setSelectedSlot(null);
    setMoves(0);
    setPeek(false);
  };

  return (
    <div id="fun-jigsaw-game" className="fun-game-stage">
      <div className="fun-game-toolbar">
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          <span className="pill-badge">
            {lang === 'vi' ? 'Tiến độ' : 'Progress'}: <strong>{progressPct}%</strong>
          </span>
          <span className="pill-badge">
            {lang === 'vi' ? 'Lượt đổi' : 'Moves'}: <strong>{moves}</strong>
          </span>
          <button
            id="jigsaw-size-3"
            type="button"
            className={`btn btn-sm ${gridSize === 3 ? 'btn-primary' : ''}`}
            onClick={() => handleGridSizeChange(3)}
          >
            3×3
          </button>
          <button
            id="jigsaw-size-4"
            type="button"
            className={`btn btn-sm ${gridSize === 4 ? 'btn-primary' : ''}`}
            onClick={() => handleGridSizeChange(4)}
          >
            4×4
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            id="jigsaw-peek-btn"
            type="button"
            className="btn btn-sm"
            onClick={() => setPeek((p) => !p)}
          >
            {peek ? <EyeOff size={14} /> : <Eye size={14} />}
            <span>{peek ? (lang === 'vi' ? 'Ẩn ảnh mẫu' : 'Hide Guide') : (lang === 'vi' ? 'Xem ảnh mẫu' : 'Peek Guide')}</span>
          </button>
          <button id="jigsaw-shuffle-btn" type="button" className="btn btn-sm" onClick={reshuffle}>
            <Shuffle size={14} />
            <span>{lang === 'vi' ? 'Xáo trộn' : 'Shuffle'}</span>
          </button>
        </div>
      </div>

      <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
        {lang === 'vi'
          ? 'Chạm vào 2 mảnh ghép bất kỳ để hoán đổi vị trí và hoàn thiện tấm poster kiến thức!'
          : 'Tap or click any two puzzle pieces to swap them until the visual topic poster is complete.'}
      </p>

      {isSolved && (
        <div id="jigsaw-solved-banner" className="alert-banner success" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <CheckCircle2 size={16} />
            <span>
              {lang === 'vi'
                ? `Xuất sắc! Bạn đã ghép xong hình "${pack.topic}" sau ${moves} lượt.`
                : `Awesome! You completed the "${pack.topic}" jigsaw puzzle in ${moves} moves.`}
            </span>
          </span>
          <button id="jigsaw-play-again-btn" type="button" className="btn btn-sm" onClick={reshuffle}>
            <RotateCcw size={13} />
            <span>{lang === 'vi' ? 'Chơi lại' : 'Play Again'}</span>
          </button>
        </div>
      )}

      <div className="jigsaw-board-wrap">
        {peek || isSolved ? (
          <img
            src={assets.fullDataUrl}
            alt={pack.topic}
            className="jigsaw-preview-full"
          />
        ) : (
          <div
            className="jigsaw-grid"
            style={{ gridTemplateColumns: `repeat(${gridSize}, 1fr)` }}
            role="grid"
            aria-label="Jigsaw puzzle board"
          >
            {board.map((pieceId, slotIdx) => {
              const isSelected = selectedSlot === slotIdx;
              const isInPlace = pieceId === slotIdx;
              const pieceSrc = assets.pieceUrls[pieceId];
              return (
                <button
                  key={`slot-${slotIdx}`}
                  id={`jigsaw-tile-${slotIdx}`}
                  type="button"
                  className={`jigsaw-tile ${isSelected ? 'selected' : ''} ${isInPlace ? 'locked-hint' : ''}`}
                  onClick={() => handleTileClick(slotIdx)}
                  aria-label={`Puzzle slot ${slotIdx + 1}`}
                >
                  {pieceSrc && <img src={pieceSrc} alt={`Piece ${pieceId + 1}`} draggable={false} />}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

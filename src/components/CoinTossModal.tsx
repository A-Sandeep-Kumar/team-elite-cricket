import { useState } from 'react';
import { Coins, X } from 'lucide-react';
import { triggerHaptic } from './CelebrationEffects';

interface CoinTossModalProps {
  teamAName: string;
  teamBName: string;
  onResult: (winnerSide: 'A' | 'B') => void;
  onClose: () => void;
}

export function CoinTossModal({
  teamAName,
  teamBName,
  onResult,
  onClose,
}: CoinTossModalProps) {
  const [callerSide, setCallerSide] = useState<'A' | 'B'>('A');
  const [callFace, setCallFace] = useState<'HEADS' | 'TAILS'>('HEADS');
  const [flipping, setFlipping] = useState(false);
  const [outcome, setOutcome] = useState<'HEADS' | 'TAILS' | null>(null);
  const [winnerSide, setWinnerSide] = useState<'A' | 'B' | null>(null);

  const handleFlip = () => {
    if (flipping) return;
    setFlipping(true);
    setOutcome(null);
    setWinnerSide(null);
    triggerHaptic([25, 40, 25]);

    const landed: 'HEADS' | 'TAILS' = Math.random() < 0.5 ? 'HEADS' : 'TAILS';
    const winner: 'A' | 'B' =
      landed === callFace ? callerSide : callerSide === 'A' ? 'B' : 'A';

    window.setTimeout(() => {
      setOutcome(landed);
      setWinnerSide(winner);
      setFlipping(false);
      triggerHaptic([50, 30, 60]);
    }, 1100);
  };

  const callerName = callerSide === 'A' ? teamAName : teamBName;
  const winnerName = winnerSide === 'A' ? teamAName : teamBName;

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-sm rounded-3xl bg-zinc-950 border border-amber-400/50 p-5 space-y-4 text-center shadow-2xl">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-amber-400">
            <Coins className="w-4 h-4" />
            Royal Digital Toss
          </span>
          <button type="button" onClick={onClose} className="p-1 text-zinc-400">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Caller */}
        <div className="space-y-1.5 text-left">
          <p className="text-[10px] font-bold uppercase text-zinc-400">Who is calling?</p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setCallerSide('A')}
              className={`py-2 px-2 rounded-xl text-xs font-bold border truncate ${
                callerSide === 'A'
                  ? 'bg-sky-500 text-zinc-950 border-sky-500'
                  : 'bg-zinc-900 text-zinc-300 border-zinc-800'
              }`}
            >
              {teamAName}
            </button>
            <button
              type="button"
              onClick={() => setCallerSide('B')}
              className={`py-2 px-2 rounded-xl text-xs font-bold border truncate ${
                callerSide === 'B'
                  ? 'bg-rose-500 text-white border-rose-500'
                  : 'bg-zinc-900 text-zinc-300 border-zinc-800'
              }`}
            >
              {teamBName}
            </button>
          </div>
        </div>

        {/* Call Face */}
        <div className="grid grid-cols-2 gap-2">
          {(['HEADS', 'TAILS'] as const).map((face) => (
            <button
              key={face}
              type="button"
              onClick={() => setCallFace(face)}
              className={`py-2 rounded-xl text-xs font-black border ${
                callFace === face
                  ? 'bg-amber-400 text-zinc-950 border-amber-400'
                  : 'bg-zinc-900 text-zinc-400 border-zinc-800'
              }`}
            >
              {callerName} calls {face}
            </button>
          ))}
        </div>

        {/* 3D Spinning Royal Coin */}
        <div className="py-4 flex justify-center">
          <div
            className={`w-28 h-28 rounded-full border-4 border-yellow-300 bg-gradient-to-br from-amber-300 via-amber-400 to-yellow-600 shadow-2xl shadow-amber-500/30 flex flex-col items-center justify-center text-zinc-950 ${
              flipping ? 'coin-flip-anim' : ''
            }`}
          >
            <span className="royal-title text-[10px] font-black tracking-widest opacity-80">
              {flipping ? 'ELITE' : outcome || 'TOSS'}
            </span>
            <span className="text-xl font-black tracking-tight mt-0.5">
              {flipping ? '•••' : outcome ? (outcome === 'HEADS' ? '👑' : '🏏') : '👑'}
            </span>
            <span className="text-[9px] font-black uppercase tracking-wider opacity-75">
              VUYYURU
            </span>
          </div>
        </div>

        {winnerSide && outcome ? (
          <div className="space-y-2.5">
            <div className="rounded-2xl bg-amber-400/15 border border-amber-400/40 p-3">
              <p className="text-xs font-bold text-amber-300">It landed {outcome}!</p>
              <p className="text-base font-black text-white mt-0.5">
                {winnerName} won the toss!
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleFlip}
                className="py-2.5 rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-bold text-zinc-300"
              >
                Flip Again
              </button>
              <button
                type="button"
                onClick={() => {
                  onResult(winnerSide);
                  onClose();
                }}
                className="py-2.5 rounded-xl bg-amber-400 text-zinc-950 font-black text-xs"
              >
                Use Result ✓
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            disabled={flipping}
            onClick={handleFlip}
            className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-300 text-zinc-950 font-black text-sm shadow-lg active:scale-95 transition disabled:opacity-60"
          >
            {flipping ? 'Flipping Coin...' : '🪙 Flip Golden Coin'}
          </button>
        )}
      </div>
    </div>
  );
}

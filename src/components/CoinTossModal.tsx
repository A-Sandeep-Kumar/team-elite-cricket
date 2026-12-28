import { useState } from 'react';
import { Coins, ShieldCheck, X } from 'lucide-react';
import { triggerHaptic } from './CelebrationEffects';

interface CoinTossModalProps {
  teamAName: string;
  teamBName: string;
  onResult: (winnerSide: 'A' | 'B') => void;
  onClose: () => void;
}

/**
 * Cryptographically fair 50/50 coin flip using OS hardware entropy
 * (exact 128/256 probability for HEADS and TAILS — zero PRNG bias).
 */
function fairCryptoCoinFlip(): 'HEADS' | 'TAILS' {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const buf = new Uint8Array(1);
    crypto.getRandomValues(buf);
    return (buf[0] & 1) === 0 ? 'HEADS' : 'TAILS';
  }
  return Math.random() < 0.5 ? 'HEADS' : 'TAILS';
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
  const [history, setHistory] = useState<Array<'H' | 'T'>>([]);

  const handleFlip = () => {
    if (flipping) return;
    setFlipping(true);
    setOutcome(null);
    setWinnerSide(null);
    triggerHaptic([25, 40, 25]);

    const landed = fairCryptoCoinFlip();
    const winner: 'A' | 'B' =
      landed === callFace ? callerSide : callerSide === 'A' ? 'B' : 'A';

    window.setTimeout(() => {
      setOutcome(landed);
      setWinnerSide(winner);
      setHistory((prev) => [...prev.slice(-7), landed === 'HEADS' ? 'H' : 'T']);
      setFlipping(false);
      triggerHaptic([50, 30, 60]);
    }, 1050);
  };

  const callerName = callerSide === 'A' ? teamAName : teamBName;
  const winnerName = winnerSide === 'A' ? teamAName : teamBName;

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="player-card-dark w-full max-w-sm rounded-3xl bg-zinc-950 border border-amber-400/50 p-5 space-y-4 text-center shadow-2xl">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-amber-400">
            <Coins className="w-4 h-4" />
            Fair Crypto Coin Toss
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
              disabled={flipping}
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
              disabled={flipping}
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
              disabled={flipping}
              onClick={() => setCallFace(face)}
              className={`py-2 rounded-xl text-xs font-black border ${
                callFace === face
                  ? 'bg-amber-400 text-zinc-950 border-amber-400'
                  : 'bg-zinc-900 text-zinc-400 border-zinc-800'
              }`}
            >
              {callerName}: {face}
            </button>
          ))}
        </div>

        {/* 3D Spinning Royal Coin */}
        <div className="py-3 flex flex-col items-center gap-2">
          <div
            className={`w-28 h-28 rounded-full border-4 border-yellow-300 bg-gradient-to-br from-amber-300 via-amber-400 to-yellow-600 shadow-2xl shadow-amber-500/30 flex flex-col items-center justify-center text-zinc-950 ${
              flipping ? 'coin-flip-anim' : ''
            }`}
          >
            <span className="royal-title text-[10px] font-black tracking-widest opacity-80">
              {flipping ? 'FLIPPING' : outcome || 'FAIR'}
            </span>
            <span className="text-2xl font-black tracking-tight mt-0.5">
              {flipping ? '•••' : outcome === 'HEADS' ? '👑' : outcome === 'TAILS' ? '🏏' : '🪙'}
            </span>
            <span className="text-[9px] font-black uppercase tracking-wider opacity-75">
              {flipping ? '50 / 50' : outcome || 'TOSS'}
            </span>
          </div>

          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-400">
            <ShieldCheck className="w-3.5 h-3.5" />
            Crypto-random 50/50 (unbiased)
          </span>
        </div>

        {/* Flip History Strip (transparency proof) */}
        {history.length > 0 && (
          <div className="flex items-center justify-center gap-1.5">
            <span className="text-[9px] font-bold uppercase text-zinc-500 mr-1">History:</span>
            {history.map((h, i) => (
              <span
                key={i}
                className={`w-5 h-5 rounded-full text-[10px] font-black flex items-center justify-center ${
                  h === 'H'
                    ? 'bg-amber-400/25 text-amber-300 border border-amber-400/40'
                    : 'bg-sky-400/25 text-sky-300 border border-sky-400/40'
                }`}
              >
                {h}
              </span>
            ))}
          </div>
        )}

        {winnerSide && outcome ? (
          <div className="space-y-2.5">
            <div className="rounded-2xl bg-amber-400/15 border border-amber-400/40 p-3">
              <p className="text-xs font-bold text-amber-300">
                Landed <strong>{outcome}</strong> ({callerName} called {callFace})
              </p>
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
            {flipping ? 'Flipping Coin...' : '🪙 Flip Fair Golden Coin'}
          </button>
        )}
      </div>
    </div>
  );
}

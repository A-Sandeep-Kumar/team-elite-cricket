import { useState } from 'react';
import { Lock, X } from 'lucide-react';
import { verifyPin } from '../utils/hash';

interface PinLockModalProps {
  expectedPin: string;
  secondaryPin?: string; // e.g. Admin/Scorer PIN fallback for player profile recovery
  title?: string;
  subtitle?: string;
  onUnlock: () => void;
  onCancel: () => void;
}

export function PinLockModal({
  expectedPin,
  secondaryPin,
  title = 'Scorer PIN',
  subtitle = 'Enter the 4-digit scorer PIN to edit scores (everyone can watch live freely).',
  onUnlock,
  onCancel,
}: PinLockModalProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  const handleDigit = (d: string) => {
    if (pin.length >= 4) return;
    const next = pin + d;
    setPin(next);
    setError('');
    if (next.length === 4) {
      void (async () => {
        const matchPrimary = await verifyPin(next, expectedPin);
        const matchSecondary = secondaryPin ? await verifyPin(next, secondaryPin) : false;
        if (matchPrimary || matchSecondary) {
          onUnlock();
        } else {
          setError('Wrong PIN — access denied!');
          window.setTimeout(() => setPin(''), 350);
        }
      })();
    }
  };

  return (
    <div className="fixed inset-0 z-[70] bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="player-card-dark w-full max-w-xs rounded-3xl bg-zinc-950 border border-amber-400/40 p-5 space-y-4 text-center shadow-2xl">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-amber-400">
            <Lock className="w-3.5 h-3.5" />
            {title}
          </span>
          <button type="button" onClick={onCancel} className="text-zinc-400 p-1">
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-zinc-400">{subtitle}</p>

        <div className="flex justify-center gap-3 py-1">
          {[0, 1, 2, 3].map((idx) => (
            <span
              key={idx}
              className={`w-4 h-4 rounded-full border-2 transition ${
                pin.length > idx
                  ? 'bg-amber-400 border-amber-400 scale-110'
                  : 'border-zinc-700'
              }`}
            />
          ))}
        </div>

        {error && <p className="text-[11px] font-bold text-red-400">{error}</p>}

        <div className="grid grid-cols-3 gap-2 pt-1">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => handleDigit(d)}
              className="h-12 rounded-xl bg-zinc-900 border border-zinc-800 text-lg font-black text-white active:scale-95 transition"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setPin('')}
            className="h-12 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-bold text-zinc-400"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={() => handleDigit('0')}
            className="h-12 rounded-xl bg-zinc-900 border border-zinc-800 text-lg font-black text-white active:scale-95 transition"
          >
            0
          </button>
          <button
            type="button"
            onClick={() => setPin((p) => p.slice(0, -1))}
            className="h-12 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-bold text-zinc-400"
          >
            ⌫
          </button>
        </div>
      </div>
    </div>
  );
}

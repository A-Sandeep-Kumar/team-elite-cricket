import { useEffect, useState } from 'react';

export function triggerHaptic(pattern: number | number[] = 30): void {
  try {
    if (localStorage.getItem('team_elite_fx_v1') === 'off') return;
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore unsupported devices
  }
}

interface ConfettiBurstProps {
  triggerKey: number;
  variant?: 'gold' | 'wicket';
}

export function ConfettiBurst({ triggerKey, variant = 'gold' }: ConfettiBurstProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (triggerKey <= 0) return;
    if (localStorage.getItem('team_elite_fx_v1') === 'off') return;
    setVisible(true);
    const t = window.setTimeout(() => setVisible(false), 1150);
    return () => window.clearTimeout(t);
  }, [triggerKey]);

  if (!visible) return null;

  const colors =
    variant === 'gold'
      ? ['#facc15', '#fde047', '#ffffff', '#34d399', '#fbbf24']
      : ['#ef4444', '#f97316', '#facc15'];

  const pieces = Array.from({ length: 24 }, (_, i) => {
    const left = (i * 4.2 + (i % 3) * 2) % 98;
    const delay = (i % 6) * 0.04;
    const size = 6 + (i % 4) * 2;
    const color = colors[i % colors.length];
    return { id: i, left, delay, size, color };
  });

  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {pieces.map((p) => (
        <span
          key={p.id}
          style={{
            left: `${p.left}%`,
            width: `${p.size}px`,
            height: `${p.size * 1.4}px`,
            backgroundColor: p.color,
            animationDelay: `${p.delay}s`,
          }}
          className="confetti-piece absolute -top-4 rounded-sm"
        />
      ))}
    </div>
  );
}

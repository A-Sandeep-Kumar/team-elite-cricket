import { useMemo } from 'react';
import type { Match } from '../types';
import { computeWinProbCurve } from '../engine/analytics';

interface WinProbChartProps {
  match: Match;
}

export function WinProbChart({ match }: WinProbChartProps) {
  const pts = useMemo(() => computeWinProbCurve(match), [match]);
  if (pts.length <= 1) return null;

  const w = 320;
  const h = 132;
  const padL = 28;
  const padR = 10;
  const padT = 14;
  const padB = 20;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;
  const maxOver = Math.max(1, pts[pts.length - 1].over);

  const xOf = (ov: number) => padL + (ov / maxOver) * innerW;
  const yOf = (pct: number) => padT + innerH - (pct / 100) * innerH;

  const linePath = pts
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(p.over).toFixed(1)} ${yOf(p.teamAPct).toFixed(1)}`)
    .join(' ');

  return (
    <div className="crystal-card rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
          WinViz Probability Curve
        </span>
        <span className="text-[10px] font-bold text-amber-300 truncate max-w-[140px]">
          {match.teamA.name} % (top = win)
        </span>
      </div>

      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto overflow-visible">
        {[0, 50, 100].map((val) => {
          const y = yOf(val);
          return (
            <g key={val}>
              <line
                x1={padL}
                x2={w - padR}
                y1={y}
                y2={y}
                stroke="currentColor"
                className={val === 50 ? 'text-amber-400/35' : 'text-zinc-800'}
                strokeDasharray={val === 50 ? '4 3' : '2 3'}
                strokeWidth="1"
              />
              <text
                x={padL - 4}
                y={y + 3}
                textAnchor="end"
                fontSize="8.5"
                fill="currentColor"
                className="text-zinc-500"
              >
                {val}%
              </text>
            </g>
          );
        })}

        <path
          d={linePath}
          fill="none"
          stroke="#facc15"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {pts.map((p, idx) => (
          <circle
            key={idx}
            cx={xOf(p.over)}
            cy={yOf(p.teamAPct)}
            r="2.6"
            fill={p.teamAPct >= 50 ? '#facc15' : '#34d399'}
          />
        ))}
      </svg>
    </div>
  );
}

import { useMemo } from 'react';
import type { Match } from '../types';
import { computeWormSeries } from '../engine/analytics';

interface WormChartProps {
  match: Match;
}

export function WormChart({ match }: WormChartProps) {
  const data = useMemo(() => computeWormSeries(match), [match]);
  if (data.inn1.length <= 1 && data.inn2.length <= 1) return null;

  const w = 320;
  const h = 150;
  const padL = 28;
  const padR = 12;
  const padT = 14;
  const padB = 24;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;

  const xOf = (over: number) => padL + (over / data.maxOvers) * innerW;
  const yOf = (runs: number) => padT + innerH - (runs / data.maxRuns) * innerH;

  const toPath = (pts: typeof data.inn1) =>
    pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(p.over).toFixed(1)} ${yOf(p.runs).toFixed(1)}`).join(' ');

  const gridTicks = [0, 0.5, 1];

  return (
    <div className="crystal-card rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
          Momentum Worm Graph
        </span>
        <div className="flex items-center gap-3 text-[10px] font-bold">
          <span className="flex items-center gap-1 text-amber-400">
            <span className="w-2.5 h-0.5 bg-amber-400 rounded" />
            {data.inn1Name}
          </span>
          {data.inn2.length > 0 && (
            <span className="flex items-center gap-1 text-emerald-400">
              <span className="w-2.5 h-0.5 bg-emerald-400 rounded" />
              {data.inn2Name}
            </span>
          )}
        </div>
      </div>

      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto overflow-visible">
        {gridTicks.map((t) => {
          const val = Math.round(data.maxRuns * t);
          const y = yOf(val);
          return (
            <g key={t}>
              <line
                x1={padL}
                x2={w - padR}
                y1={y}
                y2={y}
                stroke="currentColor"
                className="text-zinc-800"
                strokeDasharray="3 3"
                strokeWidth="1"
              />
              <text
                x={padL - 5}
                y={y + 3}
                textAnchor="end"
                fontSize="9"
                fill="currentColor"
                className="text-zinc-500"
              >
                {val}
              </text>
            </g>
          );
        })}

        {data.inn1.length > 1 && (
          <path
            d={toPath(data.inn1)}
            fill="none"
            stroke="#facc15"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        {data.inn2.length > 1 && (
          <path
            d={toPath(data.inn2)}
            fill="none"
            stroke="#34d399"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {data.inn1.map((p, idx) => (
          <circle key={`i1-${idx}`} cx={xOf(p.over)} cy={yOf(p.runs)} r="2.8" fill="#facc15" />
        ))}
        {data.inn2.map((p, idx) => (
          <circle key={`i2-${idx}`} cx={xOf(p.over)} cy={yOf(p.runs)} r="2.8" fill="#34d399" />
        ))}

        <text
          x={padL + innerW / 2}
          y={h - 4}
          textAnchor="middle"
          fontSize="9"
          fill="currentColor"
          className="text-zinc-500"
        >
          Overs (0 – {data.maxOvers})
        </text>
      </svg>
    </div>
  );
}

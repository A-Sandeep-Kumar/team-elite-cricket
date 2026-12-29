import { useMemo } from 'react';
import type { Match } from '../types';
import { computeInningsState } from '../engine/scoringEngine';

interface ManhattanChartProps {
  match: Match;
}

export function ManhattanChart({ match }: ManhattanChartProps) {
  const data = useMemo(() => {
    const inn1State = computeInningsState(match, 1);
    const inn2State = match.innings[1] ? computeInningsState(match, 2) : null;
    const maxOvers = Math.max(
      1,
      inn1State.overs.length,
      inn2State?.overs.length || 0
    );
    const rows = Array.from({ length: maxOvers }, (_, idx) => {
      const ovNum = idx + 1;
      const o1 = inn1State.overs.find((o) => o.overNumber === ovNum);
      const o2 = inn2State?.overs.find((o) => o.overNumber === ovNum);
      return {
        over: ovNum,
        r1: o1?.runs || 0,
        w1: o1?.wickets || 0,
        r2: o2?.runs || 0,
        w2: o2?.wickets || 0,
        has2: Boolean(inn2State && o2),
      };
    });
    const maxRuns = Math.max(6, ...rows.map((r) => Math.max(r.r1, r.r2)));
    const inn1Name =
      inn1State.battingSide === 'A' ? match.teamA.name : match.teamB.name;
    const inn2Name = inn2State
      ? inn2State.battingSide === 'A'
        ? match.teamA.name
        : match.teamB.name
      : '';
    return { rows, maxRuns, hasInn2: Boolean(inn2State), inn1Name, inn2Name };
  }, [match]);

  if (data.rows.length === 0) return null;

  const w = 320;
  const h = 148;
  const padL = 24;
  const padR = 8;
  const padT = 18;
  const padB = 22;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;
  const groupW = innerW / data.rows.length;
  const barW = Math.min(18, Math.max(6, groupW / (data.hasInn2 ? 2.6 : 1.7)));
  const yOf = (runs: number) => padT + innerH - (runs / data.maxRuns) * innerH;

  return (
    <div className="crystal-card rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
          Manhattan (Runs / Over)
        </span>
        <div className="flex items-center gap-2.5 text-[10px] font-bold">
          <span className="flex items-center gap-1 text-amber-400 truncate max-w-[90px]">
            <span className="w-2 h-2 rounded-sm bg-amber-400 shrink-0" />
            {data.inn1Name}
          </span>
          {data.hasInn2 && (
            <span className="flex items-center gap-1 text-emerald-400 truncate max-w-[90px]">
              <span className="w-2 h-2 rounded-sm bg-emerald-400 shrink-0" />
              {data.inn2Name}
            </span>
          )}
        </div>
      </div>

      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto overflow-visible">
        {[0, 0.5, 1].map((t) => {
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
                x={padL - 4}
                y={y + 3}
                textAnchor="end"
                fontSize="8.5"
                fill="currentColor"
                className="text-zinc-500"
              >
                {val}
              </text>
            </g>
          );
        })}

        {data.rows.map((row, idx) => {
          const cx = padL + idx * groupW + groupW / 2;
          const x1 = data.hasInn2 ? cx - barW - 1.5 : cx - barW / 2;
          const y1 = yOf(row.r1);
          const h1 = padT + innerH - y1;

          const x2 = cx + 1.5;
          const y2 = yOf(row.r2);
          const h2 = padT + innerH - y2;

          return (
            <g key={row.over}>
              {/* Innings 1 Bar */}
              <rect
                x={x1}
                y={y1}
                width={barW}
                height={Math.max(2, h1)}
                rx="2.5"
                fill="#facc15"
              />
              {row.w1 > 0 &&
                Array.from({ length: Math.min(row.w1, 3) }, (_, wi) => (
                  <circle
                    key={`w1-${wi}`}
                    cx={x1 + barW / 2}
                    cy={Math.max(4, y1 - 5 - wi * 6)}
                    r="2.6"
                    fill="#ef4444"
                  />
                ))}

              {/* Innings 2 Bar */}
              {data.hasInn2 && row.has2 && (
                <>
                  <rect
                    x={x2}
                    y={y2}
                    width={barW}
                    height={Math.max(2, h2)}
                    rx="2.5"
                    fill="#34d399"
                  />
                  {row.w2 > 0 &&
                    Array.from({ length: Math.min(row.w2, 3) }, (_, wi) => (
                      <circle
                        key={`w2-${wi}`}
                        cx={x2 + barW / 2}
                        cy={Math.max(4, y2 - 5 - wi * 6)}
                        r="2.6"
                        fill="#ef4444"
                      />
                    ))}
                </>
              )}

              <text
                x={cx}
                y={h - 6}
                textAnchor="middle"
                fontSize="8.5"
                fill="currentColor"
                className="text-zinc-500"
              >
                {row.over}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

import { useMemo } from 'react';
import type { Match } from '../types';
import { computeInningsState } from '../engine/scoringEngine';

interface BowlingRadarProps {
  matches: Match[];
  playerId: string;
}

export function BowlingRadar({ matches, playerId }: BowlingRadarProps) {
  const metrics = useMemo(() => {
    let legalBalls = 0;
    let dots = 0;
    let runsConceded = 0;
    let wickets = 0;
    let boundaryBalls = 0;
    let extras = 0;
    let deathBalls = 0;
    let deathRuns = 0;
    let deathWkts = 0;

    for (const m of matches) {
      const nums: Array<1 | 2> = m.innings[1] ? [1, 2] : [1];
      for (const num of nums) {
        const inn = computeInningsState(m, num);
        const bw = inn.bowlers[playerId];
        if (bw) {
          legalBalls += bw.legalBalls;
          dots += bw.dots;
          runsConceded += bw.runsConceded;
          wickets += bw.wickets;
          boundaryBalls += bw.foursConceded + bw.sixesConceded;
          extras += bw.wides + bw.noBalls;
        }
        // Death-over stats (final over of the match limit)
        const deathOv = inn.overs.find((o) => o.overNumber === m.oversLimit);
        if (deathOv) {
          for (const ev of deathOv.balls) {
            if (ev.bowlerId !== playerId) continue;
            if (ev.isLegal) deathBalls += 1;
            deathRuns += ev.batRuns + ev.extraRuns;
            if (ev.wicket && ev.wicket.type !== 'run_out' && ev.wicket.type !== 'retired_out') {
              deathWkts += 1;
            }
          }
        }
      }
    }

    if (legalBalls === 0 && extras === 0) return null;

    const safeLegal = Math.max(1, legalBalls);
    const dotPct = Math.round((dots / safeLegal) * 100);
    const bndPct = Math.round((boundaryBalls / safeLegal) * 100);
    const econ = Number((runsConceded / (safeLegal / 6)).toFixed(2));
    const sr = wickets > 0 ? Number((legalBalls / wickets).toFixed(1)) : null;
    const discipline = Math.max(0, Math.min(100, Math.round(100 - (extras / (safeLegal + extras)) * 160)));
    const deathEcon = deathBalls > 0 ? Number((deathRuns / (deathBalls / 6)).toFixed(1)) : null;

    return {
      legalBalls,
      dotPct,
      bndPct,
      econ,
      sr,
      discipline,
      wickets,
      deathBalls,
      deathEcon,
      deathWkts,
    };
  }, [matches, playerId]);

  if (!metrics) return null;

  const heatColor = (goodPct: number) =>
    goodPct >= 55
      ? 'bg-emerald-400'
      : goodPct >= 35
      ? 'bg-amber-400'
      : 'bg-rose-400';

  const tiles = [
    {
      label: 'Dot Ball %',
      val: `${metrics.dotPct}%`,
      pct: Math.min(100, metrics.dotPct),
      color: heatColor(metrics.dotPct),
    },
    {
      label: 'Boundary %',
      val: `${metrics.bndPct}%`,
      pct: Math.min(100, metrics.bndPct),
      color: heatColor(100 - metrics.bndPct * 2),
    },
    {
      label: 'Discipline',
      val: `${metrics.discipline}%`,
      pct: metrics.discipline,
      color: heatColor(metrics.discipline),
    },
  ];

  return (
    <div className="rounded-2xl bg-black/35 border border-sky-400/25 p-3 space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-black uppercase tracking-wider text-sky-400">
          Bowling Radar Heatmap
        </span>
        <span className="text-[10px] font-bold text-zinc-400 tabular-nums">
          Econ {metrics.econ} {metrics.sr ? `• SR ${metrics.sr}` : ''}
        </span>
      </div>

      <div className="space-y-2">
        {tiles.map((t) => (
          <div key={t.label} className="space-y-1">
            <div className="flex items-center justify-between text-[10px] font-bold">
              <span className="text-zinc-300">{t.label}</span>
              <span className="text-white tabular-nums">{t.val}</span>
            </div>
            <div className="h-1.5 rounded-full bg-zinc-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${t.color}`}
                style={{ width: `${t.pct}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      {metrics.deathBalls > 0 && (
        <div className="flex items-center justify-between pt-2 border-t border-white/10 text-[10px]">
          <span className="font-bold uppercase text-amber-300">Death Over Clutch</span>
          <span className="font-black text-white tabular-nums">
            {metrics.deathWkts}W • Econ {metrics.deathEcon} ({metrics.deathBalls}b)
          </span>
        </div>
      )}
    </div>
  );
}

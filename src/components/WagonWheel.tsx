import type { Match, ShotZone } from '../types';

interface WagonWheelProps {
  matches: Match[];
  playerId?: string; // If omitted, shows all shots in the provided matches
  title?: string;
}

const ZONE_META: Record<ShotZone, { label: string; angle: number; color: string }> = {
  straight: { label: 'Straight', angle: -90, color: '#34d399' },
  off: { label: 'Off Side', angle: 0, color: '#38bdf8' },
  behind: { label: 'Behind', angle: 90, color: '#a78bfa' },
  leg: { label: 'Leg Side', angle: 180, color: '#facc15' },
};

export function WagonWheel({ matches, playerId, title = 'Wagon Wheel' }: WagonWheelProps) {
  const counts: Record<ShotZone, { shots: number; runs: number }> = {
    straight: { shots: 0, runs: 0 },
    off: { shots: 0, runs: 0 },
    leg: { shots: 0, runs: 0 },
    behind: { shots: 0, runs: 0 },
  };
  let totalShots = 0;

  for (const m of matches) {
    for (const inn of m.innings) {
      if (!inn) continue;
      for (const ev of inn.events) {
        if (!ev.shotZone) continue;
        if (playerId && ev.strikerId !== playerId) continue;
        counts[ev.shotZone].shots += 1;
        counts[ev.shotZone].runs += ev.batRuns;
        totalShots += 1;
      }
    }
  }

  if (totalShots === 0) return null;

  const cx = 75;
  const cy = 75;
  const maxR = 54;

  return (
    <div className="rounded-2xl bg-black/35 border border-amber-400/20 p-3 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-black uppercase tracking-wider text-amber-400">
          {title}
        </span>
        <span className="text-[10px] text-zinc-400 font-semibold">{totalShots} tracked</span>
      </div>

      <div className="flex items-center gap-3">
        <svg viewBox="0 0 150 150" className="w-28 h-28 shrink-0">
          <circle cx={cx} cy={cy} r={maxR} fill="rgba(16,185,129,0.08)" stroke="rgba(250,204,21,0.35)" strokeWidth="1.5" />
          <circle cx={cx} cy={cy} r={maxR * 0.52} fill="none" stroke="rgba(255,255,255,0.12)" strokeDasharray="3 3" strokeWidth="1" />
          <rect x={cx - 4} y={cy - 10} width="8" height="20" rx="2" fill="rgba(250,204,21,0.35)" />

          {(Object.keys(ZONE_META) as ShotZone[]).map((zone) => {
            const c = counts[zone];
            if (c.shots === 0) return null;
            const meta = ZONE_META[zone];
            const ratio = Math.min(1, 0.35 + (c.shots / totalShots) * 0.85);
            const len = maxR * ratio;
            const rad = (meta.angle * Math.PI) / 180;
            const x2 = cx + Math.cos(rad) * len;
            const y2 = cy + Math.sin(rad) * len;
            return (
              <g key={zone}>
                <line
                  x1={cx}
                  y1={cy}
                  x2={x2}
                  y2={y2}
                  stroke={meta.color}
                  strokeWidth={2 + Math.min(4, c.shots)}
                  strokeLinecap="round"
                />
                <circle cx={x2} cy={y2} r="3.5" fill={meta.color} />
              </g>
            );
          })}
        </svg>

        <div className="grid grid-cols-1 gap-1 flex-1 text-[11px]">
          {(Object.keys(ZONE_META) as ShotZone[]).map((zone) => {
            const meta = ZONE_META[zone];
            const c = counts[zone];
            return (
              <div key={zone} className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-zinc-300 font-semibold">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: meta.color }}
                  />
                  {meta.label}
                </span>
                <span className="font-black text-white tabular-nums">
                  {c.runs}R ({c.shots})
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

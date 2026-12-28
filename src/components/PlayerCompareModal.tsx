import { useState } from 'react';
import { Swords, X } from 'lucide-react';
import type { Match, Player } from '../types';
import { computeCareerStats, computeHeadToHead } from '../engine/scoringEngine';

interface PlayerCompareModalProps {
  players: Player[];
  matches: Match[];
  onClose: () => void;
}

export function PlayerCompareModal({ players, matches, onClose }: PlayerCompareModalProps) {
  const [leftId, setLeftId] = useState(players[0]?.id || '');
  const [rightId, setRightId] = useState(players[1]?.id || players[0]?.id || '');

  const left = computeCareerStats(leftId, matches);
  const right = computeCareerStats(rightId, matches);
  const h2h = computeHeadToHead(matches);
  const leftVsRight = h2h.find((r) => r.batterId === leftId && r.bowlerId === rightId);
  const rightVsLeft = h2h.find((r) => r.batterId === rightId && r.bowlerId === leftId);

  const rows = [
    { label: 'MVP Pts', a: left.mvpPoints, b: right.mvpPoints },
    { label: 'Runs', a: left.runs, b: right.runs },
    { label: 'Strike Rate', a: left.strikeRate, b: right.strikeRate },
    { label: 'Sixes', a: left.sixes, b: right.sixes },
    { label: 'Wickets', a: left.wickets, b: right.wickets },
    { label: 'Matches', a: left.matchesPlayed, b: right.matchesPlayed },
    { label: 'Win %', a: left.winPct, b: right.winPct },
  ];

  const leftName = players.find((p) => p.id === leftId)?.name || 'Player 1';
  const rightName = players.find((p) => p.id === rightId)?.name || 'Player 2';

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-zinc-950 border border-amber-400/40 p-5 space-y-4 safe-bottom">
        <div className="flex items-center justify-between">
          <h2 className="royal-title text-lg font-black text-amber-400 flex items-center gap-2">
            <Swords className="w-5 h-5" />
            VS Mode Compare
          </h2>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-zinc-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <select
            value={leftId}
            onChange={(e) => setLeftId(e.target.value)}
            className="rounded-xl bg-zinc-900 border border-amber-400/40 px-3 py-2 text-xs font-bold text-white"
          >
            {players.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <select
            value={rightId}
            onChange={(e) => setRightId(e.target.value)}
            className="rounded-xl bg-zinc-900 border border-emerald-400/40 px-3 py-2 text-xs font-bold text-white"
          >
            {players.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-3 rounded-2xl bg-zinc-900 border border-zinc-800 p-4">
          {rows.map((row) => {
            const total = Math.max(1, row.a + row.b);
            const aPct = Math.round((row.a / total) * 100);
            const bPct = 100 - aPct;
            return (
              <div key={row.label} className="space-y-1">
                <div className="flex items-center justify-between text-xs font-black tabular-nums">
                  <span className={row.a >= row.b ? 'text-amber-400' : 'text-zinc-400'}>
                    {row.a}
                  </span>
                  <span className="text-[10px] uppercase tracking-wider text-zinc-500 font-bold">
                    {row.label}
                  </span>
                  <span className={row.b >= row.a ? 'text-emerald-400' : 'text-zinc-400'}>
                    {row.b}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-zinc-950 overflow-hidden flex gap-0.5">
                  <div
                    className="h-full bg-amber-400 rounded-l-full transition-all"
                    style={{ width: `${row.a === 0 && row.b === 0 ? 50 : aPct}%` }}
                  />
                  <div
                    className="h-full bg-emerald-400 rounded-r-full transition-all"
                    style={{ width: `${row.a === 0 && row.b === 0 ? 50 : bPct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        {(leftVsRight || rightVsLeft) && (
          <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-3.5 space-y-1.5 text-xs">
            <p className="text-[10px] font-black uppercase tracking-wider text-amber-400">
              Direct Head-to-Head
            </p>
            {leftVsRight && (
              <p className="text-zinc-300">
                <strong>{leftName}</strong> vs {rightName}: {leftVsRight.runs}R ({leftVsRight.balls}b),{' '}
                <span className="text-red-400 font-bold">{leftVsRight.dismissals} OUT</span>
              </p>
            )}
            {rightVsLeft && (
              <p className="text-zinc-300">
                <strong>{rightName}</strong> vs {leftName}: {rightVsLeft.runs}R ({rightVsLeft.balls}b),{' '}
                <span className="text-red-400 font-bold">{rightVsLeft.dismissals} OUT</span>
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

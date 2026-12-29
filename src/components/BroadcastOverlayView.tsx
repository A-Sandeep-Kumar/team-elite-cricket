import type { BallEvent, Match } from '../types';
import { computeInningsState } from '../engine/scoringEngine';

interface BroadcastOverlayViewProps {
  match: Match;
  playerName: (id: string) => string;
}

function chipText(ev: BallEvent): { text: string; cls: string } {
  if (ev.wicket) return { text: 'W', cls: 'bg-red-500 text-white' };
  if (ev.extraType === 'wide') return { text: 'WD', cls: 'bg-amber-400/25 text-amber-300' };
  if (ev.extraType === 'noball') return { text: ev.batRuns > 0 ? `NB+${ev.batRuns}` : 'NB', cls: 'bg-orange-500/25 text-orange-300' };
  if (ev.batRuns === 6) return { text: '6', cls: 'bg-emerald-400 text-zinc-950' };
  if (ev.batRuns === 4) return { text: '4', cls: 'bg-sky-400 text-zinc-950' };
  return { text: String(ev.batRuns), cls: 'bg-white/15 text-white' };
}

/**
 * Horizontal IPL-style fullscreen TV / OBS broadcast scoreboard overlay.
 * Open via ?overlay=<matchId> on any spare phone, tablet, laptop, or OBS source.
 */
export function BroadcastOverlayView({ match, playerName }: BroadcastOverlayViewProps) {
  const inn = computeInningsState(match, match.currentInningsNumber, playerName);
  const battingName = inn.battingSide === 'A' ? match.teamA.name : match.teamB.name;
  const striker = inn.strikerId ? inn.batters[inn.strikerId] : undefined;
  const nonStriker = inn.nonStrikerId ? inn.batters[inn.nonStrikerId] : undefined;
  const bowler = inn.currentBowlerId ? inn.bowlers[inn.currentBowlerId] : undefined;

  return (
    <div className="player-card-dark min-h-screen w-full bg-zinc-950 flex flex-col justify-end p-4 sm:p-6">
      <div className="w-full max-w-5xl mx-auto rounded-2xl overflow-hidden border-2 border-amber-400/60 shadow-2xl shadow-amber-500/20 bg-gradient-to-r from-[#0b0d14] via-[#141210] to-[#1e1707]">
        {/* Top strip */}
        <div className="flex items-center justify-between px-4 py-1.5 bg-black/60 border-b border-amber-400/25 text-[11px] font-black uppercase tracking-wider">
          <div className="flex items-center gap-2 text-amber-400">
            <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
            TEAM ELITE LIVE • {match.groundNameSnapshot}
          </div>
          <div className="text-zinc-300">
            {match.result
              ? match.result.summary
              : inn.target !== undefined
              ? `TARGET ${inn.target} • NEED ${inn.runsNeeded} OFF ${inn.ballsRemaining}B`
              : `CRR ${inn.crr} • ${match.oversLimit} OVERS`}
          </div>
        </div>

        {/* Main Horizontal Broadcast Bar */}
        <div className="grid grid-cols-1 md:grid-cols-12 items-center gap-3 px-4 py-3">
          {/* Crest + Score */}
          <div className="md:col-span-4 flex items-center gap-3">
            <img
              src="/logo.jpeg"
              alt="Team Elite"
              className="w-12 h-12 rounded-full ring-2 ring-amber-400 shrink-0"
            />
            <div>
              <div className="text-xs font-black uppercase tracking-wider text-zinc-300">
                {battingName}
              </div>
              <div className="flex items-baseline gap-2">
                <span className="text-4xl font-black text-amber-400 tabular-nums leading-none">
                  {inn.runs}/{inn.wickets}
                </span>
                <span className="text-sm font-bold text-white tabular-nums">
                  ({inn.oversText})
                </span>
              </div>
            </div>
          </div>

          {/* Active Batters */}
          <div className="md:col-span-4 flex flex-col gap-1 border-t md:border-t-0 md:border-l border-white/10 pt-2 md:pt-0 md:pl-4">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-amber-300 truncate">
                {inn.strikerId ? `${playerName(inn.strikerId)} *` : '—'}
              </span>
              <span className="text-white tabular-nums font-black">
                {striker ? `${striker.runs} (${striker.balls})` : '0 (0)'}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-zinc-300 truncate">
                {inn.nonStrikerId ? playerName(inn.nonStrikerId) : '—'}
              </span>
              <span className="text-zinc-200 tabular-nums">
                {nonStriker ? `${nonStriker.runs} (${nonStriker.balls})` : '0 (0)'}
              </span>
            </div>
          </div>

          {/* Bowler + Recent Balls */}
          <div className="md:col-span-4 flex flex-col gap-1.5 border-t md:border-t-0 md:border-l border-white/10 pt-2 md:pt-0 md:pl-4">
            <div className="flex items-center justify-between text-xs">
              <span className="text-sky-300 font-bold truncate">
                🎳 {inn.currentBowlerId ? playerName(inn.currentBowlerId) : 'Bowler'}
              </span>
              <span className="text-white font-black tabular-nums">
                {bowler ? `${bowler.wickets}-${bowler.runsConceded} (${bowler.oversText})` : '0-0 (0.0)'}
              </span>
            </div>
            <div className="flex items-center gap-1 overflow-x-auto">
              {inn.recentBalls.slice(-6).map((ev) => {
                const c = chipText(ev);
                return (
                  <span
                    key={ev.id}
                    className={`min-w-[24px] h-6 px-1.5 rounded text-[10px] font-black flex items-center justify-center shrink-0 ${c.cls}`}
                  >
                    {c.text}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

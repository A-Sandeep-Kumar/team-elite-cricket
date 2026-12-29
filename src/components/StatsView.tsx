import { useEffect, useMemo, useState } from 'react';
import { Award, Calendar, Flame, MapPin, Search, Swords, Trash2, Trophy } from 'lucide-react';
import type { AppDatabase, Player } from '../types';
import {
  computeCareerStats,
  computeHeadToHead,
  computeInningsState,
} from '../engine/scoringEngine';
import {
  computeCaptainRecords,
  computeClubTimeline,
  computeGroundBias,
  computeHallOfFame,
  computePlayerStreak,
  computeTeamChemistry,
} from '../engine/analytics';
import { PlayerCardModal } from './PlayerCardModal';
import { PlayerCompareModal } from './PlayerCompareModal';

interface StatsViewProps {
  db: AppDatabase;
  playerName: (id: string) => string;
  initialSubTab?: 'leaders' | 'matches' | 'rivalries' | 'grounds';
  onOpenMatch: (matchId: string, mode: 'score' | 'spectate') => void;
  onDeleteMatch?: (matchId: string) => void;
  onUpdatePlayer?: (player: Player) => void;
}

type LeaderboardMetric = 'mvpPoints' | 'runs' | 'wickets' | 'sixes' | 'strikeRate' | 'winPct';

export function StatsView({
  db,
  playerName,
  initialSubTab = 'leaders',
  onOpenMatch,
  onDeleteMatch,
  onUpdatePlayer,
}: StatsViewProps) {
  const [subTab, setSubTab] = useState<'leaders' | 'matches' | 'rivalries' | 'grounds'>(
    initialSubTab
  );
  useEffect(() => {
    setSubTab(initialSubTab);
  }, [initialSubTab]);
  const [metric, setMetric] = useState<LeaderboardMetric>('mvpPoints');
  const [groundFilter, setGroundFilter] = useState<string>('all');
  const [matchSearch, setMatchSearch] = useState('');
  const [selectedCardPlayer, setSelectedCardPlayer] = useState<Player | null>(null);
  const [showCompare, setShowCompare] = useState(false);

  const allStats = useMemo(() => {
    const gId = groundFilter === 'all' ? undefined : groundFilter;
    return db.players
      .map((p) => ({
        player: p,
        stats: computeCareerStats(p.id, db.matches, gId),
        streak: computePlayerStreak(p.id, db.matches),
      }))
      .sort((a, b) => b.stats[metric] - a.stats[metric]);
  }, [db.players, db.matches, groundFilter, metric]);

  const rivalries = useMemo(() => computeHeadToHead(db.matches), [db.matches]);
  const duos = useMemo(() => computeTeamChemistry(db.matches), [db.matches]);
  const captains = useMemo(() => computeCaptainRecords(db.matches), [db.matches]);
  const hallOfFame = useMemo(
    () => computeHallOfFame(db.matches, playerName),
    [db.matches, db.players]
  );
  const clubTimeline = useMemo(() => computeClubTimeline(db.matches), [db.matches]);

  const metricOptions: Array<{ id: LeaderboardMetric; label: string }> = [
    { id: 'mvpPoints', label: 'MVP' },
    { id: 'runs', label: 'Runs' },
    { id: 'wickets', label: 'Wkts' },
    { id: 'sixes', label: '6s' },
    { id: 'strikeRate', label: 'SR' },
    { id: 'winPct', label: 'Win %' },
  ];

  return (
    <div className="space-y-4 pb-24">
      <div className="flex items-start justify-between gap-2 pt-2">
        <div>
          <h1 className="text-xl font-black text-white flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-400" />
            Team Elite Stats
          </h1>
          <p className="text-xs text-zinc-400">
            Player-first stats — accurate even when teams shuffle every week!
          </p>
        </div>
        {db.players.length >= 2 && (
          <button
            type="button"
            onClick={() => setShowCompare(true)}
            className="shrink-0 inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-amber-400 text-zinc-950 font-black text-xs shadow"
          >
            <Swords className="w-3.5 h-3.5" />
            VS
          </button>
        )}
      </div>

      {/* Sub Tabs */}
      <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-zinc-900 border border-zinc-800">
        {([
          { id: 'leaders' as const, label: 'Leaders' },
          { id: 'matches' as const, label: 'Matches' },
          { id: 'rivalries' as const, label: 'Rivals' },
          { id: 'grounds' as const, label: 'Records' },
        ]).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`py-2 rounded-xl text-[11px] font-bold transition ${
              subTab === t.id
                ? 'bg-amber-400 text-zinc-950'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {subTab === 'leaders' && (
        <div className="space-y-3">
          {/* Ground Filter */}
          {db.grounds.length > 0 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <button
                type="button"
                onClick={() => setGroundFilter('all')}
                className={`px-3 py-1 rounded-full text-[11px] font-bold shrink-0 border ${
                  groundFilter === 'all'
                    ? 'bg-amber-400 text-zinc-950 border-amber-400'
                    : 'bg-zinc-900 text-zinc-300 border-zinc-800'
                }`}
              >
                All Grounds
              </button>
              {db.grounds.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setGroundFilter(g.id)}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold shrink-0 border ${
                    groundFilter === g.id
                      ? 'bg-amber-400 text-zinc-950 border-amber-400'
                      : 'bg-zinc-900 text-zinc-300 border-zinc-800'
                  }`}
                >
                  {g.name}
                </button>
              ))}
            </div>
          )}

          {/* Metric pills */}
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {metricOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMetric(opt.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 border ${
                  metric === opt.id
                    ? 'bg-zinc-100 text-zinc-950 border-zinc-100'
                    : 'bg-zinc-900 text-zinc-400 border-zinc-800'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {allStats.length === 0 ? (
            <div className="rounded-2xl bg-zinc-900/60 border border-dashed border-zinc-800 p-6 text-center text-xs text-zinc-400">
              Add players & play a match to unlock Team Elite leaderboards!
            </div>
          ) : (
            <div className="space-y-2">
              {allStats.map(({ player, stats, streak }, idx) => (
                <button
                  type="button"
                  key={player.id}
                  onClick={() => setSelectedCardPlayer(player)}
                  className={`w-full text-left rounded-2xl bg-zinc-900 border p-3.5 flex items-center justify-between gap-3 hover:border-amber-400/50 transition ${
                    idx === 0 ? 'border-amber-400/50 bg-gradient-to-r from-amber-400/10 to-zinc-900' : 'border-zinc-800'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black shrink-0 ${
                        idx === 0
                          ? 'bg-amber-400 text-zinc-950'
                          : idx === 1
                          ? 'bg-zinc-300 text-zinc-950'
                          : idx === 2
                          ? 'bg-amber-700 text-white'
                          : 'bg-zinc-950 text-zinc-400 border border-zinc-800'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-white flex items-center gap-1.5 truncate">
                        <span className="truncate">{player.name}</span>
                        {idx === 0 && <Award className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                        {streak.isOnFire && (
                          <span
                            title="Hot streak!"
                            className="text-xs leading-none shrink-0"
                          >
                            🔥
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-zinc-400 tabular-nums">
                        {stats.matchesPlayed}M • {stats.runs}R • {stats.wickets}W • {stats.sixes}×6
                        {stats.commonMatches > 0 ? ` • ${stats.commonMatches}C` : ''}
                      </div>
                      {streak.recentForm.length > 0 && (
                        <div className="flex items-center gap-1 mt-1">
                          {streak.recentForm.map((f, fi) => (
                            <span
                              key={fi}
                              className={`w-4 h-4 rounded text-[9px] font-black flex items-center justify-center ${
                                f === 'W'
                                  ? 'bg-emerald-500/20 text-emerald-400'
                                  : f === 'L'
                                  ? 'bg-red-500/20 text-red-400'
                                  : f === 'C'
                                  ? 'bg-amber-400/20 text-amber-300'
                                  : 'bg-zinc-800 text-zinc-400'
                              }`}
                            >
                              {f}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xl font-black text-amber-400 tabular-nums">
                      {metric === 'winPct' ? `${stats[metric]}%` : stats[metric]}
                    </div>
                    <div className="text-[10px] uppercase font-bold text-zinc-500">
                      Tap Card
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {subTab === 'matches' && (
        <div className="space-y-3">
          <div className="flex items-center gap-2 rounded-xl bg-zinc-900 border border-zinc-800 px-3 py-2">
            <Search className="w-4 h-4 text-zinc-500" />
            <input
              value={matchSearch}
              onChange={(e) => setMatchSearch(e.target.value)}
              placeholder="Search ground, team or player..."
              className="flex-1 bg-transparent text-xs text-white placeholder:text-zinc-500 focus:outline-none"
            />
          </div>

          {(() => {
            const q = matchSearch.trim().toLowerCase();
            const filtered = [...db.matches]
              .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
              .filter((m) => {
                if (!q) return true;
                const names = [...m.teamA.playerIds, ...m.teamB.playerIds, m.commonPlayerId || '']
                  .map((id) => playerName(id).toLowerCase())
                  .join(' ');
                return (
                  m.title.toLowerCase().includes(q) ||
                  m.groundNameSnapshot.toLowerCase().includes(q) ||
                  m.teamA.name.toLowerCase().includes(q) ||
                  m.teamB.name.toLowerCase().includes(q) ||
                  names.includes(q)
                );
              });

            if (filtered.length === 0) {
              return (
                <div className="rounded-2xl bg-zinc-900/60 border border-dashed border-zinc-800 p-6 text-center text-xs text-zinc-400">
                  <Calendar className="w-7 h-7 text-zinc-600 mx-auto mb-2" />
                  No matches found yet.
                </div>
              );
            }

            return (
              <div className="space-y-2.5">
                {filtered.map((m) => {
                  const inn1 = computeInningsState(m, 1, playerName);
                  const inn2 = m.innings[1] ? computeInningsState(m, 2, playerName) : null;
                  return (
                    <div
                      key={m.id}
                      className="crystal-card w-full text-left rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-1.5 hover:border-amber-400/50 transition"
                    >
                      <div className="flex items-center justify-between text-[10px] font-bold uppercase text-zinc-400">
                        <span className="flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-amber-400" />
                          {m.groundNameSnapshot}
                        </span>
                        <div className="flex items-center gap-2">
                          <span>{m.date}</span>
                          {onDeleteMatch && (
                            <button
                              type="button"
                              onClick={() => onDeleteMatch(m.id)}
                              title="Delete match"
                              className="p-1 rounded-lg text-zinc-500 hover:text-red-400 hover:bg-red-500/10"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenMatch(m.id, 'spectate')}
                        className="w-full text-left space-y-1"
                      >
                        <div className="flex items-center justify-between text-sm font-bold text-white">
                          <span>{inn1.battingSide === 'A' ? m.teamA.name : m.teamB.name}</span>
                          <span className="tabular-nums text-amber-400">
                            {inn1.runs}/{inn1.wickets} ({inn1.oversText})
                          </span>
                        </div>
                        {inn2 && (
                          <div className="flex items-center justify-between text-sm font-bold text-zinc-200">
                            <span>{inn2.battingSide === 'A' ? m.teamA.name : m.teamB.name}</span>
                            <span className="tabular-nums">
                              {inn2.runs}/{inn2.wickets} ({inn2.oversText})
                            </span>
                          </div>
                        )}
                        <div className="flex items-center justify-between pt-1 border-t border-zinc-800/70">
                          <span className="text-xs font-semibold text-emerald-400">
                            {m.result?.summary || (m.status === 'live' ? 'Live Match' : 'Innings Break')}
                          </span>
                          <span className="text-[10px] font-bold uppercase text-amber-400">
                            View Full Log →
                          </span>
                        </div>
                      </button>
                    </div>
                  );
                })}
              </div>
            );
          })()}
        </div>
      )}

      {subTab === 'rivalries' && (
        <div className="space-y-4">
          {captains.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                👑 Captaincy Win %
              </h3>
              {captains.slice(0, 6).map((c) => (
                <div
                  key={c.playerId}
                  className="rounded-2xl bg-zinc-900 border border-amber-400/25 p-3 flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="text-sm font-bold text-white">{playerName(c.playerId)}</div>
                    <div className="text-[11px] text-zinc-400 tabular-nums">
                      {c.wins}W – {c.losses}L{c.ties > 0 ? ` – ${c.ties}T` : ''} ({c.matches}M)
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-xl bg-amber-400/15 border border-amber-400/35 text-xs font-black text-amber-400 tabular-nums">
                    {c.winPct}%
                  </span>
                </div>
              ))}
            </div>
          )}

          {duos.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                🤝 Team Chemistry — Dream Duos
              </h3>
              {duos.slice(0, 6).map((d) => (
                <div
                  key={`${d.playerA}_${d.playerB}`}
                  className="rounded-2xl bg-zinc-900 border border-emerald-500/25 p-3.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-white truncate">
                      {playerName(d.playerA)} + {playerName(d.playerB)}
                    </div>
                    <div className="text-[11px] text-zinc-400 mt-0.5 tabular-nums">
                      {d.winsTogether}/{d.matchesTogether} wins together
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs font-black text-emerald-400 shrink-0 tabular-nums">
                    {d.winPct}% WIN
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-2">
          {rivalries.length === 0 ? (
            <div className="rounded-2xl bg-zinc-900/60 border border-dashed border-zinc-800 p-6 text-center text-xs text-zinc-400">
              <Swords className="w-7 h-7 text-zinc-600 mx-auto mb-2" />
              Play matches to track Batter vs Bowler rivalries!
            </div>
          ) : (
            rivalries.slice(0, 15).map((r) => (
              <div
                key={`${r.batterId}_${r.bowlerId}`}
                className="rounded-2xl bg-zinc-900 border border-zinc-800 p-3.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white flex items-center gap-1.5 truncate">
                    <Flame className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span className="truncate">
                      {playerName(r.batterId)} vs {playerName(r.bowlerId)}
                    </span>
                  </div>
                  <div className="text-[11px] text-zinc-400 mt-0.5 tabular-nums">
                    {r.runs} {r.runs === 1 ? 'run' : 'runs'} off {r.balls} {r.balls === 1 ? 'ball' : 'balls'} • {r.fours}×4, {r.sixes}×6
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-xl bg-red-500/15 border border-red-500/30 text-xs font-black text-red-400 shrink-0">
                  {r.dismissals} OUT
                </span>
              </div>
            ))
          )}
          </div>
        </div>
      )}

      {subTab === 'grounds' && (
        <div className="space-y-4">
          {/* Gully Hall of Fame */}
          {hallOfFame.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5" />
                Gully Hall of Fame
              </h3>
              <div className="grid grid-cols-2 gap-2">
                {hallOfFame.map((rec) => (
                  <div
                    key={rec.id}
                    className="crystal-card rounded-2xl bg-gradient-to-br from-amber-400/12 to-zinc-900 border border-amber-400/35 p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-base">{rec.emoji}</span>
                      <span className="text-[9px] font-black uppercase text-amber-400">
                        {rec.title}
                      </span>
                    </div>
                    <div className="text-xl font-black text-white tabular-nums">
                      {rec.value}
                    </div>
                    <div className="text-xs font-bold text-amber-300 truncate">
                      {rec.holder}
                    </div>
                    <div className="text-[10px] text-zinc-400 truncate">{rec.meta}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Club All-Time Milestones Timeline */}
          {clubTimeline.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                Club Milestones Timeline
              </h3>
              <div className="space-y-1.5">
                {clubTimeline.map((ev) => (
                  <div
                    key={ev.id}
                    className="rounded-xl bg-zinc-900 border border-zinc-800 px-3.5 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-base shrink-0">{ev.emoji}</span>
                      <div className="min-w-0">
                        <div className="text-xs font-black text-white truncate">{ev.title}</div>
                        <div className="text-[10px] text-zinc-400 truncate">{ev.detail}</div>
                      </div>
                    </div>
                    <span className="text-[10px] text-zinc-500 font-semibold shrink-0 tabular-nums">
                      {ev.date}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-amber-400" />
              Ground Records
            </h3>
          {db.grounds.length === 0 ? (
            <div className="rounded-2xl bg-zinc-900/60 border border-dashed border-zinc-800 p-6 text-center text-xs text-zinc-400">
              No grounds saved yet.
            </div>
          ) : (
            db.grounds.map((g) => {
              const gMatches = db.matches.filter((m) => m.groundId === g.id);
              const topScorer = db.players
                .map((p) => ({
                  name: p.name,
                  runs: computeCareerStats(p.id, gMatches).runs,
                }))
                .sort((a, b) => b.runs - a.runs)[0];

              return (
                <div
                  key={g.id}
                  className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white text-sm flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-amber-400" />
                      {g.name}
                    </span>
                    <span className="text-xs font-bold text-amber-400">
                      {gMatches.length} {gMatches.length === 1 ? 'Match' : 'Matches'}
                    </span>
                  </div>
                  {g.notes && <p className="text-xs text-zinc-400">{g.notes}</p>}
                  {(() => {
                    const bias = computeGroundBias(g.id, db.matches);
                    if (bias.completedMatches === 0) return null;
                    return (
                      <div className="flex flex-wrap gap-2 pt-1 text-[11px] font-semibold">
                        <span className="px-2 py-0.5 rounded-lg bg-sky-500/15 border border-sky-400/30 text-sky-300">
                          Chasing wins {bias.chasingWinPct}%
                        </span>
                        <span className="px-2 py-0.5 rounded-lg bg-amber-400/15 border border-amber-400/30 text-amber-300">
                          Avg 1st Inn: {bias.avgFirstInningsScore}
                        </span>
                      </div>
                    );
                  })()}
                  {topScorer && topScorer.runs > 0 && (
                    <p className="text-xs text-emerald-400 font-semibold pt-1">
                      👑 King of Ground: {topScorer.name} ({topScorer.runs} runs)
                    </p>
                  )}
                </div>
              );
            })
          )}
          </div>
        </div>
      )}

      {selectedCardPlayer && (
        <PlayerCardModal
          player={db.players.find((p) => p.id === selectedCardPlayer.id) || selectedCardPlayer}
          matches={db.matches}
          onClose={() => setSelectedCardPlayer(null)}
          onUpdatePlayer={onUpdatePlayer}
        />
      )}

      {showCompare && db.players.length >= 2 && (
        <PlayerCompareModal
          players={db.players}
          matches={db.matches}
          onClose={() => setShowCompare(false)}
        />
      )}
    </div>
  );
}

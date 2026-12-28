import { useMemo, useState } from 'react';
import {
  Calendar,
  MapPin,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { Match } from '../types';
import { computeInningsState } from '../engine/scoringEngine';

interface MatchesHistoryViewProps {
  matches: Match[];
  playerName: (id: string) => string;
  onOpenMatch: (matchId: string, mode: 'score' | 'spectate') => void;
  onDeleteMatch: (matchId: string) => void;
  onNewMatch: () => void;
}

export function MatchesHistoryView({
  matches,
  playerName,
  onOpenMatch,
  onDeleteMatch,
  onNewMatch,
}: MatchesHistoryViewProps) {
  const [filter, setFilter] = useState<'all' | 'live' | 'completed'>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...matches]
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .filter((m) => {
        if (filter === 'live' && m.status === 'completed') return false;
        if (filter === 'completed' && m.status !== 'completed') return false;
        if (!q) return true;
        const playerNames = [
          ...m.teamA.playerIds,
          ...m.teamB.playerIds,
          m.commonPlayerId || '',
        ]
          .map((id) => playerName(id).toLowerCase())
          .join(' ');
        return (
          m.title.toLowerCase().includes(q) ||
          m.groundNameSnapshot.toLowerCase().includes(q) ||
          m.teamA.name.toLowerCase().includes(q) ||
          m.teamB.name.toLowerCase().includes(q) ||
          m.date.toLowerCase().includes(q) ||
          playerNames.includes(q)
        );
      });
  }, [matches, filter, query, playerName]);

  const liveCount = matches.filter((m) => m.status !== 'completed').length;
  const doneCount = matches.filter((m) => m.status === 'completed').length;

  return (
    <div className="space-y-4 pb-24">
      {/* Header */}
      <div className="flex items-center justify-between pt-2">
        <div>
          <h1 className="royal-title text-xl font-black text-white flex items-center gap-2">
            <Calendar className="w-5 h-5 text-amber-400" />
            Match History
          </h1>
          <p className="text-xs text-zinc-400">
            View every past match or delete test/duplicate matches cleanly.
          </p>
        </div>
        <button
          type="button"
          onClick={onNewMatch}
          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-amber-400 text-zinc-950 font-black text-xs shrink-0"
        >
          <Plus className="w-4 h-4" />
          New
        </button>
      </div>

      {/* Filter Pills */}
      <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-zinc-900 border border-zinc-800">
        {([
          { id: 'all' as const, label: `All (${matches.length})` },
          { id: 'live' as const, label: `Live (${liveCount})` },
          { id: 'completed' as const, label: `Done (${doneCount})` },
        ]).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`py-2 rounded-xl text-xs font-bold transition ${
              filter === tab.id
                ? 'bg-amber-400 text-zinc-950'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="flex items-center gap-2 rounded-xl bg-zinc-900 border border-zinc-800 px-3 py-2.5">
        <Search className="w-4 h-4 text-zinc-500 shrink-0" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search ground, team, player or date..."
          className="flex-1 bg-transparent text-xs text-white placeholder:text-zinc-500 focus:outline-none"
        />
      </div>

      {/* Match Cards */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-zinc-900/60 border border-dashed border-zinc-800 p-8 text-center space-y-2">
          <Calendar className="w-8 h-8 text-zinc-600 mx-auto" />
          <p className="text-sm font-bold text-zinc-300">No matches found</p>
          <p className="text-xs text-zinc-500">
            {matches.length === 0
              ? 'Start your first Team Elite match to build your history!'
              : 'Try clearing the search or switching filters.'}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((m) => {
            const inn1 = computeInningsState(m, 1, playerName);
            const inn2 = m.innings[1] ? computeInningsState(m, 2, playerName) : null;
            const isLive = m.status !== 'completed';
            return (
              <div
                key={m.id}
                className="crystal-card rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase shrink-0 ${
                        isLive
                          ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                          : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                      }`}
                    >
                      {m.status === 'completed'
                        ? 'Final'
                        : m.status === 'innings_break'
                        ? 'Break'
                        : 'Live'}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-zinc-400 truncate">
                      <MapPin className="w-3 h-3 text-amber-400 shrink-0" />
                      <span className="truncate">{m.groundNameSnapshot}</span>
                    </span>
                  </div>
                  <span className="text-[11px] text-zinc-500 font-semibold shrink-0">
                    {m.date}
                  </span>
                </div>

                {/* Scores */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-sm font-bold text-white">
                    <span className="truncate pr-2">
                      {inn1.battingSide === 'A' ? m.teamA.name : m.teamB.name}
                    </span>
                    <span className="tabular-nums text-amber-400 shrink-0">
                      {inn1.runs}/{inn1.wickets} ({inn1.oversText})
                    </span>
                  </div>
                  {inn2 && (
                    <div className="flex items-center justify-between text-sm font-bold text-zinc-200">
                      <span className="truncate pr-2">
                        {inn2.battingSide === 'A' ? m.teamA.name : m.teamB.name}
                      </span>
                      <span className="tabular-nums shrink-0">
                        {inn2.runs}/{inn2.wickets} ({inn2.oversText})
                      </span>
                    </div>
                  )}
                </div>

                {m.result && (
                  <p className="text-xs font-semibold text-emerald-400">
                    {m.result.summary}
                  </p>
                )}

                {/* Action Buttons */}
                <div className="grid grid-cols-12 gap-2 pt-1 border-t border-zinc-800/80">
                  {isLive ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onOpenMatch(m.id, 'score')}
                        className="col-span-5 py-2 rounded-xl bg-amber-400 text-zinc-950 font-black text-xs"
                      >
                        Resume Score
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenMatch(m.id, 'spectate')}
                        className="col-span-5 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-zinc-200 font-bold text-xs"
                      >
                        Live View
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onOpenMatch(m.id, 'spectate')}
                      className="col-span-10 py-2 rounded-xl bg-zinc-800 border border-zinc-700 text-amber-400 font-bold text-xs"
                    >
                      Open Full Scorecard & Ball Log
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteMatch(m.id)}
                    title="Delete match"
                    className="col-span-2 py-2 rounded-xl bg-red-500/15 border border-red-500/30 text-red-400 flex items-center justify-center hover:bg-red-500/25 transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

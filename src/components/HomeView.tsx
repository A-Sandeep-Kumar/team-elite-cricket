import { useState } from 'react';
import {
  ChevronRight,
  Crown,
  Eye,
  MapPin,
  Megaphone,
  Moon,
  Plus,
  Radio,
  Scale,
  Settings,
  Sun,
  Trash2,
  Trophy,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type { AppDatabase, Match, Player } from '../types';
import { computeCareerStats, computeInningsState } from '../engine/scoringEngine';
import { computeClubAwards, computeSeasonWrapped } from '../engine/analytics';
import type { AppTab } from './BottomNav';
import { PlayerCardModal } from './PlayerCardModal';
import { WrappedModal } from './WrappedModal';

interface HomeViewProps {
  db: AppDatabase;
  liveMatch: Match | null;
  playerName: (id: string) => string;
  isCloudSyncReady: boolean;
  syncState: 'synced' | 'syncing' | 'offline';
  theme: 'dark' | 'light';
  myPlayerId: string | null;
  visitorCount?: number | null;
  onSelectMyPlayer: (id: string | null) => void;
  onUpdatePlayer: (player: Player) => void;
  onToggleTheme: () => void;
  onNavigate: (tab: AppTab) => void;
  onOpenPastMatches?: () => void;
  onDeleteMatch?: (matchId: string) => void;
  onOpenMatch: (matchId: string, mode: 'score' | 'spectate') => void;
  onOpenSettings: () => void;
}

export function HomeView({
  db,
  liveMatch,
  playerName,
  isCloudSyncReady,
  syncState,
  theme,
  myPlayerId,
  visitorCount,
  onSelectMyPlayer,
  onUpdatePlayer,
  onToggleTheme,
  onNavigate,
  onOpenPastMatches,
  onDeleteMatch,
  onOpenMatch,
  onOpenSettings,
}: HomeViewProps) {
  const [showMePicker, setShowMePicker] = useState(false);
  const [showMyCard, setShowMyCard] = useState(false);
  const [showWrapped, setShowWrapped] = useState(false);
  const myPlayer: Player | undefined = myPlayerId
    ? db.players.find((p) => p.id === myPlayerId)
    : undefined;
  const myStats = myPlayer ? computeCareerStats(myPlayer.id, db.matches) : null;
  const awards = computeClubAwards(db);
  const wrapped = computeSeasonWrapped(db, playerName);
  const pinnedNotices = db.announcements
    .filter((a) => a.pinned)
    .slice(0, 2);
  const recentMatches = [...db.matches]
    .filter((m) => m.status === 'completed')
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 4);

  const liveInn = liveMatch
    ? computeInningsState(liveMatch, liveMatch.currentInningsNumber, playerName)
    : null;

  return (
    <div className="space-y-5 pb-24">
      {/* Branded Header */}
      <div className="flex items-center justify-between pt-2">
        <div className="flex items-center gap-3">
          <img
            src="/logo.jpeg"
            alt="Team Elite Vuyyuru"
            className="w-12 h-12 rounded-full object-cover ring-2 ring-amber-400/80 shadow-lg shadow-amber-500/10"
          />
          <div>
            <h1 className="royal-title text-lg font-black tracking-wide text-white leading-tight">
              TEAM <span className="text-amber-400">ELITE</span>
            </h1>
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-400">
              <span>{db.clubCity}</span>
              <span>•</span>
              <span
                className={`inline-flex items-center gap-1 ${
                  syncState === 'synced'
                    ? 'text-emerald-400'
                    : syncState === 'syncing'
                    ? 'text-amber-400'
                    : 'text-zinc-500'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    syncState === 'synced'
                      ? 'bg-emerald-400'
                      : syncState === 'syncing'
                      ? 'bg-amber-400 animate-pulse'
                      : 'bg-zinc-500'
                  }`}
                />
                {!isCloudSyncReady
                  ? 'Offline Ready'
                  : syncState === 'synced'
                  ? 'Cloud Live'
                  : syncState === 'syncing'
                  ? 'Syncing...'
                  : 'Offline'}
              </span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onNavigate('notices')}
            aria-label="Notices"
            title="Notice Board & Polls"
            className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-amber-400 hover:border-amber-400/40 transition-colors"
          >
            <Megaphone className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Toggle theme"
            title={theme === 'dark' ? 'Switch to Royal Ivory (Light)' : 'Switch to Royal Obsidian (Dark)'}
            className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-amber-400 hover:border-amber-400/40 transition-colors"
          >
            {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Settings"
            className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-amber-400 hover:border-amber-400/40 transition-colors"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Active Live Match Card */}
      {liveMatch && liveInn ? (
        <div className="crystal-card relative overflow-hidden rounded-2xl bg-gradient-to-br from-zinc-900 via-zinc-900 to-amber-950/30 border border-amber-400/40 p-4 shadow-xl">
          <div className="flex items-center justify-between mb-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-red-500/20 text-red-400 border border-red-500/30">
              <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
              {liveMatch.status === 'innings_break' ? 'Innings Break' : 'Live Match'}
            </span>
            <span className="inline-flex items-center gap-1 text-xs text-zinc-400">
              <MapPin className="w-3.5 h-3.5 text-amber-400" />
              {liveMatch.groundNameSnapshot}
            </span>
          </div>

          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-xs text-zinc-400 font-medium">
                {liveInn.battingSide === 'A' ? liveMatch.teamA.name : liveMatch.teamB.name}
              </p>
              <div className="flex items-baseline gap-2">
                <span className="text-4xl font-black text-white tabular-nums">
                  {liveInn.runs}/{liveInn.wickets}
                </span>
                <span className="text-sm font-semibold text-amber-400 tabular-nums">
                  ({liveInn.oversText}/{liveMatch.oversLimit} ov)
                </span>
              </div>
              {liveInn.target !== undefined && (
                <p className="text-xs text-emerald-400 font-medium mt-0.5">
                  Target {liveInn.target} • Need {liveInn.runsNeeded} off {liveInn.ballsRemaining}b
                </p>
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() => onOpenMatch(liveMatch.id, 'score')}
                className="px-4 py-2 rounded-xl bg-amber-400 text-zinc-950 font-bold text-xs shadow-md active:scale-95 transition"
              >
                Resume Scoring
              </button>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => onOpenMatch(liveMatch.id, 'spectate')}
                  className="flex-1 px-3 py-1.5 rounded-xl bg-zinc-800 text-zinc-200 font-semibold text-xs border border-zinc-700 hover:bg-zinc-700 transition"
                >
                  Live View
                </button>
                {onDeleteMatch && (
                  <button
                    type="button"
                    onClick={() => onDeleteMatch(liveMatch.id)}
                    title="Delete accidental match"
                    className="p-1.5 rounded-xl bg-zinc-950/80 border border-red-500/30 text-red-400 hover:bg-red-500/15"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => onNavigate('new_match')}
          className="w-full text-left rounded-2xl bg-gradient-to-br from-amber-400 to-amber-500 p-4 text-zinc-950 shadow-xl shadow-amber-500/15 active:scale-[0.98] transition"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-black uppercase tracking-widest opacity-80">
                Match Day Ready
              </p>
              <h2 className="text-xl font-black mt-0.5">Start New Gully Match</h2>
              <p className="text-xs font-medium opacity-80 mt-0.5">
                Pick ground, tap attendance, split teams & score live
              </p>
            </div>
            <span className="w-12 h-12 rounded-2xl bg-zinc-950 text-amber-400 flex items-center justify-center shrink-0">
              <Plus className="w-6 h-6 stroke-[2.8]" />
            </span>
          </div>
        </button>
      )}

      {/* Personal "My Stats" Royal Banner */}
      {db.players.length > 0 && (
        myPlayer && myStats ? (
          <div className="crystal-card rounded-2xl bg-gradient-to-r from-zinc-900 via-zinc-900 to-amber-950/30 border border-amber-400/35 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setShowMyCard(true)}
                className="flex items-center gap-3 text-left flex-1 min-w-0"
              >
                {myPlayer.photoUrl ? (
                  <img
                    src={myPlayer.photoUrl}
                    alt={myPlayer.name}
                    className="w-11 h-11 rounded-full object-cover ring-2 ring-amber-400 shrink-0"
                  />
                ) : (
                  <span className="w-10 h-10 rounded-xl bg-amber-400/15 border border-amber-400/40 flex items-center justify-center text-amber-400 font-black text-sm shrink-0">
                    {myPlayer.jerseyNumber ? `#${myPlayer.jerseyNumber}` : <Crown className="w-4 h-4" />}
                  </span>
                )}
                <div className="min-w-0">
                  <div className="text-[10px] font-black uppercase tracking-wider text-amber-400">
                    My Profile • Tap for Card
                  </div>
                  <div className="text-sm font-black text-white truncate">
                    {myPlayer.name}
                  </div>
                  <div className="text-[11px] text-zinc-400 tabular-nums">
                    {myStats.matchesPlayed}M • {myStats.runs}R • {myStats.wickets}W • {myStats.winPct}% Win
                  </div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setShowMePicker(true)}
                className="px-2.5 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-[10px] font-bold text-zinc-400 hover:text-amber-400 shrink-0"
              >
                Switch
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowMePicker(true)}
            className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-dashed border-amber-400/40 text-xs font-bold text-amber-400 hover:bg-amber-400/5 transition"
          >
            <span className="flex items-center gap-2">
              <UserCheck className="w-4 h-4" />
              Who am I? Pick your name to pin your personal stats
            </span>
            <ChevronRight className="w-4 h-4" />
          </button>
        )
      )}

      {/* Quick Stats Strip */}
      <div className="grid grid-cols-3 gap-2.5">
        <button
          type="button"
          onClick={() => onNavigate('players')}
          className="rounded-xl bg-zinc-900 border border-zinc-800 p-3 text-left hover:border-amber-400/40 transition"
        >
          <Users className="w-4 h-4 text-amber-400 mb-1.5" />
          <div className="text-xl font-black text-white tabular-nums">{db.players.length}</div>
          <div className="text-[11px] text-zinc-400 font-medium">
            {db.players.length === 1 ? 'Player' : 'Players'}
          </div>
        </button>
        <button
          type="button"
          onClick={() => (onOpenPastMatches ? onOpenPastMatches() : onNavigate('stats'))}
          className="rounded-xl bg-zinc-900 border border-zinc-800 p-3 text-left hover:border-amber-400/40 transition"
        >
          <Trophy className="w-4 h-4 text-amber-400 mb-1.5" />
          <div className="text-xl font-black text-white tabular-nums">
            {db.matches.length}
          </div>
          <div className="text-[11px] text-zinc-400 font-medium">
            {db.matches.length === 1 ? 'Match Log' : 'Past Matches'}
          </div>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('rules')}
          className="rounded-xl bg-zinc-900 border border-zinc-800 p-3 text-left hover:border-amber-400/40 transition"
        >
          <Scale className="w-4 h-4 text-amber-400 mb-1.5" />
          <div className="text-xl font-black text-white tabular-nums">{db.rules.length}</div>
          <div className="text-[11px] text-zinc-400 font-medium">
            {db.rules.length === 1 ? 'Gully Rule' : 'Gully Rules'}
          </div>
        </button>
      </div>

      {/* Quick Action Row */}
      {liveMatch && (
        <button
          type="button"
          onClick={() => onNavigate('new_match')}
          className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-zinc-900 border border-zinc-800 text-sm font-semibold text-zinc-100 hover:border-amber-400/40 transition"
        >
          <span className="flex items-center gap-2.5">
            <Plus className="w-4 h-4 text-amber-400" />
            Start Another Match
          </span>
          <ChevronRight className="w-4 h-4 text-zinc-500" />
        </button>
      )}

      {/* Season Wrapped Button */}
      {wrapped && (
        <button
          type="button"
          onClick={() => setShowWrapped(true)}
          className="crystal-card w-full flex items-center justify-between px-4 py-3 rounded-2xl bg-gradient-to-r from-amber-400/20 via-zinc-900 to-purple-500/20 border border-amber-400/40 text-left hover:border-amber-400 transition"
        >
          <div>
            <div className="text-[10px] font-black uppercase tracking-widest text-amber-400">
              Season Recap
            </div>
            <div className="text-sm font-black text-white">
              View Team Elite Wrapped ✨
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-amber-400" />
        </button>
      )}

      {/* Gully Trophy Cabinet */}
      {awards.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
            <Crown className="w-3.5 h-3.5 text-amber-400" />
            Gully Trophy Cabinet
          </h3>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {awards.map((aw) => (
              <div
                key={aw.id}
                className={`crystal-card min-w-[132px] rounded-2xl bg-zinc-900 border p-3 shrink-0 ${aw.accent}`}
              >
                <div className="text-xl mb-1">{aw.emoji}</div>
                <div className="text-[10px] font-black uppercase tracking-wider opacity-85">
                  {aw.title}
                </div>
                <div className="text-sm font-black text-white truncate mt-0.5">
                  {aw.playerName}
                </div>
                <div className="text-[11px] text-zinc-400 font-semibold">{aw.statText}</div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Pinned Announcements */}
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
            <Megaphone className="w-3.5 h-3.5 text-amber-400" />
            Team Notices
          </h3>
          <button
            type="button"
            onClick={() => onNavigate('notices')}
            className="text-xs font-semibold text-amber-400 hover:underline"
          >
            View all
          </button>
        </div>

        {pinnedNotices.length > 0 ? (
          <div className="space-y-2">
            {pinnedNotices.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => onNavigate('notices')}
                className="w-full text-left rounded-xl bg-zinc-900 border border-zinc-800 p-3 hover:border-amber-400/30 transition"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-white truncate">{n.title}</span>
                  <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-400/15 text-amber-400 shrink-0">
                    {n.category}
                  </span>
                </div>
                <p className="text-xs text-zinc-400 mt-1 line-clamp-2">{n.body}</p>
              </button>
            ))}
          </div>
        ) : (
          <div className="rounded-xl bg-zinc-900/60 border border-dashed border-zinc-800 p-4 text-center">
            <p className="text-xs text-zinc-400">
              No pinned announcements yet. Post ball/jersey collections or area-team challenges!
            </p>
            <button
              type="button"
              onClick={() => onNavigate('notices')}
              className="mt-2 text-xs font-bold text-amber-400 hover:underline"
            >
              + Post Announcement
            </button>
          </div>
        )}
      </section>

      {/* Recent Results */}
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
            <Radio className="w-3.5 h-3.5 text-amber-400" />
            Recent Results
          </h3>
          {db.matches.length > 0 && (
            <button
              type="button"
              onClick={() => (onOpenPastMatches ? onOpenPastMatches() : onNavigate('stats'))}
              className="text-xs font-semibold text-amber-400 hover:underline"
            >
              All Matches ({db.matches.length})
            </button>
          )}
        </div>

        {recentMatches.length > 0 ? (
          <div className="space-y-2">
            {recentMatches.map((m) => {
              const inn1 = computeInningsState(m, 1, playerName);
              const inn2 = m.innings[1] ? computeInningsState(m, 2, playerName) : null;
              return (
                <div
                  key={m.id}
                  className="rounded-xl bg-zinc-900 border border-zinc-800 p-3.5 hover:border-amber-400/30 transition"
                >
                  <div className="flex items-center justify-between text-[11px] text-zinc-400 mb-1.5">
                    <span>{m.groundNameSnapshot}</span>
                    <div className="flex items-center gap-2">
                      <span>{m.date}</span>
                      {onDeleteMatch && (
                        <button
                          type="button"
                          onClick={() => onDeleteMatch(m.id)}
                          title="Delete match"
                          className="p-1 rounded text-zinc-500 hover:text-red-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenMatch(m.id, 'spectate')}
                    className="w-full text-left"
                  >
                    <div className="flex items-center justify-between text-sm font-bold text-white">
                      <span>{inn1.battingSide === 'A' ? m.teamA.name : m.teamB.name}</span>
                      <span className="tabular-nums text-amber-400">
                        {inn1.runs}/{inn1.wickets} ({inn1.oversText})
                      </span>
                    </div>
                    {inn2 && (
                      <div className="flex items-center justify-between text-sm font-bold text-zinc-200 mt-0.5">
                        <span>{inn2.battingSide === 'A' ? m.teamA.name : m.teamB.name}</span>
                        <span className="tabular-nums">
                          {inn2.runs}/{inn2.wickets} ({inn2.oversText})
                        </span>
                      </div>
                    )}
                    {m.result && (
                      <p className="text-xs font-semibold text-emerald-400 mt-1.5">
                        {m.result.summary}
                      </p>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-xl bg-zinc-900/60 border border-dashed border-zinc-800 p-5 text-center">
            <p className="text-xs text-zinc-400">
              No completed matches yet. Your match history & gully records will appear here!
            </p>
          </div>
        )}
      </section>

      <div className="flex flex-col items-center gap-1.5 pt-1">
        {visitorCount !== null && visitorCount !== undefined && (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-zinc-900 border border-amber-400/25 text-[11px] font-bold text-zinc-300 tabular-nums">
            <Eye className="w-3.5 h-3.5 text-amber-400" />
            <span className="text-amber-400 font-black">{visitorCount.toLocaleString()}</span>
            {visitorCount === 1 ? 'Visit' : 'Visits'}
          </span>
        )}
        <p className="text-center text-[10px] font-semibold text-zinc-500">
          Crafted by <span className="text-amber-400 font-bold">Sunny</span> • Team Elite Vuyyuru
        </p>
      </div>

      {/* Who Am I Picker Modal */}
      {showMePicker && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-lg max-h-[80vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-zinc-950 border border-zinc-800 p-5 space-y-3 safe-bottom">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-white">Who are you on this phone?</h3>
              <button
                type="button"
                onClick={() => setShowMePicker(false)}
                className="p-1.5 rounded-lg text-zinc-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-zinc-400">
              Pin your own Team Elite profile on this phone — everyone else can pick theirs on their phone!
            </p>
            <div className="flex flex-wrap gap-2">
              {db.players.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    onSelectMyPlayer(p.id);
                    setShowMePicker(false);
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border ${
                    myPlayerId === p.id
                      ? 'bg-amber-400 text-zinc-950 border-amber-400'
                      : 'bg-zinc-900 text-white border-zinc-800 hover:border-amber-400'
                  }`}
                >
                  {p.name}
                  {p.jerseyNumber ? ` #${p.jerseyNumber}` : ''}
                </button>
              ))}
            </div>
            {myPlayerId && (
              <button
                type="button"
                onClick={() => {
                  onSelectMyPlayer(null);
                  setShowMePicker(false);
                }}
                className="w-full py-2 rounded-xl bg-zinc-900 text-zinc-400 text-xs font-semibold border border-zinc-800"
              >
                Clear pinned profile
              </button>
            )}
          </div>
        </div>
      )}

      {showMyCard && myPlayer && (
        <PlayerCardModal
          player={myPlayer}
          matches={db.matches}
          onClose={() => setShowMyCard(false)}
          onUpdatePlayer={onUpdatePlayer}
        />
      )}

      {showWrapped && wrapped && (
        <WrappedModal data={wrapped} onClose={() => setShowWrapped(false)} />
      )}
    </div>
  );
}

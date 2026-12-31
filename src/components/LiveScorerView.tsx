import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Clock,
  Eye,
  RefreshCw,
  Share2,
  Shield,
  Sparkles,
  Undo2,
  UserPlus,
  X,
} from 'lucide-react';
import type {
  BallEvent,
  Match,
  Player,
  ShotZone,
  WicketType,
} from '../types';
import {
  addLatePlayerToMatch,
  adjustMatchOvers,
  appendBallEvent,
  computeHeadToHead,
  computeInningsState,
  getSideRoster,
  replacePlayerInInnings,
  undoLastBall,
} from '../engine/scoringEngine';
import { GULLY_MOMENT_PRESETS, generateId } from '../engine/defaults';
import { buildLiveMatchUrl, formatMatchShareText, shareToWhatsApp } from '../utils/share';
import { downloadMatchPosterPng } from '../utils/poster';
import { ConfettiBurst, triggerHaptic } from './CelebrationEffects';

interface LiveScorerViewProps {
  match: Match;
  allPlayers: Player[];
  allMatches?: Match[];
  onUpdateMatch: (match: Match) => void;
  onAddNewPlayer: (player: Player) => void;
  onStartSuperOver?: (tiedMatch: Match) => void;
  onBack: () => void;
  onViewSpectator: () => void;
}

const WICKET_OPTIONS: Array<{ type: WicketType; label: string; needsFielder?: boolean }> = [
  { type: 'bowled', label: 'Bowled' },
  { type: 'caught', label: 'Caught', needsFielder: true },
  { type: 'one_tip_out', label: '1-Tip 1-Hand', needsFielder: true },
  { type: 'run_out', label: 'Run Out', needsFielder: true },
  { type: 'stumped', label: 'Stumped', needsFielder: true },
  { type: 'wall_out', label: 'Wall Out' },
  { type: 'hit_wicket', label: 'Hit Wicket' },
  { type: 'retired_out', label: 'Retired Out / Hurt (0 ball)' },
];

function ballBadge(ev: BallEvent): { text: string; cls: string } {
  if (ev.wicket) return { text: 'W', cls: 'bg-red-500 text-white' };
  if (ev.extraType === 'wide') return { text: 'WD', cls: 'bg-amber-400/20 text-amber-300' };
  if (ev.extraType === 'noball')
    return {
      text: ev.batRuns > 0 ? `NB+${ev.batRuns}` : 'NB',
      cls: 'bg-orange-500/20 text-orange-300',
    };
  if (ev.batRuns === 6) return { text: '6', cls: 'bg-emerald-400 text-zinc-950' };
  if (ev.batRuns === 4) return { text: '4', cls: 'bg-sky-400 text-zinc-950' };
  return { text: String(ev.batRuns), cls: 'bg-zinc-800 text-zinc-200' };
}

export function LiveScorerView({
  match,
  allPlayers,
  allMatches = [],
  onUpdateMatch,
  onAddNewPlayer,
  onStartSuperOver,
  onBack,
  onViewSpectator,
}: LiveScorerViewProps) {
  const playerName = (id: string) =>
    allPlayers.find((p) => p.id === id)?.name || 'Player';

  const innMeta = match.innings[match.currentInningsNumber - 1]!;
  const state = useMemo(
    () => computeInningsState(match, match.currentInningsNumber, playerName),
    [match, allPlayers]
  );

  const battingRoster = getSideRoster(match, innMeta.battingSide);
  const bowlingRoster = getSideRoster(match, innMeta.bowlingSide);
  const sideName = (s: 'A' | 'B') => (s === 'A' ? match.teamA.name : match.teamB.name);

  // Opening selections — ALWAYS empty by default so scorer picks manually for both innings
  const [openStriker, setOpenStriker] = useState(innMeta.openingStrikerId || '');
  const [openNonStriker, setOpenNonStriker] = useState(innMeta.openingNonStrikerId || '');
  const [openBowler, setOpenBowler] = useState(innMeta.openingBowlerId || '');
  const [openWK, setOpenWK] = useState(innMeta.wicketKeeperId || '');
  const [openerError, setOpenerError] = useState('');

  // Modals
  const [showWicketModal, setShowWicketModal] = useState(false);
  const [wicketType, setWicketType] = useState<WicketType>('bowled');
  const [outPlayerId, setOutPlayerId] = useState('');
  const [fielderId, setFielderId] = useState('');
  const [wicketNote, setWicketNote] = useState('');
  const [runOutRuns, setRunOutRuns] = useState(0);

  const [showFixPlayerModal, setShowFixPlayerModal] = useState(false);
  const [fixWrongId, setFixWrongId] = useState('');
  const [fixRightId, setFixRightId] = useState('');

  const [showNoBallModal, setShowNoBallModal] = useState(false);
  const [showLatePlayerModal, setShowLatePlayerModal] = useState(false);
  const [lateSide, setLateSide] = useState<'A' | 'B' | 'common'>('A');
  const [lateNewName, setLateNewName] = useState('');

  const [showOversModal, setShowOversModal] = useState(false);
  const [tempOvers, setTempOvers] = useState(match.oversLimit);

  const [showMomentModal, setShowMomentModal] = useState(false);
  const [momentNote, setMomentNote] = useState('');
  const [momentPlayerId, setMomentPlayerId] = useState('');

  const [showWKModal, setShowWKModal] = useState(false);
  const [showMidOverBowlerModal, setShowMidOverBowlerModal] = useState(false);

  const availableNextBatters = battingRoster.filter(
    (id) =>
      !state.batters[id]?.isOut &&
      id !== state.strikerId &&
      id !== state.nonStrikerId
  );

  // Note: Wicket-Keeper is ALWAYS included in bowlingRoster!
  const availableBowlers = bowlingRoster;

  const updateCurrentInningsMeta = (patch: Partial<typeof innMeta>) => {
    const nextInn = { ...innMeta, ...patch };
    const nextInnings: typeof match.innings =
      match.currentInningsNumber === 1
        ? match.innings[1]
          ? [nextInn, match.innings[1]]
          : [nextInn]
        : [match.innings[0], nextInn];
    onUpdateMatch({
      ...match,
      innings: nextInnings,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleConfirmOpeners = () => {
    if (!openStriker) {
      setOpenerError('Please manually select the Striker.');
      return;
    }
    if (!match.rules.lastManStands && (!openNonStriker || openNonStriker === openStriker)) {
      setOpenerError('Please manually select a different Non-Striker.');
      return;
    }
    if (!openBowler) {
      setOpenerError('Please manually select the Opening Bowler.');
      return;
    }
    if (openWK && openWK === openBowler) {
      setOpenerError('Same player cannot be both Bowler and Wicket-Keeper at the same time.');
      return;
    }
    setOpenerError('');
    updateCurrentInningsMeta({
      openingStrikerId: openStriker,
      openingNonStrikerId: match.rules.lastManStands ? openNonStriker || undefined : openNonStriker,
      openingBowlerId: openBowler,
      wicketKeeperId: openWK || undefined,
    });
  };

  const handleSelectNewBatter = (batterId: string) => {
    updateCurrentInningsMeta({ pendingNewBatterId: batterId });
  };

  const handleSelectNewBowler = (bowlerId: string) => {
    const patch: Partial<typeof innMeta> = { currentBowlerId: bowlerId };
    if (innMeta.wicketKeeperId === bowlerId) {
      patch.wicketKeeperId = undefined;
    }
    updateCurrentInningsMeta(patch);
  };

  const handleSwapStrike = () => {
    if (!state.strikerId || !state.nonStrikerId) return;
    // Swap manually by recording nothing—just store on opening if 0 balls, else we swap in UI via a tiny event-less swap helper
    // Since events are source of truth, if 0 balls we update opening; otherwise let user pick on next ball by swapping local refs:
    if (innMeta.events.length === 0) {
      updateCurrentInningsMeta({
        openingStrikerId: state.nonStrikerId,
        openingNonStrikerId: state.strikerId,
      });
    } else {
      // Update pending slots safely using the latest event's view by swapping opening striker isn't safe mid-over;
      // Instead we provide an explicit "Who's facing?" toggle below when needed.
      setManualSwapActive((prev) => !prev);
    }
  };

  const [manualSwapActive, setManualSwapActive] = useState(false);
  const [selectedShotZone, setSelectedShotZone] = useState<ShotZone | undefined>(undefined);
  const [confettiKey, setConfettiKey] = useState(0);
  const [confettiVariant, setConfettiVariant] = useState<'gold' | 'wicket'>('gold');

  const effectiveStrikerId = manualSwapActive
    ? state.nonStrikerId || state.strikerId
    : state.strikerId;
  const effectiveNonStrikerId = manualSwapActive
    ? state.strikerId || state.nonStrikerId
    : state.nonStrikerId;

  const canScore =
    match.status === 'live' &&
    !state.needsOpeningSetup &&
    !state.needsNewBatter &&
    !state.needsNewBowler &&
    !state.isInningsComplete &&
    Boolean(effectiveStrikerId) &&
    Boolean(state.currentBowlerId);

  const recordBall = (
    batRuns: number,
    extraType: 'none' | 'wide' | 'noball' = 'none',
    extraRuns = 0,
    isLegal = true,
    wicket?: { type: WicketType; outPlayerId: string; fielderId?: string; note?: string }
  ) => {
    if (!canScore || !effectiveStrikerId || !state.currentBowlerId) return;
    const ns = effectiveNonStrikerId || effectiveStrikerId;
    const updated = appendBallEvent(match, {
      strikerId: effectiveStrikerId,
      nonStrikerId: ns,
      bowlerId: state.currentBowlerId,
      batRuns,
      extraType,
      extraRuns,
      isLegal,
      wicket,
      shotZone: batRuns > 0 && !wicket ? selectedShotZone : undefined,
    });
    setSelectedShotZone(undefined);
    if (wicket) {
      triggerHaptic([60, 40, 60]);
      setConfettiVariant('wicket');
      setConfettiKey((k) => k + 1);
    } else if (batRuns === 6 || updated.status === 'completed') {
      triggerHaptic(updated.status === 'completed' ? [50, 30, 80] : 45);
      setConfettiVariant('gold');
      setConfettiKey((k) => k + 1);
    } else {
      triggerHaptic(18);
    }
    setManualSwapActive(false);
    onUpdateMatch(updated);
  };

  const handleUndo = () => {
    setManualSwapActive(false);
    onUpdateMatch(undoLastBall(match));
  };

  const handleOpenWicket = () => {
    setWicketType('bowled');
    setOutPlayerId(effectiveStrikerId || '');
    setFielderId(innMeta.wicketKeeperId || '');
    setWicketNote('');
    setRunOutRuns(0);
    setShowWicketModal(true);
  };

  const handleConfirmWicket = () => {
    if (!outPlayerId) return;
    // Retired Out / Hurt happens between deliveries (does NOT consume a legal ball!)
    const countsAsLegalBall = wicketType !== 'retired_out';
    const runsCompleted = wicketType === 'run_out' ? runOutRuns : 0;
    recordBall(runsCompleted, 'none', 0, countsAsLegalBall, {
      type: wicketType,
      outPlayerId,
      fielderId: fielderId || undefined,
      note: wicketNote.trim() || undefined,
    });
    setShowWicketModal(false);
  };

  const handleConfirmFixPlayer = () => {
    if (!fixWrongId || !fixRightId || fixWrongId === fixRightId) return;
    onUpdateMatch(replacePlayerInInnings(match, fixWrongId, fixRightId));
    setShowFixPlayerModal(false);
    setFixWrongId('');
    setFixRightId('');
  };

  const handleStartSecondInnings = () => {
    const first = match.innings[0];
    const nextMatch: Match = {
      ...match,
      currentInningsNumber: 2,
      status: 'live',
      innings: [
        first,
        {
          inningsNumber: 2,
          battingSide: first.bowlingSide,
          bowlingSide: first.battingSide,
          events: [],
        },
      ],
      updatedAt: new Date().toISOString(),
    };
    setOpenStriker('');
    setOpenNonStriker('');
    setOpenBowler('');
    setOpenWK('');
    setOpenerError('');
    setManualSwapActive(false);
    onUpdateMatch(nextMatch);
  };

  const handleAddLateExisting = (playerId: string) => {
    const updated = addLatePlayerToMatch(match, playerId, lateSide);
    onUpdateMatch(updated);
    setShowLatePlayerModal(false);
  };

  const handleCreateAndAddLate = () => {
    const name = lateNewName.trim();
    if (!name) return;
    const p: Player = {
      id: generateId('pl'),
      name,
      role: 'all-rounder',
      createdAt: new Date().toISOString(),
      isGuest: true,
    };
    onAddNewPlayer(p);
    onUpdateMatch(addLatePlayerToMatch(match, p.id, lateSide));
    setLateNewName('');
    setShowLatePlayerModal(false);
  };

  const handleAddGullyMoment = (tag: string) => {
    onUpdateMatch({
      ...match,
      gullyMoments: [
        ...match.gullyMoments,
        {
          id: generateId('gm'),
          inningsNumber: match.currentInningsNumber,
          tag,
          playerId: momentPlayerId || undefined,
          note: momentNote.trim() || undefined,
          timestamp: new Date().toISOString(),
        },
      ],
      updatedAt: new Date().toISOString(),
    });
    setMomentNote('');
    setMomentPlayerId('');
    setShowMomentModal(false);
  };

  const uncheckedSquad = allPlayers.filter(
    (p) =>
      !match.teamA.playerIds.includes(p.id) &&
      !match.teamB.playerIds.includes(p.id) &&
      match.commonPlayerId !== p.id
  );

  const strikerStats = effectiveStrikerId ? state.batters[effectiveStrikerId] : undefined;
  const nonStrikerStats = effectiveNonStrikerId ? state.batters[effectiveNonStrikerId] : undefined;
  const bowlerStats = state.currentBowlerId ? state.bowlers[state.currentBowlerId] : undefined;

  return (
    <div className="space-y-3 pb-24">
      <ConfettiBurst triggerKey={confettiKey} variant={confettiVariant} />
      {/* Top Action Bar */}
      <div className="flex items-center justify-between pt-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1 text-xs font-bold text-zinc-300 hover:text-amber-400"
        >
          <ArrowLeft className="w-4 h-4" />
          Home
        </button>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setFixWrongId(effectiveStrikerId || '');
              setFixRightId('');
              setShowFixPlayerModal(true);
            }}
            title="Fix wrong batter or bowler name without losing runs"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-[11px] font-bold text-sky-400"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Fix
          </button>
          <button
            type="button"
            onClick={() => setShowLatePlayerModal(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-[11px] font-bold text-amber-400"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Late
          </button>
          <button
            type="button"
            onClick={() => {
              setTempOvers(match.oversLimit);
              setShowOversModal(true);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-[11px] font-bold text-zinc-200"
          >
            <Clock className="w-3.5 h-3.5 text-amber-400" />
            {match.oversLimit} Ov
          </button>
          <button
            type="button"
            onClick={onViewSpectator}
            className="p-1.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300"
            title="Live Spectator View"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => shareToWhatsApp(formatMatchShareText(match, playerName))}
            className="p-1.5 rounded-xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-300"
            title="Share on WhatsApp"
          >
            <Share2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Live Score Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-zinc-900 via-zinc-900 to-amber-950/30 border border-amber-400/35 p-4 shadow-xl space-y-2">
        <div className="flex items-center justify-between text-[11px] text-zinc-400">
          <span className="font-bold text-zinc-200">
            {sideName(innMeta.battingSide)} • Inn {match.currentInningsNumber}
          </span>
          <button
            type="button"
            onClick={() => setShowWKModal(true)}
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-zinc-950/80 border border-zinc-800 text-[10px] font-semibold text-zinc-300"
          >
            <Shield className="w-3 h-3 text-amber-400" />
            WK: {innMeta.wicketKeeperId ? playerName(innMeta.wicketKeeperId) : 'Set'}
          </button>
        </div>

        <div className="flex items-baseline justify-between">
          <div className="flex items-baseline gap-2">
            <span className="text-4xl font-black text-white tabular-nums tracking-tight">
              {state.runs}/{state.wickets}
            </span>
            <span className="text-base font-bold text-amber-400 tabular-nums">
              ({state.oversText}/{match.oversLimit})
            </span>
          </div>
          <div className="text-right text-[11px] text-zinc-400">
            <div>
              CRR <strong className="text-white tabular-nums">{state.crr}</strong>
            </div>
            {state.target !== undefined && !state.isInningsComplete && (
              <div className="text-emerald-400 font-bold">
                Need {state.runsNeeded} in {state.ballsRemaining}b
              </div>
            )}
          </div>
        </div>

        {/* Live Equation / Target Helper */}
        {state.target !== undefined &&
          !state.isInningsComplete &&
          state.runsNeeded !== undefined &&
          state.runsNeeded > 0 &&
          state.ballsRemaining > 0 && (() => {
            const r = state.runsNeeded;
            const sixes = Math.floor(r / 6);
            const remAfterSix = r - sixes * 6;
            const fours = Math.floor(remAfterSix / 4);
            const singles = remAfterSix - fours * 4;
            const parts: string[] = [];
            if (sixes > 0) parts.push(`${sixes}×6`);
            if (fours > 0) parts.push(`${fours}×4`);
            if (singles > 0) parts.push(`${singles}×1`);
            return (
              <div className="flex items-center justify-between gap-2 rounded-xl bg-emerald-500/10 border border-emerald-500/25 px-3 py-1.5 text-[11px]">
                <span className="font-bold text-emerald-300 tabular-nums">
                  RRR {state.rrr ?? 0}
                </span>
                <span className="text-zinc-300 font-semibold truncate">
                  e.g. <strong className="text-amber-300">{parts.join(' + ')}</strong>
                </span>
              </div>
            );
          })()}

        {/* Recent balls strip */}
        {state.recentBalls.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pt-1">
            {state.recentBalls.slice(-9).map((ev) => {
              const badge = ballBadge(ev);
              return (
                <span
                  key={ev.id}
                  className={`min-w-[26px] h-6 px-1.5 rounded-lg text-[10px] font-black flex items-center justify-center shrink-0 ${badge.cls}`}
                >
                  {badge.text}
                </span>
              );
            })}
          </div>
        )}
      </div>

      {/* INNINGS BREAK */}
      {match.status === 'innings_break' && (
        <div className="rounded-3xl bg-zinc-900 border border-amber-400/40 p-5 text-center space-y-3">
          <p className="text-xs font-black uppercase tracking-widest text-amber-400">
            Innings 1 Complete
          </p>
          <h2 className="text-2xl font-black text-white">
            Target: {state.runs + 1} Runs
          </h2>
          <p className="text-xs text-zinc-400">
            {sideName(innMeta.bowlingSide)} need {state.runs + 1} runs in {match.oversLimit} overs.
          </p>
          <button
            type="button"
            onClick={handleStartSecondInnings}
            className="w-full py-3.5 rounded-2xl bg-amber-400 text-zinc-950 font-black text-sm active:scale-[0.98] transition"
          >
            Start 2nd Innings →
          </button>
          <button
            type="button"
            onClick={() => {
              const topBat = [...Object.values(state.batters)].sort((a, b) => b.runs - a.runs)[0];
              const topBowl = [...Object.values(state.bowlers)].sort(
                (a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded
              )[0];
              const lines = [
                `⏸️ *TEAM ELITE — INNINGS BREAK*`,
                `📍 ${match.groundNameSnapshot}`,
                ``,
                `*${sideName(innMeta.battingSide)}:* ${state.runs}/${state.wickets} (${state.oversText}/${match.oversLimit} ov)`,
                ...(topBat && topBat.runs > 0
                  ? [`🏏 Top Batter: *${playerName(topBat.playerId)}* ${topBat.runs}(${topBat.balls})`]
                  : []),
                ...(topBowl && (topBowl.wickets > 0 || topBowl.legalBalls > 0)
                  ? [`🎳 Top Bowler: *${playerName(topBowl.playerId)}* ${topBowl.wickets}/${topBowl.runsConceded} (${topBowl.oversText})`]
                  : []),
                ``,
                `🎯 *${sideName(innMeta.bowlingSide)} need ${state.runs + 1} runs in ${match.oversLimit} overs!*`,
                `Watch chase live: ${buildLiveMatchUrl(match.id)}`,
              ];
              shareToWhatsApp(lines.join('\n'));
            }}
            className="w-full py-2.5 rounded-xl bg-emerald-500/20 border border-emerald-500/35 text-emerald-300 text-xs font-black flex items-center justify-center gap-1.5"
          >
            <Share2 className="w-3.5 h-3.5" />
            Share Innings Summary (WhatsApp)
          </button>
          <button
            type="button"
            onClick={handleUndo}
            className="w-full py-2.5 rounded-xl bg-zinc-800 text-zinc-300 text-xs font-bold"
          >
            Undo Last Ball
          </button>
        </div>
      )}

      {/* MATCH COMPLETED */}
      {match.status === 'completed' && (
        <div className="rounded-3xl bg-gradient-to-br from-amber-400/20 to-zinc-900 border border-amber-400/50 p-5 text-center space-y-3">
          <p className="text-xs font-black uppercase tracking-widest text-amber-400">
            Match Completed
          </p>
          <h2 className="text-2xl font-black text-white">
            {match.result?.summary || 'Result Saved'}
          </h2>
          {match.result?.winnerSide === 'tie' && onStartSuperOver && (
            <button
              type="button"
              onClick={() => onStartSuperOver(match)}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 text-zinc-950 font-black text-sm shadow-lg shadow-amber-500/25 active:scale-[0.98] transition"
            >
              ⚡ Start 1-Over Super Over!
            </button>
          )}
          <div className="grid grid-cols-3 gap-2 pt-1">
            <button
              type="button"
              onClick={onViewSpectator}
              className="py-3 rounded-xl bg-amber-400 text-zinc-950 font-black text-xs"
            >
              Scorecard
            </button>
            <button
              type="button"
              onClick={() => void downloadMatchPosterPng(match, playerName)}
              className="py-3 rounded-xl bg-zinc-800 border border-amber-400/40 text-amber-400 font-black text-xs"
            >
              Poster PNG
            </button>
            <button
              type="button"
              onClick={() => shareToWhatsApp(formatMatchShareText(match, playerName))}
              className="py-3 rounded-xl bg-emerald-500 text-zinc-950 font-black text-xs"
            >
              WhatsApp
            </button>
          </div>
          <button
            type="button"
            onClick={handleUndo}
            className="w-full py-2 rounded-xl bg-zinc-800 text-zinc-300 text-xs font-semibold"
          >
            Undo Last Ball
          </button>
        </div>
      )}

      {/* OPENING SETUP */}
      {match.status === 'live' && state.needsOpeningSetup && (
        <div className="rounded-2xl bg-zinc-900 border border-amber-400/40 p-4 space-y-3">
          <h3 className="text-sm font-black text-white">
            Pick Openers & Bowler (Inn {match.currentInningsNumber})
          </h3>
          <p className="text-[11px] text-zinc-400">
            Manual selection required for both innings — nothing is auto-fixed.
          </p>
          {openerError && (
            <div className="rounded-xl bg-red-500/15 border border-red-500/30 px-3 py-2 text-xs font-semibold text-red-300">
              {openerError}
            </div>
          )}

          <div className="space-y-2">
            <div>
              <label className="text-[11px] font-bold text-zinc-400">Striker (on strike)</label>
              <select
                value={openStriker}
                onChange={(e) => setOpenStriker(e.target.value)}
                className="w-full mt-1 rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2.5 text-sm text-white"
              >
                <option value="">Choose Striker</option>
                {battingRoster.map((id) => (
                  <option key={id} value={id}>
                    {playerName(id)}
                    {match.commonPlayerId === id ? ' (Common)' : ''}
                  </option>
                ))}
              </select>
            </div>

            {!match.rules.lastManStands && (
              <div>
                <label className="text-[11px] font-bold text-zinc-400">Non-Striker</label>
                <select
                  value={openNonStriker}
                  onChange={(e) => setOpenNonStriker(e.target.value)}
                  className="w-full mt-1 rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2.5 text-sm text-white"
                >
                  <option value="">Choose Non-Striker</option>
                  {battingRoster
                    .filter((id) => id !== openStriker)
                    .map((id) => (
                      <option key={id} value={id}>
                        {playerName(id)}
                        {match.commonPlayerId === id ? ' (Common)' : ''}
                      </option>
                    ))}
                </select>
              </div>
            )}

            <div>
              <label className="text-[11px] font-bold text-zinc-400">
                Opening Bowler (WK can bowl too!)
              </label>
              <select
                value={openBowler}
                onChange={(e) => {
                  const nextBowler = e.target.value;
                  setOpenBowler(nextBowler);
                  if (nextBowler && nextBowler === openWK) {
                    setOpenWK('');
                  }
                }}
                className="w-full mt-1 rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2.5 text-sm text-white"
              >
                <option value="">Choose Bowler</option>
                {availableBowlers.map((id) => (
                  <option key={id} value={id}>
                    {playerName(id)}
                    {match.commonPlayerId === id ? ' (Common)' : ''}
                    {openWK === id ? ' (WK)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[11px] font-bold text-zinc-400">
                Wicket-Keeper (Optional)
              </label>
              <select
                value={openWK}
                onChange={(e) => setOpenWK(e.target.value)}
                className="w-full mt-1 rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2.5 text-sm text-white"
              >
                <option value="">None / Rotating</option>
                {bowlingRoster
                  .filter((id) => id !== openBowler)
                  .map((id) => (
                    <option key={id} value={id}>
                      {playerName(id)}
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={handleConfirmOpeners}
            className="w-full py-3 rounded-xl bg-amber-400 text-zinc-950 font-black text-sm"
          >
            Start Over 1
          </button>
        </div>
      )}

      {/* NEXT BATTER PROMPT */}
      {match.status === 'live' && !state.needsOpeningSetup && state.needsNewBatter && (
        <div className="rounded-2xl bg-zinc-900 border border-amber-400/50 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-white">Pick Next Batter</h3>
            {state.commonPlayerDueToBat && match.commonPlayerId && (
              <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-400 text-zinc-950">
                Common Due!
              </span>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {availableNextBatters.map((id) => {
              const isCommon = match.commonPlayerId === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSelectNewBatter(id)}
                  className={`px-3.5 py-2.5 rounded-xl text-xs font-black border transition ${
                    isCommon && state.commonPlayerDueToBat
                      ? 'bg-amber-400 text-zinc-950 border-amber-400 ring-2 ring-amber-400/40'
                      : 'bg-zinc-950 text-white border-zinc-700 hover:border-amber-400'
                  }`}
                >
                  {playerName(id)}
                  {isCommon ? ' (Common)' : ''}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setShowLatePlayerModal(true)}
              className="px-3 py-2.5 rounded-xl text-xs font-bold border border-dashed border-amber-400/50 text-amber-400"
            >
              + Late Player
            </button>
          </div>
        </div>
      )}

      {/* NEXT BOWLER PROMPT */}
      {match.status === 'live' &&
        !state.needsOpeningSetup &&
        !state.needsNewBatter &&
        state.needsNewBowler && (
          <div className="rounded-2xl bg-zinc-900 border border-amber-400/50 p-4 space-y-3">
            <h3 className="text-sm font-black text-white">
              Over Complete! Pick Next Bowler
            </h3>
            <p className="text-[11px] text-zinc-400">
              Wicket-keeper & Common player can bowl — if the WK bowls, WK clears automatically so you can assign a new keeper.
            </p>
            <div className="flex flex-wrap gap-2">
              {availableBowlers.map((id) => {
                const bowledLast = state.lastCompletedOverBowlerId === id;
                const isWK = innMeta.wicketKeeperId === id;
                const isCommon = match.commonPlayerId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleSelectNewBowler(id)}
                    className={`px-3.5 py-2.5 rounded-xl text-xs font-bold border transition ${
                      bowledLast
                        ? 'bg-zinc-950 text-zinc-500 border-zinc-800'
                        : 'bg-zinc-950 text-white border-zinc-700 hover:border-amber-400'
                    }`}
                  >
                    {playerName(id)}
                    {isWK ? ' (WK)' : ''}
                    {isCommon ? ' (C)' : ''}
                    {bowledLast ? ' • prev' : ''}
                  </button>
                );
              })}
            </div>
          </div>
        )}

      {/* ACTIVE BATTERS & BOWLER */}
      {match.status === 'live' && !state.needsOpeningSetup && (
        <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="grid grid-cols-2 gap-2 flex-1 min-w-0">
              <div className="rounded-xl bg-zinc-950 border border-amber-400/50 px-3 py-2 min-w-0 shadow-sm">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[9px] font-black uppercase tracking-wider text-amber-400 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
                    On Strike
                  </span>
                </div>
                <div className="text-xs font-black text-white truncate mt-0.5">
                  {effectiveStrikerId ? `${playerName(effectiveStrikerId)} *` : '—'}
                </div>
                <div className="text-sm font-black text-amber-400 tabular-nums">
                  {strikerStats?.runs ?? 0}
                  <span className="text-xs font-medium text-zinc-400 ml-1">
                    ({strikerStats?.balls ?? 0})
                  </span>
                </div>
              </div>
              <div className="rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 min-w-0">
                <div className="text-[9px] font-bold uppercase tracking-wider text-zinc-500">
                  Non-Striker
                </div>
                <div className="text-xs font-bold text-zinc-300 truncate mt-0.5">
                  {effectiveNonStrikerId ? playerName(effectiveNonStrikerId) : 'Last Man'}
                </div>
                <div className="text-sm font-black text-zinc-200 tabular-nums">
                  {nonStrikerStats?.runs ?? 0}
                  <span className="text-xs font-medium text-zinc-500 ml-1">
                    ({nonStrikerStats?.balls ?? 0})
                  </span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSwapStrike}
              title="Swap Strike"
              className="p-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-amber-400 shrink-0 active:scale-95 transition"
            >
              <ArrowLeftRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center justify-between text-xs px-1 pt-0.5 gap-2">
            <span className="text-zinc-300 font-semibold truncate">
              🎳 {state.currentBowlerId ? playerName(state.currentBowlerId) : 'Pick Bowler'}
              {state.currentBowlerId && innMeta.wicketKeeperId === state.currentBowlerId
                ? ' (WK)'
                : ''}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              {bowlerStats && (
                <span className="font-bold text-amber-400 tabular-nums">
                  {bowlerStats.wickets}-{bowlerStats.runsConceded} ({bowlerStats.oversText})
                </span>
              )}
              <button
                type="button"
                onClick={() => setShowMidOverBowlerModal(true)}
                className="px-2 py-0.5 rounded-lg bg-zinc-950 border border-zinc-700 text-[10px] font-bold text-sky-400 hover:border-sky-400"
              >
                Change
              </button>
            </div>
          </div>
          {/* Live Pre-Ball Matchup Card (CricViz Style) */}
          {effectiveStrikerId && state.currentBowlerId && (() => {
            const pool = allMatches.length > 0 ? allMatches : [match];
            const h2h = computeHeadToHead(pool).find(
              (r) => r.batterId === effectiveStrikerId && r.bowlerId === state.currentBowlerId
            );
            if (!h2h || h2h.balls === 0) return null;
            return (
              <div className="flex items-center justify-between rounded-xl bg-amber-400/10 border border-amber-400/25 px-2.5 py-1 text-[10px]">
                <span className="font-bold text-amber-300 truncate">
                  ⚔️ {playerName(effectiveStrikerId)} vs {playerName(state.currentBowlerId)}
                </span>
                <span className="font-black text-white tabular-nums shrink-0 ml-2">
                  {h2h.runs} ({h2h.balls}b) • <span className="text-red-400">{h2h.dismissals}W</span>
                </span>
              </div>
            );
          })()}

          {/* Live Projected Score (Innings 1) */}
          {state.inningsNumber === 1 && !state.isInningsComplete && state.legalBalls > 0 && (() => {
            const remOv = state.ballsRemaining / (state.ballsPerOver || 6);
            const atCur = Math.round(state.runs + state.crr * remOv);
            const atPlus2 = Math.round(state.runs + (state.crr + 2) * remOv);
            return (
              <div className="flex items-center justify-between text-[10px] text-zinc-400 px-1">
                <span>Projected total</span>
                <span className="font-bold text-amber-300 tabular-nums">
                  {atCur} (curr) • {atPlus2} (+2 rpo)
                </span>
              </div>
            );
          })()}
        </div>
      )}

      {/* LAST-OVER DRAMA BANNER */}
      {match.status === 'live' &&
        !state.isInningsComplete &&
        state.legalBalls >= (match.oversLimit - 1) * state.ballsPerOver &&
        match.oversLimit >= 2 && (
          <div className="rounded-2xl bg-gradient-to-r from-red-500/20 via-amber-400/20 to-red-500/20 border border-amber-400/50 px-3.5 py-2 flex items-center justify-between text-xs">
            <span className="font-black uppercase tracking-wider text-amber-300">
              🔥 Final Over Drama!
            </span>
            <span className="font-bold text-white tabular-nums">
              {state.target !== undefined
                ? `Need ${state.runsNeeded} off ${state.ballsRemaining}b`
                : `${state.ballsRemaining} balls left`}
            </span>
          </div>
        )}

      {/* ONE-HANDED SCORING PAD */}
      {match.status === 'live' && !state.needsOpeningSetup && (
        <div className="space-y-2">
          {/* Optional quick shot direction for Wagon Wheel */}
          <div className="flex items-center gap-1.5">
            <span className="text-[9px] font-bold uppercase text-zinc-500 shrink-0">
              Shot:
            </span>
            {([
              { id: 'straight' as ShotZone, label: 'Straight' },
              { id: 'off' as ShotZone, label: 'Off' },
              { id: 'leg' as ShotZone, label: 'Leg' },
              { id: 'behind' as ShotZone, label: 'Behind' },
            ]).map((z) => (
              <button
                key={z.id}
                type="button"
                onClick={() =>
                  setSelectedShotZone((prev) => (prev === z.id ? undefined : z.id))
                }
                className={`flex-1 py-1 rounded-lg text-[10px] font-bold border transition ${
                  selectedShotZone === z.id
                    ? 'bg-amber-400 text-zinc-950 border-amber-400'
                    : 'bg-zinc-900 text-zinc-400 border-zinc-800'
                }`}
              >
                {z.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2">
            {[0, 1, 2, 3, 4, 6].map((r) => (
              <button
                key={r}
                type="button"
                disabled={!canScore}
                onClick={() => recordBall(r, 'none', 0, true)}
                className={`score-btn h-16 rounded-2xl text-2xl font-black tabular-nums border disabled:opacity-30 ${
                  r === 6
                    ? 'bg-emerald-400 text-zinc-950 border-emerald-300 shadow-lg shadow-emerald-500/15'
                    : r === 4
                    ? 'bg-sky-400 text-zinc-950 border-sky-300 shadow-lg shadow-sky-500/15'
                    : r === 0
                    ? 'bg-zinc-900 text-zinc-200 border-zinc-700'
                    : 'bg-zinc-800 text-white border-zinc-700'
                }`}
              >
                {r}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-4 gap-2">
            <button
              type="button"
              disabled={!canScore}
              onClick={() => recordBall(0, 'wide', match.rules.wideRuns, false)}
              className="score-btn h-14 rounded-2xl bg-amber-400/20 border border-amber-400/40 text-amber-300 font-black text-sm disabled:opacity-30"
            >
              WD
              <span className="block text-[9px] font-semibold opacity-80">
                +{match.rules.wideRuns}
              </span>
            </button>
            <button
              type="button"
              disabled={!canScore}
              onClick={() => setShowNoBallModal(true)}
              className="score-btn h-14 rounded-2xl bg-orange-500/20 border border-orange-500/40 text-orange-300 font-black text-sm disabled:opacity-30"
            >
              NB
              <span className="block text-[9px] font-semibold opacity-80">
                +{match.rules.noBallRuns}
              </span>
            </button>
            <button
              type="button"
              disabled={!canScore}
              onClick={handleOpenWicket}
              className="score-btn h-14 rounded-2xl bg-red-500 border border-red-400 text-white font-black text-sm shadow-lg shadow-red-500/20 disabled:opacity-30"
            >
              OUT
            </button>
            <button
              type="button"
              disabled={innMeta.events.length === 0}
              onClick={handleUndo}
              className="score-btn h-14 rounded-2xl bg-zinc-900 border border-zinc-700 text-zinc-200 font-bold text-xs flex flex-col items-center justify-center disabled:opacity-30"
            >
              <Undo2 className="w-4 h-4 mb-0.5" />
              Undo
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowMomentModal(true)}
            className="w-full py-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-xs font-bold text-amber-400 flex items-center justify-center gap-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Log Gully Moment
          </button>
        </div>
      )}

      {/* WICKET MODAL */}
      {showWicketModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end justify-center p-0 sm:p-4">
          <div className="w-full max-w-lg rounded-t-3xl bg-zinc-950 border border-zinc-800 p-5 space-y-4 safe-bottom">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-red-400">Wicket! How Out?</h3>
              <button type="button" onClick={() => setShowWicketModal(false)} className="text-zinc-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {WICKET_OPTIONS.map((w) => (
                <button
                  key={w.type}
                  type="button"
                  onClick={() => setWicketType(w.type)}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold border ${
                    wicketType === w.type
                      ? 'bg-red-500 text-white border-red-400'
                      : 'bg-zinc-900 text-zinc-200 border-zinc-800'
                  }`}
                >
                  {w.label}
                </button>
              ))}
            </div>
            <div>
              <label className="text-[11px] font-bold text-zinc-400">Who is out?</label>
              <div className="grid grid-cols-2 gap-2 mt-1">
                {[effectiveStrikerId, effectiveNonStrikerId]
                  .filter(Boolean)
                  .map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setOutPlayerId(id!)}
                      className={`py-2 rounded-xl text-xs font-bold border ${
                        outPlayerId === id
                          ? 'bg-amber-400 text-zinc-950 border-amber-400'
                          : 'bg-zinc-900 text-zinc-300 border-zinc-800'
                      }`}
                    >
                      {playerName(id!)}
                    </button>
                  ))}
              </div>
            </div>
            {wicketType === 'run_out' && (
              <div>
                <label className="text-[11px] font-bold text-zinc-400">
                  Runs completed before Run Out
                </label>
                <div className="grid grid-cols-4 gap-2 mt-1">
                  {[0, 1, 2, 3].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRunOutRuns(r)}
                      className={`py-2 rounded-xl text-sm font-black border ${
                        runOutRuns === r
                          ? 'bg-amber-400 text-zinc-950 border-amber-400'
                          : 'bg-zinc-900 text-zinc-300 border-zinc-800'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {WICKET_OPTIONS.find((w) => w.type === wicketType)?.needsFielder && (
              <div>
                <label className="text-[11px] font-bold text-zinc-400">Fielder / Catcher</label>
                <select
                  value={fielderId}
                  onChange={(e) => setFielderId(e.target.value)}
                  className="w-full mt-1 rounded-xl bg-zinc-900 border border-zinc-800 px-3 py-2 text-xs text-white"
                >
                  <option value="">None / Guest</option>
                  {bowlingRoster.map((id) => (
                    <option key={id} value={id}>
                      {playerName(id)}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <button
              type="button"
              onClick={handleConfirmWicket}
              className="w-full py-3.5 rounded-2xl bg-red-500 text-white font-black text-sm"
            >
              Confirm Wicket
            </button>
          </div>
        </div>
      )}

      {/* NO-BALL MODAL */}
      {showNoBallModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end justify-center p-0 sm:p-4">
          <div className="w-full max-w-lg rounded-t-3xl bg-zinc-950 border border-zinc-800 p-5 space-y-4 safe-bottom">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-orange-400">
                No-Ball (Extra +{match.rules.noBallRuns}, Re-bowl)
              </h3>
              <button type="button" onClick={() => setShowNoBallModal(false)} className="text-zinc-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-zinc-400">Runs scored off the bat on this No-Ball:</p>
            <div className="grid grid-cols-3 gap-2">
              {[0, 1, 2, 3, 4, 6].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    recordBall(r, 'noball', match.rules.noBallRuns, false);
                    setShowNoBallModal(false);
                  }}
                  className="py-3.5 rounded-xl bg-zinc-900 border border-zinc-700 text-white font-black text-lg hover:border-orange-400"
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* FIX WRONG PLAYER MODAL (preserves all runs & balls!) */}
      {showFixPlayerModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end justify-center p-0 sm:p-4">
          <div className="w-full max-w-lg rounded-t-3xl bg-zinc-950 border border-sky-400/40 p-5 space-y-4 safe-bottom">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-sky-400">
                Fix Wrong Player (Keep All Runs!)
              </h3>
              <button
                type="button"
                onClick={() => setShowFixPlayerModal(false)}
                className="text-zinc-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-zinc-400">
              Replaces the wrong batter/bowler across this entire innings — every single run, ball, boundary & wicket stays intact!
            </p>
            <div className="space-y-2.5">
              <div>
                <label className="text-[11px] font-bold text-zinc-400">
                  Wrong player currently selected
                </label>
                <select
                  value={fixWrongId}
                  onChange={(e) => setFixWrongId(e.target.value)}
                  className="w-full mt-1 rounded-xl bg-zinc-900 border border-zinc-800 px-3 py-2.5 text-sm text-white"
                >
                  <option value="">Choose wrong player</option>
                  {Array.from(
                    new Set([
                      ...state.batterOrder,
                      ...state.bowlerOrder,
                      ...(effectiveStrikerId ? [effectiveStrikerId] : []),
                      ...(effectiveNonStrikerId ? [effectiveNonStrikerId] : []),
                      ...(state.currentBowlerId ? [state.currentBowlerId] : []),
                    ])
                  ).map((id) => (
                    <option key={id} value={id}>
                      {playerName(id)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold text-zinc-400">
                  Replace with correct player
                </label>
                <select
                  value={fixRightId}
                  onChange={(e) => setFixRightId(e.target.value)}
                  className="w-full mt-1 rounded-xl bg-zinc-900 border border-zinc-800 px-3 py-2.5 text-sm text-white"
                >
                  <option value="">Choose correct player</option>
                  {allPlayers
                    .filter((p) => p.id !== fixWrongId)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>
            <button
              type="button"
              disabled={!fixWrongId || !fixRightId || fixWrongId === fixRightId}
              onClick={handleConfirmFixPlayer}
              className="w-full py-3.5 rounded-2xl bg-sky-400 text-zinc-950 font-black text-sm disabled:opacity-40"
            >
              Replace Player & Keep Score
            </button>
          </div>
        </div>
      )}

      {/* LATE PLAYER MODAL */}
      {showLatePlayerModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end justify-center p-0 sm:p-4">
          <div className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-t-3xl bg-zinc-950 border border-zinc-800 p-5 space-y-4 safe-bottom">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-white">Add Late Arrival Player</h3>
              <button type="button" onClick={() => setShowLatePlayerModal(false)} className="text-zinc-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {([
                { id: 'A' as const, label: match.teamA.name },
                { id: 'B' as const, label: match.teamB.name },
                { id: 'common' as const, label: 'Common' },
              ]).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setLateSide(s.id)}
                  className={`py-2 px-2 rounded-xl text-xs font-bold border truncate ${
                    lateSide === s.id
                      ? 'bg-amber-400 text-zinc-950 border-amber-400'
                      : 'bg-zinc-900 text-zinc-300 border-zinc-800'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>

            {uncheckedSquad.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold uppercase text-zinc-400">
                  From Team Elite Squad
                </p>
                <div className="flex flex-wrap gap-2">
                  {uncheckedSquad.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleAddLateExisting(p.id)}
                      className="px-3 py-2 rounded-xl bg-zinc-900 border border-zinc-700 text-xs font-bold text-white hover:border-amber-400"
                    >
                      + {p.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2 pt-2 border-t border-zinc-800">
              <p className="text-[11px] font-bold uppercase text-zinc-400">
                Or Add Brand-New Player
              </p>
              <div className="flex gap-2">
                <input
                  value={lateNewName}
                  onChange={(e) => setLateNewName(e.target.value)}
                  placeholder="Player name"
                  className="flex-1 rounded-xl bg-zinc-900 border border-zinc-800 px-3 py-2.5 text-sm text-white"
                />
                <button
                  type="button"
                  onClick={handleCreateAndAddLate}
                  className="px-4 rounded-xl bg-amber-400 text-zinc-950 font-black text-xs"
                >
                  Add
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* OVERS ADJUST MODAL */}
      {showOversModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end justify-center p-0 sm:p-4">
          <div className="w-full max-w-lg rounded-t-3xl bg-zinc-950 border border-zinc-800 p-5 space-y-4 safe-bottom">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-white">Adjust Match Overs</h3>
              <button type="button" onClick={() => setShowOversModal(false)} className="text-zinc-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex items-center justify-center gap-4">
              <button
                type="button"
                onClick={() => setTempOvers((v) => Math.max(1, v - 1))}
                className="w-12 h-12 rounded-xl bg-zinc-900 border border-zinc-700 text-xl font-black text-white"
              >
                -
              </button>
              <span className="text-4xl font-black text-amber-400 tabular-nums w-16 text-center">
                {tempOvers}
              </span>
              <button
                type="button"
                onClick={() => setTempOvers((v) => v + 1)}
                className="w-12 h-12 rounded-xl bg-zinc-900 border border-zinc-700 text-xl font-black text-white"
              >
                +
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                onUpdateMatch(adjustMatchOvers(match, tempOvers));
                setShowOversModal(false);
              }}
              className="w-full py-3 rounded-xl bg-amber-400 text-zinc-950 font-black text-sm"
            >
              Update Overs
            </button>
          </div>
        </div>
      )}

      {/* WK MODAL */}
      {showWKModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end justify-center p-0 sm:p-4">
          <div className="w-full max-w-lg rounded-t-3xl bg-zinc-950 border border-zinc-800 p-5 space-y-3 safe-bottom">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-white">Change Wicket-Keeper</h3>
              <button type="button" onClick={() => setShowWKModal(false)} className="text-zinc-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-zinc-400">
              The active bowler cannot be Wicket-Keeper at the same time.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  updateCurrentInningsMeta({ wicketKeeperId: undefined });
                  setShowWKModal(false);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold border ${
                  !innMeta.wicketKeeperId
                    ? 'bg-amber-400 text-zinc-950 border-amber-400'
                    : 'bg-zinc-900 text-zinc-300 border-zinc-800'
                }`}
              >
                None / Rotating
              </button>
              {bowlingRoster.map((id) => {
                const isActiveBowler = state.currentBowlerId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={isActiveBowler}
                    onClick={() => {
                      if (isActiveBowler) return;
                      updateCurrentInningsMeta({ wicketKeeperId: id });
                      setShowWKModal(false);
                    }}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold border ${
                      isActiveBowler
                        ? 'bg-zinc-900/50 text-zinc-500 border-zinc-800 cursor-not-allowed opacity-60'
                        : innMeta.wicketKeeperId === id
                          ? 'bg-amber-400 text-zinc-950 border-amber-400'
                          : 'bg-zinc-900 text-white border-zinc-800'
                    }`}
                  >
                    {playerName(id)}
                    {isActiveBowler ? ' (Bowling)' : ''}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* MID-OVER BOWLER CHANGE MODAL */}
      {showMidOverBowlerModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end justify-center p-0 sm:p-4">
          <div className="w-full max-w-lg rounded-t-3xl bg-zinc-950 border border-sky-400/40 p-5 space-y-3 safe-bottom">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-sky-400">
                Change Bowler Mid-Over ({state.oversText})
              </h3>
              <button
                type="button"
                onClick={() => setShowMidOverBowlerModal(false)}
                className="text-zinc-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-zinc-400">
              Let another bowler finish the remaining balls of this over! Each bowler gets exact credit for the balls they bowled.
            </p>
            <div className="flex flex-wrap gap-2">
              {availableBowlers.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    const patch: Partial<typeof innMeta> = { currentBowlerId: id };
                    if (innMeta.wicketKeeperId === id) {
                      patch.wicketKeeperId = undefined;
                    }
                    updateCurrentInningsMeta(patch);
                    setShowMidOverBowlerModal(false);
                  }}
                  className={`px-3.5 py-2.5 rounded-xl text-xs font-bold border ${
                    state.currentBowlerId === id
                      ? 'bg-sky-400 text-zinc-950 border-sky-400'
                      : 'bg-zinc-900 text-white border-zinc-800 hover:border-sky-400'
                  }`}
                >
                  {playerName(id)}
                  {innMeta.wicketKeeperId === id ? ' (WK)' : ''}
                  {match.commonPlayerId === id ? ' (C)' : ''}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* GULLY MOMENT MODAL */}
      {showMomentModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end justify-center p-0 sm:p-4">
          <div className="w-full max-w-lg rounded-t-3xl bg-zinc-950 border border-zinc-800 p-5 space-y-3 safe-bottom">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-amber-400">Log Gully Moment / Count</h3>
              <button type="button" onClick={() => setShowMomentModal(false)} className="text-zinc-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase text-zinc-400">
                Player (optional — for Dropped Catch / Lost Ball count)
              </label>
              <select
                value={momentPlayerId}
                onChange={(e) => setMomentPlayerId(e.target.value)}
                className="w-full mt-1 rounded-xl bg-zinc-900 border border-zinc-800 px-3 py-2 text-xs text-white"
              >
                <option value="">None / Team moment</option>
                {allPlayers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <input
              value={momentNote}
              onChange={(e) => setMomentNote(e.target.value)}
              placeholder="Optional note (e.g. Straight past the gate!)"
              className="w-full rounded-xl bg-zinc-900 border border-zinc-800 px-3 py-2 text-xs text-white"
            />
            <div className="flex flex-wrap gap-2">
              {GULLY_MOMENT_PRESETS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => handleAddGullyMoment(tag)}
                  className={`px-3 py-2 rounded-xl border text-xs font-bold ${
                    tag === 'Dropped catch' || tag === 'Lost ball'
                      ? 'bg-rose-500/15 border-rose-400/40 text-rose-300'
                      : 'bg-zinc-900 border-zinc-700 text-white hover:border-amber-400'
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

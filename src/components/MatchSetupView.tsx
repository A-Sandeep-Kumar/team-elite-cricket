import { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Coins,
  MapPin,
  Plus,
  Scale,
  Shuffle,
  UserPlus,
  Users,
} from 'lucide-react';
import type { AppDatabase, Match, Player } from '../types';
import { generateId } from '../engine/defaults';
import { computeCareerStats } from '../engine/scoringEngine';
import { CoinTossModal } from './CoinTossModal';

interface MatchSetupViewProps {
  db: AppDatabase;
  preselectedPlayerIds?: string[] | null;
  onAddPlayer: (player: Player) => void;
  onAddGround: (name: string) => string;
  onCreateMatch: (match: Match) => void;
  onCancel: () => void;
}

export function MatchSetupView({
  db,
  preselectedPlayerIds,
  onAddPlayer,
  onAddGround,
  onCreateMatch,
  onCancel,
}: MatchSetupViewProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1: Match Info
  const [title, setTitle] = useState(
    `Match #${db.matches.length + 1}`
  );
  const [groundId, setGroundId] = useState(db.grounds[0]?.id || '');
  const [newGroundName, setNewGroundName] = useState('');
  const [oversLimit, setOversLimit] = useState(5);
  const [ballsPerOver, setBallsPerOver] = useState(6);

  // Step 2: Attendance & Split
  const [presentIds, setPresentIds] = useState<string[]>(
    preselectedPlayerIds && preselectedPlayerIds.length > 0
      ? preselectedPlayerIds
      : db.players.map((p) => p.id)
  );
  const [teamAIds, setTeamAIds] = useState<string[]>([]);
  const [teamBIds, setTeamBIds] = useState<string[]>([]);
  const [commonPlayerId, setCommonPlayerId] = useState<string | null>(null);
  const [commonBatAfterWickets, setCommonBatAfterWickets] = useState<number>(1); // 1 = 1 Down
  const [teamAName, setTeamAName] = useState('Team A');
  const [teamBName, setTeamBName] = useState('Team B');
  const [quickPlayerName, setQuickPlayerName] = useState('');

  // Step 3: Rules & Toss
  const [selectedRuleIds, setSelectedRuleIds] = useState<string[]>(
    db.rules.filter((r) => r.enabledByDefault).map((r) => r.id)
  );
  const [wideRuns, setWideRuns] = useState(0);
  const [noBallRuns, setNoBallRuns] = useState(0);
  const [tossWinnerSide, setTossWinnerSide] = useState<'A' | 'B'>('A');
  const [tossDecision, setTossDecision] = useState<'bat' | 'bowl'>('bat');
  const [showCoinToss, setShowCoinToss] = useState(false);
  const [error, setError] = useState('');

  const playerName = (id: string) =>
    db.players.find((p) => p.id === id)?.name || 'Player';

  const handleQuickAddGround = () => {
    const name = newGroundName.trim();
    if (!name) return;
    const id = onAddGround(name);
    setGroundId(id);
    setNewGroundName('');
  };

  const handleQuickAddPlayer = () => {
    const name = quickPlayerName.trim();
    if (!name) return;
    const p: Player = {
      id: generateId('pl'),
      name,
      role: 'all-rounder',
      createdAt: new Date().toISOString(),
    };
    onAddPlayer(p);
    setPresentIds((prev) => [...prev, p.id]);
    setQuickPlayerName('');
  };

  const togglePresent = (id: string) => {
    setPresentIds((prev) => {
      const exists = prev.includes(id);
      if (exists) {
        setTeamAIds((a) => a.filter((x) => x !== id));
        setTeamBIds((b) => b.filter((x) => x !== id));
        if (commonPlayerId === id) setCommonPlayerId(null);
        return prev.filter((x) => x !== id);
      }
      return [...prev, id];
    });
  };

  const assignSide = (id: string, side: 'A' | 'B' | 'common') => {
    setTeamAIds((a) => a.filter((x) => x !== id));
    setTeamBIds((b) => b.filter((x) => x !== id));
    if (side === 'common') {
      setCommonPlayerId(id);
    } else {
      if (commonPlayerId === id) setCommonPlayerId(null);
      if (side === 'A') setTeamAIds((a) => [...a, id]);
      if (side === 'B') setTeamBIds((b) => [...b, id]);
    }
  };

  const handleAutoBalance = () => {
    const pool = [...presentIds];
    if (pool.length < 2) {
      setError('Mark at least 2 players present first.');
      return;
    }
    // Sort by MVP rating with tiny jitter so squads feel fresh
    pool.sort((a, b) => {
      const ma = computeCareerStats(a, db.matches).mvpPoints;
      const mb = computeCareerStats(b, db.matches).mvpPoints;
      return mb - ma + (Math.random() - 0.5) * 4;
    });

    let nextCommon: string | null = null;
    if (pool.length >= 3 && pool.length % 2 === 1) {
      nextCommon = pool.pop() || null;
    }

    const nextA: string[] = [];
    const nextB: string[] = [];
    pool.forEach((id, idx) => {
      // Snake draft for fairness
      const round = Math.floor(idx / 2);
      const putA = round % 2 === 0 ? idx % 2 === 0 : idx % 2 === 1;
      if (putA) nextA.push(id);
      else nextB.push(id);
    });

    setTeamAIds(nextA);
    setTeamBIds(nextB);
    setCommonPlayerId(nextCommon);
    if (nextA[0]) setTeamAName(`${playerName(nextA[0])}'s XI`);
    if (nextB[0]) setTeamBName(`${playerName(nextB[0])}'s XI`);
    setError('');
  };

  const toggleRule = (ruleId: string) => {
    const rule = db.rules.find((r) => r.id === ruleId);
    setSelectedRuleIds((prev) => {
      const isOn = prev.includes(ruleId);
      const next = isOn ? prev.filter((id) => id !== ruleId) : [...prev, ruleId];
      if (rule?.effectKind === 'extras_zero' && !isOn) {
        setWideRuns(0);
        setNoBallRuns(0);
      }
      return next;
    });
  };

  const goToStep2 = () => {
    if (!groundId && !newGroundName.trim()) {
      setError('Pick or add a ground first.');
      return;
    }
    if (!groundId && newGroundName.trim()) {
      const id = onAddGround(newGroundName.trim());
      setGroundId(id);
      setNewGroundName('');
    }
    setError('');
    setStep(2);
  };

  const goToStep3 = () => {
    const aCount = teamAIds.length + (commonPlayerId ? 1 : 0);
    const bCount = teamBIds.length + (commonPlayerId ? 1 : 0);
    if (teamAIds.length === 0 || teamBIds.length === 0) {
      // If user didn't manually split yet, auto-split for convenience
      if (presentIds.length >= 2) {
        setError('Tap "Auto-Balance" or assign players to Team A & Team B.');
        return;
      }
      setError('Add at least 2 players to start a match.');
      return;
    }
    if (aCount < 1 || bCount < 1) {
      setError('Both teams need at least 1 player.');
      return;
    }
    setError('');
    setStep(3);
  };

  const handleStartMatch = () => {
    const ground = db.grounds.find((g) => g.id === groundId);
    const lastManStands = db.rules.some(
      (r) => selectedRuleIds.includes(r.id) && r.effectKind === 'last_man_stands'
    );
    const snapshots = db.rules
      .filter((r) => selectedRuleIds.includes(r.id))
      .map((r) => ({
        id: r.id,
        name: r.name,
        shortTag: r.shortTag,
        category: r.category,
        description: r.description,
      }));

    const battingSide: 'A' | 'B' =
      tossDecision === 'bat'
        ? tossWinnerSide
        : tossWinnerSide === 'A'
        ? 'B'
        : 'A';
    const bowlingSide: 'A' | 'B' = battingSide === 'A' ? 'B' : 'A';
    const now = new Date().toISOString();

    const match: Match = {
      id: generateId('match'),
      title: title.trim() || `Match #${db.matches.length + 1}`,
      date: now.slice(0, 10),
      groundId: groundId || 'default_ground',
      groundNameSnapshot: ground?.name || 'Local Ground',
      oversLimit: Math.max(1, oversLimit),
      teamA: {
        name: teamAName.trim() || 'Team A',
        captainId: teamAIds[0],
        playerIds: teamAIds,
      },
      teamB: {
        name: teamBName.trim() || 'Team B',
        captainId: teamBIds[0],
        playerIds: teamBIds,
      },
      commonPlayerId,
      commonBatAfterWickets,
      tossWinnerSide,
      tossDecision,
      rules: {
        wideRuns,
        noBallRuns,
        ballsPerOver,
        lastManStands,
        activeRuleIds: selectedRuleIds,
        ruleSnapshots: snapshots,
      },
      innings: [
        {
          inningsNumber: 1,
          battingSide,
          bowlingSide,
          events: [],
        },
      ],
      currentInningsNumber: 1,
      status: 'live',
      lateArrivals: [],
      gullyMoments: [],
      createdAt: now,
      updatedAt: now,
    };

    onCreateMatch(match);
  };

  return (
    <div className="space-y-4 pb-24">
      {/* Header */}
      <div className="flex items-center justify-between pt-2">
        <button
          type="button"
          onClick={() => (step === 1 ? onCancel() : setStep((s) => (s - 1) as 1 | 2))}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-zinc-300 hover:text-amber-400"
        >
          <ArrowLeft className="w-4 h-4" />
          {step === 1 ? 'Cancel' : 'Back'}
        </button>
        <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
          Step {step} of 3
        </span>
      </div>

      {/* Stepper bar */}
      <div className="grid grid-cols-3 gap-1.5">
        {[1, 2, 3].map((n) => (
          <div
            key={n}
            className={`h-1.5 rounded-full transition-colors ${
              n <= step ? 'bg-amber-400' : 'bg-zinc-800'
            }`}
          />
        ))}
      </div>

      {error && (
        <div className="rounded-xl bg-red-500/15 border border-red-500/30 px-3 py-2 text-xs font-semibold text-red-300">
          {error}
        </div>
      )}

      {/* STEP 1: Ground & Overs */}
      {step === 1 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-xl font-black text-white">New Gully Match</h2>
            <p className="text-xs text-zinc-400">Pick today's ground & overs (changeable mid-match too).</p>
          </div>

          <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-3">
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400">
              Match Name
            </label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
            />
          </div>

          <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-3">
            <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-400">
              <MapPin className="w-3.5 h-3.5 text-amber-400" />
              Ground / Venue
            </label>
            {db.grounds.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {db.grounds.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setGroundId(g.id)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold border transition ${
                      groundId === g.id
                        ? 'bg-amber-400 text-zinc-950 border-amber-400'
                        : 'bg-zinc-950 text-zinc-200 border-zinc-800 hover:border-zinc-600'
                    }`}
                  >
                    {g.name}
                  </button>
                ))}
              </div>
            )}
            <div className="flex gap-2">
              <input
                value={newGroundName}
                onChange={(e) => setNewGroundName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleQuickAddGround()}
                placeholder="Add new ground (e.g. School Ground)"
                className="flex-1 rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
              />
              <button
                type="button"
                onClick={handleQuickAddGround}
                className="px-3 rounded-xl bg-zinc-800 text-amber-400 font-bold text-xs border border-zinc-700"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-3">
            <label className="block text-xs font-bold uppercase tracking-wider text-zinc-400">
              Overs per Innings
            </label>
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setOversLimit((v) => Math.max(1, v - 1))}
                aria-label="Decrease overs"
                className="w-12 h-12 rounded-2xl bg-zinc-950 border border-zinc-800 text-2xl font-black text-white active:scale-95 transition"
              >
                −
              </button>
              <div className="flex-1 max-w-[140px]">
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={99}
                  value={oversLimit}
                  onChange={(e) => {
                    const raw = e.target.value;
                    if (raw === '') return setOversLimit(1);
                    setOversLimit(Math.max(1, Math.min(99, Number(raw) || 1)));
                  }}
                  className="w-full rounded-2xl bg-zinc-950 border border-amber-400/50 px-3 py-2.5 text-3xl font-black text-center text-amber-400 tabular-nums focus:outline-none focus:border-amber-400"
                />
                <p className="text-[10px] text-center text-zinc-500 mt-1 font-semibold">
                  Enter any overs (1–99)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOversLimit((v) => Math.min(99, v + 1))}
                aria-label="Increase overs"
                className="w-12 h-12 rounded-2xl bg-zinc-950 border border-zinc-800 text-2xl font-black text-white active:scale-95 transition"
              >
                +
              </button>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-zinc-800">
              <span className="text-xs text-zinc-400 font-medium">Balls per over</span>
              <div className="flex gap-1.5">
                {[4, 5, 6].map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setBallsPerOver(b)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                      ballsPerOver === b
                        ? 'bg-amber-400 text-zinc-950'
                        : 'bg-zinc-950 text-zinc-400 border border-zinc-800'
                    }`}
                  >
                    {b}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={goToStep2}
            className="w-full py-3.5 rounded-2xl bg-amber-400 text-zinc-950 font-black text-sm active:scale-[0.98] transition"
          >
            Next: Attendance & Teams →
          </button>
        </div>
      )}

      {/* STEP 2: Attendance & Dynamic Team Split */}
      {step === 2 && (
        <div className="space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-xl font-black text-white">Today's Squad</h2>
              <p className="text-xs text-zinc-400">
                Mark who arrived, then split. Late players can join mid-match too!
              </p>
            </div>
            <button
              type="button"
              onClick={handleAutoBalance}
              className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-400 text-zinc-950 font-bold text-xs shadow-md active:scale-95 transition"
            >
              <Shuffle className="w-3.5 h-3.5" />
              Auto-Balance
            </button>
          </div>

          {/* Quick add unexpected player */}
          <div className="flex gap-2">
            <input
              value={quickPlayerName}
              onChange={(e) => setQuickPlayerName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleQuickAddPlayer()}
              placeholder="Quick-add player name (e.g. Sunny)"
              className="flex-1 rounded-xl bg-zinc-900 border border-zinc-800 px-3 py-2.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
            />
            <button
              type="button"
              onClick={handleQuickAddPlayer}
              className="px-3.5 rounded-xl bg-zinc-800 border border-zinc-700 text-amber-400 font-bold text-xs inline-flex items-center gap-1"
            >
              <UserPlus className="w-4 h-4" />
              Add
            </button>
          </div>

          {/* Team Names */}
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-zinc-900 border border-sky-500/30 p-2.5">
              <label className="text-[10px] font-bold uppercase text-sky-400">
                Team A ({teamAIds.length + (commonPlayerId ? 1 : 0)})
              </label>
              <input
                value={teamAName}
                onChange={(e) => setTeamAName(e.target.value)}
                className="w-full bg-transparent text-sm font-bold text-white focus:outline-none mt-0.5"
              />
            </div>
            <div className="rounded-xl bg-zinc-900 border border-rose-500/30 p-2.5">
              <label className="text-[10px] font-bold uppercase text-rose-400">
                Team B ({teamBIds.length + (commonPlayerId ? 1 : 0)})
              </label>
              <input
                value={teamBName}
                onChange={(e) => setTeamBName(e.target.value)}
                className="w-full bg-transparent text-sm font-bold text-white focus:outline-none mt-0.5"
              />
            </div>
          </div>

          {/* Live Team Balance Fairness Meter */}
          {(teamAIds.length > 0 || teamBIds.length > 0) && (() => {
            const powerOf = (ids: string[]) =>
              ids.reduce(
                (sum, id) => sum + 50 + computeCareerStats(id, db.matches).mvpPoints,
                0
              );
            const pA = powerOf(teamAIds);
            const pB = powerOf(teamBIds);
            const total = Math.max(1, pA + pB);
            const pctA = Math.round((pA / total) * 100);
            const pctB = 100 - pctA;
            const diff = Math.abs(pctA - pctB);
            const label =
              diff <= 10
                ? 'Balanced Matchup ✓'
                : pctA > pctB
                ? `${teamAName} favored`
                : `${teamBName} favored`;
            return (
              <div className="rounded-xl bg-zinc-900 border border-zinc-800 px-3 py-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-black uppercase">
                  <span className="text-sky-400">{pctA}% Power</span>
                  <span className={diff <= 10 ? 'text-emerald-400' : 'text-amber-400'}>
                    {label}
                  </span>
                  <span className="text-rose-400">{pctB}% Power</span>
                </div>
                <div className="h-2 rounded-full bg-zinc-950 overflow-hidden flex border border-zinc-800">
                  <div
                    className="h-full bg-sky-400 transition-all duration-300"
                    style={{ width: `${pctA}%` }}
                  />
                  <div
                    className="h-full bg-rose-400 transition-all duration-300"
                    style={{ width: `${pctB}%` }}
                  />
                </div>
              </div>
            );
          })()}

          {/* Player Assignment List */}
          <div className="rounded-2xl bg-zinc-900 border border-zinc-800 divide-y divide-zinc-800/80">
            {db.players.length === 0 ? (
              <div className="p-6 text-center text-xs text-zinc-400">
                <Users className="w-7 h-7 text-zinc-600 mx-auto mb-2" />
                No players yet. Add your Team Elite crew above!
              </div>
            ) : (
              db.players.map((p) => {
                const isPresent = presentIds.includes(p.id);
                const side =
                  commonPlayerId === p.id
                    ? 'common'
                    : teamAIds.includes(p.id)
                    ? 'A'
                    : teamBIds.includes(p.id)
                    ? 'B'
                    : null;

                return (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between gap-2 px-3 py-2.5 ${
                      !isPresent ? 'opacity-50' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => togglePresent(p.id)}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                    >
                      <span
                        className={`w-5 h-5 rounded-md flex items-center justify-center border shrink-0 ${
                          isPresent
                            ? 'bg-amber-400 border-amber-400 text-zinc-950'
                            : 'border-zinc-700 bg-zinc-950'
                        }`}
                      >
                        {isPresent && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-white truncate">{p.name}</div>
                        <div className="text-[10px] text-zinc-400 uppercase">{p.role}</div>
                      </div>
                    </button>

                    {isPresent && (
                      <div className="flex gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => assignSide(p.id, 'A')}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-black border ${
                            side === 'A'
                              ? 'bg-sky-500 text-zinc-950 border-sky-500'
                              : 'bg-zinc-950 text-zinc-400 border-zinc-800'
                          }`}
                        >
                          A
                        </button>
                        <button
                          type="button"
                          onClick={() => assignSide(p.id, 'B')}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-black border ${
                            side === 'B'
                              ? 'bg-rose-500 text-white border-rose-500'
                              : 'bg-zinc-950 text-zinc-400 border-zinc-800'
                          }`}
                        >
                          B
                        </button>
                        <button
                          type="button"
                          onClick={() => assignSide(p.id, 'common')}
                          title="Common / Joker Player"
                          className={`px-2 py-1 rounded-lg text-[11px] font-black border ${
                            side === 'common'
                              ? 'bg-amber-400 text-zinc-950 border-amber-400'
                              : 'bg-zinc-950 text-zinc-400 border-zinc-800'
                          }`}
                        >
                          C
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Common player entry slot */}
          {commonPlayerId && (
            <div className="rounded-2xl bg-amber-400/10 border border-amber-400/30 p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-amber-300">
                  Common Player: {playerName(commonPlayerId)}
                </span>
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300">
                  Both Sides
                </span>
              </div>
              <p className="text-[11px] text-zinc-300">
                When should the Common Player bat?
              </p>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { v: 0, l: 'Opener' },
                  { v: 1, l: '1 Down' },
                  { v: 2, l: '2 Down' },
                  { v: 3, l: '3 Down' },
                ].map((opt) => (
                  <button
                    key={opt.v}
                    type="button"
                    onClick={() => setCommonBatAfterWickets(opt.v)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                      commonBatAfterWickets === opt.v
                        ? 'bg-amber-400 text-zinc-950'
                        : 'bg-zinc-950 text-zinc-300 border border-zinc-800'
                    }`}
                  >
                    {opt.l}
                  </button>
                ))}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={goToStep3}
            className="w-full py-3.5 rounded-2xl bg-amber-400 text-zinc-950 font-black text-sm active:scale-[0.98] transition"
          >
            Next: Rules & Toss →
          </button>
        </div>
      )}

      {/* STEP 3: Custom Rules & Toss */}
      {step === 3 && (
        <div className="space-y-4">
          <div>
            <h2 className="text-xl font-black text-white">Rules & Toss</h2>
            <p className="text-xs text-zinc-400">
              Active rules show live to everyone watching.
            </p>
          </div>

          {/* Extras setting */}
          <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
              Extra Delivery Runs
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <span className="text-xs text-zinc-300 font-semibold">Wide Runs</span>
                <div className="flex gap-1.5">
                  {[0, 1].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setWideRuns(r)}
                      className={`flex-1 py-2 rounded-xl text-xs font-black ${
                        wideRuns === r
                          ? 'bg-amber-400 text-zinc-950'
                          : 'bg-zinc-950 text-zinc-400 border border-zinc-800'
                      }`}
                    >
                      +{r}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <span className="text-xs text-zinc-300 font-semibold">No-Ball Runs</span>
                <div className="flex gap-1.5">
                  {[0, 1].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setNoBallRuns(r)}
                      className={`flex-1 py-2 rounded-xl text-xs font-black ${
                        noBallRuns === r
                          ? 'bg-amber-400 text-zinc-950'
                          : 'bg-zinc-950 text-zinc-400 border border-zinc-800'
                      }`}
                    >
                      +{r}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Custom Rule Engine Toggles */}
          <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <Scale className="w-3.5 h-3.5 text-amber-400" />
              Gully Rule Engine
            </h3>
            <div className="space-y-2">
              {db.rules.map((rule) => {
                const active = selectedRuleIds.includes(rule.id);
                return (
                  <button
                    key={rule.id}
                    type="button"
                    onClick={() => toggleRule(rule.id)}
                    className={`w-full text-left flex items-start justify-between gap-2 rounded-xl p-3 border transition ${
                      active
                        ? 'bg-amber-400/10 border-amber-400/40'
                        : 'bg-zinc-950 border-zinc-800'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-white">{rule.name}</span>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-zinc-800 text-amber-400">
                          {rule.shortTag}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400 mt-0.5">{rule.description}</p>
                    </div>
                    <span
                      className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 mt-0.5 border ${
                        active
                          ? 'bg-amber-400 border-amber-400 text-zinc-950'
                          : 'border-zinc-700'
                      }`}
                    >
                      {active && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Toss */}
          <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">Toss</h3>
              <button
                type="button"
                onClick={() => setShowCoinToss(true)}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-400/15 border border-amber-400/40 text-[11px] font-black text-amber-400 active:scale-95 transition"
              >
                <Coins className="w-3.5 h-3.5" />
                Flip Coin
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTossWinnerSide('A')}
                className={`py-2.5 px-2 rounded-xl text-xs font-bold border truncate ${
                  tossWinnerSide === 'A'
                    ? 'bg-sky-500 text-zinc-950 border-sky-500'
                    : 'bg-zinc-950 text-zinc-300 border-zinc-800'
                }`}
              >
                {teamAName}
              </button>
              <button
                type="button"
                onClick={() => setTossWinnerSide('B')}
                className={`py-2.5 px-2 rounded-xl text-xs font-bold border truncate ${
                  tossWinnerSide === 'B'
                    ? 'bg-rose-500 text-white border-rose-500'
                    : 'bg-zinc-950 text-zinc-300 border-zinc-800'
                }`}
              >
                {teamBName}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(['bat', 'bowl'] as const).map((dec) => (
                <button
                  key={dec}
                  type="button"
                  onClick={() => setTossDecision(dec)}
                  className={`py-2 rounded-xl text-xs font-bold uppercase border ${
                    tossDecision === dec
                      ? 'bg-amber-400 text-zinc-950 border-amber-400'
                      : 'bg-zinc-950 text-zinc-300 border-zinc-800'
                  }`}
                >
                  Chose to {dec}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={handleStartMatch}
            className="w-full py-4 rounded-2xl bg-gradient-to-r from-amber-400 to-amber-500 text-zinc-950 font-black text-base shadow-xl shadow-amber-500/20 active:scale-[0.98] transition"
          >
            🏏 Start Live Match
          </button>
        </div>
      )}

      {showCoinToss && (
        <CoinTossModal
          teamAName={teamAName.trim() || 'Team A'}
          teamBName={teamBName.trim() || 'Team B'}
          onResult={(winner) => setTossWinnerSide(winner)}
          onClose={() => setShowCoinToss(false)}
        />
      )}
    </div>
  );
}

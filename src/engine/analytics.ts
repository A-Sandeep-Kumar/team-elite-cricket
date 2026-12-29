import type { AppDatabase, BallEvent, Match } from '../types';
import { computeCareerStats, computeInningsState } from './scoringEngine';

export interface WinProbability {
  teamAPct: number;
  teamBPct: number;
  favoredSide: 'A' | 'B' | 'even';
  label: string;
}

export function computeWinProbability(match: Match): WinProbability {
  if (match.result) {
    if (match.result.winnerSide === 'A') {
      return { teamAPct: 100, teamBPct: 0, favoredSide: 'A', label: `${match.teamA.name} won!` };
    }
    if (match.result.winnerSide === 'B') {
      return { teamAPct: 0, teamBPct: 100, favoredSide: 'B', label: `${match.teamB.name} won!` };
    }
    return { teamAPct: 50, teamBPct: 50, favoredSide: 'even', label: 'Match Tied!' };
  }

  const inn = computeInningsState(match, match.currentInningsNumber);
  const battingSide = inn.battingSide;
  let battingPct = 50;

  if (match.currentInningsNumber === 1) {
    const par = match.oversLimit * 9.5;
    const progress = Math.max(0.15, inn.legalBalls / Math.max(1, inn.maxLegalBalls));
    const projected = inn.runs / progress;
    const wicketPenalty = inn.wickets * 5.5;
    battingPct = 50 + (projected - par) * 1.15 - wicketPenalty;
  } else {
    const target = inn.target ?? 1;
    const needed = inn.runsNeeded ?? 0;
    const ballsLeft = inn.ballsRemaining;
    const wktsLeft = Math.max(0, inn.maxWickets - inn.wickets);
    if (needed <= 0) {
      battingPct = 100;
    } else if (ballsLeft <= 0 || wktsLeft <= 0) {
      battingPct = 0;
    } else {
      const rrr = (needed / ballsLeft) * (match.rules.ballsPerOver || 6);
      const baseNeed = target / Math.max(1, match.oversLimit);
      battingPct = 52 + (baseNeed - rrr) * 6.5 + (wktsLeft - 2) * 5;
    }
  }

  const clamped = Math.max(5, Math.min(95, Math.round(battingPct)));
  const teamAPct = battingSide === 'A' ? clamped : 100 - clamped;
  const teamBPct = 100 - teamAPct;
  const favoredSide = teamAPct > 52 ? 'A' : teamBPct > 52 ? 'B' : 'even';
  const favoredName =
    favoredSide === 'A'
      ? match.teamA.name
      : favoredSide === 'B'
      ? match.teamB.name
      : 'Even Contest';

  return {
    teamAPct,
    teamBPct,
    favoredSide,
    label: favoredSide === 'even' ? 'Even Contest' : `${favoredName} ahead`,
  };
}

export interface WormPoint {
  over: number;
  runs: number;
  wickets: number;
}

export function computeWormSeries(match: Match): {
  inn1: WormPoint[];
  inn2: WormPoint[];
  maxRuns: number;
  maxOvers: number;
  inn1Name: string;
  inn2Name: string;
} {
  const buildPoints = (inningsNum: 1 | 2): WormPoint[] => {
    if (!match.innings[inningsNum - 1]) return [];
    const state = computeInningsState(match, inningsNum);
    const pts: WormPoint[] = [{ over: 0, runs: 0, wickets: 0 }];
    let cumRuns = 0;
    let cumWkts = 0;
    for (const ov of state.overs) {
      cumRuns += ov.runs;
      cumWkts += ov.wickets;
      pts.push({ over: ov.overNumber, runs: cumRuns, wickets: cumWkts });
    }
    return pts;
  };

  const inn1 = buildPoints(1);
  const inn2 = buildPoints(2);
  const maxRuns = Math.max(
    12,
    ...inn1.map((p) => p.runs),
    ...inn2.map((p) => p.runs)
  );
  const maxOvers = Math.max(
    match.oversLimit,
    ...inn1.map((p) => p.over),
    ...inn2.map((p) => p.over),
    1
  );

  const inn1Side = match.innings[0]?.battingSide || 'A';
  const inn2Side = match.innings[1]?.battingSide || (inn1Side === 'A' ? 'B' : 'A');

  return {
    inn1,
    inn2,
    maxRuns,
    maxOvers,
    inn1Name: inn1Side === 'A' ? match.teamA.name : match.teamB.name,
    inn2Name: inn2Side === 'A' ? match.teamA.name : match.teamB.name,
  };
}

export interface PotmResult {
  playerId: string;
  points: number;
  summary: string;
}

export function computePlayerOfTheMatch(match: Match): PotmResult | null {
  const pointsMap = new Map<string, { pts: number; runs: number; balls: number; wkts: number; conc: number }>();
  const ensure = (id: string) => {
    if (!pointsMap.has(id)) {
      pointsMap.set(id, { pts: 0, runs: 0, balls: 0, wkts: 0, conc: 0 });
    }
    return pointsMap.get(id)!;
  };

  const nums: Array<1 | 2> = match.innings[1] ? [1, 2] : [1];
  for (const num of nums) {
    const inn = computeInningsState(match, num);
    for (const id of inn.batterOrder) {
      const b = inn.batters[id];
      const rec = ensure(id);
      rec.runs += b.runs;
      rec.balls += b.balls;
      rec.pts += b.runs * 1.1 + b.fours * 1 + b.sixes * 2;
    }
    for (const id of inn.bowlerOrder) {
      const bw = inn.bowlers[id];
      const rec = ensure(id);
      rec.wkts += bw.wickets;
      rec.conc += bw.runsConceded;
      rec.pts += bw.wickets * 20 - bw.runsConceded * 0.2;
    }
  }

  let best: { id: string; data: { pts: number; runs: number; balls: number; wkts: number; conc: number } } | null = null;
  for (const [id, data] of pointsMap.entries()) {
    if (!best || data.pts > best.data.pts) {
      best = { id, data };
    }
  }
  if (!best) return null;

  const parts: string[] = [];
  if (best.data.runs > 0) parts.push(`${best.data.runs}(${best.data.balls})`);
  if (best.data.wkts > 0) parts.push(`${best.data.wkts}/${best.data.conc}`);
  return {
    playerId: best.id,
    points: Math.round(best.data.pts),
    summary: parts.join(' & ') || 'Impact Player',
  };
}

export function generateGullyCommentary(
  ev: BallEvent,
  strikerName: string,
  bowlerName: string
): string {
  const hash = (ev.seq * 31 + ev.batRuns * 7) % 3;
  if (ev.wicket) {
    if (ev.wicket.type === 'one_tip_out') {
      return `ONE-TIP ONE-HAND! ${bowlerName} traps ${strikerName} — classic gully dismissal!`;
    }
    if (ev.wicket.type === 'wall_out') {
      return `WALL OUT! ${strikerName} clatters straight into the wall — gotta walk!`;
    }
    if (ev.wicket.type === 'bowled') {
      return `TIMBER! ${bowlerName} rattles the stumps — ${strikerName} departs!`;
    }
    if (ev.wicket.type === 'run_out') {
      return `DIRECT HIT / RUN OUT! Big mix-up in the middle, huge wicket!`;
    }
    return `WICKET! ${strikerName} is OUT off ${bowlerName}! Team erupts!`;
  }
  if (ev.extraType === 'wide') {
    return `Wide ball from ${bowlerName} — re-bowl it! (+${ev.extraRuns})`;
  }
  if (ev.extraType === 'noball') {
    return ev.batRuns > 0
      ? `NO-BALL & ${strikerName} smashes ${ev.batRuns} off the bat! Re-bowl!`
      : `No-ball by ${bowlerName} — free extra delivery! (+${ev.extraRuns})`;
  }
  if (ev.batRuns === 6) {
    const lines = [
      `BOOM! ${strikerName} launches ${bowlerName} straight out of the ground — SIX!`,
      `MASSIVE SIX! Watch the windows — ${strikerName} is on fire!`,
      `CLEAN HIT! ${strikerName} sends ${bowlerName} into orbit for 6!`,
    ];
    return lines[hash];
  }
  if (ev.batRuns === 4) {
    const lines = [
      `CRACKING FOUR! ${strikerName} threads the gap off ${bowlerName}!`,
      `BOUNDARY! Pure timing from ${strikerName} — racing to the fence!`,
      `FOUR RUNS! ${bowlerName} punished by ${strikerName}!`,
    ];
    return lines[hash];
  }
  if (ev.batRuns === 0) {
    const lines = [
      `Dot ball! Tight line from ${bowlerName} to ${strikerName}.`,
      `Solid defense from ${strikerName} — pressure building.`,
      `No run! Good gully bowling by ${bowlerName}.`,
    ];
    return lines[hash];
  }
  return `${strikerName} pushes ${ev.batRuns} ${ev.batRuns === 1 ? 'run' : 'runs'} off ${bowlerName} — strike rotates${ev.batRuns % 2 === 1 ? '!' : '.'}`;
}

export interface ClubAward {
  id: string;
  title: string;
  emoji: string;
  playerId: string;
  playerName: string;
  statText: string;
  accent: string;
}

export function computeClubAwards(db: AppDatabase): ClubAward[] {
  if (db.players.length === 0 || db.matches.length === 0) return [];
  const list = db.players.map((p) => ({
    player: p,
    stats: computeCareerStats(p.id, db.matches),
  }));

  const awards: ClubAward[] = [];

  const sixKing = [...list].sort((a, b) => b.stats.sixes - a.stats.sixes)[0];
  if (sixKing && sixKing.stats.sixes > 0) {
    awards.push({
      id: 'six_king',
      title: 'Six King',
      emoji: '💥',
      playerId: sixKing.player.id,
      playerName: sixKing.player.name,
      statText: `${sixKing.stats.sixes} sixes`,
      accent: 'text-emerald-400 border-emerald-400/30',
    });
  }

  const goldenArm = [...list].sort((a, b) => b.stats.wickets - a.stats.wickets)[0];
  if (goldenArm && goldenArm.stats.wickets > 0) {
    awards.push({
      id: 'golden_arm',
      title: 'Golden Arm',
      emoji: '🎳',
      playerId: goldenArm.player.id,
      playerName: goldenArm.player.name,
      statText: `${goldenArm.stats.wickets} wkts`,
      accent: 'text-sky-400 border-sky-400/30',
    });
  }

  const holidayHero = [...list].sort((a, b) => b.stats.matchesPlayed - a.stats.matchesPlayed)[0];
  if (holidayHero && holidayHero.stats.matchesPlayed > 0) {
    awards.push({
      id: 'holiday_hero',
      title: 'Holiday Legend',
      emoji: '👑',
      playerId: holidayHero.player.id,
      playerName: holidayHero.player.name,
      statText: `${holidayHero.stats.matchesPlayed} matches`,
      accent: 'text-amber-400 border-amber-400/30',
    });
  }

  const duckKing = [...list].sort((a, b) => b.stats.ducks - a.stats.ducks)[0];
  if (duckKing && duckKing.stats.ducks > 0) {
    awards.push({
      id: 'duck_king',
      title: 'Duck Survivor',
      emoji: '🦆',
      playerId: duckKing.player.id,
      playerName: duckKing.player.name,
      statText: `${duckKing.stats.ducks} ${duckKing.stats.ducks === 1 ? 'duck' : 'ducks'}`,
      accent: 'text-rose-400 border-rose-400/30',
    });
  }

  return awards;
}

export interface PlayerStreak {
  winStreak: number; // consecutive wins (excludes common matches)
  hotBatStreak: number; // consecutive matches scoring 10+ runs
  recentForm: Array<'W' | 'L' | 'T' | 'C'>; // last 5 matches oldest -> newest
  isOnFire: boolean;
}

export function computePlayerStreak(playerId: string, matches: Match[]): PlayerStreak {
  const ordered = [...matches]
    .filter((m) => m.status === 'completed')
    .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt));

  const recentForm: Array<'W' | 'L' | 'T' | 'C'> = [];
  let winStreak = 0;
  let hotBatStreak = 0;

  for (const m of ordered) {
    const isCommon = m.commonPlayerId === playerId;
    const onA = m.teamA.playerIds.includes(playerId);
    const onB = m.teamB.playerIds.includes(playerId);
    if (!isCommon && !onA && !onB) continue;

    // Form W/L/T/C
    if (isCommon) {
      recentForm.push('C');
    } else if (m.result?.winnerSide === 'tie') {
      recentForm.push('T');
      winStreak = 0;
    } else if (
      (onA && m.result?.winnerSide === 'A') ||
      (onB && m.result?.winnerSide === 'B')
    ) {
      recentForm.push('W');
      winStreak += 1;
    } else {
      recentForm.push('L');
      winStreak = 0;
    }

    // Bat runs in this match
    let matchRuns = 0;
    const nums: Array<1 | 2> = m.innings[1] ? [1, 2] : [1];
    for (const num of nums) {
      const inn = computeInningsState(m, num);
      matchRuns += inn.batters[playerId]?.runs ?? 0;
    }
    if (matchRuns >= 10) hotBatStreak += 1;
    else hotBatStreak = 0;
  }

  return {
    winStreak,
    hotBatStreak,
    recentForm: recentForm.slice(-5),
    isOnFire: winStreak >= 2 || hotBatStreak >= 2,
  };
}

export interface DreamDuo {
  playerA: string;
  playerB: string;
  matchesTogether: number;
  winsTogether: number;
  winPct: number;
}

export function computeTeamChemistry(matches: Match[]): DreamDuo[] {
  const map = new Map<string, DreamDuo>();

  for (const m of matches) {
    if (m.status !== 'completed' || !m.result) continue;
    const winner = m.result.winnerSide;
    const sides: Array<{ side: 'A' | 'B'; ids: string[] }> = [
      { side: 'A', ids: m.teamA.playerIds },
      { side: 'B', ids: m.teamB.playerIds },
    ];

    for (const s of sides) {
      const won = winner === s.side;
      const unique = Array.from(new Set(s.ids)).sort();
      for (let i = 0; i < unique.length; i++) {
        for (let j = i + 1; j < unique.length; j++) {
          const a = unique[i];
          const b = unique[j];
          const key = `${a}__${b}`;
          let rec = map.get(key);
          if (!rec) {
            rec = { playerA: a, playerB: b, matchesTogether: 0, winsTogether: 0, winPct: 0 };
            map.set(key, rec);
          }
          rec.matchesTogether += 1;
          if (won) rec.winsTogether += 1;
        }
      }
    }
  }

  return Array.from(map.values())
    .map((d) => ({
      ...d,
      winPct: d.matchesTogether > 0 ? Math.round((d.winsTogether / d.matchesTogether) * 100) : 0,
    }))
    .sort((a, b) => b.winsTogether - a.winsTogether || b.winPct - a.winPct || b.matchesTogether - a.matchesTogether);
}

export interface CaptainRecord {
  playerId: string;
  matches: number;
  wins: number;
  losses: number;
  ties: number;
  winPct: number;
}

export function computeCaptainRecords(matches: Match[]): CaptainRecord[] {
  const map = new Map<string, CaptainRecord>();

  for (const m of matches) {
    if (m.status !== 'completed' || !m.result) continue;
    const entries: Array<{ side: 'A' | 'B'; capId?: string }> = [
      { side: 'A', capId: m.teamA.captainId || m.teamA.playerIds[0] },
      { side: 'B', capId: m.teamB.captainId || m.teamB.playerIds[0] },
    ];
    for (const e of entries) {
      if (!e.capId) continue;
      let rec = map.get(e.capId);
      if (!rec) {
        rec = { playerId: e.capId, matches: 0, wins: 0, losses: 0, ties: 0, winPct: 0 };
        map.set(e.capId, rec);
      }
      rec.matches += 1;
      if (m.result.winnerSide === 'tie') rec.ties += 1;
      else if (m.result.winnerSide === e.side) rec.wins += 1;
      else rec.losses += 1;
    }
  }

  return Array.from(map.values())
    .map((r) => ({
      ...r,
      winPct: r.matches > 0 ? Math.round((r.wins / r.matches) * 100) : 0,
    }))
    .sort((a, b) => b.wins - a.wins || b.winPct - a.winPct || b.matches - a.matches);
}

export interface SeasonWrappedData {
  totalMatches: number;
  totalRuns: number;
  totalSixes: number;
  totalFours: number;
  totalWickets: number;
  topGround: string;
  mvpName: string;
  mvpPts: number;
  sixKingName: string;
  sixKingCount: number;
  goldenArmName: string;
  goldenArmWkts: number;
  bestCaptainName: string;
  bestCaptainPct: number;
  topMoment?: string;
}

export function computeSeasonWrapped(
  db: AppDatabase,
  playerName: (id: string) => string
): SeasonWrappedData | null {
  const completed = db.matches.filter((m) => m.status === 'completed');
  if (completed.length === 0) return null;

  let totalRuns = 0;
  let totalSixes = 0;
  let totalFours = 0;
  let totalWickets = 0;
  const groundCounts = new Map<string, number>();
  let topMoment: string | undefined;

  for (const m of completed) {
    groundCounts.set(m.groundNameSnapshot, (groundCounts.get(m.groundNameSnapshot) || 0) + 1);
    if (!topMoment && m.gullyMoments.length > 0) {
      topMoment = m.gullyMoments[0].tag;
    }
    const nums: Array<1 | 2> = m.innings[1] ? [1, 2] : [1];
    for (const num of nums) {
      const inn = computeInningsState(m, num);
      totalRuns += inn.runs;
      totalWickets += inn.wickets;
      for (const b of Object.values(inn.batters)) {
        totalSixes += b.sixes;
        totalFours += b.fours;
      }
    }
  }

  const topGround =
    Array.from(groundCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Local Ground';

  const statsList = db.players.map((p) => ({
    name: p.name,
    stats: computeCareerStats(p.id, completed),
  }));
  const mvp = [...statsList].sort((a, b) => b.stats.mvpPoints - a.stats.mvpPoints)[0];
  const sixKing = [...statsList].sort((a, b) => b.stats.sixes - a.stats.sixes)[0];
  const goldenArm = [...statsList].sort((a, b) => b.stats.wickets - a.stats.wickets)[0];
  const bestCap = computeCaptainRecords(completed)[0];

  return {
    totalMatches: completed.length,
    totalRuns,
    totalSixes,
    totalFours,
    totalWickets,
    topGround,
    mvpName: mvp?.name || '—',
    mvpPts: mvp?.stats.mvpPoints || 0,
    sixKingName: sixKing?.name || '—',
    sixKingCount: sixKing?.stats.sixes || 0,
    goldenArmName: goldenArm?.name || '—',
    goldenArmWkts: goldenArm?.stats.wickets || 0,
    bestCaptainName: bestCap ? playerName(bestCap.playerId) : '—',
    bestCaptainPct: bestCap?.winPct || 0,
    topMoment,
  };
}

export interface HallOfFameRecord {
  id: string;
  emoji: string;
  title: string;
  value: string;
  holder: string;
  meta: string;
}

export function computeHallOfFame(
  matches: Match[],
  playerName: (id: string) => string
): HallOfFameRecord[] {
  if (matches.length === 0) return [];

  let bestScore: { runs: number; balls: number; playerId: string; ground: string } | null = null;
  let bestBowl: { wkts: number; conc: number; playerId: string; ground: string } | null = null;
  let mostSixes: { sixes: number; playerId: string; ground: string } | null = null;
  let highTeam: { runs: number; wkts: number; team: string; ground: string } | null = null;

  for (const m of matches) {
    const nums: Array<1 | 2> = m.innings[1] ? [1, 2] : [1];
    for (const num of nums) {
      const inn = computeInningsState(m, num);
      const tName = inn.battingSide === 'A' ? m.teamA.name : m.teamB.name;
      if (!highTeam || inn.runs > highTeam.runs) {
        highTeam = { runs: inn.runs, wkts: inn.wickets, team: tName, ground: m.groundNameSnapshot };
      }
      for (const b of Object.values(inn.batters)) {
        if (b.runs > 0 && (!bestScore || b.runs > bestScore.runs || (b.runs === bestScore.runs && b.balls < bestScore.balls))) {
          bestScore = { runs: b.runs, balls: b.balls, playerId: b.playerId, ground: m.groundNameSnapshot };
        }
        if (b.sixes > 0 && (!mostSixes || b.sixes > mostSixes.sixes)) {
          mostSixes = { sixes: b.sixes, playerId: b.playerId, ground: m.groundNameSnapshot };
        }
      }
      for (const bw of Object.values(inn.bowlers)) {
        if (
          bw.wickets > 0 &&
          (!bestBowl ||
            bw.wickets > bestBowl.wkts ||
            (bw.wickets === bestBowl.wkts && bw.runsConceded < bestBowl.conc))
        ) {
          bestBowl = { wkts: bw.wickets, conc: bw.runsConceded, playerId: bw.playerId, ground: m.groundNameSnapshot };
        }
      }
    }
  }

  const out: HallOfFameRecord[] = [];
  if (bestScore) {
    out.push({
      id: 'high_score',
      emoji: '🏏',
      title: 'Highest Score',
      value: `${bestScore.runs} (${bestScore.balls}b)`,
      holder: playerName(bestScore.playerId),
      meta: bestScore.ground,
    });
  }
  if (bestBowl) {
    out.push({
      id: 'best_bowl',
      emoji: '🎳',
      title: 'Best Bowling',
      value: `${bestBowl.wkts}/${bestBowl.conc}`,
      holder: playerName(bestBowl.playerId),
      meta: bestBowl.ground,
    });
  }
  if (mostSixes) {
    out.push({
      id: 'most_sixes',
      emoji: '💥',
      title: 'Most Sixes (1 Inn)',
      value: `${mostSixes.sixes} sixes`,
      holder: playerName(mostSixes.playerId),
      meta: mostSixes.ground,
    });
  }
  if (highTeam) {
    out.push({
      id: 'high_team',
      emoji: '🏆',
      title: 'Highest Team Total',
      value: `${highTeam.runs}/${highTeam.wkts}`,
      holder: highTeam.team,
      meta: highTeam.ground,
    });
  }
  return out;
}

export interface CareerMilestone {
  id: string;
  emoji: string;
  title: string;
  detail: string;
  date: string;
}

export function computePlayerMilestones(
  playerId: string,
  matches: Match[]
): CareerMilestone[] {
  const ordered = [...matches].sort((a, b) => a.date.localeCompare(b.date));
  const out: CareerMilestone[] = [];
  let sawFirstRun = false;
  let sawFirstSix = false;
  let sawFirstWicket = false;
  let sawFirstWin = false;
  let sawTenPlus = false;
  let sawTwentyFive = false;
  let sawFifty = false;
  let matchesCount = 0;

  for (const m of ordered) {
    const isCommon = m.commonPlayerId === playerId;
    const onA = m.teamA.playerIds.includes(playerId);
    const onB = m.teamB.playerIds.includes(playerId);
    if (!isCommon && !onA && !onB) continue;

    matchesCount += 1;
    if (matchesCount === 1) {
      out.push({
        id: `debut-${m.id}`,
        emoji: '🌟',
        title: 'Team Elite Debut',
        detail: `Played at ${m.groundNameSnapshot}`,
        date: m.date,
      });
    }
    if (matchesCount === 5) {
      out.push({
        id: `m5-${m.id}`,
        emoji: '🏅',
        title: '5 Matches Milestone',
        detail: 'Regular Team Elite warrior',
        date: m.date,
      });
    }
    if (matchesCount === 10) {
      out.push({
        id: `m10-${m.id}`,
        emoji: '👑',
        title: '10 Matches Legend',
        detail: 'Club veteran status unlocked',
        date: m.date,
      });
    }

    if (
      !sawFirstWin &&
      m.result &&
      ((onA && m.result.winnerSide === 'A') || (onB && m.result.winnerSide === 'B'))
    ) {
      sawFirstWin = true;
      out.push({
        id: `win-${m.id}`,
        emoji: '🏆',
        title: 'First Victory',
        detail: m.result.summary,
        date: m.date,
      });
    }

    const nums: Array<1 | 2> = m.innings[1] ? [1, 2] : [1];
    for (const num of nums) {
      const inn = computeInningsState(m, num);
      const b = inn.batters[playerId];
      if (b) {
        if (!sawFirstRun && b.runs > 0) {
          sawFirstRun = true;
          out.push({
            id: `run-${m.id}`,
            emoji: '🏏',
            title: 'First Run Scored',
            detail: `At ${m.groundNameSnapshot}`,
            date: m.date,
          });
        }
        if (!sawFirstSix && b.sixes > 0) {
          sawFirstSix = true;
          out.push({
            id: `six-${m.id}`,
            emoji: '💥',
            title: 'First Six Smashed',
            detail: `Sent it flying at ${m.groundNameSnapshot}`,
            date: m.date,
          });
        }
        if (!sawTenPlus && b.runs >= 10) {
          sawTenPlus = true;
          out.push({
            id: `10-${m.id}`,
            emoji: '⚡',
            title: 'First 10+ Knock',
            detail: `${b.runs} (${b.balls}b) at ${m.groundNameSnapshot}`,
            date: m.date,
          });
        }
        if (!sawTwentyFive && b.runs >= 25) {
          sawTwentyFive = true;
          out.push({
            id: `25-${m.id}`,
            emoji: '🔥',
            title: 'First 25+ Score',
            detail: `${b.runs} (${b.balls}b) at ${m.groundNameSnapshot}`,
            date: m.date,
          });
        }
        if (!sawFifty && b.runs >= 50) {
          sawFifty = true;
          out.push({
            id: `50-${m.id}`,
            emoji: '💯',
            title: 'Half-Century Club!',
            detail: `${b.runs} (${b.balls}b) at ${m.groundNameSnapshot}`,
            date: m.date,
          });
        }
      }
      const bw = inn.bowlers[playerId];
      if (bw && !sawFirstWicket && bw.wickets > 0) {
        sawFirstWicket = true;
        out.push({
          id: `wkt-${m.id}`,
          emoji: '🎳',
          title: 'First Wicket Taken',
          detail: `${bw.wickets}/${bw.runsConceded} at ${m.groundNameSnapshot}`,
          date: m.date,
        });
      }
    }
  }

  return out.reverse().slice(0, 6);
}

export function computeGullyFunCounts(
  matches: Match[],
  playerId?: string
): { droppedCatches: number; lostBalls: number } {
  let droppedCatches = 0;
  let lostBalls = 0;
  for (const m of matches) {
    for (const gm of m.gullyMoments) {
      if (playerId && gm.playerId !== playerId) continue;
      if (gm.tag === 'Dropped catch') droppedCatches += 1;
      if (gm.tag === 'Ball lost in bushes' || gm.tag === 'Lost ball') lostBalls += 1;
    }
  }
  return { droppedCatches, lostBalls };
}

export interface AttendanceStats {
  attended: number;
  totalMatches: number;
  attendancePct: number;
  currentStreak: number;
}

export function computeAttendanceStats(
  playerId: string,
  matches: Match[]
): AttendanceStats {
  const ordered = [...matches].sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
  if (ordered.length === 0) {
    return { attended: 0, totalMatches: 0, attendancePct: 0, currentStreak: 0 };
  }

  let attended = 0;
  let currentStreak = 0;
  for (const m of ordered) {
    const played =
      m.commonPlayerId === playerId ||
      m.teamA.playerIds.includes(playerId) ||
      m.teamB.playerIds.includes(playerId);
    if (played) {
      attended += 1;
      currentStreak += 1;
    } else {
      currentStreak = 0;
    }
  }

  return {
    attended,
    totalMatches: ordered.length,
    attendancePct: Math.round((attended / ordered.length) * 100),
    currentStreak,
  };
}

export interface MatchHighlightItem {
  id: string;
  inningsNumber: 1 | 2;
  kind: 'six' | 'wicket' | 'moment';
  label: string;
  detail: string;
}

export function computeMatchHighlights(
  match: Match,
  playerName: (id: string) => string
): MatchHighlightItem[] {
  const items: MatchHighlightItem[] = [];
  const nums: Array<1 | 2> = match.innings[1] ? [1, 2] : [1];

  for (const num of nums) {
    const inn = match.innings[num - 1];
    if (!inn) continue;
    let legalCount = 0;
    const bpo = match.rules.ballsPerOver || 6;

    for (const ev of inn.events) {
      const ovLabel = `${Math.floor(legalCount / bpo)}.${legalCount % bpo}`;
      if (ev.batRuns === 6) {
        items.push({
          id: `hl-6-${ev.id}`,
          inningsNumber: num,
          kind: 'six',
          label: 'SIX!',
          detail: `${playerName(ev.strikerId)} smashed ${playerName(ev.bowlerId)} (Inn ${num}, ${ovLabel})`,
        });
      }
      if (ev.wicket) {
        items.push({
          id: `hl-w-${ev.id}`,
          inningsNumber: num,
          kind: 'wicket',
          label: 'WICKET!',
          detail: `${playerName(ev.wicket.outPlayerId)} — ${ev.wicket.type.replace(/_/g, ' ')} (Inn ${num}, ${ovLabel})`,
        });
      }
      if (ev.isLegal) legalCount += 1;
    }
  }

  for (const gm of match.gullyMoments) {
    items.push({
      id: `hl-m-${gm.id}`,
      inningsNumber: gm.inningsNumber,
      kind: 'moment',
      label: gm.tag,
      detail: `${gm.playerId ? `${playerName(gm.playerId)} • ` : ''}${gm.note || `Inn ${gm.inningsNumber} gully moment`}`,
    });
  }

  return items;
}

export interface ClubTimelineEvent {
  id: string;
  emoji: string;
  title: string;
  detail: string;
  date: string;
}

export function computeClubTimeline(matches: Match[]): ClubTimelineEvent[] {
  const ordered = [...matches].sort(
    (a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt)
  );
  const events: ClubTimelineEvent[] = [];
  const matchMarks = new Set([1, 5, 10, 25, 50, 100]);
  const runMarks = [100, 250, 500, 1000, 2500];
  const sixMarks = [10, 25, 50, 100];
  const wktMarks = [10, 25, 50, 100];

  let totalRuns = 0;
  let totalSixes = 0;
  let totalWkts = 0;
  const hitRuns = new Set<number>();
  const hitSixes = new Set<number>();
  const hitWkts = new Set<number>();

  ordered.forEach((m, idx) => {
    const mNum = idx + 1;
    if (matchMarks.has(mNum)) {
      events.push({
        id: `club-m-${mNum}`,
        emoji: mNum === 1 ? '🌟' : '🏆',
        title: mNum === 1 ? 'First Match Ever!' : `${mNum}th Club Match!`,
        detail: `${m.teamA.name} vs ${m.teamB.name} @ ${m.groundNameSnapshot}`,
        date: m.date,
      });
    }

    const nums: Array<1 | 2> = m.innings[1] ? [1, 2] : [1];
    for (const num of nums) {
      const inn = computeInningsState(m, num);
      totalRuns += inn.runs;
      totalWkts += inn.wickets;
      for (const b of Object.values(inn.batters)) totalSixes += b.sixes;
    }

    for (const mark of runMarks) {
      if (!hitRuns.has(mark) && totalRuns >= mark) {
        hitRuns.add(mark);
        events.push({
          id: `club-r-${mark}`,
          emoji: '🏏',
          title: `${mark} Club Runs!`,
          detail: `Reached at ${m.groundNameSnapshot}`,
          date: m.date,
        });
      }
    }
    for (const mark of sixMarks) {
      if (!hitSixes.has(mark) && totalSixes >= mark) {
        hitSixes.add(mark);
        events.push({
          id: `club-6-${mark}`,
          emoji: '💥',
          title: `${mark} Club Sixes!`,
          detail: `Team Elite power milestone`,
          date: m.date,
        });
      }
    }
    for (const mark of wktMarks) {
      if (!hitWkts.has(mark) && totalWkts >= mark) {
        hitWkts.add(mark);
        events.push({
          id: `club-w-${mark}`,
          emoji: '🎳',
          title: `${mark} Club Wickets!`,
          detail: `Bowling landmark reached`,
          date: m.date,
        });
      }
    }
  });

  return events.reverse();
}

export interface GroundBiasInsight {
  groundId: string;
  completedMatches: number;
  chasingWins: number;
  defendingWins: number;
  chasingWinPct: number;
  avgFirstInningsScore: number;
}

export function computeGroundBias(groundId: string, matches: Match[]): GroundBiasInsight {
  const gMatches = matches.filter((m) => m.groundId === groundId && m.status === 'completed' && m.result);
  if (gMatches.length === 0) {
    return {
      groundId,
      completedMatches: 0,
      chasingWins: 0,
      defendingWins: 0,
      chasingWinPct: 0,
      avgFirstInningsScore: 0,
    };
  }
  let chasingWins = 0;
  let defendingWins = 0;
  let totalInn1 = 0;

  for (const m of gMatches) {
    const inn1 = computeInningsState(m, 1);
    totalInn1 += inn1.runs;
    const defendingSide = inn1.battingSide;
    if (m.result?.winnerSide === defendingSide) defendingWins += 1;
    else if (m.result?.winnerSide === 'A' || m.result?.winnerSide === 'B') chasingWins += 1;
  }

  const decided = chasingWins + defendingWins;
  return {
    groundId,
    completedMatches: gMatches.length,
    chasingWins,
    defendingWins,
    chasingWinPct: decided > 0 ? Math.round((chasingWins / decided) * 100) : 0,
    avgFirstInningsScore: Math.round(totalInn1 / gMatches.length),
  };
}

export function computeSmartImpact(playerId: string, matches: Match[]): number {
  let total = 0;
  let count = 0;

  for (const m of matches) {
    const isCommon = m.commonPlayerId === playerId;
    const onA = m.teamA.playerIds.includes(playerId);
    const onB = m.teamB.playerIds.includes(playerId);
    if (!isCommon && !onA && !onB) continue;
    count += 1;

    const isCloseFinish = (() => {
      if (!m.result || !m.innings[1]) return false;
      const i1 = computeInningsState(m, 1);
      const i2 = computeInningsState(m, 2);
      return Math.abs(i1.runs - i2.runs) <= 10 || m.result.winnerSide === 'tie';
    })();
    const pressureMult = isCloseFinish ? 1.35 : 1;

    const nums: Array<1 | 2> = m.innings[1] ? [1, 2] : [1];
    for (const num of nums) {
      const inn = computeInningsState(m, num);
      const b = inn.batters[playerId];
      if (b) {
        const chaseBonus = num === 2 ? 1.15 : 1;
        total += (b.runs * 1.2 + b.fours * 1 + b.sixes * 2.2) * chaseBonus * pressureMult;
      }
      const bw = inn.bowlers[playerId];
      if (bw) {
        total += (bw.wickets * 22 + bw.dots * 1.2 - bw.runsConceded * 0.15) * pressureMult;
      }
    }
  }

  return count > 0 ? Math.round(total / count) : 0;
}

export interface WinProbPoint {
  over: number;
  teamAPct: number;
}

export function computeWinProbCurve(match: Match): WinProbPoint[] {
  const pts: WinProbPoint[] = [{ over: 0, teamAPct: 50 }];
  const inn1Meta = match.innings[0];
  if (!inn1Meta) return pts;

  const bpo = match.rules.ballsPerOver || 6;
  const par = match.oversLimit * 9.5;
  const inn1State = computeInningsState(match, 1);

  let cumRuns = 0;
  let cumWkts = 0;
  for (const ov of inn1State.overs) {
    cumRuns += ov.runs;
    cumWkts += ov.wickets;
    const progress = Math.max(0.2, (ov.overNumber * bpo) / Math.max(1, match.oversLimit * bpo));
    const projected = cumRuns / progress;
    const batPct = Math.max(8, Math.min(92, Math.round(50 + (projected - par) * 1.15 - cumWkts * 5.5)));
    const teamAPct = inn1State.battingSide === 'A' ? batPct : 100 - batPct;
    pts.push({ over: ov.overNumber, teamAPct });
  }

  if (match.innings[1]) {
    const inn2State = computeInningsState(match, 2);
    const target = inn1State.runs + 1;
    let c2Runs = 0;
    let c2Wkts = 0;
    const baseOver = inn1State.overs.length;
    for (const ov of inn2State.overs) {
      c2Runs += ov.runs;
      c2Wkts += ov.wickets;
      const needed = Math.max(0, target - c2Runs);
      const ballsLeft = Math.max(0, match.oversLimit * bpo - ov.overNumber * bpo);
      const wktsLeft = Math.max(0, inn2State.maxWickets - c2Wkts);
      let chasePct = 50;
      if (needed <= 0) chasePct = 100;
      else if (ballsLeft <= 0 || wktsLeft <= 0) chasePct = 0;
      else {
        const rrr = (needed / ballsLeft) * bpo;
        const baseNeed = target / Math.max(1, match.oversLimit);
        chasePct = Math.max(6, Math.min(94, Math.round(52 + (baseNeed - rrr) * 6.5 + (wktsLeft - 2) * 5)));
      }
      const teamAPct = inn2State.battingSide === 'A' ? chasePct : 100 - chasePct;
      pts.push({ over: baseOver + ov.overNumber, teamAPct });
    }
  }

  return pts;
}

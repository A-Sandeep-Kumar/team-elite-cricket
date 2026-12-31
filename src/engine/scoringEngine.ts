import type {
  BallEvent,
  BatterInningsStats,
  BowlerInningsStats,
  FallOfWicket,
  InningsComputedState,
  InningsMeta,
  Match,
  MatchResult,
  OverSummary,
  PlayerCareerStats,
  WicketType,
} from '../types';

export function formatOvers(legalBalls: number, ballsPerOver = 6): string {
  const fullOvers = Math.floor(legalBalls / ballsPerOver);
  const rem = legalBalls % ballsPerOver;
  return `${fullOvers}.${rem}`;
}

export function getSideRoster(match: Match, side: 'A' | 'B'): string[] {
  const teamIds = side === 'A' ? match.teamA.playerIds : match.teamB.playerIds;
  const set = new Set<string>(teamIds);
  if (match.commonPlayerId) {
    set.add(match.commonPlayerId);
  }
  return Array.from(set);
}

export function isPlayerOnSide(match: Match, playerId: string, side: 'A' | 'B'): boolean {
  if (match.commonPlayerId && playerId === match.commonPlayerId) return true;
  const teamIds = side === 'A' ? match.teamA.playerIds : match.teamB.playerIds;
  return teamIds.includes(playerId);
}

export function formatDismissalText(
  wicket: { type: WicketType; outPlayerId: string; fielderId?: string; note?: string },
  bowlerId: string,
  playerName: (id: string) => string
): string {
  const b = playerName(bowlerId);
  const f = wicket.fielderId ? playerName(wicket.fielderId) : '';
  switch (wicket.type) {
    case 'bowled':
      return `b ${b}`;
    case 'caught':
      return f ? `c ${f} b ${b}` : `c & b ${b}`;
    case 'one_tip_out':
      return f ? `1-tip c ${f} b ${b}` : `1-tip out b ${b}`;
    case 'stumped':
      return f ? `st ${f} b ${b}` : `st b ${b}`;
    case 'run_out':
      return f ? `run out (${f})` : 'run out';
    case 'hit_wicket':
      return `hit wkt b ${b}`;
    case 'wall_out':
      return wicket.note ? `wall out (${wicket.note})` : `wall out b ${b}`;
    case 'retired_out':
      return 'retired out';
    default:
      return wicket.note ? `out (${wicket.note})` : `out b ${b}`;
  }
}

export function isBowlerCreditedWicket(type: WicketType): boolean {
  return type !== 'run_out' && type !== 'retired_out';
}

export function computeInningsState(
  match: Match,
  inningsNumber: 1 | 2,
  playerName: (id: string) => string = (id) => id
): InningsComputedState {
  const meta: InningsMeta | undefined = match.innings[inningsNumber - 1];
  if (!meta) {
    throw new Error(`Innings ${inningsNumber} not initialized`);
  }

  const ballsPerOver = match.rules.ballsPerOver || 6;
  const maxLegalBalls = Math.max(1, match.oversLimit * ballsPerOver);
  const battingRoster = getSideRoster(match, meta.battingSide);
  const totalAvailableBatters = battingRoster.length;
  const lastManStands = match.rules.lastManStands;
  const maxWickets = lastManStands
    ? Math.max(1, totalAvailableBatters)
    : Math.max(1, totalAvailableBatters - 1);

  let target: number | undefined;
  if (inningsNumber === 2 && match.innings[0]) {
    const first = computeInningsState(match, 1, playerName);
    target = first.runs + 1;
  }

  const batters: Record<string, BatterInningsStats> = {};
  const batterOrder: string[] = [];
  const bowlers: Record<string, BowlerInningsStats> = {};
  const bowlerOrder: string[] = [];
  const fallOfWickets: FallOfWicket[] = [];
  const oversMap = new Map<number, OverSummary>();

  const ensureBatter = (id: string): BatterInningsStats => {
    if (!batters[id]) {
      batterOrder.push(id);
      batters[id] = {
        playerId: id,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        dots: 0,
        isOut: false,
        dismissalText: 'not out',
        battingOrder: batterOrder.length,
        isCommonPlayer: match.commonPlayerId === id,
        strikeRate: 0,
      };
    }
    return batters[id];
  };

  const ensureBowler = (id: string): BowlerInningsStats => {
    if (!bowlers[id]) {
      bowlerOrder.push(id);
      bowlers[id] = {
        playerId: id,
        legalBalls: 0,
        oversText: '0.0',
        runsConceded: 0,
        wickets: 0,
        wides: 0,
        noBalls: 0,
        dots: 0,
        foursConceded: 0,
        sixesConceded: 0,
        maidens: 0,
        isCommonPlayer: match.commonPlayerId === id,
        economy: 0,
      };
    }
    return bowlers[id];
  };

  // Seed opening players if configured
  let strikerId: string | null = meta.openingStrikerId || null;
  let nonStrikerId: string | null = meta.openingNonStrikerId || null;
  let currentBowlerId: string | null = meta.openingBowlerId || null;

  if (strikerId) ensureBatter(strikerId);
  if (nonStrikerId) ensureBatter(nonStrikerId);
  if (currentBowlerId) ensureBowler(currentBowlerId);

  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;
  let extrasTotal = 0;
  let wides = 0;
  let noBalls = 0;
  let partnershipRuns = 0;
  let partnershipBalls = 0;
  let lastCompletedOverBowlerId: string | null = null;
  let needsNewBatter = false;
  let needsNewBowler = false;
  let currentOverRuns = 0;

  for (const event of meta.events) {
    const batter = ensureBatter(event.strikerId);
    ensureBatter(event.nonStrikerId);
    const bowler = ensureBowler(event.bowlerId);

    // Sync active slots to the event that actually happened
    strikerId = event.strikerId;
    nonStrikerId = event.nonStrikerId;
    currentBowlerId = event.bowlerId;
    needsNewBatter = false;
    needsNewBowler = false;

    const totalBallRuns = event.batRuns + event.extraRuns;
    runs += totalBallRuns;
    partnershipRuns += totalBallRuns;
    extrasTotal += event.extraRuns;
    bowler.runsConceded += totalBallRuns;
    currentOverRuns += totalBallRuns;

    const overIndex = Math.floor(legalBalls / ballsPerOver) + 1;
    let overSummary = oversMap.get(overIndex);
    if (!overSummary) {
      overSummary = {
        overNumber: overIndex,
        bowlerId: event.bowlerId,
        runs: 0,
        wickets: 0,
        balls: [],
      };
      oversMap.set(overIndex, overSummary);
    }
    overSummary.runs += totalBallRuns;
    overSummary.balls.push(event);

    // Extra tracking
    if (event.extraType === 'wide') {
      wides += 1;
      bowler.wides += 1;
    } else if (event.extraType === 'noball') {
      noBalls += 1;
      bowler.noBalls += 1;
    }

    // Batter runs (off the bat count even on no-ball)
    batter.runs += event.batRuns;
    if (event.batRuns === 4) {
      batter.fours += 1;
      bowler.foursConceded += 1;
    }
    if (event.batRuns === 6) {
      batter.sixes += 1;
      bowler.sixesConceded += 1;
    }

    // Balls faced: legal balls and no-balls count for batter; wides & retired-out do not
    if (event.extraType !== 'wide' && event.wicket?.type !== 'retired_out') {
      batter.balls += 1;
      if (event.batRuns === 0 && !event.wicket) {
        batter.dots += 1;
      }
    }

    if (event.isLegal) {
      legalBalls += 1;
      partnershipBalls += 1;
      bowler.legalBalls += 1;
      if (totalBallRuns === 0 && !event.wicket) {
        bowler.dots += 1;
      }
    }

    // Wicket handling
    if (event.wicket) {
      const outId = event.wicket.outPlayerId;
      const outBatter = ensureBatter(outId);
      if (!outBatter.isOut) {
        outBatter.isOut = true;
        outBatter.dismissalType = event.wicket.type;
        outBatter.fielderId = event.wicket.fielderId;
        if (isBowlerCreditedWicket(event.wicket.type)) {
          outBatter.dismissedByBowlerId = event.bowlerId;
          bowler.wickets += 1;
        }
        outBatter.dismissalText = formatDismissalText(event.wicket, event.bowlerId, playerName);

        wickets += 1;
        overSummary.wickets += 1;
        fallOfWickets.push({
          wicketNumber: wickets,
          runs,
          legalBalls,
          oversText: formatOvers(legalBalls, ballsPerOver),
          outPlayerId: outId,
          dismissalText: outBatter.dismissalText,
        });

        partnershipRuns = 0;
        partnershipBalls = 0;

        if (outId === strikerId) {
          strikerId = null;
        } else if (outId === nonStrikerId) {
          nonStrikerId = null;
        }

        const remainingBattersExist = battingRoster.some(
          (id) => !batters[id]?.isOut && id !== strikerId && id !== nonStrikerId
        );
        if (remainingBattersExist && wickets < maxWickets) {
          needsNewBatter = true;
        }
      }
    }

    // Strike rotation on odd bat runs (only when no wicket or after wicket if needed)
    if (event.batRuns % 2 === 1) {
      const temp = strikerId;
      strikerId = nonStrikerId;
      nonStrikerId = temp;
    }

    // End of over transition
    if (event.isLegal && legalBalls % ballsPerOver === 0) {
      if (currentOverRuns === 0) {
        bowler.maidens += 1;
      }
      currentOverRuns = 0;

      // Swap ends
      const temp = strikerId;
      strikerId = nonStrikerId;
      nonStrikerId = temp;

      lastCompletedOverBowlerId = event.bowlerId;
      currentBowlerId = null;
      if (legalBalls < maxLegalBalls) {
        needsNewBowler = true;
      }
    }
  }

  // Apply pending manual selections (used when choosing next batter / next bowler)
  if (meta.pendingNewBatterId && !batters[meta.pendingNewBatterId]?.isOut) {
    ensureBatter(meta.pendingNewBatterId);
    if (!strikerId) {
      strikerId = meta.pendingNewBatterId;
    } else if (!nonStrikerId && meta.pendingNewBatterId !== strikerId) {
      nonStrikerId = meta.pendingNewBatterId;
    }
    needsNewBatter = false;
  }

  if (meta.currentBowlerId) {
    ensureBowler(meta.currentBowlerId);
    currentBowlerId = meta.currentBowlerId;
    needsNewBowler = false;
  }

  // Finalize rates
  for (const b of Object.values(batters)) {
    b.strikeRate = b.balls > 0 ? Number(((b.runs / b.balls) * 100).toFixed(1)) : 0;
  }
  for (const bw of Object.values(bowlers)) {
    bw.oversText = formatOvers(bw.legalBalls, ballsPerOver);
    const oversFloat = bw.legalBalls / ballsPerOver;
    bw.economy = oversFloat > 0 ? Number((bw.runsConceded / oversFloat).toFixed(2)) : 0;
  }

  const oversFloat = legalBalls / ballsPerOver;
  const crr = oversFloat > 0 ? Number((runs / oversFloat).toFixed(2)) : 0;
  const ballsRemaining = Math.max(0, maxLegalBalls - legalBalls);
  const runsNeeded = target !== undefined ? Math.max(0, target - runs) : undefined;
  const rrr =
    target !== undefined && ballsRemaining > 0 && runsNeeded !== undefined
      ? Number(((runsNeeded / ballsRemaining) * ballsPerOver).toFixed(2))
      : undefined;

  // Completion checks
  let isInningsComplete = false;
  let completionReason: InningsComputedState['completionReason'];

  if (meta.isDeclaredOrEnded) {
    isInningsComplete = true;
    completionReason = 'declared';
  } else if (target !== undefined && runs >= target) {
    isInningsComplete = true;
    completionReason = 'target_chased';
  } else if (wickets >= maxWickets) {
    isInningsComplete = true;
    completionReason = 'all_out';
  } else if (legalBalls >= maxLegalBalls) {
    isInningsComplete = true;
    completionReason = 'overs_completed';
  }

  const isLastManBatting =
    lastManStands &&
    !isInningsComplete &&
    wickets === totalAvailableBatters - 1 &&
    Boolean(strikerId || nonStrikerId);

  // If last man is batting alone and ended up in nonStrikerId after swap, put them on strike
  if (isLastManBatting && !strikerId && nonStrikerId) {
    strikerId = nonStrikerId;
    nonStrikerId = null;
    needsNewBatter = false;
  }

  const needsOpeningSetup =
    meta.events.length === 0 &&
    (!strikerId || (!nonStrikerId && !lastManStands) || !currentBowlerId);

  const commonId = match.commonPlayerId;
  const commonPlayerAlreadyBatted = Boolean(commonId && batters[commonId]);
  const commonPlayerDueToBat = Boolean(
    commonId &&
      needsNewBatter &&
      !commonPlayerAlreadyBatted &&
      wickets >= match.commonBatAfterWickets
  );

  if (isInningsComplete) {
    needsNewBatter = false;
    needsNewBowler = false;
  }

  const overs = Array.from(oversMap.values()).sort((a, b) => a.overNumber - b.overNumber);

  return {
    inningsNumber,
    battingSide: meta.battingSide,
    bowlingSide: meta.bowlingSide,
    runs,
    wickets,
    legalBalls,
    oversText: formatOvers(legalBalls, ballsPerOver),
    ballsPerOver,
    oversLimit: match.oversLimit,
    maxLegalBalls,
    extrasTotal,
    wides,
    noBalls,
    crr,
    target,
    runsNeeded,
    ballsRemaining,
    rrr,
    strikerId,
    nonStrikerId,
    currentBowlerId,
    lastCompletedOverBowlerId,
    partnershipRuns,
    partnershipBalls,
    batters,
    batterOrder,
    bowlers,
    bowlerOrder,
    fallOfWickets,
    overs,
    recentBalls: meta.events.slice(-12),
    totalAvailableBatters,
    maxWickets,
    needsOpeningSetup,
    needsNewBatter,
    needsNewBowler,
    commonPlayerDueToBat,
    commonPlayerAlreadyBatted,
    isLastManBatting,
    isInningsComplete,
    completionReason,
  };
}

export function computeMatchResult(
  match: Match,
  playerName: (id: string) => string = (id) => id
): MatchResult | undefined {
  if (!match.innings[1]) return undefined;
  const inn1 = computeInningsState(match, 1, playerName);
  const inn2 = computeInningsState(match, 2, playerName);
  if (!inn2.isInningsComplete) return undefined;

  const teamName = (side: 'A' | 'B') => (side === 'A' ? match.teamA.name : match.teamB.name);
  const chasingSide = inn2.battingSide;
  const defendingSide = inn1.battingSide;

  if (inn2.runs > inn1.runs) {
    const wktsLeft = Math.max(1, inn2.maxWickets - inn2.wickets);
    return {
      winnerSide: chasingSide,
      marginText: `by ${wktsLeft} wicket${wktsLeft === 1 ? '' : 's'}`,
      summary: `${teamName(chasingSide)} won by ${wktsLeft} wicket${wktsLeft === 1 ? '' : 's'}`,
    };
  }
  if (inn1.runs > inn2.runs) {
    const runDiff = inn1.runs - inn2.runs;
    return {
      winnerSide: defendingSide,
      marginText: `by ${runDiff} run${runDiff === 1 ? '' : 's'}`,
      summary: `${teamName(defendingSide)} won by ${runDiff} run${runDiff === 1 ? '' : 's'}`,
    };
  }
  return {
    winnerSide: 'tie',
    marginText: 'Match Tied',
    summary: 'Match Tied!',
  };
}

export function appendBallEvent(
  match: Match,
  input: Omit<BallEvent, 'id' | 'seq' | 'inningsNumber' | 'timestamp'>
): Match {
  const innIdx = match.currentInningsNumber - 1;
  const inn = match.innings[innIdx];
  if (!inn) throw new Error('Current innings not initialized');

  const nextSeq = inn.events.length + 1;
  const event: BallEvent = {
    ...input,
    id: `ball_${match.currentInningsNumber}_${nextSeq}_${Date.now().toString(36)}`,
    seq: nextSeq,
    inningsNumber: match.currentInningsNumber,
    timestamp: new Date().toISOString(),
  };

  const updatedInn: InningsMeta = {
    ...inn,
    events: [...inn.events, event],
    pendingNewBatterId: undefined,
    currentBowlerId: undefined,
  };

  const nextInnings: [InningsMeta, InningsMeta?] =
    match.currentInningsNumber === 1
      ? match.innings[1]
        ? [updatedInn, match.innings[1]]
        : [updatedInn]
      : [match.innings[0], updatedInn];

  let nextMatch: Match = {
    ...match,
    innings: nextInnings,
    updatedAt: new Date().toISOString(),
  };

  const state = computeInningsState(nextMatch, match.currentInningsNumber);
  if (match.currentInningsNumber === 1 && state.isInningsComplete) {
    nextMatch.status = 'innings_break';
  } else if (match.currentInningsNumber === 2 && state.isInningsComplete) {
    nextMatch.status = 'completed';
    nextMatch.result = computeMatchResult(nextMatch);
  }

  return nextMatch;
}

export function undoLastBall(match: Match): Match {
  const innIdx = match.currentInningsNumber - 1;
  const inn = match.innings[innIdx];
  if (!inn || inn.events.length === 0) return match;

  const updatedInn: InningsMeta = {
    ...inn,
    events: inn.events.slice(0, -1),
    pendingNewBatterId: undefined,
    currentBowlerId: undefined,
    isDeclaredOrEnded: false,
  };

  const nextInnings: [InningsMeta, InningsMeta?] =
    match.currentInningsNumber === 1
      ? match.innings[1]
        ? [updatedInn, match.innings[1]]
        : [updatedInn]
      : [match.innings[0], updatedInn];

  return {
    ...match,
    innings: nextInnings,
    status: 'live',
    result: undefined,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Fix a wrongly selected player name mid-innings without losing a single run,
 * ball, boundary, wicket, or over (replaces every reference cleanly in the event log).
 */
export function replacePlayerInInnings(
  match: Match,
  wrongPlayerId: string,
  correctPlayerId: string
): Match {
  if (!wrongPlayerId || !correctPlayerId || wrongPlayerId === correctPlayerId) {
    return match;
  }
  const innIdx = match.currentInningsNumber - 1;
  const inn = match.innings[innIdx];
  if (!inn) return match;

  const swap = (id?: string) => (id === wrongPlayerId ? correctPlayerId : id);

  const updatedEvents = inn.events.map((ev) => ({
    ...ev,
    strikerId: swap(ev.strikerId) || ev.strikerId,
    nonStrikerId: swap(ev.nonStrikerId) || ev.nonStrikerId,
    bowlerId: swap(ev.bowlerId) || ev.bowlerId,
    wicket: ev.wicket
      ? {
          ...ev.wicket,
          outPlayerId: swap(ev.wicket.outPlayerId) || ev.wicket.outPlayerId,
          fielderId: swap(ev.wicket.fielderId),
        }
      : undefined,
  }));

  const updatedInn: InningsMeta = {
    ...inn,
    openingStrikerId: swap(inn.openingStrikerId),
    openingNonStrikerId: swap(inn.openingNonStrikerId),
    openingBowlerId: swap(inn.openingBowlerId),
    currentBowlerId: swap(inn.currentBowlerId),
    pendingNewBatterId: swap(inn.pendingNewBatterId),
    wicketKeeperId: swap(inn.wicketKeeperId),
    events: updatedEvents,
  };

  const nextInnings: [InningsMeta, InningsMeta?] =
    match.currentInningsNumber === 1
      ? match.innings[1]
        ? [updatedInn, match.innings[1]]
        : [updatedInn]
      : [match.innings[0], updatedInn];

  return {
    ...match,
    innings: nextInnings,
    updatedAt: new Date().toISOString(),
  };
}

export function addLatePlayerToMatch(
  match: Match,
  playerId: string,
  side: 'A' | 'B' | 'common'
): Match {
  const teamAIds = match.teamA.playerIds.filter((id) => id !== playerId);
  const teamBIds = match.teamB.playerIds.filter((id) => id !== playerId);
  let commonPlayerId = match.commonPlayerId;

  if (side === 'A') {
    teamAIds.push(playerId);
    if (commonPlayerId === playerId) commonPlayerId = null;
  } else if (side === 'B') {
    teamBIds.push(playerId);
    if (commonPlayerId === playerId) commonPlayerId = null;
  } else {
    commonPlayerId = playerId;
  }

  const inn = match.innings[match.currentInningsNumber - 1];
  const joinedAtBallSeq = inn ? inn.events.length : 0;

  return {
    ...match,
    teamA: { ...match.teamA, playerIds: teamAIds },
    teamB: { ...match.teamB, playerIds: teamBIds },
    commonPlayerId,
    lateArrivals: [
      ...match.lateArrivals,
      {
        playerId,
        side,
        joinedAtInnings: match.currentInningsNumber,
        joinedAtBallSeq,
        timestamp: new Date().toISOString(),
      },
    ],
    updatedAt: new Date().toISOString(),
  };
}

export function adjustMatchOvers(match: Match, newOversLimit: number): Match {
  const state = computeInningsState(match, match.currentInningsNumber);
  const minOvers = Math.max(1, Math.ceil(state.legalBalls / (match.rules.ballsPerOver || 6)));
  const clamped = Math.max(minOvers, Math.round(newOversLimit));

  let updated: Match = {
    ...match,
    oversLimit: clamped,
    updatedAt: new Date().toISOString(),
  };

  const recheck = computeInningsState(updated, updated.currentInningsNumber);
  if (updated.currentInningsNumber === 1 && recheck.isInningsComplete) {
    updated.status = 'innings_break';
  } else if (updated.currentInningsNumber === 2 && recheck.isInningsComplete) {
    updated.status = 'completed';
    updated.result = computeMatchResult(updated);
  }
  return updated;
}

export function computeCareerStats(
  playerId: string,
  matches: Match[],
  groundIdFilter?: string
): PlayerCareerStats {
  const stats: PlayerCareerStats = {
    playerId,
    matchesPlayed: 0,
    wins: 0,
    losses: 0,
    ties: 0,
    winPct: 0,
    inningsBatted: 0,
    runs: 0,
    ballsFaced: 0,
    fours: 0,
    sixes: 0,
    ducks: 0,
    highScore: 0,
    notOuts: 0,
    battingAverage: 0,
    strikeRate: 0,
    inningsBowled: 0,
    legalBallsBowled: 0,
    oversBowledText: '0.0',
    runsConceded: 0,
    wickets: 0,
    wides: 0,
    noBalls: 0,
    economy: 0,
    bestBowlingWickets: 0,
    bestBowlingRuns: 999,
    catches: 0,
    commonMatches: 0,
    mvpPoints: 0,
  };

  const filtered = groundIdFilter
    ? matches.filter((m) => m.groundId === groundIdFilter)
    : matches;

  for (const match of filtered) {
    const isCommon = match.commonPlayerId === playerId;
    const onA = match.teamA.playerIds.includes(playerId);
    const onB = match.teamB.playerIds.includes(playerId);
    if (!isCommon && !onA && !onB) continue;

    stats.matchesPlayed += 1;
    if (isCommon) stats.commonMatches += 1;

    if (!isCommon && match.result) {
      if (match.result.winnerSide === 'tie') {
        stats.ties += 1;
      } else if (
        (onA && match.result.winnerSide === 'A') ||
        (onB && match.result.winnerSide === 'B')
      ) {
        stats.wins += 1;
      } else if (match.result.winnerSide === 'A' || match.result.winnerSide === 'B') {
        stats.losses += 1;
      }
    }

    const inningsNumbers: Array<1 | 2> = match.innings[1] ? [1, 2] : [1];
    for (const num of inningsNumbers) {
      const innState = computeInningsState(match, num);
      const b = innState.batters[playerId];
      if (b && (b.balls > 0 || b.runs > 0 || b.isOut)) {
        stats.inningsBatted += 1;
        stats.runs += b.runs;
        stats.ballsFaced += b.balls;
        stats.fours += b.fours;
        stats.sixes += b.sixes;
        if (b.runs > stats.highScore) stats.highScore = b.runs;
        if (b.isOut) {
          if (b.runs === 0) stats.ducks += 1;
        } else {
          stats.notOuts += 1;
        }
      }

      const bw = innState.bowlers[playerId];
      if (bw && (bw.legalBalls > 0 || bw.wides > 0 || bw.noBalls > 0)) {
        stats.inningsBowled += 1;
        stats.legalBallsBowled += bw.legalBalls;
        stats.runsConceded += bw.runsConceded;
        stats.wickets += bw.wickets;
        stats.wides += bw.wides;
        stats.noBalls += bw.noBalls;
        if (
          bw.wickets > stats.bestBowlingWickets ||
          (bw.wickets === stats.bestBowlingWickets && bw.runsConceded < stats.bestBowlingRuns)
        ) {
          stats.bestBowlingWickets = bw.wickets;
          stats.bestBowlingRuns = bw.runsConceded;
        }
      }

      const innMeta = match.innings[num - 1];
      if (innMeta) {
        for (const ev of innMeta.events) {
          if (
            ev.wicket &&
            (ev.wicket.type === 'caught' || ev.wicket.type === 'one_tip_out') &&
            ev.wicket.fielderId === playerId
          ) {
            stats.catches += 1;
          }
        }
      }
    }
  }

  const dismissals = stats.inningsBatted - stats.notOuts;
  stats.battingAverage =
    dismissals > 0 ? Number((stats.runs / dismissals).toFixed(2)) : stats.runs;
  stats.strikeRate =
    stats.ballsFaced > 0 ? Number(((stats.runs / stats.ballsFaced) * 100).toFixed(1)) : 0;
  stats.oversBowledText = formatOvers(stats.legalBallsBowled, 6);
  const oversFloat = stats.legalBallsBowled / 6;
  stats.economy = oversFloat > 0 ? Number((stats.runsConceded / oversFloat).toFixed(2)) : 0;
  const decided = stats.wins + stats.losses + stats.ties;
  stats.winPct = decided > 0 ? Math.round((stats.wins / decided) * 100) : 0;
  if (stats.bestBowlingRuns === 999) stats.bestBowlingRuns = 0;

  // Fun gully MVP formula
  stats.mvpPoints = Math.round(
    stats.runs * 1 +
      stats.fours * 1 +
      stats.sixes * 2 +
      stats.wickets * 18 +
      stats.catches * 10 +
      stats.wins * 5
  );

  return stats;
}

export interface HeadToHeadRecord {
  batterId: string;
  bowlerId: string;
  runs: number;
  balls: number;
  dismissals: number;
  fours: number;
  sixes: number;
}

export function computeHeadToHead(matches: Match[]): HeadToHeadRecord[] {
  const map = new Map<string, HeadToHeadRecord>();

  for (const match of matches) {
    for (const inn of match.innings) {
      if (!inn) continue;
      for (const ev of inn.events) {
        const key = `${ev.strikerId}__${ev.bowlerId}`;
        let rec = map.get(key);
        if (!rec) {
          rec = {
            batterId: ev.strikerId,
            bowlerId: ev.bowlerId,
            runs: 0,
            balls: 0,
            dismissals: 0,
            fours: 0,
            sixes: 0,
          };
          map.set(key, rec);
        }
        rec.runs += ev.batRuns;
        if (ev.extraType !== 'wide') rec.balls += 1;
        if (ev.batRuns === 4) rec.fours += 1;
        if (ev.batRuns === 6) rec.sixes += 1;
        if (
          ev.wicket &&
          ev.wicket.outPlayerId === ev.strikerId &&
          isBowlerCreditedWicket(ev.wicket.type)
        ) {
          rec.dismissals += 1;
        }
      }
    }
  }

  return Array.from(map.values()).sort(
    (a, b) => b.dismissals - a.dismissals || b.runs - a.runs
  );
}

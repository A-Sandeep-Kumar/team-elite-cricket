import { describe, expect, it } from 'vitest';
import {
  addLatePlayerToMatch,
  adjustMatchOvers,
  appendBallEvent,
  computeCareerStats,
  computeHeadToHead,
  computeInningsState,
  getSideRoster,
  replacePlayerInInnings,
  undoLastBall,
} from './scoringEngine';
import type { Match } from '../types';

function makeBaseMatch(overrides: Partial<Match> = {}): Match {
  return {
    id: 'm1',
    title: 'Holiday Match 1',
    date: '2026-12-28',
    groundId: 'g1',
    groundNameSnapshot: 'School Ground',
    oversLimit: 2,
    teamA: { name: 'Sunny XI', captainId: 'sunny', playerIds: ['sunny', 'p2'] },
    teamB: { name: 'Rival XI', captainId: 'p3', playerIds: ['p3', 'p4'] },
    commonPlayerId: 'joker',
    commonBatAfterWickets: 1, // 1 Down
    tossWinnerSide: 'A',
    tossDecision: 'bat',
    rules: {
      wideRuns: 0,
      noBallRuns: 0,
      ballsPerOver: 6,
      lastManStands: false,
      activeRuleIds: ['rule-extras-zero'],
      ruleSnapshots: [],
    },
    innings: [
      {
        inningsNumber: 1,
        battingSide: 'A',
        bowlingSide: 'B',
        wicketKeeperId: 'p4',
        openingStrikerId: 'sunny',
        openingNonStrikerId: 'p2',
        openingBowlerId: 'p3',
        events: [],
      },
    ],
    currentInningsNumber: 1,
    status: 'live',
    lateArrivals: [],
    gullyMoments: [],
    createdAt: '2026-12-28T00:00:00.000Z',
    updatedAt: '2026-12-28T00:00:00.000Z',
    ...overrides,
  };
}

describe('Team Elite Gully Scoring Engine', () => {
  it('handles 0-run wides and no-balls without advancing legal ball count', () => {
    let m = makeBaseMatch();
    // Wide -> 0 extra runs, re-bowl
    m = appendBallEvent(m, {
      strikerId: 'sunny',
      nonStrikerId: 'p2',
      bowlerId: 'p3',
      batRuns: 0,
      extraType: 'wide',
      extraRuns: 0,
      isLegal: false,
    });
    // No ball with 4 hit off the bat -> 4 runs, re-bowl
    m = appendBallEvent(m, {
      strikerId: 'sunny',
      nonStrikerId: 'p2',
      bowlerId: 'p3',
      batRuns: 4,
      extraType: 'noball',
      extraRuns: 0,
      isLegal: false,
    });
    // Legal dot
    m = appendBallEvent(m, {
      strikerId: 'sunny',
      nonStrikerId: 'p2',
      bowlerId: 'p3',
      batRuns: 0,
      extraType: 'none',
      extraRuns: 0,
      isLegal: true,
    });

    const state = computeInningsState(m, 1);
    expect(state.runs).toBe(4);
    expect(state.extrasTotal).toBe(0);
    expect(state.wides).toBe(1);
    expect(state.noBalls).toBe(1);
    expect(state.legalBalls).toBe(1);
    expect(state.oversText).toBe('0.1');
    expect(state.batters['sunny'].runs).toBe(4);
    expect(state.batters['sunny'].balls).toBe(2); // NB counts as ball faced, wide does not
    expect(state.bowlers['p3'].wides).toBe(1);
    expect(state.bowlers['p3'].noBalls).toBe(1);
    expect(state.bowlers['p3'].runsConceded).toBe(4);
  });

  it('triggers common player due hint at configured position (1-down) and lets common player bowl for both sides', () => {
    let m = makeBaseMatch({ commonBatAfterWickets: 1 });
    // Common player is automatically on both rosters
    expect(getSideRoster(m, 'A')).toContain('joker');
    expect(getSideRoster(m, 'B')).toContain('joker');

    // Wicket on ball 1
    m = appendBallEvent(m, {
      strikerId: 'sunny',
      nonStrikerId: 'p2',
      bowlerId: 'p3',
      batRuns: 0,
      extraType: 'none',
      extraRuns: 0,
      isLegal: true,
      wicket: { type: 'one_tip_out', outPlayerId: 'sunny', fielderId: 'p4' },
    });

    const afterWicket = computeInningsState(m, 1);
    expect(afterWicket.wickets).toBe(1);
    expect(afterWicket.needsNewBatter).toBe(true);
    expect(afterWicket.commonPlayerDueToBat).toBe(true);

    // Common player comes in and hits 6
    m = appendBallEvent(m, {
      strikerId: 'joker',
      nonStrikerId: 'p2',
      bowlerId: 'p3',
      batRuns: 6,
      extraType: 'none',
      extraRuns: 0,
      isLegal: true,
    });
    const afterSix = computeInningsState(m, 1);
    expect(afterSix.batters['joker'].runs).toBe(6);
    expect(afterSix.commonPlayerAlreadyBatted).toBe(true);
  });

  it('allows wicket-keeper (p4) to bowl an over after p3 finishes', () => {
    let m = makeBaseMatch({ oversLimit: 2 });
    // Complete over 1 (6 legal balls by p3)
    for (let i = 0; i < 6; i++) {
      m = appendBallEvent(m, {
        strikerId: 'sunny',
        nonStrikerId: 'p2',
        bowlerId: 'p3',
        batRuns: 0,
        extraType: 'none',
        extraRuns: 0,
        isLegal: true,
      });
    }
    const endOver1 = computeInningsState(m, 1);
    expect(endOver1.oversText).toBe('1.0');
    expect(endOver1.needsNewBowler).toBe(true);
    expect(endOver1.strikerId).toBe('p2'); // Strike rotated at end of over

    // WK p4 bowls first ball of over 2 and takes a wicket
    m = appendBallEvent(m, {
      strikerId: 'p2',
      nonStrikerId: 'sunny',
      bowlerId: 'p4',
      batRuns: 0,
      extraType: 'none',
      extraRuns: 0,
      isLegal: true,
      wicket: { type: 'bowled', outPlayerId: 'p2' },
    });
    const s = computeInningsState(m, 1);
    expect(s.bowlers['p4'].wickets).toBe(1);
    expect(s.bowlers['p4'].oversText).toBe('0.1');
  });

  it('supports late player joining mid-match and playing immediately', () => {
    let m = makeBaseMatch();
    m = appendBallEvent(m, {
      strikerId: 'sunny',
      nonStrikerId: 'p2',
      bowlerId: 'p3',
      batRuns: 2,
      extraType: 'none',
      extraRuns: 0,
      isLegal: true,
    });

    m = addLatePlayerToMatch(m, 'lateGuy', 'A');
    expect(m.teamA.playerIds).toContain('lateGuy');
    expect(m.lateArrivals).toHaveLength(1);
    expect(getSideRoster(m, 'A')).toContain('lateGuy');
  });

  it('bulletproof Undo restores score, wickets, overs, and match status', () => {
    let m = makeBaseMatch({ oversLimit: 1 });
    for (let i = 0; i < 6; i++) {
      m = appendBallEvent(m, {
        strikerId: 'sunny',
        nonStrikerId: 'p2',
        bowlerId: 'p3',
        batRuns: i === 5 ? 6 : 1,
        extraType: 'none',
        extraRuns: 0,
        isLegal: true,
      });
    }
    expect(m.status).toBe('innings_break');
    expect(computeInningsState(m, 1).runs).toBe(11);

    // Undo last ball (the 6)
    m = undoLastBall(m);
    expect(m.status).toBe('live');
    expect(computeInningsState(m, 1).runs).toBe(5);
    expect(computeInningsState(m, 1).oversText).toBe('0.5');
  });

  it('adjusts overs mid-match safely without dropping below completed overs', () => {
    let m = makeBaseMatch({ oversLimit: 5 });
    for (let i = 0; i < 6; i++) {
      m = appendBallEvent(m, {
        strikerId: 'sunny',
        nonStrikerId: 'p2',
        bowlerId: 'p3',
        batRuns: 1,
        extraType: 'none',
        extraRuns: 0,
        isLegal: true,
      });
    }
    m = adjustMatchOvers(m, 1);
    expect(m.oversLimit).toBe(1);
    expect(m.status).toBe('innings_break');
  });

  it('aggregates career stats and head-to-head accurately when players switch teams between matches', () => {
    // Match 1: sunny on Team A, p3 on Team B -> Team A wins
    let m1 = makeBaseMatch({ id: 'm1', oversLimit: 1, commonPlayerId: null });
    for (let i = 0; i < 6; i++) {
      m1 = appendBallEvent(m1, {
        strikerId: 'sunny',
        nonStrikerId: 'p2',
        bowlerId: 'p3',
        batRuns: 4,
        extraType: 'none',
        extraRuns: 0,
        isLegal: true,
      });
    }
    // Start innings 2
    m1.currentInningsNumber = 2;
    m1.status = 'live';
    m1.innings[1] = {
      inningsNumber: 2,
      battingSide: 'B',
      bowlingSide: 'A',
      openingStrikerId: 'p3',
      openingNonStrikerId: 'p4',
      openingBowlerId: 'sunny',
      events: [],
    };
    m1 = appendBallEvent(m1, {
      strikerId: 'p3',
      nonStrikerId: 'p4',
      bowlerId: 'sunny',
      batRuns: 0,
      extraType: 'none',
      extraRuns: 0,
      isLegal: true,
      wicket: { type: 'bowled', outPlayerId: 'p3' },
    });
    expect(m1.status).toBe('completed');
    expect(m1.result?.winnerSide).toBe('A');

    // Match 2: p3 switches to Team A, sunny switches to Team B
    let m2 = makeBaseMatch({
      id: 'm2',
      oversLimit: 1,
      commonPlayerId: null,
      teamA: { name: 'Team A', playerIds: ['p3', 'p2'] },
      teamB: { name: 'Team B', playerIds: ['sunny', 'p4'] },
      innings: [
        {
          inningsNumber: 1,
          battingSide: 'A',
          bowlingSide: 'B',
          openingStrikerId: 'p3',
          openingNonStrikerId: 'p2',
          openingBowlerId: 'sunny',
          events: [],
        },
      ],
    });
    m2 = appendBallEvent(m2, {
      strikerId: 'p3',
      nonStrikerId: 'p2',
      bowlerId: 'sunny',
      batRuns: 6,
      extraType: 'none',
      extraRuns: 0,
      isLegal: true,
    });

    const sunnyStats = computeCareerStats('sunny', [m1, m2]);
    expect(sunnyStats.matchesPlayed).toBe(2);
    expect(sunnyStats.runs).toBe(24);
    expect(sunnyStats.wickets).toBe(1);
    expect(sunnyStats.wins).toBe(1);

    const h2h = computeHeadToHead([m1, m2]);
    const p3VsSunny = h2h.find((r) => r.batterId === 'p3' && r.bowlerId === 'sunny');
    expect(p3VsSunny?.runs).toBe(6);
    expect(p3VsSunny?.dismissals).toBe(1);
  });

  it('rotates strike accurately after odd runs, even runs, and end of over', () => {
    let m = makeBaseMatch({ oversLimit: 2 });
    // Ball 1: 1 run -> swaps strike to p2
    m = appendBallEvent(m, {
      strikerId: 'sunny',
      nonStrikerId: 'p2',
      bowlerId: 'p3',
      batRuns: 1,
      extraType: 'none',
      extraRuns: 0,
      isLegal: true,
    });
    expect(computeInningsState(m, 1).strikerId).toBe('p2');
    expect(computeInningsState(m, 1).nonStrikerId).toBe('sunny');

    // Ball 2: 2 runs -> p2 stays on strike
    m = appendBallEvent(m, {
      strikerId: 'p2',
      nonStrikerId: 'sunny',
      bowlerId: 'p3',
      batRuns: 2,
      extraType: 'none',
      extraRuns: 0,
      isLegal: true,
    });
    expect(computeInningsState(m, 1).strikerId).toBe('p2');

    // Ball 3: 3 runs -> swaps strike back to sunny
    m = appendBallEvent(m, {
      strikerId: 'p2',
      nonStrikerId: 'sunny',
      bowlerId: 'p3',
      batRuns: 3,
      extraType: 'none',
      extraRuns: 0,
      isLegal: true,
    });
    expect(computeInningsState(m, 1).strikerId).toBe('sunny');

    // Balls 4 & 5: 0 runs -> sunny stays
    for (let i = 0; i < 2; i++) {
      m = appendBallEvent(m, {
        strikerId: 'sunny',
        nonStrikerId: 'p2',
        bowlerId: 'p3',
        batRuns: 0,
        extraType: 'none',
        extraRuns: 0,
        isLegal: true,
      });
    }
    expect(computeInningsState(m, 1).strikerId).toBe('sunny');

    // Ball 6: 1 run on final ball of over -> swap for run + swap for over end = sunny keeps strike!
    m = appendBallEvent(m, {
      strikerId: 'sunny',
      nonStrikerId: 'p2',
      bowlerId: 'p3',
      batRuns: 1,
      extraType: 'none',
      extraRuns: 0,
      isLegal: true,
    });
    const afterOver = computeInningsState(m, 1);
    expect(afterOver.oversText).toBe('1.0');
    expect(afterOver.strikerId).toBe('sunny');
    expect(afterOver.nonStrikerId).toBe('p2');
    expect(afterOver.needsNewBowler).toBe(true);
  });

  it('does NOT count Retired Out as a legal ball so the next batter faces the remaining ball', () => {
    let m = makeBaseMatch({ oversLimit: 2 });
    // Bowl 5 legal balls (0.5)
    for (let i = 0; i < 5; i++) {
      m = appendBallEvent(m, {
        strikerId: 'sunny',
        nonStrikerId: 'p2',
        bowlerId: 'p3',
        batRuns: i === 4 ? 6 : 0,
        extraType: 'none',
        extraRuns: 0,
        isLegal: true,
      });
    }
    expect(computeInningsState(m, 1).oversText).toBe('0.5');

    // Batter retires out (isLegal: false) -> over MUST stay at 0.5!
    m = appendBallEvent(m, {
      strikerId: 'sunny',
      nonStrikerId: 'p2',
      bowlerId: 'p3',
      batRuns: 0,
      extraType: 'none',
      extraRuns: 0,
      isLegal: false,
      wicket: { type: 'retired_out', outPlayerId: 'sunny' },
    });

    const afterRetire = computeInningsState(m, 1);
    expect(afterRetire.oversText).toBe('0.5');
    expect(afterRetire.wickets).toBe(1);
    expect(afterRetire.needsNewBatter).toBe(true);
    expect(afterRetire.needsNewBowler).toBe(false);
    expect(afterRetire.batters['sunny'].balls).toBe(5); // Did not add a fake ball faced
    expect(afterRetire.bowlers['p3'].wickets).toBe(0); // Not credited to bowler

    // New batter (joker) faces the 6th ball -> completes over 1.0
    m = appendBallEvent(m, {
      strikerId: 'joker',
      nonStrikerId: 'p2',
      bowlerId: 'p3',
      batRuns: 2,
      extraType: 'none',
      extraRuns: 0,
      isLegal: true,
    });
    const afterFinalBall = computeInningsState(m, 1);
    expect(afterFinalBall.oversText).toBe('1.0');
    expect(afterFinalBall.runs).toBe(8);
    expect(afterFinalBall.needsNewBowler).toBe(true);
  });

  it('places new batter correctly after mid-over catch, last-ball catch, and non-striker run out', () => {
    // Case A: Mid-over catch (0.4) -> new batter enters as STRIKER
    let mA = makeBaseMatch({ oversLimit: 2 });
    for (let i = 0; i < 3; i++) {
      mA = appendBallEvent(mA, {
        strikerId: 'sunny',
        nonStrikerId: 'p2',
        bowlerId: 'p3',
        batRuns: 0,
        extraType: 'none',
        extraRuns: 0,
        isLegal: true,
      });
    }
    mA = appendBallEvent(mA, {
      strikerId: 'sunny',
      nonStrikerId: 'p2',
      bowlerId: 'p3',
      batRuns: 0,
      extraType: 'none',
      extraRuns: 0,
      isLegal: true,
      wicket: { type: 'caught', outPlayerId: 'sunny', fielderId: 'p4' },
    });
    mA.innings[0]!.pendingNewBatterId = 'joker';
    const sA = computeInningsState(mA, 1);
    expect(sA.oversText).toBe('0.4');
    expect(sA.strikerId).toBe('joker');
    expect(sA.nonStrikerId).toBe('p2');

    // Case B: Last-ball catch (0.6 -> 1.0) -> waiting batter (p2) faces next over, new batter (joker) is NON-STRIKER
    let mB = makeBaseMatch({ oversLimit: 2 });
    for (let i = 0; i < 5; i++) {
      mB = appendBallEvent(mB, {
        strikerId: 'sunny',
        nonStrikerId: 'p2',
        bowlerId: 'p3',
        batRuns: 0,
        extraType: 'none',
        extraRuns: 0,
        isLegal: true,
      });
    }
    mB = appendBallEvent(mB, {
      strikerId: 'sunny',
      nonStrikerId: 'p2',
      bowlerId: 'p3',
      batRuns: 0,
      extraType: 'none',
      extraRuns: 0,
      isLegal: true,
      wicket: { type: 'caught', outPlayerId: 'sunny', fielderId: 'p4' },
    });
    mB.innings[0]!.pendingNewBatterId = 'joker';
    const sB = computeInningsState(mB, 1);
    expect(sB.oversText).toBe('1.0');
    expect(sB.strikerId).toBe('p2');
    expect(sB.nonStrikerId).toBe('joker');

    // Case C: Non-striker (p2) run out mid-over -> striker (sunny) stays on strike, new batter (joker) is NON-STRIKER
    let mC = makeBaseMatch({ oversLimit: 2 });
    mC = appendBallEvent(mC, {
      strikerId: 'sunny',
      nonStrikerId: 'p2',
      bowlerId: 'p3',
      batRuns: 0,
      extraType: 'none',
      extraRuns: 0,
      isLegal: true,
      wicket: { type: 'run_out', outPlayerId: 'p2', fielderId: 'p4' },
    });
    mC.innings[0]!.pendingNewBatterId = 'joker';
    const sC = computeInningsState(mC, 1);
    expect(sC.strikerId).toBe('sunny');
    expect(sC.nonStrikerId).toBe('joker');
  });

  it('replaces a wrongly selected striker mid-over without losing any runs or balls', () => {
    let m = makeBaseMatch({ oversLimit: 2 });
    // Accidentally scored 2 balls (6 + 1 = 7 runs) under 'p2' instead of 'sunny'
    m = appendBallEvent(m, {
      strikerId: 'p2',
      nonStrikerId: 'joker',
      bowlerId: 'p3',
      batRuns: 6,
      extraType: 'none',
      extraRuns: 0,
      isLegal: true,
    });
    m = appendBallEvent(m, {
      strikerId: 'p2',
      nonStrikerId: 'joker',
      bowlerId: 'p3',
      batRuns: 1,
      extraType: 'none',
      extraRuns: 0,
      isLegal: true,
    });

    // Replace wrong 'p2' with correct 'sunny'
    m = replacePlayerInInnings(m, 'p2', 'sunny');
    const state = computeInningsState(m, 1);
    expect(state.runs).toBe(7);
    expect(state.oversText).toBe('0.2');
    expect(state.batters['sunny'].runs).toBe(7);
    expect(state.batters['sunny'].balls).toBe(2);
    expect(state.batters['p2']).toBeUndefined();
    expect(state.nonStrikerId).toBe('sunny'); // After 1 run, sunny rotated to non-striker
  });

  it('supports mid-over bowler change (Bowler A bowls 3 balls, Bowler B finishes remaining 3)', () => {
    let m = makeBaseMatch({ oversLimit: 2 });
    // Bowler p3 bowls 3 legal balls (0.3)
    for (let i = 0; i < 3; i++) {
      m = appendBallEvent(m, {
        strikerId: 'sunny',
        nonStrikerId: 'p2',
        bowlerId: 'p3',
        batRuns: 1,
        extraType: 'none',
        extraRuns: 0,
        isLegal: true,
      });
    }
    expect(computeInningsState(m, 1).oversText).toBe('0.3');

    // Mid-over change to p4 (WK) to finish remaining 3 balls
    m.innings[0]!.currentBowlerId = 'p4';
    expect(computeInningsState(m, 1).currentBowlerId).toBe('p4');

    for (let i = 0; i < 3; i++) {
      m = appendBallEvent(m, {
        strikerId: i % 2 === 0 ? 'p2' : 'sunny',
        nonStrikerId: i % 2 === 0 ? 'sunny' : 'p2',
        bowlerId: 'p4',
        batRuns: 0,
        extraType: 'none',
        extraRuns: 0,
        isLegal: true,
      });
    }

    const done = computeInningsState(m, 1);
    expect(done.oversText).toBe('1.0');
    expect(done.bowlers['p3'].oversText).toBe('0.3');
    expect(done.bowlers['p4'].oversText).toBe('0.3');
    expect(done.needsNewBowler).toBe(true);
  });
});

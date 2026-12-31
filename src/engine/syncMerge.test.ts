import { describe, expect, it } from 'vitest';
import { mergeDatabasesById } from './syncMerge';
import { createInitialDatabase } from './defaults';
import { stripUndefined } from '../storage/firebaseSync';
import type { Match, Player } from '../types';

function makePlayer(id: string, name: string): Player {
  return { id, name, role: 'all-rounder', createdAt: '2026-12-28T00:00:00.000Z' };
}

function makeMatch(id: string, updatedAt: string): Match {
  return {
    id,
    title: id,
    date: '2026-12-28',
    groundId: 'g1',
    groundNameSnapshot: 'School Ground',
    oversLimit: 5,
    teamA: { name: 'A', playerIds: ['p1'] },
    teamB: { name: 'B', playerIds: ['p2'] },
    commonPlayerId: null,
    commonBatAfterWickets: 1,
    tossWinnerSide: 'A',
    tossDecision: 'bat',
    rules: {
      wideRuns: 0,
      noBallRuns: 0,
      ballsPerOver: 6,
      lastManStands: false,
      activeRuleIds: [],
      ruleSnapshots: [],
    },
    innings: [{ inningsNumber: 1, battingSide: 'A', bowlingSide: 'B', events: [] }],
    currentInningsNumber: 1,
    status: 'live',
    lateArrivals: [],
    gullyMoments: [],
    createdAt: updatedAt,
    updatedAt,
  };
}

describe('Race-Condition-Proof Cloud Sync Merge', () => {
  it('keeps ALL players when 3 friends add profiles concurrently on separate phones', () => {
    const sunny = makePlayer('p_sunny', 'Sunny');
    const friendA = makePlayer('p_a', 'Ravi');
    const friendB = makePlayer('p_b', 'Karthik');

    const local = {
      ...createInitialDatabase(),
      players: [sunny, friendA],
      updatedAt: '2026-12-28T10:01:00.000Z',
    };
    const remote = {
      ...createInitialDatabase(),
      players: [sunny, friendB],
      updatedAt: '2026-12-28T10:02:00.000Z',
    };

    const merged = mergeDatabasesById(local, remote);
    const ids = merged.players.map((p) => p.id);
    expect(ids).toContain('p_sunny');
    expect(ids).toContain('p_a');
    expect(ids).toContain('p_b');
    expect(merged.players).toHaveLength(3);
  });

  it('respects tombstone deletedMatchIds so deleted matches never resurrect', () => {
    const m1 = makeMatch('m1', '2026-12-28T10:00:00.000Z');
    const m2 = makeMatch('m2', '2026-12-28T10:05:00.000Z');

    const local = {
      ...createInitialDatabase(),
      matches: [m2],
      deletedMatchIds: ['m1'],
      updatedAt: '2026-12-28T10:10:00.000Z',
    };
    const remote = {
      ...createInitialDatabase(),
      matches: [m1, m2],
      updatedAt: '2026-12-28T10:06:00.000Z',
    };

    const merged = mergeDatabasesById(local, remote);
    expect(merged.matches.map((m) => m.id)).toEqual(['m2']);
    expect(merged.deletedMatchIds).toContain('m1');
  });

  it('respects tombstone deletedPlayerIds so deleted players stay deleted', () => {
    const p1 = makePlayer('p1', 'Sunny');
    const p2 = makePlayer('p2', 'Old');

    const local = {
      ...createInitialDatabase(),
      players: [p1],
      deletedPlayerIds: ['p2'],
      updatedAt: '2026-12-28T10:10:00.000Z',
    };
    const remote = {
      ...createInitialDatabase(),
      players: [p1, p2],
      updatedAt: '2026-12-28T10:09:00.000Z',
    };

    const merged = mergeDatabasesById(local, remote);
    expect(merged.players.map((p) => p.id)).toEqual(['p1']);
  });

  it('stripUndefined removes every nested undefined so Firestore never rejects writes', () => {
    const raw = {
      id: 'm1',
      result: undefined,
      innings: [
        {
          inningsNumber: 1,
          pendingNewBatterId: undefined,
          currentBowlerId: undefined,
          events: [
            {
              id: 'b1',
              batRuns: 4,
              shotZone: undefined,
              wicket: { type: 'bowled', outPlayerId: 'p1', fielderId: undefined },
            },
          ],
        },
      ],
    };

    const cleaned = stripUndefined(raw);
    expect('result' in cleaned).toBe(false);
    expect('pendingNewBatterId' in cleaned.innings[0]).toBe(false);
    expect('currentBowlerId' in cleaned.innings[0]).toBe(false);
    expect('shotZone' in cleaned.innings[0].events[0]).toBe(false);
    expect('fielderId' in cleaned.innings[0].events[0].wicket).toBe(false);
    expect(cleaned.innings[0].events[0].batRuns).toBe(4);
    // Also verify trailing undefined elements inside arrays are filtered out!
    const strippedArr = stripUndefined([cleaned.innings[0], undefined]);
    expect(strippedArr).toHaveLength(1);
  });

  it('picks the newer friend profile photo and details instead of overwriting with stale local copy', () => {
    const oldLocal: Player = {
      id: 'p_friend',
      name: 'Ravi',
      role: 'bowler',
      photoUrl: 'data:image/jpeg;base64,OLD',
      createdAt: '2026-12-28T10:00:00.000Z',
      updatedAt: '2026-12-28T10:00:00.000Z',
    };
    const newRemote: Player = {
      id: 'p_friend',
      name: 'Ravi Express',
      jerseyNumber: 93,
      role: 'bowler',
      photoUrl: 'data:image/jpeg;base64,NEW_PIC',
      createdAt: '2026-12-28T10:00:00.000Z',
      updatedAt: '2026-12-29T12:00:00.000Z',
    };

    const local = { ...createInitialDatabase(), players: [oldLocal] };
    const remote = { ...createInitialDatabase(), players: [newRemote] };
    const merged = mergeDatabasesById(local, remote);

    expect(merged.players).toHaveLength(1);
    expect(merged.players[0].photoUrl).toBe('data:image/jpeg;base64,NEW_PIC');
    expect(merged.players[0].name).toBe('Ravi Express');
    expect(merged.players[0].jerseyNumber).toBe(93);
  });
});

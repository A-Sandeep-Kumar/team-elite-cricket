import type { AppDatabase, CustomRule } from '../types';

export const BUILT_IN_RULES: CustomRule[] = [
  {
    id: 'rule-extras-zero',
    name: 'No Runs for Extras',
    shortTag: '0-Run Extras',
    category: 'extras',
    description: 'Wide & No-Ball give 0 extra runs and must be re-bowled. Runs hit off the bat on a No-Ball still count.',
    isBuiltIn: true,
    enabledByDefault: true,
    effectKind: 'extras_zero',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'rule-one-tip-out',
    name: 'One-Tip One-Hand Out',
    shortTag: '1-Tip 1-Hand',
    category: 'dismissal',
    description: 'Ball caught with one hand after a single bounce off the bat is declared OUT.',
    isBuiltIn: true,
    enabledByDefault: true,
    effectKind: 'one_tip_out',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'rule-no-lbw',
    name: 'No LBW',
    shortTag: 'No LBW',
    category: 'dismissal',
    description: 'Leg Before Wicket appeals are not allowed in gully cricket.',
    isBuiltIn: true,
    enabledByDefault: true,
    effectKind: 'no_lbw',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'rule-last-man-stands',
    name: 'Last Man Stands',
    shortTag: 'Last Man',
    category: 'batting',
    description: 'The final remaining batter may bat alone (with a runner if agreed) until dismissed or overs finish.',
    isBuiltIn: true,
    enabledByDefault: false,
    effectKind: 'last_man_stands',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'rule-direct-wall-out',
    name: 'Direct Hit Wall = Out',
    shortTag: 'Wall Out',
    category: 'boundary',
    description: 'Hitting directly on the designated wall/house on the full is OUT.',
    isBuiltIn: true,
    enabledByDefault: false,
    effectKind: 'none',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'rule-common-player-flex',
    name: 'Common Player Both Sides',
    shortTag: 'Common 2x',
    category: 'match',
    description: 'When player count is odd, the Common (Joker) player bats (at set position) and bowls for both teams.',
    isBuiltIn: true,
    enabledByDefault: true,
    effectKind: 'none',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];

export const GULLY_MOMENT_PRESETS = [
  'Dropped catch',
  'Lost ball',
  'Ball lost in bushes',
  'Aunty caught it',
  'Broken window alert',
  'Epic one-hand stunner',
  'Absolute yorker',
  'Last-over thriller',
  'Hit on the roof',
  'Sledge of the day',
];

export function createInitialDatabase(): AppDatabase {
  return {
    players: [],
    grounds: [],
    rules: [...BUILT_IN_RULES],
    matches: [],
    announcements: [],
    activeMatchId: null,
    clubName: 'Team Elite',
    clubCity: 'Vuyyuru',
    updatedAt: new Date().toISOString(),
  };
}

export function generateId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

export type PlayerRole = 'all-rounder' | 'batter' | 'bowler' | 'keeper';

export interface Player {
  id: string;
  name: string;
  nickname?: string;
  jerseyNumber?: number;
  role: PlayerRole;
  photoUrl?: string; // Compressed square JPEG data URL (₹0 Firestore-safe)
  /** Optional 4-digit personal PIN so only the player (or Admin PIN) can edit/delete */
  profilePin?: string;
  /** Verified Google Sign-In UID that owns this profile */
  ownerUid?: string;
  /** Device client ID that originally created this player */
  createdByClientId?: string;
  createdAt: string;
  updatedAt?: string;
  isGuest?: boolean;
}

export interface Ground {
  id: string;
  name: string;
  location?: string;
  notes?: string;
  pitchType?: 'concrete' | 'matting' | 'mud' | 'turf' | 'terrace';
  createdAt: string;
}

export type RuleCategory = 'extras' | 'dismissal' | 'batting' | 'bowling' | 'boundary' | 'match';

export type RuleEffectKind =
  | 'extras_zero'
  | 'extras_one'
  | 'last_man_stands'
  | 'one_tip_out'
  | 'no_lbw'
  | 'none';

export interface CustomRule {
  id: string;
  name: string;
  shortTag: string;
  category: RuleCategory;
  description: string;
  isBuiltIn?: boolean;
  enabledByDefault?: boolean;
  effectKind?: RuleEffectKind;
  createdAt: string;
}

export interface RuleSnapshot {
  id: string;
  name: string;
  shortTag: string;
  category: RuleCategory;
  description: string;
}

export type ExtraType = 'none' | 'wide' | 'noball';

export type WicketType =
  | 'bowled'
  | 'caught'
  | 'run_out'
  | 'stumped'
  | 'one_tip_out'
  | 'hit_wicket'
  | 'retired_out'
  | 'wall_out'
  | 'other';

export interface WicketInfo {
  type: WicketType;
  outPlayerId: string;
  fielderId?: string;
  note?: string;
}

export type ShotZone = 'straight' | 'off' | 'leg' | 'behind';

export interface BallEvent {
  id: string;
  seq: number;
  inningsNumber: 1 | 2;
  strikerId: string;
  nonStrikerId: string;
  bowlerId: string;
  batRuns: number;
  extraType: ExtraType;
  extraRuns: number;
  isLegal: boolean;
  wicket?: WicketInfo;
  gullyTag?: string;
  shotZone?: ShotZone;
  timestamp: string;
}

export interface MatchTeam {
  name: string;
  captainId?: string;
  playerIds: string[];
}

export interface MatchRulesConfig {
  wideRuns: number; // Default 0 for Team Elite
  noBallRuns: number; // Default 0 for Team Elite
  ballsPerOver: number; // Default 6
  lastManStands: boolean;
  activeRuleIds: string[];
  ruleSnapshots: RuleSnapshot[];
}

export interface InningsMeta {
  inningsNumber: 1 | 2;
  battingSide: 'A' | 'B';
  bowlingSide: 'A' | 'B';
  wicketKeeperId?: string;
  openingStrikerId?: string;
  openingNonStrikerId?: string;
  openingBowlerId?: string;
  /** Latest manually selected players (re-syncs seamlessly with Undo) */
  currentBowlerId?: string;
  pendingNewBatterId?: string;
  events: BallEvent[];
  isDeclaredOrEnded?: boolean;
  /** If innings 2, target is computed from innings 1 + 1 */
}

export type MatchStatus = 'live' | 'innings_break' | 'completed';

export interface MatchResult {
  winnerSide: 'A' | 'B' | 'tie' | 'abandoned';
  summary: string;
  marginText: string;
}

export interface Match {
  id: string;
  title: string;
  date: string;
  groundId: string;
  groundNameSnapshot: string;
  oversLimit: number;
  teamA: MatchTeam;
  teamB: MatchTeam;
  commonPlayerId: string | null;
  /**
   * 0 = opener, 1 = 1 Down (after 1st wicket), 2 = 2 Down (after 2nd wicket), etc.
   */
  commonBatAfterWickets: number;
  tossWinnerSide: 'A' | 'B';
  tossDecision: 'bat' | 'bowl';
  rules: MatchRulesConfig;
  innings: [InningsMeta, InningsMeta?];
  currentInningsNumber: 1 | 2;
  status: MatchStatus;
  result?: MatchResult;
  lateArrivals: Array<{
    playerId: string;
    side: 'A' | 'B' | 'common';
    joinedAtInnings: 1 | 2;
    joinedAtBallSeq: number;
    timestamp: string;
  }>;
  gullyMoments: Array<{
    id: string;
    inningsNumber: 1 | 2;
    tag: string;
    playerId?: string;
    note?: string;
    timestamp: string;
  }>;
  reactions?: Record<string, number>;
  /** Live fan predictions: key = voterName or clientId */
  predictions?: Record<string, { pick: 'A' | 'B'; name: string }>;
  createdAt: string;
  updatedAt: string;
}

export type AnnouncementCategory = 'match' | 'collection' | 'poll' | 'general';

export type PollVote = 'in' | 'out' | 'maybe';

export interface Announcement {
  id: string;
  title: string;
  body: string;
  category: AnnouncementCategory;
  pinned: boolean;
  createdAt: string;
  matchMeta?: {
    opponent?: string;
    dateText?: string;
    timeText?: string;
    groundName?: string;
  };
  collectionMeta?: {
    amountPerPlayer: number;
    reason?: string;
    payments: Record<string, boolean>; // playerId -> paid?
  };
  pollMeta?: {
    dateText?: string;
    timeText?: string;
    groundName?: string;
    votes: Record<string, PollVote>; // playerId -> in | out | maybe
  };
}

export interface AppDatabase {
  players: Player[];
  grounds: Ground[];
  rules: CustomRule[];
  matches: Match[];
  announcements: Announcement[];
  activeMatchId: string | null;
  clubName: string;
  clubCity: string;
  scorerPin?: string; // Optional 4-digit PIN to guard live scoring
  /** Tombstone IDs so deleted players/matches/grounds/notices stay deleted across all phones */
  deletedPlayerIds?: string[];
  deletedMatchIds?: string[];
  deletedGroundIds?: string[];
  deletedAnnouncementIds?: string[];
  deletedRuleIds?: string[];
  updatedAt: string;
}

// ---------- Derived / Computed Read Models ----------

export interface BatterInningsStats {
  playerId: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  dots: number;
  isOut: boolean;
  dismissalText: string;
  battingOrder: number;
  isCommonPlayer: boolean;
  strikeRate: number;
  dismissedByBowlerId?: string;
  dismissalType?: WicketType;
  fielderId?: string;
}

export interface BowlerInningsStats {
  playerId: string;
  legalBalls: number;
  oversText: string;
  runsConceded: number;
  wickets: number;
  wides: number;
  noBalls: number;
  dots: number;
  foursConceded: number;
  sixesConceded: number;
  maidens: number;
  isCommonPlayer: boolean;
  economy: number;
}

export interface FallOfWicket {
  wicketNumber: number;
  runs: number;
  legalBalls: number;
  oversText: string;
  outPlayerId: string;
  dismissalText: string;
}

export interface OverSummary {
  overNumber: number; // 1-indexed
  bowlerId: string;
  runs: number;
  wickets: number;
  balls: BallEvent[];
}

export interface InningsComputedState {
  inningsNumber: 1 | 2;
  battingSide: 'A' | 'B';
  bowlingSide: 'A' | 'B';
  runs: number;
  wickets: number;
  legalBalls: number;
  oversText: string;
  ballsPerOver: number;
  oversLimit: number;
  maxLegalBalls: number;
  extrasTotal: number;
  wides: number;
  noBalls: number;
  crr: number;
  target?: number;
  runsNeeded?: number;
  ballsRemaining: number;
  rrr?: number;
  strikerId: string | null;
  nonStrikerId: string | null;
  currentBowlerId: string | null;
  lastCompletedOverBowlerId: string | null;
  partnershipRuns: number;
  partnershipBalls: number;
  batters: Record<string, BatterInningsStats>;
  batterOrder: string[];
  bowlers: Record<string, BowlerInningsStats>;
  bowlerOrder: string[];
  fallOfWickets: FallOfWicket[];
  overs: OverSummary[];
  recentBalls: BallEvent[];
  totalAvailableBatters: number;
  maxWickets: number;
  needsOpeningSetup: boolean;
  needsNewBatter: boolean;
  needsNewBowler: boolean;
  commonPlayerDueToBat: boolean;
  commonPlayerAlreadyBatted: boolean;
  isLastManBatting: boolean;
  isInningsComplete: boolean;
  completionReason?: 'all_out' | 'overs_completed' | 'target_chased' | 'declared';
}

export interface PlayerCareerStats {
  playerId: string;
  matchesPlayed: number;
  wins: number;
  losses: number;
  ties: number;
  winPct: number;
  inningsBatted: number;
  runs: number;
  ballsFaced: number;
  fours: number;
  sixes: number;
  ducks: number;
  highScore: number;
  notOuts: number;
  battingAverage: number;
  strikeRate: number;
  inningsBowled: number;
  legalBallsBowled: number;
  oversBowledText: string;
  runsConceded: number;
  wickets: number;
  wides: number;
  noBalls: number;
  economy: number;
  bestBowlingWickets: number;
  bestBowlingRuns: number;
  catches: number;
  commonMatches: number;
  mvpPoints: number;
}

import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  doc,
  getFirestore,
  increment,
  onSnapshot,
  runTransaction,
  setDoc,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore';
import type { AppDatabase, Match } from '../types';
import { loadFirebaseConfig, type FirebaseConfig } from './db';
import { mergeDatabasesById } from '../engine/syncMerge';

const CLUB_DOC_PATH = 'team_elite_vuyyuru';

/**
 * Recursively strips all `undefined` properties (which Firestore rejects with
 * "Unsupported field value: undefined", silently breaking live sync!).
 */
export function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

let cachedApp: FirebaseApp | null = null;
let cachedDb: Firestore | null = null;
let cachedKey = '';

function getFirestoreInstance(configOverride?: FirebaseConfig | null): Firestore | null {
  const cfg = configOverride ?? loadFirebaseConfig();
  if (!cfg) return null;
  const key = `${cfg.projectId}:${cfg.apiKey}`;
  if (cachedDb && cachedKey === key) return cachedDb;

  try {
    const existing = getApps().find((a) => a.name === 'team-elite-live');
    cachedApp = existing ?? initializeApp(cfg, 'team-elite-live');
    cachedDb = getFirestore(cachedApp);
    cachedKey = key;
    return cachedDb;
  } catch (err) {
    console.warn('Firebase init skipped:', err);
    return null;
  }
}

export function isLiveSyncConfigured(): boolean {
  return Boolean(loadFirebaseConfig());
}

/**
 * Push a live match snapshot to Firebase Firestore (Spark Free tier).
 * Safe no-op if Firebase is not configured or device is offline.
 */
export async function pushLiveMatchSnapshot(
  match: Match,
  playerNames: Record<string, string>
): Promise<{ synced: boolean; error?: string }> {
  const db = getFirestoreInstance();
  if (!db) return { synced: false };

  try {
    const cleanMatch = stripUndefined(match);
    const cleanNames = stripUndefined(playerNames);
    await setDoc(
      doc(db, 'live_matches', match.id),
      {
        match: cleanMatch,
        playerNames: cleanNames,
        updatedAt: new Date().toISOString(),
      }
    );
    return { synced: true };
  } catch (err) {
    console.error('pushLiveMatchSnapshot failed:', err);
    return {
      synced: false,
      error: err instanceof Error ? err.message : 'Sync failed (offline)',
    };
  }
}

/**
 * Subscribe to a live match document so neighbours/spectators get instant updates.
 */
export function subscribeLiveMatch(
  matchId: string,
  onData: (payload: { match: Match; playerNames: Record<string, string>; updatedAt: string }) => void,
  onError?: (msg: string) => void
): Unsubscribe | null {
  const db = getFirestoreInstance();
  if (!db) return null;

  return onSnapshot(
    doc(db, 'live_matches', matchId),
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data() as {
        match?: Match;
        playerNames?: Record<string, string>;
        updatedAt?: string;
      };
      if (data.match) {
        onData({
          match: data.match,
          playerNames: data.playerNames || {},
          updatedAt: data.updatedAt || new Date().toISOString(),
        });
      }
    },
    (err) => {
      onError?.(err.message);
    }
  );
}

/**
 * Atomically merge and push the shared Team Elite club database using a Firestore
 * transaction. Prevents concurrent phones from overwriting each other's players,
 * matches, grounds, or notices (handles 20–50 concurrent users safely!).
 */
export async function pushClubDatabase(
  clubDb: AppDatabase,
  originClientId: string
): Promise<{ synced: boolean; merged?: AppDatabase; error?: string }> {
  const fs = getFirestoreInstance();
  if (!fs) return { synced: false };

  const ref = doc(fs, 'club_data', CLUB_DOC_PATH);

  try {
    const mergedResult = await runTransaction(fs, async (tx) => {
      const snap = await tx.get(ref);
      let finalDb: AppDatabase = clubDb;

      if (snap.exists()) {
        const data = snap.data() as Partial<AppDatabase>;
        const remoteNormalized: AppDatabase = {
          players: Array.isArray(data.players) ? data.players : [],
          grounds: Array.isArray(data.grounds) ? data.grounds : [],
          rules: Array.isArray(data.rules) ? data.rules : [],
          matches: Array.isArray(data.matches) ? data.matches : [],
          announcements: Array.isArray(data.announcements) ? data.announcements : [],
          activeMatchId: typeof data.activeMatchId === 'string' ? data.activeMatchId : null,
          clubName: data.clubName || 'Team Elite',
          clubCity: data.clubCity || 'Vuyyuru',
          scorerPin: data.scorerPin,
          deletedPlayerIds: Array.isArray(data.deletedPlayerIds) ? data.deletedPlayerIds : [],
          deletedMatchIds: Array.isArray(data.deletedMatchIds) ? data.deletedMatchIds : [],
          deletedGroundIds: Array.isArray(data.deletedGroundIds) ? data.deletedGroundIds : [],
          deletedAnnouncementIds: Array.isArray(data.deletedAnnouncementIds)
            ? data.deletedAnnouncementIds
            : [],
          deletedRuleIds: Array.isArray(data.deletedRuleIds) ? data.deletedRuleIds : [],
          updatedAt: data.updatedAt || new Date().toISOString(),
        };
        finalDb = mergeDatabasesById(clubDb, remoteNormalized);
      }

      tx.set(
        ref,
        stripUndefined({
          ...finalDb,
          originClientId,
          updatedAt: new Date().toISOString(),
        })
      );

      return finalDb;
    });

    return { synced: true, merged: mergedResult };
  } catch (err) {
    console.error('pushClubDatabase failed:', err);
    return {
      synced: false,
      error: err instanceof Error ? err.message : 'Cloud sync failed (offline)',
    };
  }
}

/**
 * Subscribe to the shared Team Elite club database for real-time updates
 * across every teammate's phone.
 */
export function subscribeClubDatabase(
  onData: (payload: { db: AppDatabase; originClientId?: string }) => void,
  onError?: (msg: string) => void,
  onConnectedEmpty?: () => void
): Unsubscribe | null {
  const fs = getFirestoreInstance();
  if (!fs) return null;

  return onSnapshot(
    doc(fs, 'club_data', CLUB_DOC_PATH),
    (snap) => {
      if (!snap.exists()) {
        onConnectedEmpty?.();
        return;
      }
      const data = snap.data() as Partial<AppDatabase> & { originClientId?: string };
      const normalized: AppDatabase = {
        players: Array.isArray(data.players) ? data.players : [],
        grounds: Array.isArray(data.grounds) ? data.grounds : [],
        rules: Array.isArray(data.rules) ? data.rules : [],
        matches: Array.isArray(data.matches) ? data.matches : [],
        announcements: Array.isArray(data.announcements) ? data.announcements : [],
        activeMatchId: typeof data.activeMatchId === 'string' ? data.activeMatchId : null,
        clubName: data.clubName || 'Team Elite',
        clubCity: data.clubCity || 'Vuyyuru',
        scorerPin: data.scorerPin,
        deletedPlayerIds: Array.isArray(data.deletedPlayerIds) ? data.deletedPlayerIds : [],
        deletedMatchIds: Array.isArray(data.deletedMatchIds) ? data.deletedMatchIds : [],
        deletedGroundIds: Array.isArray(data.deletedGroundIds) ? data.deletedGroundIds : [],
        deletedAnnouncementIds: Array.isArray(data.deletedAnnouncementIds)
          ? data.deletedAnnouncementIds
          : [],
        deletedRuleIds: Array.isArray(data.deletedRuleIds) ? data.deletedRuleIds : [],
        updatedAt: data.updatedAt || new Date().toISOString(),
      };
      onData({ db: normalized, originClientId: data.originClientId });
    },
    (err) => {
      onError?.(err.message);
    }
  );
}

/**
 * Increment and subscribe to the live Team Elite visitor counter.
 * Counted once per browser session so refreshes don't artificially inflate it.
 */
export async function recordAppVisit(): Promise<void> {
  const fs = getFirestoreInstance();
  if (!fs) return;
  try {
    if (sessionStorage.getItem('team_elite_visit_recorded') === '1') return;
    sessionStorage.setItem('team_elite_visit_recorded', '1');
    await setDoc(
      doc(fs, 'club_data', 'app_stats'),
      { totalVisits: increment(1), lastVisitAt: new Date().toISOString() },
      { merge: true }
    );
  } catch {
    // Offline-safe no-op
  }
}

export function subscribeVisitorCount(onCount: (count: number) => void): Unsubscribe | null {
  const fs = getFirestoreInstance();
  if (!fs) return null;
  return onSnapshot(
    doc(fs, 'club_data', 'app_stats'),
    (snap) => {
      if (!snap.exists()) return;
      const data = snap.data() as { totalVisits?: number };
      if (typeof data.totalVisits === 'number') {
        onCount(data.totalVisits);
      }
    },
    () => {
      // Offline-safe no-op
    }
  );
}

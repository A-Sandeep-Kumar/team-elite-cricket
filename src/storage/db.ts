import type { AppDatabase } from '../types';
import { BUILT_IN_RULES, createInitialDatabase } from '../engine/defaults';

const STORAGE_KEY = 'team_elite_vuyyuru_db_v1';
const FIREBASE_CONFIG_KEY = 'team_elite_firebase_config_v1';
const DEVICE_ID_KEY = 'team_elite_device_id_v1';

/** Persistent anonymous device ID so creators own profiles they create on their phone */
export function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_KEY);
    if (existing) return existing;
    const created = `dev_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
    localStorage.setItem(DEVICE_ID_KEY, created);
    return created;
  } catch {
    return `dev_${Date.now().toString(36)}`;
  }
}

export interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
  measurementId?: string;
}

/** Built-in Firebase config loaded from Vite env vars (.env.local, gitignored) */
export const DEFAULT_FIREBASE_CONFIG: FirebaseConfig | null =
  import.meta.env.VITE_FIREBASE_API_KEY &&
  import.meta.env.VITE_FIREBASE_PROJECT_ID &&
  import.meta.env.VITE_FIREBASE_APP_ID
    ? {
        apiKey: String(import.meta.env.VITE_FIREBASE_API_KEY),
        authDomain:
          String(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '') ||
          `${import.meta.env.VITE_FIREBASE_PROJECT_ID}.firebaseapp.com`,
        projectId: String(import.meta.env.VITE_FIREBASE_PROJECT_ID),
        storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET
          ? String(import.meta.env.VITE_FIREBASE_STORAGE_BUCKET)
          : undefined,
        messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID
          ? String(import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID)
          : undefined,
        appId: String(import.meta.env.VITE_FIREBASE_APP_ID),
        measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID
          ? String(import.meta.env.VITE_FIREBASE_MEASUREMENT_ID)
          : undefined,
      }
    : null;

export function loadDatabase(): AppDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialDatabase();
    const parsed = JSON.parse(raw) as Partial<AppDatabase>;

    // Ensure built-in rules are always present without losing custom rules
    const existingRules = Array.isArray(parsed.rules) ? parsed.rules : [];
    const ruleIds = new Set(existingRules.map((r) => r.id));
    const mergedRules = [
      ...existingRules,
      ...BUILT_IN_RULES.filter((r) => !ruleIds.has(r.id)),
    ];

    return {
      players: Array.isArray(parsed.players) ? parsed.players : [],
      grounds: Array.isArray(parsed.grounds) ? parsed.grounds : [],
      rules: mergedRules,
      matches: Array.isArray(parsed.matches) ? parsed.matches : [],
      announcements: Array.isArray(parsed.announcements) ? parsed.announcements : [],
      activeMatchId: typeof parsed.activeMatchId === 'string' ? parsed.activeMatchId : null,
      clubName: parsed.clubName || 'Team Elite',
      clubCity: parsed.clubCity || 'Vuyyuru',
      scorerPin: parsed.scorerPin,
      deletedPlayerIds: Array.isArray(parsed.deletedPlayerIds) ? parsed.deletedPlayerIds : [],
      deletedMatchIds: Array.isArray(parsed.deletedMatchIds) ? parsed.deletedMatchIds : [],
      deletedGroundIds: Array.isArray(parsed.deletedGroundIds) ? parsed.deletedGroundIds : [],
      deletedAnnouncementIds: Array.isArray(parsed.deletedAnnouncementIds)
        ? parsed.deletedAnnouncementIds
        : [],
      deletedRuleIds: Array.isArray(parsed.deletedRuleIds) ? parsed.deletedRuleIds : [],
      updatedAt: parsed.updatedAt || new Date().toISOString(),
    };
  } catch {
    return createInitialDatabase();
  }
}

export function saveDatabase(db: AppDatabase): void {
  try {
    const stamped: AppDatabase = { ...db, updatedAt: new Date().toISOString() };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stamped));
  } catch (err) {
    console.error('Failed to persist Team Elite DB locally:', err);
  }
}

export function loadFirebaseConfig(): FirebaseConfig | null {
  try {
    const raw = localStorage.getItem(FIREBASE_CONFIG_KEY);
    if (!raw) return DEFAULT_FIREBASE_CONFIG;
    const cfg = JSON.parse(raw) as FirebaseConfig;
    if (!cfg.apiKey || !cfg.projectId || !cfg.appId) return DEFAULT_FIREBASE_CONFIG;
    return cfg;
  } catch {
    return DEFAULT_FIREBASE_CONFIG;
  }
}

export function saveFirebaseConfig(config: FirebaseConfig | null): void {
  if (!config) {
    localStorage.removeItem(FIREBASE_CONFIG_KEY);
    return;
  }
  localStorage.setItem(FIREBASE_CONFIG_KEY, JSON.stringify(config));
}

export function exportDatabaseJson(db: AppDatabase): string {
  return JSON.stringify(db, null, 2);
}

export function importDatabaseJson(raw: string): AppDatabase {
  const parsed = JSON.parse(raw) as Partial<AppDatabase>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid backup file format.');
  }
  const existingRules = Array.isArray(parsed.rules) ? parsed.rules : [];
  const ruleIds = new Set(existingRules.map((r) => r.id));
  return {
    players: Array.isArray(parsed.players) ? parsed.players : [],
    grounds: Array.isArray(parsed.grounds) ? parsed.grounds : [],
    rules: [...existingRules, ...BUILT_IN_RULES.filter((r) => !ruleIds.has(r.id))],
    matches: Array.isArray(parsed.matches) ? parsed.matches : [],
    announcements: Array.isArray(parsed.announcements) ? parsed.announcements : [],
    activeMatchId: typeof parsed.activeMatchId === 'string' ? parsed.activeMatchId : null,
    clubName: parsed.clubName || 'Team Elite',
    clubCity: parsed.clubCity || 'Vuyyuru',
    updatedAt: new Date().toISOString(),
  };
}

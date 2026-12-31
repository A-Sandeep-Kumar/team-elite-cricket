import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import type { Player } from '../types';
import { loadFirebaseConfig } from './db';

export interface AuthProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  isAdmin: boolean;
}

const ADMIN_EMAIL = String(import.meta.env.VITE_ADMIN_EMAIL || '').trim().toLowerCase();

let cachedAuth: Auth | null = null;

function getAuthInstance(): Auth | null {
  const cfg = loadFirebaseConfig();
  if (!cfg) return null;
  if (cachedAuth) return cachedAuth;
  try {
    const existing: FirebaseApp | undefined = getApps().find(
      (a) => a.name === 'team-elite-live'
    );
    const app = existing ?? initializeApp(cfg, 'team-elite-live');
    cachedAuth = getAuth(app);
    return cachedAuth;
  } catch (err) {
    console.warn('Firebase Auth init skipped:', err);
    return null;
  }
}

function toAuthProfile(user: User): AuthProfile {
  const email = (user.email || '').toLowerCase();
  const isAdmin = Boolean(ADMIN_EMAIL && email === ADMIN_EMAIL);
  return {
    uid: user.uid,
    displayName: user.displayName || email.split('@')[0] || 'Player',
    email: user.email || '',
    photoURL: user.photoURL || undefined,
    isAdmin,
  };
}

export function subscribeAuthUser(
  onUser: (user: AuthProfile | null) => void
): () => void {
  const auth = getAuthInstance();
  if (!auth) {
    onUser(null);
    return () => {};
  }
  return onAuthStateChanged(auth, (u) => {
    onUser(u ? toAuthProfile(u) : null);
  });
}

export async function signInWithGoogle(): Promise<{
  user: AuthProfile | null;
  error?: string;
}> {
  const auth = getAuthInstance();
  if (!auth) return { user: null, error: 'Firebase is not configured yet.' };
  try {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(auth, provider);
    return { user: toAuthProfile(cred.user) };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Google Sign-In cancelled.';
    if (msg.includes('popup-closed-by-user')) {
      return { user: null, error: 'Sign-In popup closed.' };
    }
    return { user: null, error: msg };
  }
}

export async function signOutGoogle(): Promise<void> {
  const auth = getAuthInstance();
  if (!auth) return;
  try {
    await signOut(auth);
  } catch {
    // Ignore sign-out errors
  }
}

export function canEditOrDeletePlayer(
  player: Player,
  user: AuthProfile | null,
  action: 'edit' | 'delete',
  deviceId: string
): { allowed: boolean; reason?: string; needsPin?: boolean } {
  // Club Admin always has full control
  if (user?.isAdmin) return { allowed: true };

  // Verified profile owner always has full control
  if (player.ownerUid && user && user.uid === player.ownerUid) {
    return { allowed: true };
  }

  // If a personal 4-digit PIN is set, allow unlocking with that PIN
  // (lets friends edit their own profile/photo even if Admin created it for them!)
  if (player.profilePin) {
    return { allowed: false, needsPin: true };
  }

  // Google-verified profile lock (when no personal PIN override is set)
  if (player.ownerUid) {
    if (!user) {
      return {
        allowed: false,
        reason: `Sign in with Google to ${action} ${player.name}'s verified profile.`,
      };
    }
    return {
      allowed: false,
      reason: `Locked — only ${player.name}'s Google account (or Club Admin) can ${action} this profile.`,
    };
  }

  // Fallback for legacy unlinked profiles: creator device
  if (
    action === 'delete' &&
    player.createdByClientId &&
    player.createdByClientId !== deviceId
  ) {
    return {
      allowed: false,
      reason: `Only ${player.name}'s creator or Club Admin can delete this profile.`,
    };
  }
  return { allowed: true };
}

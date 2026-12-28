import { useState } from 'react';
import {
  Bell,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  Crown,
  Database,
  Download,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  LogOut,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { AuthProfile } from '../storage/firebaseAuth';
import type { AppDatabase } from '../types';
import {
  exportDatabaseJson,
  importDatabaseJson,
  loadFirebaseConfig,
  saveFirebaseConfig,
  type FirebaseConfig,
} from '../storage/db';
import { generateId } from '../engine/defaults';
import {
  getNotificationPermission,
  isNotificationsEnabled,
  requestNotificationPermission,
  sendLocalNotification,
  setNotificationsMuted,
} from '../utils/notifications';
import { hashPin, isHashedPin } from '../utils/hash';

interface SettingsModalProps {
  db: AppDatabase;
  authUser: AuthProfile | null;
  onSignInGoogle: () => Promise<{ user: AuthProfile | null; error?: string }>;
  onSignOutGoogle: () => Promise<void>;
  onClose: () => void;
  onReplaceDb: (db: AppDatabase) => void;
  onSyncStatusChange: () => void;
}

export function SettingsModal({
  db,
  authUser,
  onSignInGoogle,
  onSignOutGoogle,
  onClose,
  onReplaceDb,
  onSyncStatusChange,
}: SettingsModalProps) {
  const existing = loadFirebaseConfig();
  const [apiKey, setApiKey] = useState(existing?.apiKey || '');
  const [authDomain, setAuthDomain] = useState(existing?.authDomain || '');
  const [projectId, setProjectId] = useState(existing?.projectId || '');
  const [appId, setAppId] = useState(existing?.appId || '');
  const [rawSnippet, setRawSnippet] = useState('');
  const [message, setMessage] = useState('');
  const [demoAdded, setDemoAdded] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [pinInput, setPinInput] = useState(
    db.scorerPin && !isHashedPin(db.scorerPin) ? db.scorerPin : ''
  );
  const [showScorerPin, setShowScorerPin] = useState(false);
  const [fxEnabled, setFxEnabled] = useState(
    () => localStorage.getItem('team_elite_fx_v1') !== 'off'
  );
  const [notifOn, setNotifOn] = useState(() => isNotificationsEnabled());
  const notifPerm = getNotificationPermission();

  const handleToggleNotifications = async () => {
    if (notifPerm === 'unsupported') {
      setMessage('Notifications are not supported in this browser.');
      return;
    }
    if (notifPerm !== 'granted') {
      const granted = await requestNotificationPermission();
      setNotifOn(granted);
      if (granted) {
        sendLocalNotification(
          'Team Elite Notifications ON',
          'You will get live alerts for notices, matches & results!'
        );
        setMessage('Live notifications enabled!');
      } else {
        setMessage('Notification permission blocked by browser.');
      }
      return;
    }
    const next = !notifOn;
    setNotificationsMuted(!next);
    setNotifOn(next);
    if (next) {
      sendLocalNotification('Team Elite', 'Notifications are back ON!');
    }
    setMessage(next ? 'Notifications turned ON.' : 'Notifications muted.');
  };

  const handleToggleFx = () => {
    const next = !fxEnabled;
    setFxEnabled(next);
    localStorage.setItem('team_elite_fx_v1', next ? 'on' : 'off');
    setMessage(next ? 'Celebrations & haptics turned ON.' : 'Celebrations & haptics muted.');
  };

  const handleSavePin = async () => {
    const clean = pinInput.replace(/\D/g, '').slice(0, 4);
    if (clean.length > 0 && clean.length < 4) {
      setMessage('Scorer PIN must be exactly 4 digits (or leave empty to remove).');
      return;
    }
    const nextPin = clean.length === 4 ? await hashPin(clean) : undefined;
    onReplaceDb({
      ...db,
      scorerPin: nextPin,
      updatedAt: new Date().toISOString(),
    });
    setPinInput('');
    setMessage(nextPin ? 'Scorer 4-digit PIN Lock enabled (SHA-256 encrypted)!' : 'Scorer PIN Lock removed.');
  };

  const handleParseSnippet = (text: string) => {
    setRawSnippet(text);
    const pick = (key: string) => {
      const m = text.match(new RegExp(`${key}\\s*[:=]\\s*["']([^"']+)["']`));
      return m?.[1] || '';
    };
    const ak = pick('apiKey');
    const pid = pick('projectId');
    const aid = pick('appId');
    const ad = pick('authDomain');
    if (ak) setApiKey(ak);
    if (pid) setProjectId(pid);
    if (aid) setAppId(aid);
    if (ad) setAuthDomain(ad);
    if (ak && pid && aid) {
      setMessage('Config detected! Tap "Connect Live Sync" to activate.');
    }
  };

  const handleSaveFirebase = () => {
    if (!apiKey.trim() || !projectId.trim() || !appId.trim()) {
      setMessage('Please enter API Key, Project ID, and App ID.');
      return;
    }
    const cfg: FirebaseConfig = {
      apiKey: apiKey.trim(),
      authDomain: authDomain.trim() || `${projectId.trim()}.firebaseapp.com`,
      projectId: projectId.trim(),
      appId: appId.trim(),
    };
    saveFirebaseConfig(cfg);
    onSyncStatusChange();
    setMessage('Firebase Free Live Sync connected!');
  };

  const handleClearFirebase = () => {
    saveFirebaseConfig(null);
    setApiKey('');
    setAuthDomain('');
    setProjectId('');
    setAppId('');
    onSyncStatusChange();
    setMessage('Reset to default Team Elite cloud config.');
  };

  const handleExport = () => {
    const json = exportDatabaseJson(db);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `team-elite-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMessage('Backup JSON downloaded.');
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = importDatabaseJson(String(reader.result));
        onReplaceDb(imported);
        setMessage('Backup restored successfully!');
      } catch (err) {
        setMessage(err instanceof Error ? err.message : 'Invalid backup file.');
      }
    };
    reader.readAsText(file);
  };

  const handleLoadDemoSquad = () => {
    const now = new Date().toISOString();
    const demoPlayers = [
      { name: 'Sunny', nickname: 'Skipper', jerseyNumber: 7, role: 'all-rounder' as const },
      { name: 'Karthik', nickname: 'Power', jerseyNumber: 18, role: 'batter' as const },
      { name: 'Ravi', nickname: 'Express', jerseyNumber: 93, role: 'bowler' as const },
      { name: 'Teja', nickname: 'Gloves', jerseyNumber: 1, role: 'keeper' as const },
      { name: 'Vamsi', nickname: 'Joker', jerseyNumber: 33, role: 'all-rounder' as const },
      { name: 'Akhil', nickname: 'Finisher', jerseyNumber: 45, role: 'batter' as const },
      { name: 'Naveen', nickname: 'Yorker', jerseyNumber: 11, role: 'bowler' as const },
    ].map((p) => ({ ...p, id: generateId('pl'), createdAt: now }));

    const demoGrounds = [
      {
        id: generateId('gr'),
        name: 'School Ground',
        location: 'Vuyyuru',
        pitchType: 'mud' as const,
        notes: 'Big straight boundary, wall on left side',
        createdAt: now,
      },
      {
        id: generateId('gr'),
        name: 'Park Ground',
        location: 'Vuyyuru',
        pitchType: 'concrete' as const,
        notes: 'Short leg side, 1-tip out near gate',
        createdAt: now,
      },
    ];

    onReplaceDb({
      ...db,
      players: [...db.players, ...demoPlayers],
      grounds: [...db.grounds, ...demoGrounds],
      updatedAt: now,
    });
    setDemoAdded(true);
    setMessage('Added 7 sample players & 2 grounds (you can edit/delete anytime).');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full max-w-lg max-h-[88vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-zinc-950 border border-zinc-800 overflow-hidden shadow-2xl">
        {/* Sticky Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-800 bg-zinc-950 shrink-0">
          <h2 className="royal-title text-lg font-black text-white">App Settings</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto p-5 space-y-4 safe-bottom">
          {message && (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 px-3 py-2 text-xs font-semibold text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {message}
            </div>
          )}

          {/* Google Account Verification */}
          <div className="rounded-2xl bg-zinc-900 border border-amber-400/35 p-4 space-y-2.5">
            {authUser ? (
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  {authUser.photoURL ? (
                    <img
                      src={authUser.photoURL}
                      alt={authUser.displayName}
                      className="w-10 h-10 rounded-full object-cover ring-2 ring-amber-400 shrink-0"
                    />
                  ) : (
                    <span className="w-10 h-10 rounded-full bg-amber-400/20 text-amber-400 font-black flex items-center justify-center shrink-0">
                      {authUser.displayName.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-black text-white flex items-center gap-1.5 truncate">
                      <span className="truncate">{authUser.displayName}</span>
                      {authUser.isAdmin && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-400 text-zinc-950 text-[9px] font-black uppercase shrink-0">
                          <Crown className="w-2.5 h-2.5" /> Admin
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-zinc-400 truncate">{authUser.email}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void onSignOutGoogle()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-zinc-950 border border-zinc-800 text-[11px] font-bold text-zinc-300 shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Out
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="text-xs font-bold text-white">
                  Protect Your Player Profile with Google
                </div>
                <p className="text-[11px] text-zinc-400">
                  1-tap Google Sign-In locks your profile so only you (or Club Admin) can edit or delete it. Watching live scores stays open with no login.
                </p>
                <button
                  type="button"
                  onClick={() => void onSignInGoogle()}
                  className="w-full py-2.5 rounded-xl bg-white text-zinc-950 font-black text-xs flex items-center justify-center gap-2 shadow active:scale-[0.98] transition"
                >
                  <LogIn className="w-4 h-4" />
                  Continue with Google
                </button>
              </div>
            )}
          </div>

          {/* Cloud Status Pill */}
          <div className="flex items-center justify-between rounded-2xl bg-zinc-900 border border-emerald-500/25 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <Cloud className="w-4 h-4 text-emerald-400" />
              <div>
                <div className="text-xs font-bold text-white">Team Elite Cloud Sync</div>
                <div className="text-[10px] text-zinc-400">
                  {existing ? `Connected • ${existing.projectId}` : 'Offline mode'}
                </div>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 text-[10px] font-black uppercase">
              {existing ? 'Live' : 'Local'}
            </span>
          </div>

          {/* Notifications */}
          <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Bell className="w-4 h-4 text-amber-400" />
                Match & Notice Alerts
              </h3>
              <button
                type="button"
                onClick={handleToggleNotifications}
                className={`px-3 py-1 rounded-full text-[10px] font-black uppercase ${
                  notifOn
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'bg-amber-400 text-zinc-950'
                }`}
              >
                {notifOn ? 'Alerts ON' : 'Enable'}
              </button>
            </div>
            <p className="text-xs text-zinc-400">
              Instant alerts for new notices, matches & final results.
            </p>
          </div>

          {/* Scorer PIN & Celebrations */}
          <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Lock className="w-4 h-4 text-amber-400" />
                Scorer Lock & Celebrations
              </h3>
              <div className="flex items-center gap-1.5">
                {db.scorerPin && (
                  <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[9px] font-black uppercase">
                    <CheckCircle2 className="w-3 h-3" /> PIN ON
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleToggleFx}
                  className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase ${
                    fxEnabled
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                      : 'bg-zinc-950 text-zinc-500 border border-zinc-800'
                  }`}
                >
                  FX {fxEnabled ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>
            <p className="text-xs text-zinc-400">
              Optional 4-digit PIN keeps teammates/neighbours in view-only mode while only the scorer edits scores.
            </p>
            <div className="flex gap-2">
              <div className="flex-1 flex items-center gap-1.5 rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-1.5 focus-within:border-amber-400">
                <input
                  type={showScorerPin ? 'text' : 'password'}
                  inputMode="numeric"
                  maxLength={4}
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder={db.scorerPin ? 'New PIN (blank removes)' : '4-digit PIN'}
                  className="flex-1 bg-transparent text-xs text-white tracking-widest focus:outline-none py-0.5"
                />
                <button
                  type="button"
                  onClick={() => setShowScorerPin((s) => !s)}
                  aria-label={showScorerPin ? 'Hide PIN' : 'Show PIN'}
                  className="p-1 text-zinc-400 hover:text-amber-400"
                >
                  {showScorerPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <button
                type="button"
                onClick={() => void handleSavePin()}
                className="px-4 rounded-xl bg-amber-400 text-zinc-950 font-black text-xs"
              >
                {db.scorerPin && pinInput.length === 0 ? 'Remove' : 'Save'}
              </button>
            </div>
          </div>

          {/* Backup & Restore */}
          <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-2.5">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Database className="w-4 h-4 text-amber-400" />
              Backup & Restore Data
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleExport}
                className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-zinc-800 text-white font-semibold text-xs border border-zinc-700"
              >
                <Download className="w-3.5 h-3.5 text-amber-400" />
                Export JSON
              </button>
              <label className="flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-zinc-800 text-white font-semibold text-xs border border-zinc-700 cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-amber-400" />
                Restore JSON
                <input type="file" accept="application/json" onChange={handleImport} className="hidden" />
              </label>
            </div>
          </div>

          {/* Collapsible Advanced / Admin Setup */}
          <div className="rounded-2xl bg-zinc-900/60 border border-zinc-800 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              className="w-full flex items-center justify-between px-4 py-3 text-xs font-bold text-zinc-400 hover:text-white"
            >
              <span>Advanced Admin Setup</span>
              {showAdvanced ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>

            {showAdvanced && (
              <div className="px-4 pb-4 space-y-4 border-t border-zinc-800 pt-3">
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    Sample Test Squad
                  </h4>
                  <button
                    type="button"
                    disabled={demoAdded}
                    onClick={handleLoadDemoSquad}
                    className={`w-full py-2.5 rounded-xl font-bold text-xs transition ${
                      demoAdded
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : 'bg-zinc-800 text-amber-400 border border-zinc-700'
                    }`}
                  >
                    {demoAdded ? 'Sample Squad Added ✓' : 'Add Sample Squad & Grounds'}
                  </button>
                </div>

                <div className="space-y-2 pt-2 border-t border-zinc-800">
                  <h4 className="text-xs font-bold text-white">Custom Firebase Config</h4>
                  <textarea
                    value={rawSnippet}
                    onChange={(e) => handleParseSnippet(e.target.value)}
                    rows={2}
                    placeholder="Paste firebaseConfig snippet to auto-fill"
                    className="w-full rounded-xl bg-zinc-950 border border-dashed border-amber-400/40 px-3 py-2 text-[11px] text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
                  />
                  <input
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder="Firebase apiKey"
                    className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-white"
                  />
                  <input
                    value={projectId}
                    onChange={(e) => setProjectId(e.target.value)}
                    placeholder="Firebase projectId"
                    className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-white"
                  />
                  <input
                    value={appId}
                    onChange={(e) => setAppId(e.target.value)}
                    placeholder="Firebase appId"
                    className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-white"
                  />
                  <input
                    value={authDomain}
                    onChange={(e) => setAuthDomain(e.target.value)}
                    placeholder="authDomain (optional)"
                    className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-white"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleSaveFirebase}
                      className="flex-1 py-2.5 rounded-xl bg-amber-400 text-zinc-950 font-bold text-xs"
                    >
                      Save Config
                    </button>
                    {existing && (
                      <button
                        type="button"
                        onClick={handleClearFirebase}
                        className="px-3 py-2.5 rounded-xl bg-zinc-800 text-red-400 font-bold text-xs"
                        title="Reset to default config"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Creator Credit */}
          <div className="text-center pt-1 pb-2">
            <p className="text-[11px] font-bold text-amber-400/90 royal-title tracking-wider">
              Built with pride by Sunny
            </p>
            <p className="text-[10px] text-zinc-500 mt-0.5">
              Team Elite • Vuyyuru Official App
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

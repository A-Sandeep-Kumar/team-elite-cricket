import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  Announcement,
  AppDatabase,
  CustomRule,
  Ground,
  Match,
  Player,
} from './types';
import { loadDatabase, saveDatabase } from './storage/db';
import {
  isLiveSyncConfigured,
  pushClubDatabase,
  pushLiveMatchSnapshot,
  recordAppVisit,
  subscribeClubDatabase,
  subscribeLiveMatch,
  subscribeVisitorCount,
} from './storage/firebaseSync';
import {
  signInWithGoogle,
  signOutGoogle,
  subscribeAuthUser,
  type AuthProfile,
} from './storage/firebaseAuth';
import { generateId } from './engine/defaults';
import { mergeDatabasesById } from './engine/syncMerge';
import { sendLocalNotification } from './utils/notifications';
import { BottomNav, type AppTab } from './components/BottomNav';
import { HomeView } from './components/HomeView';
import { MatchSetupView } from './components/MatchSetupView';
import { LiveScorerView } from './components/LiveScorerView';
import { LiveSpectatorView } from './components/LiveSpectatorView';
import { BroadcastOverlayView } from './components/BroadcastOverlayView';
import { StatsView } from './components/StatsView';
import { PlayersGroundsView } from './components/PlayersGroundsView';
import { RulesView } from './components/RulesView';
import { AnnouncementsView } from './components/AnnouncementsView';
import { MatchesHistoryView } from './components/MatchesHistoryView';
import { SettingsModal } from './components/SettingsModal';
import { PinLockModal } from './components/PinLockModal';

export function App() {
  const [db, setDb] = useState<AppDatabase>(() => loadDatabase());
  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [liveMode, setLiveMode] = useState<'score' | 'spectate'>('score');
  const [viewingMatchId, setViewingMatchId] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [statsInitialTab, setStatsInitialTab] = useState<'leaders' | 'matches' | 'rivalries' | 'grounds'>('leaders');
  const [scorerUnlocked, setScorerUnlocked] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const [pendingPinAction, setPendingPinAction] = useState<(() => void) | null>(null);
  const [preselectedPlayerIds, setPreselectedPlayerIds] = useState<string[] | null>(null);
  const [liveToast, setLiveToast] = useState<{ title: string; body: string } | null>(null);
  const [visitorCount, setVisitorCount] = useState<number | null>(null);
  const [authUser, setAuthUser] = useState<AuthProfile | null>(null);

  useEffect(() => {
    const unsub = subscribeAuthUser((u) => setAuthUser(u));
    return () => unsub();
  }, []);

  const handleSignInGoogle = async () => {
    const res = await signInWithGoogle();
    if (res.user) {
      notifyEvent(
        res.user.isAdmin ? '👑 Signed in as Admin' : '✅ Signed in',
        `Welcome, ${res.user.displayName}!`
      );
    } else if (res.error) {
      notifyEvent('Sign-In Notice', res.error);
    }
    return res;
  };

  const handleSignOutGoogle = async () => {
    await signOutGoogle();
    notifyEvent('Signed Out', 'Viewing stays open — sign in anytime to manage your profile.');
  };

  const notifyEvent = (title: string, body: string) => {
    setLiveToast({ title, body });
    window.setTimeout(() => setLiveToast(null), 3500);
    sendLocalNotification(title, body);
  };
  const [syncConfigured, setSyncConfigured] = useState(() => isLiveSyncConfigured());
  const [syncState, setSyncState] = useState<'synced' | 'syncing' | 'offline'>(
    () => (isLiveSyncConfigured() ? 'syncing' : 'offline')
  );
  const [myPlayerId, setMyPlayerId] = useState<string | null>(
    () => localStorage.getItem('team_elite_me_id_v1') || null
  );
  const clientIdRef = useRef<string>(generateId('client'));
  const isApplyingRemoteRef = useRef(false);
  const pushTimerRef = useRef<number | null>(null);
  const lastLocalEditRef = useRef<string>(db.updatedAt);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('team_elite_theme_v1');
    return saved === 'light' ? 'light' : 'dark';
  });

  const handleSelectMyPlayer = (id: string | null) => {
    setMyPlayerId(id);
    if (id) localStorage.setItem('team_elite_me_id_v1', id);
    else localStorage.removeItem('team_elite_me_id_v1');
  };

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'light') {
      root.classList.add('theme-light');
    } else {
      root.classList.remove('theme-light');
    }
    localStorage.setItem('team_elite_theme_v1', theme);
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  // Public spectator URL mode: ?live=<matchId> or ?overlay=<matchId>
  const { publicLiveMatchId, overlayMatchId } = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return {
      publicLiveMatchId: params.get('live'),
      overlayMatchId: params.get('overlay'),
    };
  }, []);
  const watchedMatchId = publicLiveMatchId || overlayMatchId;

  const [publicSnapshot, setPublicSnapshot] = useState<{
    match: Match;
    playerNames: Record<string, string>;
  } | null>(null);

  // Persist every DB change locally immediately (offline-first safety)
  // AND push debounced snapshot to Firestore club_data so every teammate's phone stays live!
  useEffect(() => {
    saveDatabase(db);

    if (isApplyingRemoteRef.current) {
      isApplyingRemoteRef.current = false;
      return;
    }

    lastLocalEditRef.current = db.updatedAt;
    if (!isLiveSyncConfigured()) {
      setSyncState('offline');
      return;
    }

    // With hardened Firestore rules, writes require Google Sign-In.
    // Don't attempt unauthorized writes while Auth is restoring or for view-only guests
    // (otherwise Firestore rejects the write and briefly flashes "Offline"!).
    if (!authUser) {
      setSyncState(navigator.onLine ? 'synced' : 'offline');
      return;
    }

    // Avoid overwriting populated cloud data with a brand-new empty local DB
    // (still push if there are tombstones so deleting the last player/match syncs!)
    const hasTombstones =
      (db.deletedPlayerIds?.length || 0) > 0 ||
      (db.deletedMatchIds?.length || 0) > 0 ||
      (db.deletedGroundIds?.length || 0) > 0 ||
      (db.deletedAnnouncementIds?.length || 0) > 0 ||
      (db.deletedRuleIds?.length || 0) > 0;
    const isCompletelyEmpty =
      !hasTombstones &&
      !db.scorerPin &&
      db.players.length === 0 &&
      db.grounds.length === 0 &&
      db.matches.length === 0 &&
      db.announcements.length === 0 &&
      db.rules.every((r) => r.isBuiltIn);
    if (isCompletelyEmpty) return;

    setSyncState('syncing');
    if (pushTimerRef.current) window.clearTimeout(pushTimerRef.current);
    pushTimerRef.current = window.setTimeout(() => {
      void pushClubDatabase(db, clientIdRef.current).then((res) => {
        if (res.synced && res.merged) {
          isApplyingRemoteRef.current = true;
          lastLocalEditRef.current = res.merged.updatedAt;
          setDb(res.merged);
          setSyncState('synced');
        } else if (res.synced) {
          setSyncState('synced');
        } else if (!navigator.onLine) {
          setSyncState('offline');
        } else {
          setSyncState('offline');
          if (res.error) {
            console.error('Cloud sync error:', res.error);
          }
        }
      });
    }, 300);

    return () => {
      if (pushTimerRef.current) window.clearTimeout(pushTimerRef.current);
    };
  }, [db, authUser]);

  // Live visitor counter (1 increment per session, synced via Firestore)
  useEffect(() => {
    if (!syncConfigured) return;
    void recordAppVisit();
    const unsub = subscribeVisitorCount((count) => setVisitorCount(count));
    return () => {
      unsub?.();
    };
  }, [syncConfigured]);

  // Subscribe to shared Team Elite club database for real-time cross-phone sync
  useEffect(() => {
    if (!syncConfigured) {
      setSyncState('offline');
      return;
    }
    const unsub = subscribeClubDatabase(
      ({ db: remoteDb, originClientId }) => {
        if (originClientId && originClientId === clientIdRef.current) {
          setSyncState('synced');
          return;
        }
        setDb((local) => {
          const localEmpty =
            local.players.length === 0 &&
            local.matches.length === 0 &&
            local.announcements.length === 0;
          const merged = mergeDatabasesById(local, remoteDb);

          // Fire real-time notifications when another phone posts a notice or starts/ends a match
          if (!localEmpty) {
            if (remoteDb.announcements.length > local.announcements.length) {
              const latest = remoteDb.announcements[0];
              if (latest && !local.announcements.some((a) => a.id === latest.id)) {
                notifyEvent(`📢 ${latest.title}`, latest.body.slice(0, 80));
              }
            } else if (remoteDb.matches.length > local.matches.length) {
              const m = remoteDb.matches[0];
              if (m && !local.matches.some((lm) => lm.id === m.id)) {
                notifyEvent('🏏 Match Started!', `${m.teamA.name} vs ${m.teamB.name} @ ${m.groundNameSnapshot}`);
              }
            } else {
              const finished = remoteDb.matches.find(
                (rm) =>
                  rm.status === 'completed' &&
                  local.matches.some((lm) => lm.id === rm.id && lm.status !== 'completed')
              );
              if (finished?.result) {
                notifyEvent('🏆 Match Finished!', finished.result.summary);
              }
            }
          }

          isApplyingRemoteRef.current = true;
          lastLocalEditRef.current = merged.updatedAt;
          return merged;
        });
        setSyncState('synced');
      },
      () => {
        setSyncState('offline');
      },
      () => {
        setSyncState('synced');
      }
    );
    return () => {
      unsub?.();
    };
  }, [syncConfigured]);

  // Seed public view from local DB if present, without tearing down the live Firestore listener
  useEffect(() => {
    if (!watchedMatchId) return;
    const localMatch = db.matches.find((m) => m.id === watchedMatchId);
    if (!localMatch) return;
    const names: Record<string, string> = {};
    for (const p of db.players) names[p.id] = p.name;
    setPublicSnapshot((prev) => {
      if (!prev) return { match: localMatch, playerNames: names };
      const prevBalls =
        (prev.match.innings[0]?.events.length || 0) +
        (prev.match.innings[1]?.events.length || 0);
      const localBalls =
        (localMatch.innings[0]?.events.length || 0) +
        (localMatch.innings[1]?.events.length || 0);
      if (localMatch.updatedAt > prev.match.updatedAt || localBalls > prevBalls) {
        return { match: localMatch, playerNames: { ...prev.playerNames, ...names } };
      }
      return prev;
    });
  }, [watchedMatchId, db.matches, db.players]);

  // Persistent real-time listener for ?live=<matchId> or ?overlay=<matchId>
  useEffect(() => {
    if (!watchedMatchId) return;
    const unsub = subscribeLiveMatch(
      watchedMatchId,
      (data) => {
        setPublicSnapshot((prev) => {
          if (!prev) return { match: data.match, playerNames: data.playerNames };
          const prevBalls =
            (prev.match.innings[0]?.events.length || 0) +
            (prev.match.innings[1]?.events.length || 0);
          const nextBalls =
            (data.match.innings[0]?.events.length || 0) +
            (data.match.innings[1]?.events.length || 0);
          if (data.match.updatedAt >= prev.match.updatedAt || nextBalls >= prevBalls) {
            return {
              match: data.match,
              playerNames: { ...prev.playerNames, ...data.playerNames },
            };
          }
          return prev;
        });
      },
      (err) => {
        console.error('subscribeLiveMatch error:', err);
      }
    );
    return () => {
      unsub?.();
    };
  }, [watchedMatchId]);

  const playerName = (id: string) =>
    db.players.find((p) => p.id === id)?.name || 'Player';

  const liveMatch = useMemo(() => {
    if (viewingMatchId) {
      return db.matches.find((m) => m.id === viewingMatchId) || null;
    }
    if (db.activeMatchId) {
      return db.matches.find((m) => m.id === db.activeMatchId) || null;
    }
    return (
      db.matches.find((m) => m.status === 'live' || m.status === 'innings_break') ||
      null
    );
  }, [db.matches, db.activeMatchId, viewingMatchId]);

  const hasOngoingMatch = useMemo(
    () =>
      db.matches.some((m) => m.status === 'live' || m.status === 'innings_break'),
    [db.matches]
  );

  // Push live match updates to Firebase Firestore if configured
  const syncMatchIfNeeded = (match: Match, playersList: Player[]) => {
    if (!isLiveSyncConfigured()) return;
    const names: Record<string, string> = {};
    for (const p of playersList) names[p.id] = p.name;
    void pushLiveMatchSnapshot(match, names).then((res) => {
      if (!res.synced && res.error) {
        console.error('Live match broadcast failed:', res.error);
      }
    });
  };

  // Ensure every local mutation stamps updatedAt so cross-phone sync orders edits cleanly
  const mutateDb = (updater: (prev: AppDatabase) => AppDatabase) => {
    setDb((prev) => ({
      ...updater(prev),
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleAddPlayer = (player: Player) => {
    mutateDb((prev) => ({
      ...prev,
      players: [...prev.players, player],
    }));
  };

  const handleUpdatePlayer = (updated: Player) => {
    const existing = db.players.find((p) => p.id === updated.id);
    if (
      existing?.ownerUid &&
      !existing.profilePin &&
      !authUser?.isAdmin &&
      authUser?.uid !== existing.ownerUid
    ) {
      notifyEvent('Locked Profile', `Only ${existing.name}'s Google account or Club Admin can edit this profile.`);
      return;
    }
    const stamped: Player = { ...updated, updatedAt: new Date().toISOString() };
    mutateDb((prev) => ({
      ...prev,
      players: prev.players.map((p) => (p.id === stamped.id ? stamped : p)),
    }));
  };

  const handleDeletePlayer = (id: string) => {
    const existing = db.players.find((p) => p.id === id);
    if (
      existing?.ownerUid &&
      !existing.profilePin &&
      !authUser?.isAdmin &&
      authUser?.uid !== existing.ownerUid
    ) {
      notifyEvent('Locked Profile', `Only ${existing.name}'s Google account or Club Admin can delete this profile.`);
      return;
    }
    mutateDb((prev) => ({
      ...prev,
      players: prev.players.filter((p) => p.id !== id),
      deletedPlayerIds: Array.from(new Set([...(prev.deletedPlayerIds || []), id])),
    }));
  };

  const handleDeleteMatch = (matchId: string) => {
    const match = db.matches.find((m) => m.id === matchId);
    const label = match ? `${match.teamA.name} vs ${match.teamB.name}` : 'this match';
    const doDelete = () => {
      if (!window.confirm(`Delete "${label}" permanently? This cannot be undone.`)) return;
      mutateDb((prev) => ({
        ...prev,
        matches: prev.matches.filter((m) => m.id !== matchId),
        activeMatchId: prev.activeMatchId === matchId ? null : prev.activeMatchId,
        deletedMatchIds: Array.from(new Set([...(prev.deletedMatchIds || []), matchId])),
      }));
      if (viewingMatchId === matchId) setViewingMatchId(null);
      notifyEvent('Match Deleted', `Removed ${label}.`);
    };
    if (db.scorerPin && !scorerUnlocked && !authUser?.isAdmin) {
      requireScorerUnlock(doDelete);
      return;
    }
    doDelete();
  };

  const handleAddGround = (ground: Ground) => {
    mutateDb((prev) => ({
      ...prev,
      grounds: [...prev.grounds, ground],
    }));
  };

  const handleQuickAddGround = (name: string): string => {
    const g: Ground = {
      id: generateId('gr'),
      name,
      location: db.clubCity,
      pitchType: 'mud',
      createdAt: new Date().toISOString(),
    };
    handleAddGround(g);
    return g.id;
  };

  const handleDeleteGround = (id: string) => {
    mutateDb((prev) => ({
      ...prev,
      grounds: prev.grounds.filter((g) => g.id !== id),
      deletedGroundIds: Array.from(new Set([...(prev.deletedGroundIds || []), id])),
    }));
  };

  const handleAddRule = (rule: CustomRule) => {
    mutateDb((prev) => ({
      ...prev,
      rules: [...prev.rules, rule],
    }));
  };

  const handleToggleRuleDefault = (ruleId: string) => {
    mutateDb((prev) => ({
      ...prev,
      rules: prev.rules.map((r) =>
        r.id === ruleId ? { ...r, enabledByDefault: !r.enabledByDefault } : r
      ),
    }));
  };

  const handleDeleteRule = (ruleId: string) => {
    mutateDb((prev) => ({
      ...prev,
      rules: prev.rules.filter((r) => r.id !== ruleId),
      deletedRuleIds: Array.from(new Set([...(prev.deletedRuleIds || []), ruleId])),
    }));
  };

  const handleCreateMatch = (match: Match) => {
    mutateDb((prev) => {
      const next = {
        ...prev,
        matches: [match, ...prev.matches],
        activeMatchId: match.id,
      };
      syncMatchIfNeeded(match, next.players);
      return next;
    });
    setViewingMatchId(match.id);
    setLiveMode('score');
    setActiveTab('live');
  };

  const handleUpdateMatch = (updated: Match) => {
    mutateDb((prev) => {
      const next = {
        ...prev,
        matches: prev.matches.map((m) => (m.id === updated.id ? updated : m)),
        activeMatchId:
          updated.status === 'completed' && prev.activeMatchId === updated.id
            ? null
            : updated.id,
      };
      syncMatchIfNeeded(updated, next.players);
      return next;
    });
  };

  const requireScorerUnlock = (action: () => void) => {
    if (authUser?.isAdmin || !db.scorerPin || scorerUnlocked) {
      action();
      return;
    }
    setPendingPinAction(() => action);
    setShowPinModal(true);
  };

  /** Guard all New Match entry points: spectators must sign in (and enter Scorer PIN if enabled) */
  const openNewMatch = (preselected?: string[]) => {
    if (!authUser) {
      notifyEvent(
        'Sign In Required',
        'Spectators can watch live freely — sign in with Google in Settings to start a match.'
      );
      setShowSettings(true);
      return;
    }
    requireScorerUnlock(() => {
      if (preselected) setPreselectedPlayerIds(preselected);
      setActiveTab('new_match');
    });
  };

  const handleOpenMatch = (matchId: string, mode: 'score' | 'spectate') => {
    if (mode === 'score') {
      requireScorerUnlock(() => {
        setViewingMatchId(matchId);
        setLiveMode('score');
        setActiveTab('live');
      });
      return;
    }
    setViewingMatchId(matchId);
    setLiveMode('spectate');
    setActiveTab('live');
  };

  const handleStartSuperOver = (tiedMatch: Match) => {
    const now = new Date().toISOString();
    const superOver: Match = {
      id: generateId('so'),
      title: `Super Over — ${tiedMatch.teamA.name} vs ${tiedMatch.teamB.name}`,
      date: now.slice(0, 10),
      groundId: tiedMatch.groundId,
      groundNameSnapshot: tiedMatch.groundNameSnapshot,
      oversLimit: 1,
      teamA: { ...tiedMatch.teamA },
      teamB: { ...tiedMatch.teamB },
      commonPlayerId: tiedMatch.commonPlayerId,
      commonBatAfterWickets: tiedMatch.commonBatAfterWickets,
      tossWinnerSide: tiedMatch.tossWinnerSide,
      tossDecision: tiedMatch.tossDecision,
      rules: { ...tiedMatch.rules },
      innings: [
        {
          inningsNumber: 1,
          battingSide: tiedMatch.innings[0]?.bowlingSide || 'B',
          bowlingSide: tiedMatch.innings[0]?.battingSide || 'A',
          events: [],
        },
      ],
      currentInningsNumber: 1,
      status: 'live',
      lateArrivals: [],
      gullyMoments: [],
      createdAt: now,
      updatedAt: now,
    };
    handleCreateMatch(superOver);
    notifyEvent('⚡ SUPER OVER!', '1 Over per side — pick your openers & bowler!');
  };

  const handleReactMatch = (matchId: string, emoji: string) => {
    mutateDb((prev) => {
      const nextMatches = prev.matches.map((m) => {
        if (m.id !== matchId) return m;
        const reactions = { ...(m.reactions || {}), [emoji]: (m.reactions?.[emoji] || 0) + 1 };
        const updated = { ...m, reactions, updatedAt: new Date().toISOString() };
        syncMatchIfNeeded(updated, prev.players);
        return updated;
      });
      return { ...prev, matches: nextMatches };
    });
  };

  const handlePredictMatch = (
    matchId: string,
    voterKey: string,
    voterName: string,
    pick: 'A' | 'B'
  ) => {
    mutateDb((prev) => {
      const nextMatches = prev.matches.map((m) => {
        if (m.id !== matchId) return m;
        const predictions = {
          ...(m.predictions || {}),
          [voterKey]: { pick, name: voterName },
        };
        const updated = { ...m, predictions, updatedAt: new Date().toISOString() };
        syncMatchIfNeeded(updated, prev.players);
        return updated;
      });
      return { ...prev, matches: nextMatches };
    });
  };

  const handleAddAnnouncement = (ann: Announcement) => {
    mutateDb((prev) => ({
      ...prev,
      announcements: [ann, ...prev.announcements],
    }));
  };

  const handleUpdateAnnouncement = (ann: Announcement) => {
    mutateDb((prev) => ({
      ...prev,
      announcements: prev.announcements.map((a) => (a.id === ann.id ? ann : a)),
    }));
  };

  const handleDeleteAnnouncement = (id: string) => {
    mutateDb((prev) => ({
      ...prev,
      announcements: prev.announcements.filter((a) => a.id !== id),
      deletedAnnouncementIds: Array.from(
        new Set([...(prev.deletedAnnouncementIds || []), id])
      ),
    }));
  };

  // Dedicated Fullscreen TV / OBS Broadcast Overlay (?overlay=<matchId>)
  if (overlayMatchId) {
    if (!publicSnapshot) {
      return (
        <div className="min-h-screen bg-zinc-950 text-white flex items-center justify-center p-6">
          <p className="text-sm font-bold text-amber-400">Connecting to Team Elite TV Broadcast...</p>
        </div>
      );
    }
    return (
      <BroadcastOverlayView
        match={publicSnapshot.match}
        playerName={(id) => publicSnapshot.playerNames[id] || playerName(id)}
      />
    );
  }

  // Dedicated Public Live Spectator Screen when opened via ?live=<matchId>
  if (publicLiveMatchId) {
    if (!publicSnapshot) {
      return (
        <div className="min-h-screen bg-zinc-950 text-white flex flex-col items-center justify-center p-6 text-center space-y-3">
          <img src="/logo.jpeg" alt="Team Elite" className="w-16 h-16 rounded-full ring-2 ring-amber-400" />
          <h1 className="text-lg font-black">TEAM <span className="text-amber-400">ELITE</span> LIVE</h1>
          <p className="text-xs text-zinc-400 max-w-xs">
            Waiting for live match feed... Make sure Firebase Live Sync is connected on the scorer's phone.
          </p>
        </div>
      );
    }
    return (
      <main className="min-h-screen bg-zinc-950 px-4 max-w-lg mx-auto safe-top">
        <LiveSpectatorView
          match={publicSnapshot.match}
          playerName={(id) => publicSnapshot.playerNames[id] || playerName(id)}
          isPublicMode
        />
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-50">
      {liveToast && (
        <div className="fixed top-3 inset-x-3 z-50 max-w-lg mx-auto rounded-2xl bg-zinc-900/95 backdrop-blur-md border border-amber-400/50 px-4 py-3 shadow-2xl">
          <div className="text-xs font-black text-amber-400">{liveToast.title}</div>
          <div className="text-[11px] text-zinc-200 mt-0.5 truncate">{liveToast.body}</div>
        </div>
      )}
      <main className="max-w-lg mx-auto px-4 safe-top">
        {activeTab === 'home' && (
          <HomeView
            db={db}
            liveMatch={liveMatch && liveMatch.status !== 'completed' ? liveMatch : null}
            playerName={playerName}
            isCloudSyncReady={syncConfigured}
            syncState={syncState}
            theme={theme}
            myPlayerId={myPlayerId}
            visitorCount={visitorCount}
            onSelectMyPlayer={handleSelectMyPlayer}
            onUpdatePlayer={handleUpdatePlayer}
            onToggleTheme={toggleTheme}
            onNavigate={(tab) => {
              if (tab === 'new_match') {
                openNewMatch();
                return;
              }
              if (tab === 'live') {
                setLiveMode(db.scorerPin && !scorerUnlocked && !authUser?.isAdmin ? 'spectate' : 'score');
              }
              if (tab === 'stats') {
                setStatsInitialTab('leaders');
              }
              setActiveTab(tab);
            }}
            onOpenPastMatches={() => setActiveTab('matches')}
            onDeleteMatch={handleDeleteMatch}
            onOpenMatch={handleOpenMatch}
            onOpenSettings={() => setShowSettings(true)}
          />
        )}

        {activeTab === 'matches' && (
          <MatchesHistoryView
            matches={db.matches}
            playerName={playerName}
            onOpenMatch={handleOpenMatch}
            onDeleteMatch={handleDeleteMatch}
            onNewMatch={() => openNewMatch()}
          />
        )}

        {activeTab === 'new_match' && (
          <MatchSetupView
            db={db}
            preselectedPlayerIds={preselectedPlayerIds}
            onAddPlayer={handleAddPlayer}
            onAddGround={handleQuickAddGround}
            onCreateMatch={(m) => {
              setPreselectedPlayerIds(null);
              handleCreateMatch(m);
            }}
            onCancel={() => {
              setPreselectedPlayerIds(null);
              setActiveTab('home');
            }}
          />
        )}

        {activeTab === 'live' && liveMatch && (
          liveMode === 'score' ? (
            <LiveScorerView
              match={liveMatch}
              allPlayers={db.players}
              allMatches={db.matches}
              onUpdateMatch={handleUpdateMatch}
              onAddNewPlayer={handleAddPlayer}
              onStartSuperOver={handleStartSuperOver}
              onBack={() => setActiveTab('home')}
              onViewSpectator={() => setLiveMode('spectate')}
            />
          ) : (
            <LiveSpectatorView
              match={liveMatch}
              playerName={playerName}
              onBack={() => setActiveTab('home')}
              onSwitchToScore={() => requireScorerUnlock(() => setLiveMode('score'))}
              onReact={(emoji) => handleReactMatch(liveMatch.id, emoji)}
              onPredict={(key, name, pick) =>
                handlePredictMatch(liveMatch.id, key, name, pick)
              }
            />
          )
        )}

        {activeTab === 'live' && !liveMatch && (
          <div className="pt-16 text-center space-y-4">
            <img src="/logo.jpeg" alt="Team Elite" className="w-16 h-16 rounded-full mx-auto ring-2 ring-amber-400" />
            <h2 className="text-lg font-black text-white">No Live Match</h2>
            <p className="text-xs text-zinc-400">Start a new match to begin live scoring!</p>
            <button
              type="button"
              onClick={() => openNewMatch()}
              className="px-6 py-3 rounded-2xl bg-amber-400 text-zinc-950 font-black text-sm"
            >
              Start New Match
            </button>
          </div>
        )}

        {activeTab === 'stats' && (
          <StatsView
            db={db}
            playerName={playerName}
            initialSubTab={statsInitialTab}
            onOpenMatch={handleOpenMatch}
            onDeleteMatch={handleDeleteMatch}
            onUpdatePlayer={handleUpdatePlayer}
          />
        )}

        {activeTab === 'players' && (
          <PlayersGroundsView
            db={db}
            authUser={authUser}
            onSignInGoogle={handleSignInGoogle}
            onAddPlayer={handleAddPlayer}
            onUpdatePlayer={handleUpdatePlayer}
            onDeletePlayer={handleDeletePlayer}
            onAddGround={handleAddGround}
            onDeleteGround={handleDeleteGround}
            onOpenRules={() => setActiveTab('rules')}
          />
        )}

        {activeTab === 'rules' && (
          <RulesView
            rules={db.rules}
            onAddRule={handleAddRule}
            onToggleDefault={handleToggleRuleDefault}
            onDeleteRule={handleDeleteRule}
            onBack={() => setActiveTab('players')}
          />
        )}

        {activeTab === 'notices' && (
          <AnnouncementsView
            announcements={db.announcements}
            players={db.players}
            onAddAnnouncement={handleAddAnnouncement}
            onUpdateAnnouncement={handleUpdateAnnouncement}
            onDeleteAnnouncement={handleDeleteAnnouncement}
            onStartMatchWithPlayers={(ids) => openNewMatch(ids)}
          />
        )}
      </main>

      <BottomNav
        activeTab={activeTab}
        hasLiveMatch={hasOngoingMatch}
        onSelect={(tab) => {
          if (tab === 'new_match') {
            openNewMatch();
            return;
          }
          if (tab === 'live') {
            setViewingMatchId(null);
            setLiveMode(db.scorerPin && !scorerUnlocked && !authUser?.isAdmin ? 'spectate' : 'score');
          }
          setActiveTab(tab);
        }}
      />

      {showPinModal && db.scorerPin && (
        <PinLockModal
          expectedPin={db.scorerPin}
          onUnlock={() => {
            setScorerUnlocked(true);
            setShowPinModal(false);
            pendingPinAction?.();
            setPendingPinAction(null);
          }}
          onCancel={() => {
            setShowPinModal(false);
            setPendingPinAction(null);
          }}
        />
      )}

      {showSettings && (
        <SettingsModal
          db={db}
          authUser={authUser}
          onSignInGoogle={handleSignInGoogle}
          onSignOutGoogle={handleSignOutGoogle}
          onClose={() => setShowSettings(false)}
          onReplaceDb={(nextDb) => {
            setDb(nextDb);
            setViewingMatchId(null);
          }}
          onSyncStatusChange={() => setSyncConfigured(isLiveSyncConfigured())}
        />
      )}
    </div>
  );
}

export default App;

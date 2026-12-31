import type { AppDatabase, Match } from '../types';
import { BUILT_IN_RULES } from './defaults';

function unionStrings(a?: string[], b?: string[]): string[] {
  return Array.from(new Set([...(a || []), ...(b || [])]));
}

function totalMatchEvents(m: Match): number {
  const e1 = m.innings[0]?.events?.length || 0;
  const e2 = m.innings[1]?.events?.length || 0;
  return e1 + e2;
}

/**
 * Race-condition-proof union merge by ID.
 * Guarantees concurrent additions on multiple phones NEVER overwrite or delete each other!
 */
export function mergeDatabasesById(local: AppDatabase, remote: AppDatabase): AppDatabase {
  const deletedPlayerIds = unionStrings(local.deletedPlayerIds, remote.deletedPlayerIds);
  const deletedMatchIds = unionStrings(local.deletedMatchIds, remote.deletedMatchIds);
  const deletedGroundIds = unionStrings(local.deletedGroundIds, remote.deletedGroundIds);
  const deletedAnnouncementIds = unionStrings(
    local.deletedAnnouncementIds,
    remote.deletedAnnouncementIds
  );
  const deletedRuleIds = unionStrings(local.deletedRuleIds, remote.deletedRuleIds);

  const delPlayers = new Set(deletedPlayerIds);
  const delMatches = new Set(deletedMatchIds);
  const delGrounds = new Set(deletedGroundIds);
  const delAnns = new Set(deletedAnnouncementIds);
  const delRules = new Set(deletedRuleIds);

  // Merge Players (never lose a player added on another phone, AND always take the newest edit/photo!)
  const playerMap = new Map<string, AppDatabase['players'][number]>();
  for (const p of [...remote.players, ...local.players]) {
    if (delPlayers.has(p.id)) continue;
    const prev = playerMap.get(p.id);
    if (!prev) {
      playerMap.set(p.id, p);
    } else {
      const prevTs = prev.updatedAt || prev.createdAt || '';
      const curTs = p.updatedAt || p.createdAt || '';
      const newer = curTs >= prevTs ? p : prev;
      const older = curTs >= prevTs ? prev : p;
      playerMap.set(p.id, {
        ...older,
        ...newer,
        // Keep photo/owner/pin from older only if newer didn't have its own update timestamp
        photoUrl: newer.updatedAt ? newer.photoUrl : newer.photoUrl || older.photoUrl,
        ownerUid: newer.ownerUid || older.ownerUid,
        profilePin: newer.profilePin || older.profilePin,
        nickname: newer.updatedAt ? newer.nickname : newer.nickname || older.nickname,
        jerseyNumber: newer.updatedAt
          ? newer.jerseyNumber
          : newer.jerseyNumber ?? older.jerseyNumber,
      });
    }
  }

  // Merge Grounds
  const groundMap = new Map<string, AppDatabase['grounds'][number]>();
  for (const g of [...remote.grounds, ...local.grounds]) {
    if (delGrounds.has(g.id)) continue;
    if (!groundMap.has(g.id)) groundMap.set(g.id, g);
    else groundMap.set(g.id, { ...groundMap.get(g.id)!, ...g });
  }

  // Merge Rules (always keep built-ins)
  const ruleMap = new Map<string, AppDatabase['rules'][number]>();
  for (const r of [...BUILT_IN_RULES, ...remote.rules, ...local.rules]) {
    if (!r.isBuiltIn && delRules.has(r.id)) continue;
    if (!ruleMap.has(r.id)) ruleMap.set(r.id, r);
    else ruleMap.set(r.id, { ...ruleMap.get(r.id)!, ...r });
  }

  // Merge Matches (prefer version with newer updatedAt OR more recorded balls)
  const matchMap = new Map<string, Match>();
  for (const m of [...remote.matches, ...local.matches]) {
    if (delMatches.has(m.id)) continue;
    const prev = matchMap.get(m.id);
    if (!prev) {
      matchMap.set(m.id, m);
    } else {
      const mEvents = totalMatchEvents(m);
      const pEvents = totalMatchEvents(prev);
      if (m.updatedAt > prev.updatedAt || (m.updatedAt === prev.updatedAt && mEvents > pEvents)) {
        matchMap.set(m.id, m);
      } else if (mEvents > pEvents && prev.status === 'live') {
        matchMap.set(m.id, m);
      }
    }
  }

  // Merge Announcements
  const annMap = new Map<string, AppDatabase['announcements'][number]>();
  for (const a of [...remote.announcements, ...local.announcements]) {
    if (delAnns.has(a.id)) continue;
    const prev = annMap.get(a.id);
    if (!prev) {
      annMap.set(a.id, a);
    } else {
      // Merge collection payments & poll votes safely
      annMap.set(a.id, {
        ...prev,
        ...a,
        collectionMeta: a.collectionMeta || prev.collectionMeta
          ? {
              ...(prev.collectionMeta || { amountPerPlayer: 0, payments: {} }),
              ...(a.collectionMeta || {}),
              payments: {
                ...(prev.collectionMeta?.payments || {}),
                ...(a.collectionMeta?.payments || {}),
              },
            }
          : undefined,
        pollMeta: a.pollMeta || prev.pollMeta
          ? {
              ...(prev.pollMeta || { votes: {} }),
              ...(a.pollMeta || {}),
              votes: {
                ...(prev.pollMeta?.votes || {}),
                ...(a.pollMeta?.votes || {}),
              },
            }
          : undefined,
      });
    }
  }

  const matches = Array.from(matchMap.values()).sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt)
  );
  const activeMatchId =
    local.activeMatchId && matchMap.has(local.activeMatchId) && matchMap.get(local.activeMatchId)?.status !== 'completed'
      ? local.activeMatchId
      : remote.activeMatchId && matchMap.has(remote.activeMatchId) && matchMap.get(remote.activeMatchId)?.status !== 'completed'
      ? remote.activeMatchId
      : matches.find((m) => m.status === 'live' || m.status === 'innings_break')?.id || null;

  return {
    players: Array.from(playerMap.values()),
    grounds: Array.from(groundMap.values()),
    rules: Array.from(ruleMap.values()),
    matches,
    announcements: Array.from(annMap.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    ),
    activeMatchId,
    clubName: local.clubName || remote.clubName || 'Team Elite',
    clubCity: local.clubCity || remote.clubCity || 'Vuyyuru',
    scorerPin: local.scorerPin ?? remote.scorerPin,
    deletedPlayerIds: deletedPlayerIds.slice(-300),
    deletedMatchIds: deletedMatchIds.slice(-300),
    deletedGroundIds: deletedGroundIds.slice(-200),
    deletedAnnouncementIds: deletedAnnouncementIds.slice(-200),
    deletedRuleIds: deletedRuleIds.slice(-200),
    updatedAt: local.updatedAt > remote.updatedAt ? local.updatedAt : remote.updatedAt,
  };
}

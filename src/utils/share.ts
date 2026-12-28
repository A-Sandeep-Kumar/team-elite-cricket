import type { Announcement, Match } from '../types';
import { computeInningsState } from '../engine/scoringEngine';

export function shareToWhatsApp(text: string): void {
  const url = `https://wa.me/?text=${encodeURIComponent(text)}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  }
}

export function buildLiveMatchUrl(matchId: string): string {
  const base = window.location.origin + window.location.pathname;
  return `${base}?live=${encodeURIComponent(matchId)}`;
}

export function formatMatchShareText(
  match: Match,
  playerName: (id: string) => string
): string {
  const inn1 = computeInningsState(match, 1, playerName);
  const inn2 = match.innings[1] ? computeInningsState(match, 2, playerName) : null;
  const sideName = (s: 'A' | 'B') => (s === 'A' ? match.teamA.name : match.teamB.name);

  const lines: string[] = [
    `🏏 *TEAM ELITE — VUYYURU*`,
    `📍 ${match.groundNameSnapshot} | ${match.oversLimit} Overs`,
    ``,
    `*${sideName(inn1.battingSide)}:* ${inn1.runs}/${inn1.wickets} (${inn1.oversText} ov)`,
  ];

  if (inn2) {
    lines.push(
      `*${sideName(inn2.battingSide)}:* ${inn2.runs}/${inn2.wickets} (${inn2.oversText} ov)`
    );
    if (inn2.runsNeeded !== undefined && !inn2.isInningsComplete) {
      lines.push(`Need *${inn2.runsNeeded}* runs in *${inn2.ballsRemaining}* balls`);
    }
  }

  if (match.result) {
    lines.push(``, `🏆 *${match.result.summary}*`);
  }

  if (match.rules.ruleSnapshots.length > 0) {
    lines.push(
      ``,
      `Rules: ${match.rules.ruleSnapshots.map((r) => r.shortTag).join(', ')}`
    );
  }

  if (match.status !== 'completed') {
    lines.push(``, `Watch live: ${buildLiveMatchUrl(match.id)}`);
  }

  return lines.join('\n');
}

export function formatAnnouncementShareText(
  ann: Announcement,
  paidCount?: number,
  totalCount?: number
): string {
  const icon =
    ann.category === 'match' ? '🏏' : ann.category === 'collection' ? '💰' : '📢';
  const lines = [`${icon} *TEAM ELITE NOTICE*`, `*${ann.title}*`, ``, ann.body];

  if (ann.category === 'match' && ann.matchMeta) {
    lines.push(``);
    if (ann.matchMeta.opponent) lines.push(`🆚 Opponent: ${ann.matchMeta.opponent}`);
    if (ann.matchMeta.dateText) lines.push(`📅 Date: ${ann.matchMeta.dateText}`);
    if (ann.matchMeta.timeText) lines.push(`⏰ Time: ${ann.matchMeta.timeText}`);
    if (ann.matchMeta.groundName) lines.push(`📍 Ground: ${ann.matchMeta.groundName}`);
  }

  if (ann.category === 'collection' && ann.collectionMeta) {
    lines.push(``, `Amount: ₹${ann.collectionMeta.amountPerPlayer} per player`);
    if (totalCount !== undefined && paidCount !== undefined) {
      lines.push(`Status: ${paidCount}/${totalCount} paid`);
    }
  }

  lines.push(``, `— Team Elite, Vuyyuru`);
  return lines.join('\n');
}

import type { Match } from '../types';
import { computeInningsState } from '../engine/scoringEngine';
import { computePlayerOfTheMatch } from '../engine/analytics';

/**
 * Generates a crystal royal 1080x1350 Instagram/WhatsApp Status match poster PNG.
 */
export async function downloadMatchPosterPng(
  match: Match,
  playerName: (id: string) => string
): Promise<void> {
  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Background royal obsidian gradient
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#09090b');
  bg.addColorStop(0.5, '#141210');
  bg.addColorStop(1, '#241b08');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle gold radial glow
  const glow = ctx.createRadialGradient(width / 2, 220, 40, width / 2, 220, 460);
  glow.addColorStop(0, 'rgba(250, 204, 21, 0.22)');
  glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Royal border frame
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.65)';
  ctx.lineWidth = 4;
  ctx.strokeRect(36, 36, width - 72, height - 72);
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.22)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(50, 50, width - 100, height - 100);

  // Draw logo crest
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject();
      img.src = '/logo.jpeg';
    });
    ctx.save();
    ctx.beginPath();
    ctx.arc(width / 2, 165, 84, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(img, width / 2 - 84, 81, 168, 168);
    ctx.restore();
    ctx.beginPath();
    ctx.arc(width / 2, 165, 86, 0, Math.PI * 2);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 5;
    ctx.stroke();
  } catch {
    // Graceful skip if logo image unavailable
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 48px Georgia, serif';
  ctx.fillText('TEAM ELITE', width / 2, 310);

  ctx.fillStyle = '#a1a1aa';
  ctx.font = '600 22px sans-serif';
  ctx.fillText(`VUYYURU  •  ${match.groundNameSnapshot.toUpperCase()}  •  ${match.date}`, width / 2, 355);

  // Scores
  const inn1 = computeInningsState(match, 1, playerName);
  const inn2 = match.innings[1] ? computeInningsState(match, 2, playerName) : null;
  const sideName = (s: 'A' | 'B') => (s === 'A' ? match.teamA.name : match.teamB.name);

  // Score cards
  const drawTeamBox = (y: number, label: string, score: string, overs: string) => {
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fillRect(110, y, width - 220, 150);
    ctx.strokeStyle = 'rgba(250,204,21,0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(110, y, width - 220, 150);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#fafafa';
    ctx.font = 'bold 38px sans-serif';
    ctx.fillText(label, 150, y + 88);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#facc15';
    ctx.font = '900 58px sans-serif';
    ctx.fillText(score, width - 150, y + 78);
    ctx.fillStyle = '#d4d4d8';
    ctx.font = '600 24px sans-serif';
    ctx.fillText(`${overs} overs`, width - 150, y + 118);
  };

  drawTeamBox(420, sideName(inn1.battingSide), `${inn1.runs}/${inn1.wickets}`, inn1.oversText);
  if (inn2) {
    drawTeamBox(600, sideName(inn2.battingSide), `${inn2.runs}/${inn2.wickets}`, inn2.oversText);
  }

  // Result Banner
  ctx.textAlign = 'center';
  if (match.result) {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(110, 795, width - 220, 88);
    ctx.fillStyle = '#09090b';
    ctx.font = '900 34px sans-serif';
    ctx.fillText(match.result.summary.toUpperCase(), width / 2, 851);
  }

  // Player of the Match
  const potm = computePlayerOfTheMatch(match);
  if (potm) {
    ctx.fillStyle = 'rgba(250,204,21,0.12)';
    ctx.fillRect(140, 930, width - 280, 185);
    ctx.strokeStyle = 'rgba(250,204,21,0.5)';
    ctx.lineWidth = 2;
    ctx.strokeRect(140, 930, width - 280, 185);

    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 24px sans-serif';
    ctx.fillText('👑 PLAYER OF THE MATCH', width / 2, 985);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 52px Georgia, serif';
    ctx.fillText(playerName(potm.playerId), width / 2, 1050);

    ctx.fillStyle = '#d4d4d8';
    ctx.font = '600 26px sans-serif';
    ctx.fillText(potm.summary, width / 2, 1092);
  }

  // Footer
  ctx.fillStyle = '#a1a1aa';
  ctx.font = '600 20px sans-serif';
  ctx.fillText('TEAM ELITE VUYYURU • OFFICIAL GULLY MATCH REPORT', width / 2, 1245);
  ctx.fillStyle = '#facc15';
  ctx.font = '700 18px sans-serif';
  ctx.fillText('BUILT WITH PRIDE BY SUNNY', width / 2, 1280);

  const link = document.createElement('a');
  link.download = `team-elite-${match.date}-${match.id.slice(-4)}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

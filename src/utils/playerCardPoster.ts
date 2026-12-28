import type { Match, Player } from '../types';
import { computeCareerStats } from '../engine/scoringEngine';

function clamp(v: number, min = 35, max = 99): number {
  return Math.max(min, Math.min(max, Math.round(v)));
}

/**
 * Generates a 1080x1350 royal collector Player Card PNG for Instagram/WhatsApp DP.
 */
export async function downloadPlayerCardPng(player: Player, matches: Match[]): Promise<void> {
  const stats = computeCareerStats(player.id, matches);
  const batScore = clamp(45 + stats.runs * 0.9 + stats.fours * 2 + stats.sixes * 4 + (stats.strikeRate > 120 ? 10 : 0));
  const bowlScore = clamp(42 + stats.wickets * 10 + (stats.legalBallsBowled > 0 && stats.economy < 7 ? 12 : 0));
  const powerScore = clamp(40 + stats.sixes * 8 + stats.fours * 3);
  const clutchScore = clamp(45 + stats.wins * 9 + stats.catches * 7);
  const consScore = clamp(44 + stats.matchesPlayed * 6 + stats.notOuts * 5);
  const winScore = clamp(stats.matchesPlayed > 0 ? 35 + stats.winPct * 0.64 : 50);
  const overall = Math.round(
    stats.matchesPlayed === 0
      ? 60
      : (batScore + bowlScore + powerScore + clutchScore + consScore + winScore) / 6
  );

  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#0f0e0c');
  bg.addColorStop(0.5, '#171410');
  bg.addColorStop(1, '#2d2107');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = 'rgba(250,204,21,0.75)';
  ctx.lineWidth = 6;
  ctx.strokeRect(42, 42, width - 84, height - 84);
  ctx.strokeStyle = 'rgba(250,204,21,0.22)';
  ctx.lineWidth = 2;
  ctx.strokeRect(60, 60, width - 120, height - 120);

  // OVR & Role
  ctx.textAlign = 'left';
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('👑 TEAM ELITE • VUYYURU', 110, 145);
  ctx.font = '900 130px sans-serif';
  ctx.fillText(String(overall), 106, 275);
  ctx.fillStyle = '#a1a1aa';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText(`OVR  •  ${player.role.toUpperCase()}`, 112, 325);

  // Player Photo or Logo
  const photoSrc = player.photoUrl || '/logo.jpeg';
  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject();
      img.src = photoSrc;
    });
    ctx.save();
    ctx.beginPath();
    ctx.arc(820, 235, 130, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(img, 690, 105, 260, 260);
    ctx.restore();
    ctx.beginPath();
    ctx.arc(820, 235, 133, 0, Math.PI * 2);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 7;
    ctx.stroke();
  } catch {
    // Graceful skip
  }

  if (player.jerseyNumber !== undefined) {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(770, 345, 100, 48);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#09090b';
    ctx.font = '900 28px sans-serif';
    ctx.fillText(`#${player.jerseyNumber}`, 820, 378);
  }

  // Name & Nickname
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 68px Georgia, serif';
  ctx.fillText(player.name, 110, 470);
  if (player.nickname) {
    ctx.fillStyle = '#fde047';
    ctx.font = 'italic 30px Georgia, serif';
    ctx.fillText(`"${player.nickname}"`, 110, 520);
  }

  // Divider
  ctx.strokeStyle = 'rgba(250,204,21,0.3)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(110, 565);
  ctx.lineTo(width - 110, 565);
  ctx.stroke();

  // 6 Stat bars
  const bars = [
    { label: 'BAT', value: batScore },
    { label: 'BOWL', value: bowlScore },
    { label: 'PWR', value: powerScore },
    { label: 'CLUTCH', value: clutchScore },
    { label: 'CONS', value: consScore },
    { label: 'WIN', value: winScore },
  ];
  bars.forEach((b, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 110 + col * 450;
    const y = 630 + row * 110;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#a1a1aa';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(b.label, x, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fde047';
    ctx.font = '900 32px sans-serif';
    ctx.fillText(String(b.value), x + 410, y);

    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(x, y + 18, 410, 18);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(x, y + 18, (410 * b.value) / 100, 18);
  });

  // Totals strip
  const totals = [
    { label: 'MATCHES', val: stats.matchesPlayed },
    { label: 'RUNS', val: stats.runs },
    { label: 'WICKETS', val: stats.wickets },
    { label: 'MVP', val: stats.mvpPoints },
  ];
  totals.forEach((t, i) => {
    const x = 110 + i * 220;
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(x, 995, 200, 130);
    ctx.strokeStyle = 'rgba(250,204,21,0.3)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, 995, 200, 130);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 48px sans-serif';
    ctx.fillText(String(t.val), x + 100, 1062);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(t.label, x + 100, 1100);
  });

  // Credit footer
  ctx.textAlign = 'center';
  ctx.fillStyle = '#a1a1aa';
  ctx.font = '600 20px sans-serif';
  ctx.fillText('OFFICIAL COLLECTOR CARD • TEAM ELITE VUYYURU', width / 2, 1230);
  ctx.fillStyle = '#facc15';
  ctx.font = '700 19px sans-serif';
  ctx.fillText('BUILT WITH PRIDE BY SUNNY', width / 2, 1268);

  const link = document.createElement('a');
  link.download = `team-elite-card-${player.name.toLowerCase().replace(/\s+/g, '-')}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

import { useState } from 'react';
import {
  Crown,
  Download,
  Lock,
  Pencil,
  Share2,
  X,
} from 'lucide-react';
import type { Match, Player } from '../types';
import { computeCareerStats } from '../engine/scoringEngine';
import {
  computeAttendanceStats,
  computeGullyFunCounts,
  computePlayerMilestones,
  computePlayerStreak,
  computeSmartImpact,
} from '../engine/analytics';
import { shareToWhatsApp } from '../utils/share';
import { downloadPlayerCardPng } from '../utils/playerCardPoster';
import { EditPlayerModal } from './EditPlayerModal';
import { WagonWheel } from './WagonWheel';
import { BowlingRadar } from './BowlingRadar';

interface PlayerCardModalProps {
  player: Player;
  matches: Match[];
  onClose: () => void;
  onRequestEdit?: () => void;
  onUpdatePlayer?: (player: Player) => void;
}

function clamp(v: number, min = 35, max = 99): number {
  return Math.max(min, Math.min(max, Math.round(v)));
}

export function PlayerCardModal({
  player,
  matches,
  onClose,
  onRequestEdit,
  onUpdatePlayer,
}: PlayerCardModalProps) {
  const [editing, setEditing] = useState(false);
  const stats = computeCareerStats(player.id, matches);
  const streak = computePlayerStreak(player.id, matches);
  const milestones = computePlayerMilestones(player.id, matches);
  const funCounts = computeGullyFunCounts(matches, player.id);
  const attendance = computeAttendanceStats(player.id, matches);
  const smartImpact = computeSmartImpact(player.id, matches);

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

  // Card tier styling
  const tier =
    overall >= 82
      ? { label: 'ICON', color: '#facc15', gradient: 'from-amber-400 via-yellow-200 to-amber-500' }
      : overall >= 72
      ? { label: 'ELITE', color: '#38bdf8', gradient: 'from-sky-400 via-cyan-200 to-amber-300' }
      : { label: 'PRO', color: '#34d399', gradient: 'from-emerald-400 via-teal-200 to-amber-300' };

  const badges: Array<{ label: string; tone: string }> = [];
  if (stats.sixes >= 3) badges.push({ label: 'Six Machine', tone: 'text-emerald-300 border-emerald-400/40 bg-emerald-500/15' });
  if (stats.wickets >= 2) badges.push({ label: 'Wicket Hunter', tone: 'text-sky-300 border-sky-400/40 bg-sky-500/15' });
  if (stats.matchesPlayed >= 2) badges.push({ label: 'Holiday Hero', tone: 'text-amber-300 border-amber-400/40 bg-amber-400/15' });
  if (stats.commonMatches >= 1) badges.push({ label: 'Common Legend', tone: 'text-purple-300 border-purple-400/40 bg-purple-500/15' });
  if (stats.catches >= 1) badges.push({ label: 'Safe Hands', tone: 'text-rose-300 border-rose-400/40 bg-rose-500/15' });
  if (stats.ducks >= 1) badges.push({ label: 'Duck Survivor', tone: 'text-zinc-300 border-zinc-500/40 bg-zinc-500/15' });
  if (streak.isOnFire) badges.push({ label: 'Hot Streak', tone: 'text-orange-300 border-orange-400/40 bg-orange-500/15' });
  if (badges.length === 0) {
    badges.push({ label: 'Rising Star', tone: 'text-amber-300 border-amber-400/40 bg-amber-400/15' });
  }

  const bars = [
    { label: 'BAT', value: batScore, barCls: 'from-amber-500 to-yellow-300' },
    { label: 'BOWL', value: bowlScore, barCls: 'from-sky-500 to-cyan-300' },
    { label: 'PWR', value: powerScore, barCls: 'from-emerald-500 to-lime-300' },
    { label: 'CLUTCH', value: clutchScore, barCls: 'from-orange-500 to-amber-300' },
    { label: 'CONS', value: consScore, barCls: 'from-violet-500 to-fuchsia-300' },
    { label: 'WIN', value: winScore, barCls: 'from-amber-400 to-emerald-300' },
  ];

  const handleEditClick = () => {
    if (onRequestEdit) {
      onRequestEdit();
      return;
    }
    setEditing(true);
  };

  const handleShareCard = () => {
    const text = [
      `👑 *TEAM ELITE — ${tier.label} PLAYER CARD*`,
      `*${player.name}* ${player.jerseyNumber ? `#${player.jerseyNumber}` : ''}`,
      `Overall Rating: *${overall} OVR* (${player.role.toUpperCase()})`,
      ``,
      `🏏 ${stats.runs} Runs | SR ${stats.strikeRate} | ${stats.sixes}×6`,
      `🎳 ${stats.wickets} Wkts | Econ ${stats.economy}`,
      `🏆 ${stats.matchesPlayed} Matches | ${stats.winPct}% Win | MVP ${stats.mvpPoints}`,
      `Badges: ${badges.map((b) => b.label).join(', ')}`,
      ``,
      `Built with pride by Sunny • Team Elite Vuyyuru`,
    ].join('\n');
    shareToWhatsApp(text);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/82 backdrop-blur-md flex items-center justify-center p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="holo-card holo-grid w-full max-w-sm max-h-[90vh] overflow-y-auto rounded-[28px] border border-amber-400/55"
        style={{
          background:
            'linear-gradient(145deg, #0b0d14 0%, #12101a 42%, #1d1508 100%)',
        }}
      >
        {/* Holographic animated shimmer sweep */}
        <div className="holo-shimmer" />

        {/* Subtle neon corner HUD accents */}
        <span className="pointer-events-none absolute top-3 left-3 w-5 h-5 border-t-2 border-l-2 border-amber-400/70 rounded-tl-lg" />
        <span className="pointer-events-none absolute top-3 right-3 w-5 h-5 border-t-2 border-r-2 border-sky-400/70 rounded-tr-lg" />
        <span className="pointer-events-none absolute bottom-3 left-3 w-5 h-5 border-b-2 border-l-2 border-sky-400/50 rounded-bl-lg" />
        <span className="pointer-events-none absolute bottom-3 right-3 w-5 h-5 border-b-2 border-r-2 border-amber-400/70 rounded-br-lg" />

        <div className="relative z-10 p-5 space-y-4">
          {/* Top Bar */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Crown className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-400">
                Team Elite • {tier.label}
              </span>
              {player.profilePin && (
                <span title="PIN Protected Profile" className="text-emerald-400">
                  <Lock className="w-3 h-3" />
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              {(onRequestEdit || onUpdatePlayer) && (
                <button
                  type="button"
                  onClick={handleEditClick}
                  title="Edit profile & photo"
                  className="p-1.5 rounded-xl bg-zinc-900/90 border border-zinc-700 text-amber-400 hover:border-amber-400 transition active:scale-95"
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-xl bg-zinc-900/90 border border-zinc-700 text-zinc-200 hover:text-white transition active:scale-95"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Hero Identity Row (Forced high-contrast crisp white/gold in BOTH themes) */}
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-2">
                <span
                  className={`text-6xl font-black tabular-nums leading-none bg-gradient-to-br ${tier.gradient} bg-clip-text text-transparent`}
                >
                  {overall}
                </span>
                <span className="text-[10px] font-black uppercase tracking-[0.18em] text-zinc-400">
                  OVR
                </span>
              </div>
              <h2
                className="royal-title text-2xl font-black leading-tight mt-2 truncate"
                style={{ color: '#ffffff' }}
              >
                {player.name}
              </h2>
              <div className="flex items-center gap-2 mt-1 flex-wrap">
                {player.nickname && (
                  <span
                    className="text-xs font-semibold italic"
                    style={{ color: '#fde047' }}
                  >
                    "{player.nickname}"
                  </span>
                )}
                <span className="px-2 py-0.5 rounded-md bg-amber-400/15 border border-amber-400/40 text-[9px] font-black uppercase tracking-wider text-amber-300">
                  {player.role}
                </span>
              </div>
            </div>

            {/* Futuristic Photo Ring */}
            <div className="relative shrink-0">
              <div className="w-20 h-20 rounded-2xl p-[2px] bg-gradient-to-br from-amber-300 via-sky-400 to-amber-500 shadow-lg shadow-amber-500/20">
                <img
                  src={player.photoUrl || '/logo.jpeg'}
                  alt={player.name}
                  className="w-full h-full rounded-[14px] object-cover bg-zinc-950"
                />
              </div>
              {player.jerseyNumber !== undefined && (
                <span
                  className="absolute -bottom-2 -right-1 px-2 py-0.5 rounded-lg text-[11px] font-black shadow-md border border-zinc-950"
                  style={{ backgroundColor: '#facc15', color: '#09090b' }}
                >
                  #{player.jerseyNumber}
                </span>
              )}
            </div>
          </div>

          {/* Key Totals Glass Strip */}
          <div className="grid grid-cols-4 gap-1.5">
            {[
              { label: 'M', val: stats.matchesPlayed },
              { label: 'RUNS', val: stats.runs },
              { label: 'WKTS', val: stats.wickets },
              { label: 'IMPACT', val: smartImpact },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl py-2 px-1 text-center border border-white/10"
                style={{ backgroundColor: 'rgba(255,255,255,0.06)' }}
              >
                <div
                  className="text-base font-black tabular-nums"
                  style={{ color: '#ffffff' }}
                >
                  {item.val}
                </div>
                <div
                  className="text-[9px] font-black uppercase tracking-wider"
                  style={{ color: '#facc15' }}
                >
                  {item.label}
                </div>
              </div>
            ))}
          </div>

          {/* Animated Futuristic Stat Bars */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 pt-0.5">
            {bars.map((bar) => (
              <div key={bar.label} className="space-y-1">
                <div className="flex items-center justify-between text-[10px] font-black">
                  <span style={{ color: '#cbd5e1' }}>{bar.label}</span>
                  <span className="tabular-nums" style={{ color: '#fde047' }}>
                    {bar.value}
                  </span>
                </div>
                <div
                  className="h-1.5 rounded-full overflow-hidden"
                  style={{ backgroundColor: 'rgba(255,255,255,0.12)' }}
                >
                  <div
                    className={`stat-bar-anim h-full rounded-full bg-gradient-to-r ${bar.barCls}`}
                    style={{ width: `${bar.value}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Form & Attendance Strip */}
          {(streak.recentForm.length > 0 || attendance.totalMatches > 0) && (
            <div className="space-y-2">
              {attendance.totalMatches > 0 && (
                <div
                  className="flex items-center justify-between px-3 py-2 rounded-xl border border-white/10"
                  style={{ backgroundColor: 'rgba(255,255,255,0.04)' }}
                >
                  <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400">
                    Attendance {attendance.currentStreak >= 2 ? `🔥 ${attendance.currentStreak} in a row!` : ''}
                  </span>
                  <span className="text-[11px] font-black tabular-nums" style={{ color: '#fde047' }}>
                    {attendance.attended}/{attendance.totalMatches} ({attendance.attendancePct}%)
                  </span>
                </div>
              )}
              {streak.recentForm.length > 0 && (
                <div className="flex items-center justify-between px-3 py-2 rounded-xl border border-white/10" style={{ backgroundColor: 'rgba(255,255,255,0.04)' }}>
                  <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400">
                    Recent Form {streak.isOnFire ? '🔥' : ''}
                  </span>
                  <div className="flex items-center gap-1">
                    {streak.recentForm.map((f, i) => (
                      <span
                        key={i}
                        className={`w-5 h-5 rounded-md text-[10px] font-black flex items-center justify-center ${
                          f === 'W'
                            ? 'bg-emerald-500/25 text-emerald-300'
                            : f === 'L'
                            ? 'bg-red-500/25 text-red-300'
                            : f === 'C'
                            ? 'bg-amber-400/25 text-amber-300'
                            : 'bg-white/10 text-zinc-300'
                        }`}
                      >
                        {f}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Badges */}
          <div className="flex flex-wrap gap-1.5">
            {badges.map((b) => (
              <span
                key={b.label}
                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${b.tone}`}
              >
                {b.label}
              </span>
            ))}
          </div>

          {/* Fun Gully Counts (Count Only, No Fines) */}
          {(funCounts.droppedCatches > 0 || stats.ducks > 0 || funCounts.lostBalls > 0) && (
            <div className="grid grid-cols-3 gap-1.5 text-center">
              <div className="rounded-xl py-2 px-1 border border-white/10" style={{ backgroundColor: 'rgba(255,255,255,0.04)' }}>
                <div className="text-sm font-black tabular-nums" style={{ color: '#fda4af' }}>
                  {funCounts.droppedCatches}
                </div>
                <div className="text-[8px] font-bold uppercase text-zinc-400">Drops</div>
              </div>
              <div className="rounded-xl py-2 px-1 border border-white/10" style={{ backgroundColor: 'rgba(255,255,255,0.04)' }}>
                <div className="text-sm font-black tabular-nums" style={{ color: '#fde047' }}>
                  {stats.ducks}
                </div>
                <div className="text-[8px] font-bold uppercase text-zinc-400">Ducks</div>
              </div>
              <div className="rounded-xl py-2 px-1 border border-white/10" style={{ backgroundColor: 'rgba(255,255,255,0.04)' }}>
                <div className="text-sm font-black tabular-nums" style={{ color: '#38bdf8' }}>
                  {funCounts.lostBalls}
                </div>
                <div className="text-[8px] font-bold uppercase text-zinc-400">Lost Balls</div>
              </div>
            </div>
          )}

          {/* Career Milestones Timeline */}
          {milestones.length > 0 && (
            <div
              className="rounded-2xl border border-amber-400/20 p-3 space-y-2"
              style={{ backgroundColor: 'rgba(0,0,0,0.35)' }}
            >
              <span className="text-[10px] font-black uppercase tracking-wider text-amber-400 block">
                Career Milestones
              </span>
              <div className="space-y-1.5">
                {milestones.map((ms) => (
                  <div key={ms.id} className="flex items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="shrink-0">{ms.emoji}</span>
                      <div className="min-w-0">
                        <div className="font-bold text-white truncate">{ms.title}</div>
                        <div className="text-[9px] text-zinc-400 truncate">{ms.detail}</div>
                      </div>
                    </div>
                    <span className="text-[9px] text-zinc-500 shrink-0 tabular-nums">
                      {ms.date}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Wagon Wheel & Bowling Radar */}
          <WagonWheel matches={matches} playerId={player.id} title="Shot Wagon Wheel" />
          <BowlingRadar matches={matches} playerId={player.id} />

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => void downloadPlayerCardPng(player, matches)}
              className="py-3 rounded-2xl border border-amber-400/50 text-amber-300 font-black text-xs flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
              style={{ backgroundColor: 'rgba(255,255,255,0.06)' }}
            >
              <Download className="w-4 h-4" />
              Save Card PNG
            </button>
            <button
              type="button"
              onClick={handleShareCard}
              className="py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-300 font-black text-xs flex items-center justify-center gap-1.5 shadow-lg active:scale-[0.98] transition"
              style={{ color: '#09090b' }}
            >
              <Share2 className="w-4 h-4" />
              Share Card
            </button>
          </div>
        </div>
      </div>

      {editing && onUpdatePlayer && (
        <EditPlayerModal
          player={player}
          onSave={onUpdatePlayer}
          onClose={() => setEditing(false)}
        />
      )}
    </div>
  );
}

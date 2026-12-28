import { useState } from 'react';
import { Award, Crown, Download, Pencil, Share2, Shield, Sparkles, Trophy, X } from 'lucide-react';
import type { Match, Player } from '../types';
import { computeCareerStats } from '../engine/scoringEngine';
import { shareToWhatsApp } from '../utils/share';
import { downloadPlayerCardPng } from '../utils/playerCardPoster';
import { EditPlayerModal } from './EditPlayerModal';
import { WagonWheel } from './WagonWheel';
import { BowlingRadar } from './BowlingRadar';

interface PlayerCardModalProps {
  player: Player;
  matches: Match[];
  onClose: () => void;
  onUpdatePlayer?: (player: Player) => void;
}

function clamp(v: number, min = 35, max = 99): number {
  return Math.max(min, Math.min(max, Math.round(v)));
}

export function PlayerCardModal({
  player,
  matches,
  onClose,
  onUpdatePlayer,
}: PlayerCardModalProps) {
  const [editing, setEditing] = useState(false);
  const stats = computeCareerStats(player.id, matches);

  // Futuristic OVR rating blending traditional gully impact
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

  // Earned gully badges
  const badges: Array<{ label: string; tone: string }> = [];
  if (stats.sixes >= 3) badges.push({ label: 'Six Machine', tone: 'text-emerald-300 border-emerald-400/40 bg-emerald-500/15' });
  if (stats.wickets >= 2) badges.push({ label: 'Wicket Hunter', tone: 'text-sky-300 border-sky-400/40 bg-sky-500/15' });
  if (stats.matchesPlayed >= 2) badges.push({ label: 'Holiday Hero', tone: 'text-amber-300 border-amber-400/40 bg-amber-400/15' });
  if (stats.commonMatches >= 1) badges.push({ label: 'Common Legend', tone: 'text-purple-300 border-purple-400/40 bg-purple-500/15' });
  if (stats.catches >= 1) badges.push({ label: 'Safe Hands', tone: 'text-rose-300 border-rose-400/40 bg-rose-500/15' });
  if (stats.ducks >= 1) badges.push({ label: 'Duck Survivor', tone: 'text-zinc-300 border-zinc-500/40 bg-zinc-500/15' });
  if (badges.length === 0) {
    badges.push({ label: 'Rising Star', tone: 'text-amber-300 border-amber-400/40 bg-amber-400/15' });
  }

  const bars = [
    { label: 'BAT', value: batScore },
    { label: 'BOWL', value: bowlScore },
    { label: 'PWR', value: powerScore },
    { label: 'CLUTCH', value: clutchScore },
    { label: 'CONS', value: consScore },
    { label: 'WIN', value: winScore },
  ];

  const handleShareCard = () => {
    const text = [
      `👑 *TEAM ELITE — PLAYER CARD*`,
      `*${player.name}* ${player.jerseyNumber ? `#${player.jerseyNumber}` : ''}`,
      `Overall Rating: *${overall} OVR* (${player.role.toUpperCase()})`,
      ``,
      `🏏 ${stats.runs} Runs | SR ${stats.strikeRate} | ${stats.sixes}×6`,
      `🎳 ${stats.wickets} Wkts | Econ ${stats.economy}`,
      `🏆 ${stats.matchesPlayed} Matches | ${stats.winPct}% Win | MVP ${stats.mvpPoints}`,
      `Badges: ${badges.map((b) => b.label).join(', ')}`,
      ``,
      `— Team Elite, Vuyyuru`,
    ].join('\n');
    shareToWhatsApp(text);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="player-card-dark w-full max-w-sm rounded-[28px] bg-gradient-to-br from-[#181612] via-[#111113] to-[#261d09] border-2 border-amber-400/60 shadow-2xl shadow-amber-500/20 overflow-hidden">
        {/* Card Header */}
        <div className="relative p-5 pb-4">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-1.5">
                <Crown className="w-4 h-4 text-amber-400" />
                <span className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-400">
                  Team Elite • Vuyyuru
                </span>
              </div>
              <div className="flex items-baseline gap-2 mt-1">
                <span className="text-5xl font-black text-amber-400 tabular-nums leading-none">
                  {overall}
                </span>
                <span className="text-[11px] font-black uppercase tracking-widest text-zinc-400">
                  OVR
                </span>
              </div>
              <span className="inline-block mt-1.5 px-2 py-0.5 rounded-md bg-amber-400/15 border border-amber-400/40 text-[10px] font-black uppercase text-amber-300">
                {player.role}
              </span>
            </div>

            <div className="flex flex-col items-end gap-2">
              <div className="flex items-center gap-1.5">
                {onUpdatePlayer && (
                  <button
                    type="button"
                    onClick={() => setEditing(true)}
                    title="Edit player profile & photo"
                    className="p-1.5 rounded-xl bg-zinc-900/90 border border-zinc-700 text-amber-400"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="p-1.5 rounded-xl bg-zinc-900/90 border border-zinc-700 text-zinc-300"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="relative">
                <img
                  src={player.photoUrl || '/logo.jpeg'}
                  alt={player.name}
                  className="w-16 h-16 rounded-full ring-2 ring-amber-400 shadow-lg object-cover"
                />
                {player.jerseyNumber !== undefined && (
                  <span className="absolute -bottom-1 -right-1 px-1.5 py-0.5 rounded-md bg-amber-400 text-zinc-950 text-[10px] font-black shadow">
                    #{player.jerseyNumber}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-amber-400/20">
            <h2 className="royal-title text-2xl font-black text-white leading-tight">
              {player.name}
            </h2>
            {player.nickname && (
              <p className="text-xs font-semibold text-amber-300/90">"{player.nickname}"</p>
            )}
          </div>
        </div>

        {/* Stat Bars */}
        <div className="px-5 pb-4 space-y-2">
          <div className="grid grid-cols-2 gap-x-4 gap-y-2">
            {bars.map((bar) => (
              <div key={bar.label} className="space-y-1">
                <div className="flex items-center justify-between text-[11px] font-black">
                  <span className="text-zinc-400">{bar.label}</span>
                  <span className="text-amber-300 tabular-nums">{bar.value}</span>
                </div>
                <div className="h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-amber-500 to-yellow-300"
                    style={{ width: `${bar.value}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Key Totals */}
          <div className="grid grid-cols-4 gap-1.5 pt-3">
            {[
              { label: 'M', val: stats.matchesPlayed, icon: Shield },
              { label: 'R', val: stats.runs, icon: Trophy },
              { label: 'W', val: stats.wickets, icon: Sparkles },
              { label: 'MVP', val: stats.mvpPoints, icon: Award },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-xl bg-black/40 border border-amber-400/20 py-2 text-center"
              >
                <div className="text-sm font-black text-white tabular-nums">{item.val}</div>
                <div className="text-[9px] font-bold uppercase text-amber-400">{item.label}</div>
              </div>
            ))}
          </div>

          {/* Badges */}
          <div className="flex flex-wrap gap-1.5 pt-2">
            {badges.map((b) => (
              <span
                key={b.label}
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${b.tone}`}
              >
                {b.label}
              </span>
            ))}
          </div>

          {/* Wagon Wheel (if shot directions recorded) */}
          <WagonWheel matches={matches} playerId={player.id} title="Shot Wagon Wheel" />

          {/* Bowling Radar Heatmap (if player has bowled) */}
          <BowlingRadar matches={matches} playerId={player.id} />

          {/* Download + Share */}
          <div className="grid grid-cols-2 gap-2 mt-3">
            <button
              type="button"
              onClick={() => void downloadPlayerCardPng(player, matches)}
              className="py-3 rounded-2xl bg-zinc-900 border border-amber-400/50 text-amber-400 font-black text-xs flex items-center justify-center gap-1.5 active:scale-[0.98] transition"
            >
              <Download className="w-4 h-4" />
              Save Card PNG
            </button>
            <button
              type="button"
              onClick={handleShareCard}
              className="py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-300 text-zinc-950 font-black text-xs flex items-center justify-center gap-1.5 shadow-lg active:scale-[0.98] transition"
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

import { useState } from 'react';
import { ChevronLeft, ChevronRight, Crown, Share2, X } from 'lucide-react';
import type { SeasonWrappedData } from '../engine/analytics';
import { shareToWhatsApp } from '../utils/share';

interface WrappedModalProps {
  data: SeasonWrappedData;
  onClose: () => void;
}

export function WrappedModal({ data, onClose }: WrappedModalProps) {
  const [slide, setSlide] = useState(0);

  const slides = [
    {
      kicker: 'TEAM ELITE WRAPPED',
      title: `${data.totalMatches} Epic ${data.totalMatches === 1 ? 'Match' : 'Matches'}`,
      big: `${data.totalRuns}`,
      sub: `Total runs smashed • ${data.totalSixes} sixes & ${data.totalFours} fours`,
      accent: 'from-amber-400/25 via-zinc-950 to-zinc-950',
    },
    {
      kicker: 'MVP OF THE SEASON',
      title: data.mvpName,
      big: `${data.mvpPts}`,
      sub: 'MVP Points • Dominating every holiday match',
      accent: 'from-emerald-500/20 via-zinc-950 to-zinc-950',
    },
    {
      kicker: 'ROYAL CROWNS',
      title: `💥 ${data.sixKingName}`,
      big: `${data.sixKingCount}×6`,
      sub: `Golden Arm: ${data.goldenArmName} (${data.goldenArmWkts}W) • Best Capt: ${data.bestCaptainName} (${data.bestCaptainPct}%)`,
      accent: 'from-sky-500/20 via-zinc-950 to-zinc-950',
    },
    {
      kicker: 'HOME FORTRESS',
      title: data.topGround,
      big: `${data.totalWickets}W`,
      sub: data.topMoment ? `Top moment: "${data.topMoment}"` : 'Team Elite Vuyyuru — Legends in the making',
      accent: 'from-purple-500/20 via-zinc-950 to-zinc-950',
    },
  ];

  const current = slides[slide];

  const handleShare = () => {
    shareToWhatsApp(
      [
        `👑 *TEAM ELITE — SEASON WRAPPED*`,
        `🏏 ${data.totalMatches} Matches | ${data.totalRuns} Runs | ${data.totalSixes} Sixes | ${data.totalWickets} Wkts`,
        `🏆 MVP: *${data.mvpName}* (${data.mvpPts} pts)`,
        `💥 Six King: *${data.sixKingName}* (${data.sixKingCount})`,
        `🎳 Golden Arm: *${data.goldenArmName}* (${data.goldenArmWkts}W)`,
        `📍 Top Ground: ${data.topGround}`,
        ``,
        `Built with pride by Sunny • Team Elite Vuyyuru`,
      ].join('\n')
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4">
      <div
        className={`player-card-dark w-full max-w-sm min-h-[420px] rounded-[30px] bg-gradient-to-br ${current.accent} border-2 border-amber-400/60 p-6 flex flex-col justify-between shadow-2xl`}
      >
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.2em] text-amber-400">
              <Crown className="w-3.5 h-3.5" />
              {current.kicker}
            </span>
            <button type="button" onClick={onClose} className="p-1 text-zinc-400">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {slides.map((_, idx) => (
              <div
                key={idx}
                className={`h-1 rounded-full ${idx <= slide ? 'bg-amber-400' : 'bg-zinc-800'}`}
              />
            ))}
          </div>
        </div>

        <div className="text-center py-8 space-y-2">
          <p className="text-6xl font-black text-amber-400 tabular-nums">{current.big}</p>
          <h2 className="royal-title text-2xl font-black text-white">{current.title}</h2>
          <p className="text-xs text-zinc-300 leading-relaxed max-w-xs mx-auto">
            {current.sub}
          </p>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={slide === 0}
              onClick={() => setSlide((s) => Math.max(0, s - 1))}
              className="p-3 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-200 disabled:opacity-30"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="flex-1 py-3 rounded-xl bg-amber-400 text-zinc-950 font-black text-xs flex items-center justify-center gap-1.5"
            >
              <Share2 className="w-4 h-4" />
              Share Wrapped
            </button>
            <button
              type="button"
              disabled={slide === slides.length - 1}
              onClick={() => setSlide((s) => Math.min(slides.length - 1, s + 1))}
              className="p-3 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-200 disabled:opacity-30"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

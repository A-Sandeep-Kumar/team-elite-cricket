import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Download,
  MapPin,
  MessageSquareText,
  QrCode,
  Share2,
  Sparkles,
  Trophy,
  Tv,
} from 'lucide-react';
import type { BallEvent, Match } from '../types';
import { computeInningsState } from '../engine/scoringEngine';
import {
  computeMatchHighlights,
  computePlayerOfTheMatch,
  computeWinProbability,
  generateGullyCommentary,
} from '../engine/analytics';
import {
  buildLiveMatchUrl,
  copyText,
  formatMatchShareText,
  shareToWhatsApp,
} from '../utils/share';
import { downloadMatchPosterPng } from '../utils/poster';
import { WormChart } from './WormChart';
import { ManhattanChart } from './ManhattanChart';
import { WinProbChart } from './WinProbChart';
import { WagonWheel } from './WagonWheel';
import { QrShareModal } from './QrShareModal';

interface LiveSpectatorViewProps {
  match: Match;
  playerName: (id: string) => string;
  onBack?: () => void;
  onSwitchToScore?: () => void;
  onReact?: (emoji: string) => void;
  onPredict?: (voterKey: string, voterName: string, pick: 'A' | 'B') => void;
  isPublicMode?: boolean;
}

function ballChipLabel(ev: BallEvent): { text: string; cls: string } {
  if (ev.wicket) return { text: 'W', cls: 'bg-red-500 text-white' };
  if (ev.extraType === 'wide') return { text: 'WD', cls: 'bg-amber-400/25 text-amber-300 border border-amber-400/40' };
  if (ev.extraType === 'noball')
    return {
      text: ev.batRuns > 0 ? `NB+${ev.batRuns}` : 'NB',
      cls: 'bg-orange-500/25 text-orange-300 border border-orange-500/40',
    };
  if (ev.batRuns === 6) return { text: '6', cls: 'bg-emerald-400 text-zinc-950' };
  if (ev.batRuns === 4) return { text: '4', cls: 'bg-sky-400 text-zinc-950' };
  return { text: String(ev.batRuns), cls: 'bg-zinc-800 text-zinc-200' };
}

export function LiveSpectatorView({
  match,
  playerName,
  onBack,
  onSwitchToScore,
  onReact,
  onPredict,
  isPublicMode,
}: LiveSpectatorViewProps) {
  const [selectedInnings, setSelectedInnings] = useState<1 | 2>(match.currentInningsNumber);
  const [copied, setCopied] = useState(false);
  const [floating, setFloating] = useState<Array<{ id: number; emoji: string }>>([]);
  const [posterBusy, setPosterBusy] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [fanName, setFanName] = useState(
    () => localStorage.getItem('team_elite_fan_name') || ''
  );

  const inn = computeInningsState(
    match,
    selectedInnings === 2 && !match.innings[1] ? 1 : selectedInnings,
    playerName
  );
  const liveInn = computeInningsState(match, match.currentInningsNumber, playerName);
  const winProb = useMemo(() => computeWinProbability(match), [match]);
  const potm = useMemo(() => computePlayerOfTheMatch(match), [match]);
  const sideName = (s: 'A' | 'B') => (s === 'A' ? match.teamA.name : match.teamB.name);

  const handleEmoji = (emoji: string) => {
    const id = Date.now() + Math.random();
    setFloating((prev) => [...prev.slice(-6), { id, emoji }]);
    window.setTimeout(() => {
      setFloating((prev) => prev.filter((x) => x.id !== id));
    }, 1100);
    onReact?.(emoji);
  };

  const handlePoster = async () => {
    setPosterBusy(true);
    try {
      await downloadMatchPosterPng(match, playerName);
    } finally {
      setPosterBusy(false);
    }
  };

  const handleCopyLink = async () => {
    const ok = await copyText(buildLiveMatchUrl(match.id));
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="space-y-4 pb-24">
      {/* Header */}
      <div className="flex items-center justify-between pt-2">
        <div className="flex items-center gap-2.5">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <img
            src="/logo.jpeg"
            alt="Team Elite"
            className="w-9 h-9 rounded-full ring-2 ring-amber-400/80"
          />
          <div>
            <div className="text-xs font-black text-white leading-tight">
              TEAM <span className="text-amber-400">ELITE</span> LIVE
            </div>
            <div className="flex items-center gap-1 text-[10px] text-zinc-400">
              <MapPin className="w-3 h-3 text-amber-400" />
              {match.groundNameSnapshot}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {onSwitchToScore && !isPublicMode && (
            <button
              type="button"
              onClick={onSwitchToScore}
              className="px-3 py-1.5 rounded-xl bg-amber-400 text-zinc-950 text-xs font-bold"
            >
              Score
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const url = `${window.location.origin}${window.location.pathname}?overlay=${encodeURIComponent(match.id)}`;
              window.open(url, '_blank', 'noopener,noreferrer');
            }}
            className="p-2 rounded-xl bg-zinc-900 border border-sky-400/40 text-sky-400"
            title="Open Fullscreen TV Broadcast Overlay"
          >
            <Tv className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setShowQr(true)}
            className="p-2 rounded-xl bg-zinc-900 border border-amber-400/40 text-amber-400"
            title="Show Live QR Code"
          >
            <QrCode className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => shareToWhatsApp(formatMatchShareText(match, playerName))}
            className="p-2 rounded-xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-300"
            title="Share on WhatsApp"
          >
            <Share2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Hero Scoreboard */}
      <div className="crystal-card rounded-3xl bg-gradient-to-br from-zinc-900 via-zinc-900 to-amber-950/30 border border-amber-400/35 p-5 space-y-3 shadow-2xl">
        <div className="flex items-center justify-between">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
              match.status === 'completed'
                ? 'bg-amber-400/20 text-amber-300'
                : 'bg-red-500/20 text-red-400 border border-red-500/30'
            }`}
          >
            {match.status !== 'completed' && (
              <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
            )}
            {match.status === 'completed'
              ? 'Final Result'
              : match.status === 'innings_break'
              ? 'Innings Break'
              : 'Live'}
          </span>
          <span className="text-[11px] font-semibold text-zinc-400">
            {match.oversLimit} Overs • Extras +{match.rules.wideRuns}/+{match.rules.noBallRuns}
          </span>
        </div>

        <div>
          <p className="text-sm font-bold text-zinc-300">{sideName(liveInn.battingSide)}</p>
          <div className="flex items-baseline gap-2.5">
            <span className="text-5xl font-black text-white tabular-nums tracking-tight">
              {liveInn.runs}/{liveInn.wickets}
            </span>
            <span className="text-lg font-bold text-amber-400 tabular-nums">
              ({liveInn.oversText})
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-300">
          <span>
            CRR <strong className="text-white tabular-nums">{liveInn.crr}</strong>
          </span>
          {liveInn.target !== undefined && (
            <>
              <span>
                Target <strong className="text-amber-400 tabular-nums">{liveInn.target}</strong>
              </span>
              {liveInn.rrr !== undefined && !liveInn.isInningsComplete && (
                <span>
                  RRR <strong className="text-emerald-400 tabular-nums">{liveInn.rrr}</strong>
                </span>
              )}
            </>
          )}
          <span>
            P'ship{' '}
            <strong className="text-white tabular-nums">
              {liveInn.partnershipRuns} ({liveInn.partnershipBalls})
            </strong>
          </span>
        </div>

        {match.result && (
          <div className="rounded-2xl bg-amber-400/15 border border-amber-400/40 p-3 flex items-center gap-2 text-amber-300 text-sm font-black">
            <Trophy className="w-5 h-5 shrink-0" />
            {match.result.summary}
          </div>
        )}

        {liveInn.runsNeeded !== undefined && !liveInn.isInningsComplete && (
          <div className="space-y-1">
            <p className="text-sm font-bold text-emerald-400">
              Need {liveInn.runsNeeded} runs from {liveInn.ballsRemaining} balls
            </p>
            {liveInn.runsNeeded > 0 && liveInn.ballsRemaining > 0 && (() => {
              const r = liveInn.runsNeeded;
              const sixes = Math.floor(r / 6);
              const remAfterSix = r - sixes * 6;
              const fours = Math.floor(remAfterSix / 4);
              const singles = remAfterSix - fours * 4;
              const parts: string[] = [];
              if (sixes > 0) parts.push(`${sixes}×6`);
              if (fours > 0) parts.push(`${fours}×4`);
              if (singles > 0) parts.push(`${singles}×1`);
              return (
                <p className="text-[11px] text-zinc-400 font-semibold">
                  Quick equation: <strong className="text-amber-300">{parts.join(' + ')}</strong>
                </p>
              );
            })()}
          </div>
        )}

        {/* Recent Balls */}
        {liveInn.recentBalls.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pt-1">
            {liveInn.recentBalls.slice(-8).map((ev) => {
              const chip = ballChipLabel(ev);
              return (
                <span
                  key={ev.id}
                  className={`min-w-[28px] h-7 px-1.5 rounded-lg text-[11px] font-black flex items-center justify-center shrink-0 ${chip.cls}`}
                >
                  {chip.text}
                </span>
              );
            })}
          </div>
        )}

        {/* Copy Live Link + Match Poster */}
        <div className="grid grid-cols-2 gap-2">
          {match.status !== 'completed' ? (
            <button
              type="button"
              onClick={handleCopyLink}
              className="py-2 px-2 rounded-xl bg-zinc-950/70 border border-zinc-800 text-[11px] font-semibold text-zinc-300 hover:border-amber-400/40 flex items-center justify-center gap-1"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  Link Copied!
                </>
              ) : (
                'Copy Live Link'
              )}
            </button>
          ) : (
            <div className="py-2 px-2 rounded-xl bg-zinc-950/70 border border-zinc-800 text-[11px] font-bold text-amber-400 flex items-center justify-center truncate">
              {potm ? `POTM: ${playerName(potm.playerId)}` : 'Final Card'}
            </div>
          )}
          <button
            type="button"
            disabled={posterBusy}
            onClick={handlePoster}
            className="py-2 px-2 rounded-xl bg-amber-400/15 border border-amber-400/40 text-[11px] font-bold text-amber-400 flex items-center justify-center gap-1"
          >
            <Download className="w-3.5 h-3.5" />
            {posterBusy ? 'Making...' : 'Match Poster'}
          </button>
        </div>

        {/* Live Win Probability Bar */}
        <div className="space-y-1 pt-1">
          <div className="flex items-center justify-between text-[10px] font-black uppercase">
            <span className="text-amber-400 truncate max-w-[42%]">
              {match.teamA.name} {winProb.teamAPct}%
            </span>
            <span className="text-zinc-500 text-[9px]">{winProb.label}</span>
            <span className="text-emerald-400 truncate max-w-[42%] text-right">
              {winProb.teamBPct}% {match.teamB.name}
            </span>
          </div>
          <div className="h-2 rounded-full bg-zinc-950 overflow-hidden flex border border-zinc-800">
            <div
              className="h-full bg-gradient-to-r from-amber-500 to-yellow-300 transition-all duration-500"
              style={{ width: `${winProb.teamAPct}%` }}
            />
            <div
              className="h-full bg-gradient-to-r from-emerald-500 to-emerald-300 transition-all duration-500"
              style={{ width: `${winProb.teamBPct}%` }}
            />
          </div>
        </div>

        {/* Live Emoji Reactions */}
        <div className="relative flex items-center justify-between gap-1.5 pt-1">
          <div className="pointer-events-none absolute -top-4 left-0 right-0 flex justify-center gap-4 overflow-visible">
            {floating.map((f) => (
              <span key={f.id} className="reaction-float text-2xl">
                {f.emoji}
              </span>
            ))}
          </div>
          {(['🔥', '👏', '😂', '😭'] as const).map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => handleEmoji(emoji)}
              className="flex-1 py-1.5 rounded-xl bg-zinc-950/80 border border-zinc-800 text-xs font-bold text-zinc-200 hover:border-amber-400/50 active:scale-95 transition flex items-center justify-center gap-1"
            >
              <span>{emoji}</span>
              <span className="text-[10px] text-zinc-400 tabular-nums">
                {match.reactions?.[emoji] ?? 0}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Projected Score Band (Innings 1) */}
      {liveInn.inningsNumber === 1 && !liveInn.isInningsComplete && liveInn.legalBalls > 0 && (() => {
        const remOv = liveInn.ballsRemaining / (liveInn.ballsPerOver || 6);
        const atCur = Math.round(liveInn.runs + liveInn.crr * remOv);
        const atPlus2 = Math.round(liveInn.runs + (liveInn.crr + 2) * remOv);
        const atPlus4 = Math.round(liveInn.runs + (liveInn.crr + 4) * remOv);
        return (
          <div className="crystal-card rounded-2xl bg-zinc-900 border border-zinc-800 px-4 py-3 grid grid-cols-3 gap-2 text-center">
            <div>
              <div className="text-[9px] font-bold uppercase text-zinc-400">Curr ({liveInn.crr})</div>
              <div className="text-lg font-black text-white tabular-nums">{atCur}</div>
            </div>
            <div>
              <div className="text-[9px] font-bold uppercase text-amber-400">+2 RPO</div>
              <div className="text-lg font-black text-amber-400 tabular-nums">{atPlus2}</div>
            </div>
            <div>
              <div className="text-[9px] font-bold uppercase text-emerald-400">+4 RPO</div>
              <div className="text-lg font-black text-emerald-400 tabular-nums">{atPlus4}</div>
            </div>
          </div>
        );
      })()}

      {/* Momentum Worm Graph */}
      <WormChart match={match} />

      {/* WinViz Probability Curve Over Time */}
      <WinProbChart match={match} />

      {/* Manhattan Graph (Runs per Over) */}
      <ManhattanChart match={match} />

      {/* Live Fan Prediction Poll */}
      {(() => {
        const preds = Object.values(match.predictions || {});
        const aVotes = preds.filter((p) => p.pick === 'A').length;
        const bVotes = preds.filter((p) => p.pick === 'B').length;
        const total = aVotes + bVotes;
        const aPct = total > 0 ? Math.round((aVotes / total) * 100) : 50;
        const bPct = 100 - aPct;
        const winnerSide =
          match.result?.winnerSide === 'A' || match.result?.winnerSide === 'B'
            ? match.result.winnerSide
            : null;
        const oracleNames = winnerSide
          ? preds.filter((p) => p.pick === winnerSide).map((p) => p.name)
          : [];

        const submitPick = (pick: 'A' | 'B') => {
          if (!onPredict) return;
          const clean = fanName.trim() || 'Fan';
          localStorage.setItem('team_elite_fan_name', clean);
          const key = clean.toLowerCase().replace(/[^a-z0-9]/g, '_') || `fan_${Date.now()}`;
          onPredict(key, clean, pick);
        };

        return (
          <div className="crystal-card rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
                🔮 Fan Prediction Game
              </span>
              <span className="text-[10px] font-bold text-zinc-400">
                {total} {total === 1 ? 'vote' : 'votes'}
              </span>
            </div>

            {!match.result && onPredict && (
              <div className="space-y-2">
                <input
                  value={fanName}
                  onChange={(e) => setFanName(e.target.value)}
                  placeholder="Your name (optional)"
                  className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
                />
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => submitPick('A')}
                    className="py-2 px-2 rounded-xl bg-sky-500/20 border border-sky-400/40 text-sky-300 text-xs font-black truncate active:scale-95 transition"
                  >
                    Pick {match.teamA.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => submitPick('B')}
                    className="py-2 px-2 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-300 text-xs font-black truncate active:scale-95 transition"
                  >
                    Pick {match.teamB.name}
                  </button>
                </div>
              </div>
            )}

            {total > 0 && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px] font-bold">
                  <span className="text-sky-400">
                    {match.teamA.name}: {aPct}% ({aVotes})
                  </span>
                  <span className="text-rose-400">
                    {match.teamB.name}: {bPct}% ({bVotes})
                  </span>
                </div>
                <div className="h-2 rounded-full bg-zinc-950 overflow-hidden flex">
                  <div className="h-full bg-sky-400 transition-all" style={{ width: `${aPct}%` }} />
                  <div className="h-full bg-rose-400 transition-all" style={{ width: `${bPct}%` }} />
                </div>
              </div>
            )}

            {oracleNames.length > 0 && (
              <p className="text-[11px] font-bold text-emerald-400">
                🏆 Top Predictors: {oracleNames.join(', ')}
              </p>
            )}
          </div>
        );
      })()}

      {/* Match Wagon Wheel (if shot directions recorded) */}
      <WagonWheel matches={[match]} title="Match Wagon Wheel" />

      {/* Live Commentary Feed */}
      {liveInn.recentBalls.length > 0 && (
        <div className="crystal-card rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
            <MessageSquareText className="w-3.5 h-3.5" />
            Gully Commentary
          </h3>
          <div className="space-y-1.5">
            {[...liveInn.recentBalls].reverse().slice(0, 4).map((ev) => (
              <div
                key={`comm-${ev.id}`}
                className="text-xs text-zinc-300 bg-zinc-950 rounded-xl px-3 py-2 border border-zinc-800 leading-relaxed"
              >
                {generateGullyCommentary(ev, playerName(ev.strikerId), playerName(ev.bowlerId))}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Active Rules Pills */}
      {match.rules.ruleSnapshots.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {match.rules.ruleSnapshots.map((r) => (
            <span
              key={r.id}
              className="px-2.5 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-[10px] font-bold text-amber-400"
            >
              {r.shortTag}
            </span>
          ))}
        </div>
      )}

      {/* Innings Switcher */}
      {match.innings[1] && (
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-zinc-900 border border-zinc-800">
          {([1, 2] as const).map((num) => {
            const s = computeInningsState(match, num, playerName);
            return (
              <button
                key={num}
                type="button"
                onClick={() => setSelectedInnings(num)}
                className={`py-2 px-2 rounded-xl text-xs font-bold transition ${
                  selectedInnings === num
                    ? 'bg-amber-400 text-zinc-950'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {sideName(s.battingSide)} ({s.runs}/{s.wickets})
              </button>
            );
          })}
        </div>
      )}

      {/* Batting Scorecard */}
      <div className="rounded-2xl bg-zinc-900 border border-zinc-800 overflow-hidden">
        <div className="px-4 py-2.5 border-b border-zinc-800 flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
            Batting — {sideName(inn.battingSide)}
          </span>
          <span className="text-[11px] text-zinc-400">
            Extras: {inn.extrasTotal} (WD {inn.wides}, NB {inn.noBalls})
          </span>
        </div>
        <div className="divide-y divide-zinc-800/70">
          <div className="grid grid-cols-12 px-4 py-1.5 text-[10px] font-bold uppercase text-zinc-500">
            <span className="col-span-6">Batter</span>
            <span className="col-span-1 text-right">R</span>
            <span className="col-span-1 text-right">B</span>
            <span className="col-span-1 text-right">4s</span>
            <span className="col-span-1 text-right">6s</span>
            <span className="col-span-2 text-right">SR</span>
          </div>
          {inn.batterOrder.map((id) => {
            const b = inn.batters[id];
            const isActive =
              match.currentInningsNumber === inn.inningsNumber &&
              match.status !== 'completed' &&
              (inn.strikerId === id || inn.nonStrikerId === id);
            return (
              <div
                key={id}
                className={`grid grid-cols-12 items-center px-4 py-2.5 text-xs ${
                  isActive ? 'bg-amber-400/5' : ''
                }`}
              >
                <div className="col-span-6 pr-2 min-w-0">
                  <div className="font-bold text-white flex items-center gap-1 truncate">
                    <span className="truncate">
                      {playerName(id)}
                      {inn.strikerId === id && match.status !== 'completed' ? ' *' : ''}
                    </span>
                    {b.isCommonPlayer && (
                      <span className="text-[9px] px-1 py-0.5 rounded bg-amber-400/20 text-amber-300 font-black">
                        C
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-zinc-400 truncate">{b.dismissalText}</div>
                </div>
                <span className="col-span-1 text-right font-black text-white tabular-nums">
                  {b.runs}
                </span>
                <span className="col-span-1 text-right text-zinc-400 tabular-nums">{b.balls}</span>
                <span className="col-span-1 text-right text-zinc-400 tabular-nums">{b.fours}</span>
                <span className="col-span-1 text-right text-zinc-400 tabular-nums">{b.sixes}</span>
                <span className="col-span-2 text-right text-zinc-300 tabular-nums">
                  {b.strikeRate}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bowling Scorecard */}
      <div className="rounded-2xl bg-zinc-900 border border-zinc-800 overflow-hidden">
        <div className="px-4 py-2.5 border-b border-zinc-800">
          <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
            Bowling — {sideName(inn.bowlingSide)}
          </span>
        </div>
        <div className="divide-y divide-zinc-800/70">
          <div className="grid grid-cols-12 px-4 py-1.5 text-[10px] font-bold uppercase text-zinc-500">
            <span className="col-span-5">Bowler</span>
            <span className="col-span-1.5 text-right">O</span>
            <span className="col-span-1.5 text-right">R</span>
            <span className="col-span-1.5 text-right">W</span>
            <span className="col-span-2.5 text-right">Econ</span>
          </div>
          {inn.bowlerOrder.map((id) => {
            const bw = inn.bowlers[id];
            return (
              <div key={id} className="grid grid-cols-12 items-center px-4 py-2.5 text-xs">
                <div className="col-span-5 pr-2 font-bold text-white flex items-center gap-1 truncate">
                  <span className="truncate">{playerName(id)}</span>
                  {bw.isCommonPlayer && (
                    <span className="text-[9px] px-1 py-0.5 rounded bg-amber-400/20 text-amber-300 font-black">
                      C
                    </span>
                  )}
                </div>
                <span className="col-span-1.5 text-right text-zinc-300 tabular-nums">
                  {bw.oversText}
                </span>
                <span className="col-span-1.5 text-right text-zinc-300 tabular-nums">
                  {bw.runsConceded}
                </span>
                <span className="col-span-1.5 text-right font-black text-amber-400 tabular-nums">
                  {bw.wickets}
                </span>
                <span className="col-span-2.5 text-right text-zinc-300 tabular-nums">
                  {bw.economy}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Over-by-Over Breakdown */}
      {inn.overs.length > 0 && (
        <div className="crystal-card rounded-2xl bg-zinc-900 border border-zinc-800 overflow-hidden">
          <div className="px-4 py-2.5 border-b border-zinc-800 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
              Over-by-Over Log
            </span>
            <span className="text-[11px] text-zinc-400">
              {inn.overs.length} {inn.overs.length === 1 ? 'Over' : 'Overs'}
            </span>
          </div>
          <div className="divide-y divide-zinc-800/70">
            {inn.overs.map((ov) => (
              <div key={ov.overNumber} className="px-4 py-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-white">
                    Over {ov.overNumber}{' '}
                    <span className="text-zinc-400 font-medium">
                      • {playerName(ov.bowlerId)}
                    </span>
                  </span>
                  <span className="font-black text-amber-400 tabular-nums">
                    {ov.runs} R{ov.wickets > 0 ? `, ${ov.wickets} W` : ''}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1">
                  {ov.balls.map((ev) => {
                    const chip = ballChipLabel(ev);
                    return (
                      <span
                        key={ev.id}
                        title={`${playerName(ev.strikerId)} vs ${playerName(ev.bowlerId)}`}
                        className={`min-w-[24px] h-6 px-1.5 rounded-md text-[10px] font-black flex items-center justify-center ${chip.cls}`}
                      >
                        {chip.text}
                      </span>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Match Highlights / Turning Points Story Card */}
      {(() => {
        const highlights = computeMatchHighlights(match, playerName);
        if (highlights.length === 0) return null;
        const shareHighlights = () => {
          const text = [
            `⚡ *TEAM ELITE — MATCH HIGHLIGHTS*`,
            `📍 ${match.groundNameSnapshot} | ${match.date}`,
            ``,
            ...highlights.map(
              (h) => `${h.kind === 'six' ? '💥' : h.kind === 'wicket' ? '🎳' : '✨'} *${h.label}* ${h.detail}`
            ),
            ``,
            `— Built by Sunny • Team Elite Vuyyuru`,
          ].join('\n');
          shareToWhatsApp(text);
        };
        return (
          <div className="crystal-card rounded-2xl bg-zinc-900 border border-amber-400/30 p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                Turning Points ({highlights.length})
              </span>
              <button
                type="button"
                onClick={shareHighlights}
                className="text-[10px] font-bold text-emerald-400 hover:underline"
              >
                Share Highlights →
              </button>
            </div>
            <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
              {highlights.map((h) => (
                <div
                  key={h.id}
                  className="flex items-start gap-2 rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs"
                >
                  <span className="shrink-0 mt-0.5">
                    {h.kind === 'six' ? '💥' : h.kind === 'wicket' ? '🎳' : '✨'}
                  </span>
                  <div className="min-w-0">
                    <span
                      className={`font-black mr-1.5 ${
                        h.kind === 'six'
                          ? 'text-emerald-400'
                          : h.kind === 'wicket'
                          ? 'text-red-400'
                          : 'text-amber-300'
                      }`}
                    >
                      {h.label}
                    </span>
                    <span className="text-zinc-300">{h.detail}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })()}

      {/* Fall of Wickets */}
      {inn.fallOfWickets.length > 0 && (
        <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400">
            Fall of Wickets
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {inn.fallOfWickets.map((fow) => (
              <span
                key={fow.wicketNumber}
                className="px-2.5 py-1 rounded-xl bg-zinc-950 border border-zinc-800 text-[11px] text-zinc-200 tabular-nums"
              >
                <strong className="text-red-400">{fow.runs}/{fow.wicketNumber}</strong>{' '}
                {playerName(fow.outPlayerId)} ({fow.oversText})
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Gully Moments */}
      {match.gullyMoments.length > 0 && (
        <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            Gully Moments
          </h3>
          <div className="space-y-1.5">
            {match.gullyMoments.map((gm) => (
              <div
                key={gm.id}
                className="text-xs text-zinc-300 bg-zinc-950 rounded-xl px-3 py-2 border border-zinc-800"
              >
                <span className="font-bold text-amber-300">{gm.tag}</span>
                {gm.note ? <span className="text-zinc-400"> — {gm.note}</span> : null}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Live TV Broadcast Marquee Ticker */}
      {(() => {
        const lastFow = liveInn.fallOfWickets[liveInn.fallOfWickets.length - 1];
        const drops = match.gullyMoments.filter((g) => g.tag === 'Dropped catch').length;
        const lost = match.gullyMoments.filter(
          (g) => g.tag === 'Lost ball' || g.tag === 'Ball lost in bushes'
        ).length;
        const parts = [
          `TEAM ELITE LIVE • ${match.groundNameSnapshot.toUpperCase()}`,
          `${sideName(liveInn.battingSide)} ${liveInn.runs}/${liveInn.wickets} (${liveInn.oversText}/${match.oversLimit})`,
          `P'SHIP: ${liveInn.partnershipRuns} (${liveInn.partnershipBalls}b)`,
          lastFow ? `LAST WKT: ${playerName(lastFow.outPlayerId)} @ ${lastFow.runs}/${lastFow.wicketNumber}` : 'NO WICKETS YET',
          `RULES: ${match.rules.ruleSnapshots.map((r) => r.shortTag).join(', ') || 'Gully Classic'}`,
          `DROPS: ${drops} • LOST BALLS: ${lost}`,
          match.result ? `FINAL: ${match.result.summary}` : 'WATCH LIVE • BUILT BY SUNNY',
        ].join('   •   ');
        return (
          <div className="overflow-hidden rounded-xl bg-amber-400/15 border border-amber-400/35 py-2">
            <div className="broadcast-ticker text-[10px] font-black uppercase tracking-wider text-amber-400 px-3">
              {parts}
            </div>
          </div>
        );
      })()}

      {showQr && (
        <QrShareModal
          url={buildLiveMatchUrl(match.id)}
          title={`${match.teamA.name} vs ${match.teamB.name}`}
          subtitle={match.groundNameSnapshot}
          onClose={() => setShowQr(false)}
        />
      )}
    </div>
  );
}

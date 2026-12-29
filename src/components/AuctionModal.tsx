import { useMemo, useState } from 'react';
import { Gavel, RotateCcw, Share2, X } from 'lucide-react';
import type { Match, Player } from '../types';
import { computeCareerStats } from '../engine/scoringEngine';
import { shareToWhatsApp } from '../utils/share';

interface AuctionModalProps {
  players: Player[];
  matches: Match[];
  onClose: () => void;
}

interface SoldEntry {
  player: Player;
  team: 'A' | 'B';
  price: number;
}

export function AuctionModal({ players, matches, onClose }: AuctionModalProps) {
  const [phase, setPhase] = useState<'setup' | 'live' | 'done'>('setup');
  const [teamAName, setTeamAName] = useState('Elite Kings');
  const [teamBName, setTeamBName] = useState('Vuyyuru Titans');
  const [purseStart, setPurseStart] = useState(100);

  const [queue, setQueue] = useState<Player[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [currentBid, setCurrentBid] = useState(5);
  const [leadingTeam, setLeadingTeam] = useState<'A' | 'B' | null>(null);
  const [purseA, setPurseA] = useState(100);
  const [purseB, setPurseB] = useState(100);
  const [sold, setSold] = useState<SoldEntry[]>([]);
  const [unsold, setUnsold] = useState<Player[]>([]);
  const [flash, setFlash] = useState('');

  const playerOvrs = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of players) {
      const s = computeCareerStats(p.id, matches);
      const ovr = Math.min(
        99,
        Math.max(45, Math.round(55 + s.runs * 0.6 + s.wickets * 4 + s.sixes * 2))
      );
      map.set(p.id, ovr);
    }
    return map;
  }, [players, matches]);

  const startAuction = () => {
    const shuffled = [...players].sort(() => Math.random() - 0.5);
    setQueue(shuffled);
    setCurrentIdx(0);
    setCurrentBid(5);
    setLeadingTeam(null);
    setPurseA(purseStart);
    setPurseB(purseStart);
    setSold([]);
    setUnsold([]);
    setFlash('');
    setPhase(shuffled.length > 0 ? 'live' : 'done');
  };

  const currentPlayer = queue[currentIdx];

  const placeBid = (team: 'A' | 'B', incrementAmt: number) => {
    const nextBid = leadingTeam === null ? 5 : currentBid + incrementAmt;
    const avail = team === 'A' ? purseA : purseB;
    if (nextBid > avail) return;
    setCurrentBid(nextBid);
    setLeadingTeam(team);
    setFlash('');
  };

  const advanceNext = (nextIdx: number) => {
    if (nextIdx >= queue.length) {
      setPhase('done');
    } else {
      setCurrentIdx(nextIdx);
      setCurrentBid(5);
      setLeadingTeam(null);
    }
  };

  const handleSold = () => {
    if (!currentPlayer || !leadingTeam) return;
    const tName = leadingTeam === 'A' ? teamAName : teamBName;
    setSold((prev) => [...prev, { player: currentPlayer, team: leadingTeam, price: currentBid }]);
    if (leadingTeam === 'A') setPurseA((p) => p - currentBid);
    else setPurseB((p) => p - currentBid);
    setFlash(`🔨 SOLD! ${currentPlayer.name} → ${tName} (₹${currentBid} Cr)`);
    advanceNext(currentIdx + 1);
  };

  const handleUnsold = () => {
    if (!currentPlayer) return;
    setUnsold((prev) => [...prev, currentPlayer]);
    setFlash(`UNSOLD: ${currentPlayer.name}`);
    advanceNext(currentIdx + 1);
  };

  const teamASquad = sold.filter((s) => s.team === 'A');
  const teamBSquad = sold.filter((s) => s.team === 'B');

  const handleShareResults = () => {
    const lines = [
      `🔨 *TEAM ELITE — MOCK AUCTION RESULTS*`,
      ``,
      `*${teamAName}* (₹${purseA} Cr left):`,
      ...(teamASquad.length
        ? teamASquad.map((e) => `• ${e.player.name} — ₹${e.price} Cr`)
        : ['• No players']),
      ``,
      `*${teamBName}* (₹${purseB} Cr left):`,
      ...(teamBSquad.length
        ? teamBSquad.map((e) => `• ${e.player.name} — ₹${e.price} Cr`)
        : ['• No players']),
      ...(unsold.length ? ['', `Unsold: ${unsold.map((u) => u.name).join(', ')}`] : []),
      ``,
      `Pure fun mode (doesn't affect real match stats!)`,
    ];
    shareToWhatsApp(lines.join('\n'));
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-4">
      <div className="player-card-dark w-full max-w-md max-h-[90vh] overflow-y-auto rounded-[28px] bg-gradient-to-br from-[#12101a] via-[#0b0d14] to-[#231907] border-2 border-amber-400/50 p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <span className="royal-title text-sm font-black text-amber-400 flex items-center gap-1.5">
            <Gavel className="w-4 h-4" />
            Fun Mock Auction
          </span>
          <button type="button" onClick={onClose} className="p-1.5 rounded-xl bg-zinc-900 border border-zinc-700 text-zinc-300">
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-[11px] text-zinc-400">
          Just for fun! Completely separate from real match stats & records.
        </p>

        {phase === 'setup' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-bold uppercase text-sky-400">Team A</label>
                <input
                  value={teamAName}
                  onChange={(e) => setTeamAName(e.target.value)}
                  className="w-full mt-1 rounded-xl bg-zinc-900 border border-zinc-700 px-3 py-2 text-xs font-bold text-white"
                />
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase text-rose-400">Team B</label>
                <input
                  value={teamBName}
                  onChange={(e) => setTeamBName(e.target.value)}
                  className="w-full mt-1 rounded-xl bg-zinc-900 border border-zinc-700 px-3 py-2 text-xs font-bold text-white"
                />
              </div>
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase text-zinc-400">
                Starting Purse per Team (₹ Cr)
              </label>
              <input
                type="number"
                min={20}
                max={1000}
                value={purseStart}
                onChange={(e) => setPurseStart(Math.max(20, Number(e.target.value) || 100))}
                className="w-full mt-1 rounded-xl bg-zinc-900 border border-zinc-700 px-3 py-2 text-sm font-black text-amber-400"
              />
            </div>
            <button
              type="button"
              disabled={players.length < 2}
              onClick={startAuction}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-300 text-zinc-950 font-black text-sm disabled:opacity-40"
            >
              🔨 Start Auction ({players.length} Players)
            </button>
          </div>
        )}

        {phase === 'live' && currentPlayer && (
          <div className="space-y-3">
            {flash && (
              <div className="rounded-xl bg-emerald-500/20 border border-emerald-400/40 px-3 py-2 text-xs font-black text-emerald-300 text-center">
                {flash}
              </div>
            )}

            {/* Purse Strip */}
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="rounded-xl bg-sky-500/10 border border-sky-400/30 p-2">
                <div className="text-[10px] font-bold text-sky-400 truncate">{teamAName}</div>
                <div className="text-sm font-black text-white tabular-nums">₹{purseA} Cr</div>
              </div>
              <div className="rounded-xl bg-rose-500/10 border border-rose-400/30 p-2">
                <div className="text-[10px] font-bold text-rose-400 truncate">{teamBName}</div>
                <div className="text-sm font-black text-white tabular-nums">₹{purseB} Cr</div>
              </div>
            </div>

            {/* Player Spotlight */}
            <div className="rounded-2xl bg-zinc-900/90 border border-amber-400/40 p-4 text-center space-y-2">
              <div className="text-[10px] font-bold uppercase text-zinc-400">
                Lot {currentIdx + 1} of {queue.length}
              </div>
              <img
                src={currentPlayer.photoUrl || '/logo.jpeg'}
                alt={currentPlayer.name}
                className="w-20 h-20 rounded-full object-cover mx-auto ring-2 ring-amber-400"
              />
              <h3 className="royal-title text-2xl font-black text-white">{currentPlayer.name}</h3>
              <p className="text-[11px] font-bold uppercase text-amber-400">
                {currentPlayer.role} • {playerOvrs.get(currentPlayer.id) ?? 60} OVR
              </p>
              <div className="pt-1">
                <span className="text-[10px] uppercase text-zinc-400 block">Current Bid</span>
                <span className="text-3xl font-black text-amber-300 tabular-nums">
                  ₹{leadingTeam ? currentBid : 0} Cr
                </span>
                {leadingTeam && (
                  <span className="block text-[11px] font-bold text-emerald-400 mt-0.5">
                    Leading: {leadingTeam === 'A' ? teamAName : teamBName}
                  </span>
                )}
              </div>
            </div>

            {/* Bid Buttons */}
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => placeBid('A', 5)}
                  className="w-full py-2.5 rounded-xl bg-sky-500/20 border border-sky-400/40 text-sky-300 font-black text-xs"
                >
                  {teamAName} +5 Cr
                </button>
                <button
                  type="button"
                  onClick={() => placeBid('A', 10)}
                  className="w-full py-1.5 rounded-xl bg-zinc-900 border border-zinc-700 text-sky-300 font-bold text-[11px]"
                >
                  +10 Cr
                </button>
              </div>
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => placeBid('B', 5)}
                  className="w-full py-2.5 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-300 font-black text-xs"
                >
                  {teamBName} +5 Cr
                </button>
                <button
                  type="button"
                  onClick={() => placeBid('B', 10)}
                  className="w-full py-1.5 rounded-xl bg-zinc-900 border border-zinc-700 text-rose-300 font-bold text-[11px]"
                >
                  +10 Cr
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!leadingTeam}
                onClick={handleSold}
                className="py-3 rounded-xl bg-amber-400 text-zinc-950 font-black text-xs disabled:opacity-35"
              >
                🔨 SOLD!
              </button>
              <button
                type="button"
                onClick={handleUnsold}
                className="py-3 rounded-xl bg-zinc-800 border border-zinc-700 text-zinc-300 font-bold text-xs"
              >
                Unsold / Skip
              </button>
            </div>
          </div>
        )}

        {phase === 'done' && (
          <div className="space-y-3">
            {flash && (
              <div className="rounded-xl bg-emerald-500/20 border border-emerald-400/40 px-3 py-2 text-xs font-black text-emerald-300 text-center">
                {flash}
              </div>
            )}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-2xl bg-sky-500/10 border border-sky-400/30 p-3 space-y-1">
                <div className="font-black text-sky-400">{teamAName}</div>
                <div className="text-[10px] text-zinc-400">₹{purseA} Cr left</div>
                {teamASquad.map((e) => (
                  <div key={e.player.id} className="text-white font-semibold">
                    {e.player.name} <span className="text-amber-300">₹{e.price}</span>
                  </div>
                ))}
              </div>
              <div className="rounded-2xl bg-rose-500/10 border border-rose-400/30 p-3 space-y-1">
                <div className="font-black text-rose-400">{teamBName}</div>
                <div className="text-[10px] text-zinc-400">₹{purseB} Cr left</div>
                {teamBSquad.map((e) => (
                  <div key={e.player.id} className="text-white font-semibold">
                    {e.player.name} <span className="text-amber-300">₹{e.price}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={startAuction}
                className="py-3 rounded-xl bg-zinc-800 border border-zinc-700 text-zinc-200 font-bold text-xs flex items-center justify-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Auction Again
              </button>
              <button
                type="button"
                onClick={handleShareResults}
                className="py-3 rounded-xl bg-amber-400 text-zinc-950 font-black text-xs flex items-center justify-center gap-1"
              >
                <Share2 className="w-3.5 h-3.5" />
                Share Teams
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

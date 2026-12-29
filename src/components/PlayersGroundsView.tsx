import { useState } from 'react';
import {
  BadgeCheck,
  CheckCircle2,
  CreditCard,
  Eye,
  EyeOff,
  Gavel,
  Lock,
  LogIn,
  MapPin,
  Pencil,
  Plus,
  Scale,
  Trash2,
  Users,
} from 'lucide-react';
import type { AppDatabase, Ground, Player, PlayerRole } from '../types';
import { generateId } from '../engine/defaults';
import { getOrCreateDeviceId } from '../storage/db';
import { hashPin } from '../utils/hash';
import { canEditOrDeletePlayer, type AuthProfile } from '../storage/firebaseAuth';
import { PlayerCardModal } from './PlayerCardModal';
import { EditPlayerModal } from './EditPlayerModal';
import { PinLockModal } from './PinLockModal';
import { AuctionModal } from './AuctionModal';

interface PlayersGroundsViewProps {
  db: AppDatabase;
  authUser: AuthProfile | null;
  onSignInGoogle: () => Promise<{ user: AuthProfile | null; error?: string }>;
  onAddPlayer: (player: Player) => void;
  onUpdatePlayer: (player: Player) => void;
  onDeletePlayer: (id: string) => void;
  onAddGround: (ground: Ground) => void;
  onDeleteGround: (id: string) => void;
  onOpenRules: () => void;
}

export function PlayersGroundsView({
  db,
  authUser,
  onSignInGoogle,
  onAddPlayer,
  onUpdatePlayer,
  onDeletePlayer,
  onAddGround,
  onDeleteGround,
  onOpenRules,
}: PlayersGroundsViewProps) {
  const [tab, setTab] = useState<'players' | 'grounds'>('players');
  const [cardPlayer, setCardPlayer] = useState<Player | null>(null);
  const [editingPlayer, setEditingPlayer] = useState<Player | null>(null);
  const [showAuction, setShowAuction] = useState(false);
  const [pinGuard, setPinGuard] = useState<{
    player: Player;
    action: 'edit' | 'delete';
  } | null>(null);
  const [guardNotice, setGuardNotice] = useState('');
  const deviceId = getOrCreateDeviceId();

  // Player form
  const [name, setName] = useState('');
  const [nickname, setNickname] = useState('');
  const [jersey, setJersey] = useState('');
  const [newProfilePin, setNewProfilePin] = useState('');
  const [showNewPin, setShowNewPin] = useState(false);
  const [role, setRole] = useState<PlayerRole>('all-rounder');

  const requestPlayerAction = (player: Player, action: 'edit' | 'delete') => {
    setGuardNotice('');
    const check = canEditOrDeletePlayer(player, authUser, action, deviceId);
    if (check.allowed) {
      if (action === 'edit') setEditingPlayer(player);
      else onDeletePlayer(player.id);
      return;
    }
    if (check.needsPin) {
      setPinGuard({ player, action });
      return;
    }
    setGuardNotice(check.reason || 'You do not have permission to change this profile.');
  };

  // Ground form
  const [gName, setGName] = useState('');
  const [gNotes, setGNotes] = useState('');
  const [pitchType, setPitchType] = useState<Ground['pitchType']>('mud');

  const handleAddPlayer = async () => {
    if (!name.trim()) return;
    const cleanPin = newProfilePin.replace(/\D/g, '').slice(0, 4);
    const hashedPin = cleanPin.length === 4 ? await hashPin(cleanPin) : undefined;
    onAddPlayer({
      id: generateId('pl'),
      name: name.trim(),
      nickname: nickname.trim() || undefined,
      jerseyNumber: jersey ? Number(jersey) : undefined,
      role,
      profilePin: hashedPin,
      ownerUid: authUser?.uid,
      createdByClientId: deviceId,
      createdAt: new Date().toISOString(),
    });
    setName('');
    setNickname('');
    setJersey('');
    setNewProfilePin('');
    setShowNewPin(false);
    setGuardNotice(
      hashedPin
        ? `✓ ${name.trim()} added with encrypted 4-digit PIN!`
        : `✓ ${name.trim()} added to Team Elite squad!`
    );
  };

  const handleAddGround = () => {
    if (!gName.trim()) return;
    onAddGround({
      id: generateId('gr'),
      name: gName.trim(),
      location: db.clubCity,
      notes: gNotes.trim() || undefined,
      pitchType,
      createdAt: new Date().toISOString(),
    });
    setGName('');
    setGNotes('');
  };

  return (
    <div className="space-y-4 pb-24">
      <div className="flex items-center justify-between pt-2">
        <div>
          <h1 className="text-xl font-black text-white flex items-center gap-2">
            <Users className="w-5 h-5 text-amber-400" />
            Squad & Grounds
          </h1>
          <p className="text-xs text-zinc-400">Manage your players, grounds & custom rules.</p>
        </div>
        <div className="flex items-center gap-1.5">
          {db.players.length >= 2 && (
            <button
              type="button"
              onClick={() => setShowAuction(true)}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-amber-400/15 border border-amber-400/40 text-amber-400 text-xs font-black"
            >
              <Gavel className="w-3.5 h-3.5" />
              Auction
            </button>
          )}
          <button
            type="button"
            onClick={onOpenRules}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-900 border border-amber-400/40 text-amber-400 text-xs font-bold"
          >
            <Scale className="w-3.5 h-3.5" />
            Rules
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-zinc-900 border border-zinc-800">
        <button
          type="button"
          onClick={() => setTab('players')}
          className={`py-2 rounded-xl text-xs font-bold ${
            tab === 'players' ? 'bg-amber-400 text-zinc-950' : 'text-zinc-400'
          }`}
        >
          Players ({db.players.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('grounds')}
          className={`py-2 rounded-xl text-xs font-bold ${
            tab === 'grounds' ? 'bg-amber-400 text-zinc-950' : 'text-zinc-400'
          }`}
        >
          Grounds ({db.grounds.length})
        </button>
      </div>

      {tab === 'players' ? (
        <div className="space-y-3">
          {!authUser && (
            <button
              type="button"
              onClick={() => void onSignInGoogle()}
              className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-zinc-900 border border-amber-400/35 text-xs font-bold text-white hover:border-amber-400 transition"
            >
              <span className="flex items-center gap-2">
                <LogIn className="w-4 h-4 text-amber-400" />
                Sign in with Google to lock your profile
              </span>
              <span className="text-[10px] font-black uppercase text-amber-400">Free</span>
            </button>
          )}

          <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
              Add Squad Player
            </h3>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void handleAddPlayer()}
              placeholder="Player Name (e.g. Sunny)"
              className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="Nickname"
                className="col-span-2 rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-white"
              />
              <input
                value={jersey}
                onChange={(e) => setJersey(e.target.value)}
                type="number"
                placeholder="#No"
                className="rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-white"
              />
            </div>
            <div className="flex gap-1.5">
              {(['all-rounder', 'batter', 'bowler', 'keeper'] as PlayerRole[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRole(r)}
                  className={`flex-1 py-1.5 rounded-lg text-[10px] font-bold uppercase border ${
                    role === r
                      ? 'bg-amber-400 text-zinc-950 border-amber-400'
                      : 'bg-zinc-950 text-zinc-400 border-zinc-800'
                  }`}
                >
                  {r === 'all-rounder' ? 'AR' : r}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5 rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-1.5 focus-within:border-amber-400">
              <input
                type={showNewPin ? 'text' : 'password'}
                inputMode="numeric"
                maxLength={4}
                value={newProfilePin}
                onChange={(e) => setNewProfilePin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="Optional 4-digit personal PIN"
                className="flex-1 bg-transparent text-xs text-white tracking-wider focus:outline-none py-0.5"
              />
              <button
                type="button"
                onClick={() => setShowNewPin((s) => !s)}
                aria-label={showNewPin ? 'Hide PIN' : 'Show PIN'}
                className="p-1 text-zinc-400 hover:text-amber-400"
              >
                {showNewPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {newProfilePin.length === 4 && (
              <p className="text-[10px] font-bold text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                4-digit PIN ready — will be encrypted on save!
              </p>
            )}
            <button
              type="button"
              onClick={() => void handleAddPlayer()}
              className="w-full py-2.5 rounded-xl bg-amber-400 text-zinc-950 font-black text-xs flex items-center justify-center gap-1"
            >
              <Plus className="w-4 h-4" />
              Add Player
            </button>
          </div>

          {guardNotice && (
            <div className="rounded-xl bg-amber-400/15 border border-amber-400/40 px-3 py-2 text-xs font-semibold text-amber-300">
              {guardNotice}
            </div>
          )}

          <div className="space-y-2">
            {db.players.map((p) => (
              <div
                key={p.id}
                className="rounded-2xl bg-zinc-900 border border-zinc-800 p-3 flex items-center justify-between"
              >
                <div className="flex items-center gap-3">
                  {p.photoUrl ? (
                    <img
                      src={p.photoUrl}
                      alt={p.name}
                      className="w-10 h-10 rounded-full object-cover ring-2 ring-amber-400/70 shrink-0"
                    />
                  ) : (
                    <span className="w-10 h-10 rounded-xl bg-zinc-950 border border-amber-400/30 flex items-center justify-center text-sm font-black text-amber-400 shrink-0">
                      {p.jerseyNumber ?? p.name.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <div>
                    <div className="text-sm font-bold text-white flex items-center gap-1.5">
                      <span>{p.name}</span>
                      {p.ownerUid && (
                        <span title="Verified Google-Owned Profile" className="text-sky-400">
                          <BadgeCheck className="w-3.5 h-3.5" />
                        </span>
                      )}
                      {p.profilePin && (
                        <span title="PIN Protected" className="text-emerald-400">
                          <Lock className="w-3 h-3" />
                        </span>
                      )}
                      {p.nickname ? (
                        <span className="text-xs font-medium text-zinc-400">
                          "{p.nickname}"
                        </span>
                      ) : null}
                    </div>
                    <div className="text-[10px] uppercase font-bold text-zinc-500">
                      {p.role}
                      {p.isGuest ? ' • Guest' : ''}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => requestPlayerAction(p, 'edit')}
                    title="Edit player profile & photo"
                    className="p-2 rounded-lg text-zinc-300 hover:text-amber-400"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setCardPlayer(p)}
                    title="View Royal Player Card"
                    className="p-2 rounded-lg text-amber-400 hover:bg-amber-400/10"
                  >
                    <CreditCard className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => requestPlayerAction(p, 'delete')}
                    title="Delete player"
                    className="p-2 rounded-lg text-zinc-500 hover:text-red-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
              Add Ground
            </h3>
            <input
              value={gName}
              onChange={(e) => setGName(e.target.value)}
              placeholder="Ground Name (e.g. School Ground)"
              className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
            />
            <input
              value={gNotes}
              onChange={(e) => setGNotes(e.target.value)}
              placeholder="Boundary / pitch notes (optional)"
              className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-white"
            />
            <div className="flex flex-wrap gap-1.5">
              {(['mud', 'concrete', 'matting', 'terrace', 'turf'] as const).map((pt) => (
                <button
                  key={pt}
                  type="button"
                  onClick={() => setPitchType(pt)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase border ${
                    pitchType === pt
                      ? 'bg-amber-400 text-zinc-950 border-amber-400'
                      : 'bg-zinc-950 text-zinc-400 border-zinc-800'
                  }`}
                >
                  {pt}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleAddGround}
              className="w-full py-2.5 rounded-xl bg-amber-400 text-zinc-950 font-black text-xs flex items-center justify-center gap-1"
            >
              <Plus className="w-4 h-4" />
              Save Ground
            </button>
          </div>

          <div className="space-y-2">
            {db.grounds.map((g) => (
              <div
                key={g.id}
                className="rounded-2xl bg-zinc-900 border border-zinc-800 p-3.5 flex items-center justify-between gap-2"
              >
                <div>
                  <div className="text-sm font-bold text-white flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-amber-400" />
                    {g.name}
                  </div>
                  <div className="text-[11px] text-zinc-400 mt-0.5">
                    {g.pitchType ? `${g.pitchType.toUpperCase()} • ` : ''}
                    {g.notes || g.location || 'Local venue'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteGround(g.id)}
                  className="p-2 rounded-lg text-zinc-500 hover:text-red-400"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {cardPlayer && (
        <PlayerCardModal
          player={db.players.find((p) => p.id === cardPlayer.id) || cardPlayer}
          matches={db.matches}
          onClose={() => setCardPlayer(null)}
          onRequestEdit={() => {
            const p = db.players.find((x) => x.id === cardPlayer.id) || cardPlayer;
            requestPlayerAction(p, 'edit');
          }}
        />
      )}

      {editingPlayer && (
        <EditPlayerModal
          player={editingPlayer}
          onSave={(updated) => {
            onUpdatePlayer({
              ...updated,
              // Claim unowned legacy profiles automatically when edited while signed in with Google
              ownerUid: updated.ownerUid || (!authUser?.isAdmin ? authUser?.uid : undefined),
            });
          }}
          onClose={() => setEditingPlayer(null)}
        />
      )}

      {showAuction && (
        <AuctionModal
          players={db.players}
          matches={db.matches}
          onClose={() => setShowAuction(false)}
        />
      )}

      {pinGuard && (
        <PinLockModal
          expectedPin={pinGuard.player.profilePin || db.scorerPin || ''}
          secondaryPin={db.scorerPin}
          title={pinGuard.action === 'delete' ? 'Delete Protected Profile' : 'Profile Owner PIN'}
          subtitle={`Enter ${pinGuard.player.name}'s 4-digit PIN (or Admin PIN) to ${pinGuard.action} this profile.`}
          onUnlock={() => {
            const target = pinGuard;
            setPinGuard(null);
            if (target.action === 'edit') setEditingPlayer(target.player);
            else onDeletePlayer(target.player.id);
          }}
          onCancel={() => setPinGuard(null)}
        />
      )}
    </div>
  );
}

import { useState } from 'react';
import { Camera, CheckCircle2, Eye, EyeOff, Lock, Trash2, X } from 'lucide-react';
import type { Player, PlayerRole } from '../types';
import { compressAvatarFile } from '../utils/image';
import { hashPin, isHashedPin } from '../utils/hash';

interface EditPlayerModalProps {
  player: Player;
  onSave: (updated: Player) => void;
  onClose: () => void;
}

export function EditPlayerModal({ player, onSave, onClose }: EditPlayerModalProps) {
  const [name, setName] = useState(player.name);
  const [nickname, setNickname] = useState(player.nickname || '');
  const [jersey, setJersey] = useState(
    player.jerseyNumber !== undefined ? String(player.jerseyNumber) : ''
  );
  const [role, setRole] = useState<PlayerRole>(player.role);
  const [photoUrl, setPhotoUrl] = useState<string | undefined>(player.photoUrl);
  const [profilePin, setProfilePin] = useState(
    player.profilePin && !isHashedPin(player.profilePin) ? player.profilePin : ''
  );
  const [error, setError] = useState('');
  const [uploading, setUploading] = useState(false);
  const [showPin, setShowPin] = useState(false);
  const [pinSavedMsg, setPinSavedMsg] = useState('');

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const compressed = await compressAvatarFile(file, 220);
      setPhotoUrl(compressed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process photo.');
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async () => {
    const cleanName = name.trim();
    if (!cleanName) {
      setError('Player name cannot be empty.');
      return;
    }
    const cleanPin = profilePin.replace(/\D/g, '').slice(0, 4);
    if (cleanPin.length > 0 && cleanPin.length < 4) {
      setError('Personal PIN must be exactly 4 digits (or leave blank).');
      return;
    }
    const nextHashedPin =
      cleanPin.length === 4
        ? await hashPin(cleanPin)
        : isHashedPin(player.profilePin)
        ? player.profilePin
        : undefined;
    onSave({
      ...player,
      name: cleanName,
      nickname: nickname.trim() || undefined,
      jerseyNumber: jersey.trim() ? Number(jersey) : undefined,
      role,
      photoUrl,
      profilePin: nextHashedPin,
      updatedAt: new Date().toISOString(),
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[60] bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-zinc-950 border border-amber-400/40 p-5 space-y-4 safe-bottom shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="royal-title text-lg font-black text-amber-400">Edit Player Profile</h2>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-zinc-400">
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="rounded-xl bg-red-500/15 border border-red-500/30 px-3 py-2 text-xs font-semibold text-red-300">
            {error}
          </div>
        )}

        {/* Photo Upload */}
        <div className="flex items-center gap-4">
          <div className="relative shrink-0">
            <img
              src={photoUrl || '/logo.jpeg'}
              alt={name}
              className="w-20 h-20 rounded-full object-cover ring-2 ring-amber-400 shadow-lg"
            />
            {photoUrl && (
              <button
                type="button"
                onClick={() => setPhotoUrl(undefined)}
                title="Remove photo"
                className="absolute -bottom-1 -right-1 p-1.5 rounded-full bg-red-500 text-white shadow"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            )}
          </div>
          <div className="space-y-1.5">
            <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 text-zinc-950 font-black text-xs cursor-pointer active:scale-95 transition">
              <Camera className="w-4 h-4" />
              {uploading ? 'Processing...' : photoUrl ? 'Change Photo' : 'Upload Photo'}
              <input
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="hidden"
              />
            </label>
            <p className="text-[11px] text-zinc-400">
              Auto-compressed so it syncs live on every phone for ₹0.
            </p>
          </div>
        </div>

        {/* Fields */}
        <div className="space-y-2.5">
          <div>
            <label className="text-[10px] font-bold uppercase text-zinc-400">Name</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full mt-1 rounded-xl bg-zinc-900 border border-zinc-800 px-3 py-2.5 text-sm font-bold text-white focus:outline-none focus:border-amber-400"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div className="col-span-2">
              <label className="text-[10px] font-bold uppercase text-zinc-400">Nickname</label>
              <input
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="e.g. Skipper"
                className="w-full mt-1 rounded-xl bg-zinc-900 border border-zinc-800 px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
              />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase text-zinc-400">Jersey #</label>
              <input
                type="number"
                value={jersey}
                onChange={(e) => setJersey(e.target.value)}
                placeholder="7"
                className="w-full mt-1 rounded-xl bg-zinc-900 border border-zinc-800 px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
              />
            </div>
          </div>
          <div>
            <label className="text-[10px] font-bold uppercase text-zinc-400">Role</label>
            <div className="grid grid-cols-4 gap-1.5 mt-1">
              {(['all-rounder', 'batter', 'bowler', 'keeper'] as PlayerRole[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRole(r)}
                  className={`py-2 rounded-xl text-[10px] font-bold uppercase border ${
                    role === r
                      ? 'bg-amber-400 text-zinc-950 border-amber-400'
                      : 'bg-zinc-900 text-zinc-400 border-zinc-800'
                  }`}
                >
                  {r === 'all-rounder' ? 'AR' : r}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl bg-zinc-900 border border-emerald-500/25 p-3 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-[10px] font-black uppercase text-emerald-400 flex items-center gap-1">
                <Lock className="w-3 h-3" />
                Personal 4-Digit Profile PIN
              </label>
              {player.profilePin && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[9px] font-black uppercase">
                  <CheckCircle2 className="w-3 h-3" />
                  PIN Set
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 rounded-lg bg-zinc-950 border border-zinc-800 px-3 py-1.5 focus-within:border-emerald-400">
              <input
                type={showPin ? 'text' : 'password'}
                inputMode="numeric"
                maxLength={4}
                value={profilePin}
                onChange={(e) => {
                  const val = e.target.value.replace(/\D/g, '').slice(0, 4);
                  setProfilePin(val);
                  setPinSavedMsg(val.length === 4 ? '4 digits ready — tap Save below!' : '');
                }}
                placeholder={player.profilePin ? 'Enter new 4-digit PIN to change' : 'Set 4-digit PIN to protect profile'}
                className="flex-1 bg-transparent text-xs text-white tracking-widest focus:outline-none py-0.5"
              />
              <button
                type="button"
                onClick={() => setShowPin((s) => !s)}
                aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
                className="p-1 text-zinc-400 hover:text-amber-400"
              >
                {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {pinSavedMsg && (
              <p className="text-[10px] font-bold text-emerald-400 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                {pinSavedMsg}
              </p>
            )}
            <p className="text-[10px] text-zinc-400">
              Stored encrypted (SHA-256). Only someone with this PIN (or Club Admin) can edit or delete your profile.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleSave()}
          className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-400 to-yellow-300 text-zinc-950 font-black text-sm shadow-lg active:scale-[0.98] transition"
        >
          Save Profile Changes
        </button>
      </div>
    </div>
  );
}

import { useState } from 'react';
import {
  Check,
  IndianRupee,
  Megaphone,
  Pin,
  Plus,
  Share2,
  Trash2,
} from 'lucide-react';
import type { Announcement, AnnouncementCategory, Player, PollVote } from '../types';
import { generateId } from '../engine/defaults';
import { formatAnnouncementShareText, shareToWhatsApp } from '../utils/share';

interface AnnouncementsViewProps {
  announcements: Announcement[];
  players: Player[];
  onAddAnnouncement: (ann: Announcement) => void;
  onUpdateAnnouncement: (ann: Announcement) => void;
  onDeleteAnnouncement: (id: string) => void;
  onStartMatchWithPlayers?: (playerIds: string[]) => void;
}

export function AnnouncementsView({
  announcements,
  players,
  onAddAnnouncement,
  onUpdateAnnouncement,
  onDeleteAnnouncement,
  onStartMatchWithPlayers,
}: AnnouncementsViewProps) {
  const [showForm, setShowForm] = useState(false);
  const [category, setCategory] = useState<AnnouncementCategory>('match');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [opponent, setOpponent] = useState('');
  const [dateText, setDateText] = useState('');
  const [timeText, setTimeText] = useState('');
  const [groundName, setGroundName] = useState('');
  const [amount, setAmount] = useState('100');

  const handleCreate = () => {
    if (!title.trim()) return;
    const ann: Announcement = {
      id: generateId('ann'),
      title: title.trim(),
      body: body.trim() || 'Check details and reply in the Team Elite group!',
      category,
      pinned: true,
      createdAt: new Date().toISOString(),
      ...(category === 'match'
        ? {
            matchMeta: {
              opponent: opponent.trim() || undefined,
              dateText: dateText.trim() || undefined,
              timeText: timeText.trim() || undefined,
              groundName: groundName.trim() || undefined,
            },
          }
        : {}),
      ...(category === 'collection'
        ? {
            collectionMeta: {
              amountPerPlayer: Math.max(0, Number(amount) || 0),
              payments: {},
            },
          }
        : {}),
      ...(category === 'poll'
        ? {
            pollMeta: {
              dateText: dateText.trim() || undefined,
              timeText: timeText.trim() || undefined,
              groundName: groundName.trim() || undefined,
              votes: {},
            },
          }
        : {}),
    };
    onAddAnnouncement(ann);
    setTitle('');
    setBody('');
    setOpponent('');
    setDateText('');
    setTimeText('');
    setGroundName('');
    setShowForm(false);
  };

  const togglePaid = (ann: Announcement, playerId: string) => {
    if (!ann.collectionMeta) return;
    const nextPayments = {
      ...ann.collectionMeta.payments,
      [playerId]: !ann.collectionMeta.payments[playerId],
    };
    onUpdateAnnouncement({
      ...ann,
      collectionMeta: { ...ann.collectionMeta, payments: nextPayments },
    });
  };

  const cycleVote = (ann: Announcement, playerId: string) => {
    if (!ann.pollMeta) return;
    const cur = ann.pollMeta.votes[playerId];
    const next: PollVote | undefined =
      !cur ? 'in' : cur === 'in' ? 'maybe' : cur === 'maybe' ? 'out' : undefined;
    const votes = { ...ann.pollMeta.votes };
    if (next) votes[playerId] = next;
    else delete votes[playerId];
    onUpdateAnnouncement({
      ...ann,
      pollMeta: { ...ann.pollMeta, votes },
    });
  };

  const togglePin = (ann: Announcement) => {
    onUpdateAnnouncement({ ...ann, pinned: !ann.pinned });
  };

  return (
    <div className="space-y-4 pb-24">
      <div className="flex items-center justify-between pt-2">
        <div>
          <h1 className="text-xl font-black text-white flex items-center gap-2">
            <Megaphone className="w-5 h-5 text-amber-400" />
            Notice Board
          </h1>
          <p className="text-xs text-zinc-400">
            Area matches, polls, ball/jersey collections & updates.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((s) => !s)}
          className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-amber-400 text-zinc-950 font-black text-xs"
        >
          <Plus className="w-4 h-4" />
          New
        </button>
      </div>

      {/* Gully Wallet Summary */}
      {(() => {
        const collections = announcements.filter((a) => a.category === 'collection' && a.collectionMeta);
        if (collections.length === 0) return null;
        let totalCollected = 0;
        let totalExpected = 0;
        for (const c of collections) {
          const paid = players.filter((p) => c.collectionMeta?.payments[p.id]).length;
          totalCollected += paid * (c.collectionMeta?.amountPerPlayer || 0);
          totalExpected += players.length * (c.collectionMeta?.amountPerPlayer || 0);
        }
        const pending = Math.max(0, totalExpected - totalCollected);
        return (
          <div className="crystal-card rounded-2xl bg-zinc-900 border border-amber-400/30 p-3.5 grid grid-cols-3 gap-2 text-center">
            <div>
              <div className="text-[10px] font-bold uppercase text-zinc-400">Collected</div>
              <div className="text-base font-black text-emerald-400 tabular-nums">₹{totalCollected}</div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-zinc-400">Pending</div>
              <div className="text-base font-black text-amber-400 tabular-nums">₹{pending}</div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-zinc-400">Active</div>
              <div className="text-base font-black text-white tabular-nums">{collections.length}</div>
            </div>
          </div>
        );
      })()}

      {showForm && (
        <div className="rounded-2xl bg-zinc-900 border border-amber-400/40 p-4 space-y-3">
          <div className="grid grid-cols-4 gap-1">
            {([
              { id: 'match' as const, label: 'Match' },
              { id: 'poll' as const, label: 'Poll' },
              { id: 'collection' as const, label: 'Collect' },
              { id: 'general' as const, label: 'General' },
            ]).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={`py-2 rounded-xl text-xs font-bold border ${
                  category === c.id
                    ? 'bg-amber-400 text-zinc-950 border-amber-400'
                    : 'bg-zinc-950 text-zinc-400 border-zinc-800'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              category === 'collection'
                ? 'e.g. New Tennis Ball Collection'
                : category === 'match'
                ? 'e.g. Match vs Neighbor Area XI'
                : 'Notice headline'
            }
            className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2.5 text-sm text-white"
          />

          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={2}
            placeholder="Message details..."
            className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-white"
          />

          {(category === 'match' || category === 'poll') && (
            <div className="grid grid-cols-2 gap-2">
              {category === 'match' && (
                <input
                  value={opponent}
                  onChange={(e) => setOpponent(e.target.value)}
                  placeholder="Opponent team"
                  className="rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-white"
                />
              )}
              <input
                value={groundName}
                onChange={(e) => setGroundName(e.target.value)}
                placeholder="Ground"
                className="rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-white"
              />
              <input
                value={dateText}
                onChange={(e) => setDateText(e.target.value)}
                placeholder="Date (e.g. Sunday)"
                className="rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-white"
              />
              <input
                value={timeText}
                onChange={(e) => setTimeText(e.target.value)}
                placeholder="Time (e.g. 6:30 AM)"
                className="rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-white"
              />
            </div>
          )}

          {category === 'collection' && (
            <div className="flex items-center gap-2 rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2">
              <IndianRupee className="w-4 h-4 text-amber-400" />
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Amount per player"
                className="flex-1 bg-transparent text-sm font-bold text-white focus:outline-none"
              />
              <span className="text-xs text-zinc-500">per player</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleCreate}
            className="w-full py-3 rounded-xl bg-amber-400 text-zinc-950 font-black text-xs"
          >
            Post Announcement
          </button>
        </div>
      )}

      {announcements.length === 0 ? (
        <div className="rounded-2xl bg-zinc-900/60 border border-dashed border-zinc-800 p-6 text-center text-xs text-zinc-400">
          No announcements yet. Tap <strong>+ New</strong> to share match alerts or collect ball/jersey money!
        </div>
      ) : (
        <div className="space-y-3">
          {announcements.map((ann) => {
            const paidIds = ann.collectionMeta
              ? players.filter((p) => ann.collectionMeta!.payments[p.id]).length
              : 0;
            const totalCollected = ann.collectionMeta
              ? paidIds * ann.collectionMeta.amountPerPlayer
              : 0;

            return (
              <div
                key={ann.id}
                className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-amber-400/15 text-amber-400">
                        {ann.category}
                      </span>
                      {ann.pinned && (
                        <span className="text-[10px] font-bold text-emerald-400 flex items-center gap-0.5">
                          <Pin className="w-3 h-3" /> Pinned
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-black text-white mt-1">{ann.title}</h3>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => togglePin(ann)}
                      className={`p-1.5 rounded-lg ${
                        ann.pinned ? 'text-amber-400' : 'text-zinc-500'
                      }`}
                    >
                      <Pin className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        shareToWhatsApp(
                          formatAnnouncementShareText(
                            ann,
                            ann.collectionMeta ? paidIds : undefined,
                            ann.collectionMeta ? players.length : undefined
                          )
                        )
                      }
                      className="p-1.5 rounded-lg text-emerald-400"
                    >
                      <Share2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteAnnouncement(ann.id)}
                      className="p-1.5 rounded-lg text-zinc-500 hover:text-red-400"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <p className="text-xs text-zinc-300 leading-relaxed">{ann.body}</p>

                {ann.category === 'match' && ann.matchMeta && (
                  <div className="grid grid-cols-2 gap-1.5 text-[11px] bg-zinc-950 rounded-xl p-2.5 border border-zinc-800">
                    {ann.matchMeta.opponent && (
                      <span className="text-zinc-300">
                        🆚 <strong>{ann.matchMeta.opponent}</strong>
                      </span>
                    )}
                    {ann.matchMeta.groundName && (
                      <span className="text-zinc-300">📍 {ann.matchMeta.groundName}</span>
                    )}
                    {ann.matchMeta.dateText && (
                      <span className="text-zinc-300">📅 {ann.matchMeta.dateText}</span>
                    )}
                    {ann.matchMeta.timeText && (
                      <span className="text-zinc-300">⏰ {ann.matchMeta.timeText}</span>
                    )}
                  </div>
                )}

                {ann.category === 'poll' && ann.pollMeta && (() => {
                  const inIds = players
                    .filter((p) => ann.pollMeta?.votes[p.id] === 'in')
                    .map((p) => p.id);
                  const maybeCount = players.filter((p) => ann.pollMeta?.votes[p.id] === 'maybe').length;
                  const outCount = players.filter((p) => ann.pollMeta?.votes[p.id] === 'out').length;
                  return (
                    <div className="space-y-2.5 pt-2 border-t border-zinc-800">
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span className="text-emerald-400">IN: {inIds.length}</span>
                        <span className="text-amber-400">MAYBE: {maybeCount}</span>
                        <span className="text-red-400">OUT: {outCount}</span>
                      </div>
                      <p className="text-[10px] text-zinc-500">
                        Tap a player to cycle: IN → MAYBE → OUT
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {players.map((p) => {
                          const v = ann.pollMeta?.votes[p.id];
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => cycleVote(ann, p.id)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                                v === 'in'
                                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                                  : v === 'maybe'
                                  ? 'bg-amber-400/20 text-amber-300 border-amber-400/40'
                                  : v === 'out'
                                  ? 'bg-red-500/20 text-red-300 border-red-500/40'
                                  : 'bg-zinc-950 text-zinc-400 border-zinc-800'
                              }`}
                            >
                              {p.name}
                              {v ? ` • ${v.toUpperCase()}` : ''}
                            </button>
                          );
                        })}
                      </div>
                      {onStartMatchWithPlayers && inIds.length >= 2 && (
                        <button
                          type="button"
                          onClick={() => onStartMatchWithPlayers(inIds)}
                          className="w-full py-2.5 rounded-xl bg-amber-400 text-zinc-950 font-black text-xs"
                        >
                          Start Match with {inIds.length} IN Players →
                        </button>
                      )}
                    </div>
                  );
                })()}

                {ann.category === 'collection' && ann.collectionMeta && (
                  <div className="space-y-2 pt-1 border-t border-zinc-800">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-zinc-400">
                        ₹{ann.collectionMeta.amountPerPlayer} / player
                      </span>
                      <span className="font-black text-emerald-400 tabular-nums">
                        {paidIds}/{players.length} paid (₹{totalCollected})
                      </span>
                    </div>
                    {players.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {players.map((p) => {
                          const paid = Boolean(ann.collectionMeta?.payments[p.id]);
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => togglePaid(ann, p.id)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                                paid
                                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                                  : 'bg-zinc-950 text-zinc-400 border-zinc-800'
                              }`}
                            >
                              {paid && <Check className="w-3 h-3 stroke-[3]" />}
                              {p.name}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

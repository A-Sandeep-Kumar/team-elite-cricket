import {
  Calendar,
  Home,
  PlusCircle,
  Radio,
  Trophy,
  Users,
} from 'lucide-react';

export type AppTab =
  | 'home'
  | 'matches'
  | 'new_match'
  | 'live'
  | 'stats'
  | 'players'
  | 'rules'
  | 'notices';

interface BottomNavProps {
  activeTab: AppTab;
  hasLiveMatch: boolean;
  onSelect: (tab: AppTab) => void;
}

export function BottomNav({ activeTab, hasLiveMatch, onSelect }: BottomNavProps) {
  const items: Array<{ id: AppTab; label: string; icon: typeof Home; highlight?: boolean }> = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'matches', label: 'Matches', icon: Calendar },
    {
      id: hasLiveMatch ? 'live' : 'new_match',
      label: hasLiveMatch ? 'Live' : 'New',
      icon: hasLiveMatch ? Radio : PlusCircle,
      highlight: true,
    },
    { id: 'stats', label: 'Stats', icon: Trophy },
    { id: 'players', label: 'Squad', icon: Users },
  ];

  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 bg-zinc-950/95 backdrop-blur-md border-t border-zinc-800/80 safe-bottom">
      <div className="max-w-lg mx-auto grid grid-cols-5 h-16 px-1">
        {items.map((item) => {
          const Icon = item.icon;
          const isActive =
            activeTab === item.id ||
            (item.id === 'players' && activeTab === 'rules');
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              className={`relative flex flex-col items-center justify-center gap-0.5 transition-colors ${
                item.highlight
                  ? 'text-zinc-950'
                  : isActive
                  ? 'text-amber-400'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {item.highlight ? (
                <span
                  className={`flex items-center justify-center w-11 h-11 rounded-2xl shadow-lg -mt-4 border-2 border-zinc-950 ${
                    hasLiveMatch
                      ? 'bg-emerald-400 text-zinc-950 shadow-emerald-500/20'
                      : 'bg-amber-400 text-zinc-950 shadow-amber-500/20'
                  }`}
                >
                  <Icon className="w-5 h-5 stroke-[2.3]" />
                  {hasLiveMatch && (
                    <span className="absolute -top-3.5 right-3.5 w-2.5 h-2.5 rounded-full bg-red-500 animate-ping" />
                  )}
                </span>
              ) : (
                <Icon className="w-5 h-5" />
              )}
              <span
                className={`text-[10px] font-semibold tracking-wide ${
                  item.highlight
                    ? isActive
                      ? 'text-amber-400 mt-0.5'
                      : 'text-zinc-300 mt-0.5'
                    : ''
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

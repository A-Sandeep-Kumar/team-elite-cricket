import { useState } from 'react';
import { ArrowLeft, Plus, Scale, Trash2 } from 'lucide-react';
import type { CustomRule, RuleCategory } from '../types';
import { generateId } from '../engine/defaults';

interface RulesViewProps {
  rules: CustomRule[];
  onAddRule: (rule: CustomRule) => void;
  onToggleDefault: (ruleId: string) => void;
  onDeleteRule: (ruleId: string) => void;
  onBack: () => void;
}

const CATEGORIES: RuleCategory[] = [
  'batting',
  'bowling',
  'dismissal',
  'extras',
  'boundary',
  'match',
];

export function RulesView({
  rules,
  onAddRule,
  onToggleDefault,
  onDeleteRule,
  onBack,
}: RulesViewProps) {
  const [name, setName] = useState('');
  const [shortTag, setShortTag] = useState('');
  const [category, setCategory] = useState<RuleCategory>('batting');
  const [description, setDescription] = useState('');

  const handleCreate = () => {
    if (!name.trim()) return;
    onAddRule({
      id: generateId('rule'),
      name: name.trim(),
      shortTag: shortTag.trim() || name.trim().slice(0, 12),
      category,
      description: description.trim() || 'Custom Team Elite gully rule.',
      isBuiltIn: false,
      enabledByDefault: true,
      effectKind: 'none',
      createdAt: new Date().toISOString(),
    });
    setName('');
    setShortTag('');
    setDescription('');
  };

  return (
    <div className="space-y-4 pb-24">
      <div className="flex items-center gap-2 pt-2">
        <button
          type="button"
          onClick={onBack}
          className="p-2 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div>
          <h1 className="text-xl font-black text-white flex items-center gap-2">
            <Scale className="w-5 h-5 text-amber-400" />
            Custom Rule Engine
          </h1>
          <p className="text-xs text-zinc-400">
            Create any unique gully rule & apply it to matches!
          </p>
        </div>
      </div>

      {/* Add Rule Form */}
      <div className="rounded-2xl bg-zinc-900 border border-zinc-800 p-4 space-y-2.5">
        <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400">
          Create Custom Rule
        </h3>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Rule name (e.g. Tree Hit = 2 Runs)"
          className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
        />
        <input
          value={shortTag}
          onChange={(e) => setShortTag(e.target.value)}
          placeholder="Short badge tag (e.g. Tree=2)"
          className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-white"
        />
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={2}
          placeholder="Explain how this rule works..."
          className="w-full rounded-xl bg-zinc-950 border border-zinc-800 px-3 py-2 text-xs text-white"
        />
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase border ${
                category === c
                  ? 'bg-amber-400 text-zinc-950 border-amber-400'
                  : 'bg-zinc-950 text-zinc-400 border-zinc-800'
              }`}
            >
              {c}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={handleCreate}
          className="w-full py-2.5 rounded-xl bg-amber-400 text-zinc-950 font-black text-xs flex items-center justify-center gap-1"
        >
          <Plus className="w-4 h-4" />
          Save Rule to Library
        </button>
      </div>

      {/* Rule List */}
      <div className="space-y-2">
        {rules.map((rule) => (
          <div
            key={rule.id}
            className="rounded-2xl bg-zinc-900 border border-zinc-800 p-3.5 space-y-2"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-bold text-white">{rule.name}</span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-400/15 text-amber-400">
                    {rule.shortTag}
                  </span>
                </div>
                <p className="text-xs text-zinc-400 mt-1">{rule.description}</p>
              </div>
              {!rule.isBuiltIn && (
                <button
                  type="button"
                  onClick={() => onDeleteRule(rule.id)}
                  className="p-1.5 text-zinc-500 hover:text-red-400 shrink-0"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
            <div className="flex items-center justify-between pt-1 border-t border-zinc-800/70">
              <span className="text-[10px] uppercase font-bold text-zinc-500">
                {rule.category} {rule.isBuiltIn ? '• Built-in' : '• Custom'}
              </span>
              <button
                type="button"
                onClick={() => onToggleDefault(rule.id)}
                className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase ${
                  rule.enabledByDefault
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'bg-zinc-950 text-zinc-500 border border-zinc-800'
                }`}
              >
                {rule.enabledByDefault ? 'Default ON' : 'Default OFF'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

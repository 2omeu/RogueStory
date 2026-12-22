import { useState } from 'react';
import { Minus, Plus, Swords, X } from 'lucide-react';
import { ATKS, CARD_INFO, cloneDeck, DEFAULT_DECK, MOVES } from '../game/data/cards';
import { CALDEIRA_ENEMIES } from '../game/data/enemies';
import { BASIC_ESSENCE_POOLS } from '../game/data/progression';
import type { BattleDebugConfig, DeckCounts } from '../game/types';

interface DebugBattleModalProps {
  open: boolean;
  onClose: () => void;
  onLaunchBattle: (config: BattleDebugConfig) => void;
  onJumpScene: (scene: 'world' | 'cave') => void;
}

const HP_OPTIONS = [10, 20, 30, 50];

type CardFilter = 'all' | 'basic' | 'fire' | 'earth' | 'water' | 'wind' | 'hybrids';

const FILTER_LABELS: Array<{ id: CardFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'basic', label: 'Starter' },
  { id: 'fire', label: 'Fire' },
  { id: 'earth', label: 'Earth' },
  { id: 'water', label: 'Water' },
  { id: 'wind', label: 'Wind' },
  { id: 'hybrids', label: 'Hybrids' },
];

const STARTER_IDS = new Set(['run', 'jump', 'guard', 'strike', 'shove', 'throw_kunai']);
const HYBRID_RECIPES = new Set(['fe', 'ef', 'fw', 'fa', 'ew', 'wa']);

function cardMatchesFilter(id: string, filter: CardFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'basic') return STARTER_IDS.has(id);
  const info = CARD_INFO[id];
  if (filter === 'hybrids') return Boolean(info && HYBRID_RECIPES.has(info.recipe));

  const poolMatch = BASIC_ESSENCE_POOLS[filter].some((c) => c.cardId === id);
  if (poolMatch) return true;

  if (!info) return false;
  if (filter === 'fire') return info.recipe.includes('f');
  if (filter === 'earth') return info.recipe.includes('e');
  if (filter === 'water') return info.recipe.includes('w');
  if (filter === 'wind') return info.recipe.includes('a');
  return false;
}

function buildAllCardsDeck(): DeckCounts {
  const mv: Record<string, number> = {};
  const at: Record<string, number> = {};
  Object.keys(MOVES).forEach((k) => {
    if (k !== 'walk') mv[k] = 1;
  });
  Object.keys(ATKS).forEach((k) => {
    at[k] = 1;
  });
  return { mv, at };
}

function buildBasicDeck(): DeckCounts {
  return cloneDeck(DEFAULT_DECK);
}

export function DebugBattleModal({ open, onClose, onLaunchBattle, onJumpScene }: DebugBattleModalProps) {
  const [foes, setFoes] = useState<Record<string, number>>({ guardian: 1 });
  const [hp, setHp] = useState(20);
  const [deck, setDeck] = useState<DeckCounts>(() => cloneDeck(DEFAULT_DECK));
  const [filter, setFilter] = useState<CardFilter>('all');

  if (!open) return null;

  const totalFoes = Object.values(foes).reduce((s, n) => s + n, 0);
  const foeList = Object.values(CALDEIRA_ENEMIES).filter((e) => !e.isMinion);

  const adjustFoe = (key: string, delta: number) => {
    setFoes((prev) => {
      const cur = prev[key] ?? 0;
      const next = Math.max(0, cur + delta);
      if (delta > 0 && totalFoes >= 5) return prev;
      return { ...prev, [key]: next };
    });
  };

  const adjustCard = (type: 'mv' | 'at', key: string, delta: number) => {
    setDeck((prev) => {
      const cur = prev[type][key] ?? 0;
      const next = Math.max(0, Math.min(5, cur + delta));
      const updated = { ...prev[type], [key]: next };
      if (next === 0) delete updated[key];
      return { ...prev, [type]: updated };
    });
  };

  const visibleMoves = Object.keys(MOVES).filter((k) => k !== 'walk' && cardMatchesFilter(k, filter));
  const visibleAtks = Object.keys(ATKS).filter((k) => cardMatchesFilter(k, filter));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-amber-200/20 bg-[#1a1512] shadow-2xl">
        <div className="flex items-center justify-between border-b border-amber-200/10 px-5 py-3.5">
          <div>
            <h2 className="font-display text-lg text-amber-50">Combat &amp; Scene Test</h2>
            <p className="text-xs text-stone-400">Configure up to 5 foes, starting HP, and deck composition</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close test modal"
            className="cursor-pointer rounded-md p-1.5 text-stone-400 hover:bg-stone-800 hover:text-stone-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 overflow-y-auto p-5 text-xs">
          {/* Quick scene jump */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-stone-400">Jump to:</span>
            <button
              type="button"
              onClick={() => {
                onJumpScene('world');
                onClose();
              }}
              className="cursor-pointer rounded border border-stone-700 bg-[#221c18] px-3 py-1.5 text-stone-200 hover:border-amber-300/50"
            >
              Continent Map
            </button>
            <button
              type="button"
              onClick={() => {
                onJumpScene('cave');
                onClose();
              }}
              className="cursor-pointer rounded border border-stone-700 bg-[#221c18] px-3 py-1.5 text-stone-200 hover:border-amber-300/50"
            >
              Active Site
            </button>
          </div>

          {/* Foes */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="font-medium text-stone-300">Echoes ({totalFoes}/5)</span>
              <button
                type="button"
                onClick={() => setFoes({ guardian: 1 })}
                className="cursor-pointer text-stone-400 hover:text-amber-200"
              >
                Reset
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {foeList.map((f) => {
                const count = foes[f.key] ?? 0;
                return (
                  <div
                    key={f.key}
                    className="flex items-center justify-between rounded-lg border border-stone-700/60 bg-[#211b17] px-3 py-2"
                  >
                    <div>
                      <div className="font-medium text-stone-100">
                        {f.n}
                        {f.isBoss ? ' (Boss)' : ''}
                      </div>
                      <div className="font-mono-num text-[10px] text-stone-400">
                        HP {f.hp} {f.armor ? `· Arm ${f.armor}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => adjustFoe(f.key, -1)}
                        className="flex h-6 w-6 cursor-pointer items-center justify-center rounded border border-stone-600 text-stone-300 hover:border-amber-300"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-4 text-center font-mono-num text-amber-200">{count}</span>
                      <button
                        type="button"
                        disabled={totalFoes >= 5}
                        onClick={() => adjustFoe(f.key, 1)}
                        className="flex h-6 w-6 cursor-pointer items-center justify-center rounded border border-stone-600 text-stone-300 hover:border-amber-300 disabled:opacity-35"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* HP & Deck presets */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="mb-1.5 font-medium text-stone-300">Starting HP</div>
              <div className="flex gap-1.5">
                {HP_OPTIONS.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setHp(v)}
                    className={`cursor-pointer rounded border px-3 py-1 font-mono-num ${
                      hp === v
                        ? 'border-amber-300 bg-[#3a2818] text-amber-100'
                        : 'border-stone-700 bg-[#221c18] text-stone-300'
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 font-medium text-stone-300">Deck Preset</div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setDeck(buildBasicDeck())}
                  className="cursor-pointer rounded border border-stone-700 bg-[#221c18] px-3 py-1 text-stone-200 hover:border-amber-300/50"
                >
                  Basic
                </button>
                <button
                  type="button"
                  onClick={() => setDeck(buildAllCardsDeck())}
                  className="cursor-pointer rounded border border-stone-700 bg-[#221c18] px-3 py-1 text-stone-200 hover:border-amber-300/50"
                >
                  All Cards
                </button>
              </div>
            </div>
          </div>

          {/* Element Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 border-t border-stone-800 pt-3">
            {FILTER_LABELS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`cursor-pointer rounded border px-2.5 py-1 text-[11px] font-medium transition ${
                  filter === tab.id
                    ? 'border-amber-300 bg-[#382818] text-amber-100'
                    : 'border-stone-700 bg-[#201a16] text-stone-400 hover:text-stone-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Per-card counts */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <div className="mb-1.5 font-medium text-sky-300">Movement &amp; Defense ({visibleMoves.length})</div>
              <div className="space-y-1">
                {visibleMoves.map((k) => {
                  const count = deck.mv[k] ?? 0;
                  return (
                    <div key={k} className="flex items-center justify-between rounded bg-[#211b17] px-2.5 py-1">
                      <span>{MOVES[k].n}</span>
                      <div className="flex items-center gap-1.5 font-mono-num">
                        <button
                          type="button"
                          onClick={() => adjustCard('mv', k, -1)}
                          className="cursor-pointer px-1 text-stone-400 hover:text-stone-100"
                        >
                          −
                        </button>
                        <span className="w-3 text-center text-amber-200">{count}</span>
                        <button
                          type="button"
                          onClick={() => adjustCard('mv', k, 1)}
                          className="cursor-pointer px-1 text-stone-400 hover:text-stone-100"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="mb-1.5 font-medium text-orange-300">Attacks ({visibleAtks.length})</div>
              <div className="space-y-1">
                {visibleAtks.map((k) => {
                  const count = deck.at[k] ?? 0;
                  return (
                    <div key={k} className="flex items-center justify-between rounded bg-[#211b17] px-2.5 py-1">
                      <span>{ATKS[k].n}</span>
                      <div className="flex items-center gap-1.5 font-mono-num">
                        <button
                          type="button"
                          onClick={() => adjustCard('at', k, -1)}
                          className="cursor-pointer px-1 text-stone-400 hover:text-stone-100"
                        >
                          −
                        </button>
                        <span className="w-3 text-center text-amber-200">{count}</span>
                        <button
                          type="button"
                          onClick={() => adjustCard('at', k, 1)}
                          className="cursor-pointer px-1 text-stone-400 hover:text-stone-100"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-amber-200/10 px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg border border-stone-700 px-4 py-2 text-xs text-stone-300 hover:text-stone-100"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={totalFoes === 0}
            onClick={() => {
              onLaunchBattle({ foes, hp, deck });
              onClose();
            }}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-orange-400/55 bg-[#b85a24] px-4 py-2 text-xs font-semibold text-amber-50 hover:bg-[#cf6a2d] disabled:opacity-40"
          >
            <Swords className="h-3.5 w-3.5" />
            Launch Battle
          </button>
        </div>
      </div>
    </div>
  );
}

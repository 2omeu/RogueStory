import { useState } from 'react';
import { ArrowLeft, Check, Flame, Hammer, Layers, Mountain, Sparkles, Swords, X } from 'lucide-react';
import { sound } from '../game/audio';
import { canMoveToNode, deckRows, getCaveNode } from '../game/cave';
import { cardLabel, RECIPE_META } from '../game/data/cards';
import { ESSENCES_PER_CARD, FORGE_ITEMS, GRADE_SPECS, SOUL_SEALS } from '../game/data/progression';
import type { CaveNode, CaveState, CoreState, DeckCounts, EssenceElement, SealId } from '../game/types';

interface CaveViewProps {
  cave: CaveState;
  hp: number;
  maxHp: number;
  core: CoreState;
  seals: SealId[];
  deck: DeckCounts;
  onMoveNode: (nodeId: number) => void;
  onStartBattle: (node: CaveNode) => void;
  onAbsorbEssence: (node: CaveNode) => void;
  onChannelHeldEssence: (essence: EssenceElement) => void;
  onLeaveCave: () => void;
}

const NODE_LABELS: Record<CaveNode['type'], string> = {
  entry: 'Entry',
  battle: 'Echo',
  essenceFire: 'Fire Vein',
  essenceEarth: 'Earth Vein',
  exit: 'Ascent',
};

export function CaveView({
  cave,
  hp,
  maxHp,
  core,
  seals,
  deck,
  onMoveNode,
  onStartBattle,
  onAbsorbEssence,
  onChannelHeldEssence,
  onLeaveCave,
}: CaveViewProps) {
  const [modal, setModal] = useState<'none' | 'core' | 'deck'>('none');

  const currentNode = getCaveNode(cave, cave.currentNode) ?? cave.nodes[0];
  const battleCleared = cave.completedBattles.includes(currentNode.id);
  const essenceDepleted = cave.depletedEssenceNodes.includes(currentNode.id);

  const grade = GRADE_SPECS[Math.min(GRADE_SPECS.length - 1, Math.max(0, core.gradeIndex))];
  const nextGrade = GRADE_SPECS[core.gradeIndex + 1];
  const morphLabel = core.morphology ? RECIPE_META[core.morphology].morphology : 'Unformed';
  const heldTotal = core.heldEssences.fire + core.heldEssences.earth;

  const closeModal = () => {
    sound.click();
    setModal('none');
  };

  const getNodeStyle = (node: CaveNode) => {
    const isCurrent = node.id === cave.currentNode;
    const isRevealed = cave.revealed.includes(node.id);
    const isVisited = cave.visited.includes(node.id);
    const isCleared = node.type === 'battle' && cave.completedBattles.includes(node.id);
    const isDepleted = (node.type === 'essenceFire' || node.type === 'essenceEarth') && cave.depletedEssenceNodes.includes(node.id);
    const isReachable = canMoveToNode(cave, node.id);

    if (!isRevealed) {
      return 'border-stone-700/40 bg-[#171310] text-stone-600 opacity-50 cursor-default';
    }
    if (isCurrent) {
      return 'border-amber-300 bg-[#3a2818] text-amber-100 shadow-[0_0_20px_rgba(231,184,75,0.28)]';
    }
    if (node.type === 'exit') {
      return isReachable
        ? 'border-emerald-400/70 bg-emerald-950/60 text-emerald-100 hover:bg-emerald-900/70 cursor-pointer'
        : 'border-emerald-500/35 bg-emerald-950/35 text-emerald-300/80 cursor-default';
    }
    if (isCleared || isDepleted) {
      return isReachable
        ? 'border-stone-500/50 bg-[#231d19] text-stone-300 hover:border-amber-300/40 cursor-pointer'
        : 'border-stone-700/50 bg-[#1d1815] text-stone-500 cursor-default';
    }
    if (isReachable) {
      if (node.type === 'battle') return 'border-orange-400/70 bg-[#2f1c14] text-orange-100 hover:border-orange-300 cursor-pointer';
      if (node.type === 'essenceFire') return 'border-amber-400/70 bg-[#302013] text-amber-100 hover:border-amber-300 cursor-pointer';
      if (node.type === 'essenceEarth') return 'border-stone-400/70 bg-[#26221c] text-stone-100 hover:border-amber-200 cursor-pointer';
      return 'border-amber-200/40 bg-[#251f1a] text-amber-100 hover:border-amber-200/70 cursor-pointer';
    }
    return isVisited
      ? 'border-stone-600/50 bg-[#201a16] text-stone-400 cursor-default'
      : 'border-stone-600/40 bg-[#1a1512] text-stone-400 cursor-default';
  };

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-[#120f0d] text-stone-100">
      {/* Compact stats bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-200/10 bg-[#181310] px-4 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-3 font-mono-num text-stone-300">
          <span>
            HP <strong className="text-amber-100">{hp}/{maxHp}</strong>
          </span>
          <span className="text-stone-600">·</span>
          <span>
            Core <strong className="text-amber-200">{grade.label}</strong>
          </span>
          <span className="text-stone-600">·</span>
          <span className="text-stone-200">{morphLabel}</span>
          <span className="text-stone-600">·</span>
          <span>
            Seals <strong className="text-emerald-300">{seals.length}</strong>
          </span>
          {heldTotal > 0 && (
            <>
              <span className="text-stone-600">·</span>
              <button
                type="button"
                onClick={() => {
                  sound.click();
                  setModal('core');
                }}
                className="cursor-pointer text-orange-300 underline decoration-orange-400/50 underline-offset-2 hover:text-orange-200"
              >
                Absorbed <strong>{heldTotal}</strong>
              </button>
            </>
          )}
          {nextGrade && (
            <>
              <span className="text-stone-600">·</span>
              <span>
                Fuel <strong className="text-amber-300">{core.fuel}/{grade.fuelNeeded}</strong>
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              sound.click();
              setModal('core');
            }}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-400/35 bg-[#2a1f16] px-3 py-1.5 text-xs font-medium text-amber-100 transition hover:bg-[#38291c]"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-400" />
            Core
          </button>
          <button
            type="button"
            onClick={() => {
              sound.click();
              setModal('deck');
            }}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-stone-600/50 bg-[#211b17] px-3 py-1.5 text-xs font-medium text-stone-200 transition hover:border-amber-200/40"
          >
            <Layers className="h-3.5 w-3.5 text-stone-400" />
            View Deck
          </button>
          <button
            type="button"
            onClick={() => {
              sound.click();
              onLeaveCave();
            }}
            className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-stone-700/60 bg-[#1a1512] px-3 py-1.5 text-xs font-medium text-stone-300 transition hover:text-amber-100"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Leave
          </button>
        </div>
      </div>

      {/* Main 2-column layout on desktop */}
      <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 lg:grid-cols-[1fr_360px]">
        {/* Interactive Caldera Map */}
        <section className="relative flex min-h-[420px] flex-col rounded-xl border border-amber-200/12 bg-[#16120f] p-4">
          <div className="mb-3 flex items-center justify-between text-xs text-stone-400">
            <span className="font-display tracking-wider text-amber-200/90 uppercase">Caldera Network</span>
            <span>Select an adjacent chamber to move</span>
          </div>

          <div className="relative mx-auto aspect-[4/3] w-full max-w-[680px] flex-1">
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full">
              {cave.nodes.map((node) =>
                node.links
                  .filter((id) => id > node.id)
                  .map((targetId) => {
                    const target = getCaveNode(cave, targetId);
                    if (!target) return null;
                    const visible = cave.revealed.includes(node.id) && cave.revealed.includes(target.id);
                    const activeEdge =
                      (node.id === cave.currentNode && canMoveToNode(cave, target.id)) ||
                      (target.id === cave.currentNode && canMoveToNode(cave, node.id));
                    return (
                      <line
                        key={`${node.id}-${targetId}`}
                        x1={node.x}
                        y1={node.y}
                        x2={target.x}
                        y2={target.y}
                        stroke={activeEdge ? '#e09a4f' : visible ? '#5f5247' : '#2a221d'}
                        strokeWidth={activeEdge ? '0.9' : '0.55'}
                        strokeDasharray={visible ? undefined : '2 2'}
                      />
                    );
                  }),
              )}
            </svg>

            {cave.nodes.map((node) => {
              const revealed = cave.revealed.includes(node.id);
              const reachable = canMoveToNode(cave, node.id);
              const cleared = node.type === 'battle' && cave.completedBattles.includes(node.id);
              const depleted =
                (node.type === 'essenceFire' || node.type === 'essenceEarth') && cave.depletedEssenceNodes.includes(node.id);

              return (
                <button
                  key={node.id}
                  type="button"
                  disabled={!reachable}
                  onClick={() => {
                    sound.click();
                    onMoveNode(node.id);
                  }}
                  style={{ left: `${node.x}%`, top: `${node.y}%` }}
                  className={`absolute flex h-12 w-20 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-lg border text-[11px] font-medium transition sm:h-14 sm:w-24 ${getNodeStyle(node)}`}
                >
                  {!revealed ? (
                    <span className="font-mono-num text-stone-600">?</span>
                  ) : (
                    <>
                      <span className="flex items-center gap-1">
                        {node.type === 'battle' && <Swords className="h-3 w-3 shrink-0" />}
                        {node.type === 'essenceFire' && <Flame className="h-3 w-3 shrink-0 text-orange-400" />}
                        {node.type === 'essenceEarth' && <Mountain className="h-3 w-3 shrink-0 text-amber-300" />}
                        {node.type === 'exit' && <ArrowLeft className="h-3 w-3 shrink-0 rotate-90 text-emerald-300" />}
                        <span>{NODE_LABELS[node.type]}</span>
                      </span>
                      {(cleared || depleted) && (
                        <span className="mt-0.5 flex items-center gap-0.5 text-[10px] text-stone-400">
                          <Check className="h-2.5 w-2.5" /> done
                        </span>
                      )}
                    </>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Chamber details & quick build status */}
        <aside className="flex flex-col gap-4">
          <div className="rounded-xl border border-amber-200/12 bg-[#1a1512] p-5">
            <div className="mb-1 text-[11px] font-medium tracking-wider text-amber-400/90 uppercase">
              {NODE_LABELS[currentNode.type]} · Depth {currentNode.depth}
            </div>
            <h2 className="font-display text-xl text-amber-50">{currentNode.name}</h2>
            <p className="mt-2 text-sm leading-relaxed text-stone-300">{currentNode.desc}</p>

            <div className="mt-5 flex flex-col gap-2.5">
              {currentNode.type === 'battle' && !battleCleared && (
                <button
                  type="button"
                  onClick={() => {
                    sound.click();
                    onStartBattle(currentNode);
                  }}
                  className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-orange-400/50 bg-[#b85a24] px-4 py-2.5 text-sm font-semibold text-amber-50 transition hover:bg-[#cf6a2d]"
                >
                  <Swords className="h-4 w-4" />
                  Engage Echoes
                </button>
              )}

              {currentNode.type === 'battle' && battleCleared && (
                <div className="rounded-lg border border-stone-700/60 bg-[#211b17] px-3 py-2 text-xs text-stone-300">
                  Chamber cleared. Choose a connected passage to continue.
                </div>
              )}

              {(currentNode.type === 'essenceFire' || currentNode.type === 'essenceEarth') && !essenceDepleted && (
                <button
                  type="button"
                  onClick={() => {
                    sound.absorb();
                    onAbsorbEssence(currentNode);
                  }}
                  className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-amber-400/45 bg-[#7a4b1c] px-4 py-2.5 text-sm font-semibold text-amber-50 transition hover:bg-[#915a22]"
                >
                  {currentNode.type === 'essenceFire' ? <Flame className="h-4 w-4" /> : <Mountain className="h-4 w-4" />}
                  Channel {currentNode.type === 'essenceFire' ? 'Fire' : 'Earth'} Essence
                </button>
              )}

              {(currentNode.type === 'essenceFire' || currentNode.type === 'essenceEarth') && essenceDepleted && (
                <div className="rounded-lg border border-stone-700/60 bg-[#211b17] px-3 py-2 text-xs text-stone-400">
                  This vein is drained.
                </div>
              )}

              {currentNode.type === 'exit' && (
                <button
                  type="button"
                  onClick={() => {
                    sound.click();
                    onLeaveCave();
                  }}
                  className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-emerald-400/50 bg-emerald-800/80 px-4 py-2.5 text-sm font-semibold text-emerald-50 transition hover:bg-emerald-700/80"
                >
                  Return to Valley
                </button>
              )}
            </div>
          </div>

          {/* Active Build Snapshot */}
          <div className="rounded-xl border border-amber-200/10 bg-[#171310] p-4 text-xs">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-display tracking-wider text-amber-200/85 uppercase">Vessel</span>
              <span className="font-mono-num text-stone-400">{grade.label} · {grade.rank}</span>
            </div>
            <div className="space-y-1.5 text-stone-300">
              <div className="flex justify-between">
                <span className="text-stone-400">Hearth</span>
                <span className="capitalize text-amber-100">{core.hearth ?? 'Empty'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-400">Season</span>
                <span className="capitalize text-amber-100">{core.season ?? 'Empty'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-400">Absorbed</span>
                <span className="font-mono-num text-orange-300">
                  {heldTotal === 0 ? 'None' : `Fire ×${core.heldEssences.fire} · Earth ×${core.heldEssences.earth}`}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-400">Next Card Choice</span>
                <span className="font-mono-num text-amber-300">
                  {ESSENCES_PER_CARD - core.fuelCardProgress} Fuel
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-400">Forge Items</span>
                <span className="font-mono-num text-orange-300">{core.items.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-400">Seal Tattoos</span>
                <span className="font-mono-num text-emerald-300">{seals.length}/{Object.keys(SOUL_SEALS).length}</span>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-amber-200/10 bg-[#171310] p-4 text-xs leading-relaxed text-stone-300">
            <div className="mb-1.5 font-display text-xs tracking-wider text-amber-200/85 uppercase">Journal</div>
            <p>{cave.lastNote}</p>
          </div>
        </aside>
      </div>

      {/* Core detail modal */}
      {modal === 'core' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-amber-200/20 bg-[#1a1512] shadow-2xl">
            <div className="flex items-center justify-between border-b border-amber-200/10 px-5 py-3.5">
              <div>
                <h3 className="font-display text-lg text-amber-50">Core & Essence</h3>
                <p className="text-xs text-stone-400">
                  {core.morphology ? RECIPE_META[core.morphology].label : 'Anchor Hearth and Season to awaken your Core.'}
                </p>
              </div>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close"
                className="cursor-pointer rounded-md p-1.5 text-stone-400 hover:bg-stone-800 hover:text-stone-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-5 overflow-y-auto p-5 text-xs">
              <div className="rounded-lg border border-amber-300/20 bg-[#221a14] p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-display text-base text-amber-100">
                    {grade.label} Core · {morphLabel}
                  </span>
                  <span className="font-mono-num text-amber-300">
                    {nextGrade ? `Fuel ${core.fuel}/${grade.fuelNeeded} → ${nextGrade.label}` : 'Peak Grade'}
                  </span>
                </div>
                {nextGrade && (
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-stone-800">
                    <div
                      className="h-full rounded-full bg-amber-400 transition-all"
                      style={{ width: `${Math.min(100, (core.fuel / grade.fuelNeeded) * 100)}%` }}
                    />
                  </div>
                )}
              </div>

              {/* Uncommitted absorbed Essences */}
              <div className="rounded-lg border border-orange-400/25 bg-[#231913] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium tracking-wider text-orange-200 uppercase">Absorbed (Uncommitted)</span>
                  <span className="font-mono-num text-[11px] text-stone-400">
                    {heldTotal} held
                  </span>
                </div>
                {heldTotal === 0 ? (
                  <p className="mt-1.5 text-[11px] text-stone-400">
                    No uncommitted Essences held. Absorb battle or vein Essences to channel them whenever you choose.
                  </p>
                ) : (
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {core.heldEssences.fire > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          sound.click();
                          setModal('none');
                          onChannelHeldEssence('fire');
                        }}
                        className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-orange-400/50 bg-[#3a2014] px-3 py-1.5 text-xs font-medium text-orange-100 transition hover:bg-[#4b2919]"
                      >
                        <Flame className="h-3.5 w-3.5 text-orange-400" />
                        Channel Fire ({core.heldEssences.fire})
                      </button>
                    )}
                    {core.heldEssences.earth > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          sound.click();
                          setModal('none');
                          onChannelHeldEssence('earth');
                        }}
                        className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-300/50 bg-[#2d251a] px-3 py-1.5 text-xs font-medium text-amber-100 transition hover:bg-[#3a3022]"
                      >
                        <Mountain className="h-3.5 w-3.5 text-amber-300" />
                        Channel Earth ({core.heldEssences.earth})
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div className="rounded-lg border border-stone-700/60 bg-[#211b17] p-3 text-stone-300">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium text-amber-200">Essence Fueling</span>
                  <span className="font-mono-num text-[11px] text-amber-300">
                    {ESSENCES_PER_CARD - core.fuelCardProgress} Fuel until next card choice
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-stone-400">
                  Fed into Core: Fire ×{core.fedEssences.filter((e) => e === 'fire').length} · Earth ×{core.fedEssences.filter((e) => e === 'earth').length} · Cards Drafted {core.cardsDrafted}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <div className="mb-2 flex items-center gap-1.5 font-medium tracking-wider text-orange-300 uppercase">
                    <Hammer className="h-3.5 w-3.5" /> Forge Items
                  </div>
                  {core.items.length === 0 ? (
                    <div className="rounded-lg border border-stone-700/50 bg-[#201a16] px-3 py-2 text-stone-400">
                      None ready. Feed an Essence into the Forge.
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {core.items.map((it) => (
                        <div key={it.uid} className="rounded-lg border border-stone-700/60 bg-[#211b17] px-3 py-2">
                          <div className="font-medium text-stone-100">{FORGE_ITEMS[it.id].name}</div>
                          <div className="text-[11px] text-stone-400">{FORGE_ITEMS[it.id].summary}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <div className="mb-2 flex items-center gap-1.5 font-medium tracking-wider text-emerald-300 uppercase">
                    <Sparkles className="h-3.5 w-3.5" /> Soul Seals (Tattoos)
                  </div>
                  {seals.length === 0 ? (
                    <div className="rounded-lg border border-stone-700/50 bg-[#201a16] px-3 py-2 text-stone-400">
                      Reach Amber Grade to press permanent Seals that survive rebirth.
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {seals.map((id) => (
                        <div key={id} className="rounded-lg border border-emerald-500/25 bg-[#16201a] px-3 py-2">
                          <div className="font-medium text-emerald-200">{SOUL_SEALS[id].name}</div>
                          <div className="text-[11px] text-stone-300">{SOUL_SEALS[id].summary}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Deck viewer modal */}
      {modal === 'deck' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-xl border border-amber-200/20 bg-[#1a1512] shadow-2xl">
            <div className="flex items-center justify-between border-b border-amber-200/10 px-5 py-3.5">
              <h3 className="font-display text-lg text-amber-50">Current Decks</h3>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close"
                className="cursor-pointer rounded-md p-1.5 text-stone-400 hover:bg-stone-800 hover:text-stone-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-5 p-5 sm:grid-cols-2">
              <div>
                <div className="mb-2 text-xs font-medium tracking-wider text-sky-300 uppercase">Movement & Defense</div>
                <div className="space-y-1.5 text-sm">
                  <div className="flex justify-between rounded border border-stone-700/50 bg-[#211b17] px-3 py-1.5 text-stone-300">
                    <span>Walk (always ready)</span>
                    <span className="font-mono-num text-stone-500">∞</span>
                  </div>
                  {deckRows(deck.mv).map(({ key, count }) => (
                    <div key={key} className="flex justify-between rounded border border-stone-700/50 bg-[#211b17] px-3 py-1.5">
                      <span>{cardLabel(key)}</span>
                      <span className="font-mono-num text-amber-300">×{count}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <div className="mb-2 text-xs font-medium tracking-wider text-orange-300 uppercase">Attack</div>
                <div className="space-y-1.5 text-sm">
                  {deckRows(deck.at).map(({ key, count }) => (
                    <div key={key} className="flex justify-between rounded border border-stone-700/50 bg-[#211b17] px-3 py-1.5">
                      <span>{cardLabel(key)}</span>
                      <span className="font-mono-num text-amber-300">×{count}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

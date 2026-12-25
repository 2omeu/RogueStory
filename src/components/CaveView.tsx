import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Crown,
  Droplets,
  Flame,
  Hammer,
  KeyRound,
  Layers,
  Mountain,
  Sparkles,
  Swords,
  Wind,
  X,
} from 'lucide-react';
import { sound } from '../game/audio';
import { canMoveToNode, deckRows, getCaveNode, isEssenceNodeType, nodeEssenceElement } from '../game/cave';
import { cardLabel, ELEMENT_META, RECIPE_META } from '../game/data/cards';
import {
  ESSENCES_PER_CARD,
  FORGE_ITEMS,
  GRADE_SPECS,
  gradeLabel,
  isCoreAtGradePeak,
  requiredEssenceGradeToFuel,
  SOUL_SEALS,
} from '../game/data/progression';
import type {
  CaveNode,
  CaveState,
  CoreState,
  DeckCounts,
  EssenceElement,
  HeldEssenceItem,
  SealId,
  SealProject,
} from '../game/types';
import { QUADRANT_META } from '../game/world/continent';

interface CaveViewProps {
  cave: CaveState;
  passageKeys: number;
  collectedKeys: EssenceElement[];
  hp: number;
  maxHp: number;
  core: CoreState;
  seals: SealId[];
  sealProject: SealProject | null;
  deck: DeckCounts;
  onMoveNode: (nodeId: number) => void;
  onStartBattle: (node: CaveNode) => void;
  onAbsorbEssence: (node: CaveNode) => void;
  onChannelHeldEssence: (item: HeldEssenceItem) => void;
  onLeaveCave: () => void;
}

const NODE_LABELS: Record<CaveNode['type'], string> = {
  entry: 'Entry',
  battle: 'Echo',
  essenceFire: 'Fire Vein',
  essenceEarth: 'Earth Vein',
  essenceWater: 'Water Vein',
  essenceWind: 'Wind Vein',
  boss: 'Zone Boss',
  exit: 'Ascent',
};

const ELEMENTS_ORDER: EssenceElement[] = ['fire', 'earth', 'water', 'wind'];

function ElementIcon({ el, className = 'h-3.5 w-3.5' }: { el: EssenceElement; className?: string }) {
  if (el === 'fire') return <Flame className={`${className} text-orange-400`} />;
  if (el === 'earth') return <Mountain className={`${className} text-amber-300`} />;
  if (el === 'water') return <Droplets className={`${className} text-sky-400`} />;
  return <Wind className={`${className} text-teal-300`} />;
}

export function CaveView({
  cave,
  passageKeys,
  collectedKeys,
  hp,
  maxHp,
  core,
  seals,
  sealProject,
  deck,
  onMoveNode,
  onStartBattle,
  onAbsorbEssence,
  onChannelHeldEssence,
  onLeaveCave,
}: CaveViewProps) {
  const [modal, setModal] = useState<'none' | 'core' | 'deck'>('none');
  const mapScrollRef = useRef<HTMLDivElement | null>(null);

  const currentNode = getCaveNode(cave, cave.currentNode) ?? cave.nodes[0];

  useEffect(() => {
    const el = mapScrollRef.current;
    if (!el) return;
    const canScrollX = el.scrollWidth > el.clientWidth + 4;
    const canScrollY = el.scrollHeight > el.clientHeight + 4;
    if (!canScrollX && !canScrollY) return;
    const targetX = canScrollX ? (currentNode.x / 100) * el.scrollWidth - el.clientWidth / 2 : el.scrollLeft;
    const targetY = canScrollY ? (currentNode.y / 100) * el.scrollHeight - el.clientHeight / 2 : el.scrollTop;
    el.scrollTo({
      left: Math.max(0, targetX),
      top: Math.max(0, targetY),
      behavior: 'smooth',
    });
  }, [cave.siteId, currentNode.id, currentNode.x, currentNode.y]);

  const battleCleared = cave.completedBattles.includes(currentNode.id);
  const essenceDepleted = cave.depletedEssenceNodes.includes(currentNode.id);
  const currentEssenceEl = nodeEssenceElement(currentNode.type);
  const canLeave = currentNode.type === 'entry' || currentNode.type === 'exit';
  const nodeLabel = (t: CaveNode['type']) =>
    t === 'boss' ? (cave.isMountain ? 'Peak Boss' : 'Zone Boss') : NODE_LABELS[t];

  const grade = GRADE_SPECS[Math.min(GRADE_SPECS.length - 1, Math.max(0, core.gradeIndex))];
  const nextGrade = GRADE_SPECS[core.gradeIndex + 1];

  const morphLabel =
    core.morphology && RECIPE_META[core.morphology]
      ? RECIPE_META[core.morphology].morphology
      : core.hearth && core.season
        ? `Uncharted (${ELEMENT_META[core.hearth].label}/${ELEMENT_META[core.season].label})`
        : 'Unformed';

  const coreSubtitle =
    core.morphology && RECIPE_META[core.morphology]
      ? RECIPE_META[core.morphology].label
      : core.hearth && core.season
        ? `Uncharted Resonance · ${ELEMENT_META[core.hearth].label} Hearth · ${ELEMENT_META[core.season].label} Season`
        : 'Anchor Hearth and Season to awaken your Core.';

  const heldTotal = core.heldEssences.length;
  const heldSummary = core.heldEssences
    .map((item) => `${ELEMENT_META[item.element].label} (${gradeLabel(item.gradeIndex)})`)
    .join(' · ');

  const fedSummary = ELEMENTS_ORDER.map(
    (el) => `${ELEMENT_META[el].label} ×${core.fedEssences.filter((f) => f === el).length}`,
  ).join(' · ');

  const qMeta = QUADRANT_META[cave.quadrant];
  const zoneGradeText = gradeLabel(cave.gradeIndex);
  const siteElementSummary = cave.elements.map((e) => ELEMENT_META[e].label).join(' & ');

  const closeModal = () => {
    sound.click();
    setModal('none');
  };

  const getNodeStyle = (node: CaveNode) => {
    const isCurrent = node.id === cave.currentNode;
    const isRevealed = cave.revealed.includes(node.id);
    const isVisited = cave.visited.includes(node.id);
    const isCleared =
      (node.type === 'battle' || node.type === 'boss') && cave.completedBattles.includes(node.id);
    const isDepleted = isEssenceNodeType(node.type) && cave.depletedEssenceNodes.includes(node.id);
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
      if (node.type === 'boss') return 'border-emerald-300/80 bg-emerald-950/60 text-emerald-100 hover:border-emerald-200 cursor-pointer';
      if (node.type === 'battle') return 'border-orange-400/70 bg-[#2f1c14] text-orange-100 hover:border-orange-300 cursor-pointer';
      if (node.type === 'essenceFire') return 'border-amber-400/70 bg-[#302013] text-amber-100 hover:border-amber-300 cursor-pointer';
      if (node.type === 'essenceEarth') return 'border-stone-400/70 bg-[#26221c] text-stone-100 hover:border-amber-200 cursor-pointer';
      if (node.type === 'essenceWater') return 'border-sky-400/70 bg-[#132632] text-sky-100 hover:border-sky-300 cursor-pointer';
      if (node.type === 'essenceWind') return 'border-teal-400/70 bg-[#132a27] text-teal-100 hover:border-teal-300 cursor-pointer';
      return 'border-amber-200/40 bg-[#251f1a] text-amber-100 hover:border-amber-200/70 cursor-pointer';
    }
    return isVisited
      ? 'border-stone-600/50 bg-[#201a16] text-stone-400 cursor-default'
      : 'border-stone-600/40 bg-[#1a1512] text-stone-400 cursor-default';
  };

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-[#120f0d] text-stone-100">
      {/* Compact stats bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200/10 bg-[#181310] px-3 py-2 text-xs lg:gap-3 lg:px-4 lg:py-2.5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono-num text-stone-300 lg:gap-3">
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
          <span className="text-stone-600">·</span>
          <span>
            Gate Keys <strong className="text-sky-300">{passageKeys}</strong>
          </span>
          <span className="text-stone-600">·</span>
          <span>
            Mtn Keys <strong className="text-amber-300">{collectedKeys.length}/4</strong>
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
            disabled={!canLeave}
            onClick={() => {
              if (!canLeave) return;
              sound.click();
              onLeaveCave();
            }}
            title={
              canLeave
                ? 'Leave zone and return to the Continent'
                : 'You can only leave from the Entrance or the Exit'
            }
            className={`flex items-center gap-1.5 rounded-lg border border-stone-700/60 bg-[#1a1512] px-3 py-1.5 text-xs font-medium text-stone-300 transition ${
              canLeave ? 'cursor-pointer hover:text-amber-100' : 'cursor-not-allowed opacity-40'
            }`}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Leave
          </button>
        </div>
      </div>

      {/* Main 2-column layout on desktop */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto p-3 pb-[max(1rem,env(safe-area-inset-bottom))] lg:grid-cols-[1fr_360px] lg:gap-4 lg:overflow-hidden lg:p-4">
        {/* Interactive Expedition Map */}
        <section className="relative flex min-h-[380px] flex-col rounded-xl border border-amber-200/12 bg-[#16120f] p-3 lg:min-h-0 lg:p-4">
          <div className="mb-2.5 flex items-center justify-between gap-2 text-xs text-stone-400">
            <span className="font-display shrink-0 tracking-wider text-amber-200/90 uppercase">
              {cave.siteName} · {zoneGradeText} · {siteElementSummary}
            </span>
            <span className="truncate text-[11px] lg:text-xs">
              <span className="lg:hidden">Scroll to pan · Tap chamber</span>
              <span className="hidden lg:inline">{qMeta.name} · Select adjacent chamber</span>
            </span>
          </div>

          <div
            ref={mapScrollRef}
            className="min-h-0 flex-1 overflow-auto rounded-lg border border-amber-200/8 bg-[#120e0c] p-3 lg:border-0 lg:bg-transparent lg:p-2"
          >
            <div className="relative mx-auto my-2 aspect-[4/3] min-h-[380px] w-full min-w-[540px] max-w-[660px] lg:min-h-[340px] lg:min-w-0">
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
                const cleared =
                  (node.type === 'battle' || node.type === 'boss') && cave.completedBattles.includes(node.id);
                const depleted = isEssenceNodeType(node.type) && cave.depletedEssenceNodes.includes(node.id);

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
                          {node.type === 'boss' && <Crown className="h-3 w-3 shrink-0 text-emerald-300" />}
                          {node.type === 'essenceFire' && <Flame className="h-3 w-3 shrink-0 text-orange-400" />}
                          {node.type === 'essenceEarth' && <Mountain className="h-3 w-3 shrink-0 text-amber-300" />}
                          {node.type === 'essenceWater' && <Droplets className="h-3 w-3 shrink-0 text-sky-400" />}
                          {node.type === 'essenceWind' && <Wind className="h-3 w-3 shrink-0 text-teal-300" />}
                          {node.type === 'exit' && <ArrowLeft className="h-3 w-3 shrink-0 rotate-90 text-emerald-300" />}
                          <span>{nodeLabel(node.type)}</span>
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
          </div>
        </section>

        {/* Chamber details & quick build status */}
        <aside className="flex flex-col gap-4 lg:min-h-0 lg:overflow-y-auto lg:pr-1">
          <div className="rounded-xl border border-amber-200/12 bg-[#1a1512] p-5">
            <div className="mb-1 text-[11px] font-medium tracking-wider text-amber-400/90 uppercase">
              {nodeLabel(currentNode.type)} · Depth {currentNode.depth}
            </div>
            <h2 className="font-display text-xl text-amber-50">{currentNode.name}</h2>
            <p className="mt-2 text-sm leading-relaxed text-stone-300">{currentNode.desc}</p>

            <div className="mt-5 flex flex-col gap-2.5">
              {currentNode.type === 'entry' && (
                <button
                  type="button"
                  onClick={() => {
                    sound.click();
                    onLeaveCave();
                  }}
                  className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-stone-600/60 bg-[#221c18] px-4 py-2.5 text-sm font-semibold text-stone-200 transition hover:border-amber-300/50 hover:text-amber-100"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Return to Continent
                </button>
              )}

              {currentNode.type === 'boss' && !battleCleared && (
                <button
                  type="button"
                  onClick={() => {
                    sound.click();
                    onStartBattle(currentNode);
                  }}
                  className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-emerald-300/60 bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-emerald-50 shadow-[0_0_20px_rgba(16,185,129,0.25)] transition hover:bg-emerald-700"
                >
                  <Crown className="h-4 w-4 text-emerald-200" />
                  {cave.isMountain ? 'Challenge Peak Guardian' : 'Challenge Zone Sovereign'}
                </button>
              )}

              {currentNode.type === 'boss' && battleCleared && (
                <div className="rounded-lg border border-emerald-400/40 bg-emerald-950/35 px-3 py-2 text-xs text-emerald-200">
                  {cave.isMountain
                    ? 'The Peak Guardian has yielded. Step back onto the continent whenever you wish.'
                    : 'The Gold Zone Sovereign has yielded! Step forward to the Exit to claim your keys.'}
                </div>
              )}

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

              {currentEssenceEl && !essenceDepleted && (
                <button
                  type="button"
                  onClick={() => {
                    sound.absorb();
                    onAbsorbEssence(currentNode);
                  }}
                  className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-amber-400/45 bg-[#5a3b1a] px-4 py-2.5 text-sm font-semibold text-amber-50 transition hover:bg-[#704920]"
                >
                  <ElementIcon el={currentEssenceEl} className="h-4 w-4" />
                  Channel {ELEMENT_META[currentEssenceEl].label} Essence ({cave.isMountain ? 'Jade Grade' : `up to ${zoneGradeText}`})
                </button>
              )}

              {currentEssenceEl && essenceDepleted && (
                <div className="rounded-lg border border-stone-700/60 bg-[#211b17] px-3 py-2 text-xs text-stone-400">
                  This vein is drained.
                </div>
              )}

              {currentNode.type === 'exit' && (
                <>
                  <div className="space-y-1.5 rounded-lg border border-amber-300/30 bg-[#241d14] px-3 py-2.5 text-xs text-amber-100">
                    <div className="flex items-center gap-2">
                      <KeyRound className="h-4 w-4 shrink-0 text-sky-300" />
                      <span>
                        {cave.isMountain
                          ? 'Sanctum ascended. Return to the Central Mountain.'
                          : `Passage Key claimed (${passageKeys} held) — unseals region gates & ferries.`}
                      </span>
                    </div>
                    {!cave.isMountain && cave.gradeIndex === 3 && qMeta.keyElement && (
                      <div className="flex items-center gap-2 border-t border-amber-200/15 pt-1.5 text-amber-200">
                        <Crown className="h-4 w-4 shrink-0 text-amber-300" />
                        <span>
                          {ELEMENT_META[qMeta.keyElement].label} Mountain Key attuned ({collectedKeys.length}/4 for the Central Mountain).
                        </span>
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      sound.click();
                      onLeaveCave();
                    }}
                    className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-emerald-400/50 bg-emerald-800/80 px-4 py-2.5 text-sm font-semibold text-emerald-50 transition hover:bg-emerald-700/80"
                  >
                    Return to Continent
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Active Build Snapshot */}
          <div className="rounded-xl border border-amber-200/10 bg-[#171310] p-4 text-xs">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-display tracking-wider text-amber-200/85 uppercase">Vessel</span>
              <span className="font-mono-num text-stone-400">
                {grade.label} · {grade.rank}
              </span>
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
              <div className="flex justify-between gap-2">
                <span className="text-stone-400">Absorbed</span>
                <span className="text-right font-mono-num text-orange-300">
                  {heldTotal === 0 ? 'None' : heldSummary}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-400">Next Card Choice</span>
                <span className="font-mono-num text-amber-300">{ESSENCES_PER_CARD - core.fuelCardProgress} Fuel</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-400">Forge Items</span>
                <span className="font-mono-num text-orange-300">{core.items.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-400">Seal Tattoos</span>
                <span className="font-mono-num text-emerald-300">
                  {seals.length}/{Object.keys(SOUL_SEALS).length}
                </span>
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
          <div className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-amber-200/20 bg-[#1a1512] shadow-2xl">
            <div className="flex items-center justify-between border-b border-amber-200/10 px-5 py-3.5">
              <div>
                <h3 className="font-display text-lg text-amber-50">Core &amp; Essence</h3>
                <p className="text-xs text-stone-400">{coreSubtitle}</p>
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
                    {heldTotal} held{!core.hearth && heldTotal >= 2 ? ' · Ready to Awaken Core!' : ''}
                  </span>
                </div>
                {heldTotal === 0 ? (
                  <p className="mt-1.5 text-[11px] text-stone-400">
                    No uncommitted Essences held. Store Essences to pair two together into a Core or channel later.
                  </p>
                ) : (
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {core.heldEssences.map((item) => (
                      <button
                        key={item.uid}
                        type="button"
                        onClick={() => {
                          sound.click();
                          setModal('none');
                          onChannelHeldEssence(item);
                        }}
                        className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${ELEMENT_META[item.element].borderClass} bg-[#282019] text-stone-100 hover:bg-[#352a20]`}
                      >
                        <ElementIcon el={item.element} />
                        <span>
                          {!core.hearth && heldTotal >= 2 ? 'Awaken' : 'Channel'} {ELEMENT_META[item.element].label} (
                          {gradeLabel(item.gradeIndex)})
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="rounded-lg border border-stone-700/60 bg-[#211b17] p-3 text-stone-300">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium text-amber-200">
                    Essence Fueling ({nextGrade ? `${gradeLabel(requiredEssenceGradeToFuel(core.gradeIndex, core.fuel))}+ Required` : 'Peak Reached'}
                    {isCoreAtGradePeak(core.gradeIndex, core.fuel) ? ' · Peak Breakthrough' : ''})
                  </span>
                  <span className="font-mono-num text-[11px] text-amber-300">
                    {ESSENCES_PER_CARD - core.fuelCardProgress} Fuel until next card choice
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-stone-400">
                  Fed into Core: {fedSummary} · Cards Drafted {core.cardsDrafted}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <div className="mb-2 flex items-center gap-1.5 font-medium tracking-wider text-orange-300 uppercase">
                    <Hammer className="h-3.5 w-3.5" /> Forge Items
                  </div>
                  {core.forgeProject && (
                    <div className="mb-2 rounded-lg border border-orange-400/30 bg-[#271b14] px-3 py-2">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-orange-200">
                        <span>In Progress: {FORGE_ITEMS[core.forgeProject.itemId].name}</span>
                        <span className="font-mono-num">
                          {core.forgeProject.progress}/{core.forgeProject.required}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-stone-800">
                        <div
                          className="h-full rounded-full bg-orange-400 transition-all"
                          style={{ width: `${(core.forgeProject.progress / core.forgeProject.required) * 100}%` }}
                        />
                      </div>
                    </div>
                  )}
                  {core.items.length === 0 ? (
                    <div className="rounded-lg border border-stone-700/50 bg-[#201a16] px-3 py-2 text-stone-400">
                      None ready. Feed 3 Essences (any grade) into a Forge Project.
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
                  {sealProject && !seals.includes(sealProject.sealId) && (
                    <div className="mb-2 rounded-lg border border-emerald-400/30 bg-[#14201a] px-3 py-2">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-emerald-200">
                        <span>Etching: {SOUL_SEALS[sealProject.sealId].name}</span>
                        <span className="font-mono-num">
                          {sealProject.progress}/{sealProject.required} ({gradeLabel(sealProject.minGradeIndex)}+)
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-stone-800">
                        <div
                          className="h-full rounded-full bg-emerald-400 transition-all"
                          style={{ width: `${(sealProject.progress / sealProject.required) * 100}%` }}
                        />
                      </div>
                    </div>
                  )}
                  {seals.length === 0 ? (
                    <div className="rounded-lg border border-stone-700/50 bg-[#201a16] px-3 py-2 text-stone-400">
                      Feed high-grade Essences (Amber+ / Onyx+) to etch Soul Seal relics for this life.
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
                <div className="mb-2 text-xs font-medium tracking-wider text-sky-300 uppercase">Movement &amp; Defense</div>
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

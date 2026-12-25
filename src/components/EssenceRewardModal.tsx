import { useEffect, useMemo, useState } from 'react';
import { Droplets, Flame, Hammer, Lock, Mountain, Sparkles, Wind } from 'lucide-react';
import { sound } from '../game/audio';
import { ELEMENT_META, makeRecipeKey, RECIPE_META } from '../game/data/cards';
import {
  canFuelCoreWithGrade,
  ESSENCES_PER_CARD,
  FORGE_ESSENCES_REQUIRED,
  FORGE_ITEMS,
  forgeItemForEssence,
  GRADE_SPECS,
  gradeLabel,
  isCoreAtGradePeak,
  requiredEssenceGradeToFuel,
  SOUL_SEALS,
} from '../game/data/progression';
import type {
  CoreState,
  EssenceElement,
  ForgeItemId,
  HeldEssenceItem,
  SealId,
  SealProject,
} from '../game/types';

export interface EssenceRewardPayload {
  source: string;
  options: EssenceElement[];
  gradeIndex: number;
  fromHeld?: boolean;
  heldUid?: number;
}

interface EssenceRewardModalProps {
  reward: EssenceRewardPayload;
  selectedEssence: EssenceElement;
  core: CoreState;
  seals: SealId[];
  sealProject: SealProject | null;
  onSelectEssence: (e: EssenceElement) => void;
  onAwakenCore: (hearthItem: HeldEssenceItem, seasonItem: HeldEssenceItem) => void;
  onFuelCore: (essence: EssenceElement, gradeIndex: number) => void;
  onForgeEssence: (essence: EssenceElement, itemId: ForgeItemId) => void;
  onFeedSeal: (essence: EssenceElement, sealId: SealId, gradeIndex: number) => void;
  onHoldEssence: (essence: EssenceElement, gradeIndex: number) => void;
  onClose: () => void;
}

function EssenceIcon({ el, className = 'h-4 w-4' }: { el: EssenceElement; className?: string }) {
  if (el === 'fire') return <Flame className={`${className} text-orange-400`} />;
  if (el === 'earth') return <Mountain className={`${className} text-amber-300`} />;
  if (el === 'water') return <Droplets className={`${className} text-sky-400`} />;
  return <Wind className={`${className} text-teal-300`} />;
}

const OPTION_ACTIVE_STYLE: Record<EssenceElement, string> = {
  fire: 'border-orange-400 bg-[#3a2014] text-orange-100',
  earth: 'border-amber-300 bg-[#2d251a] text-amber-100',
  water: 'border-sky-400 bg-[#142a38] text-sky-100',
  wind: 'border-teal-400 bg-[#132c28] text-teal-100',
};

const DROP_TEMP_UID = -1;

export function EssenceRewardModal({
  reward,
  selectedEssence,
  core,
  seals,
  sealProject,
  onSelectEssence,
  onAwakenCore,
  onFuelCore,
  onForgeEssence,
  onFeedSeal,
  onHoldEssence,
  onClose,
}: EssenceRewardModalProps) {
  const isUnawakened = !core.hearth || !core.season;

  // Pool of available Essences for 2-Essence Awakening (if unawakened)
  const availablePool = useMemo<HeldEssenceItem[]>(() => {
    if (reward.fromHeld) {
      return [...core.heldEssences];
    }
    const dropItem: HeldEssenceItem = {
      uid: DROP_TEMP_UID,
      element: selectedEssence,
      gradeIndex: reward.gradeIndex,
    };
    return [dropItem, ...core.heldEssences];
  }, [core.heldEssences, reward.fromHeld, reward.gradeIndex, selectedEssence]);

  const canAwakenNow = isUnawakened && availablePool.length >= 2;
  const waitingForSecond = isUnawakened && availablePool.length < 2;

  const [hearthUid, setHearthUid] = useState<number>(() => availablePool[0]?.uid ?? DROP_TEMP_UID);
  const [seasonUid, setSeasonUid] = useState<number>(() => availablePool[1]?.uid ?? availablePool[0]?.uid ?? DROP_TEMP_UID);

  useEffect(() => {
    if (availablePool.length < 2) return;
    if (!availablePool.some((it) => it.uid === hearthUid)) {
      setHearthUid(availablePool[0].uid);
    }
    if (!availablePool.some((it) => it.uid === seasonUid) || seasonUid === hearthUid) {
      const alt = availablePool.find((it) => it.uid !== (availablePool.some((x) => x.uid === hearthUid) ? hearthUid : availablePool[0].uid));
      if (alt) setSeasonUid(alt.uid);
    }
  }, [availablePool, hearthUid, seasonUid]);

  const hearthItem = availablePool.find((it) => it.uid === hearthUid) ?? availablePool[0];
  const seasonItem = availablePool.find((it) => it.uid === seasonUid && it.uid !== hearthItem?.uid) ?? availablePool[1];

  const previewRecipe =
    canAwakenNow && hearthItem && seasonItem ? makeRecipeKey(hearthItem.element, seasonItem.element) : null;
  const previewMeta = previewRecipe ? RECIPE_META[previewRecipe] : null;

  // Grade & Core progression math
  const grade = GRADE_SPECS[Math.min(GRADE_SPECS.length - 1, Math.max(0, core.gradeIndex))];
  const nextGrade = GRADE_SPECS[core.gradeIndex + 1];
  const reqFuelGrade = requiredEssenceGradeToFuel(core.gradeIndex, core.fuel);
  const atGradePeak = isCoreAtGradePeak(core.gradeIndex, core.fuel);
  const canFuelGrade = canFuelCoreWithGrade(core.gradeIndex, reward.gradeIndex, core.fuel);
  const willBreakThrough = !!nextGrade && canFuelGrade && core.fuel + 1 >= grade.fuelNeeded;
  const willGrantCard = canFuelGrade && core.fuelCardProgress + 1 >= ESSENCES_PER_CARD;

  // Forge project state (0/3)
  const hasFireItem = core.items.some((it) => it.id === 'ember_flask');
  const activeForge = core.forgeProject;
  const targetForgeId: ForgeItemId = activeForge
    ? activeForge.itemId
    : forgeItemForEssence(selectedEssence, hasFireItem);
  const forgeDef = FORGE_ITEMS[targetForgeId];
  const forgeCurrentProgress = activeForge ? activeForge.progress : 0;
  const forgeRequired = activeForge ? activeForge.required : FORGE_ESSENCES_REQUIRED;
  const forgeWillComplete = forgeCurrentProgress + 1 >= forgeRequired;

  // Soul Seal project state (0/5 or 0/6, high-grade only)
  const availableSeals = (Object.keys(SOUL_SEALS) as SealId[]).filter((id) => !seals.includes(id));
  const activeSealId =
    sealProject && !seals.includes(sealProject.sealId) ? sealProject.sealId : availableSeals[0];
  const sealDef = activeSealId ? SOUL_SEALS[activeSealId] : null;
  const sealGradeOk = !!sealDef && reward.gradeIndex >= sealDef.minGradeIndex;
  const sealProgress = sealProject && sealProject.sealId === activeSealId ? sealProject.progress : 0;
  const sealRequired = sealDef?.required ?? 5;
  const sealWillComplete = !!sealDef && sealGradeOk && sealProgress + 1 >= sealRequired;

  const elMeta = ELEMENT_META[selectedEssence];
  const essenceGradeLabel = gradeLabel(reward.gradeIndex);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-amber-300/25 bg-[#181310] shadow-2xl">
        {/* Header */}
        <div className="border-b border-amber-200/12 px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-medium tracking-wider text-amber-400 uppercase">
              <EssenceIcon el={selectedEssence} className="h-3.5 w-3.5" />
              <span>{reward.source}</span>
              <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-amber-200">
                {essenceGradeLabel} Grade
              </span>
            </div>
            <span className="font-mono-num text-[11px] text-stone-400">
              {grade.label} Core{nextGrade ? ` · Fuel ${core.fuel}/${grade.fuelNeeded}` : ' · Peak'}
            </span>
          </div>
          <h2 className="font-display mt-1 text-xl text-amber-50">
            {canAwakenNow
              ? 'Awaken Your Core (2 Essences)'
              : waitingForSecond
                ? 'First Essence Absorbed'
                : 'Channel This Essence'}
          </h2>
          <p className="mt-1 text-xs text-stone-400">
            {canAwakenNow
              ? 'Pair two Essences as Hearth and Season together — preview their Morphology before locking your Core.'
              : waitingForSecond
                ? 'You need two Essences before forming a Core so you never lock blindly. Store it in your Vessel or feed a Forge project.'
                : 'Fuel your Core toward the next Grade, invest in a 3-Essence Forge item, or empower a high-grade Soul Seal.'}
          </p>
        </div>

        <div className="space-y-4 overflow-y-auto p-5">
          {/* Condensed drop choice when multiple elements are offered */}
          {reward.options.length > 1 && (
            <div>
              <div className="mb-2 text-[11px] font-medium text-stone-400">
                Choose condensed {essenceGradeLabel} Essence
              </div>
              <div
                className={`grid gap-2.5 ${
                  reward.options.length >= 3 ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2'
                }`}
              >
                {reward.options.map((opt) => {
                  const active = selectedEssence === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        sound.click();
                        onSelectEssence(opt);
                      }}
                      className={`flex cursor-pointer items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition ${
                        active
                          ? OPTION_ACTIVE_STYLE[opt]
                          : 'border-stone-700 bg-[#201a16] text-stone-400 hover:border-stone-500'
                      }`}
                    >
                      <EssenceIcon el={opt} />
                      <span>{ELEMENT_META[opt].label} Essence</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Unawakened with only 1 Essence: prompt to hold or Forge */}
          {waitingForSecond && (
            <div className="space-y-3">
              <div className="rounded-xl border border-amber-300/25 bg-[#211a15] p-4">
                <div className="flex items-center justify-between">
                  <span className={`text-sm font-semibold ${elMeta.textClass}`}>
                    {elMeta.label} Essence ({essenceGradeLabel})
                  </span>
                  <span className="font-mono-num text-xs text-amber-300">1 / 2 toward Awakening</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-stone-300">
                  {elMeta.hearthNote} Once you gather a second Essence, the Core Awakening Workbench opens so you can inspect both elements and their resulting Morphology together.
                </p>
                {!reward.fromHeld && (
                  <button
                    type="button"
                    onClick={() => {
                      sound.absorb();
                      onHoldEssence(selectedEssence, reward.gradeIndex);
                    }}
                    className="mt-4 w-full cursor-pointer rounded-lg border border-amber-300/50 bg-[#b85a24] px-4 py-2.5 text-sm font-semibold text-amber-50 transition hover:bg-[#cf6a2d]"
                  >
                    Store {elMeta.label} Essence in Vessel (1/2)
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  sound.shield();
                  onForgeEssence(selectedEssence, targetForgeId);
                }}
                className="flex w-full cursor-pointer flex-col rounded-xl border border-orange-400/25 bg-[#241914] p-3.5 text-left transition hover:border-orange-300/70"
              >
                <div className="flex w-full items-center justify-between gap-2 text-[11px] font-semibold tracking-wider text-orange-300 uppercase">
                  <span className="flex items-center gap-1.5">
                    <Hammer className="h-3.5 w-3.5" /> Feed Forge Project
                  </span>
                  <span className="font-mono-num">
                    {forgeCurrentProgress} → {forgeCurrentProgress + 1}/{forgeRequired}
                  </span>
                </div>
                <div className="mt-1 text-xs font-semibold text-stone-100">
                  {forgeDef.name} {forgeWillComplete ? '(Completes now!)' : ''}
                </div>
                <p className="mt-1 text-[11px] leading-snug text-stone-400">{forgeDef.summary}</p>
              </button>
            </div>
          )}

          {/* Unawakened with 2+ Essences: 2-Essence Awakening Workbench */}
          {canAwakenNow && hearthItem && seasonItem && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {/* Hearth picker */}
                <div className="rounded-xl border border-amber-200/15 bg-[#1e1713] p-3">
                  <div className="mb-2 text-[11px] font-semibold tracking-wider text-amber-300 uppercase">
                    1. Hearth (Core Substance)
                  </div>
                  <div className="space-y-1.5">
                    {availablePool.map((item) => {
                      const active = item.uid === hearthItem.uid;
                      const takenBySeason = item.uid === seasonItem.uid;
                      return (
                        <button
                          key={`h-${item.uid}`}
                          type="button"
                          onClick={() => {
                            sound.click();
                            if (takenBySeason) {
                              setSeasonUid(hearthItem.uid);
                            }
                            setHearthUid(item.uid);
                          }}
                          className={`flex w-full cursor-pointer items-center justify-between rounded-lg border px-2.5 py-2 text-xs font-medium transition ${
                            active
                              ? OPTION_ACTIVE_STYLE[item.element]
                              : 'border-stone-700/70 bg-[#17120f] text-stone-300 hover:border-stone-500'
                          }`}
                        >
                          <span className="flex items-center gap-1.5">
                            <EssenceIcon el={item.element} className="h-3.5 w-3.5" />
                            {ELEMENT_META[item.element].label}
                          </span>
                          <span className="font-mono-num text-[10px] text-stone-400">
                            {gradeLabel(item.gradeIndex)}
                            {item.uid === DROP_TEMP_UID ? ' · New' : ''}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Season picker */}
                <div className="rounded-xl border border-amber-200/15 bg-[#1e1713] p-3">
                  <div className="mb-2 text-[11px] font-semibold tracking-wider text-sky-300 uppercase">
                    2. Season (Outer Flow)
                  </div>
                  <div className="space-y-1.5">
                    {availablePool.map((item) => {
                      const active = item.uid === seasonItem.uid;
                      const takenByHearth = item.uid === hearthItem.uid;
                      return (
                        <button
                          key={`s-${item.uid}`}
                          type="button"
                          onClick={() => {
                            sound.click();
                            if (takenByHearth) {
                              setHearthUid(seasonItem.uid);
                            }
                            setSeasonUid(item.uid);
                          }}
                          className={`flex w-full cursor-pointer items-center justify-between rounded-lg border px-2.5 py-2 text-xs font-medium transition ${
                            active
                              ? OPTION_ACTIVE_STYLE[item.element]
                              : 'border-stone-700/70 bg-[#17120f] text-stone-300 hover:border-stone-500'
                          }`}
                        >
                          <span className="flex items-center gap-1.5">
                            <EssenceIcon el={item.element} className="h-3.5 w-3.5" />
                            {ELEMENT_META[item.element].label}
                          </span>
                          <span className="font-mono-num text-[10px] text-stone-400">
                            {gradeLabel(item.gradeIndex)}
                            {item.uid === DROP_TEMP_UID ? ' · New' : ''}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Resulting Morphology / Uncharted Preview */}
              {previewMeta ? (
                <div className="rounded-xl border border-amber-300/35 bg-[#221a14] p-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-display text-lg text-amber-100">{previewMeta.morphology} Core</span>
                    <span className="text-xs text-amber-300/90">{previewMeta.label}</span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-stone-300">{previewMeta.summary}</p>
                  <button
                    type="button"
                    onClick={() => {
                      sound.craft();
                      onAwakenCore(hearthItem, seasonItem);
                    }}
                    className="mt-4 w-full cursor-pointer rounded-lg border border-amber-300/60 bg-[#b85a24] px-4 py-2.5 text-sm font-semibold text-amber-50 transition hover:bg-[#cf6a2d]"
                  >
                    Awaken {previewMeta.morphology} Core
                  </button>
                </div>
              ) : (
                <div className="rounded-xl border border-teal-300/25 bg-[#181d1d] p-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="font-display text-lg text-amber-100">Uncharted Resonance</span>
                    <span className="text-xs text-teal-200/90">
                      {ELEMENT_META[hearthItem.element].label} Hearth · {ELEMENT_META[seasonItem.element].label} Season
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-stone-300">
                    No named Morphology claims this exact order yet. Harmonizing drafts from both element pools, or store Essences and wait for another pairing.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      sound.craft();
                      onAwakenCore(hearthItem, seasonItem);
                    }}
                    className="mt-4 w-full cursor-pointer rounded-lg border border-teal-300/50 bg-[#1f5c5b] px-4 py-2.5 text-sm font-semibold text-amber-50 transition hover:bg-[#27706f]"
                  >
                    Harmonize {ELEMENT_META[hearthItem.element].label}/{ELEMENT_META[seasonItem.element].label} Core
                  </button>
                </div>
              )}

              {/* Still allow feeding Forge with current Essence instead of awakening */}
              <button
                type="button"
                onClick={() => {
                  sound.shield();
                  onForgeEssence(selectedEssence, targetForgeId);
                }}
                className="flex w-full cursor-pointer items-center justify-between rounded-xl border border-orange-400/25 bg-[#241914] px-4 py-2.5 text-left text-xs transition hover:border-orange-300/65"
              >
                <span className="flex items-center gap-2 font-medium text-orange-200">
                  <Hammer className="h-3.5 w-3.5 text-orange-300" />
                  Invest {elMeta.label} into Forge ({forgeDef.name})
                </span>
                <span className="font-mono-num text-orange-300">
                  {forgeCurrentProgress + 1}/{forgeRequired}
                </span>
              </button>
            </div>
          )}

          {/* Awakened Core: Fuel Core (Grade-Gated), Multi-Essence Forge (0/3), High-Grade Seal Project (0/5–6) */}
          {!isUnawakened && (
            <div className="space-y-4">
              <button
                type="button"
                disabled={!nextGrade || !canFuelGrade}
                onClick={() => {
                  sound.craft();
                  onFuelCore(selectedEssence, reward.gradeIndex);
                }}
                className="flex w-full cursor-pointer flex-col rounded-xl border border-amber-400/35 bg-[#241b14] p-4 text-left transition hover:border-amber-300/75 hover:bg-[#2f2218] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <div className="flex w-full flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-amber-200 uppercase">
                    {!canFuelGrade && nextGrade ? (
                      <Lock className="h-3.5 w-3.5 text-rose-400" />
                    ) : (
                      <Flame className="h-3.5 w-3.5 text-amber-400" />
                    )}
                    Fuel Core{willBreakThrough ? ` · Breakthrough → ${nextGrade.label}!` : ''}
                  </div>
                  <span className="font-mono-num text-[11px] text-amber-300">
                    {!nextGrade
                      ? 'Peak Grade'
                      : !canFuelGrade
                        ? `Needs ${gradeLabel(reqFuelGrade)}+ Essence`
                        : `${core.fuel} → ${core.fuel + 1}/${grade.fuelNeeded} Fuel`}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-stone-300">
                  {!nextGrade ? (
                    'Your Core already stands at Jade (First Grade) Peak.'
                  ) : !canFuelGrade ? (
                    <span className="text-rose-200/90">
                      {atGradePeak
                        ? reqFuelGrade === 4
                          ? `You are at ${grade.label} Peak. Crossing into Jade requires a Jade Essence — found only inside The Mountain.`
                          : `You are at ${grade.label} Peak. Crossing into ${nextGrade.label} requires a ${gradeLabel(reqFuelGrade)}+ Grade Essence.`
                        : `This ${essenceGradeLabel} Essence cannot fuel a ${grade.label} Core. Gather Essences in ${grade.label}+ zones—or invest this Essence into the Forge.`}
                    </span>
                  ) : (
                    <>
                      {willBreakThrough
                        ? `Advances to ${nextGrade.label} Grade (+${nextGrade.maxHpBonus - grade.maxHpBonus} Max HP, +${nextGrade.maxEnergyBonus - grade.maxEnergyBonus} Energy).`
                        : `Advances your Core closer to ${nextGrade.label}.`}{' '}
                      {willGrantCard ? (
                        <strong className="text-amber-300">Unlocks a card choice now.</strong>
                      ) : (
                        <span className="text-stone-400">
                          Next card choice in {ESSENCES_PER_CARD - (core.fuelCardProgress + 1)} more Essence fed.
                        </span>
                      )}
                    </>
                  )}
                </p>
              </button>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    sound.shield();
                    onForgeEssence(selectedEssence, targetForgeId);
                  }}
                  className="flex cursor-pointer flex-col rounded-xl border border-orange-400/25 bg-[#241914] p-3.5 text-left transition hover:border-orange-300/70"
                >
                  <div className="flex w-full items-center justify-between gap-1.5 text-[11px] font-semibold tracking-wider text-orange-300 uppercase">
                    <span className="flex items-center gap-1.5">
                      <Hammer className="h-3.5 w-3.5" /> Forge Project
                    </span>
                    <span className="font-mono-num">
                      {forgeCurrentProgress} → {forgeCurrentProgress + 1}/{forgeRequired}
                    </span>
                  </div>
                  <div className="mt-1 text-xs font-semibold text-stone-100">
                    {forgeDef.name}
                    {forgeWillComplete ? ' · Crafts Now!' : ''}
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-stone-400">{forgeDef.summary}</p>
                </button>

                <button
                  type="button"
                  disabled={!sealDef || !sealGradeOk}
                  onClick={() => {
                    if (!sealDef || !sealGradeOk) return;
                    sound.victory();
                    onFeedSeal(selectedEssence, sealDef.id, reward.gradeIndex);
                  }}
                  className="flex cursor-pointer flex-col rounded-xl border border-emerald-400/25 bg-[#16201a] p-3.5 text-left transition hover:border-emerald-300/70 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <div className="flex w-full items-center justify-between gap-1.5 text-[11px] font-semibold tracking-wider text-emerald-300 uppercase">
                    <span className="flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5" /> Soul Seal Project
                    </span>
                    {sealDef && (
                      <span className="font-mono-num">
                        {sealProgress} → {sealGradeOk ? sealProgress + 1 : sealProgress}/{sealRequired}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 text-xs font-semibold text-stone-100">
                    {!sealDef
                      ? 'All Seals Etched'
                      : `${sealDef.name}${sealWillComplete ? ' · Etches Now!' : ''}`}
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-stone-400">
                    {!sealDef
                      ? 'Every Soul Seal relic for this life is etched.'
                      : !sealGradeOk
                        ? `Requires ${gradeLabel(sealDef.minGradeIndex)}+ Grade Essence (this is ${essenceGradeLabel}).`
                        : sealDef.summary}
                  </p>
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-200/10 bg-[#14100d] px-5 py-3">
          <span className="text-[11px] text-stone-400">
            {reward.fromHeld
              ? 'Absorbed inside your Vessel — keep stored to decide later.'
              : 'Absorb into your Vessel without committing yet.'}
          </span>
          {reward.fromHeld ? (
            <button
              type="button"
              onClick={() => {
                sound.click();
                onClose();
              }}
              className="cursor-pointer rounded-md border border-stone-600 px-3 py-1.5 text-xs font-medium text-stone-200 transition hover:border-stone-400"
            >
              Keep in Vessel
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                sound.absorb();
                onHoldEssence(selectedEssence, reward.gradeIndex);
              }}
              className="cursor-pointer rounded-md border border-amber-300/40 bg-[#2a2018] px-3 py-1.5 text-xs font-medium text-amber-100 transition hover:border-amber-300/80 hover:bg-[#38291e]"
            >
              Store in Vessel ({essenceGradeLabel})
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

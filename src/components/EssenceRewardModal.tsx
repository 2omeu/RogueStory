import { Flame, Hammer, Mountain, Sparkles } from 'lucide-react';
import { sound } from '../game/audio';
import { RECIPE_META } from '../game/data/cards';
import {
  ESSENCES_PER_CARD,
  FORGE_ITEMS,
  forgeItemForEssence,
  GRADE_SPECS,
  SOUL_SEALS,
} from '../game/data/progression';
import type { CoreState, EssenceElement, ForgeItemId, RecipeKey, SealId } from '../game/types';

export interface EssenceRewardPayload {
  source: string;
  options: EssenceElement[];
  fromHeld?: boolean;
}

interface EssenceRewardModalProps {
  reward: EssenceRewardPayload;
  selectedEssence: EssenceElement;
  core: CoreState;
  seals: SealId[];
  onSelectEssence: (e: EssenceElement) => void;
  onAnchorHearth: (e: EssenceElement) => void;
  onAnchorSeason: (e: EssenceElement) => void;
  onFuelCore: (essence: EssenceElement) => void;
  onForgeItem: (essence: EssenceElement, itemId: ForgeItemId) => void;
  onPressSeal: (essence: EssenceElement, sealId: SealId) => void;
  onHoldEssence: (essence: EssenceElement) => void;
  onClose: () => void;
}

export function EssenceRewardModal({
  reward,
  selectedEssence,
  core,
  seals,
  onSelectEssence,
  onAnchorHearth,
  onAnchorSeason,
  onFuelCore,
  onForgeItem,
  onPressSeal,
  onHoldEssence,
  onClose,
}: EssenceRewardModalProps) {
  const grade = GRADE_SPECS[Math.min(GRADE_SPECS.length - 1, Math.max(0, core.gradeIndex))];
  const nextGrade = GRADE_SPECS[core.gradeIndex + 1];
  const willBreakThrough = !!nextGrade && core.fuel + 1 >= grade.fuelNeeded;
  const willGrantCard = core.fuelCardProgress + 1 >= ESSENCES_PER_CARD;

  const hasFireItem = core.items.some((it) => it.id === 'ember_flask');
  const forgeItemId = forgeItemForEssence(selectedEssence, hasFireItem);
  const forgeDef = FORGE_ITEMS[forgeItemId];

  const availableSeals = (Object.keys(SOUL_SEALS) as SealId[]).filter((id) => !seals.includes(id));
  const nextSeal = availableSeals[0];
  const sealsUnlocked = core.gradeIndex >= 1;

  const isFire = selectedEssence === 'fire';
  const EssenceIcon = isFire ? Flame : Mountain;

  const anchoringHearth = !core.hearth;
  const anchoringSeason = !!core.hearth && !core.season;
  const previewRecipe: RecipeKey | null = anchoringSeason
    ? (`${core.hearth![0]}${selectedEssence[0]}` as RecipeKey)
    : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-amber-300/25 bg-[#181310] shadow-2xl">
        {/* Header */}
        <div className="border-b border-amber-200/12 px-5 py-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-medium tracking-wider text-amber-400 uppercase">
              <EssenceIcon className={`h-3.5 w-3.5 ${isFire ? 'text-orange-400' : 'text-amber-300'}`} />
              <span>{reward.source}</span>
            </div>
            <span className="font-mono-num text-[11px] text-stone-400">
              {grade.label} Core{nextGrade ? ` · Fuel ${core.fuel}/${grade.fuelNeeded}` : ' · Peak'}
            </span>
          </div>
          <h2 className="font-display mt-1 text-xl text-amber-50">
            {anchoringHearth
              ? 'Anchor Your Hearth'
              : anchoringSeason
                ? 'Anchor Your Season'
                : 'Channel This Essence'}
          </h2>
          <p className="mt-1 text-xs text-stone-400">
            {anchoringHearth
              ? 'Your first Essence defines what your Core energy fundamentally IS.'
              : anchoringSeason
                ? 'Your second Essence locks your build and opens your first Signature card choice.'
                : 'Fuel your Core toward the next Grade, feed the Forge, or etch a Seal tattoo.'}
          </p>
        </div>

        <div className="space-y-4 overflow-y-auto p-5">
          {reward.options.length > 1 && (
            <div>
              <div className="mb-2 text-[11px] font-medium text-stone-400">Choose condensed Essence</div>
              <div className="grid grid-cols-2 gap-2.5">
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
                          ? opt === 'fire'
                            ? 'border-orange-400 bg-[#3a2014] text-orange-100'
                            : 'border-amber-300 bg-[#2d251a] text-amber-100'
                          : 'border-stone-700 bg-[#201a16] text-stone-400 hover:border-stone-500'
                      }`}
                    >
                      {opt === 'fire' ? <Flame className="h-4 w-4 text-orange-400" /> : <Mountain className="h-4 w-4 text-amber-300" />}
                      {opt === 'fire' ? 'Fire Essence' : 'Earth Essence'}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Stage 1: Hearth */}
          {anchoringHearth && (
            <div className="rounded-xl border border-amber-300/25 bg-[#211a15] p-4">
              <div className="text-sm font-semibold text-amber-100">
                {isFire ? 'Fire Hearth — Transformative Substance' : 'Earth Hearth — Compressive Substance'}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-stone-300">
                {isFire
                  ? 'Your Core burns with reactive, consuming heat. Your next Essence will lock your Season and morphology.'
                  : 'Your Core anchors around solid, enduring mass. Your next Essence will lock your Season and morphology.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  sound.absorb();
                  onAnchorHearth(selectedEssence);
                }}
                className="mt-4 w-full cursor-pointer rounded-lg border border-orange-400/55 bg-[#b85a24] px-4 py-2.5 text-sm font-semibold text-amber-50 transition hover:bg-[#cf6a2d]"
              >
                Anchor {isFire ? 'Fire' : 'Earth'} Hearth
              </button>
            </div>
          )}

          {/* Stage 2: Season + First Signature Choice */}
          {anchoringSeason && previewRecipe && (
            <div className="rounded-xl border border-amber-300/30 bg-[#221a14] p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="font-display text-lg text-amber-100">{RECIPE_META[previewRecipe].morphology}</span>
                <span className="text-xs text-amber-300/90">{RECIPE_META[previewRecipe].label}</span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-stone-300">{RECIPE_META[previewRecipe].summary}</p>
              <p className="mt-3 rounded-lg border border-stone-700/60 bg-[#181310] px-3 py-2 text-xs text-amber-100/90">
                Locking your Season immediately opens your first card choice—exclusively from <strong className="text-amber-300">{RECIPE_META[previewRecipe].morphology} Signature</strong> cards.
              </p>
              <button
                type="button"
                onClick={() => {
                  sound.craft();
                  onAnchorSeason(selectedEssence);
                }}
                className="mt-4 w-full cursor-pointer rounded-lg border border-amber-300/60 bg-[#b85a24] px-4 py-2.5 text-sm font-semibold text-amber-50 transition hover:bg-[#cf6a2d]"
              >
                Lock {RECIPE_META[previewRecipe].morphology} Core
              </button>
            </div>
          )}

          {/* Stage 3: Fuel Core, Forge, or Seal Tattoo */}
          {!anchoringHearth && !anchoringSeason && (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => {
                  sound.craft();
                  onFuelCore(selectedEssence);
                }}
                className="flex w-full cursor-pointer flex-col rounded-xl border border-amber-400/35 bg-[#241b14] p-4 text-left transition hover:border-amber-300/75 hover:bg-[#2f2218]"
              >
                <div className="flex w-full flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-amber-200 uppercase">
                    <Flame className="h-3.5 w-3.5 text-amber-400" />
                    Fuel Core{willBreakThrough ? ` · Breakthrough → ${nextGrade.label}!` : ''}
                  </div>
                  <span className="font-mono-num text-[11px] text-amber-300">
                    {nextGrade ? `${core.fuel} → ${core.fuel + 1}/${grade.fuelNeeded} Fuel` : 'Peak Grade'}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-stone-300">
                  {willBreakThrough
                    ? `Advances to ${nextGrade.label} Grade (+${nextGrade.maxHpBonus - grade.maxHpBonus} Max HP, +${nextGrade.maxEnergyBonus - grade.maxEnergyBonus} Energy).`
                    : `Advances your Core closer to ${nextGrade?.label ?? 'peak mastery'}.`}
                  {' '}
                  {willGrantCard ? (
                    <strong className="text-amber-300">Unlocks a card choice now.</strong>
                  ) : (
                    <span className="text-stone-400">
                      Next card choice in {ESSENCES_PER_CARD - (core.fuelCardProgress + 1)} more Essence fed.
                    </span>
                  )}
                </p>
              </button>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    sound.shield();
                    onForgeItem(selectedEssence, forgeItemId);
                  }}
                  className="flex cursor-pointer flex-col rounded-xl border border-orange-400/25 bg-[#241914] p-3.5 text-left transition hover:border-orange-300/70"
                >
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-orange-300 uppercase">
                    <Hammer className="h-3.5 w-3.5" /> Feed Forge
                  </div>
                  <div className="mt-1 text-xs font-semibold text-stone-100">{forgeDef.name}</div>
                  <p className="mt-1 text-[11px] leading-snug text-stone-400">{forgeDef.summary}</p>
                </button>

                <button
                  type="button"
                  disabled={!sealsUnlocked || !nextSeal}
                  onClick={() => {
                    if (!nextSeal) return;
                    sound.victory();
                    onPressSeal(selectedEssence, nextSeal);
                  }}
                  className="flex cursor-pointer flex-col rounded-xl border border-emerald-400/25 bg-[#16201a] p-3.5 text-left transition hover:border-emerald-300/70 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold tracking-wider text-emerald-300 uppercase">
                    <Sparkles className="h-3.5 w-3.5" /> Etch Seal (Relic Tattoo)
                  </div>
                  <div className="mt-1 text-xs font-semibold text-stone-100">
                    {!sealsUnlocked
                      ? 'Reach Amber Grade'
                      : nextSeal
                        ? SOUL_SEALS[nextSeal].name
                        : 'All Seals Etched'}
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-stone-400">
                    {!sealsUnlocked
                      ? 'Fuel your Core twice to break through to Amber and unlock tattoo relics.'
                      : nextSeal
                        ? SOUL_SEALS[nextSeal].summary
                        : 'Every available Seal tattoo is already etched.'}
                  </p>
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-200/10 bg-[#14100d] px-5 py-3">
          <span className="text-[11px] text-stone-400">
            {reward.fromHeld
              ? 'Absorbed inside you — leave uncommitted to decide later.'
              : 'Absorb without committing yet to decide how to channel it later.'}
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
              Keep Uncommitted
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                sound.absorb();
                onHoldEssence(selectedEssence);
              }}
              className="cursor-pointer rounded-md border border-amber-300/40 bg-[#2a2018] px-3 py-1.5 text-xs font-medium text-amber-100 transition hover:border-amber-300/80 hover:bg-[#38291e]"
            >
              Absorb &amp; Decide Later
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

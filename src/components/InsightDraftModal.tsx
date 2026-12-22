import {
  ArrowRightFromLine,
  ArrowUpRight,
  CloudFog,
  Crosshair,
  Droplet,
  Droplets,
  Flame,
  Grid2x2,
  Heart,
  Mountain,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Wind,
  Zap,
} from 'lucide-react';
import { sound } from '../game/audio';
import { ATKS, cardLabel, ELEMENT_META, MOVES, RECIPE_META } from '../game/data/cards';
import type { CardDraftOption } from '../game/data/progression';
import type { AtkCardDef, CardPoolSource, EssenceElement, MoveCardDef, RecipeKey } from '../game/types';

export interface CardChoicePayload {
  mode: 'awakening' | 'fuel' | 'skip_retry';
  choices: CardDraftOption[];
}

interface CardChoiceModalProps {
  draft: CardChoicePayload;
  morphology: RecipeKey | null;
  hearth?: EssenceElement | null;
  season?: EssenceElement | null;
  onPickCard: (choice: CardDraftOption) => void;
  onSkip: () => void;
}

function sourceStyle(source: CardPoolSource, morphLabel: string) {
  if (source === 'fire') {
    return {
      label: 'Fire Pool',
      border: 'border-orange-500/45 hover:border-orange-300',
      bg: 'bg-[#2a1a14] hover:bg-[#382118]',
      text: 'text-orange-300',
      Icon: Flame,
    };
  }
  if (source === 'earth') {
    return {
      label: 'Earth Pool',
      border: 'border-amber-600/45 hover:border-amber-300',
      bg: 'bg-[#241f18] hover:bg-[#30291e]',
      text: 'text-amber-300',
      Icon: Mountain,
    };
  }
  if (source === 'water') {
    return {
      label: 'Water Pool',
      border: 'border-sky-500/45 hover:border-sky-300',
      bg: 'bg-[#122430] hover:bg-[#183142]',
      text: 'text-sky-300',
      Icon: Droplets,
    };
  }
  if (source === 'wind') {
    return {
      label: 'Wind Pool',
      border: 'border-teal-500/45 hover:border-teal-300',
      bg: 'bg-[#122725] hover:bg-[#183431]',
      text: 'text-teal-300',
      Icon: Wind,
    };
  }
  return {
    label: `${morphLabel} Signature`,
    border: 'border-sky-400/45 hover:border-sky-300',
    bg: 'bg-[#1a1f26] hover:bg-[#222a34]',
    text: 'text-sky-300',
    Icon: Sparkles,
  };
}

function renderStats(cardType: 'mv' | 'at', def: MoveCardDef | AtkCardDef) {
  if (cardType === 'mv') {
    const mv = def as MoveCardDef;
    return (
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 font-mono-num text-xs text-stone-100">
        {mv.r ? (
          <span className="flex items-center gap-1" title="Range">
            <Crosshair className="h-3.5 w-3.5 text-sky-300" />
            {mv.r}
          </span>
        ) : null}
        {mv.v ? (
          <span className="flex items-center gap-1" title="Speed">
            <Wind className="h-3.5 w-3.5 text-cyan-300" />
            {mv.v}
          </span>
        ) : null}
        {mv.block ? (
          <span className="flex items-center gap-1" title="Defense / Block">
            <Shield className="h-3.5 w-3.5 text-emerald-300" />
            {mv.block}
          </span>
        ) : null}
        {mv.heal ? (
          <span className="flex items-center gap-1 text-[11px] text-emerald-300" title="Restores HP">
            <Heart className="h-3.5 w-3.5" /> +{mv.heal}
          </span>
        ) : null}
        {mv.cleanse && (
          <span className="flex items-center gap-1 text-[11px] text-sky-200" title="Cleanses negative statuses">
            <Sparkles className="h-3.5 w-3.5" /> Cleanse
          </span>
        )}
        {mv.gainEn ? (
          <span className="flex items-center gap-1 text-[11px] text-amber-200" title="Restores Energy">
            <Zap className="h-3.5 w-3.5" /> +{mv.gainEn}
          </span>
        ) : null}
        {mv.jump && (
          <span className="flex items-center gap-1 text-[11px] text-sky-200" title="Airborne jump">
            <ArrowUpRight className="h-3.5 w-3.5" /> Air
          </span>
        )}
        {mv.trail && (
          <span className="flex items-center gap-1 text-[11px] text-orange-300" title="Leaves fire trail">
            <Flame className="h-3.5 w-3.5" /> Trail
          </span>
        )}
        {(mv.smokeSelf || mv.smokeOrigin) && (
          <span className="flex items-center gap-1 text-[11px] text-slate-300" title="Leaves Mist veil">
            <CloudFog className="h-3.5 w-3.5" /> Mist
          </span>
        )}
        {mv.rock && (
          <span className="flex items-center gap-1 text-[11px] text-amber-200" title="Raises basalt wall">
            <Mountain className="h-3.5 w-3.5" /> Wall
          </span>
        )}
        {mv.counter && (
          <span className="flex items-center gap-1 text-[11px] text-orange-200" title="Reflects melee damage">
            <RotateCcw className="h-3.5 w-3.5" /> Reflect
          </span>
        )}
      </div>
    );
  }

  const atk = def as AtkCardDef;
  const shapeLabel = atk.line
    ? atk.shape === 'cone'
      ? 'Cone'
      : atk.shape === 'T'
        ? 'T-Line'
        : 'Line'
    : atk.a > 0
      ? `AoE ${atk.a}`
      : atk.lob
        ? 'Arc'
        : null;

  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 font-mono-num text-xs text-stone-100">
      <span className="flex items-center gap-1 font-bold text-rose-200" title="Damage">
        <Swords className="h-3.5 w-3.5 text-rose-400" />
        {atk.d}
      </span>
      <span className="flex items-center gap-1" title="Range">
        <Crosshair className="h-3.5 w-3.5 text-amber-300" />
        {atk.r}
      </span>
      <span className="flex items-center gap-1" title="Speed">
        <Wind className="h-3.5 w-3.5 text-cyan-300" />
        {atk.v}
      </span>
      {shapeLabel && (
        <span className="flex items-center gap-1 text-[11px] text-amber-100" title="Area / Shape">
          <Grid2x2 className="h-3.5 w-3.5 text-amber-400" />
          {shapeLabel}
        </span>
      )}
      {atk.heal ? (
        <span className="flex items-center gap-1 text-[11px] text-emerald-300" title="Restores HP">
          <Heart className="h-3.5 w-3.5" /> +{atk.heal}
        </span>
      ) : null}
      {atk.fire && (
        <span className="flex items-center gap-1 text-[11px] text-orange-300" title="Ignites tiles">
          <Flame className="h-3.5 w-3.5" /> Fire
        </span>
      )}
      {atk.extinguish && (
        <span className="flex items-center gap-1 text-[11px] text-sky-300" title="Extinguishes fire">
          <Droplets className="h-3.5 w-3.5" /> Quench
        </span>
      )}
      {atk.smoke && (
        <span className="flex items-center gap-1 text-[11px] text-slate-300" title="Creates Mist veil">
          <CloudFog className="h-3.5 w-3.5" /> Mist
        </span>
      )}
      {atk.push && (
        <span className="flex items-center gap-1 text-[11px] text-stone-200" title="Push distance">
          <ArrowRightFromLine className="h-3.5 w-3.5 text-amber-200" /> Push {atk.push}
        </span>
      )}
      {atk.pull && (
        <span className="flex items-center gap-1 text-[11px] text-stone-200" title="Pull distance">
          <ArrowRightFromLine className="h-3.5 w-3.5 rotate-180 text-sky-200" /> Pull {atk.pull}
        </span>
      )}
      {atk.st?.stunned && (
        <span className="flex items-center gap-1 text-[11px] text-yellow-300" title="Applies Stun">
          <Sparkles className="h-3.5 w-3.5" /> Stun
        </span>
      )}
      {atk.st?.bleeding && (
        <span className="flex items-center gap-1 text-[11px] text-rose-300" title="Applies Bleed">
          <Droplet className="h-3.5 w-3.5" /> Bleed {atk.st.bleeding}
        </span>
      )}
      {atk.st?.poisoned && (
        <span className="flex items-center gap-1 text-[11px] text-emerald-300" title="Applies Poison">
          <Droplets className="h-3.5 w-3.5" /> Poison {atk.st.poisoned}
        </span>
      )}
      {atk.st?.slow && (
        <span className="flex items-center gap-1 text-[11px] text-sky-300" title="Applies Slow">
          Slow {atk.st.slow}
        </span>
      )}
      {atk.st?.weak && (
        <span className="flex items-center gap-1 text-[11px] text-pink-300" title="Applies Weak">
          Weak {atk.st.weak}
        </span>
      )}
    </div>
  );
}

export function InsightDraftModal({
  draft,
  morphology,
  hearth,
  season,
  onPickCard,
  onSkip,
}: CardChoiceModalProps) {
  const morphMeta = morphology ? RECIPE_META[morphology] : null;
  const dualLabel = hearth && season ? `${ELEMENT_META[hearth].label}/${ELEMENT_META[season].label}` : 'Build';
  const morphLabel = morphMeta ? morphMeta.morphology : dualLabel;

  const heading =
    draft.mode === 'awakening'
      ? morphMeta
        ? 'Choose Your First Signature'
        : 'Choose Your First Technique'
      : draft.mode === 'skip_retry'
        ? 'New Techniques Surface'
        : 'Choose a New Technique';

  const subtitle =
    draft.mode === 'awakening'
      ? morphMeta
        ? `Your ${morphLabel} Core has awakened. Pick one Signature card to anchor your deck (replaces a starter card when available).`
        : `Your ${dualLabel} Core is harmonized. Pick a technique from either Essence pool to anchor your deck.`
      : `Choose one card from your ${morphLabel} Signature or Essence pools. Color marks each card's origin; copies are valid.`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-3xl rounded-xl border border-amber-300/25 bg-[#171412] p-5 shadow-2xl">
        <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-amber-300 uppercase">
          <Sparkles className="h-3.5 w-3.5" />
          <span>{draft.mode === 'awakening' ? `${morphLabel} Awakening` : 'Core Resonance'}</span>
        </div>
        <h2 className="font-display mt-1 text-xl text-amber-50">{heading}</h2>
        <p className="mt-1 text-xs text-stone-400">{subtitle}</p>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {draft.choices.map((choice, idx) => {
            const def = choice.cardType === 'mv' ? MOVES[choice.cardId] : ATKS[choice.cardId];
            const style = sourceStyle(choice.source, morphLabel);
            const Icon = style.Icon;
            const isMove = choice.cardType === 'mv';

            return (
              <button
                key={`${choice.cardId}-${idx}`}
                type="button"
                onClick={() => {
                  sound.craft();
                  onPickCard(choice);
                }}
                className={`flex cursor-pointer flex-col rounded-xl border p-4 text-left transition ${style.border} ${style.bg}`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className={`flex items-center gap-1.5 text-[10px] font-semibold tracking-wider uppercase ${style.text}`}>
                    <Icon className="h-3 w-3 shrink-0" />
                    <span>{style.label}</span>
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      isMove ? 'bg-sky-500/20 text-sky-200' : 'bg-orange-500/20 text-orange-200'
                    }`}
                  >
                    {isMove ? 'Movement' : 'Attack'}
                  </span>
                </div>

                <div className="mt-2.5 flex w-full items-start justify-between gap-2">
                  <span className="text-base font-bold leading-tight text-amber-50">{cardLabel(choice.cardId)}</span>
                  <span
                    className={`flex shrink-0 items-center gap-0.5 font-mono-num text-sm font-bold ${
                      isMove ? 'text-sky-300' : 'text-orange-300'
                    }`}
                    title="Energy Cost"
                  >
                    <Zap className="h-4 w-4" />
                    {def.c}
                  </span>
                </div>

                {renderStats(choice.cardType, def)}

                <p className="mt-3 border-t border-white/10 pt-2 text-[11px] leading-snug text-stone-300/90">
                  {choice.note}
                </p>
              </button>
            );
          })}
        </div>

        {/* Icon legend matching battle cards */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-stone-800 pt-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-stone-400">
            <span className="flex items-center gap-1">
              <Zap className="h-3 w-3 text-amber-300" /> Energy
            </span>
            <span className="flex items-center gap-1">
              <Swords className="h-3 w-3 text-rose-400" /> Damage
            </span>
            <span className="flex items-center gap-1">
              <Crosshair className="h-3 w-3 text-amber-300" /> Range
            </span>
            <span className="flex items-center gap-1">
              <Wind className="h-3 w-3 text-cyan-300" /> Speed
            </span>
            <span className="flex items-center gap-1">
              <Shield className="h-3 w-3 text-emerald-300" /> Defense
            </span>
            <span className="flex items-center gap-1">
              <Grid2x2 className="h-3 w-3 text-amber-400" /> Area
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              sound.click();
              onSkip();
            }}
            className="cursor-pointer rounded-md border border-stone-700 px-3 py-1.5 text-xs text-stone-400 hover:text-stone-200"
          >
            Skip
          </button>
        </div>
      </div>
    </div>
  );
}

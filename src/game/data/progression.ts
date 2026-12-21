import type {
  CardPoolSource,
  CoreState,
  DeckType,
  EssenceElement,
  ForgeItemDef,
  ForgeItemId,
  GradeSpec,
  RecipeKey,
  SealDef,
  SealId,
} from '../types';
import { RECIPES } from './cards';

export const GRADE_SPECS: GradeSpec[] = [
  { index: 0, id: 'flint', label: 'Flint', rank: 'Gradeless', fuelNeeded: 2, maxHpBonus: 0, maxEnergyBonus: 0, regenBonus: 0 },
  { index: 1, id: 'amber', label: 'Amber', rank: 'Fourth Grade', fuelNeeded: 3, maxHpBonus: 4, maxEnergyBonus: 2, regenBonus: 1 },
  { index: 2, id: 'onyx', label: 'Onyx', rank: 'Third Grade', fuelNeeded: 4, maxHpBonus: 8, maxEnergyBonus: 4, regenBonus: 1 },
  { index: 3, id: 'gold', label: 'Gold', rank: 'Second Grade', fuelNeeded: 5, maxHpBonus: 12, maxEnergyBonus: 6, regenBonus: 2 },
  { index: 4, id: 'jade', label: 'Jade', rank: 'First Grade', fuelNeeded: 0, maxHpBonus: 18, maxEnergyBonus: 8, regenBonus: 2 },
];

export const ESSENCES_PER_CARD = 2;
export const OFF_POOL_CHANCE = 0.2;
export const HIDDEN_SKIP_PLAYS = 5;

export function createInitialCore(): CoreState {
  return {
    hearth: null,
    season: null,
    morphology: null,
    gradeIndex: 0,
    fuel: 0,
    fuelCardProgress: 0,
    fedEssences: [],
    heldEssences: { fire: 0, earth: 0 },
    cardsDrafted: 0,
    skipPending: false,
    skipPlays: 0,
    items: [],
  };
}

export interface CardDraftOption {
  cardId: string;
  cardType: DeckType;
  source: CardPoolSource;
  note: string;
}

export const BASIC_ESSENCE_POOLS: Record<EssenceElement, CardDraftOption[]> = {
  fire: [
    { cardId: 'flare', cardType: 'at', source: 'fire', note: 'Fast T-shape line burst (R3)' },
    { cardId: 'blast', cardType: 'at', source: 'fire', note: 'Arcing AoE explosion over cover' },
    { cardId: 'jet', cardType: 'mv', source: 'fire', note: 'Rapid 4-tile air leap (V6)' },
  ],
  earth: [
    { cardId: 'boulder', cardType: 'at', source: 'earth', note: 'Heavy arcing stone toss (R3)' },
    { cardId: 'tremor', cardType: 'at', source: 'earth', note: 'Cross AoE shockwave that stuns' },
    { cardId: 'wall', cardType: 'mv', source: 'earth', note: 'Raise a 5 HP stone barrier' },
  ],
};

function signatureOptions(morphology: RecipeKey): CardDraftOption[] {
  return RECIPES[morphology].map((c) => ({
    cardId: c.id,
    cardType: c.type,
    source: 'signature',
    note: c.desc,
  }));
}

function pickRandom<T>(list: T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

export function buildAwakeningDraft(morphology: RecipeKey): CardDraftOption[] {
  return signatureOptions(morphology);
}

export function buildFuelCardDraft(core: CoreState): CardDraftOption[] {
  const morph: RecipeKey = core.morphology ?? 'fe';
  const sigPool = signatureOptions(morph);

  // Build's basic essence pools (e.g. Fire+Fire -> ['fire'], Obsidian/Lava -> ['fire', 'earth'])
  const buildElements = Array.from(
    new Set<EssenceElement>([
      ...(core.hearth ? [core.hearth] : []),
      ...(core.season ? [core.season] : []),
    ]),
  );
  if (buildElements.length === 0) buildElements.push('fire', 'earth');

  // Off-build elements the player has actually fed into the Core
  const offPoolElements = Array.from(
    new Set(core.fedEssences.filter((el) => !buildElements.includes(el))),
  );

  // Slot 1: always offer 1 Signature card from the build
  const chosen: CardDraftOption[] = [];
  const usedIds = new Set<string>();
  const sigPick = pickRandom(sigPool);
  chosen.push(sigPick);
  usedIds.add(sigPick.cardId);

  const pickFromPool = (pool: CardDraftOption[]): CardDraftOption => {
    const fresh = pool.filter((opt) => !usedIds.has(opt.cardId));
    const source = fresh.length > 0 ? fresh : pool;
    return pickRandom(source);
  };

  // Slots 2 & 3: Basic essence pools of the build; 20% chance one slot pulls from a fed off-build essence pool
  const buildBasicPool = buildElements.flatMap((el) => BASIC_ESSENCE_POOLS[el]);
  const offBasicPool = offPoolElements.flatMap((el) => BASIC_ESSENCE_POOLS[el]);

  const rollOffPool = offBasicPool.length > 0 && Math.random() < OFF_POOL_CHANCE;
  if (rollOffPool) {
    const offPick = pickFromPool(offBasicPool);
    chosen.push(offPick);
    usedIds.add(offPick.cardId);
  }

  while (chosen.length < 3) {
    const pick = pickFromPool(buildBasicPool);
    chosen.push(pick);
    usedIds.add(pick.cardId);
  }

  return chosen;
}

export const FORGE_ITEMS: Record<ForgeItemId, ForgeItemDef> = {
  ember_flask: {
    id: 'ember_flask',
    name: 'Ember Flask',
    summary: 'Free in battle: strike nearest foe for 3 dmg and ignite their tile.',
  },
  basalt_tonic: {
    id: 'basalt_tonic',
    name: 'Basalt Tonic',
    summary: 'Free in battle: restore +5 HP and gain +2 shield if reacting.',
  },
  cinder_draught: {
    id: 'cinder_draught',
    name: 'Cinder Draught',
    summary: 'Free in battle: recover +4 Energy immediately.',
  },
};

export function forgeItemForEssence(essence: EssenceElement, hasFireItem: boolean): ForgeItemId {
  if (essence === 'fire') return hasFireItem ? 'cinder_draught' : 'ember_flask';
  return 'basalt_tonic';
}

export const SOUL_SEALS: Record<SealId, SealDef> = {
  seal_spark: {
    id: 'seal_spark',
    name: 'Kindled Tattoo',
    summary: 'Relic: begin every battle with +2 Energy.',
    short: '+2 Start En',
  },
  seal_granite: {
    id: 'seal_granite',
    name: 'Rooted Tattoo',
    summary: 'Relic: begin every battle/life with +4 Max HP.',
    short: '+4 Max HP',
  },
  seal_sight: {
    id: 'seal_sight',
    name: "Seeker's Tattoo",
    summary: 'Relic: draw +1 extra Attack card on Turn 1.',
    short: '+1 T1 Draw',
  },
  seal_quicksilver: {
    id: 'seal_quicksilver',
    name: 'Slipstream Tattoo',
    summary: 'Relic: +1 Reaction Speed on all dodges.',
    short: '+1 Dodge Spd',
  },
};

export function computePlayerBonuses(core: CoreState, seals: SealId[]) {
  const grade = GRADE_SPECS[Math.min(GRADE_SPECS.length - 1, Math.max(0, core.gradeIndex))];
  const sealSet = new Set(seals);
  return {
    grade,
    maxHpBonus: grade.maxHpBonus + (sealSet.has('seal_granite') ? 4 : 0),
    maxEnergyBonus: grade.maxEnergyBonus,
    startEnergyBonus: sealSet.has('seal_spark') ? 2 : 0,
    regenBonus: grade.regenBonus,
    dodgeSpeedBonus: sealSet.has('seal_quicksilver') ? 1 : 0,
    extraAtkDraw: sealSet.has('seal_sight') ? 1 : 0,
  };
}

export function pickBattleEssences(foeKeys: string[]): EssenceElement[] {
  const fireTypes = new Set(['bomber', 'summoner', 'elem_fire', 'curser']);
  let fireScore = 0;
  let earthScore = 0;
  foeKeys.forEach((k) => {
    if (fireTypes.has(k)) fireScore += 1;
    else earthScore += 1;
  });
  if (foeKeys.length >= 2) {
    return ['fire', 'earth'];
  }
  if (fireScore > earthScore) return ['fire'];
  if (earthScore > fireScore) return ['earth'];
  return [Math.random() < 0.5 ? 'fire' : 'earth'];
}

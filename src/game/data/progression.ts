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
  { index: 0, id: 'flint', label: 'Flint', rank: 'Gradeless', fuelNeeded: 3, maxHpBonus: 0, maxEnergyBonus: 0, regenBonus: 0 },
  { index: 1, id: 'amber', label: 'Amber', rank: 'Fourth Grade', fuelNeeded: 5, maxHpBonus: 4, maxEnergyBonus: 2, regenBonus: 1 },
  { index: 2, id: 'onyx', label: 'Onyx', rank: 'Third Grade', fuelNeeded: 7, maxHpBonus: 8, maxEnergyBonus: 4, regenBonus: 1 },
  { index: 3, id: 'gold', label: 'Gold', rank: 'Second Grade', fuelNeeded: 9, maxHpBonus: 12, maxEnergyBonus: 6, regenBonus: 2 },
  { index: 4, id: 'jade', label: 'Jade', rank: 'First Grade', fuelNeeded: 0, maxHpBonus: 18, maxEnergyBonus: 8, regenBonus: 2 },
];

export const ESSENCES_PER_CARD = 2;
export const OFF_POOL_CHANCE = 0.2;
export const HIDDEN_SKIP_PLAYS = 5;
export const FORGE_ESSENCES_REQUIRED = 3;

export function gradeLabel(gradeIndex: number): string {
  const clamped = Math.min(GRADE_SPECS.length - 1, Math.max(0, gradeIndex));
  return GRADE_SPECS[clamped].label;
}

export function isCoreAtGradePeak(coreGradeIndex: number, currentFuel: number): boolean {
  const clamped = Math.min(GRADE_SPECS.length - 1, Math.max(0, coreGradeIndex));
  const grade = GRADE_SPECS[clamped];
  if (!GRADE_SPECS[clamped + 1]) return false;
  return currentFuel >= Math.max(0, grade.fuelNeeded - 1);
}

export function requiredEssenceGradeToFuel(coreGradeIndex: number, currentFuel: number): number {
  const clamped = Math.min(GRADE_SPECS.length - 1, Math.max(0, coreGradeIndex));
  if (!GRADE_SPECS[clamped + 1]) return clamped;
  return isCoreAtGradePeak(clamped, currentFuel) ? clamped + 1 : clamped;
}

export function canFuelCoreWithGrade(
  coreGradeIndex: number,
  essenceGradeIndex: number,
  currentFuel = 0,
): boolean {
  if (!GRADE_SPECS[coreGradeIndex + 1]) return false;
  return essenceGradeIndex >= requiredEssenceGradeToFuel(coreGradeIndex, currentFuel);
}

const ZONE_GRADE_MIX_WEIGHTS: Record<number, number[]> = {
  0: [100],
  1: [42, 58],
  2: [18, 34, 48],
  3: [10, 20, 30, 40],
  4: [0, 0, 10, 25, 65],
};

export function rollEssenceGradeInZone(zoneGradeIndex: number, minGrade = 0): number {
  const maxG = Math.max(0, Math.min(4, Math.floor(zoneGradeIndex)));
  const minG = Math.max(0, Math.min(maxG, Math.floor(minGrade)));
  const weights = ZONE_GRADE_MIX_WEIGHTS[maxG] ?? [100];
  let total = 0;
  for (let g = minG; g <= maxG; g++) total += weights[g] ?? 10;
  if (total <= 0) return maxG;
  let roll = Math.random() * total;
  for (let g = minG; g <= maxG; g++) {
    roll -= weights[g] ?? 10;
    if (roll <= 0) return g;
  }
  return maxG;
}

export function scaleWeakByGrade(gradeIndex: number): { turns: number; power: number } {
  const g = Math.max(0, Math.min(4, Math.floor(gradeIndex)));
  if (g === 0) return { turns: 1, power: 1 }; // Flint: 1 turn, -1 dmg
  if (g === 1) return { turns: 2, power: 1 }; // Amber: +1 turn, -1 dmg
  if (g === 2) return { turns: 3, power: 2 }; // Onyx: +2 turns, -2 dmg
  if (g === 3) return { turns: 3, power: 3 }; // Gold: +2 turns, -3 dmg
  return { turns: 4, power: 3 }; // Jade: 4 turns, -3 dmg
}

export function scaleTempShieldByGrade(gradeIndex: number): { turns: number; defense: number } {
  const g = Math.max(0, Math.min(4, Math.floor(gradeIndex)));
  if (g === 0) return { turns: 1, defense: 1 }; // Flint: 1 turn, +1 def
  if (g === 1) return { turns: 2, defense: 1 }; // Amber: +1 turn, +1 def
  if (g === 2) return { turns: 3, defense: 2 }; // Onyx: +2 turns, +2 def
  if (g === 3) return { turns: 3, defense: 3 }; // Gold: +2 turns, +3 def
  return { turns: 4, defense: 3 }; // Jade: 4 turns, +3 def
}

export function createInitialCore(): CoreState {
  return {
    hearth: null,
    season: null,
    morphology: null,
    gradeIndex: 0,
    fuel: 0,
    fuelCardProgress: 0,
    fedEssences: [],
    heldEssences: [],
    forgeProject: null,
    seals: [],
    sealProject: null,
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
  water: [
    { cardId: 'hydro_jet', cardType: 'at', source: 'water', note: 'R3 hydro beam · Push 2 & extinguishes fire' },
    { cardId: 'tidal_surge', cardType: 'mv', source: 'water', note: 'Fluid R2 surge · D-1 Shield & Heal +2 HP' },
    { cardId: 'mending_mist', cardType: 'mv', source: 'water', note: 'Barrier D-2 · Cleanse debuffs & drop Mist' },
  ],
  wind: [
    { cardId: 'sweeping_gust', cardType: 'at', source: 'wind', note: 'Fast R2 wide cone · 1 dmg & Push 1 (V5)' },
    { cardId: 'vacuum_pull', cardType: 'at', source: 'wind', note: 'Long R3 line gust · Pull 2 inward (V5)' },
    { cardId: 'gale_step', cardType: 'mv', source: 'wind', note: 'Rapid R3 air vault · +1 Energy refund (V5)' },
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

export function buildDualPoolDraft(hearth: EssenceElement, season: EssenceElement): CardDraftOption[] {
  const combined = [...BASIC_ESSENCE_POOLS[hearth], ...BASIC_ESSENCE_POOLS[season]];
  const chosen: CardDraftOption[] = [];
  const used = new Set<string>();
  const hFirst = pickRandom(BASIC_ESSENCE_POOLS[hearth]);
  chosen.push(hFirst);
  used.add(hFirst.cardId);

  const sPool = BASIC_ESSENCE_POOLS[season].filter((opt) => !used.has(opt.cardId));
  const sPick = pickRandom(sPool.length ? sPool : BASIC_ESSENCE_POOLS[season]);
  chosen.push(sPick);
  used.add(sPick.cardId);

  const rem = combined.filter((opt) => !used.has(opt.cardId));
  chosen.push(pickRandom(rem.length ? rem : combined));
  return chosen;
}

export function buildFuelCardDraft(core: CoreState): CardDraftOption[] {
  const buildElements = Array.from(
    new Set<EssenceElement>([
      ...(core.hearth ? [core.hearth] : []),
      ...(core.season ? [core.season] : []),
    ]),
  );
  if (buildElements.length === 0) buildElements.push('fire', 'earth');

  const offPoolElements = Array.from(
    new Set(core.fedEssences.filter((el) => !buildElements.includes(el))),
  );

  const chosen: CardDraftOption[] = [];
  const usedIds = new Set<string>();

  const pickFromPool = (pool: CardDraftOption[]): CardDraftOption => {
    const fresh = pool.filter((opt) => !usedIds.has(opt.cardId));
    const source = fresh.length > 0 ? fresh : pool;
    return pickRandom(source);
  };

  if (core.morphology) {
    const sigPick = pickRandom(signatureOptions(core.morphology));
    chosen.push(sigPick);
    usedIds.add(sigPick.cardId);
  }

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
  tide_phial: {
    id: 'tide_phial',
    name: 'Tide Phial',
    summary: 'Free in battle: restore +4 HP and cleanse all negative statuses.',
  },
  gale_feather: {
    id: 'gale_feather',
    name: 'Gale Feather',
    summary: 'Free in battle: gain +2 Energy and draw 1 Move + 1 Attack card.',
  },
};

export function forgeItemForEssence(essence: EssenceElement, hasFireItem: boolean): ForgeItemId {
  if (essence === 'fire') return hasFireItem ? 'cinder_draught' : 'ember_flask';
  if (essence === 'water') return 'tide_phial';
  if (essence === 'wind') return 'gale_feather';
  return 'basalt_tonic';
}

export const SOUL_SEALS: Record<SealId, SealDef> = {
  seal_spark: {
    id: 'seal_spark',
    name: 'Kindled Tattoo',
    summary: 'Relic: begin every battle this life with +2 Energy. Requires 5 Amber+ Essences.',
    short: '+2 Start En',
    required: 5,
    minGradeIndex: 1,
  },
  seal_granite: {
    id: 'seal_granite',
    name: 'Rooted Tattoo',
    summary: 'Relic: gain +4 Max HP for this life. Requires 5 Amber+ Essences.',
    short: '+4 Max HP',
    required: 5,
    minGradeIndex: 1,
  },
  seal_sight: {
    id: 'seal_sight',
    name: "Seeker's Tattoo",
    summary: 'Relic: draw +1 extra Attack card on Turn 1 this life. Requires 6 Onyx+ Essences.',
    short: '+1 T1 Draw',
    required: 6,
    minGradeIndex: 2,
  },
  seal_quicksilver: {
    id: 'seal_quicksilver',
    name: 'Slipstream Tattoo',
    summary: 'Relic: +1 Reaction Speed on all dodges this life. Requires 6 Onyx+ Essences.',
    short: '+1 Dodge Spd',
    required: 6,
    minGradeIndex: 2,
  },
};

export function computePlayerBonuses(core: CoreState) {
  const grade = GRADE_SPECS[Math.min(GRADE_SPECS.length - 1, Math.max(0, core.gradeIndex))];
  const sealSet = new Set(core.seals);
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

export function pickBattleEssences(foeKeys: string[], siteElements?: EssenceElement[]): EssenceElement[] {
  const allowed: EssenceElement[] =
    siteElements && siteElements.length > 0 ? Array.from(new Set(siteElements)) : ['fire', 'earth'];

  if (allowed.length >= 2 && foeKeys.length >= 2) {
    return allowed.slice(0, 2);
  }

  if (allowed.length === 1) {
    return [allowed[0]];
  }

  const fireAffinity = new Set(['bomber', 'summoner', 'elem_fire', 'curser']);
  const waterAffinity = new Set(['healer', 'curser']);
  const windAffinity = new Set(['archer', 'rogue']);

  const scores: Record<EssenceElement, number> = { fire: 0, earth: 0, water: 0, wind: 0 };
  foeKeys.forEach((k) => {
    if (fireAffinity.has(k)) scores.fire += 1;
    else scores.earth += 1;
    if (waterAffinity.has(k)) scores.water += 1;
    if (windAffinity.has(k)) scores.wind += 1;
  });

  const sorted = [...allowed].sort((a, b) => scores[b] - scores[a]);
  if (scores[sorted[0]] > scores[sorted[1]]) return [sorted[0]];
  return [allowed[Math.floor(Math.random() * allowed.length)]];
}

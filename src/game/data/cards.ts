import type {
  AtkCardDef,
  DeckCounts,
  EssenceElement,
  MoveCardDef,
  ObstacleDef,
  RecipeCardInfo,
  RecipeKey,
  RecipeMeta,
  StatusKey,
} from '../types';

export const GRID_SIZE = 6;
export const FIRE_DMG = 2;
export const PLAYER_MAX_HP = 20;
export const AMBUSH_CHANCE = 0.35;

export const PLAYER_ENERGY = { start: 6, max: 12, regen: 3 };
export const ENEMY_ENERGY = { start: 2, max: 4, regen: 1 };

export const CORE_GRADES = [
  { id: 'flint', label: 'Flint', rank: 'Gradeless', note: 'Raw Hearth and Season flow. Base Grade Essences fuel progression.' },
  { id: 'amber', label: 'Amber', rank: 'Fourth Grade', note: 'Expanded reserves and refined flow through Frames.' },
  { id: 'onyx', label: 'Onyx', rank: 'Third Grade', note: 'Denser energetic quality; heavier techniques become sustainable.' },
  { id: 'gold', label: 'Gold', rank: 'Second Grade', note: 'Awakening threshold. Dying outside the Mountain risks transformation.' },
  { id: 'jade', label: 'Jade', rank: 'First Grade', note: 'Complete domain. Attainable only inside the Mountain.' },
] as const;

export const ELEMENT_CODES: Record<EssenceElement, 'f' | 'e' | 'w' | 'a'> = {
  fire: 'f',
  earth: 'e',
  water: 'w',
  wind: 'a',
};

export const ELEMENT_META: Record<
  EssenceElement,
  { label: string; substance: string; hearthNote: string; textClass: string; borderClass: string }
> = {
  fire: {
    label: 'Fire',
    substance: 'Transformative Substance',
    hearthNote: 'Your Core burns with reactive, consuming heat.',
    textClass: 'text-orange-300',
    borderClass: 'border-orange-400/50',
  },
  earth: {
    label: 'Earth',
    substance: 'Compressive Substance',
    hearthNote: 'Your Core anchors around solid, enduring mass.',
    textClass: 'text-amber-300',
    borderClass: 'border-amber-300/50',
  },
  water: {
    label: 'Water',
    substance: 'Restorative Substance',
    hearthNote: 'Your Core flows with mending, cleansing vitality and pressure.',
    textClass: 'text-sky-300',
    borderClass: 'border-sky-400/50',
  },
  wind: {
    label: 'Wind',
    substance: 'Kinetic Substance',
    hearthNote: 'Your Core moves with effortless displacement, speed, and pull.',
    textClass: 'text-teal-300',
    borderClass: 'border-teal-400/50',
  },
};

export const MOVES: Record<string, MoveCardDef> = {
  walk: { id: 'walk', n: 'Walk', r: 1, c: 0, v: 0, fixed: true, king: true },
  run: { id: 'run', n: 'Run', r: 2, c: 2, v: 3, block: 1 },
  jump: { id: 'jump', n: 'Jump', r: 3, c: 3, v: 4, block: 1, jump: true, air: true },
  guard: { id: 'guard', n: 'Guard', c: 2, block: 2, kind: 'barrier' },
  jet: { id: 'jet', n: 'Jet', r: 4, c: 3, v: 6, block: 1, jump: true, air: true },
  lava_river: { id: 'lava_river', n: 'Lava River', r: 3, c: 2, v: 2, block: 1, trail: 1 },
  wall: { id: 'wall', n: 'Stone Wall', r: 2, c: 2, kind: 'barrier', rock: 1, rockHp: 5 },
  counter: { id: 'counter', n: 'Counter', c: 2, block: 3, counter: true, kind: 'barrier' },
  tidal_surge: { id: 'tidal_surge', n: 'Tidal Surge', r: 2, c: 2, v: 4, block: 1, heal: 2 },
  mending_mist: { id: 'mending_mist', n: 'Mending Mist', c: 2, block: 2, cleanse: true, smokeSelf: true, kind: 'barrier' },
  gale_step: { id: 'gale_step', n: 'Gale Step', r: 3, c: 2, v: 5, jump: true, air: true, gainEn: 1 },
  vapor_burst: { id: 'vapor_burst', n: 'Vapor Burst', r: 3, c: 2, v: 5, jump: true, air: true, smokeOrigin: true },
  ember_dash: { id: 'ember_dash', n: 'Ember Dash', r: 4, c: 3, v: 5, jump: true, air: true, trail: 1 },
  quagmire_step: { id: 'quagmire_step', n: 'Quagmire Step', r: 2, c: 3, v: 3, block: 2, heal: 2, cleanse: true },
  mist_glide: { id: 'mist_glide', n: 'Mist Glide', r: 3, c: 2, v: 5, jump: true, air: true, cleanse: true, smokeOrigin: true },
};

export const ATKS: Record<string, AtkCardDef> = {
  strike: { id: 'strike', n: 'Strike', r: 1, a: 0, d: 1, c: 2, v: 3 },
  shove: { id: 'shove', n: 'Shove', r: 1, a: 0, d: 1, c: 2, v: 3, push: 1 },
  throw_kunai: { id: 'throw_kunai', n: 'Throw Kunai', r: 2, a: 0, d: 1, c: 2, v: 3 },
  flare: { id: 'flare', n: 'Flare', r: 3, a: 0, d: 2, c: 2, v: 5, line: true, shape: 'T' },
  blast: { id: 'blast', n: 'Blast', r: 3, a: 1, d: 3, c: 4, v: 2, lob: true },
  boulder: { id: 'boulder', n: 'Boulder', r: 3, a: 0, d: 4, c: 3, v: 2, lob: true },
  tremor: { id: 'tremor', n: 'Tremor', r: 1, a: 1, self: 1, d: 2, c: 3, v: 2, st: { stunned: 1 } },
  magma_jet: { id: 'magma_jet', n: 'Magma Jet', r: 4, a: 0, d: 3, c: 3, v: 4, line: true, fire: 1 },
  eruption: { id: 'eruption', n: 'Eruption', r: 3, a: 1, d: 4, c: 5, v: 2, fire: 1, lob: true },
  slash: { id: 'slash', n: 'Slash', r: 1, a: 0, d: 3, c: 2, v: 5 },
  shards: { id: 'shards', n: 'Shards', r: 2, a: 0, d: 1, c: 2, v: 5, line: true, shape: 'cone', st: { bleeding: 2 } },
  hydro_jet: { id: 'hydro_jet', n: 'Hydro Jet', r: 3, a: 0, d: 1, c: 2, v: 4, line: true, push: 2, extinguish: true },
  undertow: { id: 'undertow', n: 'Undertow', r: 3, a: 0, d: 2, c: 3, v: 4, line: true, pull: 2, st: { slow: 1 } },
  sweeping_gust: { id: 'sweeping_gust', n: 'Sweeping Gust', r: 2, a: 0, d: 1, c: 2, v: 5, line: true, shape: 'cone', push: 1 },
  vacuum_pull: { id: 'vacuum_pull', n: 'Vacuum Pull', r: 3, a: 0, d: 1, c: 2, v: 5, line: true, pull: 2 },
  cyclone: { id: 'cyclone', n: 'Cyclone', r: 2, a: 1, d: 1, c: 3, v: 5, lob: true, pull: 1, st: { weak: 1 } },
  scald_cone: { id: 'scald_cone', n: 'Scald Cone', r: 2, a: 0, d: 2, c: 2, v: 4, line: true, shape: 'cone', smoke: 1, st: { weak: 1 } },
  geyser: { id: 'geyser', n: 'Geyser', r: 3, a: 1, d: 3, c: 4, v: 3, lob: true, push: 1, extinguish: true },
  firestorm: { id: 'firestorm', n: 'Firestorm', r: 3, a: 0, d: 2, c: 3, v: 5, line: true, shape: 'T', fire: 1, push: 1 },
  backdraft: { id: 'backdraft', n: 'Backdraft', r: 3, a: 0, d: 2, c: 2, v: 4, line: true, pull: 2 },
  mud_lob: { id: 'mud_lob', n: 'Mud Lob', r: 3, a: 1, d: 2, c: 3, v: 2, lob: true, st: { slow: 2, weak: 1 } },
  bog_snare: { id: 'bog_snare', n: 'Bog Snare', r: 3, a: 0, d: 2, c: 3, v: 3, line: true, pull: 1, st: { poisoned: 2 } },
  squall_line: { id: 'squall_line', n: 'Squall Line', r: 3, a: 0, d: 2, c: 3, v: 4, line: true, shape: 'T', push: 2, extinguish: true, st: { slow: 1 } },
  cloudburst: { id: 'cloudburst', n: 'Cloudburst', r: 3, a: 1, d: 2, c: 3, v: 4, lob: true, heal: 2, st: { weak: 1 } },
};

export const DEFAULT_DECK: DeckCounts = {
  mv: { run: 2, jump: 2, guard: 2 },
  at: { strike: 3, shove: 2, throw_kunai: 2 },
};

export const BASIC_CARDS: Record<string, { name: string; type: 'mv' | 'at' }> = {
  run: { name: MOVES.run.n, type: 'mv' },
  jump: { name: MOVES.jump.n, type: 'mv' },
  guard: { name: MOVES.guard.n, type: 'mv' },
  strike: { name: ATKS.strike.n, type: 'at' },
  shove: { name: ATKS.shove.n, type: 'at' },
  throw_kunai: { name: ATKS.throw_kunai.n, type: 'at' },
};

export const RECIPE_META: Record<RecipeKey, RecipeMeta> = {
  ff: {
    key: 'ff',
    label: 'Fire Hearth · Fire Season',
    hearth: 'fire',
    season: 'fire',
    morphology: 'Conflagration',
    summary: 'Self-amplifying combustion and explosive momentum.',
  },
  ee: {
    key: 'ee',
    label: 'Earth Hearth · Earth Season',
    hearth: 'earth',
    season: 'earth',
    morphology: 'Permanence',
    summary: 'Heavy compression, unmoving barriers, and seismic impact.',
  },
  ww: {
    key: 'ww',
    label: 'Water Hearth · Water Season',
    hearth: 'water',
    season: 'water',
    morphology: 'Abyss',
    summary: 'Tidal restoration, pushing hydro-jets, and crushing undertow.',
  },
  aa: {
    key: 'aa',
    label: 'Wind Hearth · Wind Season',
    hearth: 'wind',
    season: 'wind',
    morphology: 'Tempest',
    summary: 'Weightless mobility, energy sustain, and sweeping cyclone control.',
  },
  fe: {
    key: 'fe',
    label: 'Fire Hearth · Earth Season',
    hearth: 'fire',
    season: 'earth',
    morphology: 'Obsidian',
    summary: 'Transformative heat constrained into razor blades and swift counterforce.',
  },
  ef: {
    key: 'ef',
    label: 'Earth Hearth · Fire Season',
    hearth: 'earth',
    season: 'fire',
    morphology: 'Lava',
    summary: 'Solid mass expressed with explosive ignition and burning trails.',
  },
  fw: {
    key: 'fw',
    label: 'Fire Hearth · Water Season',
    hearth: 'fire',
    season: 'water',
    morphology: 'Steam',
    summary: 'Scalding vapor cones, blinding smoke vaults, and pressurized geysers.',
  },
  fa: {
    key: 'fa',
    label: 'Fire Hearth · Wind Season',
    hearth: 'fire',
    season: 'wind',
    morphology: 'Wildfire',
    summary: 'Fanned flames, vacuuming backdraft pulls, and airborne fire trails.',
  },
  ew: {
    key: 'ew',
    label: 'Earth Hearth · Water Season',
    hearth: 'earth',
    season: 'water',
    morphology: 'Mire',
    summary: 'Weighted mudslides, toxic bog snares, and cleansing mineral steps.',
  },
  wa: {
    key: 'wa',
    label: 'Water Hearth · Wind Season',
    hearth: 'water',
    season: 'wind',
    morphology: 'Monsoon',
    summary: 'Storm-front T-sweeps, mending cloudbursts, and cleansing mist glides.',
  },
};

export const RECIPES: Record<RecipeKey, RecipeCardInfo[]> = {
  ff: [
    { id: 'flare', recipe: 'ff', name: ATKS.flare.n, type: 'at', desc: 'Fast line strike (range 3) that fans into a T hitting 3 tiles at the tip.' },
    { id: 'blast', recipe: 'ff', name: ATKS.blast.n, type: 'at', desc: 'Arcing AoE blast over obstacles; heavy cost and slow speed.' },
    { id: 'jet', recipe: 'ff', name: MOVES.jet.n, type: 'mv', desc: 'Rapid propulsion leap across 4 tiles over obstacles and fire.' },
  ],
  ee: [
    { id: 'boulder', recipe: 'ee', name: ATKS.boulder.n, type: 'at', desc: 'Hurls a heavy stone over obstacles for high damage; slow.' },
    { id: 'tremor', recipe: 'ee', name: ATKS.tremor.n, type: 'at', desc: 'Cross AoE around a chosen tile (including yours) that stuns.' },
    { id: 'wall', recipe: 'ee', name: MOVES.wall.n, type: 'mv', desc: 'Raises a 5 HP rock (range 2). In reaction, blocks the line and pushes adjacent foes back.' },
  ],
  ww: [
    { id: 'hydro_jet', recipe: 'ww', name: ATKS.hydro_jet.n, type: 'at', desc: 'Pressurized R3 beam pushing foes 2 tiles and extinguishing fire.' },
    { id: 'tidal_surge', recipe: 'ww', name: MOVES.tidal_surge.n, type: 'mv', desc: 'Fluid step/dodge (R2, D-1) that restores +2 HP.' },
    { id: 'undertow', recipe: 'ww', name: ATKS.undertow.n, type: 'at', desc: 'Long R3 tide that pulls targets 2 tiles inward and applies Slow.' },
  ],
  aa: [
    { id: 'sweeping_gust', recipe: 'aa', name: ATKS.sweeping_gust.n, type: 'at', desc: 'Fast R2 cone fan pushing grouped enemies 1 tile back.' },
    { id: 'gale_step', recipe: 'aa', name: MOVES.gale_step.n, type: 'mv', desc: 'Swift R3 air vault over obstacles that refunds +1 Energy.' },
    { id: 'cyclone', recipe: 'aa', name: ATKS.cyclone.n, type: 'at', desc: 'Whirling AoE pulling outer targets toward the center and applying Weak.' },
  ],
  fe: [
    { id: 'slash', recipe: 'fe', name: ATKS.slash.n, type: 'at', desc: 'Fast close-range cut with high damage.' },
    { id: 'shards', recipe: 'fe', name: ATKS.shards.n, type: 'at', desc: 'Funnel ahead (1 tile then 3); inflicts 2 Bleed and stops on rock.' },
    { id: 'counter', recipe: 'fe', name: MOVES.counter.n, type: 'mv', desc: 'Reaction barrier (D-3) that reflects damage to melee attackers.' },
  ],
  ef: [
    { id: 'magma_jet', recipe: 'ef', name: ATKS.magma_jet.n, type: 'at', desc: 'Long line attack (range 4) that ignites its entire path.' },
    { id: 'eruption', recipe: 'ef', name: ATKS.eruption.n, type: 'at', desc: 'Devastating slow AoE lob that leaves the blast zone burning.' },
    { id: 'lava_river', recipe: 'ef', name: MOVES.lava_river.n, type: 'mv', desc: 'Steady march (range 3) leaving a blazing trail behind.' },
  ],
  fw: [
    { id: 'scald_cone', recipe: 'fw', name: ATKS.scald_cone.n, type: 'at', desc: 'Blistering vapor cone leaving Mist over targets and applying Weak.' },
    { id: 'vapor_burst', recipe: 'fw', name: MOVES.vapor_burst.n, type: 'mv', desc: 'Fast R3 air jump that drops blinding Mist on your departure tile.' },
    { id: 'geyser', recipe: 'fw', name: ATKS.geyser.n, type: 'at', desc: 'High-impact AoE lob blasting enemies outward and extinguishing fire.' },
  ],
  fa: [
    { id: 'firestorm', recipe: 'fa', name: ATKS.firestorm.n, type: 'at', desc: 'R3 T-line burst that ignites the strike zone and pushes foes back.' },
    { id: 'backdraft', recipe: 'fa', name: ATKS.backdraft.n, type: 'at', desc: 'Vacuum line strike yanking distant foes 2 tiles toward you.' },
    { id: 'ember_dash', recipe: 'fa', name: MOVES.ember_dash.n, type: 'mv', desc: 'Airborne 4-tile sprint leaving a blazing fire trail along your path.' },
  ],
  ew: [
    { id: 'mud_lob', recipe: 'ew', name: ATKS.mud_lob.n, type: 'at', desc: 'Heavy bog lob inflicting Slow 2 and Weak 1 across an AoE.' },
    { id: 'bog_snare', recipe: 'ew', name: ATKS.bog_snare.n, type: 'at', desc: 'R3 mire tether pulling enemies 1 tile closer and inflicting Poison 2.' },
    { id: 'quagmire_step', recipe: 'ew', name: MOVES.quagmire_step.n, type: 'mv', desc: 'Armored R2 slide (D-2) that heals +2 HP and cleanses debuffs.' },
  ],
  wa: [
    { id: 'squall_line', recipe: 'wa', name: ATKS.squall_line.n, type: 'at', desc: 'R3 T-wave that shoves targets 2 tiles, extinguishes fire, and slows.' },
    { id: 'cloudburst', recipe: 'wa', name: ATKS.cloudburst.n, type: 'at', desc: 'R3 storm AoE that weakens enemies and restores +2 HP to you.' },
    { id: 'mist_glide', recipe: 'wa', name: MOVES.mist_glide.n, type: 'mv', desc: 'Swift R3 air glide that cleanses debuffs and leaves Mist behind.' },
  ],
};

export const KNOWN_MIXED_CORE_PAIRS: ReadonlyArray<[EssenceElement, EssenceElement]> = [
  ['fire', 'earth'],
  ['fire', 'water'],
  ['fire', 'wind'],
  ['earth', 'water'],
  ['water', 'wind'],
];

export function makeRecipeKey(hearth: EssenceElement, season: EssenceElement): RecipeKey | null {
  const candidate = `${ELEMENT_CODES[hearth]}${ELEMENT_CODES[season]}`;
  return candidate in RECIPE_META ? (candidate as RecipeKey) : null;
}

export const CARD_INFO: Record<string, RecipeCardInfo> = {};
Object.values(RECIPES).flat().forEach((c) => {
  CARD_INFO[c.id] = c;
});

export const OBS: Record<'stone' | 'stalagmite', ObstacleDef> = {
  stone: { n: 'Basalt', glyph: 'B', hp: 6 },
  stalagmite: { n: 'Stalagmite', glyph: 'S', hp: 4 },
};

export const STATUS_META: Record<StatusKey, { label: string; short: string; color: string }> = {
  slow: { label: 'Slow', short: 'SLW', color: '#9ab0c7' },
  stunned: { label: 'Stun', short: 'STN', color: '#f0b93c' },
  bleeding: { label: 'Bleed', short: 'BLD', color: '#e85f6e' },
  poisoned: { label: 'Poison', short: 'PSN', color: '#6dd17b' },
  blinded: { label: 'Blind', short: 'BLN', color: '#c0cbd6' },
  weak: { label: 'Weak', short: 'WEK', color: '#d682a4' },
};

export function cardLabel(id: string): string {
  return BASIC_CARDS[id]?.name || CARD_INFO[id]?.name || MOVES[id]?.n || ATKS[id]?.n || id;
}

export interface CardElementAffinity {
  primary: EssenceElement | 'neutral';
  secondary?: EssenceElement;
}

const PURE_BASIC_ELEMENT: Record<string, EssenceElement> = {
  flare: 'fire',
  blast: 'fire',
  jet: 'fire',
  boulder: 'earth',
  tremor: 'earth',
  wall: 'earth',
  hydro_jet: 'water',
  tidal_surge: 'water',
  mending_mist: 'water',
  sweeping_gust: 'wind',
  vacuum_pull: 'wind',
  gale_step: 'wind',
};

export function cardElementAffinity(id: string): CardElementAffinity {
  const pure = PURE_BASIC_ELEMENT[id];
  if (pure) return { primary: pure };
  const info = CARD_INFO[id];
  if (info) {
    const meta = RECIPE_META[info.recipe];
    if (meta) {
      if (meta.hearth === meta.season) return { primary: meta.hearth };
      return { primary: meta.hearth, secondary: meta.season };
    }
  }
  return { primary: 'neutral' };
}

export function cloneDeck(deck: DeckCounts = DEFAULT_DECK): DeckCounts {
  return {
    mv: { ...deck.mv },
    at: { ...deck.at },
  };
}

import type {
  AtkCardDef,
  DeckCounts,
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

export const MOVES: Record<string, MoveCardDef> = {
  walk: { id: 'walk', n: 'Walk', r: 1, c: 0, v: 0, fixed: true, king: true },
  run: { id: 'run', n: 'Run', r: 2, c: 2, v: 3, block: 1 },
  jump: { id: 'jump', n: 'Jump', r: 3, c: 3, v: 4, block: 1, jump: true, air: true },
  guard: { id: 'guard', n: 'Guard', c: 2, block: 2, kind: 'barrier' },
  jet: { id: 'jet', n: 'Jet', r: 4, c: 3, v: 6, block: 1, jump: true, air: true },
  lava_river: { id: 'lava_river', n: 'Lava River', r: 3, c: 2, v: 2, block: 1, trail: 1 },
  wall: { id: 'wall', n: 'Stone Wall', r: 2, c: 2, kind: 'barrier', rock: 1, rockHp: 5 },
  counter: { id: 'counter', n: 'Counter', c: 2, block: 3, counter: true, kind: 'barrier' },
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
  fe: {
    key: 'fe',
    label: 'Fire Hearth · Earth Season',
    hearth: 'fire',
    season: 'earth',
    morphology: 'Obsidian',
    summary: 'Transformative heat constrained into burning trails and persistent terrain.',
  },
  ef: {
    key: 'ef',
    label: 'Earth Hearth · Fire Season',
    hearth: 'earth',
    season: 'fire',
    morphology: 'Lava',
    summary: 'Solid mass expressed with explosive sharpness and swift counterforce.',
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
};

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
  return BASIC_CARDS[id]?.name || CARD_INFO[id]?.name || id;
}

export function cloneDeck(deck: DeckCounts = DEFAULT_DECK): DeckCounts {
  return {
    mv: { ...deck.mv },
    at: { ...deck.at },
  };
}

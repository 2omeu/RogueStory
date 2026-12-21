import type { CaveNode, CaveNodeType, CaveState, DeckCounts } from './types';

export const CAVE_TREE: Record<number, number[]> = {
  0: [1, 2],
  1: [3, 4],
  2: [5, 6],
  3: [7],
  4: [],
  5: [8],
  6: [9],
  7: [10],
  8: [11],
  9: [],
  10: [],
  11: [],
};

const NODE_POS: Record<number, [number, number]> = {
  0: [50, 91],
  1: [32, 74],
  2: [68, 74],
  3: [20, 56],
  4: [42, 56],
  5: [58, 56],
  6: [80, 56],
  7: [20, 36],
  8: [58, 36],
  9: [80, 36],
  10: [20, 16],
  11: [58, 16],
};

const CHAMBER_NAMES: Record<CaveNodeType, string[]> = {
  entry: ['Caldera Mouth'],
  battle: ['Ash Gallery', 'Shattered Vein', 'Ember Pit', 'Obsidian Fault', 'Cinder Hollow', 'Basalt Shelf'],
  essenceFire: ['Fire Vein', 'Magma Pocket', 'Brimstone Fissure'],
  essenceEarth: ['Earth Vein', 'Slate Seam', 'Deep Root Cavern'],
  exit: ['Sunlit Ascent'],
};

const CHAMBER_DESC: Record<CaveNodeType, string> = {
  entry: 'Warm air rises from below. The basalt walls remember older footfalls.',
  battle: 'Corrupted echoes linger in this chamber. Defeat them to open the passage onward.',
  essenceFire: 'A concentrated seam of Fire Essence pulses within the cracked rock.',
  essenceEarth: 'Dense Earth Essence crystallizes along the fault, cold and patient.',
  exit: 'Cool wind brushes your face. A narrow shaft climbs back to the valley floor.',
};

function computeDepths(): Record<number, number> {
  const depths: Record<number, number> = { 0: 0 };
  const queue = [0];
  while (queue.length) {
    const id = queue.shift()!;
    for (const next of CAVE_TREE[id] ?? []) {
      depths[next] = (depths[id] ?? 0) + 1;
      queue.push(next);
    }
  }
  return depths;
}

function buildLinks(): Record<number, number[]> {
  const links: Record<number, number[]> = {};
  for (let i = 0; i < 12; i++) links[i] = [];
  for (const [k, children] of Object.entries(CAVE_TREE)) {
    const parent = Number(k);
    for (const child of children) {
      links[parent].push(child);
      links[child].push(parent);
    }
  }
  return links;
}

export function createCaveState(): CaveState {
  const depths = computeDepths();
  const links = buildLinks();

  // Assign chamber types while ensuring the v31 constraints:
  // both branches ending at 10 and 11 contain at least 2 battles,
  // and at least 2 essence veins lie at depth >= 2.
  const branchLeft = [1, 3, 7, 10];
  const branchRight = [2, 5, 8, 11];
  const sideNodes = [4, 6, 9];

  const types: Record<number, CaveNodeType> = { 0: 'entry' };

  let valid = false;
  for (let attempt = 0; attempt < 60 && !valid; attempt++) {
    for (let i = 1; i < 12; i++) {
      types[i] = 'battle';
    }

    // Guarantees an exit on one of the deep ends (10 or 11) and optionally a vein on the other
    const exitId = Math.random() < 0.5 ? 10 : 11;
    types[exitId] = 'exit';

    const pool: CaveNodeType[] = ['essenceFire', 'essenceEarth', 'essenceFire', 'essenceEarth', 'battle', 'battle', 'battle', 'battle', 'battle', 'battle'];
    // Shuffle pool
    for (let i = pool.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    const candidates = [...branchLeft, ...branchRight, ...sideNodes].filter((id) => id !== exitId);
    candidates.forEach((id, idx) => {
      types[id] = pool[idx] ?? 'battle';
    });

    const countBattles = (ids: number[]) => ids.filter((id) => types[id] === 'battle').length;
    const deepEssences = Object.keys(types)
      .map(Number)
      .filter((id) => depths[id] >= 2 && (types[id] === 'essenceFire' || types[id] === 'essenceEarth')).length;

    const leftOk = countBattles(branchLeft) >= 2;
    const rightOk = countBattles(branchRight) >= 2;
    if (leftOk && rightOk && deepEssences >= 2) {
      valid = true;
    }
  }

  if (!valid) {
    // Deterministic safe fallback matching all constraints
    types[1] = 'battle';
    types[2] = 'battle';
    types[3] = 'essenceFire';
    types[4] = 'essenceEarth';
    types[5] = 'essenceEarth';
    types[6] = 'essenceFire';
    types[7] = 'battle';
    types[8] = 'battle';
    types[9] = 'battle';
    types[10] = 'exit';
    types[11] = 'battle';
  }

  const nameCounter: Record<CaveNodeType, number> = {
    entry: 0,
    battle: 0,
    essenceFire: 0,
    essenceEarth: 0,
    exit: 0,
  };

  const nodes: CaveNode[] = [];
  for (let i = 0; i < 12; i++) {
    const type = types[i];
    const [x, y] = NODE_POS[i];
    const names = CHAMBER_NAMES[type];
    const name = names[nameCounter[type] % names.length];
    nameCounter[type] += 1;
    nodes.push({
      id: i,
      x,
      y,
      type,
      name,
      desc: CHAMBER_DESC[type],
      links: links[i] ?? [],
      depth: depths[i] ?? 0,
    });
  }

  return {
    nodes,
    currentNode: 0,
    visited: [0],
    revealed: [0, ...(links[0] ?? [])],
    completedBattles: [],
    depletedEssenceNodes: [],
    lastNote: 'You descend into the Caldera. Adjacent chambers stir in the dark.',
  };
}

export function getCaveNode(cave: CaveState, id: number): CaveNode | undefined {
  return cave.nodes.find((n) => n.id === id);
}

export function revealAdjacentNodes(cave: CaveState, nodeId: number): number[] {
  const node = getCaveNode(cave, nodeId);
  if (!node) return cave.revealed;
  const set = new Set(cave.revealed);
  set.add(nodeId);
  node.links.forEach((id) => set.add(id));
  return Array.from(set);
}

export function canMoveToNode(cave: CaveState, targetId: number): boolean {
  if (targetId === cave.currentNode) return false;
  const current = getCaveNode(cave, cave.currentNode);
  if (!current) return false;
  if (!current.links.includes(targetId)) return false;
  // Cannot step deeper past an uncompleted battle node
  if (current.type === 'battle' && !cave.completedBattles.includes(current.id)) {
    const target = getCaveNode(cave, targetId);
    if (target && target.depth > current.depth) return false;
  }
  return true;
}

export function deckTotal(deck: DeckCounts): number {
  const mvCount = Object.values(deck.mv).reduce((s, n) => s + n, 0);
  const atCount = Object.values(deck.at).reduce((s, n) => s + n, 0);
  return mvCount + atCount;
}

export function deckRows(counts: Record<string, number>): Array<{ key: string; count: number }> {
  return Object.entries(counts)
    .filter(([, count]) => count > 0)
    .map(([key, count]) => ({ key, count }));
}

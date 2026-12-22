import type { CaveNode, CaveNodeType, CaveState, DeckCounts, EssenceElement, QuadrantId } from './types';

const MOUNTAIN_TREE: Record<number, number[]> = {
  0: [1, 2],
  1: [3, 4],
  2: [4, 5],
  3: [6],
  4: [6, 7],
  5: [7],
  6: [8],
  7: [9],
  8: [10],
  9: [10],
  10: [],
};

const MOUNTAIN_POS: Record<number, [number, number]> = {
  0: [50, 92],
  1: [34, 78],
  2: [66, 78],
  3: [22, 62],
  4: [50, 62],
  5: [78, 62],
  6: [34, 45],
  7: [66, 45],
  8: [36, 29],
  9: [64, 29],
  10: [50, 15],
};

const ELEMENT_TO_NODE: Record<EssenceElement, CaveNodeType> = {
  fire: 'essenceFire',
  earth: 'essenceEarth',
  water: 'essenceWater',
  wind: 'essenceWind',
};

const CHAMBER_NAMES: Record<CaveNodeType, string[]> = {
  entry: ['Threshold'],
  battle: [
    'Echo Gallery',
    'Shattered Vein',
    'Hollow Shelf',
    'Cracked Passage',
    'Drift Basin',
    'Deep Reach',
    'Scorched Vault',
  ],
  essenceFire: ['Fire Vein', 'Magma Pocket', 'Brimstone Fissure'],
  essenceEarth: ['Earth Vein', 'Slate Seam', 'Deep Root Cavern'],
  essenceWater: ['Water Vein', 'Tidal Well', 'Spring Cistern'],
  essenceWind: ['Wind Vein', 'Draft Funnel', 'Zephyr Arch'],
  boss: ['Zone Sovereign Sanctum'],
  exit: ['Sunlit Ascent'],
};

const CHAMBER_DESC: Record<CaveNodeType, string> = {
  entry: 'Echoing air rises from the depths. Only the Entrance or the final Exit leads back to the continent.',
  battle: 'Corrupted echoes linger in this chamber. Defeat them to open the passage onward.',
  essenceFire: 'A concentrated seam of Fire Essence pulses within the cracked rock.',
  essenceEarth: 'Dense Earth Essence crystallizes along the fault, cold and patient.',
  essenceWater: 'Luminous Water Essence pools in clear ripples along the basin.',
  essenceWind: 'Sharp Wind Essence hums in rushing currents through narrow stone channels.',
  boss: 'Above the cloud sea stands the Peak Guardian. Vanquish the Sentinel to break free from the birth-and-death cycle.',
  exit: 'Open sky awaits above. Claim a Passage Key here to unseal quadrant gates and return safely to the continent.',
};

const GOLD_BOSS_DESC =
  'A crowned Zone Sovereign guards the inner sanctum. Vanquish it to unseal the Exit and claim this region’s Elemental Mountain Key.';

const GOLD_EXIT_DESC =
  'The Gold Sovereign has fallen. Reaching this sunlit shrine attunes both a Passage Key and this region’s Elemental Mountain Key.';

function computeDepths(tree: Record<number, number[]>): Record<number, number> {
  const depths: Record<number, number> = { 0: 0 };
  const queue = [0];
  while (queue.length) {
    const id = queue.shift()!;
    for (const next of tree[id] ?? []) {
      if (depths[next] === undefined) {
        depths[next] = (depths[id] ?? 0) + 1;
        queue.push(next);
      }
    }
  }
  return depths;
}

function buildLinks(count: number, tree: Record<number, number[]>): Record<number, number[]> {
  const links: Record<number, number[]> = {};
  for (let i = 0; i < count; i++) links[i] = [];
  for (const [k, children] of Object.entries(tree)) {
    const parent = Number(k);
    for (const child of children) {
      if (!links[parent].includes(child)) links[parent].push(child);
      if (!links[child].includes(parent)) links[child].push(parent);
    }
  }
  return links;
}

function jitter(amount: number): number {
  return Math.round((Math.random() * 2 - 1) * amount);
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function laneXs(count: number): number[] {
  if (count === 1) return [50];
  if (count === 2) return [28 + jitter(4), 72 + jitter(4)];
  return [18 + jitter(3), 50 + jitter(3), 82 + jitter(3)];
}

export interface CreateCaveOptions {
  siteId?: string;
  siteName?: string;
  quadrant?: QuadrantId;
  gradeIndex?: number;
  elements?: EssenceElement[];
  intro?: string;
}

export function createMountainCaveState(): CaveState {
  const depths = computeDepths(MOUNTAIN_TREE);
  const links = buildLinks(11, MOUNTAIN_TREE);
  const types: CaveNodeType[] = [
    'entry',
    'battle',
    'battle',
    'essenceFire',
    'battle',
    'essenceWater',
    'battle',
    'battle',
    'essenceEarth',
    'essenceWind',
    'boss',
  ];
  const names: string[] = [
    'Mountain Threshold',
    'First Cloud Stair',
    'Wind-Scoured Ridge',
    'Jade Fire Fissure',
    'Hall of Four Winds',
    'Jade Spring Hollow',
    'Inner Jade Sanctum',
    'Skyward Colonnade',
    'Jade Earth Vault',
    'Jade Gale Spire',
    'The Highest Peak',
  ];

  const nodes: CaveNode[] = types.map((type, i) => ({
    id: i,
    x: MOUNTAIN_POS[i][0],
    y: MOUNTAIN_POS[i][1],
    type,
    name: names[i],
    desc:
      type === 'boss'
        ? CHAMBER_DESC.boss
        : type === 'entry'
          ? 'The four-key seal opens behind you. Ancient First-Grade stairs climb toward the cloud-crowned Peak.'
          : CHAMBER_DESC[type],
    links: links[i] ?? [],
    depth: depths[i] ?? 0,
  }));

  return {
    siteId: 'mt_peak',
    siteName: 'Central Mountain Peak',
    quadrant: 'mountain',
    gradeIndex: 4,
    isMountain: true,
    elements: ['fire', 'earth', 'water', 'wind'],
    nodes,
    currentNode: 0,
    visited: [0],
    revealed: [0, ...(links[0] ?? [])],
    completedBattles: [],
    depletedEssenceNodes: [],
    keyGranted: false,
    lastNote: 'Entered the Central Mountain Range. Climb to the Highest Peak and face the Peak Guardian.',
  };
}

export function createCaveState(opts?: CreateCaveOptions): CaveState {
  const siteId = opts?.siteId ?? 'caldera';
  const siteName = opts?.siteName ?? 'The Caldera';
  const quadrant = opts?.quadrant ?? 'nw';
  const gradeIndex = opts?.gradeIndex ?? 0;
  const isGold = gradeIndex === 3;
  const elements: EssenceElement[] =
    opts?.elements && opts.elements.length > 0 ? Array.from(new Set(opts.elements)) : ['fire', 'earth'];

  const elNodeTypes = elements.map((el) => ELEMENT_TO_NODE[el]);

  // Procedural parameters:
  // - Depth 3 or 4 (Gold always 4 so Sovereign sits at depth 3 before exit at depth 4)
  // - Depth 1 always has 2-3 branching nodes, ALL of type 'battle'
  // - Middle depths mix Essence veins (guaranteeing zone elements) and battle chambers
  // - Exit sits at final depth; player can only leave from entry or exit
  const maxDepth = isGold ? 4 : Math.random() < 0.5 ? 3 : 4;
  const layerCounts: number[] = [];
  layerCounts[0] = 1; // Entry
  layerCounts[1] = Math.random() < 0.65 ? 2 : 3; // Branching first choices (all battles)

  if (maxDepth === 3) {
    layerCounts[2] = Math.random() < 0.45 ? 3 : 2;
    layerCounts[3] = 1; // Exit
  } else {
    layerCounts[2] = Math.random() < 0.5 ? 3 : 2;
    layerCounts[3] = isGold ? 1 : Math.random() < 0.35 ? 3 : 2; // Boss on Gold, 2-3 chambers otherwise
    layerCounts[4] = 1; // Exit
  }

  const layerNodeIds: number[][] = [];
  let nextId = 0;
  for (let d = 0; d <= maxDepth; d++) {
    const ids: number[] = [];
    for (let i = 0; i < layerCounts[d]; i++) {
      ids.push(nextId++);
    }
    layerNodeIds.push(ids);
  }

  const totalNodes = nextId;
  const forwardTree: Record<number, number[]> = {};
  for (let i = 0; i < totalNodes; i++) forwardTree[i] = [];

  // Connect adjacent layers with branching forward topology ensuring:
  // - every node in layer d has >= 1 forward edge
  // - every node in layer d+1 has >= 1 incoming edge
  // - extra cross-branching edges without messy crossings
  for (let d = 0; d < maxDepth; d++) {
    const cur = layerNodeIds[d];
    const nxt = layerNodeIds[d + 1];

    if (cur.length === 1) {
      nxt.forEach((cid) => forwardTree[cur[0]].push(cid));
      continue;
    }
    if (nxt.length === 1) {
      cur.forEach((pid) => forwardTree[pid].push(nxt[0]));
      continue;
    }

    const inCount = new Array(nxt.length).fill(0);
    cur.forEach((pid, pi) => {
      const primaryIdx = Math.min(nxt.length - 1, Math.round((pi * (nxt.length - 1)) / Math.max(1, cur.length - 1)));
      forwardTree[pid].push(nxt[primaryIdx]);
      inCount[primaryIdx] += 1;

      // Occasional branching diagonal link to adjacent lane
      if (Math.random() < 0.45) {
        const altCandidates: number[] = [];
        if (primaryIdx > 0) altCandidates.push(primaryIdx - 1);
        if (primaryIdx < nxt.length - 1) altCandidates.push(primaryIdx + 1);
        if (altCandidates.length > 0) {
          const altIdx = altCandidates[(Math.random() * altCandidates.length) | 0];
          if (!forwardTree[pid].includes(nxt[altIdx])) {
            forwardTree[pid].push(nxt[altIdx]);
            inCount[altIdx] += 1;
          }
        }
      }
    });

    // Guarantee every child in nxt has at least one parent
    nxt.forEach((cid, ci) => {
      if (inCount[ci] === 0) {
        const nearestParentIdx = Math.min(
          cur.length - 1,
          Math.round((ci * (cur.length - 1)) / Math.max(1, nxt.length - 1)),
        );
        const pid = cur[nearestParentIdx];
        if (!forwardTree[pid].includes(cid)) {
          forwardTree[pid].push(cid);
        }
      }
    });
  }

  // Assign chamber types
  const nodeTypes: Record<number, CaveNodeType> = {
    0: 'entry',
    [layerNodeIds[maxDepth][0]]: 'exit',
  };

  // All first-choice nodes (depth 1) are ALWAYS battle
  layerNodeIds[1].forEach((id) => {
    nodeTypes[id] = 'battle';
  });

  if (isGold) {
    // Gold Zone Sovereign Boss right before exit
    const bossId = layerNodeIds[maxDepth - 1][0];
    nodeTypes[bossId] = 'boss';
  }

  // Middle chambers (depths 2 .. maxDepth-1, excluding Gold boss)
  const middleIds: number[] = [];
  for (let d = 2; d < maxDepth; d++) {
    if (isGold && d === maxDepth - 1) continue;
    middleIds.push(...layerNodeIds[d]);
  }

  // Guarantee at least one vein for each element in the zone (min 2 total if space allows)
  const requiredVeins: CaveNodeType[] =
    elNodeTypes.length >= 2
      ? [elNodeTypes[0], elNodeTypes[1]]
      : middleIds.length >= 3
        ? [elNodeTypes[0], elNodeTypes[0]]
        : [elNodeTypes[0]];

  const midPool: CaveNodeType[] = [...requiredVeins];
  while (midPool.length < middleIds.length) {
    if (Math.random() < 0.55) {
      midPool.push('battle');
    } else {
      midPool.push(elNodeTypes[(Math.random() * elNodeTypes.length) | 0]);
    }
  }
  const shuffledMid = shuffle(midPool);
  middleIds.forEach((id, idx) => {
    nodeTypes[id] = shuffledMid[idx];
  });

  // Compute coordinates cleanly per depth with safe top/bottom padding for node buttons
  const yStops = maxDepth === 3 ? [86, 62, 38, 16] : [88, 69, 50, 32, 16];
  const positions: Record<number, [number, number]> = {};
  for (let d = 0; d <= maxDepth; d++) {
    const ids = layerNodeIds[d];
    const xs = laneXs(ids.length);
    ids.forEach((id, idx) => {
      const jy = d === 0 || d === maxDepth || (isGold && d === maxDepth - 1) ? 0 : jitter(2);
      positions[id] = [xs[idx], yStops[d] + jy];
    });
  }

  const links = buildLinks(totalNodes, forwardTree);
  const depths = computeDepths(forwardTree);

  const nameCounter: Record<CaveNodeType, number> = {
    entry: 0,
    battle: 0,
    essenceFire: 0,
    essenceEarth: 0,
    essenceWater: 0,
    essenceWind: 0,
    boss: 0,
    exit: 0,
  };

  const nodes: CaveNode[] = [];
  for (let i = 0; i < totalNodes; i++) {
    const type = nodeTypes[i] ?? 'battle';
    const [x, y] = positions[i];
    const names = CHAMBER_NAMES[type];
    const name = type === 'entry' ? `${siteName} Mouth` : names[nameCounter[type] % names.length];
    nameCounter[type] += 1;

    let desc = CHAMBER_DESC[type];
    if (type === 'boss') {
      desc = GOLD_BOSS_DESC;
    } else if (type === 'exit' && isGold) {
      desc = GOLD_EXIT_DESC;
    }

    nodes.push({
      id: i,
      x,
      y,
      type,
      name,
      desc,
      links: links[i] ?? [],
      depth: depths[i] ?? 0,
    });
  }

  return {
    siteId,
    siteName,
    quadrant,
    gradeIndex,
    elements,
    nodes,
    currentNode: 0,
    visited: [0],
    revealed: [0, ...(links[0] ?? [])],
    completedBattles: [],
    depletedEssenceNodes: [],
    keyGranted: false,
    lastNote: opts?.intro ?? `Entered ${siteName}. Hostile echoes guard every forward passage.`,
  };
}

export function isEssenceNodeType(t: CaveNodeType): boolean {
  return t === 'essenceFire' || t === 'essenceEarth' || t === 'essenceWater' || t === 'essenceWind';
}

export function nodeEssenceElement(t: CaveNodeType): EssenceElement | null {
  if (t === 'essenceFire') return 'fire';
  if (t === 'essenceEarth') return 'earth';
  if (t === 'essenceWater') return 'water';
  if (t === 'essenceWind') return 'wind';
  return null;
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
  if ((current.type === 'battle' || current.type === 'boss') && !cave.completedBattles.includes(current.id)) {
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

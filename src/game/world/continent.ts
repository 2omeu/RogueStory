import { createCaveState, createMountainCaveState } from '../cave';
import { KNOWN_MIXED_CORE_PAIRS, makeRecipeKey } from '../data/cards';
import type {
  BirthTreeSpec,
  CaveState,
  ContinentSiteSpec,
  CrossingSpec,
  EssenceElement,
  QuadrantId,
  WorldRunState,
} from '../types';

export const WORLD_W = 5400;
export const WORLD_H = 3800;

export const WEST_CLIFF_X = 180;
export const EAST_WALL_X = 5210;
export const NORTH_PEAK_Y = 260;
export const SOUTH_COAST_Y = 3600;

// Spine dividing West and East outside the Central Mountain Basin
export const SPINE_X = 2700;
export const SPINE_HALF_W = 74;

// Central Mountain Range ellipse geometry
export const MT_CX = 2700;
export const MT_CY = 1900;
export const MT_INNER_RX = 430;
export const MT_INNER_RY = 340;
export const MT_RING_RX = 560;
export const MT_RING_RY = 450;

export function mountainNormDist(x: number, y: number): number {
  return Math.hypot((x - MT_CX) / MT_RING_RX, (y - MT_CY) / MT_RING_RY);
}

export function isInMountainInner(x: number, y: number): boolean {
  return Math.hypot((x - MT_CX) / MT_INNER_RX, (y - MT_CY) / MT_INNER_RY) < 1;
}

export function isInMountainRingWall(x: number, y: number): boolean {
  const outer = Math.hypot((x - MT_CX) / MT_RING_RX, (y - MT_CY) / MT_RING_RY);
  const inner = Math.hypot((x - MT_CX) / MT_INNER_RX, (y - MT_CY) / MT_INNER_RY);
  return outer <= 1 && inner >= 1;
}

// Wide River (West side: x from 0..MT_CX) separating NW and SW
export const westRiverY = (x: number) =>
  1920 + Math.sin(x * 0.0024) * 52 + Math.cos(x * 0.0058) * 18;

// Frontier Wall & Scorched Escarpment (East side) separating NE and SE
export const EAST_WALL_DIVIDER_Y = 1890;

// Offshore SW Sea Bay isolating Tidal Island Shrine
export const isInSwBayWater = (x: number, y: number): boolean => {
  if (x > 1280 || y < 2760) return false;
  // Island landmass around (640, 3260)
  const islandDist = Math.hypot((x - 640) * 0.85, (y - 3260) * 1.12);
  if (islandDist < 225) return false;
  const bayEdgeX = 1240 - Math.max(0, 3040 - y) * 1.45;
  return x < bayEdgeX && y > 2780;
};

export const KEY_BY_QUADRANT: Record<Exclude<QuadrantId, 'mountain'>, EssenceElement> = {
  nw: 'fire',
  ne: 'wind',
  sw: 'water',
  se: 'earth',
};

export const QUADRANT_META: Record<
  QuadrantId,
  { name: string; subtitle: string; themeColor: string; keyElement?: EssenceElement }
> = {
  nw: {
    name: 'Ashen Wastes',
    subtitle: 'Volcanic Caldera · Fire Key Domain',
    themeColor: '#ff8a3d',
    keyElement: 'fire',
  },
  ne: {
    name: 'Howling Crags',
    subtitle: 'High Mesas · Wind Key Domain',
    themeColor: '#5eead4',
    keyElement: 'wind',
  },
  sw: {
    name: 'Tidal Basin',
    subtitle: 'Flooded Mangroves & Isles · Water Key Domain',
    themeColor: '#38bdf8',
    keyElement: 'water',
  },
  se: {
    name: 'Steaming Coast',
    subtitle: 'Geothermal Terraces · Earth Key Domain',
    themeColor: '#f2b857',
    keyElement: 'earth',
  },
  mountain: {
    name: 'Central Mountain',
    subtitle: 'First-Grade Domain · The Highest Peak',
    themeColor: '#34d399',
  },
};

export const BIRTH_TREES: BirthTreeSpec[] = [
  {
    id: 'bt_nw',
    name: 'Cinder-Root Birth-Tree',
    quadrant: 'nw',
    x: 640,
    y: 1240,
    flavor: 'Wild ash-bark roots drinking warmth beneath the caldera ridge.',
  },
  {
    id: 'bt_ne',
    name: 'Gale-Bough Birth-Tree',
    quadrant: 'ne',
    x: 4720,
    y: 660,
    flavor: 'Wind-bent canopy anchored atop pale limestone crags.',
  },
  {
    id: 'bt_sw',
    name: 'Reed-Crown Birth-Tree',
    quadrant: 'sw',
    x: 780,
    y: 2380,
    flavor: 'Moss-draped trunk rising above tangled river marshland.',
  },
  {
    id: 'bt_se',
    name: 'Salt-Willow Birth-Tree',
    quadrant: 'se',
    x: 4720,
    y: 3180,
    flavor: 'Silver-leaved tree blossoming beside warm mineral springs.',
  },
];

export const CONTINENT_SITES: ContinentSiteSpec[] = [
  // NW — Ashen Wastes (Fire Key)
  {
    id: 'caldera',
    name: 'The Caldera',
    quadrant: 'nw',
    x: 1460,
    y: 780,
    r: 90,
    fixedActive: true,
    elements: ['fire', 'earth'],
    flavor: 'Active volcanic throat rich in Fire and Earth veins.',
    dormantNote: 'The volcanic vents churn endlessly with Fire and Earth.',
  },
  {
    id: 'cinder_vault',
    name: 'Cinder Vault',
    quadrant: 'nw',
    x: 720,
    y: 560,
    r: 78,
    elements: ['fire', 'earth'],
    flavor: 'Collapsed basalt gallery humming with trapped ember pockets.',
    dormantNote: 'Sealed ash chambers sit quiet and cool this season.',
  },
  {
    id: 'obsidian_quarry',
    name: 'Obsidian Quarry',
    quadrant: 'nw',
    x: 2080,
    y: 960,
    r: 78,
    elements: ['earth', 'fire'],
    flavor: 'Shattered black-glass terraces veined with dense Earth and Fire.',
    dormantNote: 'Cold obsidian pillars stand silent without stray echoes.',
  },
  {
    id: 'slag_scar',
    name: 'Slag Scar',
    quadrant: 'nw',
    x: 1200,
    y: 1440,
    r: 76,
    elements: ['fire'],
    flavor: 'Smoldering fissure along the river bluff saturated in Fire Essence.',
    dormantNote: 'Cooled cinder trenches lie still above the Boiling River.',
  },

  // NE — Howling Crags (Wind Key)
  {
    id: 'gale_spire',
    name: 'Gale Spire',
    quadrant: 'ne',
    x: 3340,
    y: 700,
    r: 80,
    elements: ['wind', 'earth'],
    flavor: 'Hollow stone monolith whistling with concentrated Wind and Earth.',
    dormantNote: 'Only faint dry breezes brush the silent stone arch.',
  },
  {
    id: 'scorched_draft',
    name: 'Scorched Draft',
    quadrant: 'ne',
    x: 3640,
    y: 1320,
    r: 78,
    elements: ['wind', 'fire'],
    flavor: 'Superheated canyon winds fanning crimson sparks along the wall.',
    dormantNote: 'Sun-baked sandstone rests unbroken and still.',
  },
  {
    id: 'echoing_arch',
    name: 'Echoing Arch',
    quadrant: 'ne',
    x: 4220,
    y: 660,
    r: 76,
    elements: ['wind'],
    flavor: 'Pure high-altitude gale currents twisting through ruined arches.',
    dormantNote: 'Weathered ruins hold no active imprints right now.',
  },
  {
    id: 'sky_mesa',
    name: 'Cloudrest Mesa',
    quadrant: 'ne',
    x: 4680,
    y: 1340,
    r: 76,
    elements: ['wind', 'water'],
    flavor: 'High mist-swept plateau where desert drafts condense into spray.',
    dormantNote: 'Clear dry stone stretches empty beneath the cliff.',
  },

  // SW — Tidal Basin (Water Key)
  {
    id: 'sunken_cistern',
    name: 'Sunken Cistern',
    quadrant: 'sw',
    x: 1620,
    y: 2380,
    r: 80,
    elements: ['water', 'earth'],
    flavor: 'Submerged limestone vaults overflowing with Water and Earth.',
    dormantNote: 'Half-flooded stairs lie calm and empty this life.',
  },
  {
    id: 'mire_hollow',
    name: 'Mire Hollow',
    quadrant: 'sw',
    x: 1960,
    y: 3120,
    r: 78,
    elements: ['earth', 'water'],
    flavor: 'Deep peat sinkhole heavy with mineral bog and tidal seepage.',
    dormantNote: 'Quiet reed pools mirror the overcast sky.',
  },
  {
    id: 'flooded_cloister',
    name: 'Drowned Cloister',
    quadrant: 'sw',
    x: 1420,
    y: 2920,
    r: 76,
    elements: ['water', 'wind'],
    flavor: 'Breezy marsh ruins ringing with lapping tide and gale.',
    dormantNote: 'Sunken colonnades rest quietly below the water line.',
  },
  {
    id: 'tidal_isle',
    name: 'Tidal Island Shrine',
    quadrant: 'sw',
    x: 640,
    y: 3260,
    r: 82,
    elements: ['water'],
    flavor: 'Isolated sea-washed sanctuary pulsing with pure Water Essence.',
    dormantNote: 'Waves lap peacefully against the empty island shrine.',
  },

  // SE — Steaming Coast (Earth Key)
  {
    id: 'steaming_rift',
    name: 'Steaming Rift',
    quadrant: 'se',
    x: 3560,
    y: 2420,
    r: 80,
    elements: ['water', 'fire'],
    flavor: 'Geothermal vent where subterranean springs meet volcanic stone.',
    dormantNote: 'Cool mineral crusts cover the dormant fissures.',
  },
  {
    id: 'mist_grotto',
    name: 'Mist Grotto',
    quadrant: 'se',
    x: 4640,
    y: 2440,
    r: 78,
    elements: ['water', 'wind'],
    flavor: 'Sea-mist cavern swirling with damp coastal drafts and Water.',
    dormantNote: 'Sea spray drifts harmlessly past empty arches.',
  },
  {
    id: 'salt_oasis',
    name: 'Salt-Spring Oasis',
    quadrant: 'se',
    x: 3520,
    y: 3220,
    r: 78,
    elements: ['earth', 'water'],
    flavor: 'Mineral crust basins framed by ancient earth pillars.',
    dormantNote: 'Clear shallow pools gleam untouched in the salt flats.',
  },
  {
    id: 'basalt_bastion',
    name: 'Geothermal Terraces',
    quadrant: 'se',
    x: 4140,
    y: 2940,
    r: 78,
    elements: ['earth', 'wind'],
    flavor: 'Wind-scored mineral shelves rich in dense Earth Essence.',
    dormantNote: 'Steppe monoliths stand silent without an active imprint.',
  },

  // Central Mountain Summit
  {
    id: 'mt_peak',
    name: 'The Highest Peak',
    quadrant: 'mountain',
    x: MT_CX,
    y: MT_CY,
    r: 96,
    fixedActive: true,
    isMountain: true,
    elements: ['fire', 'earth', 'water', 'wind'],
    flavor: 'First-Grade Sanctuary housing Jade Essences and the Peak Guardian.',
    dormantNote: 'The Central Peak radiates serene First-Grade pressure.',
  },
];

export const CROSSINGS: CrossingSpec[] = [
  {
    id: 'cross_nw_ne',
    name: 'Basalt Spine Gate',
    kind: 'gate',
    x: SPINE_X,
    y: 820,
    w: SPINE_HALF_W * 2 + 28,
    h: 118,
    from: 'nw',
    to: 'ne',
    passSideA: { x: SPINE_X - 140, y: 820 },
    passSideB: { x: SPINE_X + 140, y: 820 },
    lockedPrompt: 'Sealed Basalt Gate · Requires 1 Passage Key (clear any Active Zone)',
  },
  {
    id: 'cross_nw_sw',
    name: 'Ash-River Ferry Pier',
    kind: 'ferry',
    x: 1320,
    y: westRiverY(1320),
    w: 116,
    h: 158,
    from: 'nw',
    to: 'sw',
    passSideA: { x: 1320, y: westRiverY(1320) - 122 },
    passSideB: { x: 1320, y: westRiverY(1320) + 132 },
    lockedPrompt: 'Locked Ferry Pier · Requires 1 Passage Key (clear any Active Zone)',
  },
  {
    id: 'cross_ne_se',
    name: 'Frontier Iron Gate',
    kind: 'gate',
    x: 4160,
    y: EAST_WALL_DIVIDER_Y,
    w: 118,
    h: 126,
    from: 'ne',
    to: 'se',
    passSideA: { x: 4160, y: EAST_WALL_DIVIDER_Y - 112 },
    passSideB: { x: 4160, y: EAST_WALL_DIVIDER_Y + 112 },
    lockedPrompt: 'Sealed Frontier Gate · Requires 1 Passage Key (clear any Active Zone)',
  },
  {
    id: 'cross_sw_se',
    name: 'Sluice Bastion Gate',
    kind: 'gate',
    x: SPINE_X,
    y: 2940,
    w: SPINE_HALF_W * 2 + 28,
    h: 118,
    from: 'sw',
    to: 'se',
    passSideA: { x: SPINE_X - 140, y: 2940 },
    passSideB: { x: SPINE_X + 140, y: 2940 },
    lockedPrompt: 'Sealed Sluice Gate · Requires 1 Passage Key (clear any Active Zone)',
  },
  {
    id: 'cross_sw_isle',
    name: 'Tidal Causeway Pier',
    kind: 'ferry',
    x: 985,
    y: 3180,
    w: 250,
    h: 116,
    from: 'sw',
    to: 'sw',
    passSideA: { x: 1270, y: 3180 },
    passSideB: { x: 800, y: 3220 },
    lockedPrompt: 'Flooded Island Causeway · Requires 1 Passage Key (clear any Active Zone)',
  },
  // Four Direct Mountain Approach Gates (One from each Quadrant, requiring all 4 Keys)
  {
    id: 'mtn_gate_nw',
    name: 'NW Mountain Pass (Cinder Gate)',
    kind: 'mountain_gate',
    x: 2335,
    y: 1615,
    w: 150,
    h: 130,
    from: 'nw',
    to: 'mountain',
    passSideA: { x: 2150, y: 1470 },
    passSideB: { x: 2495, y: 1740 },
    requiredKeys: ['fire', 'wind', 'water', 'earth'],
    lockedPrompt: 'Central Mountain Sealed · Gather all 4 Elemental Keys (NW, NE, SW, SE)',
  },
  {
    id: 'mtn_gate_ne',
    name: 'NE Mountain Pass (Gale Gate)',
    kind: 'mountain_gate',
    x: 3065,
    y: 1615,
    w: 150,
    h: 130,
    from: 'ne',
    to: 'mountain',
    passSideA: { x: 3250, y: 1470 },
    passSideB: { x: 2905, y: 1740 },
    requiredKeys: ['fire', 'wind', 'water', 'earth'],
    lockedPrompt: 'Central Mountain Sealed · Gather all 4 Elemental Keys (NW, NE, SW, SE)',
  },
  {
    id: 'mtn_gate_sw',
    name: 'SW Mountain Pass (Mist Gate)',
    kind: 'mountain_gate',
    x: 2335,
    y: 2185,
    w: 150,
    h: 130,
    from: 'sw',
    to: 'mountain',
    passSideA: { x: 2150, y: 2330 },
    passSideB: { x: 2495, y: 2060 },
    requiredKeys: ['fire', 'wind', 'water', 'earth'],
    lockedPrompt: 'Central Mountain Sealed · Gather all 4 Elemental Keys (NW, NE, SW, SE)',
  },
  {
    id: 'mtn_gate_se',
    name: 'SE Mountain Pass (Basalt Gate)',
    kind: 'mountain_gate',
    x: 3065,
    y: 2185,
    w: 150,
    h: 130,
    from: 'se',
    to: 'mountain',
    passSideA: { x: 3250, y: 2330 },
    passSideB: { x: 2905, y: 2060 },
    requiredKeys: ['fire', 'wind', 'water', 'earth'],
    lockedPrompt: 'Central Mountain Sealed · Gather all 4 Elemental Keys (NW, NE, SW, SE)',
  },
];

export function canUnlockCrossing(
  cr: CrossingSpec,
  passageKeys: number,
  collectedKeys: EssenceElement[],
): boolean {
  if (cr.kind === 'mountain_gate') {
    const req = cr.requiredKeys && cr.requiredKeys.length > 0 ? cr.requiredKeys : (['fire', 'wind', 'water', 'earth'] as EssenceElement[]);
    return req.every((k) => collectedKeys.includes(k));
  }
  return passageKeys >= 1;
}

function shuffled<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function isKnownMixedPair(a: EssenceElement, b: EssenceElement): boolean {
  if (a === b) return false;
  const hasMatch = KNOWN_MIXED_CORE_PAIRS.some(
    ([x, y]) => (x === a && y === b) || (x === b && y === a),
  );
  return hasMatch && Boolean(makeRecipeKey(a, b) || makeRecipeKey(b, a));
}

function rollRunSiteElements(spec: ContinentSiteSpec, gradeIndex: number): EssenceElement[] {
  // Only Flint (grade 0) active zones contain mixed Essences, and every pair must form a known Core build.
  if (gradeIndex === 0) {
    if (spec.id === 'caldera') return ['fire', 'earth'];
    if (spec.elements.length >= 2 && isKnownMixedPair(spec.elements[0], spec.elements[1]) && Math.random() < 0.65) {
      return [spec.elements[0], spec.elements[1]];
    }
    const qKey = spec.quadrant !== 'mountain' ? KEY_BY_QUADRANT[spec.quadrant] : spec.elements[0];
    const matchingPairs = KNOWN_MIXED_CORE_PAIRS.filter(
      ([a, b]) => a === qKey || b === qKey || spec.elements.includes(a) || spec.elements.includes(b),
    );
    const pool = matchingPairs.length > 0 ? matchingPairs : KNOWN_MIXED_CORE_PAIRS;
    const picked = pool[(Math.random() * pool.length) | 0];
    return [...picked];
  }

  // Higher-grade outer zones (Amber, Onyx, Gold) manifest a single pure Essence element.
  const qEl = spec.quadrant !== 'mountain' ? KEY_BY_QUADRANT[spec.quadrant] : spec.elements[0];
  if (spec.elements.length === 1) return [spec.elements[0]];
  if (gradeIndex === 3 && Math.random() < 0.65) return [qEl];
  return [spec.elements[(Math.random() * spec.elements.length) | 0] ?? qEl];
}

export function getBirthTree(id: string): BirthTreeSpec {
  return BIRTH_TREES.find((b) => b.id === id) ?? BIRTH_TREES[0];
}

export function getSiteSpec(id: string): ContinentSiteSpec {
  return CONTINENT_SITES.find((s) => s.id === id) ?? CONTINENT_SITES[0];
}

export function createWorldRunState(preferredQuadrant?: QuadrantId): WorldRunState {
  const birthCandidates =
    preferredQuadrant && preferredQuadrant !== 'mountain'
      ? BIRTH_TREES.filter((b) => b.quadrant === preferredQuadrant)
      : BIRTH_TREES;
  const birth = birthCandidates[(Math.random() * birthCandidates.length) | 0] ?? BIRTH_TREES[0];

  const activeSet = new Set<string>(['caldera', 'mt_peak']);

  // Activate 3 mainland sites in the player's birth quadrant
  const birthPool = CONTINENT_SITES.filter(
    (s) => s.quadrant === birth.quadrant && s.id !== 'tidal_isle' && !s.isMountain,
  );
  const pickedBirth: ContinentSiteSpec[] = [];
  if (birth.quadrant === 'nw') {
    const caldera = birthPool.find((s) => s.id === 'caldera');
    if (caldera) pickedBirth.push(caldera);
    const rest = shuffled(birthPool.filter((s) => s.id !== 'caldera'));
    pickedBirth.push(...rest.slice(0, 2));
  } else {
    pickedBirth.push(...shuffled(birthPool).slice(0, 3));
  }
  pickedBirth.forEach((s) => activeSet.add(s.id));

  // Activate 2-3 mainland sites in each of the other 3 outer quadrants (never trapping Gold behind Tidal Isle ferry)
  (['nw', 'ne', 'sw', 'se'] as const).forEach((q) => {
    if (q === birth.quadrant) return;
    const mainlandPool = shuffled(
      CONTINENT_SITES.filter((s) => s.quadrant === q && !s.fixedActive && s.id !== 'tidal_isle'),
    );
    const count = q === 'nw' ? 2 : Math.random() < 0.5 ? 2 : 3;
    mainlandPool.slice(0, count).forEach((s) => activeSet.add(s.id));
  });

  if (Math.random() < 0.7) {
    activeSet.add('tidal_isle');
  }

  // Assign Zone Grades:
  // - Birth quadrant guarantees 1 Flint (0) zone (starting target) AND 1 Gold (3) zone
  // - Every other outer quadrant guarantees 1 Gold (3) mainland zone (spawns Zone Boss & Mountain Elemental Key)
  const siteGrades: Record<string, number> = {};
  const shuffledBirthActive = shuffled(pickedBirth.map((s) => s.id));
  if (shuffledBirthActive.length > 0) {
    siteGrades[shuffledBirthActive[0]] = 0; // Guaranteed Flint starter zone
    if (shuffledBirthActive.length > 1) {
      siteGrades[shuffledBirthActive[1]] = 3; // Guaranteed Gold boss zone in birth quadrant
    }
    const birthOtherPool = [0, 1, 1, 2];
    shuffledBirthActive.slice(2).forEach((id) => {
      siteGrades[id] = birthOtherPool[(Math.random() * birthOtherPool.length) | 0];
    });
  }

  (['nw', 'ne', 'sw', 'se'] as const).forEach((q) => {
    if (q === birth.quadrant) return;
    const qMainlandActive = shuffled(
      Array.from(activeSet).filter((id) => {
        const spec = getSiteSpec(id);
        return spec.quadrant === q && id !== 'tidal_isle';
      }),
    );
    if (qMainlandActive.length > 0) {
      siteGrades[qMainlandActive[0]] = 3; // Guaranteed Gold boss zone in every quadrant
    }
  });

  // Guarantee every outer zone grade (Flint 0, Amber 1, Onyx 2, Gold 3) appears on the map each run
  const unassignedOuter = shuffled(
    Array.from(activeSet).filter((id) => id !== 'mt_peak' && siteGrades[id] === undefined),
  );
  const existingGrades = new Set(Object.values(siteGrades));
  for (const reqGrade of [0, 1, 2, 3]) {
    if (!existingGrades.has(reqGrade)) {
      const targetId = unassignedOuter.shift();
      if (targetId) {
        siteGrades[targetId] = reqGrade;
        existingGrades.add(reqGrade);
      }
    }
  }

  const outerGradePool = [0, 1, 1, 2, 2];
  Array.from(activeSet).forEach((id) => {
    if (id === 'mt_peak') {
      siteGrades[id] = 4; // Jade (First Grade) exclusive to the Central Mountain
      return;
    }
    if (siteGrades[id] === undefined) {
      siteGrades[id] = outerGradePool[(Math.random() * outerGradePool.length) | 0];
    }
  });

  const activeSiteIds = Array.from(activeSet);
  const sites: Record<string, CaveState> = {};

  for (const id of activeSiteIds) {
    if (id === 'mt_peak') {
      sites[id] = createMountainCaveState();
      continue;
    }
    const spec = getSiteSpec(id);
    const grade = siteGrades[id] ?? 0;
    const elements = rollRunSiteElements(spec, grade);
    sites[id] = createCaveState({
      siteId: spec.id,
      siteName: spec.name,
      quadrant: spec.quadrant,
      gradeIndex: grade,
      elements,
      intro: spec.flavor,
    });
  }

  return {
    birthTreeId: birth.id,
    activeSiteIds,
    sites,
    currentSiteId: shuffledBirthActive[0] ?? 'caldera',
    unlockedCrossings: [],
    passageKeys: 0,
    collectedKeys: [],
  };
}

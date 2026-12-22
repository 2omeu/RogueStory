import type { ArchiveState, EssenceElement } from './types';

const PRIMARY_STORAGE_KEY = 'rogue-story:archive:v1';
const LEGACY_STORAGE_KEY = 'ashen-ascent:archive:v1';

const VALID_ELEMENTS = new Set<EssenceElement>(['fire', 'earth', 'water', 'wind']);

export const DEFAULT_ARCHIVE: ArchiveState = {
  incarnation: 1,
  totalExorcisms: 0,
  bestDepth: 0,
  totalCrafts: 0,
  discoveredMorphologies: [],
  discoveredEnemies: [],
  discoveredEssences: [],
  discoveredLocations: [],
  discoveredCards: [],
  peakLiberations: 0,
  karmaFire: 0,
  karmaEarth: 0,
  karmaWater: 0,
  karmaWind: 0,
  muted: false,
};

function stringArray(val: unknown): string[] {
  return Array.isArray(val) ? Array.from(new Set(val.filter((s): s is string => typeof s === 'string'))) : [];
}

export function loadArchive(): ArchiveState {
  try {
    const raw =
      window.localStorage.getItem(PRIMARY_STORAGE_KEY) ??
      window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_ARCHIVE };
    const parsed = JSON.parse(raw) as Partial<ArchiveState>;

    const discoveredEssences = Array.isArray(parsed.discoveredEssences)
      ? Array.from(
          new Set(
            parsed.discoveredEssences.filter(
              (s): s is EssenceElement => typeof s === 'string' && VALID_ELEMENTS.has(s as EssenceElement),
            ),
          ),
        )
      : [];

    return {
      incarnation: typeof parsed.incarnation === 'number' && parsed.incarnation >= 1 ? Math.floor(parsed.incarnation) : 1,
      totalExorcisms: typeof parsed.totalExorcisms === 'number' && parsed.totalExorcisms >= 0 ? Math.floor(parsed.totalExorcisms) : 0,
      bestDepth: typeof parsed.bestDepth === 'number' && parsed.bestDepth >= 0 ? Math.floor(parsed.bestDepth) : 0,
      totalCrafts: typeof parsed.totalCrafts === 'number' && parsed.totalCrafts >= 0 ? Math.floor(parsed.totalCrafts) : 0,
      discoveredMorphologies: stringArray(parsed.discoveredMorphologies),
      discoveredEnemies: stringArray(parsed.discoveredEnemies),
      discoveredEssences,
      discoveredLocations: stringArray(parsed.discoveredLocations),
      discoveredCards: stringArray(parsed.discoveredCards),
      peakLiberations: typeof parsed.peakLiberations === 'number' && parsed.peakLiberations >= 0 ? Math.floor(parsed.peakLiberations) : 0,
      karmaFire: typeof parsed.karmaFire === 'number' && parsed.karmaFire >= 0 ? Math.floor(parsed.karmaFire) : 0,
      karmaEarth: typeof parsed.karmaEarth === 'number' && parsed.karmaEarth >= 0 ? Math.floor(parsed.karmaEarth) : 0,
      karmaWater: typeof parsed.karmaWater === 'number' && parsed.karmaWater >= 0 ? Math.floor(parsed.karmaWater) : 0,
      karmaWind: typeof parsed.karmaWind === 'number' && parsed.karmaWind >= 0 ? Math.floor(parsed.karmaWind) : 0,
      muted: Boolean(parsed.muted),
    };
  } catch {
    return { ...DEFAULT_ARCHIVE };
  }
}

export function saveArchive(archive: ArchiveState): void {
  try {
    window.localStorage.setItem(PRIMARY_STORAGE_KEY, JSON.stringify(archive));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function resetArchive(): ArchiveState {
  try {
    window.localStorage.removeItem(PRIMARY_STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  return { ...DEFAULT_ARCHIVE };
}

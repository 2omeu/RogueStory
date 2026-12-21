import type { ArchiveState } from './types';

const STORAGE_KEY = 'ashen-ascent:archive:v1';

export const DEFAULT_ARCHIVE: ArchiveState = {
  incarnation: 1,
  totalExorcisms: 0,
  bestDepth: 0,
  totalCrafts: 0,
  discoveredMorphologies: [],
  seals: [],
  karmaFire: 0,
  karmaEarth: 0,
  muted: false,
};

export function loadArchive(): ArchiveState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_ARCHIVE };
    const parsed = JSON.parse(raw) as Partial<ArchiveState>;
    return {
      incarnation: typeof parsed.incarnation === 'number' && parsed.incarnation >= 1 ? Math.floor(parsed.incarnation) : 1,
      totalExorcisms: typeof parsed.totalExorcisms === 'number' && parsed.totalExorcisms >= 0 ? Math.floor(parsed.totalExorcisms) : 0,
      bestDepth: typeof parsed.bestDepth === 'number' && parsed.bestDepth >= 0 ? Math.floor(parsed.bestDepth) : 0,
      totalCrafts: typeof parsed.totalCrafts === 'number' && parsed.totalCrafts >= 0 ? Math.floor(parsed.totalCrafts) : 0,
      discoveredMorphologies: Array.isArray(parsed.discoveredMorphologies)
        ? parsed.discoveredMorphologies.filter((s): s is string => typeof s === 'string')
        : [],
      seals: Array.isArray(parsed.seals)
        ? (parsed.seals.filter((s): s is ArchiveState['seals'][number] => typeof s === 'string'))
        : [],
      karmaFire: typeof parsed.karmaFire === 'number' && parsed.karmaFire >= 0 ? Math.floor(parsed.karmaFire) : 0,
      karmaEarth: typeof parsed.karmaEarth === 'number' && parsed.karmaEarth >= 0 ? Math.floor(parsed.karmaEarth) : 0,
      muted: Boolean(parsed.muted),
    };
  } catch {
    return { ...DEFAULT_ARCHIVE };
  }
}

export function saveArchive(archive: ArchiveState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(archive));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

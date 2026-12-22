export interface LoreEntry {
  id: string;
  title: string;
  subtitle: string;
  paragraphs: string[];
  points?: string[];
}

export const LORE_ENTRIES: LoreEntry[] = [
  {
    id: 'cycle',
    title: 'The Cycle & Birth-Trees',
    subtitle: 'Reincarnation without bloodlines',
    paragraphs: [
      'Souls are fluid by nature. When a vessel falls outside the Peak, the soul drifts through karmic Seasons and descends into the roots of wilderness Birth-Trees scattered across the four quadrants of Rogue Story.',
      'Hold at least two Essences in your Vessel before forging your Hearth and Season together—allowing you to preview how elements combine before committing your Core.',
    ],
  },
  {
    id: 'hearth-season',
    title: 'Hearth & Season',
    subtitle: 'Asymmetrical Essence alchemy across 4 elements',
    paragraphs: [
      'Essences are condensed metaphysical patterns imprinted by transformed beings—Fire and Earth inside the volcanic Wastes, Wind on high mesas, Water in flooded basins, and rich mineral veins along the Steaming Coast.',
      'Your Core unites two directional centers: the Hearth defines what your energy fundamentally IS, and the Season defines how it MOVES. Ten curated Morphologies carry Signature techniques, while uncharted pairings harmonize both pools.',
    ],
    points: [
      'Fire + Fire → Conflagration (self-amplifying combustion & air propulsion)',
      'Earth + Earth → Permanence (compression, stone barriers & stun shockwaves)',
      'Water + Water → Abyss (restorative tides, fire-quenching jets & undertow)',
      'Wind + Wind → Tempest (hyper-mobility, energy loops & cyclone pulls)',
      'Fire Hearth + Earth Season → Obsidian (sharp cutting blades & counterforce)',
      'Earth Hearth + Fire Season → Lava (burning trails & magma detonations)',
      'Fire Hearth + Water Season → Steam (scalding mist cones, smoke leaps & geysers)',
      'Fire Hearth + Wind Season → Wildfire (backdraft vacuums, fire T-bursts & ember trails)',
      'Earth Hearth + Water Season → Mire (slowing mud lobs, toxic snares & cleansing steps)',
      'Water Hearth + Wind Season → Monsoon (pushing squalls, healing cloudbursts & mist glides)',
    ],
  },
  {
    id: 'grades',
    title: 'Essence Grades, Forge & Seals',
    subtitle: 'Advancing without weak-zone farming',
    paragraphs: [
      'Zones and their condensed Essences carry five Grades: Flint, Amber, Onyx, Gold, and Jade (exclusive to the Central Mountain). Advancing a Core at Grade G requires Essences of at least Grade G—weak Flint echoes can no longer fuel an Amber or Onyx Core.',
      'Lower-grade Essences remain useful in multi-Essence Forge projects (3 Essences per combat item), while Soul Seal relic tattoos demand 5–6+ higher-grade Essences (Amber+ or Onyx+) to empower your current vessel.',
    ],
  },
  {
    id: 'mountain',
    title: 'The Central Mountain & Four Keys',
    subtitle: 'Liberation from the birth-and-death cycle',
    paragraphs: [
      'At the heart of the continent rises the Central Mountain Range and its highest summit, rumored to grant true immortality and liberation from rebirth. Every quadrant holds direct Mountain approach gates sealed by four elemental locks.',
      'Conquering an active zone inside a quadrant grants its Elemental Key (Fire in Ashen Wastes, Wind in Howling Crags, Water in Tidal Basin, Earth in Steaming Coast). Keys unseal frontier borders between quadrants and open the Mountain once all four are gathered.',
    ],
    points: [
      'Devotionals (Communion) — View the Mountain as divine; life is preparation to serve.',
      'Seekers / Flowists (Understanding) — View reality as natural law to study and harmonize with.',
      'Liberation Movement (Freedom) — View the Mountain as a prison to challenge and break free from.',
    ],
  },
];

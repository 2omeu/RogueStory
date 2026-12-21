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
      'Souls are fluid by nature. When a body falls, the soul drifts through karmic Seasons and descends into the roots of wilderness Birth-Trees, emerging inside fruit as a young adult. There are no biological families—each soul is its own lineage.',
      'Birth-Trees cannot survive near human settlements. Every life begins in the wild, surrounded by transformed beings drawn to the emergence—so the danger and the first Essences are always the same place.',
    ],
  },
  {
    id: 'hearth-season',
    title: 'Hearth & Season',
    subtitle: 'Asymmetrical Essence alchemy',
    paragraphs: [
      'Essences are condensed metaphysical patterns imprinted by transformed beings—never objects that can be carried or sold. When encountered, they must be absorbed immediately into your Core, Forge, Chain, or Seals.',
      'Your Core unites two directional centers: the Hearth defines what your energy fundamentally IS, and the Season defines how it MOVES. Reversing the order produces a different morphology.',
    ],
    points: [
      'Fire Hearth + Fire Season → Conflagration (self-amplifying combustion)',
      'Earth Hearth + Earth Season → Permanence (compression and unmoving walls)',
      'Fire Hearth + Earth Season → Obsidian (transformative heat held in persistent form)',
      'Earth Hearth + Fire Season → Lava (solid mass expressed with explosive speed)',
    ],
  },
  {
    id: 'grades',
    title: 'Essence Grades & Transformation',
    subtitle: 'Core thresholds and rising risk',
    paragraphs: [
      'Essences carry grades matching the five Core tiers: Flint (Gradeless / Base), Amber (Fourth), Onyx (Third), Gold (Second), and Jade (First — exclusive to the Mountain). Higher-grade Essences mature over time around stronger transformed beings.',
      'Only the Core enforces a grade ceiling. Power brings rigidity: dying outside the Mountain at deep identification risks transforming into a monster or enchanted being, condemning the soul to Hell purification and the loss of continuity.',
    ],
  },
  {
    id: 'mountain',
    title: 'The Mountain & Three Movements',
    subtitle: 'All paths lead to the summit',
    paragraphs: [
      'The Mountain stands permanently shrouded above the clouds. It never repeats its layout and acts as a mirror to what each climber carries. Dying inside the Mountain guarantees reincarnation—preserving memories and Soul Seals for the next life.',
    ],
    points: [
      'Devotionals (Communion) — View the Mountain as divine; life is preparation to serve.',
      'Seekers / Flowists (Understanding) — View reality as natural law to study and harmonize with.',
      'Liberation Movement (Freedom) — View the Mountain as a prison to challenge and break free from.',
    ],
  },
  {
    id: 'future',
    title: 'Pillars Ahead',
    subtitle: 'Systems staged for future steps',
    paragraphs: [
      'This build establishes the tactical foundation from the Caldera prototype—overworld traversal, branching cavern nodes, Essence combination, and reactive 6×6 combat—ready to layer the deeper progression pillars step by step.',
    ],
    points: [
      'Core Fuel & Card Choices — Fueling your Core advances your Grade and offers a card choice every two Essences, mixing basic Essence pool cards with your build’s Signature cards.',
      'The Forge — Process overflow Essences into free single-use energetic items for combat.',
      'Seals (Tattoos) — Tattoo-like relic modifiers that alter rules and synergies across a run or across rebirths.',
      'Chain Links & Sects — Planned for future steps alongside the shifting overworld.',
    ],
  },
];

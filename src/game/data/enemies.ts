import type { EnemyCardDef, EnemyDef, EssenceElement } from '../types';

const svgWrap = (label: string, inner: string) =>
  `<svg class="unit-svg" viewBox="0 0 64 64" aria-label="${label}">${inner}</svg>`;

export const PLAYER_SVG = svgWrap(
  'Climber',
  '<path d="M18 56 L22 31 Q32 26 42 31 L46 56 Z" fill="#efe2d2" stroke="#1e1511" stroke-width="3"/>' +
    '<path d="M22 31 L32 42 L42 31 L45 56 L19 56 Z" fill="#a04934" stroke="#1e1511" stroke-width="2.5"/>' +
    '<path d="M24 31 L32 41 L40 31" fill="none" stroke="#efe2d2" stroke-width="3.5"/>' +
    '<rect x="20" y="42" width="24" height="5" rx="2" fill="#5e3824" stroke="#1e1511" stroke-width="2"/>' +
    '<path d="M36 47 L42 57 L35 55 Z" fill="#d9a05b" stroke="#1e1511" stroke-width="1.8"/>' +
    '<circle cx="32" cy="22" r="10" fill="#f0cfb0" stroke="#1e1511" stroke-width="3"/>' +
    '<path d="M19 20 L22 12 L27 15 L32 7 L37 14 L43 11 L45 20 Q39 16 32 16 Q25 16 19 20 Z" fill="#231c1a" stroke="#120d0b" stroke-width="2.5" stroke-linejoin="round"/>' +
    '<path d="M40 16 Q50 11 55 18 Q48 18 42 22 Z" fill="#a04934" stroke="#1e1511" stroke-width="2"/>' +
    '<rect x="26" y="21" width="4" height="3" rx="1" fill="#1a1412"/>' +
    '<rect x="34" y="21" width="4" height="3" rx="1" fill="#1a1412"/>',
);

export const BASALT_SVG = svgWrap(
  'Basalt boulder',
  '<path d="M12 49 L10 31 L20 17 L37 14 L52 24 L54 44 L44 54 L22 55 Z" fill="#3a322f" stroke="#140f0d" stroke-width="3" stroke-linejoin="round"/>' +
    '<path d="M20 17 L37 14 L43 27 L27 32 L14 28 Z" fill="#5b4e49" stroke="#1c1512" stroke-width="1.5" stroke-linejoin="round"/>' +
    '<path d="M43 27 L52 24 L54 44 L44 54 L36 39 Z" fill="#292220"/>' +
    '<path d="M22 55 L27 32 L36 39 L44 54 Z" fill="#473c38" opacity="0.9"/>' +
    '<path d="M23 36 L30 43 L28 50" fill="none" stroke="#d9823b" stroke-width="1.8" stroke-linecap="round" opacity="0.75"/>' +
    '<path d="M35 20 L39 27 L45 30" fill="none" stroke="#8a776d" stroke-width="1.6" stroke-linecap="round" opacity="0.65"/>',
);

export const STALAGMITE_SVG = svgWrap(
  'Stalagmite spire',
  '<path d="M8 54 L16 34 L22 54 Z" fill="#3d332f" stroke="#140f0d" stroke-width="2.5" stroke-linejoin="round"/>' +
    '<path d="M40 54 L47 30 L56 54 Z" fill="#342b28" stroke="#140f0d" stroke-width="2.5" stroke-linejoin="round"/>' +
    '<path d="M18 55 L32 8 L46 55 Z" fill="#4b3f3a" stroke="#140f0d" stroke-width="3" stroke-linejoin="round"/>' +
    '<path d="M32 8 L32 55 L18 55 Z" fill="#63544d" opacity="0.88"/>' +
    '<path d="M32 8 L37 32 L46 55 L32 55 Z" fill="#2c2421" opacity="0.85"/>' +
    '<path d="M27 26 L32 19 L35 27" fill="none" stroke="#f0b93c" stroke-width="1.4" stroke-linecap="round" opacity="0.55"/>' +
    '<path d="M23 41 L30 38 L28 48" fill="none" stroke="#d9823b" stroke-width="1.4" stroke-linecap="round" opacity="0.5"/>',
);

const CALDEIRA_SVGS: Record<string, string> = {
  guardian: svgWrap(
    'Basalt Guardian',
    '<rect x="16" y="20" width="32" height="32" rx="6" fill="#4a403d" stroke="#181210" stroke-width="3"/>' +
      '<path d="M22 20 Q32 8 42 20 Z" fill="#635550" stroke="#181210" stroke-width="3"/>' +
      '<rect x="26" y="23" width="12" height="4" rx="2" fill="#ff7a2b"/>' +
      '<path d="M10 24 L26 24 L26 48 Q18 56 10 48 Z" fill="#3a322f" stroke="#d97b38" stroke-width="2.5"/>' +
      '<line x1="18" y1="28" x2="18" y2="46" stroke="#ff914d" stroke-width="2.5"/>' +
      '<line x1="49" y1="14" x2="49" y2="48" stroke="#9aa0a6" stroke-width="4" stroke-linecap="round"/>',
  ),
  rogue: svgWrap(
    'Ash Stalker',
    '<path d="M18 52 L22 28 Q32 22 42 28 L46 52 Z" fill="#2d292a" stroke="#121010" stroke-width="3"/>' +
      '<path d="M20 28 Q32 10 44 28 Q32 22 20 28 Z" fill="#3f393b" stroke="#121010" stroke-width="2.5"/>' +
      '<circle cx="28" cy="24" r="2.2" fill="#70e07b"/>' +
      '<circle cx="36" cy="24" r="2.2" fill="#70e07b"/>' +
      '<path d="M15 36 L4 22 L10 38 Z" fill="#9de89a" stroke="#1f3b22" stroke-width="2"/>' +
      '<path d="M49 36 L60 22 L54 38 Z" fill="#9de89a" stroke="#1f3b22" stroke-width="2"/>',
  ),
  bomber: svgWrap(
    'Basalt Mortar',
    '<circle cx="32" cy="36" r="18" fill="#3d3533" stroke="#171210" stroke-width="3"/>' +
      '<path d="M24 20 L40 20 L37 13 L27 13 Z" fill="#5e514d" stroke="#171210" stroke-width="2.5"/>' +
      '<path d="M32 13 Q38 6 44 9" fill="none" stroke="#c9a87c" stroke-width="2.5" stroke-linecap="round"/>' +
      '<circle cx="45" cy="9" r="3.5" fill="#ff7a2b"/>' +
      '<circle cx="26" cy="36" r="3" fill="#ff9f43"/>' +
      '<circle cx="38" cy="36" r="3" fill="#ff9f43"/>' +
      '<path d="M24 44 Q32 48 40 44" fill="none" stroke="#ff5e2b" stroke-width="2.5" stroke-linecap="round"/>',
  ),
  archer: svgWrap(
    'Obsidian Marksman',
    '<path d="M20 52 L23 28 Q32 23 41 28 L44 52 Z" fill="#332c36" stroke="#141016" stroke-width="3"/>' +
      '<circle cx="32" cy="21" r="9" fill="#4b3f4f" stroke="#141016" stroke-width="3"/>' +
      '<rect x="27" y="19" width="10" height="3.5" rx="1.5" fill="#c792ea"/>' +
      '<path d="M46 12 Q57 32 46 52" fill="none" stroke="#8a6b52" stroke-width="3.5" stroke-linecap="round"/>' +
      '<line x1="46" y1="12" x2="46" y2="52" stroke="#d8d2cb" stroke-width="1.5"/>' +
      '<line x1="36" y1="32" x2="56" y2="32" stroke="#1e1b22" stroke-width="2.5"/>' +
      '<polygon points="55,28 62,32 55,36" fill="#ff8c42"/>',
  ),
  healer: svgWrap(
    'Stone Shaman',
    '<path d="M18 54 L23 28 Q32 22 41 28 L46 54 Z" fill="#4b4737" stroke="#181611" stroke-width="3"/>' +
      '<circle cx="32" cy="21" r="9" fill="#6b624d" stroke="#181611" stroke-width="3"/>' +
      '<path d="M23 18 L18 8 L28 14 Z" fill="#b8a57a" stroke="#181611" stroke-width="2"/>' +
      '<path d="M41 18 L46 8 L36 14 Z" fill="#b8a57a" stroke="#181611" stroke-width="2"/>' +
      '<circle cx="29" cy="21" r="2" fill="#7cf0a6"/>' +
      '<circle cx="35" cy="21" r="2" fill="#7cf0a6"/>' +
      '<line x1="50" y1="14" x2="50" y2="54" stroke="#8a6c4c" stroke-width="3.5"/>' +
      '<circle cx="50" cy="13" r="5" fill="#4cc582" stroke="#e9ffe8" stroke-width="2"/>',
  ),
  summoner: svgWrap(
    'Caldera Evoker',
    '<path d="M17 54 L23 26 Q32 19 41 26 L47 54 Z" fill="#3a2328" stroke="#140c0e" stroke-width="3"/>' +
      '<path d="M22 25 L32 8 L42 25 Z" fill="#59333a" stroke="#140c0e" stroke-width="3"/>' +
      '<circle cx="28" cy="22" r="2.2" fill="#ff9f43"/>' +
      '<circle cx="36" cy="22" r="2.2" fill="#ff9f43"/>' +
      '<circle cx="14" cy="22" r="5" fill="#ff6b2b" stroke="#ffd166" stroke-width="2"/>' +
      '<rect x="46" y="18" width="9" height="9" rx="2" fill="#7d6e63" stroke="#140c0e" stroke-width="2"/>',
  ),
  brute: svgWrap(
    'Magma Colossus',
    '<path d="M10 54 L14 22 Q32 10 50 22 L54 54 Z" fill="#4b3e3a" stroke="#16100e" stroke-width="3.5"/>' +
      '<path d="M20 28 L32 24 L44 28" fill="none" stroke="#ff6b2b" stroke-width="3"/>' +
      '<path d="M22 40 L32 44 L42 40" fill="none" stroke="#ff8c42" stroke-width="2.5"/>' +
      '<circle cx="25" cy="21" r="3" fill="#ffd166"/>' +
      '<circle cx="39" cy="21" r="3" fill="#ffd166"/>' +
      '<rect x="6" y="34" width="12" height="16" rx="4" fill="#685852" stroke="#16100e" stroke-width="2.5"/>' +
      '<rect x="46" y="34" width="12" height="16" rx="4" fill="#685852" stroke="#16100e" stroke-width="2.5"/>',
  ),
  curser: svgWrap(
    'Rift Hexer',
    '<path d="M19 54 L23 26 Q32 21 41 26 L45 54 Z" fill="#2c2433" stroke="#110d14" stroke-width="3"/>' +
      '<path d="M20 26 Q32 8 44 26 Z" fill="#41344d" stroke="#110d14" stroke-width="3"/>' +
      '<circle cx="28" cy="22" r="2.2" fill="#e066ff"/>' +
      '<circle cx="36" cy="22" r="2.2" fill="#e066ff"/>' +
      '<path d="M48 16 L54 24 L48 32 L42 24 Z" fill="#ff7a2b" stroke="#ffd166" stroke-width="2"/>' +
      '<line x1="48" y1="32" x2="48" y2="54" stroke="#5e5266" stroke-width="3"/>',
  ),
  elem_earth: svgWrap(
    'Earth Echo',
    '<path d="M16 50 L18 24 L32 14 L46 24 L48 50 Z" fill="#756455" stroke="#1c1612" stroke-width="3"/>' +
      '<rect x="24" y="26" width="5" height="4" fill="#f0bd78"/>' +
      '<rect x="35" y="26" width="5" height="4" fill="#f0bd78"/>' +
      '<path d="M22 38 L42 38" stroke="#3a2f26" stroke-width="3"/>',
  ),
  elem_fire: svgWrap(
    'Fire Echo',
    '<path d="M32 8 Q48 24 44 42 Q40 54 32 54 Q24 54 20 42 Q16 24 32 8 Z" fill="#ff6b2b" stroke="#4a1808" stroke-width="3"/>' +
      '<path d="M32 20 Q40 30 37 44 Q32 48 27 44 Q24 30 32 20 Z" fill="#ffd166"/>' +
      '<circle cx="28" cy="34" r="2.2" fill="#3a1206"/>' +
      '<circle cx="36" cy="34" r="2.2" fill="#3a1206"/>',
  ),
  peak_guardian: svgWrap(
    'Peak Guardian',
    '<path d="M12 56 L17 24 Q32 10 47 24 L52 56 Z" fill="#1e3a32" stroke="#0d1714" stroke-width="3"/>' +
      '<path d="M20 24 L25 9 L32 16 L39 9 L44 24 Z" fill="#e7b84b" stroke="#0d1714" stroke-width="2.2" stroke-linejoin="round"/>' +
      '<path d="M21 30 L32 42 L43 30 L45 55 L19 55 Z" fill="#2d5a4b" stroke="#e7b84b" stroke-width="2"/>' +
      '<circle cx="32" cy="24" r="4.2" fill="#6ee7b7" stroke="#fef3c7" stroke-width="1.8"/>' +
      '<circle cx="14" cy="22" r="3.5" fill="#fb923c" stroke="#fef3c7" stroke-width="1.4"/>' +
      '<circle cx="50" cy="22" r="3.5" fill="#38bdf8" stroke="#fef3c7" stroke-width="1.4"/>' +
      '<circle cx="14" cy="40" r="3.5" fill="#5eead4" stroke="#fef3c7" stroke-width="1.4"/>' +
      '<circle cx="50" cy="40" r="3.5" fill="#facc15" stroke="#fef3c7" stroke-width="1.4"/>' +
      '<rect x="26" y="21" width="4" height="3" rx="1" fill="#fef3c7"/>' +
      '<rect x="34" y="21" width="4" height="3" rx="1" fill="#fef3c7"/>',
  ),
  zone_boss: svgWrap(
    'Zone Sovereign',
    '<path d="M10 55 L15 22 Q32 8 49 22 L54 55 Z" fill="#4a403d" stroke="#140f0d" stroke-width="3.2"/>' +
      '<path d="M18 22 L23 8 L32 15 L41 8 L46 22 Z" fill="#e7b84b" stroke="#140f0d" stroke-width="2.2" stroke-linejoin="round"/>' +
      '<path d="M18 30 L32 42 L46 30" fill="none" stroke="#ff7a2b" stroke-width="3" stroke-linecap="round"/>' +
      '<circle cx="25" cy="23" r="3" fill="#ffd166"/>' +
      '<circle cx="39" cy="23" r="3" fill="#ffd166"/>' +
      '<rect x="6" y="32" width="11" height="18" rx="4" fill="#3a322f" stroke="#d97b38" stroke-width="2.2"/>' +
      '<rect x="47" y="32" width="11" height="18" rx="4" fill="#3a322f" stroke="#d97b38" stroke-width="2.2"/>',
  ),
};

export const CALDEIRA_ENEMIES: Record<string, EnemyDef> = {
  guardian: {
    key: 'guardian',
    n: 'Basalt Guardian',
    glyph: 'G',
    svg: CALDEIRA_SVGS.guardian,
    hp: 6,
    m: 1,
    armor: 0,
    want: 1,
    desc: 'Steady frontliner with shield guards and slowing blows.',
    cards: [
      { id: 'basalt_blow', n: 'Basalt Blow', type: 'attack', r: 1, a: 0, d: 3, v: 3, c: 1 },
      { id: 'stone_thrust', n: 'Stone Thrust', type: 'attack', r: 2, a: 0, d: 2, v: 3, c: 1 },
      { id: 'crush', n: 'Crush', type: 'attack', r: 1, a: 0, d: 4, v: 2, c: 2 },
      { id: 'seismic_blow', n: 'Seismic Blow', type: 'attack', r: 1, a: 0, d: 2, v: 3, c: 1, st: { slow: 2 } },
      { id: 'parry', n: 'Parry', type: 'guard', v: 3, block: 1, c: 1 },
      { id: 'stone_shield', n: 'Stone Shield', type: 'guard', v: 3, block: 2, c: 2 },
      { id: 'sidestep', n: 'Sidestep', type: 'dodge', block: 1, v: 4, m: 1, c: 2 },
    ],
  },
  rogue: {
    key: 'rogue',
    n: 'Ash Stalker',
    glyph: 'R',
    svg: CALDEIRA_SVGS.rogue,
    hp: 4,
    m: 1,
    armor: 0,
    want: 1,
    desc: 'Swift skirmisher using venom and blinding ash smoke.',
    cards: [
      { id: 'stab', n: 'Stab', type: 'attack', r: 1, a: 0, d: 2, v: 5, c: 1 },
      { id: 'venom_blade', n: 'Venom Blade', type: 'attack', r: 1, a: 0, d: 1, v: 5, c: 1, st: { poisoned: 2 } },
      { id: 'lunge', n: 'Lunge', type: 'attack', r: 2, a: 0, d: 2, v: 4, c: 1 },
      { id: 'smoke_bomb_atk', n: 'Ash Bomb', type: 'attack', r: 3, a: 1, d: 0, v: 4, c: 1, lob: true, smoke: 1, st: { blinded: 1 } },
      { id: 'smoke_escape', n: 'Smoke Escape', type: 'dodge', block: 1, v: 5, m: 2, c: 1, smoke: 1 },
      { id: 'agile_dodge', n: 'Agile Dodge', type: 'dodge', block: 1, v: 5, m: 2, c: 1 },
      { id: 'deflect', n: 'Deflect', type: 'guard', v: 4, block: 1, c: 1 },
    ],
  },
  bomber: {
    key: 'bomber',
    n: 'Basalt Mortar',
    glyph: 'M',
    svg: CALDEIRA_SVGS.bomber,
    hp: 5,
    m: 1,
    armor: 0,
    want: 2,
    desc: 'Lobs arcing AoE charges over stone cover.',
    cards: [
      { id: 'stone_bomb', n: 'Stone Bomb', type: 'attack', r: 3, a: 1, d: 3, v: 3, c: 1, lob: true },
      { id: 'magma_charge', n: 'Magma Charge', type: 'attack', r: 2, a: 1, d: 3, v: 2, c: 2, lob: true, fire: 1 },
      { id: 'rock_shard', n: 'Rock Shard', type: 'attack', r: 3, a: 0, d: 3, v: 3, c: 1 },
      { id: 'sulfur_gas', n: 'Sulfur Gas', type: 'attack', r: 3, a: 1, d: 1, v: 3, c: 2, st: { poisoned: 2 }, lob: true },
      { id: 'roll', n: 'Roll', type: 'dodge', block: 1, v: 3, m: 2, c: 1 },
      { id: 'brace', n: 'Brace', type: 'guard', v: 3, block: 1, c: 1 },
      { id: 'smoke_roll', n: 'Smoke Roll', type: 'dodge', block: 1, v: 4, m: 2, c: 2, smoke: 1 },
    ],
  },
  archer: {
    key: 'archer',
    n: 'Obsidian Marksman',
    glyph: 'A',
    svg: CALDEIRA_SVGS.archer,
    hp: 4,
    m: 1,
    armor: 0,
    want: 3,
    desc: 'Fast, precise shots down straight corridors.',
    cards: [
      { id: 'arrow', n: 'Obsidian Arrow', type: 'attack', r: 4, a: 0, d: 3, v: 4, c: 1, line: true },
      { id: 'charged_shot', n: 'Charged Shot', type: 'attack', r: 4, a: 0, d: 4, v: 4, c: 2, line: true },
      { id: 'snap_shot', n: 'Snap Shot', type: 'attack', r: 3, a: 0, d: 3, v: 4, c: 1, line: true },
      { id: 'stone_rain', n: 'Stone Rain', type: 'attack', r: 3, a: 1, d: 2, v: 4, c: 2, lob: true },
      { id: 'barbed_arrow', n: 'Barbed Arrow', type: 'attack', r: 4, a: 0, d: 2, v: 4, c: 1, line: true, st: { slow: 2 } },
      { id: 'retreat', n: 'Retreat', type: 'dodge', block: 1, v: 4, m: 2, c: 1 },
      { id: 'cover', n: 'Cover', type: 'guard', v: 4, block: 1, c: 1 },
    ],
  },
  healer: {
    key: 'healer',
    n: 'Stone Shaman',
    glyph: 'H',
    svg: CALDEIRA_SVGS.healer,
    hp: 4,
    m: 1,
    armor: 0,
    want: 3,
    desc: 'Mends wounded echoes and hardens ally armor.',
    cards: [
      { id: 'telluric_mend', n: 'Telluric Mend', type: 'heal', r: 3, heal: 3, v: 4, c: 1 },
      { id: 'stone_skin', n: 'Stone Skin', type: 'buff', r: 3, buffArmor: 1, v: 4, c: 1 },
      { id: 'gravel_lance', n: 'Gravel Lance', type: 'attack', r: 2, a: 0, d: 2, v: 3, c: 1 },
      { id: 'shaman_retreat', n: 'Step Back', type: 'dodge', block: 1, v: 4, m: 2, c: 1 },
      { id: 'rock_shelter', n: 'Rock Shelter', type: 'guard', v: 3, block: 2, c: 1 },
    ],
  },
  summoner: {
    key: 'summoner',
    n: 'Caldera Evoker',
    glyph: 'E',
    svg: CALDEIRA_SVGS.summoner,
    hp: 4,
    m: 1,
    armor: 0,
    want: 3,
    minDepth: 3,
    desc: 'Manifests up to two echoes; both collapse if the anchor falls.',
    cards: [
      { id: 'summon_earth', n: 'Manifest Earth Echo', type: 'summon', summon: 'elem_earth', v: 3, c: 2 },
      { id: 'summon_fire', n: 'Manifest Fire Echo', type: 'summon', summon: 'elem_fire', v: 3, c: 2 },
      { id: 'sling_stone', n: 'Sling Stone', type: 'attack', r: 3, a: 0, d: 2, v: 3, c: 1, lob: true },
      { id: 'evoker_step', n: 'Step Back', type: 'dodge', block: 1, v: 4, m: 2, c: 1 },
      { id: 'ash_ward', n: 'Ash Ward', type: 'guard', v: 3, block: 1, c: 1 },
    ],
  },
  brute: {
    key: 'brute',
    n: 'Magma Colossus',
    glyph: 'C',
    svg: CALDEIRA_SVGS.brute,
    hp: 6,
    m: 1,
    armor: 1,
    want: 1,
    minDepth: 3,
    desc: 'Innate armor (-1 per hit) with crushing, slow impacts.',
    cards: [
      { id: 'rock_slam', n: 'Rock Slam', type: 'attack', r: 1, a: 0, d: 4, v: 2, c: 2 },
      { id: 'seismic_quake', n: 'Seismic Quake', type: 'attack', r: 1, a: 1, d: 2, v: 2, c: 2, st: { stunned: 1 } },
      { id: 'hurl_rock', n: 'Hurl Rock', type: 'attack', r: 2, a: 0, d: 3, v: 2, c: 1, lob: true },
      { id: 'fortify', n: 'Fortify', type: 'guard', v: 3, block: 2, c: 1 },
    ],
  },
  curser: {
    key: 'curser',
    n: 'Rift Hexer',
    glyph: 'X',
    svg: CALDEIRA_SVGS.curser,
    hp: 4,
    m: 1,
    armor: 0,
    want: 3,
    desc: 'Inflicts weakening hexes, ash clouds, and fissures.',
    cards: [
      { id: 'hex_weak', n: 'Hex of Weakness', type: 'attack', r: 3, a: 0, d: 1, v: 3, c: 1, lob: true, st: { weak: 1 } },
      { id: 'ash_cloud', n: 'Ash Cloud', type: 'attack', r: 3, a: 1, d: 0, v: 3, c: 1, lob: true, smoke: 1, st: { blinded: 1 } },
      { id: 'fire_rift', n: 'Fire Rift', type: 'attack', r: 3, a: 1, d: 1, v: 3, c: 2, lob: true, fire: 1 },
      { id: 'basalt_dust', n: 'Basalt Dust', type: 'attack', r: 3, a: 0, d: 1, v: 3, c: 1, lob: true, st: { slow: 2 } },
      { id: 'hexer_step', n: 'Step Back', type: 'dodge', block: 1, v: 4, m: 2, c: 1 },
    ],
  },
  elem_earth: {
    key: 'elem_earth',
    n: 'Earth Echo',
    glyph: 'e',
    svg: CALDEIRA_SVGS.elem_earth,
    hp: 4,
    m: 1,
    armor: 1,
    want: 1,
    isMinion: true,
    desc: 'Soulless reflection woven from basalt.',
    cards: [
      { id: 'rock_fist', n: 'Rock Fist', type: 'attack', r: 1, a: 0, d: 2, v: 3, c: 1 },
      { id: 'harden', n: 'Harden', type: 'guard', v: 3, block: 1, c: 1 },
    ],
  },
  elem_fire: {
    key: 'elem_fire',
    n: 'Fire Echo',
    glyph: 'f',
    svg: CALDEIRA_SVGS.elem_fire,
    hp: 3,
    m: 1,
    armor: 0,
    want: 1,
    isMinion: true,
    desc: 'Soulless reflection woven from ember.',
    cards: [
      { id: 'ember_touch', n: 'Ember Touch', type: 'attack', r: 1, a: 0, d: 2, v: 4, c: 1, fire: 1 },
      { id: 'spark_step', n: 'Spark Step', type: 'dodge', block: 1, v: 4, m: 1, c: 1 },
    ],
  },
  peak_guardian: {
    key: 'peak_guardian',
    n: 'Peak Guardian',
    glyph: 'K',
    svg: CALDEIRA_SVGS.peak_guardian,
    hp: 24,
    m: 1,
    armor: 1,
    want: 2,
    isBoss: true,
    maxEn: 6,
    desc: 'Immortal Sentinel of the Central Peak uniting Fire, Earth, Water, and Wind.',
    cards: [
      { id: 'jade_judgement', n: 'Jade Judgement', type: 'attack', r: 4, a: 0, d: 4, v: 4, c: 2, line: true },
      { id: 'summit_quake', n: 'Summit Quake', type: 'attack', r: 2, a: 1, d: 3, v: 3, c: 2, lob: true, st: { slow: 2 } },
      { id: 'crown_flare', n: 'Crown Flare', type: 'attack', r: 3, a: 1, d: 3, v: 3, c: 2, lob: true, fire: 1 },
      { id: 'warden_cleave', n: 'Warden Cleave', type: 'attack', r: 1, a: 0, d: 4, v: 3, c: 1, st: { weak: 1 } },
      { id: 'jade_bastion', n: 'Jade Bastion', type: 'guard', v: 4, block: 2, c: 1 },
      { id: 'gale_shift', n: 'Gale Shift', type: 'dodge', block: 1, v: 5, m: 2, c: 1 },
      { id: 'mountain_breath', n: 'Mountain Breath', type: 'heal', r: 3, heal: 3, v: 4, c: 2 },
    ],
  },
  zone_boss: {
    key: 'zone_boss',
    n: 'Sovereign Echo',
    glyph: 'B',
    svg: CALDEIRA_SVGS.zone_boss,
    hp: 15,
    m: 1,
    armor: 1,
    want: 2,
    isBoss: true,
    maxEn: 5,
    desc: 'High-grade Sovereign guarding the exit of a Gold ruin.',
    cards: [
      { id: 'sovereign_strike', n: 'Sovereign Smash', type: 'attack', r: 2, a: 0, d: 4, v: 3, c: 2 },
      { id: 'sovereign_blast', n: 'Domain Burst', type: 'attack', r: 3, a: 1, d: 3, v: 3, c: 2, lob: true },
      { id: 'sovereign_hex', n: 'Crushing Pressure', type: 'attack', r: 3, a: 0, d: 2, v: 3, c: 1, lob: true, st: { weak: 1 } },
      { id: 'sovereign_ward', n: 'Aegis Pulse', type: 'buff', r: 3, buffArmor: 1, v: 4, c: 1 },
      { id: 'sovereign_guard', n: 'Bastion Parry', type: 'guard', v: 4, block: 2, c: 1 },
      { id: 'sovereign_shift', n: 'Domain Shift', type: 'dodge', block: 1, v: 4, m: 2, c: 1 },
    ],
  },
};

export function getEnemyDef(key: string): EnemyDef | undefined {
  return CALDEIRA_ENEMIES[key];
}

const ELEMENT_ENEMY_PREFIX: Record<EssenceElement, string> = {
  fire: 'Ember',
  earth: 'Crag',
  water: 'Tidal',
  wind: 'Gale',
};

const ELEMENT_SVG_SWAPS: Record<EssenceElement, Array<[string, string]>> = {
  fire: [
    ['#70e07b', '#ff7a2b'],
    ['#9de89a', '#ff9f43'],
    ['#1f3b22', '#4a1c10'],
    ['#4cc582', '#ff6b2b'],
    ['#7cf0a6', '#ffd166'],
    ['#e066ff', '#ff7a2b'],
    ['#c792ea', '#ff8c42'],
  ],
  earth: [
    ['#ff7a2b', '#e7b84b'],
    ['#ff914d', '#d4a24c'],
    ['#ff6b2b', '#c98a32'],
    ['#ff9f43', '#f0bd78'],
    ['#ff8c42', '#e7b84b'],
    ['#ff5e2b', '#b87d2e'],
    ['#ffd166', '#fef08a'],
    ['#d97b38', '#9e7438'],
    ['#4a403d', '#4d4133'],
    ['#3a322f', '#3d3328'],
    ['#332c36', '#463b2d'],
    ['#4b3f4f', '#5e4f3b'],
    ['#2c2433', '#3e3326'],
    ['#41344d', '#544635'],
    ['#3a2328', '#453827'],
    ['#59333a', '#635038'],
    ['#70e07b', '#f0bd78'],
    ['#9de89a', '#d4b483'],
    ['#c792ea', '#f0bd78'],
    ['#e066ff', '#e7b84b'],
  ],
  water: [
    ['#ff7a2b', '#38bdf8'],
    ['#ff914d', '#7dd3fc'],
    ['#ff6b2b', '#0284c7'],
    ['#ff9f43', '#38bdf8'],
    ['#ff8c42', '#7dd3fc'],
    ['#ff5e2b', '#0ea5e9'],
    ['#ffd166', '#bae6fd'],
    ['#d97b38', '#38bdf8'],
    ['#4a403d', '#243c4d'],
    ['#3a322f', '#1b2d3b'],
    ['#635550', '#335269'],
    ['#2d292a', '#1b2e3d'],
    ['#3f393b', '#284257'],
    ['#3d3533', '#233b4d'],
    ['#5e514d', '#34556e'],
    ['#332c36', '#1e3547'],
    ['#4b3f4f', '#2d4c63'],
    ['#4b4737', '#233d4f'],
    ['#6b624d', '#33566e'],
    ['#3a2328', '#1c3345'],
    ['#59333a', '#2b4a63'],
    ['#4b3e3a', '#233b4d'],
    ['#685852', '#34536b'],
    ['#2c2433', '#1c3142'],
    ['#41344d', '#2b475e'],
    ['#70e07b', '#38bdf8'],
    ['#9de89a', '#7dd3fc'],
    ['#1f3b22', '#0c2c40'],
    ['#4cc582', '#38bdf8'],
    ['#7cf0a6', '#bae6fd'],
    ['#c792ea', '#7dd3fc'],
    ['#e066ff', '#38bdf8'],
  ],
  wind: [
    ['#ff7a2b', '#5eead4'],
    ['#ff914d', '#99f6e4'],
    ['#ff6b2b', '#14b8a6'],
    ['#ff9f43', '#5eead4'],
    ['#ff8c42', '#99f6e4'],
    ['#ff5e2b', '#2dd4bf'],
    ['#ffd166', '#ccfbf1'],
    ['#d97b38', '#2dd4bf'],
    ['#4a403d', '#253c39'],
    ['#3a322f', '#1c2e2c'],
    ['#635550', '#33524e'],
    ['#2d292a', '#1c2e2c'],
    ['#3f393b', '#2a4542'],
    ['#3d3533', '#233b38'],
    ['#5e514d', '#345450'],
    ['#332c36', '#1e3633'],
    ['#4b3f4f', '#2d4e4a'],
    ['#4b4737', '#253e3b'],
    ['#6b624d', '#355854'],
    ['#3a2328', '#1d3633'],
    ['#59333a', '#2b4d49'],
    ['#4b3e3a', '#233b38'],
    ['#685852', '#345450'],
    ['#2c2433', '#1c3330'],
    ['#41344d', '#2a4a46'],
    ['#70e07b', '#5eead4'],
    ['#9de89a', '#99f6e4'],
    ['#1f3b22', '#0f2e2b'],
    ['#4cc582', '#5eead4'],
    ['#7cf0a6', '#ccfbf1'],
    ['#c792ea', '#99f6e4'],
    ['#e066ff', '#5eead4'],
  ],
};

export function foeElementName(key: string, element?: EssenceElement): string {
  const def = CALDEIRA_ENEMIES[key];
  if (!def) return key;
  if (!element || def.key === 'peak_guardian' || def.isMinion) return def.n;
  const prefix = ELEMENT_ENEMY_PREFIX[element];
  if (def.key === 'zone_boss') return `${prefix} Sovereign`;
  const words = def.n.split(' ');
  const role = words.length > 1 ? words.slice(1).join(' ') : def.n;
  return `${prefix} ${role}`;
}

export function tintEnemySvg(key: string, element?: EssenceElement): string {
  const def = CALDEIRA_ENEMIES[key];
  if (!def) return '?';
  if (!element || def.key === 'peak_guardian') return def.svg;
  let svg = def.svg;
  for (const [from, to] of ELEMENT_SVG_SWAPS[element]) {
    svg = svg.split(from).join(to);
  }
  return svg;
}

export function adaptEnemyCardsForElement(cards: EnemyCardDef[], element?: EssenceElement): EnemyCardDef[] {
  if (!element) return cards.map((c) => ({ ...c, st: c.st ? { ...c.st } : undefined }));
  let primaryAttackTagged = false;

  return cards.map((raw) => {
    const c: EnemyCardDef = { ...raw, st: raw.st ? { ...raw.st } : undefined, element };

    if (c.type === 'summon') {
      if (element === 'fire' || element === 'wind') c.summon = 'elem_fire';
      else c.summon = 'elem_earth';
      c.n = element === 'fire' ? 'Manifest Ember Echo' : element === 'water' ? 'Manifest Brine Echo' : element === 'wind' ? 'Manifest Gale Echo' : 'Manifest Crag Echo';
      return c;
    }

    if (c.type === 'dodge' && element === 'wind') {
      c.v += 1;
      c.n = `Gale ${c.n}`;
      return c;
    }

    if (c.type === 'guard' && element === 'earth') {
      c.block = (c.block ?? 1) + 1;
      c.n = `Crag ${c.n}`;
      return c;
    }

    if (c.type === 'attack' && !primaryAttackTagged) {
      primaryAttackTagged = true;
      if (element === 'fire') {
        c.fire = 1;
        c.n = c.n.includes('Ember') || c.n.includes('Magma') || c.n.includes('Fire') ? c.n : `Ember ${c.n}`;
      } else if (element === 'earth') {
        c.st = { ...c.st, slow: Math.max(c.st?.slow ?? 0, 1) };
        c.n = c.n.includes('Stone') || c.n.includes('Seismic') || c.n.includes('Rock') ? c.n : `Crag ${c.n}`;
      } else if (element === 'water') {
        c.push = Math.max(c.push ?? 0, 1);
        c.st = { ...c.st, slow: Math.max(c.st?.slow ?? 0, 1) };
        c.n = `Tidal ${c.n}`;
      } else if (element === 'wind') {
        c.v += 1;
        if (c.line || (c.r ?? 1) >= 3) c.pull = Math.max(c.pull ?? 0, 1);
        else c.push = Math.max(c.push ?? 0, 1);
        c.n = `Gale ${c.n}`;
      }
    }

    return c;
  });
}

export function getEnemyCards(key: string, element?: EssenceElement): EnemyCardDef[] {
  const def = CALDEIRA_ENEMIES[key];
  return def ? adaptEnemyCardsForElement(def.cards, element) : [];
}

export function getSpawnPool(depth = Infinity): string[] {
  return Object.values(CALDEIRA_ENEMIES)
    .filter((def) => !def.isMinion && !def.isBoss && (def.minDepth ?? 0) <= depth)
    .map((def) => def.key);
}

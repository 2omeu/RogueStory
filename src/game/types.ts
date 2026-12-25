export type Scene = 'title' | 'world' | 'cave' | 'battle' | 'reincarnated' | 'liberated';

export type DeckType = 'mv' | 'at';

export type StatusKey = 'slow' | 'stunned' | 'bleeding' | 'poisoned' | 'blinded' | 'weak';

export type StatusMap = Partial<Record<StatusKey, number>>;

export interface Point {
  x: number;
  y: number;
}

export interface MoveCardDef {
  id: string;
  n: string;
  r?: number;
  c: number;
  v?: number;
  fixed?: boolean;
  king?: boolean;
  block?: number;
  jump?: boolean;
  air?: boolean;
  kind?: 'barrier';
  trail?: number;
  rock?: number;
  rockHp?: number;
  counter?: boolean;
  heal?: number;
  cleanse?: boolean;
  gainEn?: number;
  smokeSelf?: boolean;
  smokeOrigin?: boolean;
}

export interface AtkCardDef {
  id: string;
  n: string;
  r: number;
  a: number;
  d: number;
  c: number;
  v: number;
  lob?: boolean;
  line?: boolean;
  shape?: 'T' | 'cone';
  self?: number;
  push?: number;
  pull?: number;
  brk?: boolean;
  fire?: number;
  smoke?: number;
  extinguish?: boolean;
  heal?: number;
  st?: StatusMap;
}

export type CardDef = MoveCardDef | AtkCardDef;

export interface DeckCounts {
  mv: Record<string, number>;
  at: Record<string, number>;
}

export interface HandCard {
  k: string;
  u: number | 'walk';
}

export interface DeckPile {
  draw: HandCard[];
  disc: HandCard[];
  hand: HandCard[];
}

export type EssenceElement = 'fire' | 'earth' | 'water' | 'wind';

export type RecipeKey =
  | 'ff'
  | 'ee'
  | 'ww'
  | 'aa'
  | 'fe'
  | 'ef'
  | 'fw'
  | 'fa'
  | 'ew'
  | 'wa';

export interface RecipeCardInfo {
  id: string;
  name: string;
  type: DeckType;
  desc: string;
  recipe: RecipeKey;
}

export interface RecipeMeta {
  key: RecipeKey;
  label: string;
  hearth: EssenceElement;
  season: EssenceElement;
  morphology: string;
  summary: string;
}

export interface EnemyCardDef {
  id: string;
  n: string;
  type: 'attack' | 'guard' | 'dodge' | 'heal' | 'buff' | 'summon';
  r?: number;
  a?: number;
  d?: number;
  v: number;
  c: number;
  m?: number;
  block?: number;
  lob?: boolean;
  line?: boolean;
  fire?: number;
  smoke?: number;
  push?: number;
  pull?: number;
  heal?: number;
  buffArmor?: number;
  summon?: string;
  st?: StatusMap;
  element?: EssenceElement;
  uid?: number;
}

export interface EnemyDef {
  key: string;
  n: string;
  glyph: string;
  svg: string;
  hp: number;
  m: number;
  armor: number;
  want: number;
  desc: string;
  isMinion?: boolean;
  isBoss?: boolean;
  maxEn?: number;
  minDepth?: number;
  cards: EnemyCardDef[];
}

export interface ObstacleDef {
  n: string;
  glyph: string;
  hp: number;
}

export interface BattleObstacle {
  t: 'stone' | 'stalagmite';
  x: number;
  y: number;
  hp: number;
  u: number;
}

export interface BattleFoe {
  t: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  armor: number;
  tempArmor?: number;
  tempArmorTurns?: number;
  element?: EssenceElement;
  weakPower?: number;
  u: number;
  draw: EnemyCardDef[];
  disc: EnemyCardDef[];
  hand: EnemyCardDef[];
  en: number;
  maxEn: number;
  cooldowns: Record<string, number>;
  st: StatusMap;
  owner?: number;
}

export interface BattlePlayer {
  x: number;
  y: number;
  hp: number;
  st: StatusMap;
  weakPower?: number;
}

export interface Selection {
  type: DeckType;
  u: number | 'walk';
  k: string;
  en: boolean;
}

export interface ReactionMovePending {
  type: 'mv';
  u: number | 'walk';
  k: string;
  en: boolean;
  x: number;
  y: number;
}

export interface ReactionMoveCommitted {
  to: Point;
  v: number;
}

export interface StagedReactionAction {
  kind: 'move' | 'barrier';
  card: HandCard;
  k: string;
  en: boolean;
  cost: number;
  from: Point;
  to: Point;
  path: Point[];
  v: number;
  block: number;
  counter: number;
  airborne?: boolean;
  trail?: boolean;
  rock?: boolean;
  heal?: number;
  cleanse?: boolean;
  gainEn?: number;
  smokeSelf?: boolean;
  smokeOrigin?: boolean;
}

export interface IncomingAttack {
  foe: number;
  name: string;
  tiles: Point[];
  path: Point[];
  d: number;
  v: number;
  card?: number;
  st?: StatusMap;
  weakPower?: number;
  line: boolean;
  lob: boolean;
  r: number;
  a?: number;
  fire: boolean;
  smoke: boolean;
  push?: number;
  pull?: number;
  element?: EssenceElement;
  _blockedObs?: number;
}

export interface PendingPlayerAttack {
  name: string;
  damage: number;
  speed: number;
  tiles: Point[];
  path: Point[];
  ray?: Point[];
  rayIndex?: number;
  shape?: 'T' | 'cone';
  line: boolean;
  from: Point;
  aimEnd: Point;
  center: Point;
  st?: StatusMap;
  weakPower?: number;
  push?: number;
  pull?: number;
  brk?: boolean;
  smoke?: number;
  extinguish?: boolean;
  heal?: number;
  obs: number[];
  victims: number[];
  collisionVictims?: number[];
}

export interface FloatingText {
  id: number;
  x: number;
  y: number;
  txt: string;
  cls: 'd' | 'b' | 'g' | 'e' | 'm' | 'a';
  ttl?: number;
}

export type BattlePhase = 'player' | 'enemyResponse' | 'enemy' | 'reaction';

export interface BattleState {
  p: BattlePlayer;
  foes: BattleFoe[];
  mv: DeckPile;
  at: DeckPile;
  max: number;
  en: number;
  reg: number;
  turn: number;
  phase: BattlePhase;
  busy: boolean;
  over: 'win' | 'lose' | null;
  sel: Selection | null;
  recycledThisTurn: boolean;
  reaction: { tiles: Point[] } | null;
  reactionMove: ReactionMovePending | null;
  reactionMoves: ReactionMoveCommitted[];
  reactionStart: Point | null;
  reactionGuard: number;
  counterPower: number;
  energizeArmed: boolean;
  recycleArmed: boolean;
  undoCount: number;
  stagedReactions: StagedReactionAction[];
  attacks: IncomingAttack[];
  pendingPlayerAttack: PendingPlayerAttack | null;
  flash: Record<string, 'p' | 'e' | 'pe'>;
  floats: FloatingText[];
  aim: Point | null;
  obs: BattleObstacle[];
  fire: Record<string, number>;
  smoke: Record<string, number>;
  walkUsed: boolean;
  jumpHide: boolean;
  log: string[];
  foesDefeated: number;
  initialFoeKeys: string[];
  zoneGradeIndex: number;
  zoneElements: EssenceElement[];
  mods?: BattleModifiers;
  items: ForgeItemInstance[];
  cardsPlayed: number;
}

export interface BattleStartOptions {
  deck: DeckCounts;
  enemyCount?: number;
  enemyTypes?: string[];
  enemyHpBonus?: number;
  enemyArmorBonus?: number;
  zoneGradeIndex?: number;
  zoneElements?: EssenceElement[];
  isBossEncounter?: boolean;
  depth?: number;
  startHp?: number;
  biome?: string;
  modifiers?: BattleModifiers;
}

export type CaveNodeType =
  | 'entry'
  | 'battle'
  | 'essenceFire'
  | 'essenceEarth'
  | 'essenceWater'
  | 'essenceWind'
  | 'boss'
  | 'exit';

export interface CaveNode {
  id: number;
  x: number;
  y: number;
  type: CaveNodeType;
  name: string;
  desc: string;
  links: number[];
  depth: number;
}

export interface CaveState {
  siteId: string;
  siteName: string;
  quadrant: QuadrantId;
  gradeIndex: number;
  isMountain?: boolean;
  elements: EssenceElement[];
  nodes: CaveNode[];
  currentNode: number;
  visited: number[];
  revealed: number[];
  completedBattles: number[];
  depletedEssenceNodes: number[];
  keyGranted: boolean;
  lastNote: string;
}

export type QuadrantId = 'nw' | 'ne' | 'sw' | 'se' | 'mountain';

export interface ContinentSiteSpec {
  id: string;
  name: string;
  quadrant: QuadrantId;
  x: number;
  y: number;
  r: number;
  fixedActive?: boolean;
  isMountain?: boolean;
  elements: EssenceElement[];
  flavor: string;
  dormantNote: string;
}

export interface BirthTreeSpec {
  id: string;
  name: string;
  quadrant: QuadrantId;
  x: number;
  y: number;
  flavor: string;
}

export interface CrossingSpec {
  id: string;
  name: string;
  kind: 'gate' | 'ferry' | 'mountain_gate';
  x: number;
  y: number;
  w: number;
  h: number;
  from: QuadrantId;
  to: QuadrantId;
  passSideA: Point;
  passSideB: Point;
  requiredKeys?: EssenceElement[];
  lockedPrompt: string;
}

export interface WorldRunState {
  birthTreeId: string;
  activeSiteIds: string[];
  sites: Record<string, CaveState>;
  currentSiteId: string;
  unlockedCrossings: string[];
  passageKeys: number;
  collectedKeys: EssenceElement[];
}

export interface RunStats {
  battlesWon: number;
  foesExorcised: number;
  essencesAbsorbed: number;
  cardsCrafted: number;
  maxDepth: number;
  resonancesFormed: string[];
}

export interface SealProject {
  sealId: SealId;
  progress: number;
  required: number;
  minGradeIndex: number;
}

export interface ArchiveState {
  incarnation: number;
  totalExorcisms: number;
  bestDepth: number;
  totalCrafts: number;
  discoveredMorphologies: string[];
  discoveredEnemies: string[];
  discoveredEssences: EssenceElement[];
  discoveredLocations: string[];
  discoveredCards: string[];
  peakLiberations: number;
  karmaFire: number;
  karmaEarth: number;
  karmaWater: number;
  karmaWind: number;
  muted: boolean;
}

export interface BattleDebugConfig {
  foes: Record<string, number>;
  hp: number;
  deck: DeckCounts;
}

export type CardPoolSource = 'signature' | EssenceElement;

export type ForgeItemId =
  | 'ember_flask'
  | 'basalt_tonic'
  | 'cinder_draught'
  | 'tide_phial'
  | 'gale_feather';

export interface ForgeItemDef {
  id: ForgeItemId;
  name: string;
  summary: string;
}

export interface ForgeItemInstance {
  uid: number;
  id: ForgeItemId;
}

export interface ForgeProject {
  itemId: ForgeItemId;
  progress: number;
  required: number;
}

export type SealId = 'seal_spark' | 'seal_granite' | 'seal_sight' | 'seal_quicksilver';

export interface SealDef {
  id: SealId;
  name: string;
  summary: string;
  short: string;
  required: number;
  minGradeIndex: number;
}

export interface GradeSpec {
  index: number;
  id: string;
  label: string;
  rank: string;
  fuelNeeded: number;
  maxHpBonus: number;
  maxEnergyBonus: number;
  regenBonus: number;
}

export interface HeldEssenceItem {
  uid: number;
  element: EssenceElement;
  gradeIndex: number;
}

export interface CoreState {
  hearth: EssenceElement | null;
  season: EssenceElement | null;
  morphology: RecipeKey | null;
  gradeIndex: number;
  fuel: number;
  fuelCardProgress: number;
  fedEssences: EssenceElement[];
  heldEssences: HeldEssenceItem[];
  forgeProject: ForgeProject | null;
  seals: SealId[];
  sealProject: SealProject | null;
  cardsDrafted: number;
  skipPending: boolean;
  skipPlays: number;
  items: ForgeItemInstance[];
}

export interface BattleModifiers {
  coreLabel: string;
  gradeIndex: number;
  maxHp: number;
  maxEnergyBonus: number;
  startEnergyBonus: number;
  regenBonus: number;
  dodgeSpeedBonus: number;
  extraAtkDraw: number;
  items: ForgeItemInstance[];
}

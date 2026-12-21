export type Scene = 'title' | 'world' | 'cave' | 'battle' | 'reincarnated';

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

export type RecipeKey = 'ff' | 'ee' | 'fe' | 'ef';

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
  hearth: 'fire' | 'earth';
  season: 'fire' | 'earth';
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
  heal?: number;
  buffArmor?: number;
  summon?: string;
  st?: StatusMap;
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
  line: boolean;
  lob: boolean;
  r: number;
  a?: number;
  fire: boolean;
  smoke: boolean;
  _blockedObs?: number;
}

export interface PendingPlayerAttack {
  name: string;
  damage: number;
  speed: number;
  tiles: Point[];
  path: Point[];
  line: boolean;
  from: Point;
  aimEnd: Point;
  center: Point;
  st?: StatusMap;
  push?: number;
  pull?: number;
  brk?: boolean;
  obs: number[];
  victims: number[];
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
  mods?: BattleModifiers;
  items: ForgeItemInstance[];
  cardsPlayed: number;
}

export interface BattleStartOptions {
  deck: DeckCounts;
  enemyCount?: number;
  enemyTypes?: string[];
  enemyHpBonus?: number;
  depth?: number;
  startHp?: number;
  biome?: string;
  modifiers?: BattleModifiers;
}

export type CaveNodeType = 'entry' | 'battle' | 'essenceFire' | 'essenceEarth' | 'exit';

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
  nodes: CaveNode[];
  currentNode: number;
  visited: number[];
  revealed: number[];
  completedBattles: number[];
  depletedEssenceNodes: number[];
  lastNote: string;
}

export interface RunStats {
  battlesWon: number;
  foesExorcised: number;
  essencesAbsorbed: number;
  cardsCrafted: number;
  maxDepth: number;
  resonancesFormed: string[];
}

export interface CoreResonance {
  hearth: 'fire' | 'earth';
  season: 'fire' | 'earth';
  morphology: string;
}

export interface ArchiveState {
  incarnation: number;
  totalExorcisms: number;
  bestDepth: number;
  totalCrafts: number;
  discoveredMorphologies: string[];
  seals: SealId[];
  karmaFire: number;
  karmaEarth: number;
  muted: boolean;
}

export interface BattleDebugConfig {
  foes: Record<string, number>;
  hp: number;
  deck: DeckCounts;
}

export type EssenceElement = 'fire' | 'earth';

export type CardPoolSource = 'signature' | EssenceElement;

export type ForgeItemId = 'ember_flask' | 'basalt_tonic' | 'cinder_draught';

export interface ForgeItemDef {
  id: ForgeItemId;
  name: string;
  summary: string;
}

export interface ForgeItemInstance {
  uid: number;
  id: ForgeItemId;
}

export type SealId = 'seal_spark' | 'seal_granite' | 'seal_sight' | 'seal_quicksilver';

export interface SealDef {
  id: SealId;
  name: string;
  summary: string;
  short: string;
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

export interface CoreState {
  hearth: EssenceElement | null;
  season: EssenceElement | null;
  morphology: RecipeKey | null;
  gradeIndex: number;
  fuel: number;
  fuelCardProgress: number;
  fedEssences: EssenceElement[];
  heldEssences: Record<EssenceElement, number>;
  cardsDrafted: number;
  skipPending: boolean;
  skipPlays: number;
  items: ForgeItemInstance[];
}

export interface BattleModifiers {
  coreLabel: string;
  maxHp: number;
  maxEnergyBonus: number;
  startEnergyBonus: number;
  regenBonus: number;
  dodgeSpeedBonus: number;
  extraAtkDraw: number;
  items: ForgeItemInstance[];
}


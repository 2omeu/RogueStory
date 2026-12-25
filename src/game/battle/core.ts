import { ENEMY_ENERGY, GRID_SIZE, OBS, STATUS_META } from '../data/cards';
import { foeElementName, getEnemyCards, getEnemyDef, tintEnemySvg } from '../data/enemies';
import type {
  BattleFoe,
  BattleState,
  DeckPile,
  EnemyCardDef,
  EssenceElement,
  HandCard,
  Point,
  StatusKey,
  StatusMap,
} from '../types';

export const ORTHO_DIRS: ReadonlyArray<[number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

export const KING_DIRS: ReadonlyArray<[number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

let uidCounter = 0;
export const nextUid = () => ++uidCounter;

export const inb = (x: number, y: number) => x >= 0 && y >= 0 && x < GRID_SIZE && y < GRID_SIZE;

export const dd = (a: Point, b: Point) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export const cheb = (a: Point, b: Point) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

export const orthoNeighbors = (pos: Point): Point[] =>
  ORTHO_DIRS.map(([dx, dy]) => ({ x: pos.x + dx, y: pos.y + dy })).filter((q) => inb(q.x, q.y));

export const kingNeighbors = (pos: Point): Point[] =>
  KING_DIRS.map(([dx, dy]) => ({ x: pos.x + dx, y: pos.y + dy })).filter((q) => inb(q.x, q.y));

export const isOrthoLine = (from: Point, to: Point) =>
  (from.x === to.x || from.y === to.y) && !(from.x === to.x && from.y === to.y);

export const areaTiles = (t: Point, a?: number): Point[] => (a ? [t, ...orthoNeighbors(t)] : [t]);

export const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export const shuffle = <T,>(arr: T[]): T[] => {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

export const makeHandCard = (k: string): HandCard => ({ k, u: nextUid() });

export const makePile = (list: HandCard[]): DeckPile => ({
  draw: shuffle(list),
  disc: [],
  hand: [],
});

export const expandDeck = (counts: Record<string, number>): string[] =>
  Object.entries(counts).flatMap(([k, n]) => Array.from({ length: Math.max(0, n) }, () => k));

export const statusEntries = (st?: StatusMap): Array<{ key: StatusKey; count: number; short: string; label: string; color: string }> => {
  if (!st) return [];
  return (Object.entries(st) as Array<[StatusKey, number]>)
    .filter(([, n]) => n > 0)
    .map(([key, count]) => ({
      key,
      count,
      ...STATUS_META[key],
    }));
};

export const statusText = (st?: StatusMap): string =>
  statusEntries(st)
    .map((e) => `${e.short}${e.count}`)
    .join(' ');

export const effectiveSpeed = (u: { st?: StatusMap }, v: number) =>
  Math.max(0, v - ((u.st?.slow ?? 0) > 0 ? 1 : 0));

export const effectiveDamage = (u: { st?: StatusMap; weakPower?: number } | null, d: number) =>
  d <= 0 ? 0 : Math.max(0, d - ((u?.st?.weak ?? 0) > 0 ? (u?.weakPower ?? 1) : 0));

export const effectiveRange = (u: { st?: StatusMap } | null, r?: number) =>
  (u?.st?.blinded ?? 0) > 0 ? Math.min(r ?? 1, 1) : r ?? 1;

export const entityName = (e: { t: string; element?: EssenceElement }): string => {
  const f = getEnemyDef(e.t);
  if (f) return foeElementName(e.t, e.element);
  return OBS[e.t as 'stone' | 'stalagmite']?.n ?? e.t;
};

export const foeAvatar = (f: BattleFoe): string => tintEnemySvg(f.t, f.element);

export const obsAt = (G: BattleState, x: number, y: number) =>
  G.obs.some((o) => o.x === x && o.y === y && o.hp > 0);

export const smokeAt = (G: BattleState, x: number, y: number) => (G.smoke[`${x},${y}`] ?? 0) > 0;

export const blockerAt = (G: BattleState, x: number, y: number) =>
  obsAt(G, x, y) || G.foes.some((f) => f.hp > 0 && f.x === x && f.y === y);

export function fillDeck(d: DeckPile, targetHand: number) {
  while (d.hand.length < targetHand) {
    if (!d.draw.length) {
      if (!d.disc.length) break;
      d.draw = shuffle(d.disc);
      d.disc = [];
    }
    const next = d.draw.pop();
    if (!next) break;
    d.hand.push(next);
  }
}

export function fillEnemyHand(f: BattleFoe, targetHand = 3) {
  while (f.hand.length < targetHand) {
    if (!f.draw.length) {
      if (!f.disc.length) break;
      f.draw = shuffle(f.disc);
      f.disc = [];
    }
    const next = f.draw.pop();
    if (!next) break;
    f.hand.push(next);
  }
}

export function spendEnemyCard(G: BattleState, f: BattleFoe, c: EnemyCardDef) {
  f.hand = f.hand.filter((x) => x.uid !== c.uid);
  f.disc.push(c);
  f.cooldowns[c.id] = G.turn + 2;
  f.en = Math.max(0, f.en - (c.c || 1));
}

export function spendPlayerCard(G: BattleState, type: 'mv' | 'at', c: HandCard) {
  if (c.u === 'walk') {
    G.walkUsed = true;
    return;
  }
  const d = type === 'mv' ? G.mv : G.at;
  d.hand = d.hand.filter((x) => x.u !== c.u);
  d.disc.push(c);
}

export function addFloat(
  G: BattleState,
  x: number,
  y: number,
  txt: string,
  cls: 'd' | 'b' | 'g' | 'e' | 'm' | 'a',
  flash?: 'p' | 'e' | 'pe',
  ttl?: number,
) {
  G.floats.push({ id: nextUid(), x, y, txt, cls, ttl });
  if (flash) G.flash[`${x},${y}`] = flash;
}

export function addStatus(
  G: BattleState,
  u: { x: number; y: number; st: StatusMap; weakPower?: number },
  st: StatusMap,
  weakPower = 1,
) {
  for (const [k, val] of Object.entries(st) as Array<[StatusKey, number]>) {
    if (!val) continue;
    u.st[k] = (u.st[k] ?? 0) + val;
    if (k === 'weak') {
      u.weakPower = Math.max(u.weakPower ?? 1, weakPower);
      addFloat(G, u.x, u.y, `+${val} Weak (-${u.weakPower})`, 'm');
    } else {
      addFloat(G, u.x, u.y, `+${val} ${STATUS_META[k].label}`, 'm');
    }
  }
}

export function applyCloudBlind(
  G: BattleState,
  u: { x: number; y: number; st: StatusMap },
  who?: string,
) {
  const prev = u.st.blinded ?? 0;
  u.st.blinded = Math.max(prev, 2);
  if (prev < 2) {
    addFloat(G, u.x, u.y, 'Blinded (No Atk)', 'm');
    if (who) G.log.push(`${who} is engulfed by Mist and cannot attack.`);
  }
}

export const isTotallyBlinded = (G: BattleState, u: { x: number; y: number; st?: StatusMap }) =>
  (u.st?.blinded ?? 0) >= 2 || smokeAt(G, u.x, u.y);

export function tickStatuses(G: BattleState, u: { x: number; y: number; hp: number; st: StatusMap }, who: string) {
  const s = u.st;
  if ((s.poisoned ?? 0) > 0) {
    const p = s.poisoned!;
    u.hp -= p;
    addFloat(G, u.x, u.y, `-${p} Poison`, 'd');
    G.log.push(`${who} takes ${p} poison damage.`);
    s.poisoned = p - 1;
  }
  if ((s.bleeding ?? 0) > 0) {
    u.hp -= 1;
    addFloat(G, u.x, u.y, '-1 Bleed', 'd');
    G.log.push(`${who} bleeds (-1).`);
    s.bleeding = (s.bleeding ?? 1) - 1;
  }
  if ((s.slow ?? 0) > 0) s.slow = s.slow! - 1;
  if ((s.stunned ?? 0) > 0) s.stunned = s.stunned! - 1;
}

export function tickEndOfTurnStatuses(u: { st: StatusMap; weakPower?: number }) {
  if ((u.st.weak ?? 0) > 0) {
    u.st.weak = u.st.weak! - 1;
    if (u.st.weak <= 0) {
      delete u.st.weak;
      delete u.weakPower;
    }
  }
  if ((u.st.blinded ?? 0) > 0) {
    u.st.blinded = u.st.blinded! - 1;
    if (u.st.blinded <= 0) {
      delete u.st.blinded;
    }
  }
}

export function healPlayer(G: BattleState, amount: number, x = G.p.x, y = G.p.y): number {
  if (amount <= 0) return 0;
  const maxHp = G.mods?.maxHp ?? 20;
  const before = G.p.hp;
  G.p.hp = Math.min(maxHp, G.p.hp + amount);
  const gained = G.p.hp - before;
  if (gained > 0) {
    addFloat(G, x, y, `+${gained} HP`, 'g');
  }
  return gained;
}

export function cleansePlayer(G: BattleState, x = G.p.x, y = G.p.y): boolean {
  const keys: StatusKey[] = ['slow', 'stunned', 'bleeding', 'poisoned', 'blinded', 'weak'];
  let removed = false;
  for (const k of keys) {
    if ((G.p.st[k] ?? 0) > 0) {
      delete G.p.st[k];
      removed = true;
    }
  }
  if (removed) {
    delete G.p.weakPower;
    addFloat(G, x, y, 'Cleansed', 'g');
  }
  return removed;
}

export function hurtEntity(
  G: BattleState,
  e: { t: string; x: number; y: number; hp: number; armor?: number; tempArmor?: number; element?: EssenceElement },
  amount: number,
  tag?: string,
  brk?: boolean,
): number {
  const isFoe = !!getEnemyDef(e.t);
  const armor = isFoe && !brk ? (e.armor ?? 0) + (e.tempArmor ?? 0) : 0;
  const absorbed = Math.min(amount, armor);
  const dmg = Math.max(0, amount - absorbed);
  e.hp -= dmg;
  if (dmg > 0) addFloat(G, e.x, e.y, `-${dmg}${tag ? ` ${tag}` : ''}`, 'd', 'p');
  if (absorbed > 0) addFloat(G, e.x, e.y, `Block ${absorbed}`, 'b');
  if (dmg === 0 && absorbed === 0) addFloat(G, e.x, e.y, '0', 'm');
  return dmg;
}

export function cleanObstacles(G: BattleState) {
  G.obs = G.obs.filter((o) => {
    if (o.hp <= 0) {
      G.log.push(`${OBS[o.t].n} shattered.`);
      return false;
    }
    return true;
  });
}

export function checkBattleEnd(G: BattleState): boolean {
  const deadOwners = new Set<number>();
  G.foes = G.foes.filter((f) => {
    if (f.hp <= 0) {
      deadOwners.add(f.u);
      if (!f.owner) G.foesDefeated += 1;
      G.log.push(`${entityName(f)} exorcised.`);
      return false;
    }
    return true;
  });
  if (deadOwners.size) {
    G.foes = G.foes.filter((f) => {
      if (f.owner && deadOwners.has(f.owner)) {
        addFloat(G, f.x, f.y, 'dissolved', 'm');
        G.log.push(`${entityName(f)} collapses without its anchor.`);
        return false;
      }
      return true;
    });
  }
  if (G.p.hp <= 0) G.over = 'lose';
  else if (!G.foes.length) G.over = 'win';
  return !!G.over;
}

export function makeFoe(
  key: string,
  x: number,
  y: number,
  {
    hpBonus = 0,
    armorBonus = 0,
    owner,
    element,
  }: { hpBonus?: number; armorBonus?: number; owner?: number; element?: EssenceElement } = {},
): BattleFoe {
  const def = getEnemyDef(key);
  if (!def) {
    throw new Error(`Unknown enemy key: ${key}`);
  }
  const hp = def.hp + hpBonus;
  const maxEn = def.maxEn ?? ENEMY_ENERGY.max;
  const startEn = def.isBoss ? Math.min(maxEn, ENEMY_ENERGY.start + 1) : ENEMY_ENERGY.start;
  const foe: BattleFoe = {
    t: key,
    x,
    y,
    hp,
    maxHp: hp,
    armor: (def.armor || 0) + armorBonus,
    tempArmor: 0,
    tempArmorTurns: 0,
    element,
    u: nextUid(),
    draw: shuffle(getEnemyCards(key, element).map((c) => ({ ...c, uid: nextUid() }))),
    disc: [],
    hand: [],
    en: startEn,
    maxEn,
    cooldowns: {},
    st: {},
  };
  if (owner !== undefined) foe.owner = owner;
  return foe;
}

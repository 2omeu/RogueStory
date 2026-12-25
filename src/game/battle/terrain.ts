import { FIRE_DMG, GRID_SIZE, MOVES } from '../data/cards';
import type { AtkCardDef, BattleObstacle, BattleState, Point } from '../types';
import {
  applyCloudBlind,
  areaTiles,
  blockerAt,
  dd,
  effectiveRange,
  entityName,
  hurtEntity,
  inb,
  isOrthoLine,
  kingNeighbors,
  nextUid,
  obsAt,
  orthoNeighbors,
  smokeAt,
} from './core';
import { spawnVfx } from './vfx';

export function igniteTiles(G: BattleState, ts: Point[]) {
  ts.forEach((t) => {
    if (inb(t.x, t.y) && !obsAt(G, t.x, t.y)) G.fire[`${t.x},${t.y}`] = 3;
  });
}

export function extinguishTiles(G: BattleState, ts: Point[]): number {
  let count = 0;
  ts.forEach((t) => {
    const key = `${t.x},${t.y}`;
    if (G.fire[key]) {
      delete G.fire[key];
      spawnVfx('smoke', t.x, t.y, '#7dd3fc');
      count += 1;
    }
  });
  return count;
}

export function smokeTiles(G: BattleState, ts: Point[]) {
  ts.forEach((t) => {
    if (inb(t.x, t.y) && !obsAt(G, t.x, t.y)) {
      G.smoke[`${t.x},${t.y}`] = 2;
      spawnVfx('smoke', t.x, t.y, '#cbd5e1');
      if (G.p.x === t.x && G.p.y === t.y) {
        applyCloudBlind(G, G.p, 'You');
      }
      const f = G.foes.find((foe) => foe.hp > 0 && foe.x === t.x && foe.y === t.y);
      if (f) {
        applyCloudBlind(G, f, entityName(f));
      }
    }
  });
}

export function smokeMove(G: BattleState, u: { x: number; y: number; t?: string; st: Record<string, number | undefined> }, path: Point[], who?: string) {
  for (const t of path) {
    if (smokeAt(G, t.x, t.y)) {
      applyCloudBlind(G, u, who ?? entityName({ t: u.t ?? '' }));
      break;
    }
  }
}

export function smokeEndTurn(G: BattleState, u: { x: number; y: number; hp: number; t?: string; st: Record<string, number | undefined> }, who?: string) {
  if (u.hp <= 0) return;
  if (smokeAt(G, u.x, u.y)) {
    applyCloudBlind(G, u, who ?? entityName({ t: u.t ?? '' }));
  }
}

export function stepPath(x0: number, y0: number, x1: number, y1: number): Point[] {
  const r: Point[] = [];
  let x = x0;
  let y = y0;
  while (x !== x1) {
    x += Math.sign(x1 - x);
    r.push({ x, y });
  }
  while (y !== y1) {
    y += Math.sign(y1 - y);
    r.push({ x, y });
  }
  return r;
}

export function findMovePath(
  G: BattleState,
  from: Point,
  to: Point,
  maxDist: number,
  opts?: { ignoreId?: number; isEnemy?: boolean; king?: boolean },
): Point[] | null {
  if (from.x === to.x && from.y === to.y) return [];
  const ignoreId = opts?.ignoreId;
  const isEnemy = !!opts?.isEnemy;
  const useKing = !!opts?.king;
  const blocked = (x: number, y: number) => {
    if (!inb(x, y)) return true;
    if (obsAt(G, x, y)) return true;
    if (G.foes.some((f) => f.hp > 0 && f.u !== ignoreId && f.x === x && f.y === y)) return true;
    if (isEnemy && G.p.x === x && G.p.y === y) return true;
    return false;
  };
  if (blocked(to.x, to.y)) return null;
  const q: Array<{ x: number; y: number; path: Point[] }> = [{ x: from.x, y: from.y, path: [] }];
  const seen = new Set<string>([`${from.x},${from.y}`]);
  while (q.length) {
    const cur = q.shift()!;
    if (cur.path.length >= maxDist) continue;
    for (const nb of useKing ? kingNeighbors(cur) : orthoNeighbors(cur)) {
      const key = `${nb.x},${nb.y}`;
      if (seen.has(key) || blocked(nb.x, nb.y)) continue;
      if (nb.x !== cur.x && nb.y !== cur.y && blocked(nb.x, cur.y) && blocked(cur.x, nb.y)) continue;
      seen.add(key);
      const np = [...cur.path, nb];
      if (nb.x === to.x && nb.y === to.y) return np;
      q.push({ x: nb.x, y: nb.y, path: np });
    }
  }
  return null;
}

export function burnMove(G: BattleState, e: { t: string; x: number; y: number; hp: number; armor?: number }, path: Point[], who?: string) {
  const label = who ?? entityName(e);
  for (const t of path) {
    if (G.fire[`${t.x},${t.y}`]) {
      hurtEntity(G, e, FIRE_DMG, 'Fire');
      spawnVfx('fire', t.x, t.y, '#ff6b2b');
      G.log.push(`${label} crosses fire (-${FIRE_DMG}).`);
      break;
    }
  }
}

export function burnEndTurn(G: BattleState, u: { t: string; x: number; y: number; hp: number; armor?: number }, who?: string) {
  if (u.hp <= 0) return;
  if (G.fire[`${u.x},${u.y}`]) {
    hurtEntity(G, u, FIRE_DMG, 'Fire');
    spawnVfx('fire', u.x, u.y, '#ff6b2b');
    G.log.push(`${who ?? entityName(u)} ends turn in fire (-${FIRE_DMG}).`);
  }
}

export function trailFrom(G: BattleState, x0: number, y0: number) {
  igniteTiles(G, [{ x: x0, y: y0 }, ...stepPath(x0, y0, G.p.x, G.p.y).slice(0, -1)]);
}

export function placeWallAt(G: BattleState, tx: number, ty: number, cancelAttack = false): boolean {
  if (!inb(tx, ty) || obsAt(G, tx, ty) || (G.p.x === tx && G.p.y === ty)) return false;
  const ax = tx - G.p.x;
  const ay = ty - G.p.y;
  let dx = 0;
  let dy = 0;
  if (Math.abs(ax) >= Math.abs(ay)) dx = Math.sign(ax);
  else dy = Math.sign(ay);

  const foe = G.foes.find((f) => f.hp > 0 && f.x === tx && f.y === ty);
  if (foe) {
    const free = (x: number, y: number) =>
      inb(x, y) && !blockerAt(G, x, y) && !(G.p.x === x && G.p.y === y) && !(x === tx && y === ty);
    let to: Point | null = (dx || dy) && free(tx + dx, ty + dy) ? { x: tx + dx, y: ty + dy } : null;
    if (!to) {
      let best = Infinity;
      for (let y = 0; y < GRID_SIZE; y++) {
        for (let x = 0; x < GRID_SIZE; x++) {
          if (!free(x, y)) continue;
          const dist = dd({ x, y }, { x: tx, y });
          if (dist < best) {
            best = dist;
            to = { x, y };
          }
        }
      }
    }
    if (!to) return false;
    foe.x = to.x;
    foe.y = to.y;
    if (G.fire[`${to.x},${to.y}`]) {
      hurtEntity(G, foe, FIRE_DMG, 'Fire');
      spawnVfx('fire', to.x, to.y, '#ff6b2b');
    }
    if (cancelAttack) G.attacks = G.attacks.filter((q) => q.foe !== foe.u);
    G.log.push(`${entityName(foe)} is hurled back by Stone Wall${cancelAttack ? ' and loses the attack.' : '.'}`);
  }

  G.obs.push({ t: 'stone', x: tx, y: ty, hp: MOVES.wall.rockHp ?? 5, u: nextUid() });
  delete G.fire[`${tx},${ty}`];
  delete G.smoke[`${tx},${ty}`];
  spawnVfx('impact', tx, ty, '#b8a57a');
  return true;
}

export function barrierRock(G: BattleState) {
  const a = G.attacks[0];
  const src = a && G.foes.find((f) => f.u === a.foe);
  if (!src) return;
  const ax = src.x - G.p.x;
  const ay = src.y - G.p.y;
  let dx = 0;
  let dy = 0;
  if (Math.abs(ax) >= Math.abs(ay)) dx = Math.sign(ax);
  else dy = Math.sign(ay);
  const tx = G.p.x + dx;
  const ty = G.p.y + dy;
  if ((!dx && !dy) || !inb(tx, ty) || obsAt(G, tx, ty)) return;
  if (placeWallAt(G, tx, ty, true)) {
    G.log.push('A stone barrier erupts before you.');
  }
}

export function pushEntity(
  G: BattleState,
  e: { t: string; x: number; y: number; hp: number; armor?: number; u?: number },
  dx: number,
  dy: number,
  n: number,
  guardMap?: Record<number, number>,
) {
  for (let i = 0; i < n; i++) {
    const x = e.x + dx;
    const y = e.y + dy;
    if (!inb(x, y) || (G.p.x === x && G.p.y === y)) break;
    const blocker =
      G.foes.find((f) => (f as unknown) !== e && f.hp > 0 && f.x === x && f.y === y) ||
      G.obs.find((o) => (o as unknown) !== e && o.hp > 0 && o.x === x && o.y === y);
    if (blocker) {
      hurtEntity(G, e, 2, 'Slam');
      const blockerGuard = 'u' in blocker && blocker.u ? (guardMap?.[blocker.u] ?? 0) : 0;
      const slamOnBlocker = Math.max(0, 2 - blockerGuard);
      hurtEntity(G, blocker, slamOnBlocker, 'Slam');
      spawnVfx('impact', blocker.x, blocker.y, '#e7b84b');
      G.log.push(`${entityName(e)} slams into ${entityName(blocker)} (-2 / -${slamOnBlocker}).`);
      break;
    }
    e.x = x;
    e.y = y;
    if (G.fire[`${x},${y}`]) {
      hurtEntity(G, e, FIRE_DMG, 'Fire');
      spawnVfx('fire', x, y, '#ff6b2b');
      G.log.push(`${entityName(e)} is shoved into fire (-${FIRE_DMG}).`);
    }
  }
}

export function lineTiles(from: Point, to: Point): Point[] {
  if (!isOrthoLine(from, to)) return [];
  const out: Point[] = [];
  let x = from.x;
  let y = from.y;
  while (x !== to.x || y !== to.y) {
    x += Math.sign(to.x - x);
    y += Math.sign(to.y - y);
    if (inb(x, y)) out.push({ x, y });
  }
  return out;
}

export function rayTiles(from: Point, to: Point, maxRange: number): Point[] {
  if (!isOrthoLine(from, to) || maxRange <= 0) return [];
  const dx = Math.sign(to.x - from.x);
  const dy = Math.sign(to.y - from.y);
  const out: Point[] = [];
  for (let step = 1; step <= maxRange; step++) {
    const x = from.x + dx * step;
    const y = from.y + dy * step;
    if (!inb(x, y)) break;
    out.push({ x, y });
  }
  return out;
}

export function hasSmokeBetween(G: BattleState, from: Point, to: Point): boolean {
  if (from.x === to.x && from.y === to.y) return false;
  if (from.x === to.x || from.y === to.y) {
    const dx = Math.sign(to.x - from.x);
    const dy = Math.sign(to.y - from.y);
    let x = from.x + dx;
    let y = from.y + dy;
    while (x !== to.x || y !== to.y) {
      if (smokeAt(G, x, y)) return true;
      x += dx;
      y += dy;
    }
    return false;
  }
  if (Math.abs(to.x - from.x) === 1 && Math.abs(to.y - from.y) === 1) {
    return smokeAt(G, to.x, from.y) && smokeAt(G, from.x, to.y);
  }
  const steps = 16;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const cx = Math.floor(from.x + 0.5 + (to.x - from.x) * t);
    const cy = Math.floor(from.y + 0.5 + (to.y - from.y) * t);
    if ((cx === from.x && cy === from.y) || (cx === to.x && cy === to.y)) continue;
    if (smokeAt(G, cx, cy)) return true;
  }
  return false;
}

export function firstObsBetween(G: BattleState, from: Point, to: Point): BattleObstacle | null {
  if (from.x !== to.x && from.y !== to.y) {
    const o1 = G.obs.find((o) => o.hp > 0 && o.x === to.x && o.y === from.y);
    const o2 = G.obs.find((o) => o.hp > 0 && o.x === from.x && o.y === to.y);
    return o1 && o2 ? o1 : null;
  }
  const dx = Math.sign(to.x - from.x);
  const dy = Math.sign(to.y - from.y);
  let x = from.x + dx;
  let y = from.y + dy;
  while (x !== to.x || y !== to.y) {
    const ob = G.obs.find((o) => o.hp > 0 && o.x === x && o.y === y);
    if (ob) return ob;
    x += dx;
    y += dy;
  }
  return null;
}

export function hasLineOfSight(G: BattleState, from: Point, to: Point, ignoreId: number | null = null): boolean {
  if (from.x !== to.x && from.y !== to.y) {
    const clear1 = !obsAt(G, to.x, from.y) && !smokeAt(G, to.x, from.y);
    const clear2 = !obsAt(G, from.x, to.y) && !smokeAt(G, from.x, to.y);
    return clear1 || clear2;
  }
  const dx = Math.sign(to.x - from.x);
  const dy = Math.sign(to.y - from.y);
  let x = from.x + dx;
  let y = from.y + dy;
  while (x !== to.x || y !== to.y) {
    if (
      G.foes.some((f) => f.u !== ignoreId && f.x === x && f.y === y) ||
      (G.p.x === x && G.p.y === y) ||
      obsAt(G, x, y) ||
      smokeAt(G, x, y)
    ) {
      return false;
    }
    x += dx;
    y += dy;
  }
  return true;
}

export function atkTiles(G: BattleState, d: AtkCardDef, x: number, y: number): { tiles: Point[]; path: Point[] } {
  if (d.shape === 'cone') {
    const dx = Math.sign(x - G.p.x);
    const dy = Math.sign(y - G.p.y);
    if (!dx && !dy) return { tiles: [], path: [] };
    const front = { x: G.p.x + dx, y: G.p.y + dy };
    if (!inb(front.x, front.y)) return { tiles: [], path: [] };
    if (effectiveRange(G.p, d.r) <= 1 || obsAt(G, front.x, front.y) || smokeAt(G, front.x, front.y)) {
      return { tiles: [front], path: [] };
    }
    const back = [
      { x: front.x + dx - dy, y: front.y + dy + dx },
      { x: front.x + dx, y: front.y + dy },
      { x: front.x + dx + dy, y: front.y + dy - dx },
    ].filter((q) => inb(q.x, q.y));
    return { tiles: [front, ...back], path: [] };
  }
  if (!d.line) return { tiles: areaTiles({ x, y }, d.a), path: [] };
  const path = lineTiles(G.p, { x, y });
  if (!path.length) return { tiles: [], path: [] };
  let e = path.findIndex((t) => smokeAt(G, t.x, t.y) || (!d.pull && blockerAt(G, t.x, t.y)));
  if (e < 0) e = path.length - 1;
  const tip = path[e];
  if (d.shape === 'T' && e === 2 && !smokeAt(G, tip.x, tip.y)) {
    const dx = Math.sign(x - G.p.x);
    const dy = Math.sign(y - G.p.y);
    const tTiles = [
      tip,
      { x: tip.x - dy, y: tip.y + dx },
      { x: tip.x + dy, y: tip.y - dx },
    ].filter((q) => inb(q.x, q.y));
    return { tiles: tTiles, path: path.slice(0, e) };
  }
  return { tiles: [tip], path: path.slice(0, e) };
}

export function bfsDistMap(G: BattleState, target: Point, ignoreId: number): Record<string, number> {
  const dist: Record<string, number> = {};
  const blocked = (x: number, y: number) =>
    !inb(x, y) ||
    obsAt(G, x, y) ||
    G.foes.some((o) => o.hp > 0 && o.u !== ignoreId && o.x === x && o.y === y);
  const queue: Array<{ x: number; y: number; d: number }> = [{ x: target.x, y: target.y, d: 0 }];
  dist[`${target.x},${target.y}`] = 0;
  while (queue.length) {
    const cur = queue.shift()!;
    for (const nb of kingNeighbors(cur)) {
      const key = `${nb.x},${nb.y}`;
      if (dist[key] !== undefined) continue;
      if (blocked(nb.x, nb.y)) continue;
      if (nb.x !== cur.x && nb.y !== cur.y && blocked(nb.x, cur.y) && blocked(cur.x, nb.y)) continue;
      dist[key] = cur.d + 1;
      queue.push({ x: nb.x, y: nb.y, d: cur.d + 1 });
    }
  }
  return dist;
}

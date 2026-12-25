import { sound } from '../audio';
import { ATKS, ENEMY_ENERGY, GRID_SIZE, MOVES, OBS, PLAYER_ENERGY, PLAYER_MAX_HP } from '../data/cards';
import { getEnemyDef, getSpawnPool, PLAYER_SVG } from '../data/enemies';
import { FORGE_ITEMS, scaleTempShieldByGrade, scaleWeakByGrade } from '../data/progression';
import type {
  AtkCardDef,
  BattleFoe,
  BattlePhase,
  BattleStartOptions,
  BattleState,
  DeckType,
  HandCard,
  IncomingAttack,
  MoveCardDef,
  PendingPlayerAttack,
  Point,
  ReactionMoveCommitted,
  ReactionMovePending,
  Selection,
  StatusMap,
} from '../types';
import {
  addFloat,
  addStatus,
  areaTiles,
  blockerAt,
  cheb,
  checkBattleEnd,
  cleanObstacles,
  cleansePlayer,
  dd,
  effectiveDamage,
  effectiveRange,
  effectiveSpeed,
  entityName,
  expandDeck,
  fillDeck,
  fillEnemyHand,
  foeAvatar,
  healPlayer,
  hurtEntity,
  inb,
  isOrthoLine,
  isTotallyBlinded,
  makeFoe,
  makeHandCard,
  makePile,
  nextUid,
  obsAt,
  orthoNeighbors,
  sleep,
  smokeAt,
  spendEnemyCard,
  spendPlayerCard,
  tickEndOfTurnStatuses,
  tickStatuses,
} from './core';
import {
  atkTiles,
  barrierRock,
  bfsDistMap,
  burnEndTurn,
  burnMove,
  extinguishTiles,
  findMovePath,
  firstObsBetween,
  hasLineOfSight,
  hasSmokeBetween,
  igniteTiles,
  placeWallAt,
  pushEntity,
  rayTiles,
  smokeEndTurn,
  smokeMove,
  smokeTiles,
  trailFrom,
} from './terrain';
import { playAttackVfx, spawnJumpArc, spawnMoveTrail, spawnVfx } from './vfx';

export const ENERGIZE_COST = 1;

export function canEnergize(type: DeckType, d: MoveCardDef | AtkCardDef, phase: BattlePhase): boolean {
  if (type === 'at') return phase === 'player';
  const m = d as MoveCardDef;
  if (phase === 'reaction') return !!m.v;
  return phase === 'player' && m.r !== undefined && (m.kind !== 'barrier' || !!m.rock);
}

export function applyEnergizeMove(d: MoveCardDef, phase: BattlePhase): MoveCardDef {
  if (!canEnergize('mv', d, phase)) return d;
  if (phase === 'reaction') return { ...d, c: d.c + ENERGIZE_COST, v: (d.v ?? 0) + 1 };
  return { ...d, c: d.c + ENERGIZE_COST, r: (d.r ?? 0) + 1 };
}

export function applyEnergizeAtk(d: AtkCardDef, phase: BattlePhase): AtkCardDef {
  if (!canEnergize('at', d, phase)) return d;
  return { ...d, c: d.c + ENERGIZE_COST, d: d.d + 1 };
}

export function selMoveDef(G: BattleState, s: Selection | ReactionMovePending): MoveCardDef {
  const base = MOVES[s.k];
  return s.en ? applyEnergizeMove(base, G.phase) : base;
}

export function selAtkDef(G: BattleState, s: Selection): AtkCardDef {
  const base = ATKS[s.k];
  return s.en ? applyEnergizeAtk(base, G.phase) : base;
}

export function projectedPlayerPos(G: BattleState): Point {
  const moves = G.stagedReactions.filter((a) => a.kind === 'move');
  if (moves.length > 0) return moves[moves.length - 1].to;
  return { x: G.p.x, y: G.p.y };
}

export function posAtImpact(G: BattleState, a: IncomingAttack, pending?: ReactionMoveCommitted | null): Point {
  let pos: Point = G.reactionStart ?? { x: G.p.x, y: G.p.y };
  const chain = pending ? [...G.reactionMoves, pending] : G.reactionMoves;
  for (const m of chain) {
    if (m.v < a.v) break;
    pos = m.to;
  }
  return pos;
}

export function validMv(G: BattleState, x: number, y: number, d: MoveCardDef, from: Point = G.p): boolean {
  if (!inb(x, y)) return false;
  if (d.rock) {
    if (obsAt(G, x, y) || (from.x === x && from.y === y)) return false;
    const dist = dd({ x, y }, from);
    return dist >= 1 && dist <= (d.r ?? 0);
  }
  if (blockerAt(G, x, y)) return false;
  const dist = d.king ? cheb({ x, y }, from) : dd({ x, y }, from);
  if (dist < 1 || dist > (d.r ?? 0)) return false;
  if (d.jump) return true;
  return !!findMovePath(G, from, { x, y }, d.r ?? 0, { king: !!d.king });
}

export function validAt(G: BattleState, x: number, y: number, d: AtkCardDef): boolean {
  if (isTotallyBlinded(G, G.p)) return false;
  const n = dd({ x, y }, G.p);
  const maxR = effectiveRange(G.p, d.r);
  if (!inb(x, y) || n < (d.self ? 0 : 1) || n > maxR) return false;
  if (n > 1 && hasSmokeBetween(G, G.p, { x, y })) return false;
  if (d.line) return isOrthoLine(G.p, { x, y });
  if (!d.lob && n > 1 && !hasLineOfSight(G, G.p, { x, y })) return false;
  return true;
}

export function createBattleState(opts: BattleStartOptions): BattleState {
  const depth = opts.depth ?? 1;
  const enemyCount = opts.enemyCount ?? 1;
  const enemyHpBonus = opts.enemyHpBonus ?? 0;
  const enemyArmorBonus = opts.enemyArmorBonus ?? 0;
  const startHp = opts.startHp ?? PLAYER_MAX_HP;

  const mods = opts.modifiers;
  const G: BattleState = {
    p: { x: 2, y: 5, hp: startHp, st: {} },
    foes: [],
    mv: makePile(expandDeck(opts.deck.mv).map(makeHandCard)),
    at: makePile(expandDeck(opts.deck.at).map(makeHandCard)),
    max: PLAYER_ENERGY.max + (mods?.maxEnergyBonus ?? 0),
    en: Math.min(PLAYER_ENERGY.max + (mods?.maxEnergyBonus ?? 0), PLAYER_ENERGY.start + (mods?.startEnergyBonus ?? 0)),
    reg: PLAYER_ENERGY.regen + (mods?.regenBonus ?? 0),
    turn: 1,
    phase: 'player',
    busy: false,
    over: null,
    sel: null,
    recycledThisTurn: false,
    reaction: null,
    reactionMove: null,
    reactionMoves: [],
    reactionStart: null,
    reactionGuard: 0,
    counterPower: 0,
    energizeArmed: false,
    recycleArmed: false,
    undoCount: 0,
    stagedReactions: [],
    attacks: [],
    pendingPlayerAttack: null,
    flash: {},
    floats: [],
    aim: null,
    obs: [],
    fire: {},
    smoke: {},
    walkUsed: false,
    jumpHide: false,
    log: [opts.isBossEncounter ? (opts.enemyTypes?.includes('zone_boss') ? 'The Zone Sovereign rises before you!' : 'The Peak Guardian awakens before you!') : 'Combat begins. Your turn.'],
    foesDefeated: 0,
    initialFoeKeys: [],
    zoneGradeIndex: opts.zoneGradeIndex ?? 0,
    zoneElements: opts.zoneElements ? [...opts.zoneElements] : [],
    mods,
    items: mods?.items ? mods.items.map((it) => ({ ...it })) : [],
    cardsPlayed: 0,
  };

  const used = new Set<string>(['2,5']);
  const list =
    opts.enemyTypes && opts.enemyTypes.length
      ? opts.enemyTypes
      : opts.isBossEncounter
        ? ['peak_guardian']
        : (() => {
            const support = new Set(['healer', 'curser', 'summoner']);
            const pool = getSpawnPool(depth);
            const attackers = pool.filter((k) => !support.has(k));
            const out: string[] = [];
            for (let i = 0; i < enemyCount; i++) {
              const pickFrom = i === 0 || enemyCount === 1 ? attackers : pool;
              out.push(pickFrom[(Math.random() * pickFrom.length) | 0]);
            }
            return out;
          })();

  const zEls = opts.zoneElements && opts.zoneElements.length > 0 ? opts.zoneElements : undefined;
  list.forEach((k, idx) => {
    let ex = 0;
    let ey = 0;
    let guard = 0;
    do {
      ex = (Math.random() * GRID_SIZE) | 0;
      ey = (Math.random() * 3) | 0;
      guard++;
    } while (used.has(`${ex},${ey}`) && guard < 100);
    used.add(`${ex},${ey}`);
    const foeElement = k === 'peak_guardian' ? undefined : zEls ? zEls[idx % zEls.length] : undefined;
    G.foes.push(
      makeFoe(k, ex, ey, {
        hpBonus: enemyHpBonus,
        armorBonus: enemyArmorBonus,
        element: foeElement,
      }),
    );
  });

  (['stone', 'stone', 'stalagmite', 'stalagmite'] as const).forEach((k) => {
    let x = 0;
    let y = 1;
    let guard = 0;
    do {
      x = (Math.random() * GRID_SIZE) | 0;
      y = 1 + ((Math.random() * 4) | 0);
      guard++;
    } while (used.has(`${x},${y}`) && guard < 100);
    used.add(`${x},${y}`);
    G.obs.push({ t: k, x, y, hp: OBS[k].hp, u: nextUid() });
  });

  G.initialFoeKeys = [...list];
  G.foes.forEach((f) => fillEnemyHand(f, 3));
  fillDeck(G.mv, 3);
  fillDeck(G.at, 4 + (mods?.extraAtkDraw ?? 0));
  return G;
}

export class BattleController {
  public G: BattleState;
  private onUpdate: (snapshot: BattleState) => void;
  private flashTimer: number | null = null;
  private floatSeen = new Set<number>();
  private timers: number[] = [];
  private undoStack: BattleState[] = [];
  private disposed = false;

  constructor(opts: BattleStartOptions, onUpdate: (snapshot: BattleState) => void) {
    this.G = createBattleState(opts);
    this.onUpdate = onUpdate;
  }

  dispose() {
    this.disposed = true;
    if (this.flashTimer !== null) window.clearTimeout(this.flashTimer);
    this.timers.forEach((id) => window.clearTimeout(id));
    this.timers = [];
  }

  private schedule(fn: () => void, ms: number) {
    const id = window.setTimeout(() => {
      if (!this.disposed) fn();
    }, ms);
    this.timers.push(id);
  }

  private cloneState(src: BattleState): BattleState {
    return {
      ...src,
      p: { ...src.p, st: { ...src.p.st } },
      foes: src.foes.map((f) => ({
        ...f,
        st: { ...f.st },
        cooldowns: { ...f.cooldowns },
        draw: f.draw.map((c) => ({ ...c })),
        disc: f.disc.map((c) => ({ ...c })),
        hand: f.hand.map((c) => ({ ...c })),
      })),
      mv: { draw: src.mv.draw.map((c) => ({ ...c })), disc: src.mv.disc.map((c) => ({ ...c })), hand: src.mv.hand.map((c) => ({ ...c })) },
      at: { draw: src.at.draw.map((c) => ({ ...c })), disc: src.at.disc.map((c) => ({ ...c })), hand: src.at.hand.map((c) => ({ ...c })) },
      obs: src.obs.map((o) => ({ ...o })),
      fire: { ...src.fire },
      smoke: { ...src.smoke },
      reaction: src.reaction ? { tiles: src.reaction.tiles.map((t) => ({ ...t })) } : null,
      reactionMove: src.reactionMove ? { ...src.reactionMove } : null,
      reactionMoves: src.reactionMoves.map((m) => ({ to: { ...m.to }, v: m.v })),
      reactionStart: src.reactionStart ? { ...src.reactionStart } : null,
      stagedReactions: src.stagedReactions.map((r) => ({ ...r, from: { ...r.from }, to: { ...r.to }, path: r.path.map((p) => ({ ...p })), card: { ...r.card } })),
      attacks: src.attacks.map((a) => ({ ...a, tiles: a.tiles.map((t) => ({ ...t })), path: a.path.map((t) => ({ ...t })), st: a.st ? { ...a.st } : undefined })),
      pendingPlayerAttack: null,
      sel: null,
      aim: null,
      energizeArmed: false,
      recycleArmed: false,
      busy: false,
      jumpHide: false,
      floats: [],
      flash: {},
      log: [...src.log],
      items: src.items.map((it) => ({ ...it })),
      initialFoeKeys: [...src.initialFoeKeys],
    };
  }

  private pushUndo() {
    this.undoStack.push(this.cloneState(this.G));
    if (this.undoStack.length > 30) this.undoStack.shift();
    this.G.undoCount = this.undoStack.length;
  }

  private clearUndo() {
    this.undoStack = [];
    this.G.undoCount = 0;
  }

  private emit() {
    if (this.disposed) return;

    // Schedule per-float expiration so staggered enemy callouts fade smoothly without wiping newer ones
    for (const fl of this.G.floats) {
      if (!this.floatSeen.has(fl.id)) {
        this.floatSeen.add(fl.id);
        const ttl = fl.ttl ?? (fl.cls === 'a' ? 1450 : 1400);
        this.schedule(() => {
          this.floatSeen.delete(fl.id);
          const before = this.G.floats.length;
          this.G.floats = this.G.floats.filter((item) => item.id !== fl.id);
          if (this.G.floats.length !== before) this.emit();
        }, ttl);
      }
    }

    if (Object.keys(this.G.flash).length) {
      if (this.flashTimer !== null) window.clearTimeout(this.flashTimer);
      this.flashTimer = window.setTimeout(() => {
        if (this.disposed) return;
        this.G.flash = {};
        this.onUpdate({ ...this.G, flash: {} });
      }, 480);
    }

    this.G.undoCount = this.undoStack.length;
    this.onUpdate({
      ...this.G,
      p: { ...this.G.p, st: { ...this.G.p.st } },
      foes: this.G.foes.map((f) => ({ ...f, st: { ...f.st }, hand: [...f.hand] })),
      mv: { draw: [...this.G.mv.draw], disc: [...this.G.mv.disc], hand: [...this.G.mv.hand] },
      at: { draw: [...this.G.at.draw], disc: [...this.G.at.disc], hand: [...this.G.at.hand] },
      obs: this.G.obs.map((o) => ({ ...o })),
      fire: { ...this.G.fire },
      smoke: { ...this.G.smoke },
      attacks: this.G.attacks.map((a) => ({ ...a })),
      floats: [...this.G.floats],
      flash: { ...this.G.flash },
      log: [...this.G.log],
      reactionMoves: [...this.G.reactionMoves],
      stagedReactions: this.G.stagedReactions.map((r) => ({ ...r, path: [...r.path] })),
      energizeArmed: this.G.energizeArmed,
      recycleArmed: this.G.recycleArmed,
      undoCount: this.G.undoCount,
      items: this.G.items.map((it) => ({ ...it })),
      cardsPlayed: this.G.cardsPlayed,
    });
  }

  private mvFind(u: number | 'walk'): HandCard | null {
    if (u === 'walk') return this.G.walkUsed ? null : { k: 'walk', u: 'walk' };
    return this.G.mv.hand.find((c) => c.u === u) ?? null;
  }

  private applyUtilityEffects(eff: MoveCardDef, pos: Point) {
    const G = this.G;
    if (eff.heal) {
      const gained = healPlayer(G, eff.heal, pos.x, pos.y);
      if (gained > 0) {
        sound.heal();
        spawnVfx('heal', pos.x, pos.y, '#52bd84');
      }
    }
    if (eff.cleanse) {
      if (cleansePlayer(G, pos.x, pos.y)) {
        sound.heal();
        spawnVfx('heal', pos.x, pos.y, '#38bdf8');
      }
    }
    if (eff.gainEn) {
      const before = G.en;
      G.en = Math.min(G.max, G.en + eff.gainEn);
      const gained = G.en - before;
      if (gained > 0) {
        sound.absorb();
        spawnVfx('cyclone', pos.x, pos.y, '#5eead4');
        addFloat(G, pos.x, pos.y, `+${gained} Energy`, 'e');
      }
    }
  }

  private movePlayer(d: MoveCardDef, to: Point) {
    const ox = this.G.p.x;
    const oy = this.G.p.y;
    const airborne = !!(d.jump || d.air);
    const path = airborne ? [to] : (findMovePath(this.G, { x: ox, y: oy }, to, d.r ?? 1, { king: !!d.king }) ?? [to]);
    if (airborne) {
      sound.jump();
      spawnJumpArc({ x: ox, y: oy }, to, (hidden) => {
        this.G.jumpHide = hidden;
        this.emit();
      });
    } else {
      sound.move();
      spawnMoveTrail(PLAYER_SVG, [{ x: ox, y: oy }, ...path]);
    }
    this.G.p.x = to.x;
    this.G.p.y = to.y;
    if (!airborne) {
      const target = { t: 'player', x: this.G.p.x, y: this.G.p.y, hp: this.G.p.hp };
      burnMove(this.G, target, path, 'You');
      this.G.p.hp = target.hp;
      smokeMove(this.G, this.G.p, path, 'You');
    }
    if (d.trail) {
      trailFrom(this.G, ox, oy);
      spawnVfx('fire', to.x, to.y, '#ff6b2b');
    }
    if (d.smokeOrigin) {
      smokeTiles(this.G, [{ x: ox, y: oy }]);
      addFloat(this.G, ox, oy, 'Mist', 'b');
    }
    if (d.smokeSelf) {
      smokeTiles(this.G, [{ x: to.x, y: to.y }]);
      addFloat(this.G, to.x, to.y, 'Mist', 'b');
    }
    this.applyUtilityEffects(d, to);
  }

  pickCard(type: DeckType, u: number | 'walk') {
    const G = this.G;
    if (G.busy || G.over || G.phase === 'enemyResponse') return;
    if (G.phase !== 'player' && G.phase !== 'reaction') return;

    // Recycle mode: clicking any non-walk card recycles it for +1 Energy
    if (G.recycleArmed) {
      if (u === 'walk') return;
      this.recycleCard(type, u as number);
      return;
    }

    if (G.phase === 'reaction' && type !== 'mv') return;
    if (G.phase === 'player' && type === 'at' && isTotallyBlinded(G, G.p)) return;
    if (G.phase === 'reaction' && !this.mvFind(u)) return;
    if (G.sel && G.sel.u === u) {
      G.sel = null;
      G.aim = null;
      sound.click();
      this.emit();
      return;
    }
    const deck = type === 'mv' ? G.mv : G.at;
    const c = type === 'mv' && u === 'walk' ? this.mvFind('walk') : deck.hand.find((x) => x.u === u) ?? null;
    if (!c) return;
    const base = type === 'mv' ? MOVES[c.k] : ATKS[c.k];
    const wantsEn = G.energizeArmed && canEnergize(type, base, G.phase) && base.c + ENERGIZE_COST <= G.en;
    const effCost = base.c + (wantsEn ? ENERGIZE_COST : 0);
    if (effCost > G.en) return;

    if (type === 'mv') {
      const m = base as MoveCardDef;
      const hasPlayerUtility = !!(m.heal || m.cleanse || m.gainEn || m.smokeSelf);
      if (m.kind === 'barrier' && !m.rock && !hasPlayerUtility && G.phase !== 'reaction') return;
      if (G.phase === 'reaction' && m.kind !== 'barrier' && !m.v) return;

      // Utility barrier cards (e.g. Mending Mist) can also be cast proactively on player turn
      if (G.phase === 'player' && m.kind === 'barrier' && !m.rock && hasPlayerUtility) {
        this.pushUndo();
        G.en -= m.c;
        spendPlayerCard(G, 'mv', c);
        G.cardsPlayed += 1;
        G.sel = null;
        G.aim = null;
        G.energizeArmed = false;
        if (m.smokeSelf) {
          smokeTiles(G, [{ x: G.p.x, y: G.p.y }]);
          addFloat(G, G.p.x, G.p.y, 'Mist', 'b');
        }
        this.applyUtilityEffects(m, { x: G.p.x, y: G.p.y });
        G.log.push(`Used ${m.n}.`);
        this.emit();
        return;
      }

      // Reaction phase barrier cards stage immediately on click
      if (G.phase === 'reaction' && m.kind === 'barrier') {
        this.pushUndo();
        const eff = wantsEn ? applyEnergizeMove(m, G.phase) : m;
        const blockAmt = eff.block ?? 0;
        const counterAmt = eff.counter ? blockAmt : 0;
        const from = projectedPlayerPos(G);
        G.en -= eff.c;
        G.mv.hand = G.mv.hand.filter((x) => x.u !== c.u);
        G.reactionGuard += blockAmt;
        G.counterPower += counterAmt;
        this.applyUtilityEffects(eff, from);
        G.stagedReactions.push({
          kind: 'barrier',
          card: c,
          k: c.k,
          en: wantsEn,
          cost: eff.c,
          from,
          to: from,
          path: [],
          v: 0,
          block: blockAmt,
          counter: counterAmt,
          rock: !!eff.rock,
          heal: eff.heal,
          cleanse: eff.cleanse,
          gainEn: eff.gainEn,
          smokeSelf: eff.smokeSelf,
          smokeOrigin: eff.smokeOrigin,
        });
        G.sel = null;
        G.aim = null;
        G.energizeArmed = false;
        sound.shield();
        if (blockAmt > 0) addFloat(G, from.x, from.y, `Shield +${blockAmt}`, 'b');
        G.log.push(
          `Staged ${eff.n}${wantsEn ? ' (+)' : ''}${blockAmt ? ` (+D-${blockAmt})` : ''}${eff.rock ? ' (Wall)' : ''}.`,
        );
        this.emit();
        return;
      }
    }

    sound.click();
    G.aim = null;
    G.sel = { type, u, k: c.k, en: wantsEn };
    this.emit();
  }

  toggleEnergize() {
    const G = this.G;
    if (G.busy || G.over || (G.phase !== 'player' && G.phase !== 'reaction')) return;
    const nextArmed = !G.energizeArmed;
    G.energizeArmed = nextArmed;
    if (nextArmed) G.recycleArmed = false;
    if (G.sel) {
      const base = G.sel.type === 'mv' ? MOVES[G.sel.k] : ATKS[G.sel.k];
      if (canEnergize(G.sel.type, base, G.phase) && (!nextArmed || base.c + ENERGIZE_COST <= G.en)) {
        G.sel.en = nextArmed;
      } else if (!nextArmed) {
        G.sel.en = false;
      }
    }
    sound.click();
    this.emit();
  }

  toggleRecycle() {
    const G = this.G;
    const canAct = G.phase === 'player' || (G.phase === 'reaction' && G.attacks.length > 0);
    if (G.busy || G.over || !canAct || G.recycledThisTurn || G.en >= G.max) return;
    const next = !G.recycleArmed;
    G.recycleArmed = next;
    if (next) {
      G.energizeArmed = false;
      G.sel = null;
      G.aim = null;
    }
    sound.click();
    this.emit();
  }

  recycleCard(type: DeckType, u: number) {
    const G = this.G;
    const canAct = G.phase === 'player' || (G.phase === 'reaction' && G.attacks.length > 0);
    if (G.busy || G.over || !canAct || G.recycledThisTurn || G.en >= G.max) return;
    const d = type === 'mv' ? G.mv : G.at;
    const c = d.hand.find((x) => x.u === u);
    if (!c) return;
    this.pushUndo();
    d.hand = d.hand.filter((x) => x.u !== u);
    G.en = Math.min(G.max, G.en + 1);
    G.recycledThisTurn = true;
    G.recycleArmed = false;
    if (G.sel && G.sel.u === u) {
      G.sel = null;
      G.aim = null;
    }
    if (G.reactionMove && G.reactionMove.u === u) G.reactionMove = null;
    const label = type === 'mv' ? MOVES[c.k].n : ATKS[c.k].n;
    addFloat(G, G.p.x, G.p.y, '+1 Energy', 'e');
    G.log.push(`Recycled ${label}: +1 energy (removed from this battle).`);
    sound.absorb();
    this.emit();
  }

  useItem(uid: number) {
    const G = this.G;
    if (G.busy || G.over) return;
    if (G.phase !== 'player' && G.phase !== 'reaction') return;
    const item = G.items.find((it) => it.uid === uid);
    if (!item) return;

    this.pushUndo();
    const def = FORGE_ITEMS[item.id];
    G.items = G.items.filter((it) => it.uid !== uid);

    if (item.id === 'ember_flask') {
      const target = [...G.foes]
        .filter((f) => f.hp > 0)
        .sort((a, b) => dd(a, G.p) - dd(b, G.p))[0];
      if (target) {
        hurtEntity(G, target, 3);
        igniteTiles(G, [{ x: target.x, y: target.y }]);
        sound.explosion();
        spawnVfx('fire', target.x, target.y, '#ff6b2b');
        G.log.push(`Used ${def.name}: scorched ${entityName(target)} (-3) and ignited its tile.`);
      } else {
        G.log.push(`Used ${def.name}.`);
      }
    } else if (item.id === 'basalt_tonic') {
      const maxHp = G.mods?.maxHp ?? PLAYER_MAX_HP;
      const before = G.p.hp;
      G.p.hp = Math.min(maxHp, G.p.hp + 5);
      const gained = G.p.hp - before;
      if (G.phase === 'reaction') G.reactionGuard += 2;
      sound.heal();
      spawnVfx('heal', G.p.x, G.p.y, '#52bd84');
      if (gained > 0) addFloat(G, G.p.x, G.p.y, `+${gained} HP`, 'g');
      if (G.phase === 'reaction') addFloat(G, G.p.x, G.p.y, 'Shield +2', 'b');
      G.log.push(`Used ${def.name}: restored ${gained} HP${G.phase === 'reaction' ? ' and gained +2 Shield.' : '.'}`);
    } else if (item.id === 'cinder_draught') {
      G.en = Math.min(G.max, G.en + 4);
      sound.absorb();
      spawnVfx('shield', G.p.x, G.p.y, '#f0b93c');
      addFloat(G, G.p.x, G.p.y, '+4 Energy', 'e');
      G.log.push(`Used ${def.name}: recovered +4 Energy.`);
    } else if (item.id === 'tide_phial') {
      const gained = healPlayer(G, 4);
      const cleansed = cleansePlayer(G);
      sound.heal();
      spawnVfx('heal', G.p.x, G.p.y, '#38bdf8');
      G.log.push(`Used ${def.name}: restored ${gained} HP${cleansed ? ' and cleansed debuffs' : ''}.`);
    } else if (item.id === 'gale_feather') {
      const before = G.en;
      G.en = Math.min(G.max, G.en + 2);
      const gainedEn = G.en - before;
      fillDeck(G.mv, G.mv.hand.length + 1);
      fillDeck(G.at, G.at.hand.length + 1);
      sound.absorb();
      spawnVfx('shield', G.p.x, G.p.y, '#5eead4');
      if (gainedEn > 0) addFloat(G, G.p.x, G.p.y, `+${gainedEn} Energy`, 'e');
      addFloat(G, G.p.x, G.p.y, '+2 Cards', 'b');
      G.log.push(`Used ${def.name}: gained +${gainedEn} Energy and drew 1 Move + 1 Attack.`);
    }

    if (checkBattleEnd(G) && G.over === 'win') sound.victory();
    this.emit();
  }

  tapCell(x: number, y: number) {
    const G = this.G;
    if (G.busy || G.over || !G.sel) return;
    const s = G.sel;
    const c = s.type === 'mv' ? this.mvFind(s.u) : G.at.hand.find((q) => q.u === s.u) ?? null;
    if (!c) return;

    if (s.type === 'mv') {
      const d = selMoveDef(G, s);
      if (d.c > G.en) return;
      if (G.phase === 'reaction' && d.kind === 'barrier') return;
      if (G.phase === 'reaction') {
        const from = projectedPlayerPos(G);
        if (!validMv(G, x, y, d, from)) return;
        const airborne = !!(d.jump || d.air);
        const path = airborne ? [{ x, y }] : (findMovePath(G, from, { x, y }, d.r ?? 1, { king: !!d.king }) ?? [{ x, y }]);
        const mvSpd = effectiveSpeed(G.p, d.v ?? 0) + (G.mods?.dodgeSpeedBonus ?? 0);
        const blockAmt = d.block ?? 0;

        this.pushUndo();
        G.en -= d.c;
        if (c.u === 'walk') G.walkUsed = true;
        else G.mv.hand = G.mv.hand.filter((q) => q.u !== c.u);

        G.reactionGuard += blockAmt;
        G.reactionMoves.push({ to: { x, y }, v: mvSpd });
        this.applyUtilityEffects(d, { x, y });
        G.stagedReactions.push({
          kind: 'move',
          card: c,
          k: c.k,
          en: s.en,
          cost: d.c,
          from,
          to: { x, y },
          path,
          v: mvSpd,
          block: blockAmt,
          counter: 0,
          airborne,
          trail: !!d.trail,
          heal: d.heal,
          cleanse: d.cleanse,
          gainEn: d.gainEn,
          smokeSelf: d.smokeSelf,
          smokeOrigin: d.smokeOrigin,
        });
        G.sel = null;
        G.reactionMove = null;
        G.energizeArmed = false;
        sound.click();
        G.log.push(
          `Staged ${d.n}${s.en ? ' (+)' : ''} (V${mvSpd}${blockAmt ? ` · +D-${blockAmt}` : ''}). Add another or Resolve.`,
        );
        this.emit();
        return;
      }
      if (G.phase !== 'player' || !validMv(G, x, y, d)) return;
      if (d.rock) {
        this.pushUndo();
        if (!placeWallAt(G, x, y, false)) {
          this.undoStack.pop();
          G.undoCount = this.undoStack.length;
          return;
        }
        G.en -= d.c;
        spendPlayerCard(G, 'mv', c);
        G.cardsPlayed += 1;
        G.energizeArmed = false;
        G.log.push(`You raise a barrier with ${d.n}${s.en ? ' (+)' : ''}.`);
        G.sel = null;
        sound.hit();
        checkBattleEnd(G);
        this.emit();
        return;
      }
      this.pushUndo();
      G.en -= d.c;
      spendPlayerCard(G, 'mv', c);
      if (c.u !== 'walk') G.cardsPlayed += 1;
      G.energizeArmed = false;
      this.movePlayer(d, { x, y });
      G.log.push(`You used ${d.n}${s.en ? ' (+)' : ''}.`);
      G.sel = null;
      checkBattleEnd(G);
      this.emit();
      return;
    }

    const d = selAtkDef(G, s);
    if (d.c > G.en || G.phase !== 'player' || !validAt(G, x, y, d)) return;
    // Touch-friendly 2-tap: first tap previews path/AoE, second tap on same tile fires immediately
    if (G.aim && G.aim.x === x && G.aim.y === y) {
      this.confirmAttack();
      return;
    }
    G.aim = { x, y };
    sound.click();
    this.emit();
  }

  confirmAttack() {
    const G = this.G;
    if (G.busy || G.over || G.phase !== 'player' || !G.sel || G.sel.type !== 'at' || !G.aim) return;
    if (isTotallyBlinded(G, G.p)) return;
    const s = G.sel;
    const c = G.at.hand.find((q) => q.u === s.u);
    if (!c) return;
    const d = selAtkDef(G, s);
    const { x, y } = G.aim;
    if (d.c > G.en || !validAt(G, x, y, d)) return;

    this.pushUndo();
    G.aim = null;
    G.en -= d.c;
    spendPlayerCard(G, 'at', c);
    G.cardsPlayed += 1;
    G.sel = null;
    G.energizeArmed = false;
    G.recycleArmed = false;
    const { tiles, path } = atkTiles(G, d, x, y);
    const isStraightLine = !!d.line && d.shape !== 'cone' && !d.pull;
    const rawRay = isStraightLine ? rayTiles(G.p, { x, y }, effectiveRange(G.p, d.r)) : [];
    const smokeCut = rawRay.findIndex((t) => smokeAt(G, t.x, t.y));
    const fullRay = smokeCut >= 0 ? rawRay.slice(0, smokeCut + 1) : rawRay;

    if (d.fire) igniteTiles(G, [...path, ...tiles]);
    if (d.extinguish) {
      const ext = extinguishTiles(G, [...path, ...tiles]);
      if (ext > 0 && tiles.length) {
        addFloat(G, tiles[0].x, tiles[0].y, 'Extinguished', 'b');
        G.log.push(`${d.n} extinguishes ${ext} fire tile(s).`);
      }
    }
    if (d.smoke) {
      smokeTiles(G, tiles);
      if (tiles.length) addFloat(G, tiles[0].x, tiles[0].y, 'Mist', 'b');
    }
    if (d.heal) {
      const healed = healPlayer(G, d.heal);
      if (healed > 0) {
        sound.heal();
        spawnVfx('heal', G.p.x, G.p.y, '#38bdf8');
      }
    }

    const victims = isStraightLine
      ? G.foes.filter((f) => f.hp > 0 && fullRay.some((t) => t.x === f.x && t.y === f.y))
      : G.foes.filter((f) => f.hp > 0 && tiles.some((t) => t.x === f.x && t.y === f.y));
    const hitObs = isStraightLine
      ? G.obs.filter((o) => o.hp > 0 && fullRay.some((t) => t.x === o.x && t.y === o.y))
      : G.obs.filter((o) => o.hp > 0 && tiles.some((t) => t.x === o.x && t.y === o.y));

    if (!victims.length && !hitObs.length) {
      if (d.fire || d.smoke || d.extinguish || d.heal || isStraightLine) {
        const vfxTargets = isStraightLine && fullRay.length ? [fullRay[fullRay.length - 1]] : tiles;
        playAttackVfx(d.n, { x: G.p.x, y: G.p.y }, vfxTargets, { line: isStraightLine, lob: !!d.lob });
      } else {
        sound.click();
      }
      G.log.push(`${d.n} strikes open ground.`);
      this.emit();
      return;
    }

    const collisionSet = new Set<number>();
    const victimIds = new Set(victims.map((f) => f.u));
    if ((d.push || d.pull) && tiles.length > 0) {
      const nSlide = d.push ?? d.pull ?? 0;
      const center = tiles[0];
      const slideTargets = [...victims, ...hitObs];
      for (const e of slideTargets) {
        const origin = e.x === center.x && e.y === center.y ? G.p : center;
        if (e.x === origin.x && e.y === origin.y) continue;
        let dx = e.x - origin.x;
        let dy = e.y - origin.y;
        if (Math.abs(dx) >= Math.abs(dy)) {
          dx = Math.sign(dx);
          dy = 0;
        } else {
          dy = Math.sign(dy);
          dx = 0;
        }
        if (d.pull) {
          dx = -dx;
          dy = -dy;
        }
        for (let step = 1; step <= nSlide; step++) {
          const sx = e.x + dx * step;
          const sy = e.y + dy * step;
          if (!inb(sx, sy) || (G.p.x === sx && G.p.y === sy)) break;
          if (obsAt(G, sx, sy)) break;
          const foeHit = G.foes.find((f) => f.hp > 0 && f.x === sx && f.y === sy);
          if (foeHit) {
            if (!victimIds.has(foeHit.u)) collisionSet.add(foeHit.u);
            break;
          }
        }
      }
    }
    const collisionVictims = Array.from(collisionSet);

    const playerGrade = G.mods?.gradeIndex ?? 0;
    const scaledWeak = d.st?.weak ? scaleWeakByGrade(playerGrade) : null;
    const appliedSt: StatusMap | undefined = d.st
      ? {
          ...d.st,
          ...(scaledWeak ? { weak: Math.max(d.st.weak ?? 1, scaledWeak.turns) } : {}),
        }
      : undefined;

    const vfxTargets = isStraightLine && fullRay.length ? [fullRay[fullRay.length - 1]] : tiles;
    playAttackVfx(d.n, { x: G.p.x, y: G.p.y }, vfxTargets, { line: !!d.line && d.shape !== 'cone', lob: !!d.lob });
    G.pendingPlayerAttack = {
      name: d.n,
      damage: effectiveDamage(G.p, d.d),
      speed: d.v,
      tiles,
      path,
      ray: isStraightLine ? fullRay : undefined,
      rayIndex: isStraightLine ? 0 : undefined,
      shape: d.shape,
      line: !!d.line && d.shape !== 'cone',
      from: { x: G.p.x, y: G.p.y },
      aimEnd: { x, y },
      center: tiles[0] ?? { x, y },
      st: appliedSt,
      weakPower: scaledWeak?.power,
      push: d.push,
      pull: d.pull,
      brk: d.brk,
      smoke: d.smoke,
      extinguish: d.extinguish,
      heal: d.heal,
      obs: hitObs.map((o) => o.u),
      victims: victims.map((f) => f.u),
      collisionVictims,
    };
    G.phase = 'enemyResponse';
    G.busy = true;
    const initialCount = isStraightLine ? 1 : victims.length + collisionVictims.length;
    G.log.push(`You telegraph ${d.n}${s.en ? ' (+)' : ''}${initialCount ? '. Foes react.' : '.'}`);
    this.emit();
    this.schedule(() => this.resolvePlayerAttack(), 350);
  }

  private resolveFoeAvoidTiles(
    f: BattleFoe,
    speed: number,
    damage: number,
    avoidTiles: Point[],
    isDisabling = false,
  ): { evaded: boolean; blocked: number } {
    const G = this.G;
    let blocked = 0;
    const lethal = f.hp <= damage;
    const stun = (f.st.stunned ?? 0) > 0;
    const willReact = (c: { c?: number }) =>
      !stun && (lethal || isDisabling || f.en - (c.c || 1) >= 1 || Math.random() < 0.35);

    const reaction = f.hand.find(
      (c) =>
        c.type === 'dodge' &&
        effectiveSpeed(f, c.v) >= speed &&
        (c.m ?? 0) > 0 &&
        f.en >= (c.c || 1) &&
        willReact(c),
    );
    if (reaction && reaction.m) {
      const options: Array<{ x: number; y: number; path: Point[]; s: number }> = [];
      for (let qy = 0; qy < GRID_SIZE; qy++) {
        for (let qx = 0; qx < GRID_SIZE; qx++) {
          const q = { x: qx, y: qy };
          const dist = dd(f, q);
          if (dist < 1 || dist > reaction.m) continue;
          if (avoidTiles.some((t) => t.x === q.x && t.y === q.y)) continue;
          const dPath = findMovePath(G, { x: f.x, y: f.y }, q, reaction.m, { ignoreId: f.u, isEnemy: true });
          if (dPath) options.push({ x: q.x, y: q.y, path: dPath, s: 0 });
        }
      }
      if (options.length) {
        const want = getEnemyDef(f.t)?.want ?? 1;
        options.forEach((q) => {
          const onFire = G.fire[`${q.x},${q.y}`] ? 100 : 0;
          const pathFire = q.path.some((pt) => G.fire[`${pt.x},${pt.y}`]) ? 60 : 0;
          q.s = Math.abs(dd(q, G.p) - want) + onFire + pathFire + Math.random() * 0.5;
        });
        options.sort((a, b) => a.s - b.s);
        const q = options[0];
        const ox = f.x;
        const oy = f.y;
        spawnMoveTrail(foeAvatar(f), [{ x: ox, y: oy }, ...q.path]);
        f.x = q.x;
        f.y = q.y;
        if (reaction.smoke) {
          smokeTiles(G, [{ x: ox, y: oy }]);
          addFloat(G, ox, oy, 'SMOKE', 'a', undefined, 1300);
          G.log.push(`${entityName(f)} drops ash smoke while escaping.`);
        }
        spendEnemyCard(G, f, reaction);
        addFloat(G, f.x, f.y, 'DODGE', 'a', undefined, 1350);
        burnMove(G, f, q.path);
        smokeMove(G, f, q.path);
        return { evaded: true, blocked: 0 };
      }
    }

    const guard = f.hand.find(
      (c) =>
        (c.type === 'guard' || (c.type === 'dodge' && (c.block ?? 0) > 0)) &&
        f.en >= (c.c || 1) &&
        willReact(c) &&
        (c.type === 'dodge' || effectiveSpeed(f, c.v) >= speed),
    );
    if (guard) {
      blocked = guard.block ?? 1;
      spendEnemyCard(G, f, guard);
      addFloat(G, f.x, f.y, `GUARD -${blocked}`, 'a', undefined, 1350);
      G.log.push(`${entityName(f)} guards with ${guard.n} (D-${blocked}).`);
    }
    return { evaded: false, blocked };
  }

  private applyPlayerHitToFoe(f: BattleFoe, p: PendingPlayerAttack, blocked: number) {
    const G = this.G;
    const armor = p.brk ? 0 : (f.armor || 0) + (f.tempArmor || 0);
    const totalPrevented = Math.min(p.damage, blocked + armor);
    const dmg = Math.max(0, p.damage - totalPrevented);
    f.hp -= dmg;
    if (dmg > 0) addFloat(G, f.x, f.y, `-${dmg}`, 'd', 'p');
    if (totalPrevented > 0) addFloat(G, f.x, f.y, `Block ${totalPrevented}`, 'b');
    if (dmg === 0 && totalPrevented === 0) addFloat(G, f.x, f.y, '0', 'm');
    if (p.st) addStatus(G, f, p.st, p.weakPower ?? 1);
    G.log.push(`${p.name} strikes ${entityName(f)} (-${dmg}${armor ? ` · armor -${armor}` : ''}).`);
  }

  private finishPlayerAttack(slideOverride?: Array<{ t: string; x: number; y: number; hp: number; armor?: number; u?: number }>) {
    const G = this.G;
    const p = G.pendingPlayerAttack;
    if (!p) {
      G.busy = false;
      G.phase = 'player';
      this.emit();
      return;
    }

    // Collision reactions + slide/pull resolution
    const collisionGuard: Record<number, number> = {};
    const slideMovers = slideOverride ?? [...G.foes, ...G.obs].filter((e) => e.hp > 0 && p.tiles.some((t) => t.x === e.x && t.y === e.y));
    if ((p.push || p.pull) && slideMovers.length > 0) {
      const nSlide = p.push ?? p.pull ?? 0;
      const slideDanger = new Set<string>();
      const moverIds = new Set(slideMovers.map((m) => m.u));
      for (const mover of slideMovers) {
        const origin = mover.x === p.center.x && mover.y === p.center.y ? G.p : p.center;
        let dx = mover.x - origin.x;
        let dy = mover.y - origin.y;
        if (!dx && !dy) continue;
        if (Math.abs(dx) >= Math.abs(dy)) {
          dx = Math.sign(dx);
          dy = 0;
        } else {
          dy = Math.sign(dy);
          dx = 0;
        }
        if (p.pull) {
          dx = -dx;
          dy = -dy;
        }
        for (let step = 1; step <= nSlide; step++) {
          const sx = mover.x + dx * step;
          const sy = mover.y + dy * step;
          if (!inb(sx, sy) || (G.p.x === sx && G.p.y === sy)) break;
          slideDanger.add(`${sx},${sy}`);
        }
      }

      const potentialColliders = G.foes.filter(
        (cf) => cf.hp > 0 && !moverIds.has(cf.u) && slideDanger.has(`${cf.x},${cf.y}`),
      );
      for (const cf of potentialColliders) {
        const stun = (cf.st.stunned ?? 0) > 0;
        const lethal = cf.hp <= 2;
        const willReact = (c: { c?: number }) => !stun && (lethal || cf.en - (c.c || 1) >= 1 || Math.random() < 0.4);
        let evaded = false;

        const dodgeCard = cf.hand.find(
          (c) => c.type === 'dodge' && effectiveSpeed(cf, c.v) >= p.speed && (c.m ?? 0) > 0 && cf.en >= (c.c || 1) && willReact(c),
        );
        if (dodgeCard && dodgeCard.m) {
          const options: Array<{ x: number; y: number; path: Point[]; s: number }> = [];
          for (let qy = 0; qy < GRID_SIZE; qy++) {
            for (let qx = 0; qx < GRID_SIZE; qx++) {
              const q = { x: qx, y: qy };
              const dist = dd(cf, q);
              if (dist < 1 || dist > dodgeCard.m) continue;
              if (p.tiles.some((t) => t.x === q.x && t.y === q.y) || slideDanger.has(`${q.x},${q.y}`)) continue;
              const dPath = findMovePath(G, { x: cf.x, y: cf.y }, q, dodgeCard.m, { ignoreId: cf.u, isEnemy: true });
              if (dPath) options.push({ x: q.x, y: q.y, path: dPath, s: 0 });
            }
          }
          if (options.length) {
            const want = getEnemyDef(cf.t)?.want ?? 1;
            options.forEach((q) => {
              const onFire = G.fire[`${q.x},${q.y}`] ? 100 : 0;
              q.s = Math.abs(dd(q, G.p) - want) + onFire + Math.random() * 0.5;
            });
            options.sort((a, b) => a.s - b.s);
            const q = options[0];
            spawnMoveTrail(foeAvatar(cf), [{ x: cf.x, y: cf.y }, ...q.path]);
            cf.x = q.x;
            cf.y = q.y;
            spendEnemyCard(G, cf, dodgeCard);
            evaded = true;
            addFloat(G, cf.x, cf.y, 'DODGE', 'a', undefined, 1350);
            G.log.push(`${entityName(cf)} sidesteps the incoming collision with ${dodgeCard.n}.`);
            burnMove(G, cf, q.path);
            smokeMove(G, cf, q.path);
          }
        }

        if (!evaded) {
          const guard = cf.hand.find(
            (c) =>
              (c.type === 'guard' || (c.type === 'dodge' && (c.block ?? 0) > 0)) &&
              cf.en >= (c.c || 1) &&
              willReact(c) &&
              (c.type === 'dodge' || effectiveSpeed(cf, c.v) >= p.speed),
          );
          if (guard) {
            const blk = guard.block ?? 1;
            collisionGuard[cf.u] = blk;
            spendEnemyCard(G, cf, guard);
            addFloat(G, cf.x, cf.y, `GUARD -${blk}`, 'a', undefined, 1350);
            G.log.push(`${entityName(cf)} braces against collision with ${guard.n} (D-${blk}).`);
          }
        }
      }

      const c = p.center;
      slideMovers
        .filter((e) => e.hp > 0)
        .sort((a, b) => (p.pull ? dd(a, c) - dd(b, c) : dd(b, c) - dd(a, c)))
        .forEach((e) => {
          const origin = e.x === c.x && e.y === c.y ? G.p : c;
          if (e.x === origin.x && e.y === origin.y) return;
          let dx = e.x - origin.x;
          let dy = e.y - origin.y;
          if (!dx && !dy) return;
          if (Math.abs(dx) >= Math.abs(dy)) {
            dx = Math.sign(dx);
            dy = 0;
          } else {
            dy = Math.sign(dy);
            dx = 0;
          }
          if (p.pull) {
            dx = -dx;
            dy = -dy;
          }
          pushEntity(G, e, dx, dy, nSlide, collisionGuard);
        });
    }

    cleanObstacles(G);
    G.pendingPlayerAttack = null;
    G.busy = false;
    G.phase = 'player';
    if (checkBattleEnd(G) && G.over === 'win') sound.victory();
    this.emit();
  }

  private resolvePlayerLineStep() {
    const G = this.G;
    const p = G.pendingPlayerAttack;
    if (!p || G.phase !== 'enemyResponse' || !p.ray?.length) {
      this.finishPlayerAttack([]);
      return;
    }

    const isDisabling = !!(p.st?.stunned && p.st.stunned > 0);
    let idx = p.rayIndex ?? 0;

    while (idx < p.ray.length) {
      const t = p.ray[idx];
      p.center = t;

      if (smokeAt(G, t.x, t.y)) {
        addFloat(G, t.x, t.y, 'Mist Blocked', 'b');
        G.log.push(`${p.name} disperses in the Mist cloud.`);
        this.finishPlayerAttack([]);
        return;
      }

      if (p.shape === 'T' && idx === 2) {
        const dx = Math.sign(t.x - p.from.x);
        const dy = Math.sign(t.y - p.from.y);
        const wings = [
          { x: t.x - dy, y: t.y + dx },
          { x: t.x + dy, y: t.y - dx },
        ].filter((q) => inb(q.x, q.y));
        const tZone = [t, ...wings];
        const tFoes = G.foes.filter((foe) => foe.hp > 0 && tZone.some((w) => w.x === foe.x && w.y === foe.y));
        for (const tf of tFoes) {
          const { evaded, blocked } = this.resolveFoeAvoidTiles(tf, p.speed, p.damage, tZone, isDisabling);
          if (!evaded) this.applyPlayerHitToFoe(tf, p, blocked);
          else G.log.push(`${entityName(tf)} evades the ${p.name} flare.`);
        }
        G.obs
          .filter((ob) => ob.hp > 0 && tZone.some((w) => w.x === ob.x && w.y === ob.y))
          .forEach((ob) => hurtEntity(G, ob, p.damage, undefined, p.brk));
        p.tiles = tZone;
        this.finishPlayerAttack([]);
        return;
      }

      const obs = G.obs.find((o) => o.hp > 0 && o.x === t.x && o.y === t.y);
      if (obs) {
        hurtEntity(G, obs, p.damage, undefined, p.brk);
        p.tiles = [t];
        G.log.push(`${p.name} impacts ${OBS[obs.t].n}.`);
        this.finishPlayerAttack(p.push ? [obs] : []);
        return;
      }

      const f = G.foes.find((foe) => foe.hp > 0 && foe.x === t.x && foe.y === t.y);
      if (f) {
        const remainingRay = p.ray.slice(idx);
        const { evaded, blocked } = this.resolveFoeAvoidTiles(f, p.speed, p.damage, remainingRay, isDisabling);
        if (evaded) {
          G.log.push(`${entityName(f)} evades ${p.name} — shot continues down the line!`);
          const hasNextTarget = p.ray
            .slice(idx + 1)
            .some(
              (nt) =>
                G.foes.some((foe) => foe.hp > 0 && foe.x === nt.x && foe.y === nt.y) ||
                G.obs.some((ob) => ob.hp > 0 && ob.x === nt.x && ob.y === nt.y),
            ) || (p.shape === 'T' && idx < 2);
          if (hasNextTarget) {
            p.rayIndex = idx + 1;
            playAttackVfx(p.name, t, [p.ray[p.ray.length - 1]], { line: true });
            this.emit();
            this.schedule(() => this.resolvePlayerLineStep(), 320);
            return;
          }
          idx++;
          continue;
        }
        this.applyPlayerHitToFoe(f, p, blocked);
        p.tiles = [t];
        this.finishPlayerAttack(p.push ? [f] : []);
        return;
      }

      idx++;
    }

    G.log.push(`${p.name} continues to the end of its range.`);
    this.finishPlayerAttack([]);
  }

  private resolvePlayerAttack() {
    const G = this.G;
    const p = G.pendingPlayerAttack;
    if (!p || G.phase !== 'enemyResponse') return;

    if (p.line && !p.pull && p.ray?.length) {
      this.resolvePlayerLineStep();
      return;
    }

    const isDisabling = !!(p.st?.stunned && p.st.stunned > 0);
    for (const id of p.victims) {
      const f = G.foes.find((o) => o.u === id);
      if (!f) continue;
      const { evaded, blocked } = this.resolveFoeAvoidTiles(f, p.speed, p.damage, p.tiles, isDisabling);
      if (evaded) {
        G.log.push(`${entityName(f)} evades ${p.name}.`);
      } else if (p.tiles.some((t) => t.x === f.x && t.y === f.y)) {
        this.applyPlayerHitToFoe(f, p, blocked);
      } else {
        G.log.push(`${entityName(f)} cleared the area before impact.`);
      }
    }

    p.obs.forEach((id) => {
      const o = G.obs.find((q) => q.u === id);
      if (o) hurtEntity(G, o, p.damage, undefined, p.brk);
    });

    this.finishPlayerAttack();
  }

  confirmReactionMove() {
    const G = this.G;
    if (G.phase !== 'reaction' || !G.reactionMove) return;
    const pending = G.reactionMove;
    const c = this.mvFind(pending.u);
    if (!c) return;
    const d = selMoveDef(G, pending);
    if (d.c > G.en || !validMv(G, pending.x, pending.y, d)) return;
    G.en -= d.c;
    spendPlayerCard(G, 'mv', c);
    if (c.u !== 'walk') G.cardsPlayed += 1;
    this.movePlayer(d, { x: pending.x, y: pending.y });
    const mvSpd = effectiveSpeed(G.p, d.v ?? 0) + (G.mods?.dodgeSpeedBonus ?? 0);
    G.reactionMoves.push({ to: { x: pending.x, y: pending.y }, v: mvSpd });
    const tag = pending.en ? ' (+)' : '';
    const blockAmt = d.block ?? 0;
    if (blockAmt > 0) {
      G.reactionGuard += blockAmt;
      G.log.push(`Chained ${d.n}${tag} (V-${mvSpd} · +D-${blockAmt} · Shield D-${G.reactionGuard}).`);
    } else {
      G.log.push(`Chained ${d.n}${tag} (V-${mvSpd}).`);
    }
    G.reactionMove = null;
    G.sel = null;
    checkBattleEnd(G);
    this.emit();
  }

  confirmBarrier() {
    const G = this.G;
    if (G.phase !== 'reaction' || !G.attacks.length || !G.sel || MOVES[G.sel.k].kind !== 'barrier') return;
    const c = G.mv.hand.find((x) => x.u === G.sel!.u);
    const d = MOVES[G.sel.k];
    if (!c || G.en < d.c) return;
    G.en -= d.c;
    spendPlayerCard(G, 'mv', c);
    G.cardsPlayed += 1;
    G.reactionMove = null;
    G.sel = null;
    const blockAmt = d.block ?? 0;
    G.reactionGuard += blockAmt;
    if (d.counter) G.counterPower += blockAmt;
    sound.shield();
    spawnVfx('shield', G.p.x, G.p.y, d.counter ? '#ff9f43' : '#6b9df2');
    if (d.rock) barrierRock(G);
    G.log.push(
      `Used ${d.n}${d.rock ? ': raised stone barrier.' : ` (total shield: D-${G.reactionGuard}).`}${d.counter ? ' Reflects melee damage.' : ''}`,
    );
    if (!G.attacks.length) {
      this.resetReaction();
      this.emit();
      this.finishEnemyTurn();
      return;
    }
    this.emit();
  }

  undo() {
    const G = this.G;
    if (G.busy || G.over) return;
    if (G.aim) {
      G.aim = null;
      sound.click();
      this.emit();
      return;
    }
    if (G.sel) {
      G.sel = null;
      sound.click();
      this.emit();
      return;
    }
    const prev = this.undoStack.pop();
    if (!prev) return;
    this.G = prev;
    this.G.undoCount = this.undoStack.length;
    this.G.log = [...this.G.log, 'Undid last action.'];
    sound.click();
    this.emit();
  }

  undoReaction() {
    this.undo();
  }

  acceptHit() {
    const G = this.G;
    if (G.busy || G.phase !== 'reaction' || !G.attacks.length) return;
    G.sel = null;
    G.reactionMove = null;
    G.energizeArmed = false;
    G.recycleArmed = false;
    this.resolveEnemyHit();
  }

  private resetReaction() {
    const G = this.G;
    G.reactionGuard = 0;
    G.counterPower = 0;
    G.energizeArmed = false;
    G.recycleArmed = false;
    G.stagedReactions = [];
    G.reactionMoves = [];
    G.reactionStart = null;
    G.reactionMove = null;
    G.reaction = null;
    G.attacks = [];
  }

  private applyHitToPlayer(attack: IncomingAttack, state: { hits: number; total: number; shield: number; counter: number }, reason: string) {
    const G = this.G;
    const source = G.foes.find((f) => f.u === attack.foe);
    const absorbed = Math.min(state.shield, attack.d);
    state.shield -= absorbed;
    const dmg = attack.d - absorbed;
    G.p.hp -= dmg;
    state.total += dmg;
    state.hits += 1;
    if (dmg > 0) addFloat(G, G.p.x, G.p.y, `-${dmg}`, 'd', 'e');
    if (absorbed > 0) addFloat(G, G.p.x, G.p.y, `Block ${absorbed}`, 'b');
    if (dmg === 0 && absorbed === 0) addFloat(G, G.p.x, G.p.y, '0', 'm');
    if (attack.st) {
      if (dmg > 0) addStatus(G, G.p, attack.st, attack.weakPower ?? 1);
      else {
        const through: StatusMap = {};
        if ((attack.st.poisoned ?? 0) > 0) through.poisoned = attack.st.poisoned;
        if ((attack.st.blinded ?? 0) > 0) through.blinded = attack.st.blinded;
        if (Object.keys(through).length) addStatus(G, G.p, through, attack.weakPower ?? 1);
      }
    }
    if ((attack.push || attack.pull) && source) {
      const steps = attack.push ?? attack.pull ?? 0;
      let dx = G.p.x - source.x;
      let dy = G.p.y - source.y;
      if (Math.abs(dx) >= Math.abs(dy)) {
        dx = Math.sign(dx);
        dy = 0;
      } else {
        dy = Math.sign(dy);
        dx = 0;
      }
      if (attack.pull) {
        dx = -dx;
        dy = -dy;
      }
      if (dx || dy) {
        for (let i = 0; i < steps; i++) {
          const nx = G.p.x + dx;
          const ny = G.p.y + dy;
          if (!inb(nx, ny)) break;
          const blocker =
            G.foes.find((f) => f.hp > 0 && f.x === nx && f.y === ny) ||
            G.obs.find((o) => o.hp > 0 && o.x === nx && o.y === ny);
          if (blocker) {
            G.p.hp -= 1;
            hurtEntity(G, blocker, 1, 'Slam');
            addFloat(G, G.p.x, G.p.y, '-1 Slam', 'd', 'e');
            G.log.push(`You are slammed into ${entityName(blocker)} (-1).`);
            break;
          }
          G.p.x = nx;
          G.p.y = ny;
          if (G.fire[`${nx},${ny}`]) {
            G.p.hp -= 2;
            addFloat(G, nx, ny, '-2 Fire', 'd', 'e');
            spawnVfx('fire', nx, ny, '#ff6b2b');
          }
        }
      }
    }
    const isMelee = !attack.line && !attack.lob && (attack.r || 1) <= 1;
    if (state.counter > 0 && source && isMelee) {
      source.hp -= state.counter;
      addFloat(G, source.x, source.y, `-${state.counter}`, 'd', 'p');
      addFloat(G, source.x, source.y, 'Counter', 'm');
      G.log.push(`Counter reflects ${state.counter} damage.`);
    }
    G.log.push(`${attack.name} ${reason} (-${dmg}${absorbed ? ` · barrier absorbed ${absorbed}` : ''}).`);
  }

  private resolveEnemyHit() {
    const G = this.G;
    if (G.phase !== 'reaction' || !G.attacks.length) return;
    const staged = G.stagedReactions.slice();
    const attacks = G.attacks.slice();
    const startPos = G.reactionStart ?? { x: G.p.x, y: G.p.y };
    const state = { hits: 0, total: 0, shield: G.reactionGuard, counter: G.counterPower };

    G.busy = true;

    // 1. Discard staged non-walk cards & count cardsPlayed
    staged.forEach((act) => {
      if (act.card.u !== 'walk') {
        G.mv.disc.push(act.card);
        G.cardsPlayed += 1;
      }
    });

    // 2. Fire staged movement trails / jumps AND barrier VFX simultaneously with enemy attacks
    let lastPos: Point = { x: startPos.x, y: startPos.y };
    let usedAir = false;
    staged.forEach((act) => {
      if (act.kind === 'move') {
        if (act.airborne) {
          usedAir = true;
          sound.jump();
          spawnJumpArc(act.from, act.to, (hidden) => {
            G.jumpHide = hidden;
            this.emit();
          });
        } else {
          sound.move();
          spawnMoveTrail(PLAYER_SVG, [act.from, ...act.path]);
        }
        lastPos = act.to;
      } else {
        sound.shield();
        spawnVfx('shield', act.from.x, act.from.y, act.counter > 0 ? '#ff9f43' : '#6b9df2');
        if (act.rock) {
          const savedPos = { x: G.p.x, y: G.p.y };
          G.p.x = lastPos.x;
          G.p.y = lastPos.y;
          barrierRock(G);
          G.p.x = savedPos.x;
          G.p.y = savedPos.y;
        }
      }
    });

    // Fire all incoming enemy attack VFX at the SAME moment
    attacks.forEach((a) => {
      const src = G.foes.find((f) => f.u === a.foe);
      playAttackVfx(
        a.name,
        src ? { x: src.x, y: src.y } : null,
        a.line && a.path.length ? [a.path[a.path.length - 1]] : a.tiles,
        { line: !!a.line, lob: !!a.lob, element: a.element },
      );
    });

    // Move player to final staged spot visually as animations play
    if (staged.some((s) => s.kind === 'move')) {
      G.p.x = lastPos.x;
      G.p.y = lastPos.y;
      staged
        .filter((s) => s.kind === 'move')
        .forEach((act) => {
          if (!act.airborne) {
            const target = { t: 'player', x: act.to.x, y: act.to.y, hp: G.p.hp };
            burnMove(G, target, act.path, 'You');
            G.p.hp = target.hp;
            smokeMove(G, G.p, act.path, 'You');
          }
          if (act.trail) trailFrom(G, act.from.x, act.from.y);
          if (act.smokeOrigin) {
            smokeTiles(G, [act.from]);
            addFloat(G, act.from.x, act.from.y, 'Mist', 'b');
          }
          if (act.smokeSelf) {
            smokeTiles(G, [act.to]);
            addFloat(G, act.to.x, act.to.y, 'Mist', 'b');
          }
        });
    } else {
      staged
        .filter((s) => s.kind === 'barrier' && s.smokeSelf)
        .forEach((act) => {
          smokeTiles(G, [act.to]);
          addFloat(G, act.to.x, act.to.y, 'Mist', 'b');
        });
    }

    this.emit();

    const delay = staged.length > 0 || usedAir ? 360 : 220;
    this.schedule(() => {
      let dodgedCount = 0;
      attacks.forEach((a) => {
        const src = G.foes.find((f) => f.u === a.foe);
        const pos = posAtImpact(G, a);
        const tooSlow = G.reactionMoves.some((m) => m.v < a.v);

        if (a.line) {
          let impacted = false;
          for (let pi = 0; pi < a.path.length; pi++) {
            const t = a.path[pi];
            if (smokeAt(G, t.x, t.y)) {
              addFloat(G, t.x, t.y, 'Mist Blocked', 'b');
              dodgedCount += 1;
              G.log.push(`${a.name} disperses in the Mist cloud.`);
              impacted = true;
              break;
            }
            if (pos.x === t.x && pos.y === t.y) {
              this.applyHitToPlayer(a, state, tooSlow ? 'catches you before the dodge completes' : 'strikes you in the path');
              impacted = true;
              break;
            }
            const foe = G.foes.find((f) => f.hp > 0 && f.u !== a.foe && f.x === t.x && f.y === t.y);
            if (foe) {
              const synth: PendingPlayerAttack = {
                name: a.name,
                damage: a.d,
                speed: a.v,
                tiles: a.path.slice(pi),
                path: [],
                line: true,
                from: src ? { x: src.x, y: src.y } : t,
                aimEnd: a.path[a.path.length - 1] ?? t,
                center: t,
                st: a.st,
                weakPower: a.weakPower,
                obs: [],
                victims: [foe.u],
              };
              const { evaded, blocked } = this.resolveFoeAvoidTiles(foe, a.v, a.d, a.path.slice(pi));
              if (evaded) {
                dodgedCount += 1;
                G.log.push(`${entityName(foe)} dodges ${a.name} — line continues!`);
                continue;
              }
              this.applyPlayerHitToFoe(foe, synth, blocked);
              dodgedCount += 1;
              impacted = true;
              break;
            }
            const obs = G.obs.find((o) => o.hp > 0 && o.x === t.x && o.y === t.y);
            if (obs) {
              hurtEntity(G, obs, a.d);
              addFloat(G, obs.x, obs.y, 'Blocked', 'b');
              dodgedCount += 1;
              G.log.push(`${a.name} strikes ${OBS[obs.t].n} in the path (-${a.d}).`);
              impacted = true;
              break;
            }
          }
          if (!impacted) {
            dodgedCount += 1;
            G.log.push(`${a.name} misses every target in its path.`);
          }
        } else {
          if (a.fire) igniteTiles(G, a.tiles);
          if (a.smoke) smokeTiles(G, a.tiles);
          const smokeBlocked = (a.r || 1) > 1 && src && hasSmokeBetween(G, src, pos);
          const blkObs = !smokeBlocked && !a.lob && (a.r || 1) > 1 && src ? firstObsBetween(G, src, pos) : null;
          if (smokeBlocked) {
            addFloat(G, pos.x, pos.y, 'Mist Blocked', 'b');
            dodgedCount += 1;
            G.log.push(`${a.name} cannot pierce the Mist cloud.`);
          } else if (blkObs) {
            const odmg = hurtEntity(G, blkObs, a.d);
            addFloat(G, blkObs.x, blkObs.y, 'Blocked', 'b');
            a._blockedObs = blkObs.u;
            dodgedCount += 1;
            G.log.push(`${a.name} is blocked by ${OBS[blkObs.t].n} (-${odmg}).`);
          } else if (a.tiles.some((t) => t.x === pos.x && t.y === pos.y)) {
            this.applyHitToPlayer(a, state, tooSlow ? 'catches you before the dodge completes' : 'strikes you');
          } else {
            dodgedCount += 1;
            G.log.push(`You evaded ${a.name}.`);
          }

          G.foes
            .filter((f) => f.hp > 0 && f.u !== a.foe && a.tiles.some((t) => t.x === f.x && t.y === f.y))
            .forEach((f) => {
              const fdmg = hurtEntity(G, f, a.d);
              if (a.st) addStatus(G, f, a.st);
              G.log.push(`${a.name} also strikes ${entityName(f)} (-${fdmg}).`);
            });
        }
      });

      attacks.forEach((a) => {
        if (a.d <= 0) return;
        G.obs
          .filter((o) => o.hp > 0 && o.u !== a._blockedObs && a.tiles.some((t) => t.x === o.x && t.y === o.y))
          .forEach((o) => hurtEntity(G, o, a.d));
      });
      cleanObstacles(G);

      if (dodgedCount > 0) {
        addFloat(G, G.p.x, G.p.y, 'Dodged', 'g');
      }

      G.busy = false;
      this.resetReaction();
      if (!state.hits) {
        G.log.push('You escaped every incoming attack.');
      }
      this.finishEnemyTurn();
    }, delay);
  }

  endTurn() {
    const G = this.G;
    if (G.phase !== 'player' || G.busy || G.over || G.sel) return;
    G.energizeArmed = false;
    G.recycleArmed = false;
    tickEndOfTurnStatuses(G.p);
    const target = { t: 'player', x: G.p.x, y: G.p.y, hp: G.p.hp };
    burnEndTurn(G, target, 'You');
    G.p.hp = target.hp;
    smokeEndTurn(G, G.p, 'You');
    if (checkBattleEnd(G)) {
      if (G.over === 'lose') sound.defeat();
      this.emit();
      return;
    }
    this.beginEnemyTurn();
  }

  private chooseEnemyMove(f: BattleFoe, maxMove: number, desiredRange: number, danger: Set<string>) {
    const G = this.G;
    const isSupport = f.t === 'healer' || f.t === 'summoner' || f.t === 'curser';
    const isRanged = f.t === 'archer' || f.t === 'bomber';
    const pathDists = bfsDistMap(G, G.p, f.u);
    const allies = G.foes.filter((a) => a.hp > 0 && a.u !== f.u);
    let best: { x: number; y: number; path: Point[] } = { x: f.x, y: f.y, path: [] };
    let bs = Infinity;

    for (let qy = 0; qy < GRID_SIZE; qy++) {
      for (let qx = 0; qx < GRID_SIZE; qx++) {
        const q = { x: qx, y: qy };
        if ((maxMove === 1 ? cheb(f, q) : dd(f, q)) > maxMove) continue;
        const path = findMovePath(G, { x: f.x, y: f.y }, q, maxMove, { ignoreId: f.u, isEnemy: true, king: maxMove === 1 });
        if (path === null) continue;
        const dist = dd(q, G.p);
        const pDist = pathDists[`${qx},${qy}`] !== undefined ? pathDists[`${qx},${qy}`] : dist + 4;
        const isBlindedNow = (f.st.blinded ?? 0) > 0 || smokeAt(G, f.x, f.y);
        const fireStepPenalty = path.some((pt) => G.fire[`${pt.x},${pt.y}`]) ? 40 : 0;
        const smokeStepPenalty = !isRanged && !isSupport && !isBlindedNow
          ? 0
          : path.some((pt) => smokeAt(G, pt.x, pt.y))
            ? 16
            : 0;
        const endInSmokePenalty = isBlindedNow && smokeAt(G, q.x, q.y) ? 35 : 0;
        const lineBonus = f.t === 'archer' && isOrthoLine(q, G.p) && hasLineOfSight(G, q, G.p, f.u) ? -8 : 0;
        let score = 0;

        if (isSupport) {
          const keepAway = dist <= 1 ? 18 : dist === 2 ? 6 : Math.abs(dist - 3.5) * 1.5;
          const allyDist = allies.length ? Math.min(...allies.map((a) => dd(q, a))) : 2;
          const allyFactor = f.t === 'healer' ? allyDist * 1.8 : allyDist * 0.6;
          score = keepAway + allyFactor;
        } else if (isRanged) {
          score = Math.abs(dist - desiredRange) * 2.5 + lineBonus;
        } else {
          score = pDist * 2.2 + dist * 0.4;
          if (q.x === f.x && q.y === f.y && pDist > 1) score += 0.35;
        }

        score += (danger.has(`${qx},${qy}`) ? 60 : 0) + fireStepPenalty + smokeStepPenalty + endInSmokePenalty;
        if (score < bs) {
          bs = score;
          best = { x: qx, y: qy, path };
        }
      }
    }
    return best;
  }

  private async beginEnemyTurn() {
    const G = this.G;
    if (G.busy || G.over) return;
    G.phase = 'enemy';
    G.sel = null;
    G.recycleArmed = false;
    G.energizeArmed = false;
    G.attacks = [];
    this.clearUndo();
    G.log.push('Foes recover energy, reposition, and telegraph attacks.');

    const stunned = new Set<number>();
    G.foes.forEach((f) => {
      if ((f.tempArmorTurns ?? 0) > 0) {
        f.tempArmorTurns = f.tempArmorTurns! - 1;
        if (f.tempArmorTurns <= 0) {
          f.tempArmor = 0;
          f.tempArmorTurns = 0;
        }
      }
      f.en = Math.min(f.maxEn, f.en + ENEMY_ENERGY.regen);
      if ((f.st.stunned ?? 0) > 0) stunned.add(f.u);
      tickStatuses(G, f, entityName(f));
      fillEnemyHand(f, 3);
    });
    if (checkBattleEnd(G)) {
      if (G.over === 'win') sound.victory();
      this.emit();
      return;
    }
    this.emit();
    await sleep(180);
    if (this.disposed) return;

    const target = { x: G.p.x, y: G.p.y };
    const alliedDanger = new Set<string>();
    G.foes.forEach((f) =>
      f.hand
        .filter((c) => c.type === 'attack' && (c.a ?? 0) > 0 && f.en >= (c.c || 1))
        .forEach((c) => areaTiles(target, c.a).forEach((t) => alliedDanger.add(`${t.x},${t.y}`))),
    );
    Object.keys(G.fire).forEach((k) => alliedDanger.add(k));

    for (const f of [...G.foes]) {
      if (f.hp <= 0) continue;
      if (stunned.has(f.u)) {
        addFloat(G, f.x, f.y, 'STUNNED', 'a', undefined, 1350);
        G.log.push(`${entityName(f)} is stunned and loses its turn.`);
        this.emit();
        await sleep(300);
        if (this.disposed) return;
        continue;
      }

      const def = getEnemyDef(f.t);
      const maxMove = def?.m ?? 1;

      const healCard = f.hand.find((c) => c.type === 'heal' && f.en >= (c.c || 1));
      if (healCard) {
        const injured = G.foes
          .filter((a) => a.hp > 0 && a.hp < a.maxHp && dd(f, a) <= (healCard.r ?? 3))
          .sort((a, b) => a.hp - b.hp)[0];
        if (injured) {
          const gain = Math.min(healCard.heal ?? 3, injured.maxHp - injured.hp);
          injured.hp += gain;
          sound.heal();
          spawnVfx('heal', injured.x, injured.y, '#52bd84');
          addFloat(G, f.x, f.y, healCard.n, 'a', undefined, 1350);
          addFloat(G, injured.x, injured.y, `+${gain} HP`, 'g');
          spendEnemyCard(G, f, healCard);
          G.log.push(`${entityName(f)} uses ${healCard.n} on ${entityName(injured)} (+${gain}).`);
          this.emit();
          await sleep(320);
          if (this.disposed) return;
          continue;
        }
      }

      const buffCard = f.hand.find((c) => c.type === 'buff' && f.en >= (c.c || 1));
      if (buffCard) {
        const shieldScale = scaleTempShieldByGrade(G.zoneGradeIndex);
        const armGain = shieldScale.defense + Math.max(0, (buffCard.buffArmor ?? 1) - 1);
        const ally = G.foes
          .filter((a) => a.hp > 0 && (a.tempArmor ?? 0) < armGain && dd(f, a) <= (buffCard.r ?? 3))
          .sort((a, b) => (a.armor + (a.tempArmor ?? 0)) - (b.armor + (b.tempArmor ?? 0)))[0];
        if (ally) {
          ally.tempArmor = armGain;
          ally.tempArmorTurns = shieldScale.turns;
          sound.shield();
          spawnVfx('shield', ally.x, ally.y, '#7aa7ff');
          addFloat(G, f.x, f.y, buffCard.n, 'a', undefined, 1350);
          addFloat(G, ally.x, ally.y, `+${armGain} Shield (${shieldScale.turns}t)`, 'b');
          spendEnemyCard(G, f, buffCard);
          G.log.push(`${entityName(f)} wards ${entityName(ally)} (+${armGain} temp shield, ${shieldScale.turns}t).`);
          this.emit();
          await sleep(320);
          if (this.disposed) return;
          continue;
        }
      }

      const summonCard = f.hand.find((c) => c.type === 'summon' && f.en >= (c.c || 1));
      if (summonCard && summonCard.summon) {
        const aliveMinions = G.foes.filter((m) => m.hp > 0 && m.owner === f.u).length;
        if (aliveMinions < 2 && G.foes.length < 7) {
          const spot = orthoNeighbors(f).find(
            (q) => !blockerAt(G, q.x, q.y) && !(G.p.x === q.x && G.p.y === q.y) && !G.fire[`${q.x},${q.y}`],
          );
          const sDef = getEnemyDef(summonCard.summon);
          if (spot && sDef) {
            const minion = makeFoe(summonCard.summon, spot.x, spot.y, { owner: f.u, element: f.element });
            fillEnemyHand(minion, 2);
            G.foes.push(minion);
            spawnVfx(
              summonCard.summon === 'elem_fire' ? 'fire' : 'impact',
              spot.x,
              spot.y,
              summonCard.summon === 'elem_fire' ? '#ff6b2b' : '#b8a57a',
            );
            addFloat(G, f.x, f.y, 'SUMMON', 'a', undefined, 1350);
            spendEnemyCard(G, f, summonCard);
            G.log.push(`${entityName(f)} manifests ${sDef.n}.`);
            this.emit();
            await sleep(340);
            if (this.disposed) return;
            continue;
          }
        }
      }

      const totallyBlinded = isTotallyBlinded(G, f);
      const candidates = totallyBlinded
        ? []
        : f.hand
            .filter((c) => c.type === 'attack' && f.en >= (c.c || 1))
            .sort(
              (a, b) =>
                ((b.d ?? 0) * 0.25 + (b.v ?? 0) * 0.12 + (b.smoke ? 0.4 : 0)) -
                ((a.d ?? 0) * 0.25 + (a.v ?? 0) * 0.12 + (a.smoke ? 0.4 : 0)),
            );

      let chosen = null;
      let moveTo: { x: number; y: number; path: Point[] } | null = null;

      for (const c of candidates) {
        const atkR = effectiveRange(f, c.r);
        let best: { x: number; y: number; path: Point[] } | null = null;
        let bestScore = Infinity;
        for (let qy = 0; qy < GRID_SIZE; qy++) {
          for (let qx = 0; qx < GRID_SIZE; qx++) {
            const q = { x: qx, y: qy };
            if ((maxMove === 1 ? cheb(f, q) : dd(f, q)) > maxMove) continue;
            const path = findMovePath(G, { x: f.x, y: f.y }, q, maxMove, { ignoreId: f.u, isEnemy: true, king: maxMove === 1 });
            if (path === null) continue;
            const dist = dd(q, target);
            const inLine = !c.line || isOrthoLine(q, target);
            const inRange = dist >= 1 && dist <= atkR && inLine;
            const clearSmoke = atkR <= 1 || !hasSmokeBetween(G, q, target);
            const los = clearSmoke && (!!c.lob || atkR <= 1 || (inLine && hasLineOfSight(G, q, target, f.u)));
            const fireStepPenalty = path.some((pt) => G.fire[`${pt.x},${pt.y}`]) ? 40 : 0;
            const score =
              (inRange && los ? 0 : 100 + Math.max(0, dist - atkR) * 10) +
              path.length * 0.1 +
              (alliedDanger.has(`${q.x},${q.y}`) ? 60 : 0) +
              fireStepPenalty;
            if (score < bestScore) {
              bestScore = score;
              best = { x: qx, y: qy, path };
            }
          }
        }
        if (best && bestScore < 100) {
          chosen = c;
          moveTo = best;
          break;
        }
      }

      if (chosen) {
        const atkR = effectiveRange(f, chosen.r);
        if (moveTo && (moveTo.x !== f.x || moveTo.y !== f.y)) {
          const ox0 = f.x;
          const oy0 = f.y;
          spawnMoveTrail(foeAvatar(f), [{ x: ox0, y: oy0 }, ...moveTo.path]);
          f.x = moveTo.x;
          f.y = moveTo.y;
          burnMove(G, f, moveTo.path);
          smokeMove(G, f, moveTo.path);
          if (f.hp <= 0) continue;
          G.log.push(`${entityName(f)} repositions to strike.`);
        }
        const clearSmokeNow = atkR <= 1 || !hasSmokeBetween(G, f, target);
        if (
          !isTotallyBlinded(G, f) &&
          dd(f, target) <= atkR &&
          (!chosen.line || isOrthoLine(f, target)) &&
          clearSmokeNow &&
          (!!chosen.lob || atkR <= 1 || hasLineOfSight(G, f, target)) &&
          f.en >= (chosen.c || 1)
        ) {
          const rawRay = chosen.line ? rayTiles(f, target, atkR) : [];
          const smokeStop = rawRay.findIndex((t) => smokeAt(G, t.x, t.y));
          const path = smokeStop >= 0 ? rawRay.slice(0, smokeStop + 1) : rawRay;
          if (chosen.line && !path.length) {
            addFloat(G, f.x, f.y, 'NO LINE', 'a', undefined, 1250);
            G.log.push(`${entityName(f)} loses line alignment for ${chosen.n}.`);
            this.emit();
            await sleep(240);
            if (this.disposed) return;
            continue;
          }
          const tiles = chosen.line ? path : areaTiles(target, chosen.a);
          const foeWeakScale = chosen.st?.weak ? scaleWeakByGrade(G.zoneGradeIndex) : null;
          const enemyAttackSt: StatusMap | undefined = chosen.st
            ? {
                ...chosen.st,
                ...(foeWeakScale ? { weak: Math.max(chosen.st.weak ?? 1, foeWeakScale.turns) } : {}),
              }
            : undefined;
          G.attacks.push({
            foe: f.u,
            name: chosen.n,
            tiles,
            path,
            d: effectiveDamage(f, chosen.d ?? 0),
            v: effectiveSpeed(f, chosen.v),
            card: chosen.uid,
            st: enemyAttackSt,
            weakPower: foeWeakScale?.power,
            line: !!chosen.line,
            lob: !!chosen.lob,
            r: atkR,
            a: chosen.a ?? 0,
            fire: !!chosen.fire,
            smoke: !!chosen.smoke,
            push: chosen.push,
            pull: chosen.pull,
            element: chosen.element ?? f.element,
          });
          spendEnemyCard(G, f, chosen);
          addFloat(G, f.x, f.y, `${chosen.n}!`, 'a', undefined, 1550);
          G.log.push(`${entityName(f)} telegraphs ${chosen.n}.`);
        } else {
          addFloat(G, f.x, f.y, 'BLOCKED', 'a', undefined, 1250);
          G.log.push(`${entityName(f)} could not complete its attack.`);
        }
        this.emit();
        await sleep(320);
        if (this.disposed) return;
      } else {
        const desired = def?.want ?? 1;
        const to = this.chooseEnemyMove(f, maxMove, desired, alliedDanger);
        if (to.x !== f.x || to.y !== f.y) {
          const ox0 = f.x;
          const oy0 = f.y;
          spawnMoveTrail(foeAvatar(f), [{ x: ox0, y: oy0 }, ...to.path]);
          f.x = to.x;
          f.y = to.y;
          burnMove(G, f, to.path);
          smokeMove(G, f, to.path);
          addFloat(G, f.x, f.y, 'MOVE', 'a', undefined, 1200);
          G.log.push(`${entityName(f)} repositions.`);
        } else {
          addFloat(G, f.x, f.y, 'HOLD', 'a', undefined, 1200);
          G.log.push(`${entityName(f)} holds position.`);
        }
        this.emit();
        await sleep(260);
        if (this.disposed) return;
      }
    }

    if (!G.attacks.length) {
      G.log.push('No foes telegraphed an attack.');
      this.finishEnemyTurn();
      return;
    }
    this.clearUndo();
    G.phase = 'reaction';
    G.reaction = { tiles: G.attacks.flatMap((a) => a.tiles) };
    G.reactionStart = { x: G.p.x, y: G.p.y };
    G.reactionMoves = [];
    G.log.push(`${G.attacks.length} incoming attack(s). Stage dodges, guards, or resolve now.`);
    this.emit();
  }

  private finishEnemyTurn() {
    const G = this.G;
    G.reaction = null;
    G.attacks = [];
    G.phase = 'enemy';
    if (checkBattleEnd(G)) {
      if (G.over === 'win') sound.victory();
      else sound.defeat();
      this.emit();
      return;
    }
    G.foes.forEach((f) => {
      tickEndOfTurnStatuses(f);
      burnEndTurn(G, f, entityName(f));
      smokeEndTurn(G, f, entityName(f));
    });
    if (checkBattleEnd(G)) {
      if (G.over === 'win') sound.victory();
      else sound.defeat();
      this.emit();
      return;
    }
    G.turn += 1;
    Object.keys(G.fire).forEach((k) => {
      G.fire[k] -= 1;
      if (G.fire[k] <= 0) delete G.fire[k];
    });
    Object.keys(G.smoke).forEach((k) => {
      G.smoke[k] -= 1;
      if (G.smoke[k] <= 0) delete G.smoke[k];
    });
    this.clearUndo();
    G.phase = 'player';
    G.recycledThisTurn = false;
    G.recycleArmed = false;
    G.energizeArmed = false;
    G.walkUsed = false;
    G.en = Math.min(G.max, G.en + G.reg);
    fillDeck(G.mv, 3);
    fillDeck(G.at, 4);
    G.log.push('Your turn. Energy replenished.');
    tickStatuses(G, G.p, 'You');
    if (checkBattleEnd(G) && G.over === 'lose') sound.defeat();
    this.emit();
  }
}

// Turno do jogador: seleção de cartas, Energizar, reciclar, movimento e ataque.
(() => {
  const B = RG.battle;
  const { MOVES, ATKS, G, PLAYER_SVG, inb, dd, cheb, isOrthoLine, obsAt, effDmg, effRange, blockerAt, spend, endCheck } = B;

  const ENERGIZE_COST = 1;
  const defsOf = (type) => (type === 'mv' ? MOVES : ATKS);

  // === Energizar ===
  // +1 de energia na carta. Ataque: +1 de dano. Movimento no seu turno: +1 de distância
  // (inclui Andar). Movimento em reação: +1 de velocidade.
  const canEnergize = (type, d, phase) => {
    if (type === 'at') return phase === 'player';
    if (phase === 'reaction') return !!d.v;
    return phase === 'player' && d.r !== undefined && (d.kind !== 'barrier' || !!d.rock);
  };

  function applyEnergize(type, d, phase) {
    if (!canEnergize(type, d, phase)) return d;
    if (type === 'at') return { ...d, c: d.c + ENERGIZE_COST, d: d.d + 1 };
    if (phase === 'reaction') return { ...d, c: d.c + ENERGIZE_COST, v: d.v + 1 };
    return { ...d, c: d.c + ENERGIZE_COST, r: d.r + 1 };
  }

  // Definição da carta selecionada (ou da esquiva em preparo), já com Energizar aplicado.
  function selDef(s = G.sel || G.reactionMove) {
    if (!s) return null;
    const base = defsOf(s.type)[s.k];
    return s.en ? applyEnergize(s.type, base, G.phase) : base;
  }

  function toggleEnergize() {
    const s = G.reactionMove || G.sel;
    if (!s || G.busy || G.over) return;
    const base = defsOf(s.type)[s.k];
    if (!canEnergize(s.type, base, G.phase)) return;
    if (!s.en && base.c + ENERGIZE_COST > G.en) return;
    s.en = !s.en;
    B.render();
  }

  const mvFind = (u) => (u === 'walk' ? (G.walkUsed ? null : { k: 'andar', u: 'walk' }) : G.mv.hand.find((c) => c.u === u));

  // Reciclar: 1x por rodada (no seu turno ou na reação), a carta sai da batalha e rende +1 de energia.
  function recycleCard(type, u) {
    const canAct = G.phase === 'player' || (G.phase === 'reaction' && G.attacks.length > 0);
    if (G.busy || G.over || !canAct || G.recycledThisTurn || G.en >= G.max) return;
    const d = type === 'mv' ? G.mv : G.at;
    const c = d.hand.find((x) => x.u === u);
    if (!c) return;
    d.hand = d.hand.filter((x) => x.u !== u);
    G.en = Math.min(G.max, G.en + 1);
    G.recycledThisTurn = true;
    if (G.sel && G.sel.u === u) { G.sel = null; G.aim = null; }
    if (G.reactionMove && G.reactionMove.u === u) G.reactionMove = null;
    G.log.push('Você reciclou ' + (type === 'mv' ? MOVES[c.k].n : ATKS[c.k].n) + ': +1 energia. A carta foi removida desta batalha.');
    B.render();
  }

  const validMv = (x, y, d, from = G.p) => {
    if (!inb(x, y)) return false;
    if (d.rock) {
      if (obsAt(x, y) || (from.x === x && from.y === y)) return false;
      const dist = dd({ x, y }, from);
      return dist >= 1 && dist <= d.r;
    }
    if (blockerAt(x, y)) return false;
    const dist = d.king ? cheb({ x, y }, from) : dd({ x, y }, from);
    if (dist < 1 || dist > d.r) return false;
    if (d.jump) return true;
    return !!B.findMovePath(from, { x, y }, d.r, { king: !!d.king });
  };

  const validAt = (x, y, d) => {
    const n = dd({ x, y }, G.p);
    const maxR = effRange(G.p, d.r);
    if (!inb(x, y) || n < (d.self ? 0 : 1) || n > maxR) return false;
    if (d.line) return isOrthoLine(G.p, { x, y });
    if (!d.lob && n > 1 && !B.hasLineOfSight(G.p, { x, y })) return false;
    return true;
  };

  // Executa o deslocamento do jogador (andar, correr, pular...). Pulos fazem arco; o resto deixa rastro.
  function movePlayer(d, to) {
    const ox = G.p.x;
    const oy = G.p.y;
    const airborne = !!(d.jump || d.air);
    const path = airborne ? [to] : (B.findMovePath({ x: ox, y: oy }, to, d.r, { king: !!d.king }) || [to]);
    if (airborne) B.spawnJumpArc({ x: ox, y: oy }, to);
    else B.spawnMoveTrail(PLAYER_SVG, [{ x: ox, y: oy }, ...path]);
    G.p.x = to.x;
    G.p.y = to.y;
    if (!airborne) {
      B.burnMove(G.p, path, 'Você');
      B.smokeMove(G.p, path, 'Você');
    }
    if (d.trail) B.trailFrom(ox, oy);
  }

  function pick(type, u) {
    if (G.busy || G.over || G.phase === 'enemyResponse') return;
    if (G.phase === 'reaction' && type !== 'mv') return;
    if (G.phase === 'reaction' && G.attacks && !mvFind(u)) return;
    if (G.phase !== 'player' && G.phase !== 'reaction') return;
    if (G.sel && G.sel.u === u) { G.sel = null; G.aim = null; return B.render(); }
    if (G.phase === 'reaction') G.reactionMove = null;
    const deck = type === 'mv' ? G.mv : G.at;
    const c = (type === 'mv' && u === 'walk') ? mvFind('walk') : deck.hand.find((x) => x.u === u);
    if (!c) return;
    const d = defsOf(type)[c.k];
    if (d.c > G.en) return;
    if (d.kind === 'barrier' && !d.rock && G.phase !== 'reaction') return;
    if (G.phase === 'reaction' && d.kind !== 'barrier' && !d.v) return;
    G.aim = null;
    G.sel = { type, u, k: c.k, en: false };
    B.render();
  }

  function tap(x, y) {
    if (G.busy || G.over || !G.sel) return;
    const s = G.sel;
    const c = s.type === 'mv' ? mvFind(s.u) : G.at.hand.find((q) => q.u === s.u);
    if (!c) return;
    const d = selDef(s);
    if (d.c > G.en) return;
    if (s.type === 'mv') {
      if (G.phase === 'reaction' && d.kind === 'barrier') return;
      if (G.phase === 'reaction') {
        if (!validMv(x, y, d)) return;
        G.reactionMove = { type: 'mv', u: c.u, k: c.k, en: s.en, x, y };
        G.sel = null;
        G.log.push('Esquiva preparada: ' + d.n + (s.en ? ' ⚡' : '') + '. Confirme para resolver os ataques.');
        B.render();
        return;
      }
      if (G.phase !== 'player' || !validMv(x, y, d)) return;
      if (d.rock) {
        if (!B.placeMuralhaAt(x, y, false)) return;
        G.en -= d.c;
        spend('mv', c);
        G.log.push('Você ergue uma pedra com ' + d.n + (s.en ? ' ⚡' : '') + '.');
        G.sel = null;
        endCheck();
        B.render();
        return;
      }
      G.en -= d.c;
      spend('mv', c);
      movePlayer(d, { x, y });
      G.log.push('Você usou ' + d.n + (s.en ? ' ⚡' : '') + '.');
      G.sel = null;
      endCheck();
      B.render();
      return;
    }
    if (G.phase !== 'player' || !validAt(x, y, d)) return;
    G.aim = { x, y };
    B.render();
  }

  function confirmAttack() {
    if (G.busy || G.over || G.phase !== 'player' || !G.sel || G.sel.type !== 'at' || !G.aim) return;
    const s = G.sel;
    const c = G.at.hand.find((q) => q.u === s.u);
    if (!c) return;
    const d = selDef(s);
    const { x, y } = G.aim;
    if (d.c > G.en || !validAt(x, y, d)) return;

    G.aim = null;
    G.en -= d.c;
    spend('at', c);
    G.sel = null;
    const { tiles, path } = B.atkTiles(d, x, y);
    if (d.fire) B.igniteTiles([...path, ...tiles]);

    const victims = G.foes.filter((f) => tiles.some((t) => t.x === f.x && t.y === f.y));
    const hitObs = G.obs.filter((o) => tiles.some((t) => t.x === o.x && t.y === o.y));
    if (!victims.length && !hitObs.length) {
      G.log.push(d.n + ' errou.');
      B.render();
      return;
    }
    B.playAttackVfx(d.n, { x: G.p.x, y: G.p.y }, tiles, { line: !!d.line && d.shape !== 'cone', lob: !!d.lob });
    G.pendingPlayerAttack = {
      name: d.n, damage: effDmg(G.p, d.d), speed: d.v, tiles, path,
      line: !!d.line && d.shape !== 'cone', from: { x: G.p.x, y: G.p.y }, aimEnd: { x, y },
      center: tiles[0], st: d.st, push: d.push, pull: d.pull, brk: d.brk,
      obs: hitObs.map((o) => o.u), victims: victims.map((f) => f.u)
    };
    G.phase = 'enemyResponse';
    G.busy = true;
    G.log.push('Você anuncia ' + d.n + (s.en ? ' ⚡' : '') + (victims.length ? '. ' + victims.length + ' inimigo(s) podem reagir.' : '.'));
    B.render();
    setTimeout(B.resolvePlayerAttack, 350);
  }

  function endTurn() {
    if (G.phase !== 'player' || G.busy || G.over || G.sel) return;
    B.burnEndTurn(G.p, 'Você');
    B.smokeEndTurn(G.p, 'Você');
    if (endCheck()) { B.render(); return; }
    B.beginEnemyTurn();
  }

  Object.assign(B, { mvFind, canEnergize, applyEnergize, selDef, toggleEnergize, recycleCard, validMv, validAt, movePlayer, pick, tap, confirmAttack, endTurn });
})();

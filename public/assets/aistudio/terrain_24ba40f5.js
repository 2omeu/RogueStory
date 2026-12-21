// Terreno, caminhos, linha de visão, fogo/fumaça, empurrões e áreas de ataque.
(() => {
  const B = RG.battle;
  const { N, FIRE_DMG, MOVES, G, nextUid, inb, dd, orthoNeighbors, kingNeighbors, isOrthoLine, area, nm, obsAt, smokeAt, blockerAt, addSt, hurt } = B;

  function igniteTiles(ts) {
    ts.forEach((t) => {
      if (inb(t.x, t.y) && !obsAt(t.x, t.y)) G.fire[t.x + ',' + t.y] = 3;
    });
  }

  function smokeTiles(ts) {
    ts.forEach((t) => {
      if (inb(t.x, t.y) && !obsAt(t.x, t.y)) {
        G.smoke[t.x + ',' + t.y] = 2;
        B.spawnVfx('smoke', t.x, t.y, '#cbd5e1');
      }
    });
  }

  function smokeMove(u, path, who) {
    const visited = path || [];
    for (const t of visited) {
      if (smokeAt(t.x, t.y)) {
        addSt(u, { cego: 1 });
        G.log.push((who || nm(u)) + ' entra na fumaça e fica cego.');
        break;
      }
    }
  }

  function smokeEndTurn(u, who) {
    if (u.hp <= 0) return;
    if (smokeAt(u.x, u.y)) {
      addSt(u, { cego: 1 });
      G.log.push((who || nm(u)) + ' termina o turno na fumaça e fica cego.');
    }
  }

  function stepPath(x0, y0, x1, y1) {
    const r = [];
    let x = x0;
    let y = y0;
    while (x !== x1) { x += Math.sign(x1 - x); r.push({ x, y }); }
    while (y !== y1) { y += Math.sign(y1 - y); r.push({ x, y }); }
    return r;
  }

  function findMovePath(from, to, maxDist, opts) {
    if (from.x === to.x && from.y === to.y) return [];
    const ignoreId = opts && opts.ignoreId;
    const isEnemy = !!(opts && opts.isEnemy);
    const useKing = !!(opts && opts.king);
    const blocked = (x, y) => {
      if (!inb(x, y)) return true;
      if (obsAt(x, y)) return true;
      if (G.foes.some((f) => f.hp > 0 && f.u !== ignoreId && f.x === x && f.y === y)) return true;
      if (isEnemy && G.p.x === x && G.p.y === y) return true;
      return false;
    };
    if (blocked(to.x, to.y)) return null;
    const q = [{ x: from.x, y: from.y, path: [] }];
    const seen = new Set([from.x + ',' + from.y]);
    while (q.length) {
      const cur = q.shift();
      if (cur.path.length >= maxDist) continue;
      for (const nb of (useKing ? kingNeighbors(cur) : orthoNeighbors(cur))) {
        const nx = nb.x;
        const ny = nb.y;
        const key = nx + ',' + ny;
        if (seen.has(key) || blocked(nx, ny)) continue;
        seen.add(key);
        const np = [...cur.path, { x: nx, y: ny }];
        if (nx === to.x && ny === to.y) return np;
        q.push({ x: nx, y: ny, path: np });
      }
    }
    return null;
  }

  function burnMove(e, path, who) {
    const label = who || nm(e);
    const visited = path || [];
    for (const t of visited) {
      if (G.fire[t.x + ',' + t.y]) {
        hurt(e, FIRE_DMG);
        B.spawnVfx('fire', t.x, t.y, '#ff6b2b');
        G.log.push(label + ' entra no fogo (-' + FIRE_DMG + ').');
        break; // Dano único ao entrar/atravessar fogo neste movimento
      }
    }
  }

  function burnEndTurn(u, who) {
    if (u.hp <= 0) return;
    const key = u.x + ',' + u.y;
    if (G.fire[key]) {
      hurt(u, FIRE_DMG);
      B.spawnVfx('fire', u.x, u.y, '#ff6b2b');
      G.log.push((who || nm(u)) + ' termina o turno no fogo (-' + FIRE_DMG + ').');
    }
  }

  function trailFrom(x0, y0) {
    igniteTiles([{ x: x0, y: y0 }, ...stepPath(x0, y0, G.p.x, G.p.y).slice(0, -1)]);
  }

  function placeMuralhaAt(tx, ty, cancelAttack = false) {
    if (!inb(tx, ty) || obsAt(tx, ty) || (G.p.x === tx && G.p.y === ty)) return false;
    const ax = tx - G.p.x;
    const ay = ty - G.p.y;
    let dx = 0;
    let dy = 0;
    if (Math.abs(ax) >= Math.abs(ay)) dx = Math.sign(ax);
    else dy = Math.sign(ay);

    const foe = G.foes.find((f) => f.hp > 0 && f.x === tx && f.y === ty);
    if (foe) {
      const free = (x, y) => inb(x, y) && !blockerAt(x, y) && !(G.p.x === x && G.p.y === y) && !(x === tx && y === ty);
      let to = (dx || dy) && free(tx + dx, ty + dy) ? { x: tx + dx, y: ty + dy } : null;
      if (!to) {
        let best = 1e9;
        for (let y = 0; y < N; y++) {
          for (let x = 0; x < N; x++) {
            if (!free(x, y)) continue;
            const dist = dd({ x, y }, { x: tx, y: ty });
            if (dist < best) { best = dist; to = { x, y }; }
          }
        }
      }
      if (!to) return false;
      foe.x = to.x;
      foe.y = to.y;
      if (G.fire[to.x + ',' + to.y]) {
        hurt(foe, FIRE_DMG);
        B.spawnVfx('fire', to.x, to.y, '#ff6b2b');
      }
      if (cancelAttack) {
        G.attacks = G.attacks.filter((q) => q.foe !== foe.u);
      }
      G.log.push(nm(foe) + ' é lançado para longe pela Muralha' + (cancelAttack ? ' e perde o ataque.' : '.'));
    }

    G.obs.push({ t: 'pedra', x: tx, y: ty, hp: MOVES.muralha.rockHp, u: nextUid() });
    delete G.fire[tx + ',' + ty];
    delete G.smoke[tx + ',' + ty];
    B.spawnVfx('impact', tx, ty, '#b8a57a');
    return true;
  }

  function barrierRock() {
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
    if ((!dx && !dy) || !inb(tx, ty) || obsAt(tx, ty)) return;
    if (placeMuralhaAt(tx, ty, true)) {
      G.log.push('Uma pedra surge à sua frente.');
    }
  }

  function pushEnt(e, dx, dy, n) {
    for (let i = 0; i < n; i++) {
      const x = e.x + dx;
      const y = e.y + dy;
      if (!inb(x, y) || (G.p.x === x && G.p.y === y)) break;
      const b = G.foes.find((f) => f !== e && f.hp > 0 && f.x === x && f.y === y)
        || G.obs.find((o) => o !== e && o.hp > 0 && o.x === x && o.y === y);
      if (b) {
        hurt(e, 2);
        hurt(b, 2);
        G.log.push(nm(e) + ' bate em ' + nm(b) + ' (-2 em ambos).');
        break;
      }
      e.x = x;
      e.y = y;
      if (G.fire[x + ',' + y]) {
        hurt(e, FIRE_DMG);
        B.spawnVfx('fire', x, y, '#ff6b2b');
        G.log.push(nm(e) + ' é jogado no fogo (-' + FIRE_DMG + ').');
      }
    }
  }

  function lineTiles(from, to) {
    if (!isOrthoLine(from, to)) return [];
    const out = [];
    let x = from.x;
    let y = from.y;
    while (x !== to.x || y !== to.y) {
      x += Math.sign(to.x - x);
      y += Math.sign(to.y - y);
      if (inb(x, y)) out.push({ x, y });
    }
    return out;
  }

  function firstObsBetween(from, to) {
    if (from.x !== to.x && from.y !== to.y) {
      const o1 = G.obs.find((o) => o.hp > 0 && o.x === to.x && o.y === from.y);
      const o2 = G.obs.find((o) => o.hp > 0 && o.x === from.x && o.y === to.y);
      return (o1 && o2) ? o1 : null;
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

  function hasLineOfSight(from, to, ignoreId = null) {
    if (from.x !== to.x && from.y !== to.y) {
      const clear1 = !obsAt(to.x, from.y) && !smokeAt(to.x, from.y);
      const clear2 = !obsAt(from.x, to.y) && !smokeAt(from.x, to.y);
      return clear1 || clear2;
    }
    const dx = Math.sign(to.x - from.x);
    const dy = Math.sign(to.y - from.y);
    let x = from.x + dx;
    let y = from.y + dy;
    while (x !== to.x || y !== to.y) {
      if (G.foes.some((f) => f.u !== ignoreId && f.x === x && f.y === y) || (G.p.x === x && G.p.y === y) || obsAt(x, y) || smokeAt(x, y)) {
        return false;
      }
      x += dx;
      y += dy;
    }
    return true;
  }

  function atkTiles(d, x, y) {
    if (d.shape === 'cone') {
      const dx = Math.sign(x - G.p.x);
      const dy = Math.sign(y - G.p.y);
      if (!dx && !dy) return { tiles: [], path: [] };
      const front = { x: G.p.x + dx, y: G.p.y + dy };
      if (!inb(front.x, front.y)) return { tiles: [], path: [] };
      if (obsAt(front.x, front.y)) {
        return { tiles: [front], path: [] };
      }
      const back = [
        { x: front.x + dx - dy, y: front.y + dy + dx },
        { x: front.x + dx, y: front.y + dy },
        { x: front.x + dx + dy, y: front.y + dy - dx }
      ].filter((q) => inb(q.x, q.y));
      return { tiles: [front, ...back], path: [] };
    }
    if (!d.line) return { tiles: area({ x, y }, d.a), path: [] };
    const path = lineTiles(G.p, { x, y });
    if (!path.length) return { tiles: [], path: [] };
    let e = path.findIndex((t) => blockerAt(t.x, t.y));
    if (e < 0) e = path.length - 1;
    const tip = path[e];
    if (d.shape === 'T' && e === 2) {
      const dx = Math.sign(x - G.p.x);
      const dy = Math.sign(y - G.p.y);
      const tTiles = [
        tip,
        { x: tip.x - dy, y: tip.y + dx },
        { x: tip.x + dy, y: tip.y - dx }
      ].filter((q) => inb(q.x, q.y));
      return { tiles: tTiles, path: path.slice(0, e) };
    }
    return { tiles: [tip], path: path.slice(0, e) };
  }

  function bfsDistMap(target, ignoreId) {
    const dist = {};
    const queue = [{ x: target.x, y: target.y, d: 0 }];
    dist[target.x + ',' + target.y] = 0;
    while (queue.length) {
      const cur = queue.shift();
      for (const nb of kingNeighbors(cur)) {
        const key = nb.x + ',' + nb.y;
        if (dist[key] !== undefined) continue;
        if (obsAt(nb.x, nb.y)) continue;
        if (G.foes.some((o) => o.hp > 0 && o.u !== ignoreId && o.x === nb.x && o.y === nb.y)) continue;
        dist[key] = cur.d + 1;
        queue.push({ x: nb.x, y: nb.y, d: cur.d + 1 });
      }
    }
    return dist;
  }

  Object.assign(B, { igniteTiles, smokeTiles, smokeMove, smokeEndTurn, stepPath, findMovePath, burnMove, burnEndTurn, trailFrom, placeMuralhaAt, barrierRock, pushEnt, lineTiles, firstObsBetween, hasLineOfSight, atkTiles, bfsDistMap });
})();

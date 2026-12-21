// Turno dos inimigos (IA), resposta deles aos seus ataques e fim de rodada.
(() => {
  const B = RG.battle;
  const { N, ENEMY_ENERGY, G, FOES, foeAvatar, dd, cheb, orthoNeighbors, isOrthoLine, area, sleep, spd, obsAt, smokeAt, effDmg, effRange, blockerAt, fill, fillEnemy, spendEnemy, fx, addSt, tick, hurt, cleanObs, endCheck, makeFoe } = B;

  function chooseEnemyMove(f, maxMove, desiredRange, danger = new Set()) {
    const isSupport = f.t === 'curandeiro' || f.t === 'invocador' || f.t === 'amaldicoador';
    const isRanged = f.t === 'arqueiro' || f.t === 'bombardeiro';
    const pathDists = B.bfsDistMap(G.p, f.u);
    const allies = G.foes.filter((a) => a.hp > 0 && a.u !== f.u);
    let best = { x: f.x, y: f.y, path: [] };
    let bs = Infinity;

    for (let qy = 0; qy < N; qy++) {
      for (let qx = 0; qx < N; qx++) {
        const q = { x: qx, y: qy };
        if ((maxMove === 1 ? cheb(f, q) : dd(f, q)) > maxMove) continue;
        const path = B.findMovePath({ x: f.x, y: f.y }, q, maxMove, { ignoreId: f.u, isEnemy: true, king: maxMove === 1 });
        if (path === null) continue;
        const dist = dd(q, G.p);
        const pDist = pathDists[qx + ',' + qy] !== undefined ? pathDists[qx + ',' + qy] : dist + 4;
        const fireStepPenalty = path.some((pt) => G.fire[pt.x + ',' + pt.y]) ? 40 : 0;
        const smokeStepPenalty = (!isRanged && !isSupport) ? 0 : (path.some((pt) => smokeAt(pt.x, pt.y)) ? 12 : 0);
        const lineBonus = (f.t === 'arqueiro' && isOrthoLine(q, G.p) && B.hasLineOfSight(q, G.p, f.u)) ? -8 : 0;
        let score = 0;

        if (isSupport) {
          // Suportes mantêm distância segura do jogador e ficam próximos dos aliados
          const keepAway = dist <= 1 ? 18 : (dist === 2 ? 6 : Math.abs(dist - 3.5) * 1.5);
          const allyDist = allies.length ? Math.min(...allies.map((a) => dd(q, a))) : 2;
          const allyFactor = f.t === 'curandeiro' ? allyDist * 1.8 : allyDist * 0.6;
          score = keepAway + allyFactor;
        } else if (isRanged) {
          score = Math.abs(dist - desiredRange) * 2.5 + lineBonus;
        } else {
          // Corpo-a-corpo: usa distância real (contornando obstáculos) para sempre avançar
          score = pDist * 2.2 + dist * 0.4;
          // Desempate favorece se mover para contornar bloqueios em vez de ficar parado
          if (q.x === f.x && q.y === f.y && pDist > 1) score += 0.35;
        }

        score += (danger.has(qx + ',' + qy) ? 60 : 0) + fireStepPenalty + smokeStepPenalty;
        if (score < bs) { bs = score; best = { x: qx, y: qy, path }; }
      }
    }
    return best;
  }

  function resolvePlayerAttack() {
    const p = G.pendingPlayerAttack;
    if (!p || G.phase !== 'enemyResponse') return;
    for (const id of p.victims) {
      const f = G.foes.find((o) => o.u === id);
      if (!f) continue;
      let blocked = 0;
      let evaded = false;
      const lethal = f.hp <= p.damage;
      const stun = (f.st.atordoado || 0) > 0;
      const willReact = (c) => !stun && (lethal || f.en - (c.c || 1) >= 1 || Math.random() < 0.35);

      const reaction = f.hand.find((c) => c.type === 'dodge' && spd(f, c.v) >= p.speed && c.m > 0 && f.en >= (c.c || 1) && willReact(c));
      if (reaction) {
        const options = [];
        for (let qy = 0; qy < N; qy++) {
          for (let qx = 0; qx < N; qx++) {
            const q = { x: qx, y: qy };
            const dist = dd(f, q);
            if (dist < 1 || dist > reaction.m) continue;
            if (p.tiles.some((t) => t.x === q.x && t.y === q.y)) continue;
            const dPath = B.findMovePath({ x: f.x, y: f.y }, q, reaction.m, { ignoreId: f.u, isEnemy: true });
            if (dPath) options.push({ x: q.x, y: q.y, path: dPath });
          }
        }
        if (options.length) {
          const want = (FOES[f.t] && FOES[f.t].want) || 1;
          options.forEach((q) => {
            const onFire = G.fire[q.x + ',' + q.y] ? 100 : 0;
            const pathFire = q.path.some((pt) => G.fire[pt.x + ',' + pt.y]) ? 60 : 0;
            const onLine = p.line && p.path && p.path.some((pt) => pt.x === q.x && pt.y === q.y) ? 80 : 0;
            q.s = Math.abs(dd(q, G.p) - want) + onFire + pathFire + onLine + Math.random() * 0.5;
          });
          options.sort((a, b) => a.s - b.s);
          const q = options[0];
          const ox = f.x;
          const oy = f.y;
          B.spawnMoveTrail(foeAvatar(f), [{ x: ox, y: oy }, ...q.path]);
          f.x = q.x;
          f.y = q.y;
          if (reaction.smoke) {
            B.smokeTiles([{ x: ox, y: oy }]);
            G.log.push(FOES[f.t].n + ' solta fumaça ao fugir!');
          }
          spendEnemy(f, reaction);
          evaded = true;
          fx(f.x, f.y, 'esquivou', 'm');
          G.log.push(FOES[f.t].n + ' usa ' + reaction.n + ' e evita ' + p.name + '.');
          B.burnMove(f, q.path);
          B.smokeMove(f, q.path);
        }
      }

      if (!evaded) {
        const guard = f.hand.find((c) => (c.type === 'guard' || (c.type === 'dodge' && c.block > 0)) && f.en >= (c.c || 1) && willReact(c) && (c.type === 'dodge' || spd(f, c.v) >= p.speed));
        if (guard) {
          blocked = guard.block || 1;
          spendEnemy(f, guard);
          G.log.push(FOES[f.t].n + ' usa ' + guard.n + ' para defender (D-' + blocked + ').');
        }
        if (p.tiles.some((t) => t.x === f.x && t.y === f.y)) {
          const armor = f.armor || 0;
          const dmg = Math.max(0, p.damage - blocked - armor);
          f.hp -= dmg;
          if (dmg > 0) fx(f.x, f.y, '-' + dmg, 'd', 'p');
          else fx(f.x, f.y, (armor || blocked) ? 'bloqueado' : '0', 'm');
          if (p.st) addSt(f, p.st);
          G.log.push(p.name + ' atinge ' + FOES[f.t].n + ' (-' + dmg + (armor ? ' · armadura -' + armor : '') + ').');
        } else {
          G.log.push(FOES[f.t].n + ' saiu da área antes do impacto.');
        }
      }
    }

    // Se for projétil em linha reta (Flecha, Labareda, Jato de magma),
    // verifica se algum inimigo esquivou PARA a frente da linha de tiro.
    if (p.line && p.from && p.aimEnd) {
      const ray = B.lineTiles(p.from, p.aimEnd);
      const first = ray.find((t) =>
        G.foes.some((f) => f.hp > 0 && f.x === t.x && f.y === t.y) || obsAt(t.x, t.y)
      );
      if (first) {
        const interceptor = G.foes.find((f) => f.hp > 0 && f.x === first.x && f.y === first.y);
        if (interceptor && !p.victims.includes(interceptor.u)) {
          const idmg = hurt(interceptor, p.damage);
          if (p.st) addSt(interceptor, p.st);
          G.log.push(p.name + ' intercepta ' + FOES[interceptor.t].n + ' no trajeto (-' + idmg + ').');
        } else if (interceptor && p.victims.includes(interceptor.u) && !p.tiles.some((t) => t.x === interceptor.x && t.y === interceptor.y)) {
          const idmg = hurt(interceptor, p.damage);
          if (p.st) addSt(interceptor, p.st);
          G.log.push(p.name + ' ainda atinge ' + FOES[interceptor.t].n + ' na linha de tiro (-' + idmg + ').');
        }
      }
    }

    (p.obs || []).forEach((id) => {
      const o = G.obs.find((q) => q.u === id);
      if (o) hurt(o, p.damage);
    });

    if (p.push || p.pull) {
      const n = p.push || p.pull;
      const c = p.center;
      const inT = (e) => p.tiles.some((t) => t.x === e.x && t.y === e.y);
      [...G.foes, ...G.obs].filter((e) => e.hp > 0 && inT(e)).sort((a, b) => dd(b, c) - dd(a, c)).forEach((e) => {
        const o = (e.x === c.x && e.y === c.y) ? G.p : c;
        if (e.x === o.x && e.y === o.y) return;
        let dx = e.x - o.x;
        let dy = e.y - o.y;
        if (!dx && !dy) return;
        if (Math.abs(dx) >= Math.abs(dy)) { dx = Math.sign(dx); dy = 0; }
        else { dy = Math.sign(dy); dx = 0; }
        if (p.pull) { dx = -dx; dy = -dy; }
        B.pushEnt(e, dx, dy, n);
      });
    }

    cleanObs();
    G.pendingPlayerAttack = null;
    G.busy = false;
    G.phase = 'player';
    endCheck();
    B.render();
  }

  async function beginEnemyTurn() {
    if (G.busy || G.over) return;
    G.phase = 'enemy';
    G.sel = null;
    G.attacks = [];
    G.log.push('Os inimigos recuperam energia, podem se reposicionar e atacar no mesmo turno.');

    const stunned = new Set();
    G.foes.forEach((f) => {
      f.en = Math.min(f.maxEn, f.en + ENEMY_ENERGY.regen);
      if ((f.st.atordoado || 0) > 0) stunned.add(f.u);
      tick(f, FOES[f.t].n);
      fillEnemy(f, 3);
    });
    if (endCheck()) { B.render(); return; }
    B.render();
    await sleep(180);

    const target = { x: G.p.x, y: G.p.y };
    const alliedDanger = new Set();
    G.foes.forEach((f) =>
      f.hand
        .filter((c) => c.type === 'attack' && c.a > 0 && f.en >= (c.c || 1))
        .forEach((c) => area(target, c.a).forEach((t) => alliedDanger.add(t.x + ',' + t.y)))
    );
    Object.keys(G.fire).forEach((k) => alliedDanger.add(k));

    for (const f of G.foes) {
      if (f.hp <= 0) continue;
      if (stunned.has(f.u)) {
        G.log.push(FOES[f.t].n + ' está atordoado e perde o turno.');
        continue;
      }

      const maxMove = FOES[f.t].m;

      // Ação de cura (Curandeiro)
      const healCard = f.hand.find((c) => c.type === 'heal' && f.en >= (c.c || 1));
      if (healCard) {
        const injured = G.foes
          .filter((a) => a.hp > 0 && a.hp < (a.maxHp || FOES[a.t].hp) && dd(f, a) <= (healCard.r || 3))
          .sort((a, b) => a.hp - b.hp)[0];
        if (injured) {
          const cap = injured.maxHp || FOES[injured.t].hp;
          const gain = Math.min(healCard.heal || 3, cap - injured.hp);
          injured.hp += gain;
          B.spawnVfx('heal', injured.x, injured.y, '#4cc582');
          fx(injured.x, injured.y, '+' + gain + '💚', 'g');
          spendEnemy(f, healCard);
          G.log.push(FOES[f.t].n + ' usa ' + healCard.n + ' em ' + FOES[injured.t].n + ' (+' + gain + ').');
          continue;
        }
      }

      // Ação de buff de armadura (Curandeiro)
      const buffCard = f.hand.find((c) => c.type === 'buff' && f.en >= (c.c || 1));
      if (buffCard) {
        const ally = G.foes
          .filter((a) => a.hp > 0 && (a.armor || 0) < 2 && dd(f, a) <= (buffCard.r || 3))
          .sort((a, b) => (a.armor || 0) - (b.armor || 0))[0];
        if (ally) {
          ally.armor = (ally.armor || 0) + (buffCard.buffArmor || 1);
          B.spawnVfx('shield', ally.x, ally.y, '#7aa7ff');
          fx(ally.x, ally.y, '+1🛡️', 'g');
          spendEnemy(f, buffCard);
          G.log.push(FOES[f.t].n + ' reforça a armadura de ' + FOES[ally.t].n + '.');
          continue;
        }
      }

      // Ação de invocação (Invocador - limite de 2 minions vivos por invocador)
      const summonCard = f.hand.find((c) => c.type === 'summon' && f.en >= (c.c || 1));
      if (summonCard) {
        const aliveMinions = G.foes.filter((m) => m.hp > 0 && m.owner === f.u).length;
        if (aliveMinions < 2 && G.foes.length < 7) {
          const spot = orthoNeighbors(f).find((q) => !blockerAt(q.x, q.y) && !(G.p.x === q.x && G.p.y === q.y) && !G.fire[q.x + ',' + q.y]);
          const def = FOES[summonCard.summon];
          if (spot && def) {
            const minion = makeFoe(summonCard.summon, spot.x, spot.y, { owner: f.u });
            fillEnemy(minion, 2);
            G.foes.push(minion);
            B.spawnVfx(summonCard.summon === 'elem_fogo' ? 'fire' : 'impact', spot.x, spot.y, summonCard.summon === 'elem_fogo' ? '#ff6b2b' : '#b8a57a');
            spendEnemy(f, summonCard);
            G.log.push(FOES[f.t].n + ' evoca ' + def.n + '.');
            continue;
          }
        }
      }

      const candidates = f.hand
        .filter((c) => c.type === 'attack' && f.en >= (c.c || 1))
        .sort((a, b) => ((b.d || 0) * 0.25 + (b.v || 0) * 0.12 + (b.smoke ? 0.4 : 0)) - ((a.d || 0) * 0.25 + (a.v || 0) * 0.12 + (a.smoke ? 0.4 : 0)));

      let chosen = null;
      let moveTo = null;

      for (const c of candidates) {
        const atkR = effRange(f, c.r);
        let best = null;
        let bestScore = Infinity;
        for (let qy = 0; qy < N; qy++) {
          for (let qx = 0; qx < N; qx++) {
            const q = { x: qx, y: qy };
            if ((maxMove === 1 ? cheb(f, q) : dd(f, q)) > maxMove) continue;
            const path = B.findMovePath({ x: f.x, y: f.y }, q, maxMove, { ignoreId: f.u, isEnemy: true, king: maxMove === 1 });
            if (path === null) continue;
            const dist = dd(q, target);
            const inLine = !c.line || isOrthoLine(q, target);
            const inRange = dist >= 1 && dist <= atkR && inLine;
            const los = !!c.lob || atkR <= 1 || (inLine && B.hasLineOfSight(q, target, f.u));
            const fireStepPenalty = path.some((pt) => G.fire[pt.x + ',' + pt.y]) ? 40 : 0;
            const score = (inRange && los ? 0 : 100 + Math.max(0, dist - atkR) * 10)
              + path.length * 0.1
              + (alliedDanger.has(q.x + ',' + q.y) ? 60 : 0)
              + fireStepPenalty;
            if (score < bestScore) { bestScore = score; best = { x: q.x, y: q.y, path }; }
          }
        }
        if (best && bestScore < 100) { chosen = c; moveTo = best; break; }
      }

      if (chosen) {
        const atkR = effRange(f, chosen.r);
        if (moveTo && (moveTo.x !== f.x || moveTo.y !== f.y)) {
          const ox0 = f.x;
          const oy0 = f.y;
          B.spawnMoveTrail(foeAvatar(f), [{ x: ox0, y: oy0 }, ...moveTo.path]);
          f.x = moveTo.x;
          f.y = moveTo.y;
          B.burnMove(f, moveTo.path);
          B.smokeMove(f, moveTo.path);
          if (f.hp <= 0) continue;
          G.log.push(FOES[f.t].n + ' se reposiciona antes de atacar.');
        }
        if (dd(f, target) <= atkR && (!chosen.line || isOrthoLine(f, target)) && (!!chosen.lob || atkR <= 1 || B.hasLineOfSight(f, target)) && f.en >= (chosen.c || 1)) {
          const path = B.lineTiles(f, target);
          if (chosen.line && !path.length) {
            G.log.push(FOES[f.t].n + ' não está alinhado para usar ' + chosen.n + '.');
            continue;
          }
          const tiles = chosen.line ? path : area(target, chosen.a);
          G.attacks.push({
            foe: f.u, name: chosen.n, tiles, path,
            d: effDmg(f, chosen.d || 0), v: spd(f, chosen.v), card: chosen.uid,
            st: chosen.st, line: !!chosen.line, lob: !!chosen.lob, r: atkR,
            fire: !!chosen.fire, smoke: !!chosen.smoke
          });
          spendEnemy(f, chosen);
          G.log.push(FOES[f.t].n + ' prepara ' + chosen.n + '.');
        } else {
          G.log.push(FOES[f.t].n + ' não conseguiu completar o ataque após se mover.');
        }
      } else {
        const desired = (FOES[f.t] && FOES[f.t].want) || 1;
        const to = chooseEnemyMove(f, maxMove, desired, alliedDanger);
        if (to.x !== f.x || to.y !== f.y) {
          const ox0 = f.x;
          const oy0 = f.y;
          B.spawnMoveTrail(foeAvatar(f), [{ x: ox0, y: oy0 }, ...to.path]);
          f.x = to.x;
          f.y = to.y;
          B.burnMove(f, to.path);
          B.smokeMove(f, to.path);
          G.log.push(FOES[f.t].n + ' se reposiciona.');
        } else {
          G.log.push(FOES[f.t].n + ' não encontrou uma ação viável.');
        }
      }
    }

    if (!G.attacks.length) {
      G.log.push('Nenhum inimigo conseguiu atacar.');
      finishEnemyTurn();
      return;
    }
    G.phase = 'reaction';
    G.reaction = { tiles: G.attacks.flatMap((a) => a.tiles) };
    G.reactionStart = { x: G.p.x, y: G.p.y };
    G.reactionMoves = [];
    G.log.push(G.attacks.length + ' ataque(s) anunciado(s) simultaneamente. Escolha uma reação.');
    B.render();
  }

  function finishEnemyTurn() {
    G.reaction = null;
    G.attacks = [];
    G.phase = 'enemy';
    if (endCheck()) { B.render(); return; }
    // Inimigos que terminarem o próprio turno dentro do fogo tomam dano
    G.foes.forEach((f) => { B.burnEndTurn(f, FOES[f.t].n); B.smokeEndTurn(f, FOES[f.t].n); });
    if (endCheck()) { B.render(); return; }
    G.turn++;
    Object.keys(G.fire).forEach((k) => { if (--G.fire[k] <= 0) delete G.fire[k]; });
    Object.keys(G.smoke).forEach((k) => { if (--G.smoke[k] <= 0) delete G.smoke[k]; });
    G.phase = 'player';
    G.recycledThisTurn = false;
    G.walkUsed = false;
    G.en = Math.min(G.max, G.en + G.reg);
    fill(G.mv, 3);
    fill(G.at, 4);
    G.log.push('Seu turno. Energia recuperada.');
    tick(G.p, 'Você');
    endCheck();
    B.render();
  }

  Object.assign(B, { chooseEnemyMove, resolvePlayerAttack, beginEnemyTurn, finishEnemyTurn });
})();

// Fase de reação do jogador: esquivas encadeadas, defesas e resolução dos ataques inimigos.
(() => {
  const B = RG.battle;
  const { MOVES, OBS, G, FOES, spd, spend, fx, addSt, hurt, cleanObs, endCheck } = B;

  // Onde o jogador está quando o golpe `a` cai. Os movimentos encadeados acontecem em ordem:
  // só valem os que são rápidos o bastante (V >= velocidade do ataque); o primeiro lento
  // interrompe a cadeia e o jogador ainda está no ponto anterior quando o golpe chega.
  // `pending` é a esquiva em preparo (ainda não confirmada), usada só na prévia.
  function posAtImpact(a, pending) {
    let pos = G.reactionStart || { x: G.p.x, y: G.p.y };
    const chain = pending ? [...G.reactionMoves, pending] : G.reactionMoves;
    for (const m of chain) {
      if (m.v < a.v) break;
      pos = m.to;
    }
    return pos;
  }

  function resetReaction() {
    G.reactionGuard = 0;
    G.counterPower = 0;
    G.reactionMoves = [];
    G.reactionStart = null;
    G.reactionMove = null;
    G.reaction = null;
    G.attacks = [];
  }

  function applyHitToPlayer(attack, state, reason) {
    const source = G.foes.find((f) => f.u === attack.foe);
    const absorbed = Math.min(state.shield, attack.d);
    state.shield -= absorbed;
    const dmg = attack.d - absorbed;
    G.p.hp -= dmg;
    state.total += dmg;
    state.hits++;
    if (attack.st) {
      if (dmg > 0) addSt(G.p, attack.st);
      else {
        const through = {};
        if (attack.st.envenenado > 0) through.envenenado = attack.st.envenenado;
        if (attack.st.cego > 0) through.cego = attack.st.cego;
        if (Object.keys(through).length) addSt(G.p, through);
      }
    }
    const isMelee = !attack.line && !attack.lob && (attack.r || 1) <= 1;
    if (state.counter > 0 && source && isMelee) {
      source.hp -= state.counter;
      G.log.push('Contra-ataque devolve ' + state.counter + ' de dano.');
    }
    G.log.push(attack.name + ' ' + reason + ' (-' + dmg + (absorbed ? ' · barreira absorveu ' + absorbed : '') + ').');
  }

  function resolveEnemyHit() {
    if (G.phase !== 'reaction' || !G.attacks.length) return;
    const attacks = G.attacks.slice();
    const state = { hits: 0, total: 0, shield: G.reactionGuard, counter: G.counterPower };

    attacks.forEach((a) => {
      const src = G.foes.find((f) => f.u === a.foe);
      const pos = posAtImpact(a);
      const tooSlow = G.reactionMoves.some((m) => m.v < a.v);
      B.playAttackVfx(a.name, src ? { x: src.x, y: src.y } : null, a.line && a.path.length ? [a.path[a.path.length - 1]] : a.tiles, { line: !!a.line, lob: !!a.lob });
      if (a.line) {
        const first = a.path.find((t) =>
          G.foes.some((f) => f.hp > 0 && f.u !== a.foe && f.x === t.x && f.y === t.y)
          || (pos.x === t.x && pos.y === t.y)
          || G.obs.some((o) => o.hp > 0 && o.x === t.x && o.y === t.y)
        );
        if (first) {
          const foe = G.foes.find((f) => f.hp > 0 && f.u !== a.foe && f.x === first.x && f.y === first.y);
          const playerHit = pos.x === first.x && pos.y === first.y;
          const obs = G.obs.find((o) => o.hp > 0 && o.x === first.x && o.y === first.y);
          if (playerHit) {
            applyHitToPlayer(a, state, tooSlow ? 'alcança você antes de concluir a esquiva' : 'acerta você no trajeto');
          } else if (foe) {
            hurt(foe, a.d);
            G.log.push(a.name + ' atinge ' + FOES[foe.t].n + ' no trajeto (-' + a.d + ').');
          } else if (obs) {
            hurt(obs, a.d);
            G.log.push(a.name + ' atinge ' + OBS[obs.t].n + ' no trajeto (-' + a.d + ').');
          }
        } else {
          G.log.push('O projétil de ' + a.name + ' não encontrou um alvo no trajeto.');
        }
      } else {
        if (a.fire) B.igniteTiles(a.tiles);
        if (a.smoke) B.smokeTiles(a.tiles);
        const blkObs = (!a.lob && (a.r || 1) > 1 && src) ? B.firstObsBetween(src, pos) : null;
        if (blkObs) {
          const odmg = hurt(blkObs, a.d);
          a._blockedObs = blkObs.u;
          G.log.push(a.name + ' é bloqueado por ' + OBS[blkObs.t].n + ' (-' + odmg + ').');
        } else if (a.tiles.some((t) => t.x === pos.x && t.y === pos.y)) {
          applyHitToPlayer(a, state, tooSlow ? 'alcança você antes de concluir a esquiva' : 'acerta você');
        } else {
          G.log.push('Você evitou o ataque de ' + a.name + '.');
        }

        G.foes
          .filter((f) => f.hp > 0 && f.u !== a.foe && a.tiles.some((t) => t.x === f.x && t.y === f.y))
          .forEach((f) => {
            const fdmg = hurt(f, a.d);
            if (a.st) addSt(f, a.st);
            G.log.push(a.name + ' também atinge ' + FOES[f.t].n + ' (-' + fdmg + ').');
          });
      }
    });

    attacks.forEach((a) => {
      if (a.d <= 0) return;
      G.obs
        .filter((o) => o.hp > 0 && o.u !== a._blockedObs && a.tiles.some((t) => t.x === o.x && t.y === o.y))
        .forEach((o) => hurt(o, a.d));
    });
    cleanObs();
    fx(G.p.x, G.p.y, state.total > 0 ? '-' + state.total : (state.hits ? 'absorvido' : 'esquivou'), state.total > 0 ? 'd' : 'g', state.total > 0 ? 'e' : null);

    resetReaction();
    if (!state.hits) G.log.push('Você escapou de todos os ataques.');
    B.finishEnemyTurn();
  }

  function confirmReactionMove() {
    if (G.phase !== 'reaction' || !G.reactionMove) return;
    const pending = G.reactionMove;
    const c = B.mvFind(pending.u);
    if (!c) return;
    const d = B.selDef(pending);
    if (d.c > G.en || !B.validMv(pending.x, pending.y, d)) return;
    G.en -= d.c;
    spend('mv', c);
    B.movePlayer(d, { x: pending.x, y: pending.y });
    const mvSpd = spd(G.p, d.v);
    G.reactionMoves.push({ to: { x: pending.x, y: pending.y }, v: mvSpd });
    const tag = pending.en ? ' ⚡' : '';
    if (d.block > 0) {
      G.reactionGuard += d.block;
      G.log.push('Você encadeou ' + d.n + tag + ' (V-' + mvSpd + ' · +D-' + d.block + ' · escudo D-' + G.reactionGuard + ').');
    } else {
      G.log.push('Você encadeou ' + d.n + tag + ' (V-' + mvSpd + ').');
    }
    G.reactionMove = null;
    G.sel = null;
    endCheck();
    B.render();
  }

  // "Resolver ataques": os golpes caem agora. A cadeia de esquivas já feita (G.reactionMoves) é mantida,
  // porque é ela que decide, golpe a golpe, onde o jogador estava quando cada um chegou.
  function acceptHit() {
    if (G.phase !== 'reaction' || !G.attacks.length) return;
    G.sel = null;
    G.reactionMove = null;
    resolveEnemyHit();
  }

  function confirmBarrier() {
    if (G.phase !== 'reaction' || !G.attacks.length || !G.sel || MOVES[G.sel.k].kind !== 'barrier') return;
    const c = G.mv.hand.find((x) => x.u === G.sel.u);
    const d = MOVES[G.sel.k];
    if (!c || G.en < d.c) return;
    G.en -= d.c;
    spend('mv', c);
    G.reactionMove = null;
    G.sel = null;
    G.reactionGuard += d.block || 0;
    if (d.counter) G.counterPower += d.block || 0;
    B.spawnVfx('shield', G.p.x, G.p.y, d.counter ? '#ff9f43' : '#6a9bff');
    if (d.rock) B.barrierRock();
    G.log.push('Você usou ' + d.n + (d.rock ? ': ergue uma pedra.' : ' (escudo total: D-' + G.reactionGuard + ').') + (d.counter ? ' Devolve dano corpo a corpo.' : ''));
    if (!G.attacks.length) {
      resetReaction();
      B.render();
      B.finishEnemyTurn();
      return;
    }
    // Permite empilhar mais cartas de defesa ou também esquivar antes de resolver!
    B.render();
  }

  Object.assign(B, { posAtImpact, resetReaction, applyHitToPlayer, resolveEnemyHit, confirmReactionMove, acceptHit, confirmBarrier });
})();

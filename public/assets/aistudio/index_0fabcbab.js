// API pública do combate: RG.battle.start(opts).
(() => {
  const B = RG.battle;
  const { N, PLAYER_MAX_HP, PLAYER_ENERGY, OBS, G, ctx, nextUid, card, mk, expand, fill, fillEnemy, makeFoe, loadBiome, resetState } = B;

  // Ponto de entrada: monta o estado do combate e sorteia inimigos e obstáculos.
  // opts: { deck, enemyCount, enemyTypes, enemyHpBonus, depth, startHp, biome, onFinish }
  function start(opts) {
    ctx.mountEl = document.getElementById('battleApp');
    ctx.onFinish = opts.onFinish;
    const biome = opts.biome || 'caldeira';
    loadBiome(biome);
    const deck = opts.deck;
    const depth = opts.depth || 1;
    const enemyCount = opts.enemyCount || 1;
    const enemyHpBonus = opts.enemyHpBonus || 0;
    const startHp = opts.startHp || PLAYER_MAX_HP;

    resetState({
      p: { x: 2, y: 5, hp: startHp, st: {} },
      foes: [],
      max: PLAYER_ENERGY.max,
      en: PLAYER_ENERGY.start,
      reg: PLAYER_ENERGY.regen,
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
      log: ['Combate iniciado. Seu turno.']
    });

    G.mv = mk(expand(deck.mv).map(card));
    G.at = mk(expand(deck.at).map(card));

    const used = new Set();
    const list = opts.enemyTypes && opts.enemyTypes.length
      ? opts.enemyTypes
      : (() => {
          // Suportes nunca abrem a luta; inimigos blindados só aparecem a partir de certa profundidade.
          const SUPPORT = new Set(['curandeiro', 'amaldicoador', 'invocador']);
          const pool = RG.enemies.getSpawnPool(biome, depth);
          const attackers = pool.filter((k) => !SUPPORT.has(k));
          const out = [];
          for (let i = 0; i < enemyCount; i++) {
            const pickFrom = (i === 0 || enemyCount === 1) ? attackers : pool;
            out.push(pickFrom[(Math.random() * pickFrom.length) | 0]);
          }
          return out;
        })();
    for (const k of list) {
      let ex;
      let ey;
      do { ex = (Math.random() * N) | 0; ey = (Math.random() * 3) | 0; } while (used.has(ex + ',' + ey));
      used.add(ex + ',' + ey);
      G.foes.push(makeFoe(k, ex, ey, { hpBonus: enemyHpBonus }));
    }
    ['pedra', 'pedra', 'estalagmite', 'estalagmite'].forEach((k) => {
      let x;
      let y;
      do { x = (Math.random() * N) | 0; y = 1 + ((Math.random() * 4) | 0); } while (used.has(x + ',' + y));
      used.add(x + ',' + y);
      G.obs.push({ t: k, x, y, hp: OBS[k].hp, u: nextUid() });
    });

    G.foes.forEach((f) => fillEnemy(f, 3));
    fill(G.mv, 3);
    fill(G.at, 4);
    B.render();
  }

  Object.assign(B, { start });
})();

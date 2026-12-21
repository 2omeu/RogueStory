(() => {
  const { DEFAULT_DECK, PLAYER_MAX_HP, CARD_INFO, BASIC_CARDS, cardLabel } = RG.data;
  const cloneDeck = () => ({ mv: { ...DEFAULT_DECK.mv }, at: { ...DEFAULT_DECK.at } });
  const FOES = RG.enemies.buildFoesMap('caldeira');
  const SPAWN_POOL = RG.enemies.getSpawnPool('caldeira');
  const params = new URLSearchParams(window.location.search);

  const state = {
    scene: 'world',
    playerHp: PLAYER_MAX_HP,
    essences: { fire: 0, earth: 0 },
    deck: cloneDeck(),
    battleNode: 0
  };

  // Morrer encerra a run: cartas conquistadas, essências e vida voltam ao início.
  // (O baralho inicial vem de DEFAULT_DECK; no futuro as cartas iniciais podem ser pegas nas cidades,
  // e a meta-progressão permanente entra aqui, em cima do estado novo.)
  function newRun() {
    state.deck = cloneDeck();
    state.essences = { fire: 0, earth: 0 };
    state.playerHp = PLAYER_MAX_HP;
  }

  function giveAllCards(onlyNew = false) {
    if (onlyNew) state.deck = { mv: {}, at: {} };
    Object.values(CARD_INFO).forEach((c) => {
      state.deck[c.type][c.id] = Math.max(1, state.deck[c.type][c.id] || 0);
    });
  }

  function showScene(name) {
    state.scene = name;
    document.getElementById('stage').style.display = name === 'world' ? 'block' : 'none';
    document.getElementById('controls').style.display = name === 'world' ? 'flex' : 'none';
    document.getElementById('status').style.display = name === 'world' ? 'flex' : 'none';
    document.getElementById('zoneView').style.display = name === 'zone' ? 'block' : 'none';
    document.getElementById('battleOverlay').style.display = name === 'battle' ? 'block' : 'none';
  }

  function enterZone() {
    showScene('zone');
    RG.cave.render();
  }

  function leaveZone() {
    RG.cave.reset();
    state.playerHp = PLAYER_MAX_HP;
    RG.world.resetPlayerNearEntrance();
    showScene('world');
  }

  function startBattle(nodeId, overrideOpts) {
    state.battleNode = nodeId;
    const node = RG.cave.getNode(nodeId);
    const depth = (node && node.depth) || 1;
    const enemyCount = (overrideOpts && overrideOpts.enemyCount) || (depth <= 1 ? 1 : depth <= 3 ? 2 : 3);
    const enemyHpBonus = (overrideOpts && overrideOpts.enemyHpBonus !== undefined)
      ? overrideOpts.enemyHpBonus
      : Math.max(0, depth - 2);

    showScene('battle');
    RG.battle.start({
      deck: (overrideOpts && overrideOpts.deck) || state.deck,
      enemyCount,
      enemyTypes: overrideOpts && overrideOpts.enemyTypes,
      enemyHpBonus,
      depth,
      startHp: (overrideOpts && overrideOpts.startHp) || state.playerHp,
      onFinish: ({ result, hp }) => {
        if (result === 'win') {
          state.playerHp = Math.max(1, hp);
          RG.cave.markBattleCompleted(state.battleNode);
          showScene('zone');
          RG.cave.render();
        } else {
          newRun();
          leaveZone();
        }
      }
    });
  }

  function openBattleDebugModal() {
    const existing = document.getElementById('dbgBattleModal');
    if (existing) existing.remove();

    const cfg = {
      foes: { guardiao: 1, ladino: 1, bombardeiro: 0, arqueiro: 0, curandeiro: 0, invocador: 0, bruto: 0, amaldicoador: 0 },
      hp: 30,
      deck: { mv: {}, at: {} }
    };
    const setPreset = (mode) => {
      cfg.deck = { mv: {}, at: {} };
      if (mode === 'basic' || mode === 'all') {
        Object.entries(DEFAULT_DECK.mv).forEach(([k, n]) => { cfg.deck.mv[k] = n; });
        Object.entries(DEFAULT_DECK.at).forEach(([k, n]) => { cfg.deck.at[k] = n; });
      }
      if (mode === 'new' || mode === 'all') {
        Object.values(CARD_INFO).forEach((c) => { cfg.deck[c.type][c.id] = 1; });
      }
    };
    setPreset('new');

    const modal = document.createElement('div');
    modal.id = 'dbgBattleModal';
    modal.style.cssText = 'position:fixed;inset:0;z-index:80;background:rgba(10,12,11,.92);overflow-y:auto;padding:14px;color:#f0e6dc;font:13px/1.35 system-ui,sans-serif';

    const renderModal = () => {
      const totalFoes = Object.values(cfg.foes).reduce((a, b) => a + b, 0);
      const totalMv = Object.values(cfg.deck.mv).reduce((a, b) => a + b, 0);
      const totalAt = Object.values(cfg.deck.at).reduce((a, b) => a + b, 0);
      const allMvIds = [...Object.keys(BASIC_CARDS).filter((k) => BASIC_CARDS[k].type === 'mv'), ...Object.values(CARD_INFO).filter((c) => c.type === 'mv').map((c) => c.id)];
      const allAtIds = [...Object.keys(BASIC_CARDS).filter((k) => BASIC_CARDS[k].type === 'at'), ...Object.values(CARD_INFO).filter((c) => c.type === 'at').map((c) => c.id)];

      const row = (label, val, attrs) =>
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px;background:#241d1a;border:1px solid #4d3b32;border-radius:8px">'
        + '<span>' + label + '</span>'
        + '<span style="display:flex;align-items:center;gap:6px">'
        + '<button type="button" data-d="-1" ' + attrs + ' style="width:28px;height:28px;border:1px solid #8a6b47;background:#3a2b20;color:#fff;border-radius:6px;font-weight:700">−</button>'
        + '<b style="min-width:16px;text-align:center">' + val + '</b>'
        + '<button type="button" data-d="1" ' + attrs + ' style="width:28px;height:28px;border:1px solid #8a6b47;background:#3a2b20;color:#fff;border-radius:6px;font-weight:700">+</button>'
        + '</span></div>';

      modal.innerHTML =
        '<div style="max-width:460px;margin:0 auto;padding-bottom:60px">'
        + '<h2 style="margin:0 0 8px;font-size:17px;color:#f0bd78">⚔️ Configurar luta de teste</h2>'
        + '<div style="margin:10px 0 6px;font-weight:700">Inimigos (' + totalFoes + '/5)</div>'
        + '<div style="display:grid;grid-template-columns:1fr;gap:5px">'
        + SPAWN_POOL.map((k) => { const f = FOES[k]; return row(f.e + ' ' + f.n + ' <small style="color:#b09f92">(HP ' + f.hp + (f.armor ? ' · def ' + f.armor : '') + ' · mov ' + f.m + ')</small>', cfg.foes[k] || 0, 'data-foe="' + k + '"'); }).join('')
        + '</div>'
        + '<div style="margin:12px 0 6px;font-weight:700">Vida inicial: ' + cfg.hp + '</div>'
        + '<div style="display:flex;gap:6px">'
        + [10, 20, 30, 50].map((v) => '<button type="button" data-hp="' + v + '" style="flex:1;padding:7px;border:1px solid ' + (cfg.hp === v ? '#f0bd78' : '#4d3b32') + ';background:' + (cfg.hp === v ? '#6a3d27' : '#241d1a') + ';color:#fff;border-radius:7px;font-weight:600">' + v + '</button>').join('')
        + '</div>'
        + '<div style="margin:12px 0 6px;font-weight:700">Baralho (atalhos)</div>'
        + '<div style="display:flex;gap:6px;margin-bottom:8px">'
        + '<button type="button" data-preset="new" style="flex:1;padding:7px;border:1px solid #8a6b47;background:#3a2b20;color:#f6e6cf;border-radius:7px;font-size:12px">Só novas (12)</button>'
        + '<button type="button" data-preset="all" style="flex:1;padding:7px;border:1px solid #8a6b47;background:#3a2b20;color:#f6e6cf;border-radius:7px;font-size:12px">Todas</button>'
        + '<button type="button" data-preset="basic" style="flex:1;padding:7px;border:1px solid #8a6b47;background:#3a2b20;color:#f6e6cf;border-radius:7px;font-size:12px">Só básicas</button>'
        + '</div>'
        + '<div style="margin:8px 0 4px;color:#b09f92;font-size:12px">Movimento / Defesa (' + totalMv + ')</div>'
        + '<div style="display:grid;grid-template-columns:1fr;gap:4px">'
        + allMvIds.map((id) => row(cardLabel(id), cfg.deck.mv[id] || 0, 'data-deck="mv" data-cid="' + id + '"')).join('')
        + '</div>'
        + '<div style="margin:10px 0 4px;color:#b09f92;font-size:12px">Ataque (' + totalAt + ')</div>'
        + '<div style="display:grid;grid-template-columns:1fr;gap:4px">'
        + allAtIds.map((id) => row(cardLabel(id), cfg.deck.at[id] || 0, 'data-deck="at" data-cid="' + id + '"')).join('')
        + '</div>'
        + '<div style="display:flex;gap:8px;margin-top:14px">'
        + '<button type="button" id="dbgCancel" style="flex:1;padding:12px;border:1px solid #4d3b32;background:#241d1a;color:#eee;border-radius:9px;font-weight:600">Cancelar</button>'
        + '<button type="button" id="dbgGo" style="flex:2;padding:12px;border:0;background:#d88b45;color:#111;border-radius:9px;font-weight:800"' + (totalFoes === 0 || (totalMv + totalAt === 0) ? ' disabled' : '') + '>Iniciar combate</button>'
        + '</div></div>';

      modal.querySelectorAll('[data-foe]').forEach((b) => {
        b.onclick = () => {
          const k = b.dataset.foe;
          const delta = Number(b.dataset.d);
          const next = Math.max(0, (cfg.foes[k] || 0) + delta);
          const sum = totalFoes - (cfg.foes[k] || 0) + next;
          if (sum <= 5) { cfg.foes[k] = next; renderModal(); }
        };
      });
      modal.querySelectorAll('[data-deck]').forEach((b) => {
        b.onclick = () => {
          const t = b.dataset.deck;
          const id = b.dataset.cid;
          const delta = Number(b.dataset.d);
          cfg.deck[t][id] = Math.max(0, Math.min(4, (cfg.deck[t][id] || 0) + delta));
          renderModal();
        };
      });
      modal.querySelectorAll('[data-hp]').forEach((b) => {
        b.onclick = () => { cfg.hp = Number(b.dataset.hp); renderModal(); };
      });
      modal.querySelectorAll('[data-preset]').forEach((b) => {
        b.onclick = () => { setPreset(b.dataset.preset); renderModal(); };
      });
      modal.querySelector('#dbgCancel').onclick = () => modal.remove();
      modal.querySelector('#dbgGo').onclick = () => {
        const enemyTypes = Object.entries(cfg.foes).flatMap(([k, n]) => Array.from({ length: n }, () => k));
        if (!enemyTypes.length) return;
        state.deck = { mv: { ...cfg.deck.mv }, at: { ...cfg.deck.at } };
        state.playerHp = cfg.hp;
        modal.remove();
        startBattle(0, { enemyTypes, enemyHpBonus: 0, startHp: cfg.hp, deck: state.deck });
      };
    };

    document.body.appendChild(modal);
    renderModal();
  }

  function mountDebugBar() {
    const bar = document.createElement('div');
    bar.style.cssText = 'position:fixed;right:8px;top:8px;z-index:60;display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end;max-width:92vw;background:#101713ee;border:1px solid #d88b45;border-radius:10px;padding:4px';
    const mkBtn = (label, fn) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      b.style.cssText = 'border:1px solid #8a6b47;background:#2f251b;color:#f6e6cf;border-radius:7px;padding:5px 8px;font:600 11px system-ui;cursor:pointer';
      b.onclick = fn;
      return b;
    };
    bar.appendChild(mkBtn('🗺️ Mapa', () => showScene('world')));
    bar.appendChild(mkBtn('🕳️ Caverna', enterZone));
    bar.appendChild(mkBtn('⚔️ Config. luta', openBattleDebugModal));
    document.body.appendChild(bar);
  }

  RG.world.init({
    isActive: () => state.scene === 'world',
    onEnterVulcao: enterZone
  });

  RG.cave.init({
    getState: () => state,
    onLeaveZone: leaveZone,
    onStartBattle: startBattle
  });

  // === Atalhos de teste via URL (ex.: ?scene=battle&foes=3&cards=all) ===
  const hpParam = Number(params.get('hp'));
  if (hpParam > 0) state.playerHp = Math.min(PLAYER_MAX_HP, hpParam);

  const fireParam = Number(params.get('fire'));
  if (fireParam > 0) state.essences.fire = fireParam;

  const earthParam = Number(params.get('earth'));
  if (earthParam > 0) state.essences.earth = earthParam;

  if (params.get('cards') === 'all') giveAllCards();
  if (params.get('debug') === '1') mountDebugBar();

  const sceneParam = params.get('scene');
  if (sceneParam === 'cave' || sceneParam === 'zone') {
    enterZone();
  } else if (sceneParam === 'battle') {
    const foesParam = Number(params.get('foes'));
    startBattle(0, {
      enemyCount: foesParam > 0 ? Math.min(5, foesParam) : 2,
      enemyHpBonus: 0
    });
  }

  let last = 0;
  function frame(t) {
    const dt = Math.min(0.04, (t - last) / 1000 || 0);
    last = t;
    if (state.scene === 'world') {
      RG.world.update(dt);
      RG.world.draw();
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();

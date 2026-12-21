window.RG = window.RG || {};

// Núcleo do combate: estado compartilhado (G), helpers de grade, baralhos, status,
// dano e fim de combate. Os demais arquivos de js/battle/ leem tudo daqui (RG.battle).

RG.battle = (() => {
  const { GRID_SIZE: N, FIRE_DMG, PLAYER_MAX_HP, PLAYER_ENERGY, ENEMY_ENERGY, MOVES, ATKS, OBS, ST } = RG.data;
  const B = {};

  // Estado persistente: start() limpa e repovoa esses objetos, então todos os módulos
  // podem guardar a referência (G, FOES, ENEMY_CARDS, ctx) sem se preocupar com reatribuição.
  const G = {};
  const FOES = {};
  const ENEMY_CARDS = {};
  const ctx = { mountEl: null, onFinish: () => {}, biome: 'caldeira', uid: 0 };
  const nextUid = () => ++ctx.uid;

  const foeAvatar = (f) => (FOES[f.t] && FOES[f.t].svg) || (FOES[f.t] ? FOES[f.t].e : '?');

  const PLAYER_SVG = '<svg class="unit-svg" viewBox="0 0 64 64" aria-label="Cultivador">'
    + '<path d="M18 56 L22 31 Q32 26 42 31 L46 56 Z" fill="#efe2d2" stroke="#1e1511" stroke-width="3"/>'
    + '<path d="M22 31 L32 42 L42 31 L45 56 L19 56 Z" fill="#a04934" stroke="#1e1511" stroke-width="2.5"/>'
    + '<path d="M24 31 L32 41 L40 31" fill="none" stroke="#efe2d2" stroke-width="3.5"/>'
    + '<rect x="20" y="42" width="24" height="5" rx="2" fill="#5e3824" stroke="#1e1511" stroke-width="2"/>'
    + '<path d="M36 47 L42 57 L35 55 Z" fill="#d9a05b" stroke="#1e1511" stroke-width="1.8"/>'
    + '<circle cx="32" cy="22" r="10" fill="#f0cfb0" stroke="#1e1511" stroke-width="3"/>'
    + '<path d="M19 20 L22 12 L27 15 L32 7 L37 14 L43 11 L45 20 Q39 16 32 16 Q25 16 19 20 Z" fill="#231c1a" stroke="#120d0b" stroke-width="2.5" stroke-linejoin="round"/>'
    + '<path d="M40 16 Q50 11 55 18 Q48 18 42 22 Z" fill="#a04934" stroke="#1e1511" stroke-width="2"/>'
    + '<rect x="26" y="21" width="4" height="3" rx="1" fill="#1a1412"/>'
    + '<rect x="34" y="21" width="4" height="3" rx="1" fill="#1a1412"/>'
    + '</svg>';

  // === Geometria em grade quadrada (6x6, 4 direções) ===

  const ORTHO_DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  const KING_DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

  const inb = (x, y) => x >= 0 && y >= 0 && x < N && y < N;

  const dd = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

  const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

  const orthoNeighbors = (pos) => ORTHO_DIRS.map(([dx, dy]) => ({ x: pos.x + dx, y: pos.y + dy })).filter((q) => inb(q.x, q.y));

  const kingNeighbors = (pos) => KING_DIRS.map(([dx, dy]) => ({ x: pos.x + dx, y: pos.y + dy })).filter((q) => inb(q.x, q.y));

  const isOrthoLine = (from, to) => (from.x === to.x || from.y === to.y) && !(from.x === to.x && from.y === to.y);

  const area = (t, a) => (a ? [t, ...orthoNeighbors(t)] : [t]);

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  const card = (k) => ({ k, u: nextUid() });

  const sh = (a) => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  const mk = (l) => ({ draw: sh([...l]), disc: [], hand: [] });

  const expand = (c) => Object.entries(c).flatMap(([k, n]) => Array.from({ length: n }, () => k));

  const stTxt = (st) => Object.entries(st || {}).filter(([, n]) => n > 0).map(([k, n]) => ST[k].i + n).join(' ');

  const spd = (u, v) => Math.max(0, v - ((u.st && u.st.lento > 0) ? 1 : 0));

  const nm = (e) => (FOES[e.t] ? FOES[e.t].n : OBS[e.t].n);

  const obsAt = (x, y) => G.obs.some((o) => o.x === x && o.y === y && o.hp > 0);

  const smokeAt = (x, y) => !!(G.smoke && G.smoke[x + ',' + y] > 0);

  const effDmg = (u, d) => (d <= 0 ? 0 : Math.max(0, d - ((u && u.st && u.st.fraco > 0) ? 1 : 0)));

  const effRange = (u, r) => ((u && u.st && u.st.cego > 0) ? Math.min(r || 1, 1) : (r || 1));

  const blockerAt = (x, y) => obsAt(x, y) || G.foes.some((f) => f.x === x && f.y === y);

  // === Baralhos ===

  function fill(d, n) {
    while (d.hand.length < n) {
      if (!d.draw.length) {
        if (!d.disc.length) break;
        d.draw = sh([...d.disc]);
        d.disc = [];
      }
      if (!d.draw.length) break;
      d.hand.push(d.draw.pop());
    }
  }

  function fillEnemy(f, n = 3) {
    while (f.hand.length < n) {
      if (!f.draw.length) {
        if (!f.disc.length) break;
        f.draw = sh([...f.disc]);
        f.disc = [];
      }
      if (!f.draw.length) break;
      f.hand.push(f.draw.pop());
    }
  }

  function spendEnemy(f, c) {
    f.hand = f.hand.filter((x) => x.uid !== c.uid);
    f.disc.push(c);
    f.cooldowns[c.id] = G.turn + 2;
    f.en = Math.max(0, f.en - (c.c || 1));
  }

  function spend(type, c) {
    if (c.u === 'walk') { G.walkUsed = true; return; }
    const d = type === 'mv' ? G.mv : G.at;
    d.hand = d.hand.filter((x) => x.u !== c.u);
    d.disc.push(c);
  }

  // === Textos flutuantes, status, dano e fim de combate ===

  function fx(x, y, txt, cls, flash) {
    G.floats.push({ x, y, txt, cls });
    if (flash) G.flash[x + ',' + y] = flash;
    clearTimeout(G.fxT);
    G.fxT = setTimeout(() => {
      if (!ctx.mountEl) return;
      G.floats = [];
      G.flash = {};
      B.render();
    }, 900);
  }

  function addSt(u, st) {
    for (const k in st) {
      u.st[k] = (u.st[k] || 0) + st[k];
      fx(u.x, u.y, ST[k].i, 'm');
    }
  }

  function tick(u, who) {
    const s = u.st;
    if (s.envenenado > 0) {
      u.hp -= s.envenenado;
      fx(u.x, u.y, '-' + s.envenenado + '☠️', 'd');
      G.log.push(who + ' sofre ' + s.envenenado + ' de veneno.');
      s.envenenado--;
    }
    if (s.sangrando > 0) {
      u.hp -= 1;
      fx(u.x, u.y, '-1🩸', 'd');
      G.log.push(who + ' sangra (-1).');
      s.sangrando--;
    }
    if (s.lento > 0) s.lento--;
    if (s.atordoado > 0) s.atordoado--;
    if (s.cego > 0) s.cego--;
    if (s.fraco > 0) s.fraco--;
  }

  function hurt(e, n) {
    const isFoe = !!FOES[e.t];
    const armor = isFoe ? (e.armor || 0) : 0;
    const dmg = Math.max(0, n - armor);
    e.hp -= dmg;
    if (dmg > 0) fx(e.x, e.y, '-' + dmg, 'd', 'p');
    else fx(e.x, e.y, armor > 0 ? '0🛡️' : '0', 'm');
    return dmg;
  }

  function cleanObs() {
    G.obs = G.obs.filter((o) => {
      if (o.hp <= 0) {
        G.log.push(OBS[o.t].n + ' destruída.');
        return false;
      }
      return true;
    });
  }

  function endCheck() {
    const deadOwners = new Set();
    G.foes = G.foes.filter((f) => {
      if (f.hp <= 0) {
        deadOwners.add(f.u);
        G.log.push(FOES[f.t].n + ' derrotado');
        return false;
      }
      return true;
    });
    if (deadOwners.size) {
      G.foes = G.foes.filter((f) => {
        if (f.owner && deadOwners.has(f.owner)) {
          fx(f.x, f.y, 'desmoronou', 'm');
          G.log.push(FOES[f.t].n + ' cai junto com o invocador.');
          return false;
        }
        return true;
      });
    }
    if (G.p.hp <= 0) G.over = 'lose';
    else if (!G.foes.length) G.over = 'win';
    return !!G.over;
  }

  // === Fábricas ===
  // Cria um inimigo (ou um elemental invocado, quando há `owner`) com o baralho já embaralhado.
  function makeFoe(t, x, y, { hpBonus = 0, owner = null } = {}) {
    const def = FOES[t];
    const hp = def.hp + hpBonus;
    const foe = {
      t, x, y, hp, maxHp: hp, armor: def.armor || 0, u: nextUid(),
      draw: sh((ENEMY_CARDS[t] || []).map((c) => ({ ...c, uid: nextUid() }))),
      disc: [], hand: [], en: ENEMY_ENERGY.start, maxEn: ENEMY_ENERGY.max, cooldowns: {}, st: {}
    };
    if (owner) foe.owner = owner;
    return foe;
  }

  function loadBiome(biome) {
    ctx.biome = biome;
    [FOES, ENEMY_CARDS].forEach((o) => Object.keys(o).forEach((k) => delete o[k]));
    Object.assign(FOES, RG.enemies.buildFoesMap(biome));
    Object.assign(ENEMY_CARDS, RG.enemies.buildEnemyCardsMap(biome));
  }

  function resetState(initial) {
    Object.keys(G).forEach((k) => delete G[k]);
    Object.assign(G, initial);
  }

  Object.assign(B, {
    N, FIRE_DMG, PLAYER_MAX_HP, PLAYER_ENERGY, ENEMY_ENERGY, MOVES, ATKS, OBS, ST,
    G, FOES, ENEMY_CARDS, ctx, nextUid, foeAvatar, PLAYER_SVG,
    ORTHO_DIRS, KING_DIRS, inb, dd, cheb, orthoNeighbors, kingNeighbors, isOrthoLine, area, sleep,
    card, sh, mk, expand, stTxt, spd, nm, obsAt, smokeAt, effDmg, effRange, blockerAt,
    fill, fillEnemy, spendEnemy, spend, fx, addSt, tick, hurt, cleanObs, endCheck,
    makeFoe, loadBiome, resetState
  });
  return B;
})();

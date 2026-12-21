window.RG = window.RG || {};

RG.data = (() => {
  const GRID_SIZE = 6;
  const FIRE_DMG = 2;
  const PLAYER_MAX_HP = 20;
  const AMBUSH_CHANCE = 0.35;

  // Energia: o jogador começa com metade do máximo e regenera por turno.
  // Inimigos regeneram pouco (1/turno) para que mover, atacar e esquivar custe escolhas.
  const PLAYER_ENERGY = { start: 6, max: 12, regen: 3 };
  const ENEMY_ENERGY = { start: 2, max: 4, regen: 1 };

  const MOVES = {
    andar: { n: 'Andar', r: 1, c: 0, v: 0, fixed: true, king: true },
    correr: { n: 'Correr', r: 2, c: 2, v: 3, block: 1 },
    pular: { n: 'Pular', r: 3, c: 3, v: 4, block: 1, jump: true, air: true },
    defender: { n: 'Defender', c: 2, block: 2, kind: 'barrier' },
    jato: { n: 'Jato', r: 4, c: 3, v: 6, block: 1, jump: true, air: true },
    rio_lava: { n: 'Rio de lava', r: 3, c: 2, v: 2, block: 1, trail: 1 },
    muralha: { n: 'Muralha', r: 2, c: 2, kind: 'barrier', rock: 1, rockHp: 5 },
    contra_ataque: { n: 'Contra-ataque', c: 2, block: 3, counter: true, kind: 'barrier' }
  };

  const ATKS = {
    soco: { n: 'Soco', r: 1, a: 0, d: 1, c: 2, v: 3 },
    empurrao: { n: 'Empurrão', r: 1, a: 0, d: 1, c: 2, v: 3, push: 1 },
    arremessar_pedra: { n: 'Arremessar pedra', r: 2, a: 0, d: 1, c: 2, v: 3, lob: true },
    labareda: { n: 'Labareda', r: 3, a: 0, d: 2, c: 2, v: 5, line: true, shape: 'T' },
    explosao: { n: 'Explosão', r: 3, a: 1, d: 3, c: 4, v: 2, lob: true },
    rocha: { n: 'Rocha', r: 3, a: 0, d: 4, c: 3, v: 2, lob: true },
    tremor: { n: 'Tremor', r: 1, a: 1, self: 1, d: 2, c: 3, v: 2, st: { atordoado: 1 } },
    jato_magma: { n: 'Jato de magma', r: 4, a: 0, d: 3, c: 3, v: 4, line: true, fire: 1 },
    erupcao: { n: 'Erupção', r: 3, a: 1, d: 4, c: 5, v: 2, fire: 1, lob: true },
    corte: { n: 'Corte', r: 1, a: 0, d: 3, c: 2, v: 5 },
    estilhacos: { n: 'Estilhaços', r: 2, a: 0, d: 1, c: 2, v: 5, line: true, shape: 'cone', st: { sangrando: 2 } }
  };

  const DEFAULT_DECK = {
    mv: { correr: 2, pular: 2, defender: 2 },
    at: { soco: 3, empurrao: 2, arremessar_pedra: 2 }
  };

  const BASIC_CARDS = {
    correr: { name: MOVES.correr.n, type: 'mv' },
    pular: { name: MOVES.pular.n, type: 'mv' },
    defender: { name: MOVES.defender.n, type: 'mv' },
    soco: { name: ATKS.soco.n, type: 'at' },
    empurrao: { name: ATKS.empurrao.n, type: 'at' },
    arremessar_pedra: { name: ATKS.arremessar_pedra.n, type: 'at' }
  };

  const RECIPES = {
    ff: [
      { id: 'labareda', name: ATKS.labareda.n, type: 'at', desc: 'Ataque rápido em linha (alc. 3): abre em T e atinge 3 casas no final.' },
      { id: 'explosao', name: ATKS.explosao.n, type: 'at', desc: 'Dano em área, alto custo e execução lenta.' },
      { id: 'jato', name: MOVES.jato.n, type: 'mv', desc: 'Movimento rápido que percorre uma grande distância.' }
    ],
    ee: [
      { id: 'rocha', name: ATKS.rocha.n, type: 'at', desc: 'Arremessa uma pedra: alto dano à distância, mas é lenta.' },
      { id: 'tremor', name: ATKS.tremor.n, type: 'at', desc: 'Atinge em cruz ao redor de um quadrado, inclusive o seu, e atordoa; alto custo e lenta.' },
      { id: 'muralha', name: MOVES.muralha.n, type: 'mv', desc: 'Ergue uma pedra de 5 de vida (alc. 2). Em reação, cria a pedra diante de você, na direção do golpe, e lança para longe o inimigo colado.' }
    ],
    fe: [
      { id: 'jato_magma', name: ATKS.jato_magma.n, type: 'at', desc: 'Ataque em linha reta que deixa o trajeto em chamas.' },
      { id: 'erupcao', name: ATKS.erupcao.n, type: 'at', desc: 'Explosão de alto dano em área, lenta e cara; deixa o terreno em chamas.' },
      { id: 'rio_lava', name: MOVES.rio_lava.n, type: 'mv', desc: 'Movimento lento que deixa o rastro em chamas.' }
    ],
    ef: [
      { id: 'corte', name: ATKS.corte.n, type: 'at', desc: 'Ataque próximo, rápido e de dano alto.' },
      { id: 'estilhacos', name: ATKS.estilhacos.n, type: 'at', desc: 'Funil à frente (1 casa e depois 3): atinge todos, causa 2 de sangramento e é bloqueado por obstáculos.' },
      { id: 'contra_ataque', name: MOVES.contra_ataque.n, type: 'mv', desc: 'Defesa de reação que devolve dano ao atacante.' }
    ]
  };

  const CARD_INFO = {};
  Object.values(RECIPES).flat().forEach((c) => {
    CARD_INFO[c.id] = c;
  });

  // Inimigos e baralhos são definidos em js/data/enemies.js (templates + biomas).
  const OBS = {
    pedra: { n: 'Basalto', e: '🪨', hp: 6 },
    estalagmite: { n: 'Estalagmite', e: '⛰️', hp: 4 }
  };

  const ST = {
    lento: { i: '🐌' },
    atordoado: { i: '💫' },
    sangrando: { i: '🩸' },
    envenenado: { i: '☠️' },
    cego: { i: '🙈' },
    fraco: { i: '🥀' }
  };

  function cardLabel(id) {
    return (BASIC_CARDS[id] || CARD_INFO[id]).name;
  }

  return {
    GRID_SIZE,
    FIRE_DMG,
    PLAYER_MAX_HP,
    AMBUSH_CHANCE,
    PLAYER_ENERGY,
    ENEMY_ENERGY,
    MOVES,
    ATKS,
    DEFAULT_DECK,
    BASIC_CARDS,
    RECIPES,
    CARD_INFO,
    OBS,
    ST,
    cardLabel
  };
})();

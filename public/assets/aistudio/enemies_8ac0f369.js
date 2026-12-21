window.RG = window.RG || {};

RG.enemies = (() => {
  // === Sprites SVG regionais (Bioma: Caldeira - basalto, obsidiana, brasas) ===
  const svgWrap = (label, inner) =>
    '<svg class="unit-svg" viewBox="0 0 64 64" aria-label="' + label + '">' + inner + '</svg>';

  const CALDEIRA_SVGS = {
    guardiao: svgWrap('Guardião de Basalto',
      '<rect x="16" y="20" width="32" height="32" rx="6" fill="#4a403d" stroke="#181210" stroke-width="3"/>'
      + '<path d="M22 20 Q32 8 42 20 Z" fill="#635550" stroke="#181210" stroke-width="3"/>'
      + '<rect x="26" y="23" width="12" height="4" rx="2" fill="#ff7a2b"/>'
      + '<path d="M10 24 L26 24 L26 48 Q18 56 10 48 Z" fill="#3a322f" stroke="#d97b38" stroke-width="2.5"/>'
      + '<line x1="18" y1="28" x2="18" y2="46" stroke="#ff914d" stroke-width="2.5"/>'
      + '<line x1="49" y1="14" x2="49" y2="48" stroke="#9aa0a6" stroke-width="4" stroke-linecap="round"/>'
    ),
    ladino: svgWrap('Ladino das Cinzas',
      '<path d="M18 52 L22 28 Q32 22 42 28 L46 52 Z" fill="#2d292a" stroke="#121010" stroke-width="3"/>'
      + '<path d="M20 28 Q32 10 44 28 Q32 22 20 28 Z" fill="#3f393b" stroke="#121010" stroke-width="2.5"/>'
      + '<circle cx="28" cy="24" r="2.2" fill="#70e07b"/>'
      + '<circle cx="36" cy="24" r="2.2" fill="#70e07b"/>'
      + '<path d="M15 36 L4 22 L10 38 Z" fill="#9de89a" stroke="#1f3b22" stroke-width="2"/>'
      + '<path d="M49 36 L60 22 L54 38 Z" fill="#9de89a" stroke="#1f3b22" stroke-width="2"/>'
    ),
    bomba: svgWrap('Morteiro de Basalto',
      '<circle cx="32" cy="36" r="18" fill="#3d3533" stroke="#171210" stroke-width="3"/>'
      + '<path d="M24 20 L40 20 L37 13 L27 13 Z" fill="#5e514d" stroke="#171210" stroke-width="2.5"/>'
      + '<path d="M32 13 Q38 6 44 9" fill="none" stroke="#c9a87c" stroke-width="2.5" stroke-linecap="round"/>'
      + '<circle cx="45" cy="9" r="3.5" fill="#ff7a2b"/>'
      + '<circle cx="26" cy="36" r="3" fill="#ff9f43"/>'
      + '<circle cx="38" cy="36" r="3" fill="#ff9f43"/>'
      + '<path d="M24 44 Q32 48 40 44" fill="none" stroke="#ff5e2b" stroke-width="2.5" stroke-linecap="round"/>'
    ),
    arqueiro: svgWrap('Atirador de Obsidiana',
      '<path d="M20 52 L23 28 Q32 23 41 28 L44 52 Z" fill="#332c36" stroke="#141016" stroke-width="3"/>'
      + '<circle cx="32" cy="21" r="9" fill="#4b3f4f" stroke="#141016" stroke-width="3"/>'
      + '<rect x="27" y="19" width="10" height="3.5" rx="1.5" fill="#c792ea"/>'
      + '<path d="M46 12 Q57 32 46 52" fill="none" stroke="#8a6b52" stroke-width="3.5" stroke-linecap="round"/>'
      + '<line x1="46" y1="12" x2="46" y2="52" stroke="#d8d2cb" stroke-width="1.5"/>'
      + '<line x1="36" y1="32" x2="56" y2="32" stroke="#1e1b22" stroke-width="2.5"/>'
      + '<polygon points="55,28 62,32 55,36" fill="#ff8c42"/>'
    ),
    curandeiro: svgWrap('Xamã da Rocha',
      '<path d="M18 54 L23 28 Q32 22 41 28 L46 54 Z" fill="#4b4737" stroke="#181611" stroke-width="3"/>'
      + '<circle cx="32" cy="21" r="9" fill="#6b624d" stroke="#181611" stroke-width="3"/>'
      + '<path d="M23 18 L18 8 L28 14 Z" fill="#b8a57a" stroke="#181611" stroke-width="2"/>'
      + '<path d="M41 18 L46 8 L36 14 Z" fill="#b8a57a" stroke="#181611" stroke-width="2"/>'
      + '<circle cx="29" cy="21" r="2" fill="#7cf0a6"/>'
      + '<circle cx="35" cy="21" r="2" fill="#7cf0a6"/>'
      + '<line x1="50" y1="14" x2="50" y2="54" stroke="#8a6c4c" stroke-width="3.5"/>'
      + '<circle cx="50" cy="13" r="5" fill="#4cc582" stroke="#e9ffe8" stroke-width="2"/>'
    ),
    invocador: svgWrap('Evocador da Caldeira',
      '<path d="M17 54 L23 26 Q32 19 41 26 L47 54 Z" fill="#3a2328" stroke="#140c0e" stroke-width="3"/>'
      + '<path d="M22 25 L32 8 L42 25 Z" fill="#59333a" stroke="#140c0e" stroke-width="3"/>'
      + '<circle cx="28" cy="22" r="2.2" fill="#ff9f43"/>'
      + '<circle cx="36" cy="22" r="2.2" fill="#ff9f43"/>'
      + '<circle cx="14" cy="22" r="5" fill="#ff6b2b" stroke="#ffd166" stroke-width="2"/>'
      + '<rect x="46" y="18" width="9" height="9" rx="2" fill="#7d6e63" stroke="#140c0e" stroke-width="2"/>'
    ),
    bruto: svgWrap('Colosso de Magma',
      '<path d="M10 54 L14 22 Q32 10 50 22 L54 54 Z" fill="#4b3e3a" stroke="#16100e" stroke-width="3.5"/>'
      + '<path d="M20 28 L32 24 L44 28" fill="none" stroke="#ff6b2b" stroke-width="3"/>'
      + '<path d="M22 40 L32 44 L42 40" fill="none" stroke="#ff8c42" stroke-width="2.5"/>'
      + '<circle cx="25" cy="21" r="3" fill="#ffd166"/>'
      + '<circle cx="39" cy="21" r="3" fill="#ffd166"/>'
      + '<rect x="6" y="34" width="12" height="16" rx="4" fill="#685852" stroke="#16100e" stroke-width="2.5"/>'
      + '<rect x="46" y="34" width="12" height="16" rx="4" fill="#685852" stroke="#16100e" stroke-width="2.5"/>'
    ),
    amaldicoador: svgWrap('Bruxo das Fendas',
      '<path d="M19 54 L23 26 Q32 21 41 26 L45 54 Z" fill="#2c2433" stroke="#110d14" stroke-width="3"/>'
      + '<path d="M20 26 Q32 8 44 26 Z" fill="#41344d" stroke="#110d14" stroke-width="3"/>'
      + '<circle cx="28" cy="22" r="2.2" fill="#e066ff"/>'
      + '<circle cx="36" cy="22" r="2.2" fill="#e066ff"/>'
      + '<path d="M48 16 L54 24 L48 32 L42 24 Z" fill="#ff7a2b" stroke="#ffd166" stroke-width="2"/>'
      + '<line x1="48" y1="32" x2="48" y2="54" stroke="#5e5266" stroke-width="3"/>'
    ),
    elem_terra: svgWrap('Elemental de Terra',
      '<path d="M16 50 L18 24 L32 14 L46 24 L48 50 Z" fill="#756455" stroke="#1c1612" stroke-width="3"/>'
      + '<rect x="24" y="26" width="5" height="4" fill="#f0bd78"/>'
      + '<rect x="35" y="26" width="5" height="4" fill="#f0bd78"/>'
      + '<path d="M22 38 L42 38" stroke="#3a2f26" stroke-width="3"/>'
    ),
    elem_fogo: svgWrap('Elemental de Fogo',
      '<path d="M32 8 Q48 24 44 42 Q40 54 32 54 Q24 54 20 42 Q16 24 32 8 Z" fill="#ff6b2b" stroke="#4a1808" stroke-width="3"/>'
      + '<path d="M32 20 Q40 30 37 44 Q32 48 27 44 Q24 30 32 20 Z" fill="#ffd166"/>'
      + '<circle cx="28" cy="34" r="2.2" fill="#3a1206"/>'
      + '<circle cx="36" cy="34" r="2.2" fill="#3a1206"/>'
    )
  };

  // === Templates base (reutilizáveis em futuras zonas/biomas) ===
  const ENEMY_TEMPLATES = {
    guardiao: {
      n: 'Guardião', e: '🛡️', hp: 6, m: 1, armor: 0, want: 1,
      desc: 'Linha de frente equilibrada com escudo e controle.'
    },
    ladino: {
      n: 'Ladino', e: '🗡️', hp: 4, m: 1, armor: 0, want: 1,
      desc: 'Rápido, usa veneno e bomba de fumaça para cegar e fugir.'
    },
    bombardeiro: {
      n: 'Bombardeiro', e: '💣', hp: 5, m: 1, armor: 0, want: 2,
      desc: 'Ataques em área por cima de obstáculos, mais lento.'
    },
    arqueiro: {
      n: 'Arqueiro', e: '🏹', hp: 4, m: 1, armor: 0, want: 3,
      desc: 'Rápido e preciso em linha reta.'
    },
    curandeiro: {
      n: 'Curandeiro', e: '🌿', hp: 4, m: 1, armor: 0, want: 3,
      desc: 'Cura aliados feridos e reforça defesas.'
    },
    invocador: {
      n: 'Invocador', e: '🔮', hp: 4, m: 1, armor: 0, want: 3,
      desc: 'Invoca até 2 elementais; eles caem se o invocador cair.'
    },
    bruto: {
      n: 'Bruto', e: '🪨', hp: 6, m: 1, armor: 1, want: 1,
      desc: 'Defesa inata (-1 por golpe) e ataques pesados e lentos.'
    },
    amaldicoador: {
      n: 'Amaldiçoador', e: '☠️', hp: 4, m: 1, armor: 0, want: 3,
      desc: 'Aplica estados negativos e altera o terreno.'
    },
    elem_terra: {
      n: 'Elemental de Terra', e: '🧱', hp: 4, m: 1, armor: 1, want: 1, isMinion: true
    },
    elem_fogo: {
      n: 'Elemental de Fogo', e: '🔥', hp: 3, m: 1, armor: 0, want: 1, isMinion: true
    }
  };

  // === Variações regionais por bioma ===
  // Na Caldeira: equilíbrio entre TERRA (basalto, obsidiana, tremor, fumaça de cinzas) e FOGO (magma, brasa).
  const BIOMES = {
    caldeira: {
      name: 'Caldeira',
      enemies: {
        guardiao: {
          n: 'Guardião de Basalto', e: '🛡️', svg: CALDEIRA_SVGS.guardiao, hp: 6, m: 1, armor: 0,
          cards: [
            { id: 'golpe_basalto', n: 'Golpe de basalto', type: 'attack', r: 1, a: 0, d: 3, v: 3, c: 1 },
            { id: 'estocada', n: 'Estocada de pedra', type: 'attack', r: 2, a: 0, d: 2, v: 3, c: 1 },
            { id: 'esmagar', n: 'Esmagar', type: 'attack', r: 1, a: 0, d: 4, v: 2, c: 2 },
            { id: 'golpe_sismico', n: 'Golpe sísmico', type: 'attack', r: 1, a: 0, d: 2, v: 3, c: 1, st: { lento: 2 } },
            { id: 'aparar', n: 'Aparar', type: 'guard', v: 3, block: 1, c: 1 },
            { id: 'escudada', n: 'Escudada de pedra', type: 'guard', v: 3, block: 2, c: 2 },
            { id: 'passo-lateral', n: 'Passo lateral', type: 'dodge', block: 1, v: 4, m: 1, c: 2 }
          ]
        },
        ladino: {
          n: 'Ladino das Cinzas', e: '🗡️', svg: CALDEIRA_SVGS.ladino, hp: 4, m: 1, armor: 0,
          cards: [
            { id: 'punhalada', n: 'Punhalada', type: 'attack', r: 1, a: 0, d: 2, v: 5, c: 1 },
            { id: 'golpe-rapido', n: 'Lâmina tóxica', type: 'attack', r: 1, a: 0, d: 1, v: 5, c: 1, st: { envenenado: 2 } },
            { id: 'investida', n: 'Investida', type: 'attack', r: 2, a: 0, d: 2, v: 4, c: 1 },
            { id: 'bomba-fumaca-atk', n: 'Bomba de fumaça', type: 'attack', r: 3, a: 1, d: 0, v: 4, c: 1, lob: true, smoke: 1, st: { cego: 1 } },
            { id: 'bomba-fumaca-evasiva', n: 'Bomba de fumaça', type: 'dodge', block: 1, v: 5, m: 2, c: 1, smoke: 1 },
            { id: 'esquiva-agil', n: 'Esquiva ágil', type: 'dodge', block: 1, v: 5, m: 2, c: 1 },
            { id: 'desvio', n: 'Desvio', type: 'guard', v: 4, block: 1, c: 1 }
          ]
        },
        bombardeiro: {
          n: 'Morteiro de Basalto', e: '💣', svg: CALDEIRA_SVGS.bomba, hp: 5, m: 1, armor: 0,
          cards: [
            { id: 'bomba-pedra', n: 'Bomba de pedra', type: 'attack', r: 3, a: 1, d: 3, v: 3, c: 1, lob: true },
            { id: 'carga-magma', n: 'Carga de magma', type: 'attack', r: 2, a: 1, d: 3, v: 2, c: 2, lob: true, fire: 1 },
            { id: 'estilhaco-rocha', n: 'Estilhaço de rocha', type: 'attack', r: 3, a: 0, d: 3, v: 3, c: 1 },
            { id: 'gas', n: 'Gás sulfuroso', type: 'attack', r: 3, a: 1, d: 1, v: 3, c: 2, st: { envenenado: 2 }, lob: true },
            { id: 'rolamento', n: 'Rolamento', type: 'dodge', block: 1, v: 3, m: 2, c: 1 },
            { id: 'proteger', n: 'Proteger', type: 'guard', v: 3, block: 1, c: 1 },
            { id: 'fumaca', n: 'Fumaça', type: 'dodge', block: 1, v: 4, m: 2, c: 2, smoke: 1 }
          ]
        },
        arqueiro: {
          n: 'Atirador de Obsidiana', e: '🏹', svg: CALDEIRA_SVGS.arqueiro, hp: 4, m: 1, armor: 0,
          cards: [
            { id: 'flecha', n: 'Flecha de obsidiana', type: 'attack', r: 4, a: 0, d: 3, v: 4, c: 1, line: true },
            { id: 'tiro-carregado', n: 'Tiro carregado', type: 'attack', r: 4, a: 0, d: 4, v: 4, c: 2, line: true },
            { id: 'disparo-movel', n: 'Disparo móvel', type: 'attack', r: 3, a: 0, d: 3, v: 4, c: 1, line: true },
            { id: 'salva', n: 'Chuva de pedras', type: 'attack', r: 3, a: 1, d: 2, v: 4, c: 2, lob: true },
            { id: 'farpada', n: 'Flecha farpada', type: 'attack', r: 4, a: 0, d: 2, v: 4, c: 1, line: true, st: { lento: 2 } },
            { id: 'recuo', n: 'Recuo', type: 'dodge', block: 1, v: 4, m: 2, c: 1 },
            { id: 'cobertura', n: 'Cobertura', type: 'guard', v: 4, block: 1, c: 1 }
          ]
        },
        curandeiro: {
          n: 'Xamã da Rocha', e: '🌿', svg: CALDEIRA_SVGS.curandeiro, hp: 4, m: 1, armor: 0,
          cards: [
            { id: 'cura-telurica', n: 'Cura telúrica', type: 'heal', r: 3, heal: 3, v: 4, c: 1 },
            { id: 'pele-pedra', n: 'Pele de pedra', type: 'buff', r: 3, buffArmor: 1, v: 4, c: 1 },
            { id: 'lanca-cascalho', n: 'Lança de cascalho', type: 'attack', r: 2, a: 0, d: 2, v: 3, c: 1 },
            { id: 'recuo-xama', n: 'Recuo', type: 'dodge', block: 1, v: 4, m: 2, c: 1 },
            { id: 'abrigo-pedra', n: 'Abrigo de pedra', type: 'guard', v: 3, block: 2, c: 1 }
          ]
        },
        invocador: {
          n: 'Evocador da Caldeira', e: '🔮', svg: CALDEIRA_SVGS.invocador, hp: 4, m: 1, armor: 0, minDepth: 3,
          cards: [
            { id: 'evocar-terra', n: 'Evocar elemental de terra', type: 'summon', summon: 'elem_terra', v: 3, c: 2 },
            { id: 'evocar-fogo', n: 'Evocar elemental de fogo', type: 'summon', summon: 'elem_fogo', v: 3, c: 2 },
            { id: 'pedrada', n: 'Pedrada', type: 'attack', r: 3, a: 0, d: 2, v: 3, c: 1, lob: true },
            { id: 'recuo-inv', n: 'Recuo', type: 'dodge', block: 1, v: 4, m: 2, c: 1 },
            { id: 'barreira-cinzas', n: 'Barreira de cinzas', type: 'guard', v: 3, block: 1, c: 1 }
          ]
        },
        bruto: {
          n: 'Colosso de Magma', e: '🪨', svg: CALDEIRA_SVGS.bruto, hp: 6, m: 1, armor: 1, minDepth: 3,
          cards: [
            { id: 'pancada-rocha', n: 'Pancada de rocha', type: 'attack', r: 1, a: 0, d: 4, v: 2, c: 2 },
            { id: 'tremor-sismico', n: 'Tremor sísmico', type: 'attack', r: 1, a: 1, d: 2, v: 2, c: 2, st: { atordoado: 1 } },
            { id: 'arremesso-pedra', n: 'Arremesso de pedra', type: 'attack', r: 2, a: 0, d: 3, v: 2, c: 1, lob: true },
            { id: 'fortificar', n: 'Fortificar', type: 'guard', v: 3, block: 2, c: 1 }
          ]
        },
        amaldicoador: {
          n: 'Bruxo das Fendas', e: '☠️', svg: CALDEIRA_SVGS.amaldicoador, hp: 4, m: 1, armor: 0,
          cards: [
            { id: 'maldicao-fraco', n: 'Maldição de fraqueza', type: 'attack', r: 3, a: 0, d: 1, v: 3, c: 1, lob: true, st: { fraco: 2 } },
            { id: 'nuvem-cinzas', n: 'Nuvem de cinzas', type: 'attack', r: 3, a: 1, d: 0, v: 3, c: 1, lob: true, smoke: 1, st: { cego: 1 } },
            { id: 'fenda-fogo', n: 'Fenda de fogo', type: 'attack', r: 3, a: 1, d: 1, v: 3, c: 2, lob: true, fire: 1 },
            { id: 'po-basalto', n: 'Pó de basalto', type: 'attack', r: 3, a: 0, d: 1, v: 3, c: 1, lob: true, st: { lento: 2 } },
            { id: 'recuo-bruxo', n: 'Recuo', type: 'dodge', block: 1, v: 4, m: 2, c: 1 }
          ]
        },
        elem_terra: {
          n: 'Elemental de Terra', e: '🧱', svg: CALDEIRA_SVGS.elem_terra, hp: 4, m: 1, armor: 1, isMinion: true,
          cards: [
            { id: 'soco-terra', n: 'Soco de rocha', type: 'attack', r: 1, a: 0, d: 2, v: 3, c: 1 },
            { id: 'endurecer', n: 'Endurecer', type: 'guard', v: 3, block: 1, c: 1 }
          ]
        },
        elem_fogo: {
          n: 'Elemental de Fogo', e: '🔥', svg: CALDEIRA_SVGS.elem_fogo, hp: 3, m: 1, armor: 0, isMinion: true,
          cards: [
            { id: 'toque-brasa', n: 'Toque de brasa', type: 'attack', r: 1, a: 0, d: 2, v: 4, c: 1, fire: 1 },
            { id: 'centelha', n: 'Centelha', type: 'dodge', block: 1, v: 4, m: 1, c: 1 }
          ]
        }
      }
    }
  };

  function getEnemyDef(key, biome = 'caldeira') {
    const base = ENEMY_TEMPLATES[key];
    const b = BIOMES[biome] || BIOMES.caldeira;
    const regional = b.enemies[key];
    if (!base && !regional) return null;
    return { ...(base || {}), ...(regional || {}) };
  }

  function buildFoesMap(biome = 'caldeira') {
    const b = BIOMES[biome] || BIOMES.caldeira;
    const out = {};
    Object.keys(b.enemies).forEach((k) => {
      out[k] = getEnemyDef(k, biome);
    });
    return out;
  }

  function buildEnemyCardsMap(biome = 'caldeira') {
    const b = BIOMES[biome] || BIOMES.caldeira;
    const out = {};
    Object.keys(b.enemies).forEach((k) => {
      out[k] = (b.enemies[k].cards || []).map((c) => ({ ...c }));
    });
    return out;
  }

  // Inimigos sorteáveis na profundidade dada. `minDepth` esconde os blindados (armadura 1 zera os
  // golpes de dano 1 do baralho inicial) até o jogador ter tido chance de conquistar cartas melhores.
  function getSpawnPool(biome = 'caldeira', depth = Infinity) {
    const b = BIOMES[biome] || BIOMES.caldeira;
    return Object.keys(b.enemies).filter((k) => {
      const def = getEnemyDef(k, biome);
      return !def.isMinion && (def.minDepth || 0) <= depth;
    });
  }

  return {
    ENEMY_TEMPLATES,
    BIOMES,
    getEnemyDef,
    buildFoesMap,
    buildEnemyCardsMap,
    getSpawnPool
  };
})();

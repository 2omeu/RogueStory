window.RG = window.RG || {};

RG.world = (() => {
  // === Dimensões do mapa grande (expandível por regiões) ===
  const WORLD_W = 3200;
  const WORLD_H = 2400;
  const TERRAIN_SCALE = 0.5; // pré-render 1600x1200 para 60fps no celular
  const FOG_SCALE = 0.1;     // névoa 320x240 com corte suave radial
  const FOG_RADIUS = 270;
  const CAM_ZOOM = 0.56;

  let canvas, ctx, W, H;
  let terrainCanvas, terrainCtx;
  let fogCanvas, fogCtx;
  let onEnterVulcao = () => {};
  let isActive = () => false;

  const cam = { x: 0, y: 0 };
  const player = { x: 860, y: 1580, r: 14, speed: 230, face: { x: 1, y: -0.2 } };
  const keys = {};
  let touch = { x: 0, y: 0 };
  let near = null;
  let worldTime = 0;
  let moveTarget = null;
  let stuckTime = 0;
  const smokePuffs = Array.from({ length: 14 }, (_, i) => ({
    age: (i / 14) * 5.2,
    life: 5.2 + seeded(i * 19) * 1.4,
    ox: (seeded(i * 7 + 2) - 0.5) * 140,
    drift: 18 + seeded(i * 11) * 16,
    sz: 24 + seeded(i * 13) * 26
  }));

  // === Definição modular de marcos, fronteiras e trilhas ===
  // Para expandir o mapa no futuro, basta adicionar entradas aqui.
  const WALL_X = 2660;
  const NORTH_LIMIT_Y = 290;
  const WEST_LIMIT_X = 150;

  const riverY = (x) => 1950 + Math.sin(x * 0.0022) * 58 + Math.cos(x * 0.005) * 20;
  const northY = (x) => NORTH_LIMIT_Y + Math.sin(x * 0.004) * 42 + Math.cos(x * 0.009) * 24;

  const POIS = {
    povoado: {
      id: 'povoado', label: 'Povoado do Oásis', x: 860, y: 1580, r: 105,
      prompt: 'Povoado do Oásis · ponto de partida', interactable: false
    },
    vulcao: {
      id: 'vulcao', label: 'Entrada da Caldeira', x: 1550, y: 1125, r: 78,
      prompt: 'E · Entrar na Caldeira', interactable: true
    },
    portao: {
      id: 'portao', label: 'Portão da Muralha', x: WALL_X - 42, y: 1210, r: 85,
      prompt: 'Portão trancado · exige chave', interactable: true
    },
    cais: {
      id: 'cais', label: 'Margem do Rio Largo', x: 1320, y: riverY(1320) - 36, r: 85,
      prompt: 'Rio Largo · travessia bloqueada', interactable: false
    }
  };

  const CRATER = { x: 1550, y: 970, rx: 145, ry: 68 };

  // Trilhas conectando os pontos (fácil adicionar novas rotas ao expandir)
  const ROADS = [
    // Trilha principal: Povoado → subida da montanha → Entrada da Caldeira
    [
      { x: 860, y: 1580 }, { x: 1020, y: 1520 }, { x: 1160, y: 1445 },
      { x: 1280, y: 1390 }, { x: 1380, y: 1300 }, { x: 1445, y: 1225 },
      { x: 1510, y: 1165 }, { x: 1550, y: 1125 }
    ],
    // Estrada leste pelo deserto até o Portão Trancado
    [
      { x: 1280, y: 1390 }, { x: 1540, y: 1455 }, { x: 1840, y: 1420 },
      { x: 2140, y: 1330 }, { x: 2420, y: 1245 }, { x: WALL_X - 28, y: 1210 }
    ],
    // Caminho sul até o Rio Largo
    [
      { x: 1020, y: 1520 }, { x: 1140, y: 1680 }, { x: 1255, y: 1815 },
      { x: 1320, y: riverY(1320) - 32 }
    ]
  ];

  // Rios de lava descendo da Caldeira (evitando a trilha de entrada)
  const LAVA_RIVERS = [
    [
      { x: 1665, y: 1015 }, { x: 1710, y: 1090 }, { x: 1690, y: 1175 },
      { x: 1765, y: 1250 }, { x: 1740, y: 1340 }
    ],
    [
      { x: 1435, y: 1005 }, { x: 1370, y: 1085 }, { x: 1345, y: 1170 }
    ]
  ];

  // Estado simples de áreas reveladas (para o minimapa e futura persistência)
  const explored = new Uint8Array(Math.ceil(WORLD_W / 80) * Math.ceil(WORLD_H / 80));
  const EX_COLS = Math.ceil(WORLD_W / 80);

  // Obstáculos decorativos/colisão determinísticos
  const obstacles = [];
  function distSeg(px, py, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / len2));
    return Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy));
  }

  function nearAnyRoad(x, y, pad = 62) {
    return ROADS.some((r) => r.slice(1).some((b, i) => distSeg(x, y, r[i], b) < pad));
  }

  function nearAnyLava(x, y, pad = 34) {
    return LAVA_RIVERS.some((r) => r.slice(1).some((b, i) => distSeg(x, y, r[i], b) < pad));
  }

  function isMountainZone(x, y) {
    const d = Math.hypot((x - 1550) * 0.85, (y - 1030) * 1.15);
    return d < 520;
  }

  function isFoothillZone(x, y) {
    const d = Math.hypot((x - 1550) * 0.78, (y - 1040) * 1.05);
    return d < 660;
  }

  function seeded(n) {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  }

  // Gera pedras, cactos, árvores secas e afloramentos rochosos
  for (let i = 0; i < 240; i++) {
    const x = WEST_LIMIT_X + 60 + seeded(i * 3 + 1) * (WALL_X - WEST_LIMIT_X - 140);
    const y = 340 + seeded(i * 3 + 2) * (1900 - 340);
    if (y > riverY(x) - 65) continue;
    if (y < northY(x) + 55) continue;
    if (Math.hypot(x - CRATER.x, y - CRATER.y) < 190) continue;
    if (Object.values(POIS).some((p) => Math.hypot(x - p.x, y - p.y) < 135)) continue;
    if (nearAnyRoad(x, y, 70) || nearAnyLava(x, y, 42)) continue;
    if (obstacles.some((o) => Math.hypot(o.x - x, o.y - y) < 58)) continue;

    const r = 13 + seeded(i * 3 + 3) * 15;
    let type = 'duneRock';
    if (isMountainZone(x, y)) type = i % 3 === 0 ? 'basalt' : 'rock';
    else if (isFoothillZone(x, y)) type = i % 2 === 0 ? 'rock' : 'scrub';
    else if (y > riverY(x) - 210) type = i % 3 === 0 ? 'palm' : 'scrub';
    else type = i % 4 === 0 ? 'cactus' : (i % 3 === 0 ? 'duneRock' : 'scrub');

    obstacles.push({ x, y, r, type, solid: type !== 'scrub' });
  }

  // Poeira/brasas ambientes sutis (renderizadas apenas na viewport)
  const particles = Array.from({ length: 28 }, (_, i) => ({
    x: seeded(i * 11 + 5) * WORLD_W,
    y: seeded(i * 11 + 9) * WORLD_H,
    s: 1.5 + seeded(i * 7) * 2.2,
    spd: 12 + seeded(i * 13) * 18,
    phase: seeded(i * 17) * Math.PI * 2
  }));

  function roundRect(targetCtx, x, y, w, h, r) {
    targetCtx.beginPath();
    targetCtx.roundRect(x, y, w, h, r);
    targetCtx.fill();
  }

  // === Pré-renderização do terreno estático ===
  function buildTerrain() {
    terrainCanvas = document.createElement('canvas');
    terrainCanvas.width = WORLD_W * TERRAIN_SCALE;
    terrainCanvas.height = WORLD_H * TERRAIN_SCALE;
    terrainCtx = terrainCanvas.getContext('2d');
    const c = terrainCtx;
    c.save();
    c.scale(TERRAIN_SCALE, TERRAIN_SCALE);

    // Base: Deserto dourado/ocre
    const desertGrad = c.createLinearGradient(0, 0, WORLD_W, WORLD_H);
    desertGrad.addColorStop(0, '#c89f69');
    desertGrad.addColorStop(0.5, '#d6b078');
    desertGrad.addColorStop(1, '#bd9058');
    c.fillStyle = desertGrad;
    c.fillRect(0, 0, WORLD_W, WORLD_H);

    // Dunas e ondulações de areia
    for (let i = 0; i < 110; i++) {
      const dx = seeded(i * 5 + 1) * WORLD_W;
      const dy = 260 + seeded(i * 5 + 2) * 1750;
      const w = 130 + seeded(i * 5 + 3) * 180;
      const h = 28 + seeded(i * 5 + 4) * 38;
      c.fillStyle = i % 2 ? 'rgba(244, 214, 162, 0.28)' : 'rgba(156, 114, 62, 0.22)';
      c.beginPath();
      c.ellipse(dx, dy, w, h, (seeded(i) - 0.5) * 0.4, 0, Math.PI * 2);
      c.fill();
    }

    // Faixa fértil perto do Rio Largo
    c.fillStyle = '#7e8f58';
    c.beginPath();
    c.moveTo(0, WORLD_H);
    for (let x = 0; x <= WORLD_W; x += 40) c.lineTo(x, riverY(x) - 105 + Math.sin(x * 0.008) * 18);
    c.lineTo(WORLD_W, WORLD_H);
    c.closePath();
    c.fill();

    // Base da região montanhosa central (Maciço da Caldeira)
    c.fillStyle = '#7d6b56';
    c.beginPath();
    c.ellipse(1550, 1040, 650, 505, -0.06, 0, Math.PI * 2);
    c.fill();

    // Platô rochoso intermediário
    c.fillStyle = '#5e5248';
    c.beginPath();
    c.ellipse(1550, 1015, 515, 385, -0.04, 0, Math.PI * 2);
    c.fill();

    // Cone vulcânico / encosta escura
    c.fillStyle = '#403834';
    c.beginPath();
    c.ellipse(1550, 995, 345, 245, -0.05, 0, Math.PI * 2);
    c.fill();

    // Anéis de rocha em degraus (relevo da montanha)
    c.strokeStyle = 'rgba(28, 22, 18, 0.45)';
    c.lineWidth = 8;
    for (const [rx, ry, offY] of [[610, 470, 36], [470, 345, 18], [315, 220, -2]]) {
      c.beginPath();
      c.ellipse(1550, 1005 + offY, rx, ry, -0.05, 0.25, Math.PI - 0.25);
      c.stroke();
    }

    // Trilhas rústicas de terra e pedra (sem cara de rodovia)
    ROADS.forEach((r, ri) => {
      for (let i = 0; i < r.length - 1; i++) {
        const a = r[i];
        const b = r[i + 1];
        const segLen = Math.hypot(b.x - a.x, b.y - a.y);
        const steps = Math.max(4, Math.ceil(segLen / 18));
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const bx = a.x + (b.x - a.x) * t;
          const by = a.y + (b.y - a.y) * t;
          const onMtn = isMountainZone(bx, by);
          const seed = ri * 1000 + i * 100 + s;
          const jx = (seeded(seed + 1) - 0.5) * 14;
          const jy = (seeded(seed + 2) - 0.5) * 14;
          const rx = (onMtn ? 22 : 25) + seeded(seed + 3) * 10;
          const ry = (onMtn ? 15 : 18) + seeded(seed + 4) * 8;

          // Borda batida escura
          c.fillStyle = onMtn ? 'rgba(66, 54, 44, 0.52)' : 'rgba(140, 102, 58, 0.38)';
          c.beginPath();
          c.ellipse(bx + jx, by + jy, rx + 5, ry + 4, seeded(seed) * Math.PI, 0, Math.PI * 2);
          c.fill();

          // Leito principal de terra / cascalho
          c.fillStyle = onMtn ? 'rgba(130, 111, 88, 0.72)' : 'rgba(196, 162, 109, 0.65)';
          c.beginPath();
          c.ellipse(bx + jx * 0.6, by + jy * 0.6, rx, ry, seeded(seed + 5) * Math.PI, 0, Math.PI * 2);
          c.fill();

          // Pedras / degraus rústicos na subida da Caldeira
          if (onMtn && s % 2 === 0) {
            c.fillStyle = 'rgba(84, 72, 62, 0.65)';
            c.beginPath();
            c.ellipse(bx + (seeded(seed + 7) - 0.5) * 20, by + (seeded(seed + 8) - 0.5) * 14, 7 + seeded(seed + 9) * 5, 4 + seeded(seed + 10) * 3, seeded(seed + 6), 0, Math.PI * 2);
            c.fill();
          } else if (!onMtn && s % 3 === 0) {
            c.fillStyle = 'rgba(128, 92, 52, 0.45)';
            c.beginPath();
            c.arc(bx + (seeded(seed + 11) - 0.5) * 34, by + (seeded(seed + 12) - 0.5) * 26, 2.5 + seeded(seed + 13) * 2, 0, Math.PI * 2);
            c.fill();
          }
        }
      }
    });

    // Cratera da Caldeira
    c.fillStyle = '#241f1c';
    c.beginPath();
    c.ellipse(CRATER.x, CRATER.y, CRATER.rx, CRATER.ry, -0.08, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#993e22';
    c.lineWidth = 14;
    c.beginPath();
    c.ellipse(CRATER.x, CRATER.y, CRATER.rx - 26, CRATER.ry - 16, -0.08, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = '#f2913d';
    c.lineWidth = 6;
    c.beginPath();
    c.ellipse(CRATER.x, CRATER.y, CRATER.rx - 44, CRATER.ry - 26, -0.08, 0, Math.PI * 2);
    c.stroke();

    // Povoado do Oásis
    c.fillStyle = '#5e7e49';
    c.beginPath();
    c.ellipse(POIS.povoado.x, POIS.povoado.y, 145, 95, 0, 0, Math.PI * 2);
    c.fill();
    // Poço d'água / pequeno oásis
    c.fillStyle = '#3b8da8';
    c.beginPath();
    c.ellipse(POIS.povoado.x - 10, POIS.povoado.y + 8, 34, 20, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#75b8cc';
    c.lineWidth = 3;
    c.stroke();
    for (const h of [
      { x: POIS.povoado.x - 80, y: POIS.povoado.y - 34 },
      { x: POIS.povoado.x + 12, y: POIS.povoado.y - 52 },
      { x: POIS.povoado.x + 76, y: POIS.povoado.y + 8 },
      { x: POIS.povoado.x - 62, y: POIS.povoado.y + 42 }
    ]) {
      c.fillStyle = '#8b6344';
      roundRect(c, h.x - 24, h.y - 16, 48, 34, 5);
      c.fillStyle = '#b97b4c';
      c.beginPath();
      c.moveTo(h.x - 30, h.y - 14);
      c.lineTo(h.x, h.y - 38);
      c.lineTo(h.x + 30, h.y - 14);
      c.closePath();
      c.fill();
      c.fillStyle = '#e6c58b';
      c.fillRect(h.x - 5, h.y + 3, 10, 15);
    }

    // Entrada da Caldeira
    c.fillStyle = '#1b1817';
    c.beginPath();
    c.ellipse(POIS.vulcao.x, POIS.vulcao.y, 50, 32, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#e07234';
    c.lineWidth = 6;
    c.stroke();

    // Cais / pier no Rio Largo
    const pyPier = riverY(POIS.cais.x);
    c.fillStyle = '#6f4e32';
    roundRect(c, POIS.cais.x - 28, pyPier - 45, 56, 72, 4);
    c.strokeStyle = '#432d1c';
    c.lineWidth = 3;
    for (let y = pyPier - 36; y < pyPier + 22; y += 12) {
      c.beginPath();
      c.moveTo(POIS.cais.x - 28, y);
      c.lineTo(POIS.cais.x + 28, y);
      c.stroke();
    }

    // Limite oeste: falésias do deserto
    c.fillStyle = '#6d543c';
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(WEST_LIMIT_X, 0);
    for (let y = 0; y <= WORLD_H; y += 60) c.lineTo(WEST_LIMIT_X - 18 + Math.sin(y * 0.015) * 28, y);
    c.lineTo(0, WORLD_H);
    c.closePath();
    c.fill();

    // Cadeia de montanhas no limite norte
    c.fillStyle = '#433d3a';
    c.fillRect(0, 0, WORLD_W, NORTH_LIMIT_Y + 40);
    for (let x = -40; x < WORLD_W + 120; x += 110) {
      const peakH = 110 + seeded(x) * 140;
      const base = northY(x) + 38;
      // Sombra
      c.fillStyle = '#312c29';
      c.beginPath();
      c.moveTo(x - 115, base);
      c.lineTo(x, base - peakH);
      c.lineTo(x + 115, base);
      c.closePath();
      c.fill();
      // Face iluminada
      c.fillStyle = '#5c534d';
      c.beginPath();
      c.moveTo(x - 115, base);
      c.lineTo(x, base - peakH);
      c.lineTo(x + 12, base);
      c.closePath();
      c.fill();
      // Topo claro / neve ou cinza
      c.fillStyle = '#b9b2aa';
      c.beginPath();
      c.moveTo(x - 32, base - peakH * 0.72);
      c.lineTo(x, base - peakH);
      c.lineTo(x + 28, base - peakH * 0.74);
      c.lineTo(x + 4, base - peakH * 0.65);
      c.closePath();
      c.fill();
    }

    // Muralha Leste + torres + Portão Trancado
    c.fillStyle = '#56504b';
    c.fillRect(WALL_X, 0, WORLD_W - WALL_X, WORLD_H);
    c.fillStyle = '#7c746c';
    c.fillRect(WALL_X - 10, 0, 38, WORLD_H);
    // Ameias
    c.fillStyle = '#403b37';
    for (let y = 20; y < WORLD_H; y += 52) {
      c.fillRect(WALL_X - 16, y, 16, 26);
    }
    // Torres
    for (const ty of [620, 1020, 1400, 1780]) {
      c.fillStyle = '#49433f';
      roundRect(c, WALL_X - 36, ty - 42, 76, 84, 8);
      c.fillStyle = '#6d655d';
      roundRect(c, WALL_X - 28, ty - 34, 60, 68, 6);
    }
    // Portão trancado
    const gateY = POIS.portao.y;
    c.fillStyle = '#26201c';
    roundRect(c, WALL_X - 22, gateY - 58, 48, 116, 6);
    c.strokeStyle = '#9aa1a8';
    c.lineWidth = 5;
    for (let gy = gateY - 46; gy <= gateY + 46; gy += 16) {
      c.beginPath();
      c.moveTo(WALL_X - 18, gy);
      c.lineTo(WALL_X + 22, gy);
      c.stroke();
    }
    // Cadeado dourado no portão
    c.fillStyle = '#e0a93e';
    roundRect(c, WALL_X - 10, gateY - 12, 22, 22, 4);
    c.strokeStyle = '#e0a93e';
    c.lineWidth = 4;
    c.beginPath();
    c.arc(WALL_X + 1, gateY - 12, 8, Math.PI, Math.PI * 2);
    c.stroke();

    // Obstáculos desenhados no terreno estático
    for (const o of obstacles) drawStaticObstacle(c, o);

    // Rótulos fixos removidos: agora aparecem apenas quando o jogador se aproxima
    c.restore();
  }

  function drawStaticObstacle(c, o) {
    c.fillStyle = 'rgba(20, 16, 12, 0.25)';
    c.beginPath();
    c.ellipse(o.x + 2, o.y + o.r * 0.5, o.r * 0.95, o.r * 0.45, 0, 0, Math.PI * 2);
    c.fill();

    if (o.type === 'rock' || o.type === 'basalt' || o.type === 'duneRock') {
      c.fillStyle = o.type === 'basalt' ? '#3f3835' : (o.type === 'duneRock' ? '#9e7e56' : '#736a5f');
      c.beginPath();
      c.moveTo(o.x - o.r, o.y + o.r * 0.35);
      c.lineTo(o.x - o.r * 0.5, o.y - o.r * 0.72);
      c.lineTo(o.x + o.r * 0.4, o.y - o.r * 0.9);
      c.lineTo(o.x + o.r, o.y + o.r * 0.4);
      c.closePath();
      c.fill();
      c.fillStyle = o.type === 'basalt' ? '#5c504b' : (o.type === 'duneRock' ? '#c2a072' : '#948a7c');
      c.beginPath();
      c.moveTo(o.x - o.r * 0.4, o.y - o.r * 0.5);
      c.lineTo(o.x + o.r * 0.35, o.y - o.r * 0.78);
      c.lineTo(o.x + o.r * 0.65, o.y);
      c.closePath();
      c.fill();
    } else if (o.type === 'cactus') {
      c.strokeStyle = '#3f6e44';
      c.lineWidth = 8;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(o.x, o.y + 8);
      c.lineTo(o.x, o.y - 20);
      c.moveTo(o.x, o.y - 4);
      c.lineTo(o.x - 10, o.y - 6);
      c.lineTo(o.x - 10, o.y - 16);
      c.moveTo(o.x, o.y - 8);
      c.lineTo(o.x + 10, o.y - 10);
      c.lineTo(o.x + 10, o.y - 19);
      c.stroke();
    } else if (o.type === 'palm') {
      c.fillStyle = '#4f7f48';
      c.beginPath();
      c.arc(o.x, o.y - 4, o.r * 0.95, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#6ca156';
      c.beginPath();
      c.arc(o.x - 3, o.y - 7, o.r * 0.58, 0, Math.PI * 2);
      c.fill();
    } else {
      c.fillStyle = '#7b7346';
      c.beginPath();
      c.ellipse(o.x, o.y, o.r * 0.7, o.r * 0.45, 0.2, 0, Math.PI * 2);
      c.fill();
    }
  }

  // === Névoa de batalha (Fog of War) ===
  function buildFog() {
    fogCanvas = document.createElement('canvas');
    fogCanvas.width = Math.round(WORLD_W * FOG_SCALE);
    fogCanvas.height = Math.round(WORLD_H * FOG_SCALE);
    fogCtx = fogCanvas.getContext('2d');
    fogCtx.fillStyle = 'rgba(13, 15, 18, 0.95)';
    fogCtx.fillRect(0, 0, fogCanvas.width, fogCanvas.height);
    // Revela o ponto inicial
    revealFog(player.x, player.y, FOG_RADIUS + 40);
  }

  function revealFog(wx, wy, radius = FOG_RADIUS) {
    const fx = wx * FOG_SCALE;
    const fy = wy * FOG_SCALE;
    const fr = radius * FOG_SCALE;
    fogCtx.save();
    fogCtx.globalCompositeOperation = 'destination-out';
    const g = fogCtx.createRadialGradient(fx, fy, fr * 0.35, fx, fy, fr);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.75, 'rgba(0,0,0,0.85)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    fogCtx.fillStyle = g;
    fogCtx.beginPath();
    fogCtx.arc(fx, fy, fr, 0, Math.PI * 2);
    fogCtx.fill();
    fogCtx.restore();

    const rCells = Math.ceil(radius / 80);
    const cx = Math.floor(wx / 80);
    const cy = Math.floor(wy / 80);
    const rows = Math.ceil(WORLD_H / 80);
    for (let dy = -rCells; dy <= rCells; dy++) {
      for (let dx = -rCells; dx <= rCells; dx++) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx >= 0 && ny >= 0 && nx < EX_COLS && ny < rows) {
          if (Math.hypot(dx * 80, dy * 80) <= radius) explored[ny * EX_COLS + nx] = 1;
        }
      }
    }
  }

  function blocked(x, y) {
    if (x < WEST_LIMIT_X + player.r || x > WALL_X - 24 - player.r) return true;
    if (y < northY(x) + 34 + player.r || y > riverY(x) - 10 - player.r) return true;
    const inCrater = ((x - CRATER.x) / (CRATER.rx + player.r - 12)) ** 2 + ((y - CRATER.y) / (CRATER.ry + player.r - 8)) ** 2 < 1;
    if (inCrater) return true;
    // Não deixa subir a encosta da Caldeira fora da trilha ou da clareira de entrada
    if (isMountainZone(x, y)) {
      const atEntrance = Math.hypot(x - POIS.vulcao.x, y - POIS.vulcao.y) < 82;
      if (!atEntrance && !nearAnyRoad(x, y, 40)) return true;
    }
    if (nearAnyLava(x, y, 10 + player.r)) return true;
    return obstacles.some((o) => o.solid && Math.hypot(x - o.x, y - o.y) < o.r * 0.8 + player.r);
  }

  function drawAnimatedRiverAndLava() {
    // Rio Largo na parte sul
    ctx.fillStyle = '#255c78';
    ctx.beginPath();
    ctx.moveTo(0, WORLD_H);
    for (let x = 0; x <= WORLD_W; x += 36) ctx.lineTo(x, riverY(x));
    ctx.lineTo(WORLD_W, WORLD_H);
    ctx.closePath();
    ctx.fill();

    // Margem rasa
    ctx.strokeStyle = '#4f9cb5';
    ctx.lineWidth = 24;
    ctx.beginPath();
    for (let x = 0; x <= WORLD_W; x += 36) {
      if (x === 0) ctx.moveTo(x, riverY(x) + 8);
      else ctx.lineTo(x, riverY(x) + 8);
    }
    ctx.stroke();

    // Ondas animadas
    ctx.strokeStyle = 'rgba(205, 240, 255, 0.35)';
    ctx.lineWidth = 3;
    const startX = Math.max(0, Math.floor(cam.x / 120) * 120 - 120);
    const endX = Math.min(WORLD_W, cam.x + W / CAM_ZOOM + 120);
    for (let x = startX; x < endX; x += 120) {
      const off = (worldTime * 48) % 120;
      const wx = x + off;
      const wy = riverY(wx) + 60 + Math.sin(wx * 0.015) * 18;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.lineTo(wx + 38, wy);
      ctx.stroke();
    }

    // Rios de lava pulsantes
    const pulse = 0.85 + Math.sin(worldTime * 3.5) * 0.15;
    for (const r of LAVA_RIVERS) {
      ctx.strokeStyle = '#9e3819';
      ctx.lineWidth = 18;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(r[0].x, r[0].y);
      for (let i = 1; i < r.length; i++) ctx.lineTo(r[i].x, r[i].y);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 166, 64, ' + pulse.toFixed(2) + ')';
      ctx.lineWidth = 7;
      ctx.stroke();
    }
  }

  function drawPlayer() {
    const px = player.x;
    const py = player.y;
    const moving = !!moveTarget || keys.arrowright || keys.arrowleft || keys.arrowup || keys.arrowdown || keys.w || keys.a || keys.s || keys.d || Math.hypot(touch.x, touch.y) > 0;
    const bob = moving ? Math.sin(worldTime * 13) * 2.2 : 0;
    const flip = player.face.x < -0.15 ? -1 : 1;

    ctx.save();
    // Sombra no chão
    ctx.fillStyle = 'rgba(18, 14, 10, 0.38)';
    ctx.beginPath();
    ctx.ellipse(px, py + 13, 12, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(px, py + bob);
    ctx.scale(flip, 1);

    // Fita de cabelo esvoaçante (estilo xianxia)
    const flutter = Math.sin(worldTime * 7) * 3;
    ctx.strokeStyle = '#a04934';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, -13);
    ctx.quadraticCurveTo(-14, -16 + flutter, -21, -10 + flutter * 1.2);
    ctx.stroke();

    // Túnica de cultivador (branco + azul marcial)
    ctx.fillStyle = '#efe2d2';
    ctx.strokeStyle = '#18222b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-8, -4);
    ctx.lineTo(-11, 11);
    ctx.lineTo(11, 11);
    ctx.lineTo(8, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sobre-túnica azul
    ctx.fillStyle = '#a04934';
    ctx.beginPath();
    ctx.moveTo(-6, -3);
    ctx.lineTo(-9, 10);
    ctx.lineTo(9, 10);
    ctx.lineTo(6, -3);
    ctx.lineTo(0, 3);
    ctx.closePath();
    ctx.fill();

    // Faixa dourada na cintura
    ctx.fillStyle = '#5e3824';
    ctx.fillRect(-8, 3, 16, 3);

    // Cabeça
    ctx.fillStyle = '#f0cfb0';
    ctx.beginPath();
    ctx.arc(0, -9, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Cabelo espetado escuro + coque xianxia
    ctx.fillStyle = '#231c1a';
    ctx.beginPath();
    ctx.moveTo(-8, -10);
    ctx.lineTo(-6, -18);
    ctx.lineTo(-1, -15);
    ctx.lineTo(3, -19);
    ctx.lineTo(8, -10);
    ctx.quadraticCurveTo(0, -13, -8, -10);
    ctx.closePath();
    ctx.fill();
    // Olhinho expressivo
    ctx.fillStyle = '#18222b';
    ctx.fillRect(2, -10, 2.2, 2.6);

    ctx.restore();
  }

  function drawCaldeiraSmoke() {
    for (const sf of smokePuffs) {
      const t = sf.age / sf.life;
      const sx = CRATER.x + sf.ox + Math.sin(sf.age * 1.4) * 18 + t * sf.drift * 2;
      const sy = CRATER.y - 12 - t * 155;
      const r = sf.sz * (0.75 + t * 1.35);
      const alpha = (1 - t) * 0.44 * Math.min(1, t * 4);
      ctx.fillStyle = 'rgba(72, 66, 64, ' + alpha.toFixed(3) + ')';
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function isExploredAt(wx, wy) {
    const cx = Math.floor(wx / 80);
    const cy = Math.floor(wy / 80);
    const rows = Math.ceil(WORLD_H / 80);
    if (cx < 0 || cy < 0 || cx >= EX_COLS || cy >= rows) return false;
    return explored[cy * EX_COLS + cx] === 1;
  }

  function drawPoiMarkers() {
    const styles = {
      povoado: { color: '#f2e2b3', icon: '⌂' },
      vulcao: { color: '#ff8a3d', icon: '▲' },
      portao: { color: '#e6c26e', icon: '⛨' },
      cais: { color: '#6ec4e0', icon: '≈' }
    };
    const pulse = 1 + Math.sin(worldTime * 4) * 0.1;

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const p of Object.values(POIS)) {
      const st = styles[p.id] || { color: '#fff', icon: '•' };
      const dist = Math.hypot(player.x - p.x, player.y - p.y);
      const markerY = p.y - 36 + Math.sin(worldTime * 3 + p.x * 0.01) * 3;

      // Marcador discreto no mapa
      ctx.save();
      ctx.translate(p.x, markerY);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = 'rgba(18, 16, 14, 0.82)';
      ctx.strokeStyle = st.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = st.color;
      ctx.font = 'bold 20px system-ui';
      ctx.fillText(st.icon, 0, 1);
      ctx.restore();

      // Nome aparece apenas ao se aproximar
      if (dist < 250) {
        const alpha = Math.max(0, Math.min(1, (250 - dist) / 70));
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = 'bold 20px system-ui';
        const tw = ctx.measureText(p.label).width;
        ctx.fillStyle = 'rgba(16, 14, 12, 0.84)';
        roundRect(ctx, p.x - tw / 2 - 12, markerY - 46, tw + 24, 30, 8);
        ctx.strokeStyle = st.color;
        ctx.lineWidth = 1.8;
        ctx.strokeRect(p.x - tw / 2 - 12, markerY - 46, tw + 24, 30);
        ctx.fillStyle = '#f8f0dc';
        ctx.fillText(p.label, p.x, markerY - 31);
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function drawMinimap() {
    const mw = 104;
    const mh = Math.round(mw * (WORLD_H / WORLD_W));
    const mx = W - mw - 14;
    const my = 14;
    const sx = mw / WORLD_W;
    const sy = mh / WORLD_H;

    ctx.save();
    ctx.fillStyle = 'rgba(16, 18, 22, 0.84)';
    roundRect(ctx, mx - 3, my - 3, mw + 6, mh + 6, 7);
    ctx.strokeStyle = '#6f6457';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(mx - 3, my - 3, mw + 6, mh + 6);

    // Mostra apenas o terreno já revelado
    ctx.drawImage(terrainCanvas, mx, my, mw, mh);
    ctx.drawImage(fogCanvas, mx, my, mw, mh);

    // Marcações dos POIs já descobertos
    const pinColors = { povoado: '#f2e2b3', vulcao: '#ff7e36', portao: '#e6c26e', cais: '#6ec4e0' };
    for (const p of Object.values(POIS)) {
      if (!isExploredAt(p.x, p.y)) continue;
      ctx.fillStyle = pinColors[p.id] || '#fff';
      ctx.beginPath();
      ctx.arc(mx + p.x * sx, my + p.y * sy, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ponto do jogador
    ctx.fillStyle = '#ffe066';
    ctx.beginPath();
    ctx.arc(mx + player.x * sx, my + player.y * sy, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    const viewW = W / CAM_ZOOM;
    const viewH = H / CAM_ZOOM;
    ctx.save();
    ctx.scale(CAM_ZOOM, CAM_ZOOM);
    ctx.translate(-cam.x, -cam.y);

    // Desenha recorte visível do terreno pré-renderizado
    ctx.drawImage(terrainCanvas, 0, 0, WORLD_W, WORLD_H);
    drawAnimatedRiverAndLava();

    // Poeira / brasas ambientes
    ctx.fillStyle = 'rgba(255, 228, 175, 0.45)';
    for (const pt of particles) {
      const px = (pt.x + worldTime * pt.spd) % WORLD_W;
      const py = pt.y + Math.sin(worldTime + pt.phase) * 14;
      if (px < cam.x - 10 || px > cam.x + viewW + 10 || py < cam.y - 10 || py > cam.y + viewH + 10) continue;
      ctx.beginPath();
      ctx.arc(px, py, pt.s, 0, Math.PI * 2);
      ctx.fill();
    }

    if (moveTarget) {
      const pulse = 0.55 + Math.sin(worldTime * 8) * 0.25;
      ctx.strokeStyle = 'rgba(245, 224, 155, ' + pulse.toFixed(2) + ')';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(moveTarget.x, moveTarget.y, 12 + Math.sin(worldTime * 6) * 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    drawPlayer();
    drawCaldeiraSmoke();
    drawPoiMarkers();

    // Névoa de batalha
    ctx.drawImage(fogCanvas, 0, 0, WORLD_W, WORLD_H);

    ctx.restore();

    // HUD: Bússola + Minimapa
    ctx.fillStyle = 'rgba(18, 22, 20, 0.78)';
    roundRect(ctx, 16, 16, 92, 36, 8);
    ctx.fillStyle = '#f0ead8';
    ctx.font = 'bold 12px system-ui';
    ctx.fillText('N ↑  Caldeira', 26, 38);

    drawMinimap();
  }

  function update(dt) {
    worldTime += dt;
    for (const sf of smokePuffs) {
      sf.age += dt;
      if (sf.age >= sf.life) sf.age -= sf.life;
    }

    let dx = (keys.arrowright || keys.d ? 1 : 0) - (keys.arrowleft || keys.a ? 1 : 0) + touch.x;
    let dy = (keys.arrowdown || keys.s ? 1 : 0) - (keys.arrowup || keys.w ? 1 : 0) + touch.y;
    const keyM = Math.hypot(dx, dy);
    if (keyM > 0) {
      moveTarget = null;
      stuckTime = 0;
    } else if (moveTarget) {
      const tx = moveTarget.x - player.x;
      const ty = moveTarget.y - player.y;
      const dist = Math.hypot(tx, ty);
      if (dist < 10) {
        moveTarget = null;
        stuckTime = 0;
      } else {
        dx = tx / dist;
        dy = ty / dist;
      }
    }

    const m = Math.hypot(dx, dy);
    if (m) {
      dx /= m; dy /= m;
      player.face = { x: dx, y: dy };
      const ox = player.x;
      const oy = player.y;
      const nx = player.x + dx * player.speed * dt;
      const ny = player.y + dy * player.speed * dt;
      if (!blocked(nx, player.y)) player.x = nx;
      if (!blocked(player.x, ny)) player.y = ny;
      if (moveTarget) {
        if (Math.hypot(player.x - ox, player.y - oy) < 0.25) {
          stuckTime += dt;
          if (stuckTime > 0.3) { moveTarget = null; stuckTime = 0; }
        } else {
          stuckTime = 0;
        }
      }
      revealFog(player.x, player.y);
    }

    // Câmera suave travada nos limites do mapa
    const viewW = W / CAM_ZOOM;
    const viewH = H / CAM_ZOOM;
    const targetX = Math.max(0, Math.min(WORLD_W - viewW, player.x - viewW / 2));
    const targetY = Math.max(0, Math.min(WORLD_H - viewH, player.y - viewH / 2));
    cam.x += (targetX - cam.x) * Math.min(1, dt * 8);
    cam.y += (targetY - cam.y) * Math.min(1, dt * 8);

    near = null;
    for (const p of Object.values(POIS)) {
      if (Math.hypot(player.x - p.x, player.y - p.y) < p.r) {
        near = p.id;
        break;
      }
    }

    const promptEl = document.getElementById('prompt');
    const ib = document.getElementById('interact');
    if (near) {
      const info = POIS[near];
      promptEl.style.display = 'block';
      promptEl.textContent = info.prompt;
      ib.classList.toggle('ready', !!info.interactable);
    } else {
      promptEl.style.display = 'none';
      ib.classList.remove('ready');
    }

    let locName = 'Deserto ao redor';
    if (near) locName = POIS[near].label;
    else if (isMountainZone(player.x, player.y)) locName = 'Encostas da Caldeira';
    else if (player.y > riverY(player.x) - 130) locName = 'Margem do Rio Largo';
    else if (player.x > WALL_X - 180) locName = 'Muralha Leste';
    document.getElementById('location').textContent = locName;
  }

  function interact() {
    if (!isActive()) return;
    if (near === 'vulcao') {
      onEnterVulcao();
    } else if (near === 'portao') {
      const promptEl = document.getElementById('prompt');
      promptEl.style.display = 'block';
      promptEl.textContent = '🔒 Este portão está trancado. Talvez haja uma chave na Caldeira...';
    }
  }

  function resetPlayerNearEntrance() {
    player.x = POIS.vulcao.x - 10;
    player.y = POIS.vulcao.y + 62;
    revealFog(player.x, player.y);
    const vw0 = W / CAM_ZOOM;
    const vh0 = H / CAM_ZOOM;
    cam.x = Math.max(0, Math.min(WORLD_W - vw0, player.x - vw0 / 2));
    cam.y = Math.max(0, Math.min(WORLD_H - vh0, player.y - vh0 / 2));
  }

  function init(opts) {
    onEnterVulcao = opts.onEnterVulcao;
    isActive = opts.isActive;
    canvas = document.getElementById('world');
    ctx = canvas.getContext('2d');
    const resizeCanvas = () => {
      const rect = canvas.getBoundingClientRect();
      W = Math.max(320, Math.round(rect.width || window.innerWidth));
      H = Math.max(320, Math.round(rect.height || window.innerHeight - 130));
      canvas.width = W;
      canvas.height = H;
      const vwr = W / CAM_ZOOM;
      const vhr = H / CAM_ZOOM;
      cam.x = Math.max(0, Math.min(WORLD_W - vwr, player.x - vwr / 2));
      cam.y = Math.max(0, Math.min(WORLD_H - vhr, player.y - vhr / 2));
    };
    buildTerrain();
    buildFog();
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      keys[k] = true;
      if (k === 'e' || k === 'enter') interact();
    });
    window.addEventListener('keyup', (e) => {
      keys[e.key.toLowerCase()] = false;
    });


    canvas.addEventListener('pointerdown', (e) => {
      if (!isActive()) return;
      const rect = canvas.getBoundingClientRect();
      const sx = (W / CAM_ZOOM) / rect.width;
      const sy = (H / CAM_ZOOM) / rect.height;
      const wx = cam.x + (e.clientX - rect.left) * sx;
      const wy = cam.y + (e.clientY - rect.top) * sy;
      moveTarget = { x: Math.max(WEST_LIMIT_X, Math.min(WALL_X - 28, wx)), y: Math.max(NORTH_LIMIT_Y, Math.min(WORLD_H - 120, wy)) };
      stuckTime = 0;
    });

    const ib = document.getElementById('interact');
    ib.onclick = interact;
    ['contextmenu', 'selectstart'].forEach((ev) => ib.addEventListener(ev, (e) => e.preventDefault()));
  }

  return { init, update, draw, interact, resetPlayerNearEntrance };
})();

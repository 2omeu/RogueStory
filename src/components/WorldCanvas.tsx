import { useCallback, useEffect, useRef, useState } from 'react';
import { Compass, Droplets, Flame, Footprints, KeyRound, Lock, Mountain, Sparkles, Wind } from 'lucide-react';
import { sound } from '../game/audio';
import { ELEMENT_META } from '../game/data/cards';
import { gradeLabel } from '../game/data/progression';
import type { EssenceElement, QuadrantId, WorldRunState } from '../game/types';
import {
  BIRTH_TREES,
  canUnlockCrossing,
  CONTINENT_SITES,
  CROSSINGS,
  EAST_WALL_DIVIDER_Y,
  EAST_WALL_X,
  getBirthTree,
  isInMountainInner,
  isInMountainRingWall,
  isInSwBayWater,
  MT_CX,
  MT_CY,
  MT_INNER_RX,
  MT_INNER_RY,
  MT_RING_RX,
  MT_RING_RY,
  NORTH_PEAK_Y,
  QUADRANT_META,
  SOUTH_COAST_Y,
  SPINE_HALF_W,
  SPINE_X,
  WEST_CLIFF_X,
  westRiverY,
  WORLD_H,
  WORLD_W,
} from '../game/world/continent';

interface WorldCanvasProps {
  active: boolean;
  resetKey: number;
  runSeed: number;
  worldRun: WorldRunState;
  exitReturnCoords: { x: number; y: number } | null;
  hp: number;
  maxHp: number;
  coreLabel: string;
  frameText: string;
  onEnterSite: (siteId: string) => void;
  onUnlockCrossing: (crossingId: string) => void;
}

const TERRAIN_SCALE = 0.35;
const FOG_SCALE = 0.07;
const FOG_RADIUS = 330;
const CAM_ZOOM = 0.56;
const EX_CELL = 100;
const EX_COLS = Math.ceil(WORLD_W / EX_CELL);
const EX_ROWS = Math.ceil(WORLD_H / EX_CELL);

const CALDERA_CRATER = { x: 1460, y: 660, rx: 112, ry: 46 };

const LAVA_STREAMS = [
  [
    { x: 1550, y: 688 },
    { x: 1615, y: 765 },
    { x: 1640, y: 860 },
    { x: 1595, y: 950 },
  ],
  [
    { x: 1360, y: 685 },
    { x: 1300, y: 775 },
    { x: 1270, y: 870 },
  ],
];

const GEOTHERMAL_POOLS = [
  { x: 3440, y: 2620, rx: 100, ry: 56 },
  { x: 4080, y: 3180, rx: 115, ry: 62 },
  { x: 4840, y: 2680, rx: 90, ry: 50 },
];

const KEY_ORDER: EssenceElement[] = ['fire', 'wind', 'water', 'earth'];

function seeded(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function distSeg(px: number, py: number, a: { x: number; y: number }, b: { x: number; y: number }) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / len2));
  return Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy));
}

function nearLava(x: number, y: number, pad = 34) {
  return LAVA_STREAMS.some((r) => r.slice(1).some((b, i) => distSeg(x, y, r[i], b) < pad));
}

function quadrantAt(x: number, y: number): QuadrantId {
  if (Math.hypot((x - MT_CX) / MT_RING_RX, (y - MT_CY) / MT_RING_RY) <= 1.05) return 'mountain';
  if (x <= SPINE_X) {
    return y <= westRiverY(x) ? 'nw' : 'sw';
  }
  return y <= EAST_WALL_DIVIDER_Y ? 'ne' : 'se';
}

interface SceneryProp {
  x: number;
  y: number;
  r: number;
  type: 'basalt' | 'rock' | 'cactus' | 'mesa' | 'cypress' | 'reed' | 'salt' | 'scrub' | 'jade';
  solid: boolean;
}

const SCENERY: SceneryProp[] = [];
for (let i = 0; i < 560; i++) {
  const x = WEST_CLIFF_X + 75 + seeded(i * 5 + 1) * (EAST_WALL_X - WEST_CLIFF_X - 150);
  const y = NORTH_PEAK_Y + 75 + seeded(i * 5 + 2) * (SOUTH_COAST_Y - NORTH_PEAK_Y - 150);

  if (Math.hypot((x - MT_CX) / (MT_RING_RX + 60), (y - MT_CY) / (MT_RING_RY + 60)) < 1) {
    // Only scatter sparse jade crystals in inner mountain sanctuary far from peak center
    if (!isInMountainInner(x, y) || Math.hypot(x - MT_CX, y - MT_CY) < 185) continue;
  }
  if (Math.abs(x - SPINE_X) < SPINE_HALF_W + 78) continue;
  if (x <= SPINE_X + SPINE_HALF_W && Math.abs(y - westRiverY(x)) < 115) continue;
  if (x >= SPINE_X - SPINE_HALF_W && Math.abs(y - EAST_WALL_DIVIDER_Y) < 105) continue;
  if (isInSwBayWater(x, y)) continue;
  if (Math.hypot(x - CALDERA_CRATER.x, y - CALDERA_CRATER.y) < 195) continue;
  if (nearLava(x, y, 50)) continue;
  if (GEOTHERMAL_POOLS.some((p) => Math.hypot(x - p.x, y - p.y) < p.rx + 48)) continue;
  if (BIRTH_TREES.some((b) => Math.hypot(x - b.x, y - b.y) < 175)) continue;
  if (CONTINENT_SITES.some((s) => Math.hypot(x - s.x, y - s.y) < 155)) continue;
  if (CROSSINGS.some((c) => Math.hypot(x - c.x, y - c.y) < 175)) continue;
  if (SCENERY.some((o) => Math.hypot(o.x - x, o.y - y) < 64)) continue;

  const r = 13 + seeded(i * 5 + 3) * 14;
  const q = quadrantAt(x, y);
  let type: SceneryProp['type'] = 'rock';
  if (q === 'mountain') {
    type = 'jade';
  } else if (q === 'nw') {
    type = i % 3 === 0 ? 'basalt' : i % 4 === 0 ? 'cactus' : 'scrub';
  } else if (q === 'ne') {
    type = i % 3 === 0 ? 'mesa' : i % 2 === 0 ? 'rock' : 'scrub';
  } else if (q === 'sw') {
    type = i % 3 === 0 ? 'cypress' : i % 2 === 0 ? 'reed' : 'rock';
  } else {
    type = i % 3 === 0 ? 'salt' : i % 4 === 0 ? 'cactus' : 'scrub';
  }

  const solid = type !== 'scrub' && type !== 'reed';
  SCENERY.push({ x, y, r, type, solid });
}

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}

function drawStaticProp(c: CanvasRenderingContext2D, o: SceneryProp) {
  c.fillStyle = 'rgba(18, 14, 11, 0.25)';
  c.beginPath();
  c.ellipse(o.x + 2, o.y + o.r * 0.48, o.r * 0.9, o.r * 0.42, 0, 0, Math.PI * 2);
  c.fill();

  if (o.type === 'jade') {
    c.fillStyle = '#34d399';
    c.beginPath();
    c.moveTo(o.x - o.r * 0.55, o.y + o.r * 0.35);
    c.lineTo(o.x - o.r * 0.1, o.y - o.r);
    c.lineTo(o.x + o.r * 0.45, o.y - o.r * 0.4);
    c.lineTo(o.x + o.r * 0.65, o.y + o.r * 0.35);
    c.closePath();
    c.fill();
  } else if (o.type === 'basalt' || o.type === 'rock' || o.type === 'mesa') {
    c.fillStyle = o.type === 'basalt' ? '#3d3431' : o.type === 'mesa' ? '#9e8b70' : '#71695f';
    c.beginPath();
    c.moveTo(o.x - o.r, o.y + o.r * 0.35);
    c.lineTo(o.x - o.r * 0.55, o.y - o.r * 0.72);
    c.lineTo(o.x + o.r * 0.38, o.y - o.r * 0.9);
    c.lineTo(o.x + o.r, o.y + o.r * 0.4);
    c.closePath();
    c.fill();
    c.fillStyle = o.type === 'basalt' ? '#584b46' : o.type === 'mesa' ? '#bfa989' : '#92887b';
    c.beginPath();
    c.moveTo(o.x - o.r * 0.35, o.y - o.r * 0.48);
    c.lineTo(o.x + o.r * 0.35, o.y - o.r * 0.78);
    c.lineTo(o.x + o.r * 0.65, o.y + 1);
    c.closePath();
    c.fill();
  } else if (o.type === 'salt') {
    c.fillStyle = '#c9e0e6';
    c.beginPath();
    c.moveTo(o.x - o.r * 0.7, o.y + o.r * 0.3);
    c.lineTo(o.x - o.r * 0.15, o.y - o.r * 0.95);
    c.lineTo(o.x + o.r * 0.45, o.y - o.r * 0.5);
    c.lineTo(o.x + o.r * 0.75, o.y + o.r * 0.35);
    c.closePath();
    c.fill();
  } else if (o.type === 'cypress') {
    c.fillStyle = '#335d42';
    c.beginPath();
    c.arc(o.x, o.y - 4, o.r * 0.95, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#4f855b';
    c.beginPath();
    c.arc(o.x - 3, o.y - 7, o.r * 0.58, 0, Math.PI * 2);
    c.fill();
  } else if (o.type === 'cactus') {
    c.strokeStyle = '#3f6e44';
    c.lineWidth = 7;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(o.x, o.y + 7);
    c.lineTo(o.x, o.y - 18);
    c.moveTo(o.x, o.y - 3);
    c.lineTo(o.x - 9, o.y - 5);
    c.lineTo(o.x - 9, o.y - 14);
    c.moveTo(o.x, o.y - 7);
    c.lineTo(o.x + 9, o.y - 9);
    c.lineTo(o.x + 9, o.y - 17);
    c.stroke();
  } else if (o.type === 'reed') {
    c.fillStyle = '#4a6b48';
    c.beginPath();
    c.ellipse(o.x, o.y, o.r * 0.65, o.r * 0.4, -0.2, 0, Math.PI * 2);
    c.fill();
  } else {
    c.fillStyle = '#756847';
    c.beginPath();
    c.ellipse(o.x, o.y, o.r * 0.66, o.r * 0.42, 0.2, 0, Math.PI * 2);
    c.fill();
  }
}

function drawBirthTree(c: CanvasRenderingContext2D, x: number, y: number, tint: string, isActiveHome: boolean) {
  c.fillStyle = isActiveHome ? 'rgba(98, 128, 72, 0.65)' : 'rgba(72, 86, 62, 0.42)';
  c.beginPath();
  c.ellipse(x, y + 6, 86, 54, 0, 0, Math.PI * 2);
  c.fill();

  c.strokeStyle = isActiveHome ? 'rgba(244, 206, 118, 0.48)' : 'rgba(180, 175, 155, 0.25)';
  c.lineWidth = 3;
  c.beginPath();
  c.ellipse(x, y + 6, 70, 42, 0, 0, Math.PI * 2);
  c.stroke();

  c.fillStyle = '#4d3524';
  roundRect(c, x - 9, y - 16, 18, 36, 4);

  c.fillStyle = '#335a3c';
  c.beginPath();
  c.arc(x, y - 26, 34, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#4c8454';
  c.beginPath();
  c.arc(x - 8, y - 33, 22, 0, Math.PI * 2);
  c.fill();

  c.fillStyle = isActiveHome ? tint : '#c5b89e';
  for (const [fx, fy] of [
    [-14, -22],
    [12, -30],
    [2, -16],
    [-4, -40],
  ]) {
    c.beginPath();
    c.arc(x + fx, y + fy, isActiveHome ? 4.4 : 2.8, 0, Math.PI * 2);
    c.fill();
  }
}

function buildTerrainCanvas(activeBirthTreeId: string): HTMLCanvasElement {
  const terrainCanvas = document.createElement('canvas');
  terrainCanvas.width = Math.round(WORLD_W * TERRAIN_SCALE);
  terrainCanvas.height = Math.round(WORLD_H * TERRAIN_SCALE);
  const c = terrainCanvas.getContext('2d')!;
  c.save();
  c.scale(TERRAIN_SCALE, TERRAIN_SCALE);

  // NW — Ashen Wastes
  const nwGrad = c.createLinearGradient(0, 0, SPINE_X, 2000);
  nwGrad.addColorStop(0, '#9c734c');
  nwGrad.addColorStop(0.55, '#b88c5c');
  nwGrad.addColorStop(1, '#a97e52');
  c.fillStyle = nwGrad;
  c.fillRect(0, 0, SPINE_X, 2050);

  // NE — Howling Crags
  const neGrad = c.createLinearGradient(SPINE_X, 0, WORLD_W, EAST_WALL_DIVIDER_Y);
  neGrad.addColorStop(0, '#b9a68a');
  neGrad.addColorStop(0.6, '#cbb89c');
  neGrad.addColorStop(1, '#ad997d');
  c.fillStyle = neGrad;
  c.fillRect(SPINE_X, 0, WORLD_W - SPINE_X, EAST_WALL_DIVIDER_Y + 40);

  // SW — Tidal Basin
  const swGrad = c.createLinearGradient(0, 1800, SPINE_X, WORLD_H);
  swGrad.addColorStop(0, '#5a724d');
  swGrad.addColorStop(0.6, '#486246');
  swGrad.addColorStop(1, '#3d5543');
  c.fillStyle = swGrad;
  c.fillRect(0, 1800, SPINE_X, WORLD_H - 1800);

  // SE — Steaming Coast
  const seGrad = c.createLinearGradient(SPINE_X, EAST_WALL_DIVIDER_Y, WORLD_W, WORLD_H);
  seGrad.addColorStop(0, '#8d9b87');
  seGrad.addColorStop(0.5, '#a8b09d');
  seGrad.addColorStop(1, '#9ab0a9');
  c.fillStyle = seGrad;
  c.fillRect(SPINE_X, EAST_WALL_DIVIDER_Y, WORLD_W - SPINE_X, WORLD_H - EAST_WALL_DIVIDER_Y);

  // Biome patches
  for (let i = 0; i < 200; i++) {
    const px = seeded(i * 7 + 1) * WORLD_W;
    const py = seeded(i * 7 + 2) * WORLD_H;
    const w = 110 + seeded(i * 7 + 3) * 190;
    const h = 36 + seeded(i * 7 + 4) * 55;
    const q = quadrantAt(px, py);
    if (q === 'nw') c.fillStyle = i % 2 ? 'rgba(225, 180, 120, 0.16)' : 'rgba(92, 62, 40, 0.18)';
    else if (q === 'ne') c.fillStyle = i % 2 ? 'rgba(240, 232, 214, 0.22)' : 'rgba(138, 120, 96, 0.2)';
    else if (q === 'sw') c.fillStyle = i % 2 ? 'rgba(65, 112, 92, 0.24)' : 'rgba(104, 134, 78, 0.2)';
    else c.fillStyle = i % 2 ? 'rgba(218, 236, 234, 0.24)' : 'rgba(116, 138, 126, 0.18)';
    c.beginPath();
    c.ellipse(px, py, w, h, (seeded(i) - 0.5) * 0.5, 0, Math.PI * 2);
    c.fill();
  }

  // Caldera volcanic dome around (1460, 720)
  c.fillStyle = '#6f5c4b';
  c.beginPath();
  c.ellipse(1460, 715, 420, 295, -0.04, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#4e423a';
  c.beginPath();
  c.ellipse(1460, 695, 305, 205, -0.03, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#332b28';
  c.beginPath();
  c.ellipse(1460, 675, 205, 128, -0.03, 0, Math.PI * 2);
  c.fill();

  c.fillStyle = '#201b18';
  c.beginPath();
  c.ellipse(CALDERA_CRATER.x, CALDERA_CRATER.y, CALDERA_CRATER.rx, CALDERA_CRATER.ry, -0.05, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#993e22';
  c.lineWidth = 10;
  c.beginPath();
  c.ellipse(CALDERA_CRATER.x, CALDERA_CRATER.y, CALDERA_CRATER.rx - 20, CALDERA_CRATER.ry - 12, -0.05, 0, Math.PI * 2);
  c.stroke();
  c.strokeStyle = '#f2913d';
  c.lineWidth = 4;
  c.beginPath();
  c.ellipse(CALDERA_CRATER.x, CALDERA_CRATER.y, CALDERA_CRATER.rx - 34, CALDERA_CRATER.ry - 20, -0.05, 0, Math.PI * 2);
  c.stroke();

  // NE sandstone plateaus
  for (const [mx, my, rx, ry] of [
    [3340, 700, 210, 125],
    [4220, 660, 195, 110],
    [4720, 660, 180, 105],
  ]) {
    c.fillStyle = 'rgba(218, 204, 182, 0.36)';
    c.beginPath();
    c.ellipse(mx, my, rx, ry, 0.1, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(130, 110, 86, 0.45)';
    c.lineWidth = 5;
    c.stroke();
  }

  // SW Coastal Sea Bay & Tidal Island
  c.fillStyle = '#1b4a63';
  c.beginPath();
  c.moveTo(0, 2760);
  c.lineTo(860, 2760);
  c.quadraticCurveTo(1140, 2820, 1245, 3100);
  c.lineTo(1265, WORLD_H);
  c.lineTo(0, WORLD_H);
  c.closePath();
  c.fill();

  c.strokeStyle = '#8b956b';
  c.lineWidth = 18;
  c.beginPath();
  c.moveTo(0, 2760);
  c.lineTo(860, 2760);
  c.quadraticCurveTo(1140, 2820, 1245, 3100);
  c.lineTo(1265, WORLD_H);
  c.stroke();

  c.fillStyle = '#5a7852';
  c.beginPath();
  c.ellipse(640, 3260, 250, 185, 0.04, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#b4b88d';
  c.lineWidth = 10;
  c.stroke();

  // SE Geothermal pools
  for (const gp of GEOTHERMAL_POOLS) {
    c.fillStyle = '#b8c4b0';
    c.beginPath();
    c.ellipse(gp.x, gp.y, gp.rx + 18, gp.ry + 12, 0.12, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#26858f';
    c.beginPath();
    c.ellipse(gp.x, gp.y, gp.rx, gp.ry, 0.12, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#6fe3dc';
    c.lineWidth = 4;
    c.stroke();
  }

  // Spine Mountain Chain (broken around Central Mountain Basin)
  c.fillStyle = '#473e38';
  c.fillRect(SPINE_X - SPINE_HALF_W, 0, SPINE_HALF_W * 2, MT_CY - MT_RING_RY + 40);
  c.fillRect(SPINE_X - SPINE_HALF_W, MT_CY + MT_RING_RY - 40, SPINE_HALF_W * 2, WORLD_H - (MT_CY + MT_RING_RY - 40));

  for (let y = 70; y < WORLD_H - 60; y += 95) {
    if (y > MT_CY - MT_RING_RY - 20 && y < MT_CY + MT_RING_RY + 20) continue;
    if (Math.abs(y - 820) < 75 || Math.abs(y - 2940) < 75) continue;
    const w = 68 + seeded(y * 3) * 26;
    const h = 76 + seeded(y * 5) * 44;
    c.fillStyle = '#2d2622';
    c.beginPath();
    c.moveTo(SPINE_X - w, y + 40);
    c.lineTo(SPINE_X, y - h);
    c.lineTo(SPINE_X + w, y + 40);
    c.closePath();
    c.fill();
    c.fillStyle = '#5c5048';
    c.beginPath();
    c.moveTo(SPINE_X - w, y + 40);
    c.lineTo(SPINE_X, y - h);
    c.lineTo(SPINE_X + 6, y + 40);
    c.closePath();
    c.fill();
  }

  // East Frontier Wall (stops at Mountain Ring edge)
  c.fillStyle = '#4f4842';
  c.fillRect(MT_CX + MT_INNER_RX, EAST_WALL_DIVIDER_Y - 36, WORLD_W - (MT_CX + MT_INNER_RX), 72);
  c.fillStyle = '#736a61';
  c.fillRect(MT_CX + MT_INNER_RX, EAST_WALL_DIVIDER_Y - 22, WORLD_W - (MT_CX + MT_INNER_RX), 44);
  for (let x = MT_CX + MT_RING_RX + 90; x < EAST_WALL_X - 60; x += 280) {
    if (Math.abs(x - 4160) < 95) continue;
    c.fillStyle = '#3f3934';
    roundRect(c, x - 34, EAST_WALL_DIVIDER_Y - 46, 68, 92, 6);
    c.fillStyle = '#625a52';
    roundRect(c, x - 24, EAST_WALL_DIVIDER_Y - 36, 48, 72, 4);
  }

  // Central Mountain Range & Sacred Jade Plateau
  c.fillStyle = '#39322f';
  c.beginPath();
  c.ellipse(MT_CX, MT_CY, MT_RING_RX + 18, MT_RING_RY + 18, 0, 0, Math.PI * 2);
  c.fill();

  const mtGrad = c.createRadialGradient(MT_CX, MT_CY, 40, MT_CX, MT_CY, MT_INNER_RX);
  mtGrad.addColorStop(0, '#5a6b5f');
  mtGrad.addColorStop(0.55, '#465249');
  mtGrad.addColorStop(1, '#313734');
  c.fillStyle = mtGrad;
  c.beginPath();
  c.ellipse(MT_CX, MT_CY, MT_INNER_RX + 14, MT_INNER_RY + 14, 0, 0, Math.PI * 2);
  c.fill();

  // Roads from each quadrant toward the 4 Mountain Gates
  const roads: Array<[number, number, number, number]> = [
    [1460, 780, 2150, 1470],
    [3340, 700, 3250, 1470],
    [1620, 2380, 2150, 2330],
    [3560, 2420, 3250, 2330],
    [2495, 1740, MT_CX, MT_CY],
    [2905, 1740, MT_CX, MT_CY],
    [2495, 2060, MT_CX, MT_CY],
    [2905, 2060, MT_CX, MT_CY],
  ];
  c.strokeStyle = 'rgba(218, 198, 162, 0.22)';
  c.lineWidth = 22;
  c.lineCap = 'round';
  for (const [x1, y1, x2, y2] of roads) {
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y2);
    c.stroke();
  }

  // Ring of towering snow-capped Central Mountain peaks
  for (let a = 0; a < Math.PI * 2; a += 0.22) {
    const px = MT_CX + Math.cos(a) * ((MT_INNER_RX + MT_RING_RX) * 0.5);
    const py = MT_CY + Math.sin(a) * ((MT_INNER_RY + MT_RING_RY) * 0.5);
    // Keep gaps clear for the 4 Mountain Gates
    if (CROSSINGS.some((cr) => cr.kind === 'mountain_gate' && Math.hypot(px - cr.x, py - cr.y) < 105)) {
      continue;
    }
    const peakW = 64 + seeded(a * 97) * 20;
    const peakH = 82 + seeded(a * 53) * 34;
    c.fillStyle = '#252120';
    c.beginPath();
    c.moveTo(px - peakW, py + 32);
    c.lineTo(px, py - peakH);
    c.lineTo(px + peakW, py + 32);
    c.closePath();
    c.fill();
    c.fillStyle = '#4e4846';
    c.beginPath();
    c.moveTo(px - peakW, py + 32);
    c.lineTo(px, py - peakH);
    c.lineTo(px + 8, py + 32);
    c.closePath();
    c.fill();
    c.fillStyle = '#dbe4e8';
    c.beginPath();
    c.moveTo(px - peakW * 0.26, py - peakH * 0.56);
    c.lineTo(px, py - peakH);
    c.lineTo(px + peakW * 0.24, py - peakH * 0.58);
    c.closePath();
    c.fill();
  }

  // Peak Sanctuary platform at (MT_CX, MT_CY)
  c.fillStyle = '#2b3a34';
  c.beginPath();
  c.ellipse(MT_CX, MT_CY, 165, 118, 0, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#6ee7b7';
  c.lineWidth = 4;
  c.stroke();

  // Outer Continent Borders
  c.fillStyle = '#5f4936';
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(WEST_CLIFF_X, 0);
  for (let y = 0; y <= WORLD_H; y += 80) c.lineTo(WEST_CLIFF_X - 18 + Math.sin(y * 0.015) * 26, y);
  c.lineTo(0, WORLD_H);
  c.closePath();
  c.fill();

  c.fillStyle = '#3a3431';
  c.fillRect(0, 0, WORLD_W, NORTH_PEAK_Y + 20);
  for (let x = 0; x < WORLD_W + 100; x += 130) {
    const peakH = 100 + seeded(x * 2) * 110;
    const base = NORTH_PEAK_Y + 28;
    c.fillStyle = '#2d2825';
    c.beginPath();
    c.moveTo(x - 110, base);
    c.lineTo(x, base - peakH);
    c.lineTo(x + 110, base);
    c.closePath();
    c.fill();
    c.fillStyle = '#9aa0a6';
    c.beginPath();
    c.moveTo(x - 28, base - peakH * 0.72);
    c.lineTo(x, base - peakH);
    c.lineTo(x + 26, base - peakH * 0.74);
    c.closePath();
    c.fill();
  }

  c.fillStyle = '#4c4540';
  c.fillRect(EAST_WALL_X, 0, WORLD_W - EAST_WALL_X, WORLD_H);
  c.fillStyle = '#6f665e';
  c.fillRect(EAST_WALL_X - 8, 0, 26, WORLD_H);

  c.fillStyle = '#173c52';
  c.fillRect(0, SOUTH_COAST_Y, WORLD_W, WORLD_H - SOUTH_COAST_Y);
  c.strokeStyle = '#929b82';
  c.lineWidth = 14;
  c.beginPath();
  c.moveTo(0, SOUTH_COAST_Y);
  c.lineTo(WORLD_W, SOUTH_COAST_Y);
  c.stroke();

  for (const bt of BIRTH_TREES) {
    const qColor = QUADRANT_META[bt.quadrant].themeColor;
    drawBirthTree(c, bt.x, bt.y, qColor, bt.id === activeBirthTreeId);
  }

  for (const o of SCENERY) drawStaticProp(c, o);

  c.restore();
  return terrainCanvas;
}

type PromptKind = 'site' | 'mountain' | 'dormant' | 'locked' | 'unlockable' | 'open_crossing';

interface PromptInfo {
  text: string;
  interactable: boolean;
  kind: PromptKind;
  actionLabel?: string;
}

export function WorldCanvas({
  active,
  resetKey,
  runSeed,
  worldRun,
  exitReturnCoords,
  hp,
  maxHp,
  coreLabel,
  frameText,
  onEnterSite,
  onUnlockCrossing,
}: WorldCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeRef = useRef(active);
  const worldRunRef = useRef(worldRun);
  const onEnterSiteRef = useRef(onEnterSite);
  const onUnlockCrossingRef = useRef(onUnlockCrossing);

  activeRef.current = active;
  worldRunRef.current = worldRun;
  onEnterSiteRef.current = onEnterSite;
  onUnlockCrossingRef.current = onUnlockCrossing;

  const initialBirth = getBirthTree(worldRun.birthTreeId);
  const [locationLabel, setLocationLabel] = useState(initialBirth.name);
  const [quadrantLabel, setQuadrantLabel] = useState(QUADRANT_META[initialBirth.quadrant].name);
  const [promptInfo, setPromptInfo] = useState<PromptInfo | null>(null);

  const worldStateRef = useRef<{
    terrain: HTMLCanvasElement | null;
    terrainBirthId: string;
    fog: HTMLCanvasElement | null;
    fogCtx: CanvasRenderingContext2D | null;
    explored: Uint8Array;
    cam: { x: number; y: number };
    player: { x: number; y: number; r: number; speed: number; face: { x: number; y: number } };
    keys: Record<string, boolean>;
    moveTarget: { x: number; y: number } | null;
    stuckTime: number;
    time: number;
    nearSiteId: string | null;
    nearCrossingId: string | null;
    lockedMsgTimer: number;
    smoke: Array<{ age: number; life: number; ox: number; drift: number; sz: number }>;
    particles: Array<{ x: number; y: number; s: number; spd: number; phase: number }>;
    w: number;
    h: number;
  }>({
    terrain: null,
    terrainBirthId: '',
    fog: null,
    fogCtx: null,
    explored: new Uint8Array(EX_COLS * EX_ROWS),
    cam: { x: 0, y: 0 },
    player: {
      x: initialBirth.x,
      y: initialBirth.y + 44,
      r: 14,
      speed: 280,
      face: { x: 1, y: 0 },
    },
    keys: {},
    moveTarget: null,
    stuckTime: 0,
    time: 0,
    nearSiteId: null,
    nearCrossingId: null,
    lockedMsgTimer: 0,
    smoke: Array.from({ length: 12 }, (_, i) => ({
      age: (i / 12) * 5.0,
      life: 5.0 + seeded(i * 19) * 1.4,
      ox: (seeded(i * 7 + 2) - 0.5) * 95,
      drift: 16 + seeded(i * 11) * 14,
      sz: 20 + seeded(i * 13) * 22,
    })),
    particles: Array.from({ length: 46 }, (_, i) => ({
      x: seeded(i * 11 + 5) * WORLD_W,
      y: seeded(i * 11 + 9) * WORLD_H,
      s: 1.4 + seeded(i * 7) * 2.2,
      spd: 14 + seeded(i * 13) * 20,
      phase: seeded(i * 17) * Math.PI * 2,
    })),
    w: 960,
    h: 600,
  });

  const revealFog = useCallback((wx: number, wy: number, radius = FOG_RADIUS) => {
    const s = worldStateRef.current;
    if (!s.fogCtx) return;
    const fx = wx * FOG_SCALE;
    const fy = wy * FOG_SCALE;
    const fr = radius * FOG_SCALE;
    s.fogCtx.save();
    s.fogCtx.globalCompositeOperation = 'destination-out';
    const g = s.fogCtx.createRadialGradient(fx, fy, fr * 0.35, fx, fy, fr);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.75, 'rgba(0,0,0,0.85)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    s.fogCtx.fillStyle = g;
    s.fogCtx.beginPath();
    s.fogCtx.arc(fx, fy, fr, 0, Math.PI * 2);
    s.fogCtx.fill();
    s.fogCtx.restore();

    const rCells = Math.ceil(radius / EX_CELL);
    const cx = Math.floor(wx / EX_CELL);
    const cy = Math.floor(wy / EX_CELL);
    for (let dy = -rCells; dy <= rCells; dy++) {
      for (let dx = -rCells; dx <= rCells; dx++) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (
          nx >= 0 &&
          ny >= 0 &&
          nx < EX_COLS &&
          ny < EX_ROWS &&
          Math.hypot(dx * EX_CELL, dy * EX_CELL) <= radius
        ) {
          s.explored[ny * EX_COLS + nx] = 1;
        }
      }
    }
  }, []);

  const handleInteract = useCallback(() => {
    if (!activeRef.current) return;
    const s = worldStateRef.current;
    const wr = worldRunRef.current;

    if (s.nearSiteId && wr.activeSiteIds.includes(s.nearSiteId)) {
      sound.click();
      onEnterSiteRef.current(s.nearSiteId);
      return;
    }

    if (s.nearCrossingId) {
      const cr = CROSSINGS.find((c) => c.id === s.nearCrossingId);
      if (!cr) return;
      const unlocked = wr.unlockedCrossings.includes(cr.id);
      if (!unlocked) {
        if (canUnlockCrossing(cr, wr.passageKeys, wr.collectedKeys)) {
          sound.victory();
          onUnlockCrossingRef.current(cr.id);
        } else {
          sound.hit();
          s.lockedMsgTimer = 2.4;
          setPromptInfo({
            text: cr.lockedPrompt,
            interactable: false,
            kind: 'locked',
          });
        }
      } else {
        sound.click();
        const distA = Math.hypot(s.player.x - cr.passSideA.x, s.player.y - cr.passSideA.y);
        const distB = Math.hypot(s.player.x - cr.passSideB.x, s.player.y - cr.passSideB.y);
        const dest = distA < distB ? cr.passSideB : cr.passSideA;
        s.player.x = dest.x;
        s.player.y = dest.y;
        s.moveTarget = null;
        revealFog(dest.x, dest.y, FOG_RADIUS);
      }
    }
  }, [revealFog]);

  useEffect(() => {
    if (resetKey <= 0 || !exitReturnCoords) return;
    const s = worldStateRef.current;
    s.player.x = exitReturnCoords.x;
    s.player.y = exitReturnCoords.y;
    s.moveTarget = null;
    revealFog(s.player.x, s.player.y, FOG_RADIUS + 40);
    const vw = s.w / CAM_ZOOM;
    const vh = s.h / CAM_ZOOM;
    s.cam.x = Math.max(0, Math.min(WORLD_W - vw, s.player.x - vw / 2));
    s.cam.y = Math.max(0, Math.min(WORLD_H - vh, s.player.y - vh / 2));
  }, [resetKey, exitReturnCoords, revealFog]);

  useEffect(() => {
    const s = worldStateRef.current;
    const bt = getBirthTree(worldRun.birthTreeId);
    s.terrain = buildTerrainCanvas(worldRun.birthTreeId);
    s.terrainBirthId = worldRun.birthTreeId;

    s.player.x = bt.x;
    s.player.y = bt.y + 44;
    s.moveTarget = null;

    if (s.fogCtx && s.fog) {
      s.fogCtx.globalCompositeOperation = 'source-over';
      s.fogCtx.fillStyle = 'rgba(13, 15, 18, 0.94)';
      s.fogCtx.fillRect(0, 0, s.fog.width, s.fog.height);
      s.explored.fill(0);
      revealFog(s.player.x, s.player.y, FOG_RADIUS + 70);
      // Lightly mark Mountain Peak silhouette on minimap horizon
      revealFog(MT_CX, MT_CY, 140);
    }

    const vw = s.w / CAM_ZOOM;
    const vh = s.h / CAM_ZOOM;
    s.cam.x = Math.max(0, Math.min(WORLD_W - vw, s.player.x - vw / 2));
    s.cam.y = Math.max(0, Math.min(WORLD_H - vh, s.player.y - vh / 2));
  }, [runSeed, worldRun.birthTreeId, revealFog]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const s = worldStateRef.current;
    if (!s.terrain || s.terrainBirthId !== worldRunRef.current.birthTreeId) {
      s.terrain = buildTerrainCanvas(worldRunRef.current.birthTreeId);
      s.terrainBirthId = worldRunRef.current.birthTreeId;
    }
    if (!s.fog) {
      const fog = document.createElement('canvas');
      fog.width = Math.round(WORLD_W * FOG_SCALE);
      fog.height = Math.round(WORLD_H * FOG_SCALE);
      const fctx = fog.getContext('2d')!;
      fctx.fillStyle = 'rgba(13, 15, 18, 0.94)';
      fctx.fillRect(0, 0, fog.width, fog.height);
      s.fog = fog;
      s.fogCtx = fctx;
      revealFog(s.player.x, s.player.y, FOG_RADIUS + 70);
      revealFog(MT_CX, MT_CY, 140);
    }

    const resize = () => {
      const parent = canvas.parentElement;
      const rect = parent ? parent.getBoundingClientRect() : canvas.getBoundingClientRect();
      s.w = Math.max(320, Math.round(rect.width || window.innerWidth));
      s.h = Math.max(320, Math.round(rect.height || window.innerHeight - 100));
      canvas.width = s.w;
      canvas.height = s.h;
      const vw = s.w / CAM_ZOOM;
      const vh = s.h / CAM_ZOOM;
      s.cam.x = Math.max(0, Math.min(WORLD_W - vw, s.player.x - vw / 2));
      s.cam.y = Math.max(0, Math.min(WORLD_H - vh, s.player.y - vh / 2));
    };
    resize();

    const blocked = (x: number, y: number) => {
      const r = s.player.r;
      if (x < WEST_CLIFF_X + r || x > EAST_WALL_X - r) return true;
      if (y < NORTH_PEAK_Y + r || y > SOUTH_COAST_Y - r) return true;

      const unlocked = worldRunRef.current.unlockedCrossings;
      const pKeys = worldRunRef.current.passageKeys;
      const keys = worldRunRef.current.collectedKeys;
      const inUnlockedCorridor = CROSSINGS.some((cr) => {
        const isOpen =
          unlocked.includes(cr.id) ||
          (cr.kind === 'mountain_gate' && canUnlockCrossing(cr, pKeys, keys));
        if (!isOpen) return false;
        const padX = cr.id === 'cross_sw_isle' ? 130 : cr.kind === 'mountain_gate' ? 40 : 14;
        const padY = cr.id === 'cross_nw_sw' ? 28 : cr.kind === 'mountain_gate' ? 40 : 12;
        return Math.abs(x - cr.x) <= cr.w * 0.5 + padX && Math.abs(y - cr.y) <= cr.h * 0.5 + padY;
      });

      if (!inUnlockedCorridor) {
        if (isInMountainRingWall(x, y)) return true;
        if (!isInMountainInner(x, y)) {
          if (Math.abs(x - SPINE_X) < SPINE_HALF_W + r) return true;
          if (x <= MT_CX - MT_INNER_RX + 40 && Math.abs(y - westRiverY(x)) < 46 + r) return true;
          if (x >= MT_CX + MT_INNER_RX - 40 && Math.abs(y - EAST_WALL_DIVIDER_Y) < 36 + r) return true;
        }
        if (isInSwBayWater(x, y)) return true;
      }

      const inCrater =
        ((x - CALDERA_CRATER.x) / (CALDERA_CRATER.rx + r - 10)) ** 2 +
          ((y - CALDERA_CRATER.y) / (CALDERA_CRATER.ry + r - 8)) ** 2 <
        1;
      if (inCrater) return true;
      if (nearLava(x, y, 8 + r)) return true;
      if (GEOTHERMAL_POOLS.some((p) => ((x - p.x) / (p.rx + r)) ** 2 + ((y - p.y) / (p.ry + r)) ** 2 < 1)) return true;

      return SCENERY.some((o) => o.solid && Math.hypot(x - o.x, y - o.y) < o.r * 0.78 + r);
    };

    const isExploredAt = (wx: number, wy: number) => {
      const cx = Math.floor(wx / EX_CELL);
      const cy = Math.floor(wy / EX_CELL);
      if (cx < 0 || cy < 0 || cx >= EX_COLS || cy >= EX_ROWS) return false;
      return s.explored[cy * EX_COLS + cx] === 1;
    };

    let lastLoc = '';
    let lastQuad = '';
    let lastPromptSig = '';
    let raf = 0;
    let lastT = performance.now();

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;
      if (!activeRef.current || !s.terrain || !s.fog) return;

      const wr = worldRunRef.current;

      s.time += dt;
      if (s.lockedMsgTimer > 0) s.lockedMsgTimer = Math.max(0, s.lockedMsgTimer - dt);
      for (const sf of s.smoke) {
        sf.age += dt;
        if (sf.age >= sf.life) sf.age -= sf.life;
      }

      let dx = (s.keys.arrowright || s.keys.d ? 1 : 0) - (s.keys.arrowleft || s.keys.a ? 1 : 0);
      let dy = (s.keys.arrowdown || s.keys.s ? 1 : 0) - (s.keys.arrowup || s.keys.w ? 1 : 0);
      if (Math.hypot(dx, dy) > 0) {
        s.moveTarget = null;
        s.stuckTime = 0;
      } else if (s.moveTarget) {
        const tx = s.moveTarget.x - s.player.x;
        const ty = s.moveTarget.y - s.player.y;
        const dist = Math.hypot(tx, ty);
        if (dist < 10) {
          s.moveTarget = null;
          s.stuckTime = 0;
        } else {
          dx = tx / dist;
          dy = ty / dist;
        }
      }

      const m = Math.hypot(dx, dy);
      if (m > 0) {
        dx /= m;
        dy /= m;
        s.player.face = { x: dx, y: dy };
        const ox = s.player.x;
        const oy = s.player.y;
        const nx = s.player.x + dx * s.player.speed * dt;
        const ny = s.player.y + dy * s.player.speed * dt;
        if (!blocked(nx, s.player.y)) s.player.x = nx;
        if (!blocked(s.player.x, ny)) s.player.y = ny;
        if (s.moveTarget) {
          if (Math.hypot(s.player.x - ox, s.player.y - oy) < 0.25) {
            s.stuckTime += dt;
            if (s.stuckTime > 0.35) {
              s.moveTarget = null;
              s.stuckTime = 0;
            }
          } else {
            s.stuckTime = 0;
          }
        }
        revealFog(s.player.x, s.player.y);
      }

      const viewW = s.w / CAM_ZOOM;
      const viewH = s.h / CAM_ZOOM;
      const targetX = Math.max(0, Math.min(WORLD_W - viewW, s.player.x - viewW / 2));
      const targetY = Math.max(0, Math.min(WORLD_H - viewH, s.player.y - viewH / 2));
      s.cam.x += (targetX - s.cam.x) * Math.min(1, dt * 8);
      s.cam.y += (targetY - s.cam.y) * Math.min(1, dt * 8);

      let nearSiteId: string | null = null;
      for (const site of CONTINENT_SITES) {
        if (Math.hypot(s.player.x - site.x, s.player.y - site.y) < site.r + 22) {
          nearSiteId = site.id;
          break;
        }
      }
      s.nearSiteId = nearSiteId;

      let nearCrossingId: string | null = null;
      if (!nearSiteId) {
        for (const cr of CROSSINGS) {
          if (Math.hypot(s.player.x - cr.x, s.player.y - cr.y) < Math.max(cr.w, cr.h) * 0.65 + 52) {
            nearCrossingId = cr.id;
            break;
          }
        }
      }
      s.nearCrossingId = nearCrossingId;

      const curQ = quadrantAt(s.player.x, s.player.y);
      const qMeta = QUADRANT_META[curQ];
      if (qMeta.name !== lastQuad) {
        lastQuad = qMeta.name;
        setQuadrantLabel(qMeta.name);
      }

      let locText = qMeta.subtitle;
      let nextPrompt: PromptInfo | null = null;

      if (nearSiteId) {
        const site = CONTINENT_SITES.find((x) => x.id === nearSiteId)!;
        const isActive = wr.activeSiteIds.includes(site.id);
        locText = site.name;
        if (isActive) {
          const siteState = wr.sites[site.id];
          const gLabel = gradeLabel(siteState.gradeIndex);
          const elText = site.isMountain
            ? 'All 4 Elements · Peak Guardian'
            : siteState.elements.map((e) => ELEMENT_META[e].label).join(' & ');
          const goldBossBadge = !site.isMountain && siteState.gradeIndex === 3 ? ' · Boss & Mtn Key' : '';
          const clearedBadge = siteState.keyGranted ? ' · Cleared' : '';
          nextPrompt = {
            text: `${site.name} [${gLabel} Grade${goldBossBadge}] (${elText}${clearedBadge})`,
            interactable: true,
            kind: site.isMountain ? 'mountain' : 'site',
            actionLabel: site.isMountain ? 'Begin Mountain Ascent' : `Enter ${site.name}`,
          };
        } else {
          nextPrompt = {
            text: `${site.name} (Dormant) · ${site.dormantNote}`,
            interactable: false,
            kind: 'dormant',
          };
        }
      } else if (nearCrossingId) {
        const cr = CROSSINGS.find((c) => c.id === nearCrossingId)!;
        locText = cr.name;
        const unlocked =
          wr.unlockedCrossings.includes(cr.id) ||
          (cr.kind === 'mountain_gate' && canUnlockCrossing(cr, wr.passageKeys, wr.collectedKeys));
        if (unlocked) {
          nextPrompt = {
            text: `${cr.name} · Unsealed`,
            interactable: true,
            kind: 'open_crossing',
            actionLabel: cr.kind === 'ferry' ? 'Sail Crossing' : 'Cross Pass',
          };
        } else if (canUnlockCrossing(cr, wr.passageKeys, wr.collectedKeys)) {
          nextPrompt = {
            text:
              cr.kind === 'mountain_gate'
                ? `${cr.name} · All 4 Elemental Keys attuned — Ready to Unseal`
                : `${cr.name} · Spend 1 Passage Key to Unseal`,
            interactable: true,
            kind: 'unlockable',
            actionLabel: 'Unseal Crossing',
          };
        } else {
          nextPrompt = {
            text:
              cr.kind === 'mountain_gate'
                ? `${cr.lockedPrompt} (${wr.collectedKeys.length}/4 collected)`
                : cr.lockedPrompt,
            interactable: false,
            kind: 'locked',
          };
        }
      } else {
        const nearTree = BIRTH_TREES.find((b) => Math.hypot(s.player.x - b.x, s.player.y - b.y) < 120);
        if (nearTree) {
          locText = nearTree.id === wr.birthTreeId ? `${nearTree.name} (Birth-Spot)` : nearTree.name;
        }
      }

      if (locText !== lastLoc) {
        lastLoc = locText;
        setLocationLabel(locText);
      }

      if (s.lockedMsgTimer <= 0) {
        const sig = nextPrompt ? `${nextPrompt.kind}:${nextPrompt.text}:${nextPrompt.interactable}` : 'none';
        if (sig !== lastPromptSig) {
          lastPromptSig = sig;
          setPromptInfo(nextPrompt);
        }
      }

      // Draw world
      ctx.clearRect(0, 0, s.w, s.h);
      ctx.save();
      ctx.scale(CAM_ZOOM, CAM_ZOOM);
      ctx.translate(-s.cam.x, -s.cam.y);

      ctx.drawImage(s.terrain, 0, 0, WORLD_W, WORLD_H);

      // Animated Wide West River (x: 0..MT_CX - MT_INNER_RX + 40)
      const riverEnd = MT_CX - MT_INNER_RX + 40;
      ctx.fillStyle = '#245875';
      ctx.beginPath();
      for (let x = 0; x <= riverEnd; x += 36) {
        if (x === 0) ctx.moveTo(x, westRiverY(x) - 38);
        else ctx.lineTo(x, westRiverY(x) - 38);
      }
      for (let x = riverEnd; x >= 0; x -= 36) {
        ctx.lineTo(x, westRiverY(x) + 42);
      }
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = 'rgba(130, 210, 240, 0.45)';
      ctx.lineWidth = 4;
      const rStart = Math.max(0, Math.floor(s.cam.x / 120) * 120 - 120);
      const rEnd = Math.min(riverEnd - 20, s.cam.x + viewW + 120);
      for (let x = rStart; x < rEnd; x += 120) {
        const off = (s.time * 46) % 120;
        const wx = x + off;
        const wy = westRiverY(wx) + Math.sin(wx * 0.02) * 10;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx + 36, wy);
        ctx.stroke();
      }

      // Pulsing lava rivers around Caldera
      const pulse = 0.85 + Math.sin(s.time * 3.5) * 0.15;
      for (const r of LAVA_STREAMS) {
        ctx.strokeStyle = '#963518';
        ctx.lineWidth = 16;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(r[0].x, r[0].y);
        for (let i = 1; i < r.length; i++) ctx.lineTo(r[i].x, r[i].y);
        ctx.stroke();
        ctx.strokeStyle = `rgba(255, 166, 64, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 6;
        ctx.stroke();
      }

      // Crossings (gates, ferries, mountain passes)
      for (const cr of CROSSINGS) {
        const unlocked =
          wr.unlockedCrossings.includes(cr.id) ||
          (cr.kind === 'mountain_gate' && canUnlockCrossing(cr, wr.passageKeys, wr.collectedKeys));
        const readyToUnlock = !unlocked && canUnlockCrossing(cr, wr.passageKeys, wr.collectedKeys);
        if (cr.kind === 'ferry') {
          if (unlocked) {
            ctx.fillStyle = '#7b5839';
            roundRect(ctx, cr.x - cr.w * 0.45, cr.y - cr.h * 0.46, cr.w * 0.9, cr.h * 0.92, 6);
            ctx.strokeStyle = '#d4aa6e';
            ctx.lineWidth = 3;
            ctx.strokeRect(cr.x - cr.w * 0.45, cr.y - cr.h * 0.46, cr.w * 0.9, cr.h * 0.92);
          } else {
            ctx.fillStyle = '#5e422a';
            roundRect(ctx, cr.x - 36, cr.y - cr.h * 0.46, 72, 34, 4);
            roundRect(ctx, cr.x - 36, cr.y + cr.h * 0.46 - 34, 72, 34, 4);
          }
        } else if (cr.kind === 'mountain_gate') {
          ctx.fillStyle = unlocked ? '#244239' : '#25211e';
          ctx.beginPath();
          ctx.arc(cr.x, cr.y, 44, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = unlocked ? '#34d399' : '#94a3b8';
          ctx.lineWidth = 4;
          ctx.stroke();
          // 4 key sockets around each Mountain Gate
          KEY_ORDER.forEach((kEl, ki) => {
            const ang = (ki * Math.PI) / 2 - Math.PI / 4;
            const kx = cr.x + Math.cos(ang) * 32;
            const ky = cr.y + Math.sin(ang) * 32;
            const hasK = wr.collectedKeys.includes(kEl);
            ctx.fillStyle = hasK
              ? kEl === 'fire'
                ? '#ff8a3d'
                : kEl === 'wind'
                  ? '#5eead4'
                  : kEl === 'water'
                    ? '#38bdf8'
                    : '#f2b857'
              : '#141110';
            ctx.beginPath();
            ctx.arc(kx, ky, 7.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#d6d3d1';
            ctx.lineWidth = 1.5;
            ctx.stroke();
          });
        } else {
          ctx.fillStyle = unlocked ? '#4e634e' : '#26201c';
          roundRect(ctx, cr.x - cr.w * 0.46, cr.y - cr.h * 0.44, cr.w * 0.92, cr.h * 0.88, 6);
          ctx.strokeStyle = unlocked ? '#7fd99a' : readyToUnlock ? '#fbbf24' : '#d6a44e';
          ctx.lineWidth = 3.5;
          ctx.strokeRect(cr.x - cr.w * 0.46, cr.y - cr.h * 0.44, cr.w * 0.92, cr.h * 0.88);
        }
      }

      // Landmarks (Active Expeditions vs Dormant Ruins vs Central Peak)
      for (const site of CONTINENT_SITES) {
        const isActive = wr.activeSiteIds.includes(site.id);
        const siteState = wr.sites[site.id];
        if (isActive) {
          const primaryEl: EssenceElement = siteState?.elements[0] ?? site.elements[0];
          const ringColor = site.isMountain
            ? '#34d399'
            : primaryEl === 'fire'
              ? '#ff8a3d'
              : primaryEl === 'water'
                ? '#38bdf8'
                : primaryEl === 'wind'
                  ? '#5eead4'
                  : '#f2b857';

          ctx.fillStyle = '#1b1613';
          ctx.beginPath();
          ctx.ellipse(site.x, site.y, site.isMountain ? 56 : 46, site.isMountain ? 38 : 30, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = ringColor;
          ctx.lineWidth = 5;
          ctx.stroke();

          ctx.strokeStyle = ringColor;
          ctx.globalAlpha = 0.28 + Math.sin(s.time * 3 + site.x) * 0.14;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.ellipse(site.x, site.y, site.isMountain ? 74 : 60, site.isMountain ? 50 : 40, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        } else {
          ctx.fillStyle = '#2b2623';
          ctx.beginPath();
          ctx.ellipse(site.x, site.y, 38, 24, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#645c55';
          ctx.lineWidth = 3;
          ctx.setLineDash([7, 6]);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      // Floating biome particles
      ctx.fillStyle = 'rgba(255, 232, 195, 0.4)';
      for (const pt of s.particles) {
        const px = (pt.x + s.time * pt.spd) % WORLD_W;
        const py = pt.y + Math.sin(s.time + pt.phase) * 14;
        if (px < s.cam.x - 10 || px > s.cam.x + viewW + 10 || py < s.cam.y - 10 || py > s.cam.y + viewH + 10) continue;
        ctx.beginPath();
        ctx.arc(px, py, pt.s, 0, Math.PI * 2);
        ctx.fill();
      }

      // Click target ring
      if (s.moveTarget) {
        const tp = 0.55 + Math.sin(s.time * 8) * 0.25;
        ctx.strokeStyle = `rgba(245, 224, 155, ${tp.toFixed(2)})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(s.moveTarget.x, s.moveTarget.y, 12 + Math.sin(s.time * 6) * 3, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Player avatar
      const moving = m > 0;
      const bob = moving ? Math.sin(s.time * 13) * 2.2 : 0;
      const flip = s.player.face.x < -0.15 ? -1 : 1;
      ctx.save();
      ctx.fillStyle = 'rgba(18, 14, 10, 0.38)';
      ctx.beginPath();
      ctx.ellipse(s.player.x, s.player.y + 13, 12, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.translate(s.player.x, s.player.y + bob);
      ctx.scale(flip, 1);

      const flutter = Math.sin(s.time * 7) * 3;
      ctx.strokeStyle = '#a04934';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-4, -13);
      ctx.quadraticCurveTo(-14, -16 + flutter, -21, -10 + flutter * 1.2);
      ctx.stroke();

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

      ctx.fillStyle = '#a04934';
      ctx.beginPath();
      ctx.moveTo(-6, -3);
      ctx.lineTo(-9, 10);
      ctx.lineTo(9, 10);
      ctx.lineTo(6, -3);
      ctx.lineTo(0, 3);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#5e3824';
      ctx.fillRect(-8, 3, 16, 3);

      ctx.fillStyle = '#f0cfb0';
      ctx.beginPath();
      ctx.arc(0, -9, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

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

      ctx.fillStyle = '#18222b';
      ctx.fillRect(2, -10, 2.2, 2.6);
      ctx.restore();

      // Crater smoke
      for (const sf of s.smoke) {
        const t = sf.age / sf.life;
        const sx = CALDERA_CRATER.x + sf.ox + Math.sin(sf.age * 1.4) * 16 + t * sf.drift * 1.8;
        const sy = CALDERA_CRATER.y - 10 - t * 145;
        const r = sf.sz * (0.7 + t * 1.3);
        const alpha = (1 - t) * 0.42 * Math.min(1, t * 4);
        ctx.fillStyle = `rgba(72, 66, 64, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // World landmark pins (Sites & Crossings)
      const mp = 1 + Math.sin(s.time * 4) * 0.08;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      for (const site of CONTINENT_SITES) {
        const isActive = wr.activeSiteIds.includes(site.id);
        const siteState = wr.sites[site.id];
        const primaryEl = siteState?.elements[0] ?? site.elements[0];
        const color = site.isMountain
          ? '#34d399'
          : !isActive
            ? '#8b837b'
            : primaryEl === 'fire'
              ? '#ff8a3d'
              : primaryEl === 'water'
                ? '#38bdf8'
                : primaryEl === 'wind'
                  ? '#5eead4'
                  : '#f2b857';

        const dist = Math.hypot(s.player.x - site.x, s.player.y - site.y);
        const markerY = site.y - 38 + Math.sin(s.time * 3 + site.x * 0.01) * (isActive ? 3 : 1);

        ctx.save();
        ctx.translate(site.x, markerY);
        ctx.scale(isActive ? mp : 0.85, isActive ? mp : 0.85);
        ctx.fillStyle = 'rgba(18, 16, 14, 0.88)';
        ctx.strokeStyle = color;
        ctx.lineWidth = isActive ? 3 : 2;
        ctx.beginPath();
        ctx.arc(0, 0, site.isMountain ? 20 : 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.font = 'bold 17px system-ui';
        ctx.fillText(site.isMountain ? '★' : siteState?.keyGranted ? '✓' : isActive ? '▲' : '·', 0, 1);
        ctx.restore();

        if (dist < 320 || site.isMountain) {
          const alpha = site.isMountain ? 0.92 : Math.max(0, Math.min(1, (320 - dist) / 70));
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.font = 'bold 17px system-ui';
          const label = isActive
            ? `${site.name} [${gradeLabel(siteState?.gradeIndex ?? 0)}${!site.isMountain && siteState?.gradeIndex === 3 ? ' · Boss' : ''}]`
            : `${site.name} (Dormant)`;
          const tw = ctx.measureText(label).width;
          ctx.fillStyle = 'rgba(16, 14, 12, 0.88)';
          roundRect(ctx, site.x - tw / 2 - 12, markerY - 46, tw + 24, 28, 6);
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(site.x - tw / 2 - 12, markerY - 46, tw + 24, 28);
          ctx.fillStyle = isActive ? '#f8f0dc' : '#a8a29e';
          ctx.fillText(label, site.x, markerY - 32);
          ctx.restore();
        }
      }

      for (const cr of CROSSINGS) {
        const unlocked =
          wr.unlockedCrossings.includes(cr.id) ||
          (cr.kind === 'mountain_gate' && canUnlockCrossing(cr, wr.passageKeys, wr.collectedKeys));
        const readyToUnlock = !unlocked && canUnlockCrossing(cr, wr.passageKeys, wr.collectedKeys);
        const color = unlocked ? '#6ee7b7' : readyToUnlock ? '#fbbf24' : '#e6a85c';
        const markerY = cr.y - 38;
        const dist = Math.hypot(s.player.x - cr.x, s.player.y - cr.y);

        ctx.save();
        ctx.translate(cr.x, markerY);
        ctx.fillStyle = 'rgba(18, 16, 14, 0.86)';
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.font = 'bold 15px system-ui';
        ctx.fillText(unlocked ? '⇄' : '⛨', 0, 1);
        ctx.restore();

        if (dist < 260) {
          const alpha = Math.max(0, Math.min(1, (260 - dist) / 70));
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.font = 'bold 17px system-ui';
          const tw = ctx.measureText(cr.name).width;
          ctx.fillStyle = 'rgba(16, 14, 12, 0.88)';
          roundRect(ctx, cr.x - tw / 2 - 10, markerY - 40, tw + 20, 26, 6);
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.4;
          ctx.strokeRect(cr.x - tw / 2 - 10, markerY - 40, tw + 20, 26);
          ctx.fillStyle = '#f5ebd6';
          ctx.fillText(cr.name, cr.x, markerY - 27);
          ctx.restore();
        }
      }
      ctx.restore();

      // Fog of war
      ctx.drawImage(s.fog, 0, 0, WORLD_W, WORLD_H);
      ctx.restore();

      // Minimap (lower-right, compact)
      const mw = Math.min(116, Math.max(88, Math.round(s.w * 0.16)));
      const mh = Math.round(mw * (WORLD_H / WORLD_W));
      const mx = s.w - mw - 12;
      const my = s.h - mh - 12;
      const sx = mw / WORLD_W;
      const sy = mh / WORLD_H;

      ctx.save();
      ctx.fillStyle = 'rgba(18, 15, 13, 0.92)';
      roundRect(ctx, mx - 4, my - 4, mw + 8, mh + 8, 8);
      ctx.strokeStyle = 'rgba(180, 140, 100, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(mx - 4, my - 4, mw + 8, mh + 8);
      ctx.drawImage(s.terrain, mx, my, mw, mh);
      ctx.drawImage(s.fog, mx, my, mw, mh);

      for (const site of CONTINENT_SITES) {
        if (!site.isMountain && !isExploredAt(site.x, site.y)) continue;
        const isActive = wr.activeSiteIds.includes(site.id);
        if (!isActive) continue;
        const el = wr.sites[site.id]?.elements[0] ?? site.elements[0];
        ctx.fillStyle = site.isMountain
          ? '#34d399'
          : el === 'fire'
            ? '#ff7e36'
            : el === 'water'
              ? '#38bdf8'
              : el === 'wind'
                ? '#5eead4'
                : '#f2b857';
        ctx.beginPath();
        ctx.arc(mx + site.x * sx, my + site.y * sy, site.isMountain ? 4.0 : 3.0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      ctx.arc(mx + s.player.x * sx, my + s.player.y * sy, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      s.keys[k] = true;
      if (k === 'e' || k === 'enter') handleInteract();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      s.keys[e.key.toLowerCase()] = false;
    };
    const onPointerDown = (e: PointerEvent) => {
      if (!activeRef.current) return;
      const rect = canvas.getBoundingClientRect();
      const sx = s.w / CAM_ZOOM / rect.width;
      const sy = s.h / CAM_ZOOM / rect.height;
      const wx = s.cam.x + (e.clientX - rect.left) * sx;
      const wy = s.cam.y + (e.clientY - rect.top) * sy;
      s.moveTarget = {
        x: Math.max(WEST_CLIFF_X, Math.min(EAST_WALL_X, wx)),
        y: Math.max(NORTH_PEAK_Y, Math.min(SOUTH_COAST_Y, wy)),
      };
      s.stuckTime = 0;
    };

    window.addEventListener('resize', resize);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    canvas.addEventListener('pointerdown', onPointerDown);
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointerdown', onPointerDown);
    };
  }, [handleInteract, revealFog]);

  return (
    <div className="relative flex flex-1 flex-col overflow-hidden bg-[#120f0d]">
      <div className="relative flex-1 overflow-hidden">
        <canvas ref={canvasRef} className="block h-full w-full cursor-pointer touch-none" />

        <div className="pointer-events-none absolute top-3.5 left-3.5 flex max-w-[calc(100vw-28px)] items-center gap-2.5 rounded-lg border border-amber-200/15 bg-[#120f0d]/85 px-3 py-2 backdrop-blur-sm sm:max-w-md">
          <Compass className="h-4 w-4 shrink-0 text-amber-400" />
          <div className="min-w-0 leading-tight">
            <div className="font-display text-xs tracking-wider text-amber-100 uppercase">{quadrantLabel}</div>
            <div className="text-[11px] text-stone-400">{locationLabel}</div>
          </div>
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-[88px] flex flex-col items-center gap-2.5 px-4 sm:bottom-5 sm:px-36">
          {promptInfo && (
            <div className="flex max-w-md items-center gap-2 rounded-lg border border-amber-300/30 bg-[#120f0d]/92 px-4 py-2 text-center text-xs text-amber-100 shadow-lg backdrop-blur-sm">
              {promptInfo.kind === 'locked' ? (
                <Lock className="h-3.5 w-3.5 shrink-0 text-amber-400" />
              ) : promptInfo.kind === 'unlockable' ? (
                <KeyRound className="h-3.5 w-3.5 shrink-0 text-amber-300" />
              ) : promptInfo.kind === 'mountain' ? (
                <Mountain className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
              ) : promptInfo.kind === 'site' ? (
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-orange-400" />
              ) : promptInfo.kind === 'dormant' ? (
                <Mountain className="h-3.5 w-3.5 shrink-0 text-stone-400" />
              ) : (
                <Footprints className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
              )}
              <span>{promptInfo.text}</span>
            </div>
          )}
          <div className="pointer-events-auto flex items-center gap-3">
            {promptInfo?.interactable && promptInfo.actionLabel && (
              <button
                type="button"
                onClick={handleInteract}
                className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-5 py-2.5 text-sm font-semibold shadow-lg transition active:scale-[0.98] ${
                  promptInfo.kind === 'unlockable'
                    ? 'border-amber-300/60 bg-[#9b6c1b] text-amber-50 hover:bg-[#b57f22]'
                    : promptInfo.kind === 'open_crossing' || promptInfo.kind === 'mountain'
                      ? 'border-emerald-400/55 bg-emerald-800/90 text-emerald-50 hover:bg-emerald-700'
                      : 'border-orange-400/50 bg-[#b85a24] text-amber-50 hover:bg-[#cf6a2d]'
                }`}
              >
                {promptInfo.kind === 'unlockable' ? (
                  <KeyRound className="h-4 w-4" />
                ) : promptInfo.kind === 'mountain' ? (
                  <Mountain className="h-4 w-4" />
                ) : promptInfo.kind === 'site' ? (
                  <Flame className="h-4 w-4" />
                ) : null}
                <span>{promptInfo.actionLabel}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Bottom control bar with 4 Elemental Keys indicator */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-200/10 bg-[#181310] px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] text-xs text-stone-300 sm:gap-3 sm:px-4 sm:pb-2">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono-num sm:gap-3">
          <span>
            HP <strong className="text-amber-100">{hp}/{maxHp}</strong>
          </span>
          <span className="text-stone-600">·</span>
          <span>
            Core <strong className="text-amber-200">{coreLabel}</strong>
          </span>
          <span className="text-stone-600">·</span>
          <span>
            Seals <strong className="text-emerald-300">{frameText}</strong>
          </span>
          <span className="text-stone-600">·</span>
          <span title="Passage Keys (earned at the Exit of any Active Zone to unlock region borders)">
            Gate Keys <strong className="text-sky-300">{worldRun.passageKeys}</strong>
          </span>
          <span className="text-stone-600">·</span>
          <span className="flex items-center gap-1.5" title="Elemental Mountain Keys (earned from Gold Boss Zones to open the Central Mountain)">
            <span>
              Mtn Keys <strong className="text-amber-300">{worldRun.collectedKeys.length}/4</strong>
            </span>
            <span className="flex items-center gap-1">
              <Flame className={`h-3 w-3 ${worldRun.collectedKeys.includes('fire') ? 'text-orange-400' : 'text-stone-600'}`} />
              <Wind className={`h-3 w-3 ${worldRun.collectedKeys.includes('wind') ? 'text-teal-300' : 'text-stone-600'}`} />
              <Droplets className={`h-3 w-3 ${worldRun.collectedKeys.includes('water') ? 'text-sky-400' : 'text-stone-600'}`} />
              <Mountain className={`h-3 w-3 ${worldRun.collectedKeys.includes('earth') ? 'text-amber-300' : 'text-stone-600'}`} />
            </span>
          </span>
        </div>
        <div className="text-[11px] text-stone-400 sm:text-xs">
          <span className="sm:hidden">Tap anywhere to move</span>
          <span className="hidden sm:inline">WASD / Arrows or click to move · E to interact</span>
        </div>
      </div>
    </div>
  );
}

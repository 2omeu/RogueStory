import { useCallback, useEffect, useRef, useState } from 'react';
import { Compass, Footprints, Lock, Mountain } from 'lucide-react';
import { sound } from '../game/audio';

interface WorldCanvasProps {
  active: boolean;
  resetKey: number;
  incarnation: number;
  hp: number;
  maxHp: number;
  coreLabel: string;
  frameText: string;
  onEnterCaldera: () => void;
}

const WORLD_W = 3200;
const WORLD_H = 2400;
const TERRAIN_SCALE = 0.5;
const FOG_SCALE = 0.1;
const FOG_RADIUS = 270;
const CAM_ZOOM = 0.56;
const WALL_X = 2660;
const NORTH_LIMIT_Y = 290;
const WEST_LIMIT_X = 150;
const EX_COLS = Math.ceil(WORLD_W / 80);

const riverY = (x: number) => 1950 + Math.sin(x * 0.0022) * 58 + Math.cos(x * 0.005) * 20;
const northY = (x: number) => NORTH_LIMIT_Y + Math.sin(x * 0.004) * 42 + Math.cos(x * 0.009) * 24;

function seeded(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

interface PoiDef {
  id: 'village' | 'caldera' | 'gate' | 'river';
  label: string;
  x: number;
  y: number;
  r: number;
  prompt: string;
  interactable: boolean;
}

const POIS: Record<PoiDef['id'], PoiDef> = {
  village: {
    id: 'village',
    label: 'Oasis Village',
    x: 860,
    y: 1580,
    r: 105,
    prompt: 'Oasis Village · Birth-Tree awakening ground',
    interactable: false,
  },
  caldera: {
    id: 'caldera',
    label: 'Caldera Entrance',
    x: 1550,
    y: 1125,
    r: 82,
    prompt: 'Press E · Enter Caldera',
    interactable: true,
  },
  gate: {
    id: 'gate',
    label: 'Eastern Gate',
    x: WALL_X - 42,
    y: 1210,
    r: 85,
    prompt: 'Locked Gate · Requires a key',
    interactable: true,
  },
  river: {
    id: 'river',
    label: 'Wide River',
    x: 1320,
    y: riverY(1320) - 36,
    r: 85,
    prompt: 'Wide River · Crossing blocked',
    interactable: false,
  },
};

const CRATER = { x: 1550, y: 970, rx: 145, ry: 68 };

const ROADS = [
  [
    { x: 860, y: 1580 },
    { x: 1020, y: 1520 },
    { x: 1160, y: 1445 },
    { x: 1280, y: 1390 },
    { x: 1380, y: 1300 },
    { x: 1445, y: 1225 },
    { x: 1510, y: 1165 },
    { x: 1550, y: 1125 },
  ],
  [
    { x: 1280, y: 1390 },
    { x: 1540, y: 1455 },
    { x: 1840, y: 1420 },
    { x: 2140, y: 1330 },
    { x: 2420, y: 1245 },
    { x: WALL_X - 28, y: 1210 },
  ],
  [
    { x: 1020, y: 1520 },
    { x: 1140, y: 1680 },
    { x: 1255, y: 1815 },
    { x: 1320, y: riverY(1320) - 32 },
  ],
];

const LAVA_RIVERS = [
  [
    { x: 1665, y: 1015 },
    { x: 1710, y: 1090 },
    { x: 1690, y: 1175 },
    { x: 1765, y: 1250 },
    { x: 1740, y: 1340 },
  ],
  [
    { x: 1435, y: 1005 },
    { x: 1370, y: 1085 },
    { x: 1345, y: 1170 },
  ],
];

interface Obstacle {
  x: number;
  y: number;
  r: number;
  type: 'rock' | 'basalt' | 'duneRock' | 'cactus' | 'palm' | 'scrub';
  solid: boolean;
}

function distSeg(px: number, py: number, a: { x: number; y: number }, b: { x: number; y: number }) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len2 = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / len2));
  return Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy));
}

function nearAnyRoad(x: number, y: number, pad = 62) {
  return ROADS.some((r) => r.slice(1).some((b, i) => distSeg(x, y, r[i], b) < pad));
}

function nearAnyLava(x: number, y: number, pad = 34) {
  return LAVA_RIVERS.some((r) => r.slice(1).some((b, i) => distSeg(x, y, r[i], b) < pad));
}

function isMountainZone(x: number, y: number) {
  return Math.hypot((x - 1550) * 0.85, (y - 1030) * 1.15) < 520;
}

function isFoothillZone(x: number, y: number) {
  return Math.hypot((x - 1550) * 0.78, (y - 1040) * 1.05) < 660;
}

const OBSTACLES: Obstacle[] = [];
for (let i = 0; i < 240; i++) {
  const x = WEST_LIMIT_X + 60 + seeded(i * 3 + 1) * (WALL_X - WEST_LIMIT_X - 140);
  const y = 340 + seeded(i * 3 + 2) * (1900 - 340);
  if (y > riverY(x) - 65) continue;
  if (y < northY(x) + 55) continue;
  if (Math.hypot(x - CRATER.x, y - CRATER.y) < 190) continue;
  if (Object.values(POIS).some((p) => Math.hypot(x - p.x, y - p.y) < 135)) continue;
  if (nearAnyRoad(x, y, 70) || nearAnyLava(x, y, 42)) continue;
  if (OBSTACLES.some((o) => Math.hypot(o.x - x, o.y - y) < 58)) continue;

  const r = 13 + seeded(i * 3 + 3) * 15;
  let type: Obstacle['type'] = 'duneRock';
  if (isMountainZone(x, y)) type = i % 3 === 0 ? 'basalt' : 'rock';
  else if (isFoothillZone(x, y)) type = i % 2 === 0 ? 'rock' : 'scrub';
  else if (y > riverY(x) - 210) type = i % 3 === 0 ? 'palm' : 'scrub';
  else type = i % 4 === 0 ? 'cactus' : i % 3 === 0 ? 'duneRock' : 'scrub';

  OBSTACLES.push({ x, y, r, type, solid: type !== 'scrub' });
}

function roundRect(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}

function drawStaticObstacle(c: CanvasRenderingContext2D, o: Obstacle) {
  c.fillStyle = 'rgba(20, 16, 12, 0.25)';
  c.beginPath();
  c.ellipse(o.x + 2, o.y + o.r * 0.5, o.r * 0.95, o.r * 0.45, 0, 0, Math.PI * 2);
  c.fill();

  if (o.type === 'rock' || o.type === 'basalt' || o.type === 'duneRock') {
    c.fillStyle = o.type === 'basalt' ? '#3f3835' : o.type === 'duneRock' ? '#9e7e56' : '#736a5f';
    c.beginPath();
    c.moveTo(o.x - o.r, o.y + o.r * 0.35);
    c.lineTo(o.x - o.r * 0.5, o.y - o.r * 0.72);
    c.lineTo(o.x + o.r * 0.4, o.y - o.r * 0.9);
    c.lineTo(o.x + o.r, o.y + o.r * 0.4);
    c.closePath();
    c.fill();
    c.fillStyle = o.type === 'basalt' ? '#5c504b' : o.type === 'duneRock' ? '#c2a072' : '#948a7c';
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

function buildTerrainCanvas(): HTMLCanvasElement {
  const terrainCanvas = document.createElement('canvas');
  terrainCanvas.width = WORLD_W * TERRAIN_SCALE;
  terrainCanvas.height = WORLD_H * TERRAIN_SCALE;
  const c = terrainCanvas.getContext('2d')!;
  c.save();
  c.scale(TERRAIN_SCALE, TERRAIN_SCALE);

  const desertGrad = c.createLinearGradient(0, 0, WORLD_W, WORLD_H);
  desertGrad.addColorStop(0, '#c89f69');
  desertGrad.addColorStop(0.5, '#d6b078');
  desertGrad.addColorStop(1, '#bd9058');
  c.fillStyle = desertGrad;
  c.fillRect(0, 0, WORLD_W, WORLD_H);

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

  c.fillStyle = '#7e8f58';
  c.beginPath();
  c.moveTo(0, WORLD_H);
  for (let x = 0; x <= WORLD_W; x += 40) c.lineTo(x, riverY(x) - 105 + Math.sin(x * 0.008) * 18);
  c.lineTo(WORLD_W, WORLD_H);
  c.closePath();
  c.fill();

  c.fillStyle = '#7d6b56';
  c.beginPath();
  c.ellipse(1550, 1040, 650, 505, -0.06, 0, Math.PI * 2);
  c.fill();

  c.fillStyle = '#5e5248';
  c.beginPath();
  c.ellipse(1550, 1015, 515, 385, -0.04, 0, Math.PI * 2);
  c.fill();

  c.fillStyle = '#403834';
  c.beginPath();
  c.ellipse(1550, 995, 345, 245, -0.05, 0, Math.PI * 2);
  c.fill();

  c.strokeStyle = 'rgba(28, 22, 18, 0.45)';
  c.lineWidth = 8;
  for (const [rx, ry, offY] of [
    [610, 470, 36],
    [470, 345, 18],
    [315, 220, -2],
  ]) {
    c.beginPath();
    c.ellipse(1550, 1005 + offY, rx, ry, -0.05, 0.25, Math.PI - 0.25);
    c.stroke();
  }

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

        c.fillStyle = onMtn ? 'rgba(66, 54, 44, 0.52)' : 'rgba(140, 102, 58, 0.38)';
        c.beginPath();
        c.ellipse(bx + jx, by + jy, rx + 5, ry + 4, seeded(seed) * Math.PI, 0, Math.PI * 2);
        c.fill();

        c.fillStyle = onMtn ? 'rgba(130, 111, 88, 0.72)' : 'rgba(196, 162, 109, 0.65)';
        c.beginPath();
        c.ellipse(bx + jx * 0.6, by + jy * 0.6, rx, ry, seeded(seed + 5) * Math.PI, 0, Math.PI * 2);
        c.fill();

        if (onMtn && s % 2 === 0) {
          c.fillStyle = 'rgba(84, 72, 62, 0.65)';
          c.beginPath();
          c.ellipse(
            bx + (seeded(seed + 7) - 0.5) * 20,
            by + (seeded(seed + 8) - 0.5) * 14,
            7 + seeded(seed + 9) * 5,
            4 + seeded(seed + 10) * 3,
            seeded(seed + 6),
            0,
            Math.PI * 2,
          );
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

  // Caldera crater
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

  // Oasis Village + Birth-Tree landmark
  c.fillStyle = '#5e7e49';
  c.beginPath();
  c.ellipse(POIS.village.x, POIS.village.y, 145, 95, 0, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#3b8da8';
  c.beginPath();
  c.ellipse(POIS.village.x - 10, POIS.village.y + 8, 34, 20, 0, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#75b8cc';
  c.lineWidth = 3;
  c.stroke();

  // Birth-Tree at edge of oasis
  const btX = POIS.village.x - 105;
  const btY = POIS.village.y + 22;
  c.fillStyle = '#4e3726';
  roundRect(c, btX - 7, btY - 8, 14, 28, 3);
  c.fillStyle = '#3e6e48';
  c.beginPath();
  c.arc(btX, btY - 16, 26, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#5f9a61';
  c.beginPath();
  c.arc(btX - 6, btY - 22, 16, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#f0bd65';
  for (const [fx, fy] of [
    [-10, -12],
    [8, -20],
    [2, -8],
  ]) {
    c.beginPath();
    c.arc(btX + fx, btY + fy, 3.8, 0, Math.PI * 2);
    c.fill();
  }

  for (const h of [
    { x: POIS.village.x - 70, y: POIS.village.y - 36 },
    { x: POIS.village.x + 12, y: POIS.village.y - 52 },
    { x: POIS.village.x + 76, y: POIS.village.y + 8 },
    { x: POIS.village.x - 54, y: POIS.village.y + 44 },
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

  // Caldera entrance archway
  c.fillStyle = '#1b1817';
  c.beginPath();
  c.ellipse(POIS.caldera.x, POIS.caldera.y, 50, 32, 0, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = '#e07234';
  c.lineWidth = 6;
  c.stroke();

  // Wide River pier
  const pyPier = riverY(POIS.river.x);
  c.fillStyle = '#6f4e32';
  roundRect(c, POIS.river.x - 28, pyPier - 45, 56, 72, 4);
  c.strokeStyle = '#432d1c';
  c.lineWidth = 3;
  for (let y = pyPier - 36; y < pyPier + 22; y += 12) {
    c.beginPath();
    c.moveTo(POIS.river.x - 28, y);
    c.lineTo(POIS.river.x + 28, y);
    c.stroke();
  }

  // Western cliffs
  c.fillStyle = '#6d543c';
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(WEST_LIMIT_X, 0);
  for (let y = 0; y <= WORLD_H; y += 60) c.lineTo(WEST_LIMIT_X - 18 + Math.sin(y * 0.015) * 28, y);
  c.lineTo(0, WORLD_H);
  c.closePath();
  c.fill();

  // Northern ridge
  c.fillStyle = '#433d3a';
  c.fillRect(0, 0, WORLD_W, NORTH_LIMIT_Y + 40);
  for (let x = -40; x < WORLD_W + 120; x += 110) {
    const peakH = 110 + seeded(x) * 140;
    const base = northY(x) + 38;
    c.fillStyle = '#312c29';
    c.beginPath();
    c.moveTo(x - 115, base);
    c.lineTo(x, base - peakH);
    c.lineTo(x + 115, base);
    c.closePath();
    c.fill();
    c.fillStyle = '#5c534d';
    c.beginPath();
    c.moveTo(x - 115, base);
    c.lineTo(x, base - peakH);
    c.lineTo(x + 12, base);
    c.closePath();
    c.fill();
    c.fillStyle = '#b9b2aa';
    c.beginPath();
    c.moveTo(x - 32, base - peakH * 0.72);
    c.lineTo(x, base - peakH);
    c.lineTo(x + 28, base - peakH * 0.74);
    c.lineTo(x + 4, base - peakH * 0.65);
    c.closePath();
    c.fill();
  }

  // Eastern Wall + Towers + Gate
  c.fillStyle = '#56504b';
  c.fillRect(WALL_X, 0, WORLD_W - WALL_X, WORLD_H);
  c.fillStyle = '#7c746c';
  c.fillRect(WALL_X - 10, 0, 38, WORLD_H);
  c.fillStyle = '#403b37';
  for (let y = 20; y < WORLD_H; y += 52) c.fillRect(WALL_X - 16, y, 16, 26);
  for (const ty of [620, 1020, 1400, 1780]) {
    c.fillStyle = '#49433f';
    roundRect(c, WALL_X - 36, ty - 42, 76, 84, 8);
    c.fillStyle = '#6d655d';
    roundRect(c, WALL_X - 28, ty - 34, 60, 68, 6);
  }
  const gateY = POIS.gate.y;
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
  c.fillStyle = '#e0a93e';
  roundRect(c, WALL_X - 10, gateY - 12, 22, 22, 4);
  c.strokeStyle = '#e0a93e';
  c.lineWidth = 4;
  c.beginPath();
  c.arc(WALL_X + 1, gateY - 12, 8, Math.PI, Math.PI * 2);
  c.stroke();

  for (const o of OBSTACLES) drawStaticObstacle(c, o);
  c.restore();
  return terrainCanvas;
}

export function WorldCanvas({
  active,
  resetKey,
  incarnation,
  hp,
  maxHp,
  coreLabel,
  frameText,
  onEnterCaldera,
}: WorldCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeRef = useRef(active);
  const onEnterRef = useRef(onEnterCaldera);
  const [locationLabel, setLocationLabel] = useState('Oasis Village');
  const [promptInfo, setPromptInfo] = useState<{ text: string; interactable: boolean; kind: PoiDef['id'] | 'locked' } | null>(null);

  activeRef.current = active;
  onEnterRef.current = onEnterCaldera;

  const worldStateRef = useRef<{
    terrain: HTMLCanvasElement | null;
    fog: HTMLCanvasElement | null;
    fogCtx: CanvasRenderingContext2D | null;
    explored: Uint8Array;
    cam: { x: number; y: number };
    player: { x: number; y: number; r: number; speed: number; face: { x: number; y: number } };
    keys: Record<string, boolean>;
    moveTarget: { x: number; y: number } | null;
    stuckTime: number;
    time: number;
    near: PoiDef['id'] | null;
    lockedMsgTimer: number;
    smoke: Array<{ age: number; life: number; ox: number; drift: number; sz: number }>;
    particles: Array<{ x: number; y: number; s: number; spd: number; phase: number }>;
    w: number;
    h: number;
  }>({
    terrain: null,
    fog: null,
    fogCtx: null,
    explored: new Uint8Array(EX_COLS * Math.ceil(WORLD_H / 80)),
    cam: { x: 0, y: 0 },
    player: { x: 860, y: 1580, r: 14, speed: 245, face: { x: 1, y: -0.2 } },
    keys: {},
    moveTarget: null,
    stuckTime: 0,
    time: 0,
    near: null,
    lockedMsgTimer: 0,
    smoke: Array.from({ length: 14 }, (_, i) => ({
      age: (i / 14) * 5.2,
      life: 5.2 + seeded(i * 19) * 1.4,
      ox: (seeded(i * 7 + 2) - 0.5) * 140,
      drift: 18 + seeded(i * 11) * 16,
      sz: 24 + seeded(i * 13) * 26,
    })),
    particles: Array.from({ length: 28 }, (_, i) => ({
      x: seeded(i * 11 + 5) * WORLD_W,
      y: seeded(i * 11 + 9) * WORLD_H,
      s: 1.5 + seeded(i * 7) * 2.2,
      spd: 12 + seeded(i * 13) * 18,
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

    const rCells = Math.ceil(radius / 80);
    const cx = Math.floor(wx / 80);
    const cy = Math.floor(wy / 80);
    const rows = Math.ceil(WORLD_H / 80);
    for (let dy = -rCells; dy <= rCells; dy++) {
      for (let dx = -rCells; dx <= rCells; dx++) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx >= 0 && ny >= 0 && nx < EX_COLS && ny < rows && Math.hypot(dx * 80, dy * 80) <= radius) {
          s.explored[ny * EX_COLS + nx] = 1;
        }
      }
    }
  }, []);

  const handleInteract = useCallback(() => {
    if (!activeRef.current) return;
    const s = worldStateRef.current;
    if (s.near === 'caldera') {
      sound.click();
      onEnterRef.current();
    } else if (s.near === 'gate') {
      sound.hit();
      s.lockedMsgTimer = 2.6;
      setPromptInfo({
        text: 'This gate is sealed. A key may wait within the Caldera.',
        interactable: false,
        kind: 'locked',
      });
    }
  }, []);

  // Reset player position when returning from Caldera or starting a new life
  useEffect(() => {
    if (resetKey <= 0) return;
    const s = worldStateRef.current;
    s.player.x = POIS.caldera.x - 10;
    s.player.y = POIS.caldera.y + 62;
    s.moveTarget = null;
    revealFog(s.player.x, s.player.y, FOG_RADIUS + 30);
    const vw = s.w / CAM_ZOOM;
    const vh = s.h / CAM_ZOOM;
    s.cam.x = Math.max(0, Math.min(WORLD_W - vw, s.player.x - vw / 2));
    s.cam.y = Math.max(0, Math.min(WORLD_H - vh, s.player.y - vh / 2));
  }, [resetKey, revealFog]);

  // Reset back to Birth-Tree Oasis on new incarnation
  useEffect(() => {
    const s = worldStateRef.current;
    s.player.x = POIS.village.x;
    s.player.y = POIS.village.y;
    s.moveTarget = null;
    if (s.fogCtx && s.fog) {
      s.fogCtx.globalCompositeOperation = 'source-over';
      s.fogCtx.fillStyle = 'rgba(13, 15, 18, 0.94)';
      s.fogCtx.fillRect(0, 0, s.fog.width, s.fog.height);
      s.explored.fill(0);
      revealFog(s.player.x, s.player.y, FOG_RADIUS + 60);
    }
  }, [incarnation, revealFog]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const s = worldStateRef.current;
    if (!s.terrain) s.terrain = buildTerrainCanvas();
    if (!s.fog) {
      const fog = document.createElement('canvas');
      fog.width = Math.round(WORLD_W * FOG_SCALE);
      fog.height = Math.round(WORLD_H * FOG_SCALE);
      const fctx = fog.getContext('2d')!;
      fctx.fillStyle = 'rgba(13, 15, 18, 0.94)';
      fctx.fillRect(0, 0, fog.width, fog.height);
      s.fog = fog;
      s.fogCtx = fctx;
      revealFog(s.player.x, s.player.y, FOG_RADIUS + 60);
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
      if (x < WEST_LIMIT_X + s.player.r || x > WALL_X - 24 - s.player.r) return true;
      if (y < northY(x) + 34 + s.player.r || y > riverY(x) - 10 - s.player.r) return true;
      const inCrater =
        ((x - CRATER.x) / (CRATER.rx + s.player.r - 12)) ** 2 + ((y - CRATER.y) / (CRATER.ry + s.player.r - 8)) ** 2 < 1;
      if (inCrater) return true;
      if (isMountainZone(x, y)) {
        const atEntrance = Math.hypot(x - POIS.caldera.x, y - POIS.caldera.y) < 82;
        if (!atEntrance && !nearAnyRoad(x, y, 40)) return true;
      }
      if (nearAnyLava(x, y, 10 + s.player.r)) return true;
      return OBSTACLES.some((o) => o.solid && Math.hypot(x - o.x, y - o.y) < o.r * 0.8 + s.player.r);
    };

    const isExploredAt = (wx: number, wy: number) => {
      const cx = Math.floor(wx / 80);
      const cy = Math.floor(wy / 80);
      const rows = Math.ceil(WORLD_H / 80);
      if (cx < 0 || cy < 0 || cx >= EX_COLS || cy >= rows) return false;
      return s.explored[cy * EX_COLS + cx] === 1;
    };

    let lastLoc = '';
    let lastNear: PoiDef['id'] | null = null;
    let raf = 0;
    let lastT = performance.now();

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;
      if (!activeRef.current || !s.terrain || !s.fog) return;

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
            if (s.stuckTime > 0.3) {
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

      let near: PoiDef['id'] | null = null;
      for (const p of Object.values(POIS)) {
        if (Math.hypot(s.player.x - p.x, s.player.y - p.y) < p.r) {
          near = p.id;
          break;
        }
      }
      s.near = near;

      if (near !== lastNear && s.lockedMsgTimer <= 0) {
        lastNear = near;
        if (near) {
          const info = POIS[near];
          setPromptInfo({ text: info.prompt, interactable: info.interactable, kind: info.id });
        } else {
          setPromptInfo(null);
        }
      }

      let locName = 'Ashlands Desert';
      if (near) locName = POIS[near].label;
      else if (isMountainZone(s.player.x, s.player.y)) locName = 'Caldera Slopes';
      else if (s.player.y > riverY(s.player.x) - 130) locName = 'Wide Riverbank';
      else if (s.player.x > WALL_X - 180) locName = 'Eastern Wall';
      if (locName !== lastLoc) {
        lastLoc = locName;
        setLocationLabel(locName);
      }

      // Draw
      ctx.clearRect(0, 0, s.w, s.h);
      ctx.save();
      ctx.scale(CAM_ZOOM, CAM_ZOOM);
      ctx.translate(-s.cam.x, -s.cam.y);

      ctx.drawImage(s.terrain, 0, 0, WORLD_W, WORLD_H);

      // Animated Wide River
      ctx.fillStyle = '#255c78';
      ctx.beginPath();
      ctx.moveTo(0, WORLD_H);
      for (let x = 0; x <= WORLD_W; x += 36) ctx.lineTo(x, riverY(x));
      ctx.lineTo(WORLD_W, WORLD_H);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#4f9cb5';
      ctx.lineWidth = 24;
      ctx.beginPath();
      for (let x = 0; x <= WORLD_W; x += 36) {
        if (x === 0) ctx.moveTo(x, riverY(x) + 8);
        else ctx.lineTo(x, riverY(x) + 8);
      }
      ctx.stroke();

      ctx.strokeStyle = 'rgba(205, 240, 255, 0.35)';
      ctx.lineWidth = 3;
      const startX = Math.max(0, Math.floor(s.cam.x / 120) * 120 - 120);
      const endX = Math.min(WORLD_W, s.cam.x + viewW + 120);
      for (let x = startX; x < endX; x += 120) {
        const off = (s.time * 48) % 120;
        const wx = x + off;
        const wy = riverY(wx) + 60 + Math.sin(wx * 0.015) * 18;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx + 38, wy);
        ctx.stroke();
      }

      // Pulsing lava rivers
      const pulse = 0.85 + Math.sin(s.time * 3.5) * 0.15;
      for (const r of LAVA_RIVERS) {
        ctx.strokeStyle = '#9e3819';
        ctx.lineWidth = 18;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(r[0].x, r[0].y);
        for (let i = 1; i < r.length; i++) ctx.lineTo(r[i].x, r[i].y);
        ctx.stroke();
        ctx.strokeStyle = `rgba(255, 166, 64, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 7;
        ctx.stroke();
      }

      // Floating embers / desert dust
      ctx.fillStyle = 'rgba(255, 228, 175, 0.45)';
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
        const sx = CRATER.x + sf.ox + Math.sin(sf.age * 1.4) * 18 + t * sf.drift * 2;
        const sy = CRATER.y - 12 - t * 155;
        const r = sf.sz * (0.75 + t * 1.35);
        const alpha = (1 - t) * 0.44 * Math.min(1, t * 4);
        ctx.fillStyle = `rgba(72, 66, 64, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // POI markers
      const styles: Record<PoiDef['id'], { color: string; icon: string }> = {
        village: { color: '#f2e2b3', icon: '⌂' },
        caldera: { color: '#ff8a3d', icon: '▲' },
        gate: { color: '#e6c26e', icon: '⛨' },
        river: { color: '#6ec4e0', icon: '≈' },
      };
      const mp = 1 + Math.sin(s.time * 4) * 0.08;
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const p of Object.values(POIS)) {
        const st = styles[p.id];
        const dist = Math.hypot(s.player.x - p.x, s.player.y - p.y);
        const markerY = p.y - 36 + Math.sin(s.time * 3 + p.x * 0.01) * 3;
        ctx.save();
        ctx.translate(p.x, markerY);
        ctx.scale(mp, mp);
        ctx.fillStyle = 'rgba(18, 16, 14, 0.84)';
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

        if (dist < 260) {
          const alpha = Math.max(0, Math.min(1, (260 - dist) / 70));
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.font = 'bold 20px system-ui';
          const tw = ctx.measureText(p.label).width;
          ctx.fillStyle = 'rgba(16, 14, 12, 0.86)';
          roundRect(ctx, p.x - tw / 2 - 12, markerY - 46, tw + 24, 30, 6);
          ctx.strokeStyle = st.color;
          ctx.lineWidth = 1.6;
          ctx.strokeRect(p.x - tw / 2 - 12, markerY - 46, tw + 24, 30);
          ctx.fillStyle = '#f8f0dc';
          ctx.fillText(p.label, p.x, markerY - 31);
          ctx.restore();
        }
      }
      ctx.restore();

      // Fog of war
      ctx.drawImage(s.fog, 0, 0, WORLD_W, WORLD_H);
      ctx.restore();

      // Minimap
      const mw = 132;
      const mh = Math.round(mw * (WORLD_H / WORLD_W));
      const mx = s.w - mw - 16;
      const my = 16;
      const sx = mw / WORLD_W;
      const sy = mh / WORLD_H;

      ctx.save();
      ctx.fillStyle = 'rgba(18, 15, 13, 0.9)';
      roundRect(ctx, mx - 4, my - 4, mw + 8, mh + 8, 8);
      ctx.strokeStyle = 'rgba(180, 140, 100, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(mx - 4, my - 4, mw + 8, mh + 8);
      ctx.drawImage(s.terrain, mx, my, mw, mh);
      ctx.drawImage(s.fog, mx, my, mw, mh);

      const pinColors: Record<PoiDef['id'], string> = {
        village: '#f2e2b3',
        caldera: '#ff7e36',
        gate: '#e6c26e',
        river: '#6ec4e0',
      };
      for (const p of Object.values(POIS)) {
        if (!isExploredAt(p.x, p.y)) continue;
        ctx.fillStyle = pinColors[p.id];
        ctx.beginPath();
        ctx.arc(mx + p.x * sx, my + p.y * sy, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#ffe066';
      ctx.beginPath();
      ctx.arc(mx + s.player.x * sx, my + s.player.y * sy, 3.5, 0, Math.PI * 2);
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
        x: Math.max(WEST_LIMIT_X, Math.min(WALL_X - 28, wx)),
        y: Math.max(NORTH_LIMIT_Y, Math.min(WORLD_H - 120, wy)),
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

        {/* Subtle top-left location & compass readout */}
        <div className="pointer-events-none absolute top-4 left-4 flex items-center gap-2.5 rounded-lg border border-amber-200/15 bg-[#120f0d]/85 px-3 py-2 backdrop-blur-sm">
          <Compass className="h-4 w-4 text-amber-400" />
          <div className="leading-tight">
            <div className="font-display text-xs tracking-wider text-amber-100 uppercase">N ↑ Caldera</div>
            <div className="text-[11px] text-stone-400">{locationLabel}</div>
          </div>
        </div>

        {/* Bottom prompt & interaction button */}
        <div className="pointer-events-none absolute inset-x-0 bottom-5 flex flex-col items-center gap-2.5 px-4">
          {promptInfo && (
            <div className="flex items-center gap-2 rounded-lg border border-amber-300/30 bg-[#120f0d]/90 px-4 py-2 text-xs text-amber-100 shadow-lg backdrop-blur-sm">
              {promptInfo.kind === 'locked' || promptInfo.kind === 'gate' ? (
                <Lock className="h-3.5 w-3.5 text-amber-400" />
              ) : promptInfo.kind === 'caldera' ? (
                <Mountain className="h-3.5 w-3.5 text-orange-400" />
              ) : (
                <Footprints className="h-3.5 w-3.5 text-stone-400" />
              )}
              <span>{promptInfo.text}</span>
            </div>
          )}
          <div className="pointer-events-auto flex items-center gap-3">
            {promptInfo?.interactable && (
              <button
                type="button"
                onClick={handleInteract}
                className="cursor-pointer rounded-lg border border-orange-400/50 bg-[#b85a24] px-5 py-2.5 text-sm font-semibold text-amber-50 shadow-lg transition hover:bg-[#cf6a2d] active:scale-[0.98]"
              >
                {promptInfo.kind === 'caldera' ? 'Enter Caldera' : 'Inspect Gate'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Clean bottom control bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-amber-200/10 bg-[#181310] px-4 py-2 text-xs text-stone-300">
        <div className="flex items-center gap-3 font-mono-num">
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
        </div>
        <div className="text-stone-400">WASD / Arrows or click to move · E to interact</div>
      </div>
    </div>
  );
}

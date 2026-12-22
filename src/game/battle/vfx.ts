import { sound } from '../audio';
import { PLAYER_SVG } from '../data/enemies';
import type { EssenceElement, Point } from '../types';

function getVfxLayer(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  let layer = document.getElementById('battleVfx');
  if (!layer) {
    layer = document.createElement('div');
    layer.id = 'battleVfx';
    document.body.appendChild(layer);
  }
  return layer;
}

function cellRect(x: number, y: number): { cx: number; cy: number; size: number } | null {
  if (typeof document === 'undefined') return null;
  const el = document.querySelector(`[data-battle-cell="${x},${y}"]`);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, size: r.width };
}

export function shakeBattleGrid() {
  if (typeof document === 'undefined') return;
  const grid = document.getElementById('battleGrid');
  if (!grid) return;
  grid.classList.remove('shake');
  void grid.offsetWidth;
  grid.classList.add('shake');
  window.setTimeout(() => grid.classList.remove('shake'), 300);
}

export function spawnMoveTrail(svgOrGlyph: string, points: Point[]) {
  if (!points || points.length < 2) return;
  const layer = getVfxLayer();
  if (!layer) return;
  points.slice(0, -1).forEach((pt, idx) => {
    const pos = cellRect(pt.x, pt.y);
    if (!pos) return;
    const el = document.createElement('div');
    el.className = 'vfx-node vfx-trail';
    el.style.left = `${pos.cx}px`;
    el.style.top = `${pos.cy}px`;
    el.style.width = `${Math.round(pos.size)}px`;
    el.style.height = `${Math.round(pos.size)}px`;
    el.style.animationDelay = `${idx * 50}ms`;
    if (svgOrGlyph.startsWith('<svg')) el.innerHTML = svgOrGlyph;
    else el.textContent = svgOrGlyph;
    layer.appendChild(el);
    window.setTimeout(() => el.remove(), 460 + idx * 50);
  });
}

export function spawnVfx(
  kind: 'slash' | 'impact' | 'explosion' | 'fire' | 'shield' | 'smoke' | 'heal' | 'quake' | 'splash' | 'cyclone',
  x: number,
  y: number,
  color?: string,
) {
  const pos = cellRect(x, y);
  const layer = getVfxLayer();
  if (!pos || !layer) return;
  const el = document.createElement('div');
  el.className = `vfx-node vfx-${kind}`;
  el.style.left = `${pos.cx}px`;
  el.style.top = `${pos.cy}px`;
  const scale =
    kind === 'quake'
      ? 2.6
      : kind === 'explosion'
        ? 1.35
        : kind === 'smoke' || kind === 'cyclone' || kind === 'splash'
          ? 1.25
          : kind === 'shield'
            ? 1.1
            : kind === 'heal'
              ? 1.15
              : 1.0;
  const sz = Math.round(pos.size * scale);
  el.style.width = `${sz}px`;
  el.style.height = `${sz}px`;
  if (color) el.style.setProperty('--vfx-c', color);

  if (kind === 'slash') {
    el.innerHTML = `<svg viewBox="0 0 64 64"><path d="M10 54 Q34 32 54 10" stroke="${color || '#7cf0ff'}" stroke-width="6" stroke-linecap="round" fill="none"/><path d="M14 50 Q34 32 50 14" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" fill="none"/></svg>`;
  } else if (kind === 'fire') {
    el.innerHTML = `<svg viewBox="0 0 64 64" width="${Math.round(sz * 0.72)}" height="${Math.round(sz * 0.72)}"><path d="M32 6 Q52 26 46 46 Q41 58 32 58 Q23 58 18 46 Q12 26 32 6 Z" fill="#ff6b2b"/><path d="M32 20 Q42 32 38 48 Q32 54 26 48 Q22 32 32 20 Z" fill="#ffd166"/></svg>`;
  } else if (kind === 'splash') {
    el.innerHTML = `<svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="18" fill="none" stroke="${color || '#38bdf8'}" stroke-width="4" opacity="0.9"/><path d="M16 26 Q32 10 48 26 M12 38 Q32 54 52 38" fill="none" stroke="#bae6fd" stroke-width="3" stroke-linecap="round"/><circle cx="14" cy="18" r="3" fill="#7dd3fc"/><circle cx="50" cy="18" r="3" fill="#7dd3fc"/><circle cx="20" cy="50" r="2.6" fill="#38bdf8"/><circle cx="46" cy="50" r="2.6" fill="#38bdf8"/></svg>`;
  } else if (kind === 'cyclone') {
    el.innerHTML = `<svg viewBox="0 0 64 64"><path d="M32 10 C48 10 54 26 42 34 C32 40 20 34 22 24 C24 16 36 16 40 24" fill="none" stroke="${color || '#5eead4'}" stroke-width="4.2" stroke-linecap="round"/><path d="M16 44 C26 56 48 52 52 36" fill="none" stroke="#ccfbf1" stroke-width="3" stroke-linecap="round"/></svg>`;
  }

  layer.appendChild(el);
  const ttl =
    kind === 'quake'
      ? 580
      : kind === 'explosion'
        ? 540
        : kind === 'smoke' || kind === 'cyclone' || kind === 'splash'
          ? 520
          : kind === 'fire' || kind === 'heal'
            ? 500
            : 400;
  window.setTimeout(() => el.remove(), ttl);
}

export function spawnProjectile(
  kind: 'magma' | 'arrow' | 'kunai' | 'lob' | 'water_jet' | 'gale_bolt',
  from: Point,
  to: Point,
  color?: string,
) {
  const a = cellRect(from.x, from.y);
  const b = cellRect(to.x, to.y);
  const layer = getVfxLayer();
  if (!a || !b || !layer) return;
  const el = document.createElement('div');
  el.className = `vfx-node vfx-proj ${kind}`;
  el.style.left = '0px';
  el.style.top = '0px';
  if (color) el.style.setProperty('--vfx-c', color);

  if (kind === 'arrow') {
    el.innerHTML =
      '<svg viewBox="0 0 36 14"><line x1="2" y1="7" x2="28" y2="7" stroke="#f5e6c8" stroke-width="2.5" stroke-linecap="round"/><polygon points="26,2 36,7 26,12" fill="#d9e4f5"/><line x1="2" y1="7" x2="8" y2="3" stroke="#ff6b57" stroke-width="2"/><line x1="2" y1="7" x2="8" y2="11" stroke="#ff6b57" stroke-width="2"/></svg>';
  } else if (kind === 'kunai') {
    el.innerHTML =
      '<svg viewBox="0 0 32 12"><circle cx="3.5" cy="6" r="2.2" fill="none" stroke="#94a3b8" stroke-width="1.6"/><line x1="5.7" y1="6" x2="12" y2="6" stroke="#475569" stroke-width="2.6" stroke-linecap="round"/><polygon points="11.5,1.8 31,6 11.5,10.2 14,6" fill="#cbd5e1" stroke="#64748b" stroke-width="0.9"/><line x1="14.5" y1="6" x2="29" y2="6" stroke="#f8fafc" stroke-width="0.9" opacity="0.85"/></svg>';
  } else if (kind === 'water_jet') {
    el.innerHTML =
      '<svg viewBox="0 0 38 14"><path d="M2 7 Q14 2 28 7 Q14 12 2 7 Z" fill="#38bdf8"/><path d="M12 7 L36 7" stroke="#e0f2fe" stroke-width="3" stroke-linecap="round"/></svg>';
  } else if (kind === 'gale_bolt') {
    el.innerHTML =
      '<svg viewBox="0 0 38 16"><path d="M2 10 Q16 2 34 8 Q18 14 2 10 Z" fill="none" stroke="#5eead4" stroke-width="3" stroke-linecap="round"/><path d="M8 5 Q22 8 34 8" fill="none" stroke="#ccfbf1" stroke-width="2" stroke-linecap="round"/></svg>';
  }

  layer.appendChild(el);

  if (kind === 'lob') {
    const distPx = Math.hypot(b.cx - a.cx, b.cy - a.cy);
    const arcH = Math.max(38, Math.min(92, distPx * 0.42));
    const frames: Keyframe[] = [];
    const steps = 8;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = a.cx + (b.cx - a.cx) * t;
      const y = a.cy + (b.cy - a.cy) * t - 4 * arcH * t * (1 - t);
      const sc = 0.8 + 0.55 * (4 * t * (1 - t));
      frames.push({
        transform: `translate(${x}px,${y}px) translate(-50%,-50%) scale(${sc.toFixed(2)})`,
        opacity: 1,
      });
    }
    if (el.animate) {
      const anim = el.animate(frames, { duration: 300, easing: 'linear', fill: 'forwards' });
      anim.onfinish = () => el.remove();
    } else {
      el.remove();
    }
    return;
  }

  const angle = (Math.atan2(b.cy - a.cy, b.cx - a.cx) * 180) / Math.PI;
  if (el.animate) {
    const anim = el.animate(
      [
        { transform: `translate(${a.cx}px,${a.cy}px) translate(-50%,-50%) rotate(${angle}deg) scale(0.9)`, opacity: 1 },
        { transform: `translate(${b.cx}px,${b.cy}px) translate(-50%,-50%) rotate(${angle}deg) scale(1)`, opacity: 1 },
      ],
      { duration: 220, easing: 'ease-out', fill: 'forwards' },
    );
    anim.onfinish = () => el.remove();
  } else {
    el.remove();
  }
}

export function spawnJumpArc(from: Point, to: Point, onHideChange: (hidden: boolean) => void) {
  const a = cellRect(from.x, from.y);
  const b = cellRect(to.x, to.y);
  const layer = getVfxLayer();
  if (!a || !b || !layer) return;
  const el = document.createElement('div');
  el.className = 'vfx-node vfx-jumper';
  el.style.left = '0px';
  el.style.top = '0px';
  el.style.width = `${Math.round(a.size)}px`;
  el.style.height = `${Math.round(a.size)}px`;
  el.innerHTML = PLAYER_SVG;
  layer.appendChild(el);
  if (!el.animate) {
    el.remove();
    return;
  }

  const distPx = Math.hypot(b.cx - a.cx, b.cy - a.cy);
  const arcH = Math.max(46, Math.min(120, distPx * 0.5));
  const duration = Math.round(Math.max(280, Math.min(440, 220 + distPx * 0.75)));
  const steps = 10;
  const frames: Keyframe[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = a.cx + (b.cx - a.cx) * t;
    const y = a.cy + (b.cy - a.cy) * t - 4 * arcH * t * (1 - t);
    const sc = 1 + 0.35 * (4 * t * (1 - t));
    frames.push({
      transform: `translate(${x}px,${y}px) translate(-50%,-50%) scale(${sc.toFixed(2)})`,
      opacity: 1,
    });
  }

  onHideChange(true);
  let landed = false;
  const land = () => {
    if (landed) return;
    landed = true;
    el.remove();
    onHideChange(false);
    spawnVfx('impact', to.x, to.y, '#d4b483');
  };
  const anim = el.animate(frames, { duration, easing: 'linear', fill: 'forwards' });
  anim.onfinish = land;
  anim.oncancel = land;
}

interface VfxProfile {
  proj?: 'magma' | 'arrow' | 'kunai' | 'water_jet' | 'gale_bolt';
  hit: 'slash' | 'impact' | 'explosion' | 'fire' | 'smoke' | 'heal' | 'quake' | 'splash' | 'cyclone';
  color: string;
  shake: boolean;
  quake?: boolean;
}

const ELEMENT_VFX_COLOR: Record<EssenceElement, string> = {
  fire: '#ff6b2b',
  earth: '#e7b84b',
  water: '#38bdf8',
  wind: '#5eead4',
};

function attackVfxProfile(
  name: string,
  meta?: { line?: boolean; lob?: boolean; element?: EssenceElement },
): VfxProfile {
  const n = name.toLowerCase();
  const applyEl = (prof: VfxProfile): VfxProfile =>
    meta?.element ? { ...prof, color: ELEMENT_VFX_COLOR[meta.element] } : prof;

  if (n.includes('jade judgement')) {
    return { proj: 'gale_bolt', hit: 'explosion', color: '#6ee7b7', shake: true };
  }
  if (n.includes('eruption') || n.includes('blast') || n.includes('bomb') || n.includes('charge') || n.includes('crown flare')) {
    return applyEl({ hit: 'explosion', color: '#ff6b2b', shake: true });
  }
  if (n.includes('hydro') || n.includes('undertow') || n.includes('squall') || n.includes('tidal')) {
    return applyEl({ proj: 'water_jet', hit: 'splash', color: '#38bdf8', shake: false });
  }
  if (n.includes('geyser') || n.includes('cloudburst')) {
    return applyEl({ hit: 'splash', color: '#38bdf8', shake: n.includes('geyser') });
  }
  if (n.includes('cyclone') || n.includes('gust') || n.includes('vacuum') || n.includes('backdraft') || n.includes('gale')) {
    return applyEl({ proj: n.includes('vacuum') || n.includes('backdraft') || n.includes('gale') ? 'gale_bolt' : undefined, hit: 'cyclone', color: '#5eead4', shake: false });
  }
  if (n.includes('firestorm') || n.includes('cinder') || n.includes('flame')) {
    return applyEl({ proj: meta?.line ? 'magma' : undefined, hit: 'fire', color: '#fb923c', shake: true });
  }
  if (n.includes('magma')) return applyEl({ proj: 'magma', hit: 'fire', color: '#ff6b2b', shake: true });
  if (n.includes('flare')) return applyEl({ proj: 'magma', hit: 'fire', color: '#ff8c42', shake: false });
  if (n.includes('scald') || n.includes('smoke') || n.includes('ash cloud') || n.includes('ash bomb')) {
    return applyEl({ hit: 'smoke', color: '#cbd5e1', shake: false });
  }
  if (n.includes('mend') || n.includes('heal') || n.includes('breath')) return { hit: 'heal', color: '#52bd84', shake: false };
  if (n.includes('mud') || n.includes('bog') || n.includes('gas')) return applyEl({ proj: n.includes('bog') ? 'water_jet' : undefined, hit: 'impact', color: '#84cc16', shake: false });
  if (n.includes('kunai')) {
    return applyEl({ proj: 'kunai', hit: 'slash', color: '#cbd5e1', shake: false });
  }
  if (n.includes('arrow') || n.includes('shot') || meta?.line) {
    return applyEl({ proj: meta?.element === 'water' ? 'water_jet' : meta?.element === 'wind' ? 'gale_bolt' : meta?.element === 'fire' ? 'magma' : 'arrow', hit: 'impact', color: '#ffd166', shake: false });
  }
  if (n.includes('boulder') || n.includes('stone') || n.includes('rock') || n.includes('summit')) {
    return applyEl({ hit: 'impact', color: '#d4b483', shake: true });
  }
  if (n.includes('slash') || n.includes('shard') || n.includes('stab') || n.includes('lunge') || n.includes('thrust') || n.includes('cleave')) {
    return applyEl({ hit: 'slash', color: n.includes('shard') ? '#fb7185' : n.includes('slash') ? '#fb923c' : '#7cf0ff', shake: false });
  }
  if (n.includes('tremor') || n.includes('quake')) {
    return applyEl({ hit: 'quake', color: '#e6b86a', shake: true, quake: true });
  }
  if (n.includes('crush') || n.includes('slam')) {
    return applyEl({ hit: 'impact', color: '#f0b93c', shake: true });
  }
  return applyEl({ hit: 'impact', color: '#ffd166', shake: false });
}

export function playAttackVfx(
  name: string,
  from: Point | null,
  tiles: Point[],
  meta?: { line?: boolean; lob?: boolean; element?: EssenceElement },
) {
  if (!tiles.length) return;
  const p = attackVfxProfile(name, meta);
  const target = tiles[0];
  if (p.hit === 'explosion') sound.explosion();
  else if (p.hit === 'fire' || p.proj === 'magma') sound.fire();
  else if (p.hit === 'slash' || p.hit === 'cyclone') sound.slash();
  else if (p.hit === 'heal' || p.hit === 'splash') sound.heal();
  else sound.hit();

  if (p.quake) {
    const origin = from || target;
    spawnVfx('quake', origin.x, origin.y, p.color);
    window.setTimeout(() => spawnVfx('quake', origin.x, origin.y, '#c99b59'), 110);
    if (p.shake) shakeBattleGrid();
  } else if (meta?.lob && from) {
    spawnProjectile('lob', from, target, p.color);
    window.setTimeout(() => {
      tiles.forEach((t) => spawnVfx(p.hit, t.x, t.y, p.color));
      if (p.shake) shakeBattleGrid();
    }, 285);
  } else if (p.proj && from) {
    spawnProjectile(p.proj, from, target, p.color);
    window.setTimeout(() => {
      tiles.forEach((t) => spawnVfx(p.hit, t.x, t.y, p.color));
      if (p.shake) shakeBattleGrid();
    }, 210);
  } else {
    tiles.forEach((t) => spawnVfx(p.hit, t.x, t.y, p.color));
    if (p.shake) shakeBattleGrid();
  }
}

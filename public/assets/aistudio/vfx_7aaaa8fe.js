// Efeitos visuais do combate (camada sobreposta ao DOM, não some quando render() roda).
(() => {
  const B = RG.battle;
  const { G, ctx, PLAYER_SVG, fill } = B;

  function getVfxLayer() {
    let layer = document.getElementById('battleVfx');
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'battleVfx';
      document.body.appendChild(layer);
    }
    return layer;
  }

  function cellRect(x, y) {
    if (!ctx.mountEl) return null;
    const el = ctx.mountEl.querySelector('[data-x="' + x + '"][data-y="' + y + '"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, size: r.width };
  }

  function shakeGrid() {
    if (!ctx.mountEl) return;
    const grid = ctx.mountEl.querySelector('.grid');
    if (!grid) return;
    grid.classList.remove('shake');
    void grid.offsetWidth;
    grid.classList.add('shake');
    setTimeout(() => grid.classList.remove('shake'), 300);
  }

  function spawnMoveTrail(emoji, points) {
    if (!points || points.length < 2) return;
    const layer = getVfxLayer();
    // Deixa rastro em todas as casas anteriores ao destino final
    points.slice(0, -1).forEach((pt, idx) => {
      const pos = cellRect(pt.x, pt.y);
      if (!pos) return;
      const el = document.createElement('div');
      el.className = 'vfx-node vfx-trail';
      el.style.left = pos.cx + 'px';
      el.style.top = pos.cy + 'px';
      el.style.width = Math.round(pos.size) + 'px';
      el.style.height = Math.round(pos.size) + 'px';
      el.style.animationDelay = (idx * 55) + 'ms';
      if (emoji && emoji.startsWith('<svg')) el.innerHTML = emoji; else el.textContent = emoji;
      layer.appendChild(el);
      setTimeout(() => el.remove(), 480 + idx * 55);
    });
  }

  function spawnVfx(kind, x, y, color) {
    const pos = cellRect(x, y);
    if (!pos) return;
    const layer = getVfxLayer();
    const el = document.createElement('div');
    el.className = 'vfx-node vfx-' + kind;
    el.style.left = pos.cx + 'px';
    el.style.top = pos.cy + 'px';
    const scale = kind === 'quake' ? 2.6 : kind === 'explosion' ? 1.35 : kind === 'smoke' ? 1.25 : kind === 'shield' ? 1.1 : kind === 'heal' ? 1.15 : 1.0;
    const sz = Math.round(pos.size * scale);
    el.style.width = sz + 'px';
    el.style.height = sz + 'px';
    if (color) el.style.setProperty('--vfx-c', color);

    if (kind === 'slash') {
      el.innerHTML = '<svg viewBox="0 0 64 64"><path d="M10 54 Q34 32 54 10" stroke="' + (color || '#7cf0ff') + '" stroke-width="6" stroke-linecap="round" fill="none"/><path d="M14 50 Q34 32 50 14" stroke="#ffffff" stroke-width="2.5" stroke-linecap="round" fill="none"/></svg>';
    } else if (kind === 'fire') {
      el.textContent = '🔥';
    }

    layer.appendChild(el);
    const ttl = kind === 'quake' ? 580 : kind === 'explosion' ? 540 : kind === 'smoke' ? 560 : (kind === 'fire' || kind === 'heal') ? 500 : 400;
    setTimeout(() => el.remove(), ttl);
  }

  function spawnProjectile(kind, from, to, color) {
    const a = cellRect(from.x, from.y);
    const b = cellRect(to.x, to.y);
    if (!a || !b) return;
    const layer = getVfxLayer();
    const el = document.createElement('div');
    el.className = 'vfx-node vfx-proj ' + kind;
    el.style.left = '0px';
    el.style.top = '0px';
    if (color) el.style.setProperty('--vfx-c', color);

    if (kind === 'arrow') {
      el.innerHTML = '<svg viewBox="0 0 36 14"><line x1="2" y1="7" x2="28" y2="7" stroke="#f5e6c8" stroke-width="2.5" stroke-linecap="round"/><polygon points="26,2 36,7 26,12" fill="#d9e4f5"/><line x1="2" y1="7" x2="8" y2="3" stroke="#ff6b57" stroke-width="2"/><line x1="2" y1="7" x2="8" y2="11" stroke="#ff6b57" stroke-width="2"/></svg>';
    } else if (kind === 'rock') {
      el.textContent = '🪨';
    }

    layer.appendChild(el);

    if (kind === 'lob') {
      const distPx = Math.hypot(b.cx - a.cx, b.cy - a.cy);
      const arcH = Math.max(38, Math.min(92, distPx * 0.42));
      const frames = [];
      const steps = 8;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = a.cx + (b.cx - a.cx) * t;
        const y = a.cy + (b.cy - a.cy) * t - 4 * arcH * t * (1 - t);
        const sc = 0.8 + 0.55 * (4 * t * (1 - t));
        frames.push({
          transform: 'translate(' + x + 'px,' + y + 'px) translate(-50%,-50%) scale(' + sc.toFixed(2) + ')',
          opacity: 1
        });
      }
      if (el.animate) {
        const anim = el.animate(frames, { duration: 310, easing: 'linear', fill: 'forwards' });
        anim.onfinish = () => el.remove();
      } else {
        el.remove();
      }
      return;
    }

    const angle = Math.atan2(b.cy - a.cy, b.cx - a.cx) * 180 / Math.PI;
    const dur = 240;
    if (el.animate) {
      const anim = el.animate([
        { transform: 'translate(' + a.cx + 'px,' + a.cy + 'px) translate(-50%,-50%) rotate(' + angle + 'deg) scale(0.9)', opacity: 1 },
        { transform: 'translate(' + b.cx + 'px,' + b.cy + 'px) translate(-50%,-50%) rotate(' + angle + 'deg) scale(1)', opacity: 1 }
      ], { duration: dur, easing: 'ease-out', fill: 'forwards' });
      anim.onfinish = () => el.remove();
    } else {
      el.remove();
    }
  }

  // Pulo/Jato: o próprio boneco voa em arco (como o projétil de lob) da casa de origem até o destino.
  function spawnJumpArc(from, to) {
    const a = cellRect(from.x, from.y);
    const b = cellRect(to.x, to.y);
    if (!a || !b) return;
    const layer = getVfxLayer();
    const el = document.createElement('div');
    el.className = 'vfx-node vfx-jumper';
    el.style.left = '0px';
    el.style.top = '0px';
    el.style.width = Math.round(a.size) + 'px';
    el.style.height = Math.round(a.size) + 'px';
    el.innerHTML = PLAYER_SVG;
    layer.appendChild(el);
    if (!el.animate) { el.remove(); return; }

    const distPx = Math.hypot(b.cx - a.cx, b.cy - a.cy);
    const arcH = Math.max(46, Math.min(120, distPx * 0.5));
    const duration = Math.round(Math.max(300, Math.min(480, 240 + distPx * 0.8)));
    const steps = 10;
    const frames = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = a.cx + (b.cx - a.cx) * t;
      const y = a.cy + (b.cy - a.cy) * t - 4 * arcH * t * (1 - t);
      const sc = 1 + 0.35 * (4 * t * (1 - t));
      frames.push({
        transform: 'translate(' + x + 'px,' + y + 'px) translate(-50%,-50%) scale(' + sc.toFixed(2) + ')',
        opacity: 1
      });
    }

    // Enquanto o boneco está no ar, a casa de destino não desenha o sprite parado.
    G.jumpHide = true;
    let landed = false;
    const land = () => {
      if (landed) return;
      landed = true;
      el.remove();
      G.jumpHide = false;
      spawnVfx('impact', to.x, to.y, '#d4b483');
      B.render();
    };
    const anim = el.animate(frames, { duration, easing: 'linear', fill: 'forwards' });
    anim.onfinish = land;
    anim.oncancel = land;
  }

  function attackVfxProfile(name, meta) {
    const n = (name || '').toLowerCase();
    if (n.includes('erupção') || n.includes('explosão') || n.includes('bomba') || n.includes('carga')) {
      return { hit: 'explosion', color: '#ff6b2b', shake: true };
    }
    if (n.includes('magma')) {
      return { proj: 'magma', hit: 'fire', color: '#ff6b2b', shake: true };
    }
    if (n.includes('labareda')) {
      return { proj: 'magma', hit: 'fire', color: '#ff8c42', shake: false };
    }
    if (n.includes('fumaça') || n.includes('nuvem')) {
      return { hit: 'smoke', color: '#cbd5e1', shake: false };
    }
    if (n.includes('cura')) {
      return { hit: 'heal', color: '#4cc582', shake: false };
    }
    if (n.includes('gás')) {
      return { hit: 'impact', color: '#70e07b', shake: false };
    }
    if (n.includes('flecha') || n.includes('tiro') || n.includes('disparo') || meta?.line) {
      return { proj: 'arrow', hit: 'impact', color: '#ffd166', shake: false };
    }
    if (n.includes('rocha') || n.includes('pedra')) {
      return { proj: 'rock', hit: 'impact', color: '#d4b483', shake: true };
    }
    if (n.includes('corte') || n.includes('golpe') || n.includes('estocada') || n.includes('rasgar') || n.includes('estilhaç') || n.includes('chuva de flechas') || n.includes('punhalada') || n.includes('investida')) {
      return { hit: 'slash', color: n.includes('rasgar') ? '#ff5d6c' : '#7cf0ff', shake: false };
    }
    if (n.includes('tremor')) {
      return { hit: 'quake', color: '#e6b86a', shake: true, quake: true };
    }
    if (n.includes('esmagar')) {
      return { hit: 'impact', color: '#f0b93c', shake: true };
    }
    return { hit: 'impact', color: '#ffd166', shake: false };
  }

  function playAttackVfx(name, from, tiles, meta) {
    if (!tiles || !tiles.length) return;
    const p = attackVfxProfile(name, meta);
    const target = tiles[0];
    const isLob = !!(meta && meta.lob);
    if (p.quake) {
      const origin = from || target;
      spawnVfx('quake', origin.x, origin.y, p.color);
      setTimeout(() => spawnVfx('quake', origin.x, origin.y, '#c99b59'), 110);
      if (p.shake) shakeGrid();
    } else if (isLob && from) {
      spawnProjectile('lob', from, target, p.color);
      setTimeout(() => {
        tiles.forEach((t) => spawnVfx(p.hit, t.x, t.y, p.color));
        if (p.shake) shakeGrid();
      }, 295);
    } else if (p.proj && from) {
      spawnProjectile(p.proj, from, target, p.color);
      setTimeout(() => {
        tiles.forEach((t) => spawnVfx(p.hit, t.x, t.y, p.color));
        if (p.shake) shakeGrid();
      }, 210);
    } else {
      tiles.forEach((t) => spawnVfx(p.hit, t.x, t.y, p.color));
      if (p.shake) shakeGrid();
    }
  }

  Object.assign(B, { getVfxLayer, cellRect, shakeGrid, spawnMoveTrail, spawnVfx, spawnProjectile, spawnJumpArc, attackVfxProfile, playAttackVfx });
})();

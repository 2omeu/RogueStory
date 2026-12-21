// Interface do combate: renderização do tabuleiro, mão de cartas, avisos de reação e eventos.
(() => {
  const B = RG.battle;
  const { N, PLAYER_MAX_HP, MOVES, ATKS, OBS, G, FOES, ctx, foeAvatar, PLAYER_SVG, dd, stTxt, spd } = B;

  function intentWho(a) {
    const f = G.foes.find((o) => o.u === a.foe);
    return f ? FOES[f.t].e + ' ' : '';
  }

  function reactionNote(a) {
    const sel = G.sel;
    const rm = G.reactionMove;
    if (sel && sel.type === 'mv' && MOVES[sel.k].kind === 'barrier') {
      if (!MOVES[sel.k].rock) {
        return ' · <b class="ok">absorve até ' + MOVES[sel.k].block + '</b>';
      }
      if (a.lob) return ' · <b class="bad">✗ passa por cima da pedra (lob)</b>';
      const src = G.foes.find((f) => f.u === a.foe);
      if (a.line || (a.r || 1) > 1) return ' · <b class="ok">✓ pedra bloqueia o ataque</b>';
      if (src && dd(src, G.p) <= 1) return ' · <b class="ok">✓ empurra inimigo e bloqueia</b>';
      return ' · <b class="ok">cria pedra na frente</b>';
    }
    const hits = (pos) => a.tiles.some((t) => t.x === pos.x && t.y === pos.y);
    const pending = rm ? { to: { x: rm.x, y: rm.y }, v: spd(G.p, B.selDef(rm).v) } : null;
    const chain = pending ? [...G.reactionMoves, pending] : G.reactionMoves;

    if (!chain.length) {
      if (sel && sel.type === 'mv' && MOVES[sel.k].v) {
        const d = B.selDef(sel);
        const v = spd(G.p, d.v);
        const blk = d.block ? ' · <b class="ok">defende D-' + d.block + '</b>' : '';
        return v >= a.v
          ? ' · <b class="ok">rápida o bastante (V-' + v + ') ✓</b>'
          : ' · <b class="bad">lenta (V-' + v + ') ✗</b>' + blk;
      }
      return hits(G.p) ? ' · <b class="bad">atinge sua casa</b>' : ' · <b class="ok">não atinge sua casa</b>';
    }

    if (!hits(B.posAtImpact(a, pending))) return ' · <b class="ok">✓ escapa</b>';
    const slowest = Math.min(...chain.map((m) => m.v));
    return chain.some((m) => m.v < a.v)
      ? ' · <b class="bad">✗ lento demais (V-' + slowest + ')</b>'
      : ' · <b class="bad">✗ ainda atinge a casa</b>';
  }

  function render() {
    if (!ctx.mountEl || !G.p) return;
    const sel = G.sel;
    const selD = sel ? B.selDef(sel) : null;
    const hasChain = G.reactionMoves.length > 0;
    const chainTxt = G.reactionMoves.map((m) => 'V-' + m.v).join(' → ');
    const aimInfo = (sel && sel.type === 'at' && G.aim && G.phase === 'player') ? B.atkTiles(ATKS[sel.k], G.aim.x, G.aim.y) : { tiles: [], path: [] };
    const aimTiles = aimInfo.tiles;
    let gridHtml = '';

    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const k = x + ',' + y;
        let cls = 'cell' + ((x + y) % 2 ? ' alt' : '');
        let h = '';
        if (
          sel &&
          !(sel.type === 'mv' && selD.kind === 'barrier' && (G.phase === 'reaction' || !selD.rock)) &&
          (sel.type === 'mv' ? B.validMv(x, y, selD) : B.validAt(x, y, selD))
        ) cls += ' opt ' + sel.type;
        if (G.attacks.some((a) => a.path.some((t) => t.x === x && t.y === y))) cls += ' trajectory';
        if (G.attacks.some((a) => a.tiles.some((t) => t.x === x && t.y === y))) cls += ' impact';
        if (G.flash[k]) cls += ' f-' + G.flash[k];
        if (G.fire[k]) { cls += ' fire'; h += '<span class="fireTurns">' + G.fire[k] + '</span>'; }
        if (G.smoke && G.smoke[k]) { cls += ' smoke'; h += '<span class="smokeTurns">' + G.smoke[k] + '</span>'; }
        if (aimTiles.some((t) => t.x === x && t.y === y)) cls += ' aim';
        if (aimInfo.path.some((t) => t.x === x && t.y === y)) cls += ' trajectory';
        if (G.p.x === x && G.p.y === y) h += (G.jumpHide ? '' : PLAYER_SVG) + '<i>' + Math.max(0, G.p.hp) + '</i>' + (stTxt(G.p.st) ? '<span class="st">' + stTxt(G.p.st) + '</span>' : '');
        if (G.reactionMove && G.reactionMove.x === x && G.reactionMove.y === y) cls += ' preview';
        const f = G.foes.find((q) => q.x === x && q.y === y);
        const ob = G.obs.find((o) => o.x === x && o.y === y);
        if (ob) { cls += ' obs'; h += OBS[ob.t].e + '<i>' + ob.hp + '</i>'; }
        if (f) h += foeAvatar(f) + '<i>' + f.hp + '</i>' + (f.armor > 0 ? '<span class="armorBadge">🛡️' + f.armor + '</span>' : '') + (stTxt(f.st) ? '<span class="st">' + stTxt(f.st) + '</span>' : '');
        G.floats.filter((q) => q.x === x && q.y === y).forEach((q) => { h += '<span class="fl ' + q.cls + '">' + q.txt + '</span>'; });
        gridHtml += '<div class="' + cls + '" data-x="' + x + '" data-y="' + y + '">' + h + '</div>';
      }
    }

    const pips = Array.from({ length: G.max }, (_, i) => '<span class="pip ' + (i < G.en ? 'on' : '') + '"></span>').join('');
    const hand = (type, deckObj, defs) => deckObj.hand.map((c) => {
      const base = defs[c.k];
      const isSel = !!(sel && sel.u === c.u);
      const d = isSel && sel.en ? selD : base;
      const isWalk = c.u === 'walk';
      const isBarrier = d.kind === 'barrier';
      const disabled = (isWalk && G.walkUsed) || base.c > G.en || G.phase === 'enemy' || (isBarrier && !d.rock && G.phase !== 'reaction') || (G.phase === 'reaction' && (type !== 'mv' || (!isBarrier && !d.v)));
      const canRecycle = (G.phase === 'player' || (G.phase === 'reaction' && G.attacks.length > 0)) && !G.recycledThisTurn && G.en < G.max;
      const detail = isBarrier
        ? (d.rock ? 'ergue pedra ' + d.rockHp + ' HP (alc. ' + d.r + ')' : 'D-' + d.block + (d.counter ? ' · devolve' : ''))
        : (type === 'mv'
          ? 'mov. ' + d.r + ' · V-' + d.v + (d.block ? ' D-' + d.block : '') + (d.fixed ? ' · fixa' : '')
          : 'alc. ' + d.r + ' · dano ' + d.d + ' · V-' + d.v + (d.a ? ' · área' : '') + (d.shape === 'cone' ? ' · funil' : (d.shape === 'T' ? ' · em T' : (d.line ? ' · reta' : ''))) + (d.push ? ' · empurra ' + d.push : '') + (d.pull ? ' · puxa ' + d.pull : '') + (d.st ? ' · ' + stTxt(d.st) : ''));
      return '<div class="handItem"><button type="button" class="card ' + type + (isWalk ? ' walk' : '') + (disabled ? ' dis' : '') + (isSel ? ' sel' : '') + (isSel && sel.en ? ' energized' : '') + '" data-t="' + type + '" data-u="' + c.u + '"><span class="c">' + d.c + '</span><b>' + d.n + '</b>' + (isWalk ? '' : '<small>' + detail + '</small>') + '</button>'
        + ((G.phase === 'player' || G.phase === 'reaction') && !isWalk ? '<button type="button" class="recycle" data-r="' + type + '" data-ru="' + c.u + '" ' + (canRecycle ? '' : 'disabled') + '>♻ +1 energia</button>' : '')
        + '</div>';
    }).join('');

    // Botão Energizar: aparece com uma carta selecionada (ou esquiva em preparo) que possa ser energizada.
    const eTarget = G.reactionMove || G.sel;
    let energizeBtn = '';
    if (eTarget && !G.over) {
      const eBase = (eTarget.type === 'mv' ? MOVES : ATKS)[eTarget.k];
      if (B.canEnergize(eTarget.type, eBase, G.phase)) {
        const hint = eTarget.type === 'at' ? 'dano +1' : (G.phase === 'reaction' ? 'velocidade +1' : 'distância +1');
        const afford = eTarget.en || eBase.c + 1 <= G.en;
        energizeBtn = '<button type="button" class="energize' + (eTarget.en ? ' on' : '') + '" id="energize"' + (afford ? '' : ' disabled') + '>⚡ '
          + (eTarget.en ? 'Energizado' : 'Energizar') + ' · ' + hint + ' · custo +1</button>';
      }
    }

    ctx.mountEl.innerHTML =
      '<h1>Combate · turno ' + G.turn + '</h1>'
      + '<div class="row">❤️ ' + Math.max(0, G.p.hp) + '/' + PLAYER_MAX_HP + (stTxt(G.p.st) ? ' · ' + stTxt(G.p.st) : '') + '<div class="bar"><i style="width:' + Math.max(0, G.p.hp) * (100 / PLAYER_MAX_HP) + '%"></i></div></div>'
      + '<div class="row">⚡<div class="pips">' + pips + '</div><span class="lab" style="margin:0">+' + G.reg + ' por turno</span></div>'
      + '<div class="grid">' + gridHtml + '</div>'
      + ((G.phase === 'reaction' || G.phase === 'enemyResponse')
        ? (G.phase === 'reaction'
          ? G.attacks.map((a) => '<div class="intent">' + intentWho(a) + a.name + ' · dano ' + a.d + ' · velocidade ' + a.v + (a.st ? ' · ' + stTxt(a.st) : '') + reactionNote(a) + '</div>').join('')
          : '<div class="intent">' + (G.pendingPlayerAttack ? G.pendingPlayerAttack.name + ' · dano ' + G.pendingPlayerAttack.damage + ' · velocidade ' + G.pendingPlayerAttack.speed : '') + '</div>')
        : '')
      + energizeBtn
      + (G.phase === 'reaction'
        ? ((G.reactionGuard > 0 || hasChain)
            ? '<div class="intent"><b class="ok">'
              + (G.reactionGuard > 0 ? '🛡️ Escudo: D-' + G.reactionGuard : '')
              + (G.reactionGuard > 0 && hasChain ? ' · ' : '')
              + (hasChain ? '🏃 Cadeia: ' + chainTxt : '')
              + (G.counterPower > 0 ? ' · Contra-ataque: ' + G.counterPower : '')
              + '</b></div>'
            : '')
          + (G.reactionMove ? '<button type="button" class="go" id="confirm">Confirmar ' + MOVES[G.reactionMove.k].n + (G.reactionMove.en ? ' ⚡' : '') + (MOVES[G.reactionMove.k].block ? ' (+D-' + MOVES[G.reactionMove.k].block + ')' : '') + '</button>' : '')
          + (G.sel && G.sel.type === 'mv' && MOVES[G.sel.k].kind === 'barrier' ? '<button type="button" class="go" id="confirmBarrier">' + (MOVES[G.sel.k].rock ? 'Usar Muralha' : 'Somar ' + MOVES[G.sel.k].n + ' (+D-' + MOVES[G.sel.k].block + ')') + '</button>' : '')
          + '<button type="button" class="go sec" id="accept">' + ((G.reactionGuard > 0 || hasChain) ? 'Resolver ataques' + (G.reactionGuard > 0 ? ' (com D-' + G.reactionGuard + ')' : '') : 'Receber ataques sem esquivar') + '</button>'
        : '')
      + (G.phase === 'player' && sel && sel.type === 'at' && G.aim ? '<button type="button" class="go" id="confirmAtk">Confirmar ' + ATKS[sel.k].n + '</button>' : '')
      + (G.over
        ? '<div class="end">' + (G.over === 'win' ? 'Vitória!' : 'Derrota') + '</div><button type="button" class="go ' + (G.over === 'win' ? 'win' : 'lose') + '" id="leave">' + (G.over === 'win' ? 'Retornar à caverna' : 'Sair da caverna') + '</button>'
        : (G.phase === 'player' ? '<button type="button" class="go" id="end">Encerrar turno</button>' : ''))
      + '<div class="deckMeta"><span>Mov.: ' + G.mv.draw.length + ' no deck</span><span>' + G.mv.disc.length + ' no descarte</span></div>'
      + '<div class="hand">' + hand('mv', { hand: [{ k: 'andar', u: 'walk' }, ...G.mv.hand] }, MOVES) + '</div>'
      + '<div class="deckMeta"><span>Atq.: ' + G.at.draw.length + ' no deck</span><span>' + G.at.disc.length + ' no descarte</span></div>'
      + '<div class="hand">' + hand('at', G.at, ATKS) + '</div>'
      + '<div class="log">' + G.log.slice(-10).reverse().map((l, i) => (i ? l : '<b>' + l + '</b>')).join('<br>') + '</div>';

    bindUI();
  }

  function bindUI() {
    ctx.mountEl.querySelectorAll('[data-x]').forEach((el) => { el.onclick = () => B.tap(Number(el.dataset.x), Number(el.dataset.y)); });
    ctx.mountEl.querySelectorAll('[data-t]').forEach((el) => { el.onclick = () => B.pick(el.dataset.t, el.dataset.u === 'walk' ? 'walk' : Number(el.dataset.u)); });
    ctx.mountEl.querySelectorAll('[data-r]').forEach((el) => { el.onclick = () => B.recycleCard(el.dataset.r, Number(el.dataset.ru)); });
    const accept = ctx.mountEl.querySelector('#accept'); if (accept) accept.onclick = B.acceptHit;
    const barrier = ctx.mountEl.querySelector('#confirmBarrier'); if (barrier) barrier.onclick = B.confirmBarrier;
    const confirm = ctx.mountEl.querySelector('#confirm'); if (confirm) confirm.onclick = B.confirmReactionMove;
    const ca = ctx.mountEl.querySelector('#confirmAtk'); if (ca) ca.onclick = B.confirmAttack;
    const en = ctx.mountEl.querySelector('#energize'); if (en) en.onclick = B.toggleEnergize;
    const end = ctx.mountEl.querySelector('#end'); if (end) end.onclick = B.endTurn;
    const leave = ctx.mountEl.querySelector('#leave');
    if (leave) leave.onclick = () => ctx.onFinish({ result: G.over, hp: Math.max(0, G.p.hp) });
  }

  Object.assign(B, { intentWho, reactionNote, render, bindUI });
})();

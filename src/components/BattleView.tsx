import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  ArrowRightFromLine,
  ArrowUpRight,
  Ban,
  Clock,
  Cloud,
  Crosshair,
  Droplet,
  Droplets,
  EyeOff,
  Flame,
  Grid2x2,
  Heart,
  Mountain,
  Recycle,
  RotateCcw,
  ScrollText,
  Shield,
  ShieldOff,
  Skull,
  Sparkles,
  Swords,
  TrendingDown,
  Undo2,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import {
  applyEnergizeAtk,
  applyEnergizeMove,
  BattleController,
  canEnergize,
  ENERGIZE_COST,
  posAtImpact,
  projectedPlayerPos,
  selAtkDef,
  selMoveDef,
  validAt,
  validMv,
} from '../game/battle/engine';
import { effectiveRange, entityName, foeAvatar, isTotallyBlinded, obsAt, smokeAt, statusEntries } from '../game/battle/core';
import { atkTiles, firstObsBetween, hasSmokeBetween } from '../game/battle/terrain';
import { ATKS, cardElementAffinity, GRID_SIZE, MOVES, OBS, PLAYER_MAX_HP, STATUS_META } from '../game/data/cards';
import { BASALT_SVG, PLAYER_SVG, STALAGMITE_SVG } from '../game/data/enemies';
import { FORGE_ITEMS, scaleWeakByGrade } from '../game/data/progression';
import { svgToDataUri } from '../game/svg';
import type { BattleStartOptions, BattleState, EssenceElement, ForgeItemInstance, HandCard, Point, StagedReactionAction, StatusKey } from '../game/types';

function StatusIcon({ status, className = 'h-2.5 w-2.5' }: { status: StatusKey; className?: string }) {
  if (status === 'slow') return <Clock className={className} />;
  if (status === 'stunned') return <Ban className={className} />;
  if (status === 'bleeding') return <Droplet className={className} />;
  if (status === 'poisoned') return <Skull className={className} />;
  if (status === 'blinded') return <EyeOff className={className} />;
  return <TrendingDown className={className} />;
}

interface BattleViewProps {
  options: BattleStartOptions;
  maxHp?: number;
  depth?: number;
  isDebug?: boolean;
  onWin: (
    remainingHp: number,
    foesDefeated: number,
    initialFoeKeys: string[],
    remainingItems: ForgeItemInstance[],
    cardsPlayed: number,
  ) => void;
  onLose: (foesDefeated: number) => void;
  onExitDebug?: () => void;
  onEncounterFoes?: (foeKeys: string[]) => void;
}

const playerAvatarUri = svgToDataUri(PLAYER_SVG);
const basaltUri = svgToDataUri(BASALT_SVG);
const stalagmiteUri = svgToDataUri(STALAGMITE_SVG);

const DOUBLE_CLICK_MS = 450;

const ELEMENT_CARD_STYLES: Record<EssenceElement | 'neutral', { idle: string; selected: string; stripe: string }> = {
  fire: {
    idle: 'border-orange-500/45 bg-[#251713] hover:border-orange-400',
    selected: 'border-orange-300 bg-[#3a2016] shadow-[0_0_16px_rgba(251,146,60,0.35)]',
    stripe: '#fb923c',
  },
  earth: {
    idle: 'border-amber-500/40 bg-[#231d15] hover:border-amber-300',
    selected: 'border-amber-300 bg-[#33291b] shadow-[0_0_16px_rgba(231,184,75,0.32)]',
    stripe: '#e7b84b',
  },
  water: {
    idle: 'border-sky-500/45 bg-[#142029] hover:border-sky-300',
    selected: 'border-sky-300 bg-[#182e3d] shadow-[0_0_16px_rgba(56,189,248,0.35)]',
    stripe: '#38bdf8',
  },
  wind: {
    idle: 'border-teal-500/45 bg-[#132220] hover:border-teal-300',
    selected: 'border-teal-300 bg-[#17322e] shadow-[0_0_16px_rgba(94,234,212,0.35)]',
    stripe: '#5eead4',
  },
  neutral: {
    idle: 'border-stone-700/80 bg-[#211b17] hover:border-amber-400/50',
    selected: 'border-sky-400 bg-[#1e2d3f] shadow-[0_0_14px_rgba(107,157,242,0.3)]',
    stripe: '',
  },
};

export function BattleView({
  options,
  maxHp = PLAYER_MAX_HP,
  depth = 1,
  isDebug = false,
  onWin,
  onLose,
  onExitDebug,
  onEncounterFoes,
}: BattleViewProps) {
  const controllerRef = useRef<BattleController | null>(null);
  const lastTileTapRef = useRef<{ x: number; y: number; at: number } | null>(null);
  const lastBarrierTapRef = useRef<{ u: number; at: number } | null>(null);
  const onEncounterFoesRef = useRef(onEncounterFoes);
  onEncounterFoesRef.current = onEncounterFoes;
  const [G, setG] = useState<BattleState | null>(null);
  const [hoverTile, setHoverTile] = useState<Point | null>(null);
  const [mobileInfoOpen, setMobileInfoOpen] = useState<boolean>(false);

  useEffect(() => {
    const ctrl = new BattleController(options, (snap) => setG(snap));
    controllerRef.current = ctrl;
    setG({ ...ctrl.G });
    onEncounterFoesRef.current?.(ctrl.G.initialFoeKeys);
    return () => {
      ctrl.dispose();
      controllerRef.current = null;
    };
  }, [options]);

  const ctrl = controllerRef.current;

  const derived = useMemo(() => {
    if (!G) return null;
    const projPos = projectedPlayerPos(G);
    const hasStagedMove = G.stagedReactions.some((r) => r.kind === 'move');

    const mvSet = new Set<string>();
    const atSet = new Set<string>();
    const trajSet = new Set<string>();
    const impactSet = new Set<string>();
    const previewSet = new Set<string>();
    const ghostPathSet = new Set<string>();

    // Show staged reaction paths on the board
    G.stagedReactions.forEach((act) => {
      if (act.kind === 'move') {
        act.path.forEach((p) => ghostPathSet.add(`${p.x},${p.y}`));
      }
    });

    if (G.sel && G.sel.type === 'mv' && !G.over && (G.phase === 'player' || G.phase === 'reaction')) {
      const m = selMoveDef(G, G.sel);
      const origin = G.phase === 'reaction' ? projPos : G.p;
      if (G.phase !== 'reaction' || m.kind !== 'barrier') {
        for (let y = 0; y < GRID_SIZE; y++) {
          for (let x = 0; x < GRID_SIZE; x++) {
            if (validMv(G, x, y, m, origin)) mvSet.add(`${x},${y}`);
          }
        }
      }
    }

    if (G.sel && G.sel.type === 'at' && G.phase === 'player' && !G.over) {
      const a = selAtkDef(G, G.sel);
      for (let y = 0; y < GRID_SIZE; y++) {
        for (let x = 0; x < GRID_SIZE; x++) {
          if (validAt(G, x, y, a)) atSet.add(`${x},${y}`);
        }
      }
      // Aimed tile takes priority; otherwise live hover preview on desktop
      const previewTarget =
        G.aim ?? (hoverTile && atSet.has(`${hoverTile.x},${hoverTile.y}`) ? hoverTile : null);
      if (previewTarget) {
        const res = atkTiles(G, a, previewTarget.x, previewTarget.y);
        res.path.forEach((p) => trajSet.add(`${p.x},${p.y}`));
        res.tiles.forEach((p) => previewSet.add(`${p.x},${p.y}`));
      }
    }

    if (G.phase === 'reaction' && G.attacks.length) {
      G.attacks.forEach((a) => {
        if (a.line) {
          a.path.forEach((p) => trajSet.add(`${p.x},${p.y}`));
          if (a.path.length) impactSet.add(`${a.path[a.path.length - 1].x},${a.path[a.path.length - 1].y}`);
        } else {
          a.tiles.forEach((p) => impactSet.add(`${p.x},${p.y}`));
        }
      });
    }

    const atkPreviews = G.attacks.map((a) => {
      const src = G.foes.find((f) => f.u === a.foe);
      const pos = posAtImpact(G, a);
      const slowDodge = G.reactionMoves.some((m) => m.v < a.v);
      let status = 'In danger';
      let safe = false;
      if (a.line) {
        const first = a.path.find(
          (t) =>
            smokeAt(G, t.x, t.y) ||
            G.foes.some((f) => f.hp > 0 && f.u !== a.foe && f.x === t.x && f.y === t.y) ||
            (pos.x === t.x && pos.y === t.y) ||
            G.obs.some((o) => o.hp > 0 && o.x === t.x && o.y === t.y),
        );
        if (first && smokeAt(G, first.x, first.y) && (first.x !== pos.x || first.y !== pos.y)) {
          status = 'Blocked (Mist)';
          safe = true;
        } else if (!first || first.x !== pos.x || first.y !== pos.y) {
          status = first ? 'Blocked' : 'Escapes ✓';
          safe = true;
        } else {
          status = slowDodge ? 'Too slow ✗' : 'Hit path';
        }
      } else {
        const smokeBlk = a.r > 1 && src && hasSmokeBetween(G, src, pos);
        const blk = !smokeBlk && !a.lob && a.r > 1 && src ? firstObsBetween(G, src, pos) : null;
        if (smokeBlk) {
          status = 'Blocked (Mist)';
          safe = true;
        } else if (blk) {
          status = `Blocked (${OBS[blk.t].n})`;
          safe = true;
        } else if (!a.tiles.some((t) => t.x === pos.x && t.y === pos.y)) {
          status = slowDodge ? 'Too slow ✗' : 'Escapes ✓';
          safe = !slowDodge;
        } else {
          status = slowDodge ? 'Too slow ✗' : `Impact V${a.v}`;
        }
      }
      return {
        a,
        srcName: src ? entityName(src) : 'Echo',
        srcAvatar: src ? svgToDataUri(foeAvatar(src)) : null,
        status,
        safe,
      };
    });

    const canRecycle =
      !G.busy &&
      !G.over &&
      !G.recycledThisTurn &&
      G.en < G.max &&
      (G.phase === 'player' || (G.phase === 'reaction' && G.attacks.length > 0));

    const canArmEnergize = !G.busy && !G.over && (G.phase === 'player' || G.phase === 'reaction');
    const canUndo = !G.busy && !G.over && (G.undoCount > 0 || !!G.sel || !!G.aim);
    const stagedBarriers = G.stagedReactions.filter((r) => r.kind === 'barrier');

    return {
      projPos,
      hasStagedMove,
      mvSet,
      atSet,
      trajSet,
      impactSet,
      previewSet,
      ghostPathSet,
      atkPreviews,
      canRecycle,
      canArmEnergize,
      canUndo,
      stagedBarriers,
    };
  }, [G, hoverTile]);

  if (!G || !derived || !ctrl) return null;

  const hpPct = Math.max(0, Math.min(100, (G.p.hp / maxHp) * 100));
  const playerStatuses = statusEntries(G.p.st);
  const playerTotallyBlinded = isTotallyBlinded(G, G.p);
  const playerCloseRangeOnly = !playerTotallyBlinded && (G.p.st.blinded ?? 0) === 1;
  const mvCards: HandCard[] = [...G.mv.hand];

  const handleTileClick = (x: number, y: number) => {
    const now = Date.now();
    const prev = lastTileTapRef.current;
    lastTileTapRef.current = { x, y, at: now };

    if (G.phase === 'reaction' && !G.busy && !G.over && G.attacks.length > 0) {
      const isDoubleTap = prev && prev.x === x && prev.y === y && now - prev.at <= DOUBLE_CLICK_MS;
      const isPlayerOrGhost =
        (derived.projPos.x === x && derived.projPos.y === y) || (G.p.x === x && G.p.y === y);
      if (isDoubleTap && !G.sel && G.stagedReactions.length > 0 && isPlayerOrGhost) {
        lastTileTapRef.current = null;
        ctrl.acceptHit();
        return;
      }
    }

    ctrl.tapCell(x, y);
  };

  const handleTileDoubleClick = (x: number, y: number) => {
    if (G.phase === 'reaction' && !G.busy && !G.over && G.attacks.length > 0 && G.stagedReactions.length > 0) {
      const isPlayerOrGhost =
        (derived.projPos.x === x && derived.projPos.y === y) || (G.p.x === x && G.p.y === y);
      if (!G.sel && isPlayerOrGhost) {
        ctrl.acceptHit();
      }
    }
  };

  const handleBarrierCardClick = (type: 'mv', u: number) => {
    if (G.recycleArmed) {
      ctrl.recycleCard(type, u);
      return;
    }
    if (G.phase === 'reaction') {
      lastBarrierTapRef.current = { u, at: Date.now() };
    }
    ctrl.pickCard(type, u);
  };

  const handleStagedBarrierClick = (u: number) => {
    if (G.busy || G.over || G.phase !== 'reaction' || !G.attacks.length) return;
    const now = Date.now();
    const prev = lastBarrierTapRef.current;
    lastBarrierTapRef.current = { u, at: now };
    if (prev && prev.u === u && now - prev.at <= DOUBLE_CLICK_MS) {
      lastBarrierTapRef.current = null;
      ctrl.acceptHit();
    }
  };

  const getCellClasses = (x: number, y: number) => {
    const k = `${x},${y}`;
    const cls = ['battle-cell', 'relative', 'aspect-square', 'flex', 'items-center', 'justify-center', 'rounded-md', 'select-none'];
    if ((x + y) % 2 === 1) cls.push('alt');
    if (obsAt(G, x, y)) cls.push('obs');
    if (G.fire[k]) cls.push('fire');
    if (smokeAt(G, x, y)) cls.push('smoke');
    if (derived.mvSet.has(k)) cls.push('opt-mv', 'cursor-pointer');
    if (derived.atSet.has(k)) cls.push('opt-at', 'cursor-pointer');
    if (derived.ghostPathSet.has(k)) cls.push('ghost-path');
    if (derived.hasStagedMove && derived.projPos.x === x && derived.projPos.y === y) cls.push('ghost-dest', 'cursor-pointer');
    if (derived.trajSet.has(k)) cls.push('trajectory');
    if (derived.impactSet.has(k)) cls.push('impact');
    if (derived.previewSet.has(k)) cls.push('preview');
    if (G.aim && G.aim.x === x && G.aim.y === y) cls.push('aim');
    if (G.flash[k] === 'p') cls.push('flash-p');
    else if (G.flash[k] === 'e') cls.push('flash-e');
    else if (G.flash[k] === 'pe') cls.push('flash-pe');
    return cls.join(' ');
  };

  const renderEnergizeAura = () => (
    <div className="energize-aura" aria-hidden="true">
      <span className="ki-base-glow" />
      <span className="ki-ground-ring" />
      <svg viewBox="0 0 100 110" className="ki-flames" aria-hidden="true">
        <defs>
          <linearGradient id="kiOuterGrad" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.92" />
            <stop offset="55%" stopColor="#fbbf24" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#fef08a" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="kiInnerGrad" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#fde047" stopOpacity="0.95" />
            <stop offset="65%" stopColor="#fef9c3" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          className="ki-flame-outer"
          d="M18 102 C12 80 18 62 24 46 C22 60 28 56 32 34 C34 50 40 44 46 16 C50 38 56 34 62 12 C64 38 72 42 74 28 C78 52 84 48 80 62 C88 72 88 88 82 102 Z"
          fill="url(#kiOuterGrad)"
        />
        <path
          className="ki-flame-inner"
          d="M28 100 C24 84 30 68 36 52 C38 64 44 58 50 28 C54 48 60 44 64 34 C66 56 72 58 72 72 C76 82 76 92 72 100 Z"
          fill="url(#kiInnerGrad)"
        />
      </svg>
    </div>
  );

  const renderWalkCard = () => {
    const base = MOVES.walk;
    const isSel = G.sel?.type === 'mv' && G.sel.u === 'walk';
    const canEnCard = canEnergize('mv', base, G.phase) && base.c + ENERGIZE_COST <= G.en;
    const showEnergized =
      !G.walkUsed &&
      !G.recycleArmed &&
      (isSel ? !!G.sel?.en : G.energizeArmed && canEnCard && (G.phase === 'player' || G.phase === 'reaction'));
    const eff = showEnergized ? applyEnergizeMove(base, G.phase) : base;
    const disabled =
      G.busy ||
      !!G.over ||
      G.walkUsed ||
      G.recycleArmed ||
      G.phase === 'enemy' ||
      G.phase === 'enemyResponse' ||
      eff.c > G.en;

    const boostedCost = showEnergized && eff.c > base.c;
    const boostedSpd = showEnergized && (eff.v ?? 0) > (base.v ?? 0);

    return (
      <button
        key="walk"
        type="button"
        disabled={disabled}
        onClick={() => ctrl.pickCard('mv', 'walk')}
        className={`relative flex flex-col rounded-xl border p-2.5 text-left transition disabled:cursor-not-allowed mobile-port:rounded-lg mobile-port:p-2 lg:p-3 ${
          isSel
            ? 'border-teal-300 bg-[#173236] shadow-[0_0_14px_rgba(45,212,191,0.32)]'
            : 'border-teal-500/55 bg-[#142325] hover:border-teal-300/80'
        } ${showEnergized && !disabled ? 'card-energized' : ''} ${disabled ? 'opacity-40' : 'cursor-pointer'}`}
      >
        <div className="flex w-full items-start justify-between gap-1.5">
          <span className="text-sm leading-tight font-semibold text-teal-50 mobile-port:text-xs">{base.n}</span>
          <span
            className={`flex shrink-0 items-center gap-0.5 font-mono-num text-xs font-bold ${
              boostedCost ? 'text-amber-300' : 'text-teal-300'
            }`}
            title="Energy Cost"
          >
            <Zap className="h-3.5 w-3.5" />
            {eff.c}
          </span>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 font-mono-num text-xs text-teal-100/90 mobile-port:mt-1.5 mobile-port:gap-x-2 mobile-port:gap-y-0.5 mobile-port:text-[11px]">
          {eff.r ? (
            <span className="flex items-center gap-1" title="Range">
              <Crosshair className="h-3.5 w-3.5 text-teal-300" />
              {eff.r}
            </span>
          ) : null}
          {eff.v ? (
            <span className={`flex items-center gap-1 ${boostedSpd ? 'font-bold text-amber-300' : ''}`} title="Speed">
              <Wind className="h-3.5 w-3.5 text-cyan-300" />
              {eff.v}
            </span>
          ) : null}
        </div>
      </button>
    );
  };

  const renderStagedBarrierCard = (act: StagedReactionAction) => {
    const base = MOVES[act.k];
    const cardUid = act.card.u as number;
    return (
      <button
        key={`staged-${cardUid}`}
        type="button"
        disabled={G.busy || !!G.over}
        onClick={() => handleStagedBarrierClick(cardUid)}
        onDoubleClick={() => ctrl.acceptHit()}
        className="card-staged flex cursor-pointer flex-col rounded-xl border bg-[#192638] p-2.5 text-left transition hover:bg-[#1f3046] disabled:opacity-50 mobile-port:rounded-lg mobile-port:p-2 lg:p-3"
      >
        <div className="flex items-start justify-between gap-1.5">
          <span className="text-sm leading-tight font-semibold text-sky-100 mobile-port:text-xs">
            {base.n}
            {act.en ? '+' : ''}
          </span>
          <span className="rounded bg-sky-500/25 px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-sky-200">
            Staged ✓
          </span>
        </div>
        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-num text-xs text-sky-100 mobile-port:mt-1.5 mobile-port:gap-x-2 mobile-port:text-[11px]">
          {act.block > 0 && (
            <span className="flex items-center gap-1" title="Defense / Block">
              <Shield className="h-3.5 w-3.5 text-emerald-300" />
              {act.block}
            </span>
          )}
          {act.counter > 0 && (
            <span className="flex items-center gap-1 text-orange-200">
              <RotateCcw className="h-3.5 w-3.5" /> {act.counter}
            </span>
          )}
          {act.rock && (
            <span className="flex items-center gap-1 text-amber-200">
              <Mountain className="h-3.5 w-3.5" /> Wall
            </span>
          )}
        </div>
        <span className="mt-2 text-[10px] text-sky-300/90">Double-click to resolve</span>
      </button>
    );
  };

  const renderMoveCard = (c: HandCard) => {
    const base = MOVES[c.k];
    const isSel = G.sel?.type === 'mv' && G.sel.u === c.u;
    const isRecyclable = G.recycleArmed && c.u !== 'walk';
    const canEnCard = canEnergize('mv', base, G.phase) && base.c + ENERGIZE_COST <= G.en;
    const showEnergized =
      !G.recycleArmed && (isSel ? !!G.sel?.en : G.energizeArmed && canEnCard && (G.phase === 'player' || G.phase === 'reaction'));
    const eff = showEnergized ? applyEnergizeMove(base, G.phase) : base;

    const hasUtility = !!(base.heal || base.cleanse || base.gainEn || base.smokeSelf);
    const blockedByPhase =
      !isRecyclable &&
      (G.phase === 'enemy' ||
        G.phase === 'enemyResponse' ||
        (G.phase === 'player' && base.kind === 'barrier' && !base.rock && !hasUtility) ||
        (G.phase === 'reaction' && base.kind !== 'barrier' && !base.v));
    const disabled = G.busy || !!G.over || (G.recycleArmed ? c.u === 'walk' : blockedByPhase || eff.c > G.en);

    const boostedCost = showEnergized && eff.c > base.c;
    const boostedSpd = showEnergized && (eff.v ?? 0) > (base.v ?? 0);
    const boostedBlk = showEnergized && (eff.block ?? 0) > (base.block ?? 0);
    const affinity = cardElementAffinity(c.k);
    const theme = ELEMENT_CARD_STYLES[affinity.primary];
    const stripeBg = affinity.secondary
      ? `linear-gradient(90deg, ${ELEMENT_CARD_STYLES[affinity.primary].stripe} 0%, ${ELEMENT_CARD_STYLES[affinity.secondary].stripe} 100%)`
      : theme.stripe;

    return (
      <button
        key={String(c.u)}
        type="button"
        disabled={disabled}
        onClick={() =>
          base.kind === 'barrier' && c.u !== 'walk'
            ? handleBarrierCardClick('mv', c.u as number)
            : ctrl.pickCard('mv', c.u)
        }
        className={`relative flex flex-col overflow-hidden rounded-xl border p-2.5 text-left transition disabled:cursor-not-allowed mobile-port:rounded-lg mobile-port:p-2 lg:p-3 ${
          isSel ? theme.selected : theme.idle
        } ${showEnergized && !disabled ? 'card-energized' : ''} ${isRecyclable && !disabled ? 'card-recyclable bg-[#14251f]' : ''} ${
          disabled ? 'opacity-45' : 'cursor-pointer'
        }`}
      >
        {stripeBg && <span aria-hidden="true" className="pointer-events-none absolute top-0 right-0 left-0 h-[2.5px]" style={{ background: stripeBg }} />}
        <div className="flex w-full items-start justify-between gap-1.5">
          <span className="text-sm leading-tight font-semibold text-stone-50 mobile-port:text-xs">{base.n}</span>
          {isRecyclable ? (
            <span className="flex min-w-[2.4rem] shrink-0 items-center justify-end gap-0.5 font-mono-num text-xs font-bold whitespace-nowrap text-emerald-300">
              <Recycle className="h-3.5 w-3.5" />+1
            </span>
          ) : (
            <span
              className={`flex min-w-[2.4rem] shrink-0 items-center justify-end gap-0.5 font-mono-num text-xs font-bold whitespace-nowrap ${
                boostedCost ? 'text-amber-300' : 'text-sky-300'
              }`}
              title="Energy Cost"
            >
              <Zap className="h-3.5 w-3.5" />
              {eff.c}
            </span>
          )}
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 font-mono-num text-xs text-stone-200 mobile-port:mt-1.5 mobile-port:gap-x-2 mobile-port:gap-y-0.5 mobile-port:text-[11px]">
          {eff.r ? (
            <span className="flex items-center gap-1" title="Range">
              <Crosshair className="h-3.5 w-3.5 text-sky-300" />
              {eff.r}
            </span>
          ) : null}
          {eff.v ? (
            <span className={`flex items-center gap-1 ${boostedSpd ? 'font-bold text-amber-300' : ''}`} title="Speed">
              <Wind className="h-3.5 w-3.5 text-cyan-300" />
              {eff.v}
            </span>
          ) : null}
          {eff.block ? (
            <span className={`flex items-center gap-1 ${boostedBlk ? 'font-bold text-amber-300' : ''}`} title="Defense / Block">
              <Shield className="h-3.5 w-3.5 text-emerald-300" />
              {eff.block}
            </span>
          ) : null}
          {eff.jump && (
            <span className="flex items-center gap-1 text-[11px] text-sky-200" title="Airborne jump over obstacles & fire">
              <ArrowUpRight className="h-3.5 w-3.5" /> Air
            </span>
          )}
          {eff.trail && (
            <span className="flex items-center gap-1 text-[11px] text-orange-300" title="Leaves fire behind">
              <Flame className="h-3.5 w-3.5" /> Trail
            </span>
          )}
          {eff.rock && (
            <span className="flex items-center gap-1 text-[11px] text-amber-200" title="Raises basalt cover">
              <Mountain className="h-3.5 w-3.5" /> Wall
            </span>
          )}
          {eff.counter && (
            <span className="flex items-center gap-1 text-[11px] text-orange-200" title="Reflects melee damage">
              <RotateCcw className="h-3.5 w-3.5" /> Reflect
            </span>
          )}
          {eff.heal && (
            <span className="flex items-center gap-1 text-[11px] text-emerald-300" title="Restores HP">
              <Heart className="h-3.5 w-3.5" /> +{eff.heal}
            </span>
          )}
          {eff.cleanse && (
            <span className="flex items-center gap-1 text-[11px] text-sky-300" title="Cleanses debuffs">
              <Droplets className="h-3.5 w-3.5" /> Cleanse
            </span>
          )}
          {eff.gainEn && (
            <span className="flex items-center gap-1 text-[11px] text-amber-300" title="Refunds Energy">
              <Zap className="h-3.5 w-3.5" /> +{eff.gainEn}
            </span>
          )}
          {(eff.smokeSelf || eff.smokeOrigin) && (
            <span className="flex items-center gap-1 text-[11px] text-slate-300" title="Leaves blinding Mist cloud">
              <Cloud className="h-3.5 w-3.5" /> Mist
            </span>
          )}
        </div>
      </button>
    );
  };

  const renderAtkCard = (c: HandCard) => {
    const base = ATKS[c.k];
    const isSel = G.sel?.type === 'at' && G.sel.u === c.u;
    const isRecyclable = G.recycleArmed;
    const canEnCard = canEnergize('at', base, G.phase) && base.c + ENERGIZE_COST <= G.en;
    const showEnergized = !G.recycleArmed && (isSel ? !!G.sel?.en : G.energizeArmed && canEnCard && G.phase === 'player');
    const eff = showEnergized ? applyEnergizeAtk(base, G.phase) : base;
    const disabled = G.busy || !!G.over || (!isRecyclable && (G.phase !== 'player' || playerTotallyBlinded || eff.c > G.en));
    const effR = effectiveRange(G.p, eff.r);

    const boostedCost = showEnergized && eff.c > base.c;
    const boostedDmg = showEnergized && eff.d > base.d;
    const affinity = cardElementAffinity(c.k);
    const theme = ELEMENT_CARD_STYLES[affinity.primary];
    const stripeBg = affinity.secondary
      ? `linear-gradient(90deg, ${ELEMENT_CARD_STYLES[affinity.primary].stripe} 0%, ${ELEMENT_CARD_STYLES[affinity.secondary].stripe} 100%)`
      : theme.stripe;

    const shapeLabel = eff.line
      ? eff.shape === 'cone'
        ? 'Cone'
        : eff.shape === 'T'
          ? 'T-Line'
          : 'Line'
      : eff.a > 0
        ? `AoE ${eff.a}`
        : eff.lob
          ? 'Arc'
          : null;

    return (
      <button
        key={String(c.u)}
        type="button"
        disabled={disabled}
        onClick={() => ctrl.pickCard('at', c.u)}
        className={`relative flex flex-col overflow-hidden rounded-xl border p-2.5 text-left transition disabled:cursor-not-allowed mobile-port:rounded-lg mobile-port:p-2 lg:p-3 ${
          isSel
            ? affinity.primary === 'neutral'
              ? 'border-orange-400 bg-[#351e18] shadow-[0_0_14px_rgba(232,100,82,0.3)]'
              : theme.selected
            : theme.idle
        } ${showEnergized && !disabled ? 'card-energized' : ''} ${isRecyclable && !disabled ? 'card-recyclable bg-[#14251f]' : ''} ${
          disabled ? 'opacity-45' : 'cursor-pointer'
        }`}
      >
        {stripeBg && <span aria-hidden="true" className="pointer-events-none absolute top-0 right-0 left-0 h-[2.5px]" style={{ background: stripeBg }} />}
        <div className="flex w-full items-start justify-between gap-1.5">
          <span className="text-sm leading-tight font-semibold text-stone-50 mobile-port:text-xs">{base.n}</span>
          {isRecyclable ? (
            <span className="flex min-w-[2.4rem] shrink-0 items-center justify-end gap-0.5 font-mono-num text-xs font-bold whitespace-nowrap text-emerald-300">
              <Recycle className="h-3.5 w-3.5" />+1
            </span>
          ) : (
            <span
              className={`flex min-w-[2.4rem] shrink-0 items-center justify-end gap-0.5 font-mono-num text-xs font-bold whitespace-nowrap ${
                boostedCost ? 'text-amber-300' : 'text-orange-300'
              }`}
              title="Energy Cost"
            >
              <Zap className="h-3.5 w-3.5" />
              {eff.c}
            </span>
          )}
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 font-mono-num text-xs text-stone-200 mobile-port:mt-1.5 mobile-port:gap-x-2 mobile-port:gap-y-0.5 mobile-port:text-[11px]">
          <span className={`flex items-center gap-1 ${boostedDmg ? 'font-bold text-amber-300' : ''}`} title="Damage">
            <Swords className="h-3.5 w-3.5 text-rose-400" />
            {eff.d}
          </span>
          <span className="flex items-center gap-1" title="Range">
            <Crosshair className="h-3.5 w-3.5 text-amber-300" />
            {effR}
          </span>
          <span className="flex items-center gap-1" title="Speed">
            <Wind className="h-3.5 w-3.5 text-cyan-300" />
            {eff.v}
          </span>
          {shapeLabel && (
            <span className="flex items-center gap-1 text-[11px] text-amber-100" title="Area / Shape">
              <Grid2x2 className="h-3.5 w-3.5 text-amber-400" />
              {shapeLabel}
            </span>
          )}
          {eff.fire && (
            <span className="flex items-center gap-1 text-[11px] text-orange-300" title="Ignites tiles">
              <Flame className="h-3.5 w-3.5" /> Fire
            </span>
          )}
          {eff.extinguish && (
            <span className="flex items-center gap-1 text-[11px] text-sky-300" title="Extinguishes fire">
              <Droplets className="h-3.5 w-3.5" /> Quench
            </span>
          )}
          {eff.smoke && (
            <span className="flex items-center gap-1 text-[11px] text-slate-300" title="Spawns blinding Mist">
              <Cloud className="h-3.5 w-3.5" /> Mist
            </span>
          )}
          {eff.heal && (
            <span className="flex items-center gap-1 text-[11px] text-emerald-300" title="Restores HP">
              <Heart className="h-3.5 w-3.5" /> +{eff.heal}
            </span>
          )}
          {eff.brk && (
            <span className="flex items-center gap-1 text-[11px] text-teal-200" title="Breaks enemy armor">
              <ShieldOff className="h-3.5 w-3.5" /> Pierce
            </span>
          )}
          {eff.push && (
            <span className="flex items-center gap-1 text-[11px] text-stone-200" title="Push distance">
              <ArrowRightFromLine className="h-3.5 w-3.5 text-amber-200" /> +{eff.push}
            </span>
          )}
          {eff.pull && (
            <span className="flex items-center gap-1 text-[11px] text-teal-200" title="Pull distance">
              <ArrowRightFromLine className="h-3.5 w-3.5 rotate-180 text-teal-300" /> Pull {eff.pull}
            </span>
          )}
          {eff.st?.stunned && (
            <span className="flex items-center gap-1 text-[11px] text-yellow-300" title="Applies Stun">
              <Ban className="h-3.5 w-3.5" /> Stun
            </span>
          )}
          {eff.st?.bleeding && (
            <span className="flex items-center gap-1 text-[11px] text-rose-300" title="Applies Bleed">
              <Droplet className="h-3.5 w-3.5" /> Bld {eff.st.bleeding}
            </span>
          )}
          {eff.st?.poisoned && (
            <span className="flex items-center gap-1 text-[11px] text-emerald-300" title="Applies Poison">
              <Droplet className="h-3.5 w-3.5" /> Psn {eff.st.poisoned}
            </span>
          )}
          {eff.st?.slow && (
            <span className="flex items-center gap-1 text-[11px] text-sky-200" title="Applies Slow">
              Slw {eff.st.slow}
            </span>
          )}
          {eff.st?.weak && (() => {
            const scaled = scaleWeakByGrade(G.mods?.gradeIndex ?? 0);
            return (
              <span
                className="flex items-center gap-1 text-[11px] text-pink-300"
                title={`Applies Weak (-${scaled.power} dmg for ${scaled.turns}t)`}
              >
                <TrendingDown className="h-3 w-3" /> Wek {scaled.turns}t (-{scaled.power})
              </span>
            );
          })()}
          {eff.st?.blinded && (
            <span className="flex items-center gap-1 text-[11px] text-slate-300" title="Applies Blind">
              <EyeOff className="h-3 w-3" /> Bln {eff.st.blinded}
            </span>
          )}
        </div>
      </button>
    );
  };

  const phaseLabel =
    G.over === 'win'
      ? 'Victory'
      : G.over === 'lose'
        ? 'Defeated'
        : G.phase === 'reaction'
          ? 'Reaction Phase'
          : G.phase === 'enemy' || G.phase === 'enemyResponse'
            ? 'Enemy Turn'
            : 'Your Turn';

  const hasIncoming = G.phase === 'reaction' && !G.over && G.attacks.length > 0;
  const activeFoes = G.foes.filter((f) => f.hp > 0);

  return (
    <div className="relative flex flex-1 flex-col overflow-hidden bg-[#120f0d] text-stone-100">
      <div id="battleVfx" aria-hidden="true" />

      {/* Top combat bar */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-amber-200/10 bg-[#181310] px-3 py-1.5 text-xs mobile-port:px-2.5 mobile-port:py-1 mobile-port:text-[11px] lg:px-4 lg:py-2.5">
        <div className="flex items-center gap-x-2 lg:gap-3">
          <span className="font-display tracking-wider whitespace-nowrap text-amber-200 uppercase">{phaseLabel}</span>
          <span className="text-stone-600">·</span>
          <span className="font-mono-num whitespace-nowrap text-stone-300">
            T<strong className="text-stone-100">{G.turn}</strong>
          </span>
          <span className="hidden text-stone-600 sm:inline mobile-port:hidden">·</span>
          <span className="hidden font-mono-num text-stone-300 sm:inline mobile-port:hidden">
            Core <strong className="text-amber-200">{G.mods?.coreLabel ?? 'Flint'}</strong>
          </span>
          {!isDebug && (
            <>
              <span className="text-stone-600 mobile-port:hidden">·</span>
              <span className="font-mono-num text-stone-400 mobile-port:hidden">D{depth}</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2.5 lg:gap-4">
          <div className="flex items-center gap-1.5 lg:gap-2">
            <Heart className="h-3.5 w-3.5 text-rose-400" />
            <div className="h-2 w-14 overflow-hidden rounded-full bg-stone-800 sm:w-24 mobile-port:w-12">
              <div className="h-full rounded-full bg-rose-500 transition-all" style={{ width: `${hpPct}%` }} />
            </div>
            <span className="font-mono-num text-amber-100">
              {G.p.hp}/{maxHp}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <Zap className="h-3.5 w-3.5 text-amber-400" />
            <span className="font-mono-num text-amber-200">
              {G.en}/{G.max}
            </span>
            <span className="text-[10px] text-stone-500">(+{G.reg})</span>
          </div>
        </div>
      </div>

      {/* Main 3-column battle layout on PC; zero-scroll responsive layouts on mobile portrait & landscape */}
      <div className="battle-arena grid flex-1 grid-cols-1 gap-2.5 overflow-y-auto p-2.5 lg:grid-cols-[minmax(330px,1fr)_250px_380px] lg:gap-3.5 lg:p-3.5 xl:grid-cols-[minmax(360px,1fr)_272px_430px]">
        {/* Left column: Board + always-visible Undo/turn controls */}
        <section className="battle-col-board order-1 flex flex-col items-center justify-center gap-2 lg:gap-3">
          <div
            id="battleGrid"
            onMouseLeave={() => setHoverTile(null)}
            className="battle-board-box battle-grid-shell relative w-full max-w-[380px] rounded-xl p-1.5 sm:max-w-[440px] sm:p-2 lg:max-w-[500px] lg:p-2.5"
          >
            <div className="grid grid-cols-6 gap-1 sm:gap-1.5 mobile-port:gap-[3px]">
              {Array.from({ length: GRID_SIZE * GRID_SIZE }, (_, idx) => {
                const x = idx % GRID_SIZE;
                const y = Math.floor(idx / GRID_SIZE);
                const k = `${x},${y}`;
                const obs = G.obs.find((o) => o.hp > 0 && o.x === x && o.y === y);
                const foe = G.foes.find((f) => f.hp > 0 && f.x === x && f.y === y);
                const isPlayer = G.p.x === x && G.p.y === y && !G.jumpHide;
                const isGhost = derived.hasStagedMove && derived.projPos.x === x && derived.projPos.y === y && !isPlayer;
                const fireTurns = G.fire[k];
                const smokeTurns = G.smoke[k];
                const floats = G.floats.filter((fl) => fl.x === x && fl.y === y);
                const actionFloats = floats.filter((fl) => fl.cls === 'a');
                const combatFloats = floats.filter((fl) => fl.cls !== 'a');

                return (
                  <button
                    key={k}
                    type="button"
                    data-battle-cell={k}
                    onMouseEnter={() => setHoverTile({ x, y })}
                    onClick={() => handleTileClick(x, y)}
                    onDoubleClick={() => handleTileDoubleClick(x, y)}
                    className={getCellClasses(x, y)}
                    aria-label={`Tile ${x + 1},${y + 1}`}
                  >
                    {/* Terrain badges */}
                    {fireTurns > 0 && (
                      <span className="pointer-events-none absolute top-0.5 left-1 z-10 flex items-center gap-0.5 font-mono-num text-[9px] font-bold text-orange-200">
                        <Flame className="h-2.5 w-2.5 text-orange-300" />
                        {fireTurns}
                      </span>
                    )}
                    {smokeTurns > 0 && (
                      <span className="pointer-events-none absolute top-0.5 right-1 z-10 flex items-center gap-0.5 font-mono-num text-[9px] font-bold text-slate-200">
                        <Wind className="h-2.5 w-2.5 text-slate-300" />
                        {smokeTurns}
                      </span>
                    )}

                    {/* Obstacle sprite */}
                    {obs && (
                      <div className="pointer-events-none relative flex h-full w-full items-center justify-center">
                        <img
                          src={obs.t === 'stone' ? basaltUri : stalagmiteUri}
                          alt={OBS[obs.t].n}
                          className="unit-svg"
                        />
                        <span className="absolute right-0.5 bottom-0.5 rounded bg-black/80 px-1 font-mono-num text-[9px] font-bold text-amber-200">
                          {obs.hp}
                        </span>
                      </div>
                    )}

                    {/* Staged reaction ghost landing preview */}
                    {isGhost && (
                      <div className="pointer-events-none relative flex h-full w-full items-center justify-center">
                        {G.energizeArmed && renderEnergizeAura()}
                        <img src={playerAvatarUri} alt="Landing preview" className="unit-svg unit-ghost relative z-10" />
                      </div>
                    )}

                    {/* Player */}
                    {isPlayer && (
                      <div className="pointer-events-none relative flex h-full w-full items-center justify-center">
                        {G.energizeArmed && renderEnergizeAura()}
                        <img src={playerAvatarUri} alt="You" className="unit-svg relative z-10" />
                        {playerStatuses.length > 0 && (
                          <div className="absolute bottom-0.5 left-0.5 z-20 flex max-w-[92%] flex-wrap-reverse items-end gap-[2px]">
                            {playerStatuses.map((entry) => (
                              <span
                                key={entry.key}
                                title={
                                  entry.key === 'blinded'
                                    ? entry.count >= 2 || smokeAt(G, G.p.x, G.p.y)
                                      ? 'Blinded — Cannot Attack'
                                      : 'Blinded — Close Range (R1) Only'
                                    : `${entry.label} (${entry.count}t)`
                                }
                                className="inline-flex items-center gap-[1px] rounded bg-black/85 px-[3px] py-[1px] font-mono-num text-[8px] leading-none font-bold"
                                style={{ color: entry.color }}
                              >
                                <StatusIcon status={entry.key} className="h-2 w-2 shrink-0" />
                                <span>{entry.count}</span>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Enemy */}
                    {foe && (() => {
                      const totalArmor = (foe.armor || 0) + (foe.tempArmor || 0);
                      const foeStatuses = statusEntries(foe.st);
                      return (
                        <div className="pointer-events-none relative flex h-full w-full items-center justify-center">
                          <img src={svgToDataUri(foeAvatar(foe))} alt={entityName(foe)} className="unit-svg" />
                          <span className="absolute right-0.5 bottom-0.5 z-20 rounded bg-black/85 px-1 font-mono-num text-[10px] font-bold text-rose-200">
                            {foe.hp}
                          </span>
                          {totalArmor > 0 && (
                            <span
                              className="absolute top-0.5 left-0.5 z-10 flex items-center gap-0.5 rounded bg-black/85 px-1 font-mono-num text-[9px] font-bold text-sky-300"
                              title={
                                (foe.tempArmor ?? 0) > 0
                                  ? `Armor ${foe.armor} + Temporary Shield ${foe.tempArmor} (${foe.tempArmorTurns ?? 0}t)`
                                  : `Armor ${foe.armor}`
                              }
                            >
                              <Shield className="h-2.5 w-2.5 shrink-0" />
                              {totalArmor}
                              {(foe.tempArmorTurns ?? 0) > 0 && (
                                <span className="text-[8px] text-amber-300">·{foe.tempArmorTurns}t</span>
                              )}
                            </span>
                          )}
                          {foeStatuses.length > 0 && (
                            <div className="absolute bottom-0.5 left-0.5 z-10 flex max-w-[calc(100%-26px)] flex-wrap-reverse items-end gap-[2px]">
                              {foeStatuses.map((entry) => (
                                <span
                                  key={entry.key}
                                  title={
                                    entry.key === 'blinded'
                                      ? entry.count >= 2 || smokeAt(G, foe.x, foe.y)
                                        ? 'Blinded — Cannot Attack'
                                        : 'Blinded — Close Range (R1) Only'
                                      : `${entry.label} (${entry.count}t)`
                                  }
                                  className="inline-flex items-center gap-[1px] rounded bg-black/85 px-[3px] py-[1px] font-mono-num text-[8px] leading-none font-bold"
                                  style={{ color: entry.color }}
                                >
                                  <StatusIcon status={entry.key} className="h-2.5 w-2.5 shrink-0" />
                                  <span>{entry.count}</span>
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* Floating combat text & quick-fading enemy action callouts */}
                    {actionFloats.map((fl) => (
                      <span
                        key={fl.id}
                        className="rg-float-action pointer-events-none absolute -top-2 left-1/2 z-30 rounded-md border border-amber-300/45 bg-[#1a110d]/95 px-2 py-0.5 text-[10px] font-bold tracking-wide whitespace-nowrap text-amber-100 uppercase shadow-lg"
                      >
                        {fl.txt}
                      </span>
                    ))}
                    {combatFloats.map((fl, floatIdx) => {
                      const floatColor =
                        fl.cls === 'd'
                          ? 'text-rose-400'
                          : fl.cls === 'b'
                            ? 'text-sky-300'
                            : fl.cls === 'g'
                              ? 'text-emerald-300'
                              : fl.cls === 'e'
                                ? 'text-amber-300'
                                : 'text-violet-200';
                      const staggerX = floatIdx === 0 ? '0px' : floatIdx % 2 === 1 ? '10px' : '-10px';
                      const staggerY = `${floatIdx * -17}px`;
                      return (
                        <span
                          key={fl.id}
                          style={{ '--float-x': staggerX, '--float-y': staggerY } as CSSProperties}
                          className={`rg-float pointer-events-none absolute top-1 left-1/2 z-20 font-mono-num text-xs font-extrabold whitespace-nowrap ${floatColor}`}
                        >
                          {fl.txt}
                        </span>
                      );
                    })}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Always-visible board action bar: Undo + Resolve / Fire / End Turn */}
          {!G.over && (
            <div className="battle-action-bar flex w-full max-w-[380px] flex-wrap items-center gap-1.5 sm:max-w-[440px] lg:max-w-[500px] lg:gap-2">
              <button
                type="button"
                disabled={!derived.canUndo}
                onClick={() => ctrl.undo()}
                className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 mobile-port:px-2.5 mobile-port:py-1.5 mobile-port:text-[11px] ${
                  derived.canUndo
                    ? 'border-stone-400/70 bg-[#2a221d] text-stone-100 hover:border-amber-300/70 hover:bg-[#352b24]'
                    : 'border-stone-700/70 bg-[#1a1512] text-stone-500'
                }`}
              >
                <Undo2 className="h-3.5 w-3.5" />
                {G.undoCount > 0 ? `Undo (${G.undoCount})` : 'Undo'}
              </button>

              {G.phase === 'player' && G.sel?.type === 'at' && G.aim && (
                <button
                  type="button"
                  onClick={() => ctrl.confirmAttack()}
                  className="ml-auto flex cursor-pointer items-center gap-1.5 rounded-lg border border-orange-400/60 bg-[#b85a24] px-4 py-2 text-xs font-semibold text-amber-50 hover:bg-[#cf6a2d] mobile-port:px-3 mobile-port:py-1.5 mobile-port:text-[11px]"
                >
                  <Crosshair className="h-3.5 w-3.5" />
                  Fire Attack
                </button>
              )}

              {G.phase === 'reaction' && G.attacks.length > 0 && (
                <button
                  type="button"
                  disabled={G.busy}
                  onClick={() => ctrl.acceptHit()}
                  className="ml-auto cursor-pointer rounded-lg border border-orange-400/60 bg-[#b85a24] px-4 py-2 text-xs font-semibold text-amber-50 shadow-[0_0_12px_rgba(217,130,59,0.28)] hover:bg-[#cf6a2d] disabled:opacity-40 mobile-port:px-3 mobile-port:py-1.5 mobile-port:text-[11px]"
                >
                  Resolve Attacks
                </button>
              )}

              {G.phase === 'player' && !G.busy && !(G.sel?.type === 'at' && G.aim) && (
                <button
                  type="button"
                  disabled={!!G.sel}
                  onClick={() => ctrl.endTurn()}
                  className="ml-auto cursor-pointer rounded-lg border border-amber-300/35 bg-[#2d2219] px-4 py-2 text-xs font-semibold text-amber-100 transition hover:bg-[#3a2c20] disabled:cursor-not-allowed disabled:opacity-40 mobile-port:px-3 mobile-port:py-1.5 mobile-port:text-[11px]"
                >
                  End Turn
                </button>
              )}
            </div>
          )}
        </section>

        {/* Middle column (RIGHT of board on desktop; horizontal strip above cards on mobile during Reaction, accessible via Info drawer otherwise) */}
        <section
          className={`battle-col-mid flex flex-col gap-2.5 lg:order-2 lg:max-h-[calc(100vh-84px)] lg:overflow-y-auto ${
            hasIncoming ? 'order-2' : 'is-idle order-3'
          }`}
        >
          {hasIncoming ? (
            <div className="rounded-xl border border-orange-400/45 bg-[#211410] p-2.5 shadow-[0_8px_24px_rgba(0,0,0,0.45)] mobile-port:p-2 lg:p-3">
              <div className="mb-2 flex items-center justify-between gap-2 text-xs mobile-port:mb-1">
                <span className="font-display tracking-wider text-orange-200 uppercase">Incoming</span>
                <div className="flex items-center gap-1.5">
                  {(G.reactionGuard > 0 || G.counterPower > 0) && (
                    <span className="hidden items-center gap-1.5 font-mono-num text-[10px] mobile-port:flex">
                      {G.reactionGuard > 0 && <span className="text-emerald-300">Shield {G.reactionGuard}</span>}
                      {G.counterPower > 0 && <span className="text-orange-300">Refl {G.counterPower}</span>}
                    </span>
                  )}
                  <span className="font-mono-num text-[11px] text-stone-400">{G.attacks.length} atk</span>
                </div>
              </div>

              {(G.reactionGuard > 0 || G.counterPower > 0) && (
                <div className="mb-2.5 flex flex-wrap items-center gap-1.5 font-mono-num text-[11px] mobile-port:hidden">
                  {G.reactionGuard > 0 && (
                    <span className="flex items-center gap-1 rounded bg-emerald-950/70 px-2 py-0.5 text-emerald-200">
                      <Shield className="h-3 w-3 text-emerald-300" />
                      Shield {G.reactionGuard}
                    </span>
                  )}
                  {G.counterPower > 0 && (
                    <span className="flex items-center gap-1 rounded bg-orange-950/70 px-2 py-0.5 text-orange-200">
                      <RotateCcw className="h-3 w-3 text-orange-300" />
                      Refl {G.counterPower}
                    </span>
                  )}
                </div>
              )}

              <div className="battle-incoming-list space-y-2">
                {derived.atkPreviews.map(({ a, srcName, srcAvatar, status, safe }, idx) => {
                  const shapeText = a.line ? 'Line' : a.lob ? 'Arc' : (a.a ?? 0) > 0 || a.tiles.length > 1 ? `AoE ${a.a || 1}` : 'Single';
                  const stEntries = a.st ? Object.entries(a.st).filter(([, n]) => !!n) : [];
                  return (
                    <div
                      key={idx}
                      className={`flex flex-col rounded-xl border p-3 mobile-port:rounded-lg mobile-port:p-2 ${
                        safe ? 'border-emerald-400/35 bg-[#161c18]' : 'border-rose-400/50 bg-[#2b1714]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2 mobile-port:gap-1.5">
                          {srcAvatar && (
                            <img
                              src={srcAvatar}
                              alt={srcName}
                              className="h-8 w-8 shrink-0 rounded-md bg-black/45 p-0.5 mobile-port:h-6 mobile-port:w-6"
                            />
                          )}
                          <div className="min-w-0">
                            <div className="truncate text-sm font-bold text-stone-50 mobile-port:text-xs">{a.name}</div>
                            <div className="truncate text-[11px] text-stone-400 mobile-port:text-[10px]">{srcName}</div>
                          </div>
                        </div>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 font-mono-num text-sm text-stone-100 mobile-port:mt-1 mobile-port:gap-x-2 mobile-port:gap-y-0.5 mobile-port:text-xs">
                        <span className="flex items-center gap-1 font-bold text-rose-300" title="Damage">
                          <Swords className="h-4 w-4 text-rose-400 mobile-port:h-3 mobile-port:w-3" />
                          {a.d}
                        </span>
                        <span className="flex items-center gap-1 font-bold text-cyan-200" title="Speed">
                          <Wind className="h-4 w-4 text-cyan-300 mobile-port:h-3 mobile-port:w-3" />
                          {a.v}
                        </span>
                        <span className="flex items-center gap-1 text-xs text-amber-200 mobile-port:text-[11px]" title="Range">
                          <Crosshair className="h-3.5 w-3.5 text-amber-300 mobile-port:h-3 mobile-port:w-3" />
                          {a.r}
                        </span>
                        <span className="flex items-center gap-1 text-xs text-stone-200 mobile-port:text-[11px]" title="Shape / Area">
                          <Grid2x2 className="h-3.5 w-3.5 text-amber-400 mobile-port:h-3 mobile-port:w-3" />
                          {shapeText}
                        </span>
                        {a.fire && (
                          <span className="flex items-center gap-1 text-[11px] text-orange-300">
                            <Flame className="h-3 w-3" /> Fire
                          </span>
                        )}
                        {a.smoke && (
                          <span className="flex items-center gap-1 text-[11px] text-slate-300">
                            <Wind className="h-3 w-3" /> Smoke
                          </span>
                        )}
                        {stEntries.map(([stKey, count]) => {
                          const meta = STATUS_META[stKey as StatusKey];
                          const extra = stKey === 'weak' && a.weakPower ? ` (-${a.weakPower})` : '';
                          return (
                            <span
                              key={stKey}
                              className="inline-flex items-center gap-1 rounded bg-black/45 px-1.5 py-0.5 text-[10px] font-semibold"
                              style={{ color: meta?.color ?? '#f1e8dc' }}
                            >
                              <StatusIcon status={stKey as StatusKey} className="h-2.5 w-2.5 shrink-0" />
                              {meta?.label ?? stKey} {count}{extra}
                            </span>
                          );
                        })}
                      </div>

                      <div className="mt-2.5 flex items-center justify-between border-t border-white/10 pt-1.5 mobile-port:mt-1.5 mobile-port:pt-1">
                        <span
                          className={`rounded px-2 py-0.5 text-[11px] font-bold ${
                            safe ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-200'
                          }`}
                        >
                          {status}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {G.stagedReactions.length > 0 && (
                <div className="mt-2.5 border-t border-stone-700/50 pt-2 text-[11px] leading-snug text-sky-200 mobile-port:mt-1.5 mobile-port:pt-1">
                  Chain: {G.stagedReactions.map((act) => `${MOVES[act.k].n}${act.en ? '+' : ''}`).join(' → ')}
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-amber-200/12 bg-[#171310] p-3">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-display tracking-wider text-stone-300 uppercase">Echoes</span>
                <span className="font-mono-num text-[11px] text-stone-500">
                  {G.foes.filter((f) => f.hp > 0).length} active
                </span>
              </div>
              <div className="space-y-2">
                {G.foes.filter((f) => f.hp > 0).length === 0 ? (
                  <div className="py-3 text-center text-xs text-stone-500">All echoes dispelled</div>
                ) : (
                  G.foes
                    .filter((f) => f.hp > 0)
                    .map((f) => {
                      const pct = Math.max(0, Math.min(100, (f.hp / f.maxHp) * 100));
                      const st = statusEntries(f.st);
                      const totalArmor = (f.armor || 0) + (f.tempArmor || 0);
                      return (
                        <div key={f.u} className="rounded-lg border border-stone-800 bg-[#1e1814] p-2.5">
                          <div className="flex items-center gap-2">
                            <img src={svgToDataUri(foeAvatar(f))} alt={entityName(f)} className="h-8 w-8 shrink-0 rounded bg-black/40 p-0.5" />
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-xs font-semibold text-stone-100">{entityName(f)}</div>
                              <div className="mt-1 flex items-center gap-1.5">
                                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-800">
                                  <div className="h-full rounded-full bg-rose-500" style={{ width: `${pct}%` }} />
                                </div>
                                <span className="font-mono-num text-[10px] text-rose-200">
                                  {f.hp}/{f.maxHp}
                                </span>
                              </div>
                            </div>
                          </div>
                          {(totalArmor > 0 || st.length > 0) && (
                            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                              {totalArmor > 0 && (
                                <span className="flex items-center gap-0.5 rounded bg-black/50 px-1.5 py-0.5 font-mono-num text-[10px] text-sky-300">
                                  <Shield className="h-2.5 w-2.5" /> {totalArmor}
                                  {(f.tempArmorTurns ?? 0) > 0 && (
                                    <span className="text-[9px] text-amber-300">(+{f.tempArmor}·{f.tempArmorTurns}t)</span>
                                  )}
                                </span>
                              )}
                              {st.map((entry) => (
                                <span
                                  key={entry.key}
                                  className="inline-flex items-center gap-0.5 rounded bg-black/50 px-1.5 py-0.5 font-mono-num text-[10px] font-bold"
                                  style={{ color: entry.color }}
                                >
                                  <StatusIcon status={entry.key} className="h-2.5 w-2.5 shrink-0" />
                                  {entry.short} {entry.count}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })
                )}
              </div>
            </div>
          )}
        </section>

        {/* Right tactical panel (stable on desktop; optimized fit on mobile portrait & landscape) */}
        <aside
          className={`battle-col-cards flex flex-col gap-2.5 lg:order-3 lg:gap-3 ${
            hasIncoming ? 'order-3' : 'no-incoming order-2'
          }`}
        >
          {/* Victory / Defeat banner */}
          {G.over && (
            <div
              className={`rounded-xl border p-4 ${
                G.over === 'win'
                  ? 'border-emerald-400/45 bg-emerald-950/40 text-emerald-50'
                  : 'border-rose-400/45 bg-rose-950/40 text-rose-50'
              }`}
            >
              <div className="font-display text-lg">
                {G.over === 'win' ? 'Echoes Dispelled' : 'Vessel Shattered'}
              </div>
              <p className="mt-1 text-xs opacity-85">
                {G.over === 'win'
                  ? 'The chamber falls quiet. Return to press deeper into the ruin.'
                  : 'Your soul drifts back toward the Birth-Tree to begin again.'}
              </p>
              <div className="mt-3 flex gap-2">
                {isDebug && onExitDebug ? (
                  <button
                    type="button"
                    onClick={onExitDebug}
                    className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-300/40 bg-[#2d2118] px-4 py-2 text-xs font-semibold text-amber-100 hover:bg-[#3a2a1e]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Return
                  </button>
                ) : G.over === 'win' ? (
                  <button
                    type="button"
                    onClick={() => onWin(G.p.hp, G.foesDefeated, G.initialFoeKeys, G.items, G.cardsPlayed)}
                    className="cursor-pointer rounded-lg border border-emerald-400/50 bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-600"
                  >
                    Claim Rewards
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onLose(G.foesDefeated)}
                    className="cursor-pointer rounded-lg border border-rose-400/50 bg-rose-700 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-600"
                  >
                    Reborn at Birth-Tree
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Always-visible Energize & Recycle toggles (+ compact Info drawer trigger on mobile) */}
          {!G.over && (
            <div className="flex flex-wrap items-center gap-1.5 lg:gap-2">
              <button
                type="button"
                disabled={!derived.canArmEnergize}
                onClick={() => ctrl.toggleEnergize()}
                className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3 py-2.5 text-xs font-semibold whitespace-nowrap transition disabled:cursor-not-allowed disabled:opacity-40 mobile-port:px-2 mobile-port:py-1.5 mobile-port:text-[11px] ${
                  G.energizeArmed
                    ? 'border-amber-300 bg-amber-500/25 text-amber-100 shadow-[0_0_14px_rgba(242,170,90,0.35)]'
                    : 'border-stone-600 bg-[#221c18] text-stone-200 hover:border-amber-300/60'
                }`}
              >
                <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                Energize {G.energizeArmed ? 'ON' : '(+1E)'}
              </button>

              <button
                type="button"
                disabled={!derived.canRecycle}
                onClick={() => ctrl.toggleRecycle()}
                title={
                  G.recycledThisTurn
                    ? 'Already recycled a card this turn'
                    : G.en >= G.max
                      ? 'Energy is already full'
                      : 'Toggle Recycle mode: click any card to remove it this battle for +1 Energy'
                }
                className={`flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3 py-2.5 text-xs font-semibold whitespace-nowrap transition disabled:cursor-not-allowed disabled:opacity-40 mobile-port:px-2 mobile-port:py-1.5 mobile-port:text-[11px] ${
                  G.recycleArmed
                    ? 'border-emerald-300 bg-emerald-500/25 text-emerald-100 shadow-[0_0_14px_rgba(52,211,153,0.35)]'
                    : 'border-stone-600 bg-[#221c18] text-stone-200 hover:border-emerald-300/60'
                }`}
              >
                <Recycle className="h-3.5 w-3.5 text-emerald-300" />
                Recycle {G.recycleArmed ? 'ON' : '(+1E)'}
              </button>

              <button
                type="button"
                onClick={() => setMobileInfoOpen(true)}
                aria-label="Open Echoes and Combat Log"
                className="battle-mobile-info-btn shrink-0 cursor-pointer items-center justify-center gap-1 rounded-lg border border-stone-600 bg-[#221c18] px-2.5 py-1.5 text-[11px] font-semibold text-stone-200 hover:border-amber-300/50"
              >
                <ScrollText className="h-3.5 w-3.5 text-amber-300" />
                Info
              </button>
            </div>
          )}

          {/* Free Forge items usable in battle */}
          {!G.over && G.items.length > 0 && (
            <div className="rounded-xl border border-amber-400/20 bg-[#1c1612] p-3 mobile-port:flex mobile-port:items-center mobile-port:gap-2 mobile-port:p-1.5">
              <div className="mb-1.5 flex items-center justify-between text-[11px] mobile-port:mb-0 mobile-port:shrink-0">
                <span className="font-medium text-amber-300">Items</span>
                <span className="font-mono-num text-stone-500 mobile-port:hidden">{G.items.length} ready</span>
              </div>
              <div className="flex flex-wrap gap-1.5 mobile-port:flex-nowrap mobile-port:overflow-x-auto">
                {G.items.map((it) => {
                  const def = FORGE_ITEMS[it.id];
                  const disabled = G.busy || (G.phase !== 'player' && G.phase !== 'reaction');
                  return (
                    <button
                      key={it.uid}
                      type="button"
                      disabled={disabled}
                      onClick={() => ctrl.useItem(it.uid)}
                      title={def.summary}
                      className="cursor-pointer rounded-md border border-amber-400/35 bg-[#2a1f16] px-2.5 py-1.5 text-[11px] font-medium whitespace-nowrap text-amber-100 transition hover:border-amber-300 hover:bg-[#38291c] disabled:opacity-40 mobile-port:px-2 mobile-port:py-1 mobile-port:text-[10px]"
                    >
                      {def.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Movement & Defense + Attack hands (stacked on PC/portrait, side-by-side on mobile landscape) */}
          <div className="battle-hands-wrap flex flex-col gap-2.5 lg:gap-3">
            {/* Movement & Defense hand */}
            <div className="rounded-xl border border-sky-400/15 bg-[#171310] p-2.5 mobile-port:p-2 lg:p-3">
              <div className="mb-2 flex items-center justify-between text-xs mobile-port:mb-1 mobile-port:text-[11px]">
                <span className="flex items-center gap-1 font-medium text-sky-300">
                  <Shield className="h-3.5 w-3.5" /> Move &amp; Def
                </span>
                <span className="font-mono-num text-[11px] text-stone-500 mobile-port:text-[10px]">
                  {G.mv.draw.length}/{G.mv.disc.length}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 mobile-port:gap-1 lg:gap-2">
                {renderWalkCard()}
                {mvCards.map(renderMoveCard)}
                {G.phase === 'reaction' && derived.stagedBarriers.map(renderStagedBarrierCard)}
              </div>
            </div>

            {/* Attack hand */}
            <div className="rounded-xl border border-orange-400/15 bg-[#171310] p-2.5 mobile-port:p-2 lg:p-3">
              <div className="mb-2 flex items-center justify-between gap-2 text-xs mobile-port:mb-1 mobile-port:text-[11px]">
                <span className="flex items-center gap-1.5 font-medium text-orange-300">
                  <Swords className="h-3.5 w-3.5" /> Attacks
                  {playerTotallyBlinded && (
                    <span className="rounded bg-slate-800/90 px-1.5 py-0.5 text-[10px] font-semibold text-slate-200">
                      Blinded · No Atk
                    </span>
                  )}
                  {playerCloseRangeOnly && (
                    <span className="rounded bg-slate-800/90 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200">
                      Blinded · R1 Only
                    </span>
                  )}
                </span>
                <span className="font-mono-num text-[11px] text-stone-500 mobile-port:text-[10px]">
                  {G.at.draw.length}/{G.at.disc.length}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 mobile-port:gap-1 lg:gap-2">
                {G.at.hand.map(renderAtkCard)}
              </div>
            </div>
          </div>

          {/* Secondary info: always inline on desktop, moved to Info drawer on mobile so essentials never scroll */}
          <div className="battle-secondary-inline flex flex-col gap-3">
            {/* Compact icon legend */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-[10px] text-stone-400">
              <span className="flex items-center gap-1"><Zap className="h-3 w-3 text-amber-300" /> Energy</span>
              <span className="flex items-center gap-1"><Swords className="h-3 w-3 text-rose-400" /> Damage</span>
              <span className="flex items-center gap-1"><Crosshair className="h-3 w-3 text-amber-300" /> Range</span>
              <span className="flex items-center gap-1"><Wind className="h-3 w-3 text-cyan-300" /> Speed</span>
              <span className="flex items-center gap-1"><Shield className="h-3 w-3 text-emerald-300" /> Defense</span>
              <span className="flex items-center gap-1"><Grid2x2 className="h-3 w-3 text-amber-400" /> Area</span>
            </div>

            {/* Compact combat log */}
            <div className="rounded-xl border border-amber-200/10 bg-[#15110e] p-3">
              <div className="mb-1.5 text-[11px] font-medium tracking-wider text-stone-400 uppercase">Combat Log</div>
              <div className="max-h-36 space-y-1 overflow-y-auto text-[11px] leading-snug text-stone-300">
                {G.log.slice(-10).reverse().map((line, i) => (
                  <div key={i} className={i === 0 ? 'text-amber-100' : 'text-stone-400'}>
                    {line}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Mobile Info drawer: Echoes, Legend, and Combat Log */}
      {mobileInfoOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 backdrop-blur-sm sm:items-center"
          onClick={() => setMobileInfoOpen(false)}
        >
          <div
            className="flex max-h-[82dvh] w-full max-w-md flex-col overflow-hidden rounded-xl border border-amber-200/20 bg-[#181310] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-amber-200/10 px-4 py-2.5">
              <span className="font-display text-sm tracking-wider text-amber-100 uppercase">Battle Info</span>
              <button
                type="button"
                onClick={() => setMobileInfoOpen(false)}
                aria-label="Close Battle Info"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-stone-400 hover:bg-stone-800 hover:text-stone-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3.5 overflow-y-auto p-3.5 text-xs">
              <div>
                <div className="mb-1.5 flex items-center justify-between text-[11px]">
                  <span className="font-medium tracking-wider text-stone-300 uppercase">Echoes</span>
                  <span className="font-mono-num text-stone-500">{activeFoes.length} active</span>
                </div>
                <div className="space-y-1.5">
                  {activeFoes.length === 0 ? (
                    <div className="text-stone-500">All echoes dispelled</div>
                  ) : (
                    activeFoes.map((f) => {
                      const pct = Math.max(0, Math.min(100, (f.hp / f.maxHp) * 100));
                      const st = statusEntries(f.st);
                      const totalArmor = (f.armor || 0) + (f.tempArmor || 0);
                      return (
                        <div key={f.u} className="rounded-lg border border-stone-800 bg-[#1e1814] p-2">
                          <div className="flex items-center gap-2">
                            <img src={svgToDataUri(foeAvatar(f))} alt={entityName(f)} className="h-7 w-7 shrink-0 rounded bg-black/40 p-0.5" />
                            <div className="min-w-0 flex-1">
                              <div className="truncate font-semibold text-stone-100">{entityName(f)}</div>
                              <div className="mt-1 flex items-center gap-1.5">
                                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-800">
                                  <div className="h-full rounded-full bg-rose-500" style={{ width: `${pct}%` }} />
                                </div>
                                <span className="font-mono-num text-[10px] text-rose-200">{f.hp}/{f.maxHp}</span>
                              </div>
                            </div>
                          </div>
                          {(totalArmor > 0 || st.length > 0) && (
                            <div className="mt-1.5 flex flex-wrap items-center gap-1">
                              {totalArmor > 0 && (
                                <span className="flex items-center gap-0.5 rounded bg-black/50 px-1.5 py-0.5 font-mono-num text-[10px] text-sky-300">
                                  <Shield className="h-2.5 w-2.5" /> {totalArmor}
                                  {(f.tempArmorTurns ?? 0) > 0 && (
                                    <span className="text-[9px] text-amber-300">(+{f.tempArmor}·{f.tempArmorTurns}t)</span>
                                  )}
                                </span>
                              )}
                              {st.map((entry) => (
                                <span
                                  key={entry.key}
                                  className="inline-flex items-center gap-0.5 rounded bg-black/50 px-1.5 py-0.5 font-mono-num text-[10px] font-bold"
                                  style={{ color: entry.color }}
                                >
                                  <StatusIcon status={entry.key} className="h-2.5 w-2.5 shrink-0" />
                                  {entry.short} {entry.count}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-[11px] font-medium tracking-wider text-stone-300 uppercase">Legend</div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-stone-300">
                  <span className="flex items-center gap-1"><Zap className="h-3 w-3 text-amber-300" /> Energy</span>
                  <span className="flex items-center gap-1"><Swords className="h-3 w-3 text-rose-400" /> Damage</span>
                  <span className="flex items-center gap-1"><Crosshair className="h-3 w-3 text-amber-300" /> Range</span>
                  <span className="flex items-center gap-1"><Wind className="h-3 w-3 text-cyan-300" /> Speed</span>
                  <span className="flex items-center gap-1"><Shield className="h-3 w-3 text-emerald-300" /> Defense</span>
                  <span className="flex items-center gap-1"><Grid2x2 className="h-3 w-3 text-amber-400" /> Area</span>
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-[11px] font-medium tracking-wider text-stone-300 uppercase">Combat Log</div>
                <div className="space-y-1 text-[11px] leading-snug text-stone-300">
                  {G.log.slice(-12).reverse().map((line, i) => (
                    <div key={i} className={i === 0 ? 'text-amber-100' : 'text-stone-400'}>
                      {line}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

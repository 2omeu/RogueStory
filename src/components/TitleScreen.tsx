import { BookOpen, Flame, Maximize2, Minimize2, Play } from 'lucide-react';
import type { ArchiveState } from '../game/types';

interface TitleScreenProps {
  archive: ArchiveState;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onStart: () => void;
  onOpenCodex: () => void;
  onOpenDebug: () => void;
}

export function TitleScreen({
  archive,
  isFullscreen,
  onToggleFullscreen,
  onStart,
  onOpenCodex,
  onOpenDebug,
}: TitleScreenProps) {
  return (
    <div className="relative flex min-h-[100dvh] flex-1 flex-col items-center justify-center overflow-hidden bg-[#120f0d] px-6 py-12 text-stone-100">
      <button
        type="button"
        onClick={onToggleFullscreen}
        title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
        aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
        className="absolute top-3 right-3 z-20 flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg border border-amber-200/15 bg-[#1b1511]/85 text-stone-300 transition hover:border-amber-300/40 hover:text-amber-100"
      >
        {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
      </button>

      {/* Atmospheric caldera glow */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 68%, rgba(217, 110, 42, 0.22) 0%, rgba(120, 48, 22, 0.1) 34%, rgba(18, 15, 13, 0) 68%)',
        }}
      />

      <div className="relative z-10 flex w-full max-w-xl flex-col items-center text-center">
        <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-full border border-amber-300/30 bg-[#231914] shadow-[0_0_32px_rgba(217,130,59,0.28)]">
          <Flame className="h-7 w-7 text-amber-400" />
        </div>

        <h1 className="font-display text-4xl font-semibold tracking-wider text-amber-50 sm:text-5xl">
          Rogue Story
        </h1>

        <p className="mt-4 max-w-md text-sm leading-relaxed text-stone-300">
          Awaken beneath a Birth-Tree, gather the four Elemental Keys across isolated regions, and ascend the Central Mountain toward Immortal Liberation.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onStart}
            className="flex cursor-pointer items-center gap-2 rounded-lg border border-orange-400/55 bg-[#b85a24] px-7 py-3 text-sm font-semibold text-amber-50 shadow-lg transition hover:bg-[#cf6a2d] active:scale-[0.98]"
          >
            <Play className="h-4 w-4 fill-current" />
            Start Run
          </button>

          <button
            type="button"
            onClick={onOpenCodex}
            className="flex cursor-pointer items-center gap-2 rounded-lg border border-amber-200/20 bg-[#1e1814] px-5 py-3 text-sm font-medium text-stone-200 transition hover:border-amber-200/40 hover:text-amber-100"
          >
            <BookOpen className="h-4 w-4 text-amber-300" />
            Codex
          </button>

          <button
            type="button"
            onClick={onOpenDebug}
            className="cursor-pointer rounded-lg border border-stone-700/70 bg-transparent px-4 py-3 text-sm font-medium text-stone-400 transition hover:border-stone-500 hover:text-stone-200"
          >
            Test
          </button>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 font-mono-num text-xs text-stone-400">
          <span>Life {archive.incarnation}</span>
          <span className="text-stone-600">·</span>
          <span>Exorcisms {archive.totalExorcisms}</span>
          <span className="text-stone-600">·</span>
          <span>Best Depth {archive.bestDepth}</span>
          <span className="text-stone-600">·</span>
          <span>
            Memory{' '}
            {archive.discoveredEnemies.length +
              archive.discoveredEssences.length +
              archive.discoveredLocations.length +
              archive.discoveredMorphologies.length +
              archive.discoveredCards.length}
          </span>
        </div>
      </div>
    </div>
  );
}

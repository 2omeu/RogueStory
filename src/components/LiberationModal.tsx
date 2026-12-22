import { Sparkles } from 'lucide-react';
import { CORE_GRADES, ELEMENT_META } from '../game/data/cards';
import type { ArchiveState, CoreState, RunStats } from '../game/types';

interface LiberationModalProps {
  core: CoreState;
  stats: RunStats;
  archive: ArchiveState;
  onBeginNewCycle: () => void;
}

export function LiberationModal({ core, stats, archive, onBeginNewCycle }: LiberationModalProps) {
  const grade = CORE_GRADES[core.gradeIndex] ?? CORE_GRADES[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-emerald-400/40 bg-[#141a18] shadow-[0_24px_80px_rgba(0,0,0,0.8)]">
        <div className="border-b border-emerald-300/15 bg-gradient-to-b from-emerald-950/60 to-transparent px-6 py-5 text-center">
          <div className="mx-auto mb-2.5 flex h-12 w-12 items-center justify-center rounded-full border border-emerald-300/40 bg-emerald-500/15">
            <Sparkles className="h-6 w-6 text-emerald-300" />
          </div>
          <h2 className="font-display text-2xl tracking-wider text-emerald-100 uppercase">Immortal Liberation</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-stone-300">
            The Peak Guardian yields at the crown of the Central Mountain. Your vessel breaks free from the Birth-and-Death cycle of Rogue Story.
          </p>
        </div>

        <div className="space-y-4 overflow-y-auto p-6">
          <div className="rounded-xl border border-emerald-300/20 bg-[#19221f] p-4">
            <div className="flex items-center justify-between text-xs text-stone-400">
              <span>Ascended Core</span>
              <span className="font-mono-num font-bold text-emerald-300">{grade.label} Grade</span>
            </div>
            <div className="mt-1 font-display text-lg text-amber-100">
              {core.hearth && core.season
                ? `${ELEMENT_META[core.hearth].label} Hearth · ${ELEMENT_META[core.season].label} Season`
                : 'Unformed Vessel'}
            </div>
            {core.morphology && (
              <div className="mt-1 text-xs text-emerald-300">Morphology: {core.morphology.toUpperCase()}</div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-center">
            <div className="rounded-lg border border-stone-800 bg-[#1a1613] p-3">
              <div className="font-mono-num text-xl font-bold text-emerald-300">{stats.battlesWon}</div>
              <div className="mt-0.5 text-[11px] text-stone-400">Battles Won</div>
            </div>
            <div className="rounded-lg border border-stone-800 bg-[#1a1613] p-3">
              <div className="font-mono-num text-xl font-bold text-amber-200">{stats.foesExorcised}</div>
              <div className="mt-0.5 text-[11px] text-stone-400">Echoes Dispelled</div>
            </div>
            <div className="rounded-lg border border-stone-800 bg-[#1a1613] p-3">
              <div className="font-mono-num text-xl font-bold text-sky-300">{stats.essencesAbsorbed}</div>
              <div className="mt-0.5 text-[11px] text-stone-400">Essences Claimed</div>
            </div>
            <div className="rounded-lg border border-stone-800 bg-[#1a1613] p-3">
              <div className="font-mono-num text-xl font-bold text-amber-300">{archive.peakLiberations}</div>
              <div className="mt-0.5 text-[11px] text-stone-400">Peak Liberations</div>
            </div>
          </div>

          <div className="rounded-lg border border-emerald-400/20 bg-emerald-950/25 p-3 text-xs leading-relaxed text-emerald-100/90">
            Your Memory discoveries endure across cycles. Step back onto the continent whenever you wish to walk a new vessel path.
          </div>
        </div>

        <div className="border-t border-emerald-300/15 bg-[#111614] px-6 py-4">
          <button
            type="button"
            onClick={onBeginNewCycle}
            className="w-full cursor-pointer rounded-xl border border-emerald-400/50 bg-emerald-700 py-3 font-display text-sm tracking-wider text-white uppercase shadow-[0_0_24px_rgba(16,185,129,0.28)] transition hover:bg-emerald-600"
          >
            Begin a New Journey
          </button>
        </div>
      </div>
    </div>
  );
}

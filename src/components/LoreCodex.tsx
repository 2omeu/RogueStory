import { X } from 'lucide-react';
import { LORE_ENTRIES } from '../game/data/lore';

interface LoreCodexProps {
  open: boolean;
  discoveredMorphologies: string[];
  onClose: () => void;
}

export function LoreCodex({ open, discoveredMorphologies, onClose }: LoreCodexProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-lg flex-col border-l border-amber-200/15 bg-[#16120f] shadow-2xl">
        <div className="flex items-center justify-between border-b border-amber-200/10 px-5 py-4">
          <div>
            <h2 className="font-display text-lg text-amber-50">Codex</h2>
            <p className="text-xs text-stone-400">Notes on the Cycle, Essences, and the Mountain</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close codex"
            className="cursor-pointer rounded-md p-1.5 text-stone-400 hover:bg-stone-800 hover:text-stone-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {discoveredMorphologies.length > 0 && (
            <div className="rounded-lg border border-amber-300/20 bg-[#201914] p-4">
              <div className="text-xs font-medium tracking-wider text-amber-300 uppercase">Discovered Morphologies</div>
              <div className="mt-1.5 text-sm text-amber-100">{discoveredMorphologies.join(' · ')}</div>
            </div>
          )}

          {LORE_ENTRIES.map((entry) => (
            <article key={entry.id} className="rounded-lg border border-amber-200/10 bg-[#1c1613] p-4">
              <div className="text-[11px] tracking-wider text-amber-400/85 uppercase">{entry.subtitle}</div>
              <h3 className="font-display mt-0.5 text-base text-amber-50">{entry.title}</h3>
              <div className="mt-2 space-y-2 text-xs leading-relaxed text-stone-300">
                {entry.paragraphs.map((p, idx) => (
                  <p key={idx}>{p}</p>
                ))}
              </div>
              {entry.points && (
                <ul className="mt-3 space-y-1.5 border-t border-stone-800 pt-2.5 text-xs text-stone-300">
                  {entry.points.map((pt, idx) => (
                    <li key={idx} className="leading-snug">
                      {pt}
                    </li>
                  ))}
                </ul>
              )}
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { Flame, Mountain, RotateCcw } from 'lucide-react';
import { SOUL_SEALS } from '../game/data/progression';
import type { ArchiveState, RunStats } from '../game/types';

interface ReincarnationModalProps {
  stats: RunStats;
  archive: ArchiveState;
  onPlayAgain: (birthAffinity: 'blank' | 'fire' | 'earth') => void;
}

export function ReincarnationModal({ stats, archive, onPlayAgain }: ReincarnationModalProps) {
  const [birthPick, setBirthPick] = useState<'blank' | 'fire' | 'earth'>('blank');
  const unlockedFireBirth = archive.karmaFire >= 2;
  const unlockedEarthBirth = archive.karmaEarth >= 2;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-xl border border-amber-300/25 bg-[#1a1512] p-6 text-center shadow-2xl">
        <div className="text-xs font-medium tracking-wider text-amber-400 uppercase">The Cycle Continues</div>
        <h2 className="font-display mt-1 text-2xl text-amber-50">Reborn at the Birth-Tree</h2>
        <p className="mt-2 text-xs leading-relaxed text-stone-300">
          Your vessel broke inside the Caldera, yet your Soul Seals and Karma endure for the next emergence.
        </p>

        <div className="mt-5 grid grid-cols-2 gap-2.5 text-left font-mono-num text-xs">
          <div className="rounded-lg border border-stone-700/60 bg-[#221c18] p-3">
            <div className="text-stone-400">Battles Won</div>
            <div className="mt-0.5 text-base font-semibold text-amber-100">{stats.battlesWon}</div>
          </div>
          <div className="rounded-lg border border-stone-700/60 bg-[#221c18] p-3">
            <div className="text-stone-400">Echoes Dispelled</div>
            <div className="mt-0.5 text-base font-semibold text-amber-100">{stats.foesExorcised}</div>
          </div>
          <div className="rounded-lg border border-stone-700/60 bg-[#221c18] p-3">
            <div className="text-stone-400">Essences Absorbed</div>
            <div className="mt-0.5 text-base font-semibold text-amber-100">{stats.essencesAbsorbed}</div>
          </div>
          <div className="rounded-lg border border-stone-700/60 bg-[#221c18] p-3">
            <div className="text-stone-400">Soul Seals</div>
            <div className="mt-0.5 text-base font-semibold text-emerald-300">
              {archive.seals.length}/{Object.keys(SOUL_SEALS).length}
            </div>
          </div>
        </div>

        {/* Karmic Birth-Tree Selection unlocked through karma */}
        {(unlockedFireBirth || unlockedEarthBirth) && (
          <div className="mt-4 rounded-lg border border-amber-300/20 bg-[#211a15] p-3 text-left">
            <div className="mb-2 text-[11px] font-medium text-amber-200">
              Choose Next Birth-Tree (Fire Karma {archive.karmaFire} · Earth Karma {archive.karmaEarth})
            </div>
            <div className="grid grid-cols-3 gap-1.5 text-[11px]">
              <button
                type="button"
                onClick={() => setBirthPick('blank')}
                className={`cursor-pointer rounded border px-2 py-1.5 font-medium ${
                  birthPick === 'blank' ? 'border-amber-300 bg-[#38291c] text-amber-100' : 'border-stone-700 bg-[#181310] text-stone-400'
                }`}
              >
                Unshaped
              </button>
              <button
                type="button"
                disabled={!unlockedFireBirth}
                onClick={() => setBirthPick('fire')}
                className={`flex cursor-pointer items-center justify-center gap-1 rounded border px-2 py-1.5 font-medium disabled:opacity-35 ${
                  birthPick === 'fire' ? 'border-orange-400 bg-[#3a2014] text-orange-100' : 'border-stone-700 bg-[#181310] text-stone-400'
                }`}
              >
                <Flame className="h-3 w-3" /> Fire
              </button>
              <button
                type="button"
                disabled={!unlockedEarthBirth}
                onClick={() => setBirthPick('earth')}
                className={`flex cursor-pointer items-center justify-center gap-1 rounded border px-2 py-1.5 font-medium disabled:opacity-35 ${
                  birthPick === 'earth' ? 'border-amber-300 bg-[#2f2519] text-amber-100' : 'border-stone-700 bg-[#181310] text-stone-400'
                }`}
              >
                <Mountain className="h-3 w-3" /> Earth
              </button>
            </div>
          </div>
        )}

        <div className="mt-4 font-mono-num text-[11px] text-stone-400">
          Next Life {archive.incarnation} · Lifetime Exorcisms {archive.totalExorcisms}
        </div>

        <button
          type="button"
          onClick={() => onPlayAgain(birthPick)}
          className="mt-5 flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-orange-400/55 bg-[#b85a24] px-5 py-2.5 text-sm font-semibold text-amber-50 transition hover:bg-[#cf6a2d]"
        >
          <RotateCcw className="h-4 w-4" />
          Reincarnate
        </button>
      </div>
    </div>
  );
}

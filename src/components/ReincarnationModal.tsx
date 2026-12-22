import { useState } from 'react';
import { Droplets, Flame, Mountain, RotateCcw, Wind } from 'lucide-react';
import type { ArchiveState, EssenceElement, RunStats } from '../game/types';

interface ReincarnationModalProps {
  stats: RunStats;
  archive: ArchiveState;
  onPlayAgain: (birthAffinity: 'blank' | EssenceElement) => void;
}

export function ReincarnationModal({ stats, archive, onPlayAgain }: ReincarnationModalProps) {
  const [birthPick, setBirthPick] = useState<'blank' | EssenceElement>('blank');
  const unlockedFireBirth = archive.karmaFire >= 2;
  const unlockedEarthBirth = archive.karmaEarth >= 2;
  const unlockedWaterBirth = (archive.karmaWater ?? 0) >= 2;
  const unlockedWindBirth = (archive.karmaWind ?? 0) >= 2;
  const anyUnlocked = unlockedFireBirth || unlockedEarthBirth || unlockedWaterBirth || unlockedWindBirth;
  const memoryCount =
    archive.discoveredEnemies.length +
    archive.discoveredEssences.length +
    archive.discoveredLocations.length +
    archive.discoveredMorphologies.length +
    archive.discoveredCards.length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-xl border border-amber-300/25 bg-[#1a1512] p-6 text-center shadow-2xl">
        <div className="text-xs font-medium tracking-wider text-amber-400 uppercase">The Cycle Continues</div>
        <h2 className="font-display mt-1 text-2xl text-amber-50">Reborn at the Birth-Tree</h2>
        <p className="mt-2 text-xs leading-relaxed text-stone-300">
          Your vessel broke on the Continent, yet your Memory endures as you return to a Birth-Tree.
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
            <div className="text-stone-400">Memory Recorded</div>
            <div className="mt-0.5 text-base font-semibold text-emerald-300">{memoryCount}</div>
          </div>
        </div>

        {/* Karmic Birth-Tree Selection unlocked through karma */}
        {anyUnlocked && (
          <div className="mt-4 rounded-lg border border-amber-300/20 bg-[#211a15] p-3 text-left">
            <div className="mb-2 font-mono-num text-[11px] font-medium text-amber-200">
              Next Birth-Tree · Fire {archive.karmaFire} · Earth {archive.karmaEarth} · Water {archive.karmaWater ?? 0} · Wind{' '}
              {archive.karmaWind ?? 0}
            </div>
            <div className="grid grid-cols-5 gap-1.5 text-[11px]">
              <button
                type="button"
                onClick={() => setBirthPick('blank')}
                className={`cursor-pointer rounded border px-1.5 py-1.5 font-medium ${
                  birthPick === 'blank' ? 'border-amber-300 bg-[#38291c] text-amber-100' : 'border-stone-700 bg-[#181310] text-stone-400'
                }`}
              >
                Random
              </button>
              <button
                type="button"
                disabled={!unlockedFireBirth}
                onClick={() => setBirthPick('fire')}
                className={`flex cursor-pointer items-center justify-center gap-1 rounded border px-1.5 py-1.5 font-medium disabled:opacity-35 ${
                  birthPick === 'fire' ? 'border-orange-400 bg-[#3a2014] text-orange-100' : 'border-stone-700 bg-[#181310] text-stone-400'
                }`}
              >
                <Flame className="h-3 w-3" /> Fire
              </button>
              <button
                type="button"
                disabled={!unlockedEarthBirth}
                onClick={() => setBirthPick('earth')}
                className={`flex cursor-pointer items-center justify-center gap-1 rounded border px-1.5 py-1.5 font-medium disabled:opacity-35 ${
                  birthPick === 'earth' ? 'border-amber-300 bg-[#2f2519] text-amber-100' : 'border-stone-700 bg-[#181310] text-stone-400'
                }`}
              >
                <Mountain className="h-3 w-3" /> Earth
              </button>
              <button
                type="button"
                disabled={!unlockedWaterBirth}
                onClick={() => setBirthPick('water')}
                className={`flex cursor-pointer items-center justify-center gap-1 rounded border px-1.5 py-1.5 font-medium disabled:opacity-35 ${
                  birthPick === 'water' ? 'border-sky-400 bg-[#142a38] text-sky-100' : 'border-stone-700 bg-[#181310] text-stone-400'
                }`}
              >
                <Droplets className="h-3 w-3" /> Water
              </button>
              <button
                type="button"
                disabled={!unlockedWindBirth}
                onClick={() => setBirthPick('wind')}
                className={`flex cursor-pointer items-center justify-center gap-1 rounded border px-1.5 py-1.5 font-medium disabled:opacity-35 ${
                  birthPick === 'wind' ? 'border-teal-400 bg-[#132c28] text-teal-100' : 'border-stone-700 bg-[#181310] text-stone-400'
                }`}
              >
                <Wind className="h-3 w-3" /> Wind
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

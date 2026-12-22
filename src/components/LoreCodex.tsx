import { useState } from 'react';
import { BookOpen, Brain, Compass, Droplets, Flame, Layers, Mountain, Skull, Sparkles, Wind, X } from 'lucide-react';
import { ATKS, cardLabel, ELEMENT_META, MOVES, RECIPE_META } from '../game/data/cards';
import { CALDEIRA_ENEMIES } from '../game/data/enemies';
import { LORE_ENTRIES } from '../game/data/lore';
import type { ArchiveState, EssenceElement } from '../game/types';
import { CONTINENT_SITES } from '../game/world/continent';

interface LoreCodexProps {
  open: boolean;
  archive: ArchiveState;
  onClose: () => void;
}

const ALL_ELEMENTS: EssenceElement[] = ['fire', 'earth', 'water', 'wind'];
const ALL_CARD_IDS = [
  ...Object.keys(MOVES).filter((id) => id !== 'walk'),
  ...Object.keys(ATKS),
];

function EssenceIcon({ el }: { el: EssenceElement }) {
  if (el === 'fire') return <Flame className="h-3.5 w-3.5 text-orange-400" />;
  if (el === 'earth') return <Mountain className="h-3.5 w-3.5 text-amber-300" />;
  if (el === 'water') return <Droplets className="h-3.5 w-3.5 text-sky-400" />;
  return <Wind className="h-3.5 w-3.5 text-teal-300" />;
}

export function LoreCodex({ open, archive, onClose }: LoreCodexProps) {
  const [tab, setTab] = useState<'memory' | 'lore'>('memory');

  if (!open) return null;

  const totalEnemies = Object.keys(CALDEIRA_ENEMIES).length;
  const totalLocations = CONTINENT_SITES.length;
  const totalMorphologies = Object.keys(RECIPE_META).length;
  const totalCards = ALL_CARD_IDS.length;

  const siteById = new Map(CONTINENT_SITES.map((s) => [s.id, s]));

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm">
      <div className="flex h-full w-full max-w-lg flex-col border-l border-amber-200/15 bg-[#16120f] shadow-2xl">
        <div className="flex items-center justify-between border-b border-amber-200/10 px-5 py-4">
          <div>
            <h2 className="font-display text-lg text-amber-50">Memory &amp; Codex</h2>
            <p className="text-xs text-stone-400">Knowledge retained across cycles and notes on the Continent</p>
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

        {/* Section switcher */}
        <div className="grid grid-cols-2 gap-2 border-b border-amber-200/10 bg-[#130f0d] px-5 py-2.5 text-xs">
          <button
            type="button"
            onClick={() => setTab('memory')}
            className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border py-2 font-medium transition ${
              tab === 'memory'
                ? 'border-amber-400/50 bg-[#2a1f16] text-amber-100'
                : 'border-stone-800 bg-[#181310] text-stone-400 hover:text-stone-200'
            }`}
          >
            <Brain className="h-3.5 w-3.5 text-amber-300" />
            Memory Archive
          </button>
          <button
            type="button"
            onClick={() => setTab('lore')}
            className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border py-2 font-medium transition ${
              tab === 'lore'
                ? 'border-amber-400/50 bg-[#2a1f16] text-amber-100'
                : 'border-stone-800 bg-[#181310] text-stone-400 hover:text-stone-200'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5 text-amber-300" />
            World Lore
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {tab === 'memory' ? (
            <>
              {/* Essences */}
              <section className="rounded-lg border border-amber-200/12 bg-[#1c1613] p-4">
                <div className="mb-2.5 flex items-center justify-between text-xs font-medium tracking-wider text-amber-300 uppercase">
                  <span className="flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5" /> Essences
                  </span>
                  <span className="font-mono-num text-stone-300">{archive.discoveredEssences.length}/4</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {ALL_ELEMENTS.map((el) => {
                    const known = archive.discoveredEssences.includes(el);
                    return (
                      <div
                        key={el}
                        className={`flex items-center gap-2 rounded-md border px-3 py-2 ${
                          known
                            ? `${ELEMENT_META[el].borderClass} bg-[#221b16] text-stone-100`
                            : 'border-stone-800 bg-[#15110e] text-stone-600'
                        }`}
                      >
                        <EssenceIcon el={el} />
                        <span>{known ? ELEMENT_META[el].label : 'Undiscovered'}</span>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Core Combinations */}
              <section className="rounded-lg border border-amber-200/12 bg-[#1c1613] p-4">
                <div className="mb-2.5 flex items-center justify-between text-xs font-medium tracking-wider text-amber-300 uppercase">
                  <span>Core Combinations</span>
                  <span className="font-mono-num text-stone-300">
                    {archive.discoveredMorphologies.length}/{totalMorphologies}
                  </span>
                </div>
                {archive.discoveredMorphologies.length === 0 ? (
                  <p className="text-xs text-stone-500">Pair two Essences inside your Vessel to record a Core Morphology.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5 text-xs">
                    {archive.discoveredMorphologies.map((morph) => {
                      const meta = Object.values(RECIPE_META).find((m) => m.morphology === morph);
                      return (
                        <span
                          key={morph}
                          className="rounded-md border border-amber-300/30 bg-[#251c15] px-2.5 py-1 text-amber-100"
                          title={meta ? `${meta.label}: ${meta.summary}` : undefined}
                        >
                          {morph}
                          {meta ? ` (${ELEMENT_META[meta.hearth].label}/${ELEMENT_META[meta.season].label})` : ''}
                        </span>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Locations */}
              <section className="rounded-lg border border-amber-200/12 bg-[#1c1613] p-4">
                <div className="mb-2.5 flex items-center justify-between text-xs font-medium tracking-wider text-amber-300 uppercase">
                  <span className="flex items-center gap-1.5">
                    <Compass className="h-3.5 w-3.5" /> Locations
                  </span>
                  <span className="font-mono-num text-stone-300">
                    {archive.discoveredLocations.length}/{totalLocations}
                  </span>
                </div>
                {archive.discoveredLocations.length === 0 ? (
                  <p className="text-xs text-stone-500">Enter active ruins, shrines, or the Mountain to record locations.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5 text-xs">
                    {archive.discoveredLocations.map((locId) => {
                      const site = siteById.get(locId);
                      return (
                        <span
                          key={locId}
                          className="rounded-md border border-stone-700 bg-[#221b17] px-2.5 py-1 text-stone-200"
                        >
                          {site?.name ?? locId}
                        </span>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Enemies */}
              <section className="rounded-lg border border-amber-200/12 bg-[#1c1613] p-4">
                <div className="mb-2.5 flex items-center justify-between text-xs font-medium tracking-wider text-amber-300 uppercase">
                  <span className="flex items-center gap-1.5">
                    <Skull className="h-3.5 w-3.5" /> Enemies Encountered
                  </span>
                  <span className="font-mono-num text-stone-300">
                    {archive.discoveredEnemies.length}/{totalEnemies}
                  </span>
                </div>
                {archive.discoveredEnemies.length === 0 ? (
                  <p className="text-xs text-stone-500">Engage Echoes in battle to record enemy profiles.</p>
                ) : (
                  <div className="space-y-1.5 text-xs">
                    {archive.discoveredEnemies.map((enemyKey) => {
                      const def = CALDEIRA_ENEMIES[enemyKey];
                      return (
                        <div
                          key={enemyKey}
                          className="rounded-md border border-stone-700/70 bg-[#211b17] px-3 py-2"
                        >
                          <div className="font-medium text-amber-100">{def?.n ?? enemyKey}</div>
                          {def?.desc && <div className="mt-0.5 text-[11px] text-stone-400">{def.desc}</div>}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Cards */}
              <section className="rounded-lg border border-amber-200/12 bg-[#1c1613] p-4">
                <div className="mb-2.5 flex items-center justify-between text-xs font-medium tracking-wider text-amber-300 uppercase">
                  <span className="flex items-center gap-1.5">
                    <Layers className="h-3.5 w-3.5" /> Cards Learned
                  </span>
                  <span className="font-mono-num text-stone-300">
                    {archive.discoveredCards.length}/{totalCards}
                  </span>
                </div>
                {archive.discoveredCards.length === 0 ? (
                  <p className="text-xs text-stone-500">Draft and battle with techniques to record your known cards.</p>
                ) : (
                  <div className="flex flex-wrap gap-1.5 text-xs">
                    {archive.discoveredCards.map((cardId) => (
                      <span
                        key={cardId}
                        className="rounded-md border border-stone-700 bg-[#221b17] px-2.5 py-1 text-stone-200"
                      >
                        {cardLabel(cardId)}
                      </span>
                    ))}
                  </div>
                )}
              </section>
            </>
          ) : (
            LORE_ENTRIES.map((entry) => (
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
            ))
          )}
        </div>

        <div className="flex items-center justify-between border-t border-amber-200/10 bg-[#130f0d] px-5 py-3 text-xs">
          <span className="font-mono-num text-[11px] text-stone-400">
            Life {archive.incarnation} · Exorcisms {archive.totalExorcisms}
          </span>
          <span className="text-[11px] text-stone-500">Memory endures across cycles</span>
        </div>
      </div>
    </div>
  );
}

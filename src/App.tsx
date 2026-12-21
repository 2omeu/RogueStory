import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, FlaskConical, Flame, Volume2, VolumeX } from 'lucide-react';
import { BattleView } from './components/BattleView';
import { CaveView } from './components/CaveView';
import { DebugBattleModal } from './components/DebugBattleModal';
import { EssenceRewardModal, type EssenceRewardPayload } from './components/EssenceRewardModal';
import { InsightDraftModal, type CardChoicePayload } from './components/InsightDraftModal';
import { LoreCodex } from './components/LoreCodex';
import { ReincarnationModal } from './components/ReincarnationModal';
import { TitleScreen } from './components/TitleScreen';
import { WorldCanvas } from './components/WorldCanvas';
import { sound } from './game/audio';
import { canMoveToNode, createCaveState, getCaveNode, revealAdjacentNodes } from './game/cave';
import { AMBUSH_CHANCE, ATKS, cardLabel, cloneDeck, DEFAULT_DECK, MOVES, PLAYER_MAX_HP, RECIPE_META } from './game/data/cards';
import {
  buildAwakeningDraft,
  buildFuelCardDraft,
  computePlayerBonuses,
  createInitialCore,
  ESSENCES_PER_CARD,
  FORGE_ITEMS,
  GRADE_SPECS,
  HIDDEN_SKIP_PLAYS,
  pickBattleEssences,
  SOUL_SEALS,
  type CardDraftOption,
} from './game/data/progression';
import { loadArchive, saveArchive } from './game/storage';
import type {
  ArchiveState,
  BattleDebugConfig,
  BattleModifiers,
  BattleStartOptions,
  CaveNode,
  CaveState,
  CoreState,
  DeckCounts,
  EssenceElement,
  ForgeItemId,
  ForgeItemInstance,
  RecipeKey,
  RunStats,
  Scene,
  SealId,
} from './game/types';

function freshStats(): RunStats {
  return {
    battlesWon: 0,
    foesExorcised: 0,
    essencesAbsorbed: 0,
    cardsCrafted: 0,
    maxDepth: 0,
    resonancesFormed: [],
  };
}

function buildAllCardsDeck(): DeckCounts {
  const mv: Record<string, number> = {};
  const at: Record<string, number> = {};
  Object.keys(MOVES).forEach((k) => {
    if (k !== 'walk') mv[k] = 1;
  });
  Object.keys(ATKS).forEach((k) => {
    at[k] = 1;
  });
  return { mv, at };
}

export default function App() {
  const itemUidRef = useRef(1);
  const [archive, setArchive] = useState<ArchiveState>(() => loadArchive());
  const [scene, setScene] = useState<Scene>('title');
  const [cave, setCave] = useState<CaveState>(() => createCaveState());
  const [deck, setDeck] = useState<DeckCounts>(() => cloneDeck(DEFAULT_DECK));
  const [core, setCore] = useState<CoreState>(() => createInitialCore());
  const [hp, setHp] = useState<number>(PLAYER_MAX_HP);
  const [stats, setStats] = useState<RunStats>(() => freshStats());
  const [worldResetKey, setWorldResetKey] = useState<number>(0);

  const [pendingReward, setPendingReward] = useState<EssenceRewardPayload | null>(null);
  const [selectedEssence, setSelectedEssence] = useState<EssenceElement>('fire');
  const [draftQueue, setDraftQueue] = useState<CardChoicePayload[]>([]);

  const [battleOpts, setBattleOpts] = useState<BattleStartOptions | null>(null);
  const [battleNodeId, setBattleNodeId] = useState<number | null>(null);
  const [battleIsDebug, setBattleIsDebug] = useState<boolean>(false);
  const [battleDepth, setBattleDepth] = useState<number>(1);

  const [codexOpen, setCodexOpen] = useState<boolean>(false);
  const [debugOpen, setDebugOpen] = useState<boolean>(false);

  const bonuses = useMemo(() => computePlayerBonuses(core, archive.seals), [core, archive.seals]);
  const maxHp = PLAYER_MAX_HP + bonuses.maxHpBonus;
  const morphLabel = core.morphology ? RECIPE_META[core.morphology].morphology : 'Unformed';
  const coreLabel = `${bonuses.grade.label}${core.morphology ? ` · ${morphLabel}` : ''}`;

  const persistArchive = useCallback((updater: (prev: ArchiveState) => ArchiveState) => {
    setArchive((prev) => {
      const next = updater(prev);
      saveArchive(next);
      return next;
    });
  }, []);

  useEffect(() => {
    sound.setMuted(archive.muted);
  }, [archive.muted]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paramHp = Number(params.get('hp'));
    const paramFoes = Number(params.get('foes'));
    const useAll = params.get('cards') === 'all';
    const paramScene = params.get('scene');

    const startDeck = useAll ? buildAllCardsDeck() : cloneDeck(DEFAULT_DECK);
    const startHp = Number.isFinite(paramHp) && paramHp > 0 ? Math.min(99, Math.round(paramHp)) : PLAYER_MAX_HP;

    if (useAll) setDeck(startDeck);
    if (Number.isFinite(paramHp) && paramHp > 0) setHp(startHp);
    if (params.get('debug') === '1') setDebugOpen(true);

    if (paramScene === 'cave') {
      setScene('cave');
    } else if (paramScene === 'battle') {
      const count = Number.isFinite(paramFoes) && paramFoes >= 1 ? Math.min(5, Math.round(paramFoes)) : 1;
      setBattleOpts({
        deck: startDeck,
        enemyCount: count,
        depth: count >= 3 ? 3 : 1,
        startHp,
      });
      setBattleDepth(count >= 3 ? 3 : 1);
      setBattleIsDebug(true);
      setScene('battle');
    }
  }, []);

  const buildBattleMods = useCallback((): BattleModifiers => ({
    coreLabel,
    maxHp,
    maxEnergyBonus: bonuses.maxEnergyBonus,
    startEnergyBonus: bonuses.startEnergyBonus,
    regenBonus: bonuses.regenBonus,
    dodgeSpeedBonus: bonuses.dodgeSpeedBonus,
    extraAtkDraw: bonuses.extraAtkDraw,
    items: core.items,
  }), [bonuses, core.items, coreLabel, maxHp]);

  const resetRun = useCallback((birthAffinity: 'blank' | 'fire' | 'earth' = 'blank') => {
    const startCore = createInitialCore();
    if (birthAffinity === 'fire' || birthAffinity === 'earth') {
      startCore.hearth = birthAffinity;
    }
    const baseMaxHp = PLAYER_MAX_HP + (archive.seals.includes('seal_granite') ? 4 : 0);
    setCave(createCaveState());
    setDeck(cloneDeck(DEFAULT_DECK));
    setCore(startCore);
    setHp(baseMaxHp);
    setStats(freshStats());
    setPendingReward(null);
    setDraftQueue([]);
    setBattleOpts(null);
    setBattleNodeId(null);
    setBattleIsDebug(false);
    setWorldResetKey(0);
  }, [archive.seals]);

  const handleStartRun = () => {
    sound.click();
    resetRun('blank');
    setScene('world');
  };

  const handleEnterCaldera = useCallback(() => {
    setScene('cave');
  }, []);

  const handleLeaveCave = () => {
    setWorldResetKey((k) => k + 1);
    setScene('world');
  };

  const openEssenceReward = useCallback((source: string, options: Array<'fire' | 'earth'>) => {
    setSelectedEssence(options[0]);
    setPendingReward({ source, options });
  }, []);

  const addKarma = useCallback((essence: 'fire' | 'earth') => {
    persistArchive((prev) => ({
      ...prev,
      karmaFire: prev.karmaFire + (essence === 'fire' ? 1 : 0),
      karmaEarth: prev.karmaEarth + (essence === 'earth' ? 1 : 0),
    }));
  }, [persistArchive]);

  const startCaveBattle = useCallback(
    (node: CaveNode, isAmbush = false) => {
      const enemyCount = node.depth >= 3 ? 2 : 1;
      const enemyHpBonus = node.depth >= 4 ? 1 : 0;
      setBattleNodeId(node.id);
      setBattleDepth(node.depth);
      setBattleIsDebug(false);
      setBattleOpts({
        deck: cloneDeck(deck),
        enemyCount,
        enemyHpBonus,
        depth: node.depth,
        startHp: hp,
        modifiers: buildBattleMods(),
      });
      if (isAmbush) {
        setCave((prev) => ({
          ...prev,
          lastNote: `Ambush inside ${node.name}. Corrupted echoes close in.`,
        }));
      }
      setScene('battle');
    },
    [buildBattleMods, deck, hp],
  );

  const handleMoveNode = (nodeId: number) => {
    if (!canMoveToNode(cave, nodeId)) return;
    const target = getCaveNode(cave, nodeId);
    if (!target) return;

    const firstVisit = !cave.visited.includes(nodeId);
    const updatedCave: CaveState = {
      ...cave,
      currentNode: nodeId,
      visited: firstVisit ? [...cave.visited, nodeId] : cave.visited,
      revealed: revealAdjacentNodes(cave, nodeId),
      lastNote: firstVisit ? `Entered ${target.name} (Depth ${target.depth}).` : `Returned to ${target.name}.`,
    };
    setCave(updatedCave);

    setStats((prev) => ({
      ...prev,
      maxDepth: Math.max(prev.maxDepth, target.depth),
    }));
    persistArchive((prev) => ({
      ...prev,
      bestDepth: Math.max(prev.bestDepth, target.depth),
    }));

    if (firstVisit && target.type === 'battle' && !updatedCave.completedBattles.includes(target.id)) {
      if (Math.random() < AMBUSH_CHANCE) {
        startCaveBattle(target, true);
      }
    }
  };

  const handleAbsorbVein = (node: CaveNode) => {
    if (cave.depletedEssenceNodes.includes(node.id)) return;
    const isFire = node.type === 'essenceFire';
    setCave((prev) => ({
      ...prev,
      depletedEssenceNodes: [...prev.depletedEssenceNodes, node.id],
      lastNote: `Touched the ${isFire ? 'Fire' : 'Earth'} vein inside ${node.name}.`,
    }));
    openEssenceReward(isFire ? 'Fire Vein Essence' : 'Earth Vein Essence', [isFire ? 'fire' : 'earth']);
  };

  const finishEssence = useCallback((note: string, essence: EssenceElement) => {
    if (pendingReward?.fromHeld) {
      setCore((prev) => ({
        ...prev,
        heldEssences: {
          ...prev.heldEssences,
          [essence]: Math.max(0, prev.heldEssences[essence] - 1),
        },
      }));
    }
    addKarma(essence);
    setStats((prev) => ({
      ...prev,
      essencesAbsorbed: prev.essencesAbsorbed + 1,
    }));
    setCave((prev) => ({ ...prev, lastNote: note }));
    setPendingReward(null);
  }, [addKarma, pendingReward?.fromHeld]);

  const handleHoldEssence = (essence: EssenceElement) => {
    setCore((prev) => ({
      ...prev,
      heldEssences: {
        ...prev.heldEssences,
        [essence]: prev.heldEssences[essence] + 1,
      },
    }));
    setCave((prev) => ({
      ...prev,
      lastNote: `Absorbed ${essence === 'fire' ? 'Fire' : 'Earth'} Essence without committing it yet. Channel it anytime from Core.`,
    }));
    setPendingReward(null);
  };

  const handleChannelHeldEssence = (essence: EssenceElement) => {
    if (core.heldEssences[essence] <= 0) return;
    setSelectedEssence(essence);
    setPendingReward({
      source: 'Absorbed Essence',
      options: [essence],
      fromHeld: true,
    });
  };

  const handleAnchorHearth = (essence: 'fire' | 'earth') => {
    setCore((prev) => ({ ...prev, hearth: essence }));
    finishEssence(
      `Anchored ${essence === 'fire' ? 'Fire' : 'Earth'} Hearth. Your next Essence will lock your Season and morphology.`,
      essence,
    );
  };

  const handleAnchorSeason = (essence: EssenceElement) => {
    if (!core.hearth) return;
    const recipe = `${core.hearth[0]}${essence[0]}` as RecipeKey;
    const meta = RECIPE_META[recipe];

    setCore((prev) => ({
      ...prev,
      season: essence,
      morphology: recipe,
    }));

    setDraftQueue((prev) => [
      ...prev,
      { mode: 'awakening', choices: buildAwakeningDraft(recipe) },
    ]);

    setStats((prev) => ({
      ...prev,
      resonancesFormed: prev.resonancesFormed.includes(meta.morphology)
        ? prev.resonancesFormed
        : [...prev.resonancesFormed, meta.morphology],
    }));

    persistArchive((prev) => ({
      ...prev,
      totalCrafts: prev.totalCrafts + 1,
      discoveredMorphologies: prev.discoveredMorphologies.includes(meta.morphology)
        ? prev.discoveredMorphologies
        : [...prev.discoveredMorphologies, meta.morphology],
    }));

    finishEssence(
      `Awakened ${meta.morphology} Core (${meta.label}). Choose your first Signature technique.`,
      essence,
    );
  };

  // Fuel Core: advances Grade, tracks fed Essences, offers 1 card choice every 2 Essences fueled
  const handleFuelCore = (essence: EssenceElement) => {
    const grade = GRADE_SPECS[Math.min(GRADE_SPECS.length - 1, core.gradeIndex)];
    const nextGrade = GRADE_SPECS[core.gradeIndex + 1];

    const newFuel = core.fuel + 1;
    const brokeThrough = !!nextGrade && newFuel >= grade.fuelNeeded;
    const targetGrade = brokeThrough ? nextGrade : grade;

    const nextFed = [...core.fedEssences, essence];
    const nextProgress = core.fuelCardProgress + 1;
    const grantsCard = nextProgress >= ESSENCES_PER_CARD;

    const nextCore: CoreState = {
      ...core,
      gradeIndex: targetGrade.index,
      fuel: brokeThrough ? 0 : nextGrade ? newFuel : core.fuel,
      fuelCardProgress: grantsCard ? 0 : nextProgress,
      fedEssences: nextFed,
    };

    setCore(nextCore);

    if (grantsCard) {
      setDraftQueue((prev) => [
        ...prev,
        { mode: 'fuel', choices: buildFuelCardDraft(nextCore) },
      ]);
    }

    if (brokeThrough && nextGrade) {
      const hpGain = nextGrade.maxHpBonus - grade.maxHpBonus;
      const cap = PLAYER_MAX_HP + nextGrade.maxHpBonus + (archive.seals.includes('seal_granite') ? 4 : 0);
      setHp((prev) => Math.min(cap, prev + hpGain));
      sound.victory();
      finishEssence(
        `Breakthrough to ${nextGrade.label} Grade (${nextGrade.rank})! +${hpGain} Max HP.${grantsCard ? ' New card choices unlocked.' : ''}`,
        essence,
      );
    } else {
      finishEssence(
        `Fueled Core with ${essence === 'fire' ? 'Fire' : 'Earth'} Essence${nextGrade ? ` (${newFuel}/${grade.fuelNeeded} → ${nextGrade.label})` : ''}.${grantsCard ? ' New card choices unlocked.' : ''}`,
        essence,
      );
    }
  };

  const handleForgeItem = (essence: 'fire' | 'earth', itemId: ForgeItemId) => {
    const uid = itemUidRef.current++;
    setCore((prev) => ({
      ...prev,
      items: [...prev.items, { uid, id: itemId }],
    }));
    finishEssence(`Forged ${FORGE_ITEMS[itemId].name} (usable free in combat).`, essence);
  };

  const handlePressSeal = (essence: 'fire' | 'earth', sealId: SealId) => {
    persistArchive((prev) => ({
      ...prev,
      seals: prev.seals.includes(sealId) ? prev.seals : [...prev.seals, sealId],
    }));
    if (sealId === 'seal_granite') {
      setHp((prev) => prev + 4);
    }
    finishEssence(`Etched Seal Tattoo: ${SOUL_SEALS[sealId].name} (${SOUL_SEALS[sealId].summary}).`, essence);
  };

  // --- Battle Results + Hidden Skip Retry Counter ---
  const handleBattleWin = (
    remainingHp: number,
    foesDefeated: number,
    initialFoeKeys: string[],
    remainingItems: ForgeItemInstance[],
    cardsPlayed: number,
  ) => {
    setHp(Math.max(1, remainingHp));

    let nextSkipPending = core.skipPending;
    let nextSkipPlays = core.skipPlays;
    let triggerRetryDraft = false;

    if (nextSkipPending && core.morphology) {
      nextSkipPlays += cardsPlayed;
      if (nextSkipPlays >= HIDDEN_SKIP_PLAYS) {
        nextSkipPending = false;
        nextSkipPlays = 0;
        triggerRetryDraft = true;
      }
    }

    setCore((prev) => ({
      ...prev,
      items: remainingItems,
      skipPending: nextSkipPending,
      skipPlays: nextSkipPlays,
    }));

    if (triggerRetryDraft) {
      setDraftQueue((prev) => [
        ...prev,
        { mode: 'skip_retry', choices: buildFuelCardDraft(core) },
      ]);
    }

    setCave((prev) => ({
      ...prev,
      completedBattles:
        battleNodeId !== null && !prev.completedBattles.includes(battleNodeId)
          ? [...prev.completedBattles, battleNodeId]
          : prev.completedBattles,
      lastNote: 'Echoes dispelled. Condensing battle Essence.',
    }));

    setStats((prev) => ({
      ...prev,
      battlesWon: prev.battlesWon + 1,
      foesExorcised: prev.foesExorcised + foesDefeated,
    }));

    persistArchive((prev) => ({
      ...prev,
      totalExorcisms: prev.totalExorcisms + foesDefeated,
    }));

    const droppedEssences = pickBattleEssences(initialFoeKeys);
    setBattleOpts(null);
    setBattleNodeId(null);
    setScene('cave');
    openEssenceReward(
      droppedEssences.length > 1 ? 'Victory — Choose Echo Essence' : `Victory — ${droppedEssences[0] === 'fire' ? 'Fire' : 'Earth'} Essence`,
      droppedEssences,
    );
  };

  const handlePickDraftCard = (choice: CardDraftOption) => {
    setDeck((prev) => {
      const next = cloneDeck(prev);
      const pile = next[choice.cardType];
      const starterPool = choice.cardType === 'at' ? ['strike', 'throw_kunai', 'shove'] : ['run', 'jump', 'guard'];
      const starter = starterPool.find((id) => (pile[id] ?? 0) > 0);
      if (starter) {
        if (pile[starter] <= 1) delete pile[starter];
        else pile[starter] -= 1;
      }
      pile[choice.cardId] = (pile[choice.cardId] ?? 0) + 1;
      return next;
    });
    setCore((prev) => ({
      ...prev,
      cardsDrafted: prev.cardsDrafted + 1,
      skipPending: false,
      skipPlays: 0,
    }));
    setStats((prev) => ({ ...prev, cardsCrafted: prev.cardsCrafted + 1 }));
    setCave((prev) => ({
      ...prev,
      lastNote: `Added ${cardLabel(choice.cardId)} to your deck.`,
    }));
    setDraftQueue((prev) => prev.slice(1));
  };

  const handleSkipDraftCard = () => {
    setCore((prev) => ({
      ...prev,
      skipPending: true,
      skipPlays: 0,
    }));
    setDraftQueue((prev) => prev.slice(1));
  };

  const handleBattleLose = (foesDefeated: number) => {
    setStats((prev) => ({
      ...prev,
      foesExorcised: prev.foesExorcised + foesDefeated,
    }));
    persistArchive((prev) => ({
      ...prev,
      incarnation: prev.incarnation + 1,
      totalExorcisms: prev.totalExorcisms + foesDefeated,
    }));
    setBattleOpts(null);
    setBattleNodeId(null);
    setScene('reincarnated');
  };

  const handleLaunchDebugBattle = (config: BattleDebugConfig) => {
    const enemyTypes: string[] = [];
    Object.entries(config.foes).forEach(([key, count]) => {
      for (let i = 0; i < count; i++) enemyTypes.push(key);
    });
    if (!enemyTypes.length) return;
    setBattleIsDebug(true);
    setBattleDepth(3);
    setBattleOpts({
      deck: cloneDeck(config.deck),
      enemyTypes,
      startHp: config.hp,
      depth: 3,
      modifiers: buildBattleMods(),
    });
    setScene('battle');
  };

  const handleToggleMute = () => {
    persistArchive((prev) => {
      const muted = !prev.muted;
      sound.setMuted(muted);
      return { ...prev, muted };
    });
  };

  const activeDraft = !pendingReward && draftQueue.length > 0 ? draftQueue[0] : null;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#120f0d] text-stone-100">
      {scene !== 'title' && (
        <header className="flex h-12 shrink-0 items-center justify-between border-b border-amber-200/10 bg-[#15110e] px-4">
          <div className="flex items-center gap-2.5">
            <Flame className="h-4 w-4 text-amber-400" />
            <span className="font-display text-sm font-semibold tracking-wider text-amber-50">
              Ashen Ascent
            </span>
            <span className="text-stone-600">·</span>
            <span className="text-xs text-stone-400">
              {scene === 'world'
                ? 'Valley'
                : scene === 'cave'
                  ? 'Caldera'
                  : scene === 'battle'
                    ? battleIsDebug
                      ? 'Test Arena'
                      : 'Combat'
                    : 'Reincarnation'}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleToggleMute}
              title={archive.muted ? 'Unmute audio' : 'Mute audio'}
              aria-label={archive.muted ? 'Unmute audio' : 'Mute audio'}
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-stone-400 transition hover:bg-stone-800/80 hover:text-amber-200"
            >
              {archive.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setCodexOpen(true)}
              title="Lore Codex"
              aria-label="Lore Codex"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-stone-400 transition hover:bg-stone-800/80 hover:text-amber-200"
            >
              <BookOpen className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setDebugOpen(true)}
              title="Test Arena"
              aria-label="Test Arena"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-stone-400 transition hover:bg-stone-800/80 hover:text-amber-200"
            >
              <FlaskConical className="h-4 w-4" />
            </button>
          </div>
        </header>
      )}

      {scene === 'title' && (
        <TitleScreen
          archive={archive}
          onStart={handleStartRun}
          onOpenCodex={() => setCodexOpen(true)}
          onOpenDebug={() => setDebugOpen(true)}
        />
      )}

      <div className={scene === 'world' ? 'flex flex-1 flex-col overflow-hidden' : 'hidden'}>
        <WorldCanvas
          active={scene === 'world'}
          resetKey={worldResetKey}
          incarnation={archive.incarnation}
          hp={hp}
          maxHp={maxHp}
          coreLabel={coreLabel}
          frameText={`${archive.seals.length}`}
          onEnterCaldera={handleEnterCaldera}
        />
      </div>

      {scene === 'cave' && (
        <CaveView
          cave={cave}
          hp={hp}
          maxHp={maxHp}
          core={core}
          seals={archive.seals}
          deck={deck}
          onMoveNode={handleMoveNode}
          onStartBattle={(node) => startCaveBattle(node, false)}
          onAbsorbEssence={handleAbsorbVein}
          onChannelHeldEssence={handleChannelHeldEssence}
          onLeaveCave={handleLeaveCave}
        />
      )}

      {scene === 'battle' && battleOpts && (
        <BattleView
          options={battleOpts}
          maxHp={Math.max(maxHp, battleOpts.startHp ?? maxHp)}
          depth={battleDepth}
          isDebug={battleIsDebug}
          onWin={handleBattleWin}
          onLose={handleBattleLose}
          onExitDebug={() => {
            setBattleOpts(null);
            setScene(cave.visited.length > 1 ? 'cave' : 'world');
          }}
        />
      )}

      {pendingReward && (
        <EssenceRewardModal
          reward={pendingReward}
          selectedEssence={selectedEssence}
          core={core}
          seals={archive.seals}
          onSelectEssence={setSelectedEssence}
          onAnchorHearth={handleAnchorHearth}
          onAnchorSeason={handleAnchorSeason}
          onFuelCore={handleFuelCore}
          onForgeItem={handleForgeItem}
          onPressSeal={handlePressSeal}
          onHoldEssence={handleHoldEssence}
          onClose={() => setPendingReward(null)}
        />
      )}

      {activeDraft && (
        <InsightDraftModal
          draft={activeDraft}
          morphology={core.morphology}
          onPickCard={handlePickDraftCard}
          onSkip={handleSkipDraftCard}
        />
      )}

      {scene === 'reincarnated' && (
        <ReincarnationModal
          stats={stats}
          archive={archive}
          onPlayAgain={(birthAffinity) => {
            sound.click();
            resetRun(birthAffinity);
            setScene('world');
          }}
        />
      )}

      <LoreCodex
        open={codexOpen}
        discoveredMorphologies={archive.discoveredMorphologies}
        onClose={() => setCodexOpen(false)}
      />

      <DebugBattleModal
        open={debugOpen}
        onClose={() => setDebugOpen(false)}
        onLaunchBattle={handleLaunchDebugBattle}
        onJumpScene={(target) => setScene(target)}
      />
    </div>
  );
}

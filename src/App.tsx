import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, FlaskConical, Flame, Maximize2, Minimize2, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { BattleView } from './components/BattleView';
import { CaveView } from './components/CaveView';
import { DebugBattleModal } from './components/DebugBattleModal';
import { EssenceRewardModal, type EssenceRewardPayload } from './components/EssenceRewardModal';
import { InsightDraftModal, type CardChoicePayload } from './components/InsightDraftModal';
import { LiberationModal } from './components/LiberationModal';
import { LoreCodex } from './components/LoreCodex';
import { ReincarnationModal } from './components/ReincarnationModal';
import { TitleScreen } from './components/TitleScreen';
import { WorldCanvas } from './components/WorldCanvas';
import { sound } from './game/audio';
import { canMoveToNode, getCaveNode, nodeEssenceElement, revealAdjacentNodes } from './game/cave';
import {
  AMBUSH_CHANCE,
  ATKS,
  cardLabel,
  cloneDeck,
  DEFAULT_DECK,
  ELEMENT_META,
  makeRecipeKey,
  MOVES,
  PLAYER_MAX_HP,
  RECIPE_META,
} from './game/data/cards';
import {
  buildAwakeningDraft,
  buildDualPoolDraft,
  buildFuelCardDraft,
  canFuelCoreWithGrade,
  computePlayerBonuses,
  createInitialCore,
  ESSENCES_PER_CARD,
  FORGE_ESSENCES_REQUIRED,
  FORGE_ITEMS,
  GRADE_SPECS,
  gradeLabel,
  HIDDEN_SKIP_PLAYS,
  pickBattleEssences,
  rollEssenceGradeInZone,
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
  HeldEssenceItem,
  QuadrantId,
  RunStats,
  Scene,
  SealId,
  WorldRunState,
} from './game/types';
import {
  canUnlockCrossing,
  createWorldRunState,
  CROSSINGS,
  getSiteSpec,
  KEY_BY_QUADRANT,
} from './game/world/continent';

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

function quadrantForBirthAffinity(affinity: 'blank' | EssenceElement): QuadrantId | undefined {
  if (affinity === 'fire') return 'nw';
  if (affinity === 'wind') return 'ne';
  if (affinity === 'water') return 'sw';
  if (affinity === 'earth') return Math.random() < 0.5 ? 'nw' : 'sw';
  return undefined;
}

export default function App() {
  const itemUidRef = useRef(1);
  const essenceUidRef = useRef(1);
  const [archive, setArchive] = useState<ArchiveState>(() => loadArchive());
  const [scene, setScene] = useState<Scene>('title');
  const [worldRun, setWorldRun] = useState<WorldRunState>(() => createWorldRunState());
  const [deck, setDeck] = useState<DeckCounts>(() => cloneDeck(DEFAULT_DECK));
  const [core, setCore] = useState<CoreState>(() => createInitialCore());
  const [hp, setHp] = useState<number>(PLAYER_MAX_HP);
  const [stats, setStats] = useState<RunStats>(() => freshStats());
  const [worldResetKey, setWorldResetKey] = useState<number>(0);
  const [runSeed, setRunSeed] = useState<number>(1);
  const [exitReturnCoords, setExitReturnCoords] = useState<{ x: number; y: number } | null>(null);

  const [pendingReward, setPendingReward] = useState<EssenceRewardPayload | null>(null);
  const [selectedEssence, setSelectedEssence] = useState<EssenceElement>('fire');
  const [draftQueue, setDraftQueue] = useState<CardChoicePayload[]>([]);

  const [battleOpts, setBattleOpts] = useState<BattleStartOptions | null>(null);
  const [battleNodeId, setBattleNodeId] = useState<number | null>(null);
  const [battleIsDebug, setBattleIsDebug] = useState<boolean>(false);
  const [battleDepth, setBattleDepth] = useState<number>(1);

  const [codexOpen, setCodexOpen] = useState<boolean>(false);
  const [debugOpen, setDebugOpen] = useState<boolean>(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [fsNote, setFsNote] = useState<string | null>(null);
  const fsNoteTimerRef = useRef<number | null>(null);

  const activeCave = useMemo(
    () => worldRun.sites[worldRun.currentSiteId] ?? Object.values(worldRun.sites)[0],
    [worldRun],
  );

  const updateActiveCave = useCallback((updater: (prev: CaveState) => CaveState) => {
    setWorldRun((prev) => {
      const current = prev.sites[prev.currentSiteId];
      if (!current) return prev;
      return {
        ...prev,
        sites: {
          ...prev.sites,
          [prev.currentSiteId]: updater(current),
        },
      };
    });
  }, []);

  const bonuses = useMemo(() => computePlayerBonuses(core), [core]);
  const maxHp = PLAYER_MAX_HP + bonuses.maxHpBonus;
  const morphLabel =
    core.morphology && RECIPE_META[core.morphology]
      ? RECIPE_META[core.morphology].morphology
      : core.hearth && core.season
        ? `${ELEMENT_META[core.hearth].label}/${ELEMENT_META[core.season].label}`
        : 'Unformed';
  const coreLabel = `${bonuses.grade.label}${core.hearth && core.season ? ` · ${morphLabel}` : ''}`;

  const persistArchive = useCallback((updater: (prev: ArchiveState) => ArchiveState) => {
    setArchive((prev) => {
      const next = updater(prev);
      saveArchive(next);
      return next;
    });
  }, []);

  const recordMemory = useCallback(
    (patch: {
      enemies?: string[];
      essences?: EssenceElement[];
      locations?: string[];
      morphologies?: string[];
      cards?: string[];
    }) => {
      persistArchive((prev) => {
        const mergeStr = (cur: string[], add?: string[]) => {
          if (!add || add.length === 0) return cur;
          const next = new Set(cur);
          let changed = false;
          for (const item of add) {
            if (!next.has(item)) {
              next.add(item);
              changed = true;
            }
          }
          return changed ? Array.from(next) : cur;
        };
        const mergeEss = (cur: EssenceElement[], add?: EssenceElement[]) => {
          if (!add || add.length === 0) return cur;
          const next = new Set(cur);
          let changed = false;
          for (const item of add) {
            if (!next.has(item)) {
              next.add(item);
              changed = true;
            }
          }
          return changed ? Array.from(next) : cur;
        };
        const discoveredEnemies = mergeStr(prev.discoveredEnemies, patch.enemies);
        const discoveredEssences = mergeEss(prev.discoveredEssences, patch.essences);
        const discoveredLocations = mergeStr(prev.discoveredLocations, patch.locations);
        const discoveredMorphologies = mergeStr(prev.discoveredMorphologies, patch.morphologies);
        const discoveredCards = mergeStr(prev.discoveredCards, patch.cards);
        if (
          discoveredEnemies === prev.discoveredEnemies &&
          discoveredEssences === prev.discoveredEssences &&
          discoveredLocations === prev.discoveredLocations &&
          discoveredMorphologies === prev.discoveredMorphologies &&
          discoveredCards === prev.discoveredCards
        ) {
          return prev;
        }
        return {
          ...prev,
          discoveredEnemies,
          discoveredEssences,
          discoveredLocations,
          discoveredMorphologies,
          discoveredCards,
        };
      });
    },
    [persistArchive],
  );

  useEffect(() => {
    sound.setMuted(archive.muted);
  }, [archive.muted]);

  useEffect(() => {
    const syncFs = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      setIsFullscreen(Boolean(document.fullscreenElement || doc.webkitFullscreenElement));
    };
    document.addEventListener('fullscreenchange', syncFs);
    document.addEventListener('webkitfullscreenchange', syncFs);
    syncFs();
    return () => {
      document.removeEventListener('fullscreenchange', syncFs);
      document.removeEventListener('webkitfullscreenchange', syncFs);
      if (fsNoteTimerRef.current) window.clearTimeout(fsNoteTimerRef.current);
    };
  }, []);

  const showFsNotice = useCallback((msg: string) => {
    setFsNote(msg);
    if (fsNoteTimerRef.current) window.clearTimeout(fsNoteTimerRef.current);
    fsNoteTimerRef.current = window.setTimeout(() => setFsNote(null), 3200);
  }, []);

  const handleToggleFullscreen = useCallback(async () => {
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const root = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    const active = Boolean(document.fullscreenElement || doc.webkitFullscreenElement);
    try {
      if (active) {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
      } else if (root.requestFullscreen) {
        await root.requestFullscreen();
      } else if (root.webkitRequestFullscreen) {
        await root.webkitRequestFullscreen();
      } else {
        showFsNotice('Fullscreen not supported in this browser — try Add to Home Screen.');
      }
    } catch {
      showFsNotice('Fullscreen blocked here — try opening in a separate browser tab.');
    }
  }, [showFsNotice]);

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
    gradeIndex: core.gradeIndex,
    maxHp,
    maxEnergyBonus: bonuses.maxEnergyBonus,
    startEnergyBonus: bonuses.startEnergyBonus,
    regenBonus: bonuses.regenBonus,
    dodgeSpeedBonus: bonuses.dodgeSpeedBonus,
    extraAtkDraw: bonuses.extraAtkDraw,
    items: core.items,
  }), [bonuses, core.gradeIndex, core.items, coreLabel, maxHp]);

  const resetRun = useCallback(
    (birthAffinity: 'blank' | EssenceElement = 'blank', skipRecord = false) => {
      const startCore = createInitialCore();
      setWorldRun(createWorldRunState(quadrantForBirthAffinity(birthAffinity)));
      setDeck(cloneDeck(DEFAULT_DECK));
      setCore(startCore);
      setHp(PLAYER_MAX_HP);
      setStats(freshStats());
      setPendingReward(null);
      setDraftQueue([]);
      setBattleOpts(null);
      setBattleNodeId(null);
      setBattleIsDebug(false);
      setExitReturnCoords(null);
      setWorldResetKey(0);
      setRunSeed((n) => n + 1);
      if (!skipRecord) {
        recordMemory({
          cards: [...Object.keys(DEFAULT_DECK.mv), ...Object.keys(DEFAULT_DECK.at)],
        });
      }
    },
    [recordMemory],
  );

  const handleConfirmRestartRun = () => {
    sound.click();
    persistArchive((prev) => ({
      ...prev,
      incarnation: prev.incarnation + 1,
    }));
    setBattleOpts(null);
    setBattleNodeId(null);
    setPendingReward(null);
    setDraftQueue([]);
    setResetConfirmOpen(false);
    setCodexOpen(false);
    setScene('reincarnated');
  };

  const handleStartRun = () => {
    sound.click();
    resetRun('blank');
    setScene('world');
  };

  const handleEnterSite = useCallback(
    (siteId: string) => {
      setWorldRun((prev) => {
        if (!prev.activeSiteIds.includes(siteId)) return prev;
        return { ...prev, currentSiteId: siteId };
      });
      recordMemory({ locations: [siteId] });
      setScene('cave');
    },
    [recordMemory],
  );

  const handleLeaveCave = () => {
    const spec = getSiteSpec(activeCave.siteId);
    setExitReturnCoords({ x: spec.x, y: spec.y + 78 });
    setWorldResetKey((k) => k + 1);
    setScene('world');
  };

  const handleUnlockCrossing = useCallback((crossingId: string) => {
    const cr = CROSSINGS.find((c) => c.id === crossingId);
    if (!cr) return;
    setWorldRun((prev) => {
      if (prev.unlockedCrossings.includes(crossingId)) return prev;
      if (!canUnlockCrossing(cr, prev.passageKeys, prev.collectedKeys)) return prev;
      const spendPassageKey = cr.kind !== 'mountain_gate';
      return {
        ...prev,
        passageKeys: spendPassageKey ? Math.max(0, prev.passageKeys - 1) : prev.passageKeys,
        unlockedCrossings: [...prev.unlockedCrossings, crossingId],
      };
    });
  }, []);

  const openEssenceReward = useCallback(
    (source: string, options: EssenceElement[], gradeIndex: number) => {
      recordMemory({ essences: options });
      setSelectedEssence(options[0]);
      setPendingReward({ source, options, gradeIndex });
    },
    [recordMemory],
  );

  const addKarma = useCallback(
    (essence: EssenceElement) => {
      persistArchive((prev) => ({
        ...prev,
        karmaFire: prev.karmaFire + (essence === 'fire' ? 1 : 0),
        karmaEarth: prev.karmaEarth + (essence === 'earth' ? 1 : 0),
        karmaWater: prev.karmaWater + (essence === 'water' ? 1 : 0),
        karmaWind: prev.karmaWind + (essence === 'wind' ? 1 : 0),
      }));
    },
    [persistArchive],
  );

  const startCaveBattle = useCallback(
    (node: CaveNode, isAmbush = false) => {
      const zoneGrade = activeCave.gradeIndex ?? 0;
      const isBossEncounter = node.type === 'boss';
      const isMountainBoss = isBossEncounter && !!activeCave.isMountain;
      const enemyCount = isBossEncounter ? 1 : node.depth >= 3 || zoneGrade >= 2 ? 2 : 1;
      const enemyHpBonus = isBossEncounter ? 0 : zoneGrade * 2 + (node.depth >= 4 ? 1 : 0);
      const enemyArmorBonus = isBossEncounter ? 0 : zoneGrade >= 3 ? 1 : 0;

      setBattleNodeId(node.id);
      setBattleDepth(node.depth);
      setBattleIsDebug(false);
      setBattleOpts({
        deck: cloneDeck(deck),
        enemyCount,
        enemyTypes: isBossEncounter && !isMountainBoss ? ['zone_boss'] : undefined,
        enemyHpBonus,
        enemyArmorBonus,
        zoneGradeIndex: zoneGrade,
        zoneElements: activeCave.elements,
        isBossEncounter: isMountainBoss,
        depth: node.depth,
        startHp: hp,
        modifiers: buildBattleMods(),
      });
      if (isAmbush) {
        updateActiveCave((prev) => ({
          ...prev,
          lastNote: `Ambush inside ${node.name}. Corrupted echoes close in.`,
        }));
      }
      setScene('battle');
    },
    [activeCave.elements, activeCave.gradeIndex, activeCave.isMountain, buildBattleMods, deck, hp, updateActiveCave],
  );

  const handleMoveNode = (nodeId: number) => {
    if (!canMoveToNode(activeCave, nodeId)) return;
    const target = getCaveNode(activeCave, nodeId);
    if (!target) return;

    const firstVisit = !activeCave.visited.includes(nodeId);
    const isOuterExit = target.type === 'exit' && !activeCave.keyGranted && activeCave.quadrant !== 'mountain';
    const keyEl = activeCave.quadrant !== 'mountain' ? KEY_BY_QUADRANT[activeCave.quadrant] : null;
    const grantsMountainKey = isOuterExit && activeCave.gradeIndex === 3 && keyEl !== null;

    const updatedCave: CaveState = {
      ...activeCave,
      currentNode: nodeId,
      visited: firstVisit ? [...activeCave.visited, nodeId] : activeCave.visited,
      revealed: revealAdjacentNodes(activeCave, nodeId),
      keyGranted: activeCave.keyGranted || isOuterExit,
      lastNote: grantsMountainKey && keyEl
        ? `Reached ${target.name}! Claimed a Passage Key and attuned the ${ELEMENT_META[keyEl].label} Mountain Key!`
        : isOuterExit
          ? `Reached ${target.name} and claimed a Passage Key to unlock region borders!`
          : firstVisit
            ? `Entered ${target.name} (Depth ${target.depth}).`
            : `Returned to ${target.name}.`,
    };

    if (isOuterExit) sound.victory();

    setWorldRun((prev) => ({
      ...prev,
      passageKeys: isOuterExit ? prev.passageKeys + 1 : prev.passageKeys,
      collectedKeys:
        grantsMountainKey && keyEl && !prev.collectedKeys.includes(keyEl)
          ? [...prev.collectedKeys, keyEl]
          : prev.collectedKeys,
      sites: {
        ...prev.sites,
        [prev.currentSiteId]: updatedCave,
      },
    }));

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
    if (activeCave.depletedEssenceNodes.includes(node.id)) return;
    const el = nodeEssenceElement(node.type);
    if (!el) return;
    const elLabel = ELEMENT_META[el].label;
    updateActiveCave((prev) => ({
      ...prev,
      depletedEssenceNodes: [...prev.depletedEssenceNodes, node.id],
      lastNote: `Touched the ${elLabel} vein inside ${node.name}.`,
    }));
    const rolledGrade = rollEssenceGradeInZone(activeCave.gradeIndex ?? 0, activeCave.isMountain ? 4 : 0);
    openEssenceReward(`${elLabel} Vein Essence`, [el], rolledGrade);
  };

  const finishEssence = useCallback(
    (note: string, essence: EssenceElement) => {
      if (pendingReward?.fromHeld) {
        const heldUid = pendingReward.heldUid;
        const matchGrade = pendingReward.gradeIndex;
        setCore((prev) => {
          let removed = false;
          return {
            ...prev,
            heldEssences: prev.heldEssences.filter((it) => {
              if (removed) return true;
              if (heldUid !== undefined ? it.uid === heldUid : it.element === essence && it.gradeIndex === matchGrade) {
                removed = true;
                return false;
              }
              return true;
            }),
          };
        });
      }
      addKarma(essence);
      setStats((prev) => ({
        ...prev,
        essencesAbsorbed: prev.essencesAbsorbed + 1,
      }));
      updateActiveCave((prev) => ({ ...prev, lastNote: note }));
      setPendingReward(null);
    },
    [addKarma, pendingReward?.fromHeld, pendingReward?.gradeIndex, pendingReward?.heldUid, updateActiveCave],
  );

  const handleHoldEssence = (essence: EssenceElement, gradeIndex: number) => {
    const elLabel = ELEMENT_META[essence].label;
    const heldItem: HeldEssenceItem = {
      uid: essenceUidRef.current++,
      element: essence,
      gradeIndex,
    };
    recordMemory({ essences: [essence] });
    setCore((prev) => ({
      ...prev,
      heldEssences: [...prev.heldEssences, heldItem],
    }));
    updateActiveCave((prev) => ({
      ...prev,
      lastNote: `Stored ${elLabel} (${gradeLabel(gradeIndex)}) Essence in your Vessel. Channel or pair two into a Core anytime.`,
    }));
    setPendingReward(null);
  };

  const handleChannelHeldEssence = (item: HeldEssenceItem) => {
    if (!core.heldEssences.some((x) => x.uid === item.uid)) return;
    setSelectedEssence(item.element);
    setPendingReward({
      source: 'Vessel Essence',
      options: [item.element],
      gradeIndex: item.gradeIndex,
      fromHeld: true,
      heldUid: item.uid,
    });
  };

  const handleAwakenCore = (hearthItem: HeldEssenceItem, seasonItem: HeldEssenceItem) => {
    const usedHeldUids = new Set<number>();
    if (hearthItem.uid >= 0) usedHeldUids.add(hearthItem.uid);
    if (seasonItem.uid >= 0) usedHeldUids.add(seasonItem.uid);

    const dropWasUsed = !!pendingReward?.fromHeld || hearthItem.uid < 0 || seasonItem.uid < 0;
    const extraDrop: HeldEssenceItem | null =
      !dropWasUsed && pendingReward
        ? { uid: essenceUidRef.current++, element: selectedEssence, gradeIndex: pendingReward.gradeIndex }
        : null;

    const recipe = makeRecipeKey(hearthItem.element, seasonItem.element);

    setCore((prev) => {
      const remaining = prev.heldEssences.filter((it) => !usedHeldUids.has(it.uid));
      if (extraDrop) remaining.push(extraDrop);
      return {
        ...prev,
        hearth: hearthItem.element,
        season: seasonItem.element,
        morphology: recipe,
        heldEssences: remaining,
      };
    });

    if (recipe) {
      const meta = RECIPE_META[recipe];
      setDraftQueue((prev) => [
        ...prev,
        { mode: 'awakening', choices: buildAwakeningDraft(recipe) },
      ]);
      setStats((prev) => ({
        ...prev,
        essencesAbsorbed: prev.essencesAbsorbed + (pendingReward?.fromHeld ? 0 : 1),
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
      updateActiveCave((prev) => ({
        ...prev,
        lastNote: `Awakened ${meta.morphology} Core (${meta.label}). Choose your first Signature technique.`,
      }));
    } else {
      setDraftQueue((prev) => [
        ...prev,
        { mode: 'awakening', choices: buildDualPoolDraft(hearthItem.element, seasonItem.element) },
      ]);
      setStats((prev) => ({
        ...prev,
        essencesAbsorbed: prev.essencesAbsorbed + (pendingReward?.fromHeld ? 0 : 1),
      }));
      persistArchive((prev) => ({
        ...prev,
        totalCrafts: prev.totalCrafts + 1,
      }));
      updateActiveCave((prev) => ({
        ...prev,
        lastNote: `Harmonized ${ELEMENT_META[hearthItem.element].label} Hearth with ${ELEMENT_META[seasonItem.element].label} Season. Choose a technique from either Essence pool.`,
      }));
    }

    addKarma(hearthItem.element);
    addKarma(seasonItem.element);
    setPendingReward(null);
  };

  // Fuel Core: advances Grade (Peak requires next grade+ Essence), offers 1 card choice every 2 Essences fueled
  const handleFuelCore = (essence: EssenceElement, gradeIndex: number) => {
    if (!canFuelCoreWithGrade(core.gradeIndex, gradeIndex, core.fuel)) return;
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
      const cap = PLAYER_MAX_HP + nextGrade.maxHpBonus + (core.seals.includes('seal_granite') ? 4 : 0);
      setHp((prev) => Math.min(cap, prev + hpGain));
      sound.victory();
      finishEssence(
        `Breakthrough to ${nextGrade.label} Grade (${nextGrade.rank})! +${hpGain} Max HP.${grantsCard ? ' New card choices unlocked.' : ''}`,
        essence,
      );
    } else {
      finishEssence(
        `Fueled Core with ${ELEMENT_META[essence].label} (${gradeLabel(gradeIndex)}) Essence${nextGrade ? ` (${newFuel}/${grade.fuelNeeded} → ${nextGrade.label})` : ''}.${grantsCard ? ' New card choices unlocked.' : ''}`,
        essence,
      );
    }
  };

  const handleForgeEssence = (essence: EssenceElement, itemId: ForgeItemId) => {
    const cur = core.forgeProject;
    const targetId = cur ? cur.itemId : itemId;
    const required = cur ? cur.required : FORGE_ESSENCES_REQUIRED;
    const nextProgress = (cur ? cur.progress : 0) + 1;

    if (nextProgress >= required) {
      const uid = itemUidRef.current++;
      setCore((prev) => ({
        ...prev,
        forgeProject: null,
        items: [...prev.items, { uid, id: targetId }],
      }));
      finishEssence(`Completed Forge Project: ${FORGE_ITEMS[targetId].name} (usable free in combat).`, essence);
    } else {
      setCore((prev) => ({
        ...prev,
        forgeProject: { itemId: targetId, progress: nextProgress, required },
      }));
      finishEssence(
        `Invested ${ELEMENT_META[essence].label} into ${FORGE_ITEMS[targetId].name} (${nextProgress}/${required}).`,
        essence,
      );
    }
  };

  const handleFeedSeal = (essence: EssenceElement, sealId: SealId, gradeIndex: number) => {
    const def = SOUL_SEALS[sealId];
    if (!def || gradeIndex < def.minGradeIndex || core.seals.includes(sealId)) return;

    const cur =
      core.sealProject && core.sealProject.sealId === sealId
        ? core.sealProject
        : { sealId, progress: 0, required: def.required, minGradeIndex: def.minGradeIndex };
    const nextProgress = cur.progress + 1;
    const completes = nextProgress >= def.required;

    setCore((prev) => ({
      ...prev,
      seals: completes && !prev.seals.includes(sealId) ? [...prev.seals, sealId] : prev.seals,
      sealProject: completes ? null : { ...cur, progress: nextProgress },
    }));

    if (completes && sealId === 'seal_granite') {
      setHp((prev) => prev + 4);
    }

    if (completes) {
      finishEssence(`Etched Soul Seal Relic: ${def.name} (${def.summary}).`, essence);
    } else {
      finishEssence(
        `Empowered ${def.name} Seal (${nextProgress}/${def.required} high-grade Essences).`,
        essence,
      );
    }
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

    const isBossVictory =
      !battleIsDebug &&
      battleNodeId !== null &&
      getCaveNode(activeCave, battleNodeId)?.type === 'boss';
    const isPeakVictory = isBossVictory && Boolean(activeCave.isMountain);

    let nextSkipPending = core.skipPending;
    let nextSkipPlays = core.skipPlays;
    let triggerRetryDraft = false;

    if (nextSkipPending && core.season) {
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

    if (triggerRetryDraft && !isPeakVictory) {
      setDraftQueue((prev) => [
        ...prev,
        { mode: 'skip_retry', choices: buildFuelCardDraft(core) },
      ]);
    }

    updateActiveCave((prev) => ({
      ...prev,
      completedBattles:
        battleNodeId !== null && !prev.completedBattles.includes(battleNodeId)
          ? [...prev.completedBattles, battleNodeId]
          : prev.completedBattles,
      lastNote: isPeakVictory
        ? 'The Peak Guardian fell at the crown of the Central Mountain!'
        : isBossVictory
          ? 'Zone Sovereign vanquished! Step into the Exit above to claim your keys.'
          : 'Echoes dispelled. Condensing battle Essence.',
    }));

    setStats((prev) => ({
      ...prev,
      battlesWon: prev.battlesWon + 1,
      foesExorcised: prev.foesExorcised + foesDefeated,
    }));

    persistArchive((prev) => ({
      ...prev,
      totalExorcisms: prev.totalExorcisms + foesDefeated,
      peakLiberations: prev.peakLiberations + (isPeakVictory ? 1 : 0),
    }));

    if (!battleIsDebug && initialFoeKeys.length > 0) {
      recordMemory({ enemies: initialFoeKeys });
    }

    if (isPeakVictory) {
      sound.victory();
      setBattleOpts(null);
      setBattleNodeId(null);
      setScene('liberated');
      return;
    }

    const zoneGrade = activeCave.gradeIndex ?? 0;
    const minDropGrade = activeCave.isMountain ? 3 : isBossVictory ? Math.max(0, zoneGrade - 1) : 0;
    const droppedGrade = rollEssenceGradeInZone(zoneGrade, minDropGrade);
    const droppedEssences = pickBattleEssences(initialFoeKeys, activeCave.elements);
    setBattleOpts(null);
    setBattleNodeId(null);
    setScene('cave');
    openEssenceReward(
      droppedEssences.length > 1
        ? 'Choose Echo Essence'
        : `${ELEMENT_META[droppedEssences[0]].label} Essence`,
      droppedEssences,
      droppedGrade,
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
    recordMemory({ cards: [choice.cardId] });
    setCore((prev) => ({
      ...prev,
      cardsDrafted: prev.cardsDrafted + 1,
      skipPending: false,
      skipPlays: 0,
    }));
    setStats((prev) => ({ ...prev, cardsCrafted: prev.cardsCrafted + 1 }));
    updateActiveCave((prev) => ({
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
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-[#120f0d] text-stone-100">
      {scene !== 'title' && (
        <header className="flex h-12 shrink-0 items-center justify-between border-b border-amber-200/10 bg-[#15110e] px-4 mobile-port:h-10 mobile-port:px-2.5">
          <div className="flex min-w-0 items-center gap-2.5 mobile-port:gap-2">
            <Flame className="h-4 w-4 shrink-0 text-amber-400" />
            <span className="font-display shrink-0 text-sm font-semibold tracking-wider whitespace-nowrap text-amber-50 mobile-port:text-xs">
              Rogue Story
            </span>
            <span className="text-stone-600">·</span>
            <span className="truncate text-xs text-stone-400 mobile-port:text-[11px]">
              {scene === 'world'
                ? 'Continent'
                : scene === 'cave'
                  ? activeCave.siteName
                  : scene === 'battle'
                    ? battleIsDebug
                      ? 'Test Arena'
                      : 'Combat'
                    : scene === 'liberated'
                      ? 'Immortal Liberation'
                      : 'Reincarnation'}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            <button
              type="button"
              onClick={handleToggleFullscreen}
              title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-md text-stone-400 transition hover:bg-stone-800/80 hover:text-amber-200 sm:h-8 sm:w-8"
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={handleToggleMute}
              title={archive.muted ? 'Unmute audio' : 'Mute audio'}
              aria-label={archive.muted ? 'Unmute audio' : 'Mute audio'}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-md text-stone-400 transition hover:bg-stone-800/80 hover:text-amber-200 sm:h-8 sm:w-8"
            >
              {archive.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => setCodexOpen(true)}
              title="Lore Codex"
              aria-label="Lore Codex"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-md text-stone-400 transition hover:bg-stone-800/80 hover:text-amber-200 sm:h-8 sm:w-8"
            >
              <BookOpen className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setDebugOpen(true)}
              title="Test Arena"
              aria-label="Test Arena"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-md text-stone-400 transition hover:bg-stone-800/80 hover:text-amber-200 sm:h-8 sm:w-8"
            >
              <FlaskConical className="h-4 w-4" />
            </button>
            {(scene === 'world' || scene === 'cave' || scene === 'battle') && (
              <button
                type="button"
                onClick={() => {
                  sound.click();
                  setResetConfirmOpen(true);
                }}
                title="Restart Run (Reincarnate)"
                aria-label="Restart Run"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-md text-rose-300/80 transition hover:bg-rose-950/60 hover:text-rose-200 sm:h-8 sm:w-8"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            )}
          </div>
        </header>
      )}

      {fsNote && (
        <div
          role="status"
          className="fixed top-14 left-1/2 z-50 max-w-[92vw] -translate-x-1/2 rounded-lg border border-amber-300/30 bg-[#1e1712]/95 px-3.5 py-2 text-center text-xs text-amber-100 shadow-xl backdrop-blur-sm"
        >
          {fsNote}
        </div>
      )}

      {scene === 'title' && (
        <TitleScreen
          archive={archive}
          isFullscreen={isFullscreen}
          onToggleFullscreen={handleToggleFullscreen}
          onStart={handleStartRun}
          onOpenCodex={() => setCodexOpen(true)}
          onOpenDebug={() => setDebugOpen(true)}
        />
      )}

      <div className={scene === 'world' ? 'flex flex-1 flex-col overflow-hidden' : 'hidden'}>
        <WorldCanvas
          active={scene === 'world'}
          resetKey={worldResetKey}
          runSeed={runSeed}
          worldRun={worldRun}
          exitReturnCoords={exitReturnCoords}
          hp={hp}
          maxHp={maxHp}
          coreLabel={coreLabel}
          frameText={`${core.seals.length}`}
          onEnterSite={handleEnterSite}
          onUnlockCrossing={handleUnlockCrossing}
        />
      </div>

      {scene === 'cave' && (
        <CaveView
          cave={activeCave}
          passageKeys={worldRun.passageKeys}
          collectedKeys={worldRun.collectedKeys}
          hp={hp}
          maxHp={maxHp}
          core={core}
          seals={core.seals}
          sealProject={core.sealProject}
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
          onEncounterFoes={(foeKeys) => {
            if (!battleIsDebug) recordMemory({ enemies: foeKeys });
          }}
          onWin={handleBattleWin}
          onLose={handleBattleLose}
          onExitDebug={() => {
            setBattleOpts(null);
            setScene(activeCave.visited.length > 1 ? 'cave' : 'world');
          }}
        />
      )}

      {pendingReward && (
        <EssenceRewardModal
          reward={pendingReward}
          selectedEssence={selectedEssence}
          core={core}
          seals={core.seals}
          sealProject={core.sealProject}
          onSelectEssence={setSelectedEssence}
          onAwakenCore={handleAwakenCore}
          onFuelCore={handleFuelCore}
          onForgeEssence={handleForgeEssence}
          onFeedSeal={handleFeedSeal}
          onHoldEssence={handleHoldEssence}
          onClose={() => setPendingReward(null)}
        />
      )}

      {activeDraft && (
        <InsightDraftModal
          draft={activeDraft}
          morphology={core.morphology}
          hearth={core.hearth}
          season={core.season}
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

      {scene === 'liberated' && (
        <LiberationModal
          core={core}
          stats={stats}
          archive={archive}
          onBeginNewCycle={() => {
            sound.click();
            resetRun('blank');
            setScene('world');
          }}
        />
      )}

      <LoreCodex
        open={codexOpen}
        archive={archive}
        onClose={() => setCodexOpen(false)}
      />

      <DebugBattleModal
        open={debugOpen}
        onClose={() => setDebugOpen(false)}
        onLaunchBattle={handleLaunchDebugBattle}
        onJumpScene={(target) => setScene(target)}
      />

      {resetConfirmOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-xl border border-rose-400/35 bg-[#1b1412] p-6 shadow-2xl">
            <div className="flex items-center gap-2.5 text-rose-300">
              <RotateCcw className="h-5 w-5 shrink-0" />
              <h3 className="font-display text-lg text-rose-100">Restart This Life?</h3>
            </div>
            <p className="mt-3 text-sm leading-relaxed text-stone-300">
              Abandon your current run and reincarnate as if you had fallen? Your Core, Deck, Soul Seals, Forge items,
              and Keys from this run will be lost, while your Memory Codex and lifetime record remain intact.
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  sound.click();
                  setResetConfirmOpen(false);
                }}
                className="cursor-pointer rounded-lg border border-stone-700 bg-[#241d19] px-4 py-2 text-xs font-medium text-stone-200 transition hover:bg-stone-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmRestartRun}
                className="cursor-pointer rounded-lg border border-rose-400/50 bg-rose-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-600"
              >
                End Run &amp; Reincarnate
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

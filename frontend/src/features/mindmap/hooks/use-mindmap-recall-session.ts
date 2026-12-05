'use client';

import { useCallback, useMemo, useState } from 'react';
import {
  FlashcardApiService,
  type FlashcardDeck,
} from '@/features/flashcards/services/flashcard.service';
import { extractErrorMessage } from '@/services/api';
import {
  MindmapRecallRating,
  MindmapStudyPhase,
} from '../constants/mindmap.constants';
import type { MindmapGraph, MindmapNode } from '../services/mindmap.service';
import {
  type NodeRecallMask,
  buildAncestorBreadcrumb,
  buildDfsReviewOrder,
  buildEdgeHintMap,
  buildFlashcardsFromMindmapNodes,
  buildGuidedVirtualGraph,
  collectAncestorsForNodes,
  evaluateGuidedNodeMask,
} from '../utils/mindmap-recall.strategy';
import type { MindmapTreeModel } from '../utils/mindmap-tree.util';

export interface GuidedStudySummaryStats {
  readonly total: number;
  readonly rememberedCount: number;
  readonly fuzzyCount: number;
  readonly forgotCount: number;
  readonly weakCount: number;
}

export interface GuidedWeakNodeItem {
  readonly node: MindmapNode;
  readonly rating: MindmapRecallRating;
}

export interface GuidedStudyContext {
  readonly phase: MindmapStudyPhase;
  readonly currentIndex: number;
  readonly totalQueue: number;
  readonly currentNode: MindmapNode | null;
  readonly currentBreadcrumb: string;
  readonly currentEdgeHint?: string;
  readonly stats: GuidedStudySummaryStats;
  readonly weakNodes: GuidedWeakNodeItem[];
  readonly creatingDeck: boolean;
  readonly createdDeck: FlashcardDeck | null;
  readonly deckError: string | null;
}

export function useMindmapRecallSession({
  mindmapTitle,
  baseGraph,
  baseTree,
  onFocusNode,
  onFitSummary,
  onAfterModeChange,
}: {
  mindmapTitle: string;
  baseGraph: MindmapGraph;
  baseTree: MindmapTreeModel;
  onFocusNode?: (nodeId: string) => void;
  onFitSummary?: () => void;
  onAfterModeChange?: () => void;
}) {
  const [phase, setPhase] = useState<MindmapStudyPhase>(MindmapStudyPhase.IDLE);
  const [queue, setQueue] = useState<string[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [revealedIds, setRevealedIds] = useState<ReadonlySet<string>>(() => new Set());
  const [ratings, setRatings] = useState<Record<string, MindmapRecallRating>>({});
  const [creatingDeck, setCreatingDeck] = useState(false);
  const [createdDeck, setCreatedDeck] = useState<FlashcardDeck | null>(null);
  const [deckError, setDeckError] = useState<string | null>(null);

  const isStudyMode = phase !== MindmapStudyPhase.IDLE;
  const edgeHints = useMemo(() => buildEdgeHintMap(baseGraph), [baseGraph]);
  const queueIds = useMemo(() => new Set(queue), [queue]);

  const currentNodeId =
    phase === MindmapStudyPhase.THINKING || phase === MindmapStudyPhase.REVEALED
      ? queue[currentIndex] ?? null
      : null;

  const effectiveGraph = useMemo(
    () =>
      isStudyMode
        ? buildGuidedVirtualGraph(
            baseGraph,
            baseTree,
            revealedIds,
            phase === MindmapStudyPhase.SUMMARY,
          )
        : baseGraph,
    [baseGraph, baseTree, isStudyMode, phase, revealedIds],
  );

  const nodeMasks = useMemo(() => {
    const map = new Map<string, NodeRecallMask>();
    if (!isStudyMode) return map;
    const snapshot = {
      phase,
      activeNodeId: currentNodeId,
      queueIds,
      revealedIds,
      ratings,
    };
    for (const node of baseGraph.nodes) {
      map.set(node.id, evaluateGuidedNodeMask(node, baseTree, edgeHints, snapshot));
    }
    return map;
  }, [baseGraph.nodes, baseTree, currentNodeId, edgeHints, isStudyMode, phase, queueIds, ratings, revealedIds]);

  const stats = useMemo<GuidedStudySummaryStats>(() => {
    let rememberedCount = 0;
    let fuzzyCount = 0;
    let forgotCount = 0;
    for (const id of queue) {
      const r = ratings[id];
      if (r === MindmapRecallRating.REMEMBERED) rememberedCount += 1;
      else if (r === MindmapRecallRating.FUZZY) fuzzyCount += 1;
      else if (r === MindmapRecallRating.FORGOT) forgotCount += 1;
    }
    return {
      total: queue.length,
      rememberedCount,
      fuzzyCount,
      forgotCount,
      weakCount: fuzzyCount + forgotCount,
    };
  }, [queue, ratings]);

  const startFullReview = useCallback(() => {
    const dfsOrder = buildDfsReviewOrder(baseTree);
    setQueue(dfsOrder);
    setCurrentIndex(0);
    setRevealedIds(new Set());
    setRatings({});
    setCreatedDeck(null);
    setDeckError(null);
    setPhase(dfsOrder.length > 0 ? MindmapStudyPhase.THINKING : MindmapStudyPhase.SUMMARY);
    onAfterModeChange?.();
    if (dfsOrder[0]) {
      setTimeout(() => onFocusNode?.(dfsOrder[0]), 70);
    }
  }, [baseTree, onAfterModeChange, onFocusNode]);

  const startWeakReview = useCallback(() => {
    const weakSet = new Set(
      queue.filter(
        (id) =>
          ratings[id] === MindmapRecallRating.FORGOT ||
          ratings[id] === MindmapRecallRating.FUZZY,
      ),
    );
    if (weakSet.size === 0) return;

    const weakOrder = buildDfsReviewOrder(baseTree, weakSet);
    const preservedRemembered = new Set(
      queue.filter((id) => ratings[id] === MindmapRecallRating.REMEMBERED),
    );
    const neededAncestors = collectAncestorsForNodes(weakSet, baseTree);
    const initialRevealed = new Set<string>([...preservedRemembered, ...neededAncestors]);

    const nextRatings: Record<string, MindmapRecallRating> = {};
    for (const id of preservedRemembered) {
      nextRatings[id] = MindmapRecallRating.REMEMBERED;
    }

    setQueue(weakOrder);
    setCurrentIndex(0);
    setRevealedIds(initialRevealed);
    setRatings(nextRatings);
    setCreatedDeck(null);
    setDeckError(null);
    setPhase(MindmapStudyPhase.THINKING);
    onAfterModeChange?.();
    if (weakOrder[0]) {
      setTimeout(() => onFocusNode?.(weakOrder[0]), 70);
    }
  }, [baseTree, onAfterModeChange, onFocusNode, queue, ratings]);

  const revealCurrent = useCallback(() => {
    if (phase !== MindmapStudyPhase.THINKING || !currentNodeId) return;
    setRevealedIds((prev) => new Set(prev).add(currentNodeId));
    setPhase(MindmapStudyPhase.REVEALED);
  }, [currentNodeId, phase]);

  const rateCurrent = useCallback(
    (rating: MindmapRecallRating) => {
      if (!currentNodeId || (phase !== MindmapStudyPhase.REVEALED && phase !== MindmapStudyPhase.THINKING)) {
        return;
      }
      setRevealedIds((prev) => new Set(prev).add(currentNodeId));
      setRatings((prev) => ({ ...prev, [currentNodeId]: rating }));

      const nextIndex = currentIndex + 1;
      if (nextIndex < queue.length) {
        setCurrentIndex(nextIndex);
        setPhase(MindmapStudyPhase.THINKING);
        setTimeout(() => onFocusNode?.(queue[nextIndex]), 70);
      } else {
        setPhase(MindmapStudyPhase.SUMMARY);
        setTimeout(() => onFitSummary?.(), 90);
      }
    },
    [currentIndex, currentNodeId, onFitSummary, onFocusNode, phase, queue],
  );

  const jumpToNode = useCallback(
    (nodeId: string) => {
      if (phase === MindmapStudyPhase.IDLE || phase === MindmapStudyPhase.SUMMARY) return;
      const idx = queue.indexOf(nodeId);
      if (idx === -1) return;
      setCurrentIndex(idx);
      const alreadyRevealed = revealedIds.has(nodeId);
      setPhase(alreadyRevealed ? MindmapStudyPhase.REVEALED : MindmapStudyPhase.THINKING);
      onFocusNode?.(nodeId);
    },
    [onFocusNode, phase, queue, revealedIds],
  );

  const exportWeakNodesToFlashcards = useCallback(async () => {
    const weakSet = new Set(
      queue.filter(
        (id) =>
          ratings[id] === MindmapRecallRating.FORGOT ||
          ratings[id] === MindmapRecallRating.FUZZY,
      ),
    );
    if (weakSet.size === 0) return;

    const cards = buildFlashcardsFromMindmapNodes(mindmapTitle, baseGraph, baseTree, weakSet);
    if (cards.length === 0) return;

    setCreatingDeck(true);
    setDeckError(null);
    try {
      const cleanTitle = mindmapTitle.trim() || 'Sơ đồ tư duy';
      const deck = await FlashcardApiService.createDeckBatch({
        title: `Ôn nút yếu: ${cleanTitle}`.slice(0, 140),
        description: `Trích xuất ${cards.length} thẻ từ các nhánh Mơ hồ & Quên trong "${cleanTitle}".`,
        cards,
      });
      setCreatedDeck(deck);
    } catch (err) {
      setDeckError(
        extractErrorMessage(
          err,
          'Không thể tạo bộ thẻ ghi nhớ lúc này. Vui lòng thử lại.',
        ),
      );
    } finally {
      setCreatingDeck(false);
    }
  }, [baseGraph, baseTree, mindmapTitle, queue, ratings]);

  const exitStudyMode = useCallback(() => {
    setPhase(MindmapStudyPhase.IDLE);
    setQueue([]);
    setCurrentIndex(0);
    setRevealedIds(new Set());
    setRatings({});
    setCreatedDeck(null);
    setDeckError(null);
    onAfterModeChange?.();
  }, [onAfterModeChange]);

  const currentNode = currentNodeId ? baseTree.nodeMap.get(currentNodeId) ?? null : null;
  const currentBreadcrumb = useMemo(
    () => (currentNodeId ? buildAncestorBreadcrumb(currentNodeId, baseTree) : ''),
    [baseTree, currentNodeId],
  );

  const weakNodes = useMemo<GuidedWeakNodeItem[]>(() => {
    const forgotList: GuidedWeakNodeItem[] = [];
    const fuzzyList: GuidedWeakNodeItem[] = [];
    for (const id of queue) {
      const r = ratings[id];
      const n = baseTree.nodeMap.get(id);
      if (!n) continue;
      if (r === MindmapRecallRating.FORGOT) forgotList.push({ node: n, rating: r });
      else if (r === MindmapRecallRating.FUZZY) fuzzyList.push({ node: n, rating: r });
    }
    return [...forgotList, ...fuzzyList];
  }, [baseTree.nodeMap, queue, ratings]);

  const dockContext: GuidedStudyContext = useMemo(
    () => ({
      phase,
      currentIndex,
      totalQueue: queue.length,
      currentNode,
      currentBreadcrumb,
      currentEdgeHint: currentNodeId ? edgeHints.get(currentNodeId) : undefined,
      stats,
      weakNodes,
      creatingDeck,
      createdDeck,
      deckError,
    }),
    [
      createdDeck,
      creatingDeck,
      currentBreadcrumb,
      currentIndex,
      currentNode,
      currentNodeId,
      deckError,
      edgeHints,
      phase,
      queue.length,
      stats,
      weakNodes,
    ],
  );

  return {
    phase,
    isStudyMode,
    effectiveGraph,
    nodeMasks,
    stats,
    dockContext,
    startFullReview,
    startWeakReview,
    revealCurrent,
    rateCurrent,
    jumpToNode,
    exportWeakNodesToFlashcards,
    exitStudyMode,
  };
}

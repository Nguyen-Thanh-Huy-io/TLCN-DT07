'use client';

import type React from 'react';
import { useCallback, useEffect } from 'react';
import { KeyboardKey } from '@/constants/enums';
import {
  MindmapRecallRating,
  MindmapShortcutKey,
  MindmapStudyPhase,
} from '../constants/mindmap.constants';
import type { MindmapGraph } from '../services/mindmap.service';
import type { MindmapTreeModel } from '../utils/mindmap-tree.util';
import type { useMindmapRecallSession } from './use-mindmap-recall-session';

const EDITABLE_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT']);

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return EDITABLE_TAGS.has(target.tagName) || target.isContentEditable;
}

interface UseMindmapCanvasShortcutsParams {
  tree: MindmapTreeModel;
  selectedNodeId: string | null;
  editingNodeId: string | null;
  linkFromId: string | null;
  recallSession: ReturnType<typeof useMindmapRecallSession>;
  setEditingNodeId: React.Dispatch<React.SetStateAction<string | null>>;
  setLinkFromId: React.Dispatch<React.SetStateAction<string | null>>;
  commitGraph: (updater: (prev: MindmapGraph) => MindmapGraph, recordUndo?: boolean) => void;
  handleAddChild: (parentId?: string) => void;
  handleAddSibling: (referenceId?: string) => void;
  handleDeleteNode: (nodeId: string) => void;
  handleUndo: () => void;
  handleRedo: () => void;
}

export function useMindmapCanvasShortcuts({
  tree,
  selectedNodeId,
  editingNodeId,
  linkFromId,
  recallSession,
  setEditingNodeId,
  setLinkFromId,
  commitGraph,
  handleAddChild,
  handleAddSibling,
  handleDeleteNode,
  handleUndo,
  handleRedo,
}: UseMindmapCanvasShortcutsParams) {
  const tryHandleEscapeShortcut = useCallback(
    (e: KeyboardEvent): boolean => {
      if (e.key !== MindmapShortcutKey.ESCAPE && e.key !== KeyboardKey.ESCAPE) return false;
      if (linkFromId) {
        e.preventDefault();
        e.stopPropagation();
        setLinkFromId(null);
        return true;
      }
      if (editingNodeId) {
        e.preventDefault();
        e.stopPropagation();
        setEditingNodeId(null);
        return true;
      }
      if (recallSession.isStudyMode) {
        e.preventDefault();
        recallSession.exitStudyMode();
        return true;
      }
      return false;
    },
    [editingNodeId, linkFromId, recallSession, setEditingNodeId, setLinkFromId],
  );

  const tryHandleHistoryShortcut = useCallback(
    (e: KeyboardEvent): boolean => {
      if (!(e.ctrlKey || e.metaKey)) return false;
      const lower = e.key.toLowerCase();
      if (lower === MindmapShortcutKey.UNDO) {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return true;
      }
      if (lower === MindmapShortcutKey.REDO) {
        e.preventDefault();
        handleRedo();
        return true;
      }
      return false;
    },
    [handleRedo, handleUndo],
  );

  const tryHandleStudyShortcut = useCallback(
    (e: KeyboardEvent): boolean => {
      if (!recallSession.isStudyMode) return false;
      if (
        recallSession.phase === MindmapStudyPhase.THINKING &&
        (e.key === KeyboardKey.SPACE || e.key === MindmapShortcutKey.ENTER)
      ) {
        e.preventDefault();
        recallSession.revealCurrent();
        return true;
      }
      if (recallSession.phase === MindmapStudyPhase.REVEALED) {
        const ratingMap: Record<string, MindmapRecallRating | undefined> = {
          '1': MindmapRecallRating.FORGOT,
          '2': MindmapRecallRating.FUZZY,
          '3': MindmapRecallRating.REMEMBERED,
          '4': MindmapRecallRating.EASY,
        };
        const chosen = ratingMap[e.key];
        if (chosen) {
          e.preventDefault();
          recallSession.rateCurrent(chosen);
        }
      }
      return true;
    },
    [recallSession],
  );

  const tryHandleNodeEditShortcut = useCallback(
    (e: KeyboardEvent, nodeId: string) => {
      if (e.key === KeyboardKey.SPACE && (tree.childrenMap.get(nodeId)?.length ?? 0) > 0) {
        e.preventDefault();
        const current = tree.nodeMap.get(nodeId);
        commitGraph((prev) => ({
          ...prev,
          nodes: prev.nodes.map((n) => (n.id === nodeId ? { ...n, collapsed: !current?.collapsed } : n)),
        }));
        return;
      }
      if (e.key === MindmapShortcutKey.TAB) {
        e.preventDefault();
        handleAddChild(nodeId);
        return;
      }
      if (e.key === MindmapShortcutKey.ENTER) {
        e.preventDefault();
        handleAddSibling();
        return;
      }
      const isDelete = e.key === MindmapShortcutKey.DELETE || e.key === MindmapShortcutKey.BACKSPACE;
      if (isDelete && nodeId !== tree.rootId) {
        e.preventDefault();
        handleDeleteNode(nodeId);
      }
    },
    [commitGraph, handleAddChild, handleAddSibling, handleDeleteNode, tree.childrenMap, tree.nodeMap, tree.rootId],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (tryHandleEscapeShortcut(e)) return;
      if (isEditableElement(e.target)) return;
      if (tryHandleStudyShortcut(e)) return;
      if (tryHandleHistoryShortcut(e)) return;
      if (!selectedNodeId) return;
      tryHandleNodeEditShortcut(e, selectedNodeId);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [
    selectedNodeId,
    tryHandleEscapeShortcut,
    tryHandleHistoryShortcut,
    tryHandleNodeEditShortcut,
    tryHandleStudyShortcut,
  ]);
}

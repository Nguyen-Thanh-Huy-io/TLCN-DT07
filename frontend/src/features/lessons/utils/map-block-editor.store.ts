'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { BoundaryCatalogScope } from '@/features/historical-map/utils/province-picker.util';

export enum MapBlockEditorTool {
  VIEW = 'VIEW',
  PIN = 'PIN',
  ROUTE = 'ROUTE',
  TERRITORY = 'TERRITORY',
}

export enum MapInspectorTab {
  GENERAL = 'GENERAL',
  PINS = 'PINS',
  ROUTES = 'ROUTES',
  TERRITORIES = 'TERRITORIES',
}

export enum MapTerritoryDrawMode {
  PROVINCE_PICKER = 'PROVINCE_PICKER',
  POLYGON_CLICK = 'POLYGON_CLICK',
  FREEHAND = 'FREEHAND',
}

export interface MapBlockEditorUiState {
  readonly tool: MapBlockEditorTool;
  readonly inspectorTab: MapInspectorTab;
  readonly activePinId: string | null;
  readonly activeRouteEdgeId: string | null;
  readonly pendingRouteFromPinId: string | null;
  readonly activeTerritoryId: string | null;
  readonly territoryDrawMode: MapTerritoryDrawMode;
  readonly territoryScope: BoundaryCatalogScope;
  readonly freehandPanMode: boolean;
  readonly draftPolygonPoints: readonly [number, number][];
}

const EMPTY_DRAFT_POINTS: readonly [number, number][] = [];

const DEFAULT_EDITOR_STATE: MapBlockEditorUiState = {
  tool: MapBlockEditorTool.VIEW,
  inspectorTab: MapInspectorTab.GENERAL,
  activePinId: null,
  activeRouteEdgeId: null,
  pendingRouteFromPinId: null,
  activeTerritoryId: null,
  territoryDrawMode: MapTerritoryDrawMode.PROVINCE_PICKER,
  territoryScope: BoundaryCatalogScope.VIETNAM,
  freehandPanMode: false,
  draftPolygonPoints: EMPTY_DRAFT_POINTS,
};

const stateByBlockId = new Map<string, MapBlockEditorUiState>();
const listenersByBlockId = new Map<string, Set<() => void>>();

function notifyBlockListeners(blockId: string): void {
  const listeners = listenersByBlockId.get(blockId);
  if (!listeners) return;
  for (const listener of listeners) {
    listener();
  }
}

export function getMapBlockEditorState(blockId: string): MapBlockEditorUiState {
  return stateByBlockId.get(blockId) ?? DEFAULT_EDITOR_STATE;
}

export function patchMapBlockEditorState(
  blockId: string,
  patch: Partial<MapBlockEditorUiState>,
): void {
  const current = getMapBlockEditorState(blockId);
  const next: MapBlockEditorUiState = { ...current, ...patch };
  stateByBlockId.set(blockId, next);
  notifyBlockListeners(blockId);
}

export function appendMapBlockDraftPoint(
  blockId: string,
  point: [number, number],
): void {
  const current = getMapBlockEditorState(blockId);
  patchMapBlockEditorState(blockId, {
    draftPolygonPoints: [...current.draftPolygonPoints, point],
  });
}

export function undoMapBlockDraftPoint(blockId: string): void {
  const current = getMapBlockEditorState(blockId);
  if (current.draftPolygonPoints.length === 0) return;
  patchMapBlockEditorState(blockId, {
    draftPolygonPoints: current.draftPolygonPoints.slice(0, -1),
  });
}

export function resetMapBlockDraftPolygon(blockId: string): void {
  patchMapBlockEditorState(blockId, {
    draftPolygonPoints: EMPTY_DRAFT_POINTS,
  });
}

function subscribeBlock(blockId: string, listener: () => void): () => void {
  let set = listenersByBlockId.get(blockId);
  if (!set) {
    set = new Set();
    listenersByBlockId.set(blockId, set);
  }
  set.add(listener);
  return () => {
    const currentSet = listenersByBlockId.get(blockId);
    if (!currentSet) return;
    currentSet.delete(listener);
    if (currentSet.size === 0) {
      listenersByBlockId.delete(blockId);
    }
  };
}

export function useMapBlockEditorState(blockId: string): MapBlockEditorUiState {
  const subscribe = useCallback(
    (onStoreChange: () => void) => subscribeBlock(blockId, onStoreChange),
    [blockId],
  );
  const getSnapshot = useCallback(
    () => getMapBlockEditorState(blockId),
    [blockId],
  );
  return useSyncExternalStore(subscribe, getSnapshot, () => DEFAULT_EDITOR_STATE);
}

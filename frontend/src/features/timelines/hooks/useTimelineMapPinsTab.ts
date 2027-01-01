'use client';

import { useCallback, useMemo, useState } from 'react';
import {
  MapRouteLinePattern,
  MapRouteStyle,
  MapTilePreset,
} from '@/features/lessons/types/block-builder.types';
import {
  ROUTE_COLOR_PRESETS,
  type NominatimSearchResult,
} from '@/features/lessons/utils/antique-map.strategy';
import type {
  TimelineMapPinItem,
  TimelineMapRouteItem,
  TimelineMapTerritoryItem,
} from '@/services/entities/topic.service';
import type { TerritoryOverlayItem } from '@/features/lessons/components/islands/AntiqueLeafletCanvas';
import type { ContentStatusValue } from '@/services/entities/article.service';
import type { ContentRevisionItem } from '@/services/entities/content-revision.service';
import type { PendingTimelineMapDraft } from '../utils/timeline-map-proposal.util';
import type {
  PinFormState,
  TimelineNodeOption,
} from '../components/TimelinePinFormCard';
import type { RouteFormState } from '../components/TimelineRouteFormCard';
import { computePointsBounds } from '@/features/historical-map/utils/historical-map.strategy';
import {
  DEFAULT_CENTER_LAT,
  DEFAULT_CENTER_LNG,
  DEFAULT_ZOOM,
  DRAFT_PREVIEW_ID,
  MapEditorTool,
  buildCanvasPins,
  buildCanvasTerritories,
  buildNodeOptionLabel,
  createEmptyForm,
  createPinFormForNode,
  findMatchingPins,
  formatNodeDate,
  pinToForm,
  resolveCanvasActivePinId,
  resolveCanvasEditable,
  resolveVisibleBoundaries,
  routeToForm,
  toCanvasRouteEdges,
  type TimelineNodeReference,
} from '../utils/timeline-map-pins.util';
import { useTimelineMapData } from './useTimelineMapData';
import { useTimelineMapTerritoryState } from './useTimelineMapTerritoryState';

export function useTimelineMapPinsTab({
  timelineId,
  lockedForEditor,
  timelineStatus,
  timelineNodes,
  proposeChangesOnly = false,
  refreshTick = 0,
  snapshotMapOverride = null,
  onRevisionProposed,
}: {
  timelineId: string;
  lockedForEditor: boolean;
  timelineStatus?: ContentStatusValue;
  timelineNodes: readonly TimelineNodeReference[];
  proposeChangesOnly?: boolean;
  refreshTick?: number;
  snapshotMapOverride?: PendingTimelineMapDraft | null;
  onRevisionProposed?: (revision: ContentRevisionItem, message: string) => void;
}) {
  const [tool, setTool] = useState<MapEditorTool>(MapEditorTool.VIEW);
  const [pendingRouteFromPinId, setPendingRouteFromPinId] = useState<string | null>(null);
  const [routeForm, setRouteForm] = useState<RouteFormState | null>(null);
  const [editingPinId, setEditingPinId] = useState<string | null>(null);
  const [selectedNodeKey, setSelectedNodeKey] = useState<string | null>(null);
  const [form, setForm] = useState<PinFormState>(() => createEmptyForm(timelineStatus));
  const [tilePreset, setTilePreset] = useState<MapTilePreset>(MapTilePreset.ANTIQUE_TERRAIN);
  const [isExpanded, setIsExpanded] = useState(false);
  const [resetTick, setResetTick] = useState(0);
  const [showRoute, setShowRoute] = useState(true);
  const [previewOpen, setPreviewOpen] = useState(false);

  const data = useTimelineMapData({
    timelineId,
    loadBoundaries: tool === MapEditorTool.TERRITORY,
    proposeChangesOnly,
    refreshTick,
    snapshotMapOverride,
    onRevisionProposed,
  });

  const terr = useTimelineMapTerritoryState({
    provinces: data.provinces,
    worldCountries: data.worldCountries,
    hydratedGeoByKey: data.hydratedGeoByKey,
    setViewCenter: data.setViewCenter,
    onEnterTerritoryEdit: () => {
      setPendingRouteFromPinId(null);
      setRouteForm(null);
      setTool(MapEditorTool.TERRITORY);
    },
  });

  const { resetTerritoryDraft, triggerFocusBounds } = terr;

  const parsedLat = Number(form.latitude);
  const parsedLng = Number(form.longitude);
  const hasValidDraftCoords =
    Number.isFinite(parsedLat) &&
    Number.isFinite(parsedLng) &&
    parsedLat >= -90 &&
    parsedLat <= 90 &&
    parsedLng >= -180 &&
    parsedLng <= 180;

  const selectedNode = useMemo(
    () => (selectedNodeKey ? timelineNodes.find((n) => n.key === selectedNodeKey) ?? null : null),
    [selectedNodeKey, timelineNodes],
  );

  const displayPins = useMemo(
    () => (selectedNode ? findMatchingPins(selectedNode, data.pins) : data.pins),
    [selectedNode, data.pins],
  );

  const canvasPins = useMemo(
    () =>
      buildCanvasPins({
        pins: displayPins,
        editingPinId,
        tool,
        hasValidDraftCoords,
        parsedLat,
        parsedLng,
        form,
      }),
    [displayPins, editingPinId, tool, hasValidDraftCoords, parsedLat, parsedLng, form],
  );

  const canvasTerritories: TerritoryOverlayItem[] = useMemo(
    () =>
      buildCanvasTerritories({
        hydratedTerritories: data.hydratedTerritories,
        selectedNodeId: selectedNode?.id,
        tool,
        drawnGeoJson: terr.drawnGeoJson,
        editingTerritory: terr.editingTerritory,
      }),
    [data.hydratedTerritories, selectedNode, tool, terr.drawnGeoJson, terr.editingTerritory],
  );

  const visibleRoutes = useMemo(() => {
    if (!selectedNode?.id) return data.routes;
    const pinIds = new Set(displayPins.map((p) => p.id));
    return data.routes.filter(
      (r) =>
        r.timelineNodeId === selectedNode.id ||
        (pinIds.has(r.fromPinId) && pinIds.has(r.toPinId)),
    );
  }, [data.routes, selectedNode, displayPins]);

  const canvasRouteEdges = useMemo(
    () => toCanvasRouteEdges(visibleRoutes, showRoute),
    [visibleRoutes, showRoute],
  );

  const pendingFromPin = useMemo(
    () =>
      pendingRouteFromPinId
        ? data.pins.find((p) => p.id === pendingRouteFromPinId) ?? null
        : null,
    [pendingRouteFromPinId, data.pins],
  );

  const nodeOptions: TimelineNodeOption[] = useMemo(
    () =>
      timelineNodes.map((node) => ({
        key: node.key,
        id: node.id,
        label: buildNodeOptionLabel(node),
        covered: findMatchingPins(node, data.pins).length > 0,
      })),
    [timelineNodes, data.pins],
  );

  const visibleSelectableBoundaries = resolveVisibleBoundaries({
    focusSelectedOnly: terr.focusSelectedOnly,
    selectedProvinceIds: terr.selectedProvinceIds,
    boundaryScope: terr.boundaryScope,
    provinces: data.provinces,
    worldCountries: data.worldCountries,
  });

  const handleSavePin = async (keepOpen = false) => {
    const ok = await data.savePin({
      form,
      editingPinId,
      parsedLat,
      parsedLng,
      hasValidDraftCoords,
      keepOpen,
    });
    if (!ok) return;
    if (keepOpen && !editingPinId) {
      setForm((prev) => ({
        ...prev,
        title: '',
        summary: '',
        emoji: '',
        roleLabel: '',
        timeLabel: '',
        sourceUrl: '',
        coordsConfirmed: false,
      }));
    } else {
      setEditingPinId(null);
      setForm(createEmptyForm(timelineStatus));
      setTool(MapEditorTool.VIEW);
    }
  };

  const handleDeletePin = async (pin: TimelineMapPinItem) => {
    const ok = await data.deletePin(pin);
    if (ok && editingPinId === pin.id) {
      setEditingPinId(null);
      setTool(MapEditorTool.VIEW);
    }
  };

  const handleSaveTerritory = async (item: TimelineMapTerritoryItem) => {
    const ok = await data.saveTerritory(item);
    if (!ok) return;
    terr.setSelectedProvinceIds(new Set());
    terr.setEditingTerritory(null);
    resetTerritoryDraft();
    setTool(MapEditorTool.VIEW);
  };

  const handleDeleteTerritory = async (item: TimelineMapTerritoryItem) => {
    const ok = await data.deleteTerritory(item);
    if (ok && terr.editingTerritory?.id === item.id) {
      terr.setEditingTerritory(null);
      setTool(MapEditorTool.VIEW);
    }
  };

  const handleSaveRoute = async () => {
    const ok = await data.saveRoute(routeForm);
    if (!ok) return;
    setRouteForm(null);
    setPendingRouteFromPinId(null);
    setTool(MapEditorTool.VIEW);
  };

  const handleDeleteRoute = useCallback(
    async (route: TimelineMapRouteItem) => {
      const ok = await data.deleteRoute(route);
      if (ok && routeForm?.id === route.id) {
        setRouteForm(null);
        setTool(MapEditorTool.VIEW);
      }
    },
    [data, routeForm],
  );

  const handleDeleteActiveRoute = useCallback(async () => {
    if (!routeForm?.id) return;
    const existing = data.routes.find((r) => r.id === routeForm.id);
    if (existing) await handleDeleteRoute(existing);
  }, [routeForm, data.routes, handleDeleteRoute]);

  const handleOpenRouteEditor = useCallback(
    (route: TimelineMapRouteItem) => {
      setEditingPinId(null);
      terr.setEditingTerritory(null);
      resetTerritoryDraft();
      setPendingRouteFromPinId(null);
      setRouteForm(routeToForm(route));
      setTool(MapEditorTool.ROUTE);
    },
    [terr, resetTerritoryDraft],
  );

  const handleSelectRouteEdge = useCallback(
    (edgeId: string) => {
      const matched = data.routes.find((r) => r.id === edgeId);
      if (matched) handleOpenRouteEditor(matched);
    },
    [data.routes, handleOpenRouteEditor],
  );

  const handleCanvasSelectPin = useCallback(
    (id: string) => {
      if (id === DRAFT_PREVIEW_ID) return;
      if (tool === MapEditorTool.ROUTE && !lockedForEditor) {
        if (!pendingRouteFromPinId) {
          setPendingRouteFromPinId(id);
          setRouteForm(null);
          return;
        }
        if (pendingRouteFromPinId === id) {
          setPendingRouteFromPinId(null);
          return;
        }
        setRouteForm({
          id: null,
          fromPinId: pendingRouteFromPinId,
          toPinId: id,
          style: MapRouteStyle.SEQUENCE,
          color: ROUTE_COLOR_PRESETS[0].value,
          linePattern: MapRouteLinePattern.DASHED,
          animated: true,
          label: '',
          curved: true,
          timelineNodeId: selectedNode?.id ?? null,
        });
        setPendingRouteFromPinId(null);
        return;
      }
      const matched = data.pins.find((p) => p.id === id);
      if (!matched) return;
      resetTerritoryDraft();
      setEditingPinId(matched.id);
      setForm(pinToForm(matched));
      setTool(MapEditorTool.PIN);
    },
    [tool, lockedForEditor, pendingRouteFromPinId, selectedNode, data.pins, resetTerritoryDraft],
  );

  const handleToggleSelectNode = useCallback(
    (node: TimelineNodeReference) => {
      const nextKey = selectedNodeKey === node.key ? null : node.key;
      setSelectedNodeKey(nextKey);
      if (nextKey === null) return;
      const matched = findMatchingPins(node, data.pins);
      if (matched.length > 0) {
        triggerFocusBounds(
          computePointsBounds(matched.map((p) => ({ lat: p.latitude, lng: p.longitude }))),
        );
      }
    },
    [selectedNodeKey, data.pins, triggerFocusBounds],
  );

  const clearSelectionMode = () => {
    setEditingPinId(null);
    terr.setEditingTerritory(null);
    resetTerritoryDraft();
    setPendingRouteFromPinId(null);
    setRouteForm(null);
  };

  const handlePickPlaceResult = (item: NominatimSearchResult) => {
    setForm((p) => ({
      ...p,
      title: p.title.trim() ? p.title : item.displayName.split(',')[0].trim(),
      latitude: String(Number(item.lat.toFixed(5))),
      longitude: String(Number(item.lng.toFixed(5))),
      coordsConfirmed: true,
    }));
    data.setViewCenter({ lat: item.lat, lng: item.lng, zoom: 10 });
    setTool(MapEditorTool.PIN);
    data.setPlaceResults([]);
  };

  const handlePickNodeKey = (nodeKey: string) => {
    const node = timelineNodes.find((n) => n.key === nodeKey);
    if (!node) return;
    setForm((p) => ({
      ...p,
      title: node.title,
      timeLabel: formatNodeDate(node),
      timelineNodeId: node.id ?? null,
      summary: node.description ?? '',
      articles: node.firstArticle
        ? [{ id: node.firstArticle.id, title: node.firstArticle.title }]
        : [],
    }));
  };

  const handleSelectSidebarPin = (pin: TimelineMapPinItem) => {
    setPendingRouteFromPinId(null);
    setRouteForm(null);
    resetTerritoryDraft();
    setEditingPinId(pin.id);
    setForm(pinToForm(pin));
    setTool(MapEditorTool.PIN);
  };

  const handleSelectView = () => {
    clearSelectionMode();
    setTool(MapEditorTool.VIEW);
  };

  const handleStartPin = () => {
    clearSelectionMode();
    setForm(createPinFormForNode(selectedNode, timelineStatus));
    setTool(MapEditorTool.PIN);
  };

  const handleStartTerritory = () => {
    clearSelectionMode();
    terr.setInitialTerritoryNodeId(selectedNode?.id ?? null);
    terr.setTerritoryCardKey((k) => k + 1);
    terr.setSelectedProvinceIds(new Set());
    setTool(MapEditorTool.TERRITORY);
  };

  const handleStartRoute = () => {
    clearSelectionMode();
    setTool(MapEditorTool.ROUTE);
  };

  const handleResetView = () => {
    data.setViewCenter({ lat: DEFAULT_CENTER_LAT, lng: DEFAULT_CENTER_LNG, zoom: DEFAULT_ZOOM });
    setResetTick((t) => t + 1);
  };

  const handleCanvasMapClick = (lat: number, lng: number) => {
    if (lockedForEditor || tool !== MapEditorTool.PIN) return;
    setForm((p) => ({
      ...p,
      latitude: String(lat),
      longitude: String(lng),
      coordsConfirmed: true,
    }));
  };

  const activeCanvasPinId = resolveCanvasActivePinId({
    editingPinId,
    coordsConfirmed: form.coordsConfirmed,
    hasValidDraftCoords,
    tool,
  });
  const showRouteBanner = tool === MapEditorTool.ROUTE && !lockedForEditor && !routeForm;
  const selectableForCanvas =
    !lockedForEditor && tool === MapEditorTool.TERRITORY && !terr.territoryDrawMode
      ? visibleSelectableBoundaries
      : [];
  const canvasEditable = resolveCanvasEditable({
    lockedForEditor,
    tool,
    territoryDrawMode: terr.territoryDrawMode,
    freehandPanMode: terr.freehandPanMode,
  });
  const freehandDrawActive =
    !lockedForEditor &&
    tool === MapEditorTool.TERRITORY &&
    terr.territoryDrawMode &&
    !terr.freehandPanMode;

  return {
    ...data,
    ...terr,
    tool,
    setTool,
    pendingRouteFromPinId,
    setPendingRouteFromPinId,
    routeForm,
    setRouteForm,
    editingPinId,
    setEditingPinId,
    form,
    setForm,
    tilePreset,
    setTilePreset,
    isExpanded,
    setIsExpanded,
    resetTick,
    showRoute,
    setShowRoute,
    previewOpen,
    setPreviewOpen,
    selectedNode,
    displayPins,
    canvasPins,
    canvasTerritories,
    visibleRoutes,
    canvasRouteEdges,
    pendingFromPin,
    nodeOptions,
    activeCanvasPinId,
    showRouteBanner,
    selectableForCanvas,
    canvasEditable,
    freehandDrawActive,
    handleSavePin,
    handleDeletePin,
    handleSaveTerritory,
    handleDeleteTerritory,
    handleSaveRoute,
    handleDeleteRoute,
    handleDeleteActiveRoute,
    handleOpenRouteEditor,
    handleSelectRouteEdge,
    handleCanvasSelectPin,
    handleToggleSelectNode,
    handlePickPlaceResult,
    handlePickNodeKey,
    handleSelectSidebarPin,
    handleSelectView,
    handleStartPin,
    handleStartTerritory,
    handleStartRoute,
    handleResetView,
    handleCanvasMapClick,
  };
}

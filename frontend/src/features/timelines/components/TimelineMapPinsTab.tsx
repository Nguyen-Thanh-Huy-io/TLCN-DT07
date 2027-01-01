'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import type { ContentStatusValue } from '@/services/entities/article.service';
import type { ContentRevisionItem } from '@/services/entities/content-revision.service';
import type { PendingTimelineMapDraft } from '../utils/timeline-map-proposal.util';
import { computeGeoJsonBounds } from '@/features/historical-map/utils/territory-geojson.util';
import { TimelineTerritoryFloatingCard } from './TimelineTerritoriesPanel';
import { TimelinePinFormCard } from './TimelinePinFormCard';
import { TimelineRouteFormCard } from './TimelineRouteFormCard';
import { PinPreviewModal, toPreviewPinData } from './TimelinePinPreviewModal';
import { MapSidebarLayers } from './TimelineMapSidebar';
import { MapEditorToolbar, RouteModeBanner } from './TimelineMapToolbarParts';
import { useTimelineMapPinsTab } from '../hooks/useTimelineMapPinsTab';
import {
  FLOATING_CARD_WRAP_CLASS,
  MapEditorTool,
  type TimelineNodeReference,
} from '../utils/timeline-map-pins.util';

export type { TimelineNodeReference };

const AntiqueLeafletCanvas = dynamic(
  () => import('@/features/lessons/components/islands/AntiqueLeafletCanvas'),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[600px] w-full items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-500">
        Đang mở bản đồ…
      </div>
    ),
  },
);

export function TimelineMapPinsTab({
  timelineId,
  lockedForEditor,
  timelineStatus,
  timelineNodes = [],
  proposeChangesOnly = false,
  refreshTick = 0,
  snapshotMapOverride = null,
  onRevisionProposed,
}: {
  timelineId: string;
  lockedForEditor: boolean;
  timelineStatus?: ContentStatusValue;
  timelineNodes?: readonly TimelineNodeReference[];
  proposeChangesOnly?: boolean;
  refreshTick?: number;
  snapshotMapOverride?: PendingTimelineMapDraft | null;
  onRevisionProposed?: (revision: ContentRevisionItem, message: string) => void;
}) {
  const state = useTimelineMapPinsTab({
    timelineId,
    lockedForEditor,
    timelineStatus,
    timelineNodes,
    proposeChangesOnly,
    refreshTick,
    snapshotMapOverride,
    onRevisionProposed,
  });

  return (
    <div
      className={
        state.isExpanded
          ? 'fixed inset-3 z-[900] grid grid-cols-1 gap-3 overflow-y-auto rounded-2xl border border-slate-300 bg-slate-50 p-3 shadow-2xl lg:grid-cols-12'
          : 'grid grid-cols-1 gap-4 lg:grid-cols-12'
      }
    >
      <MapSidebarLayers
        timelineNodes={timelineNodes}
        pins={state.pins}
        territories={state.territories}
        routes={state.visibleRoutes}
        selectedNode={state.selectedNode}
        loading={state.loading}
        saving={state.saving}
        editingPinId={state.editingPinId}
        editingTerritoryId={state.editingTerritory?.id ?? null}
        activeRouteEdgeId={state.routeForm?.id ?? null}
        lockedForEditor={lockedForEditor}
        onToggleSelectNode={state.handleToggleSelectNode}
        onSelectPin={state.handleSelectSidebarPin}
        onAttachPinToNode={state.attachPinToNode}
        onBulkAttachUnlinked={state.bulkAttachUnlinked}
        onMovePin={state.movePin}
        onDeletePin={state.handleDeletePin}
        onSelectTerritory={state.handleSelectTerritoryForEdit}
        onDeleteTerritory={state.handleDeleteTerritory}
        onSelectRoute={state.handleOpenRouteEditor}
        onDeleteRoute={state.handleDeleteRoute}
      />

      <div className="min-w-0 space-y-2.5 lg:col-span-8">
        <MapEditorToolbar
          tool={state.tool}
          lockedForEditor={lockedForEditor}
          selectedNodeTitle={state.selectedNode?.title ?? null}
          placeQuery={state.placeQuery}
          placeResults={state.placeResults}
          tilePreset={state.tilePreset}
          showRoute={state.showRoute}
          isExpanded={state.isExpanded}
          onSelectView={state.handleSelectView}
          onStartPin={state.handleStartPin}
          onStartTerritory={state.handleStartTerritory}
          onStartRoute={state.handleStartRoute}
          onPlaceQueryChange={state.setPlaceQuery}
          onSearchPlace={state.handleSearchPlace}
          onPickPlaceResult={state.handlePickPlaceResult}
          onOpenPreview={() => state.setPreviewOpen(true)}
          onSelectTilePreset={state.setTilePreset}
          onToggleShowRoute={state.setShowRoute}
          onResetView={state.handleResetView}
          onToggleExpanded={() => state.setIsExpanded((prev) => !prev)}
        />

        {state.showRouteBanner && (
          <RouteModeBanner
            pendingFromPin={state.pendingFromPin}
            onClearPending={() => state.setPendingRouteFromPinId(null)}
            onExitRouteMode={() => {
              state.setPendingRouteFromPinId(null);
              state.setRouteForm(null);
              state.setTool(MapEditorTool.VIEW);
            }}
          />
        )}

        <div className="relative space-y-2.5 lg:space-y-0">
          <AntiqueLeafletCanvas
            key={state.resetTick}
            centerLat={state.viewCenter.lat}
            centerLng={state.viewCenter.lng}
            zoom={state.viewCenter.zoom}
            tilePreset={state.tilePreset}
            pins={state.canvasPins}
            territories={state.canvasTerritories}
            routeEdges={state.canvasRouteEdges}
            pendingRouteFromPinId={state.pendingRouteFromPinId}
            activeRouteEdgeId={state.routeForm?.id ?? null}
            onSelectRouteEdge={state.handleSelectRouteEdge}
            selectableProvinces={state.selectableForCanvas}
            selectedProvinceIds={state.selectedProvinceIds}
            activePinId={state.activeCanvasPinId}
            showRoute={state.showRoute}
            editable={state.canvasEditable}
            freehandDrawActive={state.freehandDrawActive}
            onFreehandStrokeComplete={state.handleFreehandStrokeComplete}
            flyToMinZoom={7}
            scrollWheelZoom={true}
            focusBounds={state.focusBounds}
            focusTrigger={state.focusTrigger}
            heightClass={state.isExpanded ? 'h-[calc(100vh-120px)] min-h-[540px]' : 'h-[600px]'}
            onMapClick={state.handleCanvasMapClick}
            onToggleProvince={state.handleToggleProvince}
            onSelectPin={state.handleCanvasSelectPin}
          />

          {state.tool === MapEditorTool.PIN && (
            <div className={FLOATING_CARD_WRAP_CLASS}>
              <TimelinePinFormCard
                form={state.form}
                onChange={state.setForm}
                editingPinId={state.editingPinId}
                lockedForEditor={lockedForEditor}
                saving={state.saving}
                nodeOptions={state.nodeOptions}
                onPickNodeKey={state.handlePickNodeKey}
                onClose={() => {
                  state.setEditingPinId(null);
                  state.setTool(MapEditorTool.VIEW);
                }}
                onSave={state.handleSavePin}
              />
            </div>
          )}

          {state.tool === MapEditorTool.TERRITORY && (
            <div className={FLOATING_CARD_WRAP_CLASS}>
              <TimelineTerritoryFloatingCard
                key={state.territoryCardKey}
                editingItem={state.editingTerritory}
                saving={state.saving}
                lockedForEditor={lockedForEditor}
                boundaryScope={state.boundaryScope}
                onBoundaryScopeChange={state.handleBoundaryScopeChange}
                provinces={state.provinces}
                worldCountries={state.worldCountries}
                provincesLoading={state.provincesLoading}
                nodeOptions={state.nodeOptions}
                initialNodeId={state.initialTerritoryNodeId}
                selectedProvinceIds={state.selectedProvinceIds}
                focusSelectedOnly={state.focusSelectedOnly}
                onToggleFocusSelectedOnly={state.setFocusSelectedOnly}
                onFocusItem={(item) => {
                  if (item.scope && item.scope !== state.boundaryScope) {
                    state.handleBoundaryScopeChange(item.scope);
                  }
                  state.triggerFocusBounds(computeGeoJsonBounds(item.feature));
                }}
                onFocusSelected={state.handleFocusSelected}
                onToggleProvince={state.handleToggleProvince}
                onToggleRegion={state.handleToggleRegion}
                onClearProvinces={() => state.setSelectedProvinceIds(new Set())}
                drawMode={state.territoryDrawMode}
                onToggleDrawMode={state.handleToggleDrawMode}
                freehandPanMode={state.freehandPanMode}
                onToggleFreehandPanMode={state.handleToggleFreehandPanMode}
                onRedrawFreehand={state.handleRedrawFreehand}
                drawnGeoJson={state.drawnGeoJson}
                onClearDrawnGeoJson={() => state.setDrawnGeoJson(null)}
                onSaveTerritory={state.handleSaveTerritory}
                onClose={() => {
                  state.setEditingTerritory(null);
                  state.setSelectedProvinceIds(new Set());
                  state.resetTerritoryDraft();
                  state.setTool(MapEditorTool.VIEW);
                }}
              />
            </div>
          )}

          {state.tool === MapEditorTool.ROUTE && state.routeForm && (
            <div className={FLOATING_CARD_WRAP_CLASS}>
              <TimelineRouteFormCard
                form={state.routeForm}
                onChange={state.setRouteForm}
                pins={state.pins}
                nodeOptions={state.nodeOptions}
                lockedForEditor={lockedForEditor}
                saving={state.saving}
                onSave={state.handleSaveRoute}
                onDelete={state.routeForm.id ? state.handleDeleteActiveRoute : undefined}
                onClose={() => {
                  state.setRouteForm(null);
                  state.setPendingRouteFromPinId(null);
                  state.setTool(MapEditorTool.VIEW);
                }}
              />
            </div>
          )}
        </div>
      </div>

      <PinPreviewModal
        open={state.previewOpen}
        pins={
          state.displayPins.length > 0
            ? state.displayPins.map(toPreviewPinData)
            : state.pins.map(toPreviewPinData)
        }
        initialPinId={state.editingPinId}
        timelineStatus={timelineStatus}
        onClose={() => state.setPreviewOpen(false)}
      />
    </div>
  );
}

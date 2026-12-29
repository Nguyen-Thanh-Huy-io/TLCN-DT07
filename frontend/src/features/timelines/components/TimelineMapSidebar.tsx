'use client';

import React, { useMemo, useState } from 'react';
import { Layers, MapPin, Trash2 } from 'lucide-react';
import type {
  TimelineMapPinItem,
  TimelineMapRouteItem,
  TimelineMapTerritoryItem,
} from '@/services/entities/topic.service';
import {
  PinLayerRow,
  QualityHealthSummaryBar,
  RouteLayerSection,
  TimelineNodesSidebarBlock,
  UnlinkedPinsBulkBar,
} from './TimelineMapSidebarParts';
import {
  LAYER_ITEM_ACTIVE,
  LAYER_ITEM_IDLE,
  PinQualityFilter,
  filterPinsByQuality,
  findMatchingPins,
  resolveAttachTargetNode,
  resolvePinNodeId,
  type TimelineNodeReference,
} from '../utils/timeline-map-pins.util';

function getPinListHeading(
  selectedNode: TimelineNodeReference | null,
  qualityFilter: PinQualityFilter,
  count: number,
): string {
  if (qualityFilter === PinQualityFilter.UNLINKED) return `Chưa gắn mốc (${count})`;
  if (selectedNode) return `Địa điểm của mốc (${count})`;
  return `Địa điểm đã gắn (${count})`;
}

export function MapSidebarLayers({
  timelineNodes,
  pins,
  territories,
  routes,
  selectedNode,
  loading,
  saving,
  editingPinId,
  editingTerritoryId,
  activeRouteEdgeId,
  lockedForEditor,
  onToggleSelectNode,
  onSelectPin,
  onAttachPinToNode,
  onBulkAttachUnlinked,
  onMovePin,
  onDeletePin,
  onSelectTerritory,
  onDeleteTerritory,
  onSelectRoute,
  onDeleteRoute,
}: {
  timelineNodes: readonly TimelineNodeReference[];
  pins: readonly TimelineMapPinItem[];
  territories: readonly TimelineMapTerritoryItem[];
  routes: readonly TimelineMapRouteItem[];
  selectedNode: TimelineNodeReference | null;
  loading: boolean;
  saving: boolean;
  editingPinId: string | null;
  editingTerritoryId: string | null;
  activeRouteEdgeId: string | null;
  lockedForEditor: boolean;
  onToggleSelectNode: (node: TimelineNodeReference) => void;
  onSelectPin: (pin: TimelineMapPinItem) => void;
  onAttachPinToNode: (pin: TimelineMapPinItem, targetNodeId: string) => Promise<void>;
  onBulkAttachUnlinked: (targetNodeId: string) => Promise<void>;
  onMovePin: (index: number, delta: -1 | 1) => Promise<void>;
  onDeletePin: (pin: TimelineMapPinItem) => Promise<void>;
  onSelectTerritory: (terr: TimelineMapTerritoryItem) => void;
  onDeleteTerritory: (terr: TimelineMapTerritoryItem) => Promise<void>;
  onSelectRoute: (route: TimelineMapRouteItem) => void;
  onDeleteRoute: (route: TimelineMapRouteItem) => Promise<void>;
}) {
  const [qualityFilter, setQualityFilter] = useState<PinQualityFilter>(PinQualityFilter.ALL);

  const basePins = useMemo(
    () => (selectedNode ? findMatchingPins(selectedNode, pins) : pins),
    [selectedNode, pins],
  );
  const visiblePins = useMemo(() => {
    const source = qualityFilter === PinQualityFilter.UNLINKED ? pins : basePins;
    return filterPinsByQuality(source, qualityFilter);
  }, [qualityFilter, pins, basePins]);
  const unlinkedPins = useMemo(() => pins.filter((p) => !resolvePinNodeId(p)), [pins]);
  const attachTargetNode = useMemo(
    () => resolveAttachTargetNode(selectedNode, timelineNodes),
    [selectedNode, timelineNodes],
  );
  const visibleTerritories = selectedNode?.id
    ? territories.filter((t) => !t.timelineNodeId || t.timelineNodeId === selectedNode.id)
    : territories;
  const visibleRoutes = selectedNode?.id
    ? routes.filter((r) => !r.timelineNodeId || r.timelineNodeId === selectedNode.id)
    : routes;
  const hideNodeBadge = Boolean(selectedNode) && qualityFilter !== PinQualityFilter.UNLINKED;
  const pinHeading = getPinListHeading(selectedNode, qualityFilter, visiblePins.length);

  return (
    <aside className="min-w-0 space-y-3 pr-1 lg:col-span-4 lg:max-h-[680px] lg:overflow-y-auto">
      <TimelineNodesSidebarBlock
        timelineNodes={timelineNodes}
        pins={pins}
        selectedNodeKey={selectedNode?.key ?? null}
        onToggleSelectNode={onToggleSelectNode}
      />

      <QualityHealthSummaryBar
        pins={pins}
        activeFilter={qualityFilter}
        onToggleFilter={setQualityFilter}
      />

      {!lockedForEditor && attachTargetNode && unlinkedPins.length > 0 && (
        <UnlinkedPinsBulkBar
          unlinkedCount={unlinkedPins.length}
          attachTargetNode={attachTargetNode}
          saving={saving}
          onBulkAttachUnlinked={onBulkAttachUnlinked}
        />
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h4 className="m-0 flex items-center gap-1.5 text-[13px] font-bold uppercase tracking-wider text-slate-600">
            <MapPin size={14} className="text-[#7A1F24]" />
            {pinHeading}
          </h4>
          {qualityFilter !== PinQualityFilter.ALL && (
            <button
              type="button"
              onClick={() => setQualityFilter(PinQualityFilter.ALL)}
              className="cursor-pointer text-xs font-bold text-[#7A1F24] hover:underline"
            >
              Bỏ lọc
            </button>
          )}
        </div>
        {loading ? (
          <p className="m-0 py-2 text-center text-xs text-slate-500">Đang tải…</p>
        ) : visiblePins.length === 0 ? (
          <p className="m-0 py-1 text-xs text-slate-500">
            {qualityFilter !== PinQualityFilter.ALL ? (
              'Không có địa điểm nào khớp bộ lọc chất lượng.'
            ) : selectedNode ? (
              <>
                Mốc này chưa có địa điểm. Bấm <strong>+ Thêm → Thêm địa điểm</strong> trên thanh
                công cụ.
              </>
            ) : (
              <>
                Bấm <strong>+ Thêm → Thêm địa điểm</strong> trên thanh công cụ để bắt đầu.
              </>
            )}
          </p>
        ) : (
          <ul className="m-0 list-none space-y-1.5 p-0">
            {visiblePins.map((pin) => {
              const globalIdx = pins.findIndex((p) => p.id === pin.id);
              return (
                <PinLayerRow
                  key={pin.id}
                  pin={pin}
                  globalIdx={globalIdx}
                  totalPins={pins.length}
                  timelineNodes={timelineNodes}
                  editingPinId={editingPinId}
                  lockedForEditor={lockedForEditor}
                  saving={saving}
                  hideNodeBadge={hideNodeBadge}
                  attachTargetNode={attachTargetNode}
                  onSelectPin={onSelectPin}
                  onAttachPinToNode={onAttachPinToNode}
                  onMovePin={onMovePin}
                  onDeletePin={onDeletePin}
                />
              );
            })}
          </ul>
        )}
      </div>

      {selectedNode && unlinkedPins.length > 0 && qualityFilter !== PinQualityFilter.UNLINKED && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/40 p-3">
          <h4 className="m-0 mb-2 flex items-center gap-1.5 text-[13px] font-bold uppercase tracking-wider text-amber-900">
            <MapPin size={14} className="text-amber-700" />
            {unlinkedPins.length} ghim chưa gắn mốc
          </h4>
          <ul className="m-0 list-none space-y-1.5 p-0">
            {unlinkedPins.map((pin) => {
              const globalIdx = pins.findIndex((p) => p.id === pin.id);
              return (
                <PinLayerRow
                  key={`unlinked-${pin.id}`}
                  pin={pin}
                  globalIdx={globalIdx}
                  totalPins={pins.length}
                  timelineNodes={timelineNodes}
                  editingPinId={editingPinId}
                  lockedForEditor={lockedForEditor}
                  saving={saving}
                  hideNodeBadge={false}
                  attachTargetNode={attachTargetNode}
                  onSelectPin={onSelectPin}
                  onAttachPinToNode={onAttachPinToNode}
                  onMovePin={onMovePin}
                  onDeletePin={onDeletePin}
                />
              );
            })}
          </ul>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-3">
        <h4 className="m-0 mb-2 flex items-center gap-1.5 text-[13px] font-bold uppercase tracking-wider text-slate-600">
          <Layers size={14} className="text-[#7A1F24]" /> Ranh giới ({visibleTerritories.length})
        </h4>
        {visibleTerritories.length === 0 ? (
          <p className="m-0 py-1 text-xs text-slate-500">
            Bấm <strong>+ Thêm → Thêm vùng lãnh thổ</strong> để chọn tỉnh / quốc gia.
          </p>
        ) : (
          <ul className="m-0 list-none space-y-1.5 p-0">
            {visibleTerritories.map((t) => (
              <li
                key={t.id}
                className={`flex items-center justify-between gap-1 rounded-lg border px-2.5 py-2 text-xs ${
                  t.id === editingTerritoryId ? LAYER_ITEM_ACTIVE : LAYER_ITEM_IDLE
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectTerritory(t)}
                  className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
                >
                  <span
                    className="h-3.5 w-3.5 shrink-0 rounded border-2"
                    style={{
                      backgroundColor: t.fillColor,
                      borderColor: t.strokeColor,
                      borderStyle: t.dashed ? 'dashed' : 'solid',
                    }}
                  />
                  <span className="truncate font-semibold text-slate-800">{t.name}</span>
                </button>
                {!lockedForEditor && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void onDeleteTerritory(t)}
                    className="cursor-pointer rounded p-0.5 text-slate-400 hover:text-red-600 disabled:opacity-30"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <RouteLayerSection
        routes={visibleRoutes}
        pins={pins}
        activeRouteEdgeId={activeRouteEdgeId}
        lockedForEditor={lockedForEditor}
        saving={saving}
        onSelectRoute={onSelectRoute}
        onDeleteRoute={onDeleteRoute}
      />
    </aside>
  );
}

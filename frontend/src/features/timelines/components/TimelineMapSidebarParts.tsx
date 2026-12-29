'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Link2,
  Route,
  Trash2,
} from 'lucide-react';
import type {
  TimelineMapPinItem,
  TimelineMapRouteItem,
} from '@/services/entities/topic.service';
import { resolvePinDisplayEmoji } from './TimelinePinFormCard';
import { getRouteStyleOption } from './TimelineRouteFormCard';
import {
  LAYER_ITEM_ACTIVE,
  LAYER_ITEM_IDLE,
  PinQualityFilter,
  computePinQualityStats,
  findMatchingPins,
  formatNodeDate,
  resolvePinDisplayTime,
  resolvePinNodeBadge,
  type TimelineNodeReference,
} from '../utils/timeline-map-pins.util';

export function TimelineNodesSidebarBlock({
  timelineNodes,
  pins,
  selectedNodeKey,
  onToggleSelectNode,
}: {
  timelineNodes: readonly TimelineNodeReference[];
  pins: readonly TimelineMapPinItem[];
  selectedNodeKey: string | null;
  onToggleSelectNode: (node: TimelineNodeReference) => void;
}) {
  const [nodeFilter, setNodeFilter] = useState('');

  const rows = useMemo(
    () =>
      timelineNodes.map((node, idx) => {
        const matchedPins = findMatchingPins(node, pins);
        return {
          node,
          idx,
          dateLabel: formatNodeDate(node),
          matchedPins,
        };
      }),
    [timelineNodes, pins],
  );

  const coveredCount = rows.filter((r) => r.matchedPins.length > 0).length;
  const filteredRows = useMemo(() => {
    const q = nodeFilter.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => `${r.node.title} ${r.dateLabel}`.toLowerCase().includes(q));
  }, [rows, nodeFilter]);

  return (
    <div className="rounded-xl border border-[#B8893F]/45 bg-[#FFFBF2] p-3">
      <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h4 className="m-0 flex items-center gap-1.5 text-[13px] font-bold uppercase tracking-wider text-[#5C191C]">
            <Clock size={14} className="text-[#7A1F24]" />
            Mốc thời gian
          </h4>
          {timelineNodes.length > 0 && (
            <p className="m-0 mt-0.5 text-[11px] font-medium text-[#6F5744]">
              {coveredCount}/{timelineNodes.length} mốc đã có địa điểm
            </p>
          )}
        </div>
        {selectedNodeKey && (
          <button
            type="button"
            onClick={() => {
              const found = timelineNodes.find((n) => n.key === selectedNodeKey);
              if (found) onToggleSelectNode(found);
            }}
            className="cursor-pointer text-xs font-bold text-[#7A1F24] hover:underline"
          >
            Xem tất cả mốc
          </button>
        )}
      </div>

      {timelineNodes.length === 0 ? (
        <p className="m-0 py-2 text-xs text-amber-900">
          Chưa có mốc nào. Hãy hoàn thiện tab <strong>Thông tin &amp; Mốc thời gian</strong> trước.
        </p>
      ) : (
        <>
          {timelineNodes.length > 8 && (
            <input
              type="text"
              value={nodeFilter}
              onChange={(e) => setNodeFilter(e.target.value)}
              placeholder="Lọc nhanh mốc..."
              className="mb-2 w-full rounded-lg border border-[#B8893F]/40 bg-white px-2.5 py-1.5 text-xs focus:border-[#7A1F24] focus:outline-none"
            />
          )}
          <ul className="m-0 list-none space-y-1.5 p-0">
            {filteredRows.map(({ node, idx, dateLabel, matchedPins }) => {
              const count = matchedPins.length;
              const isSelected = node.key === selectedNodeKey;
              return (
                <li
                  key={node.key}
                  className={`rounded-lg border px-2.5 py-2 text-xs transition ${
                    isSelected
                      ? 'border-[#7A1F24] bg-[#FBECEB]/80 text-[#5C191C]'
                      : count > 0
                        ? 'border-emerald-200 bg-emerald-50/80 text-emerald-900'
                        : 'border-[#B8893F]/30 bg-white text-slate-800 hover:border-[#B8893F]/60'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onToggleSelectNode(node)}
                    className="w-full cursor-pointer text-left"
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="min-w-0 flex-1 truncate font-semibold">
                        {idx + 1}. {node.title}
                      </span>
                      {count > 0 && (
                        <span className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-emerald-700 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          <Check size={10} /> {count}
                        </span>
                      )}
                    </div>
                    {dateLabel && (
                      <span className="mt-0.5 block text-[11px] opacity-75">{dateLabel}</span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}

function PinQualityBadges({ pin }: { pin: TimelineMapPinItem }) {
  const missingSource = !pin.metadata?.sourceText?.trim();
  const missingDate = !resolvePinDisplayTime(pin);
  if (!missingSource && !missingDate) return null;

  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {missingSource && (
        <span
          title="Chưa có nguồn sử liệu"
          className="inline-flex items-center gap-0.5 rounded-full border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[9.5px] font-semibold text-amber-800"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden="true" />
          Thiếu nguồn
        </span>
      )}
      {missingDate && (
        <span
          title="Chưa có niên đại"
          className="inline-flex items-center gap-0.5 rounded-full border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[9.5px] font-semibold text-amber-800"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-amber-500" aria-hidden="true" />
          Thiếu ngày
        </span>
      )}
    </span>
  );
}

export function QualityHealthSummaryBar({
  pins,
  activeFilter,
  onToggleFilter,
}: {
  pins: readonly TimelineMapPinItem[];
  activeFilter: PinQualityFilter;
  onToggleFilter: (next: PinQualityFilter) => void;
}) {
  const stats = useMemo(() => computePinQualityStats(pins), [pins]);
  if (pins.length === 0) return null;

  const chips = [
    { key: PinQualityFilter.MISSING_SOURCE, label: 'Thiếu nguồn', count: stats.missingSource },
    { key: PinQualityFilter.MISSING_DATE, label: 'Thiếu ngày', count: stats.missingDate },
    { key: PinQualityFilter.UNLINKED, label: 'Chưa gắn mốc', count: stats.missingNode },
  ].filter((item) => item.count > 0);

  if (chips.length === 0) {
    return (
      <div className="flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3 py-2 text-xs font-semibold text-emerald-900">
        <CheckCircle2 size={14} className="shrink-0 text-emerald-600" />
        <span>Đầy đủ nguồn, niên đại và mốc</span>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-amber-300/80 bg-amber-50 px-3 py-2 text-xs text-amber-950">
      <div className="mb-1.5 flex items-center gap-1.5 font-bold">
        <AlertTriangle size={14} className="shrink-0 text-amber-600" />
        <span>Chất lượng địa điểm</span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        {chips.map((chip) => {
          const isActive = activeFilter === chip.key;
          return (
            <button
              key={chip.key}
              type="button"
              onClick={() =>
                onToggleFilter(isActive ? PinQualityFilter.ALL : chip.key)
              }
              className={`cursor-pointer rounded-full border px-2 py-0.5 text-[11px] font-semibold transition ${
                isActive
                  ? 'border-amber-700 bg-amber-700 text-white'
                  : 'border-amber-300 bg-white text-amber-900 hover:bg-amber-100'
              }`}
            >
              {chip.label} ({chip.count})
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function PinLayerRow({
  pin,
  globalIdx,
  totalPins,
  timelineNodes,
  editingPinId,
  lockedForEditor,
  saving,
  hideNodeBadge,
  attachTargetNode,
  onSelectPin,
  onAttachPinToNode,
  onMovePin,
  onDeletePin,
}: {
  pin: TimelineMapPinItem;
  globalIdx: number;
  totalPins: number;
  timelineNodes: readonly TimelineNodeReference[];
  editingPinId: string | null;
  lockedForEditor: boolean;
  saving: boolean;
  hideNodeBadge: boolean;
  attachTargetNode: TimelineNodeReference | null;
  onSelectPin: (pin: TimelineMapPinItem) => void;
  onAttachPinToNode: (pin: TimelineMapPinItem, targetNodeId: string) => Promise<void>;
  onMovePin: (index: number, delta: -1 | 1) => Promise<void>;
  onDeletePin: (pin: TimelineMapPinItem) => Promise<void>;
}) {
  const nodeBadge = resolvePinNodeBadge(pin, timelineNodes);
  const targetNodeId = attachTargetNode?.id ?? null;
  const canQuickAttach = !nodeBadge && !lockedForEditor && Boolean(targetNodeId);
  const isSelected = pin.id === editingPinId;
  const showNodeBadge = Boolean(nodeBadge) && !hideNodeBadge;
  const displayTime = resolvePinDisplayTime(pin);
  const hasQualityIssue = !pin.metadata?.sourceText?.trim() || !displayTime;
  const showFooterRow = showNodeBadge || !nodeBadge || hasQualityIssue || canQuickAttach;

  return (
    <li
      className={`group rounded-lg border px-2.5 py-2 text-xs transition ${
        isSelected ? LAYER_ITEM_ACTIVE : LAYER_ITEM_IDLE
      }`}
    >
      <div className="flex items-center justify-between gap-1.5">
        <button
          type="button"
          onClick={() => onSelectPin(pin)}
          className="min-w-0 flex-1 cursor-pointer text-left"
        >
          <div className="flex items-center gap-1 font-semibold text-slate-800">
            <span className="truncate">
              {globalIdx + 1}. {pin.title}
            </span>
            {pin.isPublished ? (
              <Eye size={11} className="shrink-0 text-emerald-600" />
            ) : (
              <EyeOff size={11} className="shrink-0 text-slate-400" />
            )}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            <span aria-hidden="true" className="mr-1">
              {resolvePinDisplayEmoji(pin.metadata?.emoji, pin.pinKind)}
            </span>
            {displayTime ?? ''}
          </div>
        </button>
        {!lockedForEditor && (
          <div
            className={`flex shrink-0 items-center transition-opacity ${
              isSelected
                ? 'opacity-100'
                : 'opacity-0 group-hover:opacity-100 group-focus-within:opacity-100'
            }`}
          >
            <button
              type="button"
              disabled={globalIdx <= 0 || saving}
              onClick={() => void onMovePin(globalIdx, -1)}
              className="cursor-pointer rounded p-0.5 text-slate-400 hover:text-slate-700 disabled:opacity-30"
            >
              <ArrowUp size={13} />
            </button>
            <button
              type="button"
              disabled={globalIdx < 0 || globalIdx >= totalPins - 1 || saving}
              onClick={() => void onMovePin(globalIdx, 1)}
              className="cursor-pointer rounded p-0.5 text-slate-400 hover:text-slate-700 disabled:opacity-30"
            >
              <ArrowDown size={13} />
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void onDeletePin(pin)}
              className="cursor-pointer rounded p-0.5 text-slate-400 hover:text-red-600 disabled:opacity-30"
            >
              <Trash2 size={13} />
            </button>
          </div>
        )}
      </div>

      {showFooterRow && (
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1">
          <div className="flex flex-wrap items-center gap-1">
            {showNodeBadge && nodeBadge && (
              <span
                title={nodeBadge.title}
                className="inline-flex max-w-full items-center gap-1 truncate rounded-full border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800"
              >
                <Link2 size={9} className="shrink-0" />
                <span className="truncate">{nodeBadge.label}</span>
              </span>
            )}
            {!nodeBadge && (
              <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                Chưa gắn mốc
              </span>
            )}
            <PinQualityBadges pin={pin} />
          </div>
          {canQuickAttach && targetNodeId && (
            <button
              type="button"
              disabled={saving}
              title={`Gắn vào mốc: ${attachTargetNode?.title ?? ''}`}
              onClick={() => void onAttachPinToNode(pin, targetNodeId)}
              className="cursor-pointer rounded-full border border-[#7A1F24]/35 bg-white px-2 py-0.5 text-[10px] font-bold text-[#7A1F24] transition hover:bg-[#7A1F24] hover:text-white disabled:opacity-40"
            >
              + Gắn vào mốc
            </button>
          )}
        </div>
      )}
    </li>
  );
}

export function UnlinkedPinsBulkBar({
  unlinkedCount,
  attachTargetNode,
  saving,
  onBulkAttachUnlinked,
}: {
  unlinkedCount: number;
  attachTargetNode: TimelineNodeReference;
  saving: boolean;
  onBulkAttachUnlinked: (targetNodeId: string) => Promise<void>;
}) {
  const targetNodeId = attachTargetNode.id;
  if (!targetNodeId || unlinkedCount === 0) return null;

  return (
    <div className="rounded-xl border border-amber-300/80 bg-amber-50 px-2.5 py-2 text-xs text-amber-950">
      <div className="flex items-center justify-between gap-2">
        <span className="font-semibold">Có {unlinkedCount} ghim chưa gắn mốc</span>
        <button
          type="button"
          disabled={saving}
          title={`Gắn tất cả vào mốc: ${attachTargetNode.title}`}
          onClick={() => void onBulkAttachUnlinked(targetNodeId)}
          className="shrink-0 cursor-pointer rounded-full bg-amber-700 px-2.5 py-1 text-[10.5px] font-bold text-white transition hover:bg-amber-800 disabled:opacity-50"
        >
          Gắn tất cả vào mốc này
        </button>
      </div>
    </div>
  );
}

export function RouteLayerSection({
  routes,
  pins,
  activeRouteEdgeId,
  lockedForEditor,
  saving,
  onSelectRoute,
  onDeleteRoute,
}: {
  routes: readonly TimelineMapRouteItem[];
  pins: readonly TimelineMapPinItem[];
  activeRouteEdgeId: string | null;
  lockedForEditor: boolean;
  saving: boolean;
  onSelectRoute: (route: TimelineMapRouteItem) => void;
  onDeleteRoute: (route: TimelineMapRouteItem) => Promise<void>;
}) {
  const pinTitleById = useMemo(() => new Map(pins.map((p) => [p.id, p.title])), [pins]);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3">
      <h4 className="m-0 mb-2 flex items-center gap-1.5 text-[13px] font-bold uppercase tracking-wider text-slate-600">
        <Route size={14} className="text-[#7A1F24]" /> Mũi tên kể chuyện ({routes.length})
      </h4>
      {routes.length === 0 ? (
        <p className="m-0 py-1 text-xs text-slate-500">
          Bấm <strong>+ Thêm → Nối mũi tên quan hệ</strong> rồi chọn 2 ghim trên bản đồ.
        </p>
      ) : (
        <ul className="m-0 list-none space-y-1.5 p-0">
          {routes.map((route) => {
            const fromName = pinTitleById.get(route.fromPinId) ?? 'Ghim nguồn';
            const toName = pinTitleById.get(route.toPinId) ?? 'Ghim đích';
            const styleOpt = getRouteStyleOption(route.style);
            return (
              <li
                key={route.id}
                className={`flex items-start justify-between gap-1 rounded-lg border px-2.5 py-2 text-xs ${
                  route.id === activeRouteEdgeId ? LAYER_ITEM_ACTIVE : LAYER_ITEM_IDLE
                }`}
              >
                <button
                  type="button"
                  onClick={() => onSelectRoute(route)}
                  className="min-w-0 flex-1 cursor-pointer text-left"
                >
                  <div className="truncate font-semibold text-slate-800">
                    {fromName} → {toName}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[10.5px]">
                    <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-1.5 py-0.5 font-semibold text-slate-700">
                      <span
                        aria-hidden="true"
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: styleOpt.color }}
                      />
                      {styleOpt.shortLabel}
                    </span>
                    {route.label && <span className="truncate text-slate-500">{route.label}</span>}
                  </div>
                </button>
                {!lockedForEditor && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void onDeleteRoute(route)}
                    className="cursor-pointer rounded p-0.5 text-slate-400 hover:text-red-600 disabled:opacity-30"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

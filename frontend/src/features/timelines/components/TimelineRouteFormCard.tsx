'use client';

import React from 'react';
import { ArrowLeftRight, ArrowRight, Route, Save, Trash2, X } from 'lucide-react';
import {
  MapRouteLinePattern,
  MapRouteStyle,
} from '@/features/lessons/types/block-builder.types';
import {
  MAP_ROUTE_STYLE_META,
  ROUTE_COLOR_PRESETS,
} from '@/features/lessons/utils/antique-map.strategy';
import type { TimelineMapPinItem } from '@/services/entities/topic.service';
import type { TimelineNodeOption } from './TimelinePinFormCard';

export interface RouteStyleOption {
  readonly style: MapRouteStyle;
  readonly label: string;
  readonly shortLabel: string;
  readonly color: string;
}

export const ROUTE_STYLE_OPTIONS: readonly RouteStyleOption[] = [
  {
    style: MapRouteStyle.ADVANCE,
    label: 'Tiến công ➔',
    shortLabel: 'Tiến công',
    color: MAP_ROUTE_STYLE_META[MapRouteStyle.ADVANCE].color,
  },
  {
    style: MapRouteStyle.TRADE,
    label: 'Giao thương ⇄',
    shortLabel: 'Giao thương',
    color: MAP_ROUTE_STYLE_META[MapRouteStyle.TRADE].color,
  },
  {
    style: MapRouteStyle.MIGRATION,
    label: 'Di cư ↝',
    shortLabel: 'Di cư',
    color: MAP_ROUTE_STYLE_META[MapRouteStyle.MIGRATION].color,
  },
  {
    style: MapRouteStyle.SEQUENCE,
    label: 'Trình tự ⇢',
    shortLabel: 'Trình tự',
    color: MAP_ROUTE_STYLE_META[MapRouteStyle.SEQUENCE].color,
  },
];

enum RouteShape {
  CURVED = 'CURVED',
  STRAIGHT = 'STRAIGHT',
}

const LINE_PATTERN_OPTIONS: readonly {
  readonly value: MapRouteLinePattern;
  readonly label: string;
}[] = [
  { value: MapRouteLinePattern.SOLID, label: 'Nét liền ➔' },
  { value: MapRouteLinePattern.DASHED, label: 'Nét đứt ⇢' },
  { value: MapRouteLinePattern.BIDIRECTIONAL, label: 'Hai chiều ⇄' },
];

export function getRouteStyleOption(style: MapRouteStyle): RouteStyleOption {
  return ROUTE_STYLE_OPTIONS.find((item) => item.style === style) ?? ROUTE_STYLE_OPTIONS[0];
}

export interface RouteFormState {
  id: string | null;
  fromPinId: string;
  toPinId: string;
  style: MapRouteStyle;
  color: string;
  linePattern: MapRouteLinePattern;
  animated: boolean;
  label: string;
  curved: boolean;
  timelineNodeId: string | null;
}

const LABEL_CLASS = 'mb-1 block text-xs font-semibold text-slate-700';

export function TimelineRouteFormCard({
  form,
  onChange,
  pins,
  nodeOptions = [],
  lockedForEditor,
  saving,
  onSave,
  onDelete,
  onClose,
}: {
  form: RouteFormState;
  onChange: React.Dispatch<React.SetStateAction<RouteFormState | null>>;
  pins: readonly TimelineMapPinItem[];
  nodeOptions?: readonly TimelineNodeOption[];
  lockedForEditor: boolean;
  saving: boolean;
  onSave: () => Promise<void>;
  onDelete?: () => Promise<void>;
  onClose: () => void;
}) {
  const fromPin = pins.find((p) => p.id === form.fromPinId);
  const toPin = pins.find((p) => p.id === form.toPinId);
  const linkedNode = form.timelineNodeId
    ? nodeOptions.find((n) => n.id === form.timelineNodeId)
    : undefined;
  const canSave = Boolean(form.fromPinId && form.toPinId && form.fromPinId !== form.toPinId);

  const updateForm = (updater: (prev: RouteFormState) => RouteFormState) => {
    onChange((prev) => (prev ? updater(prev) : prev));
  };

  return (
    <div className="max-h-[576px] w-full min-w-0 max-w-full space-y-3 overflow-x-hidden overflow-y-auto rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-xl backdrop-blur-sm">
      <div className="flex items-center justify-between gap-2">
        <h3 className="m-0 flex items-center gap-1.5 text-sm font-bold text-slate-800">
          <Route size={15} className="text-[#7A1F24]" />
          {lockedForEditor ? 'Chi tiết mũi tên (Chỉ xem)' : 'Mũi tên quan hệ (A → B)'}
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          className="cursor-pointer rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          <X size={15} />
        </button>
      </div>

      {lockedForEditor && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          Dòng thời gian &amp; Bản đồ do Người duyệt (Admin) quản lý. Bạn đang ở chế độ chỉ xem.
        </div>
      )}

      <fieldset
        disabled={lockedForEditor || saving}
        className={`min-w-0 space-y-3 border-0 p-0 ${lockedForEditor ? 'opacity-75' : ''}`}
      >

      <div className="space-y-2 rounded-xl border border-[#B8893F]/40 bg-[#FFFBF2] p-3">
        <div className="flex items-center gap-2 text-[13px] font-semibold text-[#5C191C]">
          <span className="min-w-0 flex-1 truncate rounded-md border border-[#B8893F]/30 bg-white px-2.5 py-1">
            {fromPin?.title ?? 'Điểm đầu (A)'}
          </span>
          <ArrowRight size={14} className="shrink-0 text-[#7A1F24]" />
          <span className="min-w-0 flex-1 truncate rounded-md border border-[#B8893F]/30 bg-white px-2.5 py-1">
            {toPin?.title ?? 'Điểm đích (B)'}
          </span>
        </div>
        <button
          type="button"
          onClick={() =>
            updateForm((prev) => ({
              ...prev,
              fromPinId: prev.toPinId,
              toPinId: prev.fromPinId,
            }))
          }
          className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#7A1F24]/30 bg-white px-2.5 py-1.5 text-xs font-bold text-[#7A1F24] transition hover:bg-[#FBECEB]"
        >
          <ArrowLeftRight size={13} /> Đảo chiều A↔B
        </button>
      </div>

      <div>
        <span className={LABEL_CLASS}>Màu mũi tên</span>
        <div className="flex flex-wrap items-center gap-1.5">
          {ROUTE_COLOR_PRESETS.map((preset) => {
            const active = form.color.toLowerCase() === preset.value.toLowerCase();
            return (
              <button
                key={preset.value}
                type="button"
                title={preset.label}
                aria-label={preset.label}
                onClick={() => updateForm((prev) => ({ ...prev, color: preset.value }))}
                className={`h-6 w-6 cursor-pointer rounded-full border-2 border-white shadow-sm transition ${
                  active ? 'scale-110 ring-2 ring-[#7A1F24]' : 'hover:scale-105'
                }`}
                style={{ backgroundColor: preset.value }}
              />
            );
          })}
          <label
            title="Chọn màu tùy chỉnh"
            className="ml-1 inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-mono font-semibold text-slate-700 hover:bg-slate-50"
          >
            <input
              type="color"
              aria-label="Chọn màu tùy chỉnh"
              value={form.color}
              onChange={(e) => updateForm((prev) => ({ ...prev, color: e.target.value }))}
              className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
            />
            {form.color.toUpperCase()}
          </label>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label htmlFor="route-pattern-select" className={LABEL_CLASS}>
            Kiểu nét
          </label>
          <select
            id="route-pattern-select"
            value={form.linePattern}
            onChange={(e) =>
              updateForm((prev) => ({
                ...prev,
                linePattern: e.target.value as MapRouteLinePattern,
              }))
            }
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[13px] font-medium text-slate-800 focus:border-[#7A1F24] focus:outline-none"
          >
            {LINE_PATTERN_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="route-shape-select" className={LABEL_CLASS}>
            Hình dáng
          </label>
          <select
            id="route-shape-select"
            value={form.curved ? RouteShape.CURVED : RouteShape.STRAIGHT}
            onChange={(e) =>
              updateForm((prev) => ({
                ...prev,
                curved: e.target.value === RouteShape.CURVED,
              }))
            }
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[13px] font-medium text-slate-800 focus:border-[#7A1F24] focus:outline-none"
          >
            <option value={RouteShape.CURVED}>Đường cong</option>
            <option value={RouteShape.STRAIGHT}>Đường thẳng</option>
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="route-label-input" className={LABEL_CLASS}>
          Nhãn mũi tên
        </label>
        <input
          id="route-label-input"
          type="text"
          maxLength={160}
          value={form.label}
          onChange={(e) => updateForm((prev) => ({ ...prev, label: e.target.value }))}
          placeholder="VD: Hành quân, Giao thương..."
          className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[13px] text-slate-800 placeholder:text-slate-400 focus:border-[#7A1F24] focus:outline-none"
        />
      </div>

      <div className="flex items-center justify-between gap-2">
        <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-slate-700">
          <input
            type="checkbox"
            checked={form.animated}
            onChange={(e) => updateForm((prev) => ({ ...prev, animated: e.target.checked }))}
          />
          <span>Chuyển động</span>
        </label>

        {linkedNode && (
          <span
            title={linkedNode.label}
            className="max-w-[200px] truncate rounded-full bg-[#FAF4E6] px-2 py-0.5 text-[11px] font-semibold text-[#6B4C1F]"
          >
            {linkedNode.label}
          </span>
        )}
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
        {form.id && onDelete && !lockedForEditor ? (
          <button
            type="button"
            disabled={saving}
            onClick={() => void onDelete()}
            className="secondary-button !h-8.5 !border-red-200 !px-3 !text-xs !text-red-700 hover:!bg-red-50 inline-flex items-center gap-1 disabled:opacity-50"
          >
            <Trash2 size={14} /> Xoá
          </button>
        ) : (
          <span />
        )}
        <button
          type="button"
          disabled={saving || !canSave}
          onClick={() => void onSave()}
          className="primary-button !h-8.5 !px-3.5 !text-xs inline-flex items-center gap-1.5 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Save size={14} /> Lưu mũi tên
        </button>
      </div>
      </fieldset>
    </div>
  );
}

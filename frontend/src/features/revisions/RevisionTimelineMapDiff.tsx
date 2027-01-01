'use client';

import React, { useMemo } from 'react';
import { MapPin, Route, Shapes } from 'lucide-react';
import {
  matchBlocks1To1,
  type DiffEntryRow,
  type DiffRow,
} from './revision-block-diff.util';
import { ReviewTimelineMapPreview } from './ReviewTimelineMapPreview';
import {
  ReviewPreviewSurface,
  resolveReviewPreviewModel,
  type ReviewTimelinePreviewModel,
} from './review-preview.registry';
import type { RevisionLabels } from '@/services/entities/content-revision.service';
import { TimelineMapPinKind } from '@/services/entities/topic.service';
import {
  DiffPaneTone,
  RevisionEntryMark,
  TIMELINE_CONTENT_TYPE,
} from './revision-field-meta.constant';

const EMPTY_ITEM_LABEL = '(Không có)';

const PIN_KIND_LABEL: Readonly<Record<string, string>> = {
  [TimelineMapPinKind.PROVINCE]: 'Tỉnh / Vùng',
  [TimelineMapPinKind.CAPITAL]: 'Kinh đô',
  [TimelineMapPinKind.BATTLE]: 'Chiến trận',
  [TimelineMapPinKind.HERITAGE]: 'Di sản',
  [TimelineMapPinKind.LANDMARK]: 'Địa danh',
};

const ROUTE_STYLE_LABEL: Readonly<Record<string, string>> = {
  ADVANCE: 'Tiến quân',
  TRADE: 'Giao thương',
  MIGRATION: 'Di cư',
  SEQUENCE: 'Trình tự',
};

const MARK_BADGE: Readonly<
  Record<DiffEntryRow['mark'], { label: string; rowCls: string; badgeCls: string }>
> = {
  add: {
    label: 'Thêm',
    rowCls: 'border-emerald-200 bg-emerald-50/60',
    badgeCls: 'bg-emerald-100 text-emerald-900',
  },
  del: {
    label: 'Bỏ',
    rowCls: 'border-rose-200 bg-rose-50/60',
    badgeCls: 'bg-rose-100 text-rose-800',
  },
  edit: {
    label: 'Sửa',
    rowCls: 'border-amber-200 bg-amber-50/60',
    badgeCls: 'bg-amber-100 text-amber-900',
  },
  move: {
    label: 'Đổi vị trí',
    rowCls: 'border-sky-200 bg-sky-50/60',
    badgeCls: 'bg-sky-100 text-sky-900',
  },
  same: {
    label: 'Giữ nguyên',
    rowCls: 'border-slate-200 bg-white',
    badgeCls: 'bg-slate-100 text-slate-600',
  },
};

function asRowArray(value: unknown): DiffRow[] {
  return Array.isArray(value)
    ? value.filter((item): item is DiffRow => Boolean(item && typeof item === 'object'))
    : [];
}

function readText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function readCoord(row: DiffRow): string {
  const lat = Number(row.latitude);
  const lng = Number(row.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return '';
  return `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
}

function buildMapPreviewModel(
  payload: Record<string, unknown>,
  labels?: RevisionLabels,
): ReviewTimelinePreviewModel | null {
  const model = resolveReviewPreviewModel(
    TIMELINE_CONTENT_TYPE,
    {
      title: '',
      nodes: [],
      mapPins: asRowArray(payload.mapPins),
      territories: asRowArray(payload.territories),
      routes: asRowArray(payload.routes),
    },
    labels,
  );
  return model.surface === ReviewPreviewSurface.TIMELINE ? model : null;
}

function hasAnyMapData(model: ReviewTimelinePreviewModel | null): boolean {
  if (!model) return false;
  return (
    (model.mapPins?.length ?? 0) > 0 ||
    (model.territories?.length ?? 0) > 0 ||
    (model.routes?.length ?? 0) > 0
  );
}

function MapPaneCard({
  label,
  tone,
  model,
}: {
  label: string;
  tone: DiffPaneTone;
  model: ReviewTimelinePreviewModel | null;
}) {
  const isOld = tone === DiffPaneTone.OLD;
  const hasData = hasAnyMapData(model);

  return (
    <section
      data-testid={isOld ? 'map-diff-pane-old' : 'map-diff-pane-new'}
      className={`flex min-w-0 flex-col overflow-hidden rounded-xl border bg-white ${
        isOld ? 'border-rose-200' : 'border-emerald-200'
      }`}
    >
      <header
        className={`flex items-center justify-between border-b px-3 py-2 text-[11px] font-bold uppercase tracking-wide ${
          isOld
            ? 'border-rose-200 bg-rose-50/90 text-rose-800'
            : 'border-emerald-200 bg-emerald-50/90 text-emerald-800'
        }`}
      >
        <span>{label}</span>
        {model && (
          <span className="font-medium normal-case tracking-normal opacity-80">
            {model.mapPins?.length ?? 0} ghim · {model.territories?.length ?? 0} vùng ·{' '}
            {model.routes?.length ?? 0} tuyến
          </span>
        )}
      </header>
      <div className="min-w-0 flex-1 p-2.5">
        {hasData && model ? (
          <ReviewTimelineMapPreview
            mapPins={model.mapPins}
            territories={model.territories}
            routes={model.routes}
          />
        ) : (
          <div className="flex h-44 items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 text-center text-xs italic text-slate-400">
            (Chưa có dữ liệu bản đồ)
          </div>
        )}
      </div>
    </section>
  );
}

function describePin(row: DiffRow | undefined): string {
  if (!row) return EMPTY_ITEM_LABEL;
  const parts: string[] = [];
  const title = readText(row.title) || 'Điểm bản đồ';
  const kind = PIN_KIND_LABEL[readText(row.pinKind)];
  const coord = readCoord(row);
  const meta =
    row.metadata && typeof row.metadata === 'object' && !Array.isArray(row.metadata)
      ? (row.metadata as DiffRow)
      : null;
  const source = meta ? readText(meta.sourceText) : '';
  const summary = readText(row.summary);

  parts.push(kind ? `${title} (${kind})` : title);
  if (coord) parts.push(`Tọa độ: ${coord}`);
  if (summary) parts.push(summary);
  if (source) parts.push(`Nguồn: ${source}`);
  return parts.join(' · ');
}

function describeTerritory(row: DiffRow | undefined): string {
  if (!row) return EMPTY_ITEM_LABEL;
  const parts: string[] = [];
  const name = readText(row.name) || 'Vùng lãnh thổ';
  const subtitle = readText(row.subtitle);
  const scope = readText(row.boundaryScope);
  const ids = Array.isArray(row.boundaryIds) ? row.boundaryIds.length : 0;
  parts.push(subtitle ? `${name} — ${subtitle}` : name);
  if (scope && ids > 0) parts.push(`Danh mục ${scope} (${ids} đơn vị)`);
  else if (row.geoJson) parts.push('Vẽ GeoJSON tùy chỉnh');
  return parts.join(' · ');
}

function describeRoute(row: DiffRow | undefined, pinNames: Map<string, string>): string {
  if (!row) return EMPTY_ITEM_LABEL;
  const fromId = readText(row.fromPinId);
  const toId = readText(row.toPinId);
  const fromName = pinNames.get(fromId) ?? 'Điểm đầu';
  const toName = pinNames.get(toId) ?? 'Điểm cuối';
  const styleLabel = ROUTE_STYLE_LABEL[readText(row.style)] ?? readText(row.style);
  const label = readText(row.label);
  const parts = [`${fromName} → ${toName}`];
  if (styleLabel) parts.push(styleLabel);
  if (label) parts.push(`"${label}"`);
  return parts.join(' · ');
}

function MapItemsDiffSection({
  title,
  icon,
  entries,
  onlyChanges,
  beforeLabel,
  afterLabel,
  formatRow,
}: {
  title: string;
  icon: React.ReactNode;
  entries: readonly DiffEntryRow[];
  onlyChanges: boolean;
  beforeLabel: string;
  afterLabel: string;
  formatRow: (row: DiffRow | undefined) => string;
}) {
  const visible = onlyChanges
    ? entries.filter((e) => e.mark !== RevisionEntryMark.SAME)
    : entries;
  if (visible.length === 0) return null;

  return (
    <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/50 p-3">
      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
        {icon}
        <span>{title}</span>
        <span className="rounded-full bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
          {visible.length}
        </span>
      </div>
      <ul className="space-y-1.5">
        {visible.map((entry) => {
          const style = MARK_BADGE[entry.mark];
          return (
            <li
              key={`${entry.key}-${entry.mark}`}
              className={`rounded-lg border p-2.5 text-xs ${style.rowCls}`}
            >
              <div className="mb-1 flex items-center gap-2">
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${style.badgeCls}`}
                >
                  {style.label}
                </span>
              </div>
              {entry.mark === RevisionEntryMark.EDIT ? (
                <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                  <div className="rounded border border-rose-200/80 bg-white/80 px-2.5 py-1.5 text-slate-700">
                    <span className="mr-1.5 text-[10px] font-bold uppercase text-rose-700">
                      {beforeLabel}:
                    </span>
                    {formatRow(entry.before)}
                  </div>
                  <div className="rounded border border-emerald-200/80 bg-white/80 px-2.5 py-1.5 text-slate-900">
                    <span className="mr-1.5 text-[10px] font-bold uppercase text-emerald-700">
                      {afterLabel}:
                    </span>
                    {formatRow(entry.after)}
                  </div>
                </div>
              ) : (
                <p
                  className={
                    entry.mark === RevisionEntryMark.DEL
                      ? 'text-rose-900 line-through'
                      : 'text-slate-800'
                  }
                >
                  {formatRow(entry.after ?? entry.before)}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export interface RevisionTimelineMapDiffProps {
  beforePayload: Record<string, unknown>;
  afterPayload: Record<string, unknown>;
  beforeLabel: string;
  afterLabel: string;
  onlyChanges: boolean;
  labels?: RevisionLabels;
}

/**
 * So sánh trực quan Bản đồ & Lãnh thổ của Dòng thời gian:
 * 2 bản đồ tương tác Cũ → Mới cạnh nhau kèm danh sách thay đổi tách bạch Ghim / Vùng / Tuyến.
 */
export function RevisionTimelineMapDiff({
  beforePayload,
  afterPayload,
  beforeLabel,
  afterLabel,
  onlyChanges,
  labels,
}: RevisionTimelineMapDiffProps) {
  const beforeModel = useMemo(
    () => buildMapPreviewModel(beforePayload, labels),
    [beforePayload, labels],
  );
  const afterModel = useMemo(
    () => buildMapPreviewModel(afterPayload, labels),
    [afterPayload, labels],
  );

  const beforePins = useMemo(() => asRowArray(beforePayload.mapPins), [beforePayload]);
  const afterPins = useMemo(() => asRowArray(afterPayload.mapPins), [afterPayload]);
  const pinNames = useMemo(() => {
    const map = new Map<string, string>();
    for (const pin of [...beforePins, ...afterPins]) {
      const id = readText(pin.id);
      const title = readText(pin.title);
      if (id && title) map.set(id, title);
    }
    return map;
  }, [beforePins, afterPins]);

  const pinEntries = useMemo(
    () => matchBlocks1To1(beforePins, afterPins, (r, i) => readText(r.id) || `pin-${i}`),
    [beforePins, afterPins],
  );
  const territoryEntries = useMemo(
    () =>
      matchBlocks1To1(
        asRowArray(beforePayload.territories),
        asRowArray(afterPayload.territories),
        (r, i) => readText(r.id) || `terr-${i}`,
      ),
    [beforePayload, afterPayload],
  );
  const routeEntries = useMemo(
    () =>
      matchBlocks1To1(
        asRowArray(beforePayload.routes),
        asRowArray(afterPayload.routes),
        (r, i) => readText(r.id) || `route-${i}`,
      ),
    [beforePayload, afterPayload],
  );

  return (
    <div data-testid="timeline-map-side-by-side-diff" className="space-y-3">
      <div className="grid grid-cols-1 items-stretch gap-2.5 lg:grid-cols-[1fr_auto_1fr]">
        <MapPaneCard label={beforeLabel} tone={DiffPaneTone.OLD} model={beforeModel} />
        <div className="hidden items-center justify-center self-center lg:flex" aria-hidden="true">
          <span className="grid size-6 place-items-center rounded-full border border-slate-200 bg-slate-50 text-xs font-bold text-slate-500">
            →
          </span>
        </div>
        <MapPaneCard label={afterLabel} tone={DiffPaneTone.NEW} model={afterModel} />
      </div>

      <MapItemsDiffSection
        title="Ghim bản đồ"
        icon={<MapPin size={13} className="text-[#7A1F24]" />}
        entries={pinEntries}
        onlyChanges={onlyChanges}
        beforeLabel={beforeLabel}
        afterLabel={afterLabel}
        formatRow={describePin}
      />
      <MapItemsDiffSection
        title="Ranh giới lãnh thổ"
        icon={<Shapes size={13} className="text-[#7A1F24]" />}
        entries={territoryEntries}
        onlyChanges={onlyChanges}
        beforeLabel={beforeLabel}
        afterLabel={afterLabel}
        formatRow={describeTerritory}
      />
      <MapItemsDiffSection
        title="Tuyến đường bản đồ"
        icon={<Route size={13} className="text-[#7A1F24]" />}
        entries={routeEntries}
        onlyChanges={onlyChanges}
        beforeLabel={beforeLabel}
        afterLabel={afterLabel}
        formatRow={(row) => describeRoute(row, pinNames)}
      />
    </div>
  );
}

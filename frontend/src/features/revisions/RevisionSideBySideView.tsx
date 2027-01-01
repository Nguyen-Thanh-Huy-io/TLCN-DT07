'use client';

import React from 'react';
import { RevisionFieldKind } from '@/constants/enums';
import { getBlockLabel } from '@/constants/block-labels';
import { LessonBlockType } from '@/features/lessons/types/editor.types';
import type {
  RevisionChange,
  RevisionContentType,
  RevisionLabels,
} from '@/services/entities/content-revision.service';
import {
  blockText,
  countTimelineArticles,
  flattenObjectForDiff,
  getBlockHeadline,
  getChangedObjectKeys,
  isDiffEmpty,
  isTimelineNode,
  matchBlocks1To1,
  stripDiffHtml,
  timelineNodeTitle,
  type DiffRow,
} from './revision-block-diff.util';
import { RevisionBlockVisualCompare } from './RevisionBlockVisualCompare';
import { Thumb } from './RevisionDiffPrimitives';
import {
  REVISION_FIELD_META,
  RevisionEntryMark,
  TIMELINE_CONTENT_TYPE,
  TIMELINE_MAP_FIELD_KEYS,
  type RevisionFieldMeta,
} from './revision-field-meta.constant';
import { RevisionTimelineMapDiff } from './RevisionTimelineMapDiff';

const PURE_TEXT_BLOCK_TYPES: ReadonlySet<string> = new Set([
  LessonBlockType.TEXT,
  LessonBlockType.HEADING,
  LessonBlockType.RESOURCE_LINK,
  LessonBlockType.DIVIDER,
]);

function isVisualBlock(block: DiffRow | undefined): boolean {
  if (!block || isTimelineNode(block)) return false;
  const type = typeof block.type === 'string' ? block.type.trim().toUpperCase() : '';
  return Boolean(type) && !PURE_TEXT_BLOCK_TYPES.has(type);
}

function asBlockArray(val: unknown): DiffRow[] {
  if (Array.isArray(val)) return val as DiffRow[];
  if (typeof val === 'string' && val.trim()) {
    return [{ id: '__html', type: LessonBlockType.TEXT, content: val }];
  }
  return [];
}

function renderListFieldValue(
  field: RevisionFieldMeta,
  value: unknown,
  labels: RevisionLabels,
): React.ReactNode {
  const items = Array.isArray(value) ? value.map(String) : [];
  if (items.length === 0) return <span className="italic text-slate-400">Chưa có</span>;
  const resolve = (id: string) =>
    field.kind === RevisionFieldKind.REFS ? (labels[id] ?? id) : id;
  return (
    <div className="flex flex-wrap gap-1">
      {items.map((id) => (
        <span
          key={id}
          className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-xs text-slate-700"
        >
          {resolve(id)}
        </span>
      ))}
    </div>
  );
}

function renderObjectFieldValue(value: unknown, labels: RevisionLabels): React.ReactNode {
  const entries = Object.entries(flattenObjectForDiff(value)).filter(([, v]) => !isDiffEmpty(v));
  if (entries.length === 0) return <span className="italic text-slate-400">Chưa có</span>;
  return (
    <dl className="space-y-1 text-xs">
      {entries.map(([k, v]) => {
        const last = k.split('.').pop() ?? k;
        return (
          <div key={k} className="flex flex-wrap gap-1">
            <dt className="font-semibold text-slate-600">{labels[`field:${last}`] ?? k}:</dt>
            <dd className="text-slate-800">{Array.isArray(v) ? v.join(', ') : String(v)}</dd>
          </div>
        );
      })}
    </dl>
  );
}

function formatSimpleFieldValue(
  field: RevisionFieldMeta,
  value: unknown,
  labels: RevisionLabels,
): React.ReactNode {
  if (field.kind === RevisionFieldKind.BOOL) return value ? 'Có' : 'Không';
  if (field.kind === RevisionFieldKind.IMAGE) {
    return isDiffEmpty(value) ? (
      <span className="italic text-slate-400">Chưa có ảnh</span>
    ) : (
      <Thumb src={String(value)} />
    );
  }
  if (field.kind === RevisionFieldKind.REFS || field.kind === RevisionFieldKind.LIST) {
    return renderListFieldValue(field, value, labels);
  }
  if (field.kind === RevisionFieldKind.OBJECT) {
    return renderObjectFieldValue(value, labels);
  }
  if (isDiffEmpty(value)) return <span className="italic text-slate-400">Chưa có</span>;
  if (field.kind === RevisionFieldKind.REF) return labels[String(value)] ?? String(value);
  const text =
    field.kind === RevisionFieldKind.LONGTEXT ? stripDiffHtml(String(value)) : String(value);
  return <span className="whitespace-pre-wrap break-words">{text}</span>;
}

function SideBySideRowShell({
  label,
  changed,
  beforeNode,
  afterNode,
  badgeText,
}: {
  label: string;
  changed: boolean;
  beforeNode: React.ReactNode;
  afterNode: React.ReactNode;
  badgeText?: string;
}) {
  return (
    <div className="grid grid-cols-1 border-b border-slate-200/80 last:border-b-0 md:grid-cols-2">
      <div
        className={`min-w-0 p-3 text-sm leading-relaxed ${
          changed ? 'bg-rose-50/45 text-slate-800' : 'bg-white text-slate-700'
        } md:border-r md:border-slate-200/80`}
      >
        <div className="mb-1 flex items-center gap-2 text-[11px] font-bold text-slate-500">
          <span>{label}</span>
          {badgeText && (
            <span className="rounded bg-slate-200/70 px-1.5 py-0.5 text-[9.5px] uppercase text-slate-600">
              {badgeText}
            </span>
          )}
        </div>
        {beforeNode}
      </div>
      <div
        className={`min-w-0 p-3 text-sm leading-relaxed ${
          changed ? 'bg-emerald-50/45 text-slate-900' : 'bg-white text-slate-700'
        }`}
      >
        <div className="mb-1 flex items-center gap-2 text-[11px] font-bold text-slate-500">
          <span>{label}</span>
          {changed && (
            <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[9.5px] uppercase text-emerald-800">
              Đã đổi
            </span>
          )}
        </div>
        {afterNode}
      </div>
    </div>
  );
}

function renderTimelineNodePane(
  node: DiffRow | undefined,
  labels: RevisionLabels,
): React.ReactNode {
  if (!node) return <span className="italic text-slate-400">(Không có mốc này)</span>;
  const desc = typeof node.description === 'string' ? stripDiffHtml(node.description) : '';
  const rawIds = Array.isArray(node.articleIds)
    ? node.articleIds.filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
    : typeof node.articleId === 'string' && node.articleId
      ? [node.articleId]
      : [];
  const articleNames = rawIds.map((id) => labels[id]).filter(Boolean);

  return (
    <div className="space-y-1">
      <div className="font-semibold text-slate-900">{timelineNodeTitle(node)}</div>
      {desc && <p className="whitespace-pre-wrap text-xs text-slate-700">{desc.slice(0, 500)}</p>}
      <p className="text-[11px] font-medium text-slate-500">
        {articleNames.length > 0
          ? `Bài viết: ${articleNames.join(', ')}`
          : `${countTimelineArticles(node)} bài viết`}
      </p>
    </div>
  );
}

function renderBlockTextPane(block: DiffRow | undefined): React.ReactNode {
  if (!block) return <span className="italic text-slate-400">(Không có khối này)</span>;
  const type = String(block.type ?? '');
  const head = getBlockHeadline(block);
  const title = getBlockLabel(type, type) + (head ? ` — ${head.slice(0, 80)}` : '');
  const plain = blockText(block).slice(0, 700);
  return (
    <div className="space-y-1">
      <div className="text-xs font-bold text-slate-700">{title}</div>
      {plain && <p className="whitespace-pre-wrap break-words text-xs text-slate-800">{plain}</p>}
    </div>
  );
}

function BlocksSideBySideCard({
  field,
  beforeValue,
  afterValue,
  onlyChanges,
  labels,
}: {
  field: RevisionFieldMeta;
  beforeValue: unknown;
  afterValue: unknown;
  onlyChanges: boolean;
  labels: RevisionLabels;
}) {
  const entries = matchBlocks1To1(
    asBlockArray(beforeValue),
    asBlockArray(afterValue),
    (r, i) => String(r.id ?? `#${i}`),
  );
  const visible = onlyChanges
    ? entries.filter((e) => e.mark !== RevisionEntryMark.SAME)
    : entries;
  if (visible.length === 0) return null;

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
      <div className="border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700">
        {field.label}
      </div>
      <div className="divide-y divide-slate-200">
        {visible.map((entry) => {
          const target = entry.after ?? entry.before;
          if (isVisualBlock(target)) {
            return (
              <div key={`${entry.key}-${entry.mark}`} className="p-2.5">
                <RevisionBlockVisualCompare before={entry.before} after={entry.after} />
              </div>
            );
          }
          const isNode = Boolean(target && isTimelineNode(target));
          return (
            <SideBySideRowShell
              key={`${entry.key}-${entry.mark}`}
              label={isNode ? 'Mốc sự kiện' : 'Khối nội dung'}
              changed={entry.mark !== RevisionEntryMark.SAME}
              badgeText={
                entry.mark === RevisionEntryMark.DEL
                  ? 'Đã bỏ'
                  : entry.mark === RevisionEntryMark.ADD
                    ? 'Mới'
                    : undefined
              }
              beforeNode={
                isNode
                  ? renderTimelineNodePane(entry.before, labels)
                  : renderBlockTextPane(entry.before)
              }
              afterNode={
                isNode
                  ? renderTimelineNodePane(entry.after, labels)
                  : renderBlockTextPane(entry.after)
              }
            />
          );
        })}
      </div>
    </section>
  );
}

function buildFieldList(
  contentType: RevisionContentType | undefined,
  changes: readonly RevisionChange[],
  currentPayload: Record<string, unknown>,
  proposedPayload: Record<string, unknown>,
  onlyChanges: boolean,
): RevisionFieldMeta[] {
  const catalog = contentType
    ? REVISION_FIELD_META[contentType]
    : changes.map((c) => ({
        key: c.key,
        label: c.label,
        kind: c.kind as RevisionFieldKind,
        ref: c.ref as RevisionFieldMeta['ref'],
      }));
  const changedKeys = new Set(changes.map((c) => c.key));

  return catalog.filter((field) => {
    if (onlyChanges && !changedKeys.has(field.key)) return false;
    if (
      field.kind === RevisionFieldKind.OBJECT &&
      getChangedObjectKeys(currentPayload[field.key], proposedPayload[field.key]).length === 0 &&
      isDiffEmpty(currentPayload[field.key]) &&
      isDiffEmpty(proposedPayload[field.key])
    ) {
      return false;
    }
    return true;
  });
}

export interface RevisionSideBySideViewProps {
  contentType?: RevisionContentType;
  changes: readonly RevisionChange[];
  currentPayload: Record<string, unknown>;
  proposedPayload: Record<string, unknown>;
  beforeLabel: string;
  afterLabel: string;
  onlyChanges: boolean;
  labels?: RevisionLabels;
}

/**
 * Chế độ so sánh Song song: 2 cột đối xứng Bản hiện hành | Bản chỉnh sửa (áp dụng cho cả 6 loại).
 */
export function RevisionSideBySideView({
  contentType,
  changes,
  currentPayload,
  proposedPayload,
  beforeLabel,
  afterLabel,
  onlyChanges,
  labels = {},
}: RevisionSideBySideViewProps) {
  const changedKeys = new Set(changes.map((c) => c.key));
  const fields = buildFieldList(
    contentType,
    changes,
    currentPayload,
    proposedPayload,
    onlyChanges,
  );

  const metaFields = fields.filter((f) => f.kind !== RevisionFieldKind.BLOCKS);
  const blockFields = fields.filter(
    (f) => f.kind === RevisionFieldKind.BLOCKS && !TIMELINE_MAP_FIELD_KEYS.has(f.key),
  );
  const hasMapChange = changes.some((c) => TIMELINE_MAP_FIELD_KEYS.has(c.key));
  const hasMapData =
    Array.isArray(currentPayload.mapPins) ||
    Array.isArray(proposedPayload.mapPins) ||
    Array.isArray(currentPayload.territories) ||
    Array.isArray(proposedPayload.territories) ||
    Array.isArray(currentPayload.routes) ||
    Array.isArray(proposedPayload.routes);
  const showMapSection =
    contentType === TIMELINE_CONTENT_TYPE && (hasMapChange || (!onlyChanges && hasMapData));

  if (metaFields.length === 0 && blockFields.length === 0 && !showMapSection) {
    return (
      <p className="rounded-lg bg-slate-50 px-3 py-4 text-center text-sm text-slate-500">
        Không có khác biệt nào so với bản đang xuất bản.
      </p>
    );
  }

  return (
    <div data-testid="revision-side-by-side-view" className="space-y-4">
      <div className="hidden grid-cols-2 overflow-hidden rounded-xl border border-slate-200 md:grid">
        <div className="border-r border-slate-200 bg-rose-50/80 px-3.5 py-2 text-xs font-bold uppercase tracking-wide text-rose-800">
          {beforeLabel}
        </div>
        <div className="bg-emerald-50/80 px-3.5 py-2 text-xs font-bold uppercase tracking-wide text-emerald-800">
          {afterLabel}
        </div>
      </div>

      {metaFields.length > 0 && (
        <section className="space-y-2">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Thông tin
          </h3>
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            {metaFields.map((field) => (
              <SideBySideRowShell
                key={field.key}
                label={field.label}
                changed={changedKeys.has(field.key)}
                beforeNode={formatSimpleFieldValue(field, currentPayload[field.key], labels)}
                afterNode={formatSimpleFieldValue(field, proposedPayload[field.key], labels)}
              />
            ))}
          </div>
        </section>
      )}

      {(blockFields.length > 0 || showMapSection) && (
        <section className="space-y-2.5">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Nội dung
          </h3>
          {blockFields.map((field) => (
            <BlocksSideBySideCard
              key={field.key}
              field={field}
              beforeValue={currentPayload[field.key]}
              afterValue={proposedPayload[field.key]}
              onlyChanges={onlyChanges}
              labels={labels}
            />
          ))}
          {showMapSection && (
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <div className="mb-2.5 text-xs font-bold text-slate-700">
                Bản đồ &amp; Lãnh thổ đi kèm
              </div>
              <RevisionTimelineMapDiff
                beforePayload={currentPayload}
                afterPayload={proposedPayload}
                beforeLabel={beforeLabel}
                afterLabel={afterLabel}
                onlyChanges={onlyChanges}
                labels={labels}
              />
            </div>
          )}
        </section>
      )}
    </div>
  );
}

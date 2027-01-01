'use client';

import { useState, type ReactNode } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import type {
  RevisionChange,
  RevisionContentType,
  RevisionLabels,
} from '@/services/entities/content-revision.service';
import { RevisionFieldKind } from '@/constants/enums';
import { getBlockLabel } from '@/constants/block-labels';
import { LessonBlockType } from '@/features/lessons/types/editor.types';
import {
  LineDiffKind, blockText, computeStructuredLineDiff, countTimelineArticles, entryText,
  flattenObjectForDiff, getBlockHeadline, getChangedObjectKeys, getStructuredBlockLines,
  isDiffEmpty, isTimelineNode, matchBlocks1To1, stripDiffHtml, timelineNodeTitle,
  type DiffEntryRow, type DiffRow,
} from './revision-block-diff.util';
import { RevisionBlockVisualCompare } from './RevisionBlockVisualCompare';
import {
  ChipsDiff, DiffMark, Marked, StructuredLinesDiff, Swap, TextDiff, Thumb, UnchangedBlocksDivider,
} from './RevisionDiffPrimitives';
import {
  REVISION_FIELD_META,
  RevisionDiffLayoutMode,
  TIMELINE_CONTENT_TYPE,
  TIMELINE_MAP_FIELD_KEYS,
} from './revision-field-meta.constant';
import { RevisionFullCompareView } from './RevisionFullCompareView';
import { RevisionSideBySideView } from './RevisionSideBySideView';
import { RevisionTimelineMapDiff } from './RevisionTimelineMapDiff';

enum DiffRenderGroupKind {
  ENTRY = 'entry',
  SAME_GROUP = 'same-group',
}

type DiffRenderGroup =
  | { kind: DiffRenderGroupKind.ENTRY; entry: DiffEntryRow }
  | { kind: DiffRenderGroupKind.SAME_GROUP; key: string; entries: DiffEntryRow[] };

function groupDiffEntries(entries: DiffEntryRow[]): DiffRenderGroup[] {
  const groups: DiffRenderGroup[] = [];
  let sameBuffer: DiffEntryRow[] = [];
  const flushSame = () => {
    if (!sameBuffer.length) return;
    groups.push({ kind: DiffRenderGroupKind.SAME_GROUP, key: `same-${sameBuffer[0].key}-${sameBuffer.length}`, entries: sameBuffer });
    sameBuffer = [];
  };
  for (const entry of entries) {
    if (entry.mark === DiffMark.SAME) sameBuffer.push(entry);
    else {
      flushSame();
      groups.push({ kind: DiffRenderGroupKind.ENTRY, entry });
    }
  }
  flushSame();
  return groups;
}

/* ---------- Khối nội dung bài học & Mốc dòng thời gian ---------- */

function blockTitle(block: DiffRow) {
  const type = String(block.type ?? '');
  const head = getBlockHeadline(block) || (blockText(block).split('\n')[0] ?? '');
  const cleanHead = head.trim();
  return `${getBlockLabel(type, type)}${cleanHead ? ` — ${cleanHead.slice(0, 90)}${cleanHead.length > 90 ? '…' : ''}` : ''}`;
}

function entryTitle(block: DiffRow): string {
  return isTimelineNode(block) ? timelineNodeTitle(block) : blockTitle(block);
}

const PURE_TEXT_BLOCK_TYPES: ReadonlySet<string> = new Set([
  LessonBlockType.TEXT, LessonBlockType.HEADING, LessonBlockType.RESOURCE_LINK, LessonBlockType.DIVIDER,
]);

function isVisualLessonBlock(block: DiffRow): boolean {
  return !isTimelineNode(block) && typeof block.type === 'string' && block.type.trim().length > 0;
}

function isVisualFirstBlock(block: DiffRow): boolean {
  return isVisualLessonBlock(block) && !PURE_TEXT_BLOCK_TYPES.has(String(block.type).toUpperCase());
}

const NODE_DEFAULT_CLS = 'text-slate-700';
const STATIC_ENTRY_STYLES: Readonly<
  Record<DiffMark.ADD | DiffMark.DEL | DiffMark.SAME | DiffMark.MOVE, { list: string; text: string; node: string }>
> = {
  [DiffMark.DEL]: { list: 'space-y-1 rounded-lg border border-rose-200 bg-rose-50/40 p-2 text-xs text-rose-900/90', text: 'whitespace-pre-wrap rounded-lg border border-rose-200 bg-rose-50/40 p-2 text-sm text-rose-900/90', node: 'text-rose-900/90' },
  [DiffMark.ADD]: { list: 'space-y-1 rounded-lg border border-emerald-200 bg-white/80 p-2 text-xs text-slate-700', text: 'whitespace-pre-wrap text-sm text-slate-700', node: NODE_DEFAULT_CLS },
  [DiffMark.SAME]: { list: 'space-y-1 rounded-lg border border-slate-200 bg-white/80 p-2 text-xs text-slate-600', text: 'whitespace-pre-wrap text-sm text-slate-600', node: NODE_DEFAULT_CLS },
  [DiffMark.MOVE]: { list: 'space-y-1 rounded-lg border border-slate-200 bg-white/80 p-2 text-xs text-slate-600', text: 'whitespace-pre-wrap text-sm text-slate-600', node: NODE_DEFAULT_CLS },
};

function renderStaticEntryBody(block: DiffRow, mark: DiffMark.ADD | DiffMark.DEL | DiffMark.SAME | DiffMark.MOVE): ReactNode {
  const styles = STATIC_ENTRY_STYLES[mark];
  if (isTimelineNode(block)) {
    const desc = typeof block.description === 'string' ? stripDiffHtml(block.description) : '';
    return (
      <div className={`space-y-1 text-sm ${styles.node}`}>
        {desc && <p className="whitespace-pre-wrap">{desc.slice(0, 600)}{desc.length > 600 ? '…' : ''}</p>}
        <p className="text-xs font-medium text-slate-500">{countTimelineArticles(block)} bài viết</p>
      </div>
    );
  }
  const structured = getStructuredBlockLines(block);
  if (structured && structured.length > 0) {
    return (
      <ul className={styles.list}>
        {structured.map((line, idx) => <li key={`${idx}-${line}`} className="whitespace-pre-wrap break-words">{line}</li>)}
      </ul>
    );
  }
  const plain = blockText(block).slice(0, 600);
  return plain ? <p className={styles.text}>{plain}</p> : null;
}

function toBlocks(content: unknown): DiffRow[] {
  if (Array.isArray(content)) return content as DiffRow[];
  if (typeof content === 'string' && content.trim()) return [{ id: '__html', type: 'TEXT', content }];
  return [];
}

function renderEditedEntryBody(before: DiffRow, after: DiffRow): ReactNode {
  const beforeLines = getStructuredBlockLines(before);
  const afterLines = getStructuredBlockLines(after);
  if (beforeLines && afterLines) {
    const diffItems = computeStructuredLineDiff(beforeLines, afterLines);
    const hasLineChange = diffItems.some((item) => item.kind !== LineDiffKind.SAME);
    if (hasLineChange) return <StructuredLinesDiff items={diffItems} />;
  }
  const beforeText = entryText(before);
  const afterText = entryText(after);
  if (beforeText === afterText) {
    return <p className="text-xs text-slate-500">Thuộc tính hiển thị của khối đã thay đổi.</p>;
  }
  return <TextDiff before={beforeText} after={afterText} />;
}

const DIFF_TOGGLE_BTN_CLS =
  'inline-flex cursor-pointer items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50 hover:text-slate-900';

function resolveDiffEntryBody(entry: DiffEntryRow): ReactNode {
  if (entry.mark === DiffMark.EDIT && entry.before && entry.after) return renderEditedEntryBody(entry.before, entry.after);
  if (entry.mark === DiffMark.ADD && entry.after) return renderStaticEntryBody(entry.after, DiffMark.ADD);
  if (entry.mark === DiffMark.DEL && entry.before) return renderStaticEntryBody(entry.before, DiffMark.DEL);
  if (entry.mark === DiffMark.SAME && (entry.after ?? entry.before)) {
    return renderStaticEntryBody((entry.after ?? entry.before) as DiffRow, DiffMark.SAME);
  }
  if (entry.mark === DiffMark.MOVE && (entry.after ?? entry.before)) {
    return renderStaticEntryBody((entry.after ?? entry.before) as DiffRow, DiffMark.MOVE);
  }
  return null;
}

function summarizeSameBlockTypes(entries: DiffEntryRow[]): string {
  const labels = Array.from(
    new Set(
      entries.map((entry) => {
        const block = (entry.after ?? entry.before) as DiffRow;
        if (isTimelineNode(block)) return 'Mốc';
        const type = String(block.type ?? '');
        return getBlockLabel(type, type);
      }),
    ),
  ).filter(Boolean);
  if (labels.length === 0) return '';
  return labels.length > 3 ? `${labels.slice(0, 3).join(', ')}…` : labels.join(', ');
}

function DiffBlockEntryCard({ entry }: { entry: DiffEntryRow }) {
  const target = (entry.after ?? entry.before) as DiffRow;
  const canPreviewVisual = isVisualLessonBlock(target);
  const isVisualBlock = isVisualFirstBlock(target);
  const [showVisual, setShowVisual] = useState(false);

  if (isVisualBlock) {
    return (
      <Marked mark={entry.mark as DiffMark} title={entryTitle(target)}>
        <RevisionBlockVisualCompare before={entry.before} after={entry.after} />
      </Marked>
    );
  }

  const body = resolveDiffEntryBody(entry);
  const headerAction = canPreviewVisual ? (
    <button type="button" onClick={() => setShowVisual((prev) => !prev)} className={DIFF_TOGGLE_BTN_CLS}>
      {showVisual ? <EyeOff size={12} /> : <Eye size={12} />}
      <span>{showVisual ? 'Ẩn xem trực quan' : 'Xem trực quan (A → B)'}</span>
    </button>
  ) : null;

  return (
    <Marked mark={entry.mark as DiffMark} title={entryTitle(target)} headerAction={headerAction}>
      {body}
      {showVisual && canPreviewVisual && <RevisionBlockVisualCompare before={entry.before} after={entry.after} />}
    </Marked>
  );
}

function BlocksDiff({
  before,
  after,
  expandUnchanged = false,
}: {
  before: unknown;
  after: unknown;
  expandUnchanged?: boolean;
}) {
  const oldBlocks = toBlocks(before);
  const newBlocks = toBlocks(after);
  const rows = matchBlocks1To1(oldBlocks, newBlocks, (r, i) => String(r.id ?? `#${i}`));
  const groups = groupDiffEntries(rows);
  const isTimelineList = oldBlocks.some(isTimelineNode) || newBlocks.some(isTimelineNode);
  const hasOldContent = oldBlocks.some((b) => entryText(b).trim() !== '');
  const hasNewContent = newBlocks.some((b) => entryText(b).trim() !== '');
  const wiped = hasOldContent && !hasNewContent;
  const formatOnly = Array.isArray(before) !== Array.isArray(after) && !wiped;
  const wipedMessage = isTimelineList
    ? '⚠ Bản sửa này xóa toàn bộ các mốc trong dòng thời gian.'
    : '⚠ Bản sửa này làm trống toàn bộ nội dung bài học.';
  return (
    <div className="space-y-2">
      {wiped && <p className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-800">{wipedMessage}</p>}
      {formatOnly && <p className="text-xs text-slate-500">Nội dung chuyển giữa dạng văn bản HTML và dạng khối — đối chiếu kỹ phần chữ bên dưới.</p>}
      {!rows.length && <p className="text-xs text-slate-500">Không có khối nội dung nào.</p>}
      {groups.map((group) =>
        group.kind === DiffRenderGroupKind.SAME_GROUP ? (
          <UnchangedBlocksDivider
            key={`${group.key}-${String(expandUnchanged)}`}
            count={group.entries.length}
            typeSummary={summarizeSameBlockTypes(group.entries)}
            defaultExpanded={expandUnchanged}
          >
            {group.entries.map((entry) => <DiffBlockEntryCard key={entry.key + entry.mark} entry={entry} />)}
          </UnchangedBlocksDivider>
        ) : (
          <DiffBlockEntryCard key={group.entry.key + group.entry.mark} entry={group.entry} />
        ),
      )}
    </div>
  );
}

/* ---------- Metadata ---------- */

const showValue = (v: unknown) =>
  isDiffEmpty(v) ? '(trống)' : Array.isArray(v) ? v.map(String).join(', ') : typeof v === 'object' ? JSON.stringify(v) : String(v);

function ObjectDiff({ before, after, labels }: { before: unknown; after: unknown; labels: RevisionLabels }) {
  const b = flattenObjectForDiff(before);
  const a = flattenObjectForDiff(after);
  const keys = getChangedObjectKeys(before, after);
  if (keys.length === 0) return null;
  return (
    <div className="space-y-2">
      {keys.map((k) => {
        const last = k.split('.').pop() ?? k;
        const label = labels[`field:${last}`] ?? k;
        const long = String(b[k] ?? '').length > 80 || String(a[k] ?? '').length > 80;
        return (
          <div key={k} className="rounded-lg border border-slate-200 bg-white p-2.5">
            <div className="mb-1 text-[11px] font-semibold text-slate-500">{label}</div>
            {long && typeof (a[k] ?? b[k]) === 'string' ? (
              <TextDiff before={String(b[k] ?? '')} after={String(a[k] ?? '')} />
            ) : (
              <Swap before={showValue(b[k])} after={showValue(a[k])} />
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ---------- Chiến lược hiển thị khác biệt (Strategy Pattern - Tuân thủ OCP) ---------- */

interface DiffStrategyContext {
  change: RevisionChange;
  name: (v: unknown) => string;
  labels: RevisionLabels;
  expandUnchanged: boolean;
}

const DIFF_RENDER_STRATEGIES: Record<RevisionFieldKind, (ctx: DiffStrategyContext) => ReactNode> = {
  [RevisionFieldKind.LONGTEXT]: ({ change }) => <TextDiff before={stripDiffHtml(String(change.before ?? ''))} after={stripDiffHtml(String(change.after ?? ''))} />,
  [RevisionFieldKind.LIST]: ({ change }) => <ChipsDiff before={change.before} after={change.after} name={(v) => String(v)} />,
  [RevisionFieldKind.REFS]: ({ change, name }) => <ChipsDiff before={change.before} after={change.after} name={name} />,
  [RevisionFieldKind.REF]: ({ change, name }) => <Swap before={name(change.before)} after={name(change.after)} />,
  [RevisionFieldKind.BOOL]: ({ change }) => <Swap before={change.before ? 'Có' : 'Không'} after={change.after ? 'Có' : 'Không'} />,
  [RevisionFieldKind.IMAGE]: ({ change }) => (
    <div className="flex flex-wrap items-center gap-3">
      {isDiffEmpty(change.before) ? <span className="text-xs text-slate-400">(chưa có ảnh)</span> : <Thumb src={String(change.before)} />}
      <span className="text-slate-400">→</span>
      {isDiffEmpty(change.after) ? <span className="text-xs text-slate-400">(bỏ ảnh)</span> : <Thumb src={String(change.after)} />}
    </div>
  ),
  [RevisionFieldKind.BLOCKS]: ({ change, expandUnchanged }) => (
    <BlocksDiff before={change.before} after={change.after} expandUnchanged={expandUnchanged} />
  ),
  [RevisionFieldKind.OBJECT]: ({ change, labels }) => <ObjectDiff before={change.before} after={change.after} labels={labels} />,
  [RevisionFieldKind.TEXT]: ({ change }) => <Swap before={isDiffEmpty(change.before) ? '(trống)' : String(change.before)} after={isDiffEmpty(change.after) ? '(trống)' : String(change.after)} />,
};

const defaultDiffStrategy = ({ change }: DiffStrategyContext): ReactNode => (
  <Swap before={isDiffEmpty(change.before) ? '(trống)' : String(change.before)} after={isDiffEmpty(change.after) ? '(trống)' : String(change.after)} />
);

/* ---------- Thành phần chính ---------- */

const WIDE_META_KINDS: ReadonlySet<RevisionFieldKind> = new Set([
  RevisionFieldKind.LONGTEXT,
  RevisionFieldKind.OBJECT,
  RevisionFieldKind.IMAGE,
]);

export interface RevisionDiffProps {
  changes: RevisionChange[];
  labels?: RevisionLabels;
  contentType?: RevisionContentType;
  currentPayload?: Record<string, unknown>;
  proposedPayload?: Record<string, unknown>;
  beforeLabel?: string;
  afterLabel?: string;
  headerTitle?: string;
  statusBadge?: { text: string; cls: string } | null;
}

function buildUnifiedChangeList(
  changes: RevisionChange[],
  contentType: RevisionContentType | undefined,
  currentPayload: Record<string, unknown> | undefined,
  proposedPayload: Record<string, unknown> | undefined,
  onlyChanges: boolean,
): RevisionChange[] {
  if (onlyChanges || !contentType || !currentPayload || !proposedPayload) {
    return changes;
  }
  const byKey = new Map(changes.map((c) => [c.key, c]));
  return REVISION_FIELD_META[contentType].map(
    (meta) =>
      byKey.get(meta.key) ?? {
        key: meta.key,
        label: meta.label,
        kind: meta.kind,
        ref: meta.ref,
        before: currentPayload[meta.key] ?? null,
        after: proposedPayload[meta.key] ?? null,
      },
  );
}

function DiffToolbar({
  headerTitle,
  statusBadge,
  layoutMode,
  onLayoutChange,
  onlyChanges,
  onOnlyChangesToggle,
  showFullOption = false,
}: {
  headerTitle?: string;
  statusBadge?: { text: string; cls: string } | null;
  layoutMode: RevisionDiffLayoutMode;
  onLayoutChange: (mode: RevisionDiffLayoutMode) => void;
  onlyChanges: boolean;
  onOnlyChangesToggle: (next: boolean) => void;
  showFullOption?: boolean;
}) {
  const layoutOptions: ReadonlyArray<readonly [RevisionDiffLayoutMode, string]> = showFullOption
    ? [
        [RevisionDiffLayoutMode.SPLIT, 'Song song'],
        [RevisionDiffLayoutMode.UNIFIED, 'Hợp nhất'],
        [RevisionDiffLayoutMode.FULL, 'Toàn bộ'],
      ]
    : [
        [RevisionDiffLayoutMode.SPLIT, 'Song song'],
        [RevisionDiffLayoutMode.UNIFIED, 'Hợp nhất'],
      ];

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5">
      <div className="flex flex-wrap items-center gap-2">
        {headerTitle && (
          <span className="text-xs font-bold text-slate-800">{headerTitle}</span>
        )}
        {statusBadge && (
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${statusBadge.cls}`}>
            {statusBadge.text}
          </span>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <div
          role="group"
          aria-label="Kiểu hiển thị so sánh"
          className="inline-flex items-center gap-0.5 rounded-lg border border-slate-200 bg-white p-0.5"
        >
          {layoutOptions.map(([mode, label]) => {
            const active = layoutMode === mode;
            return (
              <button
                key={mode}
                type="button"
                data-testid={`diff-layout-${mode}`}
                aria-pressed={active}
                onClick={() => onLayoutChange(mode)}
                className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  active
                    ? 'bg-[#7A1F24] text-white shadow-2xs'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
        {layoutMode !== RevisionDiffLayoutMode.FULL && (
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-700 select-none">
            <input
              type="checkbox"
              data-testid="diff-only-changes-checkbox"
              checked={onlyChanges}
              onChange={(e) => onOnlyChangesToggle(e.target.checked)}
              className="size-3.5 rounded border-slate-300 accent-[#7A1F24]"
            />
            <span>Chỉ hiển thị nội dung thay đổi</span>
          </label>
        )}
      </div>
    </div>
  );
}

/** Chỉ các trường thay đổi thực sự; hỗ trợ Song song (mặc định khi có đủ 2 payload), Hợp nhất và Toàn bộ. */
export function RevisionDiff({
  changes,
  labels = {},
  contentType,
  currentPayload,
  proposedPayload,
  beforeLabel = 'Bản hiện hành',
  afterLabel = 'Bản chỉnh sửa',
  headerTitle,
  statusBadge,
}: RevisionDiffProps) {
  const canSplit = Boolean(currentPayload && proposedPayload);
  const canFull = Boolean(canSplit && contentType);
  const [layoutMode, setLayoutMode] = useState<RevisionDiffLayoutMode>(
    RevisionDiffLayoutMode.SPLIT,
  );
  const [onlyChanges, setOnlyChanges] = useState(true);
  const effectiveLayout = !canSplit
    ? RevisionDiffLayoutMode.UNIFIED
    : layoutMode === RevisionDiffLayoutMode.FULL && !canFull
      ? RevisionDiffLayoutMode.SPLIT
      : layoutMode;

  const toolbar = canSplit ? (
    <DiffToolbar
      headerTitle={headerTitle}
      statusBadge={statusBadge}
      layoutMode={effectiveLayout}
      onLayoutChange={setLayoutMode}
      onlyChanges={onlyChanges}
      onOnlyChangesToggle={setOnlyChanges}
      showFullOption={Boolean(contentType)}
    />
  ) : null;

  if (
    effectiveLayout === RevisionDiffLayoutMode.FULL &&
    contentType &&
    currentPayload &&
    proposedPayload
  ) {
    return (
      <div className="space-y-4">
        {toolbar}
        <RevisionFullCompareView
          contentType={contentType}
          currentPayload={currentPayload}
          proposedPayload={proposedPayload}
          beforeLabel={beforeLabel}
          afterLabel={afterLabel}
          labels={labels}
        />
      </div>
    );
  }

  if (effectiveLayout === RevisionDiffLayoutMode.SPLIT && currentPayload && proposedPayload) {
    return (
      <div className="space-y-4">
        {toolbar}
        <RevisionSideBySideView
          contentType={contentType}
          changes={changes}
          currentPayload={currentPayload}
          proposedPayload={proposedPayload}
          beforeLabel={beforeLabel}
          afterLabel={afterLabel}
          onlyChanges={onlyChanges}
          labels={labels}
        />
      </div>
    );
  }

  const name = (v: unknown) => (isDiffEmpty(v) ? '(trống)' : labels[String(v)] ?? String(v));
  const unifiedList = buildUnifiedChangeList(
    changes,
    contentType,
    currentPayload,
    proposedPayload,
    onlyChanges,
  );
  const visibleChanges = unifiedList.filter(
    (c) =>
      c.kind !== RevisionFieldKind.OBJECT ||
      (!onlyChanges && !isDiffEmpty(c.before)) ||
      getChangedObjectKeys(c.before, c.after).length > 0,
  );

  const hasMapFieldChange = visibleChanges.some((c) => TIMELINE_MAP_FIELD_KEYS.has(c.key));
  const showTimelineMapInUnified = contentType === TIMELINE_CONTENT_TYPE && hasMapFieldChange;
  const mapBeforePayload: Record<string, unknown> =
    currentPayload ??
    Object.fromEntries(
      visibleChanges.filter((c) => TIMELINE_MAP_FIELD_KEYS.has(c.key)).map((c) => [c.key, c.before]),
    );
  const mapAfterPayload: Record<string, unknown> =
    proposedPayload ??
    Object.fromEntries(
      visibleChanges.filter((c) => TIMELINE_MAP_FIELD_KEYS.has(c.key)).map((c) => [c.key, c.after]),
    );

  const renderCard = (c: RevisionChange, extraClass = '') => {
    const strategy = DIFF_RENDER_STRATEGIES[c.kind as RevisionFieldKind] ?? defaultDiffStrategy;
    const body = strategy({ change: c, name, labels, expandUnchanged: !onlyChanges });
    if (!body) return null;
    return (
      <section key={c.key} className={`rounded-xl border border-slate-200 bg-slate-50/40 p-3 ${extraClass}`.trim()}>
        <div className="mb-2 text-xs font-bold text-slate-700">{c.label}</div>
        {body}
      </section>
    );
  };

  const metaChanges = visibleChanges.filter((c) => c.kind !== RevisionFieldKind.BLOCKS);
  const contentChanges = visibleChanges.filter(
    (c) => c.kind === RevisionFieldKind.BLOCKS && !TIMELINE_MAP_FIELD_KEYS.has(c.key),
  );

  if (metaChanges.length === 0 && contentChanges.length === 0 && !showTimelineMapInUnified) {
    return (
      <div className="space-y-4">
        {toolbar}
        <p className="rounded-lg bg-slate-50 px-3 py-4 text-center text-sm text-slate-500">
          Không có khác biệt nào so với bản đang xuất bản.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {toolbar}
      <p className="text-xs text-slate-500">
        <span className="rounded-sm bg-rose-100 px-1 text-rose-800 line-through">bị bỏ</span>{' '}
        <span className="rounded-sm bg-emerald-100 px-1 text-emerald-900">được thêm</span>
      </p>

      {metaChanges.length > 0 && (
        <section className="space-y-2.5">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Thông tin</h3>
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {metaChanges.map((c) =>
              renderCard(c, WIDE_META_KINDS.has(c.kind as RevisionFieldKind) ? 'md:col-span-2' : ''),
            )}
          </div>
        </section>
      )}

      {(contentChanges.length > 0 || showTimelineMapInUnified) && (
        <section className="space-y-2.5">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Nội dung</h3>
          <div className="space-y-3">
            {contentChanges.map((c) => renderCard(c))}
            {showTimelineMapInUnified && (
              <section className="rounded-xl border border-slate-200 bg-slate-50/40 p-3">
                <div className="mb-2 text-xs font-bold text-slate-700">
                  Bản đồ &amp; Lãnh thổ đi kèm
                </div>
                <RevisionTimelineMapDiff
                  beforePayload={mapBeforePayload}
                  afterPayload={mapAfterPayload}
                  beforeLabel={beforeLabel}
                  afterLabel={afterLabel}
                  onlyChanges={onlyChanges}
                  labels={labels}
                />
              </section>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

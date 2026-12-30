'use client';

import { useState, type ReactNode } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import type { RevisionChange, RevisionLabels } from '@/services/entities/content-revision.service';
import { RevisionFieldKind } from '@/constants/enums';
import { getBlockLabel } from '@/constants/block-labels';
import { LessonBlockType } from '@/features/lessons/types/editor.types';
import {
  LineDiffKind, blockText, computeStructuredLineDiff, countTimelineArticles, entryText,
  flattenObjectForDiff, getBlockHeadline, getChangedObjectKeys, getStructuredBlockLines,
  isDiffEmpty, isTimelineNode, stableStringify, stripDiffHtml, timelineNodeTitle, type DiffRow,
} from './revision-block-diff.util';
import { RevisionBlockVisualCompare } from './RevisionBlockVisualCompare';
import {
  ChipsDiff, DiffMark, Marked, StructuredLinesDiff, Swap, TextDiff, Thumb, UnchangedBlocksDivider,
} from './RevisionDiffPrimitives';

interface DiffEntryRow {
  mark: DiffMark;
  before?: DiffRow;
  after?: DiffRow;
  key: string;
}

function matchBlocks1To1(
  before: DiffRow[],
  after: DiffRow[],
  keyOf: (r: DiffRow, i: number) => string,
): DiffEntryRow[] {
  const oldMap = new Map(before.map((r, i) => [keyOf(r, i), { row: r, index: i }]));
  const newKeys = new Set(after.map((r, i) => keyOf(r, i)));
  const keptOld = before.map((r, i) => keyOf(r, i)).filter((k) => newKeys.has(k));
  const keptNew = after.map((r, i) => keyOf(r, i)).filter((k) => oldMap.has(k));

  const pendingBefore: DiffEntryRow[] = [];
  const deletedAfter = new Map<string, DiffEntryRow[]>();
  let anchorKey: string | null = null;
  before.forEach((row, i) => {
    const key = keyOf(row, i);
    if (newKeys.has(key)) {
      anchorKey = key;
    } else {
      const delEntry: DiffEntryRow = { mark: DiffMark.DEL, before: row, key };
      if (anchorKey === null) pendingBefore.push(delEntry);
      else {
        const list = deletedAfter.get(anchorKey) ?? [];
        list.push(delEntry);
        deletedAfter.set(anchorKey, list);
      }
    }
  });

  const out: DiffEntryRow[] = [...pendingBefore];
  after.forEach((row, i) => {
    const key = keyOf(row, i);
    const old = oldMap.get(key);
    if (!old) out.push({ mark: DiffMark.ADD, after: row, key });
    else if (stableStringify(old.row) !== stableStringify(row)) out.push({ mark: DiffMark.EDIT, before: old.row, after: row, key });
    else if (keptOld.indexOf(key) !== keptNew.indexOf(key)) out.push({ mark: DiffMark.MOVE, before: old.row, after: row, key });
    else out.push({ mark: DiffMark.SAME, before: old.row, after: row, key });
    const trailingDeletes = deletedAfter.get(key);
    if (trailingDeletes) out.push(...trailingDeletes);
  });
  return out;
}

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
      <Marked mark={entry.mark} title={entryTitle(target)}>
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
    <Marked mark={entry.mark} title={entryTitle(target)} headerAction={headerAction}>
      {body}
      {showVisual && canPreviewVisual && <RevisionBlockVisualCompare before={entry.before} after={entry.after} />}
    </Marked>
  );
}

function BlocksDiff({ before, after }: { before: unknown; after: unknown }) {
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
          <UnchangedBlocksDivider key={group.key} count={group.entries.length} typeSummary={summarizeSameBlockTypes(group.entries)}>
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
  [RevisionFieldKind.BLOCKS]: ({ change }) => <BlocksDiff before={change.before} after={change.after} />,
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

/** Chỉ các trường thay đổi thực sự; chia 2 khu Thông tin + Nội dung, ẩn hộp OBJECT rỗng. */
export function RevisionDiff({ changes, labels = {} }: { changes: RevisionChange[]; labels?: RevisionLabels }) {
  const name = (v: unknown) => (isDiffEmpty(v) ? '(trống)' : labels[String(v)] ?? String(v));
  const visibleChanges = changes.filter((c) => c.kind !== RevisionFieldKind.OBJECT || getChangedObjectKeys(c.before, c.after).length > 0);

  if (visibleChanges.length === 0) {
    return (
      <p className="rounded-lg bg-slate-50 px-3 py-4 text-center text-sm text-slate-500">
        Không có khác biệt nào so với bản đang xuất bản.
      </p>
    );
  }

  const renderCard = (c: RevisionChange, extraClass = '') => {
    const strategy = DIFF_RENDER_STRATEGIES[c.kind as RevisionFieldKind] ?? defaultDiffStrategy;
    const body = strategy({ change: c, name, labels });
    if (!body) return null;
    return (
      <section key={c.key} className={`rounded-xl border border-slate-200 bg-slate-50/40 p-3 ${extraClass}`.trim()}>
        <div className="mb-2 text-xs font-bold text-slate-700">{c.label}</div>
        {body}
      </section>
    );
  };

  const metaChanges = visibleChanges.filter((c) => c.kind !== RevisionFieldKind.BLOCKS);
  const contentChanges = visibleChanges.filter((c) => c.kind === RevisionFieldKind.BLOCKS);

  return (
    <div className="space-y-4">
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

      {contentChanges.length > 0 && (
        <section className="space-y-2.5">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Nội dung</h3>
          <div className="space-y-3">{contentChanges.map((c) => renderCard(c))}</div>
        </section>
      )}
    </div>
  );
}

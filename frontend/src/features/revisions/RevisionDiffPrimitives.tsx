'use client';

import { useState, type ReactNode } from 'react';
import { LineDiffKind, type LineDiffItem } from './revision-block-diff.util';

export enum DiffTone {
  OLD = 'old',
  NEW = 'new',
}

export enum DiffSideLabel {
  OLD = 'Bản cũ (A)',
  NEW = 'Bản mới (B)',
}

export enum DiffMark {
  ADD = 'add',
  DEL = 'del',
  EDIT = 'edit',
  MOVE = 'move',
  SAME = 'same',
}

const WORD_DIFF_SIMILARITY_THRESHOLD = 0.4;

type Part = { text: string; op: LineDiffKind };

function wordDiff(before: string, after: string): Part[] | null {
  const a = before.split(/(\s+)/);
  const b = after.split(/(\s+)/);
  if (a.length * b.length > 4_000_000) return null;
  const dp: number[][] = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const parts: Part[] = [];
  const push = (text: string, op: LineDiffKind) => {
    const last = parts[parts.length - 1];
    if (last && last.op === op) last.text += text;
    else parts.push({ text, op });
  };
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      push(a[i], LineDiffKind.SAME);
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      push(a[i], LineDiffKind.DEL);
      i += 1;
    } else {
      push(b[j], LineDiffKind.ADD);
      j += 1;
    }
  }
  while (i < a.length) push(a[i++], LineDiffKind.DEL);
  while (j < b.length) push(b[j++], LineDiffKind.ADD);
  return parts;
}

function computeSimilarityRatio(parts: readonly Part[], before: string, after: string): number {
  const sameLen = parts
    .filter((p) => p.op === LineDiffKind.SAME)
    .reduce((acc, p) => acc + p.text.length, 0);
  return (sameLen * 2) / Math.max(1, before.trim().length + after.trim().length);
}

const PART_CLASS: Record<LineDiffKind, string> = {
  [LineDiffKind.SAME]: '',
  [LineDiffKind.ADD]: 'bg-emerald-100 text-emerald-900 rounded-sm',
  [LineDiffKind.DEL]: 'bg-rose-100 text-rose-800 line-through rounded-sm',
};

const LINE_DIFF_CLASS: Record<LineDiffKind, string> = {
  [LineDiffKind.SAME]: 'text-slate-600 bg-white',
  [LineDiffKind.ADD]: 'bg-emerald-50/80 text-emerald-900 font-medium border-l-2 border-emerald-500',
  [LineDiffKind.DEL]: 'bg-rose-50/80 text-rose-800 line-through border-l-2 border-rose-400',
};

const LINE_DIFF_PREFIX: Record<LineDiffKind, string> = {
  [LineDiffKind.SAME]: ' ',
  [LineDiffKind.ADD]: '+',
  [LineDiffKind.DEL]: '−',
};

const MARK_STYLE: Record<DiffMark, { cls: string; text: string }> = {
  [DiffMark.ADD]: { cls: 'border-emerald-200 bg-emerald-50/60', text: 'Thêm' },
  [DiffMark.DEL]: { cls: 'border-rose-200 bg-rose-50/60 opacity-90', text: 'Bỏ' },
  [DiffMark.EDIT]: { cls: 'border-amber-200 bg-amber-50/60', text: 'Sửa' },
  [DiffMark.MOVE]: { cls: 'border-sky-200 bg-sky-50/60', text: 'Đổi vị trí' },
  [DiffMark.SAME]: { cls: 'border-slate-200 bg-slate-50/70', text: 'Giữ nguyên' },
};

enum DiffBreakpoint {
  MD = 'md',
  LG = 'lg',
}

const ARROW_RESPONSIVE_CLASS: Record<DiffBreakpoint, string> = {
  [DiffBreakpoint.MD]: 'hidden md:flex',
  [DiffBreakpoint.LG]: 'hidden lg:flex',
};

function SideArrowBadge({ visibleAt }: { visibleAt: DiffBreakpoint }) {
  return (
    <div
      className={`${ARROW_RESPONSIVE_CLASS[visibleAt]} items-center justify-center self-center`}
      aria-hidden="true"
    >
      <span className="grid size-6 place-items-center rounded-full border border-slate-200 bg-slate-50 text-xs font-bold text-slate-500">
        →
      </span>
    </div>
  );
}

function Box({
  tone,
  label,
  children,
}: {
  tone: DiffTone;
  label?: string;
  children: ReactNode;
}) {
  const isOld = tone === DiffTone.OLD;
  const heading = label ?? (isOld ? DiffSideLabel.OLD : DiffSideLabel.NEW);
  return (
    <div
      className={`h-full max-h-72 overflow-auto whitespace-pre-wrap break-words rounded-lg border p-2.5 text-sm leading-relaxed ${
        isOld
          ? 'border-rose-200 bg-rose-50/60 text-slate-700'
          : 'border-emerald-200 bg-emerald-50/60 text-slate-900'
      }`}
    >
      <div
        className={`mb-1 text-[10px] font-bold uppercase tracking-wide ${
          isOld ? 'text-rose-700' : 'text-emerald-700'
        }`}
      >
        {heading}
      </div>
      {children}
    </div>
  );
}

export function TextDiff({ before, after }: { before: string; after: string }) {
  const parts = wordDiff(before, after);
  const ratio = parts ? computeSimilarityRatio(parts, before, after) : 0;

  if (!parts || ratio < WORD_DIFF_SIMILARITY_THRESHOLD) {
    return (
      <div
        data-testid="text-diff-side-by-side"
        className="grid grid-cols-1 items-stretch gap-2 md:grid-cols-[1fr_auto_1fr]"
      >
        <Box tone={DiffTone.OLD} label={DiffSideLabel.OLD}>
          {before || '(trống)'}
        </Box>
        <SideArrowBadge visibleAt={DiffBreakpoint.MD} />
        <Box tone={DiffTone.NEW} label={DiffSideLabel.NEW}>
          {after || '(trống)'}
        </Box>
      </div>
    );
  }
  return (
    <p className="whitespace-pre-wrap break-words rounded-lg border border-slate-200 bg-white p-2.5 text-sm leading-relaxed text-slate-800">
      {parts.map((p, i) => (
        <span key={i} className={PART_CLASS[p.op]}>
          {p.text}
        </span>
      ))}
    </p>
  );
}

function StructuredDiffColumn({
  tone,
  lines,
  emptyLabel,
}: {
  tone: DiffTone;
  lines: readonly LineDiffItem[];
  emptyLabel: string;
}) {
  const isOld = tone === DiffTone.OLD;
  const headerLabel = isOld ? DiffSideLabel.OLD : DiffSideLabel.NEW;
  return (
    <div
      className={`flex min-w-0 flex-col overflow-hidden rounded-lg border bg-white ${
        isOld ? 'border-rose-200' : 'border-emerald-200'
      }`}
    >
      <div
        className={`border-b px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wide ${
          isOld
            ? 'border-rose-200 bg-rose-50/90 text-rose-800'
            : 'border-emerald-200 bg-emerald-50/90 text-emerald-800'
        }`}
      >
        {headerLabel}
      </div>
      <div className="flex-1 p-2 text-xs leading-relaxed">
        {lines.length === 0 ? (
          <p className="px-1.5 py-2 italic text-slate-400">{emptyLabel}</p>
        ) : (
          <ul className="space-y-1">
            {lines.map((item, idx) => (
              <li
                key={`${idx}-${item.kind}`}
                className={`flex items-start gap-2 rounded px-2 py-1 break-words ${LINE_DIFF_CLASS[item.kind]}`}
              >
                <span className="shrink-0 select-none font-mono font-bold" aria-hidden="true">
                  {LINE_DIFF_PREFIX[item.kind]}
                </span>
                <span className="min-w-0 flex-1 whitespace-pre-wrap">{item.text}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function StructuredLinesDiff({ items }: { items: readonly LineDiffItem[] }) {
  const [showUnchanged, setShowUnchanged] = useState(false);
  const oldLines = items.filter((item) => item.kind === LineDiffKind.DEL);
  const newLines = items.filter((item) => item.kind === LineDiffKind.ADD);
  const sameLines = items.filter((item) => item.kind === LineDiffKind.SAME);

  return (
    <div className="space-y-2">
      <div
        data-testid="structured-diff-side-by-side"
        className="grid grid-cols-1 items-stretch gap-2.5 lg:grid-cols-[1fr_auto_1fr]"
      >
        <StructuredDiffColumn
          tone={DiffTone.OLD}
          lines={oldLines}
          emptyLabel="(Không có ở bản cũ)"
        />
        <SideArrowBadge visibleAt={DiffBreakpoint.LG} />
        <StructuredDiffColumn
          tone={DiffTone.NEW}
          lines={newLines}
          emptyLabel="(Đã xóa ở bản mới)"
        />
      </div>

      {sameLines.length > 0 && (
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => setShowUnchanged((prev) => !prev)}
            className="cursor-pointer rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
          >
            {showUnchanged
              ? 'Ẩn thuộc tính giữ nguyên'
              : `Hiện thêm ${sameLines.length} thuộc tính giữ nguyên`}
          </button>
          {showUnchanged && (
            <ul className="space-y-1 rounded-lg border border-slate-200 bg-white p-2 text-xs leading-relaxed">
              {sameLines.map((item, idx) => (
                <li
                  key={`same-${idx}`}
                  className={`flex items-start gap-2 rounded px-2 py-1 break-words ${LINE_DIFF_CLASS[item.kind]}`}
                >
                  <span className="shrink-0 select-none font-mono font-bold" aria-hidden="true">
                    {LINE_DIFF_PREFIX[item.kind]}
                  </span>
                  <span className="min-w-0 flex-1 whitespace-pre-wrap">{item.text}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

export function Swap({ before, after }: { before: ReactNode; after: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="rounded bg-rose-50 px-2 py-0.5 text-rose-800 line-through">{before}</span>
      <span className="text-slate-400">→</span>
      <span className="rounded bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-900">{after}</span>
    </div>
  );
}

export function Marked({
  mark,
  title,
  headerAction,
  children,
}: {
  mark: DiffMark;
  title: ReactNode;
  headerAction?: ReactNode;
  children?: ReactNode;
}) {
  const style = MARK_STYLE[mark];
  return (
    <div className={`rounded-lg border p-2.5 ${style.cls}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="shrink-0 rounded bg-white/80 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-600">
            {style.text}
          </span>
          <span className={`font-semibold text-slate-800 ${mark === DiffMark.DEL ? 'line-through' : ''}`}>
            {title}
          </span>
        </div>
        {headerAction && <div className="shrink-0">{headerAction}</div>}
      </div>
      {children && <div className="mt-2">{children}</div>}
    </div>
  );
}

export function UnchangedBlocksDivider({
  count,
  typeSummary,
  defaultExpanded = false,
  children,
}: {
  count: number;
  typeSummary: string;
  defaultExpanded?: boolean;
  children: ReactNode;
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const label = `${count} khối giữ nguyên${typeSummary ? ` (${typeSummary})` : ''}`;

  return (
    <div data-testid="unchanged-blocks-group" className="space-y-2">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full cursor-pointer items-center gap-2.5 py-1 text-[11px] font-medium text-slate-500 transition hover:text-slate-800"
      >
        <span className="h-px flex-1 bg-slate-200" aria-hidden="true" />
        <span className="shrink-0 whitespace-nowrap">
          — {label} ·{' '}
          <span className="font-semibold text-slate-700 underline-offset-2 hover:underline">
            {expanded ? 'Ẩn' : 'Xem'}
          </span>{' '}
          —
        </span>
        <span className="h-px flex-1 bg-slate-200" aria-hidden="true" />
      </button>
      {expanded && <div className="space-y-2 border-l-2 border-slate-200 pl-2">{children}</div>}
    </div>
  );
}

export function Thumb({ src }: { src: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" className="h-20 w-28 rounded-md border border-slate-200 object-cover" />;
}

export function ChipsDiff({ before, after, name }: { before: unknown; after: unknown; name: (v: unknown) => string }) {
  const b = (Array.isArray(before) ? before : []).map(String);
  const a = (Array.isArray(after) ? after : []).map(String);
  return (
    <div className="flex flex-wrap gap-1.5">
      {b.filter((v) => !a.includes(v)).map((v) => (
        <span key={`d-${v}`} className="rounded bg-rose-100 px-1.5 py-0.5 text-xs text-rose-800 line-through">
          {name(v)}
        </span>
      ))}
      {a.map((v, i) => (
        <span
          key={`a-${v}`}
          className={`rounded px-1.5 py-0.5 text-xs ${b.includes(v) ? 'bg-slate-100 text-slate-600' : 'bg-emerald-100 text-emerald-900'}`}
        >
          {i === 0 && a.length > 1 ? '★ ' : ''}
          {name(v)}
        </span>
      ))}
      {!a.length && !b.length && <span className="text-xs text-slate-400">(trống)</span>}
    </div>
  );
}

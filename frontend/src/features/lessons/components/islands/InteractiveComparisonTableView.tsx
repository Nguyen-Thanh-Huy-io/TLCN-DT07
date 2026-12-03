'use client';

import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Filter,
  RotateCcw,
  Sparkles,
  Table2,
} from 'lucide-react';
import {
  ComparisonRowEmphasis,
  ComparisonTableStudyMode,
  type ComparisonTableBlockData,
} from '../../types/block-builder.types';
import {
  ComparisonColumnSide,
  ComparisonFilterMode,
  buildAllComparisonCellKeys,
  buildComparisonCellKey,
  clearRevealedComparisonCells,
  computeSelfCheckStats,
  countComparisonEmphasis,
  filterComparisonRows,
  readRevealedComparisonCells,
  saveRevealedComparisonCells,
} from '../../utils/comparison-table.strategy';

interface InteractiveComparisonTableViewProps {
  block: ComparisonTableBlockData;
  sessionScopeKey: string;
}

const EMPHASIS_BADGE_MAP: Record<
  ComparisonRowEmphasis,
  { label: string; className: string; rowClassName: string }
> = {
  [ComparisonRowEmphasis.NEUTRAL]: {
    label: '',
    className: '',
    rowClassName: '',
  },
  [ComparisonRowEmphasis.DIFFERENCE]: {
    label: 'Khác biệt cốt lõi',
    className: 'bg-amber-100 text-amber-900 border border-amber-300',
    rowClassName: 'bg-amber-50/45',
  },
  [ComparisonRowEmphasis.SIMILARITY]: {
    label: 'Điểm tương đồng',
    className: 'bg-emerald-100 text-emerald-900 border border-emerald-300',
    rowClassName: 'bg-emerald-50/35',
  },
};

export function InteractiveComparisonTableView({
  block,
  sessionScopeKey,
}: InteractiveComparisonTableViewProps) {
  const rows = useMemo(() => block.rows || [], [block.rows]);
  const selfCheckEnabled =
    Boolean(block.enableSelfCheck) ||
    block.defaultStudyMode === ComparisonTableStudyMode.SELF_CHECK;

  const [studyMode, setStudyMode] = useState<ComparisonTableStudyMode>(() =>
    selfCheckEnabled && block.defaultStudyMode === ComparisonTableStudyMode.SELF_CHECK
      ? ComparisonTableStudyMode.SELF_CHECK
      : ComparisonTableStudyMode.STANDARD,
  );
  const [filterMode, setFilterMode] = useState<ComparisonFilterMode>(ComparisonFilterMode.ALL);
  const [revealedKeys, setRevealedKeys] = useState<Set<string>>(() =>
    readRevealedComparisonCells(sessionScopeKey, block.id),
  );

  const counts = useMemo(() => countComparisonEmphasis(rows), [rows]);
  const showFilterBar =
    Boolean(block.highlightDifferences) || counts.differences > 0 || counts.similarities > 0;
  const filteredRows = useMemo(
    () => filterComparisonRows(rows, filterMode),
    [rows, filterMode],
  );
  const stats = useMemo(
    () => computeSelfCheckStats(rows.length, revealedKeys),
    [rows.length, revealedKeys],
  );

  const isSelfCheck = selfCheckEnabled && studyMode === ComparisonTableStudyMode.SELF_CHECK;

  const toggleCell = (rowIndex: number, side: ComparisonColumnSide) => {
    const key = buildComparisonCellKey(rowIndex, side);
    setRevealedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      saveRevealedComparisonCells(sessionScopeKey, block.id, next);
      return next;
    });
  };

  const revealAll = () => {
    const next = new Set(buildAllComparisonCellKeys(rows.length));
    setRevealedKeys(next);
    saveRevealedComparisonCells(sessionScopeKey, block.id, next);
  };

  const resetAll = () => {
    setRevealedKeys(new Set());
    clearRevealedComparisonCells(sessionScopeKey, block.id);
  };

  return (
    <div
      className="not-prose hisgo-interactive-comparison my-5 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-xs font-sans"
      data-testid="interactive-comparison-block"
    >
      {/* Thanh tiêu đề & điều khiển chế độ */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-stone-200 bg-stone-50/90 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <Table2 className="h-4 w-4 shrink-0 text-[#7A1F24]" />
          <h4 className="m-0 truncate text-sm font-bold text-stone-900">
            {block.title || 'Bảng so sánh tương quan'}
          </h4>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isSelfCheck && (
            <span
              data-testid="comparison-selfcheck-progress"
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                stats.isComplete
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-900'
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Đã lật {stats.revealedCount}/{stats.totalCells} ô
            </span>
          )}

          {selfCheckEnabled && (
            <div className="inline-flex rounded-lg border border-stone-200 bg-white p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setStudyMode(ComparisonTableStudyMode.STANDARD)}
                className={`cursor-pointer rounded-md px-2.5 py-1 font-semibold transition ${
                  !isSelfCheck
                    ? 'bg-stone-900 text-white'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                Đọc chuẩn
              </button>
              <button
                type="button"
                onClick={() => setStudyMode(ComparisonTableStudyMode.SELF_CHECK)}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 font-semibold transition ${
                  isSelfCheck
                    ? 'bg-[#7A1F24] text-white'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <Sparkles className="h-3 w-3" />
                Tự kiểm tra
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Thanh bộ lọc tiêu chí & thao tác nhanh */}
      {(showFilterBar || isSelfCheck) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 bg-white px-4 py-2 text-xs">
          {showFilterBar ? (
            <div className="flex flex-wrap items-center gap-1.5">
              <Filter className="h-3.5 w-3.5 text-stone-400" />
              <button
                type="button"
                onClick={() => setFilterMode(ComparisonFilterMode.ALL)}
                className={`cursor-pointer rounded-full px-2.5 py-0.5 font-semibold transition ${
                  filterMode === ComparisonFilterMode.ALL
                    ? 'bg-stone-900 text-white'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                Tất cả ({counts.total})
              </button>
              {counts.differences > 0 && (
                <button
                  type="button"
                  onClick={() => setFilterMode(ComparisonFilterMode.DIFFERENCE)}
                  className={`cursor-pointer rounded-full px-2.5 py-0.5 font-semibold transition ${
                    filterMode === ComparisonFilterMode.DIFFERENCE
                      ? 'bg-amber-700 text-white'
                      : 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                  }`}
                >
                  Điểm khác biệt ({counts.differences})
                </button>
              )}
              {counts.similarities > 0 && (
                <button
                  type="button"
                  onClick={() => setFilterMode(ComparisonFilterMode.SIMILARITY)}
                  className={`cursor-pointer rounded-full px-2.5 py-0.5 font-semibold transition ${
                    filterMode === ComparisonFilterMode.SIMILARITY
                      ? 'bg-emerald-700 text-white'
                      : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                  }`}
                >
                  Điểm tương đồng ({counts.similarities})
                </button>
              )}
            </div>
          ) : (
            <span className="text-stone-500">
              Bấm từng ô bên dưới để tự kiểm tra trí nhớ rồi đối chiếu đáp án.
            </span>
          )}

          {isSelfCheck && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={revealAll}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-stone-200 bg-white px-2 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-50"
              >
                <Eye className="h-3 w-3" /> Lật tất cả
              </button>
              <button
                type="button"
                onClick={resetAll}
                className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-stone-200 bg-white px-2 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-50"
              >
                <RotateCcw className="h-3 w-3" /> Ẩn lại
              </button>
            </div>
          )}
        </div>
      )}

      {/* Bảng nội dung */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-stone-200 bg-stone-50/70 text-xs uppercase tracking-wide text-stone-600">
              <th className="w-[26%] px-4 py-2.5 font-bold">Tiêu chí</th>
              <th className="w-[37%] px-4 py-2.5 font-bold text-[#7A1F24]">
                {block.colAName || 'Cột A'}
              </th>
              <th className="w-[37%] px-4 py-2.5 font-bold text-stone-800">
                {block.colBName || 'Cột B'}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {filteredRows.length === 0 ? (
              <tr>
                <td colSpan={3} className="px-4 py-6 text-center text-xs text-stone-500">
                  Không có tiêu chí nào thuộc bộ lọc hiện tại.
                </td>
              </tr>
            ) : (
              filteredRows.map(({ index, row }) => {
                const emphasis = row.emphasis ?? ComparisonRowEmphasis.NEUTRAL;
                const badge = EMPHASIS_BADGE_MAP[emphasis];
                const keyA = buildComparisonCellKey(index, ComparisonColumnSide.COL_A);
                const keyB = buildComparisonCellKey(index, ComparisonColumnSide.COL_B);
                const revealedA = !isSelfCheck || revealedKeys.has(keyA);
                const revealedB = !isSelfCheck || revealedKeys.has(keyB);
                const showNote = Boolean(row.note?.trim()) && (!isSelfCheck || (revealedA && revealedB));

                return (
                  <tr
                    key={index}
                    data-testid={`comparison-interactive-row-${index}`}
                    className={`align-top transition-colors ${badge.rowClassName}`}
                  >
                    <td className="px-4 py-3">
                      <div className="font-semibold text-stone-900">{row.criteria}</div>
                      {badge.label && (
                        <span
                          className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      )}
                      {showNote && (
                        <div
                          data-testid={`comparison-row-note-${index}`}
                          className="mt-1.5 rounded-md border-l-2 border-amber-500 bg-amber-50/70 px-2.5 py-1.5 text-xs font-normal leading-relaxed text-stone-700"
                        >
                          {row.note}
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-3">
                      {revealedA ? (
                        <div className="flex items-start justify-between gap-2">
                          <span className="leading-relaxed text-stone-800">{row.colA}</span>
                          {isSelfCheck && (
                            <button
                              type="button"
                              onClick={() => toggleCell(index, ComparisonColumnSide.COL_A)}
                              title="Ẩn lại ô này"
                              className="shrink-0 cursor-pointer rounded p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
                            >
                              <EyeOff className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      ) : (
                        <button
                          type="button"
                          data-testid={`comparison-flip-${index}-colA`}
                          onClick={() => toggleCell(index, ComparisonColumnSide.COL_A)}
                          className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-amber-300 bg-amber-50/60 px-3 py-2 text-xs font-semibold text-amber-900 transition hover:border-amber-500 hover:bg-amber-100/70"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Bấm để lật đáp án
                        </button>
                      )}
                    </td>

                    <td className="px-4 py-3">
                      {revealedB ? (
                        <div className="flex items-start justify-between gap-2">
                          <span className="leading-relaxed text-stone-800">{row.colB}</span>
                          {isSelfCheck && (
                            <button
                              type="button"
                              onClick={() => toggleCell(index, ComparisonColumnSide.COL_B)}
                              title="Ẩn lại ô này"
                              className="shrink-0 cursor-pointer rounded p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
                            >
                              <EyeOff className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      ) : (
                        <button
                          type="button"
                          data-testid={`comparison-flip-${index}-colB`}
                          onClick={() => toggleCell(index, ComparisonColumnSide.COL_B)}
                          className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed border-stone-300 bg-stone-50 px-3 py-2 text-xs font-semibold text-stone-700 transition hover:border-stone-500 hover:bg-stone-100"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Bấm để lật đáp án
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

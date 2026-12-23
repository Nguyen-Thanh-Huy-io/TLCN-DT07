'use client';

import { useMemo, useState } from 'react';
import { ArrowLeftRight, CalendarRange, Columns2, Sparkles, X } from 'lucide-react';
import { HierarchyTreePicker } from '@/components/common/HierarchyTreePicker';
import {
  HierarchyTreeAccent,
  type HierarchyTreeOption,
} from '@/components/common/hierarchy-tree-picker.util';
import type { Era, TimelineEvent } from './sk-adapter';
import type { TimelineDetailPayload } from './TimelineNodes';
import { TimelineCompareCell } from './TimelineCompareCell';
import {
  COMPARE_INITIAL_YEARS_VISIBLE,
  COMPARE_YEARS_PAGE_STEP,
  CompareYearFilterMode,
  buildCompareScopeOptions,
  buildCompareYearRows,
  collectCompareEntriesForScope,
  resolveDefaultComparePair,
} from './timeline-compare.util';

export interface TimelineCompareViewProps {
  readonly rootEras: readonly Era[];
  readonly matchesEventPredicate: (event: TimelineEvent) => boolean;
  readonly onDetail: (payload: TimelineDetailPayload) => void;
  readonly onSave: (eventId: string) => void;
  readonly saved: readonly string[];
}

function parseOptionalYear(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '-') return null;
  const parsed = Number.parseInt(trimmed, 10);
  return Number.isFinite(parsed) && parsed !== 0 ? parsed : null;
}

export function TimelineCompareView({
  rootEras,
  matchesEventPredicate,
  onDetail,
  onSave,
  saved,
}: TimelineCompareViewProps) {
  const options = useMemo(() => buildCompareScopeOptions(rootEras), [rootEras]);
  const treePickerOptions = useMemo<readonly HierarchyTreeOption[]>(
    () =>
      options.map((opt) => ({
        id: opt.id,
        parentId: opt.parentId,
        rootId: opt.rootId,
        title: opt.title,
        parentTitle: opt.parentTitle,
        subtitle: opt.periodLabel || undefined,
        depth: opt.depth,
        badgeCount: opt.nodeCount,
        hasChildren: opt.hasChildren,
      })),
    [options],
  );
  const [defaultLeft, defaultRight] = useMemo(
    () => resolveDefaultComparePair(options),
    [options],
  );

  const [leftScopeId, setLeftScopeId] = useState<string>(defaultLeft);
  const [rightScopeId, setRightScopeId] = useState<string>(defaultRight);
  const [filterMode, setFilterMode] = useState<CompareYearFilterMode>(
    CompareYearFilterMode.OVERLAP_ONLY,
  );
  const [yearFromInput, setYearFromInput] = useState('');
  const [yearToInput, setYearToInput] = useState('');
  const [visibleYearsCount, setVisibleYearsCount] = useState(
    COMPARE_INITIAL_YEARS_VISIBLE,
  );

  const activeLeftOption =
    options.find((opt) => opt.id === leftScopeId) ??
    options.find((opt) => opt.id === defaultLeft) ??
    options[0];
  const activeRightOption =
    options.find((opt) => opt.id === rightScopeId) ??
    options.find((opt) => opt.id === defaultRight) ??
    options[0];

  const yearFrom = parseOptionalYear(yearFromInput);
  const yearTo = parseOptionalYear(yearToInput);

  const leftEntries = useMemo(
    () => collectCompareEntriesForScope(rootEras, activeLeftOption, matchesEventPredicate),
    [rootEras, activeLeftOption, matchesEventPredicate],
  );
  const rightEntries = useMemo(
    () => collectCompareEntriesForScope(rootEras, activeRightOption, matchesEventPredicate),
    [rootEras, activeRightOption, matchesEventPredicate],
  );

  const { rows, summary } = useMemo(
    () =>
      buildCompareYearRows(leftEntries, rightEntries, {
        filterMode,
        yearFrom,
        yearTo,
      }),
    [leftEntries, rightEntries, filterMode, yearFrom, yearTo],
  );

  const visibleRows = rows.slice(0, visibleYearsCount);
  const remainingYears = Math.max(0, rows.length - visibleRows.length);

  const handleSwapSides = () => {
    const prevLeft = activeLeftOption?.id ?? leftScopeId;
    const prevRight = activeRightOption?.id ?? rightScopeId;
    setLeftScopeId(prevRight);
    setRightScopeId(prevLeft);
    setVisibleYearsCount(COMPARE_INITIAL_YEARS_VISIBLE);
  };

  const hasYearBounds = Boolean(yearFromInput.trim() || yearToInput.trim());

  if (options.length === 0) {
    return (
      <div className="sk-empty">
        <Columns2 size={36} />
        <h2>Chưa có dữ liệu dòng thời gian để so sánh</h2>
        <p>Hệ thống sẽ hiển thị so sánh khi có ít nhất một dòng thời gian đã xuất bản.</p>
      </div>
    );
  }

  return (
    <section className="sk-cmp-root" aria-label="So sánh dòng thời gian theo năm">
      <div className="sk-cmp-controls">
        <div className="sk-cmp-pickers">
          <div className="sk-cmp-picker is-left">
            <span className="sk-cmp-picker-label">Cột trái</span>
            <HierarchyTreePicker
              options={treePickerOptions}
              value={activeLeftOption?.id ?? ''}
              onChange={(nextId) => {
                setLeftScopeId(nextId);
                setVisibleYearsCount(COMPARE_INITIAL_YEARS_VISIBLE);
              }}
              ariaLabel="Chọn dòng thời gian cột trái"
              accent={HierarchyTreeAccent.CRIMSON}
              unitLabel="mốc"
              searchPlaceholder="Tìm giai đoạn, triều đại, nền văn minh..."
              emptyText="Không tìm thấy dòng thời gian phù hợp."
            />
          </div>

          <button
            type="button"
            className="sk-cmp-swap-btn"
            onClick={handleSwapSides}
            title="Hoán đổi hai cột so sánh"
            aria-label="Hoán đổi hai cột so sánh"
          >
            <ArrowLeftRight size={16} />
          </button>

          <div className="sk-cmp-picker is-right">
            <span className="sk-cmp-picker-label">Cột phải</span>
            <HierarchyTreePicker
              options={treePickerOptions}
              value={activeRightOption?.id ?? ''}
              onChange={(nextId) => {
                setRightScopeId(nextId);
                setVisibleYearsCount(COMPARE_INITIAL_YEARS_VISIBLE);
              }}
              ariaLabel="Chọn dòng thời gian cột phải"
              accent={HierarchyTreeAccent.BLUE}
              unitLabel="mốc"
              searchPlaceholder="Tìm giai đoạn, triều đại, nền văn minh..."
              emptyText="Không tìm thấy dòng thời gian phù hợp."
            />
          </div>
        </div>

        <div className="sk-cmp-filter-bar">
          <div className="sk-cmp-mode-tabs" role="tablist" aria-label="Chế độ lọc năm">
            <button
              type="button"
              role="tab"
              aria-selected={filterMode === CompareYearFilterMode.OVERLAP_ONLY}
              className={filterMode === CompareYearFilterMode.OVERLAP_ONLY ? 'active' : ''}
              onClick={() => {
                setFilterMode(CompareYearFilterMode.OVERLAP_ONLY);
                setVisibleYearsCount(COMPARE_INITIAL_YEARS_VISIBLE);
              }}
            >
              Chỉ năm giao thoa ({summary.overlapYears})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={filterMode === CompareYearFilterMode.ALL_YEARS}
              className={filterMode === CompareYearFilterMode.ALL_YEARS ? 'active' : ''}
              onClick={() => {
                setFilterMode(CompareYearFilterMode.ALL_YEARS);
                setVisibleYearsCount(COMPARE_INITIAL_YEARS_VISIBLE);
              }}
            >
              Tất cả các năm ({summary.totalYears})
            </button>
          </div>

          <div className="sk-cmp-year-range">
            <CalendarRange size={14} className="sk-cmp-range-icon" />
            <input
              type="number"
              inputMode="numeric"
              value={yearFromInput}
              onChange={(e) => {
                setYearFromInput(e.target.value);
                setVisibleYearsCount(COMPARE_INITIAL_YEARS_VISIBLE);
              }}
              placeholder="Từ năm (vd. -500)"
              aria-label="So sánh từ năm"
            />
            <span>–</span>
            <input
              type="number"
              inputMode="numeric"
              value={yearToInput}
              onChange={(e) => {
                setYearToInput(e.target.value);
                setVisibleYearsCount(COMPARE_INITIAL_YEARS_VISIBLE);
              }}
              placeholder="Đến năm (vd. 1975)"
              aria-label="So sánh đến năm"
            />
            {hasYearBounds && (
              <button
                type="button"
                className="sk-cmp-clear-years"
                aria-label="Xóa lọc khoảng năm"
                onClick={() => {
                  setYearFromInput('');
                  setYearToInput('');
                  setVisibleYearsCount(COMPARE_INITIAL_YEARS_VISIBLE);
                }}
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="sk-cmp-zero">
          <Columns2 size={32} />
          <h3>
            {filterMode === CompareYearFilterMode.OVERLAP_ONLY && summary.totalYears > 0
              ? 'Hai dòng thời gian này chưa có năm nào trùng nhau trong bộ lọc hiện tại'
              : 'Không tìm thấy dấu mốc phù hợp với bộ lọc hiện tại'}
          </h3>
          <p>
            {filterMode === CompareYearFilterMode.OVERLAP_ONLY && summary.totalYears > 0
              ? 'Bạn có thể chuyển sang xem toàn bộ các năm của cả hai bên để đối chiếu tiến trình.'
              : 'Thử mở rộng khoảng năm hoặc xóa bớt từ khóa / bộ lọc chuyên mục.'}
          </p>
          {filterMode === CompareYearFilterMode.OVERLAP_ONLY && summary.totalYears > 0 && (
            <button
              type="button"
              className="sk-cmp-zero-btn"
              onClick={() => setFilterMode(CompareYearFilterMode.ALL_YEARS)}
            >
              Xem tất cả {summary.totalYears} năm của hai bên
            </button>
          )}
        </div>
      ) : (
        <div className="sk-cmp-grid">
          <div className="sk-cmp-head">
            <div className="sk-cmp-head-side is-left">
              <strong>{activeLeftOption?.title}</strong>
              <span>{summary.leftEventCount.toLocaleString('vi-VN')} mốc</span>
            </div>
            <div className="sk-cmp-head-axis">Năm</div>
            <div className="sk-cmp-head-side is-right">
              <strong>{activeRightOption?.title}</strong>
              <span>{summary.rightEventCount.toLocaleString('vi-VN')} mốc</span>
            </div>
          </div>

          <div className="sk-cmp-rows">
            {visibleRows.map((row) => (
              <div
                key={row.year}
                className={`sk-cmp-row ${row.isOverlap ? 'is-overlap' : ''}`}
              >
                <TimelineCompareCell
                  side="left"
                  sideLabel={activeLeftOption?.title ?? 'Cột trái'}
                  entries={row.left}
                  saved={saved}
                  onDetail={onDetail}
                  onSave={onSave}
                />

                <div className="sk-cmp-axis">
                  <div className="sk-cmp-axis-pill">
                    <strong>{row.yearLabel}</strong>
                    <span className="sk-cmp-axis-counts">
                      {row.left.length} · {row.right.length}
                    </span>
                    {row.sharedDateLabels.length > 0 && (
                      <span
                        className="sk-cmp-axis-shared"
                        title={`Trùng thời điểm: ${row.sharedDateLabels.join(', ')}`}
                      >
                        <Sparkles size={10} /> {row.sharedDateLabels[0]}
                      </span>
                    )}
                  </div>
                </div>

                <TimelineCompareCell
                  side="right"
                  sideLabel={activeRightOption?.title ?? 'Cột phải'}
                  entries={row.right}
                  saved={saved}
                  onDetail={onDetail}
                  onSave={onSave}
                />
              </div>
            ))}
          </div>

          {remainingYears > 0 && (
            <div className="sk-cmp-pagination">
              <button
                type="button"
                className="sk-cmp-page-btn"
                onClick={() =>
                  setVisibleYearsCount((prev) => prev + COMPARE_YEARS_PAGE_STEP)
                }
              >
                Xem thêm {Math.min(COMPARE_YEARS_PAGE_STEP, remainingYears)} năm (còn{' '}
                {remainingYears})
              </button>
              <button
                type="button"
                className="sk-cmp-page-btn is-outline"
                onClick={() => setVisibleYearsCount(rows.length)}
              >
                Hiện tất cả ({rows.length} năm)
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

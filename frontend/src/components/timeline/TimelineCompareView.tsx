'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  CalendarRange,
  Columns2,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';
import { HierarchyTreePicker } from '@/components/common/HierarchyTreePicker';
import { HierarchyTreeAccent } from '@/components/common/hierarchy-tree-picker.util';
import {
  TimelineCompareMode,
  comparePublicTimelines,
  type PublicTimelineCompareRow,
} from '@/services/public/public-timeline-query.service';
import type { Era, TimelineEvent } from './sk-adapter';
import type { TimelineDetailPayload } from './TimelineNodes';
import type { TimelineRealmSummary } from './TimelineRealmSwitch';
import { TimelineCompareCell } from './TimelineCompareCell';
import {
  COMPARE_YEARS_PAGE_SIZE,
  buildCompareScopeOptions,
  buildCompareViewRows,
  parseOptionalYear,
  resolveCompareOptionAncestorPath,
  resolveDefaultComparePair,
  type CompareScopeOption,
} from './timeline-compare.util';

export interface TimelineCompareViewProps {
  readonly rootEras: readonly Era[];
  readonly matchesEventPredicate: (event: TimelineEvent) => boolean;
  readonly onDetail: (payload: TimelineDetailPayload) => void;
  readonly onSave: (eventId: string) => void;
  readonly saved: readonly string[];
  readonly realmSummaries?: readonly TimelineRealmSummary[];
  readonly compareScopeOptions?: readonly CompareScopeOption[];
  readonly searchQuery?: string;
  readonly categoryIds?: readonly string[];
  readonly tagIds?: readonly string[];
}

enum CompareSide {
  LEFT = 'left',
  RIGHT = 'right',
}

interface CompareDataState {
  readonly requestKey: string;
  readonly failed: boolean;
  readonly rows: readonly PublicTimelineCompareRow[];
  readonly totalYears: number;
  readonly overlapYearsCount: number;
  readonly hasMore: boolean;
  readonly loadingMore: boolean;
}

const INITIAL_DATA: CompareDataState = {
  requestKey: '',
  failed: false,
  rows: [],
  totalYears: 0,
  overlapYearsCount: 0,
  hasMore: false,
  loadingMore: false,
};

const EMPTY_IDS: readonly string[] = [];
const PICKER_PLACEHOLDER = 'Tìm giai đoạn, triều đại, nền văn minh...';
const PICKER_EMPTY_TEXT = 'Không tìm thấy dòng thời gian phù hợp.';

export function TimelineCompareView({
  rootEras,
  onDetail,
  onSave,
  saved,
  realmSummaries,
  compareScopeOptions,
  searchQuery,
  categoryIds = EMPTY_IDS,
  tagIds = EMPTY_IDS,
}: TimelineCompareViewProps) {
  const options = useMemo(
    () =>
      compareScopeOptions && compareScopeOptions.length > 0
        ? compareScopeOptions
        : buildCompareScopeOptions(rootEras, realmSummaries),
    [compareScopeOptions, rootEras, realmSummaries],
  );
  const [defaultLeft, defaultRight] = useMemo(
    () => resolveDefaultComparePair(options),
    [options],
  );
  const optionById = useMemo(() => new Map(options.map((opt) => [opt.id, opt])), [options]);
  const optionTitle = useCallback((id: string) => optionById.get(id)?.title ?? '', [optionById]);

  const [pickedLeft, setLeftScopeId] = useState<string | null>(null);
  const [pickedRight, setRightScopeId] = useState<string | null>(null);
  const [mode, setMode] = useState<TimelineCompareMode>(TimelineCompareMode.ALL_YEARS);
  const [yearFromInput, setYearFromInput] = useState('');
  const [yearToInput, setYearToInput] = useState('');
  const [data, setData] = useState<CompareDataState>(INITIAL_DATA);
  const [reloadToken, setReloadToken] = useState(0);

  const leftScopeId = pickedLeft && optionById.has(pickedLeft) ? pickedLeft : defaultLeft;
  const rawRight = pickedRight && optionById.has(pickedRight) ? pickedRight : defaultRight;
  const rightScopeId =
    rawRight !== leftScopeId ? rawRight : (options.find((opt) => opt.id !== leftScopeId)?.id ?? rawRight);
  const yearFrom = parseOptionalYear(yearFromInput);
  const yearTo = parseOptionalYear(yearToInput);
  const hasYearBounds = Boolean(yearFromInput.trim() || yearToInput.trim());
  const categoryKey = categoryIds.join(',');
  const tagKey = tagIds.join(',');

  const queryText = searchQuery?.trim() || undefined;
  const requestKey = [
    leftScopeId,
    rightScopeId,
    mode,
    yearFrom ?? '',
    yearTo ?? '',
    queryText ?? '',
    categoryKey,
    tagKey,
    reloadToken,
  ].join('|');

  const buildParams = useCallback(
    (offset: number) => ({
      leftScopeId,
      rightScopeId,
      mode,
      yearFrom,
      yearTo,
      q: queryText,
      categoryIds: categoryKey ? categoryKey.split(',') : undefined,
      tagIds: tagKey ? tagKey.split(',') : undefined,
      offset,
      limit: COMPARE_YEARS_PAGE_SIZE,
    }),
    [leftScopeId, rightScopeId, mode, yearFrom, yearTo, queryText, categoryKey, tagKey],
  );

  useEffect(() => {
    if (!leftScopeId || !rightScopeId) return undefined;
    let cancelled = false;
    comparePublicTimelines(buildParams(0))
      .then((res) => {
        if (cancelled) return;
        setData({
          requestKey,
          failed: false,
          rows: res.rows,
          totalYears: res.totalYears,
          overlapYearsCount: res.overlapYearsCount,
          hasMore: res.hasMore,
          loadingMore: false,
        });
      })
      .catch(() => {
        if (!cancelled) setData({ ...INITIAL_DATA, requestKey, failed: true });
      });
    return () => {
      cancelled = true;
    };
  }, [buildParams, leftScopeId, rightScopeId, requestKey]);

  const handleLoadMore = () => {
    if (data.loadingMore) return;
    setData((prev) => ({ ...prev, loadingMore: true }));
    comparePublicTimelines(buildParams(data.rows.length))
      .then((res) =>
        setData((prev) => ({
          ...prev,
          rows: [...prev.rows, ...res.rows],
          totalYears: res.totalYears,
          overlapYearsCount: res.overlapYearsCount,
          hasMore: res.hasMore,
          loadingMore: false,
        })),
      )
      .catch(() => setData((prev) => ({ ...prev, loadingMore: false })));
  };

  const isLoading = Boolean(leftScopeId && rightScopeId) && data.requestKey !== requestKey;
  const viewRows = useMemo(() => buildCompareViewRows(data.rows), [data.rows]);
  const leftTitle = optionTitle(leftScopeId);
  const rightTitle = optionTitle(rightScopeId);
  const leftAncestorPath = resolveCompareOptionAncestorPath(leftScopeId, optionById);
  const rightAncestorPath = resolveCompareOptionAncestorPath(rightScopeId, optionById);

  if (options.length === 0) {
    return (
      <div className="sk-empty">
        <Columns2 size={36} />
        <h2>Chưa có dữ liệu dòng thời gian để so sánh</h2>
        <p>Hệ thống sẽ hiển thị so sánh khi có ít nhất một dòng thời gian đã xuất bản.</p>
      </div>
    );
  }

  const renderPicker = (side: CompareSide, value: string, onChange: (id: string) => void) => {
    const isLeft = side === CompareSide.LEFT;
    return (
      <div className={`sk-cmp-picker is-${side}`}>
        <span className="sk-cmp-picker-label">{isLeft ? 'Cột trái' : 'Cột phải'}</span>
        <HierarchyTreePicker
          options={options}
          value={value}
          onChange={onChange}
          ariaLabel={`Chọn dòng thời gian cột ${isLeft ? 'trái' : 'phải'}`}
          accent={isLeft ? HierarchyTreeAccent.CRIMSON : HierarchyTreeAccent.BLUE}
          unitLabel="mốc"
          searchPlaceholder={PICKER_PLACEHOLDER}
          emptyText={PICKER_EMPTY_TEXT}
        />
      </div>
    );
  };

  const renderModeTab = (tabMode: TimelineCompareMode, label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={mode === tabMode}
      className={mode === tabMode ? 'active' : ''}
      onClick={() => setMode(tabMode)}
    >
      {label}
    </button>
  );

  const renderBody = () => {
    if (isLoading) {
      return (
        <div className="sk-cmp-zero" role="status" aria-live="polite">
          <Loader2 size={28} className="animate-spin" />
          <h3>Đang tải dữ liệu so sánh...</h3>
        </div>
      );
    }
    if (data.failed) {
      return (
        <div className="sk-cmp-zero" role="alert">
          <AlertTriangle size={32} />
          <h3>Không thể tải dữ liệu so sánh</h3>
          <p>Vui lòng kiểm tra kết nối và thử lại.</p>
          <button
            type="button"
            className="sk-cmp-zero-btn"
            onClick={() => setReloadToken((token) => token + 1)}
          >
            Thử lại
          </button>
        </div>
      );
    }
    if (viewRows.length === 0) {
      const overlapEmpty = mode === TimelineCompareMode.OVERLAP_ONLY && data.totalYears > 0;
      return (
        <div className="sk-cmp-zero">
          <Columns2 size={32} />
          <h3>
            {overlapEmpty
              ? 'Hai dòng thời gian này chưa có năm nào trùng nhau trong bộ lọc hiện tại'
              : 'Không tìm thấy dấu mốc phù hợp với bộ lọc hiện tại'}
          </h3>
          <p>
            {overlapEmpty
              ? 'Bạn có thể chuyển sang xem toàn bộ các năm của cả hai bên để đối chiếu tiến trình.'
              : 'Thử mở rộng khoảng năm hoặc xóa bớt từ khóa / bộ lọc chuyên mục.'}
          </p>
          {overlapEmpty && (
            <button
              type="button"
              className="sk-cmp-zero-btn"
              onClick={() => setMode(TimelineCompareMode.ALL_YEARS)}
            >
              Xem tất cả {data.totalYears} năm của hai bên
            </button>
          )}
        </div>
      );
    }
    return (
      <div className="sk-cmp-grid">
        <div className="sk-cmp-head">
          <div className="sk-cmp-head-side is-left">
            <div className="min-w-0">
              {leftAncestorPath && (
                <span className="block truncate text-[10px] font-medium text-[#7A5B44]">
                  {leftAncestorPath}
                </span>
              )}
              <strong>{leftTitle}</strong>
            </div>
          </div>
          <div className="sk-cmp-head-axis">
            <span>Năm</span>
            {data.totalYears > 0 && (
              <span className="block text-[10px] font-semibold tracking-normal text-[#8C7056] tabular-nums">
                {viewRows.length}/{data.totalYears}
              </span>
            )}
          </div>
          <div className="sk-cmp-head-side is-right">
            <div className="min-w-0">
              {rightAncestorPath && (
                <span className="block truncate text-[10px] font-medium text-[#7A5B44]">
                  {rightAncestorPath}
                </span>
              )}
              <strong>{rightTitle}</strong>
            </div>
          </div>
        </div>

        <div className="sk-cmp-rows">
          {viewRows.map((row) => (
            <div key={row.year} className={`sk-cmp-row ${row.isOverlap ? 'is-overlap' : ''}`}>
              <TimelineCompareCell
                side="left"
                sideLabel={leftTitle || 'Cột trái'}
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
                sideLabel={rightTitle || 'Cột phải'}
                entries={row.right}
                saved={saved}
                onDetail={onDetail}
                onSave={onSave}
              />
            </div>
          ))}
        </div>

        {data.hasMore && (
          <div className="sk-cmp-pagination">
            <button
              type="button"
              className="sk-cmp-page-btn"
              disabled={data.loadingMore}
              onClick={handleLoadMore}
            >
              + Xem thêm {COMPARE_YEARS_PAGE_SIZE} năm
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <section className="sk-cmp-root" aria-label="So sánh dòng thời gian theo năm">
      <div className="sk-cmp-controls">
        <div className="sk-cmp-pickers">
          {renderPicker(CompareSide.LEFT, leftScopeId, setLeftScopeId)}
          <button
            type="button"
            className="sk-cmp-swap-btn"
            onClick={() => {
              setLeftScopeId(rightScopeId);
              setRightScopeId(leftScopeId);
            }}
            title="Hoán đổi hai cột so sánh"
            aria-label="Hoán đổi hai cột so sánh"
          >
            <ArrowLeftRight size={16} />
          </button>
          {renderPicker(CompareSide.RIGHT, rightScopeId, setRightScopeId)}
        </div>

        <div className="sk-cmp-filter-bar">
          <div className="sk-cmp-mode-tabs" role="tablist" aria-label="Chế độ lọc năm">
            {renderModeTab(TimelineCompareMode.OVERLAP_ONLY, 'Chỉ năm giao thoa')}
            {renderModeTab(TimelineCompareMode.ALL_YEARS, 'Tất cả các năm')}
          </div>
          <div className="sk-cmp-year-range">
            <CalendarRange size={14} className="sk-cmp-range-icon" />
            <input type="number" inputMode="numeric" value={yearFromInput} onChange={(e) => setYearFromInput(e.target.value)} placeholder="Từ năm" aria-label="So sánh từ năm" />
            <span>–</span>
            <input type="number" inputMode="numeric" value={yearToInput} onChange={(e) => setYearToInput(e.target.value)} placeholder="Đến năm" aria-label="So sánh đến năm" />
            {hasYearBounds && (
              <button type="button" className="sk-cmp-clear-years" aria-label="Xóa lọc khoảng năm" onClick={() => { setYearFromInput(''); setYearToInput(''); }}>
                <X size={13} />
              </button>
            )}
          </div>
        </div>
      </div>

      {renderBody()}
    </section>
  );
}

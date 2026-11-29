import {
  ComparisonRowEmphasis,
  ComparisonTableStudyMode,
  type ComparisonTableBlockData,
  type ComparisonTableRow,
} from '../types/block-builder.types';

export const INTERACTIVE_COMPARISON_PLACEHOLDER_ATTR = 'data-interactive-comparison';
export const COMPARISON_SELFCHECK_SESSION_PREFIX = 'hisgo:comparison-selfcheck:';

export enum ComparisonFilterMode {
  ALL = 'ALL',
  DIFFERENCE = 'DIFFERENCE',
  SIMILARITY = 'SIMILARITY',
}

export enum ComparisonColumnSide {
  COL_A = 'colA',
  COL_B = 'colB',
}

export interface IndexedComparisonRow {
  index: number;
  row: ComparisonTableRow;
}

type RowFilterPredicate = (row: ComparisonTableRow) => boolean;

/** Strategy map cho bộ lọc tiêu chí — mở rộng OCP khi thêm loại nhãn mới mà không sửa UI. */
const COMPARISON_FILTER_STRATEGIES: Record<ComparisonFilterMode, RowFilterPredicate> = {
  [ComparisonFilterMode.ALL]: () => true,
  [ComparisonFilterMode.DIFFERENCE]: (row) => row.emphasis === ComparisonRowEmphasis.DIFFERENCE,
  [ComparisonFilterMode.SIMILARITY]: (row) => row.emphasis === ComparisonRowEmphasis.SIMILARITY,
};

/**
 * Bảng so sánh kích hoạt đảo tương tác khi bật Tự kiểm tra, bật Nổi bật khác biệt,
 * hoặc có ít nhất 1 dòng được gắn nhãn Khác biệt / Tương đồng hoặc Ghi chú phân tích.
 * Bảng cũ không cấu hình các thuộc tính này vẫn render HTML tĩnh siêu nhẹ (100% backward-compatible).
 */
export function isInteractiveComparisonTableBlock(block: ComparisonTableBlockData): boolean {
  if (block.enableSelfCheck || block.highlightDifferences) return true;
  if (block.defaultStudyMode === ComparisonTableStudyMode.SELF_CHECK) return true;
  return (block.rows || []).some(
    (row) =>
      (row.emphasis && row.emphasis !== ComparisonRowEmphasis.NEUTRAL) ||
      Boolean(row.note?.trim()),
  );
}

/** Lọc danh sách dòng theo Strategy nhưng vẫn giữ nguyên `index` gốc để key lật ô không bị lệch. */
export function filterComparisonRows(
  rows: readonly ComparisonTableRow[],
  filterMode: ComparisonFilterMode,
): IndexedComparisonRow[] {
  const predicate = COMPARISON_FILTER_STRATEGIES[filterMode] ?? COMPARISON_FILTER_STRATEGIES[ComparisonFilterMode.ALL];
  const result: IndexedComparisonRow[] = [];
  rows.forEach((row, index) => {
    if (predicate(row)) {
      result.push({ index, row });
    }
  });
  return result;
}

/** Đếm số lượng dòng theo từng loại nhãn để hiển thị số liệu trên thanh lọc. */
export function countComparisonEmphasis(rows: readonly ComparisonTableRow[]): {
  total: number;
  differences: number;
  similarities: number;
} {
  let differences = 0;
  let similarities = 0;
  for (const row of rows) {
    if (row.emphasis === ComparisonRowEmphasis.DIFFERENCE) differences += 1;
    else if (row.emphasis === ComparisonRowEmphasis.SIMILARITY) similarities += 1;
  }
  return { total: rows.length, differences, similarities };
}

export function buildComparisonCellKey(rowIndex: number, side: ComparisonColumnSide): string {
  return `${rowIndex}:${side}`;
}

/** Tạo danh sách toàn bộ key ô của bảng (dùng cho thao tác "Lật tất cả"). */
export function buildAllComparisonCellKeys(rowCount: number): string[] {
  const keys: string[] = [];
  for (let i = 0; i < rowCount; i += 1) {
    keys.push(buildComparisonCellKey(i, ComparisonColumnSide.COL_A));
    keys.push(buildComparisonCellKey(i, ComparisonColumnSide.COL_B));
  }
  return keys;
}

export interface ComparisonSelfCheckStats {
  revealedCount: number;
  totalCells: number;
  percent: number;
  isComplete: boolean;
}

export function computeSelfCheckStats(
  rowCount: number,
  revealedKeys: ReadonlySet<string>,
): ComparisonSelfCheckStats {
  const totalCells = Math.max(0, rowCount) * 2;
  if (totalCells === 0) {
    return { revealedCount: 0, totalCells: 0, percent: 100, isComplete: true };
  }
  let revealedCount = 0;
  for (let i = 0; i < rowCount; i += 1) {
    if (revealedKeys.has(buildComparisonCellKey(i, ComparisonColumnSide.COL_A))) revealedCount += 1;
    if (revealedKeys.has(buildComparisonCellKey(i, ComparisonColumnSide.COL_B))) revealedCount += 1;
  }
  const percent = Math.round((revealedCount / totalCells) * 100);
  return {
    revealedCount,
    totalCells,
    percent,
    isComplete: revealedCount >= totalCells,
  };
}

export function readRevealedComparisonCells(scopeKey: string, blockId: string): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = window.sessionStorage.getItem(
      `${COMPARISON_SELFCHECK_SESSION_PREFIX}${scopeKey}:${blockId}`,
    );
    if (!raw) return new Set();
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((item): item is string => typeof item === 'string'));
  } catch {
    return new Set();
  }
}

export function saveRevealedComparisonCells(
  scopeKey: string,
  blockId: string,
  revealedKeys: ReadonlySet<string>,
): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(
      `${COMPARISON_SELFCHECK_SESSION_PREFIX}${scopeKey}:${blockId}`,
      JSON.stringify([...revealedKeys]),
    );
  } catch {
    // Bỏ qua nếu trình duyệt chặn sessionStorage.
  }
}

export function clearRevealedComparisonCells(scopeKey: string, blockId: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(
      `${COMPARISON_SELFCHECK_SESSION_PREFIX}${scopeKey}:${blockId}`,
    );
  } catch {
    // Ignore storage error.
  }
}

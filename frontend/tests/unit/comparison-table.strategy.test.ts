import { describe, expect, it } from 'vitest';
import {
  ComparisonRowEmphasis,
  ComparisonTableStudyMode,
  type ComparisonTableBlockData,
} from '@/features/lessons/types/block-builder.types';
import { LessonBlockType } from '@/features/lessons/types/editor.types';
import { LessonBlockRegistry } from '@/features/lessons/plugins/block-plugin.registry';
import {
  ComparisonColumnSide,
  ComparisonFilterMode,
  INTERACTIVE_COMPARISON_PLACEHOLDER_ATTR,
  buildAllComparisonCellKeys,
  buildComparisonCellKey,
  computeSelfCheckStats,
  countComparisonEmphasis,
  filterComparisonRows,
  isInteractiveComparisonTableBlock,
} from '@/features/lessons/utils/comparison-table.strategy';
import { collectInteractiveBlocks } from '@/features/lessons/utils/interactive-media.strategy';

const SAMPLE_STATIC_BLOCK: ComparisonTableBlockData = {
  id: 'cmp-static-1',
  type: LessonBlockType.COMPARISON_TABLE,
  title: 'So sánh tĩnh cũ',
  colAName: 'Nhà Lý',
  colBName: 'Nhà Trần',
  rows: [
    { criteria: 'Kinh đô', colA: 'Thăng Long', colB: 'Thăng Long' },
    { criteria: 'Thời gian', colA: '1009–1225', colB: '1225–1400' },
  ],
};

const SAMPLE_INTERACTIVE_BLOCK: ComparisonTableBlockData = {
  id: 'cmp-interactive-1',
  type: LessonBlockType.COMPARISON_TABLE,
  title: 'So sánh Điện Biên Phủ vs Tập đoàn cứ điểm Nà Sản',
  colAName: 'Quân đội Nhân dân Việt Nam',
  colBName: 'Quân đội Viễn chinh Pháp',
  enableSelfCheck: true,
  defaultStudyMode: ComparisonTableStudyMode.SELF_CHECK,
  highlightDifferences: true,
  rows: [
    {
      criteria: 'Phương châm tác chiến',
      colA: 'Đánh chắc, tiến chắc',
      colB: 'Pháo đài bất khả xâm phạm',
      emphasis: ComparisonRowEmphasis.DIFFERENCE,
      note: 'Chuyển từ Đánh nhanh thắng nhanh sang Đánh chắc tiến chắc là quyết định mang tính bước ngoặt.',
    },
    {
      criteria: 'Mục tiêu chiến lược',
      colA: 'Kết thúc chiến tranh bằng thắng lợi quyết định',
      colB: 'Tìm kiếm lối thoát danh dự trên bàn đàm phán',
      emphasis: ComparisonRowEmphasis.SIMILARITY,
    },
    {
      criteria: 'Thời gian chiến dịch',
      colA: '56 ngày đêm',
      colB: '56 ngày đêm',
      emphasis: ComparisonRowEmphasis.NEUTRAL,
    },
  ],
};

describe('Interactive Comparison Table Strategy (Pure JSONB)', () => {
  it('giữ tương thích ngược cho bảng tĩnh cũ và chỉ bật đảo tương tác khi có cấu hình', () => {
    expect(isInteractiveComparisonTableBlock(SAMPLE_STATIC_BLOCK)).toBe(false);
    expect(isInteractiveComparisonTableBlock(SAMPLE_INTERACTIVE_BLOCK)).toBe(true);

    const staticHtml = LessonBlockRegistry.blockToHtml(SAMPLE_STATIC_BLOCK);
    expect(staticHtml).toContain('<table class="hisgo-table">');
    expect(staticHtml).not.toContain(INTERACTIVE_COMPARISON_PLACEHOLDER_ATTR);

    const interactiveHtml = LessonBlockRegistry.blockToHtml(SAMPLE_INTERACTIVE_BLOCK);
    expect(interactiveHtml).toContain(`${INTERACTIVE_COMPARISON_PLACEHOLDER_ATTR}="cmp-interactive-1"`);
    expect(interactiveHtml).not.toContain('<table class="hisgo-table">');

    const collected = collectInteractiveBlocks([SAMPLE_STATIC_BLOCK, SAMPLE_INTERACTIVE_BLOCK]);
    expect(collected).toHaveLength(1);
    expect(collected[0]?.id).toBe('cmp-interactive-1');
  });

  it('lọc tiêu chí theo Strategy (ALL / DIFFERENCE / SIMILARITY) và giữ nguyên chỉ số gốc', () => {
    const counts = countComparisonEmphasis(SAMPLE_INTERACTIVE_BLOCK.rows);
    expect(counts).toEqual({ total: 3, differences: 1, similarities: 1 });

    const diffOnly = filterComparisonRows(
      SAMPLE_INTERACTIVE_BLOCK.rows,
      ComparisonFilterMode.DIFFERENCE,
    );
    expect(diffOnly).toHaveLength(1);
    expect(diffOnly[0]?.index).toBe(0);
    expect(diffOnly[0]?.row.criteria).toBe('Phương châm tác chiến');

    const simOnly = filterComparisonRows(
      SAMPLE_INTERACTIVE_BLOCK.rows,
      ComparisonFilterMode.SIMILARITY,
    );
    expect(simOnly).toHaveLength(1);
    expect(simOnly[0]?.index).toBe(1);
  });

  it('tính chính xác tiến độ tự kiểm tra (lật từng ô / lật tất cả)', () => {
    const emptyStats = computeSelfCheckStats(3, new Set());
    expect(emptyStats).toEqual({
      revealedCount: 0,
      totalCells: 6,
      percent: 0,
      isComplete: false,
    });

    const partial = new Set([
      buildComparisonCellKey(0, ComparisonColumnSide.COL_A),
      buildComparisonCellKey(0, ComparisonColumnSide.COL_B),
      buildComparisonCellKey(1, ComparisonColumnSide.COL_A),
    ]);
    const partialStats = computeSelfCheckStats(3, partial);
    expect(partialStats).toEqual({
      revealedCount: 3,
      totalCells: 6,
      percent: 50,
      isComplete: false,
    });

    const allKeys = new Set(buildAllComparisonCellKeys(3));
    const fullStats = computeSelfCheckStats(3, allKeys);
    expect(fullStats).toEqual({
      revealedCount: 6,
      totalCells: 6,
      percent: 100,
      isComplete: true,
    });
  });
});

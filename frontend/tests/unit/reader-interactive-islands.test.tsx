import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { HistoricalMapArticleReader } from '@/features/historical-map/components/HistoricalMapArticleReader';
import { HistoricalMapDetailDrawer } from '@/features/historical-map/components/HistoricalMapDetailDrawer';
import { BlockWidthType, type QuizBlockData } from '@/features/lessons/types/block-builder.types';
import { LessonBlockType, QuizQuestionType } from '@/features/lessons/types/editor.types';
import { collectInteractiveBlocks } from '@/features/lessons/utils/interactive-media.strategy';
import { buildLessonTocAndHtml, normalizeContentToBlocks } from '@/features/lessons/utils/lesson-toc.util';
import { MaterialReaderBody } from '@/features/mindmap/components/MindmapReferenceDrawerParts';
import { ReaderSourceKind } from '@/features/mindmap/constants/mindmap.constants';
import type { ReadableStudyMaterial } from '@/features/mindmap/hooks/useMindmapReferenceDrawer';
import * as noteService from '@/features/notes/services/note.service';
import * as publicContentService from '@/services/public/public-content.service';
import type { PublicArticleDetail } from '@/services/public/public-content.service';

vi.mock('@/features/notes/services/note.service', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/notes/services/note.service')>();
  return {
    ...actual,
    fetchNotes: vi.fn(),
    fetchNoteLabels: vi.fn(),
  };
});

class ResizeObserverStub {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

const QUIZ_QUESTION_PROMPT =
  'Tại Kỳ họp lần thứ 47 ở Paris ngày 12/7/2025, UNESCO đã ghi danh Quần thể Yên Tử – Vĩnh Nghiêm – Côn Sơn, Kiếp Bạc theo hai tiêu chí nào?';
const OPTION_CORRECT = 'Tiêu chí (iii) và (vi)';
const OPTION_WRONG = 'Tiêu chí (i) và (iv)';
const FOOTNOTE_TEXT = 'Hồ sơ đề cử chung của Quảng Ninh, Bắc Giang và Hải Dương.';

const SAMPLE_TEXT_BLOCK = {
  id: 'txt-yen-tu-1',
  type: LessonBlockType.TEXT,
  width: BlockWidthType.FULL,
  content: `<p>Di sản Yên Tử có vị trí đặc biệt<sup data-footnote="${FOOTNOTE_TEXT}">※</sup> trên dãy núi Đông Triều.</p>`,
};

const SAMPLE_QUIZ_BLOCK: QuizBlockData = {
  id: 'quiz-yen-tu-1',
  type: LessonBlockType.QUIZ,
  width: BlockWidthType.FULL,
  title: 'Kiểm tra nhanh',
  questions: [
    {
      id: 'q-yen-tu-1',
      type: QuizQuestionType.SINGLE_CHOICE,
      prompt: QUIZ_QUESTION_PROMPT,
      options: [
        { id: 'opt-a', text: OPTION_CORRECT, isCorrect: true },
        { id: 'opt-b', text: OPTION_WRONG, isCorrect: false },
      ],
      explanation: 'Di sản được ghi danh theo tiêu chí văn hóa (iii) và (vi).',
    },
  ],
};

function buildSampleMaterial(): ReadableStudyMaterial {
  const { blocks } = normalizeContentToBlocks([SAMPLE_TEXT_BLOCK, SAMPLE_QUIZ_BLOCK]);
  const compiled = buildLessonTocAndHtml(blocks);
  return {
    kind: ReaderSourceKind.ARTICLE,
    id: 'art-yen-tu',
    slug: 'quan-the-yen-tu',
    title: 'Quần thể di tích và danh thắng Yên Tử',
    compiledHtml: compiled.html,
    interactiveBlocks: collectInteractiveBlocks(blocks),
    tocItems: compiled.tocItems,
    publicHref: '/bai-viet/quan-the-yen-tu',
  };
}

function buildSampleArticle(): PublicArticleDetail {
  return {
    id: 'art-yen-tu',
    slug: 'quan-the-yen-tu',
    title: 'Quần thể di tích và danh thắng Yên Tử',
    summary: 'Di sản thế giới được UNESCO ghi danh năm 2025.',
    coverImageUrl: null,
    coverCaption: null,
    dateLabel: '12/7/2025',
    dateText: '12/7/2025',
    topicId: null,
    startYear: 2025,
    endYear: 2025,
    isFeatured: false,
    category: { id: 'cat-1', name: 'Di sản Văn hóa & UNESCO', slug: 'di-san-unesco', icon: null },
    tags: [],
    metadata: null,
    contentBlocks: [SAMPLE_TEXT_BLOCK, SAMPLE_QUIZ_BLOCK],
    publishedAt: '2025-07-12T00:00:00.000Z',
    updatedAt: '2025-07-12T00:00:00.000Z',
    timelines: [],
    related: [],
    previous: null,
    next: null,
    adjacentTimeline: null,
  };
}

describe('Interactive block islands, footnotes & notes in quick article readers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(noteService.fetchNotes).mockResolvedValue([]);
    vi.mocked(noteService.fetchNoteLabels).mockResolvedValue([]);
    if (!globalThis.ResizeObserver) {
      Object.defineProperty(globalThis, 'ResizeObserver', {
        configurable: true,
        writable: true,
        value: ResizeObserverStub,
      });
    }
    if (!window.matchMedia) {
      Object.defineProperty(window, 'matchMedia', {
        configurable: true,
        value: vi.fn().mockReturnValue({
          matches: false,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
          addListener: vi.fn(),
          removeListener: vi.fn(),
        }),
      });
    }
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('MaterialReaderBody (Mindmap & Sơ đồ AI) gắn Kiểm tra nhanh, popover cước chú ※ và nút Ghi chú', async () => {
    const { container } = render(
      <MaterialReaderBody
        material={buildSampleMaterial()}
        onSelectExcerpt={vi.fn()}
        onCreateBranch={vi.fn()}
      />,
    );

    const startBtn = await screen.findByRole('button', { name: /Làm ngay/i });
    expect(container.querySelector('.hisgo-quiz-list')).toBeNull();

    fireEvent.click(startBtn);
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent(QUIZ_QUESTION_PROMPT);

    fireEvent.click(within(dialog).getByText(OPTION_CORRECT));
    fireEvent.click(within(dialog).getByRole('button', { name: /^Kiểm tra$/i }));
    expect(await within(dialog).findByText(/Chính xác/i)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: /^Đóng$/i }));

    const footnoteEl = container.querySelector('sup[data-footnote]');
    expect(footnoteEl).not.toBeNull();
    expect(footnoteEl?.textContent).toBe('1');
    if (footnoteEl) {
      fireEvent.click(footnoteEl);
    }
    const tooltip = await screen.findByRole('tooltip');
    expect(tooltip).toHaveTextContent(FOOTNOTE_TEXT);

    const noteBtn = screen.getByRole('button', { name: /^Ghi chú$/i });
    fireEvent.click(noteBtn);
    expect(await screen.findByText(/Sổ ghi chú/i)).toBeInTheDocument();
    expect(
      screen.getByRole('complementary', { name: /Sổ ghi chú cá nhân/i }),
    ).toHaveClass('right-0');
  });

  it('HistoricalMapArticleReader (Bản đồ lịch sử) gắn Kiểm tra nhanh, popover cước chú ※ và nút Ghi chú', async () => {
    vi.spyOn(publicContentService, 'fetchPublicArticleClient').mockResolvedValue(
      buildSampleArticle(),
    );

    const { container } = render(
      <HistoricalMapArticleReader slug="quan-the-yen-tu" onBack={vi.fn()} />,
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Quần thể di tích và danh thắng Yên Tử/i })).toBeInTheDocument();
    });

    const startBtn = await screen.findByRole('button', { name: /Làm ngay/i });
    expect(container.querySelector('.hisgo-quiz-list')).toBeNull();

    fireEvent.click(startBtn);
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent(QUIZ_QUESTION_PROMPT);
    expect(within(dialog).getByText(OPTION_CORRECT)).toBeInTheDocument();
    expect(within(dialog).getByText(OPTION_WRONG)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole('button', { name: /^Đóng$/i }));

    const footnoteEl = container.querySelector('sup[data-footnote]');
    expect(footnoteEl).not.toBeNull();
    expect(footnoteEl?.textContent).toBe('1');
    if (footnoteEl) {
      fireEvent.click(footnoteEl);
    }
    const tooltip = await screen.findByRole('tooltip');
    expect(tooltip).toHaveTextContent(FOOTNOTE_TEXT);

    const noteBtn = screen.getByRole('button', { name: /^Ghi chú$/i });
    fireEvent.click(noteBtn);
    expect(await screen.findByText(/Sổ ghi chú/i)).toBeInTheDocument();
    expect(
      screen.getByRole('complementary', { name: /Sổ ghi chú cá nhân/i }),
    ).toHaveClass('left-0');
  });

  it('HistoricalMapDetailDrawer ẩn bằng CSS hidden mà không unmount bài đang đọc', async () => {
    vi.spyOn(publicContentService, 'fetchPublicArticleClient').mockResolvedValue(
      buildSampleArticle(),
    );

    const baseProps = {
      activePin: null,
      pins: [],
      copied: false,
      readingArticleSlug: 'quan-the-yen-tu',
      onSelectPin: vi.fn(),
      onCopyShareLink: vi.fn().mockResolvedValue(undefined),
      onClose: vi.fn(),
    };

    const { rerender, container } = render(
      <HistoricalMapDetailDrawer {...baseProps} open />,
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Quần thể di tích và danh thắng Yên Tử/i })).toBeInTheDocument();
    });

    const aside = container.querySelector('aside[data-tour="map-detail-drawer"]');
    expect(aside).not.toBeNull();
    expect(aside).toHaveClass('flex');
    expect(aside).not.toHaveClass('hidden');

    rerender(<HistoricalMapDetailDrawer {...baseProps} open={false} />);
    const hiddenAside = container.querySelector('aside[data-tour="map-detail-drawer"]');
    expect(hiddenAside).toBe(aside);
    expect(hiddenAside).toHaveClass('hidden');
    expect(hiddenAside).not.toHaveClass('flex');

    rerender(<HistoricalMapDetailDrawer {...baseProps} open />);
    const reopenedAside = container.querySelector('aside[data-tour="map-detail-drawer"]');
    expect(reopenedAside).toBe(aside);
    expect(reopenedAside).toHaveClass('flex');
    expect(publicContentService.fetchPublicArticleClient).toHaveBeenCalledTimes(1);
  });
});

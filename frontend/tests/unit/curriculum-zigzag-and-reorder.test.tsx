import React from 'react';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ContentStatus, LearningPathType } from '@/constants/enums';
import type {
  ChapterItem,
  ChapterLessonItem,
  LearningPathItem,
} from '@/services/entities/learner.service';
import type { LessonItem } from '@/types/models';

const putMock = vi.fn().mockResolvedValue({});

vi.mock('@/services/api', () => {
  const apiMock = {
    put: (...args: unknown[]) => putMock(...args),
  };
  return {
    default: apiMock,
    api: apiMock,
    parsePaginatedResponse: (v: unknown) => v,
    extractErrorMessage: (e: unknown) => String(e),
  };
});

vi.mock('@/features/public-curriculum/components/CurriculumTrackCarouselSelector', () => ({
  CurriculumTrackCarouselSelector: () => <div data-testid="track-carousel" />,
}));

vi.mock('@/features/topics/components/TopicEditor', () => ({
  TopicPicker: () => <div data-testid="topic-picker" />,
}));

import { LearningPathApiService } from '@/services/entities/learner.service';
import { CurriculumZigZagWorkspace } from '@/features/public-curriculum/components/CurriculumZigZagWorkspace';
import { AddLessonsToChapterModal } from '@/features/curriculum/components/studio/AddLessonsToChapterModal';

function makeChapterLesson(
  id: string,
  title: string,
  slug: string,
): ChapterLessonItem['lesson'] {
  return {
    id,
    title,
    slug,
    status: ContentStatus.PUBLISHED,
  };
}

function makeLesson(id: string, title: string, slug: string): LessonItem {
  return {
    id,
    title,
    slug,
    status: ContentStatus.PUBLISHED,
  } as LessonItem;
}

describe('LearningPathApiService.reorderChapterLessons', () => {
  beforeEach(() => {
    putMock.mockClear();
  });

  it('gửi đúng payload { items: [{ lessonId, displayOrder }] } khớp DTO Backend', async () => {
    await LearningPathApiService.reorderChapterLessons('ch-1', ['l1', 'l2']);

    expect(putMock).toHaveBeenCalledTimes(1);
    expect(putMock).toHaveBeenCalledWith(
      '/learning-paths/chapters/ch-1/lessons/reorder',
      {
        items: [
          { lessonId: 'l1', displayOrder: 1 },
          { lessonId: 'l2', displayOrder: 2 },
        ],
      },
    );
  });
});

describe('CurriculumZigZagWorkspace grouped by chapter', () => {
  it('hiển thị tách theo từng chương, đánh số lại từ 01 và ẩn chữ KHÓA dưới số thứ tự', () => {
    const prereqPath: LearningPathItem = {
      id: 'path-1',
      title: 'qw',
      slug: 'qw',
      pathType: LearningPathType.CHRONOLOGICAL,
      isSequential: true,
      displayOrder: 1,
      status: ContentStatus.PUBLISHED,
      stageOrder: 1,
      createdAt: '2026-12-30T00:00:00Z',
      updatedAt: '2026-12-30T00:00:00Z',
      chapters: [
        {
          id: 'ch-p1',
          learningPathId: 'path-1',
          title: 'Khởi đầu',
          slug: 'khoi-dau',
          displayOrder: 1,
          status: ContentStatus.PUBLISHED,
          chapterLessons: [
            {
              id: 'cl-p1',
              chapterId: 'ch-p1',
              lessonId: 'l-p1',
              displayOrder: 1,
              lesson: makeChapterLesson('l-p1', 'Bài tiên quyết', 'bai-tien-quyet'),
            },
          ],
          chapterQuizzes: [],
        },
      ],
    };

    const lockedStage: LearningPathItem = {
      id: 'path-2',
      title: 'hj',
      slug: 'hj',
      pathType: LearningPathType.CHRONOLOGICAL,
      isSequential: true,
      displayOrder: 2,
      status: ContentStatus.PUBLISHED,
      stageOrder: 2,
      prerequisitePathId: 'path-1',
      createdAt: '2026-12-30T00:00:00Z',
      updatedAt: '2026-12-30T00:00:00Z',
      chapters: [
        {
          id: 'ch-1',
          learningPathId: 'path-2',
          title: '12',
          slug: '12',
          displayOrder: 1,
          status: ContentStatus.PUBLISHED,
          chapterLessons: [
            {
              id: 'cl-1',
              chapterId: 'ch-1',
              lessonId: 'l-1',
              displayOrder: 1,
              lesson: makeChapterLesson('l-1', 'Cách mạng Tháng Tám', 'cmtt'),
            },
            {
              id: 'cl-2',
              chapterId: 'ch-1',
              lessonId: 'l-2',
              displayOrder: 2,
              lesson: makeChapterLesson('l-2', 'Hội nghị Trung ương 8', 'hntu8'),
            },
          ],
          chapterQuizzes: [],
        },
        {
          id: 'ch-2',
          learningPathId: 'path-2',
          title: 'ok',
          slug: 'ok',
          displayOrder: 2,
          status: ContentStatus.PUBLISHED,
          chapterLessons: [
            {
              id: 'cl-3',
              chapterId: 'ch-2',
              lessonId: 'l-3',
              displayOrder: 1,
              lesson: makeChapterLesson('l-3', 'Cộng đồng ASEAN', 'asean'),
            },
            {
              id: 'cl-4',
              chapterId: 'ch-2',
              lessonId: 'l-4',
              displayOrder: 2,
              lesson: makeChapterLesson('l-4', 'Triều Nguyễn', 'trieu-nguyen'),
            },
          ],
          chapterQuizzes: [],
        },
      ],
    };

    render(
      <CurriculumZigZagWorkspace
        tracks={[]}
        activeTrackId={null}
        paths={[prereqPath, lockedStage]}
        selectedPathId="path-2"
        loggedIn={true}
        onSelectTrack={vi.fn()}
        onSelectPath={vi.fn()}
        isCompleted={() => false}
        isEnrolled={() => false}
        isQuizPassed={() => false}
        bestQuizScores={{}}
        onEnroll={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    expect(screen.getByText('Chương 1. 12')).toBeInTheDocument();
    expect(screen.getByText('Chương 2. ok')).toBeInTheDocument();
    expect(screen.getAllByText('· 0/2 bài')).toHaveLength(2);
    expect(screen.getAllByText('01')).toHaveLength(2);
    expect(screen.getAllByText('02')).toHaveLength(2);
    expect(
      screen.getByText(/Hoàn thành toàn bộ bài học hoặc đậu bài vượt cấp của "qw"/),
    ).toBeInTheDocument();
    expect(screen.queryByText('Hoàn thành chặng trước để mở')).not.toBeInTheDocument();
    expect(screen.getAllByText('Chưa mở khóa')).toHaveLength(4);
    expect(screen.getAllByText('KHÓA')).toHaveLength(1); // chỉ còn badge ở cột trái sidebar chặng hj
  });
});

describe('AddLessonsToChapterModal locked lessons', () => {
  it('khóa bài đã thêm trong chương (badge Đã thêm) và bài thuộc chương khác trong cùng lộ trình', () => {
    const chapter: ChapterItem = {
      id: 'ch-1',
      learningPathId: 'path-1',
      title: 'Chương 1',
      slug: 'ch-1',
      displayOrder: 1,
      status: ContentStatus.DRAFT,
      chapterLessons: [],
      chapterQuizzes: [],
    };
    const l1 = makeLesson('l-1', 'Bài đã thêm', 'bai-da-them');
    const l2 = makeLesson('l-2', 'Bài ở chương khác', 'bai-o-chuong-khac');
    const l3 = makeLesson('l-3', 'Bài ở chặng khác cùng mạch', 'bai-o-chang-khac');
    const l4 = makeLesson('l-4', 'Bài chưa gắn', 'bai-chua-gan');

    render(
      <AddLessonsToChapterModal
        isOpen={true}
        chapter={chapter}
        onClose={vi.fn()}
        quickCreateTitle=""
        onQuickCreateTitleChange={vi.fn()}
        quickCreateTopic={null}
        onQuickCreateTopicChange={vi.fn()}
        onQuickCreate={vi.fn()}
        isQuickCreating={false}
        allLessons={[l1, l2, l3, l4]}
        searchTerm=""
        onSearchChange={vi.fn()}
        filteredLessons={[l1, l2, l3, l4]}
        existingLessonIds={new Set(['l-1'])}
        otherChapterTitleByLessonId={
          new Map([
            ['l-2', 'chương: Chương 2'],
            ['l-3', 'chặng: Chặng 1 · Chương 1'],
          ])
        }
        selectedLessonIds={[]}
        onToggleLesson={vi.fn()}
        onMoveSelectedLesson={vi.fn()}
        onConfirm={vi.fn()}
        actionLoading={false}
      />,
    );

    const checkboxes = screen.getAllByRole('checkbox');
    expect(checkboxes[0]).toBeChecked();
    expect(checkboxes[0]).toBeDisabled();
    expect(screen.getByText('Đã thêm')).toBeInTheDocument();

    expect(checkboxes[1]).not.toBeChecked();
    expect(checkboxes[1]).toBeDisabled();
    expect(screen.getByText('Đã có ở chương: Chương 2')).toBeInTheDocument();

    expect(checkboxes[2]).not.toBeChecked();
    expect(checkboxes[2]).toBeDisabled();
    expect(screen.getByText('Đã có ở chặng: Chặng 1 · Chương 1')).toBeInTheDocument();

    expect(checkboxes[3]).not.toBeChecked();
    expect(checkboxes[3]).not.toBeDisabled();

    expect(screen.getByRole('button', { name: 'Xác nhận thêm vào chương' })).toBeDisabled();
  });
});

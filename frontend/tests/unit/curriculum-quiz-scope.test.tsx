import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ContentStatus, LearningPathType, QuizScope } from '@/constants/enums';
import type { LearningPathItem } from '@/services/entities/learner.service';
import type { StandaloneQuizItem } from '@/services/entities/quiz.service';
import { collectUsedQuizzesInScope } from '@/features/curriculum/components/studio/curriculum-quiz-scope.util';
import { ChapterQuizSelectionEditor } from '@/features/curriculum/components/studio/ChapterQuizzesModal';
import { LearningPathFormModal } from '@/features/curriculum/components/studio/LearningPathFormModal';
import { buildStageExamTreeNodes } from '@/features/curriculum/components/studio/LearningPathPickers';

function makeQuiz(id: string, title: string, scope = QuizScope.CURRICULUM): StandaloneQuizItem {
  return {
    id,
    title,
    scope,
    questionCount: 10,
    passingScorePercent: 70,
    timeLimitMinutes: 15,
  } as StandaloneQuizItem;
}

const TRACK_PATHS: LearningPathItem[] = [
  {
    id: 'path-1',
    title: 'Chặng 1',
    slug: 'chang-1',
    trackId: 'track-1',
    pathType: LearningPathType.CHRONOLOGICAL,
    isSequential: true,
    displayOrder: 1,
    stageOrder: 1,
    status: ContentStatus.PUBLISHED,
    stageExamQuizId: 'quiz-exam-1',
    createdAt: '2026-12-30T00:00:00Z',
    updatedAt: '2026-12-30T00:00:00Z',
    chapters: [
      {
        id: 'ch-1',
        learningPathId: 'path-1',
        title: 'Chương 1',
        slug: 'chuong-1',
        displayOrder: 1,
        status: ContentStatus.PUBLISHED,
        chapterLessons: [],
        chapterQuizzes: [
          {
            id: 'cq-1',
            chapterId: 'ch-1',
            quizId: 'quiz-ch-1',
            displayOrder: 1,
            isRequired: true,
          },
        ],
      },
    ],
  },
  {
    id: 'path-2',
    title: 'Chặng 2',
    slug: 'chang-2',
    trackId: 'track-1',
    pathType: LearningPathType.CHRONOLOGICAL,
    isSequential: true,
    displayOrder: 2,
    stageOrder: 2,
    status: ContentStatus.DRAFT,
    createdAt: '2026-12-30T00:00:00Z',
    updatedAt: '2026-12-30T00:00:00Z',
    chapters: [
      {
        id: 'ch-2',
        learningPathId: 'path-2',
        title: 'Chương 2',
        slug: 'chuong-2',
        displayOrder: 1,
        status: ContentStatus.DRAFT,
        chapterLessons: [],
        chapterQuizzes: [
          {
            id: 'cq-2',
            chapterId: 'ch-2',
            quizId: 'quiz-ch-2',
            displayOrder: 1,
            isRequired: true,
          },
        ],
      },
    ],
  },
  {
    id: 'path-other-track',
    title: 'Mạch khác',
    slug: 'mach-khac',
    trackId: 'track-2',
    pathType: LearningPathType.CHRONOLOGICAL,
    isSequential: false,
    displayOrder: 1,
    stageOrder: 1,
    status: ContentStatus.PUBLISHED,
    stageExamQuizId: 'quiz-other-track',
    createdAt: '2026-12-30T00:00:00Z',
    updatedAt: '2026-12-30T00:00:00Z',
    chapters: [],
  },
];

describe('collectUsedQuizzesInScope', () => {
  it('chặn trùng cả đề vượt cấp lẫn đề chương trong cùng mạch nhưng cho phép tái sử dụng ở mạch khác', () => {
    const usedForCh2 = collectUsedQuizzesInScope(TRACK_PATHS, {
      pathId: 'path-2',
      trackId: 'track-1',
      excludeChapterId: 'ch-2',
    });

    expect(usedForCh2.get('quiz-exam-1')).toBe('đề vượt cấp: Chặng 1');
    expect(usedForCh2.get('quiz-ch-1')).toBe('chặng: Chặng 1 · Chương 1');
    expect(usedForCh2.has('quiz-ch-2')).toBe(false);
    expect(usedForCh2.has('quiz-other-track')).toBe(false);
  });

  it('khi sửa đề vượt cấp của Chặng 1 thì không tự khóa chính nó nhưng khóa các đề chương & đề vượt cấp khác', () => {
    const usedForExam1 = collectUsedQuizzesInScope(TRACK_PATHS, {
      pathId: 'path-1',
      trackId: 'track-1',
      excludeStageExamPathId: 'path-1',
    });

    expect(usedForExam1.has('quiz-exam-1')).toBe(false);
    expect(usedForExam1.get('quiz-ch-1')).toBe('chương: Chương 1');
    expect(usedForExam1.get('quiz-ch-2')).toBe('chặng: Chặng 2 · Chương 2');
  });
});

describe('buildStageExamTreeNodes & ChapterQuizSelectionEditor', () => {
  it('khóa các node đề thi đã dùng trong cùng mạch kèm lý do', () => {
    const usedMap = new Map([['q-used', 'đề vượt cấp: Chặng 1']]);
    const tree = buildStageExamTreeNodes(
      [makeQuiz('q-used', 'Đề 1'), makeQuiz('q-free', 'Đề 2')],
      usedMap,
    );

    const children = tree[0]?.children ?? [];
    expect(children[0]).toMatchObject({
      id: 'q-used',
      selectable: false,
      disabled: true,
      hint: 'Đã dùng ở đề vượt cấp: Chặng 1',
    });
    expect(children[1]).toMatchObject({
      id: 'q-free',
      selectable: true,
    });
  });

  it('khóa checkbox và hiện nhãn trong ChapterQuizSelectionEditor khi đề đã gắn ở chỗ khác cùng mạch', () => {
    render(
      <ChapterQuizSelectionEditor
        availableQuizzes={[
          makeQuiz('q-used', 'Đề đã dùng'),
          makeQuiz('q-free', 'Đề còn trống'),
        ]}
        selectedItems={[]}
        usedQuizLabels={new Map([['q-used', 'chặng: Chặng 1 · Chương 1']])}
        onChange={vi.fn()}
      />,
    );

    const checkboxes = screen.getAllByRole('checkbox');
    expect(checkboxes[0]).toBeDisabled();
    expect(screen.getByText('Đã dùng ở chặng: Chặng 1 · Chương 1')).toBeInTheDocument();
    expect(checkboxes[1]).not.toBeDisabled();
  });
});

describe('LearningPathFormModal stage exam visibility', () => {
  it('hiển thị trực tiếp mục Bài kiểm tra cuối chặng (thi vượt cấp) ngay ngoài form chính', () => {
    render(
      <LearningPathFormModal
        isOpen={true}
        heading="Thêm chặng mới"
        title=""
        onTitleChange={vi.fn()}
        description=""
        onDescriptionChange={vi.fn()}
        trackId="track-1"
        onTrackIdChange={vi.fn()}
        availableTracks={[]}
        stageExamQuizId=""
        onStageExamQuizIdChange={vi.fn()}
        availableQuizzes={[makeQuiz('q-1', 'Đề vượt cấp 1')]}
        allPathsForQuizScope={TRACK_PATHS}
        onClose={vi.fn()}
        onSubmit={vi.fn()}
        submitLabel="Thêm chặng"
        submitLoadingLabel="Đang tạo..."
        loading={false}
      />,
    );

    expect(
      screen.getByText('Bài kiểm tra cuối chặng (thi vượt cấp)'),
    ).toBeInTheDocument();
  });
});

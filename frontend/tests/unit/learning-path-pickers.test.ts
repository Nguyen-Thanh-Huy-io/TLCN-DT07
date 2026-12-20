import { describe, expect, it } from 'vitest';
import {
  ContentStatus,
  LearningPathType,
  QuizScope,
  QuizStatusEnum,
} from '@/constants/enums';
import type {
  CurriculumTrackItem,
  LearningPathItem,
} from '@/services/entities/learner.service';
import type { StandaloneQuizItem } from '@/services/entities/quiz.service';
import {
  buildPrerequisitePathTreeNodes,
  buildStageExamTreeNodes,
  buildTrackPickerNodes,
  collectDependentPathIds,
} from '@/features/curriculum/components/studio/LearningPathPickers';

const TRACKS: CurriculumTrackItem[] = [
  {
    id: 't1',
    title: 'Lịch sử Việt Nam Cổ – Trung đại',
    slug: 'lich-su-viet-nam-co-trung-dai',
    status: ContentStatus.PUBLISHED,
    displayOrder: 1,
  },
  {
    id: 't2',
    title: 'Việt Nam Cận – Hiện đại',
    slug: 'viet-nam-can-hien-dai',
    status: ContentStatus.PUBLISHED,
    displayOrder: 2,
  },
];

function makePath(overrides: Partial<LearningPathItem>): LearningPathItem {
  return {
    id: 'p-default',
    title: 'Lộ trình mẫu',
    slug: 'lo-trinh-mau',
    status: ContentStatus.PUBLISHED,
    isSequential: true,
    displayOrder: 1,
    pathType: LearningPathType.CHRONOLOGICAL,
    chapters: [],
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    ...overrides,
  };
}

function makeQuiz(
  overrides: Partial<StandaloneQuizItem>,
): StandaloneQuizItem {
  return {
    id: 'q-default',
    title: 'Đề mẫu',
    description: null,
    scope: QuizScope.PRACTICE,
    timeLimitMinutes: 30,
    passingScorePercent: 70,
    questionCount: 10,
    questions: [],
    status: QuizStatusEnum.ACTIVE,
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
    ...overrides,
  };
}

describe('LearningPathPickers tree builders', () => {
  it('buildTrackPickerNodes gắn nhãn số thứ tự Mạch 01, 02...', () => {
    const nodes = buildTrackPickerNodes(TRACKS);
    expect(nodes).toEqual([
      {
        id: 't1',
        label: 'Mạch 01 · Lịch sử Việt Nam Cổ – Trung đại',
        selectable: true,
      },
      {
        id: 't2',
        label: 'Mạch 02 · Việt Nam Cận – Hiện đại',
        selectable: true,
      },
    ]);
  });

  it('buildPrerequisitePathTreeNodes ưu tiên mạch đang chọn, bỏ THEMATIC và gom chặng chưa gắn mạch', () => {
    const paths: LearningPathItem[] = [
      makePath({
        id: 'p-t1-b',
        title: 'Bắc thuộc',
        trackId: 't1',
        stageOrder: 2,
      }),
      makePath({
        id: 'p-t1-a',
        title: 'Hùng Vương',
        trackId: 't1',
        stageOrder: 1,
      }),
      makePath({
        id: 'p-t2-a',
        title: 'Kháng chiến chống Pháp',
        trackId: 't2',
        stageOrder: 1,
      }),
      makePath({
        id: 'p-thematic',
        title: 'Chuyên đề Di sản',
        pathType: LearningPathType.THEMATIC,
      }),
      makePath({
        id: 'p-free',
        title: 'Chặng lẻ tự do',
        trackId: null,
        stageOrder: 1,
      }),
    ];

    const nodes = buildPrerequisitePathTreeNodes(paths, TRACKS, 't2');
    expect(nodes.map((n) => n.label)).toEqual([
      'Mạch 02 · Việt Nam Cận – Hiện đại',
      'Mạch 01 · Lịch sử Việt Nam Cổ – Trung đại',
      'Chưa gắn mạch',
    ]);
    expect(nodes.every((n) => n.selectable === false)).toBe(true);
    expect(nodes[1].children?.map((c) => c.label)).toEqual([
      '01. Hùng Vương',
      '02. Bắc thuộc',
    ]);
    expect(nodes[2].children?.map((c) => c.id)).toEqual(['p-free']);
  });

  it('buildStageExamTreeNodes tách đề chương trình học và đề luyện tập thuần tiếng Việt', () => {
    const quizzes: StandaloneQuizItem[] = [
      makeQuiz({
        id: 'q-practice',
        title: 'Ôn tập Tổng hợp',
        scope: QuizScope.PRACTICE,
        questionCount: 15,
        passingScorePercent: 60,
      }),
      makeQuiz({
        id: 'q-curr',
        title: 'Thi cuối chặng 01',
        scope: QuizScope.CURRICULUM,
        questionCount: 20,
        passingScorePercent: 75,
      }),
    ];

    const nodes = buildStageExamTreeNodes(quizzes);
    expect(nodes.map((n) => n.label)).toEqual([
      'Đề kiểm tra chương trình học',
      'Đề luyện tập',
    ]);
    expect(nodes[0].children?.[0].label).toBe(
      'Thi cuối chặng 01 (20 câu · đạt 75%)',
    );
    expect(nodes[1].children?.[0].label).toBe(
      'Ôn tập Tổng hợp (15 câu · đạt 60%)',
    );
  });

  it('collectDependentPathIds và excludePathId chặn chọn chính lộ trình đó lẫn các chặng hậu duệ A->B->C', () => {
    const chain: LearningPathItem[] = [
      makePath({
        id: 'p-a',
        title: 'Chặng A',
        trackId: 't1',
        stageOrder: 1,
        prerequisitePathId: null,
      }),
      makePath({
        id: 'p-b',
        title: 'Chặng B',
        trackId: 't1',
        stageOrder: 2,
        prerequisitePathId: 'p-a',
      }),
      makePath({
        id: 'p-c',
        title: 'Chặng C',
        trackId: 't1',
        stageOrder: 3,
        prerequisitePathId: 'p-b',
      }),
      makePath({
        id: 'p-d',
        title: 'Chặng D',
        trackId: 't2',
        stageOrder: 1,
        prerequisitePathId: null,
      }),
    ];

    expect(Array.from(collectDependentPathIds(chain, 'p-a')).sort()).toEqual([
      'p-a',
      'p-b',
      'p-c',
    ]);

    const nodesForA = buildPrerequisitePathTreeNodes(chain, TRACKS, 't1', 'p-a');
    expect(nodesForA.map((n) => n.id)).toEqual(['track:t2']);
    expect(nodesForA[0].children?.map((c) => c.id)).toEqual(['p-d']);
  });
});

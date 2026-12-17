import { describe, expect, it } from 'vitest';
import { ContentStatus, DifficultyLevel } from '@/constants/enums';
import {
  CurriculumNodeType,
  type CurriculumLessonNode,
  type CurriculumTopicNode,
} from '@/types/models';
import {
  countRecursiveTopicStats,
  findNodeAncestorPath,
  formatLessonMetaLine,
} from '@/features/curriculum/utils/curriculum-metrics.util';

function makeLesson(
  id: string,
  overrides: Partial<CurriculumLessonNode> = {},
): CurriculumLessonNode {
  return {
    id,
    type: CurriculumNodeType.LESSON,
    name: `Bài ${id}`,
    title: `Bài ${id}`,
    topicId: 'topic-default',
    orderIndex: 1,
    difficulty: DifficultyLevel.MEDIUM,
    status: ContentStatus.PUBLISHED,
    hasQuiz: false,
    ...overrides,
  };
}

function makeTopic(
  id: string,
  overrides: Partial<CurriculumTopicNode> = {},
): CurriculumTopicNode {
  return {
    id,
    type: CurriculumNodeType.TOPIC,
    name: `Chủ đề ${id}`,
    orderIndex: 1,
    isSequential: false,
    status: ContentStatus.PUBLISHED,
    lessons: [],
    subTopics: [],
    children: [],
    ...overrides,
  };
}

describe('curriculum-metrics.util', () => {
  it('đếm đệ quy tổng số bài và bài có Quiz qua nhiều tầng chuyên đề', () => {
    const leafA = makeTopic('leaf-a', {
      lessons: [
        makeLesson('l1', { hasQuiz: true }),
        makeLesson('l2', { hasQuiz: false }),
      ],
    });
    const leafB = makeTopic('leaf-b', {
      lessons: [makeLesson('l3', { hasQuiz: true })],
    });
    const branch = makeTopic('branch-ancient', {
      lessons: [],
      subTopics: [leafA, leafB],
      children: [leafA, leafB],
    });
    const root = makeTopic('root-vn', {
      lessons: [makeLesson('l0', { hasQuiz: false })],
      subTopics: [branch],
      children: [branch],
    });

    const branchStats = countRecursiveTopicStats(branch);
    expect(branchStats.directLessons).toBe(0);
    expect(branchStats.totalLessons).toBe(3);
    expect(branchStats.totalQuizLessons).toBe(2);
    expect(branchStats.directSubTopics).toBe(2);

    const rootStats = countRecursiveTopicStats(root);
    expect(rootStats.directLessons).toBe(1);
    expect(rootStats.totalLessons).toBe(4);
    expect(rootStats.totalQuizLessons).toBe(2);
    expect(rootStats.totalDescendantTopics).toBe(3);
  });

  it('không hiển thị "+ XP" rỗng khi xpReward không hợp lệ và tìm đúng tổ tiên N cấp', () => {
    expect(formatLessonMetaLine(undefined, undefined)).toBe('~10 phút');
    expect(formatLessonMetaLine(12, 0)).toBe('~12 phút');
    expect(formatLessonMetaLine(15, 25)).toBe('~15 phút · +25 XP');

    const targetLesson = makeLesson('deep-lesson', { topicId: 'leaf' });
    const leaf = makeTopic('leaf', { lessons: [targetLesson] });
    const mid = makeTopic('mid', { subTopics: [leaf], children: [leaf] });
    const root = makeTopic('root', { subTopics: [mid], children: [mid] });

    expect(findNodeAncestorPath(targetLesson, [root]).map((n) => n.id)).toEqual([
      'root',
      'mid',
      'leaf',
      'deep-lesson',
    ]);
    expect(findNodeAncestorPath(leaf, [root]).map((n) => n.id)).toEqual([
      'root',
      'mid',
      'leaf',
    ]);
  });
});

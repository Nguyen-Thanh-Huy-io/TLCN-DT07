import {
  AnyCurriculumNode,
  CurriculumNodeType,
  CurriculumTopicNode,
} from '@/types/models';

export interface RecursiveTopicStats {
  readonly directLessons: number;
  readonly totalLessons: number;
  readonly directQuizLessons: number;
  readonly totalQuizLessons: number;
  readonly directSubTopics: number;
  readonly totalDescendantTopics: number;
}

const DEFAULT_READ_MINUTES = 10;

function getChildTopics(topic: CurriculumTopicNode): CurriculumTopicNode[] {
  return topic.subTopics || topic.children || [];
}

/**
 * Đếm đệ quy số bài học, bài có Quiz và chủ đề trực thuộc trong toàn nhánh
 * (an toàn trước tham chiếu vòng), tránh lỗi hiển thị "0 bài" ở chủ đề cha.
 */
export function countRecursiveTopicStats(
  topic: CurriculumTopicNode,
): RecursiveTopicStats {
  const visited = new Set<string>();

  const aggregate = (
    node: CurriculumTopicNode,
  ): { lessons: number; quizLessons: number; descendants: number } => {
    if (visited.has(node.id)) {
      return { lessons: 0, quizLessons: 0, descendants: 0 };
    }
    visited.add(node.id);

    const ownLessons = node.lessons ?? [];
    const children = getChildTopics(node);
    let lessons = ownLessons.length;
    let quizLessons = ownLessons.filter((l) => Boolean(l.hasQuiz)).length;
    let descendants = children.length;

    for (const child of children) {
      const sub = aggregate(child);
      lessons += sub.lessons;
      quizLessons += sub.quizLessons;
      descendants += sub.descendants;
    }

    return { lessons, quizLessons, descendants };
  };

  visited.add(topic.id);
  const ownLessons = topic.lessons ?? [];
  const children = getChildTopics(topic);
  const directLessons = ownLessons.length;
  const directQuizLessons = ownLessons.filter((l) => Boolean(l.hasQuiz)).length;

  let totalLessons = directLessons;
  let totalQuizLessons = directQuizLessons;
  let totalDescendantTopics = children.length;

  for (const child of children) {
    const sub = aggregate(child);
    totalLessons += sub.lessons;
    totalQuizLessons += sub.quizLessons;
    totalDescendantTopics += sub.descendants;
  }

  return {
    directLessons,
    totalLessons,
    directQuizLessons,
    totalQuizLessons,
    directSubTopics: children.length,
    totalDescendantTopics,
  };
}

/** Định dạng dòng thông tin thời lượng đọc + thưởng XP (chỉ hiện XP khi > 0). */
export function formatLessonMetaLine(
  estimatedReadMinutes?: number | null,
  xpReward?: number | null,
): string {
  const minutes =
    typeof estimatedReadMinutes === 'number' && estimatedReadMinutes > 0
      ? estimatedReadMinutes
      : DEFAULT_READ_MINUTES;
  const base = `~${minutes} phút`;
  if (typeof xpReward === 'number' && xpReward > 0) {
    return `${base} · +${xpReward} XP`;
  }
  return base;
}

/** Tìm đường dẫn tổ tiên đầy đủ (N cấp) từ nút gốc tới topic hoặc lesson đang chọn. */
export function findNodeAncestorPath(
  target: AnyCurriculumNode,
  tree: readonly CurriculumTopicNode[],
): AnyCurriculumNode[] {
  const dfs = (
    nodes: readonly CurriculumTopicNode[],
    trail: AnyCurriculumNode[],
  ): AnyCurriculumNode[] | null => {
    for (const node of nodes) {
      const nextTrail = [...trail, node];
      if (target.type === CurriculumNodeType.TOPIC && node.id === target.id) {
        return nextTrail;
      }
      if (target.type === CurriculumNodeType.LESSON) {
        const matchedLesson = (node.lessons ?? []).find(
          (l) => l.id === target.id,
        );
        if (matchedLesson) {
          return [...nextTrail, matchedLesson];
        }
      }
      const found = dfs(getChildTopics(node), nextTrail);
      if (found) return found;
    }
    return null;
  };

  return dfs(tree, []) ?? [target];
}

import type { LearningPathItem } from '@/services/entities/learner.service';
import { pathLessons } from '../components/hub/HubReaderParts';

export interface CurriculumTrackGroup {
  id: string;
  title: string;
  description: string;
  coverImageUrl: string | null;
  paths: LearningPathItem[];
  totalStages: number;
  totalChapters: number;
  totalLessons: number;
  completedLessons: number;
  progressPercent: number;
  isCompleted: boolean;
  isEnrolled: boolean;
}

export interface GroupPathsOptions {
  isCompleted?: (lessonId: string) => boolean;
  isEnrolled?: (pathId: string) => boolean;
}

function buildPathGraph(paths: LearningPathItem[]): {
  pathMap: Map<string, LearningPathItem>;
  childrenMap: Map<string, string[]>;
  rootIds: string[];
} {
  const pathMap = new Map<string, LearningPathItem>();
  const childrenMap = new Map<string, string[]>();
  const hasParentInSet = new Set<string>();

  for (const path of paths) {
    pathMap.set(path.id, path);
    childrenMap.set(path.id, []);
  }
  for (const path of paths) {
    if (path.prerequisitePathId && pathMap.has(path.prerequisitePathId)) {
      childrenMap.get(path.prerequisitePathId)?.push(path.id);
      hasParentInSet.add(path.id);
    }
  }

  const rootIds = paths.filter((p) => !hasParentInSet.has(p.id)).map((p) => p.id);
  rootIds.sort((a, b) => {
    const pathA = pathMap.get(a);
    const pathB = pathMap.get(b);
    const orderA = pathA?.track?.displayOrder ?? pathA?.displayOrder ?? 0;
    const orderB = pathB?.track?.displayOrder ?? pathB?.displayOrder ?? 0;
    return orderA - orderB;
  });

  return { pathMap, childrenMap, rootIds };
}

function collectTrackPathsBfs(
  rootId: string,
  pathMap: Map<string, LearningPathItem>,
  childrenMap: Map<string, string[]>,
  visited: Set<string>,
): LearningPathItem[] {
  const trackPaths: LearningPathItem[] = [];
  const queue: string[] = [rootId];

  while (queue.length > 0) {
    const currentId = queue.shift()!;
    if (visited.has(currentId)) continue;
    visited.add(currentId);

    const item = pathMap.get(currentId);
    if (item) trackPaths.push(item);

    const sortedChildIds = (childrenMap.get(currentId) || [])
      .map((id) => pathMap.get(id))
      .filter((p): p is LearningPathItem => Boolean(p))
      .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0))
      .map((p) => p.id);

    for (const childId of sortedChildIds) {
      if (!visited.has(childId)) queue.push(childId);
    }
  }
  return trackPaths;
}

function resolveTrackTitle(rootPath: LearningPathItem, stageCount: number): string {
  const raw = rootPath.track?.title || rootPath.title;
  if (!rootPath.track?.title && stageCount > 1 && !raw.toLowerCase().startsWith('mạch')) {
    return `Mạch tiến trình: ${rootPath.title}`;
  }
  return raw;
}

function buildTrackGroup(
  trackPaths: LearningPathItem[],
  isCompleted: (lessonId: string) => boolean,
  isEnrolled: (pathId: string) => boolean,
  fallbackDescription?: string,
): CurriculumTrackGroup {
  const rootPath = trackPaths[0];
  let totalChapters = 0;
  let totalLessons = 0;
  let completedLessons = 0;
  let enrolledInTrack = false;

  for (const p of trackPaths) {
    totalChapters += (p.chapters || []).length;
    const lessons = pathLessons(p);
    totalLessons += lessons.length;
    completedLessons += lessons.filter((l) => isCompleted(l.id)).length;
    if (isEnrolled(p.id)) enrolledInTrack = true;
  }

  const progressPercent = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;
  const trackDescription =
    rootPath.track?.description ||
    rootPath.description ||
    fallbackDescription ||
    `Hành trình gồm ${trackPaths.length} giai đoạn nối tiếp theo trình tự niên biểu lịch sử.`;

  return {
    id: rootPath.track?.id || rootPath.id,
    title: resolveTrackTitle(rootPath, trackPaths.length),
    description: trackDescription,
    coverImageUrl: rootPath.coverImageUrl || null,
    paths: trackPaths,
    totalStages: trackPaths.length,
    totalChapters,
    totalLessons,
    completedLessons,
    progressPercent,
    isCompleted: totalLessons > 0 && completedLessons === totalLessons,
    isEnrolled: enrolledInTrack,
  };
}

/**
 * Phân nhóm danh sách các LearningPath có pathType = CHRONOLOGICAL thành các Mạch tiến trình (Tracks).
 * Thuật toán:
 * 1. Dựng đồ thị liên kết theo prerequisitePathId.
 * 2. Tìm các nút gốc (Root) của từng chuỗi (không có prerequisite hoặc trỏ ra ngoài danh sách).
 * 3. Duyệt theo thứ tự tuần tự để thu thập chuỗi các giai đoạn (Stages) của từng mạch.
 * 4. Tính toán chỉ số thống kê (số chặng, số chương, số bài, % hoàn thành) cho từng mạch.
 */
export function groupPathsIntoTracks(
  paths: LearningPathItem[],
  options: GroupPathsOptions = {},
): CurriculumTrackGroup[] {
  if (!paths || paths.length === 0) return [];

  const { isCompleted = () => false, isEnrolled = () => false } = options;
  const { pathMap, childrenMap, rootIds } = buildPathGraph(paths);
  const visited = new Set<string>();
  const tracks: CurriculumTrackGroup[] = [];

  for (const rootId of rootIds) {
    if (visited.has(rootId)) continue;
    const trackPaths = collectTrackPathsBfs(rootId, pathMap, childrenMap, visited);
    if (trackPaths.length > 0) {
      tracks.push(buildTrackGroup(trackPaths, isCompleted, isEnrolled));
    }
  }

  // Đảm bảo không sót path nào do đồ thị có chu trình bất thường
  for (const path of paths) {
    if (!visited.has(path.id)) {
      visited.add(path.id);
      tracks.push(
        buildTrackGroup([path], isCompleted, isEnrolled, 'Lộ trình tiến trình lịch sử độc lập.'),
      );
    }
  }

  return tracks;
}

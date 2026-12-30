import { ContentStatus, LearningPathType } from '@/constants/enums';
import type {
  CurriculumTrackItem,
  LearningPathItem,
} from '@/services/entities/learner.service';

export enum CurriculumStatusFilter {
  ACTIVE = 'ACTIVE',
  DRAFT = 'DRAFT',
  PENDING_REVIEW = 'PENDING_REVIEW',
  REJECTED = 'REJECTED',
  PUBLISHED = 'PUBLISHED',
  ARCHIVED = 'ARCHIVED',
}

export const CURRICULUM_STATUS_FILTER_OPTIONS: ReadonlyArray<{
  readonly value: CurriculumStatusFilter;
  readonly label: string;
}> = [
  { value: CurriculumStatusFilter.ACTIVE, label: 'Đang hoạt động' },
  { value: CurriculumStatusFilter.DRAFT, label: 'Bản nháp' },
  { value: CurriculumStatusFilter.PENDING_REVIEW, label: 'Chờ duyệt' },
  { value: CurriculumStatusFilter.REJECTED, label: 'Cần sửa' },
  { value: CurriculumStatusFilter.PUBLISHED, label: 'Đã xuất bản' },
  { value: CurriculumStatusFilter.ARCHIVED, label: 'Đã lưu trữ' },
];

const FILTER_TO_CONTENT_STATUS: Readonly<
  Record<
    Exclude<CurriculumStatusFilter, CurriculumStatusFilter.ACTIVE>,
    ContentStatus
  >
> = {
  [CurriculumStatusFilter.DRAFT]: ContentStatus.DRAFT,
  [CurriculumStatusFilter.PENDING_REVIEW]: ContentStatus.PENDING_REVIEW,
  [CurriculumStatusFilter.REJECTED]: ContentStatus.REJECTED,
  [CurriculumStatusFilter.PUBLISHED]: ContentStatus.PUBLISHED,
  [CurriculumStatusFilter.ARCHIVED]: ContentStatus.ARCHIVED,
};

function matchesStatusFilter(
  status: ContentStatus,
  statusFilter: CurriculumStatusFilter,
): boolean {
  if (statusFilter === CurriculumStatusFilter.ACTIVE) {
    return status !== ContentStatus.ARCHIVED;
  }
  return status === FILTER_TO_CONTENT_STATUS[statusFilter];
}

export const SECTION_CARD_CLASS =
  'overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs';
export const TRACK_ACTION_BTN_CLASS =
  'inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 cursor-pointer';
export const TRACK_BATCH_BTN_CLASS =
  'inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-900 bg-slate-900 px-2.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 cursor-pointer';
export const ICON_ACTION_BTN_CLASS =
  'rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 cursor-pointer';
export const ACTIVATE_KEYS = new Set(['Enter', ' ']);

export interface VisibleTrackEntry {
  readonly track: CurriculumTrackItem;
  readonly index: number;
  readonly stages: LearningPathItem[];
  readonly visible: boolean;
}

export interface LearningPathListPanelProps {
  readonly paths: LearningPathItem[];
  readonly tracks?: CurriculumTrackItem[];
  readonly loading: boolean;
  readonly onSelectPath: (id: string) => void;
  readonly onEditPath?: (path: LearningPathItem) => void;
  readonly onDeletePath?: (path: LearningPathItem) => void;
  readonly onCreateTrack?: () => void;
  readonly onEditTrack?: (track: CurriculumTrackItem) => void;
  readonly onDeleteTrack?: (track: CurriculumTrackItem, stageCount?: number) => void;
  readonly onMoveTrack?: (
    trackId: string,
    direction: -1 | 1,
    orderedTracks: readonly CurriculumTrackItem[],
  ) => void;
  readonly onMoveStage?: (
    stageId: string,
    direction: -1 | 1,
    orderedStages: readonly LearningPathItem[],
  ) => void;
  readonly onCreateStageInTrack?: (
    trackId: string,
    lastStageId: string | null,
    nextStageOrder: number,
  ) => void;
  readonly onBatchTransitionTrack?: (
    track: CurriculumTrackItem,
    draftCount: number,
    draftLessonCount: number,
  ) => void;
  readonly onArchiveTrack?: (
    track: CurriculumTrackItem,
    nextStatus: ContentStatus,
  ) => void;
  readonly onCreateThematicPath?: () => void;
  readonly canManageTracks?: boolean;
  readonly isReviewer?: boolean;
}

export function isRecordOwner(
  createdBy: string | null | undefined,
  currentUserId: string | null,
): boolean {
  return Boolean(currentUserId && createdBy === currentUserId);
}

function compareByStageOrder(a: LearningPathItem, b: LearningPathItem): number {
  return (
    (a.stageOrder || 0) - (b.stageOrder || 0) ||
    (a.displayOrder || 0) - (b.displayOrder || 0)
  );
}

function buildStageGraph(items: readonly LearningPathItem[]) {
  const byId = new Map(items.map((p) => [p.id, p]));
  const children = new Map<string, LearningPathItem[]>();
  const roots: LearningPathItem[] = [];

  for (const item of items) {
    if (item.prerequisitePathId && byId.has(item.prerequisitePathId)) {
      const list = children.get(item.prerequisitePathId) ?? [];
      list.push(item);
      children.set(item.prerequisitePathId, list);
    } else {
      roots.push(item);
    }
  }
  return { roots, children };
}

function sortStagesInTrack(
  items: readonly LearningPathItem[],
): LearningPathItem[] {
  const { roots, children } = buildStageGraph(items);
  roots.sort(compareByStageOrder);

  const ordered: LearningPathItem[] = [];
  const visited = new Set<string>();
  const queue = [...roots];

  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (visited.has(curr.id)) continue;
    visited.add(curr.id);
    ordered.push(curr);
    queue.push(...(children.get(curr.id) ?? []).sort(compareByStageOrder));
  }

  for (const item of items) {
    if (!visited.has(item.id)) ordered.push(item);
  }
  return ordered;
}

export function countPathMetrics(path: LearningPathItem) {
  const chapters = path.chapters ?? [];
  const lessons = chapters.reduce(
    (sum, c) => sum + (c.chapterLessons?.length ?? 0),
    0,
  );
  return { chapterCount: chapters.length, lessonCount: lessons };
}

export function countEnrolledInStages(
  stages: readonly LearningPathItem[],
): number {
  return stages.reduce((s, st) => s + (st._count?.enrollments ?? 0), 0);
}

function matchesPathSearch(path: LearningPathItem, query: string): boolean {
  if (!query) return true;
  return (
    path.title.toLowerCase().includes(query) ||
    (path.description ?? '').toLowerCase().includes(query)
  );
}

export function canDeleteLearningPath(
  path: LearningPathItem,
  isReviewer: boolean,
): boolean {
  const hasPermission = isReviewer || path.status === ContentStatus.DRAFT;
  const hasEnrollments = (path._count?.enrollments ?? 0) > 0;
  return (
    hasPermission &&
    path.status !== ContentStatus.PUBLISHED &&
    !hasEnrollments
  );
}

export function canDeleteCurriculumTrack(
  track: CurriculumTrackItem,
  stages: readonly LearningPathItem[],
  isReviewer: boolean,
): boolean {
  const hasPermission = isReviewer || track.status === ContentStatus.DRAFT;
  return (
    hasPermission &&
    track.status !== ContentStatus.PUBLISHED &&
    stages.every((stage) => stage.status !== ContentStatus.PUBLISHED) &&
    countEnrolledInStages(stages) === 0
  );
}

export function countOwnedDraftLessonsInStages(
  stages: readonly LearningPathItem[],
  currentUserId: string | null,
): number {
  const lessons = stages.flatMap((stage) =>
    (stage.chapters ?? []).flatMap((ch) =>
      (ch.chapterLessons ?? []).map((cl) => cl.lesson),
    ),
  );
  const ownedIds = lessons
    .filter((lesson): lesson is NonNullable<typeof lesson> =>
      Boolean(lesson?.id),
    )
    .filter(
      (lesson) =>
        lesson.status === ContentStatus.DRAFT ||
        lesson.status === ContentStatus.REJECTED,
    )
    .filter((lesson) => !currentUserId || lesson.createdBy === currentUserId)
    .map((lesson) => lesson.id);
  return new Set(ownedIds).size;
}

function matchesTrackQuery(track: CurriculumTrackItem, query: string): boolean {
  if (!query) return true;
  return (
    track.title.toLowerCase().includes(query) ||
    (track.description ?? '').toLowerCase().includes(query)
  );
}

function filterStagesByStatus(
  stages: LearningPathItem[],
  isTrackMatch: boolean,
  statusFilter: CurriculumStatusFilter,
): LearningPathItem[] {
  if (statusFilter === CurriculumStatusFilter.ARCHIVED && isTrackMatch) {
    return stages;
  }
  return stages.filter((s) => matchesStatusFilter(s.status, statusFilter));
}

function buildVisibleTracks(
  scopedTracks: readonly CurriculumTrackItem[],
  chronologicalPaths: readonly LearningPathItem[],
  statusFilter: CurriculumStatusFilter,
  query: string,
): VisibleTrackEntry[] {
  return scopedTracks
    .map((track, index) => {
      const isTrackMatch = matchesStatusFilter(track.status, statusFilter);
      const trackStages = sortStagesInTrack(
        chronologicalPaths.filter((p) => p.trackId === track.id),
      );
      const filteredStages = filterStagesByStatus(
        trackStages,
        isTrackMatch,
        statusFilter,
      );

      const eligible =
        statusFilter === CurriculumStatusFilter.ACTIVE
          ? isTrackMatch
          : isTrackMatch || filteredStages.length > 0;
      if (!eligible) {
        return { track, index, stages: [], visible: false };
      }
      const trackMatched = matchesTrackQuery(track, query);
      const stages = trackMatched
        ? filteredStages
        : filteredStages.filter((s) => matchesPathSearch(s, query));
      return { track, index, stages, visible: trackMatched || stages.length > 0 };
    })
    .filter((entry) => entry.visible);
}

export function filterScopedCurriculum(
  paths: readonly LearningPathItem[],
  tracks: readonly CurriculumTrackItem[],
  mineOnly: boolean,
  currentUserId: string | null,
) {
  const scopedPaths = mineOnly
    ? paths.filter((p) => Boolean(currentUserId && p.createdBy === currentUserId))
    : paths;
  const scopedTracks = mineOnly
    ? tracks.filter((t) =>
        Boolean(
          currentUserId &&
            (t.createdBy === currentUserId ||
              scopedPaths.some((p) => p.trackId === t.id)),
        ),
      )
    : tracks;
  return { scopedPaths, scopedTracks };
}

export function deriveCurriculumLists(
  scopedPaths: readonly LearningPathItem[],
  scopedTracks: readonly CurriculumTrackItem[],
  statusFilter: CurriculumStatusFilter,
  query: string,
) {
  const chronologicalPaths = scopedPaths.filter(
    (p) => p.pathType !== LearningPathType.THEMATIC,
  );
  const thematicPaths = scopedPaths.filter(
    (p) =>
      p.pathType === LearningPathType.THEMATIC &&
      matchesStatusFilter(p.status, statusFilter) &&
      matchesPathSearch(p, query),
  );
  const visibleTracks = buildVisibleTracks(
    scopedTracks,
    chronologicalPaths,
    statusFilter,
    query,
  );
  const assignedTrackIds = new Set(scopedTracks.map((t) => t.id));
  const unassignedChrono = sortStagesInTrack(
    chronologicalPaths.filter((p) => {
      const isUnassigned = !p.trackId || !assignedTrackIds.has(p.trackId);
      return (
        isUnassigned &&
        matchesStatusFilter(p.status, statusFilter) &&
        matchesPathSearch(p, query)
      );
    }),
  );
  return { thematicPaths, visibleTracks, unassignedChrono };
}

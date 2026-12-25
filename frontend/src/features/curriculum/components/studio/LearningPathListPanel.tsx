'use client';

import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { ContentStatus, LearningPathType } from '@/constants/enums';
import {
  CurriculumTrackItem,
  LearningPathItem,
} from '@/services/entities/learner.service';
import {
  CmsOwnershipScope,
  useCmsAccess,
} from '@/services/auth/use-cms-access';
import { StatusPill } from '@/features/articles/components/ArticleList';

export interface LearningPathListPanelProps {
  readonly paths: LearningPathItem[];
  readonly tracks?: CurriculumTrackItem[];
  readonly loading: boolean;
  readonly onSelectPath: (id: string) => void;
  readonly onCreatePath: () => void;
  readonly onEditPath?: (path: LearningPathItem) => void;
  readonly onDeletePath?: (path: LearningPathItem) => void;
  readonly onCreateTrack?: () => void;
  readonly onEditTrack?: (track: CurriculumTrackItem) => void;
  readonly onDeleteTrack?: (track: CurriculumTrackItem) => void;
  readonly onCreateStageInTrack?: (
    trackId: string,
    lastStageId: string | null,
    nextStageOrder: number,
  ) => void;
  readonly onCreateThematicPath?: () => void;
  readonly canManageTracks?: boolean;
  readonly isReviewer?: boolean;
}

const SECTION_CARD_CLASS =
  'overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs';
const TRACK_ACTION_BTN_CLASS =
  'inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 cursor-pointer';
const ICON_ACTION_BTN_CLASS =
  'rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 cursor-pointer';
const SCOPE_BTN_ACTIVE = 'bg-white text-slate-900 shadow-2xs';
const SCOPE_BTN_IDLE = 'text-slate-600 hover:text-slate-900';
const ACTIVATE_KEYS = new Set(['Enter', ' ']);

function ScopeToggle({
  mineOnly,
  onSelect,
}: {
  readonly mineOnly: boolean;
  readonly onSelect: (scope: CmsOwnershipScope) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Phạm vi lộ trình"
      className="inline-flex h-9 items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold"
    >
      <button
        type="button"
        onClick={() => onSelect(CmsOwnershipScope.MINE)}
        className={`h-full rounded-md px-2.5 transition cursor-pointer ${
          mineOnly ? SCOPE_BTN_ACTIVE : SCOPE_BTN_IDLE
        }`}
      >
        Của tôi
      </button>
      <button
        type="button"
        onClick={() => onSelect(CmsOwnershipScope.ALL)}
        className={`h-full rounded-md px-2.5 transition cursor-pointer ${
          !mineOnly ? SCOPE_BTN_ACTIVE : SCOPE_BTN_IDLE
        }`}
      >
        Tất cả
      </button>
    </div>
  );
}

function sortStagesInTrack(items: readonly LearningPathItem[]): LearningPathItem[] {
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

  const byOrder = (a: LearningPathItem, b: LearningPathItem) =>
    (a.stageOrder || 0) - (b.stageOrder || 0) ||
    (a.displayOrder || 0) - (b.displayOrder || 0);

  roots.sort(byOrder);
  const ordered: LearningPathItem[] = [];
  const visited = new Set<string>();
  const queue = [...roots];

  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (visited.has(curr.id)) continue;
    visited.add(curr.id);
    ordered.push(curr);
    queue.push(...(children.get(curr.id) ?? []).sort(byOrder));
  }

  for (const item of items) {
    if (!visited.has(item.id)) ordered.push(item);
  }
  return ordered;
}

function countPathMetrics(path: LearningPathItem) {
  const chapters = path.chapters ?? [];
  const lessons = chapters.reduce(
    (sum, c) => sum + (c.chapterLessons?.length ?? 0),
    0,
  );
  return { chapterCount: chapters.length, lessonCount: lessons };
}

function matchesPathSearch(path: LearningPathItem, query: string): boolean {
  if (!query) return true;
  return (
    path.title.toLowerCase().includes(query) ||
    (path.description ?? '').toLowerCase().includes(query)
  );
}

function PathSequenceRow({
  path,
  orderLabel,
  onSelect,
  onEditPath,
  onDeletePath,
  canDeletePath,
}: {
  readonly path: LearningPathItem;
  readonly orderLabel: string | null;
  readonly onSelect: (id: string) => void;
  readonly onEditPath?: (path: LearningPathItem) => void;
  readonly onDeletePath?: (path: LearningPathItem) => void;
  readonly canDeletePath: boolean;
}) {
  const { chapterCount, lessonCount } = countPathMetrics(path);
  const passScore =
    path.stageExamPassScore ?? path.stageExamQuiz?.passingScorePercent ?? 70;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect(path.id)}
      onKeyDown={(e) => {
        if (ACTIVATE_KEYS.has(e.key)) {
          e.preventDefault();
          onSelect(path.id);
        }
      }}
      className="flex w-full items-center gap-5 px-5 py-4 text-left transition-colors hover:bg-slate-50/80 cursor-pointer"
    >
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 font-mono text-xs font-bold tabular-nums text-slate-700">
        {orderLabel ?? <BookOpen size={14} className="text-slate-600" />}
      </span>

      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-semibold text-slate-900">
          {path.title}
        </div>
        {path.description && (
          <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">
            {path.description}
          </p>
        )}
      </div>

      <div className="hidden shrink-0 items-center gap-2 text-xs text-slate-500 tabular-nums md:flex">
        <span>{chapterCount} chương</span>
        <span aria-hidden="true">·</span>
        <span>{lessonCount} bài</span>
        {path.stageExamQuiz && (
          <>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-slate-700">
              Thi {passScore}%
            </span>
          </>
        )}
      </div>

      <div
        className="flex shrink-0 items-center gap-1.5"
        onClick={(e) => e.stopPropagation()}
      >
        <StatusPill status={path.status} />
        {onEditPath && (
          <button
            type="button"
            title="Sửa thông tin lộ trình"
            aria-label={`Sửa ${path.title}`}
            onClick={() => onEditPath(path)}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <Pencil size={14} />
          </button>
        )}
        {canDeletePath && onDeletePath && (
          <button
            type="button"
            title="Xóa lộ trình"
            aria-label={`Xóa ${path.title}`}
            onClick={() => onDeletePath(path)}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
          >
            <Trash2 size={14} />
          </button>
        )}
        <ChevronRight size={15} className="ml-0.5 text-slate-400" />
      </div>
    </div>
  );
}

interface TrackSectionProps {
  readonly track: CurriculumTrackItem;
  readonly index: number;
  readonly stages: readonly LearningPathItem[];
  readonly isCollapsed: boolean;
  readonly onToggleCollapse: (trackId: string) => void;
  readonly onSelectPath: (id: string) => void;
  readonly onEditPath?: (path: LearningPathItem) => void;
  readonly onDeletePath?: (path: LearningPathItem) => void;
  readonly canManageTracks: boolean;
  readonly isReviewer: boolean;
  readonly onEditTrack?: (track: CurriculumTrackItem) => void;
  readonly onDeleteTrack?: (track: CurriculumTrackItem) => void;
  readonly onCreateStageInTrack?: (
    trackId: string,
    lastStageId: string | null,
    nextStageOrder: number,
  ) => void;
}

function TrackSection({
  track,
  index,
  stages,
  isCollapsed,
  onToggleCollapse,
  onSelectPath,
  onEditPath,
  onDeletePath,
  canManageTracks,
  isReviewer,
  onEditTrack,
  onDeleteTrack,
  onCreateStageInTrack,
}: TrackSectionProps) {
  const lastStage = stages[stages.length - 1] ?? null;
  const totalLessons = stages.reduce(
    (sum, s) => sum + countPathMetrics(s).lessonCount,
    0,
  );

  return (
    <section className={SECTION_CARD_CLASS}>
      <div
        onClick={() => onToggleCollapse(track.id)}
        className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-4 cursor-pointer hover:bg-slate-100/60 transition-colors"
      >
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleCollapse(track.id);
            }}
            aria-label={isCollapsed ? `Mở rộng ${track.title}` : `Thu gọn ${track.title}`}
            className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            {isCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
          </button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-slate-200/80 px-1.5 py-0.5 font-mono text-[11px] font-bold text-slate-700">
                Mạch {String(index + 1).padStart(2, '0')}
              </span>
              <h3 className="text-sm font-bold text-slate-900">{track.title}</h3>
              <span className="text-xs text-slate-500 tabular-nums">
                {stages.length} chặng · {totalLessons} bài
              </span>
            </div>
            {track.description && (
              <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                {track.description}
              </p>
            )}
          </div>
        </div>

        <div
          className="flex shrink-0 items-center gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          {canManageTracks && onCreateStageInTrack && (
            <button
              type="button"
              onClick={() =>
                onCreateStageInTrack(
                  track.id,
                  lastStage?.id ?? null,
                  stages.length + 1,
                )
              }
              className={TRACK_ACTION_BTN_CLASS}
            >
              <Plus size={13} />
              <span>Chặng {String(stages.length + 1).padStart(2, '0')}</span>
            </button>
          )}
          {canManageTracks && onEditTrack && (
            <button
              type="button"
              title="Sửa mạch"
              onClick={() => onEditTrack(track)}
              className={ICON_ACTION_BTN_CLASS}
            >
              <Pencil size={13} />
            </button>
          )}
          {canManageTracks && onDeleteTrack && (
            <button
              type="button"
              title="Xóa mạch"
              onClick={() => onDeleteTrack(track)}
              className="rounded-lg border border-slate-200 bg-white p-1.5 text-rose-600 transition-colors hover:bg-rose-50 cursor-pointer"
            >
              <Trash2 size={13} />
            </button>
          )}
        </div>
      </div>

      {!isCollapsed && (
        <div className="divide-y divide-slate-100">
          {stages.length === 0 ? (
            <p className="px-5 py-6 text-center text-xs text-slate-500">
              Chưa có chặng nào trong mạch này. Bấm &ldquo;+ Chặng 01&rdquo; ở góc phải để thêm.
            </p>
          ) : (
            stages.map((stage, idx) => (
              <PathSequenceRow
                key={stage.id}
                path={stage}
                orderLabel={String(idx + 1).padStart(2, '0')}
                onSelect={onSelectPath}
                onEditPath={onEditPath}
                onDeletePath={onDeletePath}
                canDeletePath={isReviewer || stage.status === ContentStatus.DRAFT}
              />
            ))
          )}
        </div>
      )}
    </section>
  );
}

/** Danh sách Lộ trình học tuần tự theo Mạch tiến trình & Chuyên đề chuyên sâu. */
export function LearningPathListPanel({
  paths,
  tracks = [],
  loading,
  onSelectPath,
  onCreatePath,
  onEditPath,
  onDeletePath,
  onCreateTrack,
  onEditTrack,
  onDeleteTrack,
  onCreateStageInTrack,
  onCreateThematicPath,
  canManageTracks = false,
  isReviewer,
}: LearningPathListPanelProps) {
  const access = useCmsAccess();
  const currentUserId = access.user?.id ?? null;
  const canManage = canManageTracks || Boolean(isReviewer);
  const effectiveIsReviewer = Boolean(isReviewer);
  const canViewAll = effectiveIsReviewer;
  const [scopeOverride, setScopeOverride] = useState<CmsOwnershipScope | null>(null);
  const mineOnly = canViewAll
    ? (scopeOverride ?? access.defaultScope()) === CmsOwnershipScope.MINE
    : true;
  const [search, setSearch] = useState('');
  const [collapsedTracks, setCollapsedTracks] = useState<Record<string, boolean>>({});

  const query = search.trim().toLowerCase();

  const scopedPaths = useMemo(
    () =>
      mineOnly
        ? paths.filter((p) => Boolean(currentUserId && p.createdBy === currentUserId))
        : paths,
    [mineOnly, paths, currentUserId],
  );

  const scopedTracks = useMemo(
    () =>
      mineOnly
        ? tracks.filter((t) =>
            Boolean(
              currentUserId &&
                (t.createdBy === currentUserId ||
                  scopedPaths.some((p) => p.trackId === t.id)),
            ),
          )
        : tracks,
    [mineOnly, tracks, currentUserId, scopedPaths],
  );

  const chronologicalPaths = useMemo(
    () => scopedPaths.filter((p) => p.pathType !== LearningPathType.THEMATIC),
    [scopedPaths],
  );
  const thematicPaths = useMemo(
    () =>
      scopedPaths.filter(
        (p) =>
          p.pathType === LearningPathType.THEMATIC && matchesPathSearch(p, query),
      ),
    [scopedPaths, query],
  );

  const visibleTracks = useMemo(() => {
    return scopedTracks
      .map((track, idx) => {
        const allStages = sortStagesInTrack(
          chronologicalPaths.filter((p) => p.trackId === track.id),
        );
        const trackMatched =
          !query ||
          track.title.toLowerCase().includes(query) ||
          (track.description ?? '').toLowerCase().includes(query);
        const stages = trackMatched
          ? allStages
          : allStages.filter((s) => matchesPathSearch(s, query));
        return { track, index: idx, stages, visible: trackMatched || stages.length > 0 };
      })
      .filter((entry) => entry.visible);
  }, [scopedTracks, chronologicalPaths, query]);

  const unassignedChrono = useMemo(() => {
    const assignedTrackIds = new Set(scopedTracks.map((t) => t.id));
    return sortStagesInTrack(
      chronologicalPaths.filter(
        (p) =>
          (!p.trackId || !assignedTrackIds.has(p.trackId)) &&
          matchesPathSearch(p, query),
      ),
    );
  }, [scopedTracks, chronologicalPaths, query]);

  const areAllCollapsed =
    visibleTracks.length > 0 &&
    visibleTracks.every((t) => Boolean(collapsedTracks[t.track.id]));

  const toggleTrack = (trackId: string) => {
    setCollapsedTracks((prev) => ({ ...prev, [trackId]: !prev[trackId] }));
  };

  const toggleAllTracks = () => {
    if (areAllCollapsed) {
      setCollapsedTracks({});
      return;
    }
    const next: Record<string, boolean> = {};
    for (const entry of visibleTracks) {
      next[entry.track.id] = true;
    }
    setCollapsedTracks(next);
  };

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white py-14 text-center text-xs font-medium text-slate-500">
        Đang tải danh sách lộ trình…
      </div>
    );
  }

  if (paths.length === 0 && tracks.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-14 text-center">
        <p className="text-sm font-semibold text-slate-900">
          Chưa có mạch tiến trình hay lộ trình học nào
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Tạo một Mạch tiến trình hoặc Chuyên đề để bắt đầu tổ chức chương trình học.
        </p>
        <div className="mt-4 flex justify-center gap-2">
          {canManage && onCreateTrack && (
            <button
              type="button"
              onClick={onCreateTrack}
              className="secondary-button !h-9 !px-4 !text-xs font-semibold"
            >
              <Plus size={14} /> Tạo mạch tiến trình
            </button>
          )}
          {canManage && (
            <button
              type="button"
              onClick={onCreatePath}
              className="primary-button !h-9 !px-4 !text-xs font-bold"
            >
              <Plus size={14} /> Tạo lộ trình đầu tiên
            </button>
          )}
        </div>
      </div>
    );
  }

  const isScopedEmpty = mineOnly && scopedPaths.length === 0 && scopedTracks.length === 0;

  return (
    <div className="space-y-5">
      {/* Toolbar 1 hàng gọn */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-72">
            <Search
              size={15}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm mạch, chặng, chuyên đề..."
              className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-7 text-xs text-slate-800 outline-none focus:border-slate-400"
            />
            {search && (
              <button
                type="button"
                aria-label="Xoá tìm kiếm"
                onClick={() => setSearch('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X size={13} />
              </button>
            )}
          </div>

          {canViewAll && (
            <ScopeToggle mineOnly={mineOnly} onSelect={setScopeOverride} />
          )}

          {visibleTracks.length > 1 && !query && (
            <button
              type="button"
              onClick={toggleAllTracks}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900 cursor-pointer whitespace-nowrap"
            >
              {areAllCollapsed ? (
                <>
                  <ChevronsUpDown size={14} />
                  <span>Mở rộng</span>
                </>
              ) : (
                <>
                  <ChevronsDownUp size={14} />
                  <span>Thu gọn</span>
                </>
              )}
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManage && onCreateTrack && (
            <button
              type="button"
              onClick={onCreateTrack}
              className="secondary-button !h-9 !px-3.5 !text-xs font-semibold"
            >
              <Plus size={14} /> Tạo mạch mới
            </button>
          )}
          {canManage && (
            <button
              type="button"
              onClick={onCreatePath}
              className="primary-button !h-9 !px-3.5 !text-xs font-bold"
            >
              <Plus size={14} /> Tạo lộ trình
            </button>
          )}
        </div>
      </div>

      {isScopedEmpty ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-14 text-center">
          <p className="text-sm font-semibold text-slate-900">
            Bạn chưa tạo mạch tiến trình hay lộ trình học nào
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Tạo một Mạch tiến trình hoặc Chuyên đề để bắt đầu tổ chức chương trình học.
          </p>
          <div className="mt-4 flex justify-center gap-2">
            {canManage && onCreateTrack && (
              <button
                type="button"
                onClick={onCreateTrack}
                className="secondary-button !h-9 !px-4 !text-xs font-semibold"
              >
                <Plus size={14} /> Tạo mạch tiến trình
              </button>
            )}
            {canManage && (
              <button
                type="button"
                onClick={onCreatePath}
                className="primary-button !h-9 !px-4 !text-xs font-bold"
              >
                <Plus size={14} /> Tạo lộ trình đầu tiên
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Khu vực 1: Các Mạch tiến trình cốt lõi */}
          <div className="space-y-4">
            {visibleTracks.map(({ track, index, stages }) => (
              <TrackSection
                key={track.id}
                track={track}
                index={index}
                stages={stages}
                isCollapsed={!query && Boolean(collapsedTracks[track.id])}
                onToggleCollapse={toggleTrack}
                onSelectPath={onSelectPath}
                onEditPath={onEditPath}
                onDeletePath={onDeletePath}
                canManageTracks={canManage}
                isReviewer={effectiveIsReviewer}
                onEditTrack={onEditTrack}
                onDeleteTrack={onDeleteTrack}
                onCreateStageInTrack={onCreateStageInTrack}
              />
            ))}

            {unassignedChrono.length > 0 && (
              <section className="overflow-hidden rounded-2xl border border-dashed border-slate-300 bg-white">
                <div className="border-b border-slate-100 bg-slate-50/70 px-5 py-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    Lộ trình niên biểu chưa gắn mạch ({unassignedChrono.length})
                  </h3>
                </div>
                <div className="divide-y divide-slate-100">
                  {unassignedChrono.map((stage, idx) => (
                    <PathSequenceRow
                      key={stage.id}
                      path={stage}
                      orderLabel={String(idx + 1).padStart(2, '0')}
                      onSelect={onSelectPath}
                      onEditPath={onEditPath}
                      onDeletePath={onDeletePath}
                      canDeletePath={effectiveIsReviewer || stage.status === ContentStatus.DRAFT}
                    />
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* Khu vực 2: Chuyên đề chuyên sâu */}
          {(thematicPaths.length > 0 || !query) && (
            <section className={SECTION_CARD_CLASS}>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-4">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Chuyên đề chuyên sâu ({thematicPaths.length})
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Các lộ trình học độc lập theo chủ điểm, không ràng buộc thứ tự chặng.
                  </p>
                </div>
                {canManage && onCreateThematicPath && (
                  <button
                    type="button"
                    onClick={onCreateThematicPath}
                    className={TRACK_ACTION_BTN_CLASS}
                  >
                    <Plus size={13} /> Tạo chuyên đề
                  </button>
                )}
              </div>

              {thematicPaths.length === 0 ? (
                <p className="px-5 py-6 text-center text-xs text-slate-500">
                  Chưa có chuyên đề chuyên sâu nào.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {thematicPaths.map((path) => (
                    <PathSequenceRow
                      key={path.id}
                      path={path}
                      orderLabel={null}
                      onSelect={onSelectPath}
                      onEditPath={onEditPath}
                      onDeletePath={onDeletePath}
                      canDeletePath={effectiveIsReviewer || path.status === ContentStatus.DRAFT}
                    />
                  ))}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}

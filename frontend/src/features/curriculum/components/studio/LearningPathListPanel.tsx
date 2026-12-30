'use client';

import React, { useMemo, useState } from 'react';
import { useCmsAccess } from '@/services/auth/use-cms-access';
import { usePendingRevisionMap } from '@/features/revisions/usePendingRevisionMap';
import {
  CurriculumStatusFilter,
  deriveCurriculumLists,
  filterScopedCurriculum,
  type LearningPathListPanelProps,
} from './learning-path-list.util';
import {
  CurriculumListEmptyState,
  ThematicPathsSection,
  UnassignedChronoSection,
  VisibleTracksList,
} from './CurriculumListSections';
import { CurriculumToolbar } from './CurriculumToolbar';

/** Danh sách Lộ trình học tuần tự theo Mạch tiến trình & Chuyên đề chuyên sâu. */
export function LearningPathListPanel({
  paths,
  tracks = [],
  loading,
  onSelectPath,
  onEditPath,
  onDeletePath,
  onCreateTrack,
  onEditTrack,
  onDeleteTrack,
  onMoveTrack,
  onMoveStage,
  onCreateStageInTrack,
  onBatchTransitionTrack,
  onArchiveTrack,
  onCreateThematicPath,
  canManageTracks = false,
  isReviewer,
}: LearningPathListPanelProps) {
  const access = useCmsAccess();
  const currentUserId = access.user?.id ?? null;
  const canManage = canManageTracks || Boolean(isReviewer);
  const effectiveIsReviewer = Boolean(isReviewer);
  const pendingRevisions = usePendingRevisionMap('LEARNING_PATH');
  const [statusFilter, setStatusFilter] = useState<CurriculumStatusFilter>(
    CurriculumStatusFilter.ACTIVE,
  );
  const mineOnly = true;
  const [search, setSearch] = useState('');
  const [collapsedTracks, setCollapsedTracks] = useState<
    Record<string, boolean>
  >({});

  const query = search.trim().toLowerCase();
  const isActiveFilter = statusFilter === CurriculumStatusFilter.ACTIVE;

  const { scopedPaths, scopedTracks } = useMemo(
    () => filterScopedCurriculum(paths, tracks, mineOnly, currentUserId),
    [paths, tracks, mineOnly, currentUserId],
  );

  const { thematicPaths, visibleTracks, unassignedChrono } = useMemo(
    () => deriveCurriculumLists(scopedPaths, scopedTracks, statusFilter, query),
    [scopedPaths, scopedTracks, statusFilter, query],
  );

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
      <CurriculumListEmptyState
        title="Chưa có mạch tiến trình hay lộ trình học nào"
        description="Tạo một Mạch tiến trình hoặc Chuyên đề để bắt đầu tổ chức chương trình học."
        showActions={canManage}
        onCreateThematicPath={onCreateThematicPath}
        onCreateTrack={onCreateTrack}
      />
    );
  }

  const isStatusEmpty =
    !isActiveFilter &&
    visibleTracks.length === 0 &&
    unassignedChrono.length === 0 &&
    thematicPaths.length === 0;
  const isScopedEmpty =
    isActiveFilter &&
    mineOnly &&
    scopedPaths.length === 0 &&
    scopedTracks.length === 0;

  return (
    <div className="space-y-5">
      <CurriculumToolbar
        search={search}
        onSearchChange={setSearch}
        statusFilter={statusFilter}
        onStatusSelect={setStatusFilter}
        showCollapseToggle={visibleTracks.length > 1 && !query}
        areAllCollapsed={areAllCollapsed}
        onToggleAll={toggleAllTracks}
        canManage={canManage}
        onCreateThematicPath={onCreateThematicPath}
        onCreateTrack={onCreateTrack}
      />

      {isStatusEmpty ? (
        <CurriculumListEmptyState
          title="Không có mạch hay lộ trình học nào ở trạng thái này."
          showActions={false}
        />
      ) : isScopedEmpty ? (
        <CurriculumListEmptyState
          title="Bạn chưa tạo mạch tiến trình hay lộ trình học nào"
          description="Tạo một Mạch tiến trình hoặc Chuyên đề để bắt đầu tổ chức chương trình học."
          showActions={canManage}
          onCreateThematicPath={onCreateThematicPath}
          onCreateTrack={onCreateTrack}
        />
      ) : (
        <>
          <div className="space-y-4">
            <VisibleTracksList
              visibleTracks={visibleTracks}
              query={query}
              mineOnly={mineOnly}
              collapsedTracks={collapsedTracks}
              currentUserId={currentUserId}
              isReviewer={effectiveIsReviewer}
              pendingRevisions={pendingRevisions}
              onToggleCollapse={toggleTrack}
              onSelectPath={onSelectPath}
              onEditPath={onEditPath}
              onDeletePath={onDeletePath}
              onMoveStage={onMoveStage}
              onMoveTrack={onMoveTrack}
              onEditTrack={onEditTrack}
              onDeleteTrack={onDeleteTrack}
              onCreateStageInTrack={onCreateStageInTrack}
              onBatchTransitionTrack={onBatchTransitionTrack}
              onArchiveTrack={onArchiveTrack}
            />

            <UnassignedChronoSection
              stages={unassignedChrono}
              currentUserId={currentUserId}
              isReviewer={effectiveIsReviewer}
              pendingRevisions={pendingRevisions}
              onSelectPath={onSelectPath}
              onEditPath={onEditPath}
              onDeletePath={onDeletePath}
            />
          </div>

          <ThematicPathsSection
            paths={thematicPaths}
            visible={thematicPaths.length > 0 || (isActiveFilter && !query)}
            canManage={canManage}
            currentUserId={currentUserId}
            isReviewer={effectiveIsReviewer}
            pendingRevisions={pendingRevisions}
            onSelectPath={onSelectPath}
            onEditPath={onEditPath}
            onDeletePath={onDeletePath}
            onCreateThematicPath={onCreateThematicPath}
          />
        </>
      )}
    </div>
  );
}

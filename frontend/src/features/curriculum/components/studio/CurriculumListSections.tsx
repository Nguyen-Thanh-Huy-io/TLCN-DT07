'use client';

import React from 'react';
import { Plus } from 'lucide-react';
import type { ContentRevisionItem } from '@/services/entities/content-revision.service';
import type { LearningPathItem } from '@/services/entities/learner.service';
import {
  SECTION_CARD_CLASS,
  TRACK_ACTION_BTN_CLASS,
  canDeleteLearningPath,
  isRecordOwner,
  type LearningPathListPanelProps,
  type VisibleTrackEntry,
} from './learning-path-list.util';
import { PathSequenceRow } from './PathSequenceRow';
import { TrackSection } from './TrackSectionParts';

export function CurriculumListEmptyState({
  title,
  description,
  showActions,
  onCreateThematicPath,
  onCreateTrack,
}: {
  readonly title: string;
  readonly description?: string;
  readonly showActions: boolean;
  readonly onCreateThematicPath?: () => void;
  readonly onCreateTrack?: () => void;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-14 text-center">
      <p
        className={
          description
            ? 'text-sm font-semibold text-slate-900'
            : 'text-sm font-medium text-slate-600'
        }
      >
        {title}
      </p>
      {description && (
        <p className="mt-1 text-xs text-slate-500">{description}</p>
      )}
      {showActions && (
        <div className="mt-4 flex justify-center gap-2">
          {onCreateThematicPath && (
            <button
              type="button"
              onClick={onCreateThematicPath}
              className="secondary-button !h-9 !px-4 !text-xs font-semibold"
            >
              <Plus size={14} /> Tạo chuyên đề
            </button>
          )}
          {onCreateTrack && (
            <button
              type="button"
              onClick={onCreateTrack}
              className="primary-button !h-9 !px-4 !text-xs font-bold"
            >
              <Plus size={14} /> Tạo mạch mới
            </button>
          )}
        </div>
      )}
    </div>
  );
}

interface VisibleTracksListProps {
  readonly visibleTracks: readonly VisibleTrackEntry[];
  readonly query: string;
  readonly mineOnly: boolean;
  readonly collapsedTracks: Readonly<Record<string, boolean>>;
  readonly currentUserId: string | null;
  readonly isReviewer: boolean;
  readonly pendingRevisions?: ReadonlyMap<string, ContentRevisionItem>;
  readonly onToggleCollapse: (trackId: string) => void;
  readonly onSelectPath: (id: string) => void;
  readonly onEditPath?: (path: LearningPathItem) => void;
  readonly onDeletePath?: (path: LearningPathItem) => void;
  readonly onMoveStage?: LearningPathListPanelProps['onMoveStage'];
  readonly onMoveTrack?: LearningPathListPanelProps['onMoveTrack'];
  readonly onEditTrack?: LearningPathListPanelProps['onEditTrack'];
  readonly onDeleteTrack?: LearningPathListPanelProps['onDeleteTrack'];
  readonly onCreateStageInTrack?: LearningPathListPanelProps['onCreateStageInTrack'];
  readonly onBatchTransitionTrack?: LearningPathListPanelProps['onBatchTransitionTrack'];
  readonly onArchiveTrack?: LearningPathListPanelProps['onArchiveTrack'];
}

export function VisibleTracksList({
  visibleTracks,
  query,
  mineOnly,
  collapsedTracks,
  currentUserId,
  isReviewer,
  pendingRevisions,
  onToggleCollapse,
  onSelectPath,
  onEditPath,
  onDeletePath,
  onMoveStage,
  onMoveTrack,
  onEditTrack,
  onDeleteTrack,
  onCreateStageInTrack,
  onBatchTransitionTrack,
  onArchiveTrack,
}: VisibleTracksListProps) {
  const ownedTracks = visibleTracks
    .map((v) => v.track)
    .filter((t) => isRecordOwner(t.createdBy, currentUserId));
  const canReorderTracks = !query && mineOnly && ownedTracks.length > 1;

  return (
    <>
      {visibleTracks.map(({ track, stages }) => {
        const isTrackOwner = isRecordOwner(track.createdBy, currentUserId);
        const ownedIdx = ownedTracks.findIndex((t) => t.id === track.id);
        return (
          <TrackSection
            key={track.id}
            track={track}
            stages={stages}
            isCollapsed={!query && Boolean(collapsedTracks[track.id])}
            onToggleCollapse={onToggleCollapse}
            onSelectPath={onSelectPath}
            onEditPath={onEditPath}
            onDeletePath={onDeletePath}
            onMoveStage={onMoveStage}
            isFirstTrack={ownedIdx <= 0}
            isLastTrack={ownedIdx < 0 || ownedIdx >= ownedTracks.length - 1}
            canReorder={canReorderTracks}
            onMoveUp={
              onMoveTrack
                ? () => onMoveTrack(track.id, -1, ownedTracks)
                : undefined
            }
            onMoveDown={
              onMoveTrack
                ? () => onMoveTrack(track.id, 1, ownedTracks)
                : undefined
            }
            isTrackOwner={isTrackOwner}
            currentUserId={currentUserId}
            isReviewer={isReviewer}
            pendingRevisions={pendingRevisions}
            onEditTrack={onEditTrack}
            onDeleteTrack={onDeleteTrack}
            onCreateStageInTrack={onCreateStageInTrack}
            onBatchTransitionTrack={onBatchTransitionTrack}
            onArchiveTrack={onArchiveTrack}
          />
        );
      })}
    </>
  );
}

export function UnassignedChronoSection({
  stages,
  currentUserId,
  isReviewer,
  pendingRevisions,
  onSelectPath,
  onEditPath,
  onDeletePath,
}: {
  readonly stages: readonly LearningPathItem[];
  readonly currentUserId: string | null;
  readonly isReviewer: boolean;
  readonly pendingRevisions?: ReadonlyMap<string, ContentRevisionItem>;
  readonly onSelectPath: (id: string) => void;
  readonly onEditPath?: (path: LearningPathItem) => void;
  readonly onDeletePath?: (path: LearningPathItem) => void;
}) {
  if (stages.length === 0) return null;
  return (
    <section className="overflow-hidden rounded-2xl border border-dashed border-slate-300 bg-white">
      <div className="border-b border-slate-100 bg-slate-50/70 px-5 py-3">
        <h3 className="text-xs font-semibold text-slate-600">
          Chặng chưa gắn mạch ({stages.length})
        </h3>
      </div>
      <div className="divide-y divide-slate-100">
        {stages.map((stage, idx) => {
          const isStageOwner = isRecordOwner(stage.createdBy, currentUserId);
          return (
            <PathSequenceRow
              key={stage.id}
              path={stage}
              orderLabel={`${idx + 1}.`}
              pendingRevision={pendingRevisions?.get(stage.id)}
              onSelect={onSelectPath}
              onEditPath={isStageOwner ? onEditPath : undefined}
              onDeletePath={isStageOwner ? onDeletePath : undefined}
              canDeletePath={
                isStageOwner && canDeleteLearningPath(stage, isReviewer)
              }
            />
          );
        })}
      </div>
    </section>
  );
}

export function ThematicPathsSection({
  paths,
  visible,
  canManage,
  currentUserId,
  isReviewer,
  pendingRevisions,
  onSelectPath,
  onEditPath,
  onDeletePath,
  onCreateThematicPath,
}: {
  readonly paths: readonly LearningPathItem[];
  readonly visible: boolean;
  readonly canManage: boolean;
  readonly currentUserId: string | null;
  readonly isReviewer: boolean;
  readonly pendingRevisions?: ReadonlyMap<string, ContentRevisionItem>;
  readonly onSelectPath: (id: string) => void;
  readonly onEditPath?: (path: LearningPathItem) => void;
  readonly onDeletePath?: (path: LearningPathItem) => void;
  readonly onCreateThematicPath?: () => void;
}) {
  if (!visible) return null;
  return (
    <section className={SECTION_CARD_CLASS}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-3.5">
        <h2 className="text-sm font-semibold text-slate-900">
          {paths.length > 0 ? `Chuyên đề (${paths.length})` : 'Chuyên đề'}
        </h2>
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

      {paths.length === 0 ? (
        <p className="px-5 py-5 text-center text-xs text-slate-400">
          Chưa có chuyên đề nào.
        </p>
      ) : (
        <div className="divide-y divide-slate-100">
          {paths.map((path) => {
            const isStageOwner = isRecordOwner(path.createdBy, currentUserId);
            return (
              <PathSequenceRow
                key={path.id}
                path={path}
                orderLabel={null}
                pendingRevision={pendingRevisions?.get(path.id)}
                onSelect={onSelectPath}
                onEditPath={isStageOwner ? onEditPath : undefined}
                onDeletePath={isStageOwner ? onDeletePath : undefined}
                canDeletePath={
                  isStageOwner && canDeleteLearningPath(path, isReviewer)
                }
              />
            );
          })}
        </div>
      )}
    </section>
  );
}

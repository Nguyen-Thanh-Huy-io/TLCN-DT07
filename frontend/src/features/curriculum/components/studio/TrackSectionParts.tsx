'use client';

import React from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Pencil,
  Plus,
  Send,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { ContentStatus } from '@/constants/enums';
import {
  CmsAction,
  CmsResource,
  useCmsAccess,
} from '@/services/auth/use-cms-access';
import type { ContentRevisionItem } from '@/services/entities/content-revision.service';
import type {
  CurriculumTrackItem,
  LearningPathItem,
} from '@/services/entities/learner.service';
import { StatusPill } from '@/features/articles/components/ArticleList';
import { ArchiveStatusButton } from '@/components/common/CommonUi';
import {
  ICON_ACTION_BTN_CLASS,
  SECTION_CARD_CLASS,
  TRACK_ACTION_BTN_CLASS,
  TRACK_BATCH_BTN_CLASS,
  canDeleteCurriculumTrack,
  canDeleteLearningPath,
  countEnrolledInStages,
  countOwnedDraftLessonsInStages,
  isRecordOwner,
  type LearningPathListPanelProps,
} from './learning-path-list.util';
import { PathSequenceRow } from './PathSequenceRow';

const REORDER_BTN_CLASS =
  'rounded-lg border border-slate-200 bg-white p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer';

interface TrackHeaderActionsProps {
  readonly track: CurriculumTrackItem;
  readonly isTrackOwner: boolean;
  readonly isReviewer: boolean;
  readonly canReorder: boolean;
  readonly isFirstTrack: boolean;
  readonly isLastTrack: boolean;
  readonly ownedSubmittableCount: number;
  readonly ownedDraftLessonCount: number;
  readonly enrolledCount: number;
  readonly lastStageId: string | null;
  readonly stageCount: number;
  readonly nextStageOrder: number;
  readonly canDeleteTrack: boolean;
  readonly onMoveUp?: () => void;
  readonly onMoveDown?: () => void;
  readonly onEditTrack?: LearningPathListPanelProps['onEditTrack'];
  readonly onDeleteTrack?: LearningPathListPanelProps['onDeleteTrack'];
  readonly onCreateStageInTrack?: LearningPathListPanelProps['onCreateStageInTrack'];
  readonly onBatchTransitionTrack?: LearningPathListPanelProps['onBatchTransitionTrack'];
  readonly onArchiveTrack?: LearningPathListPanelProps['onArchiveTrack'];
}

function buildTrackArchiveConfirmMessage(enrolledCount: number): string | undefined {
  if (enrolledCount <= 0) return undefined;
  return `Hiện có ${enrolledCount} học viên đang theo học trong mạch này — họ vẫn có thể tiếp tục học nhưng người mới sẽ không đăng ký được. Bạn có thể xuất bản lại bất cứ lúc nào.`;
}

function TrackHeaderActions({
  track,
  isTrackOwner,
  isReviewer,
  canReorder,
  isFirstTrack,
  isLastTrack,
  ownedSubmittableCount,
  ownedDraftLessonCount,
  enrolledCount,
  lastStageId,
  stageCount,
  nextStageOrder,
  canDeleteTrack,
  onMoveUp,
  onMoveDown,
  onEditTrack,
  onDeleteTrack,
  onCreateStageInTrack,
  onBatchTransitionTrack,
  onArchiveTrack,
}: TrackHeaderActionsProps) {
  const access = useCmsAccess();
  const canPublish = access.can(CmsAction.REVIEW, CmsResource.LESSON);
  const isTrackArchived = track.status === ContentStatus.ARCHIVED;
  const showArchiveBtn =
    isReviewer &&
    Boolean(onArchiveTrack) &&
    (track.status === ContentStatus.PUBLISHED || isTrackArchived);

  if (!isTrackOwner && !showArchiveBtn) return null;

  return (
    <div
      className="flex shrink-0 items-center gap-1.5"
      onClick={(e) => e.stopPropagation()}
    >
      {isTrackOwner && canReorder && onMoveUp && onMoveDown && (
        <>
          <button
            type="button"
            disabled={isFirstTrack}
            title="Đưa mạch lên"
            aria-label={`Đưa ${track.title} lên`}
            onClick={onMoveUp}
            className={REORDER_BTN_CLASS}
          >
            <ArrowUp size={13} />
          </button>
          <button
            type="button"
            disabled={isLastTrack}
            title="Đưa mạch xuống"
            aria-label={`Đưa ${track.title} xuống`}
            onClick={onMoveDown}
            className={REORDER_BTN_CLASS}
          >
            <ArrowDown size={13} />
          </button>
        </>
      )}
      {isTrackOwner &&
        !isTrackArchived &&
        ownedSubmittableCount > 0 &&
        onBatchTransitionTrack && (
          <button
            type="button"
            onClick={() =>
              onBatchTransitionTrack(
                track,
                ownedSubmittableCount,
                ownedDraftLessonCount,
              )
            }
            className={TRACK_BATCH_BTN_CLASS}
          >
            {canPublish ? <Upload size={12} /> : <Send size={12} />}
            <span>
              {track.status === ContentStatus.PUBLISHED
                ? canPublish
                  ? `Xuất bản ${ownedSubmittableCount} chặng`
                  : `Gửi duyệt ${ownedSubmittableCount} chặng`
                : canPublish
                  ? 'Xuất bản mạch'
                  : 'Gửi duyệt'}
            </span>
          </button>
        )}
      {isTrackOwner && !isTrackArchived && onCreateStageInTrack && (
        <button
          type="button"
          onClick={() =>
            onCreateStageInTrack(track.id, lastStageId, nextStageOrder)
          }
          className={TRACK_ACTION_BTN_CLASS}
        >
          <Plus size={13} />
          <span>Thêm chặng</span>
        </button>
      )}
      {showArchiveBtn && onArchiveTrack && (
        <ArchiveStatusButton
          status={track.status}
          isReviewer={isReviewer}
          confirmMessage={buildTrackArchiveConfirmMessage(enrolledCount)}
          itemTitle={track.title}
          promptReason
          onChangeStatus={(next, reason) => onArchiveTrack(track, next, reason)}
          className={TRACK_ACTION_BTN_CLASS}
        />
      )}
      {isTrackOwner && onEditTrack && (
        <button
          type="button"
          title="Sửa mạch"
          onClick={() => onEditTrack(track)}
          className={ICON_ACTION_BTN_CLASS}
        >
          <Pencil size={13} />
        </button>
      )}
      {isTrackOwner && canDeleteTrack && onDeleteTrack && (
        <button
          type="button"
          title="Xóa mạch"
          aria-label={`Xóa mạch ${track.title}`}
          onClick={() => onDeleteTrack(track, stageCount)}
          className="rounded-lg border border-slate-200 bg-white p-1.5 text-rose-600 transition-colors hover:bg-rose-50 cursor-pointer"
        >
          <Trash2 size={13} />
        </button>
      )}
      {isTrackOwner && !canDeleteTrack && enrolledCount > 0 && Boolean(onDeleteTrack) && (
        <button
          type="button"
          disabled
          title={`Không thể xóa: có ${enrolledCount} học viên đang theo học trong mạch này`}
          aria-label={`Không thể xóa mạch ${track.title}: có ${enrolledCount} học viên đang theo học`}
          className="rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-slate-300 cursor-not-allowed"
        >
          <Trash2 size={13} />
        </button>
      )}
    </div>
  );
}

interface TrackStageListProps {
  readonly stages: readonly LearningPathItem[];
  readonly ownedStages: readonly LearningPathItem[];
  readonly isTrackOwner: boolean;
  readonly canReorder: boolean;
  readonly currentUserId: string | null;
  readonly isReviewer: boolean;
  readonly pendingRevisions?: ReadonlyMap<string, ContentRevisionItem>;
  readonly onSelectPath: (id: string) => void;
  readonly onEditPath?: (path: LearningPathItem) => void;
  readonly onDeletePath?: (path: LearningPathItem) => void;
  readonly onMoveStage?: LearningPathListPanelProps['onMoveStage'];
}

function TrackStageList({
  stages,
  ownedStages,
  isTrackOwner,
  canReorder,
  currentUserId,
  isReviewer,
  pendingRevisions,
  onSelectPath,
  onEditPath,
  onDeletePath,
  onMoveStage,
}: TrackStageListProps) {
  if (stages.length === 0) {
    return (
      <p className="px-5 py-5 text-center text-xs text-slate-400">
        Chưa có chặng nào.
      </p>
    );
  }
  return (
    <>
      {stages.map((stage, idx) => {
        const isStageOwner = isRecordOwner(stage.createdBy, currentUserId);
        const ownedIdx = ownedStages.findIndex((s) => s.id === stage.id);
        const canMoveStage =
          isTrackOwner &&
          isStageOwner &&
          canReorder &&
          Boolean(onMoveStage) &&
          ownedStages.length > 1;
        const prerequisiteTitle =
          stage.prerequisitePath?.title ??
          (stage.prerequisitePathId
            ? stages.find((s) => s.id === stage.prerequisitePathId)?.title ?? null
            : null);
        return (
          <PathSequenceRow
            key={stage.id}
            path={stage}
            orderLabel={`${idx + 1}.`}
            prerequisiteTitle={prerequisiteTitle}
            pendingRevision={pendingRevisions?.get(stage.id)}
            onSelect={onSelectPath}
            onEditPath={isStageOwner ? onEditPath : undefined}
            onDeletePath={isStageOwner ? onDeletePath : undefined}
            canDeletePath={
              isStageOwner && canDeleteLearningPath(stage, isReviewer)
            }
            isFirst={ownedIdx <= 0}
            isLast={ownedIdx < 0 || ownedIdx >= ownedStages.length - 1}
            onMoveUp={
              canMoveStage ? () => onMoveStage!(stage.id, -1, ownedStages) : undefined
            }
            onMoveDown={
              canMoveStage ? () => onMoveStage!(stage.id, 1, ownedStages) : undefined
            }
          />
        );
      })}
    </>
  );
}

interface TrackSectionProps {
  readonly track: CurriculumTrackItem;
  readonly stages: readonly LearningPathItem[];
  readonly isCollapsed: boolean;
  readonly onToggleCollapse: (trackId: string) => void;
  readonly onSelectPath: (id: string) => void;
  readonly onEditPath?: (path: LearningPathItem) => void;
  readonly onDeletePath?: (path: LearningPathItem) => void;
  readonly onMoveStage?: LearningPathListPanelProps['onMoveStage'];
  readonly onMoveUp?: () => void;
  readonly onMoveDown?: () => void;
  readonly isFirstTrack: boolean;
  readonly isLastTrack: boolean;
  readonly canReorder: boolean;
  readonly isTrackOwner: boolean;
  readonly currentUserId: string | null;
  readonly isReviewer: boolean;
  readonly pendingRevisions?: ReadonlyMap<string, ContentRevisionItem>;
  readonly onEditTrack?: LearningPathListPanelProps['onEditTrack'];
  readonly onDeleteTrack?: LearningPathListPanelProps['onDeleteTrack'];
  readonly onCreateStageInTrack?: LearningPathListPanelProps['onCreateStageInTrack'];
  readonly onBatchTransitionTrack?: LearningPathListPanelProps['onBatchTransitionTrack'];
  readonly onArchiveTrack?: LearningPathListPanelProps['onArchiveTrack'];
}

export function TrackSection(props: TrackSectionProps) {
  const { track, stages, isCollapsed, onToggleCollapse, currentUserId } = props;
  const lastStage = stages[stages.length - 1] ?? null;
  const canDeleteTrack = canDeleteCurriculumTrack(track, stages, props.isReviewer);
  const ownedStages = stages.filter((s) =>
    isRecordOwner(s.createdBy, currentUserId),
  );
  const ownedSubmittableStages = ownedStages.filter(
    (s) =>
      s.status === ContentStatus.DRAFT || s.status === ContentStatus.REJECTED,
  );
  const ownedDraftLessonCount = countOwnedDraftLessonsInStages(
    ownedSubmittableStages,
    currentUserId,
  );
  const enrolledCount = countEnrolledInStages(stages);

  return (
    <section className={SECTION_CARD_CLASS}>
      <div
        onClick={() => onToggleCollapse(track.id)}
        className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-3.5 cursor-pointer hover:bg-slate-100/60 transition-colors"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleCollapse(track.id);
            }}
            aria-label={
              isCollapsed ? `Mở rộng ${track.title}` : `Thu gọn ${track.title}`
            }
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            {isCollapsed ? <ChevronRight size={14} /> : <ChevronDown size={14} />}
          </button>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-semibold text-slate-900">
                {track.title}
              </h3>
              <StatusPill status={track.status} />
              <span className="text-xs text-slate-400 tabular-nums">
                {stages.length} chặng
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums ${
                  enrolledCount > 0
                    ? 'bg-slate-100 text-slate-700'
                    : 'bg-slate-50 text-slate-400'
                }`}
              >
                <Users size={11} aria-hidden="true" />
                {enrolledCount} học viên
              </span>
            </div>
            {track.description && (
              <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">
                {track.description}
              </p>
            )}
          </div>
        </div>

        <TrackHeaderActions
          track={track}
          isTrackOwner={props.isTrackOwner}
          isReviewer={props.isReviewer}
          canReorder={props.canReorder}
          isFirstTrack={props.isFirstTrack}
          isLastTrack={props.isLastTrack}
          ownedSubmittableCount={ownedSubmittableStages.length}
          ownedDraftLessonCount={ownedDraftLessonCount}
          enrolledCount={enrolledCount}
          lastStageId={lastStage?.id ?? null}
          stageCount={stages.length}
          nextStageOrder={stages.length + 1}
          canDeleteTrack={canDeleteTrack}
          onMoveUp={props.onMoveUp}
          onMoveDown={props.onMoveDown}
          onEditTrack={props.onEditTrack}
          onDeleteTrack={props.onDeleteTrack}
          onCreateStageInTrack={props.onCreateStageInTrack}
          onBatchTransitionTrack={props.onBatchTransitionTrack}
          onArchiveTrack={props.onArchiveTrack}
        />
      </div>

      {track.status === ContentStatus.REJECTED && track.rejectionReason && (
        <div
          role="alert"
          className="flex items-start gap-2 border-b border-rose-200 bg-rose-50 px-5 py-2 text-xs text-rose-800"
        >
          <AlertTriangle size={13} className="mt-0.5 shrink-0 text-rose-600" />
          <p className="whitespace-pre-line break-words">
            <strong className="font-semibold">Cần sửa:</strong>{' '}
            {track.rejectionReason}
          </p>
        </div>
      )}

      {!isCollapsed && (
        <div className="divide-y divide-slate-100">
          <TrackStageList
            stages={stages}
            ownedStages={ownedStages}
            isTrackOwner={props.isTrackOwner}
            canReorder={props.canReorder}
            currentUserId={currentUserId}
            isReviewer={props.isReviewer}
            pendingRevisions={props.pendingRevisions}
            onSelectPath={props.onSelectPath}
            onEditPath={props.onEditPath}
            onDeletePath={props.onDeletePath}
            onMoveStage={props.onMoveStage}
          />
        </div>
      )}
    </section>
  );
}

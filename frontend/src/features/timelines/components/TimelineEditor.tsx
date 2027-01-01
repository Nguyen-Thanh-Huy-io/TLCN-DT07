'use client';

import React, { useState } from 'react';
import { AlertCircle, AlertTriangle, Plus } from 'lucide-react';
import { ContentStatus } from '@/constants/enums';
import { formatDraftSavedTime } from '@/hooks/useLocalDraftAutosave';
import { EditorAccessDeniedView } from '@/components/common/EditorAccessDeniedView';
import { ContentReviewWorkspaceModal } from '@/features/revisions/ContentReviewWorkspaceModal';
import { resolveReviewPreviewModel } from '@/features/revisions/review-preview.registry';
import {
  EditorRevisionBanner,
  RevisionHistoryModal,
} from '@/features/revisions/RevisionPanels';
import { TopicPicker, type PickedTopic } from '@/features/topics/components/TopicEditor';
import { USER_ROLE } from '@/services/auth/public-auth.service';
import { useCmsAccess } from '@/services/auth/use-cms-access';
import type {
  TimelineMapPinItem,
  TimelineMapRouteItem,
  TimelineMapTerritoryItem,
} from '@/services/entities/topic.service';
import { PUBLIC_ROUTES } from '@/services/public/public-content.service';
import type { PendingTimelineMapDraft } from '../utils/timeline-map-proposal.util';
import { TimelineMapPinsTab } from './TimelineMapPinsTab';
import {
  TimelineCoverImageField,
  TimelineEditorTabBar,
  TimelineEditorToolbar,
  TimelineNodeDraftCard,
  TimelineReadOnlyBanner,
} from './TimelineEditorParts';
import { TimelineEditorTab, type NodeDraft } from '../utils/timeline-editor.util';
import { useTimelineEditor } from '../hooks/useTimelineEditor';
import { useTimelineMapData } from '../hooks/useTimelineMapData';

const EMPTY_NODE_VALIDATION = {
  errors: {},
  publishDateError: null,
  warnings: [],
  hasErrors: false,
  hasOrderWarning: false,
};

interface LivePreviewSource {
  readonly title: string;
  readonly description: string;
  readonly coverImageUrl: string;
  readonly topic: PickedTopic | null;
  readonly nodes: readonly NodeDraft[];
  readonly mapPins?: readonly TimelineMapPinItem[];
  readonly territories?: readonly TimelineMapTerritoryItem[];
  readonly routes?: readonly TimelineMapRouteItem[];
}

function buildLivePreviewPayload(source: LivePreviewSource): Record<string, unknown> {
  return {
    title: source.title.trim() || 'Dòng thời gian mới',
    description: source.description,
    coverImageUrl: source.coverImageUrl,
    topicId: source.topic?.id ?? null,
    topic: source.topic ? { id: source.topic.id, name: source.topic.name } : null,
    nodes: source.nodes.map((n) => ({
      ...(n.id ? { id: n.id } : {}),
      title: n.title.trim(),
      description: n.description,
      imageUrl: n.imageUrl,
      dateText: n.dateText,
      year: n.year,
      month: n.month,
      day: n.day,
      endYear: n.endYear,
      articles: n.linkedArticles.map((art) => ({
        articleId: art.id,
        article: { id: art.id, title: art.title },
      })),
    })),
    ...(source.mapPins?.length ? { mapPins: source.mapPins } : {}),
    ...(source.territories?.length ? { territories: source.territories } : {}),
    ...(source.routes?.length ? { routes: source.routes } : {}),
  };
}

interface LivePreviewModalProps {
  readonly source: LivePreviewSource;
  readonly subtitle?: string;
  readonly publicHref: string | null;
  readonly isPublished: boolean;
  readonly loading?: boolean;
  readonly onClose: () => void;
}

function LivePreviewModalShell({
  source,
  subtitle,
  publicHref,
  isPublished,
  loading = false,
  onClose,
}: LivePreviewModalProps) {
  const labels = source.topic ? { [source.topic.id]: source.topic.name } : undefined;
  const previewModel = resolveReviewPreviewModel('TIMELINE', buildLivePreviewPayload(source), labels);
  return (
    <ContentReviewWorkspaceModal
      isOpen
      eyebrow="Xem trước dòng thời gian"
      title={source.title.trim() || 'Dòng thời gian mới'}
      subtitle={subtitle}
      loading={loading}
      previewModel={previewModel}
      publicHref={publicHref}
      isPublished={isPublished}
      onClose={onClose}
    />
  );
}

function ExistingTimelineLivePreviewModal(
  props: LivePreviewModalProps & {
    readonly timelineId: string;
    readonly proposeChangesOnly: boolean;
    readonly refreshTick: number;
    readonly snapshotMapOverride: PendingTimelineMapDraft | null;
  },
) {
  const mapData = useTimelineMapData({
    timelineId: props.timelineId,
    loadBoundaries: false,
    proposeChangesOnly: props.proposeChangesOnly,
    refreshTick: props.refreshTick,
    snapshotMapOverride: props.snapshotMapOverride,
  });
  return (
    <LivePreviewModalShell
      source={{
        ...props.source,
        mapPins: mapData.pins,
        territories: mapData.hydratedTerritories,
        routes: mapData.routes,
      }}
      subtitle={props.subtitle}
      publicHref={props.publicHref}
      isPublished={props.isPublished}
      loading={mapData.loading}
      onClose={props.onClose}
    />
  );
}

function TimelineLivePreviewModal({
  timelineId,
  status,
  canPublish,
  author,
  savedSlug,
  mapRefreshTick,
  snapshotMapOverride,
  source,
  onClose,
}: {
  readonly timelineId?: string;
  readonly status: ContentStatus;
  readonly canPublish: boolean;
  readonly author: { fullName?: string | null; username?: string | null } | null | undefined;
  readonly savedSlug: string | null;
  readonly mapRefreshTick: number;
  readonly snapshotMapOverride: PendingTimelineMapDraft | null;
  readonly source: LivePreviewSource;
  readonly onClose: () => void;
}) {
  const subtitle = author
    ? `Tác giả: ${author.fullName || author.username}`
    : 'Bản xem trước trực tiếp (chưa lưu)';
  const isPublished = status === ContentStatus.PUBLISHED;
  const publicHref = savedSlug && isPublished ? PUBLIC_ROUTES.TIMELINE(savedSlug) : null;
  const sharedProps = { source, subtitle, publicHref, isPublished, onClose };

  return timelineId ? (
    <ExistingTimelineLivePreviewModal
      {...sharedProps}
      timelineId={timelineId}
      proposeChangesOnly={isPublished && !canPublish}
      refreshTick={mapRefreshTick}
      snapshotMapOverride={snapshotMapOverride}
    />
  ) : (
    <LivePreviewModalShell {...sharedProps} />
  );
}

export function TimelineEditor({ timelineId }: { timelineId?: string }) {
  const editor = useTimelineEditor(timelineId);
  const access = useCmsAccess();
  const [previewOpen, setPreviewOpen] = useState(false);

  if (editor.loading) {
    return <div className="p-10 text-center text-slate-500">Đang tải…</div>;
  }

  const input =
    'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-slate-400';
  const inputError =
    'w-full rounded-lg border border-red-400 bg-red-50/40 px-3 py-2 text-sm text-slate-800 outline-none focus:border-red-500';
  const label = 'mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600';
  const showTitleError =
    editor.submitted || editor.touchedFields.title ? editor.validation.titleError : null;
  const showPublishTopicError = editor.publishAttempted
    ? editor.validation.publishTopicError
    : null;
  const isEditMode = Boolean(timelineId);
  const handleUseSnapshot =
    editor.canEditCurrent && !editor.isReviewer ? editor.applySnapshotToForm : undefined;

  if (
    isEditMode &&
    !editor.error &&
    editor.isReadOnly &&
    access.user?.role === USER_ROLE.MODERATOR
  ) {
    return (
      <EditorAccessDeniedView
        entityLabel="Dòng thời gian"
        backLabel="Quay lại danh sách dòng thời gian"
        publicHref={
          editor.savedSlug && editor.status === ContentStatus.PUBLISHED
            ? PUBLIC_ROUTES.TIMELINE(editor.savedSlug)
            : null
        }
        onBack={editor.goBack}
      />
    );
  }

  return (
    <div
      className={
        editor.activeTab === TimelineEditorTab.MAP
          ? 'w-full max-w-none px-4 py-5 sm:px-6'
          : 'mx-auto w-full max-w-[1440px] px-4 py-5 sm:px-6'
      }
    >
      <TimelineEditorToolbar
        title={editor.title}
        timelineId={timelineId}
        status={editor.status}
        reviewerName={editor.reviewerName}
        savedSlug={editor.savedSlug}
        isArchived={editor.isArchived}
        canEdit={editor.canEditCurrent}
        isReviewer={editor.isReviewer}
        canPublish={editor.canPublish}
        canArchive={editor.canArchive}
        saving={editor.saving}
        savingAction={editor.savingAction}
        onBack={editor.goBack}
        onSave={(nextStatus, actionKey) => void editor.save(nextStatus, actionKey)}
        onArchiveStatus={(next, reason) => void editor.changeArchiveStatus(next, reason)}
        onOpenHistory={() => editor.setHistoryOpen(true)}
        onPreview={() => setPreviewOpen(true)}
      />

      {isEditMode && editor.author && (
        <div className="-mt-3 mb-4 flex items-center gap-2 px-1 text-xs text-slate-500">
          <span>
            Người tạo:{' '}
            <span className="font-semibold text-slate-700">
              {editor.author.fullName || editor.author.username}
            </span>
          </span>
        </div>
      )}

      {editor.isReadOnly && (
        <TimelineReadOnlyBanner
          isReviewer={editor.isReviewer}
          isSuperAdmin={editor.isSuperAdmin}
        />
      )}

      {editor.restoredDraftAt !== null && !editor.isReadOnly && !editor.isArchived && (
        <div
          role="status"
          data-testid="timeline-draft-restored-banner"
          className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-900"
        >
          <span>
            Đã khôi phục bản nháp tự lưu lúc {formatDraftSavedTime(editor.restoredDraftAt)}
          </span>
          <button
            type="button"
            onClick={editor.discardRestoredDraft}
            className="cursor-pointer rounded-md border border-amber-300 bg-white px-2.5 py-1 font-semibold text-amber-900 hover:bg-amber-100"
          >
            Bỏ bản nháp tạm
          </button>
        </div>
      )}

      {editor.historyOpen && timelineId && (
        <RevisionHistoryModal
          type="TIMELINE"
          contentId={timelineId}
          onClose={() => editor.setHistoryOpen(false)}
          onChanged={(message) => {
            editor.setHistoryOpen(false);
            editor.handleRevisionChanged(message);
          }}
          onUseSnapshot={handleUseSnapshot}
        />
      )}

      {previewOpen && (
        <TimelineLivePreviewModal
          timelineId={timelineId}
          status={editor.status as ContentStatus}
          canPublish={editor.canPublish}
          author={editor.author}
          savedSlug={editor.savedSlug}
          mapRefreshTick={editor.mapRefreshTick}
          snapshotMapOverride={editor.snapshotMapOverride}
          source={{
            title: editor.title,
            description: editor.description,
            coverImageUrl: editor.coverImageUrl,
            topic: editor.topic,
            nodes: editor.nodes,
          }}
          onClose={() => setPreviewOpen(false)}
        />
      )}

      {timelineId && (
        <EditorRevisionBanner
          type="TIMELINE"
          contentId={timelineId}
          status={editor.status}
          pending={editor.pendingRevision}
          notice={editor.notice}
          onChanged={editor.handleRevisionChanged}
          onUseSnapshot={handleUseSnapshot}
        />
      )}

      {editor.status === ContentStatus.REJECTED && editor.rejectionReason && (
        <div
          role="alert"
          className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-900"
        >
          <strong className="block font-bold">Lý do từ chối từ Người duyệt:</strong>
          <p className="mt-1 whitespace-pre-line">{editor.rejectionReason}</p>
        </div>
      )}
      {editor.status === ContentStatus.ARCHIVED && editor.rejectionReason && (
        <div
          role="status"
          className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900"
        >
          <strong className="block font-bold">Lý do lưu trữ:</strong>
          <p className="mt-1 whitespace-pre-line">{editor.rejectionReason}</p>
        </div>
      )}
      {editor.error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {editor.error}
        </div>
      )}
      {editor.notice && editor.status !== ContentStatus.PUBLISHED && (
        <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          {editor.notice}
        </div>
      )}

      {timelineId && (
        <TimelineEditorTabBar
          activeTab={editor.activeTab}
          nodeCount={editor.nodes.length}
          onChangeTab={editor.setActiveTab}
        />
      )}

      {timelineId && editor.activeTab === TimelineEditorTab.MAP ? (
        <TimelineMapPinsTab
          timelineId={timelineId}
          lockedForEditor={editor.isReadOnly}
          timelineStatus={editor.status}
          timelineNodes={editor.timelineNodeRefs}
          proposeChangesOnly={
            editor.status === ContentStatus.PUBLISHED && !editor.canPublish
          }
          refreshTick={editor.mapRefreshTick}
          snapshotMapOverride={editor.snapshotMapOverride}
          onRevisionProposed={editor.handleMapRevisionProposed}
        />
      ) : (
        <fieldset disabled={editor.isReadOnly} className="space-y-4">
          <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className={label}>Tiêu đề *</label>
              <input
                className={showTitleError ? inputError : input}
                aria-invalid={Boolean(showTitleError) || undefined}
                value={editor.title}
                onBlur={() => editor.markTouched('title')}
                onChange={(e) => editor.setTitle(e.target.value)}
                placeholder="Nhà Trần và ba lần kháng chiến chống Nguyên Mông"
              />
              {showTitleError && (
                <p className="mt-1 flex items-center gap-1 text-xs font-medium text-red-600">
                  <AlertCircle size={13} className="shrink-0" />
                  {showTitleError}
                </p>
              )}
            </div>
            <div className="sm:col-span-2">
              <label className={label}>Chủ đề / Thời kỳ lịch sử</label>
              <TopicPicker
                value={editor.topic}
                onChange={editor.setTopic}
                placeholder="Gắn dòng thời gian vào Chủ đề / Thời kỳ (vd. Thời Nhà Trần)..."
              />
              {showPublishTopicError && (
                <p className="mt-1 flex items-center gap-1 text-xs font-medium text-red-600">
                  <AlertCircle size={13} className="shrink-0" />
                  {showPublishTopicError}
                </p>
              )}
            </div>
            <div className="sm:col-span-2">
              <label className={label}>Mô tả</label>
              <textarea
                rows={2}
                className={`${input} min-h-[64px]`}
                value={editor.description}
                onChange={(e) => editor.setDescription(e.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <TimelineCoverImageField
                value={editor.coverImageUrl}
                onChange={editor.setCoverImageUrl}
                disabled={editor.isReadOnly || editor.saving}
                onError={editor.setError}
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <h2 className="flex-1 text-base font-bold text-slate-900">
                Các mốc ({editor.nodes.length})
                {editor.visibleNodeErrorCount > 0 && (
                  <span className="ml-2 inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-0.5 align-middle text-[11px] font-semibold text-red-700">
                    <AlertCircle size={12} /> {editor.visibleNodeErrorCount} lỗi cần sửa
                  </span>
                )}
                {editor.validation.warningsCount > 0 && (
                  <span className="ml-2 inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 align-middle text-[11px] font-semibold text-amber-800">
                    <AlertTriangle size={12} /> {editor.validation.warningsCount} cảnh báo
                  </span>
                )}
              </h2>
              {editor.nodes.length > 1 && (
                <button
                  type="button"
                  onClick={editor.sortByYear}
                  className="secondary-button !h-8 !text-xs"
                >
                  Sắp theo năm
                </button>
              )}
              <button
                type="button"
                onClick={editor.addNode}
                className="primary-button !h-8 !text-xs"
              >
                <Plus size={14} /> Thêm mốc
              </button>
            </div>

            {editor.nodes.length === 0 && (
              <p className="text-sm text-slate-500">Chưa có mốc nào.</p>
            )}
            <ol className="space-y-4">
              {editor.nodes.map((n, i) => (
                <TimelineNodeDraftCard
                  key={n.key}
                  node={n}
                  index={i}
                  totalNodes={editor.nodes.length}
                  nodeValidation={editor.validation.nodesByKey[n.key] ?? EMPTY_NODE_VALIDATION}
                  submitted={editor.submitted}
                  publishAttempted={editor.publishAttempted}
                  titleTouched={Boolean(editor.touchedFields[`nodeTitle:${n.key}`])}
                  onMarkTouched={editor.markTouched}
                  onUpdate={editor.updateNode}
                  onMove={editor.moveNode}
                  onRemove={editor.removeNode}
                  onSortByYear={editor.sortByYear}
                  onError={editor.setError}
                />
              ))}
            </ol>
          </div>
        </fieldset>
      )}
    </div>
  );
}

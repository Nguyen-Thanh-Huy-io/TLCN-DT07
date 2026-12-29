'use client';

import React from 'react';
import { AlertCircle, AlertTriangle, Plus } from 'lucide-react';
import { ContentStatus } from '@/constants/enums';
import { RevisionHistoryModal } from '@/features/revisions/RevisionPanels';
import { TopicPicker } from '@/features/topics/components/TopicEditor';
import { TopicCoverImagePicker } from '@/features/topics/components/TopicCoverImagePicker';
import { TimelineMapPinsTab } from './TimelineMapPinsTab';
import {
  TimelineEditorTabBar,
  TimelineEditorToolbar,
  TimelineNodeDraftCard,
  TimelineReadOnlyBanner,
} from './TimelineEditorParts';
import { TimelineEditorTab } from '../utils/timeline-editor.util';
import { useTimelineEditor } from '../hooks/useTimelineEditor';

const EMPTY_NODE_VALIDATION = {
  errors: {},
  warnings: [],
  hasErrors: false,
  hasOrderWarning: false,
};

export function TimelineEditor({ timelineId }: { timelineId?: string }) {
  const editor = useTimelineEditor(timelineId);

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
        savedSlug={editor.savedSlug}
        isArchived={editor.isArchived}
        canEdit={editor.canEditCurrent}
        isReviewer={editor.isReviewer}
        saving={editor.saving}
        savingAction={editor.savingAction}
        onBack={editor.goBack}
        onSave={(nextStatus, actionKey) => void editor.save(nextStatus, actionKey)}
        onOpenHistory={() => editor.setHistoryOpen(true)}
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

      {editor.isReadOnly && <TimelineReadOnlyBanner isReviewer={editor.isReviewer} />}

      {editor.historyOpen && timelineId && (
        <RevisionHistoryModal
          type="TIMELINE"
          contentId={timelineId}
          onClose={() => editor.setHistoryOpen(false)}
          onChanged={(message) => {
            editor.setHistoryOpen(false);
            editor.setNotice(message);
            void editor.load(timelineId);
          }}
        />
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
        />
      ) : (
        <fieldset disabled={editor.isArchived || editor.isReadOnly} className="space-y-6">
          <div className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className={label}>Tiêu đề *</label>
              <input
                className={showTitleError ? inputError : input}
                aria-invalid={Boolean(showTitleError) || undefined}
                value={editor.title}
                onBlur={() => editor.markTouched('title')}
                onChange={(e) => {
                  editor.setTitle(e.target.value);
                  editor.markTouched('title');
                }}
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
              {showPublishTopicError ? (
                <p className="mt-1 flex items-center gap-1 text-xs font-medium text-red-600">
                  <AlertCircle size={13} className="shrink-0" />
                  {showPublishTopicError}
                </p>
              ) : !editor.topic ? (
                <p className="mt-1 text-xs text-slate-500">
                  Có thể để trống khi lưu nháp; bắt buộc gắn trước khi xuất bản.
                </p>
              ) : null}
            </div>
            <div className="sm:col-span-2">
              <label className={label}>Mô tả</label>
              <textarea
                className={`${input} min-h-[70px]`}
                value={editor.description}
                onChange={(e) => editor.setDescription(e.target.value)}
              />
            </div>
            <div className="sm:col-span-2">
              <TopicCoverImagePicker
                value={editor.coverImageUrl}
                onChange={editor.setCoverImageUrl}
                disabled={editor.isArchived || editor.saving}
                title="Ảnh bìa dòng thời gian"
                compact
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

'use client';

import React from 'react';
import { FileText, Paperclip } from 'lucide-react';
import { ContentStatus, DifficultyLevel } from '@/constants/enums';
import { TagItem } from '@/types/models';
import { CmsAction, CmsResource, useCmsAccess } from '@/services/auth/use-cms-access';
import { TopicCoverImagePicker } from '@/features/topics/components/TopicCoverImagePicker';
import { LessonHeaderMetaData, LessonMediaItem } from '../types/editor.types';
import { ResourceLinkBlockData } from '../types/block-builder.types';
import { LessonDifficultySelector } from './LessonEditorHeader';
import { LessonTagPicker } from './LessonTagPicker';
import { LessonMediaManager } from './LessonMediaManager';
import {
  LessonHeadlineFields,
  LessonReferencesSection,
  LessonReviewSummaryCard,
} from './LessonInfoProfileParts';

export interface LessonInfoProfileTabProps {
  lessonId: string | null;
  status: ContentStatus;
  saving: boolean;
  canPublish?: boolean;
  assigneeName: string;
  assigneeRoleLabel: string;
  reviewerName?: string | null;
  lastSavedTime: string | null;
  headerMeta: LessonHeaderMetaData;
  topics: Array<{ id: string; name: string }>;
  onHeaderMetaChange: <K extends keyof LessonHeaderMetaData>(
    field: K,
    val: LessonHeaderMetaData[K],
  ) => void;
  currentTopicName?: string;
  hasTopic: boolean;
  onOpenTopicPicker: () => void;
  thumbnailUrl: string;
  onThumbnailChange: (url: string) => void;
  difficulty: DifficultyLevel;
  setDifficulty: (val: DifficultyLevel) => void;
  selectedTags: TagItem[];
  setSelectedTags: (tags: TagItem[]) => void;
  displayOrder: number;
  setDisplayOrder: (val: number) => void;
  mediaList: LessonMediaItem[];
  onAddMedia: (item: LessonMediaItem) => void;
  onRemoveMedia: (index: number) => void;
  sourceReferenceNote: string;
  setSourceReferenceNote: (val: string) => void;
  resourceLinks: ResourceLinkBlockData[];
  onAddResourceLink: () => void;
  onUpdateResourceLink: (id: string, updates: Partial<ResourceLinkBlockData>) => void;
  onRemoveResourceLink: (id: string) => void;
  wordCount: number;
  estimatedReadMinutes: number;
  blockCount: number;
  onSwitchToCms: () => void;
  onOpenHistory: () => void;
}

export function LessonInfoProfileTab({
  lessonId,
  status,
  saving,
  canPublish,
  assigneeName,
  assigneeRoleLabel,
  reviewerName,
  lastSavedTime,
  headerMeta,
  onHeaderMetaChange,
  currentTopicName,
  hasTopic,
  onOpenTopicPicker,
  thumbnailUrl,
  onThumbnailChange,
  difficulty,
  setDifficulty,
  selectedTags,
  setSelectedTags,
  displayOrder,
  setDisplayOrder,
  mediaList,
  onAddMedia,
  onRemoveMedia,
  sourceReferenceNote,
  setSourceReferenceNote,
  resourceLinks,
  onAddResourceLink,
  onUpdateResourceLink,
  onRemoveResourceLink,
  wordCount,
  estimatedReadMinutes,
  blockCount,
  onSwitchToCms,
  onOpenHistory,
}: LessonInfoProfileTabProps) {
  const access = useCmsAccess();
  const canPublishDirectly =
    canPublish ??
    (access.can(CmsAction.REVIEW, CmsResource.LESSON) ||
      access.can(CmsAction.ARCHIVE, CmsResource.LESSON));

  return (
    <div className="grid w-full grid-cols-1 items-start gap-5 animate-in fade-in-50 duration-150 lg:grid-cols-12">
      <div className="flex flex-col gap-5 lg:col-span-7">
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs md:p-6">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-amber-200/70 bg-amber-50 text-amber-700">
              <FileText size={16} />
            </span>
            <div>
              <h2 className="text-[15px] font-bold text-slate-900">Thông tin bài học</h2>
              <p className="text-[13px] text-slate-500">
                Tiêu đề biên tập và tóm tắt hiển thị ở danh mục tìm kiếm
              </p>
            </div>
          </div>

          <LessonHeadlineFields
            data={headerMeta}
            currentTopicName={currentTopicName}
            disabled={saving}
            onChange={onHeaderMetaChange}
          />
        </section>

        <LessonReferencesSection
          saving={saving}
          sourceReferenceNote={sourceReferenceNote}
          setSourceReferenceNote={setSourceReferenceNote}
          resourceLinks={resourceLinks}
          onAddResourceLink={onAddResourceLink}
          onUpdateResourceLink={onUpdateResourceLink}
          onRemoveResourceLink={onRemoveResourceLink}
        />

        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xs md:p-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-200/70 bg-emerald-50 text-emerald-700">
                <Paperclip size={16} />
              </span>
              <div>
                <h2 className="text-sm font-bold text-slate-900">Tài liệu &amp; Tệp đính kèm</h2>
                <p className="text-xs text-slate-500">
                  Tài liệu PDF, tư liệu lịch sử hoặc ảnh minh họa cho bài học
                </p>
              </div>
            </div>
            {mediaList.length > 0 && (
              <span className="rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700">
                {mediaList.length} tệp
              </span>
            )}
          </div>

          <LessonMediaManager
            mediaList={mediaList}
            onAddMedia={onAddMedia}
            onRemoveMedia={onRemoveMedia}
            disabled={saving}
          />
        </section>
      </div>

      <div className="flex flex-col gap-5 lg:col-span-5">
        <section className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <div className="space-y-2.5 p-4">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-800">
                <span className="inline-block h-2 w-2 rounded-full bg-blue-600" />
                <span>Chủ đề chính</span>
                <span className="text-rose-500">*</span>
              </label>
              <span className="rounded border border-blue-200/60 bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                Bắt buộc
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50 p-3">
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-slate-900">
                  {currentTopicName || 'Chưa gắn vào Chủ đề nào'}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  {currentTopicName
                    ? 'Gom nhóm bài học vào lộ trình học tập'
                    : 'Chọn chủ đề để hiển thị trên cây kiến thức'}
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenTopicPicker}
                disabled={saving}
                className="shrink-0 cursor-pointer rounded-lg border border-blue-200 bg-white px-3 py-1.5 text-xs font-bold text-blue-700 shadow-2xs transition hover:border-blue-300 hover:text-blue-800"
              >
                {currentTopicName ? 'Đổi chủ đề' : 'Chọn chủ đề'}
              </button>
            </div>
          </div>

          <div className="p-4">
            <TopicCoverImagePicker
              value={thumbnailUrl}
              onChange={onThumbnailChange}
              disabled={saving}
              title="Ảnh đại diện bài học"
              compact
            />
          </div>

          <div className="space-y-2 p-4" data-testid="sidebar-tags-field">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wide text-slate-700">
                Thẻ tìm kiếm
              </span>
              {selectedTags.length > 0 && (
                <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                  {selectedTags.length} thẻ
                </span>
              )}
            </div>
            <LessonTagPicker
              selectedTags={selectedTags}
              onChange={setSelectedTags}
              disabled={saving}
              hideLabel
            />
          </div>

          <div className="p-4">
            <LessonDifficultySelector
              value={difficulty}
              onChange={setDifficulty}
              disabled={saving}
            />
          </div>

          <div className="flex items-center justify-between p-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wide text-slate-700">
                Thứ tự hiển thị
              </span>
              <p className="text-[11px] text-slate-400">Vị trí bài học trong chương (1, 2, 3...)</p>
            </div>
            <input
              type="number"
              min={1}
              value={displayOrder}
              onChange={(e) => setDisplayOrder(Math.max(1, parseInt(e.target.value, 10) || 1))}
              disabled={saving}
              className="w-20 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-center text-sm font-bold focus:border-blue-600 focus:outline-none"
            />
          </div>
        </section>

        <LessonReviewSummaryCard
          lessonId={lessonId}
          status={status}
          assigneeName={assigneeName}
          assigneeRoleLabel={assigneeRoleLabel}
          reviewerName={reviewerName}
          canPublishDirectly={canPublishDirectly}
          title={headerMeta.title}
          hasTopic={hasTopic}
          blockCount={blockCount}
          wordCount={wordCount}
          estimatedReadMinutes={estimatedReadMinutes}
          lastSavedTime={lastSavedTime}
          onOpenHistory={onOpenHistory}
          onSwitchToCms={onSwitchToCms}
        />
      </div>
    </div>
  );
}

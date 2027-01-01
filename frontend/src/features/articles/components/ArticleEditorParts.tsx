'use client';

import React, { type RefObject } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, ExternalLink, Save, Send, Upload } from 'lucide-react';
import { APP_ROUTES } from '@/constants/routes';
import { ContentStatus } from '@/constants/enums';
import { ArchiveStatusButton } from '@/components/common/CommonUi';
import { LoadingButton, LoadingButtonVariant } from '@/components/common/LoadingButton';
import type { TagItem } from '@/types/models';
import { LessonTagPicker } from '@/features/lessons/components/LessonTagPicker';
import { TopicCoverImagePicker } from '@/features/topics/components/TopicCoverImagePicker';
import type {
  ArticleItem,
  ArticleMetadata,
  ArticlePayload,
  CategoryItem,
  ContentStatusValue,
} from '@/services/entities/article.service';
import { PUBLIC_ROUTES } from '@/services/public/public-content.service';
import { TopicPicker, type PickedTopic } from '@/features/topics/components/TopicEditor';
import { StatusPill, YearInput } from './ArticleList';
import { CategoryPicker } from './CategoryPicker';

export enum ArticleSaveAction {
  DRAFT = 'DRAFT',
  PENDING_REVIEW = 'PENDING_REVIEW',
  PUBLISHED = 'PUBLISHED',
  SAVE = 'SAVE',
  ARCHIVE = 'ARCHIVE',
}

export interface ArticleDraftSnapshot {
  form: ArticlePayload;
  topic: PickedTopic | null;
  selectedTags: TagItem[];
  metadata: ArticleMetadata;
  aliasesText: string;
  sourcesText: string;
}

export function buildArticlePayload(params: {
  form: ArticlePayload;
  metadata: ArticleMetadata;
  aliasesText: string;
  sourcesText: string;
  canFeature: boolean;
  nextStatus?: ContentStatusValue;
}): ArticlePayload {
  const { form, metadata, aliasesText, sourcesText, canFeature, nextStatus } = params;
  const parsedAliases = aliasesText.split(/[,;\r\n]+/).map((item) => item.trim()).filter(Boolean);
  const parsedSources = sourcesText.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const { isFeatured, ...restForm } = form;
  return {
    ...restForm,
    ...(canFeature ? { isFeatured } : {}),
    title: form.title.trim(),
    slug: blankToNull(form.slug) ?? undefined,
    summary: blankToNull(form.summary),
    coverImageUrl: blankToNull(form.coverImageUrl),
    coverCaption: blankToNull(form.coverCaption),
    dateText: blankToNull(form.dateText),
    metadata: {
      ...metadata,
      aliases: parsedAliases.length > 0 ? parsedAliases : undefined,
      sources: parsedSources.length > 0 ? parsedSources : undefined,
    },
    ...(nextStatus ? { status: nextStatus } : {}),
  };
}

export const EMPTY_ARTICLE_PAYLOAD: ArticlePayload = {
  title: '',
  slug: '',
  categoryId: null,
  topicId: null,
  tagIds: [],
  summary: '',
  coverImageUrl: '',
  coverCaption: '',
  contentBlocks: [],
  dateText: '',
  startYear: null,
  endYear: null,
  isFeatured: false,
  displayOrder: 0,
};

export const blankToNull = (v: string | null | undefined) => (v && v.trim() ? v.trim() : null);

export function pickedTopicOf(
  topicId: string | null | undefined,
  candidates: Array<{ id: string; name: string; slug: string } | null | undefined>,
): PickedTopic | null {
  if (!topicId) return null;
  return candidates.find((t) => t?.id === topicId) ?? { id: topicId, name: 'Chủ đề trong bản sửa chờ duyệt' };
}

export function mapArticleDetailToDraft(
  detail: ArticleItem,
  fetched: ArticleItem,
): ArticleDraftSnapshot {
  const loadedMeta = detail.metadata ?? {};
  return {
    topic: pickedTopicOf(detail.topicId, [detail.topic, fetched.topic]),
    form: {
      title: detail.title,
      slug: detail.slug,
      categoryId: detail.categoryId,
      topicId: detail.topicId ?? null,
      tagIds: detail.tagIds ?? detail.tags.map((t) => t.id),
      summary: detail.summary ?? '',
      coverImageUrl: detail.coverImageUrl ?? '',
      coverCaption: detail.coverCaption ?? '',
      contentBlocks: detail.contentBlocks ?? [],
      dateText: detail.dateText ?? '',
      startYear: detail.startYear,
      endYear: detail.endYear,
      isFeatured: detail.isFeatured,
      displayOrder: detail.displayOrder,
    },
    selectedTags: (fetched.tags ?? []).map((t) => ({ ...t, colorHex: t.colorHex ?? undefined })),
    metadata: loadedMeta,
    aliasesText: (loadedMeta.aliases ?? []).join(', '),
    sourcesText: (loadedMeta.sources ?? []).join('\n'),
  };
}

export function resolveArticleSaveAction(
  nextStatus?: ContentStatusValue,
  actionKey?: ArticleSaveAction,
): ArticleSaveAction {
  if (actionKey) return actionKey;
  if (nextStatus === ContentStatus.PUBLISHED) return ArticleSaveAction.PUBLISHED;
  if (nextStatus === ContentStatus.PENDING_REVIEW) {
    return ArticleSaveAction.PENDING_REVIEW;
  }
  if (nextStatus === ContentStatus.DRAFT) return ArticleSaveAction.DRAFT;
  return ArticleSaveAction.SAVE;
}

export function getArticleSaveToastTitle(
  action: ArticleSaveAction,
  isCreate: boolean,
): { loading: string; success: string } {
  if (action === ArticleSaveAction.PUBLISHED) {
    return {
      loading: 'Đang xuất bản bài viết...',
      success: 'Đã xuất bản bài viết',
    };
  }
  if (action === ArticleSaveAction.PENDING_REVIEW) {
    return {
      loading: 'Đang gửi duyệt bài viết...',
      success: isCreate ? 'Đã gửi duyệt bài viết' : 'Đã gửi bài viết vào hàng chờ duyệt',
    };
  }
  return {
    loading: isCreate ? 'Đang lưu bài viết mới...' : 'Đang lưu bài viết...',
    success: isCreate ? 'Đã tạo bài viết nháp' : 'Đã lưu bài viết',
  };
}

const INPUT_CLS =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-slate-400';
const LABEL_CLS = 'mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600';

export interface ArticleEditorHeaderBarProps {
  title: string;
  isEdit: boolean;
  status: ContentStatusValue;
  reviewerName?: string | null;
  savedSlug: string | null;
  canEditContent: boolean;
  canPublish: boolean;
  canArchive: boolean;
  archiveWarningNotice?: string | null;
  saving: boolean;
  savingAction: ArticleSaveAction | null;
  onBack: () => void;
  onSave: (nextStatus?: ContentStatusValue, actionKey?: ArticleSaveAction) => void;
  onArchiveStatus: (nextStatus: ContentStatusValue, archiveReason?: string) => void;
}

export function ArticleEditorHeaderBar({
  title,
  isEdit,
  status,
  reviewerName,
  savedSlug,
  canEditContent,
  canPublish,
  canArchive,
  archiveWarningNotice,
  saving,
  savingAction,
  onBack,
  onSave,
  onArchiveStatus,
}: ArticleEditorHeaderBarProps) {
  return (
    <div className="mb-4 flex flex-wrap items-center gap-3 border-b border-slate-200 pb-4">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex cursor-pointer items-center gap-1 text-sm text-slate-600 hover:text-slate-900"
      >
        <ArrowLeft size={16} /> Bài viết
      </button>
      <h1 className="min-w-0 flex-1 truncate text-lg font-bold text-slate-900">
        {title || (isEdit ? 'Bài viết' : 'Bài viết mới')}
      </h1>
      {isEdit && <StatusPill status={status} />}
      {isEdit && reviewerName?.trim() && (
        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50/70 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
          <CheckCircle2 size={12} className="shrink-0 text-emerald-600" />
          <span className="max-w-[180px] truncate">Duyệt bởi: {reviewerName.trim()}</span>
        </span>
      )}
      {savedSlug && status === ContentStatus.PUBLISHED && (
        <a
          href={PUBLIC_ROUTES.ARTICLE(savedSlug)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-sm text-slate-600 hover:text-slate-900"
        >
          <ExternalLink size={14} /> Xem công khai
        </a>
      )}
      {canEditContent && status !== ContentStatus.PUBLISHED && status !== ContentStatus.ARCHIVED && (
        <>
          <LoadingButton
            variant={LoadingButtonVariant.SECONDARY}
            loading={savingAction === ArticleSaveAction.DRAFT}
            loadingText="Đang lưu..."
            disabled={saving}
            icon={<Save size={15} />}
            onClick={() => onSave(ContentStatus.DRAFT, ArticleSaveAction.DRAFT)}
            className="!h-9 !text-sm"
          >
            Lưu bản nháp
          </LoadingButton>
          {canPublish ? (
            <LoadingButton
              variant={LoadingButtonVariant.PRIMARY}
              loading={savingAction === ArticleSaveAction.PUBLISHED}
              loadingText="Đang xuất bản..."
              disabled={saving}
              icon={<Upload size={15} />}
              onClick={() => onSave(ContentStatus.PUBLISHED, ArticleSaveAction.PUBLISHED)}
              className="!h-9 !text-sm"
            >
              Xuất bản
            </LoadingButton>
          ) : (
            <LoadingButton
              variant={LoadingButtonVariant.PRIMARY}
              loading={savingAction === ArticleSaveAction.PENDING_REVIEW}
              loadingText="Đang gửi..."
              disabled={saving}
              icon={<Send size={15} />}
              onClick={() => onSave(ContentStatus.PENDING_REVIEW, ArticleSaveAction.PENDING_REVIEW)}
              className="!h-9 !text-sm"
            >
              Gửi duyệt
            </LoadingButton>
          )}
        </>
      )}
      {canEditContent && status === ContentStatus.PUBLISHED && (
        <>
          <LoadingButton
            variant={LoadingButtonVariant.PRIMARY}
            loading={savingAction === ArticleSaveAction.SAVE}
            loadingText="Đang lưu..."
            disabled={saving}
            icon={<Save size={15} />}
            onClick={() => onSave(undefined, ArticleSaveAction.SAVE)}
            className="!h-9 !text-sm"
          >
            {canArchive ? 'Lưu thay đổi' : 'Gửi bản sửa'}
          </LoadingButton>
          {canArchive && (
            <LoadingButton
              variant={LoadingButtonVariant.SECONDARY}
              loading={savingAction === ArticleSaveAction.DRAFT}
              loadingText="Đang chuyển..."
              disabled={saving}
              onClick={() => onSave(ContentStatus.DRAFT, ArticleSaveAction.DRAFT)}
              className="!h-9 !text-sm"
            >
              Chuyển về nháp
            </LoadingButton>
          )}
        </>
      )}
      {canEditContent && status === ContentStatus.ARCHIVED && (
        <>
          <LoadingButton
            variant={LoadingButtonVariant.SECONDARY}
            loading={savingAction === ArticleSaveAction.SAVE}
            loadingText="Đang lưu..."
            disabled={saving}
            icon={<Save size={15} />}
            onClick={() => onSave(undefined, ArticleSaveAction.SAVE)}
            className="!h-9 !text-sm"
          >
            Lưu thay đổi
          </LoadingButton>
          {!canPublish && (
            <LoadingButton
              variant={LoadingButtonVariant.PRIMARY}
              loading={savingAction === ArticleSaveAction.PENDING_REVIEW}
              loadingText="Đang gửi duyệt..."
              disabled={saving}
              icon={<Send size={15} />}
              onClick={() => onSave(ContentStatus.PENDING_REVIEW, ArticleSaveAction.PENDING_REVIEW)}
              className="!h-9 !text-sm"
            >
              Gửi duyệt lại
            </LoadingButton>
          )}
        </>
      )}
      {isEdit && (
        <ArchiveStatusButton
          status={status}
          isReviewer={canArchive}
          disabled={saving}
          loading={savingAction === ArticleSaveAction.ARCHIVE}
          warningNotice={archiveWarningNotice}
          itemTitle={title}
          promptReason
          onChangeStatus={onArchiveStatus}
        />
      )}
    </div>
  );
}

export interface ArticleEditorInfoTabProps {
  isEdit: boolean;
  form: ArticlePayload;
  topic: PickedTopic | null;
  categories: CategoryItem[];
  selectedTags: TagItem[];
  aliasesText: string;
  sourcesText: string;
  saving: boolean;
  canFeature: boolean;
  error: string | null;
  titleInputRef: RefObject<HTMLInputElement | null>;
  onChangeField: <K extends keyof ArticlePayload>(key: K, value: ArticlePayload[K]) => void;
  onClearError: () => void;
  onChangeAliases: (next: string) => void;
  onChangeSources: (next: string) => void;
  onChangeTopic: (next: PickedTopic | null) => void;
  onChangeTags: (nextTags: TagItem[]) => void;
}

export function ArticleEditorInfoTab({
  isEdit,
  form,
  topic,
  categories,
  selectedTags,
  aliasesText,
  sourcesText,
  saving,
  canFeature,
  error,
  titleInputRef,
  onChangeField,
  onClearError,
  onChangeAliases,
  onChangeSources,
  onChangeTopic,
  onChangeTags,
}: ArticleEditorInfoTabProps) {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <div className="min-w-0 space-y-4 rounded-xl border border-slate-200 bg-white p-5">
        <div>
          <label className={LABEL_CLS}>Tiêu đề *</label>
          <input
            ref={titleInputRef}
            className={INPUT_CLS}
            value={form.title}
            onChange={(e) => {
              onChangeField('title', e.target.value);
              if (error) onClearError();
            }}
            placeholder="Trần Hưng Đạo"
          />
        </div>
        {isEdit && (
          <div>
            <label className={LABEL_CLS}>Đường dẫn (slug)</label>
            <input
              className={INPUT_CLS}
              value={form.slug ?? ''}
              onChange={(e) => onChangeField('slug', e.target.value)}
              placeholder="Bỏ trống để tự sinh từ tiêu đề"
            />
          </div>
        )}
        <div>
          <label className={LABEL_CLS}>Tóm tắt</label>
          <textarea
            className={`${INPUT_CLS} min-h-[90px]`}
            value={form.summary ?? ''}
            onChange={(e) => onChangeField('summary', e.target.value)}
            placeholder="1-3 câu, hiện ở thẻ danh sách và kết quả tìm kiếm"
          />
        </div>

        <fieldset className="rounded-lg border border-slate-200 p-4">
          <legend className="px-1 text-xs font-bold uppercase text-slate-600">Niên đại</legend>
          <div className="grid gap-4 sm:grid-cols-3">
            <YearInput label="Năm bắt đầu" value={form.startYear ?? null} onChange={(v) => onChangeField('startYear', v)} />
            <YearInput label="Năm kết thúc" value={form.endYear ?? null} onChange={(v) => onChangeField('endYear', v)} />
            <div>
              <label className={LABEL_CLS}>Nhãn hiển thị</label>
              <input
                className={INPUT_CLS}
                value={form.dateText ?? ''}
                onChange={(e) => onChangeField('dateText', e.target.value)}
                placeholder="Ví dụ: 1228? – 1300"
              />
            </div>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Nhân vật: năm sinh – mất · Sự kiện: năm diễn ra · Di tích: năm xây dựng. Dùng để sắp xếp bài trong chuyên mục.
          </p>
        </fieldset>

        <div>
          <label className={LABEL_CLS}>Tên gọi khác / Miếu hiệu</label>
          <input
            className={INPUT_CLS}
            value={aliasesText}
            onChange={(e) => onChangeAliases(e.target.value)}
            placeholder="vd. Hưng Đạo Đại Vương, Trần Quốc Tuấn (phân cách bằng dấu phẩy)"
          />
        </div>

        <div>
          <label className={LABEL_CLS}>Nguồn tư liệu tham khảo</label>
          <textarea
            className={`${INPUT_CLS} min-h-[75px]`}
            value={sourcesText}
            onChange={(e) => onChangeSources(e.target.value)}
            placeholder="Mỗi dòng 1 nguồn tham khảo (vd. Đại Việt sử ký toàn thư)"
          />
          <p className="mt-1 text-xs text-slate-500">Nhập mỗi nguồn trên 1 dòng.</p>
        </div>
      </div>

      <div className="min-w-0 space-y-4">
        <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
          <div className="space-y-2.5 p-4">
            <div className="flex items-start justify-between gap-2">
              <label className={`${LABEL_CLS} !mb-0`}>Chuyên mục</label>
              <Link href={APP_ROUTES.CATEGORIES} className="shrink-0 text-xs font-medium text-blue-700 hover:underline">
                Quản lý →
              </Link>
            </div>
            <CategoryPicker
              categories={categories}
              value={form.categoryId ?? null}
              onChange={(nextId) => onChangeField('categoryId', nextId)}
            />
          </div>

          <div className="space-y-2.5 p-4">
            <div>
              <label className={`${LABEL_CLS} !mb-0`}>Chủ đề</label>
              <p className="text-[11px] text-slate-500">
                Phân loại kiến thức lịch sử · Liên kết bài viết, bài học, luyện tập
              </p>
            </div>
            <TopicPicker
              value={topic}
              onChange={onChangeTopic}
              placeholder="Chưa gắn Chủ đề (tùy chọn)"
              allowEmpty
            />
          </div>

          <div className="space-y-2 p-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <label className={`${LABEL_CLS} !mb-0`}>Thẻ tìm kiếm</label>
                <p className="text-[11px] text-slate-500">Dùng cho các nội dung cắt ngang nhiều Chủ đề</p>
              </div>
              <Link href={APP_ROUTES.TAGS.LIST} className="shrink-0 text-xs font-medium text-blue-700 hover:underline">
                Quản lý
              </Link>
            </div>
            <LessonTagPicker selectedTags={selectedTags} onChange={onChangeTags} disabled={saving} hideLabel />
          </div>
        </div>

        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
          <TopicCoverImagePicker
            value={form.coverImageUrl ?? ''}
            onChange={(url) => onChangeField('coverImageUrl', url)}
            disabled={saving}
            title="Ảnh bìa bài viết"
            compact
          />
          <div>
            <label className={LABEL_CLS}>Chú thích ảnh</label>
            <input
              className={INPUT_CLS}
              value={form.coverCaption ?? ''}
              onChange={(e) => onChangeField('coverCaption', e.target.value)}
            />
          </div>
          {canFeature ? (
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={Boolean(form.isFeatured)}
                onChange={(e) => onChangeField('isFeatured', e.target.checked)}
              />
              <span>Nổi bật (hiện ở trang chủ)</span>
            </label>
          ) : form.isFeatured ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
              ★ Bài viết đang được Quản trị hệ thống ghim nổi bật trên Trang chủ.
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

'use client';

import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Info,
  Layers,
  Loader2,
  Search,
  UserCheck,
} from 'lucide-react';
import type { CommonFilterOption, ContentStatus } from '@/constants/enums';
import type {
  CmsAccessActor,
  CmsAccessSubject,
  CmsAction,
  CmsResource,
} from '@/services/auth/cms-rbac.policy';
import {
  AuthorDirectoryContentType,
  type AuthorDirectoryItem,
  type AuthorDirectorySummary,
} from '@/services/entities/dashboard.service';
import {
  ALL_AUTHORS_FILTER,
  AUTHOR_CONTENT_TYPE_TABS,
  AUTHOR_DIRECTORY_LABELS,
  AUTHOR_ROLE_BADGE_MAP,
  AUTHOR_STATUS_FILTER_OPTIONS,
  formatAuthorDisplayName,
  getAuthorContentTypeConfig,
} from './author-directory.constants';
import { AuthorDirectoryContentRow } from './AuthorDirectoryContentRow';
import { AuthorTrackGroupList } from './AuthorTrackGroupList';

export interface AuthorDirectoryContentListProps {
  readonly selectedAuthorId: string | null;
  readonly selectedAuthor: AuthorDirectorySummary | null;
  readonly activeType: AuthorDirectoryContentType;
  readonly statusFilter: CommonFilterOption.ALL | ContentStatus;
  readonly searchInput: string;
  readonly items: readonly AuthorDirectoryItem[];
  readonly itemsTotal: number;
  readonly page: number;
  readonly totalPages: number;
  readonly loading: boolean;
  readonly error: string | null;
  readonly busyItemId: string | null;
  readonly busyTrackId: string | null;
  readonly actor: CmsAccessActor | null | undefined;
  readonly can: (
    action: CmsAction,
    resource: CmsResource,
    subject?: CmsAccessSubject,
  ) => boolean;
  readonly onChangeType: (type: AuthorDirectoryContentType) => void;
  readonly onChangeStatus: (status: CommonFilterOption.ALL | ContentStatus) => void;
  readonly onChangeSearch: (value: string) => void;
  readonly onChangePage: (page: number) => void;
  readonly onRetry: () => void;
  readonly onOpenPreview: (item: AuthorDirectoryItem) => void;
  readonly onOpenLessonPreview: (lessonId: string) => void;
  readonly onOpenQuizPreview: (quizId: string) => void;
  readonly onArchiveStatusChange: (
    item: AuthorDirectoryItem,
    nextStatus: ContentStatus,
    archiveReason?: string,
  ) => void;
  readonly onArchiveTrackStatus: (
    trackId: string,
    nextStatus: ContentStatus,
    archiveReason?: string,
  ) => void;
  readonly onToggleFeatured: (item: AuthorDirectoryItem) => void;
  readonly onRequestDelete: (item: AuthorDirectoryItem) => void;
}

function resolveContentHeader(
  isAllAuthors: boolean,
  selectedAuthor: AuthorDirectorySummary | null,
) {
  if (isAllAuthors || !selectedAuthor) {
    return {
      title: AUTHOR_DIRECTORY_LABELS.ALL_AUTHORS_HEADER_TITLE,
      subtitle: AUTHOR_DIRECTORY_LABELS.ALL_AUTHORS_HEADER_SUBTITLE,
      roleBadge: undefined,
    };
  }
  return {
    title: formatAuthorDisplayName(selectedAuthor),
    subtitle: `@${selectedAuthor.username}`,
    roleBadge: AUTHOR_ROLE_BADGE_MAP[selectedAuthor.role],
  };
}

function renderRowMetaLine(
  isAllAuthors: boolean,
  showTypeBadge: boolean,
  item: AuthorDirectoryItem,
): React.ReactNode {
  const reviewerName = item.reviewerName?.trim() || '';
  const showAuthor = isAllAuthors && Boolean(item.authorName);
  if (!showTypeBadge && !showAuthor && !reviewerName) return undefined;

  const typeConfig = showTypeBadge ? getAuthorContentTypeConfig(item.type) : null;

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
      {typeConfig && (
        <span
          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${typeConfig.badgeClassName}`}
        >
          {typeConfig.label}
        </span>
      )}
      {showAuthor && (
        <span className="inline-flex items-center gap-1">
          <span>{AUTHOR_DIRECTORY_LABELS.AUTHOR_META_PREFIX}</span>
          <span className="font-medium text-slate-700">{item.authorName}</span>
        </span>
      )}
      {reviewerName && (
        <span className="inline-flex items-center gap-1">
          <span>{AUTHOR_DIRECTORY_LABELS.REVIEWER_META_PREFIX}</span>
          <span className="font-medium text-slate-700">{reviewerName}</span>
        </span>
      )}
    </div>
  );
}

export function AuthorDirectoryContentList({
  selectedAuthorId,
  selectedAuthor,
  activeType,
  statusFilter,
  searchInput,
  items,
  itemsTotal,
  page,
  totalPages,
  loading,
  error,
  busyItemId,
  busyTrackId,
  actor,
  can,
  onChangeType,
  onChangeStatus,
  onChangeSearch,
  onChangePage,
  onRetry,
  onOpenPreview,
  onOpenLessonPreview,
  onOpenQuizPreview,
  onArchiveStatusChange,
  onArchiveTrackStatus,
  onToggleFeatured,
  onRequestDelete,
}: AuthorDirectoryContentListProps) {
  const isAllAuthors = selectedAuthorId === ALL_AUTHORS_FILTER;

  if (!selectedAuthorId || (!isAllAuthors && !selectedAuthor)) {
    return (
      <section className="flex min-h-[320px] flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-14 text-center shadow-2xs">
        <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-500">
          <UserCheck size={20} />
        </span>
        <p className="max-w-sm text-sm font-medium text-slate-600">
          {AUTHOR_DIRECTORY_LABELS.SELECT_AUTHOR_EMPTY}
        </p>
      </section>
    );
  }

  const {
    title: headerTitle,
    subtitle: headerSubtitle,
    roleBadge,
  } = resolveContentHeader(isAllAuthors, selectedAuthor);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-2xs overflow-hidden">
      <div className="border-b border-slate-200 p-4 sm:p-5 space-y-4">
        <div className="min-w-0 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            {isAllAuthors && (
              <Layers size={18} className="shrink-0 text-red-800" />
            )}
            <h2 className="text-lg font-bold text-slate-900 truncate">
              {headerTitle}
            </h2>
            {roleBadge && (
              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${roleBadge.className}`}
              >
                {roleBadge.label}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500">{headerSubtitle}</p>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(event) => onChangeSearch(event.target.value)}
              placeholder={
                activeType === AuthorDirectoryContentType.ALL
                  ? AUTHOR_DIRECTORY_LABELS.GLOBAL_SEARCH_PLACEHOLDER
                  : AUTHOR_DIRECTORY_LABELS.SEARCH_PLACEHOLDER
              }
              aria-label="Tìm kiếm nội dung theo tiêu đề"
              className="h-9 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-800 outline-none transition focus:border-red-400 focus:ring-2 focus:ring-red-100"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(event) =>
              onChangeStatus(event.target.value as CommonFilterOption.ALL | ContentStatus)
            }
            aria-label="Lọc theo trạng thái"
            className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none transition focus:border-red-400 focus:ring-2 focus:ring-red-100 sm:w-48"
          >
            {AUTHOR_STATUS_FILTER_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div
          role="tablist"
          aria-label="Loại nội dung"
          className="flex flex-wrap gap-1.5"
        >
          {AUTHOR_CONTENT_TYPE_TABS.map((tab) => {
            const isActive = activeType === tab.type;
            return (
              <button
                key={tab.type}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onChangeType(tab.type)}
                className={`inline-flex items-center rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  isActive
                    ? 'bg-red-800 text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200/70'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {(activeType === AuthorDirectoryContentType.LESSON ||
          activeType === AuthorDirectoryContentType.QUIZ) && (
          <div
            role="note"
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-200 bg-sky-50/70 px-3.5 py-2.5 text-xs text-sky-900"
          >
            <div className="flex items-start gap-2 min-w-0 flex-1">
              <Info size={14} className="mt-0.5 shrink-0 text-sky-700" />
              <span>
                {activeType === AuthorDirectoryContentType.LESSON
                  ? AUTHOR_DIRECTORY_LABELS.STANDALONE_LESSON_NOTICE
                  : AUTHOR_DIRECTORY_LABELS.STANDALONE_QUIZ_NOTICE}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onChangeType(AuthorDirectoryContentType.LEARNING_PATH)}
              className="shrink-0 rounded-lg border border-sky-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-sky-800 transition hover:bg-sky-100 cursor-pointer"
            >
              {AUTHOR_DIRECTORY_LABELS.GO_TO_LEARNING_PATHS_ACTION}
            </button>
          </div>
        )}
      </div>

      {error ? (
        <div className="p-8 text-center space-y-3">
          <p className="text-sm font-medium text-rose-700">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="secondary-button !h-9 !text-xs cursor-pointer"
          >
            {AUTHOR_DIRECTORY_LABELS.RETRY_ACTION}
          </button>
        </div>
      ) : loading ? (
        <div className="flex items-center justify-center gap-2 p-10 text-sm text-slate-500">
          <Loader2 size={16} className="animate-spin" />
          Đang tải danh sách nội dung...
        </div>
      ) : items.length === 0 ? (
        <div className="p-10 text-center text-sm text-slate-500">
          {AUTHOR_DIRECTORY_LABELS.EMPTY_CONTENTS}
        </div>
      ) : (
        <>
          {activeType === AuthorDirectoryContentType.LEARNING_PATH ? (
            <AuthorTrackGroupList
              items={items}
              showAuthor={isAllAuthors}
              busyItemId={busyItemId}
              busyTrackId={busyTrackId}
              actor={actor}
              can={can}
              onOpenPreview={onOpenPreview}
              onOpenLessonPreview={onOpenLessonPreview}
              onOpenQuizPreview={onOpenQuizPreview}
              onArchiveStatusChange={onArchiveStatusChange}
              onArchiveTrackStatus={onArchiveTrackStatus}
              onToggleFeatured={onToggleFeatured}
              onRequestDelete={onRequestDelete}
            />
          ) : (
            <ul className="divide-y divide-slate-100">
              {items.map((item) => (
                <AuthorDirectoryContentRow
                  key={item.id}
                  item={item}
                  metaBadges={renderRowMetaLine(
                    isAllAuthors,
                    activeType === AuthorDirectoryContentType.ALL,
                    item,
                  )}
                  isBusy={busyItemId === item.id}
                  actor={actor}
                  can={can}
                  onOpenPreview={onOpenPreview}
                  onArchiveStatusChange={onArchiveStatusChange}
                  onToggleFeatured={onToggleFeatured}
                  onRequestDelete={onRequestDelete}
                />
              ))}
            </ul>
          )}
          <nav
            aria-label="Phân trang nội dung tác giả"
            className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/60 px-4 py-3 text-xs text-slate-600"
          >
            <span className="tabular-nums">Tổng {itemsTotal} mục</span>
            {totalPages > 1 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1 || loading}
                  onClick={() => onChangePage(page - 1)}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 font-medium text-slate-700 transition hover:bg-slate-50 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <ChevronLeft size={14} />
                  {AUTHOR_DIRECTORY_LABELS.PREV_PAGE}
                </button>
                <span className="px-1.5 font-semibold text-slate-800 tabular-nums">
                  Trang {page} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages || loading}
                  onClick={() => onChangePage(page + 1)}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 font-medium text-slate-700 transition hover:bg-slate-50 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {AUTHOR_DIRECTORY_LABELS.NEXT_PAGE}
                  <ChevronRight size={14} />
                </button>
              </div>
            )}
          </nav>
        </>
      )}
    </section>
  );
}

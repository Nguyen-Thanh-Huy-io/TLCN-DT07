'use client';

import React, { useMemo, useState } from 'react';
import { CommonFilterOption, ContentStatus, IconName } from '@/constants/enums';
import { Icon } from '@/components/icons/Icon';
import { StatusPill } from '@/features/articles/components/ArticleList';
import {
  TablePaginationBar,
  paginateItems,
} from '@/components/common/TablePaginationBar';
import { PUBLIC_ROUTES } from '@/services/public/public-content.service';
import {
  CmsAction,
  CmsOwnershipScope,
  CmsResource,
  useCmsAccess,
  type CmsAccessActor,
} from '@/services/auth/use-cms-access';
import { LessonItem } from '@/types/models';

interface LessonLibraryPanelProps {
  lessons: LessonItem[];
  /** Tùy chọn cho unit test; trong app tự lấy từ `useCmsAccess()`. */
  actorOverride?: CmsAccessActor | null;
  searchTerm: string;
  onSearchChange: (value: string) => void;
  statusFilter: string;
  onStatusFilterChange: (value: string) => void;
  onCreateLesson: () => void;
  onOpenLesson: (lessonId: string) => void;
  onDeleteLesson: (lesson: LessonItem) => void;
}

export enum LibraryViewMode {
  GRID = 'GRID',
  LIST = 'LIST',
}

const DEFAULT_LIBRARY_PAGE_SIZE = 9;
const LIBRARY_PAGE_SIZE_OPTIONS = [9, 18, 36] as const;

const BTN_VIEW_MODE_BASE = 'w-7 h-7 flex items-center justify-center rounded-md transition cursor-pointer';
const BTN_VIEW_MODE_ACTIVE = 'bg-white text-slate-900 shadow-2xs';
const BTN_VIEW_MODE_INACTIVE = 'text-slate-500 hover:text-slate-800';
const SCOPE_BTN_BASE = 'h-full rounded-md px-2.5 transition cursor-pointer';

function LessonScopeToggle({
  mineOnly,
  onSelect,
}: {
  mineOnly: boolean;
  onSelect: (scope: CmsOwnershipScope) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Phạm vi bài học"
      className="inline-flex h-8 shrink-0 items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold"
    >
      <button
        type="button"
        onClick={() => onSelect(CmsOwnershipScope.MINE)}
        className={`${SCOPE_BTN_BASE} ${
          mineOnly ? BTN_VIEW_MODE_ACTIVE : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        Bài của tôi
      </button>
      <button
        type="button"
        onClick={() => onSelect(CmsOwnershipScope.ALL)}
        className={`${SCOPE_BTN_BASE} ${
          !mineOnly ? BTN_VIEW_MODE_ACTIVE : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        Tất cả hiển thị
      </button>
    </div>
  );
}

function LessonCardActions({
  lesson,
  canEdit,
  canDelete,
  onOpenLesson,
  onDeleteLesson,
  onViewReadOnly,
}: {
  lesson: LessonItem;
  canEdit: boolean;
  canDelete: boolean;
  onOpenLesson: (lessonId: string) => void;
  onDeleteLesson: (lesson: LessonItem) => void;
  onViewReadOnly: (lesson: LessonItem) => void;
}) {
  return (
    <>
      {canDelete && (
        <button
          type="button"
          onClick={() => onDeleteLesson(lesson)}
          title="Xóa bài học"
          className="flex items-center p-1 text-xs font-semibold text-slate-500 hover:text-rose-700 cursor-pointer"
        >
          <Icon name={IconName.TRASH} size={13} />
        </button>
      )}
      {canEdit ? (
        <button
          type="button"
          onClick={() => onOpenLesson(lesson.id)}
          className="flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-slate-900 cursor-pointer"
        >
          <span>Mở soạn thảo</span>
          <Icon name={IconName.ARROW} size={11} />
        </button>
      ) : (
        <button
          type="button"
          onClick={() => onViewReadOnly(lesson)}
          className="flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
        >
          <Icon name={IconName.EYE} size={12} />
          <span>Xem bài</span>
        </button>
      )}
    </>
  );
}

function LessonTagBadges({ tags }: { tags?: LessonItem['tags'] }) {
  if (!Array.isArray(tags) || tags.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1 pt-1">
      {tags.map((tag) => (
        <span
          key={tag.id}
          className="rounded-md border border-slate-200 bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700"
          style={
            tag.colorHex
              ? {
                  backgroundColor: `${tag.colorHex}15`,
                  color: tag.colorHex,
                  borderColor: `${tag.colorHex}40`,
                }
              : undefined
          }
        >
          #{tag.name}
        </span>
      ))}
    </div>
  );
}

/** Tab "Thư viện bài học": danh sách mọi bài học độc lập, tìm kiếm + lọc trạng thái + phân trang chuẩn CMS. */
export function LessonLibraryPanel({
  lessons,
  actorOverride,
  searchTerm,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  onCreateLesson,
  onOpenLesson,
  onDeleteLesson,
}: LessonLibraryPanelProps) {
  const access = useCmsAccess(actorOverride);
  const canCreate = access.can(CmsAction.CREATE, CmsResource.LESSON);
  const canArchive = access.can(CmsAction.ARCHIVE, CmsResource.LESSON);
  const [viewMode, setViewMode] = useState<LibraryViewMode>(LibraryViewMode.GRID);
  const [scopeOverride, setScopeOverride] = useState<CmsOwnershipScope | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_LIBRARY_PAGE_SIZE);

  const mineOnly = canArchive
    ? (scopeOverride ?? access.defaultScope()) === CmsOwnershipScope.MINE
    : true;
  const currentUserId = access.user?.id ?? null;

  const visibleLessons = useMemo(() => {
    if (!mineOnly) return lessons;
    if (!currentUserId) return [];
    return lessons.filter((l) => l.createdBy === currentUserId);
  }, [lessons, mineOnly, currentUserId]);

  const paginated = useMemo(
    () => paginateItems(visibleLessons, page, pageSize),
    [visibleLessons, page, pageSize],
  );

  const canEditLesson = (lesson: LessonItem) =>
    access.can(CmsAction.EDIT, CmsResource.LESSON, lesson);
  const canDeleteLesson = (lesson: LessonItem) =>
    access.can(CmsAction.DELETE, CmsResource.LESSON, lesson);

  const handleViewReadOnly = (lesson: LessonItem) => {
    if (lesson.status === ContentStatus.PUBLISHED && !canArchive) {
      window.open(PUBLIC_ROUTES.LESSON(lesson.slug), '_blank');
      return;
    }
    onOpenLesson(lesson.id);
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <div>
          <h2 className="text-sm font-bold tracking-tight text-slate-900">
            Thư viện Bài học
          </h2>
          <p className="mt-0.5 text-xs font-medium text-slate-500">
            Các bài học được soạn thảo và lưu độc lập.
          </p>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2.5 lg:w-auto">
          <div className="relative min-w-[180px] flex-1 sm:flex-none">
            <input
              type="text"
              placeholder="Tìm kiếm bài học..."
              value={searchTerm}
              onChange={(e) => {
                onSearchChange(e.target.value);
                setPage(1);
              }}
              className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 outline-none focus:border-slate-400 focus:bg-white sm:w-56"
            />
            <span className="absolute left-2.5 top-2 text-slate-400">
              <Icon name={IconName.SEARCH} size={13} />
            </span>
          </div>

          {canArchive && (
            <LessonScopeToggle
              mineOnly={mineOnly}
              onSelect={(scope) => {
                setScopeOverride(scope);
                setPage(1);
              }}
            />
          )}

          <select
            value={statusFilter}
            onChange={(e) => {
              onStatusFilterChange(e.target.value);
              setPage(1);
            }}
            className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 outline-none focus:border-slate-400 cursor-pointer"
          >
            <option value={CommonFilterOption.ALL}>Tất cả trạng thái</option>
            <option value={ContentStatus.PUBLISHED}>Đã xuất bản</option>
            <option value={ContentStatus.DRAFT}>Bản nháp</option>
            <option value={ContentStatus.PENDING_REVIEW}>Chờ duyệt</option>
            <option value={ContentStatus.ARCHIVED}>Lưu trữ</option>
          </select>

          <div className="flex shrink-0 items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode(LibraryViewMode.GRID)}
              title="Xem dạng lưới"
              className={`${BTN_VIEW_MODE_BASE} ${
                viewMode === LibraryViewMode.GRID ? BTN_VIEW_MODE_ACTIVE : BTN_VIEW_MODE_INACTIVE
              }`}
            >
              <Icon name={IconName.GRID} size={13} />
            </button>
            <button
              type="button"
              onClick={() => setViewMode(LibraryViewMode.LIST)}
              title="Xem dạng danh sách"
              className={`${BTN_VIEW_MODE_BASE} ${
                viewMode === LibraryViewMode.LIST ? BTN_VIEW_MODE_ACTIVE : BTN_VIEW_MODE_INACTIVE
              }`}
            >
              <Icon name={IconName.MENU} size={13} />
            </button>
          </div>

          {canCreate && (
            <button
              type="button"
              onClick={onCreateLesson}
              className="primary-button shrink-0 !h-8 !px-3.5 !text-xs font-bold"
            >
              <Icon name={IconName.PLUS} size={13} />
              <span>Soạn bài mới</span>
            </button>
          )}
        </div>
      </div>

      <div className="p-5">
        {visibleLessons.length === 0 ? (
          searchTerm.trim() || statusFilter !== CommonFilterOption.ALL ? (
            <div className="py-12 text-center text-xs font-medium text-slate-600">
              Không tìm thấy bài học nào phù hợp với bộ lọc hiện tại.
            </div>
          ) : (
            <div className="rounded-xl border-2 border-dashed border-slate-200 py-12 text-center">
              <p className="text-sm font-semibold text-slate-800">
                {mineOnly ? 'Bạn chưa soạn bài học nào' : 'Chưa có bài học nào'}
              </p>
              <p className="mt-1 text-xs text-slate-600">
                {mineOnly
                  ? 'Bắt đầu soạn bài học đầu tiên của bạn hoặc chuyển sang "Tất cả hiển thị" để xem các bài đã xuất bản.'
                  : 'Bắt đầu soạn bài học đầu tiên để xây dựng kho học liệu lịch sử.'}
              </p>
              {canCreate && (
                <div className="mt-4 flex justify-center">
                  <button
                    type="button"
                    onClick={onCreateLesson}
                    className="primary-button !h-8 !px-4 !text-xs font-bold"
                  >
                    <Icon name={IconName.PLUS} size={13} />
                    <span>Soạn bài học đầu tiên</span>
                  </button>
                </div>
              )}
            </div>
          )
        ) : viewMode === LibraryViewMode.GRID ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {paginated.pageItems.map((lesson) => (
              <div
                key={lesson.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 transition-all hover:border-slate-300 hover:shadow-2xs"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <StatusPill status={lesson.status} />
                    <span className="text-xs font-medium text-slate-500">
                      {lesson.createdAt ? new Date(lesson.createdAt).toLocaleDateString('vi-VN') : ''}
                    </span>
                  </div>

                  <h3 className="line-clamp-2 text-sm font-bold text-slate-900">
                    {lesson.title}
                  </h3>

                  {lesson.description && (
                    <p className="line-clamp-2 text-xs leading-relaxed text-slate-600">
                      {lesson.description}
                    </p>
                  )}

                  <LessonTagBadges tags={lesson.tags} />
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <span className="truncate text-xs text-slate-500">
                    {!mineOnly && lesson.creatorName
                      ? `Tác giả: ${lesson.creatorName}`
                      : lesson.updatedAt
                        ? `Cập nhật ${new Date(lesson.updatedAt).toLocaleDateString('vi-VN')}`
                        : ''}
                  </span>
                  <div className="flex shrink-0 items-center gap-2">
                    <LessonCardActions
                      lesson={lesson}
                      canEdit={canEditLesson(lesson)}
                      canDelete={canDeleteLesson(lesson)}
                      onOpenLesson={onOpenLesson}
                      onDeleteLesson={onDeleteLesson}
                      onViewReadOnly={handleViewReadOnly}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left font-bold text-slate-700">
                  <th className="px-3.5 py-2.5">Bài học</th>
                  <th className="px-3.5 py-2.5">Tóm tắt</th>
                  <th className="px-3.5 py-2.5">Trạng thái</th>
                  <th className="px-3.5 py-2.5">Cập nhật</th>
                  <th className="px-3.5 py-2.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {paginated.pageItems.map((lesson) => (
                  <tr
                    key={lesson.id}
                    className="border-b border-slate-100 last:border-b-0 hover:bg-slate-50/60"
                  >
                    <td className="px-3.5 py-2.5 align-top">
                      <div className="font-bold text-slate-900">{lesson.title}</div>
                      <LessonTagBadges tags={lesson.tags} />
                    </td>
                    <td className="max-w-xs px-3.5 py-2.5 align-top text-slate-600">
                      <span className="line-clamp-2 leading-relaxed">
                        {lesson.description || 'Chưa có mô tả tóm tắt'}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 align-top">
                      <StatusPill status={lesson.status} />
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5 align-top font-mono text-slate-600">
                      {lesson.updatedAt ? new Date(lesson.updatedAt).toLocaleDateString('vi-VN') : '-'}
                    </td>
                    <td className="whitespace-nowrap px-3.5 py-2.5 align-top text-right">
                      {canEditLesson(lesson) ? (
                        <button
                          type="button"
                          onClick={() => onOpenLesson(lesson.id)}
                          title="Mở soạn thảo"
                          className="p-1 text-slate-600 hover:text-slate-900 cursor-pointer"
                        >
                          <Icon name={IconName.EDIT} size={13} />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleViewReadOnly(lesson)}
                          title="Xem bài (chỉ đọc)"
                          className="p-1 text-slate-600 hover:text-slate-900 cursor-pointer"
                        >
                          <Icon name={IconName.EYE} size={13} />
                        </button>
                      )}
                      {canDeleteLesson(lesson) && (
                        <button
                          type="button"
                          onClick={() => onDeleteLesson(lesson)}
                          title="Xóa bài học"
                          className="p-1 text-slate-500 hover:text-rose-700 cursor-pointer"
                        >
                          <Icon name={IconName.TRASH} size={13} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <TablePaginationBar
        currentPage={paginated.currentPage}
        totalPages={paginated.totalPages}
        totalItems={paginated.totalItems}
        startIndex={paginated.startIndex}
        endIndex={paginated.endIndex}
        pageSize={pageSize}
        pageSizeOptions={LIBRARY_PAGE_SIZE_OPTIONS}
        itemLabel="bài học"
        onPageChange={setPage}
        onPageSizeChange={(next) => {
          setPageSize(next);
          setPage(1);
        }}
      />
    </div>
  );
}

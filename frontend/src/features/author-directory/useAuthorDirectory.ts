'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { CommonFilterOption, ContentStatus } from '@/constants/enums';
import { extractErrorMessage } from '@/services/api';
import { ArticleApiService } from '@/services/entities/article.service';
import {
  AuthorDirectoryContentType,
  DashboardApiService,
  type AuthorDirectoryItem,
  type AuthorDirectoryResponse,
  type AuthorDirectorySummary,
} from '@/services/entities/dashboard.service';
import { LearningPathApiService } from '@/services/entities/learner.service';
import { appToast } from '@/components/common/AppToastHost';
import { CmsPreviewKind } from '@/features/revisions/CmsContentPreviewModal';
import {
  ALL_AUTHORS_FILTER,
  AUTHOR_CONTENT_MUTATION_ADAPTERS,
  AUTHOR_DIRECTORY_PAGE_SIZE,
  AUTHOR_DIRECTORY_SEARCH_DEBOUNCE_MS,
  getAuthorContentTypeConfig,
  parseAuthorContentTypeParam,
} from './author-directory.constants';

export interface CmsPreviewTarget {
  readonly kind: CmsPreviewKind;
  readonly contentId: string;
}

export function useAuthorDirectory() {
  const searchParams = useSearchParams();
  const [directory, setDirectory] = useState<AuthorDirectoryResponse | null>(null);
  const [directoryLoading, setDirectoryLoading] = useState(true);
  const [directoryError, setDirectoryError] = useState<string | null>(null);

  const [selectedAuthorId, setSelectedAuthorId] = useState<string>(
    () => searchParams?.get('author')?.trim() || ALL_AUTHORS_FILTER,
  );
  const [activeType, setActiveType] = useState<AuthorDirectoryContentType>(() =>
    parseAuthorContentTypeParam(searchParams?.get('type')),
  );
  const [statusFilter, setStatusFilter] = useState<
    CommonFilterOption.ALL | ContentStatus
  >(CommonFilterOption.ALL);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<AuthorDirectoryItem[]>([]);
  const [itemsTotal, setItemsTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [itemsLoading, setItemsLoading] = useState(false);
  const [itemsError, setItemsError] = useState<string | null>(null);

  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [busyTrackId, setBusyTrackId] = useState<string | null>(null);
  const [previewTarget, setPreviewTarget] = useState<CmsPreviewTarget | null>(null);
  const [deletingItem, setDeletingItem] = useState<AuthorDirectoryItem | null>(null);

  const contentRequestSeq = useRef(0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, AUTHOR_DIRECTORY_SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const fetchDirectory = useCallback(async () => {
    setDirectoryError(null);
    setDirectoryLoading(true);
    try {
      const data = await DashboardApiService.getAuthorDirectory();
      setDirectory(data);
    } catch (err) {
      setDirectoryError(
        extractErrorMessage(err, 'Không tải được danh sách tác giả.'),
      );
    } finally {
      setDirectoryLoading(false);
    }
  }, []);

  const fetchContents = useCallback(async () => {
    const seq = ++contentRequestSeq.current;
    if (!selectedAuthorId) {
      setItems([]);
      setItemsTotal(0);
      setTotalPages(0);
      setItemsError(null);
      setItemsLoading(false);
      return;
    }
    setItemsError(null);
    setItemsLoading(true);
    try {
      const data = await DashboardApiService.getAuthorContents({
        authorId: selectedAuthorId,
        type: activeType,
        status:
          statusFilter === CommonFilterOption.ALL ? undefined : statusFilter,
        search: debouncedSearch || undefined,
        page,
        limit: AUTHOR_DIRECTORY_PAGE_SIZE,
      });
      if (seq !== contentRequestSeq.current) return;
      setItems(data.items);
      setItemsTotal(data.total);
      setTotalPages(data.totalPages);
    } catch (err) {
      if (seq !== contentRequestSeq.current) return;
      setItemsError(
        extractErrorMessage(err, 'Không tải được danh sách nội dung.'),
      );
    } finally {
      if (seq === contentRequestSeq.current) {
        setItemsLoading(false);
      }
    }
  }, [selectedAuthorId, activeType, statusFilter, debouncedSearch, page]);

  useEffect(() => {
    void Promise.resolve().then(() => fetchDirectory());
  }, [fetchDirectory]);

  useEffect(() => {
    if (!selectedAuthorId) return;
    void Promise.resolve().then(() => fetchContents());
  }, [selectedAuthorId, fetchContents]);

  const handleSelectAuthor = useCallback((authorId: string) => {
    setSelectedAuthorId(authorId);
    setPage(1);
  }, []);

  const handleChangeType = useCallback((type: AuthorDirectoryContentType) => {
    setActiveType(type);
    setPage(1);
  }, []);

  const handleChangeStatusFilter = useCallback(
    (status: CommonFilterOption.ALL | ContentStatus) => {
      setStatusFilter(status);
      setPage(1);
    },
    [],
  );

  const handleChangeSearch = useCallback((value: string) => {
    setSearchInput(value);
    setPage(1);
  }, []);

  const refreshAll = useCallback(async () => {
    if (!selectedAuthorId) {
      await fetchDirectory();
      return;
    }
    await Promise.all([fetchDirectory(), fetchContents()]);
  }, [selectedAuthorId, fetchDirectory, fetchContents]);

  const handleChangeStatus = useCallback(
    async (
      item: AuthorDirectoryItem,
      nextStatus: ContentStatus,
      archiveReason?: string,
    ) => {
      if (item.type === AuthorDirectoryContentType.ALL) return;
      const adapter = AUTHOR_CONTENT_MUTATION_ADAPTERS[item.type];
      const isArchiving = nextStatus === ContentStatus.ARCHIVED;
      setBusyItemId(item.id);
      try {
        await appToast.promise(
          adapter.updateStatus(item.id, nextStatus, archiveReason),
          {
            loading: {
              title: isArchiving ? 'Đang lưu trữ...' : 'Đang xuất bản lại...',
              message: item.title,
            },
            success: {
              title: isArchiving ? 'Đã lưu trữ nội dung' : 'Đã xuất bản lại nội dung',
              message: item.title,
            },
            error: (err) => ({
              title: isArchiving ? 'Lưu trữ thất bại' : 'Xuất bản lại thất bại',
              message: extractErrorMessage(err, 'Không thể cập nhật trạng thái.'),
            }),
          },
        );
        await refreshAll();
      } catch {
        // Toast đã hiển thị thông báo lỗi cụ thể.
      } finally {
        setBusyItemId(null);
      }
    },
    [refreshAll],
  );

  const handleToggleFeatured = useCallback(
    async (item: AuthorDirectoryItem) => {
      const nextFeatured = !item.isFeatured;
      setBusyItemId(item.id);
      try {
        await appToast.promise(
          ArticleApiService.setFeatured(item.id, nextFeatured),
          {
            loading: {
              title: nextFeatured ? 'Đang ghim nổi bật...' : 'Đang bỏ ghim...',
              message: item.title,
            },
            success: {
              title: nextFeatured ? 'Đã ghim bài viết nổi bật' : 'Đã bỏ ghim nổi bật',
              message: item.title,
            },
            error: (err) => ({
              title: 'Cập nhật nổi bật thất bại',
              message: extractErrorMessage(err, 'Không thể cập nhật trạng thái nổi bật.'),
            }),
          },
        );
        await refreshAll();
      } catch {
        // Toast đã hiển thị thông báo lỗi cụ thể.
      } finally {
        setBusyItemId(null);
      }
    },
    [refreshAll],
  );

  const handleConfirmDelete = useCallback(async () => {
    if (!deletingItem) return;
    const target = deletingItem;
    if (target.type === AuthorDirectoryContentType.ALL) return;
    const adapter = AUTHOR_CONTENT_MUTATION_ADAPTERS[target.type];
    const config = getAuthorContentTypeConfig(target.type);
    setBusyItemId(target.id);
    try {
      await appToast.promise(adapter.remove(target.id), {
        loading: {
          title: `Đang xóa ${config.itemTypeLabel}...`,
          message: target.title,
        },
        success: {
          title: `Đã xóa ${config.itemTypeLabel}`,
          message: target.title,
        },
        error: (err) => ({
          title: 'Xóa thất bại',
          message: extractErrorMessage(err, 'Không thể xóa nội dung.'),
        }),
      });
      await refreshAll();
    } catch {
      // Toast đã hiển thị thông báo lỗi cụ thể.
    } finally {
      setBusyItemId(null);
      setDeletingItem(null);
    }
  }, [deletingItem, refreshAll]);

  const handleChangeTrackStatus = useCallback(
    async (
      trackId: string,
      nextStatus: ContentStatus,
      archiveReason?: string,
    ) => {
      const isArchiving = nextStatus === ContentStatus.ARCHIVED;
      const trimmedReason = archiveReason?.trim();
      const payload = trimmedReason
        ? { status: nextStatus, archiveReason: trimmedReason }
        : { status: nextStatus };
      setBusyTrackId(trackId);
      try {
        await appToast.promise(
          LearningPathApiService.updateTrack(trackId, payload),
          {
            loading: { title: isArchiving ? 'Đang lưu trữ mạch...' : 'Đang xuất bản lại mạch...' },
            success: { title: isArchiving ? 'Đã lưu trữ mạch học' : 'Đã xuất bản lại mạch học' },
            error: (err) => ({
              title: isArchiving ? 'Lưu trữ mạch thất bại' : 'Xuất bản lại mạch thất bại',
              message: extractErrorMessage(err, 'Không thể cập nhật trạng thái mạch.'),
            }),
          },
        );
        await refreshAll();
      } catch {
        // Toast đã hiển thị thông báo lỗi cụ thể.
      } finally {
        setBusyTrackId(null);
      }
    },
    [refreshAll],
  );

  const openLessonPreview = useCallback((lessonId: string) => {
    setPreviewTarget({ kind: CmsPreviewKind.LESSON, contentId: lessonId });
  }, []);

  const openQuizPreview = useCallback((quizId: string) => {
    setPreviewTarget({ kind: CmsPreviewKind.QUIZ, contentId: quizId });
  }, []);

  const openCmsPreview = useCallback((item: AuthorDirectoryItem) => {
    const config = getAuthorContentTypeConfig(item.type);
    if (!config.previewKind) return;
    setPreviewTarget({ kind: config.previewKind, contentId: item.id });
  }, []);

  const closeCmsPreview = useCallback(() => {
    setPreviewTarget(null);
  }, []);

  const selectedAuthor: AuthorDirectorySummary | null = useMemo(() => {
    if (
      !directory ||
      !selectedAuthorId ||
      selectedAuthorId === ALL_AUTHORS_FILTER
    ) {
      return null;
    }
    return directory.authors.find((author) => author.id === selectedAuthorId) ?? null;
  }, [directory, selectedAuthorId]);

  return {
    authors: directory?.authors ?? [],
    directoryLoading,
    directoryError,
    selectedAuthorId,
    handleSelectAuthor,
    selectedAuthor,
    activeType,
    handleChangeType,
    statusFilter,
    handleChangeStatusFilter,
    searchInput,
    handleChangeSearch,
    page,
    setPage,
    totalPages,
    items,
    itemsTotal,
    itemsLoading,
    itemsError,
    busyItemId,
    busyTrackId,
    previewTarget,
    openCmsPreview,
    openLessonPreview,
    openQuizPreview,
    closeCmsPreview,
    deletingItem,
    setDeletingItem,
    refreshAll,
    handleChangeStatus,
    handleChangeTrackStatus,
    handleToggleFeatured,
    handleConfirmDelete,
  };
}

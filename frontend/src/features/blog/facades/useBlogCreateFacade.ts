'use client';

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthSession } from '@/services/auth/use-auth-session';
import { BlogApiService, type BlogPostItem } from '@/services/entities/dashboard.service';
import { UploadApiService, extractErrorMessage } from '@/services/api';
import { appToast } from '@/components/common/AppToastHost';
import { resolveBackendAssetUrl } from '@/constants/api-url';
import { ContentStatus, UserRole } from '@/constants/enums';
import { useLessonBlockManager } from '@/features/lessons/facades/useLessonBlockManager';
import { LessonBlockType } from '@/features/lessons/types/editor.types';
import type { LessonBlockItem } from '@/features/lessons/types/block-builder.types';
import { generateBlockId } from '@/features/lessons/plugins/block-plugin.registry';
import { buildLessonTocAndHtml } from '@/features/lessons/utils/lesson-toc.util';
import { findBlockLocation } from '@/features/lessons/strategies/row-layout.strategy';
import { isCmsLessonBlockNonEmpty } from '@/features/blog/utils/blog-block.strategy';
import { type ReferenceItem, extractMetadataFromBlocks } from '@/features/blog/utils/blog-metadata.util';
import {
  type BlogCreateDraftSnapshot, type BlogEditLoadedState, clearBlogCreateDraft,
  computeBlogReadingMetricsFromHtml, extractBlogEditStateFromPost,
  hasAnyBlogDraftContent, readBlogCreateDraft, readBlogEditPostIdFromLocation, writeBlogCreateDraft,
} from '@/features/blog/utils/blog-create.util';

export { type ReferenceItem, extractMetadataFromBlocks };

const IMAGE_MIME_PREFIX = 'image/';
const DRAFT_AUTOSAVE_DELAY_MS = 600;
const REVIEWER_ROLES: ReadonlySet<string> = new Set([UserRole.ADMIN, UserRole.SUPERADMIN]);
const subscribeNoop = () => () => {};

const normalizeImageUrl = (url?: string | null) => resolveBackendAssetUrl(url);

const slugify = (value: string) =>
  value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '').trim().replace(/\s+/g, '-').replace(/-+/g, '-').slice(0, 200);

const buildManageHref = (username?: string): string =>
  username ? `/cong-dong/thanh-vien/${encodeURIComponent(username)}?tab=manage` : '/me?tab=manage';

const uploadImageToServer = async (file: File) => {
  const result = await UploadApiService.uploadImage(file);
  if (!result?.url) throw new Error('Không thể tải ảnh lên server.');
  return result.url as string;
};

const parseListInput = (value: string) =>
  value.split(/[\s,]+/).map((item) => item.trim().replace(/^#/, '')).filter(Boolean);

const isValidImageFile = (file: File): boolean => {
  if (file.type.startsWith(IMAGE_MIME_PREFIX)) return true;
  appToast.error('Định dạng không hỗ trợ', 'Vui lòng chọn tệp hình ảnh (PNG, JPG, WebP...).');
  return false;
};

async function submitEditedBlogPost(params: {
  editPostId: string; title: string; excerpt: string; coverImageUrl: string;
  contentBlocks: unknown[]; isKeepingPublished: boolean; isReviewer: boolean;
  editingSlug: string | null; username?: string;
}): Promise<string> {
  const nextStatus = params.isReviewer ? ContentStatus.PUBLISHED : ContentStatus.PENDING_REVIEW;
  const keepPublished = params.isKeepingPublished;
  const updated = await appToast.promise(
    BlogApiService.update(params.editPostId, {
      title: params.title, excerpt: params.excerpt, coverImageUrl: params.coverImageUrl || null,
      contentBlocks: params.contentBlocks, status: nextStatus,
    }),
    {
      loading: {
        title: keepPublished ? 'Đang lưu thay đổi...' : params.isReviewer ? 'Đang lưu & đăng bài...' : 'Đang cập nhật & gửi duyệt...',
        message: nextStatus === ContentStatus.PUBLISHED
          ? 'Hệ thống đang cập nhật nội dung bài Blog.'
          : 'Hệ thống đang lưu thay đổi và chuyển bài tới hàng chờ kiểm duyệt.',
      },
      success: {
        title: keepPublished ? 'Đã lưu thay đổi' : params.isReviewer ? 'Đã đăng bài viết' : 'Đã cập nhật & gửi duyệt',
        message: nextStatus === ContentStatus.PUBLISHED
          ? 'Bài Blog đã được cập nhật và hiển thị công khai.'
          : 'Bài viết đã được chuyển về trạng thái Chờ duyệt lại.',
      },
      error: (err) => ({
        title: 'Cập nhật bài thất bại',
        message: extractErrorMessage(err, 'Có lỗi xảy ra khi cập nhật bài.'),
      }),
    },
  );
  const targetSlug = updated?.slug || params.editingSlug;
  if (nextStatus === ContentStatus.PUBLISHED && targetSlug) {
    return `/blog/${encodeURIComponent(targetSlug)}`;
  }
  return buildManageHref(params.username);
}

async function submitNewBlogPost(params: {
  title: string; excerpt: string; coverImageUrl: string;
  contentBlocks: unknown[]; isReviewer: boolean; username?: string;
}): Promise<string> {
  const status = params.isReviewer ? ContentStatus.PUBLISHED : ContentStatus.PENDING_REVIEW;
  const payload: Partial<BlogPostItem> = {
    postType: 'LONG_FORM',
    title: params.title,
    slug: `${slugify(params.title)}-${Date.now().toString(36)}`,
    excerpt: params.excerpt,
    coverImageUrl: params.coverImageUrl || null,
    contentBlocks: params.contentBlocks,
    status,
    isFeatured: false,
  };
  const created = await appToast.promise(BlogApiService.create(payload), {
    loading: {
      title: params.isReviewer ? 'Đang đăng bài viết...' : 'Đang gửi duyệt bài viết...',
      message: params.isReviewer
        ? 'Hệ thống đang lưu và xuất bản bài Blog.'
        : 'Hệ thống đang lưu nội dung và chuyển tới hàng chờ kiểm duyệt.',
    },
    success: {
      title: params.isReviewer ? 'Đã đăng bài viết' : 'Đã gửi duyệt bài viết',
      message: params.isReviewer
        ? 'Bài viết đã được xuất bản công khai trên HISGO Blog.'
        : 'Bài viết đã được chuyển tới bộ phận kiểm duyệt trước khi xuất bản.',
    },
    error: (err) => ({
      title: 'Đăng bài thất bại',
      message: extractErrorMessage(err, 'Có lỗi xảy ra khi đăng bài.'),
    }),
  });
  if (params.isReviewer) {
    return created?.slug ? `/blog/${encodeURIComponent(created.slug)}` : '/blog';
  }
  return buildManageHref(params.username);
}

async function saveBlogPostDraft(params: {
  isEditMode: boolean; editPostId: string | null; title: string; excerpt: string;
  coverImageUrl: string; contentBlocks: unknown[]; username?: string;
}): Promise<string> {
  const basePayload: Record<string, unknown> = {
    title: params.title,
    excerpt: params.excerpt || null,
    coverImageUrl: params.coverImageUrl || null,
    contentBlocks: params.contentBlocks,
    status: ContentStatus.DRAFT,
  };
  const request = params.isEditMode && params.editPostId
    ? BlogApiService.update(params.editPostId, basePayload)
    : BlogApiService.create({
        ...basePayload,
        postType: 'LONG_FORM',
        slug: `${slugify(params.title)}-${Date.now().toString(36)}`,
        isFeatured: false,
      } as Partial<BlogPostItem>);

  await appToast.promise(request, {
    loading: { title: 'Đang lưu bản nháp...', message: 'Hệ thống đang lưu nội dung vào tài khoản của bạn.' },
    success: { title: 'Đã lưu bản nháp', message: 'Bạn có thể tiếp tục chỉnh sửa trong mục Bài viết của tôi.' },
    error: (err) => ({
      title: 'Lưu bản nháp thất bại',
      message: extractErrorMessage(err, 'Có lỗi xảy ra khi lưu bản nháp.'),
    }),
  });
  return buildManageHref(params.username);
}

export function useBlogCreateFacade() {
  const router = useRouter();
  const currentUser = useAuthSession();
  const rawEditPostId = useSyncExternalStore<string | null | undefined>(
    subscribeNoop,
    readBlogEditPostIdFromLocation,
    () => undefined,
  );
  const editPostId = typeof rawEditPostId === 'string' ? rawEditPostId : null;
  const isEditMode = Boolean(editPostId);
  const isReviewer = Boolean(currentUser?.role && REVIEWER_ROLES.has(currentUser.role));

  const blockManager = useLessonBlockManager();
  const {
    blocks, setBlocks, activeBlockId, setActiveBlockId, loadFromContent,
    addBlock, updateBlock, removeBlock, moveBlock, moveBlockByDirection,
  } = blockManager;

  const [title, setTitle] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [references, setReferences] = useState<ReferenceItem[]>([]);
  const [coverImageUrl, setCoverImageUrl] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [showPreview, setShowPreview] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);
  const [isDraftHydrated, setIsDraftHydrated] = useState(false);
  const [editingStatus, setEditingStatus] = useState<ContentStatus | null>(null);
  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [isLoadingEditPost, setIsLoadingEditPost] = useState(false);
  const [editLoadError, setEditLoadError] = useState('');
  const [editReloadKey, setEditReloadKey] = useState(0);

  const applyFormSnapshot = useCallback(
    (snapshot: BlogCreateDraftSnapshot | BlogEditLoadedState) => {
      setTitle(snapshot.title);
      setExcerpt(snapshot.excerpt);
      setTags(snapshot.tags);
      setReferences(snapshot.references);
      setCoverImageUrl(snapshot.coverImageUrl);
      if (snapshot.blocks.length > 0) {
        loadFromContent(snapshot.blocks);
      } else {
        const freshBlock: LessonBlockItem = { id: generateBlockId('text'), type: LessonBlockType.TEXT, content: '' };
        setBlocks([freshBlock]);
        setActiveBlockId(freshBlock.id);
      }
    },
    [loadFromContent, setActiveBlockId, setBlocks],
  );

  useEffect(() => {
    if (rawEditPostId !== null) return;
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      const draft = readBlogCreateDraft();
      if (draft) {
        applyFormSnapshot(draft);
        setDraftSavedAt(draft.savedAt || null);
      }
      setIsDraftHydrated(true);
    });
    return () => { active = false; };
  }, [rawEditPostId, applyFormSnapshot]);

  useEffect(() => {
    if (!editPostId) return;
    let active = true;
    void Promise.resolve().then(async () => {
      if (!active) return;
      setIsLoadingEditPost(true);
      setEditLoadError('');
      setSubmitError('');
      try {
        const post = await BlogApiService.getForEdit(editPostId);
        if (!active) return;
        applyFormSnapshot(extractBlogEditStateFromPost(post));
        setEditingStatus(post.status);
        setEditingSlug(post.slug || null);
        setDraftSavedAt(null);
      } catch (err) {
        if (!active) return;
        setEditLoadError(extractErrorMessage(err, 'Không thể tải bài Blog để chỉnh sửa.'));
      } finally {
        if (active) setIsLoadingEditPost(false);
      }
    });
    return () => { active = false; };
  }, [editPostId, editReloadKey, applyFormSnapshot]);

  useEffect(() => {
    if (!isDraftHydrated || isEditMode || rawEditPostId !== null) return;
    const snapshot: Omit<BlogCreateDraftSnapshot, 'savedAt'> = {
      title, excerpt, tags, blocks, references, coverImageUrl,
    };
    const timer = window.setTimeout(() => {
      if (!hasAnyBlogDraftContent(snapshot)) {
        clearBlogCreateDraft();
        setDraftSavedAt(null);
        return;
      }
      const nowIso = new Date().toISOString();
      writeBlogCreateDraft({ ...snapshot, savedAt: nowIso });
      setDraftSavedAt(nowIso);
    }, DRAFT_AUTOSAVE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [isDraftHydrated, isEditMode, rawEditPostId, title, excerpt, tags, blocks, references, coverImageUrl]);

  const uploadCoverImageFile = async (file: File) => {
    if (!isValidImageFile(file)) return;
    setIsUploadingCover(true);
    setSubmitError('');
    try {
      setCoverImageUrl(normalizeImageUrl(await uploadImageToServer(file)));
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Không thể tải ảnh bìa lên.';
      setSubmitError(msg);
      appToast.error('Tải ảnh bìa thất bại', msg);
    } finally {
      setIsUploadingCover(false);
    }
  };

  const handleCoverImageChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) await uploadCoverImageFile(file);
  };

  const addTag = (rawValue?: string) => {
    const values = parseListInput(rawValue ?? tagInput);
    if (!values.length) return;
    const newTags = values.filter((value) => !tags.some((existing) => existing.toLowerCase() === value.toLowerCase()));
    if (newTags.length) setTags((current) => [...current, ...newTags]);
    setTagInput('');
  };

  const resetDraft = (showToast = false) => {
    setTitle(''); setExcerpt(''); setTagInput(''); setTags([]);
    const freshBlock: LessonBlockItem = { id: generateBlockId('text'), type: LessonBlockType.TEXT, content: '' };
    setBlocks([freshBlock]);
    setActiveBlockId(freshBlock.id);
    setReferences([]); setCoverImageUrl(''); setSubmitError(''); setDraftSavedAt(null);
    clearBlogCreateDraft();
    if (showToast) appToast.info('Đã xóa bản nháp', 'Trang soạn thảo đã được làm mới.');
  };

  const buildContentBlocks = () => [
    ...blocks.filter(isCmsLessonBlockNonEmpty),
    { id: 'blog-metadata', type: 'meta', kind: 'metadata', tags, references },
  ];

  const canSaveDraft = !isEditMode || editingStatus !== ContentStatus.PUBLISHED;
  const isKeepingPublished = isEditMode && isReviewer && editingStatus === ContentStatus.PUBLISHED;
  const showReReviewNotice = isEditMode && editingStatus === ContentStatus.PUBLISHED && !isReviewer;

  const handleSaveDraft = async () => {
    if (!canSaveDraft || isSavingDraft || isSubmitting) return;
    const normalizedTitle = title.trim();
    if (!normalizedTitle) {
      setSubmitError('Vui lòng nhập tiêu đề bài viết trước khi lưu nháp.');
      return;
    }
    if (!currentUser?.id) {
      setSubmitError('Bạn cần đăng nhập để lưu bản nháp.');
      return;
    }
    setSubmitError('');
    setIsSavingDraft(true);
    try {
      const redirectPath = await saveBlogPostDraft({
        isEditMode, editPostId, title: normalizedTitle, excerpt: excerpt.trim(),
        coverImageUrl, contentBlocks: buildContentBlocks(), username: currentUser.username,
      });
      if (!isEditMode) clearBlogCreateDraft();
      router.push(redirectPath);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Có lỗi xảy ra khi lưu bản nháp.');
    } finally {
      setIsSavingDraft(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalizedTitle = title.trim();
    const normalizedExcerpt = excerpt.trim();
    if (!normalizedTitle || !normalizedExcerpt) {
      setSubmitError('Tiêu đề và tóm tắt bài viết là bắt buộc.');
      return;
    }
    setSubmitError('');
    setIsSubmitting(true);
    try {
      if (!currentUser?.id) {
        setSubmitError(isEditMode ? 'Bạn cần đăng nhập để cập nhật bài blog.' : 'Bạn cần đăng nhập trước khi tạo bài blog.');
        return;
      }
      const contentBlocks = buildContentBlocks();
      const redirectPath = isEditMode && editPostId
        ? await submitEditedBlogPost({
            editPostId, title: normalizedTitle, excerpt: normalizedExcerpt, coverImageUrl,
            contentBlocks, isKeepingPublished, isReviewer, editingSlug, username: currentUser.username,
          })
        : await submitNewBlogPost({
            title: normalizedTitle, excerpt: normalizedExcerpt, coverImageUrl,
            contentBlocks, isReviewer, username: currentUser.username,
          });
      if (!isEditMode) clearBlogCreateDraft();
      router.push(redirectPath);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Có lỗi xảy ra khi lưu bài viết.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const { tocItems, html: previewHtml } = useMemo(() => buildLessonTocAndHtml(blocks), [blocks]);
  const readingMetrics = useMemo(() => computeBlogReadingMetricsFromHtml(title, excerpt, previewHtml), [title, excerpt, previewHtml]);
  const activeBlockLocation = useMemo(() => findBlockLocation(blocks, activeBlockId), [blocks, activeBlockId]);
  const activeBlock = activeBlockLocation?.block ?? null;
  const activeBlockIndex = activeBlockLocation?.parentRowId ? undefined : activeBlockLocation?.topLevelIndex;
  const hasDraftContent = hasAnyBlogDraftContent({ title, excerpt, tags, blocks, references, coverImageUrl });

  return {
    title, setTitle, excerpt, setExcerpt, tagInput, setTagInput, tags,
    blocks, activeBlockId, setActiveBlockId, activeBlock, activeBlockIndex,
    tocItems, previewHtml, references, isSubmitting, isSavingDraft, isUploadingCover,
    submitError, showPreview, setShowPreview, draftSavedAt, hasDraftContent,
    readingMetrics, coverImageUrl, uploadCoverImageFile, handleCoverImageChange,
    removeCoverImage: () => setCoverImageUrl(''), addTag,
    removeTag: (tagToRemove: string) => setTags((current) => current.filter((tag) => tag !== tagToRemove)),
    addReference: () => setReferences((current) => [...current, { id: `ref-${Date.now()}`, title: '', source: '', url: '' }]),
    updateReference: (id: string, field: keyof Omit<ReferenceItem, 'id'>, value: string) =>
      setReferences((current) => current.map((ref) => (ref.id === id ? { ...ref, [field]: value } : ref))),
    removeReference: (id: string) => setReferences((current) => current.filter((ref) => ref.id !== id)),
    addBlock, updateBlock, removeBlock, moveBlock, moveBlockByDirection,
    resetDraft, handleSaveDraft, handleSubmit,
    isReviewer, canSaveDraft, isEditMode, editingStatus, isKeepingPublished, showReReviewNotice,
    isLoadingEditPost, editLoadError, retryLoadEditPost: () => setEditReloadKey((k) => k + 1),
  };
}

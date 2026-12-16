'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuthSession } from '@/services/auth/use-auth-session';
import { BlogApiService, type BlogPostItem } from '@/services/entities/dashboard.service';
import { UploadApiService, extractErrorMessage } from '@/services/api';
import { appToast } from '@/components/common/AppToastHost';
import { resolveBackendAssetUrl } from '@/constants/api-url';
import { ContentStatus } from '@/constants/enums';
import { useLessonBlockManager } from '@/features/lessons/facades/useLessonBlockManager';
import { LessonBlockType } from '@/features/lessons/types/editor.types';
import type { LessonBlockItem } from '@/features/lessons/types/block-builder.types';
import { generateBlockId } from '@/features/lessons/plugins/block-plugin.registry';
import { buildLessonTocAndHtml } from '@/features/lessons/utils/lesson-toc.util';
import { isCmsLessonBlockNonEmpty } from '@/features/blog/utils/blog-block.strategy';
import {
  type StoryBlock,
  type ReferenceItem,
  type BlogMetadataReference,
  type ExtractedBlogMetadata,
  BLOG_ACCENT_PALETTE,
  extractMetadataFromBlocks,
} from '@/features/blog/utils/blog-metadata.util';
import {
  type BlogCreateDraftSnapshot,
  clearBlogCreateDraft,
  computeBlogReadingMetricsFromHtml,
  countFilledHistoricalMeta,
  hasAnyBlogDraftContent,
  readBlogCreateDraft,
  writeBlogCreateDraft,
} from '@/features/blog/utils/blog-create.util';

export {
  type StoryBlock,
  type ReferenceItem,
  type BlogMetadataReference,
  type ExtractedBlogMetadata,
  BLOG_ACCENT_PALETTE,
  extractMetadataFromBlocks,
};

const IMAGE_MIME_PREFIX = 'image/';
const DRAFT_AUTOSAVE_DELAY_MS = 600;

const normalizeImageUrl = (url?: string | null) => resolveBackendAssetUrl(url);

const slugify = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 200);

const uploadImageToServer = async (file: File) => {
  const result = await UploadApiService.uploadImage(file);
  if (!result?.url) {
    throw new Error('Không thể tải ảnh lên server.');
  }
  return result.url as string;
};

const parseListInput = (value: string) =>
  value
    .split(/[\s,]+/)
    .map((item) => item.trim().replace(/^#/, ''))
    .filter(Boolean);

const isValidImageFile = (file: File): boolean => {
  if (file.type.startsWith(IMAGE_MIME_PREFIX)) return true;
  appToast.error(
    'Định dạng không hỗ trợ',
    'Vui lòng chọn tệp hình ảnh (PNG, JPG, WebP...).',
  );
  return false;
};

export function useBlogCreateFacade() {
  const currentUser = useAuthSession();
  const blockManager = useLessonBlockManager();
  const {
    blocks,
    setBlocks,
    activeBlockId,
    setActiveBlockId,
    loadFromContent,
    addBlock,
    updateBlock,
    removeBlock,
    moveBlock,
    moveBlockByDirection,
  } = blockManager;

  const [title, setTitle] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [period, setPeriod] = useState('');
  const [events, setEvents] = useState('');
  const [characters, setCharacters] = useState('');
  const [locations, setLocations] = useState('');
  const [entities, setEntities] = useState('');
  const [historicalContext, setHistoricalContext] = useState('');
  const [references, setReferences] = useState<ReferenceItem[]>([]);
  const [coverImageUrl, setCoverImageUrl] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [showPreview, setShowPreview] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(null);
  const [isDraftHydrated, setIsDraftHydrated] = useState(false);

  const applyDraftSnapshot = useCallback(
    (draft: BlogCreateDraftSnapshot) => {
      setTitle(draft.title);
      setExcerpt(draft.excerpt);
      setTags(draft.tags);
      setPeriod(draft.period);
      setEvents(draft.events);
      setCharacters(draft.characters);
      setLocations(draft.locations);
      setEntities(draft.entities);
      setHistoricalContext(draft.historicalContext);
      setReferences(draft.references);
      setCoverImageUrl(draft.coverImageUrl);
      setDraftSavedAt(draft.savedAt || null);
      if (draft.blocks.length > 0) {
        loadFromContent(draft.blocks);
      }
    },
    [loadFromContent],
  );

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      const draft = readBlogCreateDraft();
      if (draft) {
        applyDraftSnapshot(draft);
      }
      setIsDraftHydrated(true);
    });
    return () => {
      active = false;
    };
  }, [applyDraftSnapshot]);

  useEffect(() => {
    if (!isDraftHydrated) return;

    const snapshot: Omit<BlogCreateDraftSnapshot, 'savedAt'> = {
      title,
      excerpt,
      tags,
      period,
      events,
      characters,
      locations,
      entities,
      historicalContext,
      blocks,
      references,
      coverImageUrl,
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
  }, [
    isDraftHydrated,
    title,
    excerpt,
    tags,
    period,
    events,
    characters,
    locations,
    entities,
    historicalContext,
    blocks,
    references,
    coverImageUrl,
  ]);

  const uploadCoverImageFile = async (file: File) => {
    if (!isValidImageFile(file)) return;
    setIsUploadingCover(true);
    setSubmitError('');

    try {
      const uploadedUrl = normalizeImageUrl(await uploadImageToServer(file));
      setCoverImageUrl(uploadedUrl);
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
    if (!file) return;
    await uploadCoverImageFile(file);
  };

  const removeCoverImage = () => {
    setCoverImageUrl('');
  };

  const addTag = (rawValue?: string) => {
    const values = parseListInput(rawValue ?? tagInput);
    if (!values.length) return;

    const newTags = values.filter(
      (value) => !tags.some((existing) => existing.toLowerCase() === value.toLowerCase()),
    );
    if (!newTags.length) {
      setTagInput('');
      return;
    }

    setTags((current) => [...current, ...newTags]);
    setTagInput('');
  };

  const removeTag = (tagToRemove: string) => {
    setTags((current) => current.filter((tag) => tag !== tagToRemove));
  };

  const addReference = () => {
    setReferences((current) => [
      ...current,
      {
        id: `ref-${Date.now()}`,
        title: '',
        source: '',
        url: '',
      },
    ]);
  };

  const updateReference = (
    id: string,
    field: keyof Omit<ReferenceItem, 'id'>,
    value: string,
  ) => {
    setReferences((current) =>
      current.map((reference) =>
        reference.id === id ? { ...reference, [field]: value } : reference,
      ),
    );
  };

  const removeReference = (id: string) => {
    setReferences((current) => current.filter((reference) => reference.id !== id));
  };

  const resetDraft = (showToast = false) => {
    setTitle('');
    setExcerpt('');
    setTagInput('');
    setTags([]);
    setPeriod('');
    setEvents('');
    setCharacters('');
    setLocations('');
    setEntities('');
    setHistoricalContext('');
    const freshBlock: LessonBlockItem = {
      id: generateBlockId('text'),
      type: LessonBlockType.TEXT,
      content: '',
    };
    setBlocks([freshBlock]);
    setActiveBlockId(freshBlock.id);
    setReferences([]);
    setCoverImageUrl('');
    setSubmitError('');
    setDraftSavedAt(null);
    clearBlogCreateDraft();
    if (showToast) {
      appToast.info('Đã xóa bản nháp', 'Trang soạn thảo đã được làm mới.');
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
        setSubmitError('Bạn cần đăng nhập trước khi tạo bài blog.');
        return;
      }

      const contentBlocks = [
        ...blocks.filter(isCmsLessonBlockNonEmpty),
        {
          id: 'blog-metadata',
          type: 'meta',
          kind: 'metadata',
          tags,
          references,
          period,
          events,
          characters,
          locations,
          entities,
          historicalContext,
        },
      ];

      const payload: Partial<BlogPostItem> = {
        postType: 'LONG_FORM',
        title: normalizedTitle,
        slug: `${slugify(normalizedTitle)}-${Date.now().toString(36)}`,
        excerpt: normalizedExcerpt,
        coverImageUrl: coverImageUrl || null,
        contentBlocks,
        status: ContentStatus.PENDING_REVIEW,
        isFeatured: false,
      };

      await appToast.promise(BlogApiService.create(payload), {
        loading: {
          title: 'Đang gửi bài viết...',
          message: 'Hệ thống đang lưu nội dung và chuyển tới hàng chờ kiểm duyệt.',
        },
        success: {
          title: 'Đã gửi bài viết thành công',
          message: 'Bài viết đã được chuyển tới bộ phận kiểm duyệt trước khi xuất bản.',
        },
        error: (err) => ({
          title: 'Đăng bài thất bại',
          message: extractErrorMessage(err, 'Có lỗi xảy ra khi đăng bài.'),
        }),
      });

      resetDraft(false);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Có lỗi xảy ra khi đăng bài.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const { tocItems, html: previewHtml } = useMemo(
    () => buildLessonTocAndHtml(blocks),
    [blocks],
  );

  const readingMetrics = useMemo(
    () => computeBlogReadingMetricsFromHtml(title, excerpt, previewHtml),
    [title, excerpt, previewHtml],
  );

  const activeBlock = useMemo(() => {
    if (!activeBlockId) return null;
    return blocks.find((b) => b.id === activeBlockId) || null;
  }, [blocks, activeBlockId]);

  const activeBlockIndex = useMemo(() => {
    if (!activeBlockId) return undefined;
    const idx = blocks.findIndex((b) => b.id === activeBlockId);
    return idx >= 0 ? idx : undefined;
  }, [blocks, activeBlockId]);

  const filledMetaCount = countFilledHistoricalMeta({
    period,
    events,
    characters,
    locations,
    entities,
    historicalContext,
  });

  const hasDraftContent = hasAnyBlogDraftContent({
    title,
    excerpt,
    tags,
    period,
    events,
    characters,
    locations,
    entities,
    historicalContext,
    blocks,
    references,
    coverImageUrl,
  });

  return {
    title,
    setTitle,
    excerpt,
    setExcerpt,
    tagInput,
    setTagInput,
    tags,
    period,
    setPeriod,
    events,
    setEvents,
    characters,
    setCharacters,
    locations,
    setLocations,
    entities,
    setEntities,
    historicalContext,
    setHistoricalContext,
    blocks,
    activeBlockId,
    setActiveBlockId,
    activeBlock,
    activeBlockIndex,
    tocItems,
    previewHtml,
    references,
    isSubmitting,
    isUploadingCover,
    submitError,
    showPreview,
    setShowPreview,
    draftSavedAt,
    hasDraftContent,
    readingMetrics,
    filledMetaCount,
    coverImageUrl,
    uploadCoverImageFile,
    handleCoverImageChange,
    removeCoverImage,
    addTag,
    removeTag,
    addReference,
    updateReference,
    removeReference,
    addBlock,
    updateBlock,
    removeBlock,
    moveBlock,
    moveBlockByDirection,
    resetDraft,
    handleSubmit,
  };
}

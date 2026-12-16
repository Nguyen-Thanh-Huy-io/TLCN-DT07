'use client';

import { useState } from 'react';
import { useAuthSession } from '@/services/auth/use-auth-session';
import { BlogApiService, type BlogPostItem } from '@/services/entities/dashboard.service';
import { UploadApiService, extractErrorMessage } from '@/services/api';
import { appToast } from '@/components/common/AppToastHost';
import { resolveBackendAssetUrl } from '@/constants/api-url';
import {
  StoryBlockTypeEnum,
  ContentStatus,
  SortDirection,
} from '@/constants/enums';
import {
  BLOG_BLOCK_REGISTRY,
  isStoryBlockNonEmpty,
  serializeStoryBlock,
} from '@/features/blog/utils/blog-block.strategy';
import {
  type StoryBlock,
  type ReferenceItem,
  type BlogMetadataReference,
  type ExtractedBlogMetadata,
  BLOG_ACCENT_PALETTE,
  extractMetadataFromBlocks,
} from '@/features/blog/utils/blog-metadata.util';

export {
  type StoryBlock,
  type ReferenceItem,
  type BlogMetadataReference,
  type ExtractedBlogMetadata,
  BLOG_ACCENT_PALETTE,
  extractMetadataFromBlocks,
};

const normalizeImageUrl = (url?: string | null) => resolveBackendAssetUrl(url);

const initialBlocks: StoryBlock[] = [
  {
    id: 'block-1',
    type: StoryBlockTypeEnum.PARAGRAPH,
    heading: '',
    text: '',
  },
];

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

export function useBlogCreateFacade() {
  const currentUser = useAuthSession();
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
  const [blocks, setBlocks] = useState<StoryBlock[]>(initialBlocks);
  const [references, setReferences] = useState<ReferenceItem[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [showPreview, setShowPreview] = useState(false);
  const [showHistoricalMeta, setShowHistoricalMeta] = useState(false);
  const [coverImageUrl, setCoverImageUrl] = useState<string>('');

  const handleCoverImageChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const uploadedUrl = normalizeImageUrl(await uploadImageToServer(file));
      setCoverImageUrl(uploadedUrl);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Không thể tải ảnh bìa lên.');
    }
  };

  const handleBlockImageChange = async (blockId: string, event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const uploadedUrl = normalizeImageUrl(await uploadImageToServer(file));
      setBlocks((current) =>
        current.map((block) =>
          block.id === blockId ? { ...block, imageUrl: uploadedUrl } : block
        )
      );
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Không thể tải ảnh vào khối nội dung.');
    }
  };

  const addTag = () => {
    const values = parseListInput(tagInput);
    if (!values.length) return;

    const newTags = values.filter(
      (value) => !tags.some((existing) => existing.toLowerCase() === value.toLowerCase())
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

  const updateReference = (id: string, field: keyof Omit<ReferenceItem, 'id'>, value: string) => {
    setReferences((current) =>
      current.map((reference) =>
        reference.id === id ? { ...reference, [field]: value } : reference
      )
    );
  };

  const removeReference = (id: string) => {
    setReferences((current) =>
      current.length > 1 ? current.filter((reference) => reference.id !== id) : current
    );
  };

  const addBlock = (type: StoryBlockTypeEnum) => {
    setBlocks((current) => [...current, BLOG_BLOCK_REGISTRY[type].createDefault()]);
  };

  const addParagraphBlock = () => addBlock(StoryBlockTypeEnum.PARAGRAPH);
  const addImageBlock = () => addBlock(StoryBlockTypeEnum.IMAGE);

  const updateBlockPatch = (id: string, patch: Partial<StoryBlock>) => {
    setBlocks((current) =>
      current.map((block) => (block.id === id ? { ...block, ...patch } : block))
    );
  };

  const updateBlock = (id: string, field: 'heading' | 'text' | 'caption', value: string) => {
    updateBlockPatch(id, { [field]: value });
  };

  const moveBlock = (id: string, direction: SortDirection) => {
    setBlocks((current) => {
      const idx = current.findIndex((b) => b.id === id);
      if (idx < 0) return current;
      const targetIdx = direction === SortDirection.UP ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= current.length) return current;
      const copy = [...current];
      [copy[idx], copy[targetIdx]] = [copy[targetIdx], copy[idx]];
      return copy;
    });
  };

  const removeBlock = (id: string) => {
    setBlocks((current) => current.filter((block) => block.id !== id));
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
        ...blocks
          .filter(isStoryBlockNonEmpty)
          .map((block) => serializeStoryBlock(block, coverImageUrl)),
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

      setTitle('');
      setExcerpt('');
      setBlocks(initialBlocks);
      setReferences([]);
      setCoverImageUrl('');
      setSubmitError('');
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Có lỗi xảy ra khi đăng bài.');
    } finally {
      setIsSubmitting(false);
    }
  };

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
    references,
    isSubmitting,
    submitError,
    showPreview,
    setShowPreview,
    showHistoricalMeta,
    setShowHistoricalMeta,
    coverImageUrl,
    handleCoverImageChange,
    handleBlockImageChange,
    addTag,
    removeTag,
    addReference,
    updateReference,
    removeReference,
    addBlock,
    addParagraphBlock,
    addImageBlock,
    updateBlockPatch,
    updateBlock,
    moveBlock,
    removeBlock,
    handleSubmit,
  };
}

import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  API_BASE_URL,
  isInternalUploadUrl,
  maskInternalUrlForInput,
} from '@/constants/api-url';
import {
  ImageSourceKind,
  MediaAssetKind,
  type ImageBlockData,
} from '@/features/lessons/types/block-builder.types';
import { LessonBlockType } from '@/features/lessons/types/editor.types';

vi.mock('@/services/entities/article.service', () => ({
  ArticleApiService: {
    list: vi.fn().mockResolvedValue({ items: [] }),
  },
}));

vi.mock('@/features/lessons/components/builder/ImageBlockEditorParts', async () => {
  const actual = await vi.importActual<
    typeof import('@/features/lessons/components/builder/ImageBlockEditorParts')
  >('@/features/lessons/components/builder/ImageBlockEditorParts');
  return {
    ...actual,
    ImageInteractiveStudio: () => <div data-testid="interactive-studio" />,
  };
});

vi.mock('@/features/lessons/components/builder/MediaGalleryBlockEditor', () => ({
  MediaGalleryBlockEditor: () => <div data-testid="media-gallery-editor" />,
}));

import { ImageBlockItemEditor } from '@/features/lessons/components/builder/RichBlockItemEditors';

describe('isInternalUploadUrl & maskInternalUrlForInput', () => {
  it('nhận diện đúng đường dẫn upload nội bộ và che giá trị trong input', () => {
    const internalCases = [
      '/uploads/audio-123.mp3',
      'http://localhost:5000/uploads/video-abc.mp4',
      'https://127.0.0.1:5001/uploads/image-xyz.png',
      `${API_BASE_URL}/uploads/doc-999.pdf`,
      'https://pub-4523172aa6914648873478c4f0fc3f2d.r2.dev/hisgo/uploads/history/history-123.png',
      'https://bucket.account.r2.cloudflarestorage.com/uploads/timeline-1.webp',
      'https://res.cloudinary.com/demo/image/upload/v1/hisgo/uploads/a.png',
      'https://storage.googleapis.com/hisgo-bucket/hisgo/uploads/a.png',
      'https://cdn.hisgo.io.vn/hisgo/uploads/history/cover.jpg',
    ];

    for (const url of internalCases) {
      expect(isInternalUploadUrl(url)).toBe(true);
      expect(maskInternalUrlForInput(url)).toBe('');
    }
  });

  it('giữ nguyên URL ngoài, chuỗi rỗng và null/undefined', () => {
    expect(isInternalUploadUrl('https://example.com/a.mp3')).toBe(false);
    expect(maskInternalUrlForInput('https://example.com/a.mp3')).toBe(
      'https://example.com/a.mp3',
    );
    expect(isInternalUploadUrl('')).toBe(false);
    expect(maskInternalUrlForInput('')).toBe('');
    expect(isInternalUploadUrl(null)).toBe(false);
    expect(maskInternalUrlForInput(null)).toBe('');
    expect(maskInternalUrlForInput(undefined)).toBe('');
  });
});

describe('ImageBlockItemEditor internal upload URL masking', () => {
  it('ẩn URL nội bộ khi upload audio, hiện pill đã tải và khôi phục ô dán URL khi bấm xóa', () => {
    const onChange = vi.fn();
    const audioBlock: ImageBlockData = {
      id: 'media-audio-1',
      type: LessonBlockType.IMAGE,
      src: 'http://localhost:5000/uploads/audio-123.mp3',
      mediaKind: MediaAssetKind.AUDIO,
      sourceType: ImageSourceKind.URL,
    };

    const { rerender } = render(
      <ImageBlockItemEditor data={audioBlock} onChange={onChange} />,
    );

    expect(screen.queryByPlaceholderText('Hoặc dán URL...')).not.toBeInTheDocument();
    expect(screen.getByText('Đã tải tệp âm thanh lên')).toBeInTheDocument();
    expect(document.body.innerHTML).not.toContain('value="http://localhost:5000/uploads/');

    fireEvent.click(screen.getByTitle('Xóa tư liệu'));
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ src: '', fileName: undefined }),
    );

    rerender(
      <ImageBlockItemEditor
        data={{ ...audioBlock, src: '', sourceType: ImageSourceKind.UPLOAD }}
        onChange={onChange}
      />,
    );
    expect(screen.getByPlaceholderText('Hoặc dán URL...')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Hoặc dán URL...')).toHaveValue('');
  });

  it('ẩn URL nội bộ trong preview tài liệu khi thiếu fileName', () => {
    render(
      <ImageBlockItemEditor
        data={{
          id: 'media-doc-1',
          type: LessonBlockType.IMAGE,
          src: 'http://localhost:5000/uploads/doc-123.pdf',
          mediaKind: MediaAssetKind.DOCUMENT,
          sourceType: ImageSourceKind.URL,
        }}
        onChange={vi.fn()}
      />,
    );

    expect(screen.queryByPlaceholderText('Hoặc dán URL...')).not.toBeInTheDocument();
    expect(screen.getByText('Tài liệu đã tải lên')).toBeInTheDocument();
    expect(screen.getByText('Đã tải tài liệu lên')).toBeInTheDocument();
  });
});

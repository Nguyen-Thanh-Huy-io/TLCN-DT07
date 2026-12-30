import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MediaType } from '@/constants/enums';
import {
  MediaAssetKind,
  MediaDisplayLayout,
  type ImageBlockData,
} from '@/features/lessons/types/block-builder.types';
import { LessonBlockType } from '@/features/lessons/types/editor.types';
import { TimelineMediaRowEditor } from '@/features/lessons/components/builder/TimelineMediaRowEditor';
import { MediaGalleryBlockEditor } from '@/features/lessons/components/builder/MediaGalleryBlockEditor';
import {
  EmbeddedVideoPlayer,
  InteractiveMediaGalleryView,
  VideoStageSize,
} from '@/features/lessons/components/islands/InteractiveMediaGalleryView';
import { uploadMediaAssetFile } from '@/features/lessons/utils/interactive-media.strategy';

vi.mock('@/features/lessons/utils/interactive-media.strategy', async (importOriginal) => {
  const actual = await importOriginal<
    typeof import('@/features/lessons/utils/interactive-media.strategy')
  >();
  return {
    ...actual,
    uploadMediaAssetFile: vi.fn(),
  };
});

const mockedUploadMediaAssetFile = vi.mocked(uploadMediaAssetFile);

describe('TimelineMediaRowEditor video & image upload', () => {
  beforeEach(() => {
    mockedUploadMediaAssetFile.mockReset();
  });

  it('shows "Tải video" button, uploads mp4 via uploadMediaAssetFile, and calls onChange', async () => {
    mockedUploadMediaAssetFile.mockResolvedValueOnce({
      url: '/uploads/videos/bach-dang.mp4',
      kind: MediaAssetKind.VIDEO,
      fileName: 'bach-dang.mp4',
    });
    const onChange = vi.fn();
    const { container } = render(
      <TimelineMediaRowEditor
        item={{ id: 'm-1', type: MediaType.VIDEO, url: '', caption: '' }}
        onChange={onChange}
        onRemove={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: /Tải video/i })).toBeTruthy();
    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    expect(fileInput).not.toBeNull();
    expect(fileInput.getAttribute('accept')).toBe('video/mp4,video/webm,video/quicktime');

    const videoFile = new File(['dummy-video'], 'bach-dang.mp4', { type: 'video/mp4' });
    fireEvent.change(fileInput, { target: { files: [videoFile] } });

    await waitFor(() => {
      expect(mockedUploadMediaAssetFile).toHaveBeenCalledWith(videoFile);
      expect(onChange).toHaveBeenCalledWith({ url: '/uploads/videos/bach-dang.mp4' });
    });
  });

  it('rejects non-video file for VIDEO row and shows inline alert', async () => {
    const onChange = vi.fn();
    const { container } = render(
      <TimelineMediaRowEditor
        item={{ id: 'm-2', type: MediaType.VIDEO, url: '', caption: '' }}
        onChange={onChange}
        onRemove={vi.fn()}
      />,
    );

    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    const textFile = new File(['oops'], 'notes.txt', { type: 'text/plain' });
    fireEvent.change(fileInput, { target: { files: [textFile] } });

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('video hợp lệ');
    });
    expect(mockedUploadMediaAssetFile).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
  });

  it('renders inline video thumbnail preview for direct mp4 and YouTube URLs', () => {
    const { rerender, container } = render(
      <TimelineMediaRowEditor
        item={{
          id: 'm-3',
          type: MediaType.VIDEO,
          url: '/uploads/videos/clip.mp4',
          caption: 'Video tư liệu',
        }}
        onChange={vi.fn()}
        onRemove={vi.fn()}
      />,
    );

    const videoEl = container.querySelector('video');
    expect(videoEl).not.toBeNull();
    expect(videoEl?.getAttribute('preload')).toBe('metadata');

    rerender(
      <TimelineMediaRowEditor
        item={{
          id: 'm-3',
          type: MediaType.VIDEO,
          url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
          caption: 'YouTube tư liệu',
        }}
        onChange={vi.fn()}
        onRemove={vi.fn()}
      />,
    );

    const imgEl = container.querySelector('img');
    expect(imgEl).not.toBeNull();
    expect(imgEl?.getAttribute('src')).toBe(
      'https://img.youtube.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
    );
  });

  it('supports "Tải ảnh" button for IMAGE row', async () => {
    mockedUploadMediaAssetFile.mockResolvedValueOnce({
      url: '/uploads/images/photo.jpg',
      kind: MediaAssetKind.IMAGE,
      fileName: 'photo.jpg',
    });
    const onChange = vi.fn();
    const { container } = render(
      <TimelineMediaRowEditor
        item={{ id: 'm-4', type: MediaType.IMAGE, url: '', caption: '' }}
        onChange={onChange}
        onRemove={vi.fn()}
      />,
    );

    expect(screen.getByRole('button', { name: /Tải ảnh/i })).toBeTruthy();
    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement;
    const imgFile = new File(['img'], 'photo.jpg', { type: 'image/jpeg' });
    fireEvent.change(fileInput, { target: { files: [imgFile] } });

    await waitFor(() => {
      expect(mockedUploadMediaAssetFile).toHaveBeenCalledWith(imgFile);
      expect(onChange).toHaveBeenCalledWith({ url: '/uploads/images/photo.jpg' });
    });
  });
});

describe('MediaGalleryBlockEditor video thumbnails', () => {
  it('renders YouTube thumbnail and mp4 video preview in compact card and manager modal', () => {
    const block: ImageBlockData = {
      id: 'gal-vid-1',
      type: LessonBlockType.IMAGE,
      src: '',
      mediaLayout: MediaDisplayLayout.GRID,
      mediaItems: [
        {
          id: 'v-yt',
          kind: MediaAssetKind.VIDEO,
          url: 'https://youtu.be/dQw4w9WgXcQ',
          title: 'Video YouTube',
        },
        {
          id: 'v-mp4',
          kind: MediaAssetKind.VIDEO,
          url: 'https://cdn.example.invalid/history.mp4',
          title: 'Video MP4',
        },
      ],
    };

    const { container } = render(<MediaGalleryBlockEditor data={block} onChange={vi.fn()} />);

    const ytImg = container.querySelector('img');
    expect(ytImg?.getAttribute('src')).toBe(
      'https://img.youtube.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
    );

    // Open manager modal and verify BOTH video thumbnails render inside the dialog
    fireEvent.click(screen.getByRole('button', { name: /Chỉnh sửa \(2\)/i }));
    const dialog = screen.getByRole('dialog', { name: /Quản lý bộ sưu tập tư liệu/i });
    const modalYtImg = dialog.querySelector('img');
    const modalVideo = dialog.querySelector('video');
    expect(modalYtImg?.getAttribute('src')).toBe(
      'https://img.youtube.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
    );
    expect(modalVideo?.getAttribute('src')).toBe('https://cdn.example.invalid/history.mp4');
    expect(modalVideo?.getAttribute('preload')).toBe('metadata');
  });
});

describe('EmbeddedVideoPlayer & Gallery Grid video preview', () => {
  it('uses max-h-[460px] object-contain for INLINE and max-h-[75vh] object-contain for LIGHTBOX', () => {
    const { rerender, container } = render(
      <EmbeddedVideoPlayer url="https://cdn.example.invalid/portrait.mp4" />,
    );
    const inlineVideo = container.querySelector('video');
    expect(inlineVideo?.className).toContain('max-h-[460px]');
    expect(inlineVideo?.className).toContain('object-contain');

    rerender(
      <EmbeddedVideoPlayer
        url="https://cdn.example.invalid/portrait.mp4"
        stageSize={VideoStageSize.LIGHTBOX}
      />,
    );
    const lightboxVideo = container.querySelector('video');
    expect(lightboxVideo?.className).toContain('max-h-[75vh]');
    expect(lightboxVideo?.className).toContain('object-contain');
  });

  it('renders video preview thumbnails in Grid mode and opens LIGHTBOX stage on click', () => {
    const block: ImageBlockData = {
      id: 'gal-grid-1',
      type: LessonBlockType.IMAGE,
      src: '',
      mediaLayout: MediaDisplayLayout.GRID,
      mediaItems: [
        {
          id: 'g-mp4',
          kind: MediaAssetKind.VIDEO,
          url: 'https://cdn.example.invalid/clip.mp4',
          caption: 'Video dọc 9:16',
        },
        {
          id: 'g-yt',
          kind: MediaAssetKind.VIDEO,
          url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
          caption: 'Video YouTube',
        },
      ],
    };

    const { container } = render(<InteractiveMediaGalleryView block={block} />);
    const gridVideo = container.querySelector('video');
    const gridYtImg = container.querySelector('img');
    expect(gridVideo?.getAttribute('src')).toBe('https://cdn.example.invalid/clip.mp4');
    expect(gridYtImg?.getAttribute('src')).toBe(
      'https://img.youtube.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Video dọc 9:16' }));
    const dialog = screen.getByRole('dialog', { name: /Trình xem tư liệu đa phương tiện/i });
    const lightboxVideo = dialog.querySelector('video');
    expect(lightboxVideo?.className).toContain('max-h-[75vh]');
    expect(lightboxVideo?.className).toContain('object-contain');
  });

  it('hides internal /uploads/ and localhost:5000 URLs in EmbeddedVideoPlayer fallback', () => {
    const cases = [
      '/uploads/video-xxx.mp4',
      'http://localhost:5000/uploads/video-xxx.mp4',
    ];

    for (const url of cases) {
      const { container, unmount } = render(<EmbeddedVideoPlayer url={url} />);
      const videoEl = container.querySelector('video');
      expect(videoEl).not.toBeNull();
      fireEvent.error(videoEl!);

      const fallback = screen.getByTestId('video-load-fallback');
      expect(
        screen.getByText('Video tạm thời không khả dụng. Vui lòng thử tải lại trang.'),
      ).toBeInTheDocument();
      expect(fallback.querySelector('a')).toBeNull();
      expect(fallback.innerHTML).not.toContain('localhost:5000');
      expect(fallback.innerHTML).not.toContain('127.0.0.1:5000');
      expect(fallback.innerHTML).not.toContain('/uploads/');
      unmount();
    }
  });

  it('shows safe external link in EmbeddedVideoPlayer fallback for public HTTPS video URL', () => {
    const externalUrl = 'https://cdn.example.invalid/broken.mp4';
    const { container } = render(<EmbeddedVideoPlayer url={externalUrl} />);
    const videoEl = container.querySelector('video');
    expect(videoEl).not.toBeNull();
    fireEvent.error(videoEl!);

    const link = screen.getByRole('link', { name: /Mở nguồn video gốc/i });
    expect(link.getAttribute('href')).toBe(externalUrl);
  });
});

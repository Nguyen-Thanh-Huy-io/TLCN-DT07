import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { buildPinSvgHtml } from '@/features/lessons/components/islands/antique-leaflet-pins.util';
import { EmbeddedVideoPlayer } from '@/features/lessons/components/islands/InteractiveMediaGalleryView';
import { InteractiveVideoBlockView } from '@/features/public-curriculum/components/hub/InteractiveVideoBlockView';
import { VideoLoadFallback } from '@/features/public-curriculum/components/hub/InteractiveVideoParts';
import {
  compileMediaGalleryFallbackHtml,
  compileSingleNonImageHtml,
  isPublicExternalMediaUrl,
} from '@/features/lessons/plugins/media-block-html.util';
import { videoBlockPlugin } from '@/features/lessons/plugins/simple-block.plugins';
import {
  INTERACTIVE_VIDEO_PLACEHOLDER_ATTR,
  collectInteractiveBlocks,
} from '@/features/lessons/utils/interactive-media.strategy';
import {
  MapPinKind,
  MediaAssetKind,
  MediaDisplayLayout,
  VideoCheckpointKind,
  VideoSourceKind,
  type ImageBlockData,
  type VideoBlockData,
} from '@/features/lessons/types/block-builder.types';
import { QuizQuestionType } from '@/types/quiz.types';
import { LessonBlockType } from '@/features/lessons/types/editor.types';
import { sanitizeRichHtml } from '@/utils/common';

describe('buildPinSvgHtml (Map pin emoji overlay)', () => {
  it('renders emoji as HTML overlay span and never puts <text> inside <svg>', () => {
    const html = buildPinSvgHtml(
      MapPinKind.BATTLE,
      '#7A1F24',
      false,
      false,
      'Bạch Đằng',
      1,
      '⚔️',
    );

    expect(html).toContain('<circle cx="15" cy="14.5" r="9" fill="#FFFFFF" fill-opacity="0.95"/>');
    expect(html).toContain('<span class="hisgo-map-pin-emoji" aria-hidden="true">⚔️</span>');
    expect(html).not.toContain('<text');
    expect(html).not.toContain('hisgo-map-pin-emoji--active');
  });

  it('adds active modifier class to emoji overlay when pin is active', () => {
    const html = buildPinSvgHtml(
      MapPinKind.CAPITAL,
      '#7A1F24',
      true,
      false,
      'Thăng Long',
      undefined,
      '🏯',
    );

    expect(html).toContain('hisgo-map-pin-teardrop--active');
    expect(html).toContain('<span class="hisgo-map-pin-emoji hisgo-map-pin-emoji--active" aria-hidden="true">🏯</span>');
  });

  it('escapes untrusted characters in emoji text', () => {
    const html = buildPinSvgHtml(
      MapPinKind.LANDMARK,
      '#7A1F24',
      false,
      false,
      undefined,
      undefined,
      '<script>alert(1)</script>',
    );

    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  });

  it('omits emoji overlay span when emoji is empty', () => {
    const html = buildPinSvgHtml(
      MapPinKind.LANDMARK,
      '#7A1F24',
      false,
      false,
      'Huế',
      undefined,
      '   ',
    );

    expect(html).not.toContain('hisgo-map-pin-emoji');
    expect(html).not.toContain('<text');
  });

  it('rasterizes emoji to PNG img inside overlay span when 2D canvas draws pixels', () => {
    const fakePng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB';
    const origGetContext = HTMLCanvasElement.prototype.getContext;
    const origToDataURL = HTMLCanvasElement.prototype.toDataURL;
    const pixels = new Uint8ClampedArray(64 * 64 * 4);
    pixels[3] = 255;

    HTMLCanvasElement.prototype.getContext = (() => ({
      textAlign: 'center',
      textBaseline: 'middle',
      fillStyle: '#000',
      font: '',
      clearRect: () => undefined,
      fillText: () => undefined,
      getImageData: () => ({ data: pixels }),
    })) as unknown as typeof HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.toDataURL = () => fakePng;

    try {
      const html = buildPinSvgHtml(
        MapPinKind.BATTLE,
        '#7A1F24',
        true,
        false,
        'Điểm mới',
        undefined,
        '🛡️',
      );
      expect(html).toContain(
        `<span class="hisgo-map-pin-emoji hisgo-map-pin-emoji--active" aria-hidden="true"><img class="hisgo-map-pin-emoji-img" src="${fakePng}" alt="" width="15" height="15" draggable="false"/></span>`,
      );
    } finally {
      HTMLCanvasElement.prototype.getContext = origGetContext;
      HTMLCanvasElement.prototype.toDataURL = origToDataURL;
    }
  });
});

describe('External embed VIDEO placeholder & sanitization', () => {
  it('emits interactive placeholder instead of DOMPurify-stripped iframe for YouTube URLs', () => {
    const ytBlock: VideoBlockData = {
      id: 'vid-yt-1',
      type: LessonBlockType.VIDEO,
      src: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      sourceType: VideoSourceKind.URL,
      caption: 'Tư liệu Bạch Đằng',
    };

    const html = videoBlockPlugin.toHtml(ytBlock);
    expect(html).toContain(`${INTERACTIVE_VIDEO_PLACEHOLDER_ATTR}="vid-yt-1"`);
    expect(html).not.toContain('<iframe');
    expect(html).not.toContain('hisgo-video-wrap');

    const sanitized = sanitizeRichHtml(html);
    expect(sanitized).toContain(`${INTERACTIVE_VIDEO_PLACEHOLDER_ATTR}="vid-yt-1"`);

    const collected = collectInteractiveBlocks([ytBlock]);
    expect(collected.map((b) => b.id)).toEqual(['vid-yt-1']);
  });
});

describe('InteractiveVideoBlockView & EmbeddedVideoPlayer', () => {
  it('renders safe iframe for YouTube embed in InteractiveVideoBlockView', () => {
    const ytBlock: VideoBlockData = {
      id: 'vid-yt-2',
      type: LessonBlockType.VIDEO,
      src: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      sourceType: VideoSourceKind.URL,
      caption: 'Phim tư liệu lịch sử',
    };

    render(<InteractiveVideoBlockView block={ytBlock} sessionScopeKey="test" />);
    const iframe = screen.getByTitle('Phim tư liệu lịch sử');
    expect(iframe.tagName).toBe('IFRAME');
    expect(iframe.getAttribute('src')).toBe('https://www.youtube.com/embed/dQw4w9WgXcQ');
  });

  it('shows Vietnamese fallback UI when native video fails to load in InteractiveVideoBlockView', () => {
    const nativeBlock: VideoBlockData = {
      id: 'vid-err-1',
      type: LessonBlockType.VIDEO,
      src: 'https://cdn.example.invalid/missing.mp4',
      sourceType: VideoSourceKind.UPLOAD,
      caption: 'Video bị lỗi',
    };

    const { container } = render(
      <InteractiveVideoBlockView block={nativeBlock} sessionScopeKey="test" />,
    );
    const videoEl = container.querySelector('video');
    expect(videoEl).not.toBeNull();
    fireEvent.error(videoEl!);

    expect(screen.getByTestId('video-load-fallback')).toBeTruthy();
    expect(screen.getByText('Không thể tải nguồn video')).toBeTruthy();
    const link = screen.getByRole('link', { name: /Mở nguồn video gốc/i });
    expect(link.getAttribute('href')).toBe('https://cdn.example.invalid/missing.mp4');
  });

  it('hides internal /uploads/ and localhost:5000 URLs when VideoLoadFallback renders', () => {
    const internalUrls = [
      '/uploads/video-xxx.mp4',
      'http://localhost:5000/uploads/video-xxx.mp4',
      'http://127.0.0.1:5000/assets/clip.mp4',
      'http://0.0.0.0:5000/assets/clip.mp4',
      'javascript:alert(1)',
      'data:video/mp4;base64,AAAA',
    ];

    for (const src of internalUrls) {
      const { unmount } = render(<VideoLoadFallback sourceUrl={src} />);
      const fallback = screen.getByTestId('video-load-fallback');
      expect(screen.getByText('Không thể tải nguồn video')).toBeInTheDocument();
      expect(
        screen.getByText('Video tạm thời không khả dụng. Vui lòng thử tải lại trang.'),
      ).toBeInTheDocument();
      expect(fallback.querySelector('a')).toBeNull();
      expect(fallback.innerHTML).not.toContain('/uploads/');
      expect(fallback.innerHTML).not.toContain('localhost:5000');
      expect(fallback.innerHTML).not.toContain('127.0.0.1:5000');
      expect(fallback.innerHTML).not.toContain('javascript:');
      unmount();
    }
  });

  it('keeps external YouTube link in VideoLoadFallback and sanitizes pre-hydration HTML', () => {
    const youtubeUrl = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    expect(isPublicExternalMediaUrl(youtubeUrl)).toBe(true);
    expect(isPublicExternalMediaUrl('https://vimeo.com/123456')).toBe(true);
    expect(isPublicExternalMediaUrl('/uploads/video-xxx.mp4')).toBe(false);
    expect(isPublicExternalMediaUrl('http://localhost:5000/uploads/video-xxx.mp4')).toBe(false);
    expect(isPublicExternalMediaUrl('http://127.0.0.1:5000/video.mp4')).toBe(false);
    expect(isPublicExternalMediaUrl('http://0.0.0.0:5000/video.mp4')).toBe(false);
    expect(isPublicExternalMediaUrl('javascript:alert(1)')).toBe(false);
    expect(isPublicExternalMediaUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    expect(isPublicExternalMediaUrl('mailto:test@example.com')).toBe(false);

    const { unmount } = render(<VideoLoadFallback sourceUrl={youtubeUrl} />);
    const ytLink = screen.getByRole('link', { name: /Mở nguồn video gốc/i });
    expect(ytLink.getAttribute('href')).toBe(youtubeUrl);
    unmount();

    const internalVideoBlock: VideoBlockData = {
      id: 'vid-internal-html',
      type: LessonBlockType.VIDEO,
      src: 'http://localhost:5000/uploads/video-xxx.mp4',
      sourceType: VideoSourceKind.UPLOAD,
    };
    const internalVideoHtml = videoBlockPlugin.toHtml(internalVideoBlock);
    expect(internalVideoHtml).toContain('Đang tải video tư liệu...');
    expect(internalVideoHtml).not.toContain('<a ');
    expect(internalVideoHtml).not.toContain('localhost:5000');
    expect(internalVideoHtml).not.toContain('/uploads/');

    const internalSingleMediaBlock: ImageBlockData = {
      id: 'media-internal-html',
      type: LessonBlockType.IMAGE,
      src: '/uploads/video-xxx.mp4',
      mediaKind: MediaAssetKind.VIDEO,
    };
    const singleVideoHtml = compileSingleNonImageHtml(internalSingleMediaBlock, MediaAssetKind.VIDEO);
    expect(singleVideoHtml).toContain('Đang tải video tư liệu...');
    expect(singleVideoHtml).not.toContain('<a ');
    expect(singleVideoHtml).not.toContain('/uploads/');

    const internalGalleryBlock: ImageBlockData = {
      id: 'gal-internal-html',
      type: LessonBlockType.IMAGE,
      src: '',
      mediaLayout: MediaDisplayLayout.STRIP,
      mediaItems: [
        { id: 'm1', kind: MediaAssetKind.VIDEO, url: 'http://localhost:5000/uploads/video-xxx.mp4' },
        { id: 'm2', kind: MediaAssetKind.DOCUMENT, url: '/uploads/doc-xxx.pdf' },
        { id: 'm3', kind: MediaAssetKind.VIDEO, url: youtubeUrl, title: 'Video YouTube' },
      ],
    };
    const galleryHtml = compileMediaGalleryFallbackHtml(internalGalleryBlock);
    expect(galleryHtml).toContain('Đang tải video tư liệu...');
    expect(galleryHtml).toContain('Tư liệu đa phương tiện');
    expect(galleryHtml).not.toContain('localhost:5000');
    expect(galleryHtml).not.toContain('/uploads/');
    expect(galleryHtml).toContain(`href="${youtubeUrl}"`);
  });

  it('hides internal URLs in DOM when native uploaded video fails in InteractiveVideoBlockView', () => {
    const internalBlock: VideoBlockData = {
      id: 'vid-err-internal',
      type: LessonBlockType.VIDEO,
      src: 'http://localhost:5000/uploads/video-xxx.mp4',
      sourceType: VideoSourceKind.UPLOAD,
      caption: 'Video nội bộ',
    };

    const { container } = render(
      <InteractiveVideoBlockView block={internalBlock} sessionScopeKey="internal-err" />,
    );
    const videoEl = container.querySelector('video');
    expect(videoEl).not.toBeNull();
    fireEvent.error(videoEl!);

    const fallback = screen.getByTestId('video-load-fallback');
    expect(fallback.querySelector('a')).toBeNull();
    expect(
      screen.getByText('Video tạm thời không khả dụng. Vui lòng thử tải lại trang.'),
    ).toBeInTheDocument();
    expect(fallback.innerHTML).not.toContain('localhost:5000');
    expect(fallback.innerHTML).not.toContain('127.0.0.1:5000');
    expect(fallback.innerHTML).not.toContain('/uploads/');
  });

  it('renders safe iframe for YouTube embed and fallback on error in EmbeddedVideoPlayer', () => {
    const { rerender, container } = render(
      <EmbeddedVideoPlayer url="https://youtu.be/dQw4w9WgXcQ" />,
    );
    const iframe = screen.getByTitle('Video tư liệu lịch sử');
    expect(iframe.getAttribute('src')).toBe('https://www.youtube.com/embed/dQw4w9WgXcQ');

    rerender(<EmbeddedVideoPlayer url="https://cdn.example.invalid/broken.mp4" />);
    const videoEl = container.querySelector('video');
    expect(videoEl).not.toBeNull();
    fireEvent.error(videoEl!);

    expect(screen.getByTestId('video-load-fallback')).toBeTruthy();
    expect(screen.getByText('Không thể tải nguồn video')).toBeTruthy();
  });

  it('renders VideoInteractiveOutline below native video with checkpoints and hides seek on error', () => {
    const block: VideoBlockData = {
      id: 'vid-cp-1',
      type: LessonBlockType.VIDEO,
      src: 'https://cdn.example.invalid/lecture.mp4',
      sourceType: VideoSourceKind.UPLOAD,
      caption: 'Bài giảng Bạch Đằng',
      checkpoints: [
        {
          id: 'cp-1',
          atSeconds: 50,
          kind: VideoCheckpointKind.NOTE,
          noteTitle: 'Chú giải chiến thuật',
          noteBody: '<p>Dùng <strong>cọc gỗ</strong> khi thủy triều xuống.</p>',
        },
        {
          id: 'cp-2',
          atSeconds: 85,
          kind: VideoCheckpointKind.QUIZ,
          requiredToContinue: true,
          question: {
            id: 'q-cp-2',
            type: QuizQuestionType.SINGLE_CHOICE,
            prompt: 'Ai chỉ huy trận Bạch Đằng năm 1288?',
            options: [
              { id: 'o1', text: 'Ngô Quyền', isCorrect: false },
              { id: 'o2', text: 'Trần Hưng Đạo', isCorrect: true },
            ],
          },
        },
      ],
    };

    const { container } = render(
      <InteractiveVideoBlockView block={block} sessionScopeKey="outline-test" />,
    );

    expect(screen.getByTestId('video-interactive-outline')).toBeInTheDocument();
    expect(screen.getByText('Chú giải chiến thuật')).toBeInTheDocument();
    expect(screen.getByText('Dùng cọc gỗ khi thủy triều xuống.')).toBeInTheDocument();
    expect(screen.getByText('Ai chỉ huy trận Bạch Đằng năm 1288?')).toBeInTheDocument();
    expect(screen.getByText('Ngô Quyền · Trần Hưng Đạo')).toBeInTheDocument();
    expect(screen.getByText('Bắt buộc')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tua tới mốc 00:50' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tua tới mốc 01:25' })).toBeInTheDocument();

    const videoEl = container.querySelector('video');
    expect(videoEl).not.toBeNull();
    fireEvent.error(videoEl!);
    expect(screen.queryByRole('button', { name: 'Tua tới mốc 00:50' })).toBeNull();
    expect(screen.getByTestId('video-interactive-outline')).toBeInTheDocument();
  });

  it('renders read-only VideoInteractiveOutline for YouTube embed videos with checkpoints', () => {
    const ytWithCheckpoints: VideoBlockData = {
      id: 'vid-yt-cp',
      type: LessonBlockType.VIDEO,
      src: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      sourceType: VideoSourceKind.URL,
      caption: 'YouTube có mốc',
      checkpoints: [
        {
          id: 'cp-yt-1',
          atSeconds: 30,
          kind: VideoCheckpointKind.NOTE,
          noteTitle: 'Điểm nhấn trên YouTube',
          noteBody: 'Mô tả tóm tắt mốc',
        },
      ],
    };

    render(<InteractiveVideoBlockView block={ytWithCheckpoints} sessionScopeKey="yt-outline" />);
    expect(screen.getByTestId('video-interactive-outline')).toBeInTheDocument();
    expect(screen.getByText('00:30')).toBeInTheDocument();
    expect(screen.getByText('Điểm nhấn trên YouTube')).toBeInTheDocument();
    expect(screen.getByText('Mô tả tóm tắt mốc')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Tua tới mốc 00:30' })).toBeNull();
  });
});

import { beforeEach, describe, expect, it } from 'vitest';
import { LessonBlockType, QuizQuestionType } from '@/features/lessons/types/editor.types';
import {
  BlockWidthType,
  DocumentDisplayMode,
  ImageFrameStyle,
  ImageInteractionMode,
  ImageSourceKind,
  MediaAssetKind,
  MediaDisplayLayout,
  RowGapSize,
  RowLayoutPresetId,
  RowVerticalAlign,
  TimelineOrientation,
  VideoCheckpointKind,
  VideoSourceKind,
  type ImageBlockData,
  type LessonBlockItem,
  type TimelineBlockData,
  type VideoBlockData,
  type VideoCheckpointItem,
} from '@/features/lessons/types/block-builder.types';
import { LessonBlockRegistry } from '@/features/lessons/plugins/block-plugin.registry';
import {
  INTERACTIVE_IMAGE_PLACEHOLDER_ATTR,
  INTERACTIVE_VIDEO_PLACEHOLDER_ATTR,
  clearCompletedVideoCheckpoints,
  collectInteractiveBlocks,
  detectMediaAssetKind,
  findBlockingRequiredCheckpoint,
  findTriggeredCheckpoint,
  formatMediaTimestamp,
  isMediaGalleryBlock,
  isUploadedOrInteractiveImageBlock,
  isUploadedVideoBlock,
  parseMediaTimestamp,
  readCompletedVideoCheckpoints,
  saveCompletedVideoCheckpoint,
} from '@/features/lessons/utils/interactive-media.strategy';

describe('Interactive Media Blocks Strategy & Plugins (JSONB)', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it('1. formatMediaTimestamp & parseMediaTimestamp chuyển đổi chính xác hai chiều MM:SS và H:MM:SS', () => {
    expect(formatMediaTimestamp(0)).toBe('00:00');
    expect(formatMediaTimestamp(75.8)).toBe('01:15');
    expect(formatMediaTimestamp(3723)).toBe('1:02:03');

    expect(parseMediaTimestamp('01:15')).toBe(75);
    expect(parseMediaTimestamp('1:02:03')).toBe(3723);
    expect(parseMediaTimestamp('90')).toBe(90);
    expect(parseMediaTimestamp('01:75')).toBeNull();
    expect(parseMediaTimestamp('abc')).toBeNull();
  });

  it('2. phân biệt đúng tệp tải lên (bật tương tác) với link YouTube/ngoài (giữ nguyên hiển thị tĩnh)', () => {
    expect(
      isUploadedVideoBlock({
        src: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        sourceType: VideoSourceKind.UPLOAD,
      }),
    ).toBe(false);

    expect(
      isUploadedVideoBlock({
        src: '/uploads/videos/chien-dich-dien-bien-phu.mp4',
        sourceType: VideoSourceKind.UPLOAD,
      }),
    ).toBe(true);

    const staticExternalImg: ImageBlockData = {
      id: 'img-1',
      type: LessonBlockType.IMAGE,
      src: 'https://example.org/external-photo',
      sourceType: ImageSourceKind.URL,
    };
    expect(isUploadedOrInteractiveImageBlock(staticExternalImg)).toBe(false);
    expect(LessonBlockRegistry.blockToHtml(staticExternalImg)).not.toContain(
      INTERACTIVE_IMAGE_PLACEHOLDER_ATTR,
    );

    const uploadedInteractiveImg: ImageBlockData = {
      id: 'img-2',
      type: LessonBlockType.IMAGE,
      src: '/uploads/images/luoc-do-bach-dang.png',
      sourceType: ImageSourceKind.UPLOAD,
      interactionMode: ImageInteractionMode.HOTSPOTS,
      frameStyle: ImageFrameStyle.MUSEUM,
      hotspots: [
        {
          id: 'hs-1',
          xPercent: 45,
          yPercent: 60,
          title: 'Bãi cọc ngầm',
          description: 'Cửa sông Bạch Đằng',
        },
      ],
    };
    expect(isUploadedOrInteractiveImageBlock(uploadedInteractiveImg)).toBe(true);
    expect(LessonBlockRegistry.blockToHtml(uploadedInteractiveImg)).toContain(
      `${INTERACTIVE_IMAGE_PLACEHOLDER_ATTR}="img-2"`,
    );

    const uploadedVideo: VideoBlockData = {
      id: 'vid-1',
      type: LessonBlockType.VIDEO,
      src: '/uploads/videos/bach-dang-938.mp4',
      sourceType: VideoSourceKind.UPLOAD,
    };
    expect(LessonBlockRegistry.blockToHtml(uploadedVideo)).toContain(
      `${INTERACTIVE_VIDEO_PLACEHOLDER_ATTR}="vid-1"`,
    );
  });

  it('3. findTriggeredCheckpoint & findBlockingRequiredCheckpoint kích hoạt đúng mốc và chặn tua vượt mốc bắt buộc', () => {
    const checkpoints: VideoCheckpointItem[] = [
      {
        id: 'cp-opt',
        atSeconds: 10,
        kind: VideoCheckpointKind.NOTE,
        requiredToContinue: false,
        noteTitle: 'Bối cảnh',
      },
      {
        id: 'cp-req',
        atSeconds: 25,
        kind: VideoCheckpointKind.QUIZ,
        requiredToContinue: true,
        question: {
          id: 'q-1',
          type: QuizQuestionType.TRUE_FALSE,
          prompt: 'Ngô Quyền xưng vương năm 939?',
          correctAnswer: true,
        },
      },
    ];

    const emptyDone = new Set<string>();

    // Vượt qua giây 10 kích hoạt cp-opt
    const hit1 = findTriggeredCheckpoint(10.2, 9.8, checkpoints, emptyDone);
    expect(hit1?.id).toBe('cp-opt');

    // Tua tới giây 18 (chỉ vượt qua cp-opt không bắt buộc, chưa vượt cp-req ở giây 25) -> KHÔNG chặn
    expect(findBlockingRequiredCheckpoint(18, checkpoints, emptyDone)).toBeNull();

    // Tua vọt tới giây 40 (vượt qua cp-req bắt buộc ở giây 25) -> CHẶN tại cp-req
    const blocker = findBlockingRequiredCheckpoint(40, checkpoints, emptyDone);
    expect(blocker?.id).toBe('cp-req');

    // Sau khi hoàn thành cp-req -> cho phép tua tới giây 40 bình thường
    const afterDone = new Set<string>(['cp-req']);
    expect(findBlockingRequiredCheckpoint(40, checkpoints, afterDone)).toBeNull();
  });

  it('4. lưu và khôi phục tiến độ mốc Video qua sessionStorage + quét đệ quy khối trong SECTION_ROW', () => {
    saveCompletedVideoCheckpoint('lesson:l1', 'vid-1', 'cp-1');
    saveCompletedVideoCheckpoint('lesson:l1', 'vid-1', 'cp-2');

    const loaded = readCompletedVideoCheckpoints('lesson:l1', 'vid-1');
    expect([...loaded]).toEqual(['cp-1', 'cp-2']);

    clearCompletedVideoCheckpoints('lesson:l1', 'vid-1');
    expect(readCompletedVideoCheckpoints('lesson:l1', 'vid-1').size).toBe(0);

    const blocks: LessonBlockItem[] = [
      {
        id: 'row-1',
        type: LessonBlockType.SECTION_ROW,
        width: BlockWidthType.FULL,
        columnCount: 2,
        layoutPreset: RowLayoutPresetId.SYMMETRIC_6_6,
        gapSize: RowGapSize.MD,
        verticalAlign: RowVerticalAlign.TOP,
        showColumnDivider: false,
        columns: [
          {
            id: 'col-1',
            widthPercent: 50,
            blocks: [
              {
                id: 'nested-vid',
                type: LessonBlockType.VIDEO,
                src: '/uploads/videos/tu-lieu.mp4',
                sourceType: VideoSourceKind.UPLOAD,
              },
            ],
          },
          {
            id: 'col-2',
            widthPercent: 50,
            blocks: [
              {
                id: 'nested-img',
                type: LessonBlockType.IMAGE,
                src: '/uploads/images/di-tich.jpg',
                sourceType: ImageSourceKind.UPLOAD,
              },
            ],
          },
        ],
      },
    ];

    const collected = collectInteractiveBlocks(blocks);
    expect(collected.map((b) => b.id)).toEqual(['nested-vid', 'nested-img']);
  });

  it('5. detectMediaAssetKind, Bộ sưu tập đa phương tiện (STRIP), Audio/Document đơn và Timeline trục ngang', () => {
    expect(detectMediaAssetKind('/uploads/pic.webp')).toBe(MediaAssetKind.IMAGE);
    expect(detectMediaAssetKind('https://www.youtube.com/watch?v=abc123')).toBe(MediaAssetKind.VIDEO);
    expect(detectMediaAssetKind('/uploads/clip.mp4')).toBe(MediaAssetKind.VIDEO);
    expect(detectMediaAssetKind('/uploads/tuyen-ngon.mp3')).toBe(MediaAssetKind.AUDIO);
    expect(detectMediaAssetKind('/uploads/su-lieu.pdf')).toBe(MediaAssetKind.DOCUMENT);
    expect(detectMediaAssetKind('report.bin', 'audio/mpeg')).toBe(MediaAssetKind.AUDIO);

    const galleryBlock: ImageBlockData = {
      id: 'gal-1',
      type: LessonBlockType.IMAGE,
      src: '',
      mediaLayout: MediaDisplayLayout.STRIP,
      galleryTitle: 'Ảnh & Video tư liệu',
      mediaItems: [
        { id: 'm1', kind: MediaAssetKind.IMAGE, url: '/uploads/a.jpg', caption: 'Ảnh 1' },
        { id: 'm2', kind: MediaAssetKind.VIDEO, url: 'https://youtu.be/xyz', title: 'Video 1' },
      ],
    };
    expect(isMediaGalleryBlock(galleryBlock)).toBe(true);
    expect(isUploadedOrInteractiveImageBlock(galleryBlock)).toBe(true);
    const galleryHtml = LessonBlockRegistry.blockToHtml(galleryBlock);
    expect(galleryHtml).toContain(`${INTERACTIVE_IMAGE_PLACEHOLDER_ATTR}="gal-1"`);
    expect(galleryHtml).toContain('Ảnh &amp; Video tư liệu');

    const audioBlock: ImageBlockData = {
      id: 'aud-1',
      type: LessonBlockType.IMAGE,
      src: '/uploads/tuyen-ngon-1945.mp3',
      mediaKind: MediaAssetKind.AUDIO,
      caption: 'Lời đọc Tuyên ngôn Độc lập',
    };
    expect(isUploadedOrInteractiveImageBlock(audioBlock)).toBe(true);
    expect(LessonBlockRegistry.blockToHtml(audioBlock)).toContain('<audio');

    const docBlock: ImageBlockData = {
      id: 'doc-1',
      type: LessonBlockType.IMAGE,
      src: '/uploads/ban-do.pdf',
      mediaKind: MediaAssetKind.DOCUMENT,
      fileName: 'ban-do.pdf',
    };
    expect(LessonBlockRegistry.blockToHtml(docBlock)).toContain('hisgo-media-document');
    expect(
      LessonBlockRegistry.blockToHtml({
        ...docBlock,
        documentDisplayMode: DocumentDisplayMode.EMBED,
      }),
    ).toContain('hisgo-media-document-embed');
    expect(collectInteractiveBlocks([galleryBlock, audioBlock, docBlock]).map((b) => b.id)).toEqual([
      'gal-1',
      'aud-1',
      'doc-1',
    ]);

    const hTimeline: TimelineBlockData = {
      id: 'tl-h',
      type: LessonBlockType.TIMELINE,
      title: 'Trục ngang',
      subtitle: '',
      orientation: TimelineOrientation.HORIZONTAL,
      nodes: [
        { id: 'n1', year: '938', title: 'Bạch Đằng', description: 'Ngô Quyền đại thắng' },
        { id: 'n2', year: '1010', title: 'Dời đô', description: 'Chiếu dời đô' },
      ],
    };
    const tlHtml = LessonBlockRegistry.blockToHtml(hTimeline);
    expect(tlHtml).toContain('hisgo-timeline-block--horizontal');
    expect(tlHtml).toContain('data-orientation="HORIZONTAL"');

    const carouselBlock: ImageBlockData = {
      id: 'gal-carousel',
      type: LessonBlockType.IMAGE,
      src: '',
      mediaLayout: MediaDisplayLayout.CAROUSEL,
      mediaItems: [
        { id: 'c1', kind: MediaAssetKind.IMAGE, url: '/uploads/1.jpg', caption: 'Chân dung' },
        { id: 'c2', kind: MediaAssetKind.IMAGE, url: '/uploads/2.jpg', caption: 'Lược đồ' },
      ],
    };
    expect(isMediaGalleryBlock(carouselBlock)).toBe(true);
    expect(isUploadedOrInteractiveImageBlock(carouselBlock)).toBe(true);
    expect(collectInteractiveBlocks([carouselBlock]).map((b) => b.id)).toEqual(['gal-carousel']);
  });
});

import { beforeEach, describe, expect, it } from 'vitest';
import { LessonBlockType, QuizQuestionType } from '@/features/lessons/types/editor.types';
import {
  BlockWidthType,
  ImageFrameStyle,
  ImageInteractionMode,
  ImageSourceKind,
  RowGapSize,
  RowLayoutPresetId,
  RowVerticalAlign,
  VideoCheckpointKind,
  VideoSourceKind,
  type ImageBlockData,
  type LessonBlockItem,
  type VideoBlockData,
  type VideoCheckpointItem,
} from '@/features/lessons/types/block-builder.types';
import { LessonBlockRegistry } from '@/features/lessons/plugins/block-plugin.registry';
import {
  INTERACTIVE_IMAGE_PLACEHOLDER_ATTR,
  INTERACTIVE_VIDEO_PLACEHOLDER_ATTR,
  clearCompletedVideoCheckpoints,
  collectInteractiveBlocks,
  findBlockingRequiredCheckpoint,
  findTriggeredCheckpoint,
  formatMediaTimestamp,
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
});

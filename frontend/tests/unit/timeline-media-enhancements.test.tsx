import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MediaType } from '@/constants/enums';
import { sanitizeRichHtml } from '@/utils/common';
import { timelineBlockPlugin } from '@/features/lessons/plugins/block-plugin.registry';
import {
  INTERACTIVE_VIDEO_PLACEHOLDER_ATTR,
  buildTimelineVideoIslandId,
  collectInteractiveBlocks,
} from '@/features/lessons/utils/interactive-media.strategy';
import {
  TimelineMediaAspectRatio,
  TimelineSceneStyle,
  TimelineSortOrder,
  VideoSourceKind,
  type TimelineBlockData,
} from '@/features/lessons/types/block-builder.types';
import { LessonBlockType } from '@/features/lessons/types/editor.types';
import { TimelineBlockItemEditor } from '@/features/lessons/components/builder/StructuredBlockEditors';
import { TimelineMediaRowEditor } from '@/features/lessons/components/builder/TimelineMediaRowEditor';
import { TimelineBlockInspector } from '@/features/lessons/components/builder/inspectors/StructuredBlockInspectors';

const YOUTUBE_URL = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';

function makeTimelineBlock(overrides: Partial<TimelineBlockData> = {}): TimelineBlockData {
  return {
    id: 'tl-block-1',
    type: LessonBlockType.TIMELINE,
    title: 'Dòng thời gian kháng chiến',
    subtitle: '',
    nodes: [
      {
        id: 'node-0',
        year: '1945',
        title: 'Cách mạng tháng Tám',
        description: 'Mốc mở đầu.',
        mediaList: [
          {
            id: 'm-0',
            type: MediaType.IMAGE,
            url: 'https://example.com/1945.jpg',
            caption: 'Ảnh 1945',
          },
        ],
      },
      {
        id: 'node-1',
        year: '1954',
        title: 'Chiến dịch Điện Biên Phủ',
        description: 'Mốc kết thúc.',
        mediaList: [
          {
            id: 'm-1',
            type: MediaType.VIDEO,
            url: YOUTUBE_URL,
            caption: 'Tư liệu Điện Biên Phủ',
          },
        ],
      },
    ],
    ...overrides,
  };
}

describe('timeline-media-enhancements', () => {
  it.each([
    TimelineSceneStyle.CHRONO_MINIMAL,
    TimelineSceneStyle.MUSEUM_SPLIT,
    TimelineSceneStyle.CINEMATIC_BACKDROP,
  ])('emits interactive video placeholder surviving sanitizeRichHtml in %s mode', (sceneStyle) => {
    const block = makeTimelineBlock({
      displayConfig: {
        sceneStyle,
        sortOrder: TimelineSortOrder.REVERSE_CHRONOLOGICAL,
        showImage: true,
      },
    });

    const expectedId = buildTimelineVideoIslandId(block.id, 1, 0);
    const rawHtml = timelineBlockPlugin.toHtml(block);
    const safeHtml = sanitizeRichHtml(rawHtml);

    expect(rawHtml).not.toContain('<iframe');
    expect(safeHtml).toContain(`${INTERACTIVE_VIDEO_PLACEHOLDER_ATTR}="${expectedId}"`);

    const islands = collectInteractiveBlocks([block]);
    expect(islands).toEqual([
      {
        id: expectedId,
        type: LessonBlockType.VIDEO,
        sourceType: VideoSourceKind.URL,
        src: YOUTUBE_URL,
        caption: '',
      },
    ]);
  });

  it('keeps mediaIdx aligned in CINEMATIC_BACKDROP mode when node has both image and video', () => {
    const block = makeTimelineBlock({
      nodes: [
        {
          id: 'node-combo',
          year: '1954',
          title: 'Điện Biên Phủ',
          description: 'Ảnh và video.',
          mediaList: [
            { id: 'img-1', type: MediaType.IMAGE, url: 'https://example.com/a.jpg' },
            { id: 'vid-1', type: MediaType.VIDEO, url: YOUTUBE_URL },
          ],
        },
      ],
      displayConfig: {
        sceneStyle: TimelineSceneStyle.CINEMATIC_BACKDROP,
        showImage: true,
      },
    });

    const expectedId = buildTimelineVideoIslandId(block.id, 0, 1);
    const safeHtml = sanitizeRichHtml(timelineBlockPlugin.toHtml(block));
    const islands = collectInteractiveBlocks([block]);

    expect(safeHtml).toContain(`${INTERACTIVE_VIDEO_PLACEHOLDER_ATTR}="${expectedId}"`);
    expect(islands.map((item) => item.id)).toEqual([expectedId]);
  });

  it.each([
    [TimelineMediaAspectRatio.RATIO_16_9, 'hisgo-timeline-ratio--16-9'],
    [TimelineMediaAspectRatio.RATIO_4_3, 'hisgo-timeline-ratio--4-3'],
    [TimelineMediaAspectRatio.RATIO_1_1, 'hisgo-timeline-ratio--1-1'],
  ])('applies aspect ratio modifier class for %s', (ratio, expectedClass) => {
    const html = timelineBlockPlugin.toHtml(
      makeTimelineBlock({ displayConfig: { mediaAspectRatio: ratio } }),
    );
    expect(html).toContain(expectedClass);
  });

  it('omits ratio modifier class when mediaAspectRatio is auto', () => {
    const html = timelineBlockPlugin.toHtml(
      makeTimelineBlock({ displayConfig: { mediaAspectRatio: TimelineMediaAspectRatio.AUTO } }),
    );
    expect(html).not.toContain('hisgo-timeline-ratio--');
  });

  it('hides + Ảnh and + Video when a node already has 1 media and keeps legacy >1 media visible', () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <TimelineBlockItemEditor
        data={makeTimelineBlock({
          nodes: [{ id: 'n0', year: '1945', title: 'Trống', description: '', mediaList: [] }],
        })}
        onChange={onChange}
      />,
    );

    expect(screen.getByRole('button', { name: '+ Ảnh' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '+ Video' })).toBeInTheDocument();

    rerender(
      <TimelineBlockItemEditor
        data={makeTimelineBlock({
          nodes: [
            {
              id: 'n1',
              year: '1945',
              title: 'Đã có 1 ảnh',
              description: '',
              mediaList: [
                { id: 'm1', type: MediaType.IMAGE, url: 'https://example.com/one.jpg' },
              ],
            },
          ],
        })}
        onChange={onChange}
      />,
    );

    expect(screen.queryByRole('button', { name: '+ Ảnh' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '+ Video' })).not.toBeInTheDocument();

    rerender(
      <TimelineBlockItemEditor
        data={makeTimelineBlock({
          nodes: [
            {
              id: 'n2',
              year: '1954',
              title: 'Dữ liệu cũ 2 media',
              description: '',
              mediaList: [
                { id: 'm1', type: MediaType.IMAGE, url: 'https://example.com/a.jpg', caption: 'Ảnh cũ' },
                { id: 'm2', type: MediaType.VIDEO, url: YOUTUBE_URL, caption: 'Video cũ' },
              ],
            },
          ],
        })}
        onChange={onChange}
      />,
    );

    expect(screen.getByDisplayValue('Ảnh cũ')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Video cũ')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '+ Ảnh' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '+ Video' })).not.toBeInTheDocument();
  });

  it('masks internal upload URLs in TimelineMediaRowEditor while keeping external URL input', () => {
    const onChange = vi.fn();
    const onRemove = vi.fn();
    const { container, rerender } = render(
      <TimelineMediaRowEditor
        item={{
          id: 'm-img',
          type: MediaType.IMAGE,
          url: 'http://localhost:5000/uploads/image.jpg',
          caption: 'Ảnh nội bộ',
        }}
        onChange={onChange}
        onRemove={onRemove}
      />,
    );

    expect(screen.getByText('Đã tải ảnh lên')).toBeInTheDocument();
    expect(container.querySelector('input[type="url"]')).toBeNull();
    expect(container.textContent).not.toContain('/uploads/');

    rerender(
      <TimelineMediaRowEditor
        item={{
          id: 'm-vid-internal',
          type: MediaType.VIDEO,
          url: 'http://localhost:5000/uploads/clip.mp4',
        }}
        onChange={onChange}
        onRemove={onRemove}
      />,
    );

    expect(screen.getByText('Đã tải video lên')).toBeInTheDocument();
    expect(container.querySelector('input[type="url"]')).toBeNull();

    rerender(
      <TimelineMediaRowEditor
        item={{
          id: 'm-vid-ext',
          type: MediaType.VIDEO,
          url: YOUTUBE_URL,
        }}
        onChange={onChange}
        onRemove={onRemove}
      />,
    );

    const urlInput = container.querySelector('input[type="url"]') as HTMLInputElement;
    expect(urlInput).not.toBeNull();
    expect(urlInput.value).toBe(YOUTUBE_URL);
  });

  it('updates mediaAspectRatio from TimelineBlockInspector controls', () => {
    const onUpdateBlock = vi.fn();
    const block = makeTimelineBlock();
    render(<TimelineBlockInspector block={block} onUpdateBlock={onUpdateBlock} />);

    expect(screen.getByRole('button', { name: 'Tự động' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '16:9' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '4:3' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '1:1' }));

    expect(onUpdateBlock).toHaveBeenCalledWith(block.id, {
      displayConfig: expect.objectContaining({
        mediaAspectRatio: TimelineMediaAspectRatio.RATIO_1_1,
      }),
    });
  });
});

import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { InteractiveMediaGalleryView } from '@/features/lessons/components/islands/InteractiveMediaGalleryView';
import {
  MediaAssetKind,
  MediaDisplayLayout,
  type ImageBlockData,
} from '@/features/lessons/types/block-builder.types';
import { LessonBlockType } from '@/features/lessons/types/editor.types';
import { enhanceHorizontalStrips } from '@/hooks/horizontal-strip-enhancer';

function buildGalleryBlock(layout: MediaDisplayLayout): ImageBlockData {
  return {
    id: 'gal-paris',
    type: LessonBlockType.IMAGE,
    src: '',
    mediaLayout: layout,
    galleryTitle: 'Dải ảnh lưu trữ: Hội nghị Paris (1968 – 1973)',
    mediaItems: [
      {
        id: 'm1',
        kind: MediaAssetKind.IMAGE,
        url: '/uploads/paris-1.jpg',
        caption: 'Tư liệu minh họa: Hiệp định Paris 1973',
      },
      {
        id: 'm2',
        kind: MediaAssetKind.IMAGE,
        url: '/uploads/paris-2.jpg',
        caption: 'Phái đoàn đàm phán tại Kléber',
      },
      {
        id: 'm3',
        kind: MediaAssetKind.IMAGE,
        url: '/uploads/paris-3.jpg',
        caption: 'Lễ ký kết ngày 27/1/1973',
      },
    ],
  };
}

describe('InteractiveMediaGalleryView single-slide mode', () => {
  it('renders STRIP layout as a single-item carousel with prev/next, dots, and keyboard nav', () => {
    render(<InteractiveMediaGalleryView block={buildGalleryBlock(MediaDisplayLayout.STRIP)} />);

    const figure = screen.getByTestId('media-gallery-island-gal-paris');
    expect(figure.querySelectorAll('img')).toHaveLength(1);
    expect(screen.getByText('1 / 3 tư liệu')).toBeTruthy();
    expect(screen.getByText('Tư liệu minh họa: Hiệp định Paris 1973')).toBeTruthy();
    expect(screen.queryByText('Phái đoàn đàm phán tại Kléber')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Tư liệu kế tiếp' }));
    expect(screen.getByText('2 / 3 tư liệu')).toBeTruthy();
    expect(screen.getByText('Phái đoàn đàm phán tại Kléber')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Tư liệu trước' }));
    expect(screen.getByText('1 / 3 tư liệu')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Xem tư liệu 3' }));
    expect(screen.getByText('3 / 3 tư liệu')).toBeTruthy();
    expect(screen.getByText('Lễ ký kết ngày 27/1/1973')).toBeTruthy();

    fireEvent.keyDown(figure, { key: 'ArrowRight' });
    expect(screen.getByText('1 / 3 tư liệu')).toBeTruthy();

    fireEvent.keyDown(figure, { key: 'ArrowLeft' });
    expect(screen.getByText('3 / 3 tư liệu')).toBeTruthy();
  });

  it('keeps GRID layout showing all media items together', () => {
    render(<InteractiveMediaGalleryView block={buildGalleryBlock(MediaDisplayLayout.GRID)} />);

    const section = screen.getByTestId('media-gallery-island-gal-paris');
    expect(section.querySelectorAll('img')).toHaveLength(3);
    expect(screen.getByText('3 tư liệu')).toBeTruthy();
  });
});

describe('enhanceHorizontalStrips', () => {
  it('injects non-duplicated left/right buttons, scrolls on click, and cleans up', () => {
    const container = document.createElement('div');
    container.innerHTML = `
      <div class="hisgo-timeline-block hisgo-timeline-block--horizontal" data-orientation="HORIZONTAL">
        <h4 class="hisgo-timeline-title">Trục thời gian Hội nghị Paris</h4>
        <div class="hisgo-timeline-nodes">
          <div class="hisgo-timeline-node">Mốc 1</div>
          <div class="hisgo-timeline-node">Mốc 2</div>
          <div class="hisgo-timeline-node">Mốc 3</div>
        </div>
      </div>
    `;
    const track = container.querySelector('.hisgo-timeline-nodes') as HTMLElement;
    const firstCard = track.firstElementChild as HTMLElement;

    let currentScrollLeft = 0;
    Object.defineProperty(track, 'clientWidth', { configurable: true, value: 400 });
    Object.defineProperty(track, 'scrollWidth', { configurable: true, value: 980 });
    Object.defineProperty(track, 'scrollLeft', {
      configurable: true,
      get: () => currentScrollLeft,
      set: (value: number) => {
        currentScrollLeft = value;
      },
    });
    Object.defineProperty(firstCard, 'offsetWidth', { configurable: true, value: 290 });
    const scrollBySpy = vi.fn(({ left }: { left?: number }) => {
      currentScrollLeft += left ?? 0;
    });
    track.scrollBy = scrollBySpy as unknown as HTMLElement['scrollBy'];

    const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      cb(0);
      return 1;
    });

    const cleanupFirst = enhanceHorizontalStrips(container);
    const cleanupSecond = enhanceHorizontalStrips(container);

    expect(container.querySelectorAll('[data-hisgo-hscroll-stage]')).toHaveLength(1);
    const prevBtn = container.querySelector('button[aria-label="Cuộn sang trái"]') as HTMLButtonElement;
    const nextBtn = container.querySelector('button[aria-label="Cuộn sang phải"]') as HTMLButtonElement;
    expect(prevBtn).not.toBeNull();
    expect(nextBtn).not.toBeNull();
    expect(prevBtn.hidden).toBe(false);
    expect(nextBtn.hidden).toBe(false);
    expect(prevBtn.disabled).toBe(true);
    expect(nextBtn.disabled).toBe(false);

    fireEvent.click(nextBtn);
    expect(scrollBySpy).toHaveBeenCalledWith({ left: 308, behavior: 'smooth' });

    fireEvent.scroll(track);
    expect(prevBtn.disabled).toBe(false);

    cleanupFirst();
    cleanupSecond();
    expect(container.querySelectorAll('[data-hisgo-hscroll-stage]')).toHaveLength(0);
    expect(track.parentElement?.classList.contains('hisgo-timeline-block--horizontal')).toBe(true);
    rafSpy.mockRestore();
  });
});

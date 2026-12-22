import React from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  GUIDED_TOUR_REGISTRY,
  TourId,
  TourPlacement,
  computeTourPopoverPosition,
  hasSeenTour,
  resolveStudyHubTourId,
} from '@/features/guided-tour/utils/tour.registry';
import {
  GuidedTourButton,
  TourButtonVariant,
} from '@/features/guided-tour/components/GuidedTourTrigger';

function mountCurriculumTargets(includeWorkspace = true) {
  return (
    <div>
      <nav data-tour="curriculum-tabs">Tabs</nav>
      <a data-tour="curriculum-cta" href="#cta">
        Học tiếp
      </a>
      {includeWorkspace ? (
        <section data-tour="curriculum-workspace">Workspace</section>
      ) : null}
    </div>
  );
}

describe('guided-tour registry & positioning', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('định nghĩa đầy đủ 14 tour chuẩn với 2–4 bước có nội dung rõ ràng', () => {
    const allIds = Object.values(TourId);
    expect(allIds).toHaveLength(14);

    for (const id of allIds) {
      const def = GUIDED_TOUR_REGISTRY[id];
      expect(def).toBeDefined();
      expect(def.steps.length).toBeGreaterThanOrEqual(2);
      expect(def.steps.length).toBeLessThanOrEqual(4);
      for (const step of def.steps) {
        expect(step.selector.length).toBeGreaterThan(0);
        expect(step.title.trim().length).toBeGreaterThan(0);
        expect(step.description.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('resolveStudyHubTourId ánh xạ đúng theo route và query tab', () => {
    expect(resolveStudyHubTourId('/luyen-tap')).toBe(TourId.PRACTICE);
    expect(resolveStudyHubTourId('/luyen-tap', 'de-thi')).toBe(TourId.PRACTICE);
    expect(resolveStudyHubTourId('/luyen-tap', 'the-ghi-nho')).toBe(TourId.FLASHCARDS);
    expect(resolveStudyHubTourId('/luyen-tap', 'so-do-tu-duy')).toBe(TourId.MINDMAPS);
    expect(resolveStudyHubTourId('/the-ghi-nho')).toBe(TourId.FLASHCARDS);
    expect(resolveStudyHubTourId('/so-do-tu-duy')).toBe(TourId.MINDMAPS);
    expect(resolveStudyHubTourId(null)).toBe(TourId.PRACTICE);
  });

  it('computeTourPopoverPosition giữ thẻ nằm gọn trong viewport', () => {
    const posBottom = computeTourPopoverPosition(
      { top: 80, left: 400, width: 240, height: 48 },
      { width: 340, height: 210 },
      { width: 1280, height: 800 },
      TourPlacement.AUTO,
    );
    expect(posBottom.placement).toBe(TourPlacement.BOTTOM);
    expect(posBottom.top).toBeGreaterThan(128);
    expect(posBottom.left).toBeGreaterThanOrEqual(16);

    const posClamped = computeTourPopoverPosition(
      { top: 740, left: 1150, width: 120, height: 40 },
      { width: 340, height: 210 },
      { width: 1280, height: 800 },
      TourPlacement.BOTTOM,
    );
    expect(posClamped.top).toBeLessThanOrEqual(800 - 210 - 16);
    expect(posClamped.left).toBeLessThanOrEqual(1280 - 340 - 16);
  });
});

describe('GuidedTourButton & GuidedTourOverlay', () => {
  beforeEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it('không tự bật khi mới mở trang, hiện chấm nhắc nhở và điều hướng đủ 3 bước + Escape', async () => {
    render(
      <>
        {mountCurriculumTargets(true)}
        <GuidedTourButton
          tourId={TourId.CURRICULUM}
          variant={TourButtonVariant.DARK_HERO}
        />
      </>,
    );

    expect(screen.queryByRole('dialog')).toBeNull();

    await waitFor(() => {
      expect(screen.getByTestId('tour-unread-dot')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId(`btn-guided-tour-${TourId.CURRICULUM}`));

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Bước 1/3')).toBeInTheDocument();
    expect(screen.getByText('Ba chế độ học')).toBeInTheDocument();
    expect(screen.queryByTestId('tour-unread-dot')).toBeNull();
    expect(hasSeenTour(TourId.CURRICULUM)).toBe(true);

    // Tiếp -> Bước 2/3
    fireEvent.click(screen.getByRole('button', { name: /Tiếp/i }));
    expect(screen.getByText('Bước 2/3')).toBeInTheDocument();
    expect(screen.getByText('Tiếp tục nhanh')).toBeInTheDocument();

    // Trước -> quay lại Bước 1/3
    fireEvent.click(screen.getByRole('button', { name: /Trước/i }));
    expect(screen.getByText('Bước 1/3')).toBeInTheDocument();

    // Tiếp -> Tiếp -> Hoàn tất
    fireEvent.click(screen.getByRole('button', { name: /Tiếp/i }));
    fireEvent.click(screen.getByRole('button', { name: /Tiếp/i }));
    expect(screen.getByText('Bước 3/3')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Hoàn tất/i }));
    expect(screen.queryByRole('dialog')).toBeNull();

    // Mở lại và nhấn Escape để đóng
    fireEvent.click(screen.getByTestId(`btn-guided-tour-${TourId.CURRICULUM}`));
    expect(screen.getByText('Bước 1/3')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('tự động bỏ qua bước thiếu phần tử trong DOM và đóng khi bấm Bỏ qua', () => {
    render(
      <>
        {mountCurriculumTargets(false)}
        <GuidedTourButton tourId={TourId.CURRICULUM} />
      </>,
    );

    fireEvent.click(screen.getByTestId(`btn-guided-tour-${TourId.CURRICULUM}`));
    expect(screen.getByText('Bước 1/2')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Bỏ qua/i }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

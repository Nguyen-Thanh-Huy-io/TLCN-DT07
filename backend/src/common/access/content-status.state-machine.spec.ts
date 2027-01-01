import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { ContentStatus } from '@prisma/client';
import { assertContentStatusTransition } from './content-status.state-machine';

describe('ContentStatusStateMachine', () => {
  it('cho phép Editor chuyển DRAFT ⇄ PENDING_REVIEW và REJECTED → DRAFT/PENDING_REVIEW', () => {
    expect(() =>
      assertContentStatusTransition({
        model: 'lesson',
        from: ContentStatus.DRAFT,
        to: ContentStatus.PENDING_REVIEW,
        isReviewer: false,
      }),
    ).not.toThrow();

    expect(() =>
      assertContentStatusTransition({
        model: 'article',
        from: ContentStatus.REJECTED,
        to: ContentStatus.PENDING_REVIEW,
        isReviewer: false,
      }),
    ).not.toThrow();

    expect(() =>
      assertContentStatusTransition({
        model: 'article',
        from: ContentStatus.REJECTED,
        to: ContentStatus.DRAFT,
        isReviewer: false,
      }),
    ).not.toThrow();
  });

  it('chặn Editor tự xuất bản hoặc lưu trữ', () => {
    expect(() =>
      assertContentStatusTransition({
        model: 'learningPath',
        from: ContentStatus.DRAFT,
        to: ContentStatus.PUBLISHED,
        isReviewer: false,
      }),
    ).toThrow(ForbiddenException);

    expect(() =>
      assertContentStatusTransition({
        model: 'topic',
        from: ContentStatus.PUBLISHED,
        to: ContentStatus.ARCHIVED,
        isReviewer: false,
      }),
    ).toThrow(ForbiddenException);
  });

  it('cho phép Reviewer (ADMIN/SUPERADMIN) đặt PUBLISHED trực tiếp từ null, DRAFT, REJECTED trên Editorial models nhưng vẫn chặn REJECTED ngoài endpoint Review', () => {
    for (const model of [
      'lesson',
      'article',
      'learningPath',
      'timeline',
    ] as const) {
      for (const from of [
        null,
        ContentStatus.DRAFT,
        ContentStatus.REJECTED,
        ContentStatus.PENDING_REVIEW,
      ] as const) {
        expect(() =>
          assertContentStatusTransition({
            model,
            from,
            to: ContentStatus.PUBLISHED,
            isReviewer: true,
            viaReviewEndpoint: false,
          }),
        ).not.toThrow();
      }

      expect(() =>
        assertContentStatusTransition({
          model,
          from: ContentStatus.PENDING_REVIEW,
          to: ContentStatus.REJECTED,
          isReviewer: true,
          viaReviewEndpoint: false,
        }),
      ).toThrow(ForbiddenException);

      expect(() =>
        assertContentStatusTransition({
          model,
          from: ContentStatus.PENDING_REVIEW,
          to: ContentStatus.REJECTED,
          isReviewer: true,
          viaReviewEndpoint: true,
        }),
      ).not.toThrow();

      expect(() =>
        assertContentStatusTransition({
          model,
          from: ContentStatus.PENDING_REVIEW,
          to: ContentStatus.PUBLISHED,
          isReviewer: true,
          viaReviewEndpoint: true,
        }),
      ).not.toThrow();
    }
  });

  it('cho phép Reviewer chuyển thẳng DRAFT → PUBLISHED với Structural models', () => {
    for (const model of ['topic', 'chapter'] as const) {
      expect(() =>
        assertContentStatusTransition({
          model,
          from: ContentStatus.DRAFT,
          to: ContentStatus.PUBLISHED,
          isReviewer: true,
        }),
      ).not.toThrow();
    }
  });

  it('ép đúng vòng lưu trữ PUBLISHED ⇄ ARCHIVED và chặn hạ ARCHIVED → DRAFT', () => {
    expect(() =>
      assertContentStatusTransition({
        model: 'lesson',
        from: ContentStatus.DRAFT,
        to: ContentStatus.ARCHIVED,
        isReviewer: true,
      }),
    ).toThrow(BadRequestException);

    expect(() =>
      assertContentStatusTransition({
        model: 'lesson',
        from: ContentStatus.PUBLISHED,
        to: ContentStatus.ARCHIVED,
        isReviewer: true,
      }),
    ).not.toThrow();

    expect(() =>
      assertContentStatusTransition({
        model: 'lesson',
        from: ContentStatus.ARCHIVED,
        to: ContentStatus.PUBLISHED,
        isReviewer: true,
      }),
    ).not.toThrow();

    expect(() =>
      assertContentStatusTransition({
        model: 'lesson',
        from: ContentStatus.ARCHIVED,
        to: ContentStatus.PUBLISHED,
        isReviewer: false,
      }),
    ).toThrow(ForbiddenException);

    expect(() =>
      assertContentStatusTransition({
        model: 'lesson',
        from: ContentStatus.ARCHIVED,
        to: ContentStatus.DRAFT,
        isReviewer: true,
      }),
    ).toThrow(BadRequestException);

    expect(() =>
      assertContentStatusTransition({
        model: 'lesson',
        from: ContentStatus.ARCHIVED,
        to: ContentStatus.REJECTED,
        isReviewer: true,
      }),
    ).toThrow(BadRequestException);

    expect(() =>
      assertContentStatusTransition({
        model: 'lesson',
        from: ContentStatus.ARCHIVED,
        to: ContentStatus.PENDING_REVIEW,
        isReviewer: false,
      }),
    ).not.toThrow();

    expect(() =>
      assertContentStatusTransition({
        model: 'lesson',
        from: ContentStatus.ARCHIVED,
        to: ContentStatus.PENDING_REVIEW,
        isReviewer: true,
      }),
    ).not.toThrow();
  });
});

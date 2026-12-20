import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  DocumentPreviewKind,
  registerContentDocumentPreview,
} from '@/components/common/CmsFeatureSlots';
import { ContentReviewWorkspaceModal } from '@/features/revisions/ContentReviewWorkspaceModal';
import {
  QUICK_REJECTION_REASONS,
  ReviewPreviewSurface,
  extractPlainSummaryFromContent,
  resolveReviewPreviewModel,
} from '@/features/revisions/review-preview.registry';

describe('review-preview.registry', () => {
  it('extracts readable plain text from Block Builder JSON instead of leaking raw JSON', () => {
    const rawJson = JSON.stringify([
      {
        id: 'video_1',
        type: 'VIDEO',
        src: '/uploads/video.mp4',
        caption: 'Tư liệu chiến dịch Điện Biên Phủ',
      },
      {
        id: 'text_2',
        type: 'TEXT',
        content: '<p>Chiến thắng <strong>lịch sử</strong> năm 1954.</p>',
      },
    ]);

    const summary = extractPlainSummaryFromContent(rawJson, null);
    expect(summary).toContain('Tư liệu chiến dịch Điện Biên Phủ');
    expect(summary).toContain('Chiến thắng lịch sử năm 1954.');
    expect(summary).not.toContain('{"id"');
  });

  it('maps LESSON/ARTICLE to DOCUMENT surface and TIMELINE/TOPIC to ENTITY_CARD surface via registry', () => {
    const lessonModel = resolveReviewPreviewModel('LESSON', { title: 'Bài 1' });
    expect(lessonModel.surface).toBe(ReviewPreviewSurface.DOCUMENT);
    if (lessonModel.surface === ReviewPreviewSurface.DOCUMENT) {
      expect(lessonModel.documentKind).toBe(DocumentPreviewKind.LESSON);
    }

    const articleModel = resolveReviewPreviewModel('ARTICLE', { title: 'Ngô Quyền' });
    expect(articleModel.surface).toBe(ReviewPreviewSurface.DOCUMENT);
    if (articleModel.surface === ReviewPreviewSurface.DOCUMENT) {
      expect(articleModel.documentKind).toBe(DocumentPreviewKind.ARTICLE);
    }

    const timelineModel = resolveReviewPreviewModel(
      'TIMELINE',
      {
        title: 'Kháng chiến chống Pháp',
        topicId: 't-1',
        nodes: [{ year: 1945, title: 'Tuyên ngôn Độc lập' }],
      },
      { 't-1': 'Lịch sử Hiện đại' },
    );
    expect(timelineModel.surface).toBe(ReviewPreviewSurface.ENTITY_CARD);
    if (timelineModel.surface === ReviewPreviewSurface.ENTITY_CARD) {
      expect(timelineModel.childItems).toEqual(['1945 — Tuyên ngôn Độc lập']);
      expect(timelineModel.metaChips.some((c) => c.value === 'Lịch sử Hiện đại')).toBe(true);
    }
  });
});

const SAMPLE_LESSON_TITLE = 'Chiến thắng Bạch Đằng';
const REVIEW_MODE_DIFF_ID = 'review-mode-diff';

describe('ContentReviewWorkspaceModal', () => {
  it('renders 3-mode Preview/Split/Diff bar for revisions and supports quick rejection chips', () => {
    registerContentDocumentPreview(({ record }) => (
      <div data-testid="mock-doc-preview">Xem trước: {String(record.title ?? '')}</div>
    ));

    const onApprove = vi.fn();
    const onReject = vi.fn();
    const onClose = vi.fn();

    render(
      <ContentReviewWorkspaceModal
        isOpen
        eyebrow="Bài học · Bản sửa v2"
        title={SAMPLE_LESSON_TITLE}
        previewModel={resolveReviewPreviewModel('LESSON', { title: SAMPLE_LESSON_TITLE })}
        diffSlot={<div data-testid="mock-diff-slot">Khác biệt 2 trường</div>}
        diffCount={2}
        onClose={onClose}
        onApprove={onApprove}
        onReject={onReject}
      />,
    );

    expect(screen.getByTestId('review-mode-preview')).toBeInTheDocument();
    expect(screen.getByTestId('review-mode-split')).toBeInTheDocument();
    expect(screen.getByTestId(REVIEW_MODE_DIFF_ID)).toBeInTheDocument();

    fireEvent.click(screen.getByTestId(REVIEW_MODE_DIFF_ID));
    expect(screen.getByTestId('mock-diff-slot')).toBeInTheDocument();

    fireEvent.click(screen.getByTestId('review-mode-preview'));
    expect(screen.getByTestId('mock-doc-preview')).toHaveTextContent(SAMPLE_LESSON_TITLE);

    fireEvent.click(screen.getByTestId('review-open-reject'));
    fireEvent.click(screen.getByText(`+ ${QUICK_REJECTION_REASONS[0]}`));
    fireEvent.click(screen.getByTestId('review-confirm-reject'));
    expect(onReject).toHaveBeenCalledWith(QUICK_REJECTION_REASONS[0]);
  });

  it('disables approve button when reviewer is the content owner (4-eyes rule)', () => {
    render(
      <ContentReviewWorkspaceModal
        isOpen
        eyebrow="Kiểm duyệt bài học"
        title="Bài của tôi"
        previewModel={resolveReviewPreviewModel('TOPIC', { title: 'Bài của tôi' })}
        isOwn
        onClose={vi.fn()}
        onApprove={vi.fn()}
        onReject={vi.fn()}
      />,
    );

    expect(screen.getByTestId('review-approve-btn')).toBeDisabled();
    expect(screen.queryByTestId(REVIEW_MODE_DIFF_ID)).not.toBeInTheDocument();
  });
});

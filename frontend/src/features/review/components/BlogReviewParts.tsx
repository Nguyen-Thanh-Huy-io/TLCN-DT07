'use client';

import { useState } from 'react';
import { BORDER_LIGHT, type ContentBlockData, type ReviewConfirmAction, type ReviewPost } from './ReviewHubView';
import { ContentStatus } from '@/constants/enums';
import { type BlogPostItem } from '@/services/entities/dashboard.service';
import { extractMetadataFromBlocks } from '@/features/blog/facades/useBlogCreateFacade';
import { renderBlogBlocksToHtml } from '@/features/blog/utils/blog-block.strategy';
import { BlogArticlePreviewBody } from '@/features/blog/components/BlogArticlePreviewBody';

// --- BlogReviewConfirmModal.tsx ---
interface BlogReviewConfirmModalProps {
  confirmAction: ReviewConfirmAction | null;
  onClose: () => void;
  onConfirm: (
    item: ReviewPost,
    type: ContentStatus.PUBLISHED | ContentStatus.REJECTED,
    reason?: string,
  ) => void;
}

export function BlogReviewConfirmModal({
  confirmAction,
  onClose,
  onConfirm,
}: BlogReviewConfirmModalProps) {
  const [rejectReason, setRejectReason] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  if (!confirmAction) return null;

  const isPublish = confirmAction.type === ContentStatus.PUBLISHED;

  const handleConfirmClick = () => {
    if (!isPublish && !rejectReason.trim()) {
      setErrorMsg('Vui lòng nhập lý do từ chối trước khi gửi.');
      return;
    }
    onConfirm(confirmAction.item, confirmAction.type, isPublish ? undefined : rejectReason.trim());
    setRejectReason('');
    setErrorMsg('');
  };

  const handleClose = () => {
    setRejectReason('');
    setErrorMsg('');
    onClose();
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.35)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        zIndex: 60,
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        style={{
          width: '100%',
          maxWidth: 520,
          background: '#ffffff',
          borderRadius: 24,
          border: BORDER_LIGHT,
          padding: 26,
          boxShadow: '0 28px 70px rgba(15, 23, 42, 0.14)',
        }}
      >
        <div style={{ marginBottom: 18 }}>
          <div
            style={{
              fontSize: 11,
              letterSpacing: '0.2em',
              textTransform: 'uppercase',
              color: '#5c5f64',
              fontWeight: 700,
            }}
          >
            {isPublish ? 'Xác nhận duyệt' : 'Từ chối bài viết'}
          </div>
          <h3
            style={{
              margin: '10px 0 0',
              fontSize: 24,
              lineHeight: 1.3,
              color: '#1f2a37',
              fontWeight: 800,
            }}
          >
            {isPublish ? 'Bạn có muốn duyệt bài này không?' : 'Bạn có muốn từ chối bài này không?'}
          </h3>
        </div>

        <div style={{ color: '#3d4853', fontSize: 15, lineHeight: 1.8, marginBottom: 18 }}>
          <div>
            <strong>Bài:</strong> {confirmAction.item.title}
          </div>
          <div>
            <strong>Tác giả:</strong> {confirmAction.item.author}
          </div>
        </div>

        {!isPublish ? (
          <div style={{ marginBottom: 18 }}>
            <label
              htmlFor="blog-review-reject-reason"
              style={{ display: 'block', fontWeight: 700, color: '#1f2a37', marginBottom: 8 }}
            >
              Lý do từ chối
            </label>
            <textarea
              id="blog-review-reject-reason"
              value={rejectReason}
              onChange={(event) => {
                setRejectReason(event.target.value);
                if (errorMsg) setErrorMsg('');
              }}
              rows={4}
              placeholder="Ví dụ: thiếu nguồn, nội dung chưa đạt yêu cầu..."
              style={{
                width: '100%',
                resize: 'vertical',
                borderRadius: 16,
                border: '1px solid #dfe3e8',
                background: '#f8fafc',
                padding: '12px 14px',
                fontSize: 14,
                outline: 'none',
                color: '#1f2a37',
              }}
            />
            {errorMsg ? (
              <p style={{ margin: '6px 0 0', color: '#8d3d34', fontSize: 13 }}>{errorMsg}</p>
            ) : null}
          </div>
        ) : null}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
          <button
            type="button"
            onClick={handleClose}
            style={{
              border: '1px solid #dfe3e8',
              borderRadius: 999,
              background: '#f3f4f6',
              color: '#374151',
              fontWeight: 700,
              padding: '10px 16px',
              cursor: 'pointer',
            }}
          >
            Hủy
          </button>

          <button
            type="button"
            onClick={handleConfirmClick}
            style={{
              border: 'none',
              borderRadius: 999,
              background: isPublish ? '#1f2937' : '#8d3d34',
              color: '#fff',
              fontWeight: 700,
              padding: '10px 16px',
              cursor: 'pointer',
            }}
          >
            {isPublish ? 'Xác nhận duyệt' : 'Xác nhận từ chối'}
          </button>
        </div>
      </div>
    </div>
  );
}

// --- BlogReviewPreviewModal.tsx ---
interface BlogReviewPreviewModalProps {
  selectedItem: ReviewPost | null;
  previewArticle: BlogPostItem | null;
  onClose: () => void;
  onApprove: (item: ReviewPost) => void;
  onReject: (item: ReviewPost) => void;
}

const stripHtml = (value?: string | null) =>
  (value ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export function BlogReviewPreviewModal({
  selectedItem,
  previewArticle,
  onClose,
  onApprove,
  onReject,
}: BlogReviewPreviewModalProps) {
  if (!selectedItem || !previewArticle) return null;

  const metadata = extractMetadataFromBlocks(previewArticle.contentBlocks);
  const bodyHtml = renderBlogBlocksToHtml(previewArticle.contentBlocks as ContentBlockData[] | undefined);
  const cleanExcerpt = stripHtml(previewArticle.excerpt || selectedItem.summary);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.38)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        zIndex: 40,
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        style={{
          width: '100%',
          maxWidth: 1120,
          maxHeight: '88vh',
          overflowY: 'auto',
          background: '#FAF6EE',
          border: BORDER_LIGHT,
          borderRadius: 24,
          boxShadow: '0 18px 45px rgba(15, 23, 42, 0.18)',
          position: 'relative',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 16,
            padding: '18px 22px',
            borderBottom: BORDER_LIGHT,
            background: '#f7f3ee',
            position: 'sticky',
            top: 0,
            zIndex: 2,
          }}
        >
          <div>
            <div
              style={{
                fontSize: 11,
                letterSpacing: '0.2em',
                textTransform: 'uppercase',
                color: '#7d5d3d',
                fontWeight: 700,
              }}
            >
              Xem trước bài viết
            </div>
            <h3
              style={{
                margin: '6px 0 0',
                fontSize: 20,
                lineHeight: 1.25,
                color: '#1f2a37',
                fontWeight: 800,
              }}
            >
              {selectedItem.title}
            </h3>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => onApprove(selectedItem)}
              style={{
                border: 'none',
                borderRadius: 999,
                background: '#2d3a3f',
                color: '#fff',
                fontWeight: 700,
                padding: '10px 16px',
                cursor: 'pointer',
                fontSize: 13,
              }}
            >
              Duyệt
            </button>
            <button
              type="button"
              onClick={() => onReject(selectedItem)}
              style={{
                border: '1px solid #e3b9b2',
                borderRadius: 999,
                background: '#f8e3e0',
                color: '#8d3d34',
                fontWeight: 600,
                padding: '10px 16px',
                cursor: 'pointer',
                fontSize: 13,
              }}
            >
              Từ chối
            </button>
            <button
              type="button"
              onClick={onClose}
              style={{
                border: '1px solid #d7dce2',
                borderRadius: 999,
                background: '#f5f6f7',
                color: '#4a4d52',
                padding: '10px 12px',
                cursor: 'pointer',
                fontSize: 13,
              }}
            >
              Đóng
            </button>
          </div>
        </div>

        <div style={{ padding: '28px 24px 36px' }}>
          <BlogArticlePreviewBody
            coverImageUrl={previewArticle.coverImageUrl}
            title={previewArticle.title}
            excerpt={cleanExcerpt || null}
            tags={metadata.tags}
            bodyHtml={bodyHtml}
            references={metadata.references}
            authorName={selectedItem.author}
            dateLabel={selectedItem.createdAt}
            showEmptyReferences
          />
        </div>
      </div>
    </div>
  );
}

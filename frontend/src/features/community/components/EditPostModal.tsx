'use client';

import React, { useState } from 'react';
import { Loader2, Pencil, Plus, Send, X } from 'lucide-react';
import { ContentStatus } from '@/constants/enums';
import { extractErrorMessage } from '@/services/api';
import { appToast } from '@/components/common/AppToastHost';
import { CommunityApi, CommunityPostType, type CommunityPost } from '../api';
import { extractCommunityContent } from '../community-content.util';

const MAX_EDIT_TAGS = 5;
const ENTER_KEY = 'Enter';

export type EditableCommunityPost = CommunityPost & {
  postType?: CommunityPostType | 'QUICK_POST' | 'LONG_FORM';
};

export interface EditPostModalProps {
  readonly isOpen: boolean;
  readonly post: EditableCommunityPost;
  readonly resubmitStatus?: ContentStatus;
  readonly onClose: () => void;
  readonly onSaved: (updated: CommunityPost) => void;
}

function getSaveButtonLabel(saving: boolean, resubmitStatus?: ContentStatus): string {
  if (saving) return 'Đang lưu...';
  if (resubmitStatus === ContentStatus.PENDING_REVIEW) return 'Gửi duyệt';
  if (resubmitStatus === ContentStatus.PUBLISHED) return 'Đăng lại';
  return 'Lưu thay đổi';
}

function getFooterHint(isLongForm: boolean, resubmitStatus?: ContentStatus): string {
  if (resubmitStatus === ContentStatus.PENDING_REVIEW) {
    return 'Sau khi lưu, bài Blog sẽ được gửi tới Người duyệt.';
  }
  if (resubmitStatus === ContentStatus.PUBLISHED) {
    return 'Sau khi lưu, bài viết sẽ được đăng lại để AI Sentinel quét.';
  }
  if (isLongForm) {
    return 'Các khối nội dung chi tiết của bài Blog được giữ nguyên.';
  }
  return 'Chỉ chỉnh sửa được trong vòng 24 giờ kể từ lúc đăng.';
}

function EditPostModalBody({
  post,
  resubmitStatus,
  onClose,
  onSaved,
}: Omit<EditPostModalProps, 'isOpen'>) {
  const isLongForm = post.postType === CommunityPostType.LONG_FORM;
  const parsed = extractCommunityContent(post);
  const initialContent = isLongForm
    ? post.excerpt || ''
    : parsed.paragraphs.length > 0
      ? parsed.paragraphs.join('\n\n')
      : post.excerpt || '';

  const [title, setTitle] = useState(post.title);
  const [content, setContent] = useState(initialContent);
  const [period, setPeriod] = useState(parsed.period ?? '');
  const [tags, setTags] = useState<string[]>(parsed.tags.slice(0, MAX_EDIT_TAGS));
  const [tagInput, setTagInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleAddTag = () => {
    const clean = tagInput.trim().replace(/^#+/, '');
    if (!clean || tags.length >= MAX_EDIT_TAGS) return;
    if (tags.some((t) => t.toLowerCase() === clean.toLowerCase())) {
      setTagInput('');
      return;
    }
    setTags((prev) => [...prev, clean]);
    setTagInput('');
  };

  const handleRemoveTag = (target: string) => {
    setTags((prev) => prev.filter((t) => t !== target));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;

    const cleanTitle = title.trim();
    const cleanContent = content.trim();
    if (!cleanTitle) {
      setErrorMsg('Vui lòng nhập tiêu đề bài viết.');
      return;
    }
    if (!cleanContent) {
      setErrorMsg('Vui lòng nhập nội dung chia sẻ.');
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    try {
      const updated = await CommunityApi.updatePost(post.id, {
        title: cleanTitle,
        content: cleanContent,
        tags,
        period: period.trim() || null,
        existingPost: post,
        status: resubmitStatus,
      });
      const successTitle =
        resubmitStatus === ContentStatus.PENDING_REVIEW
          ? 'Đã gửi duyệt bài viết'
          : resubmitStatus === ContentStatus.PUBLISHED
            ? 'Đã đăng lại bài viết'
            : 'Đã cập nhật bài viết';
      appToast.success(
        successTitle,
        `Thay đổi cho "${updated.title}" đã được lưu lại.`,
      );
      onSaved(updated);
      onClose();
    } catch (err) {
      setErrorMsg(
        extractErrorMessage(err, 'Không thể cập nhật bài viết. Vui lòng thử lại.'),
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Chỉnh sửa bài viết cộng đồng"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#1C120C]/55 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[#D8C8AA] bg-[#FDF9F0] shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#E5DAC4] bg-white/80 px-5 py-3.5">
          <h3 className="flex items-center gap-2 font-[family-name:var(--font-heading)] text-base font-bold text-[#7A1F24]">
            <Pencil size={16} />
            <span>Chỉnh sửa bài viết</span>
          </h3>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-lg p-1.5 text-[#6E5D4B] transition-colors hover:bg-[#F3EAD8] hover:text-[#2A2018] cursor-pointer disabled:opacity-50"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-sm">
          {errorMsg ? (
            <p
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-800"
            >
              {errorMsg}
            </p>
          ) : null}

          <label className="block space-y-1.5">
            <span className="text-xs font-bold text-[#3D2E22]">Tiêu đề bài viết *</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={255}
              placeholder="Nhập tiêu đề câu hỏi hoặc chủ đề thảo luận..."
              className="w-full rounded-lg border border-[#D8C8AA] bg-white px-3.5 py-2.5 text-sm font-semibold text-[#2A2018] outline-none focus:border-[#7A1F24] focus:ring-2 focus:ring-[#7A1F24]/15"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-bold text-[#3D2E22]">
              {isLongForm ? 'Tóm tắt bài Blog *' : 'Nội dung *'}
            </span>
            <textarea
              rows={isLongForm ? 4 : 6}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={
                isLongForm
                  ? 'Nhập đoạn tóm tắt ngắn cho bài Blog chuyên khảo...'
                  : 'Chia sẻ phân tích, tư liệu hoặc câu hỏi sử học của bạn...'
              }
              className="w-full resize-y rounded-lg border border-[#D8C8AA] bg-white px-3.5 py-2.5 text-sm leading-relaxed text-[#2A2018] outline-none focus:border-[#7A1F24] focus:ring-2 focus:ring-[#7A1F24]/15"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-bold text-[#3D2E22]">
              Thời kỳ / Giai đoạn (tuỳ chọn)
            </span>
            <input
              type="text"
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              maxLength={120}
              placeholder="VD: Thời Trần (1226–1400), Khởi nghĩa Lam Sơn..."
              className="w-full rounded-lg border border-[#D8C8AA] bg-white px-3.5 py-2 text-xs font-medium text-[#2A2018] outline-none focus:border-[#7A1F24]"
            />
          </label>

          <div className="space-y-2">
            <span className="block text-xs font-bold text-[#3D2E22]">
              Thẻ chủ đề ({tags.length}/{MAX_EDIT_TAGS})
            </span>
            <div className="flex gap-2">
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === ENTER_KEY) {
                    e.preventDefault();
                    handleAddTag();
                  }
                }}
                maxLength={40}
                disabled={tags.length >= MAX_EDIT_TAGS}
                placeholder="Nhập thẻ rồi nhấn Enter..."
                className="flex-1 rounded-lg border border-[#D8C8AA] bg-white px-3 py-1.5 text-xs text-[#2A2018] outline-none focus:border-[#7A1F24] disabled:opacity-50"
              />
              <button
                type="button"
                onClick={handleAddTag}
                disabled={!tagInput.trim() || tags.length >= MAX_EDIT_TAGS}
                className="inline-flex items-center gap-1 rounded-lg border border-[#D8C8AA] bg-[#FAF5E6] px-3 py-1.5 text-xs font-semibold text-[#7A1F24] hover:bg-[#F2E5C9] disabled:opacity-45 cursor-pointer"
              >
                <Plus size={13} />
                <span>Thêm</span>
              </button>
            </div>
            {tags.length > 0 ? (
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-full border border-[#D8C8AA] bg-[#FAF5E6] px-2.5 py-0.5 text-xs font-medium text-[#5C4E3C]"
                  >
                    #{tag}
                    <button
                      type="button"
                      onClick={() => handleRemoveTag(tag)}
                      aria-label={`Xóa thẻ ${tag}`}
                      className="rounded-full p-0.5 text-[#8A7761] hover:text-[#7A1F24] cursor-pointer"
                    >
                      <X size={11} />
                    </button>
                  </span>
                ))}
              </div>
            ) : null}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-[#E5DAC4] bg-white px-5 py-3">
          <span className="text-[11px] text-[#6E5D4B]">
            {getFooterHint(isLongForm, resubmitStatus)}
          </span>
          <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="h-9 rounded-lg border border-[#D8C8AA] bg-white px-4 text-xs font-semibold text-[#5C4E3C] hover:bg-[#FAF5E6] disabled:opacity-50 cursor-pointer"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#7A1F24] px-4 text-xs font-bold text-white shadow-xs transition hover:bg-[#5E161A] disabled:opacity-50 cursor-pointer"
          >
            {saving ? (
              <Loader2 size={13} className="animate-spin" />
            ) : resubmitStatus ? (
              <Send size={13} />
            ) : (
              <Pencil size={13} />
            )}
            <span>{getSaveButtonLabel(saving, resubmitStatus)}</span>
          </button>
          </div>
        </div>
      </form>
    </div>
  );
}

/** Hộp thoại chỉnh sửa bài đăng Cộng đồng dành cho chủ bài viết. */
export function EditPostModal({ isOpen, ...rest }: EditPostModalProps) {
  if (!isOpen) return null;
  return <EditPostModalBody key={rest.post.id} {...rest} />;
}

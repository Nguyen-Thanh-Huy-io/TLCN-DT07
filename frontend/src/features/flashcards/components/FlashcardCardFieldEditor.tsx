'use client';

import React, { useRef, useState } from 'react';
import { Bold, CaseUpper, ImagePlus, Italic, List, Loader2 } from 'lucide-react';
import { appToast } from '@/components/common/AppToastHost';
import { extractErrorMessage, UploadApiService } from '@/services/api';
import { MAX_CARD_SIDE_LENGTH } from '../constants/flashcard.constants';
import {
  appendFlashcardImageMarkdown,
  applyFlashcardTextFormat,
  FlashcardFormatAction,
} from '../utils/flashcard-rich-text.util';

const ALLOWED_IMAGE_ACCEPT = 'image/png,image/jpeg,image/webp,image/gif';
const TOOLBAR_BUTTON_CLASS =
  'inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border border-transparent text-[#5A4632] transition hover:border-[#E2D5B8] hover:bg-[#FAF5E6] hover:text-[#7A1F24] disabled:cursor-not-allowed disabled:opacity-45';
const WARN_RATIO = 0.9;

/** Ô soạn nội dung 1 mặt thẻ Flashcard kèm mini toolbar (B / I / • / AA / Ảnh) và bộ đếm ký tự. */
export function FlashcardCardFieldEditor({
  label,
  value,
  onChange,
  placeholder,
  rows = 2,
  required = false,
  maxLength = MAX_CARD_SIDE_LENGTH,
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  rows?: number;
  required?: boolean;
  maxLength?: number;
}) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  const handleFormat = (action: FlashcardFormatAction) => {
    const el = textareaRef.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const { nextValue, nextStart, nextEnd } = applyFlashcardTextFormat(
      value,
      start,
      end,
      action,
      maxLength,
    );
    onChange(nextValue);
    if (el) {
      window.requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(nextStart, nextEnd);
      });
    }
  };

  const handleImageSelect = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || uploading) return;

    setUploading(true);
    try {
      const result = await UploadApiService.uploadImage(file);
      const imageUrl = result?.url?.trim();
      if (!imageUrl) {
        throw new Error('Không nhận được đường dẫn ảnh.');
      }
      const nextValue = appendFlashcardImageMarkdown(
        value,
        imageUrl,
        file.name.replace(/\.[^.]+$/, '') || 'Ảnh minh họa',
        maxLength,
      );
      if (nextValue === value) {
        appToast.error(`Nội dung thẻ đã gần đạt giới hạn ${maxLength} ký tự.`);
        return;
      }
      onChange(nextValue);
    } catch (err) {
      appToast.error(extractErrorMessage(err, 'Không tải được ảnh minh họa lên.'));
    } finally {
      setUploading(false);
    }
  };

  const isNearLimit = value.length >= Math.floor(maxLength * WARN_RATIO);

  return (
    <div className="space-y-1 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <span className="font-bold text-[var(--text-body,#2D1A10)]">{label}</span>
        <div className="flex items-center gap-0.5 rounded-lg border border-[#E2D5B8] bg-white px-1 py-0.5">
          <button
            type="button"
            title="In đậm (**text**)"
            aria-label="In đậm"
            onClick={() => handleFormat(FlashcardFormatAction.BOLD)}
            className={TOOLBAR_BUTTON_CLASS}
          >
            <Bold size={12} />
          </button>
          <button
            type="button"
            title="In nghiêng (*text*)"
            aria-label="In nghiêng"
            onClick={() => handleFormat(FlashcardFormatAction.ITALIC)}
            className={TOOLBAR_BUTTON_CLASS}
          >
            <Italic size={12} />
          </button>
          <button
            type="button"
            title="Danh sách gạch đầu dòng"
            aria-label="Gạch đầu dòng"
            onClick={() => handleFormat(FlashcardFormatAction.BULLET)}
            className={TOOLBAR_BUTTON_CLASS}
          >
            <List size={12} />
          </button>
          <button
            type="button"
            title="Chuyển IN HOA / chữ thường"
            aria-label="Đổi in hoa hoặc chữ thường"
            onClick={() => handleFormat(FlashcardFormatAction.UPPERCASE)}
            className={TOOLBAR_BUTTON_CLASS}
          >
            <CaseUpper size={13} />
          </button>
          <span className="mx-0.5 h-3.5 w-px bg-[#E2D5B8]" aria-hidden="true" />
          <button
            type="button"
            title="Chèn ảnh minh họa (lưu lên máy chủ)"
            aria-label="Chèn ảnh minh họa"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className={TOOLBAR_BUTTON_CLASS}
          >
            {uploading ? (
              <Loader2 size={12} className="animate-spin text-[#7A1F24]" />
            ) : (
              <ImagePlus size={12} />
            )}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept={ALLOWED_IMAGE_ACCEPT}
            onChange={(e) => void handleImageSelect(e)}
            className="hidden"
          />
        </div>
      </div>

      <textarea
        ref={textareaRef}
        rows={rows}
        required={required}
        maxLength={maxLength}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-lg border border-[var(--border,#E2D5B8)] bg-[var(--bg-page,#F5EEDC)]/40 p-2 text-xs leading-relaxed outline-none focus:border-[var(--gold,#B8893F)]"
      />

      <div className="flex justify-end">
        <span
          className={`font-mono text-[10px] ${
            isNearLimit ? 'font-bold text-rose-700' : 'text-[var(--text-muted,#7A6B57)]'
          }`}
        >
          {value.length} / {maxLength}
        </span>
      </div>
    </div>
  );
}

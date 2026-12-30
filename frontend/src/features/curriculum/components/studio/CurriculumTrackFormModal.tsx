'use client';

import React from 'react';
import { X } from 'lucide-react';
import {
  CANCEL_BTN_CLASS,
  FIELD_LABEL_CLASS,
  INPUT_MD_CLASS,
  MODAL_BACKDROP_CLASS,
  MODAL_CLOSE_BTN_CLASS,
  MODAL_FOOTER_CLASS,
  MODAL_HEADER_CLASS,
  SUBMIT_BTN_CLASS,
} from './StudioModalShared';

interface CurriculumTrackFormModalProps {
  isOpen: boolean;
  heading: string;
  title: string;
  onTitleChange: (value: string) => void;
  description: string;
  onDescriptionChange: (value: string) => void;
  onClose: () => void;
  onSubmit: () => void;
  submitLabel: string;
  loading: boolean;
}

/** Modal tạo / sửa Mạch tiến trình cốt lõi (CurriculumTrack). */
export function CurriculumTrackFormModal({
  isOpen,
  heading,
  title,
  onTitleChange,
  description,
  onDescriptionChange,
  onClose,
  onSubmit,
  submitLabel,
  loading,
}: CurriculumTrackFormModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className={MODAL_BACKDROP_CLASS}
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="flex w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={MODAL_HEADER_CLASS}>
          <h3 className="text-base font-bold text-slate-900">{heading}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className={MODAL_CLOSE_BTN_CLASS}
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-4 px-6 py-5">
          <div>
            <label className={FIELD_LABEL_CLASS}>Tên mạch tiến trình *</label>
            <input
              type="text"
              placeholder="Ví dụ: Tiến trình Lịch sử Việt Nam từ Dựng nước đến Đại Việt"
              value={title}
              onChange={(e) => onTitleChange(e.target.value)}
              className={INPUT_MD_CLASS}
            />
          </div>
          <div>
            <label className={FIELD_LABEL_CLASS}>Mô tả tổng quan về mạch</label>
            <textarea
              rows={4}
              placeholder="Tóm tắt mục tiêu và phạm vi kiến thức xuyên suốt các chặng trong mạch..."
              value={description}
              onChange={(e) => onDescriptionChange(e.target.value)}
              className="form-input !text-sm"
            />
          </div>
        </div>

        <div className={MODAL_FOOTER_CLASS}>
          <button
            type="button"
            onClick={onClose}
            className={CANCEL_BTN_CLASS}
            disabled={loading}
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={onSubmit}
            className={SUBMIT_BTN_CLASS}
            disabled={loading || !title.trim()}
          >
            {loading ? 'Đang lưu...' : submitLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

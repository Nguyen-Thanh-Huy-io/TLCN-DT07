'use client';

import React from 'react';
import { TipTapContent } from '../TipTapContent';

export interface CompactRichTextFieldProps {
  value: string;
  onChange: (html: string) => void;
  placeholder: string;
  minHeightClass?: string;
  className?: string;
  testId?: string;
}

/**
 * Ô nhập nội dung Rich Text gọn nhẹ tái sử dụng TipTapContent (remoteToolbarOnly):
 * hỗ trợ in đậm, nghiêng, danh sách, hyperlink (Ctrl+K / thanh nổi) và chú thích.
 */
export function CompactRichTextField({
  value,
  onChange,
  placeholder,
  minHeightClass = '!p-0 !bg-transparent !overflow-visible min-h-[56px]',
  className = '',
  testId,
}: CompactRichTextFieldProps) {
  return (
    <div
      data-testid={testId}
      className={`w-full rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs text-stone-800 transition-colors focus-within:border-indigo-500 ${className}`}
    >
      <TipTapContent
        value={value}
        onChange={onChange}
        compact={true}
        remoteToolbarOnly={true}
        minHeightClass={minHeightClass}
        placeholder={placeholder}
      />
    </div>
  );
}

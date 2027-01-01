'use client';

import React from 'react';
import { ArrowLeft, ExternalLink, Lock } from 'lucide-react';

export interface EditorAccessDeniedViewProps {
  entityLabel: string;
  backLabel: string;
  publicHref?: string | null;
  onBack: () => void;
}

export function EditorAccessDeniedView({
  entityLabel,
  backLabel,
  publicHref,
  onBack,
}: EditorAccessDeniedViewProps) {
  return (
    <div className="mx-auto flex min-h-[55vh] max-w-lg items-center justify-center px-4 py-12">
      <div
        role="alert"
        className="w-full rounded-2xl border border-amber-200 bg-white p-6 text-center shadow-sm"
      >
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-200 bg-amber-50 text-amber-700">
          <Lock size={22} aria-hidden="true" />
        </div>
        <h1 className="text-lg font-bold text-slate-900">
          Không có quyền mở trang biên tập
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          {entityLabel} này thuộc tác giả khác. Biên tập viên chỉ được mở trang
          chỉnh sửa cho nội dung do chính mình tạo.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <ArrowLeft size={15} aria-hidden="true" />
            <span>{backLabel}</span>
          </button>
          {publicHref && (
            <a
              href={publicHref}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#7A1F24] px-4 text-sm font-semibold text-white transition hover:bg-[#5E161A]"
            >
              <ExternalLink size={15} aria-hidden="true" />
              <span>Xem công khai</span>
            </a>
          )}
        </div>
      </div>
    </div>
  );
}

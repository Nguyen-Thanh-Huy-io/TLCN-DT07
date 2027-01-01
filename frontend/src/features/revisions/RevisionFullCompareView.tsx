'use client';

import React, { useMemo } from 'react';
import type {
  RevisionContentType,
  RevisionLabels,
} from '@/services/entities/content-revision.service';
import { resolveReviewPreviewModel } from './review-preview.registry';
import { ReviewPreviewStage } from './RevisionPreviewStages';

export interface RevisionFullCompareViewProps {
  contentType: RevisionContentType;
  currentPayload: Record<string, unknown>;
  proposedPayload: Record<string, unknown>;
  beforeLabel: string;
  afterLabel: string;
  labels?: RevisionLabels;
}

/**
 * Chế độ so sánh Toàn bộ: dựng lại đầy đủ 2 bản xem trước cạnh nhau (trước | sau).
 */
export function RevisionFullCompareView({
  contentType,
  currentPayload,
  proposedPayload,
  beforeLabel,
  afterLabel,
  labels = {},
}: RevisionFullCompareViewProps) {
  const beforeModel = useMemo(
    () => resolveReviewPreviewModel(contentType, currentPayload, labels),
    [contentType, currentPayload, labels],
  );
  const afterModel = useMemo(
    () => resolveReviewPreviewModel(contentType, proposedPayload, labels),
    [contentType, proposedPayload, labels],
  );

  return (
    <div
      data-testid="revision-full-compare-view"
      className="grid grid-cols-1 gap-4 xl:grid-cols-2"
    >
      <section className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-rose-200 bg-white shadow-2xs">
        <div className="border-b border-rose-200 bg-rose-50/80 px-3.5 py-2 text-xs font-bold uppercase tracking-wide text-rose-800">
          {beforeLabel}
        </div>
        <div className="min-w-0 flex-1 overflow-x-auto p-3 sm:p-4">
          <ReviewPreviewStage model={beforeModel} compact />
        </div>
      </section>

      <section className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-emerald-200 bg-white shadow-2xs">
        <div className="border-b border-emerald-200 bg-emerald-50/80 px-3.5 py-2 text-xs font-bold uppercase tracking-wide text-emerald-800">
          {afterLabel}
        </div>
        <div className="min-w-0 flex-1 overflow-x-auto p-3 sm:p-4">
          <ReviewPreviewStage model={afterModel} compact />
        </div>
      </section>
    </div>
  );
}

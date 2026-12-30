'use client';

import React from 'react';
import {
  ContentDocumentPreviewSlot,
  DocumentPreviewKind,
} from '@/components/common/CmsFeatureSlots';
import type { DiffRow } from './revision-block-diff.util';
import { DiffSideLabel, DiffTone } from './RevisionDiffPrimitives';

export interface RevisionBlockVisualCompareProps {
  before?: DiffRow;
  after?: DiffRow;
}

function SingleBlockPreviewPane({
  tone,
  block,
}: {
  tone: DiffTone;
  block?: DiffRow;
}) {
  const isOld = tone === DiffTone.OLD;
  const label = isOld ? DiffSideLabel.OLD : DiffSideLabel.NEW;
  const emptyText = isOld ? '(Không có ở bản cũ)' : '(Đã xóa ở bản mới)';

  return (
    <section
      className={`flex min-w-0 flex-col overflow-hidden rounded-lg border bg-white ${
        isOld ? 'border-rose-200' : 'border-emerald-200'
      }`}
    >
      <div
        className={`border-b px-3 py-1.5 text-[10px] font-bold uppercase tracking-wide ${
          isOld
            ? 'border-rose-200 bg-rose-50/90 text-rose-800'
            : 'border-emerald-200 bg-emerald-50/90 text-emerald-800'
        }`}
      >
        {label}
      </div>
      <div className="min-w-0 flex-1 overflow-auto p-2">
        {block ? (
          <ContentDocumentPreviewSlot
            kind={DocumentPreviewKind.ARTICLE}
            compact
            blockOnly
            record={{ title: '', contentBlocks: [block] }}
          />
        ) : (
          <p className="px-2 py-6 text-center text-xs italic text-slate-400">{emptyText}</p>
        )}
      </div>
    </section>
  );
}

/**
 * So sánh trực quan 1 khối nội dung bài học/bài viết cạnh nhau (A → B) thông qua DI slot,
 * tránh import vòng giữa features/revisions và features/lessons.
 */
export function RevisionBlockVisualCompare({
  before,
  after,
}: RevisionBlockVisualCompareProps) {
  return (
    <div
      data-testid="block-visual-compare"
      className="mt-2.5 grid grid-cols-1 items-stretch gap-2.5 lg:grid-cols-[1fr_auto_1fr]"
    >
      <SingleBlockPreviewPane tone={DiffTone.OLD} block={before} />
      <div className="hidden items-center justify-center self-center lg:flex" aria-hidden="true">
        <span className="grid size-6 place-items-center rounded-full border border-slate-200 bg-slate-50 text-xs font-bold text-slate-500">
          →
        </span>
      </div>
      <SingleBlockPreviewPane tone={DiffTone.NEW} block={after} />
    </div>
  );
}

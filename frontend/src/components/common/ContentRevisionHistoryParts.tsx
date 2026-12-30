'use client';

import React from 'react';
import Link from 'next/link';
import { Eye } from 'lucide-react';
import {
  PUBLIC_ROUTES,
  PublicRevisionAction,
  PublicRevisionContentKind,
  type PublicRevisionHistoryEntry,
  type PublicRevisionHistoryResponse,
} from '@/services/public/public-content.service';
import { getInitials } from '@/utils/common';

function formatHistoryDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function buildFallbackHistory(
  contentKind: PublicRevisionContentKind,
  slug: string,
  title: string,
  publishedAt?: string | null,
  updatedAt?: string | null,
): PublicRevisionHistoryResponse {
  const fallbackIso = publishedAt || updatedAt || new Date().toISOString();
  return {
    contentType: contentKind,
    slug,
    title,
    liveVersion: 1,
    publishedAt: fallbackIso,
    updatedAt: updatedAt || fallbackIso,
    entries: [
      {
        version: 1,
        action: PublicRevisionAction.INITIAL_PUBLISH,
        date: fallbackIso,
        changedFields: [],
        editor: null,
        isCurrent: true,
      },
    ],
  };
}

export function RevisionEntryRow({
  entry,
  onSelectVersion,
}: {
  entry: PublicRevisionHistoryEntry;
  onSelectVersion: (entry: PublicRevisionHistoryEntry) => void;
}) {
  const isInitial = entry.action === PublicRevisionAction.INITIAL_PUBLISH;
  const actionLabel = isInitial ? 'Xuất bản lần đầu' : 'Cập nhật nội dung';
  const editorName = entry.editor?.displayName || entry.editor?.username || null;

  return (
    <li className="relative flex gap-3.5 pb-4 last:pb-0">
      <span
        aria-hidden="true"
        className={`mt-1.5 size-2.5 shrink-0 rounded-full ring-4 ${
          entry.isCurrent
            ? 'bg-[#8C2D19] ring-[#8C2D19]/15'
            : 'bg-[#B99E76] ring-[#F5EEDC]'
        }`}
      />
      <div className="min-w-0 flex-1 rounded-xl border border-[#E7DAC1] bg-[#FAF6EC]/85 px-4 py-3.5 transition hover:border-[#CFAF82]">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
              entry.isCurrent
                ? 'bg-[#8C2D19] text-[#FFF8EE]'
                : 'border border-[#D8C5A5] bg-[#FFFDF8] text-[#5C4938]'
            }`}
          >
            v{entry.version}
            {entry.isCurrent ? ' · Hiện tại' : ''}
          </span>
          <span className="text-xs font-semibold text-[#2A1B14]">{actionLabel}</span>
          <span className="ml-auto text-[11px] text-[#7A6552] tabular-nums">
            {formatHistoryDateTime(entry.date)}
          </span>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-[#6E5A49]">
          <div className="flex items-center gap-2">
            <span>{isInitial ? 'Biên soạn:' : 'Cập nhật bởi:'}</span>
            {entry.editor?.username && editorName ? (
              <Link
                href={PUBLIC_ROUTES.COMMUNITY_MEMBER(entry.editor.username)}
                className="inline-flex items-center gap-1.5 font-semibold text-[#8C2D19] hover:underline"
              >
                {entry.editor.avatarUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={entry.editor.avatarUrl}
                    alt={editorName}
                    className="size-4 rounded-full object-cover"
                  />
                ) : (
                  <span className="grid size-4 place-items-center rounded-full bg-[#8C2D19] text-[8px] font-bold text-[#FFF8EE]">
                    {getInitials(editorName)}
                  </span>
                )}
                <span>{editorName}</span>
              </Link>
            ) : (
              <span className="font-semibold text-[#4A3828]">Ban biên tập HISGO</span>
            )}
          </div>

          <button
            type="button"
            onClick={() => onSelectVersion(entry)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#D8C5A5] bg-[#FFFDF8] px-3 py-1 text-[11px] font-semibold text-[#7A441F] transition hover:border-[#8C2D19] hover:bg-[#8C2D19] hover:text-[#FFF8EE]"
          >
            <Eye size={12} />
            <span>{isInitial ? 'Xem phiên bản' : 'Xem thay đổi'}</span>
          </button>
        </div>
      </div>
    </li>
  );
}

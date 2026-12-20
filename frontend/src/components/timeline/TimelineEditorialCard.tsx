'use client';

import React, { memo } from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowUpRight, ChevronRight, Landmark } from 'lucide-react';
import { RemoteImage } from '@/components/common/CommonUi';
import { PUBLIC_ROUTES } from '@/services/public/public-content.service';
import {
  resolvePreviewEventsForBranch,
  type EditorialMilestoneCardItem,
  type TimelineTreeNode,
} from './timeline-tree.strategy';

interface EditorialBranchCardProps {
  readonly node: TimelineTreeNode;
  readonly isActive: boolean;
  readonly onOpenBranch: (node: TimelineTreeNode) => void;
  readonly onFocusCard: () => void;
}

export const EditorialBranchCard = memo(function EditorialBranchCard({
  node,
  isActive,
  onOpenBranch,
  onFocusCard,
}: EditorialBranchCardProps) {
  const hasChildren = node.children.length > 0;
  const previews = resolvePreviewEventsForBranch(node, 2);

  return (
    <article
      data-testid={`editorial-branch-card-${node.id}`}
      onMouseEnter={onFocusCard}
      className={`group relative flex h-[440px] w-[296px] shrink-0 snap-center flex-col justify-between overflow-hidden rounded-[10px] border bg-[#FFFEFA] p-4 transition-all duration-300 sm:w-[324px] ${
        isActive
          ? 'border-[#7A1F24]/55 shadow-[0_14px_34px_rgba(88,44,24,0.14)] -translate-y-1'
          : 'border-[#DFD3BC] shadow-[0_6px_20px_rgba(88,44,24,0.07)] hover:border-[#B6986C] hover:-translate-y-0.5'
      }`}
    >
      {/* Dải nhấn nâu đỏ mảnh trên mép thẻ đang tiêu điểm */}
      <span
        aria-hidden="true"
        className={`absolute inset-x-0 top-0 h-[2.5px] transition-opacity duration-300 ${
          isActive ? 'bg-[#7A1F24] opacity-100' : 'bg-[#B89352] opacity-0 group-hover:opacity-60'
        }`}
      />

      <div className="min-h-0 flex-1 overflow-hidden">
        {/* Khung ảnh tư liệu viền mảnh đôi kiểu bảo tàng */}
        <button
          type="button"
          onClick={() => onOpenBranch(node)}
          className="block w-full cursor-pointer text-left"
        >
          <div className="relative h-[162px] w-full overflow-hidden rounded-[4px] border border-[#3E2C20]/65 bg-[#F4ECDC] p-[4px]">
            <div className="relative h-full w-full overflow-hidden border border-[#3E2C20]/25 bg-[#EFE4CE]">
              {node.coverImageUrl ? (
                <RemoteImage
                  src={node.coverImageUrl}
                  alt={node.title}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-[#8D7356]">
                  <Landmark size={24} strokeWidth={1.5} />
                  <span className="font-[family-name:var(--font-heading)] text-xs font-semibold">
                    {node.periodLabel || 'Tư liệu lịch sử'}
                  </span>
                </div>
              )}
            </div>
          </div>
        </button>

        {/* Nhãn niên đại & Tiêu đề tạp chí */}
        <div className="mt-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="truncate font-mono text-[10.5px] font-bold tracking-[0.1em] text-[#7A1F24] uppercase">
              {String(node.chronologicalIndex).padStart(2, '0')}
              {node.periodLabel ? ` · ${node.periodLabel}` : ''}
            </span>
            <span className="shrink-0 text-[10.5px] font-medium text-[#7C6954]">
              {node.totalArticleCount.toLocaleString('vi-VN')} tư liệu
            </span>
          </div>

          <button
            type="button"
            onClick={() => onOpenBranch(node)}
            className="mt-1 block w-full cursor-pointer text-left"
          >
            <h3 className="line-clamp-2 font-[family-name:var(--font-heading)] text-[17px] leading-[1.3] font-extrabold tracking-tight text-[#1E140D] transition-colors group-hover:text-[#7A1F24]">
              {node.title}
            </h3>
          </button>

          {node.summary && (
            <p className="mt-1.5 line-clamp-2 text-[12.5px] leading-[1.55] text-[#524030]">
              {node.summary}
            </p>
          )}
        </div>

        {/* 2 mốc đinh tiêu biểu */}
        {previews.length > 0 && (
          <ul className="mt-3 space-y-1.5 border-t border-[#ECE2CE] pt-2.5">
            {previews.map((ev) => (
              <li
                key={ev.id}
                className="flex items-baseline gap-2 text-[11.5px] leading-snug text-[#463628]"
              >
                <span className="shrink-0 font-mono text-[10.5px] font-bold text-[#7A1F24]">
                  {ev.dateLabel}
                </span>
                <span className="truncate">{ev.title}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Chân thẻ tối giản */}
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#ECE2CE] pt-2.5">
        <button
          type="button"
          onClick={() => onOpenBranch(node)}
          className="inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-[#7A1F24] transition hover:text-[#581418]"
        >
          <span>
            {hasChildren
              ? `Mở ${node.children.length} nhánh con`
              : `Khám phá ${node.totalArticleCount.toLocaleString('vi-VN')} tư liệu`}
          </span>
          <ChevronRight size={14} />
        </button>

        {node.slug && (
          <Link
            href={PUBLIC_ROUTES.TIMELINE(node.slug)}
            className="inline-flex items-center gap-0.5 text-[11.5px] font-semibold text-[#6F5C47] transition hover:text-[#7A1F24]"
            title="Mở trang chuyên sâu giai đoạn này"
          >
            <span>Trang giai đoạn</span>
            <ArrowUpRight size={13} />
          </Link>
        )}
      </div>
    </article>
  );
});

interface EditorialMilestoneCardProps {
  readonly item: EditorialMilestoneCardItem;
  readonly isActive: boolean;
  readonly onOpenDetail: (item: EditorialMilestoneCardItem) => void;
  readonly onFocusCard: () => void;
}

export const EditorialMilestoneCard = memo(function EditorialMilestoneCard({
  item,
  isActive,
  onOpenDetail,
  onFocusCard,
}: EditorialMilestoneCardProps) {
  const { event } = item;

  return (
    <article
      data-testid={`editorial-milestone-card-${item.id}`}
      onMouseEnter={onFocusCard}
      className={`group relative flex h-[440px] w-[296px] shrink-0 snap-center flex-col justify-between overflow-hidden rounded-[10px] border bg-[#FFFEFA] p-4 transition-all duration-300 sm:w-[324px] ${
        isActive
          ? 'border-[#7A1F24]/55 shadow-[0_14px_34px_rgba(88,44,24,0.14)] -translate-y-1'
          : 'border-[#DFD3BC] shadow-[0_6px_20px_rgba(88,44,24,0.07)] hover:border-[#B6986C] hover:-translate-y-0.5'
      }`}
    >
      <span
        aria-hidden="true"
        className={`absolute inset-x-0 top-0 h-[2.5px] transition-opacity duration-300 ${
          isActive ? 'bg-[#7A1F24] opacity-100' : 'bg-[#B89352] opacity-0 group-hover:opacity-60'
        }`}
      />

      <div className="min-h-0 flex-1 overflow-hidden">
        <button
          type="button"
          onClick={() => onOpenDetail(item)}
          className="block w-full cursor-pointer text-left"
        >
          <div className="relative h-[176px] w-full overflow-hidden rounded-[4px] border border-[#3E2C20]/65 bg-[#F4ECDC] p-[4px]">
            <div className="relative h-full w-full overflow-hidden border border-[#3E2C20]/25 bg-[#EFE4CE]">
              {event.imageUrl ? (
                <RemoteImage
                  src={event.imageUrl}
                  alt={event.title}
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-[#8D7356]">
                  <Landmark size={24} strokeWidth={1.5} />
                  <span className="font-mono text-xs font-bold">{event.dateLabel}</span>
                </div>
              )}
            </div>
          </div>
        </button>

        <div className="mt-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] font-bold tracking-[0.08em] text-[#7A1F24] uppercase">
              {event.dateLabel}
            </span>
            {event.category && (
              <span className="truncate rounded-sm border border-[#E5D8BF] bg-[#FAF4E8] px-1.5 py-0.5 text-[10px] font-semibold text-[#5E4A36]">
                {event.category}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => onOpenDetail(item)}
            className="mt-1.5 block w-full cursor-pointer text-left"
          >
            <h3 className="line-clamp-2 font-[family-name:var(--font-heading)] text-[16.5px] leading-[1.32] font-extrabold tracking-tight text-[#1E140D] transition-colors group-hover:text-[#7A1F24]">
              {event.title}
            </h3>
          </button>

          <p className="mt-2 line-clamp-4 text-[12.5px] leading-[1.6] text-[#4C3B2B]">
            {event.summary}
          </p>
        </div>
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#ECE2CE] pt-2.5">
        <button
          type="button"
          onClick={() => onOpenDetail(item)}
          className="inline-flex cursor-pointer items-center gap-1 text-xs font-bold text-[#7A1F24] transition hover:text-[#581418]"
        >
          <span>Đọc chi tiết</span>
          <ArrowRight size={13} />
        </button>
        {event.slug && (
          <Link
            href={PUBLIC_ROUTES.ARTICLE(event.slug)}
            className="inline-flex items-center gap-0.5 text-[11.5px] font-semibold text-[#6F5C47] transition hover:text-[#7A1F24]"
          >
            <span>Bài viết</span>
            <ArrowUpRight size={13} />
          </Link>
        )}
      </div>
    </article>
  );
});

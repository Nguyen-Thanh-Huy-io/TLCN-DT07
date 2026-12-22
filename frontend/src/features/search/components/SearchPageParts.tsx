'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  FileText,
  GitCommitVertical,
  GraduationCap,
  HelpCircle,
  Search,
  Tag,
} from 'lucide-react';
import { LEARNING_ROUTES } from '@/constants/routes';
import { PUBLIC_ROUTES } from '@/services/public/public-content.service';
import { SearchResultFilter } from '@/constants/enums';
import {
  POPULAR_SEARCH_QUERIES,
  SEARCH_FILTER_META,
  type UnifiedSearchKind,
  type UnifiedSearchResult,
} from '../search-page.helpers';

function renderResultIcon(kind: UnifiedSearchKind, size = 18): React.ReactNode {
  switch (kind) {
    case SearchResultFilter.LESSON:
      return <GraduationCap size={size} />;
    case SearchResultFilter.TIMELINE:
      return <GitCommitVertical size={size} />;
    case SearchResultFilter.QUIZ:
      return <HelpCircle size={size} />;
    case SearchResultFilter.ARTICLE:
    default:
      return <FileText size={size} />;
  }
}

export function TopResultCard({ item }: { item: UnifiedSearchResult }) {
  const meta = SEARCH_FILTER_META[item.kind];
  const tags = item.tags ?? [];

  return (
    <article className="rounded-2xl border border-[#DFD1B4] bg-[#FFFDF8] p-5 sm:p-6 shadow-[0_6px_24px_rgba(91,56,22,0.06)]">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 rounded-full bg-[#7A1F24] px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#FFF6E3]">
          Kết quả nổi bật
        </span>
        <span
          className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
        >
          {meta.label}
        </span>
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-5">
        <Link
          href={item.href}
          className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-xl border border-[#E5D8BE] bg-[#F5EFE2] text-[#7A1F24]"
        >
          {item.thumbnailUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.thumbnailUrl}
              alt={item.title}
              className="size-full object-cover"
            />
          ) : (
            renderResultIcon(item.kind, 30)
          )}
        </Link>

        <div className="min-w-0 flex-1">
          <Link
            href={item.href}
            className="font-[family-name:var(--font-heading)] text-xl sm:text-2xl font-bold leading-snug text-[#2A1B14] transition-colors hover:text-[#7A1F24]"
          >
            {item.title}
          </Link>
          <p className="mt-1 text-xs font-medium text-[#8A5A19]">{item.descriptor}</p>
          {item.summary && (
            <p className="mt-2.5 line-clamp-3 text-sm leading-relaxed text-[#4E4239]">
              {item.summary}
            </p>
          )}

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Link
              href={item.href}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#7A1F24] px-4 py-1.5 text-xs font-bold text-[#FFF6E3] transition hover:bg-[#61181C]"
            >
              <span>Đọc toàn văn</span>
              <ArrowRight size={13} />
            </Link>

            {tags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {tags.map((tag) => (
                  <Link
                    key={tag.id}
                    href={`${PUBLIC_ROUTES.ARTICLES}?tag=${encodeURIComponent(tag.name)}`}
                    className="inline-flex items-center gap-1 rounded-full border border-[#E2D5B8] bg-[#FAF5E9] px-2.5 py-1 text-[11px] font-semibold text-[#6F4E24] transition hover:border-[#7A1F24] hover:text-[#7A1F24]"
                  >
                    <Tag size={10} />
                    <span>{tag.name}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

export function SearchResultRow({ item }: { item: UnifiedSearchResult }) {
  const meta = SEARCH_FILTER_META[item.kind];

  return (
    <article className="group flex items-start justify-between gap-4 border-b border-[#E8DEC8] py-5 last:border-b-0">
      <div className="min-w-0 flex-1">
        <div className="mb-1.5 flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
          >
            {renderResultIcon(item.kind, 12)}
            <span>{meta.label}</span>
          </span>
          {item.dateLabel && (
            <span className="text-xs font-semibold text-[#8A5A19]">{item.dateLabel}</span>
          )}
        </div>

        <Link
          href={item.href}
          className="font-[family-name:var(--font-heading)] text-lg font-bold leading-snug text-[#2A1B14] transition-colors group-hover:text-[#7A1F24]"
        >
          {item.title}
        </Link>

        {item.summary ? (
          <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-[#574B42]">
            {item.summary}
          </p>
        ) : (
          <p className="mt-1 text-xs text-[#7D6E62]">{item.descriptor}</p>
        )}

        {item.tags && item.tags.length > 0 && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {item.tags.slice(0, 3).map((tag) => (
              <Link
                key={tag.id}
                href={`${PUBLIC_ROUTES.ARTICLES}?tag=${encodeURIComponent(tag.name)}`}
                className="text-[11px] font-medium text-[#7A6648] transition hover:text-[#7A1F24] hover:underline"
              >
                #{tag.name}
              </Link>
            ))}
          </div>
        )}
      </div>

      {item.thumbnailUrl && (
        <Link
          href={item.href}
          className="hidden size-20 shrink-0 overflow-hidden rounded-xl border border-[#E5D8BE] bg-[#F5EFE2] sm:block"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={item.thumbnailUrl}
            alt={item.title}
            className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        </Link>
      )}
    </article>
  );
}

const EXPLORE_SHORTCUTS = [
  {
    href: PUBLIC_ROUTES.ARTICLES,
    title: 'Kho bài viết lịch sử',
    desc: 'Tra cứu hơn 6.200 bài viết theo chuyên mục & thẻ.',
    icon: BookOpen,
  },
  {
    href: PUBLIC_ROUTES.TIMELINES,
    title: 'Dòng thời gian',
    desc: 'Xem tiến trình lịch sử Việt Nam & Thế giới theo niên đại.',
    icon: GitCommitVertical,
  },
  {
    href: LEARNING_ROUTES.CURRICULUM,
    title: 'Chương trình học',
    desc: 'Học bài bản theo lộ trình, chương và bài kiểm tra.',
    icon: GraduationCap,
  },
  {
    href: LEARNING_ROUTES.PRACTICE,
    title: 'Phòng luyện tập',
    desc: 'Làm đề trắc nghiệm, flashcard SM-2 và sơ đồ tư duy.',
    icon: HelpCircle,
  },
] as const;

export function EmptySearchShowcase({
  onSelectQuery,
}: {
  onSelectQuery: (q: string) => void;
}) {
  return (
    <div className="space-y-8 py-6">
      <div className="rounded-2xl border border-[#E5D8BE] bg-[#FFFDF8] p-6">
        <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#8A5A19]">
          <Search size={14} />
          <span>Từ khóa lịch sử phổ biến</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {POPULAR_SEARCH_QUERIES.map((keyword) => (
            <button
              key={keyword}
              type="button"
              onClick={() => onSelectQuery(keyword)}
              className="rounded-full border border-[#DFD1B4] bg-[#FAF5E9] px-3.5 py-1.5 text-sm font-medium text-[#3D2E25] transition hover:border-[#7A1F24] hover:bg-[#7A1F24] hover:text-[#FFF6E3] cursor-pointer"
            >
              {keyword}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {EXPLORE_SHORTCUTS.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.href}
              href={card.href}
              className="group rounded-2xl border border-[#E5D8BE] bg-[#FFFDF8] p-5 transition hover:border-[#7A1F24] hover:shadow-md"
            >
              <span className="grid size-10 place-items-center rounded-xl bg-[#FAF2E2] text-[#7A1F24] transition group-hover:bg-[#7A1F24] group-hover:text-[#FFF6E3]">
                <Icon size={18} />
              </span>
              <h3 className="mt-3 font-[family-name:var(--font-heading)] text-base font-bold text-[#2A1B14]">
                {card.title}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#6B5A4D]">{card.desc}</p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

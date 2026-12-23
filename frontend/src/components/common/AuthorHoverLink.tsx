'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { UserRole } from '@/constants/enums';
import { PUBLIC_ROUTES, type PublicAuthorInfo } from '@/services/public/public-content.service';
import { getInitials } from '@/utils/common';

export const AUTHOR_ROLE_LABELS: Record<string, string> = {
  [UserRole.MODERATOR]: 'Biên tập viên HISGO',
  [UserRole.ADMIN]: 'Ban biên tập HISGO',
  [UserRole.SUPERADMIN]: 'Quản trị HISGO',
  [UserRole.USER]: 'Thành viên cộng đồng',
};

const DEFAULT_AUTHOR_BIO =
  'Thành viên đóng góp tư liệu và chuyên khảo lịch sử trên HISGO.';

const HOVER_CLOSE_DELAY_MS = 140;

export interface AuthorHoverLinkProps {
  author: PublicAuthorInfo | null | undefined;
  fallbackLabel?: string;
  linkClassName?: string;
  fallbackClassName?: string;
}

/**
 * Tên tác giả có Hover Card xem nhanh (Avatar, Tên, Vai trò, Bio & link hồ sơ công khai).
 * Dùng chung cho Bài viết, Bài học và Blog.
 */
export function AuthorHoverLink({
  author,
  fallbackLabel = 'Ban biên tập HISGO',
  linkClassName = 'font-semibold text-[#8C2D19] underline-offset-2 transition hover:underline',
  fallbackClassName = 'font-semibold text-[#4A3828]',
}: AuthorHoverLinkProps) {
  const [open, setOpen] = useState(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const handleOpen = useCallback(() => {
    clearCloseTimer();
    setOpen(true);
  }, [clearCloseTimer]);

  const handleScheduleClose = useCallback(() => {
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      setOpen(false);
    }, HOVER_CLOSE_DELAY_MS);
  }, [clearCloseTimer]);

  useEffect(() => {
    return () => {
      clearCloseTimer();
    };
  }, [clearCloseTimer]);

  if (!author?.username) {
    return <span className={fallbackClassName}>{fallbackLabel}</span>;
  }

  const displayName = author.displayName?.trim() || author.username;
  const roleLabel =
    (author.role && AUTHOR_ROLE_LABELS[author.role]) ||
    AUTHOR_ROLE_LABELS[UserRole.USER];
  const bioText = author.bio?.trim() || DEFAULT_AUTHOR_BIO;
  const profileHref = PUBLIC_ROUTES.COMMUNITY_MEMBER(author.username);

  return (
    <span
      className="relative inline-flex items-center"
      onMouseEnter={handleOpen}
      onMouseLeave={handleScheduleClose}
      onFocus={handleOpen}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          handleScheduleClose();
        }
      }}
    >
      <Link
        href={profileHref}
        className={linkClassName}
        aria-describedby={open ? `author-card-${author.username}` : undefined}
      >
        {displayName}
      </Link>

      {open && (
        <span
          id={`author-card-${author.username}`}
          role="tooltip"
          onMouseEnter={handleOpen}
          onMouseLeave={handleScheduleClose}
          className="absolute left-0 top-full z-50 mt-2 w-72 max-w-[calc(100vw-2rem)] rounded-2xl border border-[#DFC9A4] bg-[#FFFDF8] p-4 text-left text-[#2A1B14] shadow-[0_14px_38px_rgba(45,26,16,0.16)]"
        >
          <span className="flex items-start gap-3">
            {author.avatarUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={author.avatarUrl}
                alt={displayName}
                className="size-11 shrink-0 rounded-full border border-[#D8C19A] object-cover"
              />
            ) : (
              <span className="grid size-11 shrink-0 place-items-center rounded-full border border-[#D4AE67] bg-gradient-to-br from-[#8C2D19] to-[#5E1D10] text-xs font-bold text-[#FFF6E3]">
                {getInitials(displayName)}
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className="block truncate font-[family-name:var(--font-heading)] text-base font-bold leading-snug text-[#2A1B14]">
                {displayName}
              </span>
              <span className="block truncate text-[11px] font-medium text-[#7D6652]">
                @{author.username} · {roleLabel}
              </span>
            </span>
          </span>

          <span className="mt-2.5 line-clamp-3 block text-xs leading-relaxed text-[#4F3E30]">
            {bioText}
          </span>

          <Link
            href={profileHref}
            className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#8C2D19] transition hover:underline"
          >
            <span>Xem hồ sơ &amp; bài đã đăng</span>
            <ArrowRight size={13} />
          </Link>
        </span>
      )}
    </span>
  );
}

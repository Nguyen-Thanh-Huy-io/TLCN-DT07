'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, UserPlus, Users } from 'lucide-react';
import { COMMUNITY_ROUTES } from '@/constants/routes';
import { CommunityApi, type CommunityMemberSummary } from '../api';
import { getInitials } from '../community-content.util';

const MEMBER_SEARCH_DEBOUNCE_MS = 280;
const MEMBER_SEARCH_PREVIEW_LIMIT = 4;

interface MemberSearchState {
  query: string;
  members: CommunityMemberSummary[];
  total: number;
}

const EMPTY_SEARCH_STATE: MemberSearchState = {
  query: '',
  members: [],
  total: 0,
};

export function useCommunityMemberSearch(
  searchQuery: string,
  viewerId?: string,
) {
  const trimmed = searchQuery.trim();
  const [result, setResult] = useState<MemberSearchState>(EMPTY_SEARCH_STATE);

  useEffect(() => {
    if (!trimmed) return;

    let active = true;
    const timer = window.setTimeout(() => {
      void CommunityApi.listMembers({
        search: trimmed,
        limit: MEMBER_SEARCH_PREVIEW_LIMIT,
      })
        .then((res) => {
          if (!active) return;
          setResult({ query: trimmed, members: res.items, total: res.total });
        })
        .catch(() => {
          if (!active) return;
          setResult({ query: trimmed, members: [], total: 0 });
        });
    }, MEMBER_SEARCH_DEBOUNCE_MS);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [trimmed, viewerId]);

  if (!trimmed) {
    return {
      matchedMembers: [] as CommunityMemberSummary[],
      totalMatchedMembers: 0,
      isSearchingMembers: false,
    };
  }

  const isCurrent = result.query === trimmed;
  return {
    matchedMembers: isCurrent ? result.members : [],
    totalMatchedMembers: isCurrent ? result.total : 0,
    isSearchingMembers: !isCurrent,
  };
}

interface CommunityMatchedMembersSectionProps {
  searchQuery: string;
  members: CommunityMemberSummary[];
  totalMembers: number;
  isLoading: boolean;
  isAuthorFollowed: (member: CommunityMemberSummary) => boolean;
  onToggleFollowMember: (member: CommunityMemberSummary) => void;
}

export function CommunityMatchedMembersSection({
  searchQuery,
  members,
  totalMembers,
  isLoading,
  isAuthorFollowed,
  onToggleFollowMember,
}: CommunityMatchedMembersSectionProps) {
  const trimmed = searchQuery.trim();
  if (!trimmed || (!isLoading && members.length === 0)) {
    return null;
  }

  return (
    <section
      aria-label="Thành viên phù hợp với từ khóa tìm kiếm"
      className="rounded-[12px] border border-[#E3D6BE] bg-[#FAF5E6] p-4 sm:p-5"
    >
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[#14233F]">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#EFE4CC] text-[#7A1F24]">
            <Users size={15} />
          </span>
          <h2 className="text-[14px] font-bold">
            Thành viên phù hợp
            {!isLoading ? (
              <span className="ml-1.5 font-normal text-[#7A6B57]">
                ({totalMembers})
              </span>
            ) : null}
          </h2>
        </div>
        <Link
          href={COMMUNITY_ROUTES.MEMBERS}
          className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#7A1F24] hover:underline"
        >
          <span>Xem tất cả thành viên</span>
          <ArrowRight size={13} />
        </Link>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="flex items-center gap-3 rounded-[10px] border border-[#E6DAC2] bg-[#FDF9F0] p-3 animate-pulse"
            >
              <div className="h-10 w-10 shrink-0 rounded-full bg-[#EFE4CC]" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="h-3.5 w-28 rounded bg-[#EFE4CC]" />
                <div className="h-3 w-20 rounded bg-[#F3EAD7]" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {members.map((member) => {
            const followed = isAuthorFollowed(member);
            const profileHref = `${COMMUNITY_ROUTES.MEMBERS}/${encodeURIComponent(member.username)}`;
            return (
              <div
                key={member.id}
                className="flex items-center justify-between gap-3 rounded-[10px] border border-[#E6DAC2] bg-[#FDF9F0] p-3 transition-colors hover:border-[#D4C3A1]"
              >
                <Link
                  href={profileHref}
                  className="flex min-w-0 flex-1 items-center gap-3"
                >
                  {member.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={member.avatarUrl}
                      alt={member.displayName}
                      className="h-10 w-10 shrink-0 rounded-full border border-[#DFD1B8] object-cover"
                    />
                  ) : (
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EFE4CC] text-[12px] font-bold text-[#7A1F24]">
                      {getInitials(member.displayName)}
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="truncate text-[13.5px] font-bold text-[#14233F] hover:text-[#7A1F24]">
                      {member.displayName}
                    </p>
                    <p className="truncate text-[11.5px] text-[#7A6B57]">
                      @{member.username} · {member.postCount} bài ·{' '}
                      {member.followerCount} theo dõi
                    </p>
                  </div>
                </Link>

                {!member.isMe ? (
                  <button
                    type="button"
                    onClick={() => onToggleFollowMember(member)}
                    className={`inline-flex shrink-0 items-center gap-1 rounded-[8px] border px-2.5 py-1.5 text-[11.5px] font-semibold transition cursor-pointer ${
                      followed
                        ? 'border-[#DFD1B8] bg-[#F5ECD9] text-[#5B4F3F] hover:bg-[#EFE4CC]'
                        : 'border-[#7A1F24] bg-[#7A1F24] text-[#FAF5E6] hover:bg-[#61181C]'
                    }`}
                  >
                    {followed ? <Check size={12} /> : <UserPlus size={12} />}
                    <span>{followed ? 'Đang theo dõi' : 'Theo dõi'}</span>
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

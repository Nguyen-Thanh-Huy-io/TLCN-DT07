'use client';

import React, { useMemo, useState } from 'react';
import { Layers, Search } from 'lucide-react';
import { UserRole } from '@/constants/enums';
import type { AuthorDirectorySummary } from '@/services/entities/dashboard.service';
import {
  ALL_AUTHORS_FILTER,
  AUTHOR_DIRECTORY_LABELS,
  INITIAL_VISIBLE_STAFF,
  formatAuthorDisplayName,
  getAuthorInitials,
} from './author-directory.constants';

export interface AuthorDirectorySidebarProps {
  readonly authors: readonly AuthorDirectorySummary[];
  readonly selectedAuthorId: string | null;
  readonly currentUserId?: string | null;
  readonly loading: boolean;
  readonly onSelectAuthor: (authorId: string) => void;
}

interface AuthorGroupSectionProps {
  readonly title: string;
  readonly authors: readonly AuthorDirectorySummary[];
  readonly selectedAuthorId: string | null;
  readonly currentUserId?: string | null;
  readonly isSearching: boolean;
  readonly onSelectAuthor: (authorId: string) => void;
}

function AuthorGroupSection({
  title,
  authors,
  selectedAuthorId,
  currentUserId,
  isSearching,
  onSelectAuthor,
}: AuthorGroupSectionProps) {
  const [expanded, setExpanded] = useState(false);
  const hasMore = !isSearching && authors.length > INITIAL_VISIBLE_STAFF;
  const visibleAuthors =
    hasMore && !expanded ? authors.slice(0, INITIAL_VISIBLE_STAFF) : authors;
  const hiddenCount = authors.length - INITIAL_VISIBLE_STAFF;

  return (
    <div className="space-y-1.5">
      <div className="px-2.5">
        <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
          {title}
        </h3>
      </div>

      {authors.length === 0 ? (
        <p className="px-2.5 py-2 text-xs text-slate-400">
          {AUTHOR_DIRECTORY_LABELS.EMPTY_GROUP}
        </p>
      ) : (
        <>
          <ul className="space-y-1">
            {visibleAuthors.map((author) => {
            const isSelected = selectedAuthorId === author.id;
            const isSelf = Boolean(currentUserId && author.id === currentUserId);
            const displayName = formatAuthorDisplayName(author);

            return (
              <li key={author.id}>
                <button
                  type="button"
                  onClick={() => onSelectAuthor(author.id)}
                  aria-current={isSelected ? 'true' : undefined}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition cursor-pointer ${
                    isSelected
                      ? 'bg-red-50 text-red-900 ring-1 ring-red-200'
                      : 'text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                      isSelected
                        ? 'bg-red-800 text-white'
                        : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {getAuthorInitials(displayName)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate text-sm font-medium">
                        {displayName}
                      </span>
                      {isSelf && (
                        <span className="shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                          {AUTHOR_DIRECTORY_LABELS.SELF_BADGE}
                        </span>
                      )}
                    </span>
                    <span className="block truncate text-[11px] text-slate-400">
                      @{author.username}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
          </ul>
          {hasMore && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="w-full rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-red-800 transition hover:bg-red-50 cursor-pointer"
            >
              {expanded
                ? AUTHOR_DIRECTORY_LABELS.COLLAPSE_STAFF
                : `${AUTHOR_DIRECTORY_LABELS.SHOW_MORE_STAFF} (+${hiddenCount})`}
            </button>
          )}
        </>
      )}
    </div>
  );
}

export function AuthorDirectorySidebar({
  authors,
  selectedAuthorId,
  currentUserId,
  loading,
  onSelectAuthor,
}: AuthorDirectorySidebarProps) {
  const [staffQuery, setStaffQuery] = useState('');

  const { admins, editors, hasMatches } = useMemo(() => {
    const normalized = staffQuery.trim().toLowerCase();
    const adminList: AuthorDirectorySummary[] = [];
    const editorList: AuthorDirectorySummary[] = [];
    for (const author of authors) {
      if (normalized) {
        const displayName = formatAuthorDisplayName(author).toLowerCase();
        const username = author.username.toLowerCase();
        if (!displayName.includes(normalized) && !username.includes(normalized)) {
          continue;
        }
      }
      if (author.role === UserRole.ADMIN) {
        adminList.push(author);
      } else if (author.role === UserRole.MODERATOR) {
        editorList.push(author);
      }
    }
    return {
      admins: adminList,
      editors: editorList,
      hasMatches: adminList.length > 0 || editorList.length > 0,
    };
  }, [authors, staffQuery]);

  const isAllSelected = selectedAuthorId === ALL_AUTHORS_FILTER;
  const isSearching = Boolean(staffQuery.trim());

  return (
    <aside
      aria-label="Danh sách tác giả"
      className="flex max-h-[calc(100vh-140px)] flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-2xs lg:sticky lg:top-4"
    >
      <div className="shrink-0 border-b border-slate-100 pb-3">
        <button
          type="button"
          onClick={() => onSelectAuthor(ALL_AUTHORS_FILTER)}
          aria-current={isAllSelected ? 'true' : undefined}
          className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-left transition cursor-pointer ${
            isAllSelected
              ? 'bg-red-50 text-red-900 ring-1 ring-red-200'
              : 'text-slate-700 hover:bg-slate-50'
          }`}
        >
          <span
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
              isAllSelected
                ? 'bg-red-800 text-white'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            <Layers size={15} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">
              {AUTHOR_DIRECTORY_LABELS.ALL_AUTHORS_OPTION}
            </span>
          </span>
        </button>
      </div>

      <div className="relative shrink-0">
        <Search
          size={14}
          className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
        />
        <input
          type="search"
          value={staffQuery}
          onChange={(event) => setStaffQuery(event.target.value)}
          placeholder={AUTHOR_DIRECTORY_LABELS.STAFF_SEARCH_PLACEHOLDER}
          aria-label={AUTHOR_DIRECTORY_LABELS.STAFF_SEARCH_PLACEHOLDER}
          className="h-8 w-full rounded-xl border border-slate-200 bg-slate-50 pl-8 pr-2.5 text-xs text-slate-800 outline-none transition focus:border-red-400 focus:bg-white focus:ring-2 focus:ring-red-100"
        />
      </div>

      {loading && authors.length === 0 ? (
        <div className="space-y-2 px-1 py-2">
          <div className="h-9 rounded-xl bg-slate-100 animate-pulse" />
          <div className="h-9 rounded-xl bg-slate-100 animate-pulse" />
          <div className="h-9 rounded-xl bg-slate-100 animate-pulse" />
        </div>
      ) : isSearching && !hasMatches ? (
        <p className="px-2.5 py-4 text-center text-xs text-slate-500">
          {AUTHOR_DIRECTORY_LABELS.NO_STAFF_MATCH}
        </p>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto pr-0.5 space-y-4">
          <AuthorGroupSection
            title={AUTHOR_DIRECTORY_LABELS.ADMIN_GROUP}
            authors={admins}
            selectedAuthorId={selectedAuthorId}
            currentUserId={currentUserId}
            isSearching={isSearching}
            onSelectAuthor={onSelectAuthor}
          />
          <div className="border-t border-slate-100" />
          <AuthorGroupSection
            title={AUTHOR_DIRECTORY_LABELS.EDITOR_GROUP}
            authors={editors}
            selectedAuthorId={selectedAuthorId}
            currentUserId={currentUserId}
            isSearching={isSearching}
            onSelectAuthor={onSelectAuthor}
          />
        </div>
      )}
    </aside>
  );
}

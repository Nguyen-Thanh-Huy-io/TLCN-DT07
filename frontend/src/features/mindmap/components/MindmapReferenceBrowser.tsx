'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import {
  Bookmark,
  ChevronDown,
  ChevronRight,
  FileText,
  GraduationCap,
  Loader2,
  Search,
  X,
} from 'lucide-react';
import {
  SearchableOptionPopover,
  type SearchableOptionItem,
} from '@/components/common/SearchableOptionPopover';
import type { LibraryLesson, PathProgressionData } from '@/services/entities/learner.service';
import type { PublicArticleSummary } from '@/services/public/public-content.service';
import {
  isMaterialSaved,
  type SavedMaterialSnapshot,
} from '@/features/saved-materials/services/saved-material.service';
import {
  ReaderSourceKind,
  toSavedMaterialKind,
  type ReadableMaterialKind,
} from '../constants/mindmap.constants';
import type { MindmapArticleRef, MindmapFilterOption } from '../services/mindmap.service';

export interface EnrolledLessonEntry {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly chapterTitle: string;
  readonly state: string;
  readonly estimatedReadMinutes: number | null;
  readonly description: string | null;
  readonly topic: { id: string; name: string; slug: string } | null;
}

export interface EnrolledPathLessonsGroup {
  readonly pathId: string;
  readonly pathTitle: string;
  readonly pathSlug: string;
  readonly lessons: readonly EnrolledLessonEntry[];
}

const LESSON_STATE_META: Readonly<Record<string, { label: string; className: string }>> = {
  COMPLETED: {
    label: 'Đã học',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  CURRENT_UNLOCKED: {
    label: 'Đang học',
    className: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  },
  LOCKED_PREREQUISITE: {
    label: 'Chưa mở',
    className: 'bg-slate-100 text-slate-600 border-slate-200',
  },
};

export function buildEnrolledPathGroups(
  progressions: readonly PathProgressionData[],
  libraryLessons: readonly LibraryLesson[],
): EnrolledPathLessonsGroup[] {
  const libById = new Map(libraryLessons.map((l) => [l.id, l]));
  return progressions.map((prog) => {
    const entries: EnrolledLessonEntry[] = [];
    for (const ch of prog.chapters) {
      for (const les of ch.lessons) {
        const meta = libById.get(les.id);
        entries.push({
          id: les.id,
          slug: les.slug,
          title: les.title,
          chapterTitle: ch.title,
          state: les.state,
          estimatedReadMinutes: meta?.estimatedReadMinutes ?? null,
          description: meta?.description ?? null,
          topic: meta?.topic
            ? { id: meta.topic.id, name: meta.topic.name, slug: meta.topic.slug }
            : null,
        });
      }
    }
    return {
      pathId: prog.pathId,
      pathTitle: prog.title,
      pathSlug: prog.slug,
      lessons: entries,
    };
  });
}

function buildIndentedOptions(
  items: readonly MindmapFilterOption[],
): Array<{ id: string; label: string }> {
  const ids = new Set(items.map((item) => item.id));
  const childrenByParent = new Map<string, MindmapFilterOption[]>();
  const roots: MindmapFilterOption[] = [];

  for (const item of items) {
    const pid = item.parentId && ids.has(item.parentId) ? item.parentId : null;
    if (!pid) {
      roots.push(item);
      continue;
    }
    const bucket = childrenByParent.get(pid) ?? [];
    bucket.push(item);
    childrenByParent.set(pid, bucket);
  }

  const ordered: Array<{ id: string; label: string }> = [];
  const visit = (node: MindmapFilterOption, depth: number) => {
    const prefix = depth > 0 ? `${'— '.repeat(Math.min(depth, 2))}` : '';
    ordered.push({ id: node.id, label: `${prefix}${node.name}` });
    for (const child of childrenByParent.get(node.id) ?? []) {
      visit(child, depth + 1);
    }
  };
  for (const root of roots) visit(root, 0);
  return ordered;
}

function collectLessonTopicOptions(
  enrolledGroups: readonly EnrolledPathLessonsGroup[],
  selectedPathId: string,
): Array<{ id: string; name: string }> {
  const map = new Map<string, string>();
  for (const group of enrolledGroups) {
    if (selectedPathId && group.pathId !== selectedPathId) continue;
    for (const les of group.lessons) {
      if (les.topic) map.set(les.topic.id, les.topic.name);
    }
  }
  return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
}

function filterEnrolledGroups(
  enrolledGroups: readonly EnrolledPathLessonsGroup[],
  selectedPathId: string,
  selectedLessonTopicId: string,
  query: string,
): EnrolledPathLessonsGroup[] {
  const qLower = query.trim().toLocaleLowerCase('vi');
  return enrolledGroups
    .filter((group) => !selectedPathId || group.pathId === selectedPathId)
    .map((group) => ({
      ...group,
      lessons: group.lessons.filter((les) => {
        if (selectedLessonTopicId && les.topic?.id !== selectedLessonTopicId) return false;
        if (!qLower) return true;
        const hay = `${les.title} ${les.description ?? ''} ${les.chapterTitle} ${les.topic?.name ?? ''}`.toLocaleLowerCase('vi');
        return hay.includes(qLower);
      }),
    }))
    .filter((group) => group.lessons.length > 0);
}

function BookmarkBtn({ saved, onToggle }: { saved: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      title={saved ? 'Bỏ khỏi mục yêu thích' : 'Lưu vào mục yêu thích'}
      aria-label={saved ? 'Bỏ khỏi mục yêu thích' : 'Lưu vào mục yêu thích'}
      className={`grid size-7 shrink-0 cursor-pointer place-items-center rounded-lg transition ${
        saved
          ? 'bg-amber-50 text-amber-600 hover:bg-amber-100'
          : 'text-slate-400 hover:bg-slate-100 hover:text-amber-600'
      }`}
    >
      <Bookmark size={14} fill={saved ? 'currentColor' : 'none'} />
    </button>
  );
}

function ClearFilterBtn({ onClear }: { onClear: () => void }) {
  return (
    <button
      type="button"
      onClick={onClear}
      title="Xóa lọc"
      aria-label="Xóa lọc"
      className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-100 hover:text-slate-800"
    >
      <X size={12} />
    </button>
  );
}

function FilterPopoverPill({
  items,
  selectedValue,
  defaultLabel,
  ariaLabel,
  searchPlaceholder,
  align = 'left',
  onSelect,
}: {
  items: readonly SearchableOptionItem[];
  selectedValue: string;
  defaultLabel: string;
  ariaLabel: string;
  searchPlaceholder: string;
  align?: 'left' | 'right';
  onSelect: (value: string) => void;
}) {
  const activeItem = selectedValue
    ? items.find((item) => item.value === selectedValue)
    : undefined;
  const label = activeItem ? activeItem.label.replace(/^[—\s]+/, '') : defaultLabel;
  const isActive = Boolean(selectedValue);

  return (
    <SearchableOptionPopover
      items={items}
      selectedValue={selectedValue}
      onSelect={onSelect}
      align={align}
      searchableThreshold={5}
      ariaLabel={ariaLabel}
      searchPlaceholder={searchPlaceholder}
      triggerClassName="min-w-0 flex-1"
      panelClassName="w-[min(280px,calc(100vw-2.5rem))]"
      trigger={
        <span
          className={`flex w-full min-w-0 items-center justify-between gap-1 rounded-full border px-2.5 py-1.5 text-[11px] font-semibold transition ${
            isActive
              ? 'border-indigo-300 bg-indigo-50 text-indigo-800'
              : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-200 hover:bg-white'
          }`}
        >
          <span className="truncate">{label}</span>
          <ChevronDown size={12} className="shrink-0 opacity-70" aria-hidden="true" />
        </span>
      }
    />
  );
}

function ArticleFilterRow({
  categories,
  topics,
  selectedCategoryId,
  selectedTopicId,
  onCategoryChange,
  onTopicChange,
}: {
  categories: readonly MindmapFilterOption[];
  topics: readonly MindmapFilterOption[];
  selectedCategoryId: string;
  selectedTopicId: string;
  onCategoryChange: (id: string) => void;
  onTopicChange: (id: string) => void;
}) {
  const categoryItems = useMemo<SearchableOptionItem[]>(
    () => [
      { value: '', label: 'Tất cả chuyên mục' },
      ...buildIndentedOptions(categories).map((opt) => ({ value: opt.id, label: opt.label })),
    ],
    [categories],
  );
  const topicItems = useMemo<SearchableOptionItem[]>(
    () => [
      { value: '', label: 'Tất cả chủ đề' },
      ...buildIndentedOptions(topics).map((opt) => ({ value: opt.id, label: opt.label })),
    ],
    [topics],
  );
  const hasFilter = Boolean(selectedCategoryId || selectedTopicId);

  return (
    <div className="flex items-center gap-1.5">
      <FilterPopoverPill
        items={categoryItems}
        selectedValue={selectedCategoryId}
        defaultLabel="Chuyên mục"
        ariaLabel="Lọc theo chuyên mục"
        searchPlaceholder="Tìm chuyên mục..."
        align="left"
        onSelect={onCategoryChange}
      />
      <FilterPopoverPill
        items={topicItems}
        selectedValue={selectedTopicId}
        defaultLabel="Chủ đề"
        ariaLabel="Lọc theo chủ đề"
        searchPlaceholder="Tìm chủ đề..."
        align="right"
        onSelect={onTopicChange}
      />
      {hasFilter && (
        <ClearFilterBtn
          onClear={() => {
            onCategoryChange('');
            onTopicChange('');
          }}
        />
      )}
    </div>
  );
}

function LessonFilterRow({
  enrolledGroups,
  selectedPathId,
  selectedLessonTopicId,
  onPathChange,
  onLessonTopicChange,
}: {
  enrolledGroups: readonly EnrolledPathLessonsGroup[];
  selectedPathId: string;
  selectedLessonTopicId: string;
  onPathChange: (id: string) => void;
  onLessonTopicChange: (id: string) => void;
}) {
  const pathItems = useMemo<SearchableOptionItem[]>(
    () => [
      { value: '', label: `Tất cả lộ trình (${enrolledGroups.length})` },
      ...enrolledGroups.map((group) => ({
        value: group.pathId,
        label: group.pathTitle,
        subtitle: `${group.lessons.length} bài học`,
      })),
    ],
    [enrolledGroups],
  );
  const topicItems = useMemo<SearchableOptionItem[]>(
    () => [
      { value: '', label: 'Tất cả chủ đề' },
      ...collectLessonTopicOptions(enrolledGroups, selectedPathId).map((opt) => ({
        value: opt.id,
        label: opt.name,
      })),
    ],
    [enrolledGroups, selectedPathId],
  );
  if (enrolledGroups.length === 0) return null;
  const hasFilter = Boolean(selectedPathId || selectedLessonTopicId);

  return (
    <div className="flex items-center gap-1.5">
      <FilterPopoverPill
        items={pathItems}
        selectedValue={selectedPathId}
        defaultLabel={`Lộ trình (${enrolledGroups.length})`}
        ariaLabel="Lọc theo lộ trình của tôi"
        searchPlaceholder="Tìm lộ trình..."
        align="left"
        onSelect={(val) => {
          onPathChange(val);
          onLessonTopicChange('');
        }}
      />
      {topicItems.length > 1 && (
        <FilterPopoverPill
          items={topicItems}
          selectedValue={selectedLessonTopicId}
          defaultLabel="Chủ đề"
          ariaLabel="Lọc bài học theo chủ đề"
          searchPlaceholder="Tìm chủ đề..."
          align="right"
          onSelect={onLessonTopicChange}
        />
      )}
      {hasFilter && (
        <ClearFilterBtn
          onClear={() => {
            onPathChange('');
            onLessonTopicChange('');
          }}
        />
      )}
    </div>
  );
}

function ArticleResultsList({
  articles,
  savedSnapshot,
  onOpenItem,
  onToggleSaved,
}: {
  articles: readonly PublicArticleSummary[];
  savedSnapshot: SavedMaterialSnapshot;
  onOpenItem: (kind: ReadableMaterialKind, slug: string) => void;
  onToggleSaved: (kind: ReadableMaterialKind, id: string) => void;
}) {
  return (
    <ul className="space-y-2">
      {articles.map((art) => (
        <li
          key={art.id}
          className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-2.5 transition hover:border-indigo-300 hover:shadow-2xs"
        >
          <button
            type="button"
            onClick={() => onOpenItem(ReaderSourceKind.ARTICLE, art.slug)}
            className="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5 text-left"
          >
            <FileText size={15} className="mt-0.5 shrink-0 text-amber-600" />
            <div className="min-w-0 flex-1">
              <div className="line-clamp-2 font-bold text-slate-800">{art.title}</div>
              {art.summary && (
                <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-500">{art.summary}</p>
              )}
            </div>
          </button>
          <BookmarkBtn
            saved={isMaterialSaved(savedSnapshot, toSavedMaterialKind(ReaderSourceKind.ARTICLE), art.id)}
            onToggle={() => onToggleSaved(ReaderSourceKind.ARTICLE, art.id)}
          />
        </li>
      ))}
      {articles.length === 0 && (
        <li className="py-8 text-center text-slate-400">Không tìm thấy bài viết phù hợp.</li>
      )}
    </ul>
  );
}

function EnrolledLessonsResults({
  enrolledGroups,
  filteredGroups,
  enrolledNotSignedIn,
  savedSnapshot,
  onOpenItem,
  onToggleSaved,
}: {
  enrolledGroups: readonly EnrolledPathLessonsGroup[];
  filteredGroups: readonly EnrolledPathLessonsGroup[];
  enrolledNotSignedIn: boolean;
  savedSnapshot: SavedMaterialSnapshot;
  onOpenItem: (kind: ReadableMaterialKind, slug: string) => void;
  onToggleSaved: (kind: ReadableMaterialKind, id: string) => void;
}) {
  if (enrolledGroups.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-8 text-center">
        <GraduationCap size={24} className="text-indigo-500" aria-hidden="true" />
        <p className="m-0 font-bold text-slate-800">
          {enrolledNotSignedIn
            ? 'Đăng nhập để xem bài học của bạn'
            : 'Bạn chưa ghi danh lộ trình học nào'}
        </p>
        <p className="m-0 max-w-xs text-[11px] text-slate-500">
          Tab Bài học chỉ hiển thị các bài thuộc chương trình học bạn đã ghi danh.
        </p>
        <Link
          href={enrolledNotSignedIn ? '/login' : '/chuong-trinh-hoc'}
          className="mt-1 inline-flex items-center gap-1 rounded-xl bg-indigo-600 px-3.5 py-2 font-bold text-white hover:bg-indigo-700"
        >
          {enrolledNotSignedIn ? 'Đăng nhập' : 'Khám phá Chương trình học'}
        </Link>
      </div>
    );
  }

  if (filteredGroups.length === 0) {
    return (
      <p className="m-0 py-8 text-center text-slate-400">
        Không tìm thấy bài học phù hợp trong chương trình của bạn.
      </p>
    );
  }

  return (
    <div className="space-y-3.5">
      {filteredGroups.map((group) => (
        <div key={group.pathId} className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[10.5px] font-bold uppercase tracking-wider text-indigo-700">
            <span className="truncate">{group.pathTitle}</span>
            <span className="shrink-0 text-slate-400">{group.lessons.length} bài</span>
          </div>
          <ul className="space-y-1.5">
            {group.lessons.map((les) => {
              const badge = LESSON_STATE_META[les.state] ?? LESSON_STATE_META.CURRENT_UNLOCKED;
              return (
                <li
                  key={`${group.pathId}-${les.id}`}
                  className="flex items-start gap-2 rounded-xl border border-slate-200 bg-white p-2.5 transition hover:border-indigo-300 hover:shadow-2xs"
                >
                  <button
                    type="button"
                    onClick={() => onOpenItem(ReaderSourceKind.LESSON, les.slug)}
                    className="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5 text-left"
                  >
                    <GraduationCap size={15} className="mt-0.5 shrink-0 text-indigo-600" />
                    <div className="min-w-0 flex-1">
                      <div className="line-clamp-2 font-bold text-slate-800">{les.title}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10.5px] text-slate-500">
                        <span className={`rounded-full border px-1.5 py-0.5 text-[9.5px] font-bold ${badge.className}`}>
                          {badge.label}
                        </span>
                        {les.topic?.name && <span className="truncate">{les.topic.name}</span>}
                        {les.estimatedReadMinutes !== null && (
                          <span>· {les.estimatedReadMinutes} phút</span>
                        )}
                      </div>
                    </div>
                  </button>
                  <BookmarkBtn
                    saved={isMaterialSaved(savedSnapshot, toSavedMaterialKind(ReaderSourceKind.LESSON), les.id)}
                    onToggle={() => onToggleSaved(ReaderSourceKind.LESSON, les.id)}
                  />
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function MindmapReferenceBrowser({
  kind,
  query,
  loading,
  articles,
  attachedArticles,
  categories,
  topics,
  selectedCategoryId,
  selectedTopicId,
  enrolledGroups,
  enrolledNotSignedIn,
  selectedPathId,
  selectedLessonTopicId,
  savedSnapshot,
  onQueryChange,
  onCategoryChange,
  onTopicChange,
  onPathChange,
  onLessonTopicChange,
  onOpenItem,
  onToggleSaved,
}: {
  kind: ReaderSourceKind.ARTICLE | ReaderSourceKind.LESSON;
  query: string;
  loading: boolean;
  articles: readonly PublicArticleSummary[];
  attachedArticles: readonly MindmapArticleRef[];
  categories: readonly MindmapFilterOption[];
  topics: readonly MindmapFilterOption[];
  selectedCategoryId: string;
  selectedTopicId: string;
  enrolledGroups: readonly EnrolledPathLessonsGroup[];
  enrolledNotSignedIn: boolean;
  selectedPathId: string;
  selectedLessonTopicId: string;
  savedSnapshot: SavedMaterialSnapshot;
  onQueryChange: (q: string) => void;
  onCategoryChange: (id: string) => void;
  onTopicChange: (id: string) => void;
  onPathChange: (id: string) => void;
  onLessonTopicChange: (id: string) => void;
  onOpenItem: (kind: ReadableMaterialKind, slug: string) => void;
  onToggleSaved: (kind: ReadableMaterialKind, id: string) => void;
}) {
  const isArticle = kind === ReaderSourceKind.ARTICLE;
  const filteredGroups = useMemo(
    () =>
      filterEnrolledGroups(enrolledGroups, selectedPathId, selectedLessonTopicId, query),
    [enrolledGroups, selectedPathId, selectedLessonTopicId, query],
  );

  return (
    <div className="flex-1 space-y-3 overflow-y-auto p-3.5 text-xs">
      <div className="space-y-2">
        <div className="relative">
          <Search size={13} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder={
              isArticle
                ? 'Tìm bài viết lịch sử…'
                : 'Tìm bài học trong lộ trình của tôi…'
            }
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-8 pr-3 text-xs text-slate-800 outline-none focus:border-indigo-500 focus:bg-white"
          />
        </div>

        {isArticle ? (
          <ArticleFilterRow
            categories={categories}
            topics={topics}
            selectedCategoryId={selectedCategoryId}
            selectedTopicId={selectedTopicId}
            onCategoryChange={onCategoryChange}
            onTopicChange={onTopicChange}
          />
        ) : (
          <LessonFilterRow
            enrolledGroups={enrolledGroups}
            selectedPathId={selectedPathId}
            selectedLessonTopicId={selectedLessonTopicId}
            onPathChange={onPathChange}
            onLessonTopicChange={onLessonTopicChange}
          />
        )}
      </div>

      {isArticle && attachedArticles.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[10.5px] font-bold uppercase tracking-wider text-indigo-600">
            Tư liệu đã gắn trong sơ đồ ({attachedArticles.length})
          </div>
          {attachedArticles.map((art) => (
            <button
              key={art.id}
              type="button"
              onClick={() => onOpenItem(ReaderSourceKind.ARTICLE, art.slug)}
              className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-indigo-100 bg-indigo-50/50 px-3 py-2 text-left transition hover:border-indigo-300"
            >
              <span className="truncate font-semibold text-indigo-900">{art.title}</span>
              <ChevronRight size={13} className="shrink-0 text-indigo-500" />
            </button>
          ))}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-10 text-slate-400">
          <Loader2 size={15} className="animate-spin" /> Đang tải tài liệu…
        </div>
      ) : isArticle ? (
        <ArticleResultsList
          articles={articles}
          savedSnapshot={savedSnapshot}
          onOpenItem={onOpenItem}
          onToggleSaved={onToggleSaved}
        />
      ) : (
        <EnrolledLessonsResults
          enrolledGroups={enrolledGroups}
          filteredGroups={filteredGroups}
          enrolledNotSignedIn={enrolledNotSignedIn}
          savedSnapshot={savedSnapshot}
          onOpenItem={onOpenItem}
          onToggleSaved={onToggleSaved}
        />
      )}
    </div>
  );
}

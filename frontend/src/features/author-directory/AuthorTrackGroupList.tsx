'use client';

import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { ArchiveStatusButton, Badge } from '@/components/common/CommonUi';
import type { ContentStatus, UserRole } from '@/constants/enums';
import { STATUS_LABEL_MAP, STATUS_TONE_MAP } from '@/constants/ui-theme';
import {
  CmsAction,
  CmsResource,
  type CmsAccessActor,
  type CmsAccessSubject,
} from '@/services/auth/cms-rbac.policy';
import type { AuthorDirectoryItem } from '@/services/entities/dashboard.service';
import { AUTHOR_DIRECTORY_LABELS } from './author-directory.constants';
import { AuthorDirectoryContentRow } from './AuthorDirectoryContentRow';
import {
  StageChaptersPanel,
  StageMetaBadges,
} from './AuthorStageChaptersPanel';

const STANDALONE_GROUP_KEY = '__standalone__';

interface TrackGroup {
  readonly key: string;
  readonly trackId: string | null;
  readonly title: string;
  readonly status: ContentStatus | null;
  createdBy: string | null;
  readonly authorId: string | null;
  readonly authorRole: UserRole | null;
  readonly isStandalone: boolean;
  readonly items: AuthorDirectoryItem[];
}

function buildTrackGroups(items: readonly AuthorDirectoryItem[]): TrackGroup[] {
  const groupMap = new Map<string, TrackGroup>();
  const standaloneItems: AuthorDirectoryItem[] = [];

  for (const item of items) {
    const trimmedTrackId = item.trackId?.trim() || null;
    const rawKey = trimmedTrackId || item.trackTitle?.trim() || '';
    if (!rawKey) {
      standaloneItems.push(item);
      continue;
    }

    const existing = groupMap.get(rawKey);
    if (existing) {
      existing.items.push(item);
      if (!existing.createdBy && item.trackCreatedBy) {
        existing.createdBy = item.trackCreatedBy;
      }
      continue;
    }

    groupMap.set(rawKey, {
      key: rawKey,
      trackId: trimmedTrackId,
      title: item.trackTitle?.trim() || rawKey,
      status: item.trackStatus ?? null,
      createdBy: item.trackCreatedBy ?? null,
      authorId: item.authorId ?? null,
      authorRole: item.authorRole ?? null,
      isStandalone: false,
      items: [item],
    });
  }

  const groups = Array.from(groupMap.values());
  if (standaloneItems.length > 0) {
    groups.push({
      key: STANDALONE_GROUP_KEY,
      trackId: null,
      title: AUTHOR_DIRECTORY_LABELS.STANDALONE_TRACK_TITLE,
      status: null,
      createdBy: null,
      authorId: null,
      authorRole: null,
      isStandalone: true,
      items: standaloneItems,
    });
  }

  return groups;
}

function toggleKeyInSet(
  prev: ReadonlySet<string>,
  key: string,
): ReadonlySet<string> {
  const next = new Set(prev);
  if (next.has(key)) {
    next.delete(key);
  } else {
    next.add(key);
  }
  return next;
}

export interface AuthorTrackGroupListProps {
  readonly items: readonly AuthorDirectoryItem[];
  readonly showAuthor?: boolean;
  readonly busyItemId: string | null;
  readonly busyTrackId: string | null;
  readonly actor: CmsAccessActor | null | undefined;
  readonly can: (
    action: CmsAction,
    resource: CmsResource,
    subject?: CmsAccessSubject,
  ) => boolean;
  readonly onOpenPreview: (item: AuthorDirectoryItem) => void;
  readonly onOpenLessonPreview: (lessonId: string) => void;
  readonly onOpenQuizPreview: (quizId: string) => void;
  readonly onArchiveStatusChange: (
    item: AuthorDirectoryItem,
    nextStatus: ContentStatus,
    archiveReason?: string,
  ) => void;
  readonly onArchiveTrackStatus: (
    trackId: string,
    nextStatus: ContentStatus,
    archiveReason?: string,
  ) => void;
  readonly onToggleFeatured: (item: AuthorDirectoryItem) => void;
  readonly onRequestDelete: (item: AuthorDirectoryItem) => void;
}

export function AuthorTrackGroupList({
  items,
  showAuthor = false,
  busyItemId,
  busyTrackId,
  actor,
  can,
  onOpenPreview,
  onOpenLessonPreview,
  onOpenQuizPreview,
  onArchiveStatusChange,
  onArchiveTrackStatus,
  onToggleFeatured,
  onRequestDelete,
}: AuthorTrackGroupListProps) {
  const groups = useMemo(() => buildTrackGroups(items), [items]);
  const [collapsedKeys, setCollapsedKeys] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const [expandedStageIds, setExpandedStageIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );

  return (
    <div className="divide-y divide-slate-200">
      {groups.map((group) => {
        const isCollapsed = collapsedKeys.has(group.key);
        const statusLabel = group.status
          ? STATUS_LABEL_MAP[group.status] ?? group.status
          : null;
        const statusTone = group.status
          ? STATUS_TONE_MAP[group.status] ?? 'gray'
          : 'gray';
        const trackId = group.trackId;
        const trackStatus = group.status;
        const canArchiveTrack =
          !group.isStandalone &&
          Boolean(trackId && trackStatus) &&
          can(CmsAction.ARCHIVE, CmsResource.LESSON, {
            createdBy: group.createdBy ?? group.authorId,
            createdByRole: group.authorRole,
          });

        return (
          <section key={group.key} aria-label={group.title}>
            <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50/80 px-4 py-3 transition hover:bg-slate-100/80">
              <button
                type="button"
                onClick={() =>
                  setCollapsedKeys((prev) => toggleKeyInSet(prev, group.key))
                }
                aria-expanded={!isCollapsed}
                className="flex min-w-0 flex-1 items-center gap-2 text-left cursor-pointer"
              >
                {isCollapsed ? (
                  <ChevronRight size={16} className="shrink-0 text-slate-500" />
                ) : (
                  <ChevronDown size={16} className="shrink-0 text-slate-500" />
                )}
                <span className="truncate text-sm font-bold text-slate-900">
                  {group.title}
                </span>
                {statusLabel && <Badge tone={statusTone}>{statusLabel}</Badge>}
              </button>
              <div className="flex shrink-0 items-center gap-2">
                {canArchiveTrack && trackId && trackStatus && (
                  <span
                    role="presentation"
                    onClick={(event) => event.stopPropagation()}
                  >
                    <ArchiveStatusButton
                      status={trackStatus}
                      isReviewer
                      loading={busyTrackId === trackId}
                      itemTitle={group.title}
                      promptReason
                      onChangeStatus={(nextStatus, archiveReason) =>
                        onArchiveTrackStatus(trackId, nextStatus, archiveReason)
                      }
                      className="secondary-button !h-7 !px-2.5 !text-xs inline-flex items-center gap-1 cursor-pointer"
                    />
                  </span>
                )}
                <span className="text-xs font-medium text-slate-500 tabular-nums">
                  {group.items.length} chặng
                </span>
              </div>
            </div>

            {!isCollapsed && (
              <ul className="divide-y divide-slate-100 border-t border-slate-100">
                {group.items.map((item, index) => {
                  const isStageExpanded = expandedStageIds.has(item.id);
                  const prevItem = index > 0 ? group.items[index - 1] : null;
                  const nextItem =
                    index < group.items.length - 1 ? group.items[index + 1] : null;
                  const hasIncoming =
                    !group.isStandalone &&
                    Boolean(prevItem && item.prerequisitePathId === prevItem.id);
                  const hasOutgoing =
                    !group.isStandalone &&
                    Boolean(nextItem && nextItem.prerequisitePathId === item.id);
                  const stageConnector =
                    hasIncoming || hasOutgoing
                      ? { hasIncoming, hasOutgoing }
                      : undefined;
                  return (
                    <AuthorDirectoryContentRow
                      key={item.id}
                      item={item}
                      stageNumber={group.isStandalone ? undefined : index + 1}
                      stageConnector={stageConnector}
                      omitTrack
                      metaBadges={
                        <>
                          {((showAuthor && item.authorName) ||
                            item.reviewerName?.trim()) && (
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                              {showAuthor && item.authorName && (
                                <span className="inline-flex items-center gap-1">
                                  <span>
                                    {AUTHOR_DIRECTORY_LABELS.AUTHOR_META_PREFIX}
                                  </span>
                                  <span className="font-medium text-slate-700">
                                    {item.authorName}
                                  </span>
                                </span>
                              )}
                              {item.reviewerName?.trim() && (
                                <span className="inline-flex items-center gap-1">
                                  <span>
                                    {AUTHOR_DIRECTORY_LABELS.REVIEWER_META_PREFIX}
                                  </span>
                                  <span className="font-medium text-slate-700">
                                    {item.reviewerName.trim()}
                                  </span>
                                </span>
                              )}
                            </div>
                          )}
                          <StageMetaBadges
                            item={item}
                            isStandalone={group.isStandalone}
                          />
                        </>
                      }
                      chaptersToggle={{
                        expanded: isStageExpanded,
                        onToggle: () =>
                          setExpandedStageIds((prev) =>
                            toggleKeyInSet(prev, item.id),
                          ),
                      }}
                      expandedContent={
                        isStageExpanded ? (
                          <StageChaptersPanel
                            chapters={item.chapters}
                            stageExamQuiz={item.stageExamQuiz}
                            onOpenLessonPreview={onOpenLessonPreview}
                            onOpenQuizPreview={onOpenQuizPreview}
                          />
                        ) : null
                      }
                      isBusy={busyItemId === item.id}
                      actor={actor}
                      can={can}
                      onOpenPreview={onOpenPreview}
                      onArchiveStatusChange={onArchiveStatusChange}
                      onToggleFeatured={onToggleFeatured}
                      onRequestDelete={onRequestDelete}
                    />
                  );
                })}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}

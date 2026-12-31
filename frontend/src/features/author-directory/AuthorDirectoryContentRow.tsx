'use client';

import React from 'react';
import Link from 'next/link';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Edit3,
  Eye,
  Star,
  Trash2,
} from 'lucide-react';
import { ArchiveStatusButton, Badge } from '@/components/common/CommonUi';
import type { ContentStatus } from '@/constants/enums';
import { STATUS_LABEL_MAP, STATUS_TONE_MAP } from '@/constants/ui-theme';
import type {
  CmsAccessActor,
  CmsAccessSubject,
  CmsAction,
  CmsResource,
} from '@/services/auth/cms-rbac.policy';
import type { AuthorDirectoryItem } from '@/services/entities/dashboard.service';
import {
  AUTHOR_DIRECTORY_LABELS,
  formatAuthorItemContext,
  formatUpdatedDate,
  getAuthorContentTypeConfig,
  getAuthorItemEditRoute,
  resolveArchiveDisabledReason,
  resolveAuthorItemPermissions,
} from './author-directory.constants';

export interface StageConnectorState {
  readonly hasIncoming: boolean;
  readonly hasOutgoing: boolean;
}

export interface AuthorDirectoryContentRowProps {
  readonly item: AuthorDirectoryItem;
  readonly isBusy: boolean;
  readonly stageNumber?: number;
  readonly stageConnector?: StageConnectorState;
  readonly omitTrack?: boolean;
  readonly metaBadges?: React.ReactNode;
  readonly chaptersToggle?: {
    readonly expanded: boolean;
    readonly onToggle: () => void;
  };
  readonly expandedContent?: React.ReactNode;
  readonly actor: CmsAccessActor | null | undefined;
  readonly can: (
    action: CmsAction,
    resource: CmsResource,
    subject?: CmsAccessSubject,
  ) => boolean;
  readonly onOpenPreview: (item: AuthorDirectoryItem) => void;
  readonly onArchiveStatusChange: (
    item: AuthorDirectoryItem,
    nextStatus: ContentStatus,
    archiveReason?: string,
  ) => void;
  readonly onToggleFeatured: (item: AuthorDirectoryItem) => void;
  readonly onRequestDelete: (item: AuthorDirectoryItem) => void;
}

export function AuthorDirectoryContentRow({
  item,
  isBusy,
  stageNumber,
  stageConnector,
  omitTrack = false,
  metaBadges,
  chaptersToggle,
  expandedContent,
  actor,
  can,
  onOpenPreview,
  onArchiveStatusChange,
  onToggleFeatured,
  onRequestDelete,
}: AuthorDirectoryContentRowProps) {
  const permissions = resolveAuthorItemPermissions(item, actor, can);
  const typeConfig = getAuthorContentTypeConfig(item.type);
  const canPreview = Boolean(typeConfig.previewKind);
  const statusLabel = STATUS_LABEL_MAP[item.status] ?? item.status;
  const statusTone = STATUS_TONE_MAP[item.status] ?? 'gray';
  const archiveDisabledReason = resolveArchiveDisabledReason(item);

  return (
    <li className="relative p-4 transition hover:bg-slate-50/70">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex min-w-0 flex-1 items-stretch gap-2.5">
          {typeof stageNumber === 'number' && (
            <div className="relative flex w-5 shrink-0 flex-col items-center">
              {stageConnector?.hasIncoming && (
                <span
                  data-connector="incoming"
                  aria-hidden="true"
                  className="absolute -top-4 bottom-1/2 w-px bg-indigo-300"
                />
              )}
              <span className="relative z-10 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[11px] font-bold text-slate-600 tabular-nums ring-2 ring-white">
                {stageNumber}
              </span>
              {stageConnector?.hasOutgoing && (
                <span
                  data-connector="outgoing"
                  aria-hidden="true"
                  className="absolute -bottom-4 top-5 w-px bg-indigo-300"
                />
              )}
            </div>
          )}
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-slate-900 leading-snug break-words">
                {item.title}
              </span>
              {item.isFeatured && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                  <Star size={11} className="fill-amber-500 text-amber-500" />
                  {AUTHOR_DIRECTORY_LABELS.FEATURED_BADGE}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
              <span>{formatAuthorItemContext(item, { omitTrack })}</span>
              <span>Cập nhật: {formatUpdatedDate(item.updatedAt)}</span>
            </div>
            {metaBadges}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 xl:justify-end">
          <Badge tone={statusTone}>{statusLabel}</Badge>

          {chaptersToggle && (
            <button
              type="button"
              aria-expanded={chaptersToggle.expanded}
              onClick={chaptersToggle.onToggle}
              className="secondary-button !h-8 !px-2.5 !text-xs inline-flex items-center gap-1 cursor-pointer"
            >
              <BookOpen size={13} />
              {chaptersToggle.expanded
                ? AUTHOR_DIRECTORY_LABELS.HIDE_CHAPTERS_ACTION
                : AUTHOR_DIRECTORY_LABELS.VIEW_CHAPTERS_ACTION}
              {chaptersToggle.expanded ? (
                <ChevronUp size={13} />
              ) : (
                <ChevronDown size={13} />
              )}
            </button>
          )}

          {canPreview && (
            <button
              type="button"
              onClick={() => onOpenPreview(item)}
              className="secondary-button !h-8 !px-2.5 !text-xs inline-flex items-center gap-1 cursor-pointer"
            >
              <Eye size={13} />
              {AUTHOR_DIRECTORY_LABELS.DETAIL_ACTION}
            </button>
          )}

          {permissions.canEdit && (
            <Link
              href={getAuthorItemEditRoute(item)}
              className="secondary-button !h-8 !px-2.5 !text-xs inline-flex items-center gap-1"
            >
              <Edit3 size={13} />
              {AUTHOR_DIRECTORY_LABELS.EDIT_ACTION}
            </Link>
          )}

          <ArchiveStatusButton
            status={item.status}
            isReviewer={permissions.canArchive}
            loading={isBusy}
            itemTitle={item.title}
            promptReason
            disabledReason={archiveDisabledReason}
            onChangeStatus={(nextStatus, archiveReason) =>
              onArchiveStatusChange(item, nextStatus, archiveReason)
            }
            className="secondary-button !h-8 !px-2.5 !text-xs inline-flex items-center gap-1 cursor-pointer"
          />

          {permissions.canFeature && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onToggleFeatured(item)}
              className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition cursor-pointer disabled:opacity-50 ${
                item.isFeatured
                  ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Star
                size={13}
                className={item.isFeatured ? 'fill-amber-500 text-amber-500' : ''}
              />
              {item.isFeatured
                ? AUTHOR_DIRECTORY_LABELS.UNPIN_ACTION
                : AUTHOR_DIRECTORY_LABELS.PIN_ACTION}
            </button>
          )}

          {permissions.canDelete && (
            <button
              type="button"
              disabled={isBusy}
              onClick={() => onRequestDelete(item)}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 text-xs font-medium text-rose-700 transition hover:bg-rose-50 cursor-pointer disabled:opacity-50"
            >
              <Trash2 size={13} />
              {AUTHOR_DIRECTORY_LABELS.DELETE_ACTION}
            </button>
          )}
        </div>
      </div>
      {expandedContent}
    </li>
  );
}

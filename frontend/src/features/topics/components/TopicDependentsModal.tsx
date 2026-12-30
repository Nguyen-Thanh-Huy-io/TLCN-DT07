'use client';

import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, ExternalLink, Loader2, RefreshCw, X } from 'lucide-react';
import { Badge } from '@/components/common/CommonUi';
import { KeyboardKey } from '@/constants/enums';
import { APP_ROUTES } from '@/constants/routes';
import { STATUS_LABEL_MAP, STATUS_TONE_MAP } from '@/constants/ui-theme';
import {
  TOPIC_DEPENDENT_ACTION,
  type TopicDependentAction,
  type TopicDependentItem,
  type TopicDependentsResponse,
} from '@/services/entities/topic.service';

type DependentGroupKey = 'children' | 'lessons' | 'timelines' | 'articles';

interface DependentGroupConfig {
  readonly key: DependentGroupKey;
  readonly label: string;
  readonly getHref: (id: string) => string;
}

const DEPENDENT_GROUPS: readonly DependentGroupConfig[] = [
  { key: 'children', label: 'Chủ đề con', getHref: APP_ROUTES.TOPICS.DETAIL },
  { key: 'lessons', label: 'Bài học', getHref: APP_ROUTES.LESSONS.DETAIL },
  { key: 'timelines', label: 'Dòng thời gian', getHref: APP_ROUTES.TIMELINES.DETAIL },
  { key: 'articles', label: 'Bài viết', getHref: APP_ROUTES.ARTICLES.DETAIL },
];

export interface TopicDependentsModalProps {
  isOpen: boolean;
  action: TopicDependentAction;
  topicName: string;
  dependents: TopicDependentsResponse | null;
  loading: boolean;
  error: string | null;
  onClose: () => void;
  onRetry: () => void;
}

function DependentGroupSection({
  group,
  items,
}: {
  group: DependentGroupConfig;
  items: TopicDependentItem[];
}) {
  return (
    <section className="space-y-1.5">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600">
          {group.label}
        </h3>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 tabular-nums">
          {items.length}
        </span>
      </div>
      <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm hover:bg-slate-50/70"
          >
            <span className="min-w-0 flex-1 truncate font-medium text-slate-900">
              {item.title}
            </span>
            <div className="flex shrink-0 items-center gap-2.5">
              <Badge tone={STATUS_TONE_MAP[item.status] ?? 'gray'}>
                {STATUS_LABEL_MAP[item.status] ?? item.status}
              </Badge>
              <a
                href={group.getHref(item.id)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                aria-label={`Mở ${item.title} ở tab mới`}
              >
                <span>Mở</span>
                <ExternalLink size={12} aria-hidden="true" />
              </a>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function ModalBodyContent({
  loading,
  error,
  visibleGroups,
}: {
  loading: boolean;
  error: string | null;
  visibleGroups: Array<{ group: DependentGroupConfig; items: TopicDependentItem[] }>;
}) {
  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
        <Loader2 size={16} className="animate-spin" aria-hidden="true" />
        <span>Đang tải danh sách mục phụ thuộc...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
        {error}
      </div>
    );
  }

  if (visibleGroups.length === 0) {
    return (
      <p className="rounded-xl bg-slate-50 px-4 py-8 text-center text-sm text-slate-500">
        Không còn mục phụ thuộc nào. Bạn có thể bấm Thử lại để thực hiện tiếp thao tác.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      {visibleGroups.map(({ group, items }) => (
        <DependentGroupSection key={group.key} group={group} items={items} />
      ))}
    </div>
  );
}

export function TopicDependentsModal({
  isOpen,
  action,
  topicName,
  dependents,
  loading,
  error,
  onClose,
  onRetry,
}: TopicDependentsModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === KeyboardKey.ESCAPE) onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isArchive = action === TOPIC_DEPENDENT_ACTION.ARCHIVE;
  const heading = isArchive ? 'Không thể lưu trữ chủ đề' : 'Không thể xóa chủ đề';
  const reason = isArchive
    ? `Chủ đề "${topicName}" vẫn còn các mục đang xuất bản phụ thuộc. Vui lòng lưu trữ hoặc gỡ liên kết các mục bên dưới trước khi thử lại.`
    : `Chủ đề "${topicName}" vẫn còn các mục phụ thuộc. Vui lòng xóa, di chuyển hoặc gỡ liên kết các mục bên dưới trước khi thử lại.`;

  const visibleGroups = DEPENDENT_GROUPS.map((group) => ({
    group,
    items: dependents?.[group.key] ?? [],
  })).filter(({ items }) => items.length > 0);

  const modal = (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={heading}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
      >
        <header className="flex items-start gap-3 border-b border-slate-100 p-5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 text-amber-600">
            <AlertTriangle size={18} aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold text-slate-900">{heading}</h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">{reason}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="shrink-0 rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X size={16} />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          <ModalBodyContent loading={loading} error={error} visibleGroups={visibleGroups} />
        </div>

        <footer className="flex items-center justify-end gap-2 border-t border-slate-100 bg-slate-50/70 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 cursor-pointer"
          >
            Đóng
          </button>
          <button
            type="button"
            onClick={onRetry}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw size={13} aria-hidden="true" />
            <span>Thử lại</span>
          </button>
        </footer>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
}

'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, ArrowRight, BookOpen, ClipboardList, FileEdit, GitCommitVertical, Hourglass, Inbox, PenLine, RefreshCw } from 'lucide-react';
import { Badge } from '@/components/common/CommonUi';
import { ContentStatus } from '@/constants/enums';
import { APP_ROUTES, REVIEW_HUB_ALL_TAB, reviewHubRoute } from '@/constants/routes';
import { STATUS_LABEL_MAP, STATUS_TONE_MAP } from '@/constants/ui-theme';
import { REVIEW_TYPE_LABELS } from '@/features/review/components/ReviewHubView';
import { extractErrorMessage } from '@/services/api';
import { CmsAction, CmsResource, useCmsAccess } from '@/services/auth/use-cms-access';
import { USER_ROLE } from '@/services/auth/public-auth.service';
import type { RevisionContentType } from '@/services/entities/content-revision.service';
import {
  DashboardActivityType,
  DashboardApiService,
  DashboardContentType,
  ReviewQueueType,
  type ContentStat,
  type DashboardOverviewData,
  type MyPendingItem,
  type MyRejectedItem,
  type MyWork,
  type MyWorkItemType,
  type RecentActivityItem,
  type ReviewCounts,
} from '@/services/entities/dashboard.service';

const card = 'rounded-xl border border-slate-200 bg-white p-5 shadow-2xs';
const sectionTitle = 'text-sm font-bold text-slate-900';

// --- ReviewQueueCard ---
/** Người duyệt: tổng việc chờ duyệt + số theo loại, bấm để mở đúng tab của Hàng chờ duyệt. */
export function ReviewQueueCard({ counts }: { counts: ReviewCounts }) {
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
  const types = Object.values(ReviewQueueType);
  return (
    <div className={card}>
      <div className="flex items-center justify-between">
        <h3 className={`${sectionTitle} flex items-center gap-2`}>
          <Inbox size={16} className="text-[#8B261E]" /> Chờ bạn duyệt
        </h3>
        <Link href={reviewHubRoute(REVIEW_HUB_ALL_TAB)} className="inline-flex items-center gap-1 text-xs font-semibold text-[#8B261E] hover:underline">
          Mở hàng chờ <ArrowRight size={13} />
        </Link>
      </div>
      <p className="mt-2 text-3xl font-bold text-slate-900">{total}</p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {types.map((type) => (
          <Link
            key={type}
            href={reviewHubRoute(type)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${
              counts[type] ? 'border-amber-300 bg-amber-50 text-amber-900' : 'border-slate-200 text-slate-400'
            }`}
          >
            {REVIEW_TYPE_LABELS[type]} <strong>{counts[type]}</strong>
          </Link>
        ))}
      </div>
    </div>
  );
}

// --- MyWorkCard ---
enum MyWorkPanelTab {
  PENDING = 'PENDING',
  REJECTED = 'REJECTED',
}

const REVISION_TARGET_ROUTE: Record<RevisionContentType, (id: string) => string> = {
  LESSON: APP_ROUTES.LESSONS.DETAIL,
  ARTICLE: APP_ROUTES.ARTICLES.DETAIL,
  TOPIC: APP_ROUTES.TOPICS.DETAIL,
  TIMELINE: APP_ROUTES.TIMELINES.DETAIL,
  LEARNING_PATH: (id) => `${APP_ROUTES.CURRICULUM}?pathId=${id}`,
  CHAPTER: () => APP_ROUTES.CURRICULUM,
};

const TIMELINE_LABEL = 'Dòng thời gian';

const MY_WORK_META: Record<MyWorkItemType, { label: string; route: (id: string) => string }> = {
  [ReviewQueueType.REVISION]: { label: 'Bản sửa', route: () => APP_ROUTES.CMS },
  [ReviewQueueType.ARTICLE]: { label: 'Bài viết', route: APP_ROUTES.ARTICLES.DETAIL },
  [ReviewQueueType.LESSON]: { label: 'Bài học', route: APP_ROUTES.LESSONS.DETAIL },
  [ReviewQueueType.LEARNING_PATH]: {
    label: 'Lộ trình',
    route: (id) => `${APP_ROUTES.CURRICULUM}?pathId=${id}`,
  },
  [ReviewQueueType.TIMELINE]: { label: TIMELINE_LABEL, route: APP_ROUTES.TIMELINES.DETAIL },
};

function resolveMyWorkHref(item: {
  type: MyWorkItemType;
  id: string;
  contentType?: RevisionContentType;
  contentId?: string;
}): string {
  if (item.type === ReviewQueueType.REVISION && item.contentType && item.contentId) {
    return REVISION_TARGET_ROUTE[item.contentType](item.contentId);
  }
  return MY_WORK_META[item.type].route(item.id);
}

function MyWorkTypeBadge({ type }: { type: MyWorkItemType }) {
  return (
    <span className="inline-flex shrink-0 items-center rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-600">
      {MY_WORK_META[type].label}
    </span>
  );
}

function MyWorkPendingList({ items }: { items: MyPendingItem[] }) {
  if (items.length === 0) {
    return <p className="mt-3 rounded-lg bg-slate-50 py-4 text-center text-xs text-slate-500">Không có mục nào đang chờ duyệt.</p>;
  }
  return (
    <ul className="mt-3 divide-y divide-slate-100">
      {items.map((item) => (
        <li key={`${item.type}-${item.id}`} className="flex items-center justify-between gap-2 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <MyWorkTypeBadge type={item.type} />
            <Link href={resolveMyWorkHref(item)} className="min-w-0 truncate text-sm font-semibold text-slate-900 hover:text-[#8B261E]">
              {item.title}
            </Link>
          </div>
          <span className="shrink-0 text-[11px] text-slate-400">
            {new Date(item.updatedAt).toLocaleDateString('vi-VN')}
          </span>
        </li>
      ))}
    </ul>
  );
}

function MyWorkRejectedList({ items }: { items: MyRejectedItem[] }) {
  if (items.length === 0) {
    return <p className="mt-3 rounded-lg bg-slate-50 py-4 text-center text-xs text-slate-500">Không có mục nào bị từ chối.</p>;
  }
  return (
    <ul className="mt-3 divide-y divide-slate-100">
      {items.map((item) => (
        <li key={`${item.type}-${item.id}`} className="py-2">
          <div className="flex items-center gap-2">
            <MyWorkTypeBadge type={item.type} />
            <Link href={resolveMyWorkHref(item)} className="min-w-0 truncate text-sm font-semibold text-slate-900 hover:text-[#8B261E]">
              {item.title}
            </Link>
          </div>
          <p className="mt-0.5 text-xs text-rose-700">{item.rejectionReason || 'Người duyệt chưa ghi lý do.'}</p>
        </li>
      ))}
    </ul>
  );
}

function resolveDefaultMyWorkTab(rejectedCount: number, pendingCount: number): MyWorkPanelTab | null {
  if (rejectedCount > 0) return MyWorkPanelTab.REJECTED;
  if (pendingCount > 0) return MyWorkPanelTab.PENDING;
  return null;
}

/** Biên tập viên: bản nháp, bài đang chờ duyệt, bài bị từ chối cần sửa (kèm lý do). */
export function MyWorkCard({ work }: { work: MyWork }) {
  const pendingItems = work.pendingItems ?? [];
  const defaultTab = resolveDefaultMyWorkTab(work.rejected.length, pendingItems.length);
  const [selectedTab, setSelectedTab] = useState<MyWorkPanelTab | null>(null);
  const activeTab = selectedTab ?? defaultTab;
  const rejectedTone = work.rejectedCount ? 'bg-rose-50 text-rose-800' : 'bg-slate-50 text-slate-500';
  const pendingActive = activeTab === MyWorkPanelTab.PENDING;
  const rejectedActive = activeTab === MyWorkPanelTab.REJECTED;

  return (
    <div className={card}>
      <h3 className={sectionTitle}>Bài của bạn</h3>
      <div className="mt-3 grid grid-cols-3 gap-2">
        <div className="rounded-lg bg-slate-50 px-3 py-2.5 text-slate-700">
          <div className="flex items-center gap-1.5 text-xs font-semibold"><FileEdit size={13} /> Bản nháp</div>
          <div className="mt-1 text-xl font-bold">{work.drafts}</div>
        </div>
        <button
          type="button"
          aria-pressed={pendingActive}
          onClick={() => setSelectedTab(MyWorkPanelTab.PENDING)}
          className={`rounded-lg bg-amber-50 px-3 py-2.5 text-left text-amber-900 transition hover:brightness-95 cursor-pointer ${pendingActive ? 'ring-2 ring-amber-400' : ''}`}
        >
          <div className="flex items-center gap-1.5 text-xs font-semibold"><Hourglass size={13} /> Chờ duyệt</div>
          <div className="mt-1 text-xl font-bold">{work.pending}</div>
        </button>
        <button
          type="button"
          aria-pressed={rejectedActive}
          onClick={() => setSelectedTab(MyWorkPanelTab.REJECTED)}
          className={`rounded-lg px-3 py-2.5 text-left transition hover:brightness-95 cursor-pointer ${rejectedTone} ${rejectedActive ? 'ring-2 ring-rose-400' : ''}`}
        >
          <div className="flex items-center gap-1.5 text-xs font-semibold"><AlertTriangle size={13} /> Cần sửa</div>
          <div className="mt-1 text-xl font-bold">{work.rejectedCount}</div>
        </button>
      </div>
      {activeTab === MyWorkPanelTab.REJECTED && <MyWorkRejectedList items={work.rejected} />}
      {activeTab === MyWorkPanelTab.PENDING && <MyWorkPendingList items={pendingItems} />}
    </div>
  );
}

// --- ContentStockCard ---
const CONTENT_META: Record<DashboardContentType, { label: string; route: string }> = {
  [DashboardContentType.ARTICLE]: { label: 'Bài viết', route: APP_ROUTES.ARTICLES.LIST },
  [DashboardContentType.LESSON]: { label: 'Bài học', route: APP_ROUTES.CURRICULUM },
  [DashboardContentType.TIMELINE]: { label: TIMELINE_LABEL, route: APP_ROUTES.TIMELINES.LIST },
  [DashboardContentType.QUIZ]: { label: 'Đề thi', route: APP_ROUTES.QUIZZES },
};

/** Thứ tự + màu từng đoạn trên thanh trạng thái. */
const STATUS_SEGMENTS: { status: ContentStatus; color: string }[] = [
  { status: ContentStatus.PUBLISHED, color: 'bg-emerald-500' },
  { status: ContentStatus.PENDING_REVIEW, color: 'bg-amber-400' },
  { status: ContentStatus.DRAFT, color: 'bg-slate-400' },
  { status: ContentStatus.REJECTED, color: 'bg-rose-500' },
  { status: ContentStatus.ARCHIVED, color: 'bg-slate-200' },
];

export function ContentStockCard({ stat }: { stat: ContentStat }) {
  const meta = CONTENT_META[stat.type];
  const byStatus = stat.byStatus;
  return (
    <Link href={meta.route} className={`${card} block hover:border-slate-300`}>
      <div className="text-xs font-semibold text-slate-500">{meta.label}</div>
      <div className="mt-1 text-2xl font-bold text-slate-900">{stat.total}</div>
      {byStatus ? (
        <>
          <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-slate-100">
            {stat.total > 0 &&
              STATUS_SEGMENTS.filter(({ status }) => byStatus[status] > 0).map(({ status, color }) => (
                <div key={status} className={color} style={{ width: `${(byStatus[status] / stat.total) * 100}%` }} />
              ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-slate-500">
            {STATUS_SEGMENTS.filter(({ status }) => byStatus[status] > 0).map(({ status, color }) => (
              <span key={status} className="inline-flex items-center gap-1">
                <span className={`h-2 w-2 rounded-full ${color}`} /> {STATUS_LABEL_MAP[status]} {byStatus[status]}
              </span>
            ))}
          </div>
        </>
      ) : (
        <p className="mt-3 text-[11px] text-slate-400">Tổng số đề thi trong kho luyện tập &amp; lộ trình.</p>
      )}
    </Link>
  );
}

// --- RecentActivityTable ---
const ACTIVITY_META: Record<DashboardActivityType, { label: string; route: (id: string) => string }> = {
  [DashboardActivityType.ARTICLE]: { label: 'Bài viết', route: APP_ROUTES.ARTICLES.DETAIL },
  [DashboardActivityType.LESSON]: { label: 'Bài học', route: APP_ROUTES.LESSONS.DETAIL },
  [DashboardActivityType.TIMELINE]: { label: TIMELINE_LABEL, route: APP_ROUTES.TIMELINES.DETAIL },
  [DashboardActivityType.TOPIC]: { label: 'Chủ đề', route: APP_ROUTES.TOPICS.DETAIL },
};
const ALL_ACTIVITY_TYPES = 'ALL';

export function RecentActivityTable({
  items,
  isReviewer = false,
}: {
  items: RecentActivityItem[];
  isReviewer?: boolean;
}) {
  const [filter, setFilter] = useState<DashboardActivityType | typeof ALL_ACTIVITY_TYPES>(ALL_ACTIVITY_TYPES);
  const visibleTypes = Object.values(DashboardActivityType).filter(
    (type) => isReviewer || type !== DashboardActivityType.TOPIC,
  );
  const activeFilter =
    !isReviewer && filter === DashboardActivityType.TOPIC ? ALL_ACTIVITY_TYPES : filter;
  const scopedItems = isReviewer
    ? items
    : items.filter((i) => i.type !== DashboardActivityType.TOPIC);
  const shown =
    activeFilter === ALL_ACTIVITY_TYPES
      ? scopedItems
      : scopedItems.filter((i) => i.type === activeFilter);
  const chip = (active: boolean) =>
    `rounded-full px-2.5 py-1 text-xs font-semibold cursor-pointer ${active ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`;

  const heading = isReviewer
    ? 'Cập nhật gần đây'
    : 'Cập nhật gần đây của bạn';

  return (
    <div className={card}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className={sectionTitle}>{heading}</h3>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" onClick={() => setFilter(ALL_ACTIVITY_TYPES)} className={chip(activeFilter === ALL_ACTIVITY_TYPES)}>Tất cả</button>
          {visibleTypes.map((type) => (
            <button key={type} type="button" onClick={() => setFilter(type)} className={chip(activeFilter === type)}>
              {ACTIVITY_META[type].label}
            </button>
          ))}
        </div>
      </div>
      {shown.length === 0 ? (
        <p className="mt-4 rounded-lg bg-slate-50 py-8 text-center text-sm text-slate-500">Chưa có cập nhật nào.</p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                <th className="py-2 pr-3">Nội dung</th>
                <th className="py-2 pr-3">Loại</th>
                <th className="py-2 pr-3">Trạng thái</th>
                {isReviewer && <th className="py-2 pr-3">Người tạo</th>}
                <th className="py-2">Cập nhật</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((item) => (
                <tr key={`${item.type}-${item.id}`} className="border-b border-slate-50 last:border-b-0">
                  <td className="py-2.5 pr-3">
                    <Link href={ACTIVITY_META[item.type].route(item.id)} className="font-semibold text-slate-900 hover:text-[#8B261E]">
                      {item.title}
                    </Link>
                  </td>
                  <td className="py-2.5 pr-3 text-xs text-slate-600">{ACTIVITY_META[item.type].label}</td>
                  <td className="py-2.5 pr-3">
                    <Badge tone={STATUS_TONE_MAP[item.status]}>{STATUS_LABEL_MAP[item.status]}</Badge>
                  </td>
                  {isReviewer && (
                    <td className="py-2.5 pr-3 text-xs text-slate-600">{item.authorName}</td>
                  )}
                  <td className="py-2.5 text-xs text-slate-500">{new Date(item.updatedAt).toLocaleDateString('vi-VN')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// --- Merged from DashboardView.tsx ---
const QUICK_ACTIONS = [
  { label: 'Viết bài', href: APP_ROUTES.ARTICLES.CREATE, icon: PenLine, resource: CmsResource.ARTICLE },
  { label: 'Soạn bài học', href: APP_ROUTES.LESSONS.CREATE, icon: BookOpen, resource: CmsResource.LESSON },
  { label: 'Tạo đề thi', href: APP_ROUTES.QUIZZES, icon: ClipboardList, resource: CmsResource.QUIZ },
  { label: 'Tạo dòng thời gian', href: APP_ROUTES.TIMELINES.CREATE, icon: GitCommitVertical, resource: CmsResource.TIMELINE },
];

export function DashboardView() {
  const [data, setData] = useState<DashboardOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const access = useCmsAccess();
  const isSuperAdmin = access.user?.role === USER_ROLE.SUPERADMIN;
  const isReviewer =
    access.user?.role === USER_ROLE.ADMIN ||
    access.user?.role === USER_ROLE.SUPERADMIN;
  const canReview = access.can(CmsAction.READ, CmsResource.REVIEW_QUEUE);
  const showPersonalRow = canReview || !isSuperAdmin;
  const contentStockHeading = isReviewer
    ? 'Kho nội dung xuất bản & chờ duyệt'
    : 'Kho nội dung công khai';
  const visibleQuickActions = QUICK_ACTIONS.filter(({ resource }) =>
    access.can(CmsAction.CREATE, resource),
  );

  const load = useCallback(() => {
    setLoading(true);
    DashboardApiService.getOverview()
      .then((res) => {
        setData(res);
        setError(null);
      })
      .catch((err) => setError(extractErrorMessage(err, 'Không tải được số liệu tổng quan.')))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  if (loading && !data) {
    return (
      <div className="grid gap-4 md:grid-cols-2" aria-busy="true">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-32 animate-pulse rounded-xl border border-slate-200 bg-white" />
        ))}
      </div>
    );
  }

  if (error && !data) {
    return (
      <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-800">
        {error}
        <button type="button" onClick={load} className="ml-2 font-bold underline cursor-pointer">Thử lại</button>
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {visibleQuickActions.map(({ label, href, icon: Icon }) => (
            <Link key={label} href={href} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:border-slate-300 hover:bg-slate-50">
              <Icon size={15} className="text-[#8B261E]" /> {label}
            </Link>
          ))}
        </div>
        <button type="button" onClick={load} disabled={loading} className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 disabled:opacity-50 cursor-pointer">
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> Làm mới
        </button>
      </div>

      {showPersonalRow && (
        <section className={`grid gap-4 ${canReview && !isSuperAdmin ? 'lg:grid-cols-2' : ''}`}>
          {canReview && <ReviewQueueCard counts={data.reviewCounts} />}
          {!isSuperAdmin && <MyWorkCard work={data.myWork} />}
        </section>
      )}

      <section>
        <h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
          {contentStockHeading}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {data.contentStats.map((stat) => (
            <ContentStockCard key={stat.type} stat={stat} />
          ))}
        </div>
      </section>

      <RecentActivityTable items={data.recentActivities} isReviewer={isReviewer} />
    </div>
  );
}

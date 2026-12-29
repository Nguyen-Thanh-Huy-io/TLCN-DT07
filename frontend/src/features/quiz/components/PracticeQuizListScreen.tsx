'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowRight, HelpCircle, History, Search, Target, X } from 'lucide-react';
import { LearningWorkspaceShell } from '@/components/hisgo/LearningWorkspaceShell';
import {
  LearningSplitWorkspace,
  type LearningSidebarItem,
} from '@/components/hisgo/LearningSplitWorkspace';
import {
  ALL_TOPICS_ID,
  PRACTICE_TOPIC_PARAM,
  buildTopicFilterOptions,
  filterPracticeQuizzes,
  topicWithDescendants,
} from '@/features/quiz/utils/practice-quiz.helper';
import {
  QuizAttemptStatus,
  QuizGridSkeleton,
  QuizSelectorGrid,
  resolveQuizAttemptInfo,
} from '@/features/quiz/components/PracticeQuizParts';
import { AccountTabKey, accountTabRoute } from '@/features/account/components/AccountView';
import {
  LEARNING_ROUTES,
  PRACTICE_WORKSPACE_TAB_PARAM,
  PracticeWorkspaceTab,
} from '@/constants/routes';
import { useRouteScrollRestoration } from '@/hooks/useSmartBack';
import type { PracticeQuizItem } from '@/services/entities/quiz.service';
import type { PublicTopicRef } from '@/services/public/public-content.service';

const PRACTICE_SEARCH_PARAM = 'q';
const PRACTICE_STATUS_PARAM = 'trang-thai';
const PRACTICE_PAGE_PARAM = 'page';

enum QuizStatusFilter {
  ALL = 'all',
  NOT_PASSED = 'not_passed',
  PASSED = 'passed',
}

const QUIZ_STATUS_FILTER_OPTIONS: ReadonlyArray<{
  readonly key: QuizStatusFilter;
  readonly label: string;
}> = [
  { key: QuizStatusFilter.ALL, label: 'Tất cả' },
  { key: QuizStatusFilter.NOT_PASSED, label: 'Chưa đạt' },
  { key: QuizStatusFilter.PASSED, label: 'Đã đạt' },
];

export interface QuizListScreenProps {
  quizzes: PracticeQuizItem[];
  topicTree: PublicTopicRef[];
  loading: boolean;
  loadError: string | null;
  initialTopicId: string;
  isLoggedIn: boolean;
  bestQuizScores?: Record<string, number>;
  isQuizPassed: (quizId: string) => boolean;
  onOpenQuiz: (quizId: string) => void;
  onTabChange: (tab: PracticeWorkspaceTab) => void;
}

function resolveStatusFilter(raw: string | null): QuizStatusFilter {
  if (raw && Object.values<string>(QuizStatusFilter).includes(raw)) {
    return raw as QuizStatusFilter;
  }
  return QuizStatusFilter.ALL;
}

function syncPracticeListUrl(
  selectedTopicId: string,
  filterQuery: string,
  statusFilter: QuizStatusFilter,
  listPage: number,
) {
  if (typeof window === 'undefined') return;
  const params = new URLSearchParams(window.location.search);
  const currentTabParam = params.get(PRACTICE_WORKSPACE_TAB_PARAM);
  if (currentTabParam && currentTabParam !== PracticeWorkspaceTab.QUIZZES) return;
  params.delete('quizId');
  if (selectedTopicId !== ALL_TOPICS_ID) params.set(PRACTICE_TOPIC_PARAM, selectedTopicId);
  else params.delete(PRACTICE_TOPIC_PARAM);
  if (filterQuery.trim()) params.set(PRACTICE_SEARCH_PARAM, filterQuery.trim());
  else params.delete(PRACTICE_SEARCH_PARAM);
  if (statusFilter !== QuizStatusFilter.ALL) params.set(PRACTICE_STATUS_PARAM, statusFilter);
  else params.delete(PRACTICE_STATUS_PARAM);
  if (listPage > 1) params.set(PRACTICE_PAGE_PARAM, String(listPage));
  else params.delete(PRACTICE_PAGE_PARAM);

  const qs = params.toString();
  const nextUrl = qs ? `${LEARNING_ROUTES.PRACTICE}?${qs}` : LEARNING_ROUTES.PRACTICE;
  const currentUrl = `${window.location.pathname}${window.location.search}`;
  if (nextUrl !== currentUrl) {
    window.history.replaceState(null, '', nextUrl);
  }
}

export function QuizListScreen({
  quizzes,
  topicTree,
  loading,
  loadError,
  initialTopicId,
  isLoggedIn,
  bestQuizScores,
  isQuizPassed,
  onOpenQuiz,
  onTabChange,
}: QuizListScreenProps) {
  const urlSearchParams = useSearchParams();
  const [filterQuery, setFilterQuery] = useState(
    () => urlSearchParams.get(PRACTICE_SEARCH_PARAM) ?? '',
  );
  const [selectedTopicId, setSelectedTopicId] = useState(initialTopicId);
  const [statusFilter, setStatusFilter] = useState<QuizStatusFilter>(() =>
    resolveStatusFilter(urlSearchParams.get(PRACTICE_STATUS_PARAM)),
  );
  const [listPage, setListPage] = useState(() => {
    const parsed = Number(urlSearchParams.get(PRACTICE_PAGE_PARAM));
    return Number.isFinite(parsed) && parsed >= 1 ? Math.trunc(parsed) : 1;
  });

  useRouteScrollRestoration(LEARNING_ROUTES.PRACTICE, !loading);

  useEffect(() => {
    syncPracticeListUrl(selectedTopicId, filterQuery, statusFilter, listPage);
  }, [selectedTopicId, filterQuery, statusFilter, listPage]);

  const handleFilterQueryChange = (nextQuery: string) => {
    setFilterQuery(nextQuery);
    setListPage(1);
  };
  const handleSelectTopic = (nextTopicId: string) => {
    setSelectedTopicId(nextTopicId);
    setListPage(1);
  };
  const handleSelectStatus = (nextStatus: QuizStatusFilter) => {
    setStatusFilter(nextStatus);
    setListPage(1);
  };
  const clearAllFilters = () => {
    setSelectedTopicId(ALL_TOPICS_ID);
    setFilterQuery('');
    setStatusFilter(QuizStatusFilter.ALL);
    setListPage(1);
  };

  const topics = useMemo(() => buildTopicFilterOptions(topicTree, quizzes), [topicTree, quizzes]);
  const topicFilteredQuizzes = useMemo(() => {
    const topicIds = selectedTopicId === ALL_TOPICS_ID ? null : topicWithDescendants(topicTree, selectedTopicId);
    return filterPracticeQuizzes(quizzes, { query: filterQuery, topicIds });
  }, [quizzes, topicTree, filterQuery, selectedTopicId]);

  const filteredQuizzes = useMemo(() => {
    if (!isLoggedIn || statusFilter === QuizStatusFilter.ALL) return topicFilteredQuizzes;
    return topicFilteredQuizzes.filter((quiz) => {
      const attempt = resolveQuizAttemptInfo(quiz, bestQuizScores, isQuizPassed);
      const isPassed = attempt.status === QuizAttemptStatus.PASSED;
      return statusFilter === QuizStatusFilter.PASSED ? isPassed : !isPassed;
    });
  }, [topicFilteredQuizzes, isLoggedIn, statusFilter, bestQuizScores, isQuizPassed]);

  const passedCount = useMemo(
    () =>
      isLoggedIn
        ? quizzes.filter(
            (q) =>
              resolveQuizAttemptInfo(q, bestQuizScores, isQuizPassed).status ===
              QuizAttemptStatus.PASSED,
          ).length
        : 0,
    [isLoggedIn, quizzes, bestQuizScores, isQuizPassed],
  );

  const renderBody = () => {
    if (loading) return <QuizGridSkeleton />;
    if (loadError) {
      return (
        <div role="alert" className="p-10 text-center bg-white rounded-2xl border border-rose-200">
          <HelpCircle size={40} className="mx-auto text-rose-300 mb-3" />
          <p className="text-sm font-medium text-rose-700">{loadError}</p>
        </div>
      );
    }
    if (quizzes.length === 0) {
      return (
        <div className="p-10 text-center bg-white rounded-2xl border border-stone-200">
          <HelpCircle size={40} className="mx-auto text-stone-300 mb-3" />
          <p className="text-sm font-medium text-stone-700">Chưa có đề luyện tập nào.</p>
        </div>
      );
    }
    return (
      <QuizSelectorGrid
        quizzes={filteredQuizzes}
        resetKey={`${filterQuery}::${selectedTopicId}::${statusFilter}`}
        initialPage={listPage}
        onPageChange={setListPage}
        onOpenQuiz={onOpenQuiz}
        bestQuizScores={isLoggedIn ? bestQuizScores : undefined}
        isQuizPassed={isLoggedIn ? isQuizPassed : undefined}
        onClearFilters={clearAllFilters}
      />
    );
  };

  const handleStartRandomQuiz = () => {
    const pool = filteredQuizzes.length > 0 ? filteredQuizzes : quizzes;
    if (pool.length === 0) return;
    const randomIndex = Math.floor(Math.random() * pool.length);
    onOpenQuiz(pool[randomIndex].id);
  };

  const sidebarItems = useMemo<LearningSidebarItem[]>(() => {
    const allEntry: LearningSidebarItem = {
      id: ALL_TOPICS_ID,
      indexLabel: '00',
      title: 'Tất cả chuyên đề',
      subtitle: `${quizzes.length} đề luyện tập`,
    };
    const topicEntries: LearningSidebarItem[] = topics.map((t, idx) => ({
      id: t.id,
      indexLabel: String(idx + 1).padStart(2, '0'),
      title: t.name,
      subtitle: `${t.count} đề thi`,
    }));
    return [allEntry, ...topicEntries];
  }, [quizzes.length, topics]);

  const activeTopicIndex = sidebarItems.findIndex((i) => i.id === selectedTopicId);
  const activeSidebarItem = sidebarItems[activeTopicIndex] ?? sidebarItems[0];
  const totalQuestions = useMemo(
    () => filteredQuizzes.reduce((sum, q) => sum + (q.questions?.length ?? 0), 0),
    [filteredQuizzes],
  );

  return (
    <LearningWorkspaceShell
      icon={Target}
      eyebrow="Lộ trình khảo thí & ôn luyện"
      title="Đề thi & Luyện tập"
      description="Chọn chuyên đề lịch sử bên trái, làm bài trắc nghiệm bấm giờ (tự lưu nháp khi tải lại trang) và xem giải thích chi tiết."
      requireAuth={false}
      activeTab={PracticeWorkspaceTab.QUIZZES}
      onTabChange={onTabChange}
      headerAction={
        isLoggedIn ? (
          <Link
            href={accountTabRoute(AccountTabKey.HISTORY)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#D4AE67]/45 bg-black/25 px-3.5 py-1.5 text-xs font-bold text-[#FFF6E3] transition hover:bg-white/15"
          >
            <History size={14} className="text-[#E7C77E]" />
            <span>Lịch sử làm bài</span>
          </Link>
        ) : undefined
      }
    >
      <LearningSplitWorkspace
        sidebarEyebrow="Đề thi theo chuyên đề"
        sidebarTitle="Chọn phần học"
        sidebarSubtitle={`${topics.length} chuyên đề · ${quizzes.length} đề thi`}
        sidebarItems={sidebarItems}
        activeSidebarId={selectedTopicId}
        onSelectSidebar={handleSelectTopic}
        stageEyebrow={
          selectedTopicId === ALL_TOPICS_ID
            ? 'TỔNG HỢP ĐỀ LUYỆN TẬP'
            : `PHẦN ${activeSidebarItem?.indexLabel ?? '01'} · ${activeSidebarItem?.title ?? ''}`
        }
        kpiStats={[
          { value: `${filteredQuizzes.length}/${quizzes.length}`, label: 'đề thi' },
          ...(isLoggedIn
            ? [{ value: `${passedCount}/${quizzes.length}`, label: 'đề đã đạt' }]
            : [{ value: `${totalQuestions}`, label: 'câu hỏi' }]),
        ]}
        stageAction={
          selectedTopicId !== ALL_TOPICS_ID ? (
            <button
              type="button"
              onClick={clearAllFilters}
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#DFD1B8] bg-[#FAF5EA] px-3.5 py-2 text-xs font-bold text-[#7A1F24] transition hover:bg-[#F2E7CF]"
            >
              <span>Toàn bộ đề</span>
              <ArrowRight size={13} />
            </button>
          ) : undefined
        }
        heroBanner={
          !loading && quizzes.length > 0
            ? {
                title:
                  selectedTopicId === ALL_TOPICS_ID
                    ? 'Thi tổng hợp ngẫu nhiên'
                    : `Luyện nhanh: ${activeSidebarItem?.title ?? ''}`,
                description:
                  'Hệ thống chọn ngay một đề tiêu biểu trong chuyên đề đang xem, có đồng hồ tính giờ và tự lưu đáp án.',
                ctaLabel: 'Làm bài thi',
                onCtaClick: handleStartRandomQuiz,
                ctaDisabled: filteredQuizzes.length === 0,
              }
            : null
        }
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2.5">
          <div className="relative min-w-[220px] flex-1">
            <Search
              size={15}
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[#6E5D4C]"
            />
            <input
              type="search"
              value={filterQuery}
              onChange={(e) => handleFilterQueryChange(e.target.value)}
              disabled={loading || Boolean(loadError)}
              placeholder="Tìm nhanh tên đề thi hoặc chuyên đề..."
              aria-label="Tìm nhanh đề thi"
              className="min-h-[42px] w-full rounded-xl border border-[#DFD1B8] bg-[#FAF6EC] py-2 pr-9 pl-9 text-xs text-[#2D1A10] placeholder:text-[#6E5D4C] focus:border-[#7A1F24] focus:bg-white focus:outline-none"
            />
            {filterQuery && (
              <button
                type="button"
                onClick={() => handleFilterQueryChange('')}
                aria-label="Xóa từ khóa tìm đề"
                className="absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded-full p-1 text-[#6E5D4C] hover:bg-[#EAE0CC]"
              >
                <X size={13} />
              </button>
            )}
          </div>

          {isLoggedIn && !loading && quizzes.length > 0 && (
            <div
              role="group"
              aria-label="Lọc theo trạng thái làm bài"
              className="inline-flex min-h-[42px] items-center rounded-xl border border-[#DFD1B8] bg-[#FAF6EC] p-1"
            >
              {QUIZ_STATUS_FILTER_OPTIONS.map((opt) => {
                const active = statusFilter === opt.key;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => handleSelectStatus(opt.key)}
                    aria-pressed={active}
                    className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                      active
                        ? 'bg-[#7A1F24] text-[#FFF8EC] shadow-2xs'
                        : 'text-[#6E5D4C] hover:text-[#2D1A10]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
        {renderBody()}
      </LearningSplitWorkspace>
    </LearningWorkspaceShell>
  );
}

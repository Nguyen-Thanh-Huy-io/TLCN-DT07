'use client';

import React, { useEffect, useState, useMemo, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Header } from '@/components/hisgo/Header';
import { Footer } from '@/components/hisgo/Footer';
import { LearningWorkspaceShell } from '@/components/hisgo/LearningWorkspaceShell';
import {
  LearningSplitWorkspace,
  type LearningSidebarItem,
} from '@/components/hisgo/LearningSplitWorkspace';
import { useAuthSession } from '@/services/auth/use-auth-session';
import { isStaffRole } from '@/services/auth/public-auth.service';
import {
  ALL_TOPICS_ID,
  PRACTICE_TOPIC_PARAM,
  buildTopicFilterOptions,
  filterPracticeQuizzes,
  topicWithDescendants,
  topicLabelOf,
} from '@/features/quiz/utils/practice-quiz.helper';
import {
  EXAM_QUESTIONS_PER_PAGE,
  ExamMobileBar,
  ExamPaginationBar,
  ExamQuestionFilter,
  PracticeExamDialog,
  PracticeExamSidebar,
  PracticeQuestionCard,
  QuizAttemptStatus,
  QuizBriefingCard,
  QuizGridSkeleton,
  QuizSelectorGrid,
  resolveQuizAttemptInfo,
} from '@/features/quiz/components/PracticeQuizParts';
import { useLessonProgress } from '@/features/public-curriculum/components/hub/LessonQuizIslands';
import { QuizStatisticsModal } from '@/features/quiz/components/QuizStatisticsModal';
import {
  QuizBriefingAttemptsCard,
  QuizSidebarAttemptsList,
} from '@/features/quiz/components/QuizMyAttemptsPanel';
import { QuizAttemptReviewModal } from '@/features/account/components/QuizAttemptReviewModal';
import { useQuizAttemptHistory } from '@/features/quiz/hooks/useQuizAttemptHistory';
import {
  DEFAULT_TIME_LIMIT_MINUTES,
  usePracticeExam,
  type PracticeExam,
} from '@/features/quiz/facades/usePracticeExam';
import { normalizeQuizQuestionForDisplay } from '@/features/public-curriculum/strategies/public-curriculum.strategies';
import { QuizApiService, type PracticeQuizItem } from '@/services/entities/quiz.service';
import { extractErrorMessage } from '@/services/api';
import { fetchTopics, type PublicTopicRef } from '@/services/public/public-content.service';
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, Clock, Compass, HelpCircle, History, Layers, Network, Search, Target, Trophy, X } from 'lucide-react';
import { AccountTabKey, accountTabRoute } from '@/features/account/components/AccountView';
import {
  LEARNING_ROUTES,
  PRACTICE_WORKSPACE_TAB_PARAM,
  PracticeWorkspaceTab,
  practiceWorkspaceRoute,
} from '@/constants/routes';
import { FlashcardsSection } from '@/features/flashcards/components/FlashcardsSection';
import { MindmapsSection } from '@/features/mindmap/components/MindmapsSection';
import { EcosystemBridgeFacade } from '@/services/navigation/ecosystem-bridge.facade';
import {
  sanitizeInternalReturnUrl,
  saveRouteScroll,
} from '@/utils/navigation-state.util';
import { useRouteScrollRestoration } from '@/hooks/useSmartBack';

const PRACTICE_SEARCH_PARAM = 'q';
const PRACTICE_STATUS_PARAM = 'trang-thai';
const PRACTICE_PAGE_PARAM = 'page';

function resolvePracticeTab(rawTab: string | null): PracticeWorkspaceTab {
  if (rawTab === PracticeWorkspaceTab.FLASHCARDS) return PracticeWorkspaceTab.FLASHCARDS;
  if (rawTab === PracticeWorkspaceTab.MINDMAPS) return PracticeWorkspaceTab.MINDMAPS;
  return PracticeWorkspaceTab.QUIZZES;
}

interface CurriculumReturnContext {
  readonly href: string;
  readonly backLabel: string;
  readonly passCtaLabel: string;
  readonly failCtaLabel: string;
  readonly mobileLabel: string;
}

/**
 * Chỉ kích hoạt khi người học đi từ Chặng học / Chuyên đề sang làm bài (có `returnTo` trên URL).
 * Khi bấm thẳng vào `/luyen-tap`, hàm trả về `null` và không hiển thị bất kỳ nút quay lại lộ trình nào.
 */
function resolveReturnContext(returnToUrl: string | null): CurriculumReturnContext | null {
  if (!returnToUrl) return null;
  if (returnToUrl.includes('tab=chuyen-de')) {
    return {
      href: returnToUrl,
      backLabel: 'Quay lại Chuyên đề',
      passCtaLabel: 'Quay lại Chuyên đề · Học tiếp',
      failCtaLabel: 'Quay lại Chuyên đề ôn bài',
      mobileLabel: 'Về Chuyên đề',
    };
  }
  if (returnToUrl.startsWith(LEARNING_ROUTES.CURRICULUM)) {
    return {
      href: returnToUrl,
      backLabel: 'Quay lại Chặng học',
      passCtaLabel: 'Quay lại Chặng học · Học tiếp',
      failCtaLabel: 'Quay lại Chặng học ôn bài',
      mobileLabel: 'Về Chặng học',
    };
  }
  return {
    href: returnToUrl,
    backLabel: 'Quay lại lộ trình học',
    passCtaLabel: 'Quay lại lộ trình học tiếp',
    failCtaLabel: 'Quay lại lộ trình học',
    mobileLabel: 'Về lộ trình',
  };
}

/** Khớp với DEFAULT_QUIZ_PASSING_SCORE_PERCENT ở backend/src/quiz/quiz.constant.ts — chỉ dùng khi dữ liệu cũ thiếu trường này. */
const DEFAULT_PASSING_SCORE_PERCENT = 80;

const questionBoxId = (index: number) => `question-box-${index}`;
const scrollToTop = () => window.scrollTo({ top: 0 });

export default function LuyenTapPage() {
  return (
    <Suspense fallback={null}>
      <LuyenTapContent />
    </Suspense>
  );
}

/** Hai màn: chọn đề (danh sách) và làm bài (chuẩn bị → làm → kết quả) của một đề. */
function LuyenTapContent() {
  const router = useRouter();
  const sessionUser = useAuthSession();
  const isStaff = isStaffRole(sessionUser?.role);
  const { bestQuizScores, isQuizPassed } = useLessonProgress();
  const searchParams = useSearchParams();
  const initialTopicId = searchParams.get(PRACTICE_TOPIC_PARAM) || ALL_TOPICS_ID;
  const initialQuizId = searchParams.get('quizId');
  const activeWorkspaceTab = resolvePracticeTab(searchParams.get(PRACTICE_WORKSPACE_TAB_PARAM));
  const returnToUrl = sanitizeInternalReturnUrl(searchParams.get('returnTo'));
  const returnContext = useMemo(() => resolveReturnContext(returnToUrl), [returnToUrl]);

  const [quizzes, setQuizzes] = useState<PracticeQuizItem[]>([]);
  const [directQuiz, setDirectQuiz] = useState<PracticeQuizItem | null>(null);
  const [directQuizLoading, setDirectQuizLoading] = useState(false);
  const [topicTree, setTopicTree] = useState<PublicTopicRef[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeQuizId, setActiveQuizId] = useState<string | null>(initialQuizId);
  const [showStatsModal, setShowStatsModal] = useState(false);

  // Đã đăng nhập thì lượt làm gắn tài khoản (server lấy từ token); khách mới cần tự nhập tên.
  const accountName = sessionUser ? sessionUser.displayName || sessionUser.username : null;
  const [guestName, setGuestName] = useState('');

  useEffect(() => {
    Promise.all([
      QuizApiService.getPracticeQuizzes(),
      // Cây chủ đề chỉ để lọc; lỗi thì ô lọc rơi về danh sách phẳng các chủ đề gắn ở đề.
      fetchTopics().catch((): PublicTopicRef[] => []),
    ])
      .then(([quizList, topicList]) => {
        setQuizzes(quizList);
        setTopicTree(topicList);
      })
      .catch((err) => setLoadError(extractErrorMessage(err, 'Không tải được danh sách đề luyện tập.')))
      .finally(() => setLoading(false));
  }, []);

  const listedActiveQuiz = quizzes.find((q) => q.id === activeQuizId);

  useEffect(() => {
    if (!activeQuizId || listedActiveQuiz) {
      return;
    }
    let alive = true;
    void Promise.resolve().then(() => {
      if (!alive) return;
      setDirectQuizLoading(true);
      QuizApiService.getPublicQuizById(activeQuizId)
        .then((item) => {
          if (alive) setDirectQuiz(item);
        })
        .catch(() => {
          if (alive) setDirectQuiz(null);
        })
        .finally(() => {
          if (alive) setDirectQuizLoading(false);
        });
    });
    return () => {
      alive = false;
    };
  }, [activeQuizId, listedActiveQuiz]);

  const activeQuiz = listedActiveQuiz ?? (directQuiz?.id === activeQuizId ? directQuiz : undefined);
  // Đề công khai không có đáp án; chuẩn hoá để hiển thị (trường đáp án để trống tới khi nộp bài).
  const briefingQuestions = useMemo(
    () => (activeQuiz?.questions ?? []).map(normalizeQuizQuestionForDisplay),
    [activeQuiz],
  );

  const exam = usePracticeExam({
    quiz: activeQuiz,
    briefingQuestions,
    guestLearnerName: accountName ? undefined : guestName.trim() || undefined,
  });

  const openQuiz = (quizId: string) => {
    saveRouteScroll(LEARNING_ROUTES.PRACTICE);
    setActiveQuizId(quizId);
    exam.reset(false);
    const params = new URLSearchParams(
      typeof window !== 'undefined' ? window.location.search : searchParams.toString(),
    );
    params.set('quizId', quizId);
    router.replace(`${LEARNING_ROUTES.PRACTICE}?${params.toString()}`, { scroll: false });
    scrollToTop();
  };

  const backToList = () => {
    if (returnContext) {
      exam.confirmDiscard(() => router.push(returnContext.href), returnContext.backLabel);
      return;
    }
    exam.confirmDiscard(() => {
      setActiveQuizId(null);
      exam.reset(true);
      const params = new URLSearchParams(
        typeof window !== 'undefined' ? window.location.search : searchParams.toString(),
      );
      params.delete('quizId');
      const qs = params.toString();
      router.replace(qs ? `${LEARNING_ROUTES.PRACTICE}?${qs}` : LEARNING_ROUTES.PRACTICE, {
        scroll: false,
      });
    }, 'Về danh sách đề');
  };

  const handleSwitchWorkspaceTab = (nextTab: PracticeWorkspaceTab) => {
    if (nextTab === activeWorkspaceTab && !activeQuiz) return;
    const navigateToTab = () => {
      setActiveQuizId(null);
      exam.reset(true);
      router.replace(practiceWorkspaceRoute(nextTab), { scroll: false });
    };
    if (activeQuiz && exam.examStarted && !exam.submitted) {
      exam.confirmDiscard(navigateToTab, 'Chuyển công cụ học tập');
      return;
    }
    navigateToTab();
  };

  if (activeWorkspaceTab === PracticeWorkspaceTab.FLASHCARDS) {
    return (
      <LearningWorkspaceShell
        icon={Layers}
        eyebrow="Học tập · Ghi nhớ chủ động SM-2"
        title="Thẻ ghi nhớ Lịch sử"
        description="Tổ chức bộ thẻ theo chuyên đề, ôn tập lặp lại ngắt quãng theo thuật toán SM-2 và tự động sinh thẻ bằng AI từ câu làm sai hoặc ghi chú."
        activeTab={PracticeWorkspaceTab.FLASHCARDS}
        onTabChange={handleSwitchWorkspaceTab}
      >
        <FlashcardsSection />
      </LearningWorkspaceShell>
    );
  }

  if (activeWorkspaceTab === PracticeWorkspaceTab.MINDMAPS) {
    return (
      <LearningWorkspaceShell
        icon={Network}
        eyebrow="Học tập · Hệ thống hoá tri thức"
        title="Sơ đồ tư duy Lịch sử"
        description="Phác thảo mạch sự kiện, nguyên nhân – kết quả theo nhiều cấu trúc trực quan, mở rộng nhánh bằng AI và luyện nhớ chủ động ngay trên Canvas."
        activeTab={PracticeWorkspaceTab.MINDMAPS}
        onTabChange={handleSwitchWorkspaceTab}
      >
        <MindmapsSection />
      </LearningWorkspaceShell>
    );
  }

  if (!activeQuiz) {
    if (activeQuizId && (loading || (!listedActiveQuiz && directQuizLoading))) {
      return (
        <div className="min-h-screen bg-[#FAF7F2] flex flex-col font-[family-name:var(--font-body)] text-stone-800">
          <Header activeTab="quiz" />
          <main className="flex-1 max-w-4xl mx-auto px-4 py-10 w-full">
            <QuizGridSkeleton />
          </main>
          <Footer />
        </div>
      );
    }
    return (
      <>
        <QuizListScreen
          quizzes={quizzes}
          topicTree={topicTree}
          loading={loading}
          loadError={loadError}
          initialTopicId={initialTopicId}
          isLoggedIn={Boolean(sessionUser)}
          bestQuizScores={bestQuizScores}
          isQuizPassed={isQuizPassed}
          onOpenQuiz={openQuiz}
          onTabChange={handleSwitchWorkspaceTab}
        />
        <PracticeExamDialog dialog={exam.dialog} onClose={exam.closeDialog} />
      </>
    );
  }

  return (
    <div
      data-exam-active={!exam.submitted ? 'true' : undefined}
      className="min-h-screen bg-[#FAF7F2] flex flex-col font-[family-name:var(--font-body)] text-stone-800"
    >
      <Header activeTab="quiz" />

      <main className="flex-1 max-w-6xl mx-auto px-4 pt-6 pb-28 lg:pb-10 w-full">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={backToList}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-stone-600 hover:text-[#8B261E] cursor-pointer"
          >
            <ArrowLeft size={16} />{' '}
            {returnContext ? returnContext.backLabel : 'Danh sách đề'}
          </button>

          {exam.submitted && returnContext && (
            <Link
              href={returnContext.href}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-800"
            >
              <CheckCircle2 size={15} /> {returnContext.passCtaLabel}{' '}
              <ArrowRight size={14} />
            </Link>
          )}
        </div>
        <PracticeExamStage
          key={activeQuiz.id}
          quiz={activeQuiz}
          exam={exam}
          accountName={accountName}
          isLoggedIn={Boolean(sessionUser)}
          bestQuizScore={bestQuizScores?.[activeQuiz.id] ?? null}
          guestName={guestName}
          onGuestNameChange={setGuestName}
          isStaff={isStaff}
          returnContext={returnContext}
          onOpenStatistics={() => setShowStatsModal(true)}
        />
      </main>

      <QuizStatisticsModal
        isOpen={showStatsModal}
        onClose={() => setShowStatsModal(false)}
        quizId={activeQuiz.id}
        quizTitle={activeQuiz.title}
      />

      <PracticeExamDialog dialog={exam.dialog} onClose={exam.closeDialog} />

      <Footer />
    </div>
  );
}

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

interface QuizListScreenProps {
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

function QuizListScreen({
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
        onClearFilters={() => {
          setFilterQuery('');
          setSelectedTopicId(ALL_TOPICS_ID);
          setStatusFilter(QuizStatusFilter.ALL);
          setListPage(1);
        }}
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
              onClick={() => {
                setSelectedTopicId(ALL_TOPICS_ID);
                setFilterQuery('');
                setStatusFilter(QuizStatusFilter.ALL);
                setListPage(1);
              }}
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

interface PracticeExamStageProps {
  quiz: PracticeQuizItem;
  exam: PracticeExam;
  accountName: string | null;
  isLoggedIn: boolean;
  bestQuizScore: number | null;
  guestName: string;
  onGuestNameChange: (name: string) => void;
  isStaff: boolean;
  returnContext: CurriculumReturnContext | null;
  onOpenStatistics: () => void;
}

function ExamReturnBanner({
  returnContext,
  scorePercent,
  passingScorePercent,
  correctCount,
  totalQuestions,
}: {
  readonly returnContext: CurriculumReturnContext;
  readonly scorePercent: number;
  readonly passingScorePercent: number;
  readonly correctCount: number;
  readonly totalQuestions: number;
}) {
  const passed = scorePercent >= passingScorePercent;
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 ${
        passed
          ? 'border-emerald-300 bg-emerald-50/80'
          : 'border-[#E2D5B8] bg-[#FAF6EA]'
      }`}
    >
      <div className="flex items-start gap-2.5 text-xs">
        {passed ? (
          <Trophy size={18} className="mt-0.5 shrink-0 text-emerald-700" />
        ) : (
          <BookOpen size={18} className="mt-0.5 shrink-0 text-[#7A1F24]" />
        )}
        <div>
          <strong className={passed ? 'font-bold text-emerald-900' : 'font-bold text-[#7A1F24]'}>
            {passed
              ? `Chúc mừng! Bạn đã đạt ${scorePercent}% (${correctCount}/${totalQuestions} câu đúng)`
              : `Bạn đạt ${scorePercent}% (cần tối thiểu ${passingScorePercent}% để qua bài)`}
          </strong>
          <p className={passed ? 'mt-0.5 text-emerald-800/90' : 'mt-0.5 text-[#5C4E3C]'}>
            {passed
              ? 'Tiến độ và quyền mở khóa trên lộ trình đã được tự động cập nhật.'
              : 'Bạn có thể xem lại câu sai bên dưới rồi làm lại, hoặc quay về ôn lại nội dung bài học.'}
          </p>
        </div>
      </div>

      <Link
        href={returnContext.href}
        className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold shadow-2xs transition ${
          passed
            ? 'bg-emerald-700 text-white hover:bg-emerald-800'
            : 'bg-[#7A1F24] text-[#FFF8EC] hover:bg-[#5E161A]'
        }`}
      >
        <span>{passed ? returnContext.passCtaLabel : returnContext.failCtaLabel}</span>
        <ArrowRight size={14} />
      </Link>
    </div>
  );
}

const EMPTY_FILTER_MESSAGE: Record<ExamQuestionFilter, string> = {
  [ExamQuestionFilter.ALL]: 'Không có câu hỏi nào trong đề này.',
  [ExamQuestionFilter.UNANSWERED]: 'Bạn đã trả lời tất cả câu hỏi!',
  [ExamQuestionFilter.FLAGGED]: 'Chưa có câu hỏi nào được ghim.',
};

function matchesActiveExamFilter(
  filter: ExamQuestionFilter,
  isAnswered: boolean,
  isFlagged: boolean,
): boolean {
  if (filter === ExamQuestionFilter.UNANSWERED) return !isAnswered;
  if (filter === ExamQuestionFilter.FLAGGED) return isFlagged;
  return true;
}

/** Màn chuẩn bị trước giờ làm, hoặc phòng thi (câu hỏi + bảng điều khiển) khi đã bắt đầu / đã nộp. */
function PracticeExamStage({
  quiz,
  exam,
  accountName,
  isLoggedIn,
  bestQuizScore,
  guestName,
  onGuestNameChange,
  isStaff,
  returnContext,
  onOpenStatistics,
}: PracticeExamStageProps) {
  const { questions, result, submitted } = exam;
  const timeLimitMinutes = quiz.timeLimitMinutes ?? DEFAULT_TIME_LIMIT_MINUTES;
  const passingScorePercent = quiz.passingScorePercent ?? DEFAULT_PASSING_SCORE_PERCENT;
  const attemptHistory = useQuizAttemptHistory({
    quizId: quiz.id,
    enabled: isLoggedIn,
    fallbackBestScore: bestQuizScore,
    refreshKey: result?.attemptId ?? null,
  });
  const [inspectingAttemptId, setInspectingAttemptId] = useState<string | null>(null);
  const [questionFilter, setQuestionFilter] = useState<ExamQuestionFilter>(ExamQuestionFilter.ALL);
  const [currentPage, setCurrentPage] = useState(1);
  const questionListRef = useRef<HTMLDivElement | null>(null);

  const passed = Boolean(result && result.scorePercent >= passingScorePercent);
  const questionIds = useMemo(() => questions.map((q) => q.id), [questions]);
  const isCorrectAt = (index: number) => Boolean(result?.results[questions[index]?.id]);
  const visibleQuestions = useMemo(
    () =>
      questions
        .map((question, index) => ({ question, index }))
        .filter(({ question, index }) => {
          if (submitted) return !exam.showWrongOnly || !result?.results[question.id];
          return matchesActiveExamFilter(
            questionFilter,
            Boolean(exam.answered[index]),
            exam.flaggedIds.has(question.id),
          );
        }),
    [questions, submitted, exam.showWrongOnly, result, questionFilter, exam.answered, exam.flaggedIds],
  );

  const totalPages = Math.max(1, Math.ceil(visibleQuestions.length / EXAM_QUESTIONS_PER_PAGE));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);
  const pageStartIndex = (safeCurrentPage - 1) * EXAM_QUESTIONS_PER_PAGE;
  const pagedQuestions = useMemo(
    () => visibleQuestions.slice(pageStartIndex, pageStartIndex + EXAM_QUESTIONS_PER_PAGE),
    [visibleQuestions, pageStartIndex],
  );
  const currentPageQuestionIndices = useMemo(
    () => new Set(pagedQuestions.map((entry) => entry.index)),
    [pagedQuestions],
  );
  const startItem = visibleQuestions.length > 0 ? pageStartIndex + 1 : 0;
  const endItem = Math.min(pageStartIndex + EXAM_QUESTIONS_PER_PAGE, visibleQuestions.length);

  const scrollQuestionListTop = () => {
    questionListRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handlePageChange = (nextPage: number) => {
    const bounded = Math.min(Math.max(1, nextPage), totalPages);
    setCurrentPage(bounded);
    scrollQuestionListTop();
  };

  const handleFilterChange = (nextFilter: ExamQuestionFilter) => {
    setQuestionFilter(nextFilter);
    setCurrentPage(1);
  };

  const toggleWrongOnly = () => {
    exam.setShowWrongOnly((prev) => !prev);
    setCurrentPage(1);
  };

  const handleResetExam = () => {
    setQuestionFilter(ExamQuestionFilter.ALL);
    setCurrentPage(1);
    exam.reset();
  };

  const handleJumpToQuestion = (index: number) => {
    let targetList = visibleQuestions;
    if (submitted && exam.showWrongOnly && isCorrectAt(index)) {
      exam.setShowWrongOnly(false);
      targetList = questions.map((question, idx) => ({ question, index: idx }));
    } else if (!submitted) {
      const targetQuestion = questions[index];
      const matchesCurrent =
        Boolean(targetQuestion) &&
        matchesActiveExamFilter(
          questionFilter,
          Boolean(exam.answered[index]),
          exam.flaggedIds.has(targetQuestion.id),
        );
      if (!matchesCurrent) {
        setQuestionFilter(ExamQuestionFilter.ALL);
        targetList = questions.map((question, idx) => ({ question, index: idx }));
      }
    }

    const posInList = targetList.findIndex((entry) => entry.index === index);
    const targetPage =
      posInList >= 0 ? Math.floor(posInList / EXAM_QUESTIONS_PER_PAGE) + 1 : 1;
    setCurrentPage(targetPage);

    // Đợi React vẽ lại trang chứa câu hỏi (hoặc bỏ lọc) rồi mới cuộn tới.
    setTimeout(() => {
      document.getElementById(questionBoxId(index))?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 0);
  };

  if (!exam.examStarted && !submitted) {
    return (
      <>
        <QuizBriefingCard
          quizTitle={quiz.title}
          topicName={topicLabelOf(quiz)}
          description={quiz.description}
          questionCount={questions.length}
          timeLimitMinutes={timeLimitMinutes}
          passingScorePercent={passingScorePercent}
          accountName={accountName}
          guestName={guestName}
          onGuestNameChange={onGuestNameChange}
          onStartExam={() => {
            setInspectingAttemptId(null);
            setQuestionFilter(ExamQuestionFilter.ALL);
            setCurrentPage(1);
            exam.start();
          }}
        />
        <QuizBriefingAttemptsCard
          quizId={quiz.id}
          isLoggedIn={isLoggedIn}
          history={attemptHistory}
          onInspectAttempt={setInspectingAttemptId}
        />
        <QuizAttemptReviewModal
          attemptId={inspectingAttemptId}
          onClose={() => setInspectingAttemptId(null)}
          hideRetryLink
        />
      </>
    );
  }

  return (
    <div className="grid lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-8 bg-white rounded-2xl border border-stone-200/90 shadow-sm overflow-hidden">
        <div className="p-5 md:p-6 bg-gradient-to-r from-stone-50 to-[#FAF7F2] border-b border-stone-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#8B261E]">
              {exam.showWrongOnly ? `Đang xem lại ${exam.wrongCount} câu sai` : topicLabelOf(quiz)}
            </p>
            <h1 className="text-lg md:text-xl font-serif font-bold text-stone-900 mt-0.5">{quiz.title}</h1>
          </div>

          <div className="flex items-center gap-2 text-xs font-semibold text-stone-500 bg-white px-3 py-1.5 rounded-lg border border-stone-200">
            <Clock size={14} className="text-[#8B261E]" />
            <span>{timeLimitMinutes} phút</span>
            <span>•</span>
            <span>Đạt: {passingScorePercent}%</span>
          </div>
        </div>

        <div ref={questionListRef} className="scroll-mt-24 p-5 md:p-6 space-y-6">
          {submitted && returnContext && result && (
            <ExamReturnBanner
              returnContext={returnContext}
              scorePercent={result.scorePercent}
              passingScorePercent={passingScorePercent}
              correctCount={result.correctCount}
              totalQuestions={questions.length}
            />
          )}

          {submitted && exam.wrongCount > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E2D5B8] bg-[#FAF6EA] p-4">
              <div className="text-xs">
                <strong className="font-bold text-[#7A1F24]">
                  Gợi ý củng cố sau bài thi ({exam.wrongCount} câu chưa chính xác)
                </strong>
                <p className="mt-0.5 text-[#5C4E3C]">
                  Chuyển các câu vừa nhầm thành bộ thẻ ghi nhớ SM-2 hoặc đọc lại bài giảng chủ đề này trước khi thi lại.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={EcosystemBridgeFacade.flashcardAiCreate(
                    { topic: quiz.title, fromWrongQuiz: true },
                    Boolean(accountName),
                  )}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#7A1F24] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#5E161A]"
                >
                  <Layers size={13} />
                  <span>Tạo Flashcard câu sai</span>
                </Link>
                {quiz.topics?.[0] && (
                  <Link
                    href={EcosystemBridgeFacade.curriculumByTopic(quiz.topics[0].id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8C8AA] bg-white px-3 py-1.5 text-xs font-bold text-[#2D1A10] hover:border-[#7A1F24] hover:text-[#7A1F24]"
                  >
                    <BookOpen size={13} />
                    <span>Ôn lại bài học</span>
                  </Link>
                )}
                {quiz.topics?.[0]?.timelineSlug && (
                  <Link
                    href={EcosystemBridgeFacade.periodDetail(quiz.topics[0].timelineSlug)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8C8AA] bg-white px-3 py-1.5 text-xs font-bold text-[#2D1A10] hover:border-[#7A1F24] hover:text-[#7A1F24]"
                  >
                    <Compass size={13} />
                    <span>Dòng thời gian</span>
                  </Link>
                )}
              </div>
            </div>
          )}

          {pagedQuestions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-stone-200 bg-stone-50/70 p-8 text-center">
              <p className="text-sm font-medium text-stone-600">
                {submitted
                  ? 'Không có câu sai nào để hiển thị.'
                  : EMPTY_FILTER_MESSAGE[questionFilter]}
              </p>
              <button
                type="button"
                onClick={() => {
                  if (submitted) {
                    exam.setShowWrongOnly(false);
                  } else {
                    setQuestionFilter(ExamQuestionFilter.ALL);
                  }
                  setCurrentPage(1);
                }}
                className="mt-3 rounded-full bg-[#8B261E]/10 px-4 py-1.5 text-xs font-bold text-[#8B261E] hover:bg-[#8B261E]/20 cursor-pointer"
              >
                Xem tất cả câu hỏi
              </button>
            </div>
          ) : (
            pagedQuestions.map(({ question, index }) => (
              <PracticeQuestionCard
                key={question.id}
                domId={questionBoxId(index)}
                question={question}
                index={index}
                answer={exam.answers[question.id]}
                submitted={submitted}
                isCorrect={result?.results[question.id]}
                flagged={exam.flaggedIds.has(question.id)}
                onToggleFlag={exam.toggleFlag}
                setAnswer={exam.setAnswer}
                moveOrderingItem={exam.moveOrderingItem}
              />
            ))
          )}

          <ExamPaginationBar
            currentPage={safeCurrentPage}
            totalPages={totalPages}
            startItem={startItem}
            endItem={endItem}
            totalItems={visibleQuestions.length}
            onPageChange={handlePageChange}
          />
        </div>
      </div>

      <PracticeExamSidebar
        timeLeft={exam.timeLeft}
        totalTimeMinutes={timeLimitMinutes}
        examStarted={exam.examStarted}
        submitted={submitted}
        submitting={exam.submitting}
        submitError={exam.submitError}
        onStartExam={exam.start}
        onSubmitExam={exam.requestSubmit}
        onResetExam={handleResetExam}
        answered={exam.answered}
        questionIds={questionIds}
        flaggedIds={exam.flaggedIds}
        activeFilter={questionFilter}
        onFilterChange={handleFilterChange}
        currentPageQuestionIndices={currentPageQuestionIndices}
        correctness={result ? questions.map((_, index) => isCorrectAt(index)) : null}
        scorePercent={result?.scorePercent ?? 0}
        correctCount={result?.correctCount ?? 0}
        wrongCount={exam.wrongCount}
        showWrongOnly={exam.showWrongOnly}
        onToggleWrongOnly={toggleWrongOnly}
        onJumpToQuestion={handleJumpToQuestion}
        isStaff={isStaff}
        onOpenStatistics={onOpenStatistics}
        returnHref={returnContext?.href ?? null}
        returnLabel={
          returnContext ? (passed ? returnContext.passCtaLabel : returnContext.failCtaLabel) : undefined
        }
        passed={passed}
        pastAttemptsSlot={
          isLoggedIn ? (
            <QuizSidebarAttemptsList
              history={attemptHistory}
              currentAttemptId={result?.attemptId}
              onInspectAttempt={setInspectingAttemptId}
            />
          ) : null
        }
      />

      <QuizAttemptReviewModal
        attemptId={inspectingAttemptId}
        onClose={() => setInspectingAttemptId(null)}
        hideRetryLink
      />

      <ExamMobileBar
        timeLeft={exam.timeLeft}
        answeredCount={exam.answered.filter(Boolean).length}
        totalQuestions={questions.length}
        submitted={submitted}
        submitting={exam.submitting}
        onSubmit={exam.requestSubmit}
        scorePercent={result?.scorePercent ?? 0}
        correctCount={result?.correctCount ?? 0}
        wrongCount={exam.wrongCount}
        showWrongOnly={exam.showWrongOnly}
        onToggleWrongOnly={toggleWrongOnly}
        returnHref={returnContext?.href ?? null}
        returnLabel={returnContext?.mobileLabel}
        passed={passed}
      />
    </div>
  );
}

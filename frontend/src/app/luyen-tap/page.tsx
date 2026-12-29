'use client';

import React, { useEffect, useState, useMemo, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, ArrowRight, CheckCircle2, Layers, Network } from 'lucide-react';
import { Header } from '@/components/hisgo/Header';
import { Footer } from '@/components/hisgo/Footer';
import { LearningWorkspaceShell } from '@/components/hisgo/LearningWorkspaceShell';
import { useAuthSession } from '@/services/auth/use-auth-session';
import { isStaffRole } from '@/services/auth/public-auth.service';
import {
  ALL_TOPICS_ID,
  PRACTICE_TOPIC_PARAM,
} from '@/features/quiz/utils/practice-quiz.helper';
import {
  PracticeExamDialog,
  QuizGridSkeleton,
  type CurriculumReturnContext,
} from '@/features/quiz/components/PracticeQuizParts';
import { QuizListScreen } from '@/features/quiz/components/PracticeQuizListScreen';
import { PracticeExamStage } from '@/features/quiz/components/PracticeExamStage';
import { useLessonProgress } from '@/features/public-curriculum/components/hub/LessonQuizIslands';
import { QuizStatisticsModal } from '@/features/quiz/components/QuizStatisticsModal';
import { usePracticeExam } from '@/features/quiz/facades/usePracticeExam';
import { normalizeQuizQuestionForDisplay } from '@/features/public-curriculum/strategies/public-curriculum.strategies';
import { QuizApiService, type PracticeQuizItem } from '@/services/entities/quiz.service';
import { extractErrorMessage } from '@/services/api';
import { fetchTopics, type PublicTopicRef } from '@/services/public/public-content.service';
import {
  LEARNING_ROUTES,
  PRACTICE_WORKSPACE_TAB_PARAM,
  PracticeWorkspaceTab,
  practiceWorkspaceRoute,
} from '@/constants/routes';
import { FlashcardsSection } from '@/features/flashcards/components/FlashcardsSection';
import { MindmapsSection } from '@/features/mindmap/components/MindmapsSection';
import {
  sanitizeInternalReturnUrl,
  saveRouteScroll,
} from '@/utils/navigation-state.util';

function resolvePracticeTab(rawTab: string | null): PracticeWorkspaceTab {
  if (rawTab === PracticeWorkspaceTab.FLASHCARDS) return PracticeWorkspaceTab.FLASHCARDS;
  if (rawTab === PracticeWorkspaceTab.MINDMAPS) return PracticeWorkspaceTab.MINDMAPS;
  return PracticeWorkspaceTab.QUIZZES;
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

const scrollToTop = () => window.scrollTo({ top: 0 });

export default function LuyenTapPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FAF7F2]" aria-busy="true" />}>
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

  const quizListLoadedRef = useRef(false);

  // Đã đăng nhập thì lượt làm gắn tài khoản (server lấy từ token); khách mới cần tự nhập tên.
  const accountName = sessionUser ? sessionUser.displayName || sessionUser.username : null;
  const [guestName, setGuestName] = useState('');

  useEffect(() => {
    if (activeWorkspaceTab !== PracticeWorkspaceTab.QUIZZES || quizListLoadedRef.current) return;
    quizListLoadedRef.current = true;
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
  }, [activeWorkspaceTab]);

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

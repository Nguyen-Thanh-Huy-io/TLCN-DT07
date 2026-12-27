'use client';

import React, { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { LearnerApiService, type LearnerOverview } from '@/services/entities/learner.service';
import { emitGamificationRefresh } from '@/features/gamification/services/gamification.service';
import { useAuthSession } from '@/services/auth/use-auth-session';
import type { LessonInteractiveIslandsSlotProps } from '@/components/common/CmsFeatureSlots';
import { InteractiveComparisonTableView } from '@/features/lessons/components/islands/InteractiveComparisonTableView';
import { InteractiveFaqBlockView } from '@/features/lessons/components/islands/InteractiveFaqBlockView';
import { InteractiveImageBlockView } from '@/features/lessons/components/islands/InteractiveImageBlockView';
import { InteractiveMapBlockView } from '@/features/lessons/components/islands/InteractiveMapBlockView';
import { InteractiveVideoBlockView } from './InteractiveVideoBlockView';
import type {
  ComparisonTableBlockData,
  FaqBlockData,
  ImageBlockData,
  MapBlockData,
  QuizBlockData,
  VideoBlockData,
} from '@/features/lessons/types/block-builder.types';
import {
  LessonBlockType,
  QuizQuestionType,
  type QuizQuestion,
} from '@/features/lessons/types/editor.types';
import { INTERACTIVE_COMPARISON_PLACEHOLDER_ATTR } from '@/features/lessons/utils/comparison-table.strategy';
import { INTERACTIVE_FAQ_PLACEHOLDER_ATTR } from '@/features/lessons/utils/faq-block.strategy';
import { INTERACTIVE_MAP_PLACEHOLDER_ATTR } from '@/features/lessons/utils/antique-map.strategy';
import {
  INTERACTIVE_IMAGE_PLACEHOLDER_ATTR,
  INTERACTIVE_VIDEO_PLACEHOLDER_ATTR,
  type InteractiveBlockItem,
} from '@/features/lessons/utils/interactive-media.strategy';
import {
  LESSON_QUIZ_PLACEHOLDER_ATTR,
} from '@/features/lessons/utils/lesson-quiz.util';
import type { UserQuizAnswer } from '../../strategies/public-curriculum.strategies';
import {
  LESSON_QUICK_QUIZ_OPEN_EVENT,
  LessonQuickQuizModal,
  LessonQuizCompactCard,
  QUICK_QUIZ_PREVIEW_SCOPE_TOKEN,
  buildQuizBlockScopeKey,
  countQuizQuestions,
  createQuizSession,
  dispatchLessonQuickQuizCount,
  extractQuizBlocks,
  moveOrderingItem,
  summarizeQuizSession,
  type QuizAttemptSummary,
  type QuizSession,
} from './LessonQuickQuizParts';

/** Khối Ôn tập ở trang đọc bài: hiển thị thẻ gọn 1 dòng và mở modal làm bài. */
export function LessonQuizBlockView({
  block,
  attempt,
  onOpen,
}: {
  block: QuizBlockData;
  attempt?: QuizAttemptSummary;
  onOpen?: () => void;
}) {
  const [localOpen, setLocalOpen] = useState(false);
  const [localSessions, setLocalSessions] = useState<Record<string, QuizSession>>(() => ({
    [buildQuizBlockScopeKey('standalone', block.id)]: createQuizSession(block),
  }));

  const localKey = buildQuizBlockScopeKey('standalone', block.id);
  const resolvedAttempt = attempt ?? summarizeQuizSession(block, localSessions[localKey]);
  if (resolvedAttempt.totalCount === 0) return null;

  if (onOpen) {
    return <LessonQuizCompactCard block={block} attempt={resolvedAttempt} onOpen={onOpen} />;
  }

  return (
    <>
      <LessonQuizCompactCard
        block={block}
        attempt={resolvedAttempt}
        onOpen={() => setLocalOpen(true)}
      />
      <LessonQuickQuizModal
        isOpen={localOpen}
        blocks={[block]}
        activeBlockId={block.id}
        sessionScopeKey="standalone"
        sessions={localSessions}
        onSelectBlock={() => undefined}
        onUpdateAnswer={(key, questionId, answer) =>
          setLocalSessions((prev) => {
            const current = prev[key] ?? createQuizSession(block);
            return {
              ...prev,
              [key]: { ...current, answers: { ...current.answers, [questionId]: answer } },
            };
          })
        }
        onMoveOrderingItem={(key, question, fromIdx, direction) =>
          setLocalSessions((prev) => {
            const current = prev[key] ?? createQuizSession(block);
            if (question.type !== QuizQuestionType.ORDERING) return prev;
            const raw = current.answers[question.id];
            const order = Array.isArray(raw) ? raw : question.items.map((item) => item.id);
            return {
              ...prev,
              [key]: {
                ...current,
                answers: { ...current.answers, [question.id]: moveOrderingItem(order, fromIdx, direction) },
              },
            };
          })
        }
        onCheck={(key) =>
          setLocalSessions((prev) => {
            const current = prev[key] ?? createQuizSession(block);
            return { ...prev, [key]: { ...current, checked: true } };
          })
        }
        onReset={(key, targetBlock) =>
          setLocalSessions((prev) => ({ ...prev, [key]: createQuizSession(targetBlock) }))
        }
        onClose={() => setLocalOpen(false)}
      />
    </>
  );
}

interface QuizIslandContext {
  sessionScopeKey: string;
  sessions: Record<string, QuizSession>;
  onOpenBlock: (blockId: string) => void;
}

interface BlockIslandDescriptor {
  attr: string;
  render: (
    block: InteractiveBlockItem,
    sessionScopeKey: string,
    quizCtx: QuizIslandContext,
  ) => React.ReactElement;
}

type RegisteredIslandBlockType =
  | LessonBlockType.QUIZ
  | LessonBlockType.FAQ
  | LessonBlockType.VIDEO
  | LessonBlockType.IMAGE
  | LessonBlockType.COMPARISON_TABLE
  | LessonBlockType.MAP;

const BLOCK_ISLAND_REGISTRY: Record<RegisteredIslandBlockType, BlockIslandDescriptor> = {
  [LessonBlockType.QUIZ]: {
    attr: LESSON_QUIZ_PLACEHOLDER_ATTR,
    render: (block, scopeKey, quizCtx) => {
      const quizBlock = block as QuizBlockData;
      const key = buildQuizBlockScopeKey(scopeKey, quizBlock.id);
      return (
        <LessonQuizBlockView
          block={quizBlock}
          attempt={summarizeQuizSession(quizBlock, quizCtx.sessions[key])}
          onOpen={() => quizCtx.onOpenBlock(quizBlock.id)}
        />
      );
    },
  },
  [LessonBlockType.FAQ]: {
    attr: INTERACTIVE_FAQ_PLACEHOLDER_ATTR,
    render: (block) => <InteractiveFaqBlockView block={block as FaqBlockData} />,
  },
  [LessonBlockType.VIDEO]: {
    attr: INTERACTIVE_VIDEO_PLACEHOLDER_ATTR,
    render: (block, scopeKey) => (
      <InteractiveVideoBlockView
        block={block as VideoBlockData}
        sessionScopeKey={scopeKey}
      />
    ),
  },
  [LessonBlockType.IMAGE]: {
    attr: INTERACTIVE_IMAGE_PLACEHOLDER_ATTR,
    render: (block) => <InteractiveImageBlockView block={block as ImageBlockData} />,
  },
  [LessonBlockType.COMPARISON_TABLE]: {
    attr: INTERACTIVE_COMPARISON_PLACEHOLDER_ATTR,
    render: (block, scopeKey) => (
      <InteractiveComparisonTableView
        block={block as ComparisonTableBlockData}
        sessionScopeKey={scopeKey}
      />
    ),
  },
  [LessonBlockType.MAP]: {
    attr: INTERACTIVE_MAP_PLACEHOLDER_ATTR,
    render: (block) => <InteractiveMapBlockView block={block as MapBlockData} />,
  },
};

interface MountedBlockIsland {
  element: HTMLElement;
  block: InteractiveBlockItem;
}

const ISLAND_MOUNTED_ATTR = 'data-hisgo-island-mounted';

/**
 * Gắn đồng bộ mọi khối tương tác (`QUIZ`, `VIDEO` tải lên, `IMAGE` Hotspots / Xưa-Nay / Lightbox)
 * vào đúng vị trí neo DOM trên cả Bài học, Bài viết bách khoa và Khung Xem trước CMS.
 */
export function useInteractiveBlockIslands(
  containerRef: React.RefObject<HTMLElement | null>,
  html: string,
  interactiveBlocks: readonly InteractiveBlockItem[],
  sessionScopeKey = 'preview',
): React.ReactNode {
  const [islands, setIslands] = useState<MountedBlockIsland[]>([]);
  const [quizSessions, setQuizSessions] = useState<Record<string, QuizSession>>({});
  const [openQuizBlockId, setOpenQuizBlockId] = useState<string | null>(null);

  const quizBlocks = useMemo(
    () => extractQuizBlocks(interactiveBlocks),
    [interactiveBlocks],
  );
  const quizBlocksById = useMemo(
    () => new Map(quizBlocks.map((b) => [buildQuizBlockScopeKey(sessionScopeKey, b.id), b])),
    [quizBlocks, sessionScopeKey],
  );
  const totalQuizQuestions = useMemo(() => countQuizQuestions(quizBlocks), [quizBlocks]);
  const checkedQuizBlocksCount = useMemo(
    () =>
      quizBlocks.filter((b) => {
        const key = buildQuizBlockScopeKey(sessionScopeKey, b.id);
        return Boolean(quizSessions[key]?.checked);
      }).length,
    [quizBlocks, quizSessions, sessionScopeKey],
  );

  const ensureSession = useCallback(
    (prev: Record<string, QuizSession>, key: string): QuizSession | null => {
      if (prev[key]) return prev[key];
      const block = quizBlocksById.get(key);
      return block ? createQuizSession(block) : null;
    },
    [quizBlocksById],
  );

  const handleOpenQuizBlock = useCallback(
    (blockId: string) => {
      const key = buildQuizBlockScopeKey(sessionScopeKey, blockId);
      setQuizSessions((prev) => {
        if (prev[key]) return prev;
        const block = quizBlocksById.get(key);
        return block ? { ...prev, [key]: createQuizSession(block) } : prev;
      });
      setOpenQuizBlockId(blockId);
    },
    [quizBlocksById, sessionScopeKey],
  );

  const handleUpdateAnswer = useCallback(
    (key: string, questionId: string, answer: UserQuizAnswer) => {
      setQuizSessions((prev) => {
        const current = ensureSession(prev, key);
        if (!current || current.checked) return prev;
        return { ...prev, [key]: { ...current, answers: { ...current.answers, [questionId]: answer } } };
      });
    },
    [ensureSession],
  );

  const handleMoveOrderingItem = useCallback(
    (key: string, question: QuizQuestion, fromIdx: number, direction: 'UP' | 'DOWN') => {
      if (question.type !== QuizQuestionType.ORDERING) return;
      setQuizSessions((prev) => {
        const current = ensureSession(prev, key);
        if (!current || current.checked) return prev;
        const raw = current.answers[question.id];
        const order = Array.isArray(raw) ? raw : question.items.map((item) => item.id);
        return {
          ...prev,
          [key]: {
            ...current,
            answers: { ...current.answers, [question.id]: moveOrderingItem(order, fromIdx, direction) },
          },
        };
      });
    },
    [ensureSession],
  );

  const handleCheckQuiz = useCallback(
    (key: string) => {
      setQuizSessions((prev) => {
        const current = ensureSession(prev, key);
        return current ? { ...prev, [key]: { ...current, checked: true } } : prev;
      });
    },
    [ensureSession],
  );

  const handleResetQuiz = useCallback((key: string, targetBlock: QuizBlockData) => {
    setQuizSessions((prev) => ({ ...prev, [key]: createQuizSession(targetBlock) }));
  }, []);

  const quizContext = useMemo<QuizIslandContext>(
    () => ({
      sessionScopeKey,
      sessions: quizSessions,
      onOpenBlock: handleOpenQuizBlock,
    }),
    [handleOpenQuizBlock, quizSessions, sessionScopeKey],
  );

  useEffect(() => {
    let alive = true;
    const container = containerRef.current;
    if (!container || interactiveBlocks.length === 0) {
      void Promise.resolve().then(() => {
        if (alive) setIslands([]);
      });
      return () => {
        alive = false;
      };
    }

    const byId = new Map<string, InteractiveBlockItem>(
      interactiveBlocks.map((b) => [b.id, b]),
    );
    const found: MountedBlockIsland[] = [];

    for (const descriptor of Object.values(BLOCK_ISLAND_REGISTRY)) {
      container.querySelectorAll<HTMLElement>(`[${descriptor.attr}]`).forEach((element) => {
        const blockId = element.getAttribute(descriptor.attr) ?? '';
        const block = byId.get(blockId);
        if (!block) return;
        // Chỉ dọn HTML tĩnh fallback đúng một lần trước khi tạo React portal.
        // Tuyệt đối không gọi replaceChildren() trên container đang chứa portal.
        if (!element.hasAttribute(ISLAND_MOUNTED_ATTR)) {
          element.replaceChildren();
          element.setAttribute(ISLAND_MOUNTED_ATTR, 'true');
        }
        found.push({ element, block });
      });
    }

    void Promise.resolve().then(() => {
      if (alive) setIslands(found);
    });
    return () => {
      alive = false;
    };
  }, [containerRef, html, interactiveBlocks]);

  const showToolbarQuizAction =
    quizBlocks.length > 0 && !sessionScopeKey.includes(QUICK_QUIZ_PREVIEW_SCOPE_TOKEN);

  useEffect(() => {
    if (!showToolbarQuizAction) return;
    dispatchLessonQuickQuizCount({
      scopeKey: sessionScopeKey,
      totalQuestions: totalQuizQuestions,
      checkedBlocksCount: checkedQuizBlocksCount,
      totalBlocksCount: quizBlocks.length,
    });
  }, [
    showToolbarQuizAction,
    sessionScopeKey,
    totalQuizQuestions,
    checkedQuizBlocksCount,
    quizBlocks.length,
  ]);

  useEffect(() => {
    if (!showToolbarQuizAction) return;
    const onOpenQuiz = () => {
      const firstBlock = quizBlocks[0];
      if (firstBlock) handleOpenQuizBlock(firstBlock.id);
    };
    window.addEventListener(LESSON_QUICK_QUIZ_OPEN_EVENT, onOpenQuiz);
    return () => window.removeEventListener(LESSON_QUICK_QUIZ_OPEN_EVENT, onOpenQuiz);
  }, [showToolbarQuizAction, quizBlocks, handleOpenQuizBlock]);

  return (
    <>
      {islands.map(({ element, block }) => {
        if (!element.isConnected) return null;
        const descriptor =
          BLOCK_ISLAND_REGISTRY[block.type as RegisteredIslandBlockType];
        if (!descriptor) return null;
        const portalKey = `${sessionScopeKey}:${block.id}`;
        return createPortal(
          descriptor.render(block, sessionScopeKey, quizContext),
          element,
          portalKey,
        );
      })}
      {quizBlocks.length > 0 && (
        <LessonQuickQuizModal
          isOpen={openQuizBlockId !== null}
          blocks={quizBlocks}
          activeBlockId={openQuizBlockId ?? quizBlocks[0].id}
          sessionScopeKey={sessionScopeKey}
          sessions={quizSessions}
          onSelectBlock={handleOpenQuizBlock}
          onUpdateAnswer={handleUpdateAnswer}
          onMoveOrderingItem={handleMoveOrderingItem}
          onCheck={handleCheckQuiz}
          onReset={handleResetQuiz}
          onClose={() => setOpenQuizBlockId(null)}
        />
      )}
    </>
  );
}

/**
 * Component wrapper cho `useInteractiveBlockIslands`, đăng ký qua `cms-feature-slots`
 * để khung Xem trước CMS tái sử dụng mà không tạo vòng lặp phụ thuộc.
 */
export function LessonInteractiveIslands({
  containerRef,
  html,
  interactiveBlocks,
  sessionScopeKey = 'cms-preview',
}: LessonInteractiveIslandsSlotProps) {
  return (
    <>
      {useInteractiveBlockIslands(
        containerRef,
        html,
        interactiveBlocks as readonly InteractiveBlockItem[],
        sessionScopeKey,
      )}
    </>
  );
}

/**
 * Tương thích ngược cho các điểm gọi cũ chỉ truyền `Map<string, QuizBlockData>`.
 */
export function useLessonQuizIslands(
  containerRef: React.RefObject<HTMLElement | null>,
  html: string,
  quizBlocks: Map<string, QuizBlockData>,
): React.ReactNode {
  const items = useMemo(() => [...quizBlocks.values()], [quizBlocks]);
  return useInteractiveBlockIslands(containerRef, html, items, 'lesson-quiz');
}

export { useLessonMedia } from '@/hooks/useLessonMedia';

interface ProgressState {
  userId: string | null;
  loaded: boolean;
  overview: LearnerOverview;
}

const EMPTY: LearnerOverview = { enrolledPathIds: [], completedLessonIds: [] };
let state: ProgressState = { userId: null, loaded: false, overview: EMPTY };
let inflight: Promise<void> | null = null;
const listeners = new Set<() => void>();

function setState(next: ProgressState) {
  state = next;
  listeners.forEach((notify) => notify());
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
}

function load(userId: string): Promise<void> {
  if (inflight) return inflight;
  inflight = LearnerApiService.getOverview()
    .then((overview) => setState({ userId, loaded: true, overview }))
    .catch(() => setState({ userId, loaded: true, overview: EMPTY }))
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

/** Làm mới ngay tiến độ bài học & điểm các đề kiểm tra (gọi sau khi học viên nộp bài thi ở /luyen-tap). */
export function refreshLessonProgress(): void {
  if (!state.userId) return;
  inflight = null;
  void load(state.userId);
}

export function useLessonProgress() {
  const user = useAuthSession();
  const snapshot = useSyncExternalStore(subscribe, () => state, () => state);
  const userId = user?.id ?? null;

  useEffect(() => {
    if (!userId) {
      if (state.userId !== null || state.loaded) setState({ userId: null, loaded: false, overview: EMPTY });
      return;
    }
    if (state.userId !== userId || !state.loaded) void load(userId);
  }, [userId]);

  const current = snapshot.userId === userId && snapshot.overview ? snapshot.overview : EMPTY;

  const completedLessonIds = useMemo(
    () => (Array.isArray(current?.completedLessonIds) ? current.completedLessonIds : []),
    [current],
  );
  const enrolledPathIds = useMemo(
    () => (Array.isArray(current?.enrolledPathIds) ? current.enrolledPathIds : []),
    [current],
  );
  const passedQuizIds = useMemo(
    () => (Array.isArray(current?.passedQuizIds) ? current.passedQuizIds : []),
    [current],
  );
  const bestQuizScores = useMemo(
    () => (current?.bestQuizScores && typeof current.bestQuizScores === 'object' ? current.bestQuizScores : undefined),
    [current],
  );

  const isCompleted = useCallback((lessonId: string) => completedLessonIds.includes(lessonId), [completedLessonIds]);
  const isEnrolled = useCallback((pathId: string) => enrolledPathIds.includes(pathId), [enrolledPathIds]);
  const isQuizPassed = useCallback((quizId: string) => passedQuizIds.includes(quizId), [passedQuizIds]);

  const markCompleted = useCallback(
    async (lessonId: string) => {
      if (!userId || current.completedLessonIds.includes(lessonId)) return;
      const overview = await LearnerApiService.completeLesson(lessonId);
      setState({ userId, loaded: true, overview });
      emitGamificationRefresh();
    },
    [userId, current],
  );

  const enroll = useCallback(
    async (pathId: string) => {
      if (!userId) return;
      const overview = await LearnerApiService.enroll(pathId);
      setState({ userId, loaded: true, overview });
    },
    [userId],
  );

  const unenroll = useCallback(
    async (pathId: string) => {
      if (!userId) return;
      const overview = await LearnerApiService.unenroll(pathId);
      setState({ userId, loaded: true, overview });
    },
    [userId],
  );

  return {
    user,
    loggedIn: Boolean(user),
    ready: user === null || (Boolean(userId) && snapshot.userId === userId && snapshot.loaded),
    completedIds: completedLessonIds,
    enrolledPathIds: enrolledPathIds,
    passedQuizIds,
    bestQuizScores,
    isCompleted,
    isEnrolled,
    isQuizPassed,
    markCompleted,
    enroll,
    unenroll,
  };
}

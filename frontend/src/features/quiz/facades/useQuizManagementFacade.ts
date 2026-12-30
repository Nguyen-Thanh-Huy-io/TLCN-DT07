import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  QuizApiService,
  QuestionApiService,
  StandaloneQuizItem,
  QuestionBankItem,
  CreateStandaloneQuizDto,
  UpdateStandaloneQuizDto,
} from '@/services/entities/quiz.service';
import { LessonApiService } from '@/services/entities/learner.service';
import { LessonItem } from '@/types/models';
import { TopicApiService } from '@/services/entities/topic.service';
import { TopicItem } from '@/types/models';
import { ALL_FILTER_VALUE, QuizScope, QuizStatusEnum } from '@/constants/enums';
import { appToast } from '@/components/common/AppToastHost';
import { extractErrorMessage } from '@/services/api';
import {
  readPositiveIntParam,
  replaceCurrentUrlParams,
} from '@/utils/navigation-state.util';
import { collectTopicBranchIds } from '@/components/common/TreeSelectModal';

export interface QuizManagementStats {
  totalQuizzes: number;
  activeQuizzes: number;
  draftQuizzes: number;
  archivedQuizzes: number;
  totalQuestions: number;
}

export function useQuizManagementFacade() {
  const searchParams = useSearchParams();
  const [quizzes, setQuizzes] = useState<StandaloneQuizItem[]>([]);
  const [lessons, setLessons] = useState<LessonItem[]>([]);
  const [topics, setTopics] = useState<TopicItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>(() => searchParams.get('q') ?? '');
  const [filterStatus, setFilterStatus] = useState<string>(
    () => searchParams.get('status') ?? ALL_FILTER_VALUE,
  );
  const [filterScope, setFilterScope] = useState<string>(
    () => searchParams.get('scope') ?? ALL_FILTER_VALUE,
  );
  const [selectedTopicId, setSelectedTopicId] = useState<string>(
    () => searchParams.get('topicId') ?? ALL_FILTER_VALUE,
  );

  useEffect(() => {
    replaceCurrentUrlParams(
      {
        q: search.trim(),
        status: filterStatus,
        scope: filterScope,
        topicId: selectedTopicId,
      },
      {
        status: ALL_FILTER_VALUE,
        scope: ALL_FILTER_VALUE,
        topicId: ALL_FILTER_VALUE,
      },
    );
  }, [search, filterStatus, filterScope, selectedTopicId]);

  // Preview modals state
  const [previewQuiz, setPreviewQuiz] = useState<StandaloneQuizItem | null>(null);

  // Edit/Create modal state
  const [isEditorOpen, setIsEditorOpen] = useState<boolean>(false);
  const [editingQuiz, setEditingQuiz] = useState<StandaloneQuizItem | null>(null);
  const [actionLoading, setActionLoading] = useState<boolean>(false);
  const [pendingDeleteQuizId, setPendingDeleteQuizId] = useState<string | null>(null);

  // Load danh sách Quiz, Bài học & Chủ đề
  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [quizRes, lessonRes, topicRes] = await Promise.all([
        QuizApiService.getAllQuizzes({ limit: 100 }).catch((e) => {
          console.warn('Lỗi tải danh sách Quiz:', e);
          return { items: [] };
        }),
        LessonApiService.getLessons({ limit: 100 }).catch((e) => {
          console.warn('Lỗi tải danh sách Bài học:', e);
          return { items: [] };
        }),
        TopicApiService.getTopics({ limit: 100 }).catch((e) => {
          console.warn('Lỗi tải danh sách Chủ đề:', e);
          return { items: [] };
        }),
      ]);
      setQuizzes(quizRes.items || []);
      setLessons(lessonRes.items || []);
      setTopics(topicRes.items || []);
    } catch (err: unknown) {
      console.error('Lỗi khi tải danh sách bộ Quiz:', err);
      setQuizzes([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    const timer = Promise.resolve().then(() => {
      if (isMounted) void loadData();
    });

    return () => {
      isMounted = false;
      void timer;
    };
  }, [loadData]);

  const selectedTopicBranchIds = useMemo(
    () =>
      selectedTopicId === ALL_FILTER_VALUE
        ? null
        : collectTopicBranchIds(topics, selectedTopicId),
    [topics, selectedTopicId],
  );

  // Bộ lọc tìm kiếm
  const filteredQuizzes = useMemo(() => {
    return quizzes.filter((quiz) => {
      const query = search.trim().toLowerCase();
      const matchSearch =
        query === '' ||
        quiz.title.toLowerCase().includes(query) ||
        (quiz.description && quiz.description.toLowerCase().includes(query)) ||
        (quiz.topicTitle && quiz.topicTitle.toLowerCase().includes(query));

      const matchStatus =
        filterStatus === ALL_FILTER_VALUE || quiz.status === filterStatus;

      const quizScope = quiz.scope ?? QuizScope.PRACTICE;
      const matchScope =
        filterScope === ALL_FILTER_VALUE || quizScope === filterScope;

      const matchTopic =
        !selectedTopicBranchIds ||
        (quiz.topics && quiz.topics.some((t) => selectedTopicBranchIds.has(t.id))) ||
        (quiz.topicIds && quiz.topicIds.some((id) => selectedTopicBranchIds.has(id)));

      return matchSearch && matchStatus && matchScope && matchTopic;
    });
  }, [quizzes, search, filterStatus, filterScope, selectedTopicBranchIds]);

  // Tính toán chỉ số thống kê KPI
  const stats: QuizManagementStats = useMemo(() => {
    const totalQuizzes = quizzes.length;
    let activeQuizzes = 0;
    let draftQuizzes = 0;
    let archivedQuizzes = 0;
    let totalQuestions = 0;

    for (const q of quizzes) {
      if (q.status === QuizStatusEnum.ACTIVE) activeQuizzes++;
      else if (q.status === QuizStatusEnum.ARCHIVED) archivedQuizzes++;
      else draftQuizzes++;
      totalQuestions += q.questionCount || 0;
    }

    return { totalQuizzes, activeQuizzes, draftQuizzes, archivedQuizzes, totalQuestions };
  }, [quizzes]);

  // Handlers
  const handleOpenCreate = () => {
    setEditingQuiz(null);
    setIsEditorOpen(true);
  };

  const handleOpenEdit = (quiz: StandaloneQuizItem) => {
    setEditingQuiz(quiz);
    setIsEditorOpen(true);
  };

  const handleCloseEditor = () => {
    setIsEditorOpen(false);
    setEditingQuiz(null);
  };

  const handleOpenQuizPreview = (quiz: StandaloneQuizItem) => {
    setPreviewQuiz(quiz);
  };

  const handleCloseQuizPreview = () => {
    setPreviewQuiz(null);
  };

  const requestDeleteQuiz = (quizId: string) => {
    setPendingDeleteQuizId(quizId);
  };

  const cancelDeleteQuiz = () => {
    setPendingDeleteQuizId(null);
  };

  const confirmDeleteQuiz = async () => {
    const quizId = pendingDeleteQuizId;
    if (!quizId) return;
    setPendingDeleteQuizId(null);
    try {
      setActionLoading(true);
      await appToast.promise(QuizApiService.deleteStandaloneQuiz(quizId), {
        loading: { title: 'Đang xóa đề thi...' },
        success: { title: 'Đã xóa đề thi' },
        error: (err) => ({
          title: 'Xóa đề thi thất bại',
          message: extractErrorMessage(err, 'Có lỗi xảy ra khi xóa đề thi.'),
        }),
      });
      await loadData();
    } catch {
      // Đã hiển thị thông báo qua appToast.promise
    } finally {
      setActionLoading(false);
    }
  };

  const handleSaveQuiz = async (dto: CreateStandaloneQuizDto) => {
    try {
      setActionLoading(true);
      const request = editingQuiz
        ? QuizApiService.updateStandaloneQuiz(editingQuiz.id, dto as UpdateStandaloneQuizDto)
        : QuizApiService.createStandaloneQuiz(dto);

      await appToast.promise(request, {
        loading: {
          title: editingQuiz ? 'Đang cập nhật đề thi...' : 'Đang tạo đề thi mới...',
          message: dto.title,
        },
        success: {
          title: editingQuiz ? 'Đã cập nhật đề thi' : 'Đã tạo đề thi mới',
          message: dto.title,
        },
        error: (err) => ({
          title: 'Lưu đề thi thất bại',
          message: extractErrorMessage(err, 'Có lỗi xảy ra khi lưu đề thi.'),
        }),
      });
      handleCloseEditor();
      await loadData();
    } catch {
      // Đã hiển thị thông báo qua appToast.promise
    } finally {
      setActionLoading(false);
    }
  };

  const handleChangeQuizStatus = async (
    quiz: StandaloneQuizItem,
    nextStatus: Exclude<QuizStatusEnum, QuizStatusEnum.ALL>,
  ) => {
    const loadingTitle =
      nextStatus === QuizStatusEnum.ACTIVE
        ? 'Đang phát hành đề thi...'
        : nextStatus === QuizStatusEnum.ARCHIVED
          ? 'Đang lưu trữ đề thi...'
          : 'Đang khôi phục về bản nháp...';
    const successTitle =
      nextStatus === QuizStatusEnum.ACTIVE
        ? 'Đã phát hành đề thi'
        : nextStatus === QuizStatusEnum.ARCHIVED
          ? 'Đã lưu trữ đề thi'
          : 'Đã khôi phục đề thi về bản nháp';

    try {
      setActionLoading(true);
      await appToast.promise(
        QuizApiService.updateStandaloneQuiz(quiz.id, { status: nextStatus }),
        {
          loading: { title: loadingTitle, message: quiz.title },
          success: { title: successTitle, message: quiz.title },
          error: (err) => ({
            title: 'Đổi trạng thái thất bại',
            message: extractErrorMessage(err, 'Không thể đổi trạng thái đề thi.'),
          }),
        },
      );
      await loadData();
    } catch {
      // Đã hiển thị thông báo qua appToast.promise
    } finally {
      setActionLoading(false);
    }
  };

  return {
    quizzes: filteredQuizzes,
    allQuizzesCount: quizzes.length,
    lessons,
    topics,
    loading,
    actionLoading,
    search,
    setSearch,
    filterStatus,
    setFilterStatus,
    filterScope,
    setFilterScope,
    handleChangeQuizStatus,
    selectedTopicId,
    setSelectedTopicId,
    stats,
    // Preview modals
    previewQuiz,
    handleOpenQuizPreview,
    handleCloseQuizPreview,
    // Edit modal
    isEditorOpen,
    editingQuiz,
    handleOpenCreate,
    handleOpenEdit,
    handleCloseEditor,
    pendingDeleteQuizId,
    requestDeleteQuiz,
    confirmDeleteQuiz,
    cancelDeleteQuiz,
    handleSaveQuiz,
    refresh: loadData,
  };
}

// === Merged from useQuestionBankView.ts ===
export function useQuestionBankView() {
  const searchParams = useSearchParams();
  const [questions, setQuestions] = useState<QuestionBankItem[]>([]);
  const [topics, setTopics] = useState<TopicItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedType, setSelectedType] = useState<string>(
    () => searchParams.get('type') ?? ALL_FILTER_VALUE,
  );
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>(
    () => searchParams.get('difficulty') ?? ALL_FILTER_VALUE,
  );
  const [selectedTopicId, setSelectedTopicId] = useState<string>(
    () => searchParams.get('topicId') ?? ALL_FILTER_VALUE,
  );
  const [search, setSearch] = useState(() => searchParams.get('q') ?? '');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<QuestionBankItem | null>(null);
  const [currentPage, setCurrentPage] = useState(() =>
    readPositiveIntParam(searchParams, 'page', 1),
  );
  const [pendingDeleteQuestionId, setPendingDeleteQuestionId] = useState<string | null>(null);
  const [pendingBulkDeleteOpen, setPendingBulkDeleteOpen] = useState(false);
  const itemsPerPage = 10;

  useEffect(() => {
    replaceCurrentUrlParams(
      {
        q: search.trim(),
        type: selectedType,
        difficulty: selectedDifficulty,
        topicId: selectedTopicId,
        page: currentPage,
      },
      {
        type: ALL_FILTER_VALUE,
        difficulty: ALL_FILTER_VALUE,
        topicId: ALL_FILTER_VALUE,
        page: 1,
      },
    );
  }, [search, selectedType, selectedDifficulty, selectedTopicId, currentPage]);

  const fetchQuestions = useCallback(async () => {
    try {
      setLoading(true);
      const res = await QuestionApiService.getQuestions({ limit: 200 });
      setQuestions(res.items || []);
    } catch (err) {
      console.error('Lỗi tải câu hỏi từ ngân hàng:', err);
      setQuestions([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchTopics = useCallback(async () => {
    try {
      const res = await TopicApiService.getTopics({ limit: 100 });
      setTopics(res.items || []);
    } catch (err) {
      console.warn('Lỗi tải danh sách chủ đề:', err);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    const timer = Promise.resolve().then(() => {
      if (isMounted) {
        void fetchQuestions();
        void fetchTopics();
      }
    });
    return () => {
      isMounted = false;
      void timer;
    };
  }, [fetchQuestions, fetchTopics]);

  const handleOpenCreateModal = () => {
    setEditingQuestion(null);
    setIsModalOpen(true);
  };
  const handleOpenEditModal = (q: QuestionBankItem) => {
    setEditingQuestion(q);
    setIsModalOpen(true);
  };
  const handleDeleteQuestion = (id: string) => {
    setPendingDeleteQuestionId(id);
  };
  const cancelDeleteQuestion = () => {
    setPendingDeleteQuestionId(null);
  };
  const confirmDeleteQuestion = async () => {
    const id = pendingDeleteQuestionId;
    if (!id) return;
    setPendingDeleteQuestionId(null);
    try {
      await appToast.promise(QuestionApiService.deleteQuestion(id), {
        loading: { title: 'Đang xóa câu hỏi...' },
        success: { title: 'Đã xóa câu hỏi khỏi ngân hàng' },
        error: (err) => ({
          title: 'Xóa câu hỏi thất bại',
          message: extractErrorMessage(err, 'Không thể xóa câu hỏi. Vui lòng thử lại.'),
        }),
      });
      setSelectedIds((prev) => prev.filter((item) => item !== id));
      void fetchQuestions();
    } catch (err) {
      console.error('Lỗi khi xóa câu hỏi:', err);
    }
  };
  const handleBulkDelete = () => {
    if (selectedIds.length === 0) return;
    setPendingBulkDeleteOpen(true);
  };
  const cancelBulkDelete = () => {
    setPendingBulkDeleteOpen(false);
  };
  const confirmBulkDelete = async () => {
    const targetIds = [...selectedIds];
    if (targetIds.length === 0) return;
    setPendingBulkDeleteOpen(false);
    try {
      await appToast.promise(
        Promise.all(targetIds.map((id) => QuestionApiService.deleteQuestion(id))),
        {
          loading: { title: `Đang xóa ${targetIds.length} câu hỏi...` },
          success: { title: `Đã xóa ${targetIds.length} câu hỏi` },
          error: (err) => ({
            title: 'Xóa hàng loạt thất bại',
            message: extractErrorMessage(err, 'Đã xảy ra lỗi khi xóa một số câu hỏi.'),
          }),
        },
      );
      setSelectedIds([]);
      void fetchQuestions();
    } catch (err) {
      console.error('Lỗi khi xóa hàng loạt:', err);
    }
  };

  const selectedTopicBranchIds = useMemo(
    () =>
      selectedTopicId === ALL_FILTER_VALUE
        ? null
        : collectTopicBranchIds(topics, selectedTopicId),
    [topics, selectedTopicId],
  );

  const filteredQuestions = useMemo(() => {
    return questions.filter((q) => {
      const matchType = selectedType === ALL_FILTER_VALUE || q.type === selectedType;
      const matchDiff = selectedDifficulty === ALL_FILTER_VALUE || q.difficulty === selectedDifficulty;
      const matchTopic =
        !selectedTopicBranchIds ||
        (q.topics && q.topics.some((t) => selectedTopicBranchIds.has(t.id)));
      const cleanPrompt = (q.prompt || '').replace(/<[^>]+>/g, ' ').toLowerCase();
      const matchSearch =
        search === '' ||
        cleanPrompt.includes(search.toLowerCase()) ||
        (q.explanation && q.explanation.toLowerCase().includes(search.toLowerCase())) ||
        (q.topics && q.topics.some((t) => t.name.toLowerCase().includes(search.toLowerCase())));
      return matchType && matchDiff && matchTopic && matchSearch;
    });
  }, [questions, selectedType, selectedDifficulty, selectedTopicBranchIds, search]);

  const totalPages = Math.ceil(filteredQuestions.length / itemsPerPage) || 1;
  const paginatedQuestions = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredQuestions.slice(start, start + itemsPerPage);
  }, [filteredQuestions, currentPage, itemsPerPage]);

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) setSelectedIds(paginatedQuestions.map((q) => q.id));
    else setSelectedIds([]);
  };
  const handleToggleSelectOne = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };
  const isAllSelected =
    paginatedQuestions.length > 0 && paginatedQuestions.every((q) => selectedIds.includes(q.id));

  return {
    topics,
    loading,
    selectedType,
    setSelectedType,
    selectedDifficulty,
    setSelectedDifficulty,
    selectedTopicId,
    setSelectedTopicId,
    search,
    setSearch,
    selectedIds,
    setSelectedIds,
    isModalOpen,
    setIsModalOpen,
    editingQuestion,
    currentPage,
    setCurrentPage,
    itemsPerPage,
    fetchQuestions,
    handleOpenCreateModal,
    handleOpenEditModal,
    handleDeleteQuestion,
    handleBulkDelete,
    pendingDeleteQuestionId,
    confirmDeleteQuestion,
    cancelDeleteQuestion,
    pendingBulkDeleteOpen,
    confirmBulkDelete,
    cancelBulkDelete,
    filteredQuestions,
    totalPages,
    paginatedQuestions,
    handleSelectAll,
    handleToggleSelectOne,
    isAllSelected,
  };
}

export type QuestionBankViewFacade = ReturnType<typeof useQuestionBankView>;

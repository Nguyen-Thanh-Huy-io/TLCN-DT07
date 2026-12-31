import React from 'react';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ALL_FILTER_VALUE, QuizScope, QuizStatusEnum } from '@/constants/enums';
import { USER_ROLE } from '@/services/auth/public-auth.service';
import type { QuestionBankItem, StandaloneQuizItem } from '@/services/entities/quiz.service';
import { QuizQuestionType } from '@/types/quiz.types';
import { QuizManagementView } from '@/features/quiz/components/QuizManagementView';
import { QuestionBankTable } from '@/features/quiz/components/QuestionBankViewParts';
import type { QuestionBankViewFacade } from '@/features/quiz/facades/useQuizManagementFacade';
import {
  QUESTION_READONLY_TOOLTIP,
  QUIZ_READONLY_TOOLTIP,
} from '@/features/quiz/utils/practice-quiz.helper';

const mockUseAuthSession = vi.fn();
const mockQuizzes: StandaloneQuizItem[] = [
  {
    id: 'quiz-own',
    title: 'Đề của Editor 1',
    scope: QuizScope.PRACTICE,
    timeLimitMinutes: 15,
    passingScorePercent: 70,
    questionCount: 2,
    questions: [],
    status: QuizStatusEnum.ACTIVE,
    createdBy: 'ed-1',
    creatorName: 'Nguyễn Biên Tập',
    createdAt: '2026-12-20T00:00:00Z',
    updatedAt: '2026-12-20T00:00:00Z',
  },
  {
    id: 'quiz-other',
    title: 'Đề cũ hệ thống',
    scope: QuizScope.PRACTICE,
    timeLimitMinutes: 20,
    passingScorePercent: 80,
    questionCount: 3,
    questions: [],
    status: QuizStatusEnum.ACTIVE,
    createdBy: null,
    creatorName: null,
    createdAt: '2026-12-19T00:00:00Z',
    updatedAt: '2026-12-19T00:00:00Z',
  },
];

const mockQuestions: QuestionBankItem[] = [
  {
    id: 'q-own',
    type: QuizQuestionType.TRUE_FALSE,
    prompt: 'Câu hỏi của tôi',
    difficulty: 'EASY',
    points: 10,
    data: { correctAnswer: true },
    createdBy: 'ed-1',
    creatorName: 'Nguyễn Biên Tập',
    createdAt: '2026-12-20T00:00:00Z',
    updatedAt: '2026-12-20T00:00:00Z',
  },
  {
    id: 'q-other',
    type: QuizQuestionType.TRUE_FALSE,
    prompt: 'Câu hỏi của người khác',
    difficulty: 'MEDIUM',
    points: 10,
    data: { correctAnswer: false },
    createdBy: 'ed-2',
    creatorName: null,
    createdAt: '2026-12-19T00:00:00Z',
    updatedAt: '2026-12-19T00:00:00Z',
  },
];

vi.mock('@/services/auth/use-auth-session', () => ({
  useAuthSession: () => mockUseAuthSession(),
}));

vi.mock('@/features/quiz/facades/useQuizManagementFacade', () => ({
  useQuizManagementFacade: () => ({
    quizzes: mockQuizzes,
    topics: [],
    selectedTopicId: ALL_FILTER_VALUE,
    setSelectedTopicId: vi.fn(),
    loading: false,
    actionLoading: false,
    search: '',
    setSearch: vi.fn(),
    filterStatus: ALL_FILTER_VALUE,
    setFilterStatus: vi.fn(),
    filterScope: ALL_FILTER_VALUE,
    setFilterScope: vi.fn(),
    stats: { totalQuizzes: 2, activeQuizzes: 2, draftQuizzes: 0, totalQuestions: 5 },
    previewQuiz: null,
    handleOpenQuizPreview: vi.fn(),
    handleCloseQuizPreview: vi.fn(),
    isEditorOpen: false,
    editingQuiz: null,
    handleOpenCreate: vi.fn(),
    handleOpenEdit: vi.fn(),
    handleCloseEditor: vi.fn(),
    pendingDeleteQuizId: null,
    requestDeleteQuiz: vi.fn(),
    confirmDeleteQuiz: vi.fn(),
    cancelDeleteQuiz: vi.fn(),
    handleSaveQuiz: vi.fn(),
  }),
}));

vi.mock('@/features/quiz/components/QuizPreviewModal', () => ({
  QuizPreviewModal: () => null,
}));
vi.mock('@/features/quiz/components/StandaloneQuizEditorModal', () => ({
  StandaloneQuizEditorModal: () => null,
}));
vi.mock('@/features/quiz/components/TopicTreeFilterButton', () => ({
  TopicTreeFilterButton: () => null,
}));

function makeQuestionFacade(): QuestionBankViewFacade {
  return {
    topics: [],
    loading: false,
    selectedType: ALL_FILTER_VALUE,
    setSelectedType: vi.fn(),
    selectedDifficulty: ALL_FILTER_VALUE,
    setSelectedDifficulty: vi.fn(),
    selectedTopicId: ALL_FILTER_VALUE,
    setSelectedTopicId: vi.fn(),
    search: '',
    setSearch: vi.fn(),
    selectedIds: [],
    setSelectedIds: vi.fn(),
    isModalOpen: false,
    setIsModalOpen: vi.fn(),
    editingQuestion: null,
    currentPage: 1,
    setCurrentPage: vi.fn(),
    itemsPerPage: 10,
    fetchQuestions: vi.fn(),
    handleOpenCreateModal: vi.fn(),
    handleOpenEditModal: vi.fn(),
    handleDeleteQuestion: vi.fn(),
    handleBulkDelete: vi.fn(),
    pendingDeleteQuestionId: null,
    confirmDeleteQuestion: vi.fn(),
    cancelDeleteQuestion: vi.fn(),
    pendingBulkDeleteOpen: false,
    confirmBulkDelete: vi.fn(),
    cancelBulkDelete: vi.fn(),
    filteredQuestions: mockQuestions,
    totalPages: 1,
    paginatedQuestions: mockQuestions,
    handleSelectAll: vi.fn(),
    handleToggleSelectOne: vi.fn(),
    isAllSelected: false,
  };
}

describe('Quiz & QuestionBank ownership UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('QuizManagementView shows creatorName (fallback Hệ thống) and restricts MODERATOR to own quizzes', () => {
    mockUseAuthSession.mockReturnValue({ id: 'ed-1', role: USER_ROLE.MODERATOR });
    render(<QuizManagementView />);

    expect(screen.getByText('Nguyễn Biên Tập')).toBeInTheDocument();
    expect(screen.getByText('Hệ thống')).toBeInTheDocument();

    expect(screen.getByTitle('Chỉnh sửa đề thi')).not.toBeDisabled();
    expect(screen.getByTitle('Xóa đề thi')).not.toBeDisabled();

    const lockedButtons = screen.getAllByTitle(QUIZ_READONLY_TOOLTIP);
    expect(lockedButtons).toHaveLength(3);
    lockedButtons.forEach((btn) => expect(btn).toBeDisabled());
  });

  it('QuizManagementView locks edit/delete on other users quizzes even for ADMIN', () => {
    mockUseAuthSession.mockReturnValue({ id: 'ed-1', role: USER_ROLE.ADMIN });
    render(<QuizManagementView />);

    expect(screen.getByTitle('Chỉnh sửa đề thi')).not.toBeDisabled();
    expect(screen.getByTitle('Xóa đề thi')).not.toBeDisabled();

    const lockedForAdminOwn = screen.getAllByTitle(QUIZ_READONLY_TOOLTIP);
    expect(lockedForAdminOwn).toHaveLength(3);
    lockedForAdminOwn.forEach((btn) => expect(btn).toBeDisabled());
  });

  it('QuizManagementView locks all edit/delete buttons when ADMIN owns none of the quizzes', () => {
    mockUseAuthSession.mockReturnValue({ id: 'admin-1', role: USER_ROLE.ADMIN });
    render(<QuizManagementView />);

    const lockedButtons = screen.getAllByTitle(QUIZ_READONLY_TOOLTIP);
    expect(lockedButtons).toHaveLength(6);
    lockedButtons.forEach((btn) => expect(btn).toBeDisabled());
  });

  it('QuestionBankTable shows creatorName and locks edit/delete on other users questions for MODERATOR', () => {
    mockUseAuthSession.mockReturnValue({ id: 'ed-1', role: USER_ROLE.MODERATOR });
    render(<QuestionBankTable facade={makeQuestionFacade()} />);

    expect(screen.getByText('Nguyễn Biên Tập')).toBeInTheDocument();
    expect(screen.getByText('Hệ thống')).toBeInTheDocument();

    expect(screen.getByTitle('Sửa câu hỏi')).not.toBeDisabled();
    expect(screen.getByTitle('Xóa câu hỏi')).not.toBeDisabled();

    const lockedButtons = screen.getAllByTitle(QUESTION_READONLY_TOOLTIP);
    expect(lockedButtons).toHaveLength(2);
    lockedButtons.forEach((btn) => expect(btn).toBeDisabled());
  });

  it('QuestionBankTable locks edit/delete on other users questions even for ADMIN', () => {
    mockUseAuthSession.mockReturnValue({ id: 'admin-1', role: USER_ROLE.ADMIN });
    render(<QuestionBankTable facade={makeQuestionFacade()} />);

    const lockedButtons = screen.getAllByTitle(QUESTION_READONLY_TOOLTIP);
    expect(lockedButtons).toHaveLength(4);
    lockedButtons.forEach((btn) => expect(btn).toBeDisabled());
  });

  it('QuizManagementView keeps edit hidden and delete disabled for SUPERADMIN on others quizzes', () => {
    mockUseAuthSession.mockReturnValue({ id: 'sa-1', role: USER_ROLE.SUPERADMIN });
    render(<QuizManagementView />);

    expect(screen.queryByTitle('Chỉnh sửa đề thi')).toBeNull();
    const deleteBtns = screen.getAllByTitle(QUIZ_READONLY_TOOLTIP);
    expect(deleteBtns).toHaveLength(2);
    deleteBtns.forEach((btn) => expect(btn).toBeDisabled());
  });

  it('QuestionBankTable keeps edit hidden and delete disabled for SUPERADMIN on others questions', () => {
    mockUseAuthSession.mockReturnValue({ id: 'sa-1', role: USER_ROLE.SUPERADMIN });
    render(<QuestionBankTable facade={makeQuestionFacade()} />);

    expect(screen.queryByTitle('Sửa câu hỏi')).toBeNull();
    const deleteBtns = screen.getAllByTitle(QUESTION_READONLY_TOOLTIP);
    expect(deleteBtns).toHaveLength(2);
    deleteBtns.forEach((btn) => expect(btn).toBeDisabled());
  });
});

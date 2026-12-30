import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { pointCoordinates } from '@/components/timeline/TimelineEditorialRibbon';
import {
  PracticeExamSidebar,
  PracticeQuestionCard,
  QuizSelectorGrid,
} from '@/features/quiz/components/PracticeQuizParts';
import { TopicFilterDropdown } from '@/features/quiz/components/TopicFilterDropdown';
import {
  ALL_TOPICS_ID,
  buildExamDisplayUnits,
  computeQuestionStartNumbers,
  type QuizTopicOption,
} from '@/features/quiz/utils/practice-quiz.helper';
import { QuizQuestionType, type QuizQuestion } from '@/features/lessons/types/editor.types';
import { QuestionBody } from '@/features/public-curriculum/components/hub/HubLessonQuiz';
import type { PracticeQuizItem } from '@/services/entities/quiz.service';

afterEach(() => {
  cleanup();
});

function makeQuiz(index: number): PracticeQuizItem {
  return {
    id: `quiz-${index}`,
    title: `Đề luyện tập số ${index}`,
    description: null,
    topicId: 'topic-1',
    topics: [{ id: 'topic-1', name: 'Lịch sử Việt Nam' }],
    questions: [{ id: `q-${index}`, type: 'SINGLE_CHOICE', prompt: 'Câu hỏi', options: [] }] as never,
    timeLimitMinutes: 15,
    passingScorePercent: 70,
  } as unknown as PracticeQuizItem;
}

describe('TimelineEditorialRibbon deterministic coordinates (SSR/CSR hydration safety)', () => {
  it('rounds x and y to at most 2 decimal places across 28 points', () => {
    const total = 28;
    for (let i = 0; i < total; i += 1) {
      const { x, y } = pointCoordinates(i, total);
      expect(Number(x.toFixed(2))).toBe(x);
      expect(Number(y.toFixed(2))).toBe(y);
      const labelY = Math.round((y - 12) * 100) / 100;
      expect(Number(labelY.toFixed(2))).toBe(labelY);
    }
  });
});

describe('TopicFilterDropdown searchable popover', () => {
  const topics: QuizTopicOption[] = [
    { id: 't-vn', name: 'Lịch sử Việt Nam', depth: 0, count: 10 },
    { id: 't-dbp', name: 'Chiến thắng Điện Biên Phủ', depth: 1, count: 3 },
    { id: 't-world', name: 'Chiến tranh Thế giới thứ II', depth: 0, count: 2 },
  ];

  it('filters topics accent-insensitively and triggers selection & clear', () => {
    const onSelect = vi.fn();
    render(
      <TopicFilterDropdown
        selectedTopicId={ALL_TOPICS_ID}
        onSelectTopic={onSelect}
        topics={topics}
        totalCount={24}
        disabled={false}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Lọc theo chủ đề' }));
    const searchInput = screen.getByLabelText('Tìm nhanh chủ đề');
    fireEvent.change(searchInput, { target: { value: 'dien bien' } });

    expect(screen.getByText('Chiến thắng Điện Biên Phủ')).toBeTruthy();
    expect(screen.queryByText('Chiến tranh Thế giới thứ II')).toBeNull();

    fireEvent.click(screen.getByRole('option', { name: /Chiến thắng Điện Biên Phủ/i }));
    expect(onSelect).toHaveBeenCalledWith('t-dbp');
  });
});

describe('QuizSelectorGrid pagination (9 items per page)', () => {
  it('paginates 24 quizzes into 3 pages and resets to page 1 when resetKey changes', () => {
    const quizzes = Array.from({ length: 24 }, (_, idx) => makeQuiz(idx + 1));
    const onOpenQuiz = vi.fn();
    const onClearFilters = vi.fn();

    const { rerender } = render(
      <QuizSelectorGrid
        quizzes={quizzes}
        resetKey="::ALL"
        onOpenQuiz={onOpenQuiz}
        onClearFilters={onClearFilters}
      />,
    );

    expect(screen.getByText('Đề luyện tập số 1')).toBeTruthy();
    expect(screen.getByText('Đề luyện tập số 9')).toBeTruthy();
    expect(screen.queryByText('Đề luyện tập số 10')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Trang sau' }));
    expect(screen.getByText('Đề luyện tập số 10')).toBeTruthy();
    expect(screen.getByText('Đề luyện tập số 18')).toBeTruthy();
    expect(screen.queryByText('Đề luyện tập số 1')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: '3' }));
    expect(screen.getByText('Đề luyện tập số 19')).toBeTruthy();
    expect(screen.getByText('Đề luyện tập số 24')).toBeTruthy();

    rerender(
      <QuizSelectorGrid
        quizzes={quizzes.slice(0, 12)}
        resetKey="filtered::t-vn"
        onOpenQuiz={onOpenQuiz}
        onClearFilters={onClearFilters}
      />,
    );
    expect(screen.getByText('Đề luyện tập số 1')).toBeTruthy();
    expect(screen.queryByText('Đề luyện tập số 10')).toBeNull();
  });
});

describe('Continuous numbering for PASSAGE_GROUP & simplified exam sidebar', () => {
  const sampleQuestions: QuizQuestion[] = [
    {
      id: 'pg-1',
      type: QuizQuestionType.PASSAGE_GROUP,
      prompt: 'Đọc đoạn tư liệu về chiến thắng Bạch Đằng.',
      passageSource: 'Đại Việt sử ký toàn thư',
      subQuestions: [
        { id: 's1', type: QuizQuestionType.TRUE_FALSE, prompt: 'Ý 1', correctAnswer: true },
        { id: 's2', type: QuizQuestionType.TRUE_FALSE, prompt: 'Ý 2', correctAnswer: false },
        { id: 's3', type: QuizQuestionType.TRUE_FALSE, prompt: 'Ý 3', correctAnswer: true },
        { id: 's4', type: QuizQuestionType.TRUE_FALSE, prompt: 'Ý 4', correctAnswer: false },
      ],
    },
    {
      id: 'q-single-1',
      type: QuizQuestionType.TRUE_FALSE,
      prompt: 'Câu đơn thứ nhất',
      correctAnswer: true,
    },
    {
      id: 'q-single-2',
      type: QuizQuestionType.TRUE_FALSE,
      prompt: 'Câu đơn thứ hai',
      correctAnswer: false,
    },
  ];

  it('numbers 1 PASSAGE_GROUP (4 sub) + 2 single questions continuously as 1..6 without sidebar filter pills', () => {
    const startNumbers = computeQuestionStartNumbers(sampleQuestions);
    expect(startNumbers).toEqual([1, 5, 6]);

    const units = buildExamDisplayUnits({
      questions: sampleQuestions,
      answers: {},
      answeredFlags: [false, false, false],
      flaggedIds: new Set(),
      result: null,
    });
    expect(units.map((u) => u.displayNumber)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(units[0].domId).toBe('question-sub-s1');
    expect(units[3].domId).toBe('question-sub-s4');
    expect(units[4].domId).toBe('question-box-1');

    const onJumpToUnit = vi.fn();
    render(
      <div>
        <PracticeExamSidebar
          timeLeft={600}
          totalTimeMinutes={15}
          examStarted={true}
          submitted={false}
          submitting={false}
          submitError={null}
          onStartExam={vi.fn()}
          onSubmitExam={vi.fn()}
          onResetExam={vi.fn()}
          displayUnits={units}
          scorePercent={0}
          correctCount={0}
          wrongCount={0}
          hasPassageQuestions={true}
          showWrongOnly={false}
          onToggleWrongOnly={vi.fn()}
          onJumpToUnit={onJumpToUnit}
          isStaff={false}
          onOpenStatistics={vi.fn()}
        />
        {sampleQuestions.map((q, idx) => (
          <PracticeQuestionCard
            key={q.id}
            domId={`question-box-${idx}`}
            question={q}
            index={idx}
            startNumber={startNumbers[idx]}
            answer={undefined}
            submitted={false}
            isCorrect={undefined}
            setAnswer={vi.fn()}
            moveOrderingItem={vi.fn()}
          />
        ))}
      </div>,
    );

    expect(screen.queryByRole('group', { name: 'Lọc câu hỏi trong bài thi' })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Tất cả \(/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Chưa làm \(/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Đã ghim \(/ })).toBeNull();
    expect(screen.getByText('0/6 đã làm')).toBeTruthy();

    expect(screen.getByRole('button', { name: 'Câu 1, chưa làm' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Câu 6, chưa làm' })).toBeTruthy();
    expect(screen.getByText('Đọc hiểu tư liệu chung')).toBeTruthy();
    expect(document.getElementById('question-sub-s1')?.textContent).toContain('1');
    expect(document.getElementById('question-sub-s4')?.textContent).toContain('4');
    expect(document.getElementById('question-box-1')?.textContent).toContain('5');
    expect(document.getElementById('question-box-2')?.textContent).toContain('6');

    fireEvent.click(screen.getByRole('button', { name: 'Câu 3, chưa làm' }));
    expect(onJumpToUnit).toHaveBeenCalledWith(expect.objectContaining({ displayNumber: 3, domId: 'question-sub-s3' }));
  });

  it('tracks sub-question answers and submitted subResults accurately while preserving inline a)/b) labels', () => {
    const units = buildExamDisplayUnits({
      questions: sampleQuestions,
      answers: { 'pg-1': { s1: true, s2: true } },
      answeredFlags: [true, true, false],
      flaggedIds: new Set(['pg-1']),
      result: {
        results: { 'pg-1': false, 'q-single-1': true, 'q-single-2': false },
        subResults: { 'pg-1': { s1: true, s2: false, s3: true, s4: true } },
      },
    });
    expect(units.map((u) => u.isAnswered)).toEqual([true, true, false, false, true, false]);
    expect(units.map((u) => u.isCorrect)).toEqual([true, false, true, true, true, false]);

    const { rerender } = render(
      <PracticeExamSidebar
        timeLeft={0}
        totalTimeMinutes={15}
        examStarted={true}
        submitted={true}
        submitting={false}
        submitError={null}
        onStartExam={vi.fn()}
        onSubmitExam={vi.fn()}
        onResetExam={vi.fn()}
        displayUnits={units}
        scorePercent={67}
        correctCount={4}
        wrongCount={2}
        totalGradableQuestions={6}
        hasPassageQuestions={true}
        showWrongOnly={false}
        onToggleWrongOnly={vi.fn()}
        onJumpToUnit={vi.fn()}
        isStaff={false}
        onOpenStatistics={vi.fn()}
      />,
    );
    expect(screen.getByText('4 đúng · 2 sai')).toBeTruthy();
    expect(screen.getByText('4/6 ý đúng')).toBeTruthy();

    rerender(
      <QuestionBody
        question={sampleQuestions[0]}
        answer={undefined}
        submitted={false}
        setAnswer={vi.fn()}
        moveOrderingItem={vi.fn()}
      />,
    );
    expect(screen.getByText('a)')).toBeTruthy();
    expect(screen.getByText('b)')).toBeTruthy();
  });
});

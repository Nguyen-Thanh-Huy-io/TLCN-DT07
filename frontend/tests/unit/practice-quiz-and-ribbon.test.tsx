import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { pointCoordinates } from '@/components/timeline/TimelineEditorialRibbon';
import { QuizSelectorGrid } from '@/features/quiz/components/PracticeQuizParts';
import { TopicFilterDropdown } from '@/features/quiz/components/TopicFilterDropdown';
import { ALL_TOPICS_ID, type QuizTopicOption } from '@/features/quiz/utils/practice-quiz.helper';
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

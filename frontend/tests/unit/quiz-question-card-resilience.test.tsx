import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  FALLBACK_QUIZ_QUESTION_TYPE_META,
  QuizQuestionType,
  createDefaultQuestion,
  getQuizQuestionTypeMeta,
  normalizeQuizQuestionType,
  type QuizQuestion,
} from '@/types/quiz.types';
import { QuizQuestionCard } from '@/features/lessons/components/quiz/QuizQuestionEditors';

function buildUntypedQuestion(raw: Record<string, unknown>): QuizQuestion {
  return raw as unknown as QuizQuestion;
}

describe('normalizeQuizQuestionType & getQuizQuestionTypeMeta', () => {
  it('normalizes canonical types, lowercase inputs, and legacy aliases', () => {
    expect(normalizeQuizQuestionType('single_choice')).toBe(QuizQuestionType.SINGLE_CHOICE);
    expect(normalizeQuizQuestionType(' mcq ')).toBe(QuizQuestionType.SINGLE_CHOICE);
    expect(normalizeQuizQuestionType('SINGLE')).toBe(QuizQuestionType.SINGLE_CHOICE);
    expect(normalizeQuizQuestionType('MULTI')).toBe(QuizQuestionType.MULTIPLE_CHOICE);
    expect(normalizeQuizQuestionType('tf')).toBe(QuizQuestionType.TRUE_FALSE);
    expect(normalizeQuizQuestionType('order')).toBe(QuizQuestionType.ORDERING);
    expect(normalizeQuizQuestionType('MATCH')).toBe(QuizQuestionType.MATCHING);
    expect(normalizeQuizQuestionType('fill')).toBe(QuizQuestionType.FILL_IN_BLANK);
    expect(normalizeQuizQuestionType('PASSAGE')).toBe(QuizQuestionType.PASSAGE_GROUP);
  });

  it('returns null for unknown, empty, or non-string values', () => {
    expect(normalizeQuizQuestionType(undefined)).toBeNull();
    expect(normalizeQuizQuestionType(null)).toBeNull();
    expect(normalizeQuizQuestionType('')).toBeNull();
    expect(normalizeQuizQuestionType(42)).toBeNull();
    expect(normalizeQuizQuestionType('LEGACY_UNKNOWN')).toBeNull();
  });

  it('always returns valid meta object with color, label, and shortLabel', () => {
    for (const sample of [
      undefined,
      null,
      '',
      'LEGACY_UNKNOWN',
      'MCQ',
      'single_choice',
      QuizQuestionType.TRUE_FALSE,
      {},
    ]) {
      const meta = getQuizQuestionTypeMeta(sample);
      expect(meta).toBeDefined();
      expect(typeof meta.color).toBe('string');
      expect(meta.color.length).toBeGreaterThan(0);
      expect(typeof meta.shortLabel).toBe('string');
      expect(meta.shortLabel.length).toBeGreaterThan(0);
      expect(typeof meta.label).toBe('string');
    }

    expect(getQuizQuestionTypeMeta(undefined)).toEqual(FALLBACK_QUIZ_QUESTION_TYPE_META);
    expect(getQuizQuestionTypeMeta('MCQ').shortLabel).toBe('1 đáp án');
  });

  it('creates PASSAGE_GROUP default question with empty subQuestions array', () => {
    const q = createDefaultQuestion(QuizQuestionType.PASSAGE_GROUP);
    expect(q.type).toBe(QuizQuestionType.PASSAGE_GROUP);
    if (q.type === QuizQuestionType.PASSAGE_GROUP) {
      expect(q.subQuestions).toEqual([]);
    }
  });
});

describe('QuizQuestionCard resilience against malformed question types', () => {
  it('renders without crashing when question.type is undefined and shows fallback message', () => {
    render(
      <QuizQuestionCard
        index={0}
        total={1}
        question={buildUntypedQuestion({ id: 'q-undef', prompt: 'Câu hỏi thiếu type' })}
        onChange={vi.fn()}
        onRemove={vi.fn()}
        onMove={vi.fn()}
      />,
    );

    expect(screen.getByText('Khác')).toBeInTheDocument();
    expect(screen.getByText('Câu hỏi thiếu type')).toBeInTheDocument();
    expect(
      screen.getByText('Dạng câu hỏi chưa hỗ trợ chỉnh sửa trực tiếp.'),
    ).toBeInTheDocument();
  });

  it('renders SingleChoiceEditor when question.type uses legacy alias MCQ', () => {
    render(
      <QuizQuestionCard
        index={0}
        total={1}
        question={buildUntypedQuestion({
          id: 'q-mcq',
          type: 'MCQ',
          prompt: 'Chiến thắng Bạch Đằng năm nào?',
          options: [
            { id: 'o1', text: '938', isCorrect: true },
            { id: 'o2', text: '981', isCorrect: false },
          ],
        })}
        onChange={vi.fn()}
        onRemove={vi.fn()}
        onMove={vi.fn()}
      />,
    );

    expect(screen.getByText('1 đáp án')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Chiến thắng Bạch Đằng năm nào?')).toBeInTheDocument();
    expect(screen.getByDisplayValue('938')).toBeInTheDocument();
  });

  it('renders SingleChoiceEditor when question.type is lowercase single_choice', () => {
    render(
      <QuizQuestionCard
        index={0}
        total={1}
        question={buildUntypedQuestion({
          id: 'q-lower',
          type: 'single_choice',
          prompt: 'Câu hỏi chữ thường',
          options: [{ id: 'o1', text: 'Đáp án A', isCorrect: true }],
        })}
        onChange={vi.fn()}
        onRemove={vi.fn()}
        onMove={vi.fn()}
      />,
    );

    expect(screen.getByText('1 đáp án')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Câu hỏi chữ thường')).toBeInTheDocument();
  });

  it('renders safely when question.type is LEGACY_UNKNOWN and prompt is missing', () => {
    render(
      <QuizQuestionCard
        index={0}
        total={1}
        question={buildUntypedQuestion({ id: 'q-unknown', type: 'LEGACY_UNKNOWN' })}
        onChange={vi.fn()}
        onRemove={vi.fn()}
        onMove={vi.fn()}
      />,
    );

    expect(screen.getByText('Khác')).toBeInTheDocument();
    expect(screen.getByText('Câu hỏi chưa có nội dung')).toBeInTheDocument();
    expect(
      screen.getByText('Dạng câu hỏi chưa hỗ trợ chỉnh sửa trực tiếp.'),
    ).toBeInTheDocument();
  });
});

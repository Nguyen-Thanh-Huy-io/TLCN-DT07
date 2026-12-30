import React, { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { QuizQuestionType, type PassageSubQuestion } from '@/features/lessons/types/editor.types';
import { PassageGroupSubQuestionsEditor } from '@/features/quiz/components/PassageGroupSubQuestionsEditor';
import { QuestionCategorySection } from '@/features/quiz/components/QuestionBankModalParts';
import { QuestionBankStats } from '@/features/quiz/components/QuestionBankViewParts';
import {
  DEFAULT_QUESTION_POINTS,
  createDefaultMatchingPairs,
  createDefaultOptions,
  createDefaultOrderingItems,
  createDefaultPassageSubQuestions,
  parseInitialQuestionState,
  validateQuestionForm,
} from '@/features/quiz/components/question-modal.helper';

function PassageHarness({ initial = [] }: { initial?: PassageSubQuestion[] }) {
  const [source, setSource] = useState('');
  const [subs, setSubs] = useState<PassageSubQuestion[]>(initial);
  return (
    <PassageGroupSubQuestionsEditor
      passageSource={source}
      subQuestions={subs}
      onChangePassageSource={setSource}
      onChangeSubQuestions={setSubs}
    />
  );
}

describe('Question Bank & Passage Group UI cleanup', () => {
  it('hides Điểm số input in QuestionCategorySection and defaults new question points to 10', () => {
    render(
      <QuestionCategorySection
        topicIds={[]}
        topicsList={[]}
        onOpenTopicModal={vi.fn()}
        onRemoveTopic={vi.fn()}
      />,
    );

    expect(screen.queryByText('Điểm số')).toBeNull();
    expect(screen.queryByRole('spinbutton')).toBeNull();
    expect(parseInitialQuestionState(null).points).toBe(DEFAULT_QUESTION_POINTS);
    expect(DEFAULT_QUESTION_POINTS).toBe(10);

    const { container } = render(<QuestionBankStats />);
    expect(container.firstChild).toBeNull();
    expect(screen.queryByText('Tổng số câu hỏi')).toBeNull();
    expect(screen.queryByText('Trắc nghiệm 1 đáp án')).toBeNull();
    expect(screen.queryByText('Đã dùng trong đề')).toBeNull();
  });

  it('does not seed default sub-questions for PASSAGE_GROUP and blocks save when empty', () => {
    const subs = createDefaultPassageSubQuestions();
    expect(subs).toEqual([]);

    const err = validateQuestionForm(
      QuizQuestionType.PASSAGE_GROUP,
      'Đoạn tư liệu mẫu',
      createDefaultOptions(),
      createDefaultOrderingItems(),
      createDefaultMatchingPairs(),
      subs,
    );
    expect(err).toContain('ít nhất 1 câu hỏi con');
  });

  it('renders clean header, single "+ Thêm câu hỏi" dropdown at bottom, empty state, and allows deleting the last sub-question', () => {
    render(<PassageHarness />);

    expect(screen.getByText('Câu hỏi con (0)')).toBeInTheDocument();
    expect(screen.getByText('Chưa có câu hỏi con nào.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Trắc nghiệm' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Đúng / Sai' })).toBeNull();
    expect(screen.queryByRole('menu')).toBeNull();

    const trigger = screen.getByRole('button', { name: 'Thêm câu hỏi' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('menuitem', { name: 'Trắc nghiệm 1 đáp án' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Đúng / Sai' }));

    expect(screen.queryByRole('menu')).toBeNull();
    expect(screen.getByText('Câu hỏi con (1)')).toBeInTheDocument();

    const deleteBtn = screen.getByTitle('Xóa câu con');
    expect(deleteBtn).not.toBeDisabled();
    fireEvent.click(deleteBtn);

    expect(screen.getByText('Câu hỏi con (0)')).toBeInTheDocument();
    expect(screen.getByText('Chưa có câu hỏi con nào.')).toBeInTheDocument();
  });

  it('closes dropdown on Escape and outside click, and supports adding both sub-question types with Câu 1 / Câu 2 labels and pill highlight', () => {
    render(
      <div>
        <div data-testid="outside-area">Ngoài</div>
        <PassageHarness />
      </div>,
    );

    const trigger = screen.getByRole('button', { name: 'Thêm câu hỏi' });
    fireEvent.click(trigger);
    expect(screen.getByRole('menu')).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();

    fireEvent.click(trigger);
    expect(screen.getByRole('menu')).toBeInTheDocument();
    fireEvent.mouseDown(screen.getByTestId('outside-area'));
    expect(screen.queryByRole('menu')).toBeNull();

    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Trắc nghiệm 1 đáp án' }));
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Đúng / Sai' }));

    expect(screen.getByText('Câu 1')).toBeInTheDocument();
    expect(screen.getByText('Câu 2')).toBeInTheDocument();
    expect(screen.queryByText(/Ý a\)/)).toBeNull();
    expect(screen.queryByRole('radio')).toBeNull();

    const correctPill = screen.getByRole('button', { name: '✓ Đúng' });
    expect(correctPill).toHaveAttribute('aria-pressed', 'true');
    expect(correctPill.parentElement?.className).toContain('border-emerald-400');
    expect(correctPill.parentElement?.className).toContain('bg-emerald-50/70');

    const pickButtons = screen.getAllByRole('button', { name: 'Chọn' });
    expect(pickButtons).toHaveLength(3);
    fireEvent.click(pickButtons[0]);

    expect(pickButtons[0]).toHaveTextContent('✓ Đúng');
    expect(pickButtons[0]).toHaveAttribute('aria-pressed', 'true');
    expect(pickButtons[0].parentElement?.className).toContain('bg-emerald-50/70');
  });
});

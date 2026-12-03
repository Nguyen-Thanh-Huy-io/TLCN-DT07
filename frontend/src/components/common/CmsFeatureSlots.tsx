'use client';

import React, { type ComponentType, type RefObject } from 'react';
import type { QuizQuestion } from '@/types/quiz.types';
import type { QuestionBankItem } from '@/services/entities/quiz.service';

export interface QuestionBankPickerSlotProps {
  isOpen: boolean;
  onClose: () => void;
  onPick: (questions: QuizQuestion[], pickedItems?: QuestionBankItem[]) => void;
  alreadySelectedIds?: string[];
  topicId?: string;
  newQuestionTopicIds?: string[];
}

export interface LessonInteractiveIslandsSlotProps {
  containerRef: RefObject<HTMLElement | null>;
  html: string;
  interactiveBlocks: readonly unknown[];
  sessionScopeKey?: string;
}

let questionBankPickerImpl: ComponentType<QuestionBankPickerSlotProps> | null = null;
let lessonInteractiveIslandsImpl: ComponentType<LessonInteractiveIslandsSlotProps> | null = null;

/**
 * Đăng ký component chọn câu hỏi từ Ngân hàng (Dependency Inversion cho features/lessons -> features/quiz).
 */
export function registerQuestionBankPicker(
  component: ComponentType<QuestionBankPickerSlotProps>,
): void {
  questionBankPickerImpl = component;
}

/**
 * Đăng ký component gắn các khối tương tác khi Xem trước CMS (Dependency Inversion cho features/lessons -> features/public-curriculum).
 */
export function registerLessonInteractiveIslands(
  component: ComponentType<LessonInteractiveIslandsSlotProps>,
): void {
  lessonInteractiveIslandsImpl = component;
}

export function QuestionBankPickerSlot(props: QuestionBankPickerSlotProps) {
  const Impl = questionBankPickerImpl;
  if (!Impl) return null;
  return <Impl {...props} />;
}

export function LessonInteractiveIslandsSlot(props: LessonInteractiveIslandsSlotProps) {
  const Impl = lessonInteractiveIslandsImpl;
  if (!Impl) return null;
  return <Impl {...props} />;
}

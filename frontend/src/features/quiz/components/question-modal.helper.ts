import { QuizQuestionType, OrderingItem, PassageSubQuestion, generateQuizId } from '@/features/lessons/types/editor.types';
import { MatchingPairsValue } from '@/components/common/MatchingPairsEditor';
import { QuestionBankItem } from '@/services/entities/quiz.service';
import {
  CircleDot,
  CheckSquare,
  HelpCircle,
  Clock,
  ArrowLeftRight,
  FileText,
} from 'lucide-react';
import React from 'react';

export type QuestionDifficulty = 'EASY' | 'MEDIUM' | 'HARD';

export interface OptionItemState {
  id: string;
  text: string;
  isCorrect: boolean;
  explanation?: string;
}

export interface QuestionTypeCardConfig {
  type: QuizQuestionType;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string; size?: number }>;
  isReady: boolean;
}

export const QUESTION_TYPE_CARDS: QuestionTypeCardConfig[] = [
  {
    type: QuizQuestionType.SINGLE_CHOICE,
    title: 'Chọn 1 đáp án',
    subtitle: 'Trắc nghiệm đơn',
    icon: CircleDot,
    isReady: true,
  },
  {
    type: QuizQuestionType.MULTIPLE_CHOICE,
    title: 'Nhiều đáp án',
    subtitle: 'Chọn nhiều lựa chọn',
    icon: CheckSquare,
    isReady: true,
  },
  {
    type: QuizQuestionType.TRUE_FALSE,
    title: 'Đúng / Sai',
    subtitle: 'Khẳng định mệnh đề',
    icon: HelpCircle,
    isReady: true,
  },
  {
    type: QuizQuestionType.ORDERING,
    title: 'Sắp xếp thứ tự',
    subtitle: 'Trình tự dòng thời gian',
    icon: Clock,
    isReady: true,
  },
  {
    type: QuizQuestionType.MATCHING,
    title: 'Ghép nối',
    subtitle: 'Nối cặp tương ứng',
    icon: ArrowLeftRight,
    isReady: true,
  },
  {
    type: QuizQuestionType.PASSAGE_GROUP,
    title: 'Đọc hiểu tư liệu',
    subtitle: '1 đoạn + nhiều câu con',
    icon: FileText,
    isReady: true,
  },
];

export function createDefaultPassageSubQuestions(): PassageSubQuestion[] {
  return [
    {
      id: generateQuizId('sub'),
      type: QuizQuestionType.SINGLE_CHOICE,
      prompt: '',
      options: createDefaultOptions(),
    },
    {
      id: generateQuizId('sub'),
      type: QuizQuestionType.TRUE_FALSE,
      prompt: '',
      correctAnswer: true,
    },
  ];
}

export function createDefaultMatchingPairs(): MatchingPairsValue {
  const l1 = generateQuizId('l');
  const r1 = generateQuizId('r');
  const l2 = generateQuizId('l');
  const r2 = generateQuizId('r');
  const l3 = generateQuizId('l');
  const r3 = generateQuizId('r');
  return {
    leftItems: [
      { id: l1, label: '' },
      { id: l2, label: '' },
      { id: l3, label: '' },
    ],
    rightItems: [
      { id: r1, label: '' },
      { id: r2, label: '' },
      { id: r3, label: '' },
    ],
    correctPairs: [
      { leftId: l1, rightId: r1 },
      { leftId: l2, rightId: r2 },
      { leftId: l3, rightId: r3 },
    ],
  };
}

export function createDefaultOptions(): OptionItemState[] {
  return [
    { id: generateQuizId('opt'), text: '', isCorrect: true },
    { id: generateQuizId('opt'), text: '', isCorrect: false },
    { id: generateQuizId('opt'), text: '', isCorrect: false },
    { id: generateQuizId('opt'), text: '', isCorrect: false },
  ];
}

export function createDefaultOrderingItems(): OrderingItem[] {
  return [
    { id: generateQuizId('item'), label: '' },
    { id: generateQuizId('item'), label: '' },
    { id: generateQuizId('item'), label: '' },
  ];
}

function validateChoiceQuestion(
  type: QuizQuestionType,
  options: OptionItemState[]
): string | null {
  if (options.length < 2) return 'Cần ít nhất 2 phương án lựa chọn.';
  if (options.some((o) => !o.text.trim())) {
    return 'Vui lòng nhập nội dung cho tất cả các phương án đáp án.';
  }
  const correctCount = options.filter((o) => o.isCorrect).length;
  if (type === QuizQuestionType.SINGLE_CHOICE && correctCount !== 1) {
    return 'Vui lòng đánh dấu chọn chính xác 1 đáp án đúng.';
  }
  if (type === QuizQuestionType.MULTIPLE_CHOICE && correctCount < 1) {
    return 'Vui lòng đánh dấu chọn ít nhất 1 đáp án đúng cho câu hỏi nhiều lựa chọn.';
  }
  return null;
}

function validateOrderingQuestion(orderingItems: OrderingItem[]): string | null {
  if (orderingItems.length < 2) {
    return 'Cần ít nhất 2 mốc sự kiện để sắp xếp dòng thời gian.';
  }
  if (orderingItems.some((it) => !it.label.trim())) {
    return 'Vui lòng nhập đầy đủ nội dung cho tất cả các mốc sự kiện.';
  }
  return null;
}

function validateMatchingQuestion(matchingPairsValue: MatchingPairsValue): string | null {
  if (matchingPairsValue.leftItems.length < 2) {
    return 'Cần ít nhất 2 cặp thông tin để tạo câu hỏi ghép nối.';
  }
  if (
    matchingPairsValue.leftItems.some((it) => !it.label.trim()) ||
    matchingPairsValue.rightItems.some((it) => !it.label.trim())
  ) {
    return 'Vui lòng nhập đầy đủ nội dung Vế A và Vế B cho tất cả các cặp ghép nối.';
  }
  return null;
}

function validatePassageGroupQuestion(subQuestions: PassageSubQuestion[]): string | null {
  if (subQuestions.length === 0) {
    return 'Câu hỏi Đọc hiểu tư liệu cần ít nhất 1 câu hỏi con bên dưới.';
  }
  for (let i = 0; i < subQuestions.length; i++) {
    const sub = subQuestions[i];
    const label = `Ý ${String.fromCharCode(97 + i)})`;
    if (!sub.prompt.trim()) {
      return `${label}: Vui lòng nhập nội dung câu hỏi con.`;
    }
    if (sub.type === QuizQuestionType.SINGLE_CHOICE) {
      if (sub.options.length < 2) {
        return `${label}: Cần ít nhất 2 phương án lựa chọn.`;
      }
      if (sub.options.some((o) => !o.text.trim())) {
        return `${label}: Vui lòng nhập đủ nội dung các phương án.`;
      }
      if (sub.options.filter((o) => o.isCorrect).length !== 1) {
        return `${label}: Vui lòng chọn chính xác 1 đáp án đúng.`;
      }
    }
  }
  return null;
}

export function validateQuestionForm(
  type: QuizQuestionType,
  prompt: string,
  options: OptionItemState[],
  orderingItems: OrderingItem[],
  matchingPairsValue: MatchingPairsValue,
  subQuestions: PassageSubQuestion[] = [],
): string | null {
  const cleanPromptText = prompt.replace(/<[^>]+>/g, '').trim();
  if (!cleanPromptText && !prompt.includes('<img')) {
    return type === QuizQuestionType.PASSAGE_GROUP
      ? 'Vui lòng nhập đoạn tư liệu / ngữ liệu chung.'
      : 'Vui lòng nhập nội dung câu hỏi.';
  }

  if (type === QuizQuestionType.SINGLE_CHOICE || type === QuizQuestionType.MULTIPLE_CHOICE) {
    return validateChoiceQuestion(type, options);
  }
  if (type === QuizQuestionType.ORDERING) {
    return validateOrderingQuestion(orderingItems);
  }
  if (type === QuizQuestionType.MATCHING) {
    return validateMatchingQuestion(matchingPairsValue);
  }
  if (type === QuizQuestionType.PASSAGE_GROUP) {
    return validatePassageGroupQuestion(subQuestions);
  }
  return null;
}

export function buildQuestionData(
  type: QuizQuestionType,
  options: OptionItemState[],
  correctAnswer: boolean,
  orderingItems: OrderingItem[],
  matchingPairsValue: MatchingPairsValue,
  passageSource = '',
  subQuestions: PassageSubQuestion[] = [],
) {
  if (type === QuizQuestionType.TRUE_FALSE) {
    return { correctAnswer };
  }
  if (type === QuizQuestionType.ORDERING) {
    return {
      items: orderingItems.map((it) => ({
        id: it.id,
        label: it.label.trim(),
      })),
      correctOrder: orderingItems.map((it) => it.id),
    };
  }
  if (type === QuizQuestionType.MATCHING) {
    return {
      leftItems: matchingPairsValue.leftItems.map((it) => ({
        id: it.id,
        label: it.label.trim(),
      })),
      rightItems: matchingPairsValue.rightItems.map((it) => ({
        id: it.id,
        label: it.label.trim(),
      })),
      correctPairs: matchingPairsValue.correctPairs,
    };
  }
  if (type === QuizQuestionType.PASSAGE_GROUP) {
    return {
      ...(passageSource.trim() ? { passageSource: passageSource.trim() } : {}),
      subQuestions: subQuestions.map((sub) =>
        sub.type === QuizQuestionType.SINGLE_CHOICE
          ? {
              ...sub,
              prompt: sub.prompt.trim(),
              options: sub.options.map((o) => ({ ...o, text: o.text.trim() })),
              ...(sub.explanation?.trim() ? { explanation: sub.explanation.trim() } : { explanation: undefined }),
            }
          : {
              ...sub,
              prompt: sub.prompt.trim(),
              ...(sub.explanation?.trim() ? { explanation: sub.explanation.trim() } : { explanation: undefined }),
            },
      ),
    };
  }
  return { options };
}

export interface InitialParsedQuestionState {
  type: QuizQuestionType;
  prompt: string;
  explanation: string;
  difficulty: QuestionDifficulty;
  points: number;
  topicIds: string[];
  correctAnswer: boolean;
  orderingItems: OrderingItem[];
  matchingPairsValue: MatchingPairsValue;
  options: OptionItemState[];
  expandedNotes: Record<string, boolean>;
  passageSource: string;
  subQuestions: PassageSubQuestion[];
}

function parseOrderingData(data?: Record<string, unknown>): OrderingItem[] {
  if (Array.isArray(data?.items) && data.items.length >= 2) {
    const rawItems: OrderingItem[] = data.items as OrderingItem[];
    const rawOrder: string[] = Array.isArray(data?.correctOrder) ? (data.correctOrder as string[]) : [];
    if (rawOrder.length === rawItems.length) {
      const itemMap = new Map(rawItems.map((it) => [it.id, it]));
      const sorted = rawOrder.map((id) => itemMap.get(id)).filter(Boolean) as OrderingItem[];
      return sorted.length === rawItems.length ? sorted : rawItems;
    }
    return rawItems;
  }
  return createDefaultOrderingItems();
}

function parseMatchingData(data?: Record<string, unknown>): MatchingPairsValue {
  if (
    Array.isArray(data?.leftItems) &&
    Array.isArray(data?.rightItems) &&
    Array.isArray(data?.correctPairs) &&
    data.leftItems.length >= 2
  ) {
    return {
      leftItems: data.leftItems as MatchingPairsValue['leftItems'],
      rightItems: data.rightItems as MatchingPairsValue['rightItems'],
      correctPairs: data.correctPairs as MatchingPairsValue['correctPairs'],
    };
  }
  return createDefaultMatchingPairs();
}

function parseOptionsData(data?: Record<string, unknown>): {
  options: OptionItemState[];
  expandedNotes: Record<string, boolean>;
} {
  if (Array.isArray(data?.options)) {
    const options = data.options as OptionItemState[];
    const notesMap: Record<string, boolean> = {};
    options.forEach((opt) => {
      if (opt.explanation && opt.explanation.trim()) {
        notesMap[opt.id] = true;
      }
    });
    return { options, expandedNotes: notesMap };
  }
  return { options: createDefaultOptions(), expandedNotes: {} };
}

function parsePassageGroupData(data?: Record<string, unknown>): {
  passageSource: string;
  subQuestions: PassageSubQuestion[];
} {
  const passageSource =
    typeof data?.passageSource === 'string' ? data.passageSource : '';
  const rawSubs = Array.isArray(data?.subQuestions)
    ? (data.subQuestions as PassageSubQuestion[])
    : [];
  return {
    passageSource,
    subQuestions: rawSubs.length > 0 ? rawSubs : createDefaultPassageSubQuestions(),
  };
}

export function parseInitialQuestionState(
  initialQuestion?: QuestionBankItem | null
): InitialParsedQuestionState {
  if (!initialQuestion) {
    return {
      type: QuizQuestionType.SINGLE_CHOICE,
      prompt: '',
      explanation: '',
      difficulty: 'MEDIUM',
      points: 1,
      topicIds: [],
      correctAnswer: true,
      orderingItems: createDefaultOrderingItems(),
      matchingPairsValue: createDefaultMatchingPairs(),
      options: createDefaultOptions(),
      expandedNotes: {},
      passageSource: '',
      subQuestions: createDefaultPassageSubQuestions(),
    };
  }

  const { options, expandedNotes } = parseOptionsData(initialQuestion.data);
  const { passageSource, subQuestions } = parsePassageGroupData(initialQuestion.data);

  return {
    type: initialQuestion.type,
    prompt: initialQuestion.prompt || '',
    explanation: initialQuestion.explanation || '',
    difficulty: initialQuestion.difficulty || 'MEDIUM',
    points: initialQuestion.points ?? 1,
    topicIds: initialQuestion.topics?.map((t) => t.id) || [],
    correctAnswer:
      typeof initialQuestion.data?.correctAnswer === 'boolean'
        ? initialQuestion.data.correctAnswer
        : true,
    orderingItems: parseOrderingData(initialQuestion.data),
    matchingPairsValue: parseMatchingData(initialQuestion.data),
    options,
    expandedNotes,
    passageSource,
    subQuestions,
  };
}

export enum QuizQuestionType {
  SINGLE_CHOICE = 'SINGLE_CHOICE',
  TRUE_FALSE = 'TRUE_FALSE',
  MULTIPLE_CHOICE = 'MULTIPLE_CHOICE',
  ORDERING = 'ORDERING',
  MATCHING = 'MATCHING',
  FILL_IN_BLANK = 'FILL_IN_BLANK',
  PASSAGE_GROUP = 'PASSAGE_GROUP',
}

interface BaseQuizQuestion {
  id: string;
  type: QuizQuestionType;
  prompt: string;
  explanation?: string;
}

export interface MultipleChoiceOption {
  id: string;
  text: string;
  isCorrect: boolean;
  explanation?: string;
}

export interface SingleChoiceQuestion extends BaseQuizQuestion {
  type: QuizQuestionType.SINGLE_CHOICE;
  options: MultipleChoiceOption[];
}

export interface MultipleChoiceQuestion extends BaseQuizQuestion {
  type: QuizQuestionType.MULTIPLE_CHOICE;
  options: MultipleChoiceOption[];
}

export interface TrueFalseQuestion extends BaseQuizQuestion {
  type: QuizQuestionType.TRUE_FALSE;
  correctAnswer: boolean;
}

export interface OrderingItem {
  id: string;
  label: string;
}

export interface OrderingQuestion extends BaseQuizQuestion {
  type: QuizQuestionType.ORDERING;
  items: OrderingItem[];
  correctOrder: string[];
}

export interface MatchingItem {
  id: string;
  label: string;
}

export interface MatchingPair {
  leftId: string;
  rightId: string;
}

export interface MatchingQuestion extends BaseQuizQuestion {
  type: QuizQuestionType.MATCHING;
  leftItems: MatchingItem[];
  rightItems: MatchingItem[];
  correctPairs: MatchingPair[];
}

export interface FillInBlankQuestion extends BaseQuizQuestion {
  type: QuizQuestionType.FILL_IN_BLANK;
  acceptedAnswers: string[];
  caseSensitive?: boolean;
}

export type PassageSubQuestion =
  | {
      id: string;
      type: QuizQuestionType.SINGLE_CHOICE;
      prompt: string;
      options: MultipleChoiceOption[];
      explanation?: string;
    }
  | {
      id: string;
      type: QuizQuestionType.TRUE_FALSE;
      prompt: string;
      correctAnswer: boolean;
      explanation?: string;
    };

export interface PassageGroupQuestion extends BaseQuizQuestion {
  type: QuizQuestionType.PASSAGE_GROUP;
  passageSource?: string;
  subQuestions: PassageSubQuestion[];
}

export type QuizQuestion =
  | SingleChoiceQuestion
  | MultipleChoiceQuestion
  | TrueFalseQuestion
  | OrderingQuestion
  | MatchingQuestion
  | FillInBlankQuestion
  | PassageGroupQuestion;

export interface QuizItem {
  id: string;
  lessonId: string;
  title?: string | null;
  passingScorePercent?: number | null;
  questions: QuizQuestion[];
  createdAt: string;
  updatedAt: string;
}

export type UserQuizAnswer =
  | string // SINGLE_CHOICE (optionId) | FILL_IN_BLANK (text)
  | boolean // TRUE_FALSE
  | string[] // MULTIPLE_CHOICE (selected optionIds) | ORDERING (ordered itemIds)
  | Record<string, string | boolean>; // MATCHING (leftId -> rightId) | PASSAGE_GROUP (subId -> optionId|boolean)

export const QUIZ_QUESTION_TYPE_META: Record<
  QuizQuestionType,
  { label: string; shortLabel: string; color: string }
> = {
  [QuizQuestionType.SINGLE_CHOICE]: {
    label: 'Chọn 1 đáp án',
    shortLabel: '1 đáp án',
    color: 'text-blue-600 bg-blue-50 border-blue-200',
  },
  [QuizQuestionType.TRUE_FALSE]: {
    label: 'Đúng / Sai',
    shortLabel: 'Đúng/Sai',
    color: 'text-emerald-600 bg-emerald-50 border-emerald-200',
  },
  [QuizQuestionType.MULTIPLE_CHOICE]: {
    label: 'Nhiều đáp án',
    shortLabel: 'Nhiều đáp án',
    color: 'text-indigo-600 bg-indigo-50 border-indigo-200',
  },
  [QuizQuestionType.ORDERING]: {
    label: 'Sắp xếp thứ tự',
    shortLabel: 'Sắp xếp',
    color: 'text-amber-600 bg-amber-50 border-amber-200',
  },
  [QuizQuestionType.MATCHING]: {
    label: 'Ghép nối',
    shortLabel: 'Ghép nối',
    color: 'text-violet-600 bg-violet-50 border-violet-200',
  },
  [QuizQuestionType.FILL_IN_BLANK]: {
    label: 'Điền vào chỗ trống',
    shortLabel: 'Điền khuyết',
    color: 'text-cyan-600 bg-cyan-50 border-cyan-200',
  },
  [QuizQuestionType.PASSAGE_GROUP]: {
    label: 'Đọc hiểu tư liệu chung',
    shortLabel: 'Đoạn tư liệu',
    color: 'text-amber-700 bg-amber-50 border-amber-200',
  },
};

let quizIdCounter = 0;
export const generateQuizId = (prefix: string): string => {
  quizIdCounter += 1;
  return `${prefix}_${Date.now()}_${quizIdCounter}`;
};

export function createDefaultQuestion(type: QuizQuestionType): QuizQuestion {
  const id = generateQuizId('q');

  switch (type) {
    case QuizQuestionType.SINGLE_CHOICE:
      return {
        id,
        type,
        prompt: '',
        options: [
          { id: generateQuizId('opt'), text: '', isCorrect: true },
          { id: generateQuizId('opt'), text: '', isCorrect: false },
        ],
      };

    case QuizQuestionType.MULTIPLE_CHOICE:
      return {
        id,
        type,
        prompt: '',
        options: [
          { id: generateQuizId('opt'), text: '', isCorrect: true },
          { id: generateQuizId('opt'), text: '', isCorrect: true },
          { id: generateQuizId('opt'), text: '', isCorrect: false },
        ],
      };

    case QuizQuestionType.TRUE_FALSE:
      return { id, type, prompt: '', correctAnswer: true };

    case QuizQuestionType.ORDERING: {
      const items = [
        { id: generateQuizId('item'), label: '' },
        { id: generateQuizId('item'), label: '' },
      ];
      return { id, type, prompt: '', items, correctOrder: items.map((i) => i.id) };
    }

    case QuizQuestionType.MATCHING: {
      const l1 = generateQuizId('l');
      const r1 = generateQuizId('r');
      return {
        id,
        type,
        prompt: '',
        leftItems: [{ id: l1, label: '' }],
        rightItems: [{ id: r1, label: '' }],
        correctPairs: [{ leftId: l1, rightId: r1 }],
      };
    }

    case QuizQuestionType.FILL_IN_BLANK:
      return { id, type, prompt: '', acceptedAnswers: [''], caseSensitive: false };

    case QuizQuestionType.PASSAGE_GROUP:
      return {
        id,
        type,
        prompt: '',
        passageSource: '',
        subQuestions: [
          {
            id: generateQuizId('sub'),
            type: QuizQuestionType.SINGLE_CHOICE,
            prompt: '',
            options: [
              { id: generateQuizId('opt'), text: '', isCorrect: true },
              { id: generateQuizId('opt'), text: '', isCorrect: false },
            ],
          },
          {
            id: generateQuizId('sub'),
            type: QuizQuestionType.TRUE_FALSE,
            prompt: '',
            correctAnswer: true,
          },
        ],
      };

    default:
      throw new Error(`Dạng câu hỏi không được hỗ trợ: ${type}`);
  }
}

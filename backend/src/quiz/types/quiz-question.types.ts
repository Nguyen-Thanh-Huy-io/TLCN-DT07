/**
 * Các dạng câu hỏi hỗ trợ trong Đề ôn tập cuối bài (Quiz).
 * Không khai báo enum Prisma tương ứng vì `type` nằm trong cột JSONB `questions`,
 * không phải cột DB (theo đúng cách `LessonBlockType` của Lesson.content đang làm).
 */
export enum QuizQuestionType {
  SINGLE_CHOICE = 'SINGLE_CHOICE',
  MULTIPLE_CHOICE = 'MULTIPLE_CHOICE',
  TRUE_FALSE = 'TRUE_FALSE',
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

export interface SingleChoiceQuestionOption {
  id: string;
  text: string;
  isCorrect: boolean;
  explanation?: string; // Ghi chú giải thích riêng cho lựa chọn này (ví dụ: vì sao sai/đúng)
}

export interface SingleChoiceQuestion extends BaseQuizQuestion {
  type: QuizQuestionType.SINGLE_CHOICE;
  options: SingleChoiceQuestionOption[];
}

export interface MultipleChoiceQuestionOption {
  id: string;
  text: string;
  isCorrect: boolean;
  explanation?: string; // Ghi chú giải thích riêng cho lựa chọn này
}

export interface MultipleChoiceQuestion extends BaseQuizQuestion {
  type: QuizQuestionType.MULTIPLE_CHOICE;
  options: MultipleChoiceQuestionOption[];
}

export interface TrueFalseQuestion extends BaseQuizQuestion {
  type: QuizQuestionType.TRUE_FALSE;
  correctAnswer: boolean;
}

export interface OrderingQuestion extends BaseQuizQuestion {
  type: QuizQuestionType.ORDERING;
  items: Array<{ id: string; label: string }>;
  correctOrder: string[];
}

export interface MatchingQuestion extends BaseQuizQuestion {
  type: QuizQuestionType.MATCHING;
  leftItems: Array<{ id: string; label: string }>;
  rightItems: Array<{ id: string; label: string }>;
  correctPairs: Array<{ leftId: string; rightId: string }>;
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
      options: SingleChoiceQuestionOption[];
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

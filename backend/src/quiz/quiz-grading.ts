import {
  FillInBlankQuestion,
  MatchingQuestion,
  OrderingQuestion,
  PassageGroupQuestion,
  QuizQuestion,
  QuizQuestionType,
  TrueFalseQuestion,
} from './types/quiz-question.types';

/**
 * Câu trả lời của người học cho 1 câu hỏi — cùng định dạng client gửi lên:
 * SINGLE_CHOICE: optionId · MULTIPLE_CHOICE: optionId[] · TRUE_FALSE: boolean ·
 * FILL_IN_BLANK: chuỗi · ORDERING: itemId[] theo thứ tự · MATCHING: { leftId: rightId } ·
 * PASSAGE_GROUP: { subQuestionId: optionId | boolean }.
 */
export type QuizAnswer = unknown;

export interface QuestionGradingOutcome {
  isCorrect: boolean;
  /** Tỉ lệ điểm đạt được trong [0, 1] (hỗ trợ chấm từng phần cho PASSAGE_GROUP). */
  earnedRatio: number;
  subResults?: Record<string, boolean>;
}

export interface QuizGradingResult {
  correctCount: number;
  totalQuestions: number;
  scorePercent: number;
  /** questionId → đúng/sai (PASSAGE_GROUP = true khi đúng toàn bộ câu con), để client tô màu theo kết quả server. */
  results: Record<string, boolean>;
  /** Chi tiết đúng/sai từng câu con cho PASSAGE_GROUP: questionId -> { subId: boolean }. */
  subResults?: Record<string, Record<string, boolean>>;
}

const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((v) => typeof v === 'string');

function gradeChoice(
  options: Array<{ id: string; isCorrect: boolean }>,
  answer: QuizAnswer,
): boolean {
  const selected =
    typeof answer === 'string' && answer
      ? [answer]
      : isStringArray(answer)
        ? answer
        : [];
  const correct = options.filter((o) => o.isCorrect).map((o) => o.id);
  if (correct.length === 0 || selected.length !== correct.length) return false;
  const selectedSet = new Set(selected);
  return correct.every((id) => selectedSet.has(id));
}

function gradeTrueFalse(q: TrueFalseQuestion, answer: QuizAnswer): boolean {
  return typeof answer === 'boolean' && answer === q.correctAnswer;
}

function gradeFillInBlank(q: FillInBlankQuestion, answer: QuizAnswer): boolean {
  if (typeof answer !== 'string' || !answer.trim()) return false;
  const normalize = (s: string) =>
    q.caseSensitive ? s.trim() : s.trim().toLowerCase();
  const candidate = normalize(answer);
  return (q.acceptedAnswers ?? []).some((acc) => normalize(acc) === candidate);
}

function gradeOrdering(q: OrderingQuestion, answer: QuizAnswer): boolean {
  const order = q.correctOrder ?? [];
  return (
    isStringArray(answer) &&
    answer.length === order.length &&
    order.every((id, idx) => answer[idx] === id)
  );
}

function gradeMatching(q: MatchingQuestion, answer: QuizAnswer): boolean {
  if (!answer || typeof answer !== 'object' || Array.isArray(answer)) {
    return false;
  }
  const pairs = answer as Record<string, unknown>;
  const expected = q.correctPairs ?? [];
  return (
    expected.length > 0 && expected.every((p) => pairs[p.leftId] === p.rightId)
  );
}

function gradePassageGroup(
  q: PassageGroupQuestion,
  answer: QuizAnswer,
): QuestionGradingOutcome {
  const ansMap =
    answer && typeof answer === 'object' && !Array.isArray(answer)
      ? (answer as Record<string, unknown>)
      : {};
  const subQuestions = q.subQuestions ?? [];
  const subResults: Record<string, boolean> = {};
  let correctSubs = 0;

  for (const sub of subQuestions) {
    const subAns = ansMap[sub.id];
    const ok =
      sub.type === QuizQuestionType.SINGLE_CHOICE
        ? gradeChoice(sub.options ?? [], subAns)
        : typeof subAns === 'boolean' && subAns === sub.correctAnswer;
    subResults[sub.id] = ok;
    if (ok) correctSubs += 1;
  }

  const totalSubs = subQuestions.length;
  return {
    isCorrect: totalSubs > 0 && correctSubs === totalSubs,
    earnedRatio: totalSubs > 0 ? correctSubs / totalSubs : 0,
    subResults,
  };
}

export function gradeQuestion(
  q: QuizQuestion,
  answer: QuizAnswer,
): QuestionGradingOutcome {
  if (q.type === QuizQuestionType.PASSAGE_GROUP) {
    return gradePassageGroup(q, answer);
  }

  let isCorrect = false;
  switch (q.type) {
    case QuizQuestionType.SINGLE_CHOICE:
    case QuizQuestionType.MULTIPLE_CHOICE:
      isCorrect = gradeChoice(q.options ?? [], answer);
      break;
    case QuizQuestionType.TRUE_FALSE:
      isCorrect = gradeTrueFalse(q, answer);
      break;
    case QuizQuestionType.FILL_IN_BLANK:
      isCorrect = gradeFillInBlank(q, answer);
      break;
    case QuizQuestionType.ORDERING:
      isCorrect = gradeOrdering(q, answer);
      break;
    case QuizQuestionType.MATCHING:
      isCorrect = gradeMatching(q, answer);
      break;
    default:
      isCorrect = false;
  }
  return { isCorrect, earnedRatio: isCorrect ? 1 : 0 };
}

export function isAnswerCorrect(q: QuizQuestion, answer: QuizAnswer): boolean {
  return gradeQuestion(q, answer).isCorrect;
}

/** Đếm số đơn vị câu chấm điểm: mỗi câu đơn = 1, mỗi câu con trong PASSAGE_GROUP = 1. */
export function countGradableUnits(questions: QuizQuestion[]): number {
  let total = 0;
  for (const q of questions) {
    total +=
      q.type === QuizQuestionType.PASSAGE_GROUP
        ? (q.subQuestions?.length ?? 0)
        : 1;
  }
  return total;
}

/** Chấm cả bài theo đáp án lưu trong đề — mỗi câu con trong PASSAGE_GROUP được tính như 1 câu riêng lẻ. */
export function gradeQuizAttempt(
  questions: QuizQuestion[],
  answers: Record<string, QuizAnswer>,
): QuizGradingResult {
  const results: Record<string, boolean> = {};
  const subResults: Record<string, Record<string, boolean>> = {};
  let correctCount = 0;

  for (const q of questions) {
    const outcome = gradeQuestion(q, answers[q.id]);
    results[q.id] = outcome.isCorrect;
    if (outcome.subResults) {
      subResults[q.id] = outcome.subResults;
      correctCount += Object.values(outcome.subResults).filter(Boolean).length;
    } else if (outcome.isCorrect) {
      correctCount += 1;
    }
  }

  const totalQuestions = countGradableUnits(questions);
  return {
    correctCount,
    totalQuestions,
    scorePercent:
      totalQuestions > 0
        ? Math.round((correctCount / totalQuestions) * 100)
        : 0,
    results,
    ...(Object.keys(subResults).length > 0 ? { subResults } : {}),
  };
}

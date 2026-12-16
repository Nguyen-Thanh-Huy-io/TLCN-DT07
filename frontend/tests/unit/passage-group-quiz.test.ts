import { describe, expect, it } from 'vitest';
import {
  QuizQuestionType,
  type PassageGroupQuestion,
} from '@/types/quiz.types';
import {
  normalizeQuizQuestionForDisplay,
  prepareQuizSessionForLearner,
} from '@/features/public-curriculum/strategies/public-curriculum.strategies';
import {
  isQuestionAnswered,
  pickAnsweredAnswers,
  revealAnswers,
} from '@/features/quiz/utils/practice-quiz.helper';
import { isLessonAnswerCorrect } from '@/features/lessons/utils/lesson-quiz.util';

const PASSAGE_PUBLIC_RAW = {
  id: 'pg-1',
  type: QuizQuestionType.PASSAGE_GROUP,
  prompt: 'Đọc đoạn tư liệu về Chiến thắng Điện Biên Phủ 1954.',
  passageSource: 'Báo cáo tổng kết chiến dịch 1954',
  subQuestions: [
    {
      id: 'sub-1',
      type: QuizQuestionType.SINGLE_CHOICE,
      prompt: 'Chiến dịch kết thúc vào ngày nào?',
      options: [
        { id: 'opt-1', text: '7/5/1954' },
        { id: 'opt-2', text: '13/3/1954' },
      ],
    },
    {
      id: 'sub-2',
      type: QuizQuestionType.TRUE_FALSE,
      prompt: 'Đờ Cát bị bắt sống tại hầm chỉ huy.',
    },
  ],
};

const PASSAGE_FULL: PassageGroupQuestion = {
  id: 'pg-1',
  type: QuizQuestionType.PASSAGE_GROUP,
  prompt: 'Đọc đoạn tư liệu về Chiến thắng Điện Biên Phủ 1954.',
  passageSource: 'Báo cáo tổng kết chiến dịch 1954',
  subQuestions: [
    {
      id: 'sub-1',
      type: QuizQuestionType.SINGLE_CHOICE,
      prompt: 'Chiến dịch kết thúc vào ngày nào?',
      explanation: 'Ngày 7/5/1954 quân ta chiếm hầm Đờ Cát.',
      options: [
        { id: 'opt-1', text: '7/5/1954', isCorrect: true },
        { id: 'opt-2', text: '13/3/1954', isCorrect: false },
      ],
    },
    {
      id: 'sub-2',
      type: QuizQuestionType.TRUE_FALSE,
      prompt: 'Đờ Cát bị bắt sống tại hầm chỉ huy.',
      correctAnswer: true,
      explanation: 'Tướng De Castries đầu hàng chiều 7/5/1954.',
    },
  ],
};

describe('PASSAGE_GROUP Frontend Quiz Pipeline', () => {
  it('chuẩn hóa câu hỏi PASSAGE_GROUP và giữ passageSource + subQuestions khi chuẩn bị phiên thi', () => {
    const normalized = normalizeQuizQuestionForDisplay(PASSAGE_PUBLIC_RAW);
    expect(normalized.type).toBe(QuizQuestionType.PASSAGE_GROUP);
    if (normalized.type !== QuizQuestionType.PASSAGE_GROUP) throw new Error('sai dạng');

    expect(normalized.passageSource).toBe('Báo cáo tổng kết chiến dịch 1954');
    expect(normalized.subQuestions).toHaveLength(2);

    const { preparedQuiz } = prepareQuizSessionForLearner({ questions: [normalized] });
    expect(preparedQuiz.questions).toHaveLength(1);
    const prepared = preparedQuiz.questions[0];
    if (prepared.type !== QuizQuestionType.PASSAGE_GROUP) throw new Error('sai dạng');
    expect(prepared.subQuestions[0].type).toBe(QuizQuestionType.SINGLE_CHOICE);
  });

  it('cho phép gửi bài làm từng phần của PASSAGE_GROUP (partial answers) lên server chấm', () => {
    const touchedIds = new Set(['pg-1']);
    const emptyAnswers = { 'pg-1': {} };
    expect(isQuestionAnswered('pg-1', touchedIds, emptyAnswers)).toBe(false);

    const partialAnswers = { 'pg-1': { 'sub-1': 'opt-1' } };
    expect(isQuestionAnswered('pg-1', touchedIds, partialAnswers)).toBe(true);
    expect(pickAnsweredAnswers(partialAnswers, touchedIds)).toEqual(partialAnswers);
  });

  it('revealAnswers giữ nguyên thứ tự options đã xáo ở câu con nhưng điền đủ đáp án & lời giải từ server', () => {
    const shown = normalizeQuizQuestionForDisplay({
      ...PASSAGE_PUBLIC_RAW,
      subQuestions: [
        {
          id: 'sub-1',
          type: QuizQuestionType.SINGLE_CHOICE,
          prompt: 'Chiến dịch kết thúc vào ngày nào?',
          options: [
            { id: 'opt-2', text: '13/3/1954' },
            { id: 'opt-1', text: '7/5/1954' },
          ],
        },
        PASSAGE_PUBLIC_RAW.subQuestions[1],
      ],
    });

    const revealed = revealAnswers([shown], [PASSAGE_FULL]);
    const pg = revealed[0];
    if (pg.type !== QuizQuestionType.PASSAGE_GROUP) throw new Error('sai dạng');
    if (pg.subQuestions[0].type !== QuizQuestionType.SINGLE_CHOICE) throw new Error('sai câu con');

    expect(pg.subQuestions[0].options.map((o) => o.id)).toEqual(['opt-2', 'opt-1']);
    expect(pg.subQuestions[0].options.find((o) => o.id === 'opt-1')?.isCorrect).toBe(true);
    expect(pg.subQuestions[1].explanation).toContain('De Castries');
  });

  it('isLessonAnswerCorrect chấm đúng khối Ôn tập bài học dạng PASSAGE_GROUP', () => {
    expect(isLessonAnswerCorrect(PASSAGE_FULL, { 'sub-1': 'opt-1', 'sub-2': true })).toBe(true);
    expect(isLessonAnswerCorrect(PASSAGE_FULL, { 'sub-1': 'opt-1', 'sub-2': false })).toBe(false);
    expect(isLessonAnswerCorrect(PASSAGE_FULL, { 'sub-1': 'opt-1' })).toBe(false);
  });
});

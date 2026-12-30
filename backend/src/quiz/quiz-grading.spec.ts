import { gradeQuizAttempt, isAnswerCorrect } from './quiz-grading';
import { QuizQuestion, QuizQuestionType } from './types/quiz-question.types';

const QUESTIONS: QuizQuestion[] = [
  {
    id: 'single',
    type: QuizQuestionType.SINGLE_CHOICE,
    prompt: '?',
    options: [
      { id: 'a', text: 'A', isCorrect: true },
      { id: 'b', text: 'B', isCorrect: false },
    ],
  },
  {
    id: 'multi',
    type: QuizQuestionType.MULTIPLE_CHOICE,
    prompt: '?',
    options: [
      { id: 'a', text: 'A', isCorrect: true },
      { id: 'b', text: 'B', isCorrect: true },
      { id: 'c', text: 'C', isCorrect: false },
    ],
  },
  {
    id: 'tf',
    type: QuizQuestionType.TRUE_FALSE,
    prompt: '?',
    correctAnswer: false,
  },
  {
    id: 'fill',
    type: QuizQuestionType.FILL_IN_BLANK,
    prompt: '?',
    acceptedAnswers: ['Cổ Loa'],
  },
  {
    id: 'order',
    type: QuizQuestionType.ORDERING,
    prompt: '?',
    items: [
      { id: 'e1', label: '905' },
      { id: 'e2', label: '938' },
    ],
    correctOrder: ['e1', 'e2'],
  },
  {
    id: 'match',
    type: QuizQuestionType.MATCHING,
    prompt: '?',
    leftItems: [{ id: 'l1', label: 'Ngô Quyền' }],
    rightItems: [{ id: 'r1', label: 'Chủ tướng' }],
    correctPairs: [{ leftId: 'l1', rightId: 'r1' }],
  },
];

const byId = (id: string) => QUESTIONS.find((q) => q.id === id)!;

describe('quiz-grading', () => {
  it('trả lời đúng hết → 100%', () => {
    const result = gradeQuizAttempt(QUESTIONS, {
      single: 'a',
      multi: ['b', 'a'],
      tf: false,
      fill: '  cổ loa ',
      order: ['e1', 'e2'],
      match: { l1: 'r1' },
    });

    expect(result).toMatchObject({
      correctCount: 6,
      totalQuestions: 6,
      scorePercent: 100,
    });
  });

  it('không trả lời câu nào → 0%, mọi câu sai', () => {
    const result = gradeQuizAttempt(QUESTIONS, {});

    expect(result.scorePercent).toBe(0);
    expect(Object.values(result.results).every((ok) => !ok)).toBe(true);
  });

  it('chọn thiếu hoặc thừa đáp án ở câu nhiều lựa chọn → sai', () => {
    expect(isAnswerCorrect(byId('multi'), ['a'])).toBe(false);
    expect(isAnswerCorrect(byId('multi'), ['a', 'b', 'c'])).toBe(false);
  });

  it('đúng/sai so đúng kiểu boolean, không nhận chuỗi', () => {
    expect(isAnswerCorrect(byId('tf'), 'false')).toBe(false);
    expect(isAnswerCorrect(byId('tf'), false)).toBe(true);
  });

  it('sắp xếp sai thứ tự hoặc ghép sai cặp → sai', () => {
    expect(isAnswerCorrect(byId('order'), ['e2', 'e1'])).toBe(false);
    expect(isAnswerCorrect(byId('match'), { l1: 'r9' })).toBe(false);
  });

  it('dữ liệu trả lời sai kiểu không làm lỗi, chỉ tính là sai', () => {
    expect(isAnswerCorrect(byId('order'), 'e1,e2')).toBe(false);
    expect(isAnswerCorrect(byId('match'), ['r1'])).toBe(false);
    expect(isAnswerCorrect(byId('fill'), 123)).toBe(false);
  });

  describe('PASSAGE_GROUP (đoạn tư liệu + nhiều câu con, chấm từng phần)', () => {
    const passageQuestion: QuizQuestion = {
      id: 'passage-1',
      type: QuizQuestionType.PASSAGE_GROUP,
      prompt: 'Đọc đoạn trích Tuyên ngôn Độc lập 1945...',
      passageSource: 'Hồ Chí Minh, 2/9/1945',
      subQuestions: [
        {
          id: 'sub-1',
          type: QuizQuestionType.SINGLE_CHOICE,
          prompt: 'Văn kiện được đọc tại đâu?',
          options: [
            { id: 'o1', text: 'Quảng trường Ba Đình', isCorrect: true },
            { id: 'o2', text: 'Nhà hát Lớn', isCorrect: false },
          ],
        },
        {
          id: 'sub-2',
          type: QuizQuestionType.TRUE_FALSE,
          prompt: 'Ngày 2/9/1945 khai sinh nước VNDCCH',
          correctAnswer: true,
        },
        {
          id: 'sub-3',
          type: QuizQuestionType.TRUE_FALSE,
          prompt: 'Văn kiện đọc vào năm 1946',
          correctAnswer: false,
        },
        {
          id: 'sub-4',
          type: QuizQuestionType.TRUE_FALSE,
          prompt: 'Nội dung khẳng định quyền độc lập dân tộc',
          correctAnswer: true,
        },
      ],
    };

    it('đúng 3/4 câu con → correctCount=3, totalQuestions=4, scorePercent=75, results=false, subResults chi tiết', () => {
      const result = gradeQuizAttempt([passageQuestion], {
        'passage-1': {
          'sub-1': 'o1',
          'sub-2': true,
          'sub-3': false,
          'sub-4': false, // sai câu này
        },
      });

      expect(result).toMatchObject({
        correctCount: 3,
        totalQuestions: 4,
        scorePercent: 75,
        results: { 'passage-1': false },
      });
      expect(result.subResults?.['passage-1']).toEqual({
        'sub-1': true,
        'sub-2': true,
        'sub-3': true,
        'sub-4': false,
      });
    });

    it('đúng 4/4 câu con → correctCount=4, totalQuestions=4, scorePercent=100, results=true', () => {
      const result = gradeQuizAttempt([passageQuestion], {
        'passage-1': {
          'sub-1': 'o1',
          'sub-2': true,
          'sub-3': false,
          'sub-4': true,
        },
      });

      expect(result).toMatchObject({
        correctCount: 4,
        totalQuestions: 4,
        scorePercent: 100,
        results: { 'passage-1': true },
      });
    });

    it('1 câu đơn đúng + 1 PASSAGE_GROUP 4 ý đúng 3 → correctCount=4, totalQuestions=5, scorePercent=80', () => {
      const result = gradeQuizAttempt([byId('single'), passageQuestion], {
        single: 'a',
        'passage-1': {
          'sub-1': 'o1',
          'sub-2': true,
          'sub-3': false,
          'sub-4': false,
        },
      });

      expect(result).toMatchObject({
        correctCount: 4,
        totalQuestions: 5,
        scorePercent: 80,
        results: { single: true, 'passage-1': false },
      });
      expect(result.subResults?.['passage-1']).toEqual({
        'sub-1': true,
        'sub-2': true,
        'sub-3': true,
        'sub-4': false,
      });
    });

    it('0/4 câu con đúng → correctCount=0, totalQuestions=4, scorePercent=0', () => {
      const result = gradeQuizAttempt([passageQuestion], {});
      expect(result).toMatchObject({
        correctCount: 0,
        totalQuestions: 4,
        scorePercent: 0,
      });
      expect(result.subResults?.['passage-1']).toEqual({
        'sub-1': false,
        'sub-2': false,
        'sub-3': false,
        'sub-4': false,
      });
    });
  });
});

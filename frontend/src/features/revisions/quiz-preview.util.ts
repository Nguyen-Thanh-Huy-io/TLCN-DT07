import { QUIZ_SCOPE_META, QuizScope } from '@/constants/enums';
import { QUIZ_QUESTION_TYPE_META, QuizQuestionType } from '@/types/quiz.types';
import type {
  ReviewEntityChildGroup,
  ReviewEntityMetaChip,
  ReviewEntityPreviewCardModel,
} from './review-preview.registry';
import { ReviewPreviewSurface } from './review-preview.registry';

const QUIZ_SCOPE_EXTRA_LABELS: Readonly<Record<string, string>> = {
  [QuizScope.PRACTICE]: QUIZ_SCOPE_META[QuizScope.PRACTICE].shortLabel,
  [QuizScope.CURRICULUM]: QUIZ_SCOPE_META[QuizScope.CURRICULUM].shortLabel,
  LESSON: 'Bài học',
  STAGE: 'Cuối chặng',
};

const readRecord = (value: unknown): Record<string, unknown> | null =>
  value && typeof value === 'object' ? (value as Record<string, unknown>) : null;

const readStr = (value: unknown): string =>
  typeof value === 'string' ? value.trim() : '';

const stripTags = (value: string): string =>
  value.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

function formatOptionItems(optionsRaw: unknown): string[] {
  if (!Array.isArray(optionsRaw)) return [];
  return optionsRaw
    .map(readRecord)
    .filter((opt): opt is Record<string, unknown> => Boolean(opt))
    .map((opt) => {
      const marker = opt.isCorrect === true ? '✓' : '•';
      const text = stripTags(readStr(opt.text) || readStr(opt.label));
      return text ? `${marker} ${text}` : '';
    })
    .filter(Boolean);
}

function buildItemLabelMap(raw: unknown): {
  map: Map<string, string>;
  labels: string[];
} {
  const map = new Map<string, string>();
  const labels: string[] = [];
  if (!Array.isArray(raw)) return { map, labels };
  for (const entry of raw) {
    const rec = readRecord(entry);
    if (!rec) continue;
    const id = readStr(rec.id);
    const label = stripTags(readStr(rec.label) || readStr(rec.text));
    if (id && label) map.set(id, label);
    if (label) labels.push(label);
  }
  return { map, labels };
}

function formatOrderingItems(question: Record<string, unknown>): string[] {
  const { map, labels } = buildItemLabelMap(question.items);
  const order = Array.isArray(question.correctOrder) ? question.correctOrder : [];
  if (order.length > 0) {
    return order
      .map((id, i) => {
        const label = map.get(readStr(id));
        return label ? `${i + 1}. ${label}` : '';
      })
      .filter(Boolean);
  }
  return labels.map((label, i) => `${i + 1}. ${label}`);
}

function formatMatchingItems(question: Record<string, unknown>): string[] {
  const leftMap = buildItemLabelMap(question.leftItems).map;
  const rightMap = buildItemLabelMap(question.rightItems).map;
  const pairs = Array.isArray(question.correctPairs) ? question.correctPairs : [];
  return pairs
    .map(readRecord)
    .filter((pair): pair is Record<string, unknown> => Boolean(pair))
    .map((pair) => {
      const left = leftMap.get(readStr(pair.leftId)) || readStr(pair.leftId);
      const right = rightMap.get(readStr(pair.rightId)) || readStr(pair.rightId);
      return left && right ? `✓ ${left} → ${right}` : '';
    })
    .filter(Boolean);
}

function formatPassageSubItems(question: Record<string, unknown>): string[] {
  const items: string[] = [];
  const source = readStr(question.passageSource);
  if (source) items.push(`Nguồn: ${source}`);
  const subQuestions = Array.isArray(question.subQuestions) ? question.subQuestions : [];
  subQuestions
    .map(readRecord)
    .filter((sub): sub is Record<string, unknown> => Boolean(sub))
    .forEach((sub, subIdx) => {
      const prompt = stripTags(readStr(sub.prompt));
      if (sub.type === QuizQuestionType.TRUE_FALSE) {
        const ans = sub.correctAnswer === true ? 'Đúng' : 'Sai';
        items.push(`Ý ${subIdx + 1}: ${prompt} — ✓ ${ans}`);
        return;
      }
      const correctOpt = (Array.isArray(sub.options) ? sub.options : [])
        .map(readRecord)
        .find((opt) => opt?.isCorrect === true);
      const ansText = correctOpt ? stripTags(readStr(correctOpt.text)) : '';
      items.push(
        ansText ? `Ý ${subIdx + 1}: ${prompt} — ✓ ${ansText}` : `Ý ${subIdx + 1}: ${prompt}`,
      );
    });
  return items;
}

function formatQuizQuestionItems(question: Record<string, unknown>): string[] {
  const qType = readStr(question.type);
  let items: string[] = [];
  if (
    qType === QuizQuestionType.SINGLE_CHOICE ||
    qType === QuizQuestionType.MULTIPLE_CHOICE
  ) {
    items = formatOptionItems(question.options);
  } else if (qType === QuizQuestionType.TRUE_FALSE) {
    const isTrue = question.correctAnswer === true;
    items = [isTrue ? '✓ Đúng' : '• Đúng', isTrue ? '• Sai' : '✓ Sai'];
  } else if (qType === QuizQuestionType.ORDERING) {
    items = formatOrderingItems(question);
  } else if (qType === QuizQuestionType.MATCHING) {
    items = formatMatchingItems(question);
  } else if (qType === QuizQuestionType.FILL_IN_BLANK) {
    const accepted = Array.isArray(question.acceptedAnswers)
      ? question.acceptedAnswers.map((v) => String(v).trim()).filter(Boolean)
      : [];
    if (accepted.length > 0) {
      items = [`✓ Đáp án chấp nhận: ${accepted.join(' / ')}`];
    }
  } else if (qType === QuizQuestionType.PASSAGE_GROUP) {
    items = formatPassageSubItems(question);
  }
  const explanation = stripTags(readStr(question.explanation));
  if (explanation) {
    items.push(`Giải thích: ${explanation}`);
  }
  return items;
}

function readQuizQuestionGroups(rec: Record<string, unknown>): ReviewEntityChildGroup[] {
  const questions = Array.isArray(rec.questions) ? rec.questions : [];
  return questions
    .map(readRecord)
    .filter((q): q is Record<string, unknown> => Boolean(q))
    .map((q, idx) => {
      const qType = readStr(q.type) as QuizQuestionType;
      const typeLabel = QUIZ_QUESTION_TYPE_META[qType]?.shortLabel ?? qType;
      const points =
        typeof q.points === 'number' && Number.isFinite(q.points) ? ` · ${q.points}đ` : '';
      const prompt = stripTags(readStr(q.prompt)) || 'Câu hỏi chưa có nội dung';
      return {
        title: `Câu ${idx + 1} (${typeLabel}${points}): ${prompt}`,
        items: formatQuizQuestionItems(q),
      };
    });
}

function resolveQuizTopicValue(rec: Record<string, unknown>): string {
  if (Array.isArray(rec.topics)) {
    const names = rec.topics
      .map(readRecord)
      .map((topic) => (topic ? readStr(topic.name) : ''))
      .filter(Boolean);
    if (names.length > 0) return names.join(', ');
  }
  return readStr(rec.topicTitle);
}

function resolveQuizMetaChips(rec: Record<string, unknown>): ReviewEntityMetaChip[] {
  const rawScope = readStr(rec.scope);
  const scopeLabel = QUIZ_SCOPE_EXTRA_LABELS[rawScope] ?? rawScope;
  const timeLimit = typeof rec.timeLimitMinutes === 'number' ? `${rec.timeLimitMinutes} phút` : '';
  const passScore =
    typeof rec.passingScorePercent === 'number' ? `${rec.passingScorePercent}%` : '';
  const qCount =
    typeof rec.questionCount === 'number'
      ? `${rec.questionCount} câu`
      : Array.isArray(rec.questions)
        ? `${rec.questions.length} câu`
        : '';
  const attempts = typeof rec.attemptsCount === 'number' ? `${rec.attemptsCount} lượt` : '';
  return [
    { label: 'Phạm vi', value: scopeLabel },
    { label: 'Thời gian', value: timeLimit },
    { label: 'Điểm đạt', value: passScore },
    { label: 'Số câu hỏi', value: qCount },
    { label: 'Lượt làm', value: attempts },
    { label: 'Chủ đề', value: resolveQuizTopicValue(rec) },
  ].filter((chip) => Boolean(chip.value));
}

export function buildQuizPreviewModel(
  record: Record<string, unknown>,
): ReviewEntityPreviewCardModel {
  return {
    surface: ReviewPreviewSurface.ENTITY_CARD,
    eyebrow: readStr(record.eyebrow) || 'Đề kiểm tra trắc nghiệm',
    title: readStr(record.title) || 'Đề kiểm tra trắc nghiệm',
    summary: readStr(record.description) || 'Chưa có mô tả cho đề kiểm tra này.',
    coverImageUrl: '',
    metaChips: resolveQuizMetaChips(record),
    childItems: [],
    childGroups: readQuizQuestionGroups(record),
    childGroupHeading: 'Danh sách câu hỏi & đáp án',
    childGroupUnit: 'câu hỏi',
    hideChildGroupPrefix: true,
    emptyChildItemLabel: 'Chưa có chi tiết đáp án.',
  };
}

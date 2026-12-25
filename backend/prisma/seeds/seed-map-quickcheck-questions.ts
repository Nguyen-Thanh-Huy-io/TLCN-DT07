/**
 * Seed idempotent câu hỏi "Ôn nhanh" cho 2 chủ đề có bản đồ lịch sử đã xuất bản:
 * - Timeline `cach-mang-thang-tam` -> Topic `cach-mang-thang-tam` (5 câu: SINGLE_CHOICE, MULTIPLE_CHOICE, TRUE_FALSE)
 * - Timeline `bien-dong-dia-gioi-phu-tho` -> Topic `lich-su-phu-tho` (3 câu: SINGLE_CHOICE, MULTIPLE_CHOICE, TRUE_FALSE)
 *
 * Chạy tại backend/:
 *   npx ts-node prisma/seeds/seed-map-quickcheck-questions.ts
 */

import 'dotenv/config';
import { ContentStatus, DifficultyLevel, PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { bankDataOf } from '../../src/quiz/quiz-question.mapper';
import {
  QuizQuestion,
  QuizQuestionType,
} from '../../src/quiz/types/quiz-question.types';
import { validateAndNormalizeQuestions } from '../../src/quiz/validators/quiz-question.validator';

const TIMELINE_AUGUST_REVOLUTION = 'cach-mang-thang-tam';
const TIMELINE_PHU_THO_BOUNDARY = 'bien-dong-dia-gioi-phu-tho';
const DEFAULT_POINTS = 10;

interface SeedQuestionEntry {
  readonly timelineSlug: string;
  readonly difficulty: DifficultyLevel;
  readonly points: number;
  readonly question: QuizQuestion;
}

const QUICK_CHECK_SEED_ENTRIES: readonly SeedQuestionEntry[] = [
  // --- Cách mạng Tháng Tám 1945 (5 câu) ---
  {
    timelineSlug: TIMELINE_AUGUST_REVOLUTION,
    difficulty: DifficultyLevel.EASY,
    points: DEFAULT_POINTS,
    question: {
      id: 'cmtt-qc-01',
      type: QuizQuestionType.SINGLE_CHOICE,
      prompt:
        'Tại Tân Trào (Tuyên Quang) từ ngày 13 đến 16/8/1945, sự kiện nào đã thông qua quyết định phát lệnh Tổng khởi nghĩa giành chính quyền trên cả nước?',
      explanation:
        'Từ 13 đến 15/8/1945, Hội nghị toàn quốc của Đảng quyết định phát động Tổng khởi nghĩa; tiếp đó Quốc dân Đại hội Tân Trào (16/8/1945) tán thành chủ trương Tổng khởi nghĩa và cử ra Ủy ban Dân tộc Giải phóng Việt Nam do Hồ Chí Minh làm Chủ tịch.',
      options: [
        {
          id: 'a',
          text: 'Hội nghị liên tỉnh ủy Cao – Bắc – Lạng',
          isCorrect: false,
          explanation: 'Diễn ra ngày 10/3/1945 để mở rộng căn cứ vùng biên phía Bắc.',
        },
        {
          id: 'b',
          text: 'Hội nghị toàn quốc của Đảng và Quốc dân Đại hội Tân Trào',
          isCorrect: true,
        },
        {
          id: 'c',
          text: 'Hội nghị quân sự cách mạng Bắc Kỳ',
          isCorrect: false,
          explanation: 'Diễn ra tại Hiệp Hòa (Bắc Giang) từ 15 đến 20/4/1945.',
        },
        {
          id: 'd',
          text: 'Lễ tuyên thệ của Thanh niên Tiền phong tại vườn Ông Thượng',
          isCorrect: false,
          explanation: 'Diễn ra ngày 19/8/1945 tại Sài Gòn.',
        },
      ],
    },
  },
  {
    timelineSlug: TIMELINE_AUGUST_REVOLUTION,
    difficulty: DifficultyLevel.MEDIUM,
    points: DEFAULT_POINTS,
    question: {
      id: 'cmtt-qc-02',
      type: QuizQuestionType.SINGLE_CHOICE,
      prompt:
        'Bốn tỉnh nào đã đồng loạt giành được chính quyền ở tỉnh lỵ sớm nhất cả nước vào ngày 18/8/1945?',
      explanation:
        'Ngày 18/8/1945, Bắc Giang, Hải Dương, Hà Tĩnh và Quảng Nam là bốn tỉnh đầu tiên trên cả nước giành chính quyền thắng lợi ở tỉnh lỵ, cổ vũ mạnh mẽ cao trào Tổng khởi nghĩa.',
      options: [
        {
          id: 'a',
          text: 'Hà Nội, Huế, Sài Gòn, Đà Nẵng',
          isCorrect: false,
        },
        {
          id: 'b',
          text: 'Bắc Ninh, Thái Nguyên, Ninh Bình, Sơn Tây',
          isCorrect: false,
          explanation: 'Bốn địa phương này giành chính quyền ngày 20/8/1945.',
        },
        {
          id: 'c',
          text: 'Bắc Giang, Hải Dương, Hà Tĩnh, Quảng Nam',
          isCorrect: true,
        },
        {
          id: 'd',
          text: 'Cao Bằng, Hưng Yên, Kiến An, Lạng Sơn',
          isCorrect: false,
          explanation: 'Cao Bằng, Hưng Yên, Kiến An giành chính quyền ngày 22/8/1945.',
        },
      ],
    },
  },
  {
    timelineSlug: TIMELINE_AUGUST_REVOLUTION,
    difficulty: DifficultyLevel.MEDIUM,
    points: DEFAULT_POINTS,
    question: {
      id: 'cmtt-qc-03',
      type: QuizQuestionType.MULTIPLE_CHOICE,
      prompt:
        'Trong cuộc khởi nghĩa giành chính quyền tại Hà Nội ngày 19/8/1945, quần chúng cách mạng đã tập trung mít tinh và chiếm giữ những địa điểm trọng yếu nào?',
      explanation:
        'Sáng 19/8/1945, hàng chục vạn nhân dân mít tinh tại Quảng trường Nhà hát Lớn, rồi tỏa đi chiếm Phủ Khâm sai (Bắc Bộ phủ) và bao vây Trại Bảo an binh, buộc địch hạ vũ khí.',
      options: [
        {
          id: 'a',
          text: 'Quảng trường Nhà hát Lớn',
          isCorrect: true,
        },
        {
          id: 'b',
          text: 'Phủ Khâm sai (Bắc Bộ phủ)',
          isCorrect: true,
        },
        {
          id: 'c',
          text: 'Trại Bảo an binh',
          isCorrect: true,
        },
        {
          id: 'd',
          text: 'Ngọ Môn (Đại Nội Huế)',
          isCorrect: false,
          explanation: 'Là nơi vua Bảo Đại đọc Chiếu thoái vị chiều 30/8/1945 tại Huế.',
        },
      ],
    },
  },
  {
    timelineSlug: TIMELINE_AUGUST_REVOLUTION,
    difficulty: DifficultyLevel.EASY,
    points: DEFAULT_POINTS,
    question: {
      id: 'cmtt-qc-04',
      type: QuizQuestionType.TRUE_FALSE,
      prompt:
        'Chiều ngày 30/8/1945 tại Ngọ Môn (Huế), vua Bảo Đại đã đọc Chiếu thoái vị, chấm dứt chế độ quân chủ kéo dài hàng nghìn năm ở Việt Nam.',
      explanation:
        'Đúng. Trước hàng vạn nhân dân tại Ngọ Môn (Huế) chiều 30/8/1945, vua Bảo Đại đọc Chiếu thoái vị và trao ấn kiếm cho đại diện Chính phủ lâm thời.',
      correctAnswer: true,
    },
  },
  {
    timelineSlug: TIMELINE_AUGUST_REVOLUTION,
    difficulty: DifficultyLevel.MEDIUM,
    points: DEFAULT_POINTS,
    question: {
      id: 'cmtt-qc-05',
      type: QuizQuestionType.TRUE_FALSE,
      prompt:
        'Chỉ thị "Nhật – Pháp bắn nhau và hành động của chúng ta" (12/3/1945) được ban hành tại Tân Trào, Tuyên Quang.',
      explanation:
        'Sai. Chỉ thị lịch sử ngày 12/3/1945 của Ban Thường vụ Trung ương Đảng được ban hành tại làng Đình Bảng, phủ Từ Sơn, tỉnh Bắc Ninh.',
      correctAnswer: false,
    },
  },

  // --- Biến động địa giới Phú Thọ (3 câu) ---
  {
    timelineSlug: TIMELINE_PHU_THO_BOUNDARY,
    difficulty: DifficultyLevel.EASY,
    points: DEFAULT_POINTS,
    question: {
      id: 'pt-qc-01',
      type: QuizQuestionType.SINGLE_CHOICE,
      prompt:
        'Theo Nghị quyết Quốc hội ngày 26/1/1968, tỉnh Vĩnh Phú (tỉnh lỵ đặt tại thành phố Việt Trì) được thành lập từ việc hợp nhất hai tỉnh nào?',
      explanation:
        'Giai đoạn 1968 – 1996, hai tỉnh Phú Thọ và Vĩnh Phúc hợp nhất thành tỉnh Vĩnh Phú với diện tích khoảng 4.770 km², trung tâm hành chính đặt tại thành phố Việt Trì.',
      options: [
        {
          id: 'a',
          text: 'Phú Thọ và Hòa Bình',
          isCorrect: false,
        },
        {
          id: 'b',
          text: 'Phú Thọ và Vĩnh Phúc',
          isCorrect: true,
        },
        {
          id: 'c',
          text: 'Vĩnh Phúc và Hòa Bình',
          isCorrect: false,
        },
        {
          id: 'd',
          text: 'Phú Thọ và Tuyên Quang',
          isCorrect: false,
        },
      ],
    },
  },
  {
    timelineSlug: TIMELINE_PHU_THO_BOUNDARY,
    difficulty: DifficultyLevel.EASY,
    points: DEFAULT_POINTS,
    question: {
      id: 'pt-qc-02',
      type: QuizQuestionType.TRUE_FALSE,
      prompt:
        'Từ ngày 1/1/1997, tỉnh Vĩnh Phú được tách ra để tái lập hai tỉnh Phú Thọ và Vĩnh Phúc theo Nghị quyết Quốc hội khóa IX kỳ họp thứ 10.',
      explanation:
        'Đúng. Tỉnh Phú Thọ được tái lập từ 1/1/1997 với diện tích khoảng 3.534 km² và tỉnh lỵ đặt tại thành phố Việt Trì, ổn định đến năm 2025.',
      correctAnswer: true,
    },
  },
  {
    timelineSlug: TIMELINE_PHU_THO_BOUNDARY,
    difficulty: DifficultyLevel.MEDIUM,
    points: DEFAULT_POINTS,
    question: {
      id: 'pt-qc-03',
      type: QuizQuestionType.MULTIPLE_CHOICE,
      prompt:
        'Theo Nghị quyết 202/2025/QH15 về sắp xếp đơn vị hành chính cấp tỉnh năm 2025, những tỉnh nào hợp nhất để hình thành tỉnh Phú Thọ mới (khoảng 9.361 km²)?',
      explanation:
        'Năm 2025, toàn bộ diện tích tự nhiên và dân số của ba tỉnh Phú Thọ, Vĩnh Phúc và Hòa Bình được hợp nhất thành tỉnh Phú Thọ mới (trung tâm hành chính tại thành phố Việt Trì), quy mô diện tích tăng hơn 2,6 lần so với giai đoạn 1997 – 2025.',
      options: [
        {
          id: 'a',
          text: 'Phú Thọ',
          isCorrect: true,
        },
        {
          id: 'b',
          text: 'Vĩnh Phúc',
          isCorrect: true,
        },
        {
          id: 'c',
          text: 'Hòa Bình',
          isCorrect: true,
        },
        {
          id: 'd',
          text: 'Sơn La',
          isCorrect: false,
          explanation: 'Tỉnh Sơn La không thuộc phương án hợp nhất thành tỉnh Phú Thọ năm 2025.',
        },
      ],
    },
  },
];

async function resolvePublishedTopicByTimelineSlug(
  prisma: PrismaClient,
  timelineSlug: string,
): Promise<{ id: string; slug: string; name: string }> {
  const timeline = await prisma.timeline.findUnique({
    where: { slug: timelineSlug },
    select: {
      slug: true,
      status: true,
      topic: {
        select: { id: true, slug: true, name: true, status: true },
      },
    },
  });

  if (!timeline) {
    throw new Error(`Không tìm thấy Timeline slug="${timelineSlug}".`);
  }
  if (!timeline.topic) {
    throw new Error(`Timeline "${timelineSlug}" chưa gắn Topic.`);
  }
  if (timeline.topic.status !== ContentStatus.PUBLISHED) {
    throw new Error(
      `Topic "${timeline.topic.slug}" của Timeline "${timelineSlug}" đang ở trạng thái ${timeline.topic.status} (cần PUBLISHED).`,
    );
  }
  return {
    id: timeline.topic.id,
    slug: timeline.topic.slug,
    name: timeline.topic.name,
  };
}

async function upsertQuickCheckQuestion(
  prisma: PrismaClient,
  topicId: string,
  entry: SeedQuestionEntry,
  validated: QuizQuestion,
): Promise<'created' | 'updated'> {
  const payload = {
    type: validated.type,
    prompt: validated.prompt,
    explanation: validated.explanation ?? null,
    difficulty: entry.difficulty,
    points: entry.points,
    data: bankDataOf(validated),
    topics: { connect: { id: topicId } },
  };

  const existing = await prisma.question.findFirst({
    where: { type: validated.type, prompt: validated.prompt },
    select: { id: true },
  });

  if (existing) {
    await prisma.question.update({
      where: { id: existing.id },
      data: payload,
      select: { id: true },
    });
    return 'updated';
  }

  await prisma.question.create({
    data: payload,
    select: { id: true },
  });
  return 'created';
}

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('Thiếu DATABASE_URL trong môi trường.');
  }

  const validatedQuestions = validateAndNormalizeQuestions(
    QUICK_CHECK_SEED_ENTRIES.map((entry) => entry.question),
  );

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
  });

  try {
    const timelineSlugs = [
      ...new Set(QUICK_CHECK_SEED_ENTRIES.map((entry) => entry.timelineSlug)),
    ];
    const topicByTimeline = new Map<
      string,
      { id: string; slug: string; name: string }
    >();

    for (const slug of timelineSlugs) {
      const topic = await resolvePublishedTopicByTimelineSlug(prisma, slug);
      topicByTimeline.set(slug, topic);
    }

    let created = 0;
    let updated = 0;

    for (let i = 0; i < QUICK_CHECK_SEED_ENTRIES.length; i += 1) {
      const entry = QUICK_CHECK_SEED_ENTRIES[i];
      const topic = topicByTimeline.get(entry.timelineSlug);
      if (!topic) {
        throw new Error(`Không có topic cho timeline "${entry.timelineSlug}".`);
      }
      const action = await upsertQuickCheckQuestion(
        prisma,
        topic.id,
        entry,
        validatedQuestions[i],
      );
      if (action === 'created') created += 1;
      else updated += 1;
    }

    for (const [timelineSlug, topic] of topicByTimeline.entries()) {
      const total = await prisma.question.count({
        where: {
          type: {
            in: [
              QuizQuestionType.SINGLE_CHOICE,
              QuizQuestionType.MULTIPLE_CHOICE,
              QuizQuestionType.TRUE_FALSE,
            ],
          },
          topics: { some: { id: topic.id } },
        },
      });
      console.log(
        `[Summary] timeline=${timelineSlug} topic=${topic.slug} totalQuickCheckQuestions=${total}`,
      );
    }
    console.log(`Done: created=${created}, updated=${updated}`);
  } finally {
    await prisma.$disconnect();
  }
}

void main();

import 'dotenv/config';
import {
  DifficultyLevel,
  Prisma,
  PrismaClient,
  QuizScope,
  UserRole,
  UserStatus,
} from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { DEFAULT_ACHIEVEMENTS } from '../../src/gamification/gamification.constant';
import { DEFAULT_QUESTION_POINTS } from '../../src/quiz/quiz.constant';
import { toBankQuestion } from './quiz-bank.helper';
import { VIETNAM_PRACTICE_QUIZZES } from './enrichment/quizzes-vietnam.data';
import { WORLD_AND_REVIEW_PRACTICE_QUIZZES } from './enrichment/quizzes-world-and-review.data';
import { ENRICHMENT_FLASHCARD_DECKS } from './enrichment/flashcards-enrichment.data';
import { ENRICHMENT_MINDMAPS } from './enrichment/mindmaps-enrichment.data';

const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DATABASE_URL as string,
  }),
});

const DEFAULT_ADMIN_EMAIL = 'admin@hisgo.edu.vn';
const PREFERRED_STUDENT_EMAIL = 'user@hisgo.edu.vn';
const MAX_DEFAULT_STUDENTS = 3;
const CLEAN_JUNK_FLAG = '--clean-junk';

const JUNK_MINDMAP_TITLES: readonly string[] = [
  'ok',
  'QA Test Phiên 1B',
  'Kiểm thử React Flow',
];

const JUNK_FLASHCARD_DECK_TITLES: readonly string[] = [
  'Ôn nút yếu: ok',
  'Sự kiện 1945',
];

interface OwnerRecord {
  id: string;
  email: string;
}

interface QuizQuestionSeedInput {
  readonly difficulty: keyof typeof DifficultyLevel;
}

interface QuizSeedInput {
  readonly title: string;
  readonly description: string;
  readonly passingScorePercent: number;
  readonly timeLimitMinutes: number;
  readonly topicSlugs: readonly string[];
  readonly questions: readonly QuizQuestionSeedInput[];
}

function parseSeedOwnerEmails(): string[] {
  const raw = process.env.SEED_OWNER_EMAILS?.trim();
  if (!raw) return [];
  const seen = new Set<string>();
  for (const part of raw.split(',')) {
    const email = part.trim().toLowerCase();
    if (email) seen.add(email);
  }
  return Array.from(seen);
}

async function cleanJunkRecords(): Promise<void> {
  const deletedMindmaps = await prisma.studyMindmap.deleteMany({
    where: { title: { in: [...JUNK_MINDMAP_TITLES] } },
  });
  const deletedDecks = await prisma.flashcardDeck.deleteMany({
    where: { title: { in: [...JUNK_FLASHCARD_DECK_TITLES] } },
  });
  console.log(
    `[Clean] Đã xóa ${deletedMindmaps.count} sơ đồ tư duy rác và ${deletedDecks.count} bộ flashcard rác.`,
  );
}

async function seedAchievements(): Promise<number> {
  for (const item of DEFAULT_ACHIEVEMENTS) {
    await prisma.achievement.upsert({
      where: { code: item.code },
      update: {
        title: item.title,
        description: item.description,
        iconKey: item.iconKey,
        metricType: item.metricType,
        threshold: item.threshold,
        xpReward: item.xpReward,
        sortOrder: item.sortOrder,
      },
      create: {
        code: item.code,
        title: item.title,
        description: item.description,
        iconKey: item.iconKey,
        metricType: item.metricType,
        threshold: item.threshold,
        xpReward: item.xpReward,
        sortOrder: item.sortOrder,
        isActive: true,
      },
    });
  }
  console.log(
    `✔ [Achievements] Đã upsert ${DEFAULT_ACHIEVEMENTS.length} thành tựu.`,
  );
  return DEFAULT_ACHIEVEMENTS.length;
}

async function loadTopicResolver(): Promise<{
  resolveTopicIds: (slugs: readonly string[]) => string[];
}> {
  const topics = await prisma.topic.findMany({
    select: { id: true, slug: true, parentId: true },
    orderBy: { displayOrder: 'asc' },
  });
  const idBySlug = new Map(topics.map((t) => [t.slug, t.id]));
  const fallbackRootId =
    topics.find((t) => t.parentId === null)?.id ?? topics[0]?.id ?? null;

  return {
    resolveTopicIds(slugs: readonly string[]): string[] {
      const resolved = new Set<string>();
      for (const slug of slugs) {
        const id = idBySlug.get(slug);
        if (id) resolved.add(id);
      }
      if (resolved.size === 0 && fallbackRootId) {
        resolved.add(fallbackRootId);
      }
      return Array.from(resolved);
    },
  };
}

async function upsertPracticeQuiz(
  quizSpec: QuizSeedInput,
  topicIds: string[],
): Promise<{ title: string; questionCount: number }> {
  const topicSet = topicIds.map((id) => ({ id }));
  const existingQuiz = await prisma.quiz.findFirst({
    where: { title: quizSpec.title },
    select: { id: true },
  });

  const quiz = existingQuiz
    ? await prisma.quiz.update({
        where: { id: existingQuiz.id },
        data: {
          title: quizSpec.title,
          description: quizSpec.description,
          scope: QuizScope.PRACTICE,
          passingScorePercent: quizSpec.passingScorePercent,
          timeLimitMinutes: quizSpec.timeLimitMinutes,
          topics: { set: topicSet },
        },
        select: { id: true },
      })
    : await prisma.quiz.create({
        data: {
          title: quizSpec.title,
          description: quizSpec.description,
          scope: QuizScope.PRACTICE,
          passingScorePercent: quizSpec.passingScorePercent,
          timeLimitMinutes: quizSpec.timeLimitMinutes,
          topics: { connect: topicSet },
        },
        select: { id: true },
      });

  const topicLink =
    topicSet.length > 0 ? { topics: { connect: topicSet } } : {};
  const questionIds: string[] = [];

  for (const rawQuestion of quizSpec.questions) {
    const content = toBankQuestion(
      rawQuestion as unknown as Record<string, unknown>,
    );
    if (!content) {
      console.warn(
        `⚠ [Quiz] Bỏ qua câu hỏi không chuẩn hóa được trong đề "${quizSpec.title}".`,
      );
      continue;
    }

    const difficulty = DifficultyLevel[rawQuestion.difficulty];
    const existingQuestion = await prisma.question.findFirst({
      where: { type: content.type, prompt: content.prompt },
      select: { id: true },
    });

    const saved = existingQuestion
      ? await prisma.question.update({
          where: { id: existingQuestion.id },
          data: { ...content, difficulty, ...topicLink },
          select: { id: true },
        })
      : await prisma.question.create({
          data: { ...content, difficulty, ...topicLink },
          select: { id: true },
        });

    if (!questionIds.includes(saved.id)) {
      questionIds.push(saved.id);
    }
  }

  await prisma.$transaction([
    prisma.quizQuestion.deleteMany({ where: { quizId: quiz.id } }),
    prisma.quizQuestion.createMany({
      data: questionIds.map((questionId, displayOrder) => ({
        quizId: quiz.id,
        questionId,
        displayOrder,
        points: DEFAULT_QUESTION_POINTS,
      })),
    }),
  ]);

  return { title: quizSpec.title, questionCount: questionIds.length };
}

async function seedPracticeQuizzes(): Promise<{
  quizCount: number;
  questionCount: number;
}> {
  const allQuizzes: readonly QuizSeedInput[] = [
    ...VIETNAM_PRACTICE_QUIZZES,
    ...WORLD_AND_REVIEW_PRACTICE_QUIZZES,
  ];
  const { resolveTopicIds } = await loadTopicResolver();

  let totalQuestions = 0;
  for (const quizSpec of allQuizzes) {
    const topicIds = resolveTopicIds(quizSpec.topicSlugs);
    const result = await upsertPracticeQuiz(quizSpec, topicIds);
    totalQuestions += result.questionCount;
    console.log(
      `✔ [Quiz] ${result.title} (${result.questionCount} câu, ${topicIds.length} chủ đề)`,
    );
  }

  return { quizCount: allQuizzes.length, questionCount: totalQuestions };
}

async function resolveOwnerAccounts(): Promise<OwnerRecord[]> {
  const envEmails = parseSeedOwnerEmails();
  if (envEmails.length > 0) {
    const matched = await prisma.authUser.findMany({
      where: { email: { in: envEmails }, deletedAt: null },
      select: { id: true, email: true },
    });
    const byEmail = new Map(matched.map((u) => [u.email.toLowerCase(), u]));
    return envEmails
      .map((email) => byEmail.get(email))
      .filter((u): u is OwnerRecord => Boolean(u));
  }

  const adminEmail = (
    process.env.SEED_ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL
  ).trim();
  const owners: OwnerRecord[] = [];
  const seenIds = new Set<string>();

  const pushUnique = (account: OwnerRecord | null) => {
    if (!account || seenIds.has(account.id)) return;
    seenIds.add(account.id);
    owners.push(account);
  };

  const admin = await prisma.authUser.findFirst({
    where: { email: adminEmail, deletedAt: null },
    select: { id: true, email: true },
  });
  pushUnique(admin);

  const preferredStudent = await prisma.authUser.findFirst({
    where: {
      email: PREFERRED_STUDENT_EMAIL,
      role: UserRole.USER,
      status: UserStatus.ACTIVE,
      deletedAt: null,
    },
    select: { id: true, email: true },
  });
  pushUnique(preferredStudent);

  const remainingSlots = MAX_DEFAULT_STUDENTS - (preferredStudent ? 1 : 0);
  if (remainingSlots > 0) {
    const otherStudents = await prisma.authUser.findMany({
      where: {
        role: UserRole.USER,
        status: UserStatus.ACTIVE,
        deletedAt: null,
        id: { notIn: Array.from(seenIds) },
      },
      select: { id: true, email: true },
      orderBy: { createdAt: 'asc' },
      take: remainingSlots,
    });
    for (const student of otherStudents) {
      pushUnique(student);
    }
  }

  return owners;
}

async function seedFlashcardsForOwner(owner: OwnerRecord): Promise<{
  deckCount: number;
  cardCount: number;
}> {
  let cardCount = 0;
  for (const deckSpec of ENRICHMENT_FLASHCARD_DECKS) {
    const existingDeck = await prisma.flashcardDeck.findFirst({
      where: { ownerId: owner.id, title: deckSpec.title },
      select: { id: true },
    });

    const deck = existingDeck
      ? await prisma.flashcardDeck.update({
          where: { id: existingDeck.id },
          data: { description: deckSpec.description },
          select: { id: true },
        })
      : await prisma.flashcardDeck.create({
          data: {
            ownerId: owner.id,
            title: deckSpec.title,
            description: deckSpec.description,
          },
          select: { id: true },
        });

    for (const cardSpec of deckSpec.cards) {
      const existingCard = await prisma.flashcard.findFirst({
        where: { deckId: deck.id, front: cardSpec.front },
        select: { id: true },
      });

      if (existingCard) {
        await prisma.flashcard.update({
          where: { id: existingCard.id },
          data: { back: cardSpec.back },
        });
      } else {
        await prisma.flashcard.create({
          data: {
            deckId: deck.id,
            ownerId: owner.id,
            front: cardSpec.front,
            back: cardSpec.back,
          },
        });
      }
      cardCount++;
    }
  }

  console.log(
    `✔ [Flashcards] ${owner.email}: ${ENRICHMENT_FLASHCARD_DECKS.length} bộ, ${cardCount} thẻ.`,
  );
  return { deckCount: ENRICHMENT_FLASHCARD_DECKS.length, cardCount };
}

async function seedMindmapsForOwner(owner: OwnerRecord): Promise<number> {
  for (const mindmapSpec of ENRICHMENT_MINDMAPS) {
    const graphPayload = mindmapSpec.graph as unknown as Prisma.InputJsonObject;
    const existing = await prisma.studyMindmap.findFirst({
      where: { ownerId: owner.id, title: mindmapSpec.title },
      select: { id: true },
    });

    if (existing) {
      await prisma.studyMindmap.update({
        where: { id: existing.id },
        data: {
          periodLabel: mindmapSpec.periodLabel,
          template: mindmapSpec.template,
          graph: graphPayload,
        },
      });
    } else {
      await prisma.studyMindmap.create({
        data: {
          ownerId: owner.id,
          title: mindmapSpec.title,
          periodLabel: mindmapSpec.periodLabel,
          template: mindmapSpec.template,
          graph: graphPayload,
        },
      });
    }
  }

  console.log(
    `✔ [Mindmaps] ${owner.email}: ${ENRICHMENT_MINDMAPS.length} sơ đồ tư duy.`,
  );
  return ENRICHMENT_MINDMAPS.length;
}

async function main() {
  console.log('=== Bắt đầu Seed Bổ sung Nội dung Học tập & Thành tựu ===');

  if (process.argv.includes(CLEAN_JUNK_FLAG)) {
    await cleanJunkRecords();
  }

  const achievementCount = await seedAchievements();
  const { quizCount, questionCount } = await seedPracticeQuizzes();

  const owners = await resolveOwnerAccounts();
  if (owners.length === 0) {
    console.warn(
      '⚠ Không tìm thấy tài khoản chủ sở hữu nào để seed Flashcard & Mindmap.',
    );
  } else {
    console.log(
      `Tài khoản nhận Flashcard & Mindmap (${owners.length}): ${owners.map((o) => o.email).join(', ')}`,
    );
  }

  let totalDecks = 0;
  let totalCards = 0;
  let totalMindmaps = 0;

  for (const owner of owners) {
    const flashcardStats = await seedFlashcardsForOwner(owner);
    totalDecks += flashcardStats.deckCount;
    totalCards += flashcardStats.cardCount;
    totalMindmaps += await seedMindmapsForOwner(owner);
  }

  console.log(
    `=== Hoàn tất! Thành tựu: ${achievementCount} | Quiz: ${quizCount} (${questionCount} câu) | Flashcard: ${totalDecks} bộ (${totalCards} thẻ) | Mindmap: ${totalMindmaps} ===`,
  );
}

main()
  .catch((err) => {
    console.error('Lỗi khi seed bổ sung nội dung học tập:', err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

/**
 * Seed khÃ©p kÃ­n toÃ n diá»‡n há»‡ thá»‘ng tri thá»©c & há»c táº­p (Curriculum & Knowledge Integration)
 * Chuá»—i liÃªn káº¿t:
 *   TOPIC -> ARTICLE -> LESSON (Block Builder) <- CHAPTER <- LEARNING PATH (A -> B -> C) -> QUIZ -> TIMELINE
 *
 *   Cháº¡y: npm --prefix backend run seed:curriculum
 */
import 'dotenv/config';
import { randomUUID } from 'crypto';
import {
  PrismaClient,
  ContentStatus,
  LearningPathType,
  TopicIcon,
  DifficultyLevel,
} from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { toBankQuestion, upsertTopicQuizFromSeed } from './quiz-bank.helper';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL as string }),
});

// ---------- Helper táº¡o khá»‘i ná»™i dung Block Builder (Lesson) ----------
const text = (html: string) => ({ id: randomUUID(), type: 'TEXT', width: 'FULL', content: html });
const heading = (value: string, level: 2 | 3 = 2) => ({
  id: randomUUID(),
  type: 'HEADING',
  width: 'FULL',
  level,
  text: value,
});
const quote = (quoteText: string, author: string, sourceContext?: string) => ({
  id: randomUUID(),
  type: 'QUOTE',
  width: 'FULL',
  quoteText,
  author,
  sourceContext,
});
const callout = (title: string, content: string, variant = 'HISTORICAL_NOTE') => ({
  id: randomUUID(),
  type: 'CALLOUT',
  width: 'FULL',
  variant,
  title,
  content,
});

async function upsertTag(name: string) {
  return prisma.tag.upsert({
    where: { name },
    update: {},
    create: { name },
  });
}

async function attachLessonTags(lessonId: string, tagNames: string[]) {
  for (const name of tagNames) {
    const tag = await upsertTag(name);
    await prisma.lessonTag.upsert({
      where: {
        lessonId_tagId: { lessonId, tagId: tag.id },
      },
      update: {},
      create: { lessonId, tagId: tag.id },
    });
  }
}

async function main() {
  console.log('ðŸš€ Báº¯t Ä‘áº§u seed toÃ n diá»‡n ChÆ°Æ¡ng trÃ¬nh há»c (Curriculum) theo chuá»—i A -> B -> C...');

  // =========================================================================
  // BÆ¯á»šC 1: KHá»žI Táº O CÃC CHá»¦ Äá»€ (TOPICS)
  // =========================================================================
  console.log('1ï¸âƒ£ Khá»Ÿi táº¡o cÃ¡c Topic lá»‹ch sá»­...');
  const topicDungNuoc = await prisma.topic.upsert({
    where: { slug: 'thoi-ky-dung-nuoc' },
    update: {
      name: 'Thá»i ká»³ dá»±ng nÆ°á»›c VÄƒn Lang - Ã‚u Láº¡c',
      eyebrow: 'Tháº¿ ká»· VII TCN - 179 TCN',
      icon: TopicIcon.Landmark,
      isFeatured: true,
      displayOrder: 1,
      status: ContentStatus.PUBLISHED,
      description: 'Thá»i ká»³ má»Ÿ Ä‘áº§u lá»‹ch sá»­ dÃ¢n tá»™c vá»›i truyá»n thuyáº¿t HÃ¹ng VÆ°Æ¡ng, An DÆ°Æ¡ng VÆ°Æ¡ng vÃ  ná»n vÄƒn minh sÃ´ng Há»“ng.',
    },
    create: {
      slug: 'thoi-ky-dung-nuoc',
      name: 'Thá»i ká»³ dá»±ng nÆ°á»›c VÄƒn Lang - Ã‚u Láº¡c',
      eyebrow: 'Tháº¿ ká»· VII TCN - 179 TCN',
      icon: TopicIcon.Landmark,
      isFeatured: true,
      displayOrder: 1,
      status: ContentStatus.PUBLISHED,
      description: 'Thá»i ká»³ má»Ÿ Ä‘áº§u lá»‹ch sá»­ dÃ¢n tá»™c vá»›i truyá»n thuyáº¿t HÃ¹ng VÆ°Æ¡ng, An DÆ°Æ¡ng VÆ°Æ¡ng vÃ  ná»n vÄƒn minh sÃ´ng Há»“ng.',
    },
  });

  const topicBacThuoc = await prisma.topic.upsert({
    where: { slug: 'nghin-nam-bac-thuoc-dau-tranh' },
    update: {
      name: 'NghÃ¬n nÄƒm Báº¯c thuá»™c vÃ  Ä‘áº¥u tranh giÃ nh Ä‘á»™c láº­p',
      eyebrow: '179 TCN - 938',
      icon: TopicIcon.Swords,
      isFeatured: true,
      displayOrder: 2,
      status: ContentStatus.PUBLISHED,
      description: 'Thá»i ká»³ Ä‘áº¥u tranh bá»n bá»‰, kiÃªn cÆ°á»ng giá»¯ gÃ¬n báº£n sáº¯c vÃ  cÃ¡c cuá»™c khá»Ÿi nghÄ©a quáº­t khá»Ÿi giÃ nh láº¡i chá»§ quyá»n dÃ¢n tá»™c.',
    },
    create: {
      slug: 'nghin-nam-bac-thuoc-dau-tranh',
      name: 'NghÃ¬n nÄƒm Báº¯c thuá»™c vÃ  Ä‘áº¥u tranh giÃ nh Ä‘á»™c láº­p',
      eyebrow: '179 TCN - 938',
      icon: TopicIcon.Swords,
      isFeatured: true,
      displayOrder: 2,
      status: ContentStatus.PUBLISHED,
      description: 'Thá»i ká»³ Ä‘áº¥u tranh bá»n bá»‰, kiÃªn cÆ°á»ng giá»¯ gÃ¬n báº£n sáº¯c vÃ  cÃ¡c cuá»™c khá»Ÿi nghÄ©a quáº­t khá»Ÿi giÃ nh láº¡i chá»§ quyá»n dÃ¢n tá»™c.',
    },
  });

  const topicLyTran = await prisma.topic.upsert({
    where: { slug: 'thoi-ky-ly-tran' },
    update: {
      name: 'Thá»i ká»³ LÃ½ - Tráº§n',
      eyebrow: 'Tháº¿ ká»· XI - XIV',
      icon: TopicIcon.Castle,
      isFeatured: true,
      displayOrder: 3,
      status: ContentStatus.PUBLISHED,
      description: 'Giai Ä‘oáº¡n cá»§ng cá»‘ ná»n Ä‘á»™c láº­p tá»± chá»§ vÃ  phÃ¡t triá»ƒn rá»±c rá»¡ cá»§a vÄƒn minh Äáº¡i Viá»‡t vá»›i hÃ o khÃ­ ÄÃ´ng A.',
    },
    create: {
      slug: 'thoi-ky-ly-tran',
      name: 'Thá»i ká»³ LÃ½ - Tráº§n',
      eyebrow: 'Tháº¿ ká»· XI - XIV',
      icon: TopicIcon.Castle,
      isFeatured: true,
      displayOrder: 3,
      status: ContentStatus.PUBLISHED,
      description: 'Giai Ä‘oáº¡n cá»§ng cá»‘ ná»n Ä‘á»™c láº­p tá»± chá»§ vÃ  phÃ¡t triá»ƒn rá»±c rá»¡ cá»§a vÄƒn minh Äáº¡i Viá»‡t vá»›i hÃ o khÃ­ ÄÃ´ng A.',
    },
  });

  const topicDiSan = await prisma.topic.upsert({
    where: { slug: 'di-san-van-hoa-viet-nam' },
    update: {
      name: 'Di sáº£n VÄƒn hÃ³a & Kiáº¿n trÃºc DÃ¢n tá»™c',
      eyebrow: 'ChuyÃªn Ä‘á» chuyÃªn sÃ¢u',
      icon: TopicIcon.BookOpen,
      isFeatured: true,
      displayOrder: 4,
      status: ContentStatus.PUBLISHED,
      description: 'KhÃ¡m phÃ¡ cÃ¡c giÃ¡ trá»‹ vÄƒn hÃ³a, kiáº¿n trÃºc nghá»‡ thuáº­t vÃ  di sáº£n váº­t thá»ƒ, phi váº­t thá»ƒ ngÃ n nÄƒm cá»§a ngÆ°á»i Viá»‡t.',
    },
    create: {
      slug: 'di-san-van-hoa-viet-nam',
      name: 'Di sáº£n VÄƒn hÃ³a & Kiáº¿n trÃºc DÃ¢n tá»™c',
      eyebrow: 'ChuyÃªn Ä‘á» chuyÃªn sÃ¢u',
      icon: TopicIcon.BookOpen,
      isFeatured: true,
      displayOrder: 4,
      status: ContentStatus.PUBLISHED,
      description: 'KhÃ¡m phÃ¡ cÃ¡c giÃ¡ trá»‹ vÄƒn hÃ³a, kiáº¿n trÃºc nghá»‡ thuáº­t vÃ  di sáº£n váº­t thá»ƒ, phi váº­t thá»ƒ ngÃ n nÄƒm cá»§a ngÆ°á»i Viá»‡t.',
    },
  });

  // =========================================================================
  // BÆ¯á»šC 2: Táº O BÃ€I Há»ŒC (LESSONS) CHO Tá»ªNG GIAI ÄOáº N
  // =========================================================================
  console.log('2ï¸âƒ£ Khá»Ÿi táº¡o cÃ¡c BÃ i há»c (Lessons)...');

  // BÃ i A1: Nguá»“n gá»‘c con Rá»“ng chÃ¡u TiÃªn
  const lessonA1Blocks = [
    heading('1. Cá»™i nguá»“n hÃ¬nh thÃ nh dÃ¢n tá»™c Viá»‡t cá»•', 2),
    text('<p>Theo truyá»n thuyáº¿t dÃ¢n gian Ä‘Æ°á»£c ghi chÃ©p trong <em>LÄ©nh Nam chÃ­ch quÃ¡i</em> vÃ  <em>Äáº¡i Viá»‡t sá»­ kÃ½ toÃ n thÆ°</em>, Láº¡c Long QuÃ¢n thuá»™c dÃ²ng dÃµi Rá»“ng káº¿t duyÃªn cÃ¹ng Ã‚u CÆ¡ dÃ²ng giá»‘ng TiÃªn, sinh ra bá»c trÄƒm trá»©ng ná»Ÿ trÄƒm ngÆ°á»i con trai. ÄÃ¢y lÃ  biá»ƒu tÆ°á»£ng cá»§a tinh tháº§n Ä‘áº¡i Ä‘oÃ n káº¿t giá»‘ng nÃ²i Ä‘á»“ng bÃ o.</p>'),
    quote('CÃ¡c Vua HÃ¹ng Ä‘Ã£ cÃ³ cÃ´ng dá»±ng nÆ°á»›c, BÃ¡c chÃ¡u ta pháº£i cÃ¹ng nhau giá»¯ láº¥y nÆ°á»›c.', 'Chá»§ tá»‹ch Há»“ ChÃ­ Minh', 'NÃ³i chuyá»‡n táº¡i Äá»n HÃ¹ng, 19/09/1954'),
    heading('2. CÆ°Æ¡ng vá»±c vÃ  kinh Ä‘Ã´ thá»i HÃ¹ng VÆ°Æ¡ng', 2),
    text('<p>NgÆ°á»i con trÆ°á»Ÿng á»Ÿ láº¡i Ä‘áº¥t Phong ChÃ¢u (PhÃº Thá» ngÃ y nay) Ä‘Æ°á»£c tÃ´n lÃªn lÃ m vua, hiá»‡u lÃ  HÃ¹ng VÆ°Æ¡ng, Ä‘áº·t tÃªn nÆ°á»›c lÃ  <strong>VÄƒn Lang</strong>. Äáº¥t nÆ°á»›c chia lÃ m 15 bá»™, Ä‘Ã³ng Ä‘Ã´ táº¡i Phong ChÃ¢u (Viá»‡t TrÃ¬, PhÃº Thá»).</p>'),
    callout('VÄƒn hÃ³a ÄÃ´ng SÆ¡n rá»±c rá»¡', 'Ná»n vÄƒn minh lÃºa nÆ°á»›c sÃ´ng Há»“ng phÃ¡t triá»ƒn vÆ°á»£t báº­c gáº¯n liá»n vá»›i trá»‘ng Ä‘á»“ng ÄÃ´ng SÆ¡n - Ä‘á»‰nh cao nghá»‡ thuáº­t Ä‘Ãºc Ä‘á»“ng cá»§a ngÆ°á»i Viá»‡t cá»•.', 'HISTORICAL_NOTE'),
  ];
  const lessonA1 = await prisma.lesson.upsert({
    where: { slug: 'nguon-goc-con-rong-chau-tien-van-lang' },
    update: {
      topicId: topicDungNuoc.id,
      title: 'Nguá»“n gá»‘c con Rá»“ng chÃ¡u TiÃªn vÃ  Äá»‹a bÃ n nÆ°á»›c VÄƒn Lang',
      description: 'KhÃ¡m phÃ¡ nguá»“n cá»™i cá»§a dÃ¢n tá»™c Viá»‡t qua huyá»n tÃ­ch Rá»“ng TiÃªn vÃ  cÆ°Æ¡ng vá»±c nÆ°á»›c VÄƒn Lang thá»i ká»³ Ä‘áº§u.',
      content: lessonA1Blocks,
      difficulty: DifficultyLevel.EASY,
      status: ContentStatus.PUBLISHED,
      displayOrder: 1,
    },
    create: {
      slug: 'nguon-goc-con-rong-chau-tien-van-lang',
      topicId: topicDungNuoc.id,
      title: 'Nguá»“n gá»‘c con Rá»“ng chÃ¡u TiÃªn vÃ  Äá»‹a bÃ n nÆ°á»›c VÄƒn Lang',
      description: 'KhÃ¡m phÃ¡ nguá»“n cá»™i cá»§a dÃ¢n tá»™c Viá»‡t qua huyá»n tÃ­ch Rá»“ng TiÃªn vÃ  cÆ°Æ¡ng vá»±c nÆ°á»›c VÄƒn Lang thá»i ká»³ Ä‘áº§u.',
      content: lessonA1Blocks,
      difficulty: DifficultyLevel.EASY,
      status: ContentStatus.PUBLISHED,
      displayOrder: 1,
    },
  });
  await attachLessonTags(lessonA1.id, ['HÃ¹ng VÆ°Æ¡ng', 'VÄƒn Lang', 'ÄÃ´ng SÆ¡n']);

  // BÃ i A2: Tá»• chá»©c nhÃ  nÆ°á»›c vÃ  Ä‘á»i sá»‘ng ngÆ°á»i Viá»‡t cá»•
  const lessonA2Blocks = [
    heading('1. CÆ¡ cáº¥u tá»• chá»©c bá»™ mÃ¡y nhÃ  nÆ°á»›c VÄƒn Lang', 2),
    text('<p>Äá»©ng Ä‘áº§u nhÃ  nÆ°á»›c lÃ  HÃ¹ng VÆ°Æ¡ng, náº¯m má»i quyá»n hÃ nh tá»‘i cao. GiÃºp viá»‡c cho vua cÃ³ cÃ¡c <strong>Láº¡c háº§u</strong>. Äá»©ng Ä‘áº§u cÃ¡c bá»™ lÃ  cÃ¡c <strong>Láº¡c tÆ°á»›ng</strong> (thÆ°á»ng lÃ  con trai vua). DÆ°á»›i bá»™ lÃ  cÃ¡c cÃ´ng xÃ£ nÃ´ng thÃ´n (chiá»ng, cháº¡) do <strong>Bá»“ chÃ­nh</strong> Ä‘á»©ng Ä‘áº§u.</p>'),
    heading('2. Äá»i sá»‘ng váº­t cháº¥t vÃ  phong tá»¥c táº­p quÃ¡n', 2),
    text('<p>NgÆ°á»i dÃ¢n VÄƒn Lang Äƒn gáº¡o náº¿p, gáº¡o táº» náº¥u trong chÃµ gá»‘m, á»Ÿ nhÃ  sÃ n trÃ¡nh thÃº dá»¯, máº·c vÃ¡y, khá»‘. Tá»¥c xÄƒm mÃ¬nh, nhuá»™m rÄƒng, Äƒn tráº§u, lÃ m bÃ¡nh chÆ°ng bÃ¡nh giáº§y ra Ä‘á»i tá»« thá»i ká»³ nÃ y vÃ  trá»Ÿ thÃ nh báº£n sáº¯c vÄƒn hÃ³a trÆ°á»ng tá»“n.</p>'),
  ];
  const lessonA2 = await prisma.lesson.upsert({
    where: { slug: 'to-chuc-va-doi-song-thoi-vua-hung' },
    update: {
      topicId: topicDungNuoc.id,
      title: 'Tá»• chá»©c nhÃ  nÆ°á»›c vÃ  Äá»i sá»‘ng ngÆ°á»i Viá»‡t cá»• thá»i HÃ¹ng VÆ°Æ¡ng',
      description: 'TÃ¬m hiá»ƒu cÆ¡ cáº¥u chÃ­nh quyá»n sÆ¡ khai vÃ  phong tá»¥c táº­p quÃ¡n giÃ u báº£n sáº¯c cá»§a cÆ° dÃ¢n VÄƒn Lang.',
      content: lessonA2Blocks,
      difficulty: DifficultyLevel.EASY,
      status: ContentStatus.PUBLISHED,
      displayOrder: 2,
    },
    create: {
      slug: 'to-chuc-va-doi-song-thoi-vua-hung',
      topicId: topicDungNuoc.id,
      title: 'Tá»• chá»©c nhÃ  nÆ°á»›c vÃ  Äá»i sá»‘ng ngÆ°á»i Viá»‡t cá»• thá»i HÃ¹ng VÆ°Æ¡ng',
      description: 'TÃ¬m hiá»ƒu cÆ¡ cáº¥u chÃ­nh quyá»n sÆ¡ khai vÃ  phong tá»¥c táº­p quÃ¡n giÃ u báº£n sáº¯c cá»§a cÆ° dÃ¢n VÄƒn Lang.',
      content: lessonA2Blocks,
      difficulty: DifficultyLevel.EASY,
      status: ContentStatus.PUBLISHED,
      displayOrder: 2,
    },
  });
  await attachLessonTags(lessonA2.id, ['VÄƒn Lang', 'Äá»i sá»‘ng cá»• truyá»n', 'HÃ¹ng VÆ°Æ¡ng']);

  // BÃ i A3: An DÆ°Æ¡ng VÆ°Æ¡ng vÃ  thÃ nh Cá»• Loa
  const lessonA3Blocks = [
    heading('1. Sá»± thÃ nh láº­p nÆ°á»›c Ã‚u Láº¡c (khoáº£ng 208 TCN)', 2),
    text('<p>Thá»¥c PhÃ¡n - thá»§ lÄ©nh cá»§a ngÆ°á»i TÃ¢y Ã‚u Ä‘Ã£ liÃªn minh cÃ¹ng ngÆ°á»i Láº¡c Viá»‡t Ä‘Ã¡nh báº¡i quÃ¢n xÃ¢m lÆ°á»£c Táº§n cá»§a Äá»“ ThÆ°. Sau tháº¯ng lá»£i, Thá»¥c PhÃ¡n lÃªn ngÃ´i xÆ°ng lÃ  <strong>An DÆ°Æ¡ng VÆ°Æ¡ng</strong>, sÃ¡p nháº­p TÃ¢y Ã‚u vÃ  Láº¡c Viá»‡t thÃ nh nÆ°á»›c <strong>Ã‚u Láº¡c</strong>, dá»i Ä‘Ã´ xuá»‘ng Cá»• Loa (ÄÃ´ng Anh, HÃ  Ná»™i).</p>'),
    heading('2. ThÃ nh Cá»• Loa - Kiá»‡t tÃ¡c quÃ¢n sá»± thÃ nh lÅ©y hÃ¬nh xoáº¯n á»‘c', 2),
    text('<p>ThÃ nh Cá»• Loa gá»“m 3 vÃ²ng khÃ©p kÃ­n: ThÃ nh Ná»™i, ThÃ nh Trung vÃ  ThÃ nh Ngoáº¡i. Chu vi vÃ²ng ngoÃ i khoáº£ng 8km, hÃ o sÃ¢u ná»‘i liá»n sÃ´ng HoÃ ng, thuáº­n tiá»‡n cho viá»‡c cÆ¡ Ä‘á»™ng thá»§y binh vÃ  bá»™ binh báº£o vá»‡ kinh Ä‘Ã´.</p>'),
  ];
  const lessonA3 = await prisma.lesson.upsert({
    where: { slug: 'an-duong-vuong-ky-tich-thanh-co-loa' },
    update: {
      topicId: topicDungNuoc.id,
      title: 'An DÆ°Æ¡ng VÆ°Æ¡ng vÃ  Ká»³ tÃ­ch quÃ¢n sá»± thÃ nh Cá»• Loa',
      description: 'TÃ¬m hiá»ƒu cuá»™c khÃ¡ng chiáº¿n chá»‘ng Táº§n, sá»± ra Ä‘á»i cá»§a nÆ°á»›c Ã‚u Láº¡c vÃ  kiáº¿n trÃºc quÃ¢n sá»± ká»³ vÄ© cá»§a thÃ nh Cá»• Loa.',
      content: lessonA3Blocks,
      difficulty: DifficultyLevel.MEDIUM,
      status: ContentStatus.PUBLISHED,
      displayOrder: 3,
    },
    create: {
      slug: 'an-duong-vuong-ky-tich-thanh-co-loa',
      topicId: topicDungNuoc.id,
      title: 'An DÆ°Æ¡ng VÆ°Æ¡ng vÃ  Ká»³ tÃ­ch quÃ¢n sá»± thÃ nh Cá»• Loa',
      description: 'TÃ¬m hiá»ƒu cuá»™c khÃ¡ng chiáº¿n chá»‘ng Táº§n, sá»± ra Ä‘á»i cá»§a nÆ°á»›c Ã‚u Láº¡c vÃ  kiáº¿n trÃºc quÃ¢n sá»± ká»³ vÄ© cá»§a thÃ nh Cá»• Loa.',
      content: lessonA3Blocks,
      difficulty: DifficultyLevel.MEDIUM,
      status: ContentStatus.PUBLISHED,
      displayOrder: 3,
    },
  });
  await attachLessonTags(lessonA3.id, ['Ã‚u Láº¡c', 'An DÆ°Æ¡ng VÆ°Æ¡ng', 'Cá»• Loa']);

  // BÃ i B1: Khá»Ÿi nghÄ©a Hai BÃ  TrÆ°ng
  const lessonB1Blocks = [
    heading('1. Tiáº¿ng trá»‘ng MÃª Linh thá»•i bÃ¹ng ngá»n lá»­a cÄƒm há»n', 2),
    text('<p>MÃ¹a xuÃ¢n nÄƒm 40, trÆ°á»›c Ã¡ch Ä‘Ã´ há»™ tÃ n báº¡o cá»§a viÃªn thÃ¡i thÃº TÃ´ Äá»‹nh vÃ  lÃ²ng cÄƒm thÃ¹ giáº·c giáº¿t chá»“ng (Thi SÃ¡ch), TrÆ°ng Tráº¯c cÃ¹ng em gÃ¡i lÃ  TrÆ°ng Nhá»‹ Ä‘Ã£ pháº¥t cá» khá»Ÿi nghÄ©a táº¡i cá»­a sÃ´ng HÃ¡t (HÃ¡t MÃ´n, PhÃºc Thá», HÃ  Ná»™i).</p>'),
    quote('Má»™t xin rá»­a sáº¡ch nÆ°á»›c thÃ¹,\nHai xin Ä‘em láº¡i nghiá»‡p xÆ°a há» HÃ¹ng,\nBa káº»o oan á»©c lÃ²ng chá»“ng,\nBá»‘n xin váº¹n váº¹n sá»Ÿ cÃ´ng lÃªnh nÃ y.', 'Lá»i thá» xuáº¥t quÃ¢n', 'ThiÃªn Nam ngá»¯ lá»¥c'),
    heading('2. ÄÃ¡nh Ä‘uá»•i TÃ´ Äá»‹nh, xÆ°ng vÆ°Æ¡ng dá»±ng ná»n tá»± chá»§', 2),
    text('<p>NghÄ©a quÃ¢n Ä‘Ã¡nh chiáº¿m MÃª Linh, tiáº¿n cÃ´ng Luy LÃ¢u khiáº¿n TÃ´ Äá»‹nh pháº£i cáº¯t tÃ³c cáº¡o rÃ¢u trá»‘n cháº¡y vá» nÆ°á»›c. TrÆ°ng Tráº¯c Ä‘Æ°á»£c suy tÃ´n lÃ m vua (TrÆ°ng VÆ°Æ¡ng), Ä‘Ã³ng Ä‘Ã´ táº¡i MÃª Linh, miá»…n thuáº¿ cho dÃ¢n hai nÄƒm.</p>'),
  ];
  const lessonB1 = await prisma.lesson.upsert({
    where: { slug: 'tieng-trong-me-linh-khoi-nghia-hai-ba-trung' },
    update: {
      topicId: topicBacThuoc.id,
      title: 'Tiáº¿ng trá»‘ng MÃª Linh: Khá»Ÿi nghÄ©a Hai BÃ  TrÆ°ng (NÄƒm 40)',
      description: 'Cuá»™c khá»Ÿi nghÄ©a má»Ÿ Ä‘áº§u cho chuá»—i phong trÃ o Ä‘áº¥u tranh báº¥t khuáº¥t chá»‘ng Ä‘á»“ng hÃ³a vÃ  Ã¡p bá»©c phÆ°Æ¡ng Báº¯c.',
      content: lessonB1Blocks,
      difficulty: DifficultyLevel.EASY,
      status: ContentStatus.PUBLISHED,
      displayOrder: 1,
    },
    create: {
      slug: 'tieng-trong-me-linh-khoi-nghia-hai-ba-trung',
      topicId: topicBacThuoc.id,
      title: 'Tiáº¿ng trá»‘ng MÃª Linh: Khá»Ÿi nghÄ©a Hai BÃ  TrÆ°ng (NÄƒm 40)',
      description: 'Cuá»™c khá»Ÿi nghÄ©a má»Ÿ Ä‘áº§u cho chuá»—i phong trÃ o Ä‘áº¥u tranh báº¥t khuáº¥t chá»‘ng Ä‘á»“ng hÃ³a vÃ  Ã¡p bá»©c phÆ°Æ¡ng Báº¯c.',
      content: lessonB1Blocks,
      difficulty: DifficultyLevel.EASY,
      status: ContentStatus.PUBLISHED,
      displayOrder: 1,
    },
  });
  await attachLessonTags(lessonB1.id, ['Hai BÃ  TrÆ°ng', 'MÃª Linh', 'Báº¯c thuá»™c']);

  // BÃ i B2: Khá»Ÿi nghÄ©a BÃ  Triá»‡u
  const lessonB2Blocks = [
    heading('1. KhÃ­ phÃ¡ch hiÃªn ngang cá»§a ná»¯ tÆ°á»›ng Triá»‡u Thá»‹ Trinh', 2),
    text('<p>NÄƒm 248, báº¥t bÃ¬nh trÆ°á»›c chÃ­nh sÃ¡ch bÃ³c lá»™t hÃ  kháº¯c cá»§a nhÃ  ÄÃ´ng NgÃ´, BÃ  Triá»‡u (Triá»‡u Thá»‹ Trinh) cÃ¹ng anh trai lÃ  Triá»‡u Quá»‘c Äáº¡t dá»±ng cá» khá»Ÿi nghÄ©a á»Ÿ cÄƒn cá»© nÃºi NÆ°a (Triá»‡u SÆ¡n, Thanh HÃ³a).</p>'),
    quote('TÃ´i muá»‘n cÆ°á»¡i cÆ¡n giÃ³ máº¡nh, Ä‘áº¡p luá»“ng sÃ³ng dá»¯, chÃ©m cÃ¡ kÃ¬nh á»Ÿ biá»ƒn ÄÃ´ng, láº¥y láº¡i giang sÆ¡n, dá»±ng ná»n Ä‘á»™c láº­p, cá»Ÿi Ã¡ch nÃ´ lá»‡, chá»© khÃ´ng chá»‹u khom lÆ°ng lÃ m tÃ¬ thiáº¿p ngÆ°á»i ta!', 'BÃ  Triá»‡u', 'Kháº©u khÃ­ anh hÃ¹ng lÆ°u danh sá»­ sÃ¡ch'),
    heading('2. Cuá»™c chiáº¿n khÃ´ng cÃ¢n sá»©c lÃ m rung chuyá»ƒn Giao ChÃ¢u', 2),
    text('<p>Khá»Ÿi nghÄ©a lan nhanh kháº¯p Cá»­u ChÃ¢n rá»“i ra Giao Chá»‰. QuÃ¢n NgÃ´ hoáº£ng sá»£ phÃ¡i Lá»¥c Dáº­n Ä‘em 8.000 quÃ¢n thiá»‡n chiáº¿n sang Ä‘Ã n Ã¡p. Sau nhiá»u thÃ¡ng chiáº¿n Ä‘áº¥u oanh liá»‡t, BÃ  Triá»‡u Ä‘Ã£ anh dÅ©ng hy sinh trÃªn nÃºi TÃ¹ng (Thanh HÃ³a).</p>'),
  ];
  const lessonB2 = await prisma.lesson.upsert({
    where: { slug: 'khoi-nghia-ba-trieu-khi-phach-song-ma' },
    update: {
      topicId: topicBacThuoc.id,
      title: 'Khá»Ÿi nghÄ©a BÃ  Triá»‡u: KhÃ­ phÃ¡ch ngÆ°á»i ná»¯ anh hÃ¹ng sÃ´ng MÃ£',
      description: 'Báº£n anh hÃ¹ng ca quáº­t khá»Ÿi tháº¿ ká»· thá»© III vá»›i tuyÃªn ngÃ´n báº¥t há»§ vá» khÃ¡t vá»ng Ä‘á»™c láº­p vÃ  tá»± do.',
      content: lessonB2Blocks,
      difficulty: DifficultyLevel.MEDIUM,
      status: ContentStatus.PUBLISHED,
      displayOrder: 2,
    },
    create: {
      slug: 'khoi-nghia-ba-trieu-khi-phach-song-ma',
      topicId: topicBacThuoc.id,
      title: 'Khá»Ÿi nghÄ©a BÃ  Triá»‡u: KhÃ­ phÃ¡ch ngÆ°á»i ná»¯ anh hÃ¹ng sÃ´ng MÃ£',
      description: 'Báº£n anh hÃ¹ng ca quáº­t khá»Ÿi tháº¿ ká»· thá»© III vá»›i tuyÃªn ngÃ´n báº¥t há»§ vá» khÃ¡t vá»ng Ä‘á»™c láº­p vÃ  tá»± do.',
      content: lessonB2Blocks,
      difficulty: DifficultyLevel.MEDIUM,
      status: ContentStatus.PUBLISHED,
      displayOrder: 2,
    },
  });
  await attachLessonTags(lessonB2.id, ['BÃ  Triá»‡u', 'Thanh HÃ³a', 'Chá»‘ng NgÃ´']);

  // BÃ i B3: Chiáº¿n tháº¯ng Báº¡ch Äáº±ng 938
  const lessonB3Blocks = [
    heading('1. Káº¿ sÃ¡ch Ä‘Ã¡nh giáº·c cá»§a NgÃ´ Quyá»n', 2),
    text('<p>NÄƒm 938, hoÃ ng tá»­ Nam HÃ¡n lÃ  LÆ°u Hoáº±ng ThÃ¡o Ä‘em Ä‘oÃ n thá»§y binh lá»›n sang xÃ¢m lÆ°á»£c. NgÃ´ Quyá»n nhanh chÃ³ng háº¡ lá»‡nh Ä‘á»‘n gá»— lim rá»«ng vÃ³t nhá»n, bá»‹t sáº¯t cáº¯m xuá»‘ng lÃ²ng sÃ´ng Báº¡ch Äáº±ng lÃ m tráº­n Ä‘á»‹a cá»c ngáº§m.</p>'),
    heading('2. Quyáº¿t chiáº¿n trÃªn sÃ´ng Báº¡ch Äáº±ng', 2),
    text('<p>Khi thá»§y triá»u lÃªn, NgÃ´ Quyá»n cho thuyá»n nháº¹ ra khiÃªu chiáº¿n rá»“i vá» rÃºt cháº¡y. Äá»‹ch Ä‘uá»•i theo vÆ°á»£t qua bÃ£i cá»c. Khi triá»u rÃºt nhanh, toÃ n bá»™ thá»§y quÃ¢n ta quay láº¡i tá»•ng pháº£n cÃ´ng dá»“n dáº­p, Ä‘áº©y thuyá»n giáº·c vÆ°á»›ng cá»c nhá»n vá»¡ nÃ¡t. Hoáº±ng ThÃ¡o Ä‘á»n tá»™i giá»¯a dÃ²ng sÃ´ng.</p>'),
    callout('Má»‘c son chÃ³i lá»i', 'Chiáº¿n tháº¯ng Báº¡ch Äáº±ng nÄƒm 938 cháº¥m dá»©t hÆ¡n 1.000 nÄƒm Báº¯c thuá»™c, má»Ÿ ra ká»· nguyÃªn Ä‘á»™c láº­p, tá»± chá»§ lÃ¢u dÃ i cho dÃ¢n tá»™c ta.', 'HISTORICAL_NOTE'),
  ];
  const lessonB3 = await prisma.lesson.upsert({
    where: { slug: 'chien-thang-bach-dang-938-ngo-quyen' },
    update: {
      topicId: topicBacThuoc.id,
      title: 'Chiáº¿n tháº¯ng Báº¡ch Äáº±ng nÄƒm 938: NgÃ´ Quyá»n má»Ÿ ra ká»· nguyÃªn Ä‘á»™c láº­p',
      description: 'Tráº­n thá»§y chiáº¿n lá»‹ch sá»­ Ä‘áº·t dáº¥u cháº¥m háº¿t vÄ©nh viá»…n cho hÆ¡n má»™t thiÃªn niÃªn ká»· Báº¯c thuá»™c tÄƒm tá»‘i.',
      content: lessonB3Blocks,
      difficulty: DifficultyLevel.HARD,
      status: ContentStatus.PUBLISHED,
      displayOrder: 3,
    },
    create: {
      slug: 'chien-thang-bach-dang-938-ngo-quyen',
      topicId: topicBacThuoc.id,
      title: 'Chiáº¿n tháº¯ng Báº¡ch Äáº±ng nÄƒm 938: NgÃ´ Quyá»n má»Ÿ ra ká»· nguyÃªn Ä‘á»™c láº­p',
      description: 'Tráº­n thá»§y chiáº¿n lá»‹ch sá»­ Ä‘áº·t dáº¥u cháº¥m háº¿t vÄ©nh viá»…n cho hÆ¡n má»™t thiÃªn niÃªn ká»· Báº¯c thuá»™c tÄƒm tá»‘i.',
      content: lessonB3Blocks,
      difficulty: DifficultyLevel.HARD,
      status: ContentStatus.PUBLISHED,
      displayOrder: 3,
    },
  });
  await attachLessonTags(lessonB3.id, ['NgÃ´ Quyá»n', 'Báº¡ch Äáº±ng 938', 'Äá»™c láº­p']);

  // BÃ i C1: Há»™i nghá»‹ DiÃªn Há»“ng vÃ  Há»‹ch tÆ°á»›ng sÄ©
  const lessonC1Blocks = [
    heading('1. Tinh tháº§n "SÃ¡t ThÃ¡t" vÃ  Há»™i nghá»‹ DiÃªn Há»“ng (1284)', 2),
    text('<p>Äá»©ng trÆ°á»›c há»a xÃ¢m lÆ°á»£c láº§n thá»© hai cá»§a 50 váº¡n quÃ¢n NguyÃªn MÃ´ng, ThÆ°á»£ng hoÃ ng Tráº§n ThÃ¡nh TÃ´ng triá»‡u há»p cÃ¡c bÃ´ lÃ£o cáº£ nÆ°á»›c táº¡i thá»m Ä‘iá»‡n DiÃªn Há»“ng Ä‘á»ƒ há»i káº¿ Ä‘Ã¡nh hay hÃ²a. MuÃ´n ngÆ°á»i nhÆ° má»™t Ä‘á»“ng thanh thÃ©t lá»›n: <strong>"ÄÃNH!"</strong>.</p>'),
    heading('2. Há»‹ch tÆ°á»›ng sÄ© - KhÃºc trÃ¡ng ca cá»§a lÃ²ng yÃªu nÆ°á»›c', 2),
    text('<p>Quá»‘c cÃ´ng Tiáº¿t cháº¿ Tráº§n HÆ°ng Äáº¡o viáº¿t bÃ i <em>Dá»¥ chÆ° tÃ¬ tÆ°á»›ng há»‹ch vÄƒn</em> (Há»‹ch tÆ°á»›ng sÄ©) khÃ­ch lá»‡ lÃ²ng cÄƒm thÃ¹ giáº·c, tÃ¬nh nghÄ©a chá»§ tÆ°á»›ng vÃ  tinh tháº§n xáº£ thÃ¢n vÃ¬ Ä‘á»™c láº­p tá»• quá»‘c.</p>'),
  ];
  const lessonC1 = await prisma.lesson.upsert({
    where: { slug: 'hoi-nghi-dien-hong-hich-tuong-si' },
    update: {
      topicId: topicLyTran.id,
      title: 'Há»™i nghá»‹ DiÃªn Há»“ng vÃ  Há»‹ch tÆ°á»›ng sÄ©: Ã chÃ­ quáº­t cÆ°á»ng nhÃ  Tráº§n',
      description: 'TÃ¬m hiá»ƒu sá»©c máº¡nh Ä‘áº¡i Ä‘oÃ n káº¿t dÃ¢n tá»™c vÃ  Ã¡ng vÄƒn nghá»‹ luáº­n quÃ¢n sá»± máº«u má»±c cá»§a Tráº§n HÆ°ng Äáº¡o.',
      content: lessonC1Blocks,
      difficulty: DifficultyLevel.MEDIUM,
      status: ContentStatus.PUBLISHED,
      displayOrder: 1,
    },
    create: {
      slug: 'hoi-nghi-dien-hong-hich-tuong-si',
      topicId: topicLyTran.id,
      title: 'Há»™i nghá»‹ DiÃªn Há»“ng vÃ  Há»‹ch tÆ°á»›ng sÄ©: Ã chÃ­ quáº­t cÆ°á»ng nhÃ  Tráº§n',
      description: 'TÃ¬m hiá»ƒu sá»©c máº¡nh Ä‘áº¡i Ä‘oÃ n káº¿t dÃ¢n tá»™c vÃ  Ã¡ng vÄƒn nghá»‹ luáº­n quÃ¢n sá»± máº«u má»±c cá»§a Tráº§n HÆ°ng Äáº¡o.',
      content: lessonC1Blocks,
      difficulty: DifficultyLevel.MEDIUM,
      status: ContentStatus.PUBLISHED,
      displayOrder: 1,
    },
  });
  await attachLessonTags(lessonC1.id, ['DiÃªn Há»“ng', 'Há»‹ch tÆ°á»›ng sÄ©', 'Tráº§n HÆ°ng Äáº¡o']);

  // BÃ i C2: Káº¿ sÃ¡ch cá»c ngáº§m Báº¡ch Äáº±ng 1288
  const lessonC2Blocks = [
    heading('1. Káº¿ sÃ¡ch rÃºt lui cá»§a Ã” MÃ£ Nhi vÃ  tráº­n Ä‘á»‹a mai phá»¥c', 2),
    text('<p>Äáº§u nÄƒm 1288, sau khi cáº¡n kiá»‡t lÆ°Æ¡ng thá»±c do bá»‹ Tráº§n KhÃ¡nh DÆ° tiÃªu diá»‡t Ä‘oÃ n thuyá»n lÆ°Æ¡ng táº¡i VÃ¢n Äá»“n, Ã” MÃ£ Nhi rÃºt thá»§y quÃ¢n men theo sÃ´ng Báº¡ch Äáº±ng. Náº¯m cháº¯c lá»™ trÃ¬nh nÃ y, Tráº§n HÆ°ng Äáº¡o Ä‘Ã£ tá»• chá»©c tráº­n Ä‘á»‹a cá»c gá»— lim bá»‹t sáº¯t káº¿t há»£p quy luáº­t bÃ¡n nháº­t triá»u.</p>'),
    heading('2. Tháº¯ng lá»£i vang dá»™i tiÃªu diá»‡t 400 chiáº¿n thuyá»n', 2),
    text('<p>ToÃ n bá»™ thá»§y quÃ¢n giáº·c bá»‹ Ä‘Ã¨ báº¹p, báº¯t sá»‘ng cÃ¡c tÆ°á»›ng giáº·c Ã” MÃ£ Nhi, PhÃ n Tiáº¿p, vÄ©nh viá»…n cháº¥m dá»©t dÃ£ tÃ¢m bÃ nh trÆ°á»›ng xuá»‘ng ÄÃ´ng Nam Ã cá»§a vÃ³ ngá»±a MÃ´ng Cá»•.</p>'),
  ];
  const lessonC2 = await prisma.lesson.upsert({
    where: { slug: 'nghe-thuat-coc-ngam-bach-dang-1288' },
    update: {
      topicId: topicLyTran.id,
      title: 'Káº¿ sÃ¡ch cá»c ngáº§m vÃ  Chiáº¿n tháº¯ng Báº¡ch Äáº±ng 1288',
      description: 'Äá»‰nh cao nghá»‡ thuáº­t chiáº¿n tranh nhÃ¢n dÃ¢n lá»£i dá»¥ng Ä‘á»‹a hÃ¬nh hiá»ƒm trá»Ÿ vÃ  quy luáº­t thá»§y triá»u diá»‡t giáº·c.',
      content: lessonC2Blocks,
      difficulty: DifficultyLevel.HARD,
      status: ContentStatus.PUBLISHED,
      displayOrder: 2,
    },
    create: {
      slug: 'nghe-thuat-coc-ngam-bach-dang-1288',
      topicId: topicLyTran.id,
      title: 'Káº¿ sÃ¡ch cá»c ngáº§m vÃ  Chiáº¿n tháº¯ng Báº¡ch Äáº±ng 1288',
      description: 'Äá»‰nh cao nghá»‡ thuáº­t chiáº¿n tranh nhÃ¢n dÃ¢n lá»£i dá»¥ng Ä‘á»‹a hÃ¬nh hiá»ƒm trá»Ÿ vÃ  quy luáº­t thá»§y triá»u diá»‡t giáº·c.',
      content: lessonC2Blocks,
      difficulty: DifficultyLevel.HARD,
      status: ContentStatus.PUBLISHED,
      displayOrder: 2,
    },
  });
  await attachLessonTags(lessonC2.id, ['Báº¡ch Äáº±ng 1288', 'KhÃ¡ng chiáº¿n NguyÃªn MÃ´ng', 'NhÃ  Tráº§n']);

  // BÃ i D1 (ChuyÃªn Ä‘á»): ÄiÃªu kháº¯c gá»— Ä‘Ã¬nh lÃ ng
  const lessonD1Blocks = [
    heading('1. Váº» Ä‘áº¹p má»™c máº¡c vÃ  chÃ¢n thá»±c cá»§a nghá»‡ thuáº­t dÃ¢n gian', 2),
    text('<p>KhÃ¡c vá»›i nghá»‡ thuáº­t cung Ä‘Ã¬nh gÃ² bÃ³ theo Ä‘iá»ƒn tÃ­ch Nho giÃ¡o, cÃ¡c tÃ¡c pháº©m Ä‘iÃªu kháº¯c gá»— táº¡i Ä‘Ã¬nh lÃ ng Báº¯c Bá»™ (tháº¿ ká»· XVI - XVIII) pháº£n Ã¡nh sinh Ä‘á»™ng cuá»™c sá»‘ng Ä‘á»i thÆ°á»ng: chÃ¨o thuyá»n, Ä‘áº¥u váº­t, Ä‘Ã¡nh cá», trai gÃ¡i tá» tÃ¬nh...</p>'),
  ];
  const lessonD1 = await prisma.lesson.upsert({
    where: { slug: 'nghe-thuat-dieu-khac-go-dinh-lang' },
    update: {
      topicId: topicDiSan.id,
      title: 'Nghá»‡ thuáº­t Ä‘iÃªu kháº¯c gá»— Ä‘Ã¬nh lÃ ng Báº¯c Bá»™',
      description: 'HÆ¡i thá»Ÿ bÃ¬nh dá»‹, phÃ³ng khoÃ¡ng vÃ  tÃ i hoa tuyá»‡t luÃ¢n cá»§a nhá»¯ng nghá»‡ nhÃ¢n dÃ¢n gian trÃªn tá»«ng thá»› gá»— cá»•.',
      content: lessonD1Blocks,
      difficulty: DifficultyLevel.EASY,
      status: ContentStatus.PUBLISHED,
      displayOrder: 1,
    },
    create: {
      slug: 'nghe-thuat-dieu-khac-go-dinh-lang',
      topicId: topicDiSan.id,
      title: 'Nghá»‡ thuáº­t Ä‘iÃªu kháº¯c gá»— Ä‘Ã¬nh lÃ ng Báº¯c Bá»™',
      description: 'HÆ¡i thá»Ÿ bÃ¬nh dá»‹, phÃ³ng khoÃ¡ng vÃ  tÃ i hoa tuyá»‡t luÃ¢n cá»§a nhá»¯ng nghá»‡ nhÃ¢n dÃ¢n gian trÃªn tá»«ng thá»› gá»— cá»•.',
      content: lessonD1Blocks,
      difficulty: DifficultyLevel.EASY,
      status: ContentStatus.PUBLISHED,
      displayOrder: 1,
    },
  });
  await attachLessonTags(lessonD1.id, ['ÄiÃªu kháº¯c gá»—', 'ÄÃ¬nh lÃ ng', 'Di sáº£n']);

  // BÃ i D2 (ChuyÃªn Ä‘á»): ThÃ nh nhÃ  Há»“
  const lessonD2Blocks = [
    heading('1. Kiáº¿n trÃºc thÃ nh Ä‘Ã¡ Ä‘á»™c nháº¥t vÃ´ nhá»‹ á»Ÿ ÄÃ´ng Nam Ã', 2),
    text('<p>XÃ¢y dá»±ng vÃ o nÄƒm 1397 dÆ°á»›i triá»u Há»“ QuÃ½ Ly táº¡i Thanh HÃ³a, thÃ nh TÃ¢y ÄÃ´ (ThÃ nh nhÃ  Há»“) Ä‘Æ°á»£c ghÃ©p tá»« nhá»¯ng khá»‘i Ä‘Ã¡ vÃ´i khá»•ng lá»“ náº·ng tá»« 10 Ä‘áº¿n 20 táº¥n mÃ  khÃ´ng cáº§n báº¥t ká»³ cháº¥t káº¿t dÃ­nh vÃ´i vá»¯a nÃ o.</p>'),
  ];
  const lessonD2 = await prisma.lesson.upsert({
    where: { slug: 'thanh-nha-ho-di-san-thanh-da' },
    update: {
      topicId: topicDiSan.id,
      title: 'ThÃ nh nhÃ  Há»“: Di sáº£n thÃ nh Ä‘Ã¡ Ä‘á»™c nháº¥t vÃ´ nhá»‹',
      description: 'TÃ¬m hiá»ƒu ká»¹ thuáº­t ghÃ©p Ä‘Ã¡ kiá»‡t xuáº¥t Ä‘Æ°á»£c UNESCO cÃ´ng nháº­n lÃ  Di sáº£n VÄƒn hÃ³a Tháº¿ giá»›i.',
      content: lessonD2Blocks,
      difficulty: DifficultyLevel.MEDIUM,
      status: ContentStatus.PUBLISHED,
      displayOrder: 2,
    },
    create: {
      slug: 'thanh-nha-ho-di-san-thanh-da',
      topicId: topicDiSan.id,
      title: 'ThÃ nh nhÃ  Há»“: Di sáº£n thÃ nh Ä‘Ã¡ Ä‘á»™c nháº¥t vÃ´ nhá»‹',
      description: 'TÃ¬m hiá»ƒu ká»¹ thuáº­t ghÃ©p Ä‘Ã¡ kiá»‡t xuáº¥t Ä‘Æ°á»£c UNESCO cÃ´ng nháº­n lÃ  Di sáº£n VÄƒn hÃ³a Tháº¿ giá»›i.',
      content: lessonD2Blocks,
      difficulty: DifficultyLevel.MEDIUM,
      status: ContentStatus.PUBLISHED,
      displayOrder: 2,
    },
  });
  await attachLessonTags(lessonD2.id, ['ThÃ nh nhÃ  Há»“', 'UNESCO', 'Kiáº¿n trÃºc']);

  // =========================================================================
  // BÆ¯á»šC 3: Táº O CHUá»–I Lá»˜ TRÃŒNH LIÃŠN Káº¾T A -> B -> C VÃ€ D (THEMATIC)
  // =========================================================================
  console.log('3ï¸âƒ£ Khá»Ÿi táº¡o chuá»—i Lá»™ trÃ¬nh há»c (Learning Paths): A -> B -> C...');

  // KHÃ“A A: Buá»•i Ä‘áº§u dá»±ng nÆ°á»›c
  const pathA = await prisma.learningPath.upsert({
    where: { slug: 'buoi-dau-dung-nuoc-hung-vuong-an-duong-vuong' },
    update: {
      title: 'Buá»•i Ä‘áº§u dá»±ng nÆ°á»›c: Thá»i Ä‘áº¡i HÃ¹ng VÆ°Æ¡ng vÃ  An DÆ°Æ¡ng VÆ°Æ¡ng',
      description: 'Lá»™ trÃ¬nh nháº­p mÃ´n khá»Ÿi Ä‘áº§u dÃ²ng cháº£y nghÃ¬n nÄƒm dá»±ng nÆ°á»›c vÃ  giá»¯ nÆ°á»›c cá»§a dÃ¢n tá»™c Viá»‡t cá»•.',
      pathType: LearningPathType.CHRONOLOGICAL,
      isSequential: true,
      displayOrder: 1,
      status: ContentStatus.PUBLISHED,
      prerequisitePathId: null,
    },
    create: {
      slug: 'buoi-dau-dung-nuoc-hung-vuong-an-duong-vuong',
      title: 'Buá»•i Ä‘áº§u dá»±ng nÆ°á»›c: Thá»i Ä‘áº¡i HÃ¹ng VÆ°Æ¡ng vÃ  An DÆ°Æ¡ng VÆ°Æ¡ng',
      description: 'Lá»™ trÃ¬nh nháº­p mÃ´n khá»Ÿi Ä‘áº§u dÃ²ng cháº£y nghÃ¬n nÄƒm dá»±ng nÆ°á»›c vÃ  giá»¯ nÆ°á»›c cá»§a dÃ¢n tá»™c Viá»‡t cá»•.',
      pathType: LearningPathType.CHRONOLOGICAL,
      isSequential: true,
      displayOrder: 1,
      status: ContentStatus.PUBLISHED,
    },
  });

  // KHÃ“A B: NghÃ¬n nÄƒm Báº¯c thuá»™c (TiÃªn quyáº¿t lÃ  KhÃ³a A)
  const pathB = await prisma.learningPath.upsert({
    where: { slug: 'nghin-nam-bac-thuoc-dau-tranh-gianh-doc-lap' },
    update: {
      title: 'NghÃ¬n nÄƒm Báº¯c thuá»™c vÃ  cÃ¡c cuá»™c Ä‘áº¥u tranh giÃ nh Ä‘á»™c láº­p',
      description: 'HÃ nh trÃ¬nh kiÃªn cÆ°á»ng chá»‘ng Ä‘á»“ng hÃ³a vÃ  cÃ¡c phong trÃ o giáº£i phÃ³ng dÃ¢n tá»™c quáº­t khá»Ÿi (YÃªu cáº§u xong KhÃ³a A).',
      pathType: LearningPathType.CHRONOLOGICAL,
      isSequential: true,
      displayOrder: 2,
      status: ContentStatus.PUBLISHED,
      prerequisitePathId: pathA.id,
    },
    create: {
      slug: 'nghin-nam-bac-thuoc-dau-tranh-gianh-doc-lap',
      title: 'NghÃ¬n nÄƒm Báº¯c thuá»™c vÃ  cÃ¡c cuá»™c Ä‘áº¥u tranh giÃ nh Ä‘á»™c láº­p',
      description: 'HÃ nh trÃ¬nh kiÃªn cÆ°á»ng chá»‘ng Ä‘á»“ng hÃ³a vÃ  cÃ¡c phong trÃ o giáº£i phÃ³ng dÃ¢n tá»™c quáº­t khá»Ÿi (YÃªu cáº§u xong KhÃ³a A).',
      pathType: LearningPathType.CHRONOLOGICAL,
      isSequential: true,
      displayOrder: 2,
      status: ContentStatus.PUBLISHED,
      prerequisitePathId: pathA.id,
    },
  });

  // KHÃ“A C: HÃ o khÃ­ ÄÃ´ng A thá»i Tráº§n (TiÃªn quyáº¿t lÃ  KhÃ³a B)
  const pathC = await prisma.learningPath.upsert({
    where: { slug: 'hao-khi-dong-a-khang-chien-nguyen-mong' },
    update: {
      title: 'HÃ o khÃ­ ÄÃ´ng A: Nghá»‡ thuáº­t quÃ¢n sá»± Äáº¡i Viá»‡t thá»i Tráº§n',
      description: 'KhÃ³a há»c chuyÃªn sÃ¢u khÃ¡m phÃ¡ tÆ° tÆ°á»Ÿng "vua tÃ´i Ä‘á»“ng lÃ²ng" vÃ  ba láº§n khÃ¡ng chiáº¿n chá»‘ng NguyÃªn MÃ´ng (YÃªu cáº§u xong KhÃ³a B).',
      pathType: LearningPathType.CHRONOLOGICAL,
      isSequential: true,
      displayOrder: 3,
      status: ContentStatus.PUBLISHED,
      prerequisitePathId: pathB.id,
    },
    create: {
      slug: 'hao-khi-dong-a-khang-chien-nguyen-mong',
      title: 'HÃ o khÃ­ ÄÃ´ng A: Nghá»‡ thuáº­t quÃ¢n sá»± Äáº¡i Viá»‡t thá»i Tráº§n',
      description: 'KhÃ³a há»c chuyÃªn sÃ¢u khÃ¡m phÃ¡ tÆ° tÆ°á»Ÿng "vua tÃ´i Ä‘á»“ng lÃ²ng" vÃ  ba láº§n khÃ¡ng chiáº¿n chá»‘ng NguyÃªn MÃ´ng (YÃªu cáº§u xong KhÃ³a B).',
      pathType: LearningPathType.CHRONOLOGICAL,
      isSequential: true,
      displayOrder: 3,
      status: ContentStatus.PUBLISHED,
      prerequisitePathId: pathB.id,
    },
  });

  // KHÃ“A D: ChuyÃªn Ä‘á» Tá»± do (THEMATIC - KhÃ´ng rÃ ng buá»™c tuáº§n tá»±)
  const pathD = await prisma.learningPath.upsert({
    where: { slug: 'di-san-van-hoa-kien-truc-co-truyen' },
    update: {
      title: 'Di sáº£n VÄƒn hÃ³a vÃ  Kiáº¿n trÃºc Cá»• truyá»n Viá»‡t Nam',
      description: 'KhÃ³a há»c chuyÃªn Ä‘á» tá»± do, cÃ³ thá»ƒ há»c báº¥t cá»© bÃ i nÃ o tÃ¹y thÃ­ch Ä‘á»ƒ chiÃªm ngÆ°á»¡ng tinh hoa nghá»‡ thuáº­t cá»• truyá»n.',
      pathType: LearningPathType.THEMATIC,
      isSequential: false,
      displayOrder: 4,
      status: ContentStatus.PUBLISHED,
      prerequisitePathId: null,
    },
    create: {
      slug: 'di-san-van-hoa-kien-truc-co-truyen',
      title: 'Di sáº£n VÄƒn hÃ³a vÃ  Kiáº¿n trÃºc Cá»• truyá»n Viá»‡t Nam',
      description: 'KhÃ³a há»c chuyÃªn Ä‘á» tá»± do, cÃ³ thá»ƒ há»c báº¥t cá»© bÃ i nÃ o tÃ¹y thÃ­ch Ä‘á»ƒ chiÃªm ngÆ°á»¡ng tinh hoa nghá»‡ thuáº­t cá»• truyá»n.',
      pathType: LearningPathType.THEMATIC,
      isSequential: false,
      displayOrder: 4,
      status: ContentStatus.PUBLISHED,
    },
  });

  // =========================================================================
  // BÆ¯á»šC 4: Táº O CÃC CHÆ¯Æ NG (CHAPTERS) VÃ€ Gáº®N BÃ€I Há»ŒC (CHAPTER_LESSON)
  // =========================================================================
  console.log('4ï¸âƒ£ Táº¡o cÃ¡c ChÆ°Æ¡ng vÃ  liÃªn káº¿t BÃ i há»c...');

  async function upsertChapter(learningPathId: string, slug: string, title: string, displayOrder: number) {
    const existing = await prisma.chapter.findFirst({
      where: { learningPathId, slug },
    });
    if (existing) {
      return prisma.chapter.update({
        where: { id: existing.id },
        data: { title, displayOrder, status: ContentStatus.PUBLISHED },
      });
    }
    return prisma.chapter.create({
      data: { learningPathId, slug, title, displayOrder, status: ContentStatus.PUBLISHED },
    });
  }

  // Chapters cá»§a KhÃ³a A
  const chA1 = await upsertChapter(pathA.id, 'chuong-1-nha-nuoc-van-lang', 'ChÆ°Æ¡ng 1: NhÃ  nÆ°á»›c VÄƒn Lang thá»i cÃ¡c vua HÃ¹ng', 1);
  const chA2 = await upsertChapter(pathA.id, 'chuong-2-nuoc-au-lac-co-loa', 'ChÆ°Æ¡ng 2: NÆ°á»›c Ã‚u Láº¡c vÃ  cÃ´ng trÃ¬nh thÃ nh Cá»• Loa', 2);

  // Gáº¯n bÃ i vÃ o ChA1
  await prisma.chapterLesson.deleteMany({ where: { chapterId: chA1.id } });
  await prisma.chapterLesson.createMany({
    data: [
      { chapterId: chA1.id, lessonId: lessonA1.id, displayOrder: 1 },
      { chapterId: chA1.id, lessonId: lessonA2.id, displayOrder: 2 },
    ],
  });
  // Gáº¯n bÃ i vÃ o ChA2
  await prisma.chapterLesson.deleteMany({ where: { chapterId: chA2.id } });
  await prisma.chapterLesson.createMany({
    data: [{ chapterId: chA2.id, lessonId: lessonA3.id, displayOrder: 1 }],
  });

  // Chapters cá»§a KhÃ³a B
  const chB1 = await upsertChapter(pathB.id, 'chuong-1-khoi-nghia-gianh-chinh-quyen', 'ChÆ°Æ¡ng 1: Tiáº¿ng trá»‘ng khá»Ÿi nghÄ©a cá»§a cÃ¡c ná»¯ tÆ°á»›ng', 1);
  const chB2 = await upsertChapter(pathB.id, 'chuong-2-bach-dang-lich-su-938', 'ChÆ°Æ¡ng 2: Tráº­n quyáº¿t chiáº¿n khÃ©p láº¡i ngÃ n nÄƒm Báº¯c thuá»™c', 2);

  // Gáº¯n bÃ i vÃ o ChB1
  await prisma.chapterLesson.deleteMany({ where: { chapterId: chB1.id } });
  await prisma.chapterLesson.createMany({
    data: [
      { chapterId: chB1.id, lessonId: lessonB1.id, displayOrder: 1 },
      { chapterId: chB1.id, lessonId: lessonB2.id, displayOrder: 2 },
    ],
  });
  // Gáº¯n bÃ i vÃ o ChB2
  await prisma.chapterLesson.deleteMany({ where: { chapterId: chB2.id } });
  await prisma.chapterLesson.createMany({
    data: [{ chapterId: chB2.id, lessonId: lessonB3.id, displayOrder: 1 }],
  });

  // Chapters cá»§a KhÃ³a C
  const chC1 = await upsertChapter(pathC.id, 'chuong-1-nguyen-mong-bach-dang', 'ChÆ°Æ¡ng 1: Nghá»‡ thuáº­t quÃ¢n sá»± Ä‘Ã¡nh tháº¯ng quÃ¢n MÃ´ng - NguyÃªn', 1);
  await prisma.chapterLesson.deleteMany({ where: { chapterId: chC1.id } });
  await prisma.chapterLesson.createMany({
    data: [
      { chapterId: chC1.id, lessonId: lessonC1.id, displayOrder: 1 },
      { chapterId: chC1.id, lessonId: lessonC2.id, displayOrder: 2 },
    ],
  });

  // Chapters cá»§a KhÃ³a D
  const chD1 = await upsertChapter(pathD.id, 'chuong-1-tinh-hoa-kien-truc-co', 'ChÆ°Æ¡ng 1: Tinh hoa kiáº¿n trÃºc Ä‘Ã¡ vÃ  Ä‘iÃªu kháº¯c gá»—', 1);
  await prisma.chapterLesson.deleteMany({ where: { chapterId: chD1.id } });
  await prisma.chapterLesson.createMany({
    data: [
      { chapterId: chD1.id, lessonId: lessonD1.id, displayOrder: 1 },
      { chapterId: chD1.id, lessonId: lessonD2.id, displayOrder: 2 },
    ],
  });

  // =========================================================================
  // BÆ¯á»šC 5: Táº O Äá»€ Ã”N Táº¬P QUIZ
  // =========================================================================
  console.log('5ï¸âƒ£ Táº¡o cÃ¡c Ä‘á» Ã´n táº­p Quiz...');
  await upsertTopicQuizFromSeed(prisma, {
    title: 'Äá» Ã´n táº­p: Nguá»“n gá»‘c vÃ  VÄƒn minh VÄƒn Lang - Ã‚u Láº¡c',
    description: 'Kiá»ƒm tra hiá»ƒu biáº¿t vá» thá»i Ä‘áº¡i cÃ¡c vua HÃ¹ng, truyá»n thuyáº¿t vÃ  thÃ nh Cá»• Loa.',
    passingScorePercent: 80,
    timeLimitMinutes: 10,
    topicIds: [topicDungNuoc.id],
    questions: [
      {
        id: randomUUID(),
        type: 'MULTIPLE_CHOICE',
        prompt: 'Thá»§ Ä‘Ã´ cá»§a nÆ°á»›c VÄƒn Lang thá»i cÃ¡c vua HÃ¹ng Ä‘áº·t á»Ÿ Ä‘Ã¢u?',
        options: [
          { id: 'opt_1', text: 'Phong ChÃ¢u (PhÃº Thá»)', isCorrect: true },
          { id: 'opt_2', text: 'Cá»• Loa (ÄÃ´ng Anh)', isCorrect: false },
          { id: 'opt_3', text: 'Hoa LÆ° (Ninh BÃ¬nh)', isCorrect: false },
          { id: 'opt_4', text: 'ThÄƒng Long (HÃ  Ná»™i)', isCorrect: false },
        ],
        explanation: 'NhÃ  nÆ°á»›c VÄƒn Lang Ä‘Ã³ng Ä‘Ã´ táº¡i Phong ChÃ¢u (nay thuá»™c tá»‰nh PhÃº Thá»).',
      },
      {
        id: randomUUID(),
        type: 'TRUE_FALSE',
        prompt: 'NÆ°á»›c Ã‚u Láº¡c do Thá»¥c PhÃ¡n An DÆ°Æ¡ng VÆ°Æ¡ng sÃ¡ng láº­p sau tháº¯ng lá»£i trÆ°á»›c quÃ¢n xÃ¢m lÆ°á»£c Táº§n.',
        correctAnswer: true,
        explanation: 'Thá»¥c PhÃ¡n lÃ£nh Ä‘áº¡o khÃ¡ng chiáº¿n chá»‘ng Táº§n tháº¯ng lá»£i, xÆ°ng An DÆ°Æ¡ng VÆ°Æ¡ng vÃ  láº­p ra nÆ°á»›c Ã‚u Láº¡c.',
      },
    ],
  });

  await upsertTopicQuizFromSeed(prisma, {
    title: 'Äá» Ã´n táº­p: Khá»Ÿi nghÄ©a chá»‘ng Báº¯c thuá»™c & NgÃ´ Quyá»n',
    description: 'Ã”n táº­p vá» Hai BÃ  TrÆ°ng, BÃ  Triá»‡u vÃ  tráº­n Báº¡ch Äáº±ng nÄƒm 938.',
    passingScorePercent: 80,
    timeLimitMinutes: 10,
    topicIds: [topicBacThuoc.id],
    questions: [
      {
        id: randomUUID(),
        type: 'MULTIPLE_CHOICE',
        prompt: 'Chiáº¿n tháº¯ng nÃ o Ä‘Ã£ Ä‘áº·t dáº¥u cháº¥m háº¿t vÄ©nh viá»…n cho hÆ¡n 1.000 nÄƒm Báº¯c thuá»™c?',
        options: [
          { id: 'opt_1', text: 'Khá»Ÿi nghÄ©a Hai BÃ  TrÆ°ng nÄƒm 40', isCorrect: false },
          { id: 'opt_2', text: 'Khá»Ÿi nghÄ©a LÃ½ BÃ­ nÄƒm 542', isCorrect: false },
          { id: 'opt_3', text: 'Chiáº¿n tháº¯ng Báº¡ch Äáº±ng nÄƒm 938 cá»§a NgÃ´ Quyá»n', isCorrect: true },
          { id: 'opt_4', text: 'KhÃºc Thá»«a Dá»¥ xÆ°ng Tiáº¿t Ä‘á»™ sá»© nÄƒm 905', isCorrect: false },
        ],
        explanation: 'Tráº­n Báº¡ch Äáº±ng nÄƒm 938 do NgÃ´ Quyá»n lÃ£nh Ä‘áº¡o tiÃªu diá»‡t quÃ¢n Nam HÃ¡n Ä‘Ã£ khÃ©p láº¡i 1.000 nÄƒm Báº¯c thuá»™c.',
      },
    ],
  });

  console.log('âœ… HOÃ€N Táº¤T SEED CHÆ¯Æ NG TRÃŒNH Há»ŒC TOÃ€N DIá»†N:');
  console.log(`- KhÃ³a A: "${pathA.title}" (Tuáº§n tá»±: CÃ³, TiÃªn quyáº¿t: KhÃ´ng)`);
  console.log(`- KhÃ³a B: "${pathB.title}" (Tuáº§n tá»±: CÃ³, TiÃªn quyáº¿t: KhÃ³a A)`);
  console.log(`- KhÃ³a C: "${pathC.title}" (Tuáº§n tá»±: CÃ³, TiÃªn quyáº¿t: KhÃ³a B)`);
  console.log(`- KhÃ³a D: "${pathD.title}" (Thematic - Tá»± do)`);
}

main()
  .catch((e) => {
    console.error('âŒ Lá»—i khi seed curriculum:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

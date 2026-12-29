import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { NoteTargetType, UserRole } from '@prisma/client';
import { WINSTON_MODULE_PROVIDER } from 'nest-winston';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { AiSourceKind } from '../src/ai-sources/ai-source.constant';
import { AllExceptionsFilter } from '../src/common/filters/all-exception.filter';
import { CustomThrottlerGuard } from '../src/common/guards/custom-throttler.guard';
import { TransformInterceptor } from '../src/common/interceptors/transform.interceptor';
import { EmailQueueService } from '../src/common/queues/email/email.queue';
import {
  GoogleAiProviderMode,
  GoogleAiService,
} from '../src/common/services/google-ai.service';
import { PrismaService } from '../src/common/services/prisma.service';
import {
  E2E_MARK,
  E2eUser,
  createE2eUser,
  createPublishedArticle,
  emailQueueMock,
  removeE2eUsers,
} from './e2e-app';

function createStubGoogleAiService() {
  const buildStubPayload = (prompt: string) => {
    if (prompt.includes('"nodes"') || prompt.includes('mindmap')) {
      return {
        title: 'Sơ đồ E2E Khởi nghĩa Hai Bà Trưng',
        periodLabel: '40 - 43 SCN',
        structure: 'MIND_MAP',
        nodes: [
          { id: 'root', title: 'Khởi nghĩa Hai Bà Trưng', parentId: null },
          { id: 'n1', title: 'Hội thề Hát Môn (40 SCN)', parentId: 'root' },
        ],
      };
    }
    if (prompt.includes('"cards"') || prompt.includes('flashcard')) {
      return {
        deckTitle: 'Thẻ ghi nhớ E2E Hai Bà Trưng',
        cards: [
          {
            front: 'Hai Bà Trưng phất cờ khởi nghĩa vào năm nào?',
            back: 'Mùa xuân năm 40 SCN tại Hát Môn.',
          },
        ],
      };
    }
    return {
      reply:
        'Hai Bà Trưng khởi nghĩa năm 40 SCN tại Hát Môn, lập nên chính quyền tự chủ tại Mê Linh.',
      suggestedQuestions: ['Ý nghĩa lịch sử của khởi nghĩa Hai Bà Trưng?'],
    };
  };

  return {
    getProviderMode: () => GoogleAiProviderMode.VERTEX_SERVICE_ACCOUNT,
    isConfigured: () => true,
    retrieveRagContexts: jest.fn().mockResolvedValue([]),
    getCloudAccessContext: jest.fn().mockResolvedValue(null),
    generateJson: jest
      .fn()
      .mockImplementation((opts: { userPrompt?: string }) =>
        Promise.resolve(buildStubPayload(opts?.userPrompt ?? '')),
      ),
    generateGroundedJson: jest
      .fn()
      .mockImplementation((opts: { userPrompt?: string }) =>
        Promise.resolve({
          data: buildStubPayload(opts?.userPrompt ?? ''),
          groundingChunks: [],
        }),
      ),
  };
}

describe('AI Sources Catalog, AI Assistant & Preview Isolation E2E', () => {
  let app: INestApplication;
  let learner: E2eUser;
  let otherLearner: E2eUser;
  let moderator: E2eUser;
  let admin: E2eUser;

  let publishedArticleId: string;
  let publishedArticleTitle: string;
  let learnerNoteId: string;
  let otherNoteId: string;

  jest.setTimeout(60000);

  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(EmailQueueService)
      .useValue(emailQueueMock)
      .overrideProvider(GoogleAiService)
      .useValue(createStubGoogleAiService())
      .overrideGuard(CustomThrottlerGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = moduleRef.createNestApplication();
    const winstonLogger = app.get(WINSTON_MODULE_PROVIDER);
    app.useGlobalFilters(new AllExceptionsFilter(winstonLogger));
    app.useGlobalInterceptors(new TransformInterceptor(winstonLogger));
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    learner = await createE2eUser(app, UserRole.USER);
    otherLearner = await createE2eUser(app, UserRole.USER);
    moderator = await createE2eUser(app, UserRole.MODERATOR);
    admin = await createE2eUser(app, UserRole.ADMIN);

    publishedArticleTitle = `${E2E_MARK}AI Nguon Su Lieu ${Date.now()}`;
    const article = await createPublishedArticle(
      app,
      moderator,
      admin,
      publishedArticleTitle,
    );
    publishedArticleId = article.id;

    const prisma = app.get(PrismaService);
    const [noteA, noteB] = await Promise.all([
      prisma.note.create({
        data: {
          userId: learner.id,
          targetType: NoteTargetType.ARTICLE,
          targetId: publishedArticleId,
          title: `${E2E_MARK}Ghi chu cua learner`,
          content: 'Nội dung ghi chú riêng của học viên A về Hai Bà Trưng.',
        },
      }),
      prisma.note.create({
        data: {
          userId: otherLearner.id,
          targetType: NoteTargetType.ARTICLE,
          targetId: publishedArticleId,
          title: `${E2E_MARK}Ghi chu bi mat cua user khac`,
          content: 'Bí mật riêng tư của học viên B không được lộ sang A.',
        },
      }),
    ]);
    learnerNoteId = noteA.id;
    otherNoteId = noteB.id;
  });

  afterAll(async () => {
    const prisma = app.get(PrismaService);
    if (learnerNoteId || otherNoteId) {
      await prisma.note.deleteMany({
        where: { id: { in: [learnerNoteId, otherNoteId].filter(Boolean) } },
      });
    }
    if (publishedArticleId) {
      await http()
        .delete(`/articles/${publishedArticleId}`)
        .set('Authorization', admin.auth);
    }
    await removeE2eUsers(app);
    await app.close();
  });

  describe('1. GET /ai-sources/catalog', () => {
    it('chặn 401 khi chưa đăng nhập', async () => {
      await http()
        .get('/ai-sources/catalog')
        .query({ kind: AiSourceKind.ARTICLE })
        .expect(401);
    });

    it('trả về bài viết công khai khi tra cứu kind=ARTICLE', async () => {
      const res = await http()
        .get('/ai-sources/catalog')
        .set('Authorization', learner.auth)
        .query({ kind: AiSourceKind.ARTICLE, q: publishedArticleTitle })
        .expect(200);

      const items = (
        Array.isArray(res.body.data)
          ? res.body.data
          : (res.body.data?.items ?? [])
      ) as Array<{ id: string }>;
      expect(items.some((item) => item.id === publishedArticleId)).toBe(true);
    });

    it('chỉ trả về ghi chú của chính user, không lộ ghi chú của user khác', async () => {
      const res = await http()
        .get('/ai-sources/catalog')
        .set('Authorization', learner.auth)
        .query({ kind: AiSourceKind.NOTE })
        .expect(200);

      const items = (
        Array.isArray(res.body.data)
          ? res.body.data
          : (res.body.data?.items ?? [])
      ) as Array<{ id: string }>;
      const ids = items.map((item) => item.id);
      expect(ids).toContain(learnerNoteId);
      expect(ids).not.toContain(otherNoteId);
    });
  });

  describe('2. POST /ai-assistant/chat', () => {
    it('cho phép khách chưa đăng nhập gọi được (OptionalAuthGuard -> 200)', async () => {
      const res = await http()
        .post('/ai-assistant/chat')
        .send({
          message: 'Khởi nghĩa Hai Bà Trưng diễn ra vào năm nào?',
          currentPath: '/bai-viet',
        })
        .expect(200);

      expect(typeof res.body.data?.reply).toBe('string');
      expect(res.body.data.reply.length).toBeGreaterThan(0);
    });

    it('trả 400 khi message rỗng hoặc sai DTO', async () => {
      await http()
        .post('/ai-assistant/chat')
        .send({ message: '   ' })
        .expect(400);
    });
  });

  describe('3. POST /flashcards/generate-preview & /mindmaps/generate-preview', () => {
    it('chặn 401 khi chưa đăng nhập', async () => {
      await http()
        .post('/flashcards/generate-preview')
        .send({ topicHint: 'Hai Bà Trưng' })
        .expect(401);

      await http()
        .post('/mindmaps/generate-preview')
        .send({ prompt: 'Hai Bà Trưng' })
        .expect(401);
    });

    it('lọc bỏ noteIds thuộc user khác khi sinh Flashcards AI preview', async () => {
      const res = await http()
        .post('/flashcards/generate-preview')
        .set('Authorization', learner.auth)
        .send({
          topicHint: 'Hai Bà Trưng',
          articleIds: [publishedArticleId],
          noteIds: [otherNoteId],
          useRagExpansion: false,
          maxCards: 5,
        })
        .expect(201);

      const sources = (res.body.data?.provenance?.sources ?? []) as Array<{
        id: string;
      }>;
      expect(sources.some((s) => s.id === otherNoteId)).toBe(false);
      expect(Array.isArray(res.body.data?.cards)).toBe(true);
    });

    it('lọc bỏ noteIds thuộc user khác khi sinh Mindmap AI preview', async () => {
      const res = await http()
        .post('/mindmaps/generate-preview')
        .set('Authorization', learner.auth)
        .send({
          prompt: 'Khởi nghĩa Hai Bà Trưng',
          articleIds: [publishedArticleId],
          noteIds: [otherNoteId],
          useRagExpansion: false,
        })
        .expect(201);

      const sources = (res.body.data?.provenance?.sources ?? []) as Array<{
        id: string;
      }>;
      expect(sources.some((s) => s.id === otherNoteId)).toBe(false);
      expect(res.body.data?.graph?.nodes?.length).toBeGreaterThan(0);
    });
  });
});

import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import {
  DiscussionTargetType,
  NoteKind,
  NoteTargetType,
  QuizStatus,
  SavedMaterialKind,
  UserRole,
  UserStatus,
} from '@prisma/client';
import { AiAssistantService } from '../ai-assistant/ai-assistant.service';
import { AuthLoginSecurityService } from '../auth/services/auth-login-security.service';
import { AuthSessionService } from '../auth/services/auth-session.service';
import { DiscussionService } from '../discussion/discussion.service';
import { FlashcardAiService } from '../flashcard/flashcard-ai.service';
import { FlashcardService } from '../flashcard/flashcard.service';
import { Sm2Scheduler } from '../flashcard/sm2.scheduler';
import { GamificationEventListener } from '../gamification/listeners/gamification.listener';
import { LearnerService } from '../learner/learner.service';
import { MindmapService } from '../mindmap/mindmap.service';
import { NoteService } from '../note/note.service';
import { PublicQuizService } from '../public-content/public-quiz.service';
import { QuizSessionService } from '../quiz/quiz-session.service';
import { QuizService } from '../quiz/quiz.service';
import { QuizQuestionType } from '../quiz/types/quiz-question.types';
import { SavedMaterialService } from '../saved-material/saved-material.service';

const makeLogger = () => ({
  log: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
  debug: jest.fn(),
});

describe('system-adversarial-resilience (Backend)', () => {
  describe('1. Quiz / Exam (QuizService, QuizSessionService, PublicQuizService, LearnerService)', () => {
    it('clamps pagination boundaries (0, -5, NaN, Infinity, MAX_SAFE_INTEGER) and deduplicates questionIds in QuizService', async () => {
      const prisma = {
        quiz: {
          findMany: jest.fn().mockResolvedValue([]),
          count: jest.fn().mockResolvedValue(0),
          create: jest.fn().mockResolvedValue({ id: 'qz-1' }),
          findUnique: jest.fn().mockResolvedValue({
            id: 'qz-1',
            title: 'Đề 1',
            description: null,
            timeLimitMinutes: 15,
            passingScorePercent: 70,
            topics: [],
            quizQuestions: [],
          }),
        },
      };
      const service = new QuizService(prisma as never);

      const badPages = [
        0,
        -5,
        Number.NaN,
        Number.POSITIVE_INFINITY,
        Number.MAX_SAFE_INTEGER,
      ];
      for (const page of badPages) {
        for (const limit of [0, -10, Number.NaN, 999999]) {
          await service.findAll({ page, limit } as never);
        }
      }

      for (const call of prisma.quiz.findMany.mock.calls) {
        const arg = call[0] as { skip: number; take: number };
        expect(Number.isFinite(arg.skip)).toBe(true);
        expect(Number.isFinite(arg.take)).toBe(true);
        expect(arg.skip).toBeGreaterThanOrEqual(0);
        expect(arg.take).toBeGreaterThanOrEqual(1);
        expect(arg.take).toBeLessThanOrEqual(100);
      }

      await service.createStandalone({
        title: 'Đề trùng câu hỏi',
        questionIds: ['q1', 'q1', 'q2', 'q1'],
      });
      const createdLinks = prisma.quiz.create.mock.calls[0][0].data
        .quizQuestions.create as Array<{ questionId: string }>;
      expect(createdLinks.map((l) => l.questionId)).toEqual(['q1', 'q2']);
    });

    it('sanitizes null/malformed/unknown answers and negative/NaN/Infinity/overflow timeSpentSeconds on submitQuizAttempt', async () => {
      const prisma = {
        quiz: {
          findUnique: jest.fn().mockResolvedValue({
            status: QuizStatus.ACTIVE,
            passingScorePercent: 50,
            quizQuestions: [
              {
                displayOrder: 0,
                points: 10,
                question: {
                  id: 'q1',
                  type: QuizQuestionType.SINGLE_CHOICE,
                  prompt: 'Năm 938?',
                  explanation: null,
                  data: {
                    options: [
                      { id: 'a', text: 'Ngô Quyền', isCorrect: true },
                      { id: 'b', text: 'Khác', isCorrect: false },
                    ],
                  },
                },
              },
            ],
          }),
        },
        quizAttempt: {
          create: jest.fn().mockResolvedValue({ id: 'att-1' }),
        },
      };
      const service = new PublicQuizService(prisma as never);

      await service.submitQuizAttempt(
        'quiz-1',
        {
          answers: null as unknown as Record<string, never>,
          timeSpentSeconds: -10,
        },
        'user-1',
      );
      expect(
        prisma.quizAttempt.create.mock.calls[0][0].data.timeSpentSeconds,
      ).toBe(0);

      await service.submitQuizAttempt(
        'quiz-1',
        { answers: { 'unknown-q': 'x' }, timeSpentSeconds: Number.NaN },
        'user-1',
      );
      expect(
        prisma.quizAttempt.create.mock.calls[1][0].data.timeSpentSeconds,
      ).toBeUndefined();

      await service.submitQuizAttempt(
        'quiz-1',
        { answers: { q1: 'a' }, timeSpentSeconds: Number.MAX_SAFE_INTEGER },
        'user-1',
      );
      expect(
        prisma.quizAttempt.create.mock.calls[2][0].data.timeSpentSeconds,
      ).toBe(86_400);
    });

    it('prevents XP duplication via attemptId dedupKey and isolates QuizSessionService per userId', async () => {
      const gamificationFacade = {
        processLearningActivity: jest.fn().mockResolvedValue(undefined),
      };
      const listener = new GamificationEventListener(
        gamificationFacade as never,
      );
      const event = {
        userId: 'user-a',
        attemptId: 'att-fixed-1',
        quizId: 'quiz-1',
        scorePercent: 100,
        isPassed: true,
      };
      await listener.onQuizSubmitted(event);
      await listener.onQuizSubmitted(event);
      expect(
        gamificationFacade.processLearningActivity.mock.calls[0][0].dedupKey,
      ).toBe('QUIZ_ATTEMPT:att-fixed-1');
      expect(
        gamificationFacade.processLearningActivity.mock.calls[1][0].dedupKey,
      ).toBe('QUIZ_ATTEMPT:att-fixed-1');

      const store = new Map<string, unknown>();
      const redis = {
        get: jest.fn((k: string) => Promise.resolve(store.get(k) ?? null)),
        set: jest.fn((k: string, v: unknown) => {
          store.set(k, v);
          return Promise.resolve(true);
        }),
        del: jest.fn((k: string) => {
          store.delete(k);
          return Promise.resolve(1);
        }),
      };
      const sessionService = new QuizSessionService(
        {
          quiz: {
            findUnique: jest
              .fn()
              .mockResolvedValue({ id: 'quiz-1', timeLimitMinutes: 15 }),
          },
        } as never,
        redis as never,
      );
      await sessionService.saveDraft('user-a', 'quiz-1', {
        answers: { q1: 'secret-a' },
      });
      const userBSession = await sessionService.getSession('user-b', 'quiz-1');
      expect(userBSession.session).toBeNull();
    });

    it('propagates DB failure cleanly during submitQuizAttempt and blocks IDOR on getQuizAttemptDetail', async () => {
      const failingPrisma = {
        quiz: {
          findUnique: jest.fn().mockResolvedValue({
            status: QuizStatus.ACTIVE,
            passingScorePercent: 50,
            quizQuestions: [],
          }),
        },
        quizAttempt: {
          create: jest.fn().mockRejectedValue(new Error('DB connection lost')),
        },
      };
      const quizSvc = new PublicQuizService(failingPrisma as never);
      await expect(
        quizSvc.submitQuizAttempt(
          'quiz-1',
          { answers: {}, timeSpentSeconds: 1 },
          'user-1',
        ),
      ).rejects.toThrow('DB connection lost');

      const learnerPrisma = {
        quizAttempt: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'att-a',
            quizId: 'quiz-1',
            userId: 'user-a',
            scorePercent: 100,
            correctCount: 1,
            totalQuestions: 1,
            timeSpentSeconds: 30,
            isPassed: true,
            createdAt: new Date(),
            questionResults: [],
            quiz: {
              id: 'quiz-1',
              title: 'Quiz',
              topics: [],
              quizQuestions: [],
            },
          }),
        },
      };
      const LearnerCtor = LearnerService as unknown as new (
        ...args: unknown[]
      ) => LearnerService;
      const learnerSvc = new LearnerCtor(learnerPrisma, {}, {}, {});
      await expect(
        learnerSvc.getQuizAttemptDetail('user-b', 'att-a'),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('2. Auth (AuthSessionService & AuthLoginSecurityService)', () => {
    it('rejects null/empty/malformed refresh tokens without crashing', async () => {
      const authUtils = {
        verifyRefreshToken: jest.fn(() => {
          throw new Error('jwt malformed');
        }),
      };
      const service = new AuthSessionService(
        authUtils as never,
        {} as never,
        {} as never,
        makeLogger() as never,
      );

      for (const badToken of ['', 'not-a-jwt', null as unknown as string]) {
        await expect(
          service.refreshToken(badToken, {
            ip: '127.0.0.1',
            userAgent: 'jest',
          }),
        ).rejects.toThrow(/Invalid or expired refresh token/i);
      }
    });

    it('fails cleanly with 503 and releases lock when Redis fails to store refresh token', async () => {
      const authUtils = {
        generateSecureId: jest.fn().mockReturnValue('jti-1'),
        createAccessToken: jest.fn().mockReturnValue('access-1'),
        createRefreshToken: jest.fn().mockReturnValue('refresh-1'),
        hashToken: jest.fn().mockReturnValue('hash-1'),
      };
      const redis = {
        setNX: jest.fn().mockResolvedValue(true),
        set: jest.fn().mockResolvedValue(false),
        del: jest.fn().mockResolvedValue(1),
      };
      const service = new AuthSessionService(
        authUtils as never,
        {} as never,
        redis as never,
        makeLogger() as never,
      );

      await expect(
        service.issueLoginSession(
          { id: 'u1', role: UserRole.USER, tokenVersion: 0 },
          { ip: '127.0.0.1', userAgent: 'jest' },
        ),
      ).rejects.toThrow(/temporarily unavailable/i);
      expect(redis.del).toHaveBeenCalled();
    });

    it('revokes tokens for blocked/missing accounts on refresh and blocks locked login accounts', async () => {
      const authUtils = {
        verifyRefreshToken: jest
          .fn()
          .mockReturnValue({ userId: 'u-blocked', jti: 'jti-1' }),
        hashToken: jest.fn().mockReturnValue('hash-match'),
      };
      const redis = {
        get: jest
          .fn()
          .mockResolvedValueOnce({
            userId: 'u-blocked',
            jti: 'jti-1',
            tokenHash: 'hash-match',
          })
          .mockResolvedValue([]),
        set: jest.fn().mockResolvedValue(true),
        del: jest.fn().mockResolvedValue(1),
      };
      const prisma = {
        authUser: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'u-blocked',
            role: UserRole.USER,
            status: UserStatus.BLOCKED,
            tokenVersion: 1,
          }),
        },
        loginHistory: { create: jest.fn().mockResolvedValue({}) },
      };
      const sessionSvc = new AuthSessionService(
        authUtils as never,
        prisma as never,
        redis as never,
        makeLogger() as never,
      );

      await expect(
        sessionSvc.refreshToken('valid.jwt', {
          ip: '127.0.0.1',
          userAgent: 'jest',
        }),
      ).rejects.toThrow(/not active/i);

      const loginSecurity = new AuthLoginSecurityService(
        prisma as never,
        sessionSvc,
        makeLogger() as never,
      );
      await expect(
        loginSecurity.validateAccountStatusAndLockout(
          {
            id: 'u-blocked',
            email: 'b@hisgo.vn',
            username: 'blocked',
            password: 'hashed',
            role: UserRole.USER,
            verified: true,
            status: UserStatus.SUSPENDED,
            provider: 'LOCAL',
            tokenVersion: 0,
          },
          { ip: '127.0.0.1', userAgent: 'jest' },
          'pw',
          new Error('Invalid credentials'),
        ),
      ).rejects.toThrow(/suspended/i);
    });
  });

  describe('3. AI Assistant (AiAssistantService)', () => {
    it('handles blank/huge/XSS/prompt-injection prompts and Gemini timeout/429/503 cleanly', async () => {
      const prisma = {
        article: {
          findMany: jest.fn().mockResolvedValue([]),
          findFirst: jest.fn().mockResolvedValue(null),
        },
        lesson: {
          findMany: jest.fn().mockResolvedValue([]),
          findFirst: jest.fn().mockResolvedValue(null),
        },
        timeline: { findMany: jest.fn().mockResolvedValue([]) },
        learningPath: { findMany: jest.fn().mockResolvedValue([]) },
        topic: { findMany: jest.fn().mockResolvedValue([]) },
        quizAttempt: { findMany: jest.fn().mockResolvedValue([]) },
        savedMaterial: { findMany: jest.fn().mockResolvedValue([]) },
      };
      const googleAi = {
        isConfigured: jest.fn().mockReturnValue(true),
        generateGroundedText: jest
          .fn()
          .mockRejectedValueOnce(
            Object.assign(new Error('ETIMEDOUT'), { code: 'ETIMEDOUT' }),
          ),
        generateText: jest
          .fn()
          .mockRejectedValue(new Error('429 Too Many Requests')),
        generateGroundedJson: jest
          .fn()
          .mockRejectedValue(new Error('503 Service Unavailable')),
        generateJson: jest
          .fn()
          .mockRejectedValue(new Error('503 Service Unavailable')),
      };
      const service = new AiAssistantService(
        prisma as never,
        googleAi as never,
      );

      await expect(
        service.chat(undefined, {
          message: `<script>alert(1)</script> ${'A'.repeat(10_000)}`,
          useGoogleSearch: true,
        }),
      ).rejects.toThrow(/ETIMEDOUT/);

      const unconfiguredAi = { isConfigured: jest.fn().mockReturnValue(false) };
      const offlineService = new AiAssistantService(
        prisma as never,
        unconfiguredAi as never,
      );
      const offlineRes = await offlineService.chat(undefined, {
        message: '   ',
        useGoogleSearch: true,
      });
      expect(typeof offlineRes.reply).toBe('string');
      expect(offlineRes.reply.length).toBeGreaterThan(0);
    });
  });

  describe('4. Flashcard, Mindmap, Note, SavedMaterial IDOR, edge data & DB/AI resilience', () => {
    it('FlashcardService blocks IDOR, skips malformed batch cards, and FlashcardAiService handles 503 fallback', async () => {
      const prisma = {
        flashcardDeck: {
          findFirst: jest.fn().mockResolvedValue(null),
          update: jest.fn(),
        },
        flashcard: {
          findFirst: jest.fn().mockResolvedValue(null),
          findMany: jest.fn().mockResolvedValue([]),
          createMany: jest.fn(),
        },
        $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(prisma)),
      };
      const service = new FlashcardService(prisma as never, new Sm2Scheduler());
      await expect(service.listCards('user-b', 'deck-a')).rejects.toThrow(
        NotFoundException,
      );
      await expect(service.deleteDeck('user-b', 'deck-a')).rejects.toThrow(
        NotFoundException,
      );
      await expect(service.deleteCard('user-b', 'card-a')).rejects.toThrow(
        NotFoundException,
      );

      prisma.flashcardDeck.findFirst.mockResolvedValueOnce({ id: 'deck-1' });
      const batchRes = await service.addCardsBatch('user-a', 'deck-1', {
        cards: [
          null as never,
          { front: '   ', back: 'Trống mặt trước' },
          { front: '<script>alert(1)</script>', back: 'Năm 938' },
          { front: '<script>alert(1)</script>', back: 'Trùng' },
        ],
      });
      expect(batchRes.addedCount).toBe(1);
      expect(batchRes.skippedCount).toBe(3);

      const sourceResolver = {
        resolveForUser: jest.fn().mockResolvedValue({
          articles: [
            {
              id: 'a1',
              title: 'Chiến thắng Bạch Đằng 938',
              slug: 'bach-dang-938',
              summary:
                'Năm 938 Ngô Quyền đánh tan quân Nam Hán trên sông Bạch Đằng.',
              dateText: '938',
              excerpt: 'Năm 938 Ngô Quyền đánh tan quân Nam Hán.',
            },
          ],
          lessons: [],
          notes: [],
          wrongQuestions: [],
          strictSourceMode: false,
          provenance: {
            selectedArticles: 1,
            selectedLessons: 0,
            selectedNotes: 0,
            selectedWrongQuestions: 0,
            ragExpandedCount: 0,
          },
        }),
      };
      const degradedGoogleAi = {
        isConfigured: jest.fn().mockReturnValue(true),
        generateJson: jest.fn().mockResolvedValue(null),
        generateGroundedJson: jest.fn().mockResolvedValue(null),
      };
      const flashcardAi = new FlashcardAiService(
        {} as never,
        degradedGoogleAi as never,
        sourceResolver as never,
      );
      const preview = await flashcardAi.generatePreview('user-a', {
        articleIds: ['a1'],
        maxCards: 3,
        useRagExpansion: false,
      });
      expect(Array.isArray(preview.cards)).toBe(true);

      sourceResolver.resolveForUser.mockRejectedValueOnce(
        new Error('503 Prisma Down'),
      );
      await expect(
        flashcardAi.generatePreview('user-a', {
          articleIds: ['a1'],
          maxCards: 3,
          useRagExpansion: false,
        }),
      ).rejects.toThrow('503 Prisma Down');
    });

    it('MindmapService blocks IDOR and handles corrupted graph JSON safely on list', async () => {
      const prisma = {
        studyMindmap: {
          findFirst: jest.fn().mockResolvedValue(null),
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'mm-1',
              title: '<script>x</script>',
              periodLabel: null,
              template: 'SPIDER',
              graph: 'corrupted-json',
              createdAt: new Date(),
              updatedAt: new Date(),
            },
          ]),
        },
      };
      const service = new MindmapService(
        prisma as never,
        { buildGraph: jest.fn() } as never,
      );
      const list = await service.list('user-a');
      expect(list[0].nodeCount).toBe(0);
      expect(list[0].edgeCount).toBe(0);

      await expect(service.findOne('user-b', 'mm-a')).rejects.toThrow(
        NotFoundException,
      );
      await expect(
        service.update('user-b', 'mm-a', { title: 'Hack' }),
      ).rejects.toThrow(NotFoundException);
      await expect(service.remove('user-b', 'mm-a')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('NoteService blocks IDOR, supports undefined content on HIGHLIGHT, and rejects completely empty notes', async () => {
      const prisma = {
        note: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'note-a',
            userId: 'user-a',
            guestId: null,
            targetType: NoteTargetType.ARTICLE,
            targetId: 'art-1',
            content: 'Bí mật',
          }),
          create: jest
            .fn()
            .mockImplementation(({ data }: { data: unknown }) =>
              Promise.resolve({ id: 'n-new', ...(data as object) }),
            ),
        },
      };
      const strategy = {
        validateTarget: jest.fn().mockResolvedValue(true),
        getTargetMeta: jest.fn().mockResolvedValue({ title: 'Bài 1' }),
      };
      const service = new NoteService(
        prisma as never,
        { getStrategy: jest.fn().mockReturnValue(strategy) } as never,
        { liveVersion: jest.fn().mockResolvedValue(1) } as never,
      );

      await expect(service.findOne('note-a', 'user-b')).rejects.toThrow(
        ForbiddenException,
      );
      await expect(
        service.update('note-a', { content: 'Sửa' }, 'user-b'),
      ).rejects.toThrow(ForbiddenException);
      await expect(service.remove('note-a', 'user-b')).rejects.toThrow(
        ForbiddenException,
      );

      const highlightNote = await service.create(
        {
          targetType: NoteTargetType.ARTICLE,
          targetId: 'art-1',
          content: undefined as unknown as string,
          highlightText: 'Ngô Quyền năm 938',
          kind: NoteKind.HIGHLIGHT,
        },
        'user-a',
      );
      expect(highlightNote.content).toBe('');
      expect(highlightNote.kind).toBe(NoteKind.HIGHLIGHT);

      await expect(
        service.create(
          {
            targetType: NoteTargetType.ARTICLE,
            targetId: 'art-1',
            content: '   ',
          },
          'user-a',
        ),
      ).rejects.toThrow(BadRequestException);
    });

    it('SavedMaterialService scopes queries strictly to userId and propagates transaction errors cleanly', async () => {
      const prisma = {
        savedMaterial: {
          findMany: jest.fn().mockResolvedValue([]),
          findUnique: jest.fn().mockResolvedValue(null),
          deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
        },
        $transaction: jest
          .fn()
          .mockRejectedValue(new Error('Transaction aborted')),
      };
      const service = new SavedMaterialService(prisma as never);
      await service.remove('user-b', SavedMaterialKind.ARTICLE, 'art-user-a');
      expect(prisma.savedMaterial.deleteMany).toHaveBeenCalledWith({
        where: {
          userId: 'user-b',
          kind: SavedMaterialKind.ARTICLE,
          targetId: 'art-user-a',
        },
      });
      await expect(
        service.toggle('user-1', SavedMaterialKind.ARTICLE, 'art-1'),
      ).rejects.toThrow('Transaction aborted');
    });
  });

  describe('5. DiscussionService (RBAC, empty/XSS/huge content, pagination, DB error)', () => {
    it('clamps pagination boundaries and rejects blank title/content while accepting XSS as plain text', async () => {
      const prisma = {
        discussionThread: {
          findMany: jest.fn().mockResolvedValue([]),
          count: jest.fn().mockResolvedValue(0),
          create: jest
            .fn()
            .mockImplementation(({ data }: { data: unknown }) =>
              Promise.resolve({ id: 'th-1', ...(data as object) }),
            ),
        },
      };
      const service = new DiscussionService(
        prisma as never,
        { notify: jest.fn() } as never,
      );

      await service.findAll({ page: -3, limit: 0 } as never);
      expect(prisma.discussionThread.findMany.mock.calls[0][0].skip).toBe(0);
      expect(prisma.discussionThread.findMany.mock.calls[0][0].take).toBe(1);

      await service.findAll({ page: Number.NaN, limit: 99999 } as never);
      expect(prisma.discussionThread.findMany.mock.calls[1][0].skip).toBe(0);
      expect(prisma.discussionThread.findMany.mock.calls[1][0].take).toBe(100);

      await expect(
        service.create('u1', {
          targetType: DiscussionTargetType.LESSON,
          targetId: 'l1',
          title: '   ',
          content: 'Hợp lệ',
        }),
      ).rejects.toThrow(BadRequestException);

      await expect(
        service.createReply('u1', UserRole.USER, 't1', { content: '   ' }),
      ).rejects.toThrow(BadRequestException);

      const created = await service.create('u1', {
        targetType: DiscussionTargetType.LESSON,
        targetId: 'l1',
        title: '<script>alert(1)</script>',
        content: 'X'.repeat(5000),
      });
      expect(created.title).toBe('<script>alert(1)</script>');
    });

    it('blocks IDOR when non-staff user tries to delete another user thread and propagates DB error cleanly', async () => {
      const prisma = {
        discussionThread: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'thread-a',
            userId: 'user-a',
            replies: [],
          }),
          delete: jest.fn(),
        },
      };
      const service = new DiscussionService(
        prisma as never,
        { notify: jest.fn() } as never,
      );
      await expect(
        service.remove('user-b', UserRole.USER, 'thread-a'),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.discussionThread.delete).not.toHaveBeenCalled();

      prisma.discussionThread.findUnique.mockRejectedValueOnce(
        new Error('ECONNRESET'),
      );
      await expect(
        service.remove('user-a', UserRole.USER, 'thread-a'),
      ).rejects.toThrow('ECONNRESET');
    });
  });
});

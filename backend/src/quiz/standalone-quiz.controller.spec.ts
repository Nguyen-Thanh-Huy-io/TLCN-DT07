import { UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '../common/guards/auth.guard';
import { RolesGuard } from '../common/access/roles.guard';
import { Test } from '@nestjs/testing';
import { QuizService } from './quiz.service';
import { QuizStatisticsService } from './quiz-statistics.service';
import { QuizSessionService } from './quiz-session.service';
import { StandaloneQuizController } from './standalone-quiz.controller';

describe('StandaloneQuizController — H4 session ownership', () => {
  let controller: StandaloneQuizController;
  const quizSessionService = {
    getSession: jest.fn(),
    startOrResumeSession: jest.fn(),
    saveDraft: jest.fn(),
    clearSession: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      controllers: [StandaloneQuizController],
      providers: [
        { provide: QuizService, useValue: {} },
        { provide: QuizStatisticsService, useValue: {} },
        { provide: QuizSessionService, useValue: quizSessionService },
      ],
    })
      .overrideGuard(AuthGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = moduleRef.get(StandaloneQuizController);
  });

  it('uses req.user.userId matching AuthGuard across all session endpoints', async () => {
    const req = { user: { userId: 'user-42' } } as any;
    quizSessionService.getSession.mockResolvedValue({ id: 's1' });
    quizSessionService.startOrResumeSession.mockResolvedValue({ id: 's1' });
    quizSessionService.saveDraft.mockResolvedValue({ ok: true });
    quizSessionService.clearSession.mockResolvedValue({ ok: true });

    await controller.getActiveSession('quiz-1', req);
    await controller.startSession('quiz-1', {} as any, req);
    await controller.saveSessionDraft('quiz-1', {} as any, req);
    await controller.clearSession('quiz-1', req);

    expect(quizSessionService.getSession).toHaveBeenCalledWith(
      'user-42',
      'quiz-1',
    );
    expect(quizSessionService.startOrResumeSession).toHaveBeenCalledWith(
      'user-42',
      'quiz-1',
      {},
    );
    expect(quizSessionService.saveDraft).toHaveBeenCalledWith(
      'user-42',
      'quiz-1',
      {},
    );
    expect(quizSessionService.clearSession).toHaveBeenCalledWith(
      'user-42',
      'quiz-1',
    );
  });

  it('throws UnauthorizedException instead of colliding on empty userId when req.user.userId is missing', () => {
    const missingUserCases = [
      {},
      { user: undefined },
      { user: {} },
      { user: { id: 'legacy-id', sub: 'legacy-sub' } },
      { user: { userId: '   ' } },
    ];

    for (const req of missingUserCases) {
      expect(() => controller.getActiveSession('quiz-1', req as any)).toThrow(
        UnauthorizedException,
      );
      expect(() =>
        controller.startSession('quiz-1', {} as any, req as any),
      ).toThrow(UnauthorizedException);
      expect(() =>
        controller.saveSessionDraft('quiz-1', {} as any, req as any),
      ).toThrow(UnauthorizedException);
      expect(() => controller.clearSession('quiz-1', req as any)).toThrow(
        UnauthorizedException,
      );
    }

    expect(quizSessionService.getSession).not.toHaveBeenCalled();
    expect(quizSessionService.startOrResumeSession).not.toHaveBeenCalled();
    expect(quizSessionService.saveDraft).not.toHaveBeenCalled();
    expect(quizSessionService.clearSession).not.toHaveBeenCalled();
  });
});

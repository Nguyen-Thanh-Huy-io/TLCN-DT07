import { Test, TestingModule } from '@nestjs/testing';
import { PublicContentController } from './public-content.controller';
import { PublicContentService } from './public-content.service';
import { PublicArticleCatalogService } from './public-article-catalog.service';
import { PublicRevisionHistoryService } from './public-revision-history.service';

describe('PublicContentController', () => {
  let controller: PublicContentController;

  const service = {
    getCategories: jest.fn(),
    getCategoryBySlug: jest.fn(),
    getArticles: jest.fn(),
    getArticleBySlug: jest.fn(),
    getTimelines: jest.fn(),
    getTimelineBySlug: jest.fn(),
    getTags: jest.fn(),
    getLibraryLessons: jest.fn(),
    getTopics: jest.fn(),
    getTopicBySlug: jest.fn(),
    submitQuizAttempt: jest.fn(),
  };

  const catalogService = {
    queryCatalog: jest.fn(),
  };

  const revisionHistory = {
    getArticleHistory: jest.fn(),
    getLessonHistory: jest.fn(),
    getArticleVersionDiff: jest.fn(),
    getLessonVersionDiff: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [PublicContentController],
      providers: [
        { provide: PublicContentService, useValue: service },
        { provide: PublicArticleCatalogService, useValue: catalogService },
        { provide: PublicRevisionHistoryService, useValue: revisionHistory },
      ],
    }).compile();

    controller = module.get<PublicContentController>(PublicContentController);
    jest.clearAllMocks();
  });

  it('delegates active public content and catalog endpoints cleanly', async () => {
    await controller.getCategories();
    await controller.getArticleCatalog({ page: 1, limit: 24 });
    await controller.getArticle('bach-dang-938');
    await controller.getArticleHistory('bach-dang-938');
    await controller.getArticleVersionDiff('bach-dang-938', 2);
    await controller.getLessonHistory('bai-1');
    await controller.getLessonVersionDiff('bai-1', 2);
    await controller.getTimelines();
    await controller.getTimeline('nha-tran');
    await controller.getTopics();
    await controller.getTags('tran', 10);
    await controller.getLessons();

    expect(service.getCategories).toHaveBeenCalledTimes(1);
    expect(catalogService.queryCatalog).toHaveBeenCalledWith({
      page: 1,
      limit: 24,
    });
    expect(service.getArticleBySlug).toHaveBeenCalledWith('bach-dang-938');
    expect(revisionHistory.getArticleHistory).toHaveBeenCalledWith(
      'bach-dang-938',
    );
    expect(revisionHistory.getArticleVersionDiff).toHaveBeenCalledWith(
      'bach-dang-938',
      2,
    );
    expect(revisionHistory.getLessonHistory).toHaveBeenCalledWith('bai-1');
    expect(revisionHistory.getLessonVersionDiff).toHaveBeenCalledWith(
      'bai-1',
      2,
    );
    expect(service.getTimelines).toHaveBeenCalledTimes(1);
    expect(service.getTimelineBySlug).toHaveBeenCalledWith('nha-tran');
    expect(service.getTopics).toHaveBeenCalledTimes(1);
    expect(service.getTags).toHaveBeenCalledWith({ q: 'tran', limit: 10 });
    expect(service.getLibraryLessons).toHaveBeenCalledTimes(1);
  });
});

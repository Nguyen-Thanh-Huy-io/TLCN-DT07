import { Test } from '@nestjs/testing';
import {
  ContentStatus,
  LearningPathType,
  QuizScope,
  QuizStatus,
  UserRole,
  UserStatus,
} from '@prisma/client';
import { PrismaService } from '../common/services/prisma.service';
import { UNKNOWN_AUTHOR } from '../common/utils/author-names';
import {
  buildStandaloneLessonWhere,
  buildStandaloneQuizWhere,
} from './author-content-loaders.util';
import { AuthorContentDirectoryService } from './author-content-directory.service';
import {
  ALL_AUTHORS_FILTER,
  AuthorContentType,
} from './dto/author-directory.dto';

const NOW = new Date('2026-12-29T10:00:00.000Z');
const PUBLISHED_AT = new Date('2026-12-20T08:00:00.000Z');

describe('AuthorContentDirectoryService', () => {
  let service: AuthorContentDirectoryService;
  const prisma = {
    authUser: { findMany: jest.fn() },
    contentRevision: { findMany: jest.fn() },
    article: { groupBy: jest.fn(), findMany: jest.fn(), count: jest.fn() },
    learningPath: { groupBy: jest.fn(), findMany: jest.fn(), count: jest.fn() },
    lesson: { groupBy: jest.fn(), findMany: jest.fn(), count: jest.fn() },
    timeline: { groupBy: jest.fn(), findMany: jest.fn(), count: jest.fn() },
    quiz: { groupBy: jest.fn(), findMany: jest.fn(), count: jest.fn() },
  };

  const superAdmin = { userId: 'sa-1', role: UserRole.SUPERADMIN };
  const admin1 = { userId: 'admin-1', role: UserRole.ADMIN };

  beforeEach(async () => {
    jest.resetAllMocks();
    prisma.contentRevision.findMany.mockResolvedValue([]);
    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthorContentDirectoryService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = moduleRef.get(AuthorContentDirectoryService);
  });

  describe('getDirectory', () => {
    it('trả mảng rỗng và không gọi groupBy khi không có nhân sự ACTIVE', async () => {
      prisma.authUser.findMany.mockResolvedValueOnce([]);

      const result = await service.getDirectory(superAdmin);

      expect(result).toEqual({
        authors: [],
        totals: {
          articles: 0,
          learningPaths: 0,
          lessons: 0,
          timelines: 0,
          quizzes: 0,
          total: 0,
        },
      });
      expect(prisma.authUser.findMany).toHaveBeenCalledWith({
        where: {
          role: { in: [UserRole.ADMIN, UserRole.MODERATOR] },
          status: UserStatus.ACTIVE,
          deletedAt: null,
        },
        select: {
          id: true,
          username: true,
          role: true,
          userProfile: {
            select: { firstName: true, lastName: true, avatarUrl: true },
          },
        },
      });
      expect(prisma.article.groupBy).not.toHaveBeenCalled();
    });

    it('SUPERADMIN chỉ đếm PUBLISHED & ARCHIVED, sắp ADMIN trước MODERATOR rồi total giảm dần rồi tên', async () => {
      prisma.authUser.findMany.mockResolvedValueOnce([
        {
          id: 'mod-b',
          username: 'modb',
          role: UserRole.MODERATOR,
          userProfile: {
            lastName: 'Bình',
            firstName: 'Trần',
            avatarUrl: null,
          },
        },
        {
          id: 'mod-a',
          username: 'moda',
          role: UserRole.MODERATOR,
          userProfile: { lastName: 'An', firstName: 'Lê', avatarUrl: null },
        },
        {
          id: 'admin-2',
          username: 'admin2',
          role: UserRole.ADMIN,
          userProfile: null,
        },
        {
          id: 'admin-1',
          username: 'admin1',
          role: UserRole.ADMIN,
          userProfile: {
            lastName: 'Nguyễn',
            firstName: 'Hùng',
            avatarUrl: '/avatars/a.png',
          },
        },
      ]);
      prisma.article.groupBy.mockResolvedValueOnce([
        { createdBy: 'admin-1', _count: { _all: 3 } },
        { createdBy: 'admin-2', _count: { _all: 1 } },
        { createdBy: 'mod-a', _count: { _all: 2 } },
        { createdBy: 'mod-b', _count: { _all: 2 } },
      ]);
      prisma.learningPath.groupBy.mockResolvedValueOnce([
        { createdBy: 'admin-1', _count: { _all: 1 } },
      ]);
      prisma.lesson.groupBy.mockResolvedValueOnce([
        { createdBy: 'mod-a', _count: { _all: 1 } },
        { createdBy: 'mod-b', _count: { _all: 1 } },
      ]);
      prisma.timeline.groupBy.mockResolvedValueOnce([
        { authorId: 'admin-2', _count: { _all: 1 } },
      ]);
      prisma.quiz.groupBy.mockResolvedValueOnce([
        { createdBy: 'admin-1', _count: { _all: 2 } },
        { createdBy: 'mod-a', _count: { _all: 1 } },
      ]);

      const result = await service.getDirectory(superAdmin);

      const expectedStatusFilter = {
        in: [ContentStatus.PUBLISHED, ContentStatus.ARCHIVED],
      };
      const expectedQuizStatusFilter = {
        in: [QuizStatus.ACTIVE, QuizStatus.ARCHIVED],
      };
      const expectedAuthorIds = {
        in: ['mod-b', 'mod-a', 'admin-2', 'admin-1'],
      };
      expect(prisma.article.groupBy).toHaveBeenCalledWith({
        by: ['createdBy'],
        where: {
          createdBy: expectedAuthorIds,
          status: expectedStatusFilter,
        },
        _count: { _all: true },
      });
      expect(prisma.learningPath.groupBy.mock.calls[0][0].where).toEqual({
        createdBy: expectedAuthorIds,
        status: expectedStatusFilter,
      });
      expect(prisma.lesson.groupBy.mock.calls[0][0].where).toEqual({
        AND: [
          {
            createdBy: expectedAuthorIds,
            status: expectedStatusFilter,
          },
          buildStandaloneLessonWhere(),
        ],
      });
      expect(prisma.timeline.groupBy.mock.calls[0][0].where).toEqual({
        authorId: expectedAuthorIds,
        status: expectedStatusFilter,
      });
      expect(prisma.quiz.groupBy).toHaveBeenCalledWith({
        by: ['createdBy'],
        where: {
          AND: [
            {
              createdBy: expectedAuthorIds,
              status: expectedQuizStatusFilter,
            },
            buildStandaloneQuizWhere(),
          ],
        },
        _count: { _all: true },
      });

      expect(result.authors.map((a) => a.id)).toEqual([
        'admin-1',
        'admin-2',
        'mod-a',
        'mod-b',
      ]);
      expect(result.authors[0]).toEqual({
        id: 'admin-1',
        username: 'admin1',
        displayName: 'Nguyễn Hùng',
        role: UserRole.ADMIN,
        avatarUrl: '/avatars/a.png',
        counts: {
          articles: 3,
          learningPaths: 1,
          lessons: 0,
          timelines: 0,
          quizzes: 2,
          total: 6,
        },
      });
      expect(result.authors[1].displayName).toBe('admin2');
      expect(result.totals).toEqual({
        articles: 8,
        learningPaths: 1,
        lessons: 2,
        timelines: 1,
        quizzes: 3,
        total: 15,
      });
    });

    it('ADMIN cũng chỉ đếm PUBLISHED & ARCHIVED (không phân biệt DRAFT riêng tư)', async () => {
      prisma.authUser.findMany.mockResolvedValueOnce([
        {
          id: 'admin-1',
          username: 'admin1',
          role: UserRole.ADMIN,
          userProfile: null,
        },
        {
          id: 'mod-1',
          username: 'mod1',
          role: UserRole.MODERATOR,
          userProfile: null,
        },
      ]);
      prisma.article.groupBy.mockResolvedValueOnce([]);
      prisma.learningPath.groupBy.mockResolvedValueOnce([]);
      prisma.lesson.groupBy.mockResolvedValueOnce([]);
      prisma.timeline.groupBy.mockResolvedValueOnce([]);
      prisma.quiz.groupBy.mockResolvedValueOnce([]);

      await service.getDirectory(admin1);

      const expectedStatusFilter = {
        in: [ContentStatus.PUBLISHED, ContentStatus.ARCHIVED],
      };
      expect(prisma.article.groupBy.mock.calls[0][0].where).toEqual({
        createdBy: { in: ['admin-1', 'mod-1'] },
        status: expectedStatusFilter,
      });
      expect(prisma.timeline.groupBy.mock.calls[0][0].where).toEqual({
        authorId: { in: ['admin-1', 'mod-1'] },
        status: expectedStatusFilter,
      });
    });
  });

  describe('getContents', () => {
    it('ARTICLE: SUPERADMIN luôn bị giới hạn PUBLISHED & ARCHIVED kèm isFeatured, topicName và author profile', async () => {
      prisma.article.findMany.mockResolvedValueOnce([
        {
          id: 'art-1',
          title: 'Nhà Trần',
          slug: 'nha-tran',
          status: ContentStatus.PUBLISHED,
          updatedAt: NOW,
          publishedAt: PUBLISHED_AT,
          createdBy: 'admin-1',
          approvedBy: null,
          isFeatured: true,
          topic: { name: 'Đại Việt thời Trần' },
        },
        {
          id: 'art-2',
          title: 'Bài viết đã lưu trữ',
          slug: 'bai-viet-da-luu-tru',
          status: ContentStatus.ARCHIVED,
          updatedAt: NOW,
          publishedAt: null,
          createdBy: 'deleted-user',
          approvedBy: null,
          isFeatured: false,
          topic: null,
        },
      ]);
      prisma.article.count.mockResolvedValueOnce(2);
      prisma.authUser.findMany.mockResolvedValueOnce([
        {
          id: 'admin-1',
          username: 'admin1',
          role: UserRole.ADMIN,
          userProfile: {
            lastName: 'Nguyễn',
            firstName: 'An',
            avatarUrl: null,
            bio: null,
          },
        },
      ]);

      const result = await service.getContents(
        {
          authorId: ALL_AUTHORS_FILTER,
          type: AuthorContentType.ARTICLE,
          search: '  Trần  ',
        },
        superAdmin,
      );

      expect(prisma.article.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            AND: [
              {
                status: {
                  in: [ContentStatus.PUBLISHED, ContentStatus.ARCHIVED],
                },
              },
              { title: { contains: 'Trần', mode: 'insensitive' } },
            ],
          },
          skip: 0,
          take: 15,
        }),
      );
      expect(result.total).toBe(2);
      expect(result.page).toBe(1);
      expect(result.limit).toBe(15);
      expect(result.totalPages).toBe(1);
      expect(result.items[0]).toEqual({
        id: 'art-1',
        type: AuthorContentType.ARTICLE,
        title: 'Nhà Trần',
        slug: 'nha-tran',
        status: ContentStatus.PUBLISHED,
        updatedAt: NOW,
        publishedAt: PUBLISHED_AT,
        authorId: 'admin-1',
        authorName: 'Nguyễn An',
        authorRole: UserRole.ADMIN,
        reviewerName: null,
        isFeatured: true,
        topicName: 'Đại Việt thời Trần',
      });
      expect(result.items[1].authorName).toBe(UNKNOWN_AUTHOR);
      expect(result.items[1].authorRole).toBeNull();
      expect(result.items[1].reviewerName).toBeNull();
    });

    it.each([
      ContentStatus.DRAFT,
      ContentStatus.PENDING_REVIEW,
      ContentStatus.REJECTED,
    ])(
      'trả rỗng và không truy vấn DB khi lọc status=%s kể cả SUPERADMIN',
      async (hiddenStatus) => {
        const result = await service.getContents(
          {
            authorId: 'mod-1',
            type: AuthorContentType.ARTICLE,
            status: hiddenStatus,
            page: 2,
            limit: 10,
          },
          superAdmin,
        );

        expect(prisma.article.findMany).not.toHaveBeenCalled();
        expect(prisma.article.count).not.toHaveBeenCalled();
        expect(result).toEqual({
          items: [],
          total: 0,
          page: 2,
          limit: 10,
          totalPages: 0,
        });
      },
    );

    it('ARTICLE: lọc status=ARCHIVED vẫn giữ ràng buộc DIRECTORY_VISIBLE_STATUSES', async () => {
      prisma.article.findMany.mockResolvedValueOnce([]);
      prisma.article.count.mockResolvedValueOnce(0);

      const result = await service.getContents(
        {
          authorId: 'mod-1',
          type: AuthorContentType.ARTICLE,
          status: ContentStatus.ARCHIVED,
        },
        admin1,
      );

      expect(prisma.article.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            AND: [
              {
                status: {
                  in: [ContentStatus.PUBLISHED, ContentStatus.ARCHIVED],
                },
              },
              { createdBy: 'mod-1' },
              { status: ContentStatus.ARCHIVED },
            ],
          },
          skip: 0,
          take: 15,
        }),
      );
      expect(result).toEqual({
        items: [],
        total: 0,
        page: 1,
        limit: 15,
        totalPages: 0,
      });
    });

    it('phân trang phía server tính đúng skip, take và totalPages', async () => {
      prisma.article.findMany.mockResolvedValueOnce([]);
      prisma.article.count.mockResolvedValueOnce(31);

      const result = await service.getContents(
        {
          authorId: 'admin-1',
          type: AuthorContentType.ARTICLE,
          page: 2,
          limit: 15,
        },
        superAdmin,
      );

      expect(prisma.article.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 15,
          take: 15,
        }),
      );
      expect(prisma.article.count).toHaveBeenCalledWith({
        where: {
          AND: [
            {
              status: {
                in: [ContentStatus.PUBLISHED, ContentStatus.ARCHIVED],
              },
            },
            { createdBy: 'admin-1' },
          ],
        },
      });
      expect(result).toEqual({
        items: [],
        total: 31,
        page: 2,
        limit: 15,
        totalPages: 3,
      });
    });

    it('LEARNING_PATH: trả isSequential, prerequisitePath, trackCreatedBy, chapters/lessons/quizzes + stageExamQuiz chỉ gồm PUBLISHED/ARCHIVED và lessonCount/quizCount khớp', async () => {
      prisma.learningPath.findMany.mockResolvedValueOnce([
        {
          id: 'lp-1',
          title: 'Lộ trình Bắc thuộc',
          slug: 'lo-trinh-bac-thuoc',
          status: ContentStatus.PUBLISHED,
          updatedAt: NOW,
          createdBy: 'mod-1',
          pathType: LearningPathType.CHRONOLOGICAL,
          displayOrder: 2,
          isSequential: true,
          prerequisitePathId: 'lp-0',
          prerequisitePath: {
            title: 'Lộ trình Văn Lang - Âu Lạc',
            status: ContentStatus.PUBLISHED,
          },
          successorPaths: [
            {
              id: 'lp-2',
              title: 'Lộ trình Tự chủ',
              status: ContentStatus.PUBLISHED,
            },
            {
              id: 'lp-3',
              title: 'Lộ trình Lưu trữ',
              status: ContentStatus.ARCHIVED,
            },
            {
              id: 'lp-draft-dep',
              title: 'Lộ trình Nháp không được lộ',
              status: ContentStatus.DRAFT,
            },
          ],
          stageExamPassScore: 80,
          stageExamQuiz: {
            id: 'qz-stage',
            title: 'Đề thi cuối chặng Bắc thuộc',
            scope: QuizScope.CURRICULUM,
            status: QuizStatus.ACTIVE,
            _count: { quizQuestions: 15 },
          },
          track: {
            id: 'track-1',
            title: 'Lịch sử Việt Nam',
            status: ContentStatus.PUBLISHED,
            createdBy: 'admin-1',
          },
          chapters: [
            {
              id: 'ch-1',
              title: 'Chương 1',
              displayOrder: 1,
              chapterLessons: [
                {
                  lesson: {
                    id: 'l-1',
                    title: 'Khởi nghĩa Hai Bà Trưng',
                    slug: 'hai-ba-trung',
                    status: ContentStatus.PUBLISHED,
                  },
                },
                {
                  lesson: {
                    id: 'l-draft',
                    title: 'Bài nháp không được lộ',
                    slug: 'bai-nhap',
                    status: ContentStatus.DRAFT,
                  },
                },
              ],
              chapterQuizzes: [
                {
                  displayOrder: 0,
                  passScore: 70,
                  isRequired: true,
                  quiz: {
                    id: 'qz-ch1',
                    title: 'Kiểm tra chương 1',
                    scope: QuizScope.CURRICULUM,
                    status: QuizStatus.ACTIVE,
                    _count: { quizQuestions: 8 },
                  },
                },
                {
                  displayOrder: 1,
                  passScore: null,
                  isRequired: false,
                  quiz: {
                    id: 'qz-draft',
                    title: 'Đề nháp không được lộ',
                    scope: QuizScope.CURRICULUM,
                    status: QuizStatus.DRAFT,
                    _count: { quizQuestions: 3 },
                  },
                },
              ],
            },
            {
              id: 'ch-2',
              title: 'Chương 2',
              displayOrder: 2,
              chapterLessons: [
                {
                  lesson: {
                    id: 'l-2',
                    title: 'Khởi nghĩa Bà Triệu',
                    slug: 'ba-trieu',
                    status: ContentStatus.ARCHIVED,
                  },
                },
                {
                  lesson: {
                    id: 'l-pending',
                    title: 'Bài chờ duyệt',
                    slug: 'bai-cho-duyet',
                    status: ContentStatus.PENDING_REVIEW,
                  },
                },
              ],
              chapterQuizzes: [
                {
                  displayOrder: 0,
                  passScore: 60,
                  isRequired: false,
                  quiz: {
                    id: 'qz-ch2',
                    title: null,
                    scope: QuizScope.PRACTICE,
                    status: QuizStatus.ARCHIVED,
                    _count: { quizQuestions: 5 },
                  },
                },
              ],
            },
          ],
        },
      ]);
      prisma.learningPath.count.mockResolvedValueOnce(1);
      prisma.authUser.findMany.mockResolvedValueOnce([
        {
          id: 'mod-1',
          username: 'mod1',
          role: UserRole.MODERATOR,
          userProfile: null,
        },
      ]);

      const result = await service.getContents(
        { type: AuthorContentType.LEARNING_PATH },
        superAdmin,
      );

      expect(prisma.learningPath.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            AND: [
              {
                status: {
                  in: [ContentStatus.PUBLISHED, ContentStatus.ARCHIVED],
                },
              },
            ],
          },
          orderBy: [{ displayOrder: 'asc' }, { updatedAt: 'desc' }],
          select: expect.objectContaining({
            isSequential: true,
            prerequisitePathId: true,
            prerequisitePath: { select: { title: true, status: true } },
            successorPaths: {
              where: {
                status: {
                  in: [ContentStatus.PUBLISHED, ContentStatus.ARCHIVED],
                },
              },
              orderBy: [{ displayOrder: 'asc' }, { updatedAt: 'desc' }],
              select: { id: true, title: true, status: true },
            },
            stageExamPassScore: true,
            stageExamQuiz: {
              select: {
                id: true,
                title: true,
                scope: true,
                status: true,
                _count: { select: { quizQuestions: true } },
              },
            },
            track: {
              select: { id: true, title: true, status: true, createdBy: true },
            },
            chapters: {
              orderBy: { displayOrder: 'asc' },
              select: {
                id: true,
                title: true,
                displayOrder: true,
                chapterLessons: {
                  where: {
                    lesson: {
                      status: {
                        in: [ContentStatus.PUBLISHED, ContentStatus.ARCHIVED],
                      },
                    },
                  },
                  orderBy: { displayOrder: 'asc' },
                  select: {
                    lesson: {
                      select: {
                        id: true,
                        title: true,
                        slug: true,
                        status: true,
                      },
                    },
                  },
                },
                chapterQuizzes: {
                  where: {
                    quiz: {
                      status: { in: [QuizStatus.ACTIVE, QuizStatus.ARCHIVED] },
                    },
                  },
                  orderBy: { displayOrder: 'asc' },
                  select: {
                    displayOrder: true,
                    passScore: true,
                    isRequired: true,
                    quiz: {
                      select: {
                        id: true,
                        title: true,
                        scope: true,
                        status: true,
                        _count: { select: { quizQuestions: true } },
                      },
                    },
                  },
                },
              },
            },
          }),
        }),
      );
      expect(result.items[0]).toEqual({
        id: 'lp-1',
        type: AuthorContentType.LEARNING_PATH,
        title: 'Lộ trình Bắc thuộc',
        slug: 'lo-trinh-bac-thuoc',
        status: ContentStatus.PUBLISHED,
        updatedAt: NOW,
        publishedAt: null,
        authorId: 'mod-1',
        authorName: 'mod1',
        authorRole: UserRole.MODERATOR,
        reviewerName: null,
        pathType: LearningPathType.CHRONOLOGICAL,
        displayOrder: 2,
        isSequential: true,
        prerequisitePathId: 'lp-0',
        prerequisitePathTitle: 'Lộ trình Văn Lang - Âu Lạc',
        prerequisitePathStatus: ContentStatus.PUBLISHED,
        dependentPaths: [
          {
            id: 'lp-2',
            title: 'Lộ trình Tự chủ',
            status: ContentStatus.PUBLISHED,
          },
          {
            id: 'lp-3',
            title: 'Lộ trình Lưu trữ',
            status: ContentStatus.ARCHIVED,
          },
        ],
        trackId: 'track-1',
        trackTitle: 'Lịch sử Việt Nam',
        trackStatus: ContentStatus.PUBLISHED,
        trackCreatedBy: 'admin-1',
        chapters: [
          {
            id: 'ch-1',
            title: 'Chương 1',
            displayOrder: 1,
            lessons: [
              {
                id: 'l-1',
                title: 'Khởi nghĩa Hai Bà Trưng',
                slug: 'hai-ba-trung',
                status: ContentStatus.PUBLISHED,
              },
            ],
            quizzes: [
              {
                id: 'qz-ch1',
                title: 'Kiểm tra chương 1',
                status: ContentStatus.PUBLISHED,
                quizScope: QuizScope.CURRICULUM,
                questionCount: 8,
                displayOrder: 0,
                passScore: 70,
                isRequired: true,
              },
            ],
          },
          {
            id: 'ch-2',
            title: 'Chương 2',
            displayOrder: 2,
            lessons: [
              {
                id: 'l-2',
                title: 'Khởi nghĩa Bà Triệu',
                slug: 'ba-trieu',
                status: ContentStatus.ARCHIVED,
              },
            ],
            quizzes: [
              {
                id: 'qz-ch2',
                title: 'Đề kiểm tra trắc nghiệm',
                status: ContentStatus.ARCHIVED,
                quizScope: QuizScope.PRACTICE,
                questionCount: 5,
                displayOrder: 0,
                passScore: 60,
                isRequired: false,
              },
            ],
          },
        ],
        lessonCount: 2,
        stageExamQuiz: {
          id: 'qz-stage',
          title: 'Đề thi cuối chặng Bắc thuộc',
          status: ContentStatus.PUBLISHED,
          quizScope: QuizScope.CURRICULUM,
          questionCount: 15,
          passScore: 80,
        },
        quizCount: 3,
      });
    });

    it('LESSON: trả publishedAt, topicName và lọc theo createdBy + PUBLISHED/ARCHIVED', async () => {
      prisma.lesson.findMany.mockResolvedValueOnce([
        {
          id: 'les-1',
          title: 'Chiến thắng Bạch Đằng',
          slug: 'bach-dang',
          status: ContentStatus.PUBLISHED,
          updatedAt: NOW,
          publishedAt: PUBLISHED_AT,
          createdBy: 'mod-1',
          topic: { name: 'Chống ngoại xâm' },
        },
      ]);
      prisma.lesson.count.mockResolvedValueOnce(1);
      prisma.authUser.findMany.mockResolvedValueOnce([]);

      const result = await service.getContents(
        { authorId: 'mod-1', type: AuthorContentType.LESSON },
        admin1,
      );

      expect(prisma.lesson.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            AND: [
              {
                AND: [
                  {
                    status: {
                      in: [ContentStatus.PUBLISHED, ContentStatus.ARCHIVED],
                    },
                  },
                  { createdBy: 'mod-1' },
                ],
              },
              buildStandaloneLessonWhere(),
            ],
          },
        }),
      );
      expect(result.items[0]).toMatchObject({
        id: 'les-1',
        type: AuthorContentType.LESSON,
        publishedAt: PUBLISHED_AT,
        topicName: 'Chống ngoại xâm',
      });
    });

    it('TIMELINE: dùng trường authorId, lọc PUBLISHED/ARCHIVED và trả nodeCount, publishedAt=null', async () => {
      prisma.timeline.findMany.mockResolvedValueOnce([
        {
          id: 'tl-1',
          title: 'Dòng thời gian Nhà Lý',
          slug: 'nha-ly',
          status: ContentStatus.PUBLISHED,
          updatedAt: NOW,
          authorId: 'admin-1',
          topic: { name: 'Thời Lý' },
          _count: { nodes: 12 },
        },
      ]);
      prisma.timeline.count.mockResolvedValueOnce(1);
      prisma.authUser.findMany.mockResolvedValueOnce([]);

      const result = await service.getContents(
        { authorId: 'admin-1', type: AuthorContentType.TIMELINE },
        admin1,
      );

      expect(prisma.timeline.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            AND: [
              {
                status: {
                  in: [ContentStatus.PUBLISHED, ContentStatus.ARCHIVED],
                },
              },
              { authorId: 'admin-1' },
            ],
          },
        }),
      );
      expect(result.items[0]).toMatchObject({
        id: 'tl-1',
        type: AuthorContentType.TIMELINE,
        publishedAt: null,
        topicName: 'Thời Lý',
        nodeCount: 12,
        reviewerName: null,
      });
    });

    it('QUIZ: ánh xạ PUBLISHED->ACTIVE, ARCHIVED->ARCHIVED, không lộ DRAFT và trả quizScope/questionCount/attemptCount', async () => {
      prisma.quiz.findMany.mockResolvedValueOnce([
        {
          id: 'qz-1',
          title: 'Đề kiểm tra Nhà Trần',
          scope: QuizScope.PRACTICE,
          status: QuizStatus.ACTIVE,
          updatedAt: NOW,
          createdBy: 'mod-1',
          topics: [{ name: 'Nhà Trần' }, { name: 'Chống Nguyên Mông' }],
          _count: { quizQuestions: 10, attempts: 25 },
        },
        {
          id: 'qz-2',
          title: null,
          scope: QuizScope.CURRICULUM,
          status: QuizStatus.ARCHIVED,
          updatedAt: NOW,
          createdBy: 'admin-1',
          topics: [],
          _count: { quizQuestions: 5, attempts: 0 },
        },
      ]);
      prisma.quiz.count.mockResolvedValueOnce(2);
      prisma.authUser.findMany.mockResolvedValueOnce([]);

      const result = await service.getContents(
        {
          authorId: 'mod-1',
          type: AuthorContentType.QUIZ,
          status: ContentStatus.PUBLISHED,
          search: '  Trần  ',
        },
        admin1,
      );

      expect(prisma.quiz.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            AND: [
              { status: { in: [QuizStatus.ACTIVE, QuizStatus.ARCHIVED] } },
              buildStandaloneQuizWhere(),
              { createdBy: 'mod-1' },
              { status: QuizStatus.ACTIVE },
              { title: { contains: 'Trần', mode: 'insensitive' } },
            ],
          },
          skip: 0,
          take: 15,
        }),
      );
      expect(result.items[0]).toMatchObject({
        id: 'qz-1',
        type: AuthorContentType.QUIZ,
        title: 'Đề kiểm tra Nhà Trần',
        slug: '',
        status: ContentStatus.PUBLISHED,
        publishedAt: null,
        authorId: 'mod-1',
        topicName: 'Nhà Trần, Chống Nguyên Mông',
        quizScope: QuizScope.PRACTICE,
        questionCount: 10,
        attemptCount: 25,
      });
      expect(result.items[1]).toMatchObject({
        id: 'qz-2',
        type: AuthorContentType.QUIZ,
        title: 'Đề kiểm tra trắc nghiệm',
        slug: '',
        status: ContentStatus.ARCHIVED,
        topicName: null,
        quizScope: QuizScope.CURRICULUM,
        questionCount: 5,
        attemptCount: 0,
      });

      prisma.quiz.findMany.mockResolvedValueOnce([]);
      prisma.quiz.count.mockResolvedValueOnce(0);
      await service.getContents(
        { type: AuthorContentType.QUIZ, status: ContentStatus.ARCHIVED },
        admin1,
      );
      expect(prisma.quiz.findMany).toHaveBeenLastCalledWith(
        expect.objectContaining({
          where: {
            AND: [
              { status: { in: [QuizStatus.ACTIVE, QuizStatus.ARCHIVED] } },
              buildStandaloneQuizWhere(),
              { status: QuizStatus.ARCHIVED },
            ],
          },
        }),
      );
    });

    it('ALL (mặc định khi bỏ trống type): gộp 5 loại, sắp updatedAt giảm dần, phân trang đúng và cộng tổng chính xác', async () => {
      const t1 = new Date('2026-12-29T12:00:00.000Z');
      const t2 = new Date('2026-12-29T11:00:00.000Z');
      const t3 = new Date('2026-12-29T10:00:00.000Z');
      const t4 = new Date('2026-12-29T09:00:00.000Z');

      prisma.article.findMany.mockResolvedValueOnce([
        {
          id: 'art-1',
          title: 'Bài viết mới nhất',
          slug: 'bai-viet-moi-nhat',
          status: ContentStatus.PUBLISHED,
          updatedAt: t1,
          publishedAt: PUBLISHED_AT,
          createdBy: 'author-1',
          approvedBy: 'reviewer-1',
          isFeatured: false,
          topic: null,
        },
      ]);
      prisma.article.count.mockResolvedValueOnce(5);

      prisma.learningPath.findMany.mockResolvedValueOnce([
        {
          id: 'lp-1',
          title: 'Lộ trình',
          slug: 'lo-trinh',
          status: ContentStatus.PUBLISHED,
          updatedAt: t3,
          createdBy: 'author-1',
          pathType: LearningPathType.CHRONOLOGICAL,
          displayOrder: 1,
          isSequential: false,
          prerequisitePathId: null,
          prerequisitePath: null,
          track: null,
          chapters: [],
        },
      ]);
      prisma.learningPath.count.mockResolvedValueOnce(2);

      prisma.lesson.findMany.mockResolvedValueOnce([
        {
          id: 'les-1',
          title: 'Bài học',
          slug: 'bai-hoc',
          status: ContentStatus.PUBLISHED,
          updatedAt: t2,
          publishedAt: PUBLISHED_AT,
          createdBy: 'author-1',
          approvedBy: 'reviewer-1',
          topic: null,
        },
      ]);
      prisma.lesson.count.mockResolvedValueOnce(3);

      prisma.timeline.findMany.mockResolvedValueOnce([
        {
          id: 'tl-1',
          title: 'Dòng thời gian',
          slug: 'dong-thoi-gian',
          status: ContentStatus.ARCHIVED,
          updatedAt: t4,
          authorId: 'author-1',
          topic: null,
          _count: { nodes: 4 },
        },
      ]);
      prisma.timeline.count.mockResolvedValueOnce(1);

      prisma.quiz.findMany.mockResolvedValueOnce([
        {
          id: 'qz-1',
          title: 'Đề kiểm tra',
          scope: QuizScope.PRACTICE,
          status: QuizStatus.ACTIVE,
          updatedAt: new Date('2026-12-29T08:00:00.000Z'),
          createdBy: 'author-1',
          topics: [],
          _count: { quizQuestions: 8, attempts: 3 },
        },
      ]);
      prisma.quiz.count.mockResolvedValueOnce(4);

      prisma.contentRevision.findMany.mockResolvedValueOnce([
        { contentId: 'lp-1', reviewerId: 'reviewer-2' },
        { contentId: 'tl-1', reviewerId: 'reviewer-deleted' },
      ]);

      prisma.authUser.findMany.mockResolvedValueOnce([
        {
          id: 'author-1',
          username: 'tacgia',
          role: UserRole.MODERATOR,
          userProfile: {
            lastName: 'Lê',
            firstName: 'Tác giả',
            avatarUrl: null,
            bio: null,
          },
        },
        {
          id: 'reviewer-1',
          username: 'duyet1',
          role: UserRole.ADMIN,
          userProfile: {
            lastName: 'Trần',
            firstName: 'Duyệt',
            avatarUrl: null,
            bio: null,
          },
        },
        {
          id: 'reviewer-2',
          username: 'duyet2',
          role: UserRole.ADMIN,
          userProfile: null,
        },
      ]);

      const result = await service.getContents(
        { page: 2, limit: 2 },
        superAdmin,
      );

      for (const mockFn of [
        prisma.article.findMany,
        prisma.learningPath.findMany,
        prisma.lesson.findMany,
        prisma.timeline.findMany,
        prisma.quiz.findMany,
      ]) {
        expect(mockFn).toHaveBeenCalledWith(
          expect.objectContaining({ skip: 0, take: 4 }),
        );
      }
      expect(result.total).toBe(15);
      expect(result.page).toBe(2);
      expect(result.limit).toBe(2);
      expect(result.totalPages).toBe(8);
      expect(result.items.map((item) => item.id)).toEqual(['lp-1', 'tl-1']);
      expect(result.items[0].reviewerName).toBe('duyet2');
      expect(result.items[1].reviewerName).toBeNull();
      expect(prisma.authUser.findMany).toHaveBeenCalledTimes(1);
    });

    it('giải quyết reviewerName ưu tiên approvedBy, rơi về contentRevision.reviewerId mới nhất và không lộ approvedBy', async () => {
      prisma.article.findMany.mockResolvedValueOnce([
        {
          id: 'art-approved',
          title: 'Có approvedBy',
          slug: 'co-approved',
          status: ContentStatus.PUBLISHED,
          updatedAt: NOW,
          publishedAt: PUBLISHED_AT,
          createdBy: 'author-1',
          approvedBy: 'reviewer-direct',
          isFeatured: false,
          topic: null,
        },
        {
          id: 'art-legacy',
          title: 'Bài cũ qua revision',
          slug: 'bai-cu',
          status: ContentStatus.PUBLISHED,
          updatedAt: NOW,
          publishedAt: PUBLISHED_AT,
          createdBy: 'author-1',
          approvedBy: null,
          isFeatured: false,
          topic: null,
        },
      ]);
      prisma.article.count.mockResolvedValueOnce(2);
      prisma.contentRevision.findMany.mockResolvedValueOnce([
        { contentId: 'art-legacy', reviewerId: 'reviewer-rev-latest' },
        { contentId: 'art-legacy', reviewerId: 'reviewer-rev-older' },
      ]);
      prisma.authUser.findMany.mockResolvedValueOnce([
        {
          id: 'author-1',
          username: 'author1',
          role: UserRole.MODERATOR,
          userProfile: null,
        },
        {
          id: 'reviewer-direct',
          username: 'rev_direct',
          role: UserRole.ADMIN,
          userProfile: {
            lastName: 'Nguyễn',
            firstName: 'Trực Tiếp',
            avatarUrl: null,
            bio: null,
          },
        },
        {
          id: 'reviewer-rev-latest',
          username: 'rev_latest',
          role: UserRole.ADMIN,
          userProfile: {
            lastName: 'Phạm',
            firstName: 'Mới Nhất',
            avatarUrl: null,
            bio: null,
          },
        },
      ]);

      const result = await service.getContents(
        { type: AuthorContentType.ARTICLE },
        superAdmin,
      );

      expect(prisma.contentRevision.findMany).toHaveBeenCalledWith({
        where: {
          contentId: { in: ['art-legacy'] },
          reviewerId: { not: null },
        },
        orderBy: { reviewedAt: 'desc' },
        select: { contentId: true, reviewerId: true },
      });
      expect(prisma.authUser.findMany).toHaveBeenCalledTimes(1);
      expect(result.items[0].reviewerName).toBe('Nguyễn Trực Tiếp');
      expect(result.items[1].reviewerName).toBe('Phạm Mới Nhất');
      expect(result.items[0]).not.toHaveProperty('approvedBy');
      expect(result.items[1]).not.toHaveProperty('approvedBy');
    });

    it('standalone where chỉ loại bỏ mục gắn lộ trình PUBLISHED/ARCHIVED (giữ mục chỉ gắn lộ trình DRAFT)', () => {
      expect(buildStandaloneLessonWhere()).toEqual({
        NOT: {
          chapterLessons: {
            some: {
              chapter: {
                learningPath: {
                  status: {
                    in: [ContentStatus.PUBLISHED, ContentStatus.ARCHIVED],
                  },
                },
              },
            },
          },
        },
      });
      expect(buildStandaloneQuizWhere()).toEqual({
        NOT: {
          OR: [
            {
              chapterQuizzes: {
                some: {
                  chapter: {
                    learningPath: {
                      status: {
                        in: [ContentStatus.PUBLISHED, ContentStatus.ARCHIVED],
                      },
                    },
                  },
                },
              },
            },
            {
              stageExamPaths: {
                some: {
                  status: {
                    in: [ContentStatus.PUBLISHED, ContentStatus.ARCHIVED],
                  },
                },
              },
            },
          ],
        },
      });
    });
  });
});

import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ContentActor } from '../../common/access/content-ownership.policy';
import { PrismaService } from '../../common/services/prisma.service';
import { SlugService } from '../../common/services/slug.service';
import {
  ChapterQuizItemInputDto,
  ReorderChapterLessonsDto,
} from '../dto/chapter-lesson-action.dto';
import { CreateChapterDto, UpdateChapterDto } from '../dto/create-chapter.dto';
import {
  CHAPTER_QUIZZES_INCLUDE,
  assertCanManageOwnedRecord,
  findChapterWithOwner,
} from './learning-path-query.helper';

export async function setChapterQuizzesRecord(
  prisma: PrismaService,
  chapterId: string,
  items: ChapterQuizItemInputDto[],
  actor?: ContentActor,
) {
  await findChapterWithOwner(prisma, chapterId, actor);

  const deduped: ChapterQuizItemInputDto[] = [];
  const seenQuizIds = new Set<string>();
  for (const item of items ?? []) {
    const qid = item.quizId?.trim();
    if (!qid || seenQuizIds.has(qid)) continue;
    seenQuizIds.add(qid);
    deduped.push({
      quizId: qid,
      passScore: item.passScore ?? null,
      isRequired: item.isRequired ?? true,
    });
  }

  if (deduped.length > 0 && prisma.quiz) {
    const existingQuizzes = await prisma.quiz.findMany({
      where: { id: { in: deduped.map((i) => i.quizId) } },
      select: { id: true },
    });
    const existingSet = new Set(existingQuizzes.map((q) => q.id));
    const missingId = deduped.find((i) => !existingSet.has(i.quizId))?.quizId;
    if (missingId) {
      throw new NotFoundException(
        `Đề kiểm tra ID "${missingId}" không tồn tại`,
      );
    }
  }

  const updatedItems = await prisma.$transaction(async (tx) => {
    await tx.chapterQuiz.deleteMany({ where: { chapterId } });
    const createdList: Prisma.ChapterQuizGetPayload<{
      include: typeof CHAPTER_QUIZZES_INCLUDE.include;
    }>[] = [];
    for (let idx = 0; idx < deduped.length; idx++) {
      const entry = deduped[idx];
      const row = await tx.chapterQuiz.create({
        data: {
          chapterId,
          quizId: entry.quizId,
          displayOrder: idx + 1,
          passScore: entry.passScore ?? null,
          isRequired: entry.isRequired ?? true,
        },
        include: CHAPTER_QUIZZES_INCLUDE.include,
      });
      createdList.push(row);
    }
    return createdList;
  });

  return {
    success: true,
    count: updatedItems.length,
    items: updatedItems,
  };
}

export async function createChapterRecord(
  prisma: PrismaService,
  slugService: SlugService,
  dto: CreateChapterDto,
  actor?: ContentActor,
) {
  const path = await prisma.learningPath.findUnique({
    where: { id: dto.learningPathId },
  });
  if (!path) {
    throw new NotFoundException(
      `Lộ trình học ID "${dto.learningPathId}" không tồn tại`,
    );
  }
  assertCanManageOwnedRecord(path.createdBy, actor, 'lộ trình học');

  const slug = await slugService.generateUnique(
    dto.title,
    async (candidate) =>
      (await prisma.chapter.count({
        where: { learningPathId: dto.learningPathId, slug: candidate },
      })) > 0,
  );

  // Tự động gán displayOrder kế tiếp nếu không truyền
  let order = dto.displayOrder;
  if (order === undefined || order === null) {
    const maxChapter = await prisma.chapter.findFirst({
      where: { learningPathId: dto.learningPathId },
      orderBy: { displayOrder: 'desc' },
    });
    order = (maxChapter?.displayOrder ?? 0) + 1;
  }

  const created = await prisma.chapter.create({
    data: {
      learningPathId: dto.learningPathId,
      title: dto.title.trim(),
      slug,
      description: dto.description?.trim(),
      displayOrder: order,
      status: dto.status,
    },
    include: {
      chapterLessons: true,
      chapterQuizzes: CHAPTER_QUIZZES_INCLUDE,
    },
  });

  if (dto.quizItems && dto.quizItems.length > 0) {
    const synced = await setChapterQuizzesRecord(
      prisma,
      created.id,
      dto.quizItems,
    );
    return { ...created, chapterQuizzes: synced.items };
  }

  return created;
}

export async function updateChapterRecord(
  prisma: PrismaService,
  id: string,
  dto: UpdateChapterDto,
  actor?: ContentActor,
) {
  await findChapterWithOwner(prisma, id, actor);

  return prisma.chapter.update({
    where: { id },
    data: {
      title: dto.title ? dto.title.trim() : undefined,
      description:
        dto.description !== undefined ? dto.description?.trim() : undefined,
      displayOrder: dto.displayOrder,
      status: dto.status,
    },
    include: {
      chapterLessons: true,
      chapterQuizzes: CHAPTER_QUIZZES_INCLUDE,
    },
  });
}

export async function deleteChapterRecord(
  prisma: PrismaService,
  id: string,
  actor?: ContentActor,
) {
  await findChapterWithOwner(prisma, id, actor);
  await prisma.chapter.delete({ where: { id } });
  return { success: true, message: `Đã xóa chương học ID "${id}"` };
}

export async function addLessonsToChapterRecord(
  prisma: PrismaService,
  chapterId: string,
  lessonIds: string[],
  actor?: ContentActor,
) {
  await findChapterWithOwner(prisma, chapterId, actor);

  if (!lessonIds || lessonIds.length === 0) {
    throw new BadRequestException('Danh sách lessonIds không được để trống');
  }

  const maxItem = await prisma.chapterLesson.findFirst({
    where: { chapterId },
    orderBy: { displayOrder: 'desc' },
  });
  const startOrder = maxItem?.displayOrder ?? 0;

  const createdRecords = await prisma.$transaction(
    lessonIds.map((lessonId, idx) =>
      prisma.chapterLesson.upsert({
        where: {
          chapterId_lessonId: { chapterId, lessonId },
        },
        create: {
          chapterId,
          lessonId,
          displayOrder: startOrder + idx + 1,
        },
        update: {},
        include: {
          lesson: {
            select: { id: true, title: true, slug: true, status: true },
          },
        },
      }),
    ),
  );

  return {
    success: true,
    count: createdRecords.length,
    items: createdRecords,
  };
}

export async function removeLessonFromChapterRecord(
  prisma: PrismaService,
  chapterId: string,
  lessonId: string,
  actor?: ContentActor,
) {
  await findChapterWithOwner(prisma, chapterId, actor);

  const existing = await prisma.chapterLesson.findUnique({
    where: {
      chapterId_lessonId: { chapterId, lessonId },
    },
  });

  if (!existing) {
    throw new NotFoundException('Bài học không nằm trong chương này');
  }

  await prisma.chapterLesson.delete({
    where: {
      chapterId_lessonId: { chapterId, lessonId },
    },
  });

  return {
    success: true,
    message:
      'Đã gỡ bài học khỏi chương (bài học vẫn được bảo toàn trong Thư viện Lesson)',
  };
}

export async function reorderChapterLessonsRecord(
  prisma: PrismaService,
  chapterId: string,
  dto: ReorderChapterLessonsDto,
  actor?: ContentActor,
) {
  await findChapterWithOwner(prisma, chapterId, actor);

  await prisma.$transaction(
    dto.items.map((item) =>
      prisma.chapterLesson.updateMany({
        where: {
          chapterId,
          lessonId: item.lessonId,
        },
        data: {
          displayOrder: item.displayOrder,
        },
      }),
    ),
  );

  return {
    success: true,
    message: 'Đã cập nhật thứ tự bài học trong chương thành công',
  };
}

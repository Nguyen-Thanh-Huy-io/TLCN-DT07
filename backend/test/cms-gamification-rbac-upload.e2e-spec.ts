import { INestApplication } from '@nestjs/common';
import { AchievementMetricType, ContentStatus, UserRole } from '@prisma/client';
import request from 'supertest';
import { PrismaService } from '../src/common/services/prisma.service';
import {
  E2E_MARK,
  E2eUser,
  createE2eApp,
  createE2eUser,
  createPublishedArticle,
  removeE2eUsers,
} from './e2e-app';

describe('CMS Gamification, ContentRevision, Users RBAC 4-Tier, Category/Timeline & Upload E2E', () => {
  let app: INestApplication;
  let learner: E2eUser;
  let moderator: E2eUser;
  let admin: E2eUser;
  let superadmin: E2eUser;

  const createdAchievementIds: string[] = [];
  const createdCategoryIds: string[] = [];
  const createdArticleIds: string[] = [];
  const createdTimelineIds: string[] = [];
  const createdTopicIds: string[] = [];

  jest.setTimeout(60000);

  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createE2eApp();
    learner = await createE2eUser(app, UserRole.USER);
    moderator = await createE2eUser(app, UserRole.MODERATOR);
    admin = await createE2eUser(app, UserRole.ADMIN);
    superadmin = await createE2eUser(app, UserRole.SUPERADMIN);
  });

  afterAll(async () => {
    const prisma = app.get(PrismaService);
    for (const id of createdAchievementIds) {
      await http()
        .delete(`/gamification/admin/achievements/${id}`)
        .set('Authorization', admin.auth);
    }
    for (const id of createdTimelineIds) {
      await http().delete(`/timelines/${id}`).set('Authorization', admin.auth);
    }
    for (const id of createdArticleIds) {
      await prisma.contentRevision.deleteMany({
        where: { contentId: id },
      });
      await http().delete(`/articles/${id}`).set('Authorization', admin.auth);
    }
    for (const id of createdCategoryIds.reverse()) {
      await http().delete(`/categories/${id}`).set('Authorization', admin.auth);
    }
    for (const id of createdTopicIds) {
      await http().delete(`/topics/${id}`).set('Authorization', admin.auth);
    }
    await removeE2eUsers(app);
    await app.close();
  });

  describe('1. Gamification Admin DB/CMS', () => {
    it('chặn 401 với khách và 403 với USER trên /gamification/admin/*', async () => {
      await http().get('/gamification/admin/overview').expect(401);
      await http()
        .get('/gamification/admin/overview')
        .set('Authorization', learner.auth)
        .expect(403);
    });

    it('ADMIN xem tổng quan và tạo/cập nhật/xóa thành tựu trên DB thật', async () => {
      const overview = await http()
        .get('/gamification/admin/overview')
        .set('Authorization', admin.auth)
        .expect(200);
      expect(overview.body.data).toBeDefined();

      const code = `E2E_ACH_${Date.now()}`;
      const created = await http()
        .post('/gamification/admin/achievements')
        .set('Authorization', admin.auth)
        .send({
          code,
          title: 'Thành tựu E2E DB thật',
          description: 'Kiểm chứng CRUD thành tựu Gamification.',
          metricType: AchievementMetricType.READ_ARTICLES,
          threshold: 3,
          xpReward: 40,
          iconKey: 'Award',
        })
        .expect(201);

      const id = created.body.data.id as string;
      createdAchievementIds.push(id);

      const updated = await http()
        .patch(`/gamification/admin/achievements/${id}`)
        .set('Authorization', admin.auth)
        .send({ xpReward: 55 })
        .expect(200);
      expect(updated.body.data.xpReward).toBe(55);
    });
  });

  describe('2. ContentRevision (/content-revisions)', () => {
    it('tạo PROPOSAL trên bài PUBLISHED, chặn tự duyệt 403, người duyệt khác chấp thuận trong $transaction', async () => {
      const article = await createPublishedArticle(
        app,
        moderator,
        admin,
        `${E2E_MARK}Revision Article ${Date.now()}`,
      );
      createdArticleIds.push(article.id);

      const proposedSummary = `Tóm tắt mới từ PROPOSAL ${Date.now()}`;
      const patchRes = await http()
        .patch(`/articles/${article.id}`)
        .set('Authorization', moderator.auth)
        .send({ summary: proposedSummary })
        .expect(200);

      const revisionId = (patchRes.body.data?.revision?.id ??
        patchRes.body.data?.revisionId ??
        patchRes.body.data?.id) as string | undefined;
      expect(revisionId).toBeTruthy();

      // Tự duyệt bị chặn 403
      await http()
        .post(`/content-revisions/${revisionId}/approve`)
        .set('Authorization', moderator.auth)
        .send({})
        .expect(403);

      // ADMIN xem chi tiết diff và phê duyệt
      const revDetail = await http()
        .get(`/content-revisions/${revisionId}`)
        .set('Authorization', admin.auth)
        .expect(200);
      expect(revDetail.body.data?.revision?.id).toBe(revisionId);

      await http()
        .post(`/content-revisions/${revisionId}/approve`)
        .set('Authorization', admin.auth)
        .send({ note: 'Chấp thuận bản sửa E2E' })
        .expect(201);

      const publicAfter = await http()
        .get(`/public/articles/${article.slug}`)
        .expect(200);
      expect(publicAfter.body.data?.summary).toBe(proposedSummary);
    });
  });

  describe('3. Quản lý Người dùng RBAC 4 tầng (/users)', () => {
    it('MODERATOR bị chặn 403 khi truy cập danh sách /users', async () => {
      await http()
        .get('/users')
        .set('Authorization', moderator.auth)
        .expect(403);
    });

    it('ADMIN không thể sửa hoặc xóa SUPERADMIN (403); SUPERADMIN xem được danh sách', async () => {
      await http()
        .patch(`/users/${superadmin.id}`)
        .set('Authorization', admin.auth)
        .send({ role: UserRole.USER })
        .expect(403);

      await http()
        .delete(`/users/${superadmin.id}`)
        .set('Authorization', admin.auth)
        .expect(403);

      const listRes = await http()
        .get('/users')
        .set('Authorization', superadmin.auth)
        .expect(200);
      expect(listRes.body.data).toBeDefined();
    });
  });

  describe('4. Category & Timeline CRUD (/categories, /timelines)', () => {
    it('chặn xóa danh mục cha đang có danh mục con và gắn TimelineNodeArticle theo thứ tự', async () => {
      const parentCat = await http()
        .post('/categories')
        .set('Authorization', admin.auth)
        .send({ name: `${E2E_MARK}Cat Parent ${Date.now()}` })
        .expect(201);
      const parentId = parentCat.body.data.id as string;
      createdCategoryIds.push(parentId);

      const childCat = await http()
        .post('/categories')
        .set('Authorization', admin.auth)
        .send({
          name: `${E2E_MARK}Cat Child ${Date.now()}`,
          parentId,
        })
        .expect(201);
      createdCategoryIds.push(childCat.body.data.id as string);

      // Xóa danh mục cha đang có con phải bị từ chối (400 hoặc 409)
      const delParent = await http()
        .delete(`/categories/${parentId}`)
        .set('Authorization', admin.auth);
      expect([400, 409]).toContain(delParent.status);

      // Tạo Topic + Timeline có node gắn bài viết
      const topicRes = await http()
        .post('/topics')
        .set('Authorization', admin.auth)
        .send({
          name: `${E2E_MARK}Topic TL ${Date.now()}`,
          status: ContentStatus.PUBLISHED,
        })
        .expect(201);
      const topicId = topicRes.body.data.id as string;
      createdTopicIds.push(topicId);

      const art = await createPublishedArticle(
        app,
        moderator,
        admin,
        `${E2E_MARK}TL Node Art ${Date.now()}`,
        { topicId },
      );
      createdArticleIds.push(art.id);

      const tlRes = await http()
        .post('/timelines')
        .set('Authorization', admin.auth)
        .send({
          title: `${E2E_MARK}Timeline CRUD ${Date.now()}`,
          topicId,
          status: ContentStatus.PUBLISHED,
          nodes: [
            {
              title: 'Mốc E2E 1',
              year: 938,
              articleIds: [art.id],
            },
          ],
        })
        .expect(201);
      createdTimelineIds.push(tlRes.body.data.id as string);
      expect(tlRes.body.data.nodes?.length).toBe(1);
    });
  });

  describe('5. Upload media (/upload/image)', () => {
    it('chặn 401 khi chưa đăng nhập và chặn 400 với định dạng file không hợp lệ', async () => {
      await http().post('/upload/image').expect(401);

      await http()
        .post('/upload/image')
        .set('Authorization', learner.auth)
        .attach('file', Buffer.from('not-an-image'), {
          filename: 'malware.exe',
          contentType: 'application/octet-stream',
        })
        .expect(400);
    });
  });
});

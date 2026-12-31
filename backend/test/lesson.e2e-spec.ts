import { INestApplication } from '@nestjs/common';
import { ContentStatus, UserRole } from '@prisma/client';
import request from 'supertest';
import {
  E2E_MARK,
  E2eUser,
  createE2eApp,
  createE2eUser,
  removeE2eUsers,
} from './e2e-app';

describe('Lesson E2E — tạo, xem, duyệt 2 người, xoá', () => {
  let app: INestApplication;
  let editor: E2eUser;
  let otherEditor: E2eUser;
  let reviewer: E2eUser;
  let superadmin: E2eUser;
  let learner: E2eUser;
  let topicId = '';
  let lessonId = '';

  jest.setTimeout(60000);

  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createE2eApp();
    editor = await createE2eUser(app, UserRole.MODERATOR);
    otherEditor = await createE2eUser(app, UserRole.MODERATOR);
    reviewer = await createE2eUser(app, UserRole.ADMIN);
    superadmin = await createE2eUser(app, UserRole.SUPERADMIN);
    learner = await createE2eUser(app, UserRole.USER);

    const topic = await http()
      .post('/topics')
      .set('Authorization', reviewer.auth)
      .send({ name: `${E2E_MARK}chu_de_${Date.now()}` });
    topicId = topic.body.data.id;
  });

  afterAll(async () => {
    if (lessonId) {
      await http()
        .delete(`/lessons/${lessonId}`)
        .set('Authorization', superadmin.auth);
    }
    if (topicId) {
      await http()
        .delete(`/topics/${topicId}`)
        .set('Authorization', reviewer.auth);
    }
    await removeE2eUsers(app);
    await app.close();
  });

  describe('POST /lessons', () => {
    const body = () => ({
      title: `${E2E_MARK}Trận Bạch Đằng năm 938 ${Date.now()}`,
      contentRichText: '<p>Diễn biến trận đánh cọc gỗ trên sông Bạch Đằng.</p>',
      difficulty: 'MEDIUM',
      topicId,
    });

    it('chưa đăng nhập → 401; người học → 403', async () => {
      await http().post('/lessons').send(body()).expect(401);
      await http()
        .post('/lessons')
        .set('Authorization', learner.auth)
        .send(body())
        .expect(403);
    });

    it('thiếu chủ đề → 400', async () => {
      await http()
        .post('/lessons')
        .set('Authorization', editor.auth)
        .send({ ...body(), topicId: undefined })
        .expect(400);
    });

    it('biên tập viên tạo bài nháp thành công', async () => {
      const res = await http()
        .post('/lessons')
        .set('Authorization', editor.auth)
        .send(body())
        .expect(201);

      expect(res.body.data).toMatchObject({
        status: ContentStatus.DRAFT,
        topicId,
      });
      expect(res.body.data.estimatedReadMinutes).toBeDefined();
      lessonId = res.body.data.id;
    });
  });

  describe('GET /lessons', () => {
    it('danh sách có phân trang và có bài vừa tạo', async () => {
      const res = await http()
        .get('/lessons?page=1&limit=50')
        .set('Authorization', editor.auth)
        .expect(200);

      expect(Array.isArray(res.body.data.items)).toBe(true);
      expect(res.body.data.items.map((l: { id: string }) => l.id)).toContain(
        lessonId,
      );
    });

    it('chi tiết bài học; người học không xem được bản CMS', async () => {
      const res = await http()
        .get(`/lessons/${lessonId}`)
        .set('Authorization', editor.auth)
        .expect(200);
      expect(res.body.data.id).toBe(lessonId);

      await http()
        .get(`/lessons/${lessonId}`)
        .set('Authorization', learner.auth)
        .expect(403);

      // Cách ly quyền sở hữu: Editor khác & Reviewer không đọc/sửa được bản nháp DRAFT của người khác
      await http()
        .get(`/lessons/${lessonId}`)
        .set('Authorization', otherEditor.auth)
        .expect(403);
      await http()
        .get(`/lessons/${lessonId}`)
        .set('Authorization', reviewer.auth)
        .expect(403);
      await http()
        .patch(`/lessons/${lessonId}`)
        .set('Authorization', otherEditor.auth)
        .send({ title: 'Sửa ké' })
        .expect(403);
    });
  });

  describe('PATCH /lessons/:id/review — duyệt 2 người', () => {
    it('bài chưa gửi duyệt thì không duyệt được', async () => {
      await http()
        .patch(`/lessons/${lessonId}/review`)
        .set('Authorization', reviewer.auth)
        .send({ status: ContentStatus.PUBLISHED })
        .expect(403);
    });

    it('biên tập viên gửi duyệt', async () => {
      const res = await http()
        .patch(`/lessons/${lessonId}`)
        .set('Authorization', editor.auth)
        .send({ status: ContentStatus.PENDING_REVIEW })
        .expect(200);
      expect(res.body.data.status).toBe(ContentStatus.PENDING_REVIEW);
    });

    it('biên tập viên không có quyền duyệt', async () => {
      await http()
        .patch(`/lessons/${lessonId}/review`)
        .set('Authorization', editor.auth)
        .send({ status: ContentStatus.PUBLISHED })
        .expect(403);
    });

    it('từ chối không kèm lý do → 400', async () => {
      await http()
        .patch(`/lessons/${lessonId}/review`)
        .set('Authorization', reviewer.auth)
        .send({ status: ContentStatus.REJECTED })
        .expect(400);
    });

    it('người duyệt xuất bản thành công', async () => {
      const res = await http()
        .patch(`/lessons/${lessonId}/review`)
        .set('Authorization', reviewer.auth)
        .send({ status: ContentStatus.PUBLISHED })
        .expect(200);

      expect(res.body.data.status).toBe(ContentStatus.PUBLISHED);
      expect(res.body.data.publishedAt).toBeTruthy();
    });
  });

  describe('lưu trữ & DELETE /lessons/:id', () => {
    it('bài PUBLISHED: reviewer, superadmin và editor đều bị chặn xoá (403); hỗ trợ lưu trữ và xuất bản lại', async () => {
      await http()
        .delete(`/lessons/${lessonId}`)
        .set('Authorization', reviewer.auth)
        .expect(403);
      await http()
        .delete(`/lessons/${lessonId}`)
        .set('Authorization', superadmin.auth)
        .expect(403);
      await http()
        .delete(`/lessons/${lessonId}`)
        .set('Authorization', editor.auth)
        .expect(403);
      await http()
        .patch(`/lessons/${lessonId}`)
        .set('Authorization', reviewer.auth)
        .send({ status: ContentStatus.ARCHIVED })
        .expect(200);
      await http()
        .patch(`/lessons/${lessonId}`)
        .set('Authorization', reviewer.auth)
        .send({ status: ContentStatus.DRAFT })
        .expect(400);
      const republished = await http()
        .patch(`/lessons/${lessonId}`)
        .set('Authorization', reviewer.auth)
        .send({ status: ContentStatus.PUBLISHED })
        .expect(200);
      expect(republished.body.data.status).toBe(ContentStatus.PUBLISHED);
    });

    it('bài DRAFT riêng: reviewer và superadmin bị chặn xoá (403); chủ sở hữu editor xoá thành công (200) và GET trả 404', async () => {
      const draftRes = await http()
        .post('/lessons')
        .set('Authorization', editor.auth)
        .send({
          title: `${E2E_MARK}Nháp để xoá ${Date.now()}`,
          contentRichText: '<p>Nội dung nháp phục vụ kiểm thử xoá.</p>',
          difficulty: 'MEDIUM',
          topicId,
        })
        .expect(201);
      const draftLessonId = String(draftRes.body.data.id);

      await http()
        .delete(`/lessons/${draftLessonId}`)
        .set('Authorization', reviewer.auth)
        .expect(403);
      await http()
        .delete(`/lessons/${draftLessonId}`)
        .set('Authorization', superadmin.auth)
        .expect(403);
      await http()
        .delete(`/lessons/${draftLessonId}`)
        .set('Authorization', editor.auth)
        .expect(200);
      await http()
        .get(`/lessons/${draftLessonId}`)
        .set('Authorization', superadmin.auth)
        .expect(404);
    });
  });
});

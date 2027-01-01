import { INestApplication } from '@nestjs/common';
import { ContentStatus, UserRole } from '@prisma/client';
import request from 'supertest';
import {
  E2E_MARK,
  E2eUser,
  createE2eApp,
  createE2eUser,
  createPublishedArticle,
  itemsOf,
  removeE2eUsers,
} from './e2e-app';

interface TagRow {
  id: string;
  _count: { articleTags: number };
}

/**
 * Bài viết: biên tập viên soạn → người duyệt khác duyệt → hiện công khai → lưu trữ → khôi phục.
 * Kèm cache danh sách Tag (số bài dùng tag phải đổi ngay khi gắn/xoá).
 */
describe('Article E2E — duyệt 2 người, công khai, lưu trữ', () => {
  let app: INestApplication;
  let editor: E2eUser;
  let otherEditor: E2eUser;
  let reviewer: E2eUser;
  let superadmin: E2eUser;
  let tagId: string;
  const articleIds: string[] = [];

  jest.setTimeout(60000);

  const http = () => request(app.getHttpServer());

  const createArticle = async (
    user: E2eUser,
    body: Record<string, unknown>,
  ) => {
    const res = await http()
      .post('/articles')
      .set('Authorization', user.auth)
      .send({ title: `${E2E_MARK}bai ${Date.now()}`, ...body });
    if (res.status === 201) articleIds.push(res.body.data.id);
    return res;
  };

  const tagUsage = async (): Promise<number | undefined> => {
    const res = await http()
      .get('/tags?limit=100')
      .set('Authorization', editor.auth);
    return itemsOf<TagRow>(res.body).find((t) => t.id === tagId)?._count
      .articleTags;
  };

  beforeAll(async () => {
    app = await createE2eApp();
    editor = await createE2eUser(app, UserRole.MODERATOR);
    otherEditor = await createE2eUser(app, UserRole.MODERATOR);
    reviewer = await createE2eUser(app, UserRole.ADMIN);
    superadmin = await createE2eUser(app, UserRole.SUPERADMIN);
    const tag = await http()
      .post('/tags')
      .set('Authorization', reviewer.auth)
      .send({ name: `${E2E_MARK}tag ${Date.now()}` });
    tagId = tag.body.data.id;
  });

  afterAll(async () => {
    for (const id of articleIds) {
      await http()
        .delete(`/articles/${id}`)
        .set('Authorization', superadmin.auth);
    }
    if (tagId) {
      await http().delete(`/tags/${tagId}`).set('Authorization', reviewer.auth);
    }
    await removeE2eUsers(app);
    await app.close();
  });

  describe('quy trình duyệt', () => {
    let articleId: string;
    let slug: string;

    it('biên tập viên không tạo thẳng bài đã xuất bản', async () => {
      const res = await createArticle(editor, {
        status: ContentStatus.PUBLISHED,
      });
      expect(res.status).toBe(403);
    });

    it('biên tập viên tạo bản nháp, bản nháp không hiện công khai', async () => {
      const res = await createArticle(editor, { status: ContentStatus.DRAFT });
      expect(res.status).toBe(201);
      articleId = res.body.data.id;
      slug = res.body.data.slug;

      const pub = await http().get(`/public/articles/${slug}`);
      expect(pub.status).toBe(404);

      // Cách ly quyền sở hữu: Editor khác & Reviewer không thấy/đọc/sửa được bản nháp riêng tư
      expect(
        (
          await http()
            .get(`/articles/${articleId}`)
            .set('Authorization', otherEditor.auth)
        ).status,
      ).toBe(403);
      expect(
        (
          await http()
            .get(`/articles/${articleId}`)
            .set('Authorization', reviewer.auth)
        ).status,
      ).toBe(403);
      expect(
        (
          await http()
            .patch(`/articles/${articleId}`)
            .set('Authorization', otherEditor.auth)
            .send({ summary: 'sửa ké' })
        ).status,
      ).toBe(403);
    });

    it('người duyệt không duyệt bài chưa gửi duyệt', async () => {
      const res = await http()
        .patch(`/articles/${articleId}/review`)
        .set('Authorization', reviewer.auth)
        .send({ status: ContentStatus.PUBLISHED });
      expect(res.status).toBe(403);
    });

    it('biên tập viên gửi duyệt, người duyệt khác xuất bản → hiện công khai', async () => {
      const sent = await http()
        .patch(`/articles/${articleId}`)
        .set('Authorization', editor.auth)
        .send({ status: ContentStatus.PENDING_REVIEW });
      expect(sent.status).toBe(200);

      const reviewed = await http()
        .patch(`/articles/${articleId}/review`)
        .set('Authorization', reviewer.auth)
        .send({ status: ContentStatus.PUBLISHED });
      expect(reviewed.status).toBe(200);

      const pub = await http().get(`/public/articles/${slug}`);
      expect(pub.status).toBe(200);
      expect(pub.body.data.title).toContain(E2E_MARK);
      expect(pub.body.data.kind).toBeUndefined();
      expect(pub.body.data.datePrecision).toBeUndefined();
      expect(pub.body.data.links).toBeUndefined();
    });

    it('tạo bài viết gắn categoryId & startYear/endYear, từ chối field cũ kind / datePrecision (400)', async () => {
      const catRes = await http()
        .post('/categories')
        .set('Authorization', reviewer.auth)
        .send({ name: `${E2E_MARK}cat ${Date.now()}` });
      expect(catRes.status).toBe(201);
      const categoryId = catRes.body.data.id as string;

      const validRes = await createArticle(editor, {
        status: ContentStatus.DRAFT,
        categoryId,
        startYear: 938,
        endYear: 938,
        dateText: 'Tháng 11 năm 938',
      });
      expect(validRes.status).toBe(201);
      expect(validRes.body.data.category?.id).toBe(categoryId);
      expect(validRes.body.data.startYear).toBe(938);

      const legacyKindRes = await createArticle(editor, {
        status: ContentStatus.DRAFT,
        kind: 'EVENT',
      });
      expect(legacyKindRes.status).toBe(400);

      const legacyPrecisionRes = await createArticle(editor, {
        status: ContentStatus.DRAFT,
        datePrecision: 'YEAR',
      });
      expect(legacyPrecisionRes.status).toBe(400);

      await http()
        .delete(`/categories/${categoryId}`)
        .set('Authorization', reviewer.auth);
    });

    it('người duyệt không tự duyệt bài của chính mình', async () => {
      const own = await createArticle(reviewer, {
        status: ContentStatus.PENDING_REVIEW,
      });
      const res = await http()
        .patch(`/articles/${own.body.data.id}/review`)
        .set('Authorization', reviewer.auth)
        .send({ status: ContentStatus.PUBLISHED });
      expect(res.status).toBe(403);
    });

    it('từ chối bắt buộc có lý do', async () => {
      const pending = await createArticle(editor, {
        status: ContentStatus.PENDING_REVIEW,
      });
      const res = await http()
        .patch(`/articles/${pending.body.data.id}/review`)
        .set('Authorization', reviewer.auth)
        .send({ status: ContentStatus.REJECTED });
      expect(res.status).toBe(400);
    });
  });

  describe('lưu trữ: PUBLISHED → ARCHIVED → PUBLISHED', () => {
    let articleId: string;
    let slug: string;

    beforeAll(async () => {
      const created = await createPublishedArticle(
        app,
        editor,
        reviewer,
        `${E2E_MARK}bai ${Date.now()}`,
      );
      articleId = created.id;
      slug = created.slug;
      articleIds.push(articleId);
    });

    const setStatus = (user: E2eUser, status: ContentStatus) =>
      http()
        .patch(`/articles/${articleId}`)
        .set('Authorization', user.auth)
        .send({ status });

    it('biên tập viên không lưu trữ được', async () => {
      expect((await setStatus(editor, ContentStatus.ARCHIVED)).status).toBe(
        403,
      );
    });

    it('người duyệt lưu trữ → biến khỏi trang và danh sách công khai, vẫn còn trong CMS', async () => {
      const res = await setStatus(reviewer, ContentStatus.ARCHIVED);
      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe(ContentStatus.ARCHIVED);

      expect((await http().get(`/public/articles/${slug}`)).status).toBe(404);
      const publicList = await http().get('/public/articles?limit=100');
      expect(
        itemsOf<{ id: string }>(publicList.body).some(
          (a) => a.id === articleId,
        ),
      ).toBe(false);

      const cms = await http()
        .get(`/articles?status=${ContentStatus.ARCHIVED}&limit=100`)
        .set('Authorization', reviewer.auth);
      expect(
        itemsOf<{ id: string }>(cms.body).some((a) => a.id === articleId),
      ).toBe(true);
    });

    it('chủ sở hữu được sửa nội dung bài đang lưu trữ (giữ nguyên ARCHIVED) nhưng không tự xuất bản lại; biên tập viên khác bị chặn (403)', async () => {
      const ownerEdit = await http()
        .patch(`/articles/${articleId}`)
        .set('Authorization', editor.auth)
        .send({ summary: 'sửa lại để gửi duyệt' });
      expect(ownerEdit.status).toBe(200);
      expect(ownerEdit.body.data.status).toBe(ContentStatus.ARCHIVED);

      const ownerPublish = await setStatus(editor, ContentStatus.PUBLISHED);
      expect(ownerPublish.status).toBe(403);

      const otherEdit = await http()
        .patch(`/articles/${articleId}`)
        .set('Authorization', otherEditor.auth)
        .send({ summary: 'sửa ké bài lưu trữ' });
      expect(otherEdit.status).toBe(403);
    });

    it('từ lưu trữ không khôi phục về nháp được', async () => {
      expect((await setStatus(reviewer, ContentStatus.DRAFT)).status).toBe(400);
    });

    it('xuất bản lại từ lưu trữ thì hiện lại trên trang công khai; không lưu trữ được bản nháp', async () => {
      const republished = await setStatus(reviewer, ContentStatus.PUBLISHED);
      expect(republished.status).toBe(200);
      expect(republished.body.data.status).toBe(ContentStatus.PUBLISHED);
      expect((await http().get(`/public/articles/${slug}`)).status).toBe(200);

      const draft = await createArticle(reviewer, {
        status: ContentStatus.DRAFT,
      });
      expect(draft.status).toBe(201);
      const archiveDraft = await http()
        .patch(`/articles/${draft.body.data.id}`)
        .set('Authorization', reviewer.auth)
        .send({ status: ContentStatus.ARCHIVED });
      expect(archiveDraft.status).toBe(400);
    });

    it('không tạo mới thẳng ở trạng thái lưu trữ', async () => {
      const res = await createArticle(reviewer, {
        status: ContentStatus.ARCHIVED,
      });
      expect(res.status).toBe(400);
    });
  });

  describe('cache danh sách Tag', () => {
    it('gắn tag rồi xoá bài thì số bài dùng tag đổi ngay', async () => {
      const before = await tagUsage();
      expect(before).toBe(0);

      const article = await createArticle(editor, {
        status: ContentStatus.DRAFT,
      });
      const tagged = await http()
        .patch(`/articles/${article.body.data.id}`)
        .set('Authorization', editor.auth)
        .send({ tagIds: [tagId] });
      expect(tagged.status).toBe(200);
      expect(await tagUsage()).toBe(1);

      const removed = await http()
        .delete(`/articles/${article.body.data.id}`)
        .set('Authorization', editor.auth);
      expect(removed.status).toBe(200);
      expect(await tagUsage()).toBe(0);
    });
  });

  describe('public articles catalog & ids lookup', () => {
    it('trả phân trang, lọc chuyên mục cha-con, thống kê facet và tra theo ids', async () => {
      const parentCat = await http()
        .post('/categories')
        .set('Authorization', reviewer.auth)
        .send({ name: `${E2E_MARK}Cha ${Date.now()}` });
      expect(parentCat.status).toBe(201);
      const parentCatId: string = parentCat.body.data.id;

      const childCat = await http()
        .post('/categories')
        .set('Authorization', reviewer.auth)
        .send({
          name: `${E2E_MARK}Con ${Date.now()}`,
          parentId: parentCatId,
        });
      expect(childCat.status).toBe(201);
      const childCatId: string = childCat.body.data.id;

      const draft = await createArticle(editor, {
        status: ContentStatus.DRAFT,
        categoryId: childCatId,
        startYear: 1945,
      });
      await http()
        .patch(`/articles/${draft.body.data.id}`)
        .set('Authorization', editor.auth)
        .send({ status: ContentStatus.PENDING_REVIEW });
      await http()
        .patch(`/articles/${draft.body.data.id}/review`)
        .set('Authorization', reviewer.auth)
        .send({ status: ContentStatus.PUBLISHED });
      const pubArticleId: string = draft.body.data.id;

      try {
        const catalogRes = await http().get(
          `/public/articles/catalog?categoryIds=${parentCatId},${childCatId}&page=1&limit=24&sort=year-desc`,
        );
        expect(catalogRes.status).toBe(200);
        expect(catalogRes.body.data.total).toBe(1);
        expect(catalogRes.body.data.items[0]?.id).toBe(pubArticleId);
        expect(
          catalogRes.body.data.facets.categoryCounts[childCatId],
        ).toBeGreaterThanOrEqual(1);

        const byIdsRes = await http().get(
          `/public/articles?ids=${pubArticleId}&limit=10`,
        );
        expect(byIdsRes.status).toBe(200);
        expect(
          itemsOf<{ id: string }>(byIdsRes.body).some(
            (a) => a.id === pubArticleId,
          ),
        ).toBe(true);
      } finally {
        await http()
          .delete(`/articles/${pubArticleId}`)
          .set('Authorization', superadmin.auth);
        articleIds.splice(articleIds.indexOf(pubArticleId), 1);
        await http()
          .delete(`/categories/${childCatId}`)
          .set('Authorization', reviewer.auth);
        await http()
          .delete(`/categories/${parentCatId}`)
          .set('Authorization', reviewer.auth);
      }
    });
  });
});

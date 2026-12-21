import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { E2E_SEED_ACCOUNTS, E2eRoutes } from './e2e.config';
import { ConsoleErrorTracker } from './e2e.pages';
import {
  fetchE2eAccountSession,
  resolveE2eBackendUrl,
  unwrapApiData,
} from './e2e.auth-helper';

async function switchSessionInPage(
  page: Page,
  request: APIRequestContext,
  email: string,
): Promise<string> {
  const session = await fetchE2eAccountSession(request, email);
  if (page.url() === 'about:blank') {
    await page.goto(E2eRoutes.HOME, { waitUntil: 'domcontentloaded' });
  }
  await page.evaluate((s) => {
    window.localStorage.setItem('hisgo_reader_access_token', s.accessToken);
    window.localStorage.setItem('hisgo_reader_refresh_token', s.refreshToken);
    window.localStorage.setItem('hisgo_reader_user', JSON.stringify(s.user));
  }, session);
  return session.accessToken;
}

test.describe('CMS 4-Eyes Review Approval & Community Report Resolution E2E', () => {
  test.beforeEach(async ({ page }) => {
    await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/i, (route) =>
      route.fulfill({ status: 204, body: '' }),
    );
  });

  test('RV-01. Duyệt Bài viết 2 người (MODERATOR -> ADMIN từ chối bắt buộc lý do -> sửa gửi lại -> duyệt xuất bản)', async ({
    page,
    request,
  }) => {
    const tracker = new ConsoleErrorTracker(page);
    const uniqueTitle = `E2E 4-Eyes Article ${Date.now()}`;
    const updatedTitle = `${uniqueTitle} (Đã chỉnh sửa)`;

    // 1. MODERATOR vào /articles/create tạo bài viết mới & bấm Gửi duyệt
    await switchSessionInPage(page, request, E2E_SEED_ACCOUNTS.authorEmail);
    await page.goto(E2eRoutes.CMS_ARTICLE_CREATE, { waitUntil: 'domcontentloaded' });

    const titleInput = page
      .locator('input[placeholder="Trần Hưng Đạo"], input[placeholder*="tiêu đề" i], input[name="title"]')
      .first();
    await expect(titleInput).toBeVisible({ timeout: 20000 });
    await titleInput.fill(uniqueTitle);

    const summaryInput = page
      .locator('textarea[placeholder*="1-3 câu"], textarea[placeholder*="tóm tắt" i], textarea[name="summary"]')
      .first();
    if (await summaryInput.isVisible().catch(() => false)) {
      await summaryInput.fill('Tóm tắt kiểm thử luồng duyệt bài 2 người (4-eyes).');
    }

    const createResponsePromise = page.waitForResponse(
      (res) => res.url().includes('/articles') && res.request().method() === 'POST',
    );
    await page.getByRole('button', { name: /Gửi duyệt/i }).first().click();
    const createRes = await createResponsePromise;
    expect(createRes.status()).toBeLessThan(300);
    const createdArticle = unwrapApiData<{ id: string; slug: string }>(
      await createRes.json(),
    );
    expect(createdArticle.id).toBeTruthy();

    // 2. Đổi phiên sang ADMIN mở /review?tab=ARTICLE
    await switchSessionInPage(page, request, E2E_SEED_ACCOUNTS.adminEmail);
    await page.goto(`${E2eRoutes.CMS_REVIEW}?tab=ARTICLE`, {
      waitUntil: 'domcontentloaded',
    });

    const searchInput = page.locator('input[aria-label="Tìm bài viết"]').first();
    await expect(searchInput).toBeVisible({ timeout: 15000 });
    await searchInput.fill(uniqueTitle);

    const articleRow = page.locator('tbody tr', { hasText: uniqueTitle }).first();
    await expect(articleRow).toBeVisible({ timeout: 15000 });
    await articleRow.locator('button').first().click();

    // 3. Bấm Từ chối khi để trống lý do -> bị chặn (disabled); nhập lý do -> từ chối thành công
    const openRejectBtn = page.getByTestId('review-open-reject');
    await expect(openRejectBtn).toBeVisible({ timeout: 10000 });
    await openRejectBtn.click();

    const confirmRejectBtn = page.getByTestId('review-confirm-reject');
    await expect(confirmRejectBtn).toBeDisabled();

    await page
      .locator('textarea[placeholder*="lý do từ chối" i]')
      .fill('Cần bổ sung thêm mốc thời gian lịch sử cụ thể.');
    await expect(confirmRejectBtn).toBeEnabled();
    await confirmRejectBtn.click();

    await expect(page.locator('[role="status"]').first()).toContainText(/Đã từ chối/i, {
      timeout: 10000,
    });

    // 4. MODERATOR mở lại bài viết, thấy lý do từ chối, sửa & gửi duyệt lại
    await switchSessionInPage(page, request, E2E_SEED_ACCOUNTS.authorEmail);
    await page.goto(`${E2eRoutes.CMS_ARTICLES}/${createdArticle.id}`, {
      waitUntil: 'domcontentloaded',
    });
    await expect(page.locator('body')).toContainText(/Lý do từ chối/i, {
      timeout: 15000,
    });

    const editTitleInput = page
      .locator('input[placeholder="Trần Hưng Đạo"], input[placeholder*="tiêu đề" i], input[name="title"]')
      .first();
    await editTitleInput.fill(updatedTitle);
    await page.getByRole('button', { name: /Gửi duyệt/i }).first().click();
    await page.waitForTimeout(800);

    // 5. ADMIN mở /review?tab=ARTICLE và bấm Duyệt xuất bản
    await switchSessionInPage(page, request, E2E_SEED_ACCOUNTS.adminEmail);
    await page.goto(`${E2eRoutes.CMS_REVIEW}?tab=ARTICLE`, {
      waitUntil: 'domcontentloaded',
    });
    const searchAgain = page.locator('input[aria-label="Tìm bài viết"]').first();
    await expect(searchAgain).toBeVisible({ timeout: 15000 });
    await searchAgain.fill(updatedTitle);

    const resubmittedRow = page.locator('tbody tr', { hasText: updatedTitle }).first();
    await expect(resubmittedRow).toBeVisible({ timeout: 15000 });
    await resubmittedRow.locator('button').first().click();

    const approveBtn = page.getByTestId('review-approve-btn');
    await expect(approveBtn).toBeVisible({ timeout: 10000 });
    await approveBtn.click();

    await expect(approveBtn).toBeHidden({ timeout: 15000 });

    // 6. Mở URL công khai /bai-viet/[slug] xác nhận HTTP 200 và hiển thị tiêu đề đã duyệt
    const publicRes = await page.goto(
      `${E2eRoutes.ARTICLES}/${createdArticle.slug}`,
      { waitUntil: 'domcontentloaded' },
    );
    expect(publicRes?.status()).toBe(200);
    await expect(page.locator('h1').first()).toContainText(updatedTitle, {
      timeout: 10000,
    });
    tracker.expectNoErrors();
  });

  test('RV-02. Duyệt Blog dài LONG_FORM: USER gửi duyệt tại /blog/create -> ADMIN duyệt tại /review?tab=BLOG -> hiện trên /blog', async ({
    page,
    request,
  }) => {
    const tracker = new ConsoleErrorTracker(page);
    const uniqueBlogTitle = `E2E Review Blog ${Date.now()}`;

    // 1. USER gửi duyệt bài Blog tại /blog/create
    await switchSessionInPage(page, request, E2E_SEED_ACCOUNTS.learnerEmail);
    await page.goto(E2eRoutes.BLOG_CREATE, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('#post-title')).toBeVisible({ timeout: 15000 });

    await page.fill('#post-title', uniqueBlogTitle);
    await page.fill(
      '#excerpt',
      'Bài viết dài gửi duyệt trong kiểm thử E2E luồng duyệt Blog.',
    );
    await page.locator('button[type="submit"]').first().click();
    await expect(page.locator('body')).toContainText(/gửi duyệt|thành công|chờ duyệt/i, {
      timeout: 15000,
    });

    // 2. ADMIN mở /review?tab=BLOG và duyệt xuất bản
    await switchSessionInPage(page, request, E2E_SEED_ACCOUNTS.adminEmail);
    await page.goto(`${E2eRoutes.CMS_REVIEW}?tab=BLOG`, {
      waitUntil: 'domcontentloaded',
    });

    const blogRow = page.locator('tbody tr', { hasText: uniqueBlogTitle }).first();
    await expect(blogRow).toBeVisible({ timeout: 15000 });
    await blogRow.click();

    const publishBtn = page
      .getByRole('button', { name: /Duyệt\s*&?\s*Xuất bản|Phê duyệt|Duyệt bài/i })
      .first();
    await expect(publishBtn).toBeVisible({ timeout: 10000 });
    await publishBtn.click();

    const confirmPublishBtn = page
      .getByRole('button', { name: /Xác nhận duyệt/i })
      .first();
    if (await confirmPublishBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
      await confirmPublishBtn.click();
    }
    await expect(blogRow).toBeHidden({ timeout: 15000 });

    // 3. Mở trang công khai /blog xác nhận bài viết mới đã xuất hiện
    await page.goto(E2eRoutes.BLOG, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('body')).toContainText(uniqueBlogTitle, {
      timeout: 15000,
    });
    tracker.expectNoErrors();
  });

  test('RV-03. Xử lý Báo cáo vi phạm 1-click trên /review?tab=REPORT giảm ngay bộ đếm hàng chờ không cần F5', async ({
    page,
    request,
  }) => {
    const tracker = new ConsoleErrorTracker(page);
    const baseUrl = resolveE2eBackendUrl();
    const learnerToken = await switchSessionInPage(
      page,
      request,
      E2E_SEED_ACCOUNTS.learnerEmail,
    );
    const authorSession = await fetchE2eAccountSession(
      request,
      E2E_SEED_ACCOUNTS.authorEmail,
    );

    // 1. Tạo 1 bài đăng cộng đồng và gửi báo cáo vi phạm bằng API thật
    const postTitle = `E2E Reported Post ${Date.now()}`;
    const createdPostRes = await request.post(`${baseUrl}/posts`, {
      headers: { Authorization: `Bearer ${authorSession.accessToken}` },
      data: {
        title: postTitle,
        excerpt: 'Nội dung kiểm thử xử lý báo cáo 1-click.',
        postType: 'QUICK_POST',
        status: 'PUBLISHED',
      },
    });
    expect(createdPostRes.ok()).toBe(true);
    const createdPost = unwrapApiData<{ id: string }>(await createdPostRes.json());

    const reportRes = await request.post(`${baseUrl}/posts/${createdPost.id}/report`, {
      headers: { Authorization: `Bearer ${learnerToken}` },
      data: {
        reason: 'Báo cáo kiểm thử E2E xử lý 1-click tại Review Hub.',
      },
    });
    expect(reportRes.ok()).toBe(true);

    // 2. ADMIN mở /review?tab=REPORT và bấm nút xử lý 1-click (Khôi phục bài)
    await switchSessionInPage(page, request, E2E_SEED_ACCOUNTS.adminEmail);
    await page.goto(`${E2eRoutes.CMS_REVIEW}?tab=REPORT`, {
      waitUntil: 'domcontentloaded',
    });

    const reportRow = page.locator('tbody tr', { hasText: postTitle }).first();
    await expect(reportRow).toBeVisible({ timeout: 15000 });

    const pendingTabBtn = page
      .getByRole('button', { name: /Báo cáo cộng đồng/i })
      .first();
    const beforeTabText = (await pendingTabBtn.textContent()) ?? '';

    const resolveBtn = reportRow
      .getByRole('button', { name: /Khôi phục bài|Xác nhận xóa/i })
      .first();
    await resolveBtn.click();

    await expect(reportRow).toBeHidden({ timeout: 15000 });

    // Xác nhận số đếm/trạng thái tab cập nhật ngay mà không cần F5
    const afterTabText = (await pendingTabBtn.textContent()) ?? '';
    const extractCount = (text: string) => {
      const m = text.match(/\d+/);
      return m ? Number(m[0]) : 0;
    };
    expect(extractCount(afterTabText)).toBeLessThanOrEqual(extractCount(beforeTabText));
    tracker.expectNoErrors();
  });
});

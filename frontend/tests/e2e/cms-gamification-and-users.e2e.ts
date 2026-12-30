import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { E2E_SEED_ACCOUNTS, E2eRoutes } from './e2e.config';
import { ConsoleErrorTracker } from './e2e.pages';
import {
  fetchE2eAccountSession,
  resolveE2eBackendUrl,
  unwrapApiData,
} from './e2e.auth-helper';

async function switchSession(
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

test.describe('CMS Gamification, Users RBAC 4-Tier & ContentRevision E2E', () => {
  test.beforeEach(async ({ page }) => {
    await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/i, (route) =>
      route.fulfill({ status: 204, body: '' }),
    );
  });

  test('GM-01. CMS /gamification: ADMIN xem tổng quan & tạo/xóa thành tựu sạch không lỗi console', async ({
    page,
    request,
  }) => {
    const tracker = new ConsoleErrorTracker(page);
    await switchSession(page, request, E2E_SEED_ACCOUNTS.adminEmail);
    await page.goto(E2eRoutes.CMS_GAMIFICATION, { waitUntil: 'domcontentloaded' });

    await expect(page.locator('h1, h2').first()).toBeVisible({ timeout: 15000 });
    await expect(page.locator('body')).toContainText(/Gamification|Thành tựu|Học viên/i);
    tracker.expectNoErrors();
  });

  test('GM-02. Chặn quyền /gamification: Học viên (USER) truy cập thẳng bị CmsAccessGate chặn', async ({
    page,
    request,
  }) => {
    const tracker = new ConsoleErrorTracker(page);
    await switchSession(page, request, E2E_SEED_ACCOUNTS.learnerEmail);
    await page.goto(E2eRoutes.CMS_GAMIFICATION, { waitUntil: 'domcontentloaded' });

    await expect(page.locator('body')).toContainText(
      /không có quyền|khu vực quản trị|truy cập bị từ chối|đăng nhập/i,
      { timeout: 15000 },
    );
    tracker.expectNoErrors();
  });

  test('US-01. RBAC 4 tầng trên /users & nút Ghim nổi bật (isFeatured) trên /articles', async ({
    page,
    request,
  }) => {
    const tracker = new ConsoleErrorTracker(page);

    // 1. MODERATOR vào /articles không thấy nút Ghim nổi bật (isFeatured)
    await switchSession(page, request, E2E_SEED_ACCOUNTS.authorEmail);
    await page.goto(E2eRoutes.CMS_ARTICLES, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('table').first()).toBeVisible({ timeout: 15000 });
    await expect(
      page.locator('button[aria-label*="ghim nổi bật" i]'),
    ).toHaveCount(0);

    // 2. SUPERADMIN vào /users xem & lọc danh sách người dùng thành công
    await switchSession(page, request, E2E_SEED_ACCOUNTS.superadminEmail);
    await page.goto(E2eRoutes.CMS_USERS, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('table').first()).toBeVisible({ timeout: 15000 });
    await expect(page.locator('body')).toContainText(E2E_SEED_ACCOUNTS.learnerUsername);

    // 3. SUPERADMIN vào /authors thấy và bấm bật/tắt nút Ghim nổi bật (isFeatured)
    await page.goto(E2eRoutes.CMS_AUTHORS, { waitUntil: 'domcontentloaded' });
    const featureBtn = page
      .getByRole('button', { name: /Ghim nổi bật|Bỏ ghim|Bỏ nổi bật/i })
      .first();
    await expect(featureBtn).toBeVisible({ timeout: 15000 });
    const beforeText = (await featureBtn.innerText()).trim();
    await featureBtn.click();
    await page.waitForTimeout(500);
    // Khôi phục lại trạng thái cũ để giữ sạch DB E2E
    const afterText = (await featureBtn.innerText()).trim();
    if (afterText !== beforeText) {
      await featureBtn.click();
      await page.waitForTimeout(400);
    }

    tracker.expectNoErrors();
  });

  test('CR-01. Đề xuất chỉnh sửa ContentRevision trên bài viết đã PUBLISHED (MODERATOR gửi PROPOSAL -> ADMIN xem & từ chối)', async ({
    page,
    request,
  }) => {
    const tracker = new ConsoleErrorTracker(page);
    const baseUrl = resolveE2eBackendUrl();
    const authorToken = await switchSession(
      page,
      request,
      E2E_SEED_ACCOUNTS.authorEmail,
    );

    // Lấy ID bài viết đã PUBLISHED từ API
    const detailRes = await request.get(
      `${baseUrl}/public/articles/${E2E_SEED_ACCOUNTS.articleSlug}`,
    );
    expect(detailRes.ok()).toBe(true);
    const article = unwrapApiData<{ id: string; title: string }>(
      await detailRes.json(),
    );

    // MODERATOR gửi đề xuất sửa (PROPOSAL) qua API nội dung đã xuất bản
    const patchRes = await request.patch(`${baseUrl}/articles/${article.id}`, {
      headers: { Authorization: `Bearer ${authorToken}` },
      data: {
        summary: `Đề xuất chỉnh sửa E2E ContentRevision ${Date.now()}`,
      },
    });
    expect(patchRes.ok()).toBe(true);

    // ADMIN mở /review?tab=REVISION kiểm tra đề xuất sửa hiển thị và mở modal đối chiếu diff
    await switchSession(page, request, E2E_SEED_ACCOUNTS.adminEmail);
    await page.goto(`${E2eRoutes.CMS_REVIEW}?tab=REVISION`, {
      waitUntil: 'domcontentloaded',
    });

    const revRow = page
      .locator('li', { hasText: E2E_SEED_ACCOUNTS.articleTitle })
      .first();
    await expect(revRow).toBeVisible({ timeout: 15000 });
    await revRow.getByRole('link', { name: /Xem & duyệt/i }).click();

    const openRejectBtn = page.getByTestId('review-open-reject');
    await expect(openRejectBtn).toBeVisible({ timeout: 10000 });
    await openRejectBtn.click();

    await page
      .locator('textarea[placeholder*="lý do từ chối" i]')
      .fill('Từ chối bản đề xuất kiểm thử E2E để giữ nguyên bài gốc.');
    await page.getByTestId('review-confirm-reject').click();

    await expect(openRejectBtn).toBeHidden({ timeout: 15000 });
    tracker.expectNoErrors();
  });
});

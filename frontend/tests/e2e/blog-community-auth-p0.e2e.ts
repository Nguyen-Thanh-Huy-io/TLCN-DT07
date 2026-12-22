import { expect, test, type APIRequestContext } from '@playwright/test';
import { E2eRoutes, E2E_SEED_ACCOUNTS } from './e2e.config';
import { ConsoleErrorTracker, LoginPage } from './e2e.pages';
import {
  fetchE2eStaffSession,
  injectE2eStaffSession,
  resolveE2eBackendUrl,
  unwrapApiData,
} from './e2e.auth-helper';

async function cleanupPostById(
  request: APIRequestContext,
  postId: string | null,
): Promise<void> {
  if (!postId) return;
  try {
    const staff = await fetchE2eStaffSession(request);
    await request.delete(`${resolveE2eBackendUrl()}/posts/${postId}`, {
      headers: { Authorization: `Bearer ${staff.accessToken}` },
    });
  } catch {
    // Bỏ qua lỗi dọn dẹp để không che giấu kết quả assertion chính
  }
}

async function resolveFirstPracticeQuizId(
  request: APIRequestContext,
): Promise<string | null> {
  try {
    const res = await request.get(`${resolveE2eBackendUrl()}/public/quizzes`);
    if (!res.ok()) return null;
    const raw = unwrapApiData<unknown>(await res.json());
    const list: Array<{ id?: string }> = Array.isArray(raw)
      ? raw
      : Array.isArray((raw as { items?: unknown[] })?.items)
        ? ((raw as { items: Array<{ id?: string }> }).items)
        : [];
    return list.find((q) => Boolean(q.id))?.id ?? null;
  } catch {
    return null;
  }
}

test.describe('P0 Flows: Blog, Community Interactions, Registration & Quiz ReturnTo E2E', () => {
  test('P0-01. Blog (/blog): chặn khách chưa đăng nhập và hiển thị danh sách bài viết, tìm kiếm biên 0 kết quả khi đã đăng nhập', async ({
    page,
    request,
  }) => {
    const tracker = new ConsoleErrorTracker(page);
    await page.goto(E2eRoutes.BLOG, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1').first()).toContainText(/Đăng nhập để đọc Blog HISGO/i);

    await injectE2eStaffSession(page, request);
    await page.goto(E2eRoutes.BLOG, { waitUntil: 'domcontentloaded' });

    const heading = page.locator('h1').first();
    await expect(heading).toBeVisible();
    await expect(heading).toContainText(/Blog|Chưa có bài viết nào/i);

    const searchInput = page.locator('input[placeholder*="Tìm"]').first();
    if ((await searchInput.count()) > 0 && (await searchInput.isVisible())) {
      await searchInput.fill('__chuoi_khong_ton_tai_xyz_9999__');
      await expect(page.locator('body')).toContainText(
        /Không có bài viết nào phù hợp|Không tìm thấy/i,
      );

      const clearBtn = page
        .locator('button')
        .filter({ hasText: /Xóa bộ lọc|Xem tất cả|Xóa tìm kiếm/i })
        .first();
      if ((await clearBtn.count()) > 0 && (await clearBtn.isVisible())) {
        await clearBtn.click();
      } else {
        await searchInput.fill('');
      }
      await expect(searchInput).toHaveValue('');
    } else {
      await expect(page.locator('a[href="/blog/create"]').first()).toBeVisible();
    }

    tracker.expectNoErrors();
  });

  test('P0-02. Chi tiết bài Blog (/blog/[slug]): mở từ danh sách và hiển thị đầy đủ tiêu đề + tác giả không lỗi console', async ({
    page,
    request,
  }) => {
    const tracker = new ConsoleErrorTracker(page);
    await injectE2eStaffSession(page, request);
    await page.goto(E2eRoutes.BLOG, { waitUntil: 'domcontentloaded' });

    const blogLinks = page.locator('a[href^="/blog/"]:not([href="/blog/create"])');
    const count = await blogLinks.count();
    test.skip(count === 0, 'Chưa có bài blog LONG_FORM nào được xuất bản trên DB hiện tại');

    const href = await blogLinks.first().getAttribute('href');
    expect(href).toBeTruthy();

    await page.goto(href!, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1').first()).toBeVisible();
    await expect(page.locator('body')).not.toContainText(/Application error|Internal Server Error/i);
    tracker.expectNoErrors();
  });

  test('P0-03. Tạo bài Blog (/blog/create): chặn gửi khi thiếu thông tin và gửi bài chờ duyệt thành công', async ({
    page,
    request,
  }) => {
    const tracker = new ConsoleErrorTracker(page);
    await injectE2eStaffSession(page, request);
    await page.goto(E2eRoutes.BLOG_CREATE, { waitUntil: 'domcontentloaded' });

    await expect(page.locator('#post-title')).toBeVisible({ timeout: 10000 });

    const submitBtn = page.locator('button[type="submit"]').first();
    await submitBtn.click();
    await expect(page.locator('body')).toContainText(
      /Tiêu đề|tóm tắt|bắt buộc/i,
    );

    const uniqueTitle = `E2E Blog P0 ${Date.now()}`;
    await page.fill('#post-title', uniqueTitle);
    await page.fill(
      '#excerpt',
      'Tóm tắt kiểm thử E2E luồng tạo bài Blog gửi duyệt.',
    );

    let createdPostId: string | null = null;
    const createResponsePromise = page.waitForResponse(
      (res) => res.url().includes('/posts') && res.request().method() === 'POST',
      { timeout: 15000 },
    );

    await submitBtn.click();

    const createRes = await createResponsePromise;
    expect(createRes.status()).toBe(201);
    const body = unwrapApiData<{ id?: string }>(await createRes.json());
    createdPostId = body?.id ?? null;

    await cleanupPostById(request, createdPostId);
    tracker.expectNoErrors();
  });

  test('P0-04 & P0-05. Cộng đồng (/cong-dong): đăng bài nhanh, Thích/Lưu và bình luận + phản hồi lồng nhau', async ({
    page,
    request,
  }) => {
    const tracker = new ConsoleErrorTracker(page);
    await injectE2eStaffSession(page, request);
    await page.goto(E2eRoutes.COMMUNITY, { waitUntil: 'domcontentloaded' });

    const askBannerBtn = page
      .locator('button')
      .filter({ hasText: /bạn muốn viết bài|Bấm vào đây để đăng bài|đăng bài/i })
      .first();
    await expect(askBannerBtn).toBeVisible();
    await askBannerBtn.click();

    const uniqueTitle = `E2E Thảo luận Cộng đồng ${Date.now()}`;
    const dialog = page.getByRole('dialog').first();
    await expect(dialog).toBeVisible();

    await dialog.locator('input[type="text"]').first().fill(uniqueTitle);
    await dialog
      .locator('textarea')
      .first()
      .fill('Nội dung câu hỏi sử học dùng để kiểm thử luồng đăng bài & phản hồi.');

    const createPostPromise = page.waitForResponse(
      (res) => res.url().includes('/posts') && res.request().method() === 'POST',
      { timeout: 15000 },
    );

    await dialog
      .locator('button[type="submit"]')
      .filter({ hasText: /Đăng bài/i })
      .first()
      .click();

    const createRes = await createPostPromise;
    expect(createRes.status()).toBe(201);
    const createdPost = unwrapApiData<{ id?: string }>(await createRes.json());
    const createdPostId = createdPost?.id ?? null;

    try {
      const postCard = page.locator('article').filter({ hasText: uniqueTitle }).first();
      await expect(postCard).toBeVisible({ timeout: 10000 });

      const likeBtn = postCard.locator('button').filter({ hasText: /^Thích/ }).first();
      await likeBtn.click();
      await expect(likeBtn).toHaveAttribute('aria-pressed', 'true');

      const bookmarkBtn = postCard
        .locator('button')
        .filter({ hasText: /Lưu bài|Đã lưu/ })
        .first();
      await bookmarkBtn.click();
      await expect(bookmarkBtn).toHaveAttribute('aria-pressed', 'true');

      const discussBtn = postCard
        .locator('button')
        .filter({ hasText: /Thảo luận/ })
        .first();
      await discussBtn.click();

      const commentDialog = page.getByRole('dialog').first();
      await expect(commentDialog).toBeVisible();

      const rootCommentText = `Bình luận gốc E2E ${Date.now()}`;
      const commentInput = commentDialog.getByLabel('Nhập nội dung bình luận');
      await commentInput.fill(rootCommentText);
      await commentDialog.getByLabel('Gửi bình luận').click();
      await expect(commentDialog).toContainText(rootCommentText, { timeout: 10000 });

      const replyBtn = commentDialog
        .locator('button')
        .filter({ hasText: /^Phản hồi$/ })
        .first();
      await replyBtn.click();
      await expect(commentDialog).toContainText(/Đang phản hồi bình luận/i);

      const replyText = `Phản hồi lồng nhau E2E ${Date.now()}`;
      await commentInput.fill(replyText);
      await commentDialog.getByLabel('Gửi bình luận').click();
      await expect(commentDialog).toContainText(replyText, { timeout: 10000 });
    } finally {
      await cleanupPostById(request, createdPostId);
    }

    tracker.expectNoErrors();
  });

  test('P0-06. Đăng ký tài khoản (/dang-ky): kiểm tra validation mật khẩu yếu/không khớp và chuyển sang bước xác minh OTP', async ({
    page,
  }) => {
    const tracker = new ConsoleErrorTracker(page);
    await page.goto(E2eRoutes.REGISTER, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1')).toContainText(/Tạo tài khoản/i);

    const uniqueSuffix = Date.now().toString(36);
    const username = `e2e_reg_${uniqueSuffix}`;
    const email = `${username}@example.com`;

    const formAlert = page.locator('form [role="alert"]');

    // Case 1: Mật khẩu yếu
    await page.fill('#username', username);
    await page.fill('#email', email);
    await page.fill('#password', '123456');
    await page.fill('#confirm', '123456');
    await page.locator('button[type="submit"]').click();
    await expect(formAlert).toContainText(/ít nhất 8 ký tự/i);

    // Case 2: Nhập lại mật khẩu không khớp
    await page.fill('#password', 'HisgoE2e@2026!');
    await page.fill('#confirm', 'KhongKhop@2026!');
    await page.locator('button[type="submit"]').click();
    await expect(formAlert).toContainText(/không khớp/i);

    // Case 3: Đăng ký hợp lệ thành công -> chuyển sang bước 2: Xác minh email (OTP)
    await page.fill('#confirm', 'HisgoE2e@2026!');
    await page.locator('button[type="submit"]').click();

    await expect(page.locator('h1')).toContainText(/Xác minh email/i, {
      timeout: 15000,
    });
    await expect(page.locator('body')).toContainText(email);
    tracker.expectNoErrors();
  });

  test('P0-07. Phòng thi (/luyen-tap): nút Quay lại Chặng học CHỈ hiện khi có returnTo và ẩn khi vào thẳng /luyen-tap', async ({
    page,
    request,
  }) => {
    const quizId = await resolveFirstPracticeQuizId(request);
    test.skip(!quizId, 'Không tìm thấy đề luyện tập công khai nào trên DB hiện tại');

    const tracker = new ConsoleErrorTracker(page);
    const loginPage = new LoginPage(page);
    await loginPage.loginAndWaitRedirect(
      E2E_SEED_ACCOUNTS.learnerEmail,
      E2E_SEED_ACCOUNTS.password,
    );

    // 1. Vào thẳng /luyen-tap?quizId=... -> hiện "Danh sách đề", KHÔNG hiện nút quay lại Chặng học
    await page.goto(`${E2eRoutes.PRACTICE}?quizId=${quizId}`, {
      waitUntil: 'domcontentloaded',
    });
    await expect(
      page.locator('button').filter({ hasText: /Danh sách đề/i }).first(),
    ).toBeVisible({ timeout: 10000 });
    await expect(
      page.locator('button').filter({ hasText: /Quay lại Chặng học|Quay lại lộ trình học/i }),
    ).toHaveCount(0);

    // 2. Đi từ Chương trình học với returnTo -> hiện "Quay lại Chặng học" và dẫn đúng về /chuong-trinh-hoc
    await page.goto(
      `${E2eRoutes.PRACTICE}?quizId=${quizId}&returnTo=${encodeURIComponent(E2eRoutes.CURRICULUM)}`,
      { waitUntil: 'domcontentloaded' },
    );
    const backToCurriculumBtn = page
      .locator('button')
      .filter({ hasText: /Quay lại Chặng học|Quay lại lộ trình học/i })
      .first();
    await expect(backToCurriculumBtn).toBeVisible({ timeout: 10000 });

    await backToCurriculumBtn.click();
    await page.waitForURL((url) => url.pathname.startsWith(E2eRoutes.CURRICULUM), {
      timeout: 10000,
    });
    tracker.expectNoErrors();
  });
});

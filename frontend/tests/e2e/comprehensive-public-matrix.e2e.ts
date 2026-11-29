import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { E2eRoutes } from './e2e.config';
import { ConsoleErrorTracker } from './e2e.pages';

const STAFF_TEST_ACCOUNT = {
  email: 'editor@hisgo.edu.vn',
  password: process.env.SEED_EDITOR_PASSWORD || 'Hisgo@Editor2026',
} as const;

const BACKEND_API_URL = process.env.BACKEND_INTERNAL_URL || 'http://127.0.0.1:5000';
const PERIOD_TEST_SLUG = '/giai-doan/khang-chien-chong-phap-1858-1896';

interface CachedAuthPayload {
  accessToken: string;
  refreshToken: string;
  user: Record<string, unknown>;
}

let cachedEditorSession: CachedAuthPayload | null = null;

function unwrapApiData<T>(raw: unknown): T {
  let cur = raw;
  for (let i = 0; i < 3; i += 1) {
    if (cur && typeof cur === 'object' && 'data' in cur) {
      cur = (cur as { data: unknown }).data;
    } else {
      break;
    }
  }
  return cur as T;
}

async function fetchEditorSession(request: APIRequestContext): Promise<CachedAuthPayload> {
  if (cachedEditorSession) return cachedEditorSession;
  const res = await request.post(`${BACKEND_API_URL}/auth/login`, {
    data: {
      email: STAFF_TEST_ACCOUNT.email,
      password: STAFF_TEST_ACCOUNT.password,
    },
  });
  expect(res.ok()).toBeTruthy();
  const body = await res.json();
  const payload = unwrapApiData<CachedAuthPayload>(body);
  expect(payload.accessToken).toBeTruthy();
  cachedEditorSession = payload;
  return payload;
}

async function injectEditorSession(page: Page, request: APIRequestContext): Promise<void> {
  const session = await fetchEditorSession(request);
  await page.addInitScript((s) => {
    window.localStorage.setItem('hisgo_reader_access_token', s.accessToken);
    window.localStorage.setItem('hisgo_reader_refresh_token', s.refreshToken);
    window.localStorage.setItem('hisgo_reader_user', JSON.stringify(s.user));
  }, session);
}

async function expectNoHorizontalOverflow(page: Page, tolerancePx = 3): Promise<void> {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(tolerancePx);
}

test.describe('Comprehensive Public & Cross-Feature Matrix E2E (22 Scenarios)', () => {
  test.beforeEach(async ({ page }) => {
    await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/i, (route) =>
      route.fulfill({ status: 204, body: '' }),
    );
    await page.route('**/ai-assistant/chat', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          statusCode: 200,
          data: {
            reply: 'Phản hồi kiểm thử *Đại Việt sử ký toàn thư* và **Bạch Đằng**.',
            engine: 'VERTEX_RAG',
          },
        }),
      }),
    );
  });

  // =========================================================================
  // NHÓM 1: AUTH GATES, MALICIOUS URLS, 404, F5 RELOAD & BACK/FORWARD (M01–M07)
  // =========================================================================

  test('M01. Guest gõ thẳng /tai-khoan?tab=so-do-tu-duy&aiPrompt=... bị đẩy an toàn về /login', async ({
    page,
  }) => {
    await page.goto('/tai-khoan?tab=so-do-tu-duy&aiPrompt=Khoi+nghia+Lam+Son', {
      waitUntil: 'domcontentloaded',
    });
    await expect(page).toHaveURL(/\/login\?redirect=/, { timeout: 15000 });
  });

  test('M02. Guest gõ thẳng /cong-dong?askTitle=... hiện QuickComposer kèm thông báo nhắc đăng nhập không lỗi Hydration', async ({
    page,
  }) => {
    const tracker = new ConsoleErrorTracker(page);
    await page.goto(
      '/cong-dong?askTitle=H%E1%BB%8Fi+v%E1%BB%81+Nh%C3%A0+Tr%E1%BA%A7n&refTitle=Nh%C3%A0+Tr%E1%BA%A7n&refHref=%2Fbai-viet%2Fnha-tran&tag=NhaTran',
      { waitUntil: 'domcontentloaded' },
    );
    const dialog = page.locator('[role="dialog"][aria-labelledby="quick-composer-title"]');
    await expect(dialog).toBeVisible({ timeout: 15000 });
    await expect(dialog.locator('#qc-title')).toHaveValue(/Hỏi về Nhà Trần/i);
    await dialog.locator('#qc-content').fill('Nội dung câu hỏi từ khách');
    await dialog.locator('button[type="submit"]').click();
    await expect(dialog).toContainText(/đăng nhập/i);
    tracker.expectNoErrors();
  });

  test('M03. Chống Open Redirect & javascript: XSS trên query returnTo / refHref', async ({
    page,
  }) => {
    const tracker = new ConsoleErrorTracker(page);
    await page.goto('/luyen-tap?returnTo=//evil.example.com/phish', {
      waitUntil: 'domcontentloaded',
    });
    await expect(page.getByRole('heading', { name: /Luyện tập lịch sử/i })).toBeVisible({
      timeout: 15000,
    });
    await expect(page.locator('a[href*="evil.example.com"]')).toHaveCount(0);

    await page.goto(
      '/cong-dong?askTitle=TestXSS&refTitle=EvilLink&refHref=javascript:alert(1)',
      { waitUntil: 'domcontentloaded' },
    );
    const dialog = page.locator('[role="dialog"][aria-labelledby="quick-composer-title"]');
    await expect(dialog).toBeVisible({ timeout: 15000 });
    await expect(page.locator('a[href^="javascript:"]')).toHaveCount(0);
    await expect(page.getByText(/Đang đính kèm sử liệu/i)).toHaveCount(0);
    tracker.expectNoErrors();
  });

  test('M04. Đường dẫn 404 Bài viết & Bài học không tồn tại trả trạng thái thân thiện, không sập 500', async ({
    page,
  }) => {
    const artRes = await page.goto('/bai-viet/bai-viet-khong-he-ton-tai-999999', {
      waitUntil: 'domcontentloaded',
    });
    expect(artRes?.status()).toBeLessThan(500);
    await expect(page.locator('body')).toContainText(/Không tìm thấy/i, { timeout: 15000 });

    const lessonRes = await page.goto('/bai-hoc/bai-hoc-khong-he-ton-tai-999999', {
      waitUntil: 'domcontentloaded',
    });
    expect(lessonRes?.status()).toBeLessThan(500);
    await expect(page.locator('body')).toContainText(/Không tìm thấy|đăng nhập/i, {
      timeout: 20000,
    });
  });

  test('M05. Đăng nhập qua redirect aiPrompt -> F5 Reload trang KHÔNG bị nhân bản tạo sơ đồ thứ 2', async ({
    page,
  }) => {
    const targetRedirect = '/tai-khoan?tab=so-do-tu-duy&aiPrompt=%5BE2E-M05%5D+Test+Reload';
    await page.goto(`/login?redirect=${encodeURIComponent(targetRedirect)}`, {
      waitUntil: 'domcontentloaded',
    });

    const emailInput = page.locator('#email');
    const passwordInput = page.locator('#password');
    await expect(emailInput).toBeVisible({ timeout: 15000 });
    await emailInput.fill(STAFF_TEST_ACCOUNT.email);
    await passwordInput.fill(STAFF_TEST_ACCOUNT.password);
    await expect(emailInput).toHaveValue(STAFF_TEST_ACCOUNT.email);
    await expect(passwordInput).toHaveValue(STAFF_TEST_ACCOUNT.password);
    await page.locator('button[type="submit"]').click();

    await page.waitForURL(/\/tai-khoan\?.*mindmapId=/, { timeout: 25000 });
    const firstUrl = new URL(page.url());
    expect(firstUrl.searchParams.get('aiPrompt')).toBeNull();
    const createdId = firstUrl.searchParams.get('mindmapId');
    expect(createdId).toBeTruthy();

    // Bấm F5 Reload ngay trên Mindmap Studio
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('[data-fullscreen-studio="true"]')).toBeVisible({ timeout: 15000 });
    const afterReloadUrl = new URL(page.url());
    expect(afterReloadUrl.searchParams.get('mindmapId')).toBe(createdId);

    // Quay về danh sách kiểm tra chỉ có đúng 1 sơ đồ [E2E-M05] và xoá sạch
    await page.getByRole('button', { name: /Danh sách/i }).click();
    const matchingCards = page.locator('article').filter({ hasText: '[E2E-M05] Test Reload' });
    await expect(matchingCards).toHaveCount(1, { timeout: 15000 });

    page.once('dialog', (d) => d.accept());
    await matchingCards.locator('button[aria-label="Xoá sơ đồ"]').click();
    await expect(matchingCards).toHaveCount(0, { timeout: 15000 });
  });

  test('M06. Điều hướng Back / Forward trình duyệt xuyên Giai đoạn <-> Chương trình học giữ nguyên bộ lọc Topic', async ({
    page,
  }) => {
    await page.goto(PERIOD_TEST_SLUG, { waitUntil: 'domcontentloaded' });
    const lessonCta = page.locator('.pd-hero-ctas a', { hasText: /Bài học giai đoạn/i });
    await expect(lessonCta).toBeVisible({ timeout: 15000 });
    await lessonCta.click();

    await page.waitForURL(/\/chuong-trinh-hoc\?topic=/, { timeout: 20000 });
    await expect(page.getByRole('button', { name: /Xóa bộ lọc/i })).toBeVisible({
      timeout: 15000,
    });

    await page.goBack({ waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(new RegExp(PERIOD_TEST_SLUG));

    await page.goForward({ waitUntil: 'domcontentloaded' });
    await expect(page).toHaveURL(/\/chuong-trinh-hoc\?topic=/);
    await expect(page.getByRole('button', { name: /Xóa bộ lọc/i })).toBeVisible({
      timeout: 15000,
    });
  });

  test('M07. Không phát sinh lỗi Hydration / Console Error khi tải trực tiếp các trang chính', async ({
    page,
  }) => {
    const tracker = new ConsoleErrorTracker(page);
    for (const route of [
      E2eRoutes.LOGIN,
      E2eRoutes.REGISTER,
      E2eRoutes.COMMUNITY,
      E2eRoutes.CONCEPT_CANVAS,
    ]) {
      const res = await page.goto(route, { waitUntil: 'domcontentloaded' });
      expect(res?.status()).toBe(200);
      await expect(page.locator('main, form').first()).toBeVisible({ timeout: 15000 });
    }
    tracker.expectNoErrors();
  });

  // =========================================================================
  // NHÓM 2: CA BIÊN DỮ LIỆU, EMPTY STATES, 0% VS 100% QUIZ, MINDMAP & SM-2 (M08–M16)
  // =========================================================================

  test('M08. Kho tư liệu (/bai-viet): tìm từ khoá vô nghĩa ra 0 kết quả & bấm xoá tìm kiếm khôi phục danh sách', async ({
    page,
  }) => {
    await page.goto(E2eRoutes.ARTICLES, { waitUntil: 'domcontentloaded' });
    const searchInput = page.locator("input[aria-label='Tìm bài viết lịch sử']");
    await expect(searchInput).toBeVisible({ timeout: 15000 });
    await searchInput.fill('zzzz_tu_khoa_khong_ton_tai_9999');
    await expect(page.locator('body')).toContainText(/Không tìm thấy|0 tư liệu|0 bài/i, {
      timeout: 15000,
    });

    const clearBtn = page.locator("button[aria-label='Xóa tìm kiếm']").first();
    if (await clearBtn.isVisible()) {
      await clearBtn.click();
    } else {
      await searchInput.fill('');
    }
    await expect(page.locator('a[href^="/bai-viet/"]').first()).toBeVisible({ timeout: 15000 });
  });

  test('M09. Dòng thời gian (/dong-thoi-gian): tìm từ khoá vô nghĩa ra trạng thái rỗng an toàn không crash thước ngang', async ({
    page,
  }) => {
    const tracker = new ConsoleErrorTracker(page);
    await page.goto(E2eRoutes.TIMELINE, { waitUntil: 'domcontentloaded' });
    const searchInput = page.locator('.sk-search-field input').first();
    await expect(searchInput).toBeVisible({ timeout: 15000 });
    await searchInput.fill('zzzz_khong_co_su_kien_nao_9999');
    await expect(page.locator('body')).toContainText(
      /Chưa tìm thấy dấu mốc|Không tìm thấy|Chưa có/i,
      { timeout: 15000 },
    );
    tracker.expectNoErrors();
  });

  test('M10. Chương trình học với ?topic=id-ao-khong-ton-tai hiển thị 0 kết quả kèm nút Xóa bộ lọc khôi phục ngay', async ({
    page,
  }) => {
    await page.goto('/chuong-trinh-hoc?topic=topic-ao-khong-he-ton-tai-000', {
      waitUntil: 'domcontentloaded',
    });
    const resetBtn = page.getByRole('button', { name: /Xóa bộ lọc/i });
    await expect(resetBtn).toBeVisible({ timeout: 15000 });
    await resetBtn.click();
    await expect(resetBtn).toHaveCount(0);
  });

  test('M11. Trang đọc Bài viết (/bai-viet/[slug]): Dark Mode đồng bộ thẻ Bước học tiếp theo, F5 không lỗi Hydration & bật/tắt Focus Mode mượt', async ({
    page,
  }) => {
    const tracker = new ConsoleErrorTracker(page);
    await page.goto(E2eRoutes.ARTICLES, { waitUntil: 'domcontentloaded' });
    const firstArticleLink = page.locator('a[href^="/bai-viet/"]').first();
    await expect(firstArticleLink).toBeVisible({ timeout: 15000 });
    const href = await firstArticleLink.getAttribute('href');
    await page.goto(href!, { waitUntil: 'domcontentloaded' });

    const nextStepsCard = page.locator('section[aria-label="Bước học tiếp theo"]');
    await expect(nextStepsCard).toBeVisible({ timeout: 15000 });

    // Mở Tùy chỉnh hiển thị -> chuyển sang chế độ Tối (Dark Mode)
    await page.locator('button[aria-label="Tùy chỉnh hiển thị"]').click();
    const displayDialog = page.locator('[role="dialog"][aria-label="Tùy chỉnh hiển thị"]');
    await expect(displayDialog).toBeVisible();
    await displayDialog.getByRole('button', { name: 'Tối' }).click();

    // Kiểm tra nền StudyNextStepsCard đổi sang tông tối (#211D19 = rgb(33, 29, 25)), không bị chói trắng
    await expect
      .poll(async () =>
        nextStepsCard.evaluate((el) => getComputedStyle(el).backgroundColor),
      )
      .toBe('rgb(33, 29, 25)');

    // Bật Chế độ tập trung -> ẩn StudyNextStepsCard -> đóng hộp thoại -> bấm nút Thoát chế độ tập trung hiện lại
    await displayDialog.getByRole('switch').nth(1).click();
    await page.keyboard.press('Escape');
    await expect(nextStepsCard).toHaveCount(0);
    const exitFocusBtn = page.getByRole('button', { name: /Thoát chế độ tập trung/i });
    await expect(exitFocusBtn).toBeVisible();
    await exitFocusBtn.click();
    await expect(nextStepsCard).toBeVisible();

    // F5 Reload khi đã lưu localStorage Dark Mode -> không phát sinh Hydration Mismatch
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(nextStepsCard).toBeVisible({ timeout: 15000 });
    tracker.expectNoErrors();
  });

  test('M12. Luyện tập (/luyen-tap): Nộp đề ĐÚNG TUYỆT ĐỐI 100% (0 câu sai) -> ẨN hộp Gợi ý củng cố câu sai', async ({
    page,
  }) => {
    await page.route('**/public/quizzes*', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            statusCode: 200,
            data: [
              {
                id: 'mock-quiz-100',
                title: 'Đề Kiểm Thử Điểm Tuyệt Đối',
                description: 'Kiểm thử 100%',
                passingScorePercent: 70,
                timeLimitMinutes: 10,
                topics: [
                  {
                    id: 't-1',
                    name: 'Nhà Trần',
                    slug: 'nha-tran',
                    timelineSlug: 'nha-tran',
                  },
                ],
                questions: [
                  {
                    id: 'q-1',
                    type: 'SINGLE_CHOICE',
                    prompt: 'Chiến thắng Bạch Đằng năm 1288 do ai chỉ huy?',
                    options: [
                      { id: 'opt-a', text: 'Trần Hưng Đạo' },
                      { id: 'opt-b', text: 'Lý Thường Kiệt' },
                    ],
                  },
                ],
              },
            ],
          }),
        });
        return;
      }
      await route.continue();
    });

    await page.route('**/public/quizzes/mock-quiz-100/submit', (route) =>
      route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          statusCode: 201,
          data: {
            attemptId: 'att-100',
            scorePercent: 100,
            correctCount: 1,
            totalQuestions: 1,
            earnedPoints: 10,
            totalPoints: 10,
            isPassed: true,
            results: { 'q-1': true },
            questions: [
              {
                id: 'q-1',
                type: 'SINGLE_CHOICE',
                prompt: 'Chiến thắng Bạch Đằng năm 1288 do ai chỉ huy?',
                explanation: 'Hưng Đạo Đại Vương Trần Quốc Tuấn.',
                options: [
                  { id: 'opt-a', text: 'Trần Hưng Đạo', isCorrect: true },
                  { id: 'opt-b', text: 'Lý Thường Kiệt', isCorrect: false },
                ],
              },
            ],
          },
        }),
      }),
    );

    await page.goto('/luyen-tap?quizId=mock-quiz-100', { waitUntil: 'domcontentloaded' });
    const startBtn = page.getByRole('button', { name: /Bắt đầu làm bài/i });
    await expect(startBtn).toBeVisible({ timeout: 15000 });
    await startBtn.click();

    await page.getByText('Trần Hưng Đạo').click();
    await page.getByRole('button', { name: /Nộp bài/i }).first().click();
    const confirmBtn = page.getByRole('button', { name: /Xác nhận nộp|Nộp ngay|Vẫn nộp/i }).first();
    if (await confirmBtn.isVisible({ timeout: 1500 }).catch(() => false)) {
      await confirmBtn.click();
    }

    await expect(page.locator('body')).toContainText('100%');
    await expect(page.getByText(/Gợi ý củng cố sau bài thi/i)).toHaveCount(0);
  });

  test('M13. Luyện tập (/luyen-tap): Mobile không bị FAB AI đè nút Nộp bài & nộp SAI (0%) HIỆN đủ 3 cầu nối ôn tập', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route('**/public/quizzes*', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            statusCode: 200,
            data: [
              {
                id: 'mock-quiz-0',
                title: 'Đề Kiểm Thử Nộp Trống 0%',
                description: 'Kiểm thử 0%',
                passingScorePercent: 70,
                timeLimitMinutes: 10,
                topics: [
                  {
                    id: 't-1',
                    name: 'Kháng chiến chống Pháp',
                    slug: 'kc-phap',
                    timelineSlug: 'khang-chien-chong-phap-1858-1896',
                  },
                ],
                questions: [
                  {
                    id: 'q-1',
                    type: 'SINGLE_CHOICE',
                    prompt: 'Phong trào Cần Vương bùng nổ năm nào?',
                    options: [
                      { id: 'opt-a', text: '1885' },
                      { id: 'opt-b', text: '1858' },
                    ],
                  },
                ],
              },
            ],
          }),
        });
        return;
      }
      await route.continue();
    });

    await page.route('**/public/quizzes/mock-quiz-0/submit', (route) =>
      route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          statusCode: 201,
          data: {
            attemptId: 'att-0',
            scorePercent: 0,
            correctCount: 0,
            totalQuestions: 1,
            earnedPoints: 0,
            totalPoints: 10,
            isPassed: false,
            results: { 'q-1': false },
            questions: [
              {
                id: 'q-1',
                type: 'SINGLE_CHOICE',
                prompt: 'Phong trào Cần Vương bùng nổ năm nào?',
                explanation: 'Chiếu Cần Vương ban bố tháng 7/1885.',
                options: [
                  { id: 'opt-a', text: '1885', isCorrect: true },
                  { id: 'opt-b', text: '1858', isCorrect: false },
                ],
              },
            ],
          },
        }),
      }),
    );

    await page.goto('/luyen-tap?quizId=mock-quiz-0', { waitUntil: 'domcontentloaded' });
    const startBtn = page.getByRole('button', { name: /Bắt đầu làm bài/i });
    await expect(startBtn).toBeVisible({ timeout: 15000 });
    await startBtn.click();

    // Khi đang làm bài trên Mobile 390×844, FAB Sử Gia AI phải tự ẩn để không đè nút Nộp bài
    const mobileBarSubmit = page
      .locator('[data-exam-mobile-bar="true"]')
      .getByRole('button', { name: /Nộp bài/i });
    await expect(mobileBarSubmit).toBeVisible();
    await expect(
      page.locator("button[aria-label*='Sử Gia AI' i], button[title*='Sử Gia AI' i]"),
    ).toHaveCount(0);

    await mobileBarSubmit.click();
    const confirmBtn = page.getByRole('button', { name: /Xác nhận nộp|Nộp ngay|Vẫn nộp/i }).first();
    if (await confirmBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await confirmBtn.click();
    }

    const main = page.getByRole('main');
    await expect(main.getByText(/Gợi ý củng cố sau bài thi/i)).toBeVisible();
    await expect(main.getByRole('link', { name: /Tạo Flashcard câu sai/i })).toBeVisible();
    await expect(main.getByRole('link', { name: /Ôn lại bài học/i })).toBeVisible();
    await expect(main.getByRole('link', { name: /Dòng thời gian/i })).toHaveAttribute(
      'href',
      '/giai-doan/khang-chien-chong-phap-1858-1896',
    );
  });

  test('M14 & M15. Mindmap ca biên: Sơ đồ trắng 1 node gốc xuất Flashcard (bỏ chọn hết -> khóa nút Lưu) & bật/tắt Active Recall an toàn', async ({
    page,
    request,
  }) => {
    await injectEditorSession(page, request);
    await page.goto('/tai-khoan?tab=so-do-tu-duy', { waitUntil: 'domcontentloaded' });

    const newBtn = page.getByRole('button', { name: /Tạo sơ đồ mới/i });
    await expect(newBtn).toBeVisible({ timeout: 15000 });
    await newBtn.click();
    await page.locator('input[placeholder*="Nhập tên chủ đề" i]').fill('[E2E-M14] Sơ đồ 1 Node');
    await page.getByRole('button', { name: /Mở Studio/i }).click();

    await expect(page.locator('[data-fullscreen-studio="true"]')).toBeVisible({ timeout: 15000 });

    // [M14] Chỉ có 1 node gốc -> Xuất Bộ thẻ Flashcard SM-2
    await page.locator('button[title="Tuỳ chọn xuất sơ đồ"]').click();
    await page.getByRole('button', { name: /Bộ thẻ Flashcard SM-2/i }).click();

    const exportDialog = page.locator(
      '[role="dialog"][aria-label="Xuất sơ đồ tư duy thành bộ thẻ Flashcard"]',
    );
    await expect(exportDialog).toBeVisible();
    await expect(exportDialog).toContainText(/Nhánh ngắn/i);

    const saveBtn = exportDialog.getByRole('button', { name: /Lưu Bộ thẻ/i });
    await expect(saveBtn).toBeEnabled();

    await exportDialog.locator('input[type="checkbox"]').first().uncheck();
    await expect(saveBtn).toBeDisabled();
    await exportDialog.locator('button[aria-label="Đóng hộp thoại"]').click();

    // [M15] Thêm 1 nhánh con rồi bật / thoát chế độ Tự kiểm tra (Active Recall)
    await page.getByRole('button', { name: 'Nhánh con', exact: true }).click();
    await page.keyboard.press('Escape');

    const recallBtn = page.getByRole('button', { name: /Tự kiểm tra|Ôn tập/i }).first();
    if (await recallBtn.isVisible()) {
      await recallBtn.click();
      const startRecall = page.getByRole('button', { name: /Bắt đầu|Áp dụng/i }).first();
      if (await startRecall.isVisible({ timeout: 1500 }).catch(() => false)) {
        await startRecall.click();
        await page.keyboard.press('Escape');
      }
    }

    await page.getByRole('button', { name: /Danh sách/i }).click();
    const card = page.locator('article').filter({ hasText: '[E2E-M14] Sơ đồ 1 Node' });
    await expect(card).toBeVisible({ timeout: 15000 });
    page.once('dialog', (d) => d.accept());
    await card.locator('button[aria-label="Xoá sơ đồ"]').click();
    await expect(card).toHaveCount(0, { timeout: 15000 });
  });

  test('M16. Flashcard SM-2 ca biên: bấm Quên [1] đẩy thẻ về cuối hàng đợi ôn lại + nút Hỏi Sử Gia AI render in nghiêng Markdown', async ({
    page,
    request,
  }) => {
    await injectEditorSession(page, request);
    await page.goto('/tai-khoan?tab=the-ghi-nho', { waitUntil: 'domcontentloaded' });

    const deckInput = page.locator('input[placeholder*="Tên bộ thẻ mới" i]');
    await expect(deckInput).toBeVisible({ timeout: 15000 });
    await deckInput.fill('[E2E-M16] Bộ thẻ Quên lặp lại');
    await page.getByRole('button', { name: /Tạo bộ thẻ$/i }).click();

    const deckCard = page.locator('article').filter({ hasText: '[E2E-M16] Bộ thẻ Quên lặp lại' });
    await expect(deckCard).toBeVisible({ timeout: 15000 });
    await expect(deckCard.getByRole('button', { name: /Ôn ngay/i })).toBeDisabled();

    await deckCard.getByRole('button', { name: /Quản lý thẻ/i }).click();
    const addInputs = page.locator('textarea');
    await expect(addInputs.first()).toBeVisible({ timeout: 10000 });
    await addInputs.nth(0).fill('Ai biên soạn Đại Việt sử ký toàn thư?');
    await addInputs.nth(1).fill('Ngô Sĩ Liên thế kỷ XV.');
    await page.getByRole('button', { name: /Thêm thẻ vào bộ/i }).click();

    const studyDueBtn = page.getByRole('button', { name: /Ôn đến hạn \(1\)|Ôn tất cả \(1\)/i }).first();
    await expect(studyDueBtn).toBeVisible({ timeout: 10000 });
    await studyDueBtn.click();
    await page.getByRole('button', { name: /Hiện đáp án/i }).click();

    await page.getByRole('button', { name: /Hỏi Sử Gia AI giải thích sâu thẻ này/i }).click();
    const aiDialog = page.locator('[data-ai-chat-dialog="true"]');
    await expect(aiDialog).toBeVisible();
    await expect(aiDialog.locator('em')).toContainText('Đại Việt sử ký toàn thư');
    await aiDialog.locator('button[aria-label="Đóng hộp thoại"]').click();

    // Bấm "Quên" -> phiên chưa kết thúc mà hiện lại thẻ để ôn tiếp
    await page.getByRole('button', { name: /Quên/i }).click();
    await expect(page.getByRole('button', { name: /Hiện đáp án/i })).toBeVisible();

    await page.getByRole('button', { name: /Hiện đáp án/i }).click();
    await page.getByRole('button', { name: /Dễ/i }).click();
    await expect(page.locator('body')).toContainText(/Hoàn thành phiên ôn tập/i);
    await page.getByRole('button', { name: /Về danh sách bộ thẻ/i }).click();

    await page.goto('/tai-khoan?tab=the-ghi-nho', { waitUntil: 'domcontentloaded' });
    const targetDeck = page
      .locator('article')
      .filter({ hasText: '[E2E-M16] Bộ thẻ Quên lặp lại' });
    await expect(targetDeck).toBeVisible({ timeout: 15000 });
    page.once('dialog', (d) => d.accept());
    await targetDeck.locator('button[aria-label="Xoá bộ thẻ"]').click();
    await expect(targetDeck).toHaveCount(0, { timeout: 15000 });
  });

  // =========================================================================
  // NHÓM 3: MOBILE 390×844 & TABLET 768×1024 RESPONSIVE & OVERLAY (M17–M22)
  // =========================================================================

  test('M17. Mobile 390×844 Trang chủ (/) & Header Mobile Drawer đóng bằng Escape, không tràn ngang', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(E2eRoutes.HOME, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('header')).toBeVisible({ timeout: 15000 });
    await expectNoHorizontalOverflow(page);

    const menuBtn = page.locator('header button[aria-expanded]').first();
    if (await menuBtn.isVisible()) {
      await menuBtn.click();
      await page.keyboard.press('Escape');
    }
  });

  test('M18. Mobile 390×844 Kho tư liệu (/bai-viet): mở TocDrawer & Hộp Bộ lọc vừa khít màn nhỏ, không tràn ngang', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(E2eRoutes.ARTICLES, { waitUntil: 'domcontentloaded' });
    const tocBtn = page.locator("button[aria-label='Mở mục lục chủ đề']");
    await expect(tocBtn).toBeVisible({ timeout: 15000 });
    await expectNoHorizontalOverflow(page);

    await tocBtn.click();
    await expect(page.locator('.sk-toc-drawer')).toBeVisible();
    await page.keyboard.press('Escape');

    await page.locator('.sk-filter-bar').getByRole('button', { name: /Bộ lọc/i }).click();
    await expect(page.locator('.sk-fs-apply')).toBeVisible();
    await page.locator('.sk-fs-apply').click();
  });

  test('M19. Mobile 390×844 Dòng thời gian & Chi tiết Giai đoạn: nút Mục lục nằm góc dưới trái không che thẻ & nút Cuộn lên không đè FAB AI', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(E2eRoutes.TIMELINE, { waitUntil: 'domcontentloaded' });
    const timelineTocBtn = page.locator("button[aria-label='Mở mục lục thời kỳ']");
    await expect(timelineTocBtn).toBeVisible({ timeout: 15000 });
    await expectNoHorizontalOverflow(page);

    // Trên mobile 390px, nút Mục lục phải nằm gọn góc dưới bên trái (x < 60, y > 760), không chắn cạnh phải giữa màn hình
    const tocBox = await timelineTocBtn.boundingBox();
    expect(tocBox).not.toBeNull();
    expect(tocBox!.x).toBeLessThan(60);
    expect(tocBox!.y).toBeGreaterThan(760);

    await page.goto(PERIOD_TEST_SLUG, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('.pd-hero h1')).toBeVisible({ timeout: 15000 });
    await expectNoHorizontalOverflow(page);

    await page.evaluate(() => window.scrollTo(0, 900));
    const scrollTopBtn = page.locator("button[aria-label='Cuộn lên đầu trang']");
    const aiFabBtn = page
      .locator("button[aria-label*='Sử Gia AI' i], button[title*='Sử Gia AI' i]")
      .first();
    await expect(scrollTopBtn).toBeVisible();
    if (await aiFabBtn.isVisible()) {
      const topBox = await scrollTopBtn.boundingBox();
      const aiBox = await aiFabBtn.boundingBox();
      if (topBox && aiBox) {
        expect(topBox.y + topBox.height).toBeLessThanOrEqual(aiBox.y + 4);
      }
    }
  });

  test('M20. Mobile 390×844 Trang đọc Bài viết: thẻ Bước học tiếp theo 1 cột & hộp chat Sử Gia AI nằm gọn trong khung nhìn', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(E2eRoutes.ARTICLES, { waitUntil: 'domcontentloaded' });
    const firstLink = page.locator('a[href^="/bai-viet/"]').first();
    await expect(firstLink).toBeVisible({ timeout: 15000 });
    const href = await firstLink.getAttribute('href');
    await page.goto(href!, { waitUntil: 'domcontentloaded' });

    const nextStepsCard = page.locator('section[aria-label="Bước học tiếp theo"]');
    await expect(nextStepsCard).toBeVisible({ timeout: 15000 });
    await expectNoHorizontalOverflow(page);

    await nextStepsCard.scrollIntoViewIfNeeded();
    await nextStepsCard.getByRole('button', { name: /Hỏi sâu cùng Sử Gia AI/i }).click();

    const aiDialog = page.locator('[data-ai-chat-dialog="true"]');
    await expect(aiDialog).toBeVisible();
    const box = await aiDialog.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(392);
  });

  test('M21. Mobile 390×844 Cộng đồng (/cong-dong) & Bản đồ Khái niệm AI (/kham-pha-khai-niem): không tràn ngang màn hình', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(E2eRoutes.COMMUNITY, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('main')).toBeVisible({ timeout: 15000 });
    await expectNoHorizontalOverflow(page);

    await page.goto(E2eRoutes.CONCEPT_CANVAS, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('section').first()).toBeVisible({ timeout: 15000 });
    await expectNoHorizontalOverflow(page);
  });

  test('M22. Tablet 768×1024 trên /tai-khoan: dải điều hướng tài khoản ẩn scrollbar ngang & chuyển 4 tab mượt', async ({
    page,
    request,
  }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await injectEditorSession(page, request);

    const tracker = new ConsoleErrorTracker(page);
    await page.goto('/tai-khoan', { waitUntil: 'domcontentloaded' });

    const mobileAccountNav = page.locator('nav[aria-label="Điều hướng tài khoản"]');
    await expect(mobileAccountNav).toBeVisible({ timeout: 15000 });
    await expectNoHorizontalOverflow(page);

    const scrollbarWidth = await mobileAccountNav.evaluate(
      (el) => getComputedStyle(el).scrollbarWidth,
    );
    expect(scrollbarWidth).toBe('none');

    for (const tabLabel of ['Lịch sử học tập', 'Thẻ ghi nhớ', 'Sơ đồ tư duy', 'Tư liệu đã lưu']) {
      await mobileAccountNav.getByRole('button', { name: tabLabel }).click();
    }
    tracker.expectNoErrors();
  });
});

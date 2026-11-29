import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

const STAFF_TEST_ACCOUNT = {
  email: 'editor@hisgo.edu.vn',
  password: process.env.SEED_EDITOR_PASSWORD || 'Hisgo@Editor2026',
} as const;

const BACKEND_API_URL = process.env.BACKEND_INTERNAL_URL || 'http://127.0.0.1:5000';

const TINY_PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
);

const TINY_MP4_BUFFER = Buffer.from('00000018667479706d703432', 'hex');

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

async function injectEditorSession(page: Page, request: APIRequestContext): Promise<void> {
  const res = await request.post(`${BACKEND_API_URL}/auth/login`, {
    data: {
      email: STAFF_TEST_ACCOUNT.email,
      password: STAFF_TEST_ACCOUNT.password,
    },
  });
  expect(res.ok()).toBeTruthy();
  const payload = unwrapApiData<{
    accessToken: string;
    refreshToken: string;
    user: Record<string, unknown>;
  }>(await res.json());

  await page.addInitScript((s) => {
    window.localStorage.setItem('hisgo_reader_access_token', s.accessToken);
    window.localStorage.setItem('hisgo_reader_refresh_token', s.refreshToken);
    window.localStorage.setItem('hisgo_reader_user', JSON.stringify(s.user));
  }, payload);
}

async function mockMediaUploads(page: Page): Promise<void> {
  await page.route('**/upload/image', (route) =>
    route.fulfill({
      status: 201,
      contentType: 'application/json',
      body: JSON.stringify({
        statusCode: 201,
        data: { url: '/uploads/images/mock-cms-audit.png' },
      }),
    }),
  );
  await page.route('**/upload/video', (route) =>
    route.fulfill({
      status: 201,
      contentType: 'application/json',
      body: JSON.stringify({
        statusCode: 201,
        data: { url: '/uploads/videos/mock-cms-audit.mp4' },
      }),
    }),
  );
  await page.route('**/uploads/images/**', (route) =>
    route.fulfill({ status: 200, contentType: 'image/png', body: TINY_PNG_BUFFER }),
  );
  await page.route('**/uploads/videos/**', (route) =>
    route.fulfill({ status: 200, contentType: 'video/mp4', body: TINY_MP4_BUFFER }),
  );
}

function attachConsoleErrorCollector(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    errors.push(err.message);
  });
  return errors;
}

test.describe('CMS All Blocks Comprehensive Audit (Zero Console Errors)', () => {
  test.beforeEach(async ({ page }) => {
    await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/i, (route) =>
      route.fulfill({ status: 204, body: '' }),
    );
  });

  test('CMS01. /lessons/create: Thêm & tương tác toàn bộ khối CMS + Cột Thuộc tính + Xem trước không có lỗi console', async ({
    page,
    request,
  }) => {
    const errors = attachConsoleErrorCollector(page);
    await injectEditorSession(page, request);
    await mockMediaUploads(page);

    await page.goto('/lessons/create', { waitUntil: 'domcontentloaded' });
    const lessonContentTab = page.getByRole('button', { name: /^Nội dung\b/i }).first();
    await expect(lessonContentTab).toBeVisible({ timeout: 30000 });
    await lessonContentTab.click();

    // 1. Khối Phim tư liệu (VIDEO): kiểm tra radio, đổi đủ 4 loại mốc & Cột Thuộc tính
    await page.getByRole('button', { name: 'Phim tư liệu', exact: true }).click();
    const videoEditor = page.getByTestId('video-block-editor').first();
    await expect(videoEditor).toBeVisible();

    await videoEditor.locator('input[type="file"]').setInputFiles({
      name: 'tu-lieu-lich-su.mp4',
      mimeType: 'video/mp4',
      buffer: TINY_MP4_BUFFER,
    });

    await videoEditor.getByRole('button', { name: /\+ Câu hỏi tại/i }).click();
    const cp0 = page.getByTestId('video-checkpoint-editor-0');
    await expect(cp0).toBeVisible();

    // Bấm radio chọn đáp án B rồi quay lại A + thêm phương án C (bắt lỗi controlled/uncontrolled)
    await cp0.getByRole('radio', { name: /phương án B/i }).click();
    await cp0.getByRole('radio', { name: /phương án A/i }).click();
    await cp0.getByRole('button', { name: /Thêm phương án/i }).click();
    await cp0.getByRole('radio', { name: /phương án C/i }).click();
    await cp0.locator('textarea').first().fill('Chiến thắng Bạch Đằng diễn ra năm nào?');

    // Chuyển qua lại các loại mốc trong dropdown: Đúng/Sai -> Điền khuyết -> Chú giải -> Trắc nghiệm
    const modeSelect = cp0.getByLabel('Loại mốc 1');
    await modeSelect.selectOption('TRUE_FALSE');
    await cp0.getByRole('button', { name: 'Sai', exact: true }).click();
    await modeSelect.selectOption('FILL_IN_BLANK');
    await cp0.getByPlaceholder(/Đáp án chấp nhận/i).fill('938, năm 938');
    await modeSelect.selectOption('NOTE');
    await cp0.getByPlaceholder(/Tiêu đề chú giải/i).fill('Chiến thuật cọc ngầm');
    await modeSelect.selectOption('SINGLE_CHOICE');

    // Thu gọn rồi mở lại Accordion
    await cp0.getByRole('button', { name: 'Thu gọn', exact: true }).click();
    await expect(cp0.getByLabel('Loại mốc 1')).toHaveCount(0);

    // Kiểm tra Cột Thuộc tính cho Video (Cắt đoạn & Mục lục)
    const videoInspector = page.getByTestId('video-inspector-panel');
    if (!(await videoInspector.isVisible())) {
      await page.getByRole('button', { name: /Thuộc tính/i }).first().click();
    }
    await expect(videoInspector).toBeVisible();
    await videoInspector.getByRole('button', { name: /Thêm/i }).click();

    // 2. Khối Hình ảnh (IMAGE): upload + Hotspots + Cột Thuộc tính
    await page.getByRole('button', { name: 'Hình ảnh', exact: true }).click();
    await page.locator('input[type="file"][accept="image/*"]').first().setInputFiles({
      name: 'ban-do.png',
      mimeType: 'image/png',
      buffer: TINY_PNG_BUFFER,
    });
    await page.getByRole('button', { name: 'Ghim điểm nóng', exact: true }).click();
    await page
      .locator('[title*="Bấm trực tiếp lên ảnh để đặt điểm ghim"]')
      .click({ position: { x: 35, y: 35 } });
    await expect(page.getByTestId('image-hotspot-editor-0')).toBeVisible();

    // 3. Khối Bảng so sánh (COMPARISON_TABLE): cấu hình qua Cột Thuộc tính
    await page.getByRole('button', { name: 'Bảng so sánh', exact: true }).click();
    const cmpInspector = page.getByTestId('comparison-inspector-panel');
    await expect(cmpInspector).toBeVisible();
    await cmpInspector.getByRole('switch', { name: 'Bật Tự kiểm tra (Ẩn/Lật ô)' }).click();
    await cmpInspector.getByRole('switch', { name: 'Lọc & nổi bật khác biệt' }).click();

    // 4. Thêm nhanh các khối còn lại trong thư viện (qua data-testid btn-block-*) để xác minh không khối nào lỗi render
    const otherBlockTypes = [
      'HEADING',
      'QUOTE',
      'CALLOUT',
      'TIMELINE',
      'CHARACTER',
      'MAP',
      'QUIZ',
      'DIVIDER',
      'SECTION_ROW',
    ];
    for (const blockType of otherBlockTypes) {
      const btn = page.getByTestId(`btn-block-${blockType}`);
      if (await btn.isVisible()) {
        await btn.click();
      }
    }

    // 5. Chuyển sang Xem trước kiểm tra toàn trang
    await page.getByRole('button', { name: 'Xem trước', exact: true }).click();
    await expect(page.getByTestId('interactive-comparison-block').first()).toBeVisible();

    expect(errors, `Phát hiện lỗi console/pageerror trên /lessons/create: ${errors.join('\n')}`).toEqual([]);
  });

  test('CMS02. /articles/create: Khối Phim tư liệu (đổi radio câu hỏi + Ngân hàng) & Bảng so sánh không có lỗi controlled/uncontrolled', async ({
    page,
    request,
  }) => {
    const errors = attachConsoleErrorCollector(page);
    await injectEditorSession(page, request);
    await mockMediaUploads(page);

    await page.goto('/articles/create', { waitUntil: 'domcontentloaded' });

    const contentTab = page.getByRole('button', { name: /^Nội dung\b/i }).first();
    await expect(contentTab).toBeVisible({ timeout: 30000 });
    await contentTab.click();

    await page.getByRole('button', { name: 'Phim tư liệu', exact: true }).click();
    const videoEditor = page.getByTestId('video-block-editor').first();
    await expect(videoEditor).toBeVisible({ timeout: 10000 });

    await videoEditor.locator('input[type="file"]').setInputFiles({
      name: 'tu-lieu-bai-viet.mp4',
      mimeType: 'video/mp4',
      buffer: TINY_MP4_BUFFER,
    });

    await videoEditor.getByRole('button', { name: /\+ Câu hỏi tại/i }).click();
    const cp0 = page.getByTestId('video-checkpoint-editor-0');
    await expect(cp0).toBeVisible();

    // Tái hiện chính xác thao tác bấm radio gây lỗi trước đó trên /articles/create
    await cp0.getByRole('radio', { name: /phương án B/i }).click();
    await cp0.getByRole('radio', { name: /phương án A/i }).click();
    await cp0.getByRole('button', { name: /Thêm phương án/i }).click();
    await cp0.getByRole('radio', { name: /phương án C/i }).click();

    await page.getByRole('button', { name: 'Xem trước', exact: true }).click();
    await expect(page.locator('[data-testid^="interactive-video-island-"]')).toBeVisible();

    expect(errors, `Phát hiện lỗi console/pageerror trên /articles/create: ${errors.join('\n')}`).toEqual([]);
  });
});

import { expect, test, type Page } from '@playwright/test';
import { injectE2eStaffSession } from './e2e.auth-helper';

const TINY_PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
);

const TINY_MP4_BUFFER = Buffer.from('00000018667479706d703432', 'hex');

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

async function ensureImageInspectorVisible(page: Page) {
  const imgInspector = page.getByTestId('image-inspector-panel');
  if (!(await imgInspector.isVisible())) {
    await page.getByRole('button', { name: /Thuộc tính/i }).first().click();
  }
  await expect(imgInspector).toBeVisible();
  return imgInspector;
}

async function insertInteractiveVideoViaUnifiedMedia(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Hình ảnh & Tư liệu', exact: true }).click();
  const imgInspector = await ensureImageInspectorVisible(page);
  await imgInspector.getByRole('button', { name: 'Video', exact: true }).click();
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
    await injectE2eStaffSession(page, request);
    await mockMediaUploads(page);

    await page.goto('/lessons/create', { waitUntil: 'domcontentloaded' });
    const lessonContentTab = page.getByRole('button', { name: /^Nội dung\b/i }).first();
    await expect(lessonContentTab).toBeVisible({ timeout: 30000 });
    await lessonContentTab.click();

    // 1. Khối Phim tư liệu (VIDEO): mở từ khối Hình ảnh & Tư liệu -> Thuộc tính -> Video
    await insertInteractiveVideoViaUnifiedMedia(page);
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

    // Chuyển qua lại các loại mốc trong nhóm pill: Đúng/Sai -> Điền khuyết -> Chú giải -> Trắc nghiệm
    const modeGroup = cp0.getByRole('group', { name: 'Loại mốc 1' });
    await modeGroup.getByRole('button', { name: 'Đúng / Sai', exact: true }).click();
    await cp0.getByRole('button', { name: 'Sai', exact: true }).click();
    await modeGroup.getByRole('button', { name: 'Điền khuyết', exact: true }).click();
    await cp0.getByPlaceholder(/Đáp án chấp nhận/i).fill('938, năm 938');
    await modeGroup.getByRole('button', { name: 'Thẻ chú giải sử liệu', exact: true }).click();
    await cp0.getByPlaceholder(/Tiêu đề chú giải/i).fill('Chiến thuật cọc ngầm');
    await modeGroup.getByRole('button', { name: 'Trắc nghiệm 1 đáp án', exact: true }).click();

    // Thu gọn rồi mở lại Accordion
    await cp0.getByRole('button', { name: 'Thu gọn', exact: true }).click();
    await expect(modeGroup).toHaveCount(0);

    // Kiểm tra Cột Thuộc tính cho Video (Cắt đoạn & Mục lục)
    const videoInspector = page.getByTestId('video-inspector-panel');
    if (!(await videoInspector.isVisible())) {
      await page.getByRole('button', { name: /Thuộc tính/i }).first().click();
    }
    await expect(videoInspector).toBeVisible();
    await videoInspector.getByRole('button', { name: /Thêm/i }).click();

    // 2. Khối Hình ảnh & Tư liệu (IMAGE): upload + Hotspots + Cột Thuộc tính
    await page.getByRole('button', { name: 'Hình ảnh & Tư liệu', exact: true }).click();
    await page.locator('input[type="file"][accept*="image/"]').first().setInputFiles({
      name: 'ban-do.png',
      mimeType: 'image/png',
      buffer: TINY_PNG_BUFFER,
    });
    const imgInspector = await ensureImageInspectorVisible(page);
    await imgInspector.getByRole('button', { name: 'Điểm nóng', exact: true }).click();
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
      'FAQ',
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

  test('CMS02. /articles/create: Khối Hình ảnh & Tư liệu (chế độ Video — đổi radio câu hỏi + Ngân hàng) & Bảng so sánh không có lỗi controlled/uncontrolled', async ({
    page,
    request,
  }) => {
    const errors = attachConsoleErrorCollector(page);
    await injectE2eStaffSession(page, request);
    await mockMediaUploads(page);

    await page.goto('/articles/create', { waitUntil: 'domcontentloaded' });

    const contentTab = page.getByRole('button', { name: /^Nội dung\b/i }).first();
    await expect(contentTab).toBeVisible({ timeout: 30000 });
    await contentTab.click();

    await insertInteractiveVideoViaUnifiedMedia(page);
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

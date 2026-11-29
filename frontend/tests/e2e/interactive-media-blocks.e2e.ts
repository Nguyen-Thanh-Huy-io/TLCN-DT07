import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

const STAFF_TEST_ACCOUNT = {
  email: 'editor@hisgo.edu.vn',
  password: process.env.SEED_EDITOR_PASSWORD || 'Hisgo@Editor2026',
} as const;

const BACKEND_API_URL = process.env.BACKEND_INTERNAL_URL || 'http://127.0.0.1:5000';

// 1x1 transparent PNG buffer để test upload file thật từ trình duyệt mà không rác Cloudinary
const TINY_PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
);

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

test.describe('Interactive Media Blocks (VIDEO Checkpoints & IMAGE Hotspots / Before-After)', () => {
  test.beforeEach(async ({ page }) => {
    await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/i, (route) =>
      route.fulfill({ status: 204, body: '' }),
    );
  });

  test('IM01. CMS Lesson Editor: Tải file Video & Ảnh lên mở khoá gắn Mốc câu hỏi, Ghim điểm nóng Hotspots & Xem trước trực tiếp', async ({
    page,
    request,
  }) => {
    await injectEditorSession(page, request);

    await page.route('**/upload/image', (route) =>
      route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          statusCode: 201,
          data: { url: '/uploads/images/mock-bach-dang-map.png' },
        }),
      }),
    );

    await page.route('**/upload/video', (route) =>
      route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          statusCode: 201,
          data: { url: '/uploads/videos/mock-bach-dang-938.mp4' },
        }),
      }),
    );

    await page.route('**/uploads/images/**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'image/png',
        body: TINY_PNG_BUFFER,
      }),
    );

    await page.goto('/lessons/create', { waitUntil: 'domcontentloaded' });
    const contentTabBtn = page.getByRole('button', { name: /^Nội dung\b/i });
    await expect(contentTabBtn).toBeVisible({ timeout: 15000 });
    await contentTabBtn.click();

    // 1. Thêm khối VIDEO ("Phim tư liệu") và tải tệp MP4 -> mở thanh gắn mốc câu hỏi tại giây hiện tại
    await page.getByRole('button', { name: 'Phim tư liệu', exact: true }).click();
    const videoEditor = page.getByTestId('video-block-editor');
    await expect(videoEditor).toBeVisible();

    await videoEditor.locator('input[type="file"]').setInputFiles({
      name: 'chien-thang-bach-dang.mp4',
      mimeType: 'video/mp4',
      buffer: Buffer.from('00000018667479706d703432', 'hex'),
    });

    const addQuizAtSecBtn = videoEditor.getByRole('button', { name: /\+ Câu hỏi tại/i });
    await expect(addQuizAtSecBtn).toBeVisible();
    await addQuizAtSecBtn.click();

    const cpEditor = page.getByTestId('video-checkpoint-editor-0');
    await expect(cpEditor).toBeVisible();
    await expect(cpEditor.getByText(/Bắt buộc trả lời đúng để xem tiếp/i)).toBeVisible();
    await cpEditor.locator('textarea').first().fill('Ai lãnh đạo chiến thắng Bạch Đằng năm 938?');

    // 2. Thêm khối IMAGE ("Hình ảnh") và tải tệp PNG -> mở Studio 3 chế độ (Hotspots & Xưa ⇄ Nay)
    await page.getByRole('button', { name: 'Hình ảnh', exact: true }).click();
    const imgFileInputs = page.locator('input[type="file"][accept="image/*"]');
    await imgFileInputs.first().setInputFiles({
      name: 'luoc-do-bach-dang.png',
      mimeType: 'image/png',
      buffer: TINY_PNG_BUFFER,
    });

    const hotspotModeBtn = page.getByRole('button', { name: /Ghim điểm nóng \(Hotspots\)/i });
    await expect(hotspotModeBtn).toBeVisible();
    await hotspotModeBtn.click();

    // Bấm lên khung ảnh để thả điểm nóng số 1
    await page
      .locator('[title*="Bấm trực tiếp lên vị trí bất kỳ trên ảnh"]')
      .click({ position: { x: 40, y: 40 } });

    const hotspotEditor = page.getByTestId('image-hotspot-editor-0');
    await expect(hotspotEditor).toBeVisible();
    await hotspotEditor
      .locator('input[type="text"]')
      .first()
      .fill('Trận địa cọc ngầm cửa Nam Triệu');

    // 3. Chuyển sang tab "Xem trước" ngay trong CMS -> kiểm chứng cả 2 Island Video & Ảnh tương tác hoạt động trực tiếp
    await page.getByRole('button', { name: 'Xem trước', exact: true }).click();
    await expect(page.locator('[data-testid^="interactive-video-island-"]')).toContainText(
      'Đã qua 0/1 mốc',
    );
    await expect(page.getByTestId('image-hotspot-detail-card')).toContainText(
      'Trận địa cọc ngầm cửa Nam Triệu',
    );
  });

  test('IM02. Trang đọc Bài học (/bai-hoc/[slug]): Popup câu hỏi bắt buộc trên Video + lưu sessionStorage qua F5 + Ảnh Hotspots, Xưa-Nay & Lightbox', async ({
    page,
    request,
  }) => {
    await injectEditorSession(page, request);

    await page.route('**/uploads/images/**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'image/png',
        body: TINY_PNG_BUFFER,
      }),
    );

    await page.route('**/learning-paths*', (route) => {
      if (route.request().method() === 'GET') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ statusCode: 200, data: [] }),
        });
      }
      return route.continue();
    });

    await page.route('**/me/learning/lessons/bai-hoc-media-tuong-tac-e2e*', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          statusCode: 200,
          data: {
            lesson: {
              id: 'lesson-im-e2e',
              title: 'Chiến thắng Bạch Đằng năm 938 (Media Tương tác)',
              slug: 'bai-hoc-media-tuong-tac-e2e',
              description: 'Bài học kiểm thử Video mốc câu hỏi & Ảnh Hotspots / Xưa-Nay',
              topicId: 'topic-ngo-quyen',
              difficulty: 'MEDIUM',
              status: 'PUBLISHED',
              estimatedReadMinutes: 5,
              content: [
                {
                  id: 'vid-im-1',
                  type: 'VIDEO',
                  src: '/uploads/videos/bach-dang-938.mp4',
                  sourceType: 'UPLOAD',
                  caption: 'Phim tư liệu tái hiện trận Bạch Đằng 938',
                  startSeconds: 2,
                  endSeconds: 120,
                  chapters: [{ id: 'ch-1', atSeconds: 2, title: 'Bố trí trận địa cọc' }],
                  checkpoints: [
                    {
                      id: 'cp-im-1',
                      atSeconds: 5,
                      kind: 'QUIZ',
                      requiredToContinue: true,
                      question: {
                        id: 'q-im-1',
                        type: 'SINGLE_CHOICE',
                        prompt: 'Ai là người chỉ huy trận Bạch Đằng năm 938?',
                        explanation: 'Ngô Quyền đánh tan quân Nam Hán trên sông Bạch Đằng.',
                        options: [
                          { id: 'opt-nq', text: 'Ngô Quyền', isCorrect: true },
                          { id: 'opt-lh', text: 'Lê Hoàn', isCorrect: false },
                        ],
                      },
                    },
                    {
                      id: 'cp-im-2',
                      atSeconds: 15,
                      kind: 'NOTE',
                      noteTitle: 'Ý nghĩa lịch sử',
                      noteBody: 'Chấm dứt hơn một thiên niên kỷ Bắc thuộc.',
                    },
                  ],
                },
                {
                  id: 'img-im-hotspots',
                  type: 'IMAGE',
                  src: '/uploads/images/luoc-do-bach-dang.png',
                  sourceType: 'UPLOAD',
                  interactionMode: 'HOTSPOTS',
                  frameStyle: 'MUSEUM',
                  yearLabel: 'Cuối năm 938',
                  credit: 'Bảo tàng Lịch sử Quốc gia',
                  caption: 'Lược đồ bố trí bãi cọc ngầm cửa sông Bạch Đằng',
                  enableLightbox: true,
                  hotspots: [
                    {
                      id: 'hs-im-1',
                      xPercent: 45,
                      yPercent: 50,
                      title: 'Bãi cọc gỗ bịt sắt',
                      description: 'Đóng ngầm dưới lòng sông đón lúc thuỷ triều rút.',
                      articleSlug: 'ngo-quyen',
                      articleTitle: 'Ngô Quyền',
                    },
                  ],
                },
                {
                  id: 'img-im-ba',
                  type: 'IMAGE',
                  src: '/uploads/images/bach-dang-xua.png',
                  sourceType: 'UPLOAD',
                  interactionMode: 'BEFORE_AFTER',
                  enableLightbox: true,
                  beforeAfter: {
                    compareSrc: '/uploads/images/bach-dang-nay.png',
                    beforeLabel: 'Tư liệu xưa',
                    afterLabel: 'Di tích ngày nay',
                    initialPositionPercent: 50,
                  },
                },
              ],
            },
          },
        }),
      }),
    );

    await page.goto('/bai-hoc/bai-hoc-media-tuong-tac-e2e', { waitUntil: 'domcontentloaded' });

    // 1. Kiểm tra khối VIDEO tương tác
    const videoIsland = page.getByTestId('interactive-video-island-vid-im-1');
    await expect(videoIsland).toBeVisible({ timeout: 15000 });
    await expect(videoIsland).toContainText('Đã qua 0/2 mốc');
    await expect(videoIsland).toContainText('00:02 – 02:00');

    // Bấm Mốc 1 (00:05) -> hiện câu hỏi bắt buộc (KHÔNG có nút Bỏ qua)
    await videoIsland.getByRole('button', { name: /Mốc 1 · 00:05/i }).click();
    const popup = page.getByTestId('video-checkpoint-popup-cp-im-1');
    await expect(popup).toBeVisible();
    await expect(popup.getByRole('button', { name: /Bỏ qua/i })).toHaveCount(0);

    // Chọn đáp án SAI trước -> hiện thông báo chưa chính xác & bắt thử lại (chưa có nút Tiếp tục phát video)
    await popup.getByText('Lê Hoàn').click();
    await popup.getByRole('button', { name: /Kiểm tra đáp án/i }).click();
    await expect(popup).toContainText(/Chưa chính xác/i);
    await expect(popup.getByRole('button', { name: /Tiếp tục phát video/i })).toHaveCount(0);

    // Thử lại và chọn đáp án ĐÚNG -> mở khoá nút Tiếp tục phát video & tăng tiến độ lên 1/2
    await popup.getByRole('button', { name: /Thử lại câu này/i }).click();
    await popup.getByText('Ngô Quyền').click();
    await popup.getByRole('button', { name: /Kiểm tra đáp án/i }).click();
    await popup.getByRole('button', { name: /Tiếp tục phát video/i }).click();
    await expect(videoIsland).toContainText('Đã qua 1/2 mốc');

    // 2. Kiểm tra khối IMAGE Hotspots + Lightbox kính lúp
    const hotspotIsland = page.getByTestId('interactive-image-island-img-im-hotspots');
    await expect(hotspotIsland).toBeVisible();
    await expect(hotspotIsland).toContainText('Bảo tàng Lịch sử Quốc gia');
    await expect(page.getByTestId('image-hotspot-detail-card')).toContainText(
      'Bãi cọc gỗ bịt sắt',
    );
    await expect(
      page.getByTestId('image-hotspot-detail-card').getByRole('link', { name: /Ngô Quyền/i }),
    ).toHaveAttribute('href', '/bai-viet/ngo-quyen');

    await hotspotIsland.getByRole('button', { name: /Phóng to soi chi tiết/i }).click();
    const lightbox = page.getByTestId('interactive-image-lightbox');
    await expect(lightbox).toBeVisible();
    await lightbox.getByRole('button', { name: 'Phóng to ảnh' }).click();
    await expect(lightbox).toContainText('175%');
    await page.keyboard.press('Escape');
    await expect(lightbox).toHaveCount(0);

    // 3. Kiểm tra khối IMAGE Thanh trượt Xưa ⇄ Nay
    const slider = page.getByTestId('image-before-after-slider');
    await expect(slider).toBeVisible();
    await expect(slider).toContainText('Tư liệu xưa');
    await expect(slider).toContainText('Di tích ngày nay');

    // 4. Bấm F5 Reload trang -> tiến độ Đã qua 1/2 mốc vẫn được khôi phục từ sessionStorage!
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('interactive-video-island-vid-im-1')).toContainText(
      'Đã qua 1/2 mốc',
      { timeout: 15000 },
    );
  });
});

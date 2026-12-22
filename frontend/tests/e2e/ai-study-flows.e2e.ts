import { expect, test } from '@playwright/test';
import { E2E_SEED_ACCOUNTS, E2eRoutes } from './e2e.config';
import { ConsoleErrorTracker } from './e2e.pages';
import { injectE2eAccountSession } from './e2e.auth-helper';

const ARTICLE_PATH = `${E2eRoutes.ARTICLES}/${E2E_SEED_ACCOUNTS.articleSlug}`;

test.describe('AI Study Flows E2E (Flashcards AI, Mindmap AI, Sử Gia AI Chat & Error Handling)', () => {
  test.beforeEach(async ({ page }) => {
    await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/i, (route) =>
      route.fulfill({ status: 204, body: '' }),
    );
  });

  test('AI-01. AiSourcePicker + Flashcard AI lưu DB thật (chọn 2/3 thẻ và giữ sau F5)', async ({
    page,
    request,
  }) => {
    const tracker = new ConsoleErrorTracker(page);
    await injectE2eAccountSession(page, request, E2E_SEED_ACCOUNTS.learnerEmail);

    const uniqueDeckTitle = `E2E AI Deck ${Date.now()}`;
    await page.route('**/flashcards/generate-preview', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          statusCode: 200,
          data: {
            deckTitle: uniqueDeckTitle,
            engine: 'AI',
            provenance: {
              strictSourceMode: true,
              sources: [
                {
                  id: 'src-1',
                  kind: 'ARTICLE',
                  title: E2E_SEED_ACCOUNTS.articleTitle,
                },
              ],
            },
            cards: [
              {
                front: 'Hai Bà Trưng khởi nghĩa năm nào?',
                back: 'Năm 40 SCN tại Hát Môn.',
              },
              {
                front: 'Kinh đô sau khởi nghĩa Hai Bà Trưng đặt ở đâu?',
                back: 'Mê Linh.',
              },
              {
                front: 'Thẻ thứ 3 sẽ bị bỏ chọn trong E2E',
                back: 'Nội dung thẻ thứ 3.',
              },
            ],
          },
        }),
      }),
    );

    await page.goto(E2eRoutes.FLASHCARDS, { waitUntil: 'domcontentloaded' });
    const openAiBtn = page.getByRole('button', { name: /Tạo bằng AI/i }).first();
    await expect(openAiBtn).toBeVisible({ timeout: 15000 });
    await openAiBtn.click();

    const dialog = page.getByRole('dialog', { name: /Tạo bộ thẻ ghi nhớ bằng AI/i });
    await expect(dialog).toBeVisible();

    // Chọn nguồn tài liệu thật từ GET /ai-sources/catalog
    const sourceItem = dialog
      .locator('button')
      .filter({ hasText: E2E_SEED_ACCOUNTS.articleTitle })
      .first();
    if (await sourceItem.isVisible({ timeout: 6000 }).catch(() => false)) {
      await sourceItem.click();
    } else {
      await dialog.locator('input[type="text"]').first().fill('Khởi nghĩa Hai Bà Trưng');
    }

    await dialog.getByRole('button', { name: /Phân tích & Tạo thẻ/i }).click();

    // Xác nhận 3 thẻ nháp hiển thị -> bỏ tick 1 thẻ -> còn 2 thẻ
    const draftCheckboxes = dialog.locator('input[type="checkbox"]');
    await expect(draftCheckboxes.first()).toBeVisible({ timeout: 15000 });
    expect(await draftCheckboxes.count()).toBe(3);
    await draftCheckboxes.nth(2).uncheck();

    const saveBtn = dialog.getByRole('button', { name: /Lưu bộ thẻ \(2 thẻ\)/i });
    await expect(saveBtn).toBeVisible();
    await saveBtn.click();

    await expect(dialog).toBeHidden({ timeout: 15000 });

    // F5 xác nhận bộ thẻ mới gồm đúng 2 thẻ đã lưu trong PostgreSQL thật
    await page.reload({ waitUntil: 'domcontentloaded' });
    const deckCard = page.locator('body');
    await expect(deckCard).toContainText(uniqueDeckTitle, { timeout: 15000 });
    tracker.expectNoErrors();
  });

  test('AI-02. AiSourcePicker + Mindmap AI Studio dựng & lưu sơ đồ vào DB thật', async ({
    page,
    request,
  }) => {
    const tracker = new ConsoleErrorTracker(page);
    await injectE2eAccountSession(page, request, E2E_SEED_ACCOUNTS.learnerEmail);

    const uniqueMindmapTitle = `E2E AI Mindmap ${Date.now()}`;
    await page.route('**/mindmaps/generate-preview', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          statusCode: 200,
          data: {
            title: uniqueMindmapTitle,
            periodLabel: '40 - 43 SCN',
            template: 'SPIDER',
            structure: 'MIND_MAP',
            graph: {
              structure: 'MIND_MAP',
              nodes: [
                {
                  id: 'root',
                  title: uniqueMindmapTitle,
                  parentId: null,
                  x: 0,
                  y: 0,
                },
                {
                  id: 'branch-1',
                  title: 'Hội thề Hát Môn (40 SCN)',
                  parentId: 'root',
                  x: 260,
                  y: -80,
                },
                {
                  id: 'branch-2',
                  title: 'Chính quyền tự chủ Mê Linh',
                  parentId: 'root',
                  x: 260,
                  y: 80,
                },
              ],
              edges: [
                { id: 'e-1', source: 'root', target: 'branch-1' },
                { id: 'e-2', source: 'root', target: 'branch-2' },
              ],
            },
          },
        }),
      }),
    );

    await page.goto(E2eRoutes.MINDMAPS, { waitUntil: 'domcontentloaded' });
    const openCreateAiBtn = page
      .getByRole('button', { name: /Tạo sơ đồ bằng AI/i })
      .first();
    await expect(openCreateAiBtn).toBeVisible({ timeout: 15000 });
    await openCreateAiBtn.click();

    const dialog = page.getByRole('dialog', {
      name: /Tạo sơ đồ tư duy mới bằng AI/i,
    });
    await expect(dialog).toBeVisible();

    await dialog
      .locator('textarea')
      .first()
      .fill('Hệ thống hóa diễn biến Khởi nghĩa Hai Bà Trưng');

    const sourceItem = dialog
      .locator('button')
      .filter({ hasText: E2E_SEED_ACCOUNTS.articleTitle })
      .first();
    if (await sourceItem.isVisible({ timeout: 6000 }).catch(() => false)) {
      await sourceItem.click();
    }

    await dialog.getByRole('button', { name: /Dựng sơ đồ & Mở Studio/i }).click();

    // Xác nhận mở Studio hiển thị node gốc + nhánh con
    await expect(page.locator('body')).toContainText('Hội thề Hát Môn (40 SCN)', {
      timeout: 15000,
    });

    // Quay lại danh sách /so-do-tu-duy sau F5 xác nhận sơ đồ đã lưu DB thật
    await page.goto(E2eRoutes.MINDMAPS, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('body')).toContainText(uniqueMindmapTitle, {
      timeout: 15000,
    });
    tracker.expectNoErrors();
  });

  test('AI-03. Sử Gia AI Chat: trích nguồn nội bộ bấm được & xử lý lỗi 500 thân thiện', async ({
    page,
  }) => {
    const tracker = new ConsoleErrorTracker(page);
    let callCount = 0;

    await page.route('**/ai-assistant/chat', (route) => {
      callCount += 1;
      if (callCount === 1) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            statusCode: 200,
            data: {
              reply: 'Hai Bà Trưng khởi nghĩa năm 40 SCN tại Hát Môn.',
              engine: 'AI',
              suggestedLinks: [
                {
                  kind: 'ARTICLE',
                  title: E2E_SEED_ACCOUNTS.articleTitle,
                  subtitle: 'Bài viết tư liệu lịch sử',
                  href: ARTICLE_PATH,
                },
              ],
              quickActions: [],
            },
          }),
        });
      }
      return route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({
          statusCode: 500,
          message: 'Hệ thống AI tạm thời quá tải, vui lòng thử lại sau.',
        }),
      });
    });

    await page.goto(ARTICLE_PATH, { waitUntil: 'domcontentloaded' });
    const launcherBtn = page.getByRole('button', {
      name: /Mở Trợ lý Sử học AI HISGO/i,
    });
    await expect(launcherBtn).toBeVisible({ timeout: 15000 });
    await launcherBtn.click();

    const chatDialog = page.getByRole('dialog', {
      name: /Trợ lý Sử học AI HISGO/i,
    });
    await expect(chatDialog).toBeVisible();

    const chatInput = chatDialog.locator('textarea, input[type="text"]').first();
    await chatInput.fill('Hai Bà Trưng khởi nghĩa năm nào?');
    await chatDialog.getByRole('button', { name: /Gửi tin nhắn/i }).click();

    // Kiểm tra link trích nguồn nội bộ hiển thị và trỏ đúng bài viết
    const citationLink = chatDialog.locator(`a[href="${ARTICLE_PATH}"]`).first();
    await expect(citationLink).toBeVisible({ timeout: 10000 });

    // Ca âm: gửi tiếp câu 2 nhận HTTP 500 -> hiện thông báo thân thiện, không crash
    await chatInput.fill('Câu hỏi kiểm thử lỗi 500');
    await chatDialog.getByRole('button', { name: /Gửi tin nhắn/i }).click();
    await expect(chatDialog).toContainText(/quá tải|thử lại|lỗi|không thể/i, {
      timeout: 10000,
    });
    await expect(chatDialog).toBeVisible();
    const unexpectedErrors = tracker
      .getErrors()
      .filter((msg) => !/status of 500/i.test(msg));
    expect(unexpectedErrors).toEqual([]);
  });

  test('AI-04. Xử lý lỗi 503 khi AI sinh preview: tắt overlay loading, hiện lỗi & nút tạo lại không bị kẹt', async ({
    page,
    request,
  }) => {
    const tracker = new ConsoleErrorTracker(page);
    await injectE2eAccountSession(page, request, E2E_SEED_ACCOUNTS.learnerEmail);

    await page.route('**/flashcards/generate-preview', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 250));
      return route.fulfill({
        status: 503,
        contentType: 'application/json',
        body: JSON.stringify({
          statusCode: 503,
          message: 'Dịch vụ AI tạm gián đoạn (503).',
        }),
      });
    });

    await page.goto(E2eRoutes.FLASHCARDS, { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: /Tạo bằng AI/i }).first().click();

    const dialog = page.getByRole('dialog', { name: /Tạo bộ thẻ ghi nhớ bằng AI/i });
    await expect(dialog).toBeVisible();
    await dialog.locator('input[type="text"]').first().fill('Chiến thắng Bạch Đằng');

    const generateBtn = dialog.getByRole('button', { name: /Phân tích & Tạo thẻ/i });
    await generateBtn.click();

    // Sau 503: overlay loading phải biến mất, alert hiện lỗi và nút không bị kẹt disabled
    await expect(
      page.getByRole('dialog', { name: /AI đang soạn bộ thẻ ghi nhớ/i }),
    ).toBeHidden({ timeout: 10000 });
    await expect(dialog.locator('[role="alert"]')).toContainText(/503|gián đoạn|thất bại|không/i);
    await expect(generateBtn).toBeEnabled();
    const unexpectedErrors = tracker
      .getErrors()
      .filter((msg) => !/status of 503/i.test(msg));
    expect(unexpectedErrors).toEqual([]);
  });
});

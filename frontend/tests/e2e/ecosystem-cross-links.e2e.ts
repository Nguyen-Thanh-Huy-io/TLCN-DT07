import { expect, test } from '@playwright/test';
import { E2eRoutes } from './e2e.config';
import { ConsoleErrorTracker } from './e2e.pages';
import { injectE2eStaffSession, resolveE2ePeriodPath } from './e2e.auth-helper';

enum EcosystemRoutes {
  COMMUNITY_ASK_PREFILL = '/cong-dong?askTitle=Th%E1%BA%A3o+lu%E1%BA%ADn+Kh%E1%BB%9Fi+ngh%C4%A9a+C%E1%BA%A7n+V%C6%B0%C6%A1ng&refTitle=Phong+tr%C3%A0o+C%E1%BA%A7n+V%C6%B0%C6%A1ng&refHref=%2Fgiai-doan%2Fkhang-chien-chong-phap-1858-1896&tag=CanVuong',
}

test.describe('Cross-Feature Ecosystem Bridges E2E (6 Pillars)', () => {
  test.beforeEach(async ({ page }) => {
    await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/i, (route) =>
      route.fulfill({ status: 204, body: '' }),
    );
    // Mock endpoint chat AI để bấm "Hỏi sâu cùng Sử Gia AI" phản hồi tức thì, không tốn quota Vertex AI
    await page.route('**/ai-assistant/chat', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          statusCode: 200,
          data: {
            reply: 'Tóm tắt lịch sử từ kho sử liệu HISGO.',
            engine: 'VERTEX_RAG',
          },
        }),
      }),
    );
  });

  test('01. Trang Giai đoạn (/giai-doan/[slug]): gắn CTA Bài học + Luyện đề theo Topic, Thời kỳ song song giao thoa năm & mở Sử Gia AI từ StudyNextStepsCard', async ({
    page,
    request,
  }) => {
    const tracker = new ConsoleErrorTracker(page);
    const periodPath = await resolveE2ePeriodPath(request);
    const res = await page.goto(periodPath, {
      waitUntil: 'domcontentloaded',
    });
    expect(res?.status()).toBe(200);
    await expect(page.locator('.pd-hero-ctas')).toBeVisible();

    // [TL-01] Hero CTAs nối sang Chương trình học & Luyện đề theo đúng topicId
    const heroLessonLink = page.locator('.pd-hero-ctas a', {
      hasText: /Bài học giai đoạn/i,
    });
    const heroPracticeLink = page.locator('.pd-hero-ctas a', {
      hasText: /Luyện đề giai đoạn/i,
    });
    await expect(heroLessonLink).toBeVisible();
    await expect(heroPracticeLink).toBeVisible();
    expect(await heroLessonLink.getAttribute('href')).toContain('/chuong-trinh-hoc?topic=');
    expect(await heroPracticeLink.getAttribute('href')).toContain('/luyen-tap?topic=');

    // Cuối trang có thẻ "Bước học tiếp theo" (6 cầu nối)
    const nextStepsCard = page.locator('section[aria-label="Bước học tiếp theo"]');
    await expect(nextStepsCard).toBeVisible();
    await expect(nextStepsCard.getByRole('link', { name: /Dựng Sơ đồ tư duy AI/i })).toHaveAttribute(
      'href',
      /\/login\?redirect=.*tab(%3D|=)so-do-tu-duy/,
    );
    await expect(
      nextStepsCard.getByRole('link', { name: /Tạo bộ thẻ Flashcard SM-2/i }),
    ).toHaveAttribute('href', /\/login\?redirect=.*tab(%3D|=)the-ghi-nho/);

    // [KP-02] Bấm "Hỏi sâu cùng Sử Gia AI" bật hộp thoại AI Sử Gia
    await nextStepsCard.getByRole('button', { name: /Hỏi sâu cùng Sử Gia AI/i }).click();
    await expect(page.locator('[data-ai-chat-dialog="true"]')).toBeVisible();

    // [HT-02] Bấm sang Chương trình học theo Topic tự động mở tab Thư viện lọc đúng chủ đề & hiện nhãn Đang lọc
    await page.locator('[data-ai-chat-dialog="true"] button[aria-label="Đóng hộp thoại"]').click();
    await heroLessonLink.click();
    await page.waitForURL(/\/chuong-trinh-hoc\?topic=/);
    await expect(page.locator('h1')).toContainText(/Thư viện Bài học Lịch sử|Lộ trình/i);
    await expect(page.getByRole('button', { name: /Xóa bộ lọc/i })).toBeVisible();

    tracker.expectNoErrors();
  });

  test('02. Trang đọc Bài viết (/bai-viet/[slug]): hiển thị thẻ Bước học tiếp theo 6 nhánh & cầu nối sang Cộng đồng / Giai đoạn', async ({
    page,
  }) => {
    const tracker = new ConsoleErrorTracker(page);
    await page.goto(E2eRoutes.ARTICLES, { waitUntil: 'domcontentloaded' });

    const firstArticleLink = page.locator('a[href^="/bai-viet/"]').first();
    await expect(firstArticleLink).toBeVisible();
    const articleHref = await firstArticleLink.getAttribute('href');
    expect(articleHref).toBeTruthy();

    await page.goto(articleHref!, { waitUntil: 'domcontentloaded' });
    const nextStepsCard = page.locator('section[aria-label="Bước học tiếp theo"]');
    await expect(nextStepsCard).toBeVisible();
    await expect(nextStepsCard.getByRole('link', { name: /Luyện đề kiểm tra/i })).toBeVisible();
    await expect(nextStepsCard.getByRole('link', { name: /Bài học chính khoá/i })).toBeVisible();
    await expect(nextStepsCard.getByRole('link', { name: /Đem lên hỏi Cộng đồng/i })).toHaveAttribute(
      'href',
      /refHref(%3D|=)/,
    );

    tracker.expectNoErrors();
  });

  test('03. Cộng đồng (/cong-dong?askTitle=...&refHref=...): tự mở QuickComposer điền sẵn câu hỏi, thẻ #tag & dẫn chiếu sử liệu nội bộ', async ({
    page,
    request,
  }) => {
    const tracker = new ConsoleErrorTracker(page);
    await injectE2eStaffSession(page, request);
    const res = await page.goto(EcosystemRoutes.COMMUNITY_ASK_PREFILL, {
      waitUntil: 'domcontentloaded',
    });
    expect(res?.status()).toBe(200);

    const dialog = page.locator('[role="dialog"][aria-labelledby="quick-composer-title"]');
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('#qc-title')).toHaveValue(/Thảo luận Khởi nghĩa Cần Vương/i);
    await expect(dialog).toContainText(/Đang đính kèm sử liệu/i);
    await expect(
      dialog.locator('a[href="/giai-doan/khang-chien-chong-phap-1858-1896"]'),
    ).toContainText(/Phong trào Cần Vương/i);
    await expect(dialog).toContainText('#CanVuong');

    tracker.expectNoErrors();
  });
});

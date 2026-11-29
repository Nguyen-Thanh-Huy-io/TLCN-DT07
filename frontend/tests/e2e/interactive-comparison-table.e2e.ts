import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

const STAFF_TEST_ACCOUNT = {
  email: 'editor@hisgo.edu.vn',
  password: process.env.SEED_EDITOR_PASSWORD || 'Hisgo@Editor2026',
} as const;

const BACKEND_API_URL = process.env.BACKEND_INTERNAL_URL || 'http://127.0.0.1:5000';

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

test.describe('Interactive Comparison Table (Self-Check & Difference Highlight)', () => {
  test.beforeEach(async ({ page }) => {
    await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/i, (route) =>
      route.fulfill({ status: 204, body: '' }),
    );
  });

  test('CT01. CMS Lesson Editor: Cấu hình Bảng so sánh Tự kiểm tra + Khác biệt cốt lõi & xem trước trực tiếp', async ({
    page,
    request,
  }) => {
    await injectEditorSession(page, request);
    await page.goto('/lessons/create');
    await page.getByRole('button', { name: /^Nội dung\b/i }).click();

    await page.getByRole('button', { name: 'Bảng so sánh', exact: true }).click();
    const editor = page.getByTestId('comparison-table-block-editor').first();
    await expect(editor).toBeVisible({ timeout: 10000 });

    // Mở Cột Thuộc tính bên phải nếu đang đóng (Focus Editor mặc định có thể thu gọn cột phải)
    const inspector = page.getByTestId('comparison-inspector-panel');
    if (!(await inspector.isVisible())) {
      await page.getByRole('button', { name: /Thuộc tính/i }).first().click();
    }
    await expect(inspector).toBeVisible({ timeout: 10000 });

    await inspector.getByRole('switch', { name: 'Bật Tự kiểm tra (Ẩn/Lật ô)' }).click();
    await inspector.getByRole('button', { name: 'Tự kiểm tra ngay' }).click();
    await inspector.getByRole('switch', { name: 'Lọc & nổi bật khác biệt' }).click();

    await editor.getByLabel('Nhãn nhấn mạnh dòng 1').selectOption('DIFFERENCE');
    await editor
      .getByPlaceholder('Ghi chú phân tích ngắn (tùy chọn — hiện sau khi lật cả 2 ô)...')
      .first()
      .fill('Việt Nam chủ động bao vây lấn dũi, triệt tiêu ưu thế pháo binh Pháp.');

    // Chuyển sang Xem trước để xác minh đảo tương tác chạy trực tiếp trong CMS
    await page.getByRole('button', { name: /Xem trước/i }).first().click();

    const previewTable = page.getByTestId('interactive-comparison-block').first();
    await expect(previewTable).toBeVisible({ timeout: 10000 });
    await expect(previewTable.getByTestId('comparison-selfcheck-progress')).toContainText(
      'Đã lật 0/4 ô',
    );
    await expect(previewTable.getByText('Khác biệt cốt lõi')).toBeVisible();

    await previewTable.getByTestId('comparison-flip-0-colA').click();
    await expect(previewTable.getByTestId('comparison-selfcheck-progress')).toContainText(
      'Đã lật 1/4 ô',
    );
  });

  test('CT02. Public Lesson Reader: Lọc điểm khác biệt, lật ô tự kiểm tra, mở ghi chú & F5 giữ tiến độ sessionStorage', async ({
    page,
    request,
  }) => {
    await injectEditorSession(page, request);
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

    await page.route('**/me/learning/lessons/bai-hoc-so-sanh-tuong-tac-e2e*', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          statusCode: 200,
          data: {
            lesson: {
              id: 'lesson-cmp-e2e',
              title: 'So sánh Kháng chiến chống Mông - Nguyên và chống Minh',
              slug: 'bai-hoc-so-sanh-tuong-tac-e2e',
              description: 'Kiểm thử bảng so sánh tương tác thuần JSONB',
              topicId: 'topic-tran',
              difficulty: 'MEDIUM',
              status: 'PUBLISHED',
              estimatedReadMinutes: 4,
              content: [
                {
                  id: 'cmp-e2e-1',
                  type: 'COMPARISON_TABLE',
                  title: 'So sánh nghệ thuật quân sự nhà Trần & nghĩa quân Lam Sơn',
                  colAName: 'Nhà Trần (thế kỷ XIII)',
                  colBName: 'Nghĩa quân Lam Sơn (thế kỷ XV)',
                  enableSelfCheck: true,
                  defaultStudyMode: 'SELF_CHECK',
                  highlightDifferences: true,
                  rows: [
                    {
                      criteria: 'Bối cảnh khởi đầu',
                      colA: 'Chính quyền độc lập tự chủ lãnh đạo kháng chiến',
                      colB: 'Khởi nghĩa giải phóng từ vùng núi Lam Sơn dưới ách đô hộ',
                      emphasis: 'DIFFERENCE',
                      note: 'Khác biệt lớn nhất nằm ở vị thế chính quyền ban đầu.',
                    },
                    {
                      criteria: 'Tư tưởng cốt lõi',
                      colA: 'Khoan thư sức dân làm kế sâu rễ bền gốc',
                      colB: 'Đem đại nghĩa để thắng hung tàn, lấy trí nhân thay cường bạo',
                      emphasis: 'SIMILARITY',
                    },
                  ],
                },
              ],
            },
            topic: {
              id: 'topic-tran',
              name: 'Đại Việt thời Trần - Lê',
              slug: 'dai-viet-tran-le',
              period: { id: 'p-1', name: 'Thời kỳ Độc lập', slug: 'thoi-ky-doc-lap' },
            },
            prevLesson: null,
            nextLesson: null,
            siblingLessons: [],
            quizzes: [],
          },
        }),
      }),
    );

    await page.goto('/bai-hoc/bai-hoc-so-sanh-tuong-tac-e2e');

    const table = page.getByTestId('interactive-comparison-block').first();
    await expect(table).toBeVisible({ timeout: 15000 });
    await expect(table.getByTestId('comparison-selfcheck-progress')).toContainText('Đã lật 0/4 ô');

    // Ghi chú phân tích chưa hiện khi chưa lật cả 2 ô dòng 0
    await expect(table.getByTestId('comparison-row-note-0')).toHaveCount(0);

    // Lật cả 2 ô dòng 0 -> tiến độ lên 2/4 và ghi chú phân tích xuất hiện
    await table.getByTestId('comparison-flip-0-colA').click();
    await table.getByTestId('comparison-flip-0-colB').click();
    await expect(table.getByTestId('comparison-selfcheck-progress')).toContainText('Đã lật 2/4 ô');
    await expect(table.getByTestId('comparison-row-note-0')).toContainText(
      'Khác biệt lớn nhất nằm ở vị thế chính quyền ban đầu.',
    );

    // Lọc chỉ xem "Điểm khác biệt (1)" -> ẩn dòng 1 (Điểm tương đồng)
    await table.getByRole('button', { name: /Điểm khác biệt \(1\)/i }).click();
    await expect(table.getByTestId('comparison-interactive-row-0')).toBeVisible();
    await expect(table.getByTestId('comparison-interactive-row-1')).toHaveCount(0);

    // Quay lại "Tất cả (2)" và reload trang (F5) -> sessionStorage vẫn giữ Đã lật 2/4 ô
    await table.getByRole('button', { name: /Tất cả \(2\)/i }).click();
    await expect(table.getByTestId('comparison-interactive-row-1')).toBeVisible();

    await page.reload();
    const tableAfterReload = page.getByTestId('interactive-comparison-block').first();
    await expect(tableAfterReload).toBeVisible({ timeout: 15000 });
    await expect(tableAfterReload.getByTestId('comparison-selfcheck-progress')).toContainText(
      'Đã lật 2/4 ô',
    );
    await expect(tableAfterReload.getByTestId('comparison-row-note-0')).toBeVisible();
  });
});

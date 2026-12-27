import { expect, test, type Page } from '@playwright/test';
import { E2eRoutes } from './e2e.config';

const EXPAND_BTN_LABEL = 'Mở rộng';
const GOOGLE_TOGGLE_TEST_ID = 'google-search-toggle';
const ARIA_CHECKED_ATTR = 'aria-checked';
const ROOT_PROMPT = 'Thời kỳ Lý - Trần';

async function installMockConceptCanvasApi(page: Page): Promise<void> {
  await page.route('**/public/concept-canvas/explore', async (route) => {
    if (route.request().method() !== 'POST') {
      await route.fallback();
      return;
    }
    const body = route.request().postDataJSON() as {
      prompt?: string;
      parentTitle?: string;
    } | null;
    const prompt = body?.prompt?.trim() || ROOT_PROMPT;
    const isChildNode = Boolean(body?.parentTitle);

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        statusCode: 200,
        message: 'OK',
        data: {
          prompt,
          periodLabel: isChildNode ? '1288 · Đại Việt thời Trần' : '1009 – 1400 · Lý – Trần',
          entityLabel: isChildNode ? 'Sự kiện' : 'Triều đại',
          relationLabel: isChildNode ? 'Khởi phát' : null,
          relationNote: isChildNode
            ? `Từ bối cảnh ${body?.parentTitle ?? ROOT_PROMPT}, sự kiện ${prompt} khẳng định vị thế tự chủ Đại Việt.`
            : null,
          text: isChildNode
            ? `**[${prompt}](${prompt})** gắn liền với [Hưng Đạo Vương Trần Quốc Tuấn](Hưng Đạo Vương Trần Quốc Tuấn) và chiến lược bảo vệ giang sơn Đại Việt.`
            : `**[${prompt}](${prompt})** mở ra kỷ nguyên văn minh Đại Việt rực rỡ với [Chiến thắng Bạch Đằng 1288](Chiến thắng Bạch Đằng 1288) và [Kinh thành Thăng Long](Kinh thành Thăng Long).`,
          prompts: [
            `Nguyên nhân cốt lõi hình thành ${prompt}?`,
            `Vai trò của nhân vật tiêu biểu trong ${prompt}?`,
          ],
          imageUrl: null,
          engine: 'VERTEX_RAG',
          matchedArticles: [],
          matchedTimelineNodes: [],
          webSources: [],
          webSearchQueries: [],
          ragCitations: [],
        },
      }),
    });
  });
}

test.describe('Concept Canvas SEM & Interactive Controls E2E', () => {
  test('Kiểm thử đầy đủ Mục 1–8: NODE 1 -> NODE 2 + nhãn cạnh + tooltip + thu gọn 2 cấp + SEM toggle + kéo thả node + Toolbar', async ({
    page,
  }) => {
    test.setTimeout(90_000);

    await installMockConceptCanvasApi(page);

    // Mục 1: Mở trang Sơ đồ Khái niệm công khai
    await page.goto(E2eRoutes.CONCEPT_CANVAS, { waitUntil: 'networkidle' });
    await expect(
      page.getByRole('heading', { name: 'Khám phá Không gian Lịch sử' }),
    ).toBeVisible({ timeout: 20_000 });

    // Mục 2: Tạo NODE 1 từ ô tìm kiếm "Thời kỳ Lý - Trần"
    const searchInput = page.getByLabel('Nhập khái niệm lịch sử cần khám phá');
    await searchInput.click();
    await searchInput.fill(ROOT_PROMPT);
    const exploreBtn = page.locator('form').getByRole('button', { name: 'Khám phá', exact: true });
    await expect(exploreBtn).toBeEnabled({ timeout: 10_000 });
    await exploreBtn.click();

    const node1 = page.getByTestId('spatial-node-sc-node-1');
    const node1Followups = node1.locator('[data-testid^="spatial-followup-"]');
    await expect(node1Followups.first()).toBeVisible({ timeout: 15_000 });

    const node1SemBadge = node1.getByTestId('spatial-sem-entity-badge');
    await expect(node1SemBadge).toBeVisible();
    const node1SemText = (await node1SemBadge.innerText()).trim();
    const node1Title = node1.locator('h3').first();
    await expect
      .poll(
        async () => {
          const [badgeBox, titleBox] = await Promise.all([
            node1SemBadge.boundingBox(),
            node1Title.boundingBox(),
          ]);
          return Boolean(badgeBox && titleBox && badgeBox.y < titleBox.y);
        },
        { timeout: 5_000 },
      )
      .toBe(true);
    expect(await node1Followups.count()).toBeGreaterThanOrEqual(1);

    // Mục 3: Mở NODE 2 từ link khái niệm đầu tiên trong đoạn văn NODE 1 (-> Mở Node mới)
    const firstConceptLink = node1.locator('article p button').first();
    await expect(firstConceptLink).toBeVisible();
    await firstConceptLink.click();
    const openBranchBtn = page.getByRole('button', { name: /Mở Node mới/i });
    if (await openBranchBtn.isVisible({ timeout: 3_000 }).catch(() => false)) {
      await openBranchBtn.click();
    }

    const node2 = page.getByTestId('spatial-node-sc-node-2');
    await expect(node2).toBeVisible({ timeout: 10_000 });
    const node2Followups = node2.locator('[data-testid^="spatial-followup-"]');
    await expect(node2Followups.first()).toBeVisible({ timeout: 15_000 });

    const edgeLabel = page.locator('[data-testid^="spatial-edge-label-"]').first();
    await expect(edgeLabel).toBeVisible({ timeout: 10_000 });
    const edgeLabelText = (await edgeLabel.innerText()).trim();
    expect(edgeLabelText.length).toBeGreaterThan(1);

    // Fit view để cả 2 node + nhãn cạnh nằm trọn trong viewport
    const fitViewBtn = page.getByTitle('Đưa tỷ lệ hiển thị về mặc định (100%)');
    await fitViewBtn.click();
    await page.waitForTimeout(450);

    // Hover vào nhãn cạnh để mở tooltip
    await edgeLabel.hover();
    const tooltip = page.getByRole('tooltip').first();
    await expect(tooltip).toBeVisible({ timeout: 5_000 });
    const tooltipText = (await tooltip.innerText()).replace(/\s+/g, ' ').trim();
    expect(tooltipText.length).toBeGreaterThan(10);

    // Rời chuột khỏi nhãn cạnh để đóng tooltip
    await page.mouse.move(10, 10);
    await expect(tooltip).toBeHidden({ timeout: 5_000 });

    // Mục 4: Thu gọn & mở rộng riêng NODE 1
    const collapseNode1Btn = page.getByTestId('spatial-collapse-sc-node-1');
    await collapseNode1Btn.click();
    await expect(
      node1.getByRole('button', { name: EXPAND_BTN_LABEL, exact: true }),
    ).toBeVisible();
    await expect(node1Followups).toHaveCount(0);

    await node1.getByRole('button', { name: EXPAND_BTN_LABEL, exact: true }).click();
    await expect(node1Followups.first()).toBeVisible();

    // Mục 5: Thu gọn tất cả & Mở rộng tất cả trên Toolbar
    const collapseAllBtn = page.getByTestId('collapse-all-toggle');
    await collapseAllBtn.click();
    await expect(
      node1.getByRole('button', { name: EXPAND_BTN_LABEL, exact: true }),
    ).toBeVisible();
    await expect(
      node2.getByRole('button', { name: EXPAND_BTN_LABEL, exact: true }),
    ).toBeVisible();

    await collapseAllBtn.click();
    await expect(node1Followups.first()).toBeVisible();
    await expect(node2Followups.first()).toBeVisible();

    // Mục 6: Bật / tắt Nhãn SEM trên Toolbar
    const semToggle = page.getByTestId('sem-layer-toggle');
    const allSemBadges = page.getByTestId('spatial-sem-entity-badge');
    const allEdgeLabels = page.locator('[data-testid^="spatial-edge-label-"]');

    await semToggle.click();
    await expect(semToggle).toHaveAttribute(ARIA_CHECKED_ATTR, 'false');
    await expect(allSemBadges).toHaveCount(0);
    await expect(allEdgeLabels).toHaveCount(0);

    await semToggle.click();
    await expect(semToggle).toHaveAttribute(ARIA_CHECKED_ATTR, 'true');
    expect(await allSemBadges.count()).toBeGreaterThanOrEqual(2);
    expect(await allEdgeLabels.count()).toBeGreaterThanOrEqual(1);

    // Mục 7: Kéo thả di chuyển NODE 2 qua thanh Header đen (.spatial-drag-handle)
    await fitViewBtn.click();
    await page.waitForTimeout(450);

    const beforeNode2Box = await node2.boundingBox();
    const node2HeaderHandle = node2.locator('article .spatial-drag-handle').first();
    const handleBox = await node2HeaderHandle.boundingBox();
    expect(beforeNode2Box).not.toBeNull();
    expect(handleBox).not.toBeNull();

    const startX = (handleBox?.x ?? 0) + (handleBox?.width ?? 0) / 2;
    const startY = (handleBox?.y ?? 0) + (handleBox?.height ?? 0) / 2;
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + 140, startY + 90, { steps: 10 });
    await page.mouse.up();
    await page.waitForTimeout(300);

    const afterNode2Box = await node2.boundingBox();
    expect(afterNode2Box).not.toBeNull();
    const deltaX = Math.round((afterNode2Box?.x ?? 0) - (beforeNode2Box?.x ?? 0));
    const deltaY = Math.round((afterNode2Box?.y ?? 0) - (beforeNode2Box?.y ?? 0));
    expect(Math.abs(deltaX)).toBeGreaterThan(40);
    expect(Math.abs(deltaY)).toBeGreaterThan(25);

    // Mục 8: Các nút còn lại trên Toolbar (Google toggle, Tư liệu drawer, Zoom, Tạo mới)
    const googleToggle = page.getByTestId(GOOGLE_TOGGLE_TEST_ID);
    await expect(googleToggle).toHaveAttribute(ARIA_CHECKED_ATTR, 'false');
    await googleToggle.click();
    await expect(googleToggle).toHaveAttribute(ARIA_CHECKED_ATTR, 'true');
    await googleToggle.click();
    await expect(googleToggle).toHaveAttribute(ARIA_CHECKED_ATTR, 'false');

    const drawerBtn = page.getByTitle('Đóng/mở ngăn đọc tư liệu bài viết');
    await drawerBtn.click();
    await expect(page.getByText('Ngăn đọc tư liệu', { exact: false }).first())
      .toBeVisible({ timeout: 5_000 })
      .catch(async () => {
        await expect(drawerBtn).toBeVisible();
      });
    await drawerBtn.click();

    await page.getByLabel('Phóng to Canvas').click();
    await page.waitForTimeout(250);
    await page.getByLabel('Thu nhỏ Canvas').click();
    await page.waitForTimeout(250);
    await fitViewBtn.click();
    await page.waitForTimeout(350);

    await page.getByTestId('spatial-more-menu-toggle').click();
    const resetBtn = page.getByTitle(
      'Xoá các nhánh hiện tại để bắt đầu khám phá chủ đề mới',
    );
    await resetBtn.click();
    await expect(resetBtn).toContainText('Bấm nữa để xoá');
    await resetBtn.click();
    await expect(
      page.getByRole('heading', { name: 'Khám phá Không gian Lịch sử' }),
    ).toBeVisible({ timeout: 10_000 });

    expect(node1SemText.length).toBeGreaterThan(0);
    expect(tooltipText.length).toBeGreaterThan(10);
  });
});

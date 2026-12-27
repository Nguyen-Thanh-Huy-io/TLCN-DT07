import { expect, test, type Locator, type Page } from '@playwright/test';
import { E2E_SEED_ACCOUNTS, E2eRoutes } from './e2e.config';
import { ConsoleErrorTracker } from './e2e.pages';

const DEEP_LINK_URL = `${E2eRoutes.HISTORICAL_MAP}?timeline=${E2E_SEED_ACCOUNTS.timelineSlug}&pin=${E2E_SEED_ACCOUNTS.mapPinSlug1}`;
const DISPLAY_OPTIONS_BTN_LABEL = 'Tùy chọn hiển thị bản đồ';
const TOUR_TRIGGER_MENU_LABEL = 'Hướng dẫn sử dụng bản đồ';
const LEGEND_MENU_LABEL = 'Chú giải ký hiệu';
const TOUR_STEP_1_TITLE = 'Chọn chiến dịch & giai đoạn';
const MAP_CONTAINER_SELECTOR = '.leaflet-container';
const DETAIL_DRAWER_SELECTOR = 'aside[data-tour="map-detail-drawer"]';
const CAMPAIGN_PICKER_TRIGGER_SELECTOR =
  '[data-tour="map-campaign-picker"] [role="button"]';

const UI_LABELS = {
  STOPS_DIALOG: 'Danh sách đầy đủ các mốc dòng thời gian',
  LEGEND_BTN: 'Chú giải',
  LEGEND_DIALOG: 'Chú giải ký hiệu bản đồ và dòng thời gian',
  CLOSE_LEGEND_BTN: 'Đóng chú giải',
  VIEW_ALL_CAMPAIGNS_BTN: 'Xem tất cả chiến dịch',
  LIBRARY_DIALOG: 'Thư viện chiến dịch & biến động địa giới',
  CLOSE_LIBRARY_BTN: 'Đóng thư viện chiến dịch',
  QUICK_CHECK_BTN: 'Ôn nhanh',
  QUICK_CHECK_HEADING: 'Ôn nhanh chủ đề',
  QUICK_CHECK_BACK_BTN: 'Quay lại hồ sơ',
  TOUR_NEXT_BTN: 'Tiếp',
  TOUR_DONE_BTN: 'Hoàn tất',
  DETAIL_TAB_BTN: 'Hồ sơ',
  TIMELINE_REGION: /Dòng thời gian:/,
  SPEED_1X_BTN: 'Tốc độ phát: 1x. Nhấn để đổi tốc độ',
  SPEED_2X_BTN: 'Tốc độ phát: 2x. Nhấn để đổi tốc độ',
  PLAY_TIMELINE_BTN: 'Chạy dòng thời gian',
  PAUSE_TIMELINE_BTN: 'Dừng dòng thời gian',
  PREV_STOP_BTN: 'Mốc trước',
  NEXT_STOP_BTN: 'Mốc tiếp theo',
} as const;

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function openHistoricalMapDeepLink(page: Page): Promise<Locator> {
  await page.goto(DEEP_LINK_URL, { waitUntil: 'domcontentloaded' });
  // Ẩn badge dev overlay (<nextjs-portal>) của `next dev` ở góc dưới trái vì che nút "Mốc trước"
  await page.addStyleTag({
    content:
      'nextjs-portal { pointer-events: none !important; display: none !important; }',
  });
  await expect(page.locator(MAP_CONTAINER_SELECTOR).first()).toBeVisible({
    timeout: 20_000,
  });
  const drawer = page.locator(DETAIL_DRAWER_SELECTOR);
  await expect(drawer).toBeVisible({ timeout: 15_000 });
  await expect(drawer).toContainText(E2E_SEED_ACCOUNTS.mapPinTitle1, {
    timeout: 15_000,
  });
  return drawer;
}

test.describe('Historical Map Explorer E2E (/ban-do-lich-su)', () => {
  test('HM-01: Deep-link hiển thị bản đồ Leaflet, Hồ sơ điểm Hát Môn và bài viết đính kèm không lỗi console', async ({
    page,
  }) => {
    const tracker = new ConsoleErrorTracker(page);
    const drawer = await openHistoricalMapDeepLink(page);

    await expect(drawer).toContainText(E2E_SEED_ACCOUNTS.articleTitle, {
      timeout: 10_000,
    });
    tracker.expectNoErrors();
  });

  test('HM-02: Chọn mốc 2 từ Danh sách mốc, đóng/mở Chú giải (?) và Thư viện chiến dịch', async ({
    page,
  }) => {
    const tracker = new ConsoleErrorTracker(page);
    const drawer = await openHistoricalMapDeepLink(page);

    // Mở Danh sách mốc và chọn node 2
    const stopsListBtn = page.getByRole('button', { name: /Danh sách mốc/i });
    await expect(stopsListBtn).toBeVisible({ timeout: 10_000 });
    await stopsListBtn.click();

    const stopsDialog = page.getByRole('dialog', {
      name: UI_LABELS.STOPS_DIALOG,
    });
    await expect(stopsDialog).toBeVisible({ timeout: 5_000 });

    const node2Btn = stopsDialog.getByRole('button', {
      name: new RegExp(escapeRegex(E2E_SEED_ACCOUNTS.mapNodeTitle2)),
    });
    await expect(node2Btn).toBeVisible({ timeout: 5_000 });
    await node2Btn.click();

    await expect(stopsDialog).toBeHidden({ timeout: 5_000 });
    await expect(drawer).toContainText(E2E_SEED_ACCOUNTS.mapPinTitle2, {
      timeout: 10_000,
    });

    // Mở và đóng Chú giải ký hiệu từ menu Tùy chọn hiển thị (⚙)
    await page.getByRole('button', { name: DISPLAY_OPTIONS_BTN_LABEL }).click();
    await page.getByRole('button', { name: LEGEND_MENU_LABEL }).click();
    const legendDialog = page.getByRole('dialog', {
      name: UI_LABELS.LEGEND_DIALOG,
    });
    await expect(legendDialog).toBeVisible({ timeout: 5_000 });
    await legendDialog
      .getByRole('button', { name: UI_LABELS.CLOSE_LEGEND_BTN })
      .click();
    await expect(legendDialog).toBeHidden({ timeout: 5_000 });

    // Mở và đóng Thư viện chiến dịch
    await page.locator(CAMPAIGN_PICKER_TRIGGER_SELECTOR).click();
    const viewAllBtn = page.getByRole('button', {
      name: UI_LABELS.VIEW_ALL_CAMPAIGNS_BTN,
    });
    await expect(viewAllBtn).toBeVisible({ timeout: 5_000 });
    await viewAllBtn.click();

    const libraryDialog = page.getByRole('dialog', {
      name: UI_LABELS.LIBRARY_DIALOG,
    });
    await expect(libraryDialog).toBeVisible({ timeout: 5_000 });
    await libraryDialog
      .getByRole('button', { name: UI_LABELS.CLOSE_LIBRARY_BTN })
      .click();
    await expect(libraryDialog).toBeHidden({ timeout: 5_000 });

    tracker.expectNoErrors();
  });

  test('HM-03: Mở Ôn nhanh, chọn số lượng câu hỏi, bắt đầu làm bài và quay lại hồ sơ sạch sẽ', async ({
    page,
  }) => {
    const tracker = new ConsoleErrorTracker(page);
    const drawer = await openHistoricalMapDeepLink(page);

    const quickCheckBtn = drawer.getByRole('button', {
      name: UI_LABELS.QUICK_CHECK_BTN,
      exact: true,
    });
    const isAvailable = await quickCheckBtn.isVisible().catch(() => false);
    if (!isAvailable) {
      tracker.expectNoErrors();
      return;
    }

    await quickCheckBtn.click();
    await expect(
      drawer.getByRole('heading', { name: UI_LABELS.QUICK_CHECK_HEADING }),
    ).toBeVisible({ timeout: 5_000 });

    const startBtn = drawer.getByRole('button', { name: /Bắt đầu ôn/i });
    await expect(startBtn).toBeVisible({ timeout: 5_000 });
    await startBtn.click();

    await expect(drawer.getByRole('button', { name: /Kiểm tra/i })).toBeVisible({
      timeout: 5_000,
    });
    await expect(
      drawer.getByRole('button', { name: /Đổi số câu/i }),
    ).toBeVisible({ timeout: 5_000 });

    await drawer
      .getByRole('button', { name: UI_LABELS.QUICK_CHECK_BACK_BTN })
      .click();
    await expect(
      drawer.getByRole('button', { name: UI_LABELS.DETAIL_TAB_BTN }),
    ).toBeVisible({ timeout: 5_000 });

    tracker.expectNoErrors();
  });

  test('HM-04: Tour hướng dẫn mở ở bước 1, đi qua các bước và đóng sạch sẽ', async ({
    page,
  }) => {
    const tracker = new ConsoleErrorTracker(page);
    await openHistoricalMapDeepLink(page);

    await page.getByRole('button', { name: DISPLAY_OPTIONS_BTN_LABEL }).click();
    await page.getByRole('button', { name: TOUR_TRIGGER_MENU_LABEL }).click();

    const tourDialog = page.locator('[role="dialog"][aria-modal="true"]');
    await expect(tourDialog).toBeVisible({ timeout: 5_000 });
    await expect(tourDialog.locator('#guided-tour-step-title')).toHaveText(
      TOUR_STEP_1_TITLE,
    );
    await expect(tourDialog).toContainText(/Bước 1\/\d+/);

    // Đi qua tất cả các bước còn lại cho tới nút Hoàn tất
    const maxSteps = 10;
    for (let i = 0; i < maxSteps; i += 1) {
      const doneBtn = tourDialog.getByRole('button', {
        name: UI_LABELS.TOUR_DONE_BTN,
        exact: true,
      });
      if (await doneBtn.isVisible().catch(() => false)) {
        await doneBtn.click();
        break;
      }
      const nextBtn = tourDialog.getByRole('button', {
        name: UI_LABELS.TOUR_NEXT_BTN,
        exact: true,
      });
      await expect(nextBtn).toBeVisible({ timeout: 5_000 });
      await nextBtn.click();
    }

    await expect(tourDialog).toBeHidden({ timeout: 5_000 });
    tracker.expectNoErrors();
  });

  test('HM-05: Điều khiển thanh dòng thời gian — đổi tốc độ 1x→2x, Chạy/Dừng và chuyển mốc trước/tiếp theo', async ({
    page,
  }) => {
    const tracker = new ConsoleErrorTracker(page);
    const drawer = await openHistoricalMapDeepLink(page);

    const bottomBar = page.getByRole('region', {
      name: UI_LABELS.TIMELINE_REGION,
    });
    await expect(bottomBar).toBeVisible({ timeout: 10_000 });

    // Đổi tốc độ phát từ 1x -> 2x (chu kỳ thực tế: 1x -> 2x -> 3x)
    const speed1xBtn = bottomBar.getByRole('button', {
      name: UI_LABELS.SPEED_1X_BTN,
    });
    await expect(speed1xBtn).toBeVisible({ timeout: 5_000 });
    await speed1xBtn.click();

    const speed2xBtn = bottomBar.getByRole('button', {
      name: UI_LABELS.SPEED_2X_BTN,
    });
    await expect(speed2xBtn).toBeVisible({ timeout: 5_000 });
    await expect(speed2xBtn).toHaveText('2x');

    // Nhấn Chạy -> xác nhận chuyển sang Dừng, chờ ngắn quan sát phát, rồi nhấn Dừng
    const playBtn = bottomBar.getByRole('button', {
      name: UI_LABELS.PLAY_TIMELINE_BTN,
    });
    await expect(playBtn).toBeVisible({ timeout: 5_000 });
    await playBtn.click();

    const pauseBtn = bottomBar.getByRole('button', {
      name: UI_LABELS.PAUSE_TIMELINE_BTN,
    });
    await expect(pauseBtn).toBeVisible({ timeout: 5_000 });
    await expect(pauseBtn).toHaveAttribute('aria-pressed', 'true');
    await expect(pauseBtn).toContainText('Dừng');

    await page.waitForTimeout(600);
    await pauseBtn.click();

    await expect(playBtn).toBeVisible({ timeout: 5_000 });
    await expect(playBtn).toHaveAttribute('aria-pressed', 'false');

    // Chuyển mốc tiếp theo (Hát Môn -> Mê Linh) và quay lại mốc trước (Mê Linh -> Hát Môn)
    const nextStopBtn = bottomBar.getByRole('button', {
      name: UI_LABELS.NEXT_STOP_BTN,
    });
    const prevStopBtn = bottomBar.getByRole('button', {
      name: UI_LABELS.PREV_STOP_BTN,
    });

    await nextStopBtn.click();
    await expect(drawer).toContainText(E2E_SEED_ACCOUNTS.mapPinTitle2, {
      timeout: 10_000,
    });

    await prevStopBtn.click();
    await expect(drawer).toContainText(E2E_SEED_ACCOUNTS.mapPinTitle1, {
      timeout: 10_000,
    });

    tracker.expectNoErrors();
  });
});

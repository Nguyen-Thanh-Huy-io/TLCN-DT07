import { expect, test, type Page } from '@playwright/test';
import { E2E_SEED_ACCOUNTS, E2eRoutes } from './e2e.config';
import { injectE2eAccountSession } from './e2e.auth-helper';
import { ConsoleErrorTracker } from './e2e.pages';

const REMINDER_STORAGE_KEY = 'hisgo_flashcard_reminder_pref_v1';

const UI_LABELS = {
  NOTIFICATION_BELL_BTN: 'Xem thông báo',
  NOTIFICATIONS_HEADING: 'Thông báo',
  TAB_ALL: 'Tất cả',
  TAB_UNREAD: /^Chưa đọc/,
  EMPTY_NOTIFICATIONS: 'Bạn chưa có thông báo nào.',
  LOADING_NOTIFICATIONS: 'Đang tải thông báo…',
  REMINDER_SWITCH: 'Bật hoặc tắt nhắc ôn SM-2 hằng ngày',
  REMINDER_DISABLED_TEXT: 'Nhắc ôn SM-2 hằng ngày đang tạm tắt',
  REMINDER_ENABLED_PATTERN: /Nhắc ôn SM-2 đồng bộ lên chuông Thông báo lúc/,
  REMINDER_VISIBLE_PATTERN: /Nhắc ôn SM-2/,
  REMINDER_BANNER_HEADING: 'Lịch ôn tập SM-2 hôm nay',
} as const;

interface StoredReminderPref {
  enabled?: boolean;
  time?: string;
}

async function readStoredReminderPref(page: Page): Promise<StoredReminderPref | null> {
  return page.evaluate((key) => {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as StoredReminderPref;
    } catch {
      return null;
    }
  }, REMINDER_STORAGE_KEY);
}

test.describe('Notifications Bell & SM-2 Reminder E2E', () => {
  test('NT-01: Chuông thông báo ở Header mở popover sạch sẽ khi đã đăng nhập và đóng bằng phím Escape', async ({
    page,
    request,
  }) => {
    const tracker = new ConsoleErrorTracker(page);
    await injectE2eAccountSession(page, request, E2E_SEED_ACCOUNTS.learnerEmail);

    await page.goto(E2eRoutes.HOME, { waitUntil: 'domcontentloaded' });

    const header = page.locator('header').first();
    const bellBtn = header.getByRole('button', {
      name: UI_LABELS.NOTIFICATION_BELL_BTN,
    });
    await expect(bellBtn).toBeVisible({ timeout: 15_000 });
    await bellBtn.click();

    const allTabBtn = header.getByRole('button', {
      name: UI_LABELS.TAB_ALL,
      exact: true,
    });
    await expect(
      header.getByText(UI_LABELS.NOTIFICATIONS_HEADING, { exact: true }),
    ).toBeVisible({ timeout: 5_000 });
    await expect(allTabBtn).toBeVisible({ timeout: 5_000 });
    await expect(
      header.getByRole('button', { name: UI_LABELS.TAB_UNREAD }),
    ).toBeVisible({ timeout: 5_000 });

    // Đợi tải xong danh sách thông báo (có thông báo, banner SM-2, hoặc trạng thái trống)
    await expect(
      header.getByText(UI_LABELS.LOADING_NOTIFICATIONS),
    ).toBeHidden({ timeout: 10_000 });

    const popover = bellBtn.locator('..');
    await expect(popover).toContainText(
      new RegExp(
        `${UI_LABELS.EMPTY_NOTIFICATIONS}|${UI_LABELS.REMINDER_BANNER_HEADING}|Xem chi tiết|Vừa xong|phút trước|giờ trước|ngày trước`,
      ),
      { timeout: 5_000 },
    );

    // Nhấn Escape để đóng popover thông báo
    await page.keyboard.press('Escape');
    await expect(allTabBtn).toBeHidden({ timeout: 5_000 });

    tracker.expectNoErrors();
  });

  test('NT-02: Trang Thẻ ghi nhớ (/the-ghi-nho) cho phép tắt/bật nhắc ôn SM-2 và lưu bền vững qua F5', async ({
    page,
    request,
  }) => {
    const tracker = new ConsoleErrorTracker(page);
    await injectE2eAccountSession(page, request, E2E_SEED_ACCOUNTS.learnerEmail);

    await page.goto(E2eRoutes.FLASHCARDS, { waitUntil: 'domcontentloaded' });

    // Xác nhận dòng nhắc ôn SM-2 hiển thị (mặc định đang bật)
    await expect(
      page.getByText(UI_LABELS.REMINDER_VISIBLE_PATTERN).first(),
    ).toBeVisible({ timeout: 20_000 });

    const reminderSwitch = page.getByRole('switch', {
      name: UI_LABELS.REMINDER_SWITCH,
    });
    await expect(reminderSwitch).toBeVisible({ timeout: 10_000 });
    await expect(reminderSwitch).toHaveAttribute('aria-checked', 'true');

    // Tắt nhắc ôn SM-2
    await reminderSwitch.click();
    await expect(reminderSwitch).toHaveAttribute('aria-checked', 'false');
    await expect(
      page.getByText(UI_LABELS.REMINDER_DISABLED_TEXT),
    ).toBeVisible({ timeout: 5_000 });

    const prefAfterDisable = await readStoredReminderPref(page);
    expect(prefAfterDisable?.enabled).toBe(false);

    // Tải lại trang (F5) và xác nhận trạng thái tắt được lưu bền vững
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(
      page.getByText(UI_LABELS.REMINDER_DISABLED_TEXT),
    ).toBeVisible({ timeout: 20_000 });
    await expect(
      page.getByRole('switch', { name: UI_LABELS.REMINDER_SWITCH }),
    ).toHaveAttribute('aria-checked', 'false');

    // Bật lại nhắc ôn SM-2 và xác nhận lưu bền vững sau F5
    await page
      .getByRole('switch', { name: UI_LABELS.REMINDER_SWITCH })
      .click();
    await expect(
      page.getByRole('switch', { name: UI_LABELS.REMINDER_SWITCH }),
    ).toHaveAttribute('aria-checked', 'true');
    await expect(
      page.getByText(UI_LABELS.REMINDER_ENABLED_PATTERN),
    ).toBeVisible({ timeout: 5_000 });

    const prefAfterEnable = await readStoredReminderPref(page);
    expect(prefAfterEnable?.enabled).toBe(true);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(
      page.getByText(UI_LABELS.REMINDER_ENABLED_PATTERN),
    ).toBeVisible({ timeout: 20_000 });
    await expect(
      page.getByRole('switch', { name: UI_LABELS.REMINDER_SWITCH }),
    ).toHaveAttribute('aria-checked', 'true');

    tracker.expectNoErrors();
  });
});

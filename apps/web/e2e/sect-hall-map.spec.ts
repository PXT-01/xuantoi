import { expect, test, type Page } from '@playwright/test';
import type { SectWarCurrent } from '../src/api/sectWar';
import { flushAuthRateLimits, registerAndOnboard } from './helpers';
import { claimAdmission, playerApi } from './opening-story-helpers';

async function approach(page: Page, key: string, label: string): Promise<void> {
  const interact = page.getByTestId('exploration-interact');
  if (await interact.innerText() !== label) {
    await page.getByTestId('exploration-landmark-' + key).click({ timeout: 6_000 });
    await expect(interact).toHaveText(label, { timeout: 12_000 });
  }
  await interact.click();
}

test.describe('Sect Hall on the local stack', () => {
  test.skip(process.env.E2E_FULL !== '1', 'Requires local API, PostgreSQL and Redis');
  test.beforeEach(async () => flushAuthRateLimits());

  test('claims daily points in the hall and reads the same total on Home and Missions', async ({ page }, info) => {
    test.setTimeout(90_000);
    const api = await claimAdmission(page);
    const before: SectWarCurrent = await api('/sect-war/current');
    const questPoints = before.activities.find((row) => row.key === 'quest_complete')!.points;
    const dailyPoints = before.activities.find((row) => row.key === 'daily_login')!.points;
    expect(before.me.personalPoints).toBe(questPoints);
    expect(before.me.breakdown).toContainEqual({ activityKey: 'quest_complete', count: 1, points: questPoints });
    await page.goto('/explore');
    await approach(page, 'sect-hall-gate', 'Qua lối Sảnh Tông Môn');
    await expect(page).toHaveURL(/\/explore\/sanh-tong-mon$/);
    await approach(page, 'sect-board', 'Mở Bảng Chiến Báo');
    const score = page.getByTestId('sect-war-activity-score');
    await expect(score).toContainText(questPoints + ' điểm cá nhân');
    await expect(page.getByTestId('sect-war-activity-action-quest_complete')).toHaveAttribute('href', '/quests');
    await expect(page.getByTestId('sect-war-activity-action-dungeon_clear')).toHaveAttribute('href', '/dungeon-run');
    await expect(page.getByTestId('sect-war-activity-action-boss_participation')).toHaveAttribute('href', '/boss');
    await page.screenshot({ path: info.outputPath('sect-hall-board-desktop.png') });
    await page.getByTestId('sect-war-activity-action-daily_login').click();
    await expect(page.getByTestId('exploration-interact')).toHaveText('Gặp Trực Nhật', { timeout: 12_000 });
    await page.getByTestId('exploration-interact').click();

    const requests: string[] = [];
    page.on('request', (request) => {
      if (request.method() === 'POST' && request.url().endsWith('/api/daily-login/claim')) requests.push(request.url());
    });
    await page.getByTestId('daily-login-claim-btn').evaluate((button: HTMLButtonElement) => { button.click(); button.click(); });
    const total = questPoints + dailyPoints;
    await expect(page.getByTestId('sect-hall-daily-score')).toContainText(total + ' điểm cá nhân');
    expect(requests).toHaveLength(1);
    const replay = await api('/daily-login/claim', {});
    expect(replay.claimed).toBe(false);
    const after: SectWarCurrent = await api('/sect-war/current');
    expect(after.me.personalPoints).toBe(total);
    expect(after.me.sectPoints! - before.me.sectPoints!).toBe(dailyPoints);
    expect(after.me.breakdown).toContainEqual({ activityKey: 'daily_login', count: 1, points: dailyPoints });

    await page.getByTestId('sect-hall-guide-board').click();
    await expect(page.getByTestId('exploration-interact')).toHaveText('Mở Bảng Chiến Báo', { timeout: 12_000 });
    await page.getByTestId('exploration-interact').click();
    await expect(score).toContainText(total + ' điểm cá nhân');
    await expect(page.getByTestId('sect-war-activity-summary')).toContainText('đã nhận hôm nay');

    for (const path of ['/home', '/missions']) {
      await page.goto(path);
      await expect(score).toContainText(total + ' điểm cá nhân');
      await expect(page.getByTestId('sect-war-activity-map')).toHaveAttribute('href', '/explore/sanh-tong-mon?focus=sect-board');
    }
  });

  test.describe('mobile', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });

    test('opens the hall from daily tasks and shows the join link for a visitor', async ({ page }, info) => {
      await registerAndOnboard(page);
      const api = playerApi(page);
      await api('/sect/leave', {});
      await page.goto('/missions');
      await page.getByTestId('sect-war-activity-map').tap();
      await expect(page).toHaveURL(/\/explore\/sanh-tong-mon\?focus=sect-board$/);
      const scene = page.getByTestId('exploration-scene');
      await expect(scene).toHaveAttribute('data-world-art', 'draft', { timeout: 15_000 });
      await expect(page.getByTestId('exploration-interact')).toHaveText('Mở Bảng Chiến Báo', { timeout: 12_000 });
      await page.getByTestId('exploration-interact').tap();
      await expect(page.getByRole('link', { name: 'Gia nhập tông môn để đóng góp' })).toHaveAttribute('href', '/sect');
      await expect(page.getByTestId('sect-war-activity-score')).toHaveCount(0);
      await page.screenshot({ path: info.outputPath('sect-hall-mobile.png') });
    });
  });
});

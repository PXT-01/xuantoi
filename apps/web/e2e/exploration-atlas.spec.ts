import { expect, test } from '@playwright/test';
import { flushAuthRateLimits, registerAndOnboard } from './helpers';

test.describe('Regional map on the local stack', () => {
  test.skip(process.env.E2E_FULL !== '1', 'Requires local API, PostgreSQL and Redis');
  test.beforeEach(async () => flushAuthRateLimits());

  test('follows a four-gate route and resumes the next leg after reload', async ({ page }, info) => {
    test.setTimeout(75_000);
    await registerAndOnboard(page);
    await page.goto('/explore/hang-son-coc');
    const openMap = page.getByTestId('exploration-open-atlas');
    const atlas = page.getByTestId('exploration-atlas');
    await openMap.click();
    await expect(atlas).toBeVisible();
    await expect(page.getByTestId('atlas-stop-hang-son-coc')).toHaveAttribute('aria-current', 'location');
    await page.keyboard.press('Escape');
    await expect(atlas).toHaveCount(0);
    await expect(openMap).toBeFocused();

    await openMap.click();
    await expect(page.getByTestId('atlas-follow')).toBeDisabled();
    await page.getByTestId('atlas-stop-kim-son-thien-lo').click();
    await expect(page.getByTestId('atlas-route')).toHaveText(
      'Hang Sơn Cốc → Đường vào Sơn Cốc → Sân Hoa Thiên → Phường Thị dưới núi → Kim Sơn Thiên Lò',
    );
    await expect(atlas.locator('.atlas-road--active')).toHaveCount(4);
    await expect(page.getByTestId('atlas-trial-locked')).toContainText('Đạt Kim Đan');
    await expect(page.getByTestId('atlas-trial-locked').getByRole('link')).toHaveAttribute('href', '/quests?focus=kim_dan_main_01');
    await expect(page.getByTestId('atlas-trial-locked')).toBeInViewport({ ratio: 1 });
    await page.screenshot({ path: info.outputPath('atlas-desktop.png') });
    await page.getByTestId('atlas-follow').click();
    await expect(atlas).toHaveCount(0);
    const interact = page.getByTestId('exploration-interact');
    const destination = '?destination=kim-son-thien-lo';
    const legs = [
      { label: 'Qua lối Đường vào Sơn Cốc', path: '/explore/son-coc' + destination },
      { label: 'Qua lối Sân Hoa Thiên', path: '/explore' + destination },
      { label: 'Qua lối Phường Thị', path: '/explore/phuong-thi' + destination },
      { label: 'Qua lối Đường đến Kim Sơn', path: '/explore/kim-son-thien-lo' },
    ];
    for (const [index, leg] of legs.entries()) {
      await expect(interact).toHaveText(leg.label, { timeout: 12_000 });
      if (index === 0) {
        await expect(page.getByTestId('exploration-scene')).toBeFocused();
        await page.keyboard.press('e');
      } else {
        await interact.click();
      }
      await expect(page).toHaveURL((url) => url.pathname + url.search === leg.path);
      if (index === 0) await page.reload();
    }
    await expect(page.getByTestId('exploration-journey')).toHaveCount(0);
    await expect(page.getByTestId('exploration-scene')).toHaveAttribute('data-area', 'kim-son-thien-lo');
  });

  test.describe('mobile', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });

    test('selects a forest gate by touch, shows its requirement and cancels without crossing', async ({ page }, info) => {
      await registerAndOnboard(page);
      await page.goto('/explore/phuong-thi');
      await page.getByTestId('exploration-open-atlas').tap();
      const atlas = page.getByTestId('exploration-atlas');
      await expect(atlas.getByRole('group', { name: 'Bản đồ liên vùng' })).toBeVisible();
      await page.getByTestId('atlas-stop-moc-huyen-lam').tap();
      await expect(page.getByTestId('atlas-destination')).toHaveValue('moc-huyen-lam');
      await expect(page.getByTestId('atlas-trial-locked')).toContainText('Đạt Trúc Cơ');
      await page.screenshot({ path: info.outputPath('atlas-mobile.png') });
      await page.getByTestId('atlas-follow').tap();
      await expect(page.getByTestId('exploration-interact')).toHaveText('Qua lối Đường đến Mộc Huyền Lâm', { timeout: 12_000 });
      await expect(page.getByTestId('exploration-gate-lock')).toContainText('Đạt Trúc Cơ');
      await page.getByTestId('exploration-cancel-journey').tap();
      await expect(page).toHaveURL(/\/explore\/phuong-thi$/);
      await expect(page.getByTestId('exploration-journey')).toHaveCount(0);
    });
  });
});

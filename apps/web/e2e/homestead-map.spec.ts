import { createRequire } from 'node:module';
import { expect, test, type Page } from '@playwright/test';
import type { AlchemyCraftResult } from '../src/api/alchemy';
import type { HomesteadOverview } from '../src/api/homestead';
import { apiBase, claimDailyLogin, flushAuthRateLimits, registerAndOnboard, selectExplorationLandmark } from './helpers';
import { claimAdmission, playerApi } from './opening-story-helpers';

const seedDatabase = process.env.E2E_HOMESTEAD_SEED_DATABASE_URL;
const recipeKey = 'recipe_huyet_chi_dan';

async function setCropDeadline(characterId: string): Promise<void> {
  // Use a real planted row and move its deadline only in the local test database.
  const url = new URL(seedDatabase!);
  if (!['127.0.0.1', 'localhost'].includes(url.hostname) || !/^\/xuantoi_(http|e2e|test\w*)$/.test(url.pathname)) {
    throw new Error('Use a local Xuân Tôi E2E database for E2E_HOMESTEAD_SEED_DATABASE_URL');
  }
  const requireFromApi = createRequire(new URL('../../api/package.json', import.meta.url));
  const { PrismaClient } = requireFromApi('@prisma/client') as typeof import('../../api/node_modules/@prisma/client');
  const db = new PrismaClient({ datasourceUrl: seedDatabase });
  try {
    const estate = await db.homestead.findUniqueOrThrow({ where: { characterId } });
    await db.homesteadField.update({
      where: { homesteadId_slotIndex: { homesteadId: estate.id, slotIndex: 0 } },
      data: { readyAt: new Date(Date.now() + 10_000) },
    });
  } finally {
    await db.$disconnect();
  }
}

async function approach(page: Page, key: string, label: string, input: 'click' | 'tap' = 'click'): Promise<void> {
  const interact = page.getByTestId('exploration-interact');
  if (await interact.innerText() !== label) {
    await selectExplorationLandmark(page, key, input);
    await expect(interact).toHaveText(label, { timeout: 12_000 });
  }
  await interact[input]();
}

async function countItem(api: ReturnType<typeof playerApi>, key: string): Promise<number> {
  const { items }: { items: { itemKey: string; qty: number }[] } = await api('/inventory');
  return items.filter((row) => row.itemKey === key).reduce((total, row) => total + row.qty, 0);
}

test.describe('Playable homestead on the local stack', () => {
  test.skip(process.env.E2E_FULL !== '1', 'Requires local API, PostgreSQL and Redis');
  test.beforeEach(async () => flushAuthRateLimits());

  test('plants from the map, harvests once after the server deadline and brews with the crop', async ({ page }, info) => {
    test.skip(!seedDatabase, 'Requires E2E_HOMESTEAD_SEED_DATABASE_URL to shorten the crop deadline');
    test.setTimeout(100_000);
    const api = await claimAdmission(page);
    const { character } = await api('/character/state');
    const herbsBefore = await countItem(api, 'linh_thao');
    await page.goto('/explore/phuong-thi');
    await page.getByTestId('exploration-open-atlas').click();
    await page.getByTestId('atlas-stop-dong-phu').click();
    await expect(page.getByTestId('atlas-route')).toContainText('Phường Thị dưới núi → Động Phủ');
    await page.getByTestId('atlas-follow').click();
    await expect(page.getByTestId('exploration-interact')).toHaveText('Qua lối Động Phủ', { timeout: 12_000 });
    await page.getByTestId('exploration-interact').click();
    await expect(page).toHaveURL(/\/explore\/dong-phu$/);
    await approach(page, 'homestead-fields', 'Mở Linh Điền');
    const plot = page.getByTestId('homestead-field-0');
    await expect(plot).toHaveAttribute('data-state', 'EMPTY');
    const initial: HomesteadOverview = await api('/homestead');
    const crop = initial.cropCatalog.find((entry) => entry.key === 'linh_thao_mam')!;
    await page.locator('#crop-select').selectOption(crop.key);
    await expect(plot.getByRole('button')).toBeEnabled();
    const plants: string[] = [];
    page.on('request', (request) => {
      if (request.method() === 'POST' && request.url().endsWith('/api/homestead/fields/plant')) plants.push(request.url());
    });
    await plot.getByRole('button').evaluate((button: HTMLButtonElement) => { button.click(); button.click(); });
    await expect(plot).toHaveAttribute('data-state', 'GROWING');
    expect(plants).toHaveLength(1);
    const growing: HomesteadOverview = await api('/homestead');
    expect(growing.homestead.spiritualEnergy).toBe(initial.homestead.spiritualEnergy - crop.spiritualEnergyCost);
    const harvestUrl = apiBase() + '/api/homestead/fields/harvest';
    const early = await page.request.post(harvestUrl, { data: { slotIndex: 0 } });
    expect((await early.json()).error?.code).toBe('NOT_READY');

    await setCropDeadline(character.id);
    await page.reload();
    await approach(page, 'homestead-fields', 'Mở Linh Điền');
    await expect(plot).toHaveAttribute('data-state', 'GROWING');
    await expect(plot).toHaveAttribute('data-state', 'READY', { timeout: 17_000 });
    await expect(plot.getByRole('button', { name: 'Thu hoạch', exact: true })).toBeEnabled();
    await expect(plot.getByRole('button', { name: 'Thu hoạch', exact: true })).toBeInViewport({ ratio: 1 });
    await page.screenshot({ path: info.outputPath('homestead-field-desktop.png') });
    await plot.getByRole('button', { name: 'Thu hoạch', exact: true }).click();
    await expect(plot).toHaveAttribute('data-state', 'EMPTY');
    expect((await page.request.post(harvestUrl, { data: { slotIndex: 0 } })).ok()).toBe(false);
    expect(await countItem(api, 'linh_thao')).toBe(herbsBefore + crop.yieldQty);
    await expect(page.getByTestId('homestead-map-inventory')).toHaveAttribute('href', '/inventory?item=linh_thao');

    await page.getByTestId('homestead-map-close').click();
    await approach(page, 'foothill-market', 'Qua lối Phường Thị');
    await approach(page, 'market-materials', 'Gặp Lái buôn nguyên liệu');
    await page.getByTestId('exploration-service').click();
    const material = page.getByTestId('shop-entry-huyet_tinh');
    await material.getByRole('button', { name: 'Mua', exact: true }).click();
    await expect.poll(() => countItem(api, 'huyet_tinh')).toBeGreaterThan(0);
    await page.goto('/explore/dong-phu?focus=homestead-fields');
    await expect(page.getByTestId('exploration-interact')).toHaveText('Mở Linh Điền', { timeout: 12_000 });
    await page.getByTestId('exploration-interact').click();
    await page.getByTestId('homestead-map-recipe').click();
    await expect(page).toHaveURL(/\/alchemy\?recipe=recipe_huyet_chi_dan$/);
    const brew = page.getByTestId('alchemy-craft-' + recipeKey);
    await expect(brew).toBeDisabled();
    await expect(page.getByTestId('alchemy-card-' + recipeKey)).toContainText('Không đủ Linh Thạch');
    expect((await claimDailyLogin(page)).claimed).toBe(true);
    await page.reload();
    await expect(brew).toBeEnabled();
    const pillsBefore = await countItem(api, 'huyet_chi_dan');
    const herbsAfterHarvest = await countItem(api, 'linh_thao');
    const brewed = page.waitForResponse((response) => response.url().endsWith('/api/character/alchemy/craft'));
    await brew.click();
    const response = await brewed;
    expect(response.ok()).toBe(true);
    const { data }: { data: { alchemy: AlchemyCraftResult } } = await response.json();
    const outcome = data.alchemy.outcome;
    expect(outcome.recipeKey).toBe(recipeKey);
    const usedHerbs = outcome.inputsConsumed.find((item) => item.itemKey === 'linh_thao')?.qty ?? 0;
    expect(usedHerbs).toBe(1);
    expect(await countItem(api, 'linh_thao')).toBe(herbsAfterHarvest - usedHerbs);
    expect(await countItem(api, 'huyet_chi_dan')).toBe(pillsBefore + outcome.outputQty);
    await info.attach('alchemy-outcome', { body: JSON.stringify(outcome), contentType: 'application/json' });
  });

  test.describe('mobile', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });

    test('finds an existing garden production from the legacy view and visits the caretaker', async ({ page }, info) => {
      test.setTimeout(65_000);
      await registerAndOnboard(page);
      const api = playerApi(page);
      await page.goto('/homestead');
      await page.getByRole('button', { name: 'Dược Viên', exact: true }).tap();
      const garden = page.getByTestId('homestead-garden-0');
      await expect(garden).toHaveAttribute('data-state', 'EMPTY');
      await garden.getByRole('button', { name: 'Bắt đầu', exact: true }).tap();
      await expect(garden).toHaveAttribute('data-state', 'PROCESSING');
      const before: HomesteadOverview = await api('/homestead');
      await page.getByRole('link', { name: 'Bản đồ Động Phủ' }).tap();
      await expect(page).toHaveURL(/\/explore\/dong-phu$/);
      await expect(page.getByTestId('exploration-scene')).toHaveAttribute('data-world-art', 'draft', { timeout: 15_000 });
      await approach(page, 'homestead-garden', 'Mở Dược Viên', 'tap');
      await expect(garden).toContainText('Lọc Tinh Thiết');
      await expect(garden.getByRole('button', { name: 'Nhận', exact: true })).toBeDisabled();
      const after: HomesteadOverview = await api('/homestead');
      expect(after.garden[0]).toMatchObject({ state: 'PROCESSING', readyAt: (before.garden[0] as { readyAt: string }).readyAt });
      await page.screenshot({ path: info.outputPath('homestead-garden-mobile.png') });
      await page.getByTestId('homestead-map-close').tap();
      await approach(page, 'homestead-caretaker', 'Gặp Quản sự Động Phủ', 'tap');
      await expect(page.getByTestId('exploration-conversation')).toContainText('Ta trông coi việc nâng cấp');
      await page.getByTestId('exploration-service').tap();
      await expect(page).toHaveURL(/\/homestead$/);
      await expect(garden).toHaveAttribute('data-state', 'PROCESSING');
    });
  });
});

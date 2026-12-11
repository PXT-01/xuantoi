import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { apiBase, registerAndOnboard, selectExplorationLandmark } from './helpers';

async function walkTo(page: Page, key: string, label: RegExp): Promise<void> {
  const scene = page.getByTestId('exploration-scene');
  await expect(scene).toHaveAttribute('data-world-ready', 'true', { timeout: 15_000 });
  await selectExplorationLandmark(page, key);
  const interact = page.getByTestId('exploration-interact');
  await expect(interact).toHaveText(label, { timeout: 10_000 });
  await interact.click();
}

async function capture(page: Page, testInfo: TestInfo, name: string): Promise<void> {
  if (process.env.WORLD_CAPTURE !== '1') return;
  const scene = page.getByTestId('exploration-scene');
  await expect(scene.locator('canvas')).toBeVisible();
  await scene.screenshot({ path: testInfo.outputPath(name) });
  const rendering = await page.evaluate(() => new Promise<{ fps: number; usedJsHeapBytes: number | null }>((resolve) => {
    const start = performance.now();
    let frames = 0;
    const tick = (now: number) => {
      frames += 1;
      if (now - start < 1000) {
        requestAnimationFrame(tick);
        return;
      }
      const memory = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory;
      resolve({ fps: Math.round(frames * 1000 / (now - start)), usedJsHeapBytes: memory?.usedJSHeapSize ?? null });
    };
    requestAnimationFrame(tick);
  }));
  await testInfo.attach(name.replace('.png', '-performance.json'), { body: JSON.stringify(rendering), contentType: 'application/json' });
}

async function seedPlaytestPlayer(page: Page): Promise<void> {
  await registerAndOnboard(page, { charName: 'ThanhVan' + Date.now().toString(36).slice(-5) });
}

test.skip(process.env.E2E_FULL !== '1', 'Requires local NestJS, PostgreSQL and Redis');

test('Phaser renders the desktop journey through the three connected maps and Blackwood', async ({ page }, info) => {
  test.setTimeout(75_000);
  const failures: string[] = [];
  page.on('pageerror', (error) => failures.push(error.message));
  await seedPlaytestPlayer(page);
  await page.goto('/explore');
  const scene = page.getByTestId('exploration-scene');
  await expect(scene).toHaveAttribute('data-world-art', 'hoa-thien', { timeout: 15_000 });
  await capture(page, info, 'hoa-thien-desktop.png');
  const minimap = page.getByTestId('world-minimap');
  await expect(minimap).toHaveAttribute('aria-pressed', 'true');
  await minimap.click();
  await expect(minimap).toHaveAttribute('aria-pressed', 'false');
  await minimap.click();
  await scene.focus();
  await page.keyboard.down('w');
  await expect.poll(async () => Number(await scene.getAttribute('data-player-y'))).toBeLessThan(610);
  await page.keyboard.up('w');
  await walkTo(page, 'lang', /Lăng Vân Sinh/);
  await expect(page.getByTestId('story-dialogue-modal')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('story-dialogue-modal')).toBeHidden();
  await walkTo(page, 'valley', /Sơn Cốc/);
  await expect(scene).toHaveAttribute('data-area', 'son-coc');
  await walkTo(page, 'wild-herb', /Thu hoạch Linh Thảo/);
  await expect(scene.getByTestId('exploration-landmark-wild-herb')).toBeDisabled();
  await walkTo(page, 'iron-vein', /Khai thác Mạch Tinh Thiết/);
  await expect(scene.getByTestId('exploration-landmark-iron-vein')).toBeDisabled();
  await page.reload();
  await expect(scene.getByTestId('exploration-landmark-wild-herb')).toBeDisabled();
  await expect(scene.getByTestId('exploration-landmark-iron-vein')).toBeDisabled();
  await walkTo(page, 'cave', /hang Sơn Cốc/i);
  await expect(scene).toHaveAttribute('data-area', 'hang-son-coc');
  await capture(page, info, 'hang-son-coc-desktop.png');
  await walkTo(page, 'secret-passage', /Hắc Lâm/);
  await expect(scene).toHaveAttribute('data-area', 'hac-lam');
  await expect(scene).toHaveAttribute('data-world-art', 'hac-lam', { timeout: 15_000 });
  expect(failures).toEqual([]);
});

test.describe('Phaser touch viewport', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('touch movement and minimap at a 390-pixel viewport', async ({ page }, info) => {
    await seedPlaytestPlayer(page);
    await page.goto('/explore/son-coc');
    const scene = page.getByTestId('exploration-scene');
    await expect(scene).toHaveAttribute('data-world-art', 'son-coc', { timeout: 15_000 });
    await capture(page, info, 'son-coc-mobile.png');
    const before = Number(await scene.getAttribute('data-player-y'));
    await page.getByTestId('exploration-direction-up').tap();
    await expect.poll(async () => Number(await scene.getAttribute('data-player-y'))).toBeLessThan(before);
    const minimap = page.getByTestId('world-minimap');
    await minimap.tap();
    await expect(minimap).toHaveAttribute('aria-pressed', 'true');
    await expect(scene.locator('canvas')).toHaveCount(1);
    expect(await scene.evaluate((element) => element.clientWidth)).toBeLessThan(400);
  });
});

test('server grants one item and persists one gather per node across simultaneous requests', async ({ page }) => {
  await registerAndOnboard(page);
  const inventoryPath = apiBase() + '/api/inventory';
  const herbCount = async (): Promise<number> => {
    const response = await page.request.get(inventoryPath);
    expect(response.ok()).toBe(true);
    const data: { items: { itemKey: string; qty: number }[] } = (await response.json()).data;
    return data.items.filter((item) => item.itemKey === 'linh_thao').reduce((sum, item) => sum + item.qty, 0);
  };
  const initial = await herbCount();
  const path = apiBase() + '/api/world/gather/wild-herb';
  const replies = await Promise.all([page.request.post(path), page.request.post(path)]);
  expect(replies.map((reply) => reply.status()).sort()).toEqual([200, 409]);
  const success = replies.find((reply) => reply.ok());
  expect(await success?.json()).toMatchObject({ ok: true, data: { itemKey: 'linh_thao', qty: 1 } });
  expect(await herbCount()).toBe(initial + 1);
  expect(await (await page.request.get(apiBase() + '/api/world/gather')).json()).toMatchObject({ data: { collected: ['wild-herb'] } });
});

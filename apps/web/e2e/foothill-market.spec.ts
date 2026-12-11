import { expect, test, type Page } from '@playwright/test';
import { flushAuthRateLimits, selectExplorationLandmark } from './helpers';
import { advanceToLuyenKhi, claimAdmission } from './opening-story-helpers';

async function travel(page: Page, key: string, label: RegExp, input: 'click' | 'tap' = 'click') {
  const interact = page.getByTestId('exploration-interact');
  if (!label.test(await interact.innerText())) {
    await selectExplorationLandmark(page, key, input);
    await expect(interact).toHaveText(label, { timeout: 12_000 });
  }
  await interact[input]();
}

async function openStall(page: Page, key: string, name: RegExp, input: 'click' | 'tap' = 'click') {
  await travel(page, key, name, input);
  await expect(page.getByTestId('exploration-conversation')).toBeVisible();
  const scene = page.getByTestId('exploration-scene');
  const spot = {
    x: (await scene.getAttribute('data-player-x'))!,
    y: (await scene.getAttribute('data-player-y'))!,
  };
  await page.getByTestId('exploration-service')[input]();
  return spot;
}

test.describe('Phường Thị on the local stack', () => {
  test.skip(process.env.E2E_FULL !== '1', 'Requires local API, PostgreSQL and Redis');
  test.beforeEach(async () => flushAuthRateLimits());

  test('walks from Hoa Thiên, buys and equips armor, and opens the recipe from the materials stall', async ({ page }, info) => {
    test.setTimeout(105_000);
    const api = await claimAdmission(page);
    await page.goto('/explore');
    await travel(page, 'foothill-market', /Qua lối Phường Thị/);
    await expect(page).toHaveURL(/\/explore\/phuong-thi$/);
    const scene = page.getByTestId('exploration-scene');
    await expect(scene.locator('.exploration-marker--resident')).toHaveCount(4);
    await page.screenshot({ path: info.outputPath('phuong-thi-desktop.png') });

    await travel(page, 'van-kim-nuong', /Gặp Vạn Kim Nương/);
    await expect(page.getByTestId('story-dialogue-error')).toContainText('Cảnh giới');
    await page.getByTestId('story-dialogue-close').click();
    const gearSpot = await openStall(page, 'market-gear', /Gặp Thợ giáp/);
    await expect(page).toHaveURL(/\/shop\?from=phuong-thi&stall=gear$/);
    const armor = page.getByTestId('shop-entry-pham_giap');
    await expect(armor).toBeVisible();
    await expect(armor).toContainText('Có thể mang từ cảnh giới Luyện Khí');
    await expect(page.getByTestId('shop-entry-huyet_tinh')).toHaveCount(0);
    await expect(page.getByTestId('shop-entry-huyet_chi_dan')).toHaveCount(0);
    const before = (await api('/character/state')).character;
    const paid = page.waitForResponse((response) => response.url().endsWith('/api/shop/buy') && response.request().method() === 'POST');
    await armor.getByRole('button', { name: 'Mua', exact: true }).evaluate((button: HTMLButtonElement) => {
      button.click();
      button.click();
    });
    const response = await paid;
    expect(response.ok()).toBe(true);
    const receipt = (await response.json()).data;
    await expect(page.getByTestId('market-purchase')).toContainText('Phàm Giáp');
    await page.getByTestId('market-open-purchase').click();
    await expect(page).toHaveURL(/\/inventory\?from=phuong-thi&item=pham_giap$/);
    const after = (await api('/character/state')).character;
    expect(BigInt(before.linhThach) - BigInt(after.linhThach)).toBe(BigInt(receipt.totalPrice));
    const armorRows = (await api('/inventory')).items.filter((item: { itemKey: string }) => item.itemKey === 'pham_giap');
    expect(armorRows).toHaveLength(1);
    await expect(page.getByTestId('inventory-equip-focused')).toBeDisabled();
    await advanceToLuyenKhi(api);
    await page.reload();
    await page.getByTestId('inventory-equip-focused').click();
    await expect(page.getByTestId('inventory-focused-pill')).toContainText('Đang trang bị');
    expect((await api('/inventory')).items.find((item: { itemKey: string }) => item.itemKey === 'pham_giap').equippedSlot).toBe('ARMOR');

    await page.getByTestId('market-return').click();
    await expect(scene).toHaveAttribute('data-player-x', gearSpot.x);
    await expect(scene).toHaveAttribute('data-player-y', gearSpot.y);
    const materialSpot = await openStall(page, 'market-materials', /Gặp Lái buôn nguyên liệu/);
    await expect(page.getByTestId('shop-entry-huyet_tinh')).toBeVisible();
    await expect(page.getByTestId('shop-entry-pham_giap')).toHaveCount(0);
    const materialPurchase = page.waitForResponse((r) => r.url().endsWith('/api/shop/buy') && r.request().method() === 'POST');
    await page.getByTestId('shop-entry-huyet_tinh').getByRole('button', { name: 'Mua', exact: true }).click();
    expect((await materialPurchase).ok()).toBe(true);
    await expect(page.getByTestId('market-purchase')).toContainText('Huyết Tinh');
    await page.getByTestId('market-brew-link').click();
    await expect(page).toHaveURL(/\/alchemy\?recipe=recipe_huyet_chi_dan&from=phuong-thi$/);
    await expect(page.getByTestId('alchemy-card-recipe_huyet_chi_dan')).toContainText('Huyết Tinh');
    await page.getByTestId('market-return').click();
    await expect(scene).toHaveAttribute('data-player-x', materialSpot.x);
    await expect(scene).toHaveAttribute('data-player-y', materialSpot.y);
    await travel(page, 'courtyard', /Qua lối Sân Hoa Thiên/);
    await expect(page).toHaveURL(/\/explore$/);
  });

  test.describe('mobile', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

    test('speaks to Vạn Kim Nương at Luyện Khí and buys a pill by touch', async ({ page }, info) => {
      test.setTimeout(90_000);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const api = await claimAdmission(page);
      await advanceToLuyenKhi(api);
      const { encounter } = await api('/combat/encounter/start', { dungeonKey: 'son_coc' });
      await api('/combat/encounter/' + encounter.id + '/action', {});
      await api('/combat/encounter/' + encounter.id + '/abandon', {});
      await page.goto('/explore/phuong-thi?focus=van-kim-nuong');
      const scene = page.getByTestId('exploration-scene');
      await expect(scene).toHaveAttribute('data-world-art', 'draft', { timeout: 15_000 });
      await expect(page.getByTestId('exploration-interact')).toHaveText('Gặp Vạn Kim Nương', { timeout: 12_000 });
      await page.getByTestId('exploration-interact').tap();
      const choice = page.getByTestId('story-dialogue-choice-fair_trade');
      await expect(choice).toBeVisible();
      await page.screenshot({ path: info.outputPath('van-kim-nuong-mobile.png') });
      const chosen = page.waitForResponse((r) => r.url().endsWith('/api/story/dialogue/npc_van_kim_nuong/choice'));
      await choice.tap();
      expect((await chosen).ok()).toBe(true);
      await expect(choice).toBeHidden();
      const dialogue = page.getByTestId('story-dialogue-close');
      if (await dialogue.isVisible()) await dialogue.tap();
      const pillSpot = await openStall(page, 'market-pills', /Gặp Chủ quầy đan/, 'tap');
      await expect(page).toHaveURL(/\/shop\?from=phuong-thi&stall=pills$/);
      await expect(page.getByTestId('shop-entry-pham_giap')).toHaveCount(0);
      await page.getByTestId('shop-entry-huyet_chi_dan').getByRole('button', { name: 'Mua', exact: true }).tap();
      await expect(page.getByTestId('market-purchase')).toContainText('Huyết Chỉ Đan');
      await page.getByTestId('market-open-purchase').tap();
      await expect(page.getByTestId('inventory-focused-pill')).toContainText('Huyết Chỉ Đan');
      const injured = (await api('/character/state')).character;
      expect(injured.hp).toBeLessThan(injured.hpMax);
      const used = page.waitForResponse((r) => r.url().endsWith('/api/inventory/use') && r.request().method() === 'POST');
      await page.getByTestId('inventory-use-focused').tap();
      expect((await used).ok()).toBe(true);
      expect((await api('/character/state')).character.hp).toBeGreaterThan(injured.hp);
      await page.getByTestId('market-return').tap();
      await expect(scene).toHaveAttribute('data-player-x', pillSpot.x);
      await expect(scene).toHaveAttribute('data-player-y', pillSpot.y);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    });
  });
});

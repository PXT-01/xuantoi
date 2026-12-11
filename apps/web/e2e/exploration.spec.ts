import { expect, test, type Page } from '@playwright/test';
import { apiBase, flushAuthRateLimits, getCharacterMe, registerAndOnboard, selectExplorationLandmark } from './helpers';

async function walkToLandmark(page: Page, key: string, label: RegExp, input: 'click' | 'tap' = 'click'): Promise<void> {
  await selectExplorationLandmark(page, key, input);
  const interact = page.getByTestId('exploration-interact');
  await expect(interact).toHaveText(label, { timeout: 12_000 });
  await interact[input]();
}

async function enterCourtyard(page: Page): Promise<void> {
  await page.goto('/home');
  await page.getByTestId('home-explore-link').click();
  await expect(page).toHaveURL(/\/explore$/);
  await expect(page.getByTestId('exploration-landmark-lang')).toBeEnabled();
}

test.describe('Hoa Thiên courtyard on the local stack', () => {
  test.skip(process.env.E2E_FULL !== '1', 'Requires local API, PostgreSQL and Redis');
  test.beforeEach(async () => {
    await flushAuthRateLimits();
  });

  test('walks with the keyboard, speaks to the NPC and restores the saved position', async ({ page }) => {
    await registerAndOnboard(page);
    await enterCourtyard(page);

    const scene = page.getByTestId('exploration-scene');
    await expect(scene).toHaveAttribute('data-player-y', '635');
    await expect(scene).toBeFocused();
    await page.keyboard.down('w');
    await expect.poll(async () => Number(await scene.getAttribute('data-player-y'))).toBeLessThan(608);
    await page.keyboard.up('w');

    const board = await scene.boundingBox();
    expect(board).not.toBeNull();
    await scene.click({ position: { x: board!.width * 0.56, y: board!.height * 0.6 } });
    await expect.poll(async () => Math.abs(Number(await scene.getAttribute('data-player-x')) - 672)).toBeLessThan(3);
    await expect.poll(async () => Math.abs(Number(await scene.getAttribute('data-player-y')) - 480)).toBeLessThan(3);

    await page.getByTestId('exploration-landmark-lang').click();
    await expect(page.getByTestId('exploration-interact')).toHaveText(/Gặp Lăng Vân Sinh/);
    await expect(scene).toHaveAttribute('data-player-y', '367');
    await scene.focus();
    await page.keyboard.press('e');
    await expect(page).toHaveURL(/\/explore$/);
    await expect(page.getByTestId('story-dialogue-modal')).toBeVisible();
    await page.getByTestId('exploration-npc-quests').click();
    const quest = page.getByTestId('npc-dialogue-choice-accept_phamnhan_main');
    await expect(quest).toBeEnabled();
    const accepted = page.waitForResponse((response) =>
      response.url().endsWith('/api/quests/accept') && response.request().method() === 'POST',
    );
    await quest.click();
    expect((await accepted).ok()).toBe(true);
    await expect(page.getByTestId('npc-dialogue-close')).toBeEnabled();
    await page.getByTestId('npc-dialogue-close').click();
    await expect(page.getByTestId('npc-dialogue-modal')).not.toBeVisible();
    await expect(scene).toBeFocused();
    await page.keyboard.press('e');
    const choice = page.getByTestId('story-dialogue-choice-report_to_moc_thanh_y');
    await expect(choice).toBeVisible();
    const choiceResponse = page.waitForResponse((response) =>
      response.url().endsWith('/api/story/dialogue/npc_lang_van_sinh/choice') && response.request().method() === 'POST',
    );
    await choice.click();
    expect((await choiceResponse).ok()).toBe(true);

    await page.goto('/explore');
    await expect(scene).toHaveAttribute('data-player-y', '367');
  });

  test('finds a resident on the map and opens a service after speaking to them', async ({ page }) => {
    await registerAndOnboard(page);
    await enterCourtyard(page);
    const scene = page.getByTestId('exploration-scene');
    await expect(scene.locator('.exploration-marker--resident')).toHaveCount(8);
    await page.locator('summary').filter({ hasText: 'Trên bản đồ' }).click();
    await page.getByRole('button', { name: 'Đan sư', exact: true }).click();
    await expect(scene).toHaveAttribute('data-player-x', '771');
    const interact = page.getByTestId('exploration-interact');
    await expect(interact).toHaveText('Gặp Đan sư');
    await interact.click();
    const dialogue = page.getByTestId('exploration-conversation');
    await expect(dialogue).toBeVisible();
    await expect(dialogue.getByRole('heading', { name: 'Đan sư' })).toBeVisible();
    await expect(page).toHaveURL(/\/explore$/);
    await page.getByTestId('exploration-service').click();
    await expect(page).toHaveURL(/\/alchemy$/);
  });

  test('enters Sơn Cốc, resumes a turn and claims the admission reward once', async ({ page }, info) => {
    test.setTimeout(90_000);
    await registerAndOnboard(page, { sectKey: 'tu_la' });
    const api = apiBase() + '/api';
    const questKey = 'phamnhan_main_01';
    expect((await page.request.get(api + '/quests/me')).ok()).toBe(true);
    expect((await page.request.post(api + '/quests/accept', { data: { questKey } })).ok()).toBe(true);
    for (const stepId of ['step_01', 'step_02']) {
      expect((await page.request.post(api + '/quests/progress', { data: { questKey, stepId } })).ok()).toBe(true);
    }

    await page.goto('/quests');
    await page.getByTestId('quest-toggle-' + questKey).click();
    await expect(page.getByTestId('quest-dungeon-travel-' + questKey)).toHaveAttribute('href', '/explore/hang-son-coc');
    await enterCourtyard(page);
    await walkToLandmark(page, 'valley', /Qua lối Sơn Cốc/);
    await walkToLandmark(page, 'cave', /Qua lối Cửa hang Sơn Cốc/);
    await expect(page).toHaveURL(/\/explore\/hang-son-coc$/);
    await walkToLandmark(page, 'son-thu', /Tiếp cận Sơn Thử Lớn/);
    const title = page.getByTestId('cave-combat-title');
    const basic = page.getByTestId('cave-skill-basic_attack');
    await page.getByTestId('cave-combat-start').click();
    await expect(title).toHaveText('Đối thủ 1/3');
    await page.screenshot({ path: info.outputPath('son-coc-desktop.png') });

    const latest = async () => {
      const response = await page.request.get(api + '/combat/encounter/latest/son_coc');
      expect(response.ok()).toBe(true);
      return (await response.json()).data.encounter;
    };
    const started = await latest();
    await title.focus();
    const firstAction = page.waitForResponse((response) =>
      response.url().endsWith('/combat/encounter/' + started.id + '/action') && response.request().method() === 'POST',
    );
    await page.keyboard.press('1');
    expect((await firstAction).ok()).toBe(true);
    await expect(basic).toBeEnabled();
    const first = await latest();
    expect(first.id).toBe(started.id);
    expect(first.revision).toBeGreaterThan(started.revision);
    await page.reload();
    await expect(basic).toBeEnabled();
    expect((await latest()).revision).toBe(first.revision);

    const action = api + '/combat/encounter/' + started.id + '/action';
    const replay = await page.request.post(action, { data: { expectedRevision: started.revision } });
    expect(replay.status()).toBe(409);
    expect((await replay.json()).error.code).toBe('COMBAT_STATE_CHANGED');
    expect((await latest()).revision).toBe(first.revision);

    let state = first;
    const opponents = new Set([state.monster.key]);
    for (let turn = 0; turn < 15 && state.status === 'ACTIVE'; turn++) {
      const finished = page.waitForResponse((response) =>
        response.url().endsWith('/combat/encounter/' + started.id + '/action') && response.request().method() === 'POST',
      );
      await basic.click();
      const response = await finished;
      expect(response.ok()).toBe(true);
      state = (await response.json()).data.encounter;
      if (state.monster) opponents.add(state.monster.key);
    }
    expect(opponents).toEqual(new Set(['son_thu_lon', 'da_quan', 'huyet_lang']));
    expect(state.status).toBe('WON');
    await expect(title).toHaveText('Đã vượt Sơn Cốc');
    await expect(page.getByTestId('cave-reward')).toContainText('45 EXP');
    const won = await getCharacterMe(page);
    const storedWin = await latest();
    expect(storedWin.reward).toEqual(state.reward);
    await page.reload();
    await page.getByTestId('exploration-landmark-son-thu').click();
    await expect(page.getByTestId('cave-reward')).toContainText('45 EXP');
    expect((await getCharacterMe(page)).linhThach).toBe(won.linhThach);

    await page.getByTestId('cave-combat-close').click();
    await walkToLandmark(page, 'cave-exit', /Qua lối Đường vào Sơn Cốc/);
    await walkToLandmark(page, 'courtyard', /Qua lối Sân Hoa Thiên/);
    await expect(page).toHaveURL(/\/explore$/);
    await page.goto('/quests');
    await page.getByTestId('quest-claim-' + questKey).click();
    await expect(page.getByTestId('quest-claimed-hint-' + questKey)).toBeVisible();
    const claimed = await getCharacterMe(page);
    expect(BigInt(String(claimed.linhThach)) - BigInt(String(won.linhThach))).toBe(100n);
    await page.request.post(api + '/quests/claim', { data: { questKey } });
    expect((await getCharacterMe(page)).linhThach).toBe(claimed.linhThach);
  });

  test.describe('touch controls', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });

    test('moves with the directional controls and opens Sơn Cốc through its entrance', async ({ page }, info) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);
      await registerAndOnboard(page);
      await enterCourtyard(page);
      const scene = page.getByTestId('exploration-scene');
      await page.getByTestId('exploration-direction-up').tap();
      await expect.poll(async () => Number(await scene.getAttribute('data-player-y'))).toBeLessThan(635);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

      await selectExplorationLandmark(page, 'valley', 'tap');
      const interact = page.getByTestId('exploration-interact');
      await expect(interact).toHaveText(/Sơn Cốc/);
      await expect(scene).toHaveAttribute('data-player-x', '312');
      await interact.tap();
      await expect(page).toHaveURL(/\/explore\/son-coc$/);
      await expect(scene).toHaveAttribute('data-area', 'son-coc');
      await expect(scene).toHaveAttribute('data-player-y', '671');

      await selectExplorationLandmark(page, 'ranger', 'tap');
      await expect(interact).toHaveText('Gặp Người gác cốc');
      await expect(scene).toHaveAttribute('data-player-x', '795');
      await interact.tap();
      await expect(page.getByTestId('exploration-conversation')).toBeVisible();
      await page.getByTestId('exploration-service').tap();
      await expect(page).toHaveURL(/\/dungeon\?dungeon=son_coc&map=son-coc$/);
      const started = await page.request.post(apiBase() + '/api/combat/encounter/start', { data: { dungeonKey: 'son_coc' } });
      expect(started.ok()).toBe(true);
      const legacyId = (await started.json()).data.encounter.id;
      const legacyTurn = await page.request.post(apiBase() + '/api/combat/encounter/' + legacyId + '/action', { data: {} });
      expect(legacyTurn.ok()).toBe(true);
      await page.getByTestId('dungeon-return-to-map').tap();
      await expect(page).toHaveURL(/\/explore\/son-coc$/);
      await expect(scene).toHaveAttribute('data-player-x', '795');

      await walkToLandmark(page, 'cave', /Qua lối Cửa hang Sơn Cốc/, 'tap');
      await expect(scene).toHaveAttribute('data-area', 'hang-son-coc');
      await expect(scene).toHaveAttribute('data-world-art', 'hang-son-coc', { timeout: 15_000 });
      await walkToLandmark(page, 'son-thu', /Tiếp cận Sơn Thử Lớn/, 'tap');
      await expect(page.getByTestId('cave-combat-title')).toHaveText('Đối thủ 1/3');
      const attack = page.getByTestId('cave-skill-basic_attack');
      const resumed = page.waitForResponse((response) =>
        response.url().endsWith('/combat/encounter/' + legacyId + '/action') && response.request().method() === 'POST',
      );
      await attack.tap();
      expect((await resumed).ok()).toBe(true);
      await expect(attack).toBeEnabled();
      await expect(scene).toHaveAttribute('data-motion-reduced', 'true');
      await page.screenshot({ path: info.outputPath('son-coc-mobile.png') });
      await page.getByTestId('cave-combat-close').tap();
      await walkToLandmark(page, 'cave-exit', /Qua lối Đường vào Sơn Cốc/, 'tap');
      await page.getByTestId('exploration-landmark-courtyard').tap();
      await expect(interact).toHaveText(/Sân Hoa Thiên/);
      await interact.tap();
      await expect(page).toHaveURL(/\/explore$/);
      await expect(scene).toHaveAttribute('data-player-x', '312');
    });
  });
});

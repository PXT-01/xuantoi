import { expect, test, type Page } from '@playwright/test';
import type { BossView } from '../src/api/boss';
import type { MyPartyResponse, PartyInviteListResponse } from '@xuantoi/shared';
import { apiBase, flushAuthRateLimits, registerAndOnboard } from './helpers';
import { playerApi } from './opening-story-helpers';

const camp = '/explore/tram-vien-chinh';

async function approach(page: Page, key: string, label: string): Promise<void> {
  const interact = page.getByTestId('exploration-interact');
  if (await interact.innerText() !== label) {
    await page.getByTestId('exploration-landmark-' + key).click();
    await expect(interact).toHaveText(label, { timeout: 12_000 });
  }
  await interact.click();
}

test.describe('Expedition Camp on the local stack', () => {
  test.skip(process.env.E2E_FULL !== '1', 'Requires local API, PostgreSQL and Redis');
  test.beforeEach(async () => flushAuthRateLimits());

  test('walks from Hoa Thiên, creates one party and accepts one invitation across two players', async ({ page, browser, baseURL }, info) => {
    test.setTimeout(90_000);
    const owner = await registerAndOnboard(page);
    const teammate = await browser.newContext({ baseURL });
    try {
      const guest = await teammate.newPage();
      const invited = await registerAndOnboard(guest);
      await page.goto('/explore');
      await page.getByTestId('exploration-open-atlas').click();
      await page.getByTestId('atlas-stop-tram-vien-chinh').click();
      await expect(page.getByTestId('atlas-route')).toHaveText('Sân Hoa Thiên → Sảnh Tông Môn → Trạm Viễn Chinh');
      await page.getByTestId('atlas-follow').click();
      for (const [label, path] of [
        ['Qua lối Sảnh Tông Môn', '/explore/sanh-tong-mon?destination=tram-vien-chinh'],
        ['Qua lối Trạm Viễn Chinh', camp],
      ]) {
        const interact = page.getByTestId('exploration-interact');
        await expect(interact).toHaveText(label, { timeout: 12_000 });
        await interact.click();
        await expect(page).toHaveURL((url) => url.pathname + url.search === path);
      }
      await expect(page.getByTestId('exploration-scene')).toHaveAttribute('data-world-art', 'draft', { timeout: 15_000 });
      await approach(page, 'expedition-party', 'Gặp Quản đội');
      const writes: string[] = [];
      page.on('request', (request) => {
        if (request.method() === 'POST' && new URL(request.url()).pathname === '/api/party') writes.push(request.url());
      });
      await page.getByTestId('party-create-name').fill('Đội Chinh Sơn');
      await page.getByTestId('party-create-submit').evaluate((button: HTMLButtonElement) => { button.click(); button.click(); });
      await expect(page.getByTestId('party-current')).toContainText('Đội Chinh Sơn');
      expect(writes).toHaveLength(1);
      const ownerApi = playerApi(page);
      const initial: MyPartyResponse = await ownerApi('/party/me');
      const duplicate = await page.request.post(apiBase() + '/api/party', { data: { name: 'Trùng đội' } });
      expect(duplicate.status()).toBe(409);
      expect((await duplicate.json()).error.code).toBe('ALREADY_IN_PARTY');

      const inviteeInput = page.getByTestId('party-invite-userid');
      await expect(inviteeInput).toBeVisible();
      await inviteeInput.fill(invited.userId);
      await page.getByTestId('party-invite-submit').click();
      const guestApi = playerApi(guest);
      await expect.poll(async () => {
        const result: PartyInviteListResponse = await guestApi('/party/invites/incoming');
        return result.invites.length;
      }).toBe(1);
      const pending: PartyInviteListResponse = await guestApi('/party/invites/incoming');
      await guest.goto(camp);
      await approach(guest, 'expedition-party', 'Gặp Quản đội');
      await guest.getByTestId('party-invite-accept-' + pending.invites[0].id).click();
      await expect(guest.getByTestId('party-current')).toContainText('Đội Chinh Sơn');
      await expect(guest.getByTestId('party-members')).toContainText(owner.charName);
      const joined: MyPartyResponse = await ownerApi('/party/me');
      expect(joined.party?.id).toBe(initial.party?.id);
      expect(joined.members.map((member) => member.userId).sort()).toEqual([owner.userId, invited.userId].sort());
      await expect(guest.getByTestId('expedition-coop-boss')).toHaveAttribute('href', '/party/coop-boss');
      await guest.getByTestId('expedition-party-dungeon').click();
      await expect(guest).toHaveURL((url) => url.pathname === '/party/dungeon');

      await page.goto('/party');
      await expect(page.getByTestId('party-hub-info')).toContainText('Đội Chinh Sơn');
      await page.getByTestId('party-back-to-expedition').click();
      await expect(page).toHaveURL((url) => url.pathname === camp && url.searchParams.get('focus') === 'expedition-party');
      await expect(page.getByTestId('party-members')).toContainText(invited.charName);
      expect(await page.getByTestId('expedition-panel').evaluate((panel) => panel.scrollWidth - panel.clientWidth)).toBeLessThanOrEqual(1);
      await page.screenshot({ path: info.outputPath('expedition-party-desktop.png') });
      await page.getByTestId('expedition-close').click();
      await approach(page, 'sect-hall-gate', 'Qua lối Sảnh Tông Môn');
      await expect(page).toHaveURL((url) => url.pathname === '/explore/sanh-tong-mon' && !url.search);
    } finally {
      await teammate.close();
    }
  });

  test.describe('mobile with reduced motion', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });

    test('opens the selected live boss and sends its exact id when attacking', async ({ page }, info) => {
      test.setTimeout(60_000);
      await registerAndOnboard(page);
      const api = playerApi(page);
      await page.goto(camp);
      const scene = page.getByTestId('exploration-scene');
      await expect(scene).toHaveAttribute('data-world-art', 'draft', { timeout: 15_000 });
      await page.screenshot({ path: info.outputPath('expedition-camp-mobile.png') });
      await approach(page, 'expedition-boss', 'Mở Bảng Boss Thế Giới');
      const { bosses }: { bosses: BossView[] } = await api('/boss/active');
      const active = bosses.filter((boss) => Date.parse(boss.expiresAt) > Date.now() + 60_000);
      expect(active.length, 'This check needs an active world boss with at least one minute left').toBeGreaterThan(0);
      const target = active[active.length - 1];
      const encounter = page.getByTestId('expedition-boss-' + target.id);
      await expect(encounter).toContainText(target.name);
      await expect(encounter).toContainText('Sinh lực');
      await page.screenshot({ path: info.outputPath('expedition-boss-mobile.png') });
      await page.getByTestId('expedition-open-boss-' + target.id).tap();
      await expect(page).toHaveURL((url) => url.pathname === '/boss' && url.searchParams.get('boss') === target.id);
      const detail = page.getByTestId('world-boss-detail');
      await expect(detail).toHaveAttribute('data-boss-id', target.id);
      await expect(detail).toContainText(target.name);
      const reply = page.waitForResponse((response) => response.url().endsWith('/api/boss/attack') && response.request().method() === 'POST');
      await detail.getByTestId('world-boss-attack').tap();
      const attack = await reply;
      expect(attack.request().postDataJSON().bossId).toBe(target.id);
      const outcome = await attack.json();
      expect(attack.ok(), JSON.stringify(outcome.error ?? {})).toBe(true);
      expect(BigInt(outcome.data.result.damageDealt)).toBeGreaterThan(0n);
      const after: { bosses: BossView[] } = await api('/boss/active');
      expect(after.bosses.find((boss) => boss.id === target.id)?.myDamage).toBe(outcome.data.result.myDamageTotal);
      await page.getByTestId('boss-back-to-expedition').tap();
      await expect(page).toHaveURL((url) => url.pathname === camp && url.searchParams.get('focus') === 'expedition-boss');
    });
  });

  test('keeps an unavailable spawn link from targeting a different boss', async ({ page }) => {
    await registerAndOnboard(page);
    await page.goto('/boss?boss=unavailable-expedition-encounter');
    await expect(page.getByTestId('boss-request-ended')).toBeVisible();
    await expect(page.getByTestId('world-boss-attack')).toHaveCount(0);
  });
});

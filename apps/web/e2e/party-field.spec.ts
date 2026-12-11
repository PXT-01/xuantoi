import { expect, test, type Page } from '@playwright/test';
import type { MyPartyDungeonRoomResponse } from '@xuantoi/shared';
import { apiBase, flushAuthRateLimits, registerAndOnboard } from './helpers';
import { playerApi } from './opening-story-helpers';

const field = '/explore/ai-song-tran';

async function visit(page: Page, key: string, prompt: string): Promise<void> {
  const interact = page.getByTestId('exploration-interact');
  if (await interact.innerText() !== prompt) {
    await page.getByTestId('exploration-landmark-' + key).click();
    await expect(interact).toHaveText(prompt, { timeout: 12_000 });
  }
  await interact.click();
}

test.describe('Twin Ward Pass on the local stack', () => {
  test.skip(process.env.E2E_FULL !== '1', 'Requires the local NestJS API, PostgreSQL and Redis');
  test.beforeEach(async () => flushAuthRateLimits());

  test('two players ready, secure opposite wards and each claim once across rooms', async ({ page, browser, baseURL }, info) => {
    test.setTimeout(120_000);
    const leader = await registerAndOnboard(page);
    const mobile = await browser.newContext({
      baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce',
    });
    try {
      const guest = await mobile.newPage();
      const partner = await registerAndOnboard(guest);
      const leaderApi = playerApi(page);
      const partnerApi = playerApi(guest);
      await leaderApi('/party', { name: 'Đội Song Trấn' });
      const { invite } = await leaderApi('/party/invites', { inviteeUserId: partner.userId });
      await partnerApi('/party/invites/' + invite.id + '/accept', {});

      await page.goto('/explore/tram-vien-chinh');
      await visit(page, 'party-field-gate', 'Qua lối Ải Song Trấn');
      await expect(page).toHaveURL((url) => url.pathname === field);
      await visit(page, 'field-desk', 'Gặp Quản sự Sơn Cốc');
      await page.getByTestId('party-dungeon-create-submit').click();
      await expect(page.getByTestId('party-dungeon-status-LOBBY')).toBeVisible();
      const lobby: MyPartyDungeonRoomResponse = await leaderApi('/party/dungeon/room?field=1');
      const roomId = lobby.room!.id;
      await expect(page.getByTestId('party-dungeon-start')).toBeDisabled();
      await page.getByTestId('party-dungeon-ready-toggle').click();

      await guest.goto(field);
      await expect(guest.getByTestId('exploration-scene')).toHaveAttribute('data-world-art', 'draft', { timeout: 15_000 });
      await visit(guest, 'field-desk', 'Gặp Quản sự Sơn Cốc');
      await guest.getByTestId('party-dungeon-join').tap();
      await expect(page.getByTestId('party-dungeon-participants')).toContainText(partner.charName, { timeout: 12000 });
      await expect(page.getByTestId('party-dungeon-start')).toBeDisabled();
      await guest.getByTestId('party-dungeon-ready-toggle').tap();
      await expect(page.getByTestId('party-dungeon-start')).toBeEnabled({ timeout: 12000 });
      await page.getByTestId('party-dungeon-start').click();
      await page.getByTestId('party-dungeon-confirm-confirm').click();
      await expect(page.getByTestId('party-dungeon-status-IN_PROGRESS')).toBeVisible();
      await expect(guest.getByTestId('party-dungeon-status-IN_PROGRESS')).toBeVisible({ timeout: 12000 });
      const active: MyPartyDungeonRoomResponse = await leaderApi('/party/dungeon/room?field=1');
      expect(active.currentRun).toBeNull();
      expect(active.myReward).toBeNull();

      await page.getByTestId('party-field-guide-west').click();
      await visit(page, 'field-west', 'Mở Trấn Tây');
      await page.getByTestId('party-field-secure').click();
      await expect(page.getByTestId('party-field-secured')).toContainText(leader.charName);
      const conflicting = await page.request.post(apiBase() + '/api/party/dungeon/field/stations', { data: { roomId, station: 'east' } });
      expect(conflicting.status()).toBe(409);
      expect((await conflicting.json()).error.code).toBe('FIELD_ALREADY_ASSIGNED');

      await guest.goto(field);
      await expect(guest.getByTestId('exploration-landmark-field-west')).toHaveAttribute('data-secured', 'true');
      await visit(guest, 'field-east', 'Mở Trấn Đông');
      await expect(guest.getByTestId('party-field-secure')).toBeInViewport({ ratio: 1 });
      await guest.screenshot({ path: info.outputPath('field-station-mobile.png') });
      await guest.getByTestId('party-field-secure').tap();
      await expect(guest.getByTestId('party-field-secured')).toContainText(partner.charName);
      const finished: MyPartyDungeonRoomResponse = await partnerApi('/party/dungeon/room');
      expect(finished.room?.status).toBe('COMPLETED');
      expect(finished.room?.field).toEqual({ west: leader.userId, east: partner.userId });
      expect(finished.currentRun?.combatSummaryJson?.mode).toBe('field-expedition');
      const runId = finished.currentRun!.id;

      await expect(page.getByTestId('party-field-guide-cache')).toBeVisible({ timeout: 12000 });
      await page.getByTestId('party-field-guide-cache').click();
      await visit(page, 'field-cache', 'Mở Kho Sơn Cốc');
      await page.getByTestId('party-field-claim').click();
      await expect(page.getByTestId('party-field-claimed')).toBeVisible();
      const duplicate = await page.request.post(apiBase() + '/api/party/dungeon/runs/' + runId + '/claim-reward');
      expect(duplicate.status()).toBe(409);
      expect((await duplicate.json()).error.code).toBe('REWARD_ALREADY_CLAIMED');

      await page.getByTestId('party-field-close').click();
      await visit(page, 'field-desk', 'Gặp Quản sự Sơn Cốc');
      await page.getByTestId('party-dungeon-create-submit').click();
      await expect(page.getByTestId('party-dungeon-status-LOBBY')).toBeVisible();
      await guest.getByTestId('party-field-close').tap();
      await visit(guest, 'field-cache', 'Mở Kho Sơn Cốc');
      await guest.getByTestId('party-field-claim').tap();
      await expect(guest.getByTestId('party-field-claimed')).toBeVisible();
      const detail = await partnerApi('/party/dungeon/runs/' + runId);
      expect(detail.rewards.map((reward: { status: string }) => reward.status)).toEqual(['CLAIMED', 'CLAIMED']);
      await guest.screenshot({ path: info.outputPath('field-cache-mobile.png') });
    } finally {
      await mobile.close();
    }
  });
});

#!/usr/bin/env node
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';

const base = (process.env.SMOKE_API_BASE ?? 'http://localhost:3000').replace(/\/+$/, '');
const lang = 'npc_lang_van_sinh';
const moc = 'npc_moc_thanh_y';
const admission = 'phamnhan_main_01';
const seed = 'phamnhan_realm_01';
const blackwood = 'luyenkhi_main_01';
const volumeOne = 'phase21_ch01_main_01';
const backMountain = 'story_dgn_phamnhan_back_mountain';
const blackwoodTrial = 'story_dgn_luyenkhi_hac_lam_trial';

class Player {
  cookies = new Map();
  suffix = randomBytes(4).toString('hex');
  password = 'Smoke!Opening975';

  async request(path, input, accepted = [200, 201]) {
    const response = await fetch(`${base}/api${path}`, {
      method: input === undefined ? 'GET' : 'POST',
      headers: {
        Cookie: [...this.cookies].map(([key, value]) => `${key}=${value}`).join('; '),
        ...(input === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: input === undefined ? undefined : JSON.stringify(input),
      signal: AbortSignal.timeout(10_000),
    });
    for (const cookie of response.headers.getSetCookie()) {
      const pair = cookie.split(';', 1)[0];
      const separator = pair.indexOf('=');
      const name = pair.slice(0, separator);
      const value = pair.slice(separator + 1);
      if (value) this.cookies.set(name, value);
      else this.cookies.delete(name);
    }
    const result = await response.json();
    assert.ok(accepted.includes(response.status), `${path}: ${response.status} ${result.error?.code ?? ''}`);
    return response.ok ? result.data : result.error;
  }

  async create(sectKey) {
    await this.request('/_auth/register', { email: this.email, password: this.password });
    const { character } = await this.request('/character/onboard', { name: `Thu${this.suffix}`, sectKey });
    assert.equal(character.realmKey, 'phamnhan');
    return character;
  }

  get email() {
    return `smoke-opening-${this.suffix}@xt.local`;
  }

  async login() {
    this.cookies.clear();
    await this.request('/_auth/login', { email: this.email, password: this.password });
  }

  async quest(questKey, required = true) {
    const { quests } = await this.request('/quests/me');
    const quest = quests.find(({ key }) => key === questKey);
    if (required) assert.ok(quest, questKey);
    return quest;
  }

  accept(questKey) {
    return this.request('/quests/accept', { questKey });
  }

  claim(questKey) {
    return this.request('/quests/claim', { questKey });
  }

  async choice(npc, nodeId, choiceKey) {
    const { node } = await this.request(`/story/dialogue/${npc}`);
    assert.equal(node.nodeId, nodeId);
    assert.ok(node.choices.some(({ key }) => key === choiceKey), choiceKey);
    return this.request(`/story/dialogue/${npc}/choice`, { nodeId, choiceKey });
  }

  async item(itemKey) {
    const { items } = await this.request('/inventory');
    const item = items.find((row) => row.itemKey === itemKey);
    assert.ok(item, `Missing ${itemKey}`);
    return item;
  }

  async equip(itemKey) {
    const item = await this.item(itemKey);
    await this.request('/inventory/equip', { inventoryItemId: item.id });
  }

  async use(itemKey) {
    const item = await this.item(itemKey);
    return this.request('/inventory/use', { inventoryItemId: item.id });
  }
}

async function completeAdmission(player) {
  await player.accept(admission);
  await player.choice(lang, 'story_dlg_lang_van_sinh_admission', 'report_to_moc_thanh_y');
  await player.choice(moc, 'story_dlg_moc_thanh_y_back_mountain', 'prepare_for_son_coc');
  const { count: required } = (await player.quest(admission)).steps.find(({ id }) => id === 'step_03');
  const combatTurns = [];
  for (let count = 1; count <= required; count++) {
    const { encounter: start } = await player.request('/combat/encounter/start', { dungeonKey: 'son_coc' });
    assert.equal(start.monster.key, 'son_thu_lon');
    let encounter = start;
    let turns = 0;
    while (encounter.status === 'ACTIVE' && encounter.monsterIndex === 0 && turns < 25) {
      ({ encounter } = await player.request(`/combat/encounter/${start.id}/action`, {}));
      turns++;
    }
    assert.equal(encounter.monsterIndex, 1, 'Defeat the valley rodent using player actions');
    const quest = await player.quest(admission);
    assert.equal(quest.steps.find(({ id }) => id === 'step_03').currentCount, count);
    combatTurns.push(turns);
    await player.request(`/combat/encounter/${start.id}/abandon`, {});
  }
  assert.equal((await player.quest(admission)).status, 'COMPLETED');
  await player.claim(admission);
  return combatTurns;
}

async function reachBlackwood(player, strategy) {
  const { exp: initialExp, realmStage: initialStage, stamina: initialStamina } = await player.create(strategy.sect);
  const rodentTurns = await completeAdmission(player);
  const { character: afterAdmission } = await player.request('/character/state');
  await player.accept(seed);
  if (strategy.decline) {
    await player.choice(lang, 'story_dlg_lang_van_sinh_seed_truth', 'decline');
    await player.choice(lang, 'story_dlg_lang_van_sinh_seed_permission', 'accept');
  } else {
    await player.choice(lang, 'story_dlg_lang_van_sinh_seed_truth', 'accept');
  }
  const { run } = await player.request(`/story/dungeons/${backMountain}/start`, {});
  const path = strategy.decline ? 'tracks' : 'stream';
  const search = `/story/dungeons/${run.id}/search`;
  const [first, repeated] = await Promise.all([player.request(search, { path }), player.request(search, { path })]);
  assert.equal(first.run.status, 'CLEARED');
  assert.deepEqual(repeated.run, first.run);
  assert.deepEqual(first.run.killedMonsters, []);
  const { granted } = await player.request(`/story/dungeons/${run.id}/claim`, {});
  assert.ok(granted.items.some(({ itemKey }) => itemKey === 'linh_lo_dan'));
  const { node: report } = await player.request(`/story/dialogue/${lang}`);
  await player.choice(lang, 'story_dlg_lang_van_sinh_seed_return', 'report');
  await player.claim(seed);
  const { character: before } = await player.request('/character/state');
  await player.use('co_thien_dan');
  const { character: after } = await player.request('/character/state');
  assert.ok(BigInt(after.exp) > BigInt(before.exp) || after.realmStage > before.realmStage, 'Use awarded Cổ Thiên Đan');
  let breakthroughAttempts = 0;
  let breakthrough;
  do {
    ({ outcome: breakthrough } = await player.request('/character/breakthrough/attempt', {}));
    breakthroughAttempts++;
    if (!breakthrough.success) {
      assert.equal(breakthrough.character.realmKey, 'phamnhan');
      assert.equal(breakthrough.character.exp, after.exp);
    }
  } while (!breakthrough.success && breakthroughAttempts < 6);
  assert.equal(breakthrough.character.realmKey, 'luyenkhi');
  await player.accept(blackwood);
  await player.choice(lang, 'story_dlg_lang_van_sinh_blackwood_departure', 'follow_blackwood_trace');
  return {
    initialExp,
    initialStage,
    initialStamina,
    admissionStamina: afterAdmission.stamina,
    rodentTurns,
    beforePill: before.exp,
    afterPill: after.exp,
    breakthroughAttempts,
    path,
    clue: report.text,
  };
}

function trialSnapshot(encounter) {
  const { hp, hpMax, mp, mpMax, pillsUsed, turns } = encounter.trial;
  return { hp, hpMax, mp, mpMax, pillsUsed, turns };
}

async function battle(player, start, strategy, verifyRetry = false) {
  let encounter = start;
  let guarded = false;
  let resumed = false;
  let duplicate = false;
  while (encounter.status === 'ACTIVE' && encounter.trial.turns < 45) {
    const { trial } = encounter;
    let action = strategy.next(trial);
    if (action.guard) guarded = true;
    action = { ...action, expectedTurn: trial.turns };
    const path = `/combat/encounter/${start.id}/action`;
    if (verifyRetry && !duplicate) {
      const [first, second] = await Promise.all([player.request(path, action), player.request(path, action)]);
      assert.equal(first.encounter.trial.turns, trial.turns + 1);
      assert.deepEqual(trialSnapshot(second.encounter), trialSnapshot(first.encounter));
      encounter = first.encounter;
      duplicate = true;
    } else {
      ({ encounter } = await player.request(path, action));
    }
    if (verifyRetry && !resumed && encounter.status === 'ACTIVE') {
      await player.login();
      const { activeRun } = await player.request('/story/dungeons');
      assert.equal(activeRun.encounter.id, start.id);
      assert.deepEqual(trialSnapshot(activeRun.encounter), trialSnapshot(encounter));
      resumed = true;
    }
  }
  return { encounter, guarded };
}

async function verifyBlackwoodLoss(player, runId, encounter) {
  assert.equal(encounter.status, 'LOST', JSON.stringify(trialSnapshot(encounter)));
  const quest = await player.quest(blackwood);
  assert.ok(quest.steps.slice(1).every(({ done }) => !done), 'A loss grants no story evidence');
  const { code } = await player.request(`/story/dungeons/${runId}/claim`, {}, [409]);
  assert.equal(code, 'RUN_NOT_CLEARED');
}

async function finishBlackwood(player, strategy) {
  assert.notEqual((await player.quest(volumeOne, false))?.status, 'AVAILABLE');
  const endpoint = `/story/dungeons/${blackwoodTrial}/start`;
  if (strategy.guard) {
    const { run: first } = await player.request(endpoint, {});
    const { encounter: lost } = await battle(player, first.encounter, { next: () => ({ guard: true }) });
    await verifyBlackwoodLoss(player, first.id, lost);
  }
  async function openRun() {
    const [{ run }, { run: repeated }] = await Promise.all([player.request(endpoint, {}), player.request(endpoint, {})]);
    assert.equal(repeated.id, run.id, 'Concurrent start opens one run');
    assert.ok(run.encounter?.trial, 'Opening Hắc Lâm starts an actual encounter');
    for (const operation of ['advance', 'clear']) {
      const { code } = await player.request(`/story/dungeons/${run.id}/${operation}`, {}, [409]);
      assert.equal(code, 'RUN_COMBAT_REQUIRED', `Legacy ${operation} cannot bypass combat`);
    }
    return run;
  }
  let run = await openRun();
  let { encounter, guarded } = await battle(player, run.encounter, strategy, true);
  let firstLoss;
  if (encounter.status === 'LOST' && strategy.retry) {
    await verifyBlackwoodLoss(player, run.id, encounter);
    firstLoss = trialSnapshot(encounter);
    const lostRunId = run.id;
    run = await openRun();
    assert.notEqual(run.id, lostRunId, 'Retry opens a fresh encounter');
    ({ encounter, guarded } = await battle(player, run.encounter, { next: strategy.retry }, true));
    assert.ok(guarded, 'Burst retry guards the telegraphed strike before resuming skills');
  }
  assert.equal(encounter.status, 'WON', JSON.stringify(trialSnapshot(encounter)));
  if (strategy.guard) assert.ok(guarded, 'Guard during the shadow-strike telegraph');
  const quest = await player.quest(blackwood);
  assert.equal(quest.steps.find(({ id }) => id === 'step_02').currentCount, 1);
  assert.equal(quest.steps.find(({ id }) => id === 'step_03').currentCount, 1);
  const claim = `/story/dungeons/${run.id}/claim`;
  const rewards = await Promise.all([player.request(claim, {}, [200, 409]), player.request(claim, {}, [200, 409])]);
  assert.equal(rewards.filter(({ granted }) => granted).length, 1);
  assert.equal(rewards.filter(({ code: error }) => error === 'RUN_ALREADY_CLAIMED').length, 1);
  assert.ok(rewards.find(({ granted }) => granted).granted.items.some(({ itemKey }) => itemKey === 'co_thien_dan'));
  const { code: claimed } = await player.request(endpoint, {}, [409]);
  assert.equal(claimed, 'DUNGEON_ALREADY_CLEARED');
  await player.choice(lang, 'story_dlg_lang_van_sinh_blackwood_return', 'report_the_diversion');
  await player.claim(blackwood);
  assert.equal((await player.quest(volumeOne)).status, 'AVAILABLE');
  const { character: beforeExpPill } = await player.request('/character/state');
  await player.use('co_thien_dan');
  const { character: afterExpPill } = await player.request('/character/state');
  assert.ok(BigInt(afterExpPill.exp) > BigInt(beforeExpPill.exp) || afterExpPill.realmStage > beforeExpPill.realmStage);
  if (!strategy.guard) {
    const { character: before } = await player.request('/character/state');
    await player.use('linh_lo_dan');
    const { character: after } = await player.request('/character/state');
    assert.ok(after.mp > before.mp, 'The Hậu Sơn reward restores MP spent in Hắc Lâm');
  }
  return { start: trialSnapshot(run.encounter), finish: trialSnapshot(encounter), firstLoss };
}

async function main() {
  const attackSkill = (trial) => trial.mp >= 12 ? { skillKey: 'kiem_khi_chem' } : {};
  const attack = {
    sect: 'thanh_van',
    prepare: (player) => player.equip('so_kiem'),
    next: attackSkill,
    retry: (trial) => trial.telegraph ? { guard: true } : attackSkill(trial),
  };
  const sustain = {
    sect: 'huyen_thuy',
    decline: true,
    guard: true,
    async prepare(player) {
      await player.request('/shop/buy', { itemKey: 'pham_giap', qty: 1 });
      await player.equip('so_kiem');
      await player.request('/shop/buy', { itemKey: 'huyet_chi_dan', qty: 1 });
    },
    equipAfterPreview: (player) => player.equip('pham_giap'),
    next: (trial) => {
      if (trial.telegraph) return { guard: true };
      if (!trial.counterReady && trial.hpMax - trial.hp >= 20 && !trial.pillsUsed) {
        return { itemKey: 'huyet_chi_dan' };
      }
      return {};
    },
  };
  let firstClue;
  for (const [name, strategy] of Object.entries({ attack, sustain })) {
    const player = new Player();
    const progression = await reachBlackwood(player, strategy);
    assert.ok(progression.clue, 'The Hậu Sơn report includes a clue');
    if (firstClue) assert.notEqual(progression.clue, firstClue);
    firstClue = progression.clue;
    if (strategy.decline) {
      await player.login();
      assert.equal((await player.quest(blackwood)).status, 'ACCEPTED');
    }
    await strategy.prepare(player);
    const { preparations } = await player.request(`/story/dungeons/${blackwoodTrial}/preparation`);
    assert.deepEqual(preparations.map(({ key }) => key).sort(), ['burst', 'endurance']);
    for (const build of preparations) {
      assert.ok(build.strikeDamage.guardedMax < build.strikeDamage.max);
      assert.ok(build.counterDamage.max > build.basicDamage.max);
    }
    const burst = preparations.find(({ key }) => key === 'burst');
    const endurance = preparations.find(({ key }) => key === 'endurance');
    assert.ok(endurance.stats.defense > burst.stats.defense, 'Equipping Phàm Giáp raises defense');
    await strategy.equipAfterPreview?.(player);
    const battleResult = await finishBlackwood(player, strategy);
    console.log(JSON.stringify({
      name,
      progression,
      preparation: preparations.map(({ key, stats, strikeDamage }) => ({ key, stats, strikeDamage })),
      ...battleResult,
    }));
  }
}

async function checkSectActivity() {
  const first = new Player();
  const second = new Player();
  await first.create('thanh_van');
  await second.create('thanh_van');

  const path = '/sect-war/current';
  const before = await first.request(path);
  const dailyPoints = before.activities.find(({ key }) => key === 'daily_login').points;
  const questPoints = before.activities.find(({ key }) => key === 'quest_complete').points;
  assert.ok(before.me.hasSect);
  assert.equal(before.me.personalPoints, 0);
  const claims = await Promise.all([
    first.request('/daily-login/claim', {}),
    first.request('/daily-login/claim', {}),
  ]);
  assert.deepEqual(claims.map(({ claimed }) => claimed).sort(), [false, true], 'One daily check-in claim wins');
  assert.equal((await first.request(path)).me.personalPoints, dailyPoints);
  await completeAdmission(first);
  await second.request('/daily-login/claim', {});

  const [firstView, secondView] = await Promise.all([first.request(path), second.request(path)]);
  assert.equal(firstView.weekKey, secondView.weekKey);
  assert.equal(firstView.me.sectId, secondView.me.sectId);
  assert.equal(firstView.me.personalPoints, dailyPoints + questPoints);
  assert.equal(secondView.me.personalPoints, dailyPoints);
  assert.deepEqual(firstView.me.breakdown.map(({ activityKey }) => activityKey).sort(), ['daily_login', 'quest_complete']);
  assert.equal(firstView.me.sectPoints, secondView.me.sectPoints);
  assert.ok(firstView.me.sectPoints >= (before.me.sectPoints ?? 0) + 2 * dailyPoints + questPoints);
  const ranking = firstView.leaderboard.find(({ sectId }) => sectId === firstView.me.sectId);
  assert.equal(ranking?.points, firstView.me.sectPoints);
  assert.ok(ranking.contributors >= 2);
  console.log(JSON.stringify({
    week: firstView.weekKey,
    personal: [firstView.me.personalPoints, secondView.me.personalPoints],
    groupPoints: firstView.me.sectPoints,
    contributors: ranking.contributors,
  }));
}

await (process.argv.includes('--sect-activity') ? checkSectActivity() : main());

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { createI18n } from 'vue-i18n';
import { setActivePinia, createPinia } from 'pinia';
import {
  HAU_SON_DUNGEON_KEY,
  HAC_LAM_TRIAL_KEY,
  KIM_SON_TRIAL_KEY,
  MOC_HUYEN_LAM_TRIAL_KEY,
  dungeonByKey,
  monsterByKey,
  storyTrialDungeonByKey,
  type SectKey,
  type StoryCombatPreparation,
  type StoryCombatTrialView,
} from '@xuantoi/shared';
import type { EncounterView } from '@/api/combat';
import type {
  StoryDungeonAvailabilityStatus,
  StoryDungeonClaimResult,
  StoryDungeonRunStatus,
  StoryDungeonRunView,
  StoryDungeonView as StoryDungeonViewModel,
} from '@/api/storyDungeon';

/**
 * Phase 12.8.D — StoryDungeonView UI test coverage.
 *
 * Cover §F mục 1 + 2 + 4 + 5 cho `StoryDungeonView.vue`:
 *   - 1. renders locked / available / cleared status badges + counters.
 *   - 2. start button calls API + toast success.
 *   - 4. claim reward success state → reward modal mở + toast success.
 *   - 5. API error fallback → render error block, không crash.
 *
 * Mock `@/api/storyDungeon` để Pinia store thật chạy → cover store ↔ view loop.
 */

const fetchListMock = vi.fn();
const fetchOneMock = vi.fn();
const startMock = vi.fn();
const advanceMock = vi.fn();
const clearMock = vi.fn();
const claimMock = vi.fn();
const searchMock = vi.fn();
const preparationMock = vi.fn();
const actionMock = vi.fn();
const listInventoryMock = vi.fn();
const skillStateMock = vi.fn();

vi.mock('@/api/storyDungeon', () => ({
  fetchStoryDungeonList: (...a: unknown[]) => fetchListMock(...a),
  fetchStoryDungeon: (...a: unknown[]) => fetchOneMock(...a),
  startStoryDungeon: (...a: unknown[]) => startMock(...a),
  advanceStoryDungeon: (...a: unknown[]) => advanceMock(...a),
  clearStoryDungeon: (...a: unknown[]) => clearMock(...a),
  claimStoryDungeon: (...a: unknown[]) => claimMock(...a),
  searchStoryDungeon: (...a: unknown[]) => searchMock(...a),
  fetchStoryTrialPreparation: (...a: unknown[]) => preparationMock(...a),
}));
vi.mock('@/api/combat', () => ({
  performAction: (...args: unknown[]) => actionMock(...args),
}));
vi.mock('@/api/inventory', () => ({
  listInventory: () => listInventoryMock(),
}));
vi.mock('@/api/skill', () => ({
  getSkillState: () => skillStateMock(),
}));

const toastPushMock = vi.fn();

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({
    isAuthenticated: true,
    hydrate: vi.fn().mockResolvedValue(undefined),
  }),
}));

const characterFixture = {
  id: 'c1', realmKey: 'phamnhan', sectKey: null as SectKey | null, mp: 24, stamina: 10,
};
vi.mock('@/stores/game', () => ({
  useGameStore: () => ({
    character: characterFixture,
    fetchState: vi.fn().mockResolvedValue(undefined),
  }),
}));

vi.mock('@/stores/toast', () => ({
  useToastStore: () => ({ push: toastPushMock }),
}));

const routerReplaceMock = vi.fn();
vi.mock('vue-router', () => ({
  useRouter: () => ({ replace: routerReplaceMock, push: vi.fn() }),
  useRoute: () => ({ query: {} }),
}));

vi.mock('@/components/shell/AppShell.vue', () => ({
  default: {
    name: 'AppShellStub',
    template: '<div data-testid="app-shell"><slot /></div>',
  },
}));

import StoryDungeonView from '@/views/StoryDungeonView.vue';

const messages = {
  vi: {
    common: { close: 'Đóng', loadingData: 'Đang tải…' },
    storyDungeon: {
      title: 'Bí Cảnh Cốt Truyện',
      subtitle: 'sub',
      totalCount: 'Tổng: {n}',
      availableCount: 'Có thể vào: {n}',
      lockedCount: 'Khoá: {n}',
      clearedCount: 'Đã thông: {n}',
      regionHint: 'Khu vực: {region}',
      realmHint: 'Đề nghị: {realm}',
      rewardPreview: '+{linhThach} LT · +{tienNgoc} TN · +{exp} EXP',
      oneTimeBadge: '1 LẦN',
      start: 'Khởi hành',
      resume: 'Tiếp tục',
      startToast: 'Bí cảnh {name} đã khởi hành.',
      advanceToast: 'Đã tiến — {cur}/{total}.',
      readyToClearToast: 'Sẵn sàng kết thúc.',
      clearToast: 'Đã hoàn tất.',
      claimToast: 'Đã lĩnh +{linhThach} LT · +{exp} EXP.',
      empty: 'Chưa có bí cảnh.',
      emptyFiltered: 'Không có {filter}.',
      filter: { all: 'Tất cả', available: 'Có thể', locked: 'Khoá', cleared: 'Đã thông' },
      status: { available: 'Có thể vào', locked: 'Đang khoá', cleared: 'Đã thông' },
      metric: {
        requiredQuest: 'Quest yêu cầu',
        encounters: 'Số bước',
        boss: 'Đại ma',
        bonusReward: 'Thưởng',
      },
      run: {
        activeBadge: 'Đang trong',
        progress: 'Bước {cur}/{total}',
        currentMonster: 'Sắp đối đầu',
        monsterStat: 'Lv {lv} · HP {hp} · Công {atk}',
        killedTitle: 'Đã hạ ({n})',
        bossHint: 'Boss: {name}',
        rewardPreview: '+{linhThach} LT · +{tienNgoc} TN · +{exp} EXP',
        realmHint: 'Realm: {realm}',
        advance: 'Tiến',
        clear: 'Kết',
        claim: 'Lĩnh',
        entryDialogue: 'Đầu',
        clearDialogue: 'Kết thoại',
      },
      runStatus: {
        ACTIVE: 'Đang vận hành',
        CLEARED: 'Đã thông',
        CLAIMED: 'Đã lĩnh',
        FAILED: 'Thất bại',
      },
      trial: {
        turns: 'Số lượt',
        pills: 'Đan đã dùng',
        telegraph: 'Tịch Linh Ảnh tụ bóng',
        reserveMp: 'Giữ lại {mp} MP',
        rootDrainReserve: 'Rễ cây sắp siết. Giữ ít nhất {mp} MP sau hành động.',
        assassinStrike: 'Dùng kỹ năng gây sát thương trực tiếp để ngắt đòn.',
        interrupt: 'Ngắt ám kích',
        noInterrupt: 'Không có kỹ năng ngắt đòn với lượng MP này.',
        guard: 'Phòng thủ',
        counter: 'Phản công',
        victory: 'Đã hạ Tịch Linh Ảnh',
        defeat: 'Bạn đã bại',
      },
      search: { stream: 'Lần theo dòng suối · {cost} MP', tracks: 'Dò theo dấu chân · {cost} thể lực' },
      dialogue: {
        narratorFallback: 'Người dẫn',
        empty: 'Trống.',
      },
      reward: {
        modalTitle: 'Lĩnh thưởng',
        modalSubtitle: 'Đã hoàn tất {templateKey}.',
        linhThach: '+{n} LT',
        tienNgoc: '+{n} TN',
        exp: '+{n} EXP',
        item: '{name} ×{qty}',
      },
      errors: {
        DUNGEON_LOCKED: 'Khoá: chưa đủ điều kiện.',
        NO_CHARACTER: 'Chưa có nhân vật.',
        UNKNOWN: 'Lỗi.',
        UNKNOWN_ERROR: 'Lỗi.',
      },
    },
  },
};

function makeI18n() {
  return createI18n({
    legacy: false,
    locale: 'vi',
    fallbackLocale: 'vi',
    missingWarn: false,
    fallbackWarn: false,
    messages,
  });
}

function buildDungeon(
  partial: Partial<StoryDungeonViewModel> & {
    key: string;
    status: StoryDungeonAvailabilityStatus;
  },
): StoryDungeonViewModel {
  return {
    key: partial.key,
    titleI18nKey: partial.titleI18nKey ?? `story.${partial.key}.title`,
    descriptionI18nKey: partial.descriptionI18nKey ?? `story.${partial.key}.desc`,
    titleVi: partial.titleVi ?? `Bí cảnh ${partial.key}`,
    descriptionVi: partial.descriptionVi ?? 'desc',
    requiredQuestKey: partial.requiredQuestKey ?? 'q1',
    requiredQuestStep: partial.requiredQuestStep ?? null,
    regionKey: partial.regionKey ?? 'son_coc',
    recommendedRealm: partial.recommendedRealm ?? 'phamnhan',
    minRealmKey: partial.minRealmKey ?? null,
    npcKey: partial.npcKey ?? null,
    entryDialogueKey: partial.entryDialogueKey ?? null,
    clearDialogueKey: partial.clearDialogueKey ?? null,
    monsters: partial.monsters ?? [],
    boss: partial.boss ?? null,
    rewardHint: partial.rewardHint ?? null,
    oneTime: partial.oneTime ?? true,
    status: partial.status,
    combatTrial: partial.combatTrial,
  };
}

function buildRun(
  partial: Partial<StoryDungeonRunView> & { id: string; status: StoryDungeonRunStatus },
): StoryDungeonRunView {
  return {
    id: partial.id,
    templateKey: partial.templateKey ?? 'a',
    status: partial.status,
    currentStep: partial.currentStep ?? 0,
    totalSteps: partial.totalSteps ?? 3,
    currentMonster: partial.currentMonster ?? null,
    killedMonsters: partial.killedMonsters ?? [],
    startedAt: partial.startedAt ?? '2026-05-07T00:00:00.000Z',
    clearedAt: partial.clearedAt ?? null,
    claimedAt: partial.claimedAt ?? null,
    rewardHint: partial.rewardHint ?? null,
    encounter: partial.encounter,
  };
}

function mountView() {
  return mount(StoryDungeonView, {
    attachTo: document.body,
    global: { plugins: [makeI18n()], stubs: { RouterLink: true } },
  });
}

beforeEach(() => {
  characterFixture.realmKey = 'phamnhan';
  characterFixture.sectKey = null;
  setActivePinia(createPinia());
  fetchListMock.mockReset();
  fetchOneMock.mockReset();
  startMock.mockReset();
  advanceMock.mockReset();
  clearMock.mockReset();
  claimMock.mockReset();
  searchMock.mockReset();
  preparationMock.mockReset();
  actionMock.mockReset();
  listInventoryMock.mockReset();
  listInventoryMock.mockResolvedValue([]);
  skillStateMock.mockReset();
  skillStateMock.mockResolvedValue({ maxEquipped: 4, learned: [] });
  toastPushMock.mockReset();
  routerReplaceMock.mockReset();
});

afterEach(() => {
  document.body.innerHTML = '';
});

describe('StoryDungeonView — interactive Hắc Lâm trial', () => {
  const key = 'story_dgn_luyenkhi_hac_lam_trial';
  const dungeon = buildDungeon({ key, status: 'available', titleVi: 'Hắc Lâm Tâm Thử', combatTrial: true });

  function encounter(id: string, status: EncounterView['status'], turns: number): EncounterView {
    return {
      id, status,
      dungeon: dungeonByKey('hac_lam')!,
      monster: monsterByKey('tich_linh_anh')!,
      monsterHp: status === 'WON' ? 0 : 65,
      monsterIndex: 0,
      log: [],
      reward: null,
      trial: {
        turns, hp: status === 'LOST' ? 0 : 72,
        hpMax: 100, mp: 30, mpMax: 50, pillsUsed: 0,
        telegraph: status === 'ACTIVE' && turns === 2 ? 'SHADOW_STRIKE' : null,
        counterReady: status === 'ACTIVE' && turns === 3,
      },
    };
  }

  it('loads both server-calculated preparations when requested', async () => {
    fetchListMock.mockResolvedValue({ dungeons: [dungeon], activeRun: null });
    const burst: StoryCombatPreparation = {
      key: 'burst',
      equippedItems: [{ itemKey: 'so_kiem', slot: 'WEAPON', owned: true, equipped: false }],
      stats: { attack: 27, defense: 12, hp: 120, hpMax: 120, mp: 54, mpMax: 54 },
      basicDamage: { min: 20, max: 25 },
      strikeDamage: { min: 57, max: 61, guardedMin: 15, guardedMax: 20 },
      counterDamage: { min: 32, max: 36 },
      skill: null,
      pills: [],
    };
    const endurance: StoryCombatPreparation = {
      ...burst, key: 'endurance', strikeDamage: { min: 46, max: 50, guardedMin: 10, guardedMax: 12 },
    };
    preparationMock.mockResolvedValue([burst, endurance]);

    const view = mountView();
    await flushPromises();
    expect(preparationMock).not.toHaveBeenCalled();
    const compare = view.get<HTMLDetailsElement>('details[data-testid="story-trial-preparation"]');
    compare.element.open = true;
    await compare.trigger('toggle');
    await flushPromises();
    expect(preparationMock).toHaveBeenCalledWith(key);
    expect(compare.text()).toContain('57–61');
    expect(compare.text()).toContain('10–12');
    view.unmount();
  });

  it('resumes a telegraphed turn, guards once, and claims after the server declares victory', async () => {
    let run = buildRun({ id: 'r1', templateKey: key, status: 'ACTIVE', encounter: encounter('r1', 'ACTIVE', 2) });
    fetchListMock.mockImplementation(async () => ({ dungeons: [dungeon], activeRun: run }));
    actionMock.mockResolvedValueOnce(encounter('r1', 'ACTIVE', 3));
    actionMock.mockImplementationOnce(async () => {
      const won = encounter('r1', 'WON', 4);
      run = { ...run, status: 'CLEARED', encounter: won };
      return won;
    });
    claimMock.mockImplementationOnce(async () => {
      run = { ...run, status: 'CLAIMED', claimedAt: '2026-05-07T00:02:00.000Z' };
      return {
        runId: 'r1', templateKey: key, claimedAt: run.claimedAt,
        granted: { linhThach: 200, tienNgoc: 0, exp: 480, items: [{ itemKey: 'co_thien_dan', qty: 1 }] },
      };
    });

    const view = mountView();
    await flushPromises();
    expect(view.get('[data-testid="story-trial-telegraph"]').text()).toContain('tụ bóng');
    expect(view.find('[data-testid="story-dungeon-run-advance"]').exists()).toBe(false);
    const guard = view.get('[data-testid="story-trial-guard"]');
    await Promise.all([guard.trigger('click'), guard.trigger('click')]);
    await flushPromises();
    expect(actionMock.mock.calls).toEqual([['r1', { expectedTurn: 2, guard: true }]]);
    expect(view.get('[data-testid="story-trial-counter"]').text()).toBe('Phản công');
    await view.get('[data-testid="story-trial-skill-basic_attack"]').trigger('click');
    await flushPromises();
    expect(actionMock).toHaveBeenLastCalledWith('r1', { expectedTurn: 3 });
    expect(view.get('[data-testid="story-trial-result"]').text()).toBe('Đã hạ Tịch Linh Ảnh');
    expect(view.find('[data-testid="story-dungeon-run-clear"]').exists()).toBe(false);
    await view.get('[data-testid="story-dungeon-run-claim"]').trigger('click');
    await flushPromises();
    expect(claimMock.mock.calls).toEqual([['r1']]);
    expect(document.querySelector('[data-testid="story-dungeon-reward-use"]')).not.toBeNull();
    expect(view.find('[data-testid="story-dungeon-run-claim"]').exists()).toBe(false);
    view.unmount();
  });

  it('shows the persisted defeat and starts a fresh attempt', async () => {
    let run = buildRun({ id: 'lost', templateKey: key, status: 'FAILED', encounter: encounter('lost', 'LOST', 3) });
    fetchListMock.mockImplementation(async () => ({ dungeons: [dungeon], activeRun: run }));
    startMock.mockImplementationOnce(async () => {
      run = buildRun({ id: 'retry', templateKey: key, status: 'ACTIVE', encounter: encounter('retry', 'ACTIVE', 0) });
      return run;
    });

    const view = mountView();
    await flushPromises();
    expect(view.get('[data-testid="story-trial-result"]').text()).toBe('Bạn đã bại');
    expect(view.find('[data-testid="story-dungeon-run-claim"]').exists()).toBe(false);
    await view.get('[data-testid="story-dungeon-run-retry"]').trigger('click');
    await flushPromises();
    expect(startMock.mock.calls).toEqual([[key]]);
    expect(view.get('[data-testid="story-trial-turns"]').text()).toBe('0');
    expect(view.find('[data-testid="story-trial-skill-basic_attack"]').exists()).toBe(true);
    view.unmount();
  });

  it('resumes a legacy active run through the real encounter entry point', async () => {
    let run = buildRun({ id: 'legacy', templateKey: key, status: 'ACTIVE', currentStep: 2 });
    fetchListMock.mockImplementation(async () => ({ dungeons: [dungeon], activeRun: run }));
    startMock.mockImplementationOnce(async () => {
      run = { ...run, encounter: encounter('legacy', 'ACTIVE', 0) };
      return run;
    });

    const view = mountView();
    await flushPromises();
    expect(view.find('[data-testid="story-dungeon-run-advance"]').exists()).toBe(false);
    await view.get('[data-testid="story-dungeon-run-resume"]').trigger('click');
    await flushPromises();
    expect(startMock.mock.calls).toEqual([[key]]);
    expect(view.get('[data-testid="story-trial-turns"]').text()).toBe('0');
    view.unmount();
  });
});

describe('StoryDungeonView — Mộc Huyền Lâm and Kim Sơn mechanics', () => {
  function encounter(key: string, id: string, overrides: Partial<StoryCombatTrialView>): EncounterView {
    const dungeon = storyTrialDungeonByKey(key)!;
    return {
      id,
      dungeon,
      status: 'ACTIVE',
      monster: monsterByKey(dungeon.monsters[0]!)!,
      monsterHp: 90,
      monsterIndex: 0,
      log: [],
      reward: null,
      trial: {
        turns: 0, hp: 160, hpMax: 160, mp: 90, mpMax: 120, pillsUsed: 0,
        telegraph: null, counterReady: false, ...overrides,
      },
    };
  }

  it('renders Hắc Lâm preparation and recipe links only inside its own entry card', async () => {
    fetchListMock.mockResolvedValue({
      dungeons: [HAC_LAM_TRIAL_KEY, MOC_HUYEN_LAM_TRIAL_KEY, KIM_SON_TRIAL_KEY]
        .map((key) => buildDungeon({ key, status: 'available', combatTrial: true })),
      activeRun: null,
    });
    const view = mountView();
    await flushPromises();
    const blackwood = view.get(`[data-testid="story-dungeon-row-${HAC_LAM_TRIAL_KEY}"]`);
    expect(blackwood.find('[data-testid="story-trial-preparation"]').exists()).toBe(true);
    expect(blackwood.find('[data-testid="story-dungeon-brew-for-trial"]').exists()).toBe(true);
    expect(view.findAll('[data-testid="story-trial-preparation"]')).toHaveLength(1);
    expect(view.findAll('[data-testid="story-dungeon-brew-for-trial"]')).toHaveLength(1);
    view.unmount();
  });

  it('resumes old Mộc Huyền Lâm progress and displays the actual MP reserve before and during root drain', async () => {
    characterFixture.realmKey = 'truc_co';
    const key = MOC_HUYEN_LAM_TRIAL_KEY;
    const dungeon = buildDungeon({ key, status: 'available', combatTrial: true });
    const legacy = buildRun({ id: 'wood-legacy', templateKey: key, currentStep: 2, status: 'ACTIVE' });
    const queued = {
      ...legacy,
      encounter: encounter(key, legacy.id, { mechanic: 'ROOT_DRAIN', minReserveMp: 42 }),
    };
    fetchListMock.mockResolvedValueOnce({ dungeons: [dungeon], activeRun: legacy })
      .mockResolvedValueOnce({ dungeons: [dungeon], activeRun: queued });
    startMock.mockResolvedValue(queued);
    actionMock.mockResolvedValueOnce(encounter(key, legacy.id, {
      mechanic: 'ROOT_DRAIN', minReserveMp: 42, turns: 1,
    })).mockResolvedValueOnce(encounter(key, legacy.id, {
      mechanic: 'ROOT_DRAIN', minReserveMp: 42, turns: 2, telegraph: 'ROOT_DRAIN',
    }));
    const view = mountView();
    await flushPromises();
    expect(view.find('[data-testid="story-dungeon-run-advance"]').exists()).toBe(false);
    expect(view.find('[data-testid="story-dungeon-run-clear"]').exists()).toBe(false);
    await view.get('[data-testid="story-dungeon-run-resume"]').trigger('click');
    await flushPromises();
    expect(startMock.mock.calls).toEqual([[key]]);
    expect(view.get('[data-testid="story-trial-reserve-mp"]').text()).toContain('42 MP');
    const attack = view.get('[data-testid="story-trial-skill-basic_attack"]');
    await attack.trigger('click');
    await flushPromises();
    await attack.trigger('click');
    await flushPromises();
    const warning = view.get('[data-testid="story-trial-telegraph"]');
    expect(warning.attributes('data-telegraph')).toBe('ROOT_DRAIN');
    expect(warning.text()).toContain('42 MP sau hành động');
    expect(view.find('[data-testid="story-trial-guard"]').exists()).toBe(false);
    view.unmount();
  });

  it('marks an interrupting skill at Kim Sơn and locks turn controls while requesting a counter', async () => {
    characterFixture.realmKey = 'kim_dan';
    characterFixture.sectKey = 'thanh_van';
    const key = KIM_SON_TRIAL_KEY;
    const dungeon = buildDungeon({ key, status: 'available', combatTrial: true });
    const run = buildRun({
      id: 'mountain', templateKey: key, status: 'ACTIVE',
      encounter: encounter(key, 'mountain', { mechanic: 'ASSASSIN_STRIKE', turns: 2, telegraph: 'ASSASSIN_STRIKE', mp: 5 }),
    });
    skillStateMock.mockResolvedValue({
      maxEquipped: 4,
      learned: [{ skillKey: 'ngung_thien_chuong', effective: { mpCost: 5 } }],
    });
    fetchListMock.mockResolvedValue({ dungeons: [dungeon], activeRun: run });
    let resolveTurn!: (next: EncounterView) => void;
    actionMock.mockReturnValue(new Promise<EncounterView>((resolve) => { resolveTurn = resolve; }));
    const view = mountView();
    await flushPromises();
    const warning = view.get('[data-testid="story-trial-telegraph"]');
    expect(warning.text()).toContain('kỹ năng gây sát thương trực tiếp');
    expect(view.find('[data-testid="story-trial-guard"]').exists()).toBe(false);
    expect(view.find('[data-testid="story-trial-preparation"]').exists()).toBe(false);
    const basic = view.get<HTMLButtonElement>('button[data-testid="story-trial-skill-basic_attack"]');
    const skillSelector = 'button[data-testid="story-trial-skill-ngung_thien_chuong"]';
    const skill = warning.get<HTMLButtonElement>(skillSelector);
    expect(basic.text()).not.toContain('Ngắt ám kích');
    expect(skill.text()).toContain('Ngắt ám kích');
    expect(skill.text()).toContain('5 MP');

    await Promise.all([skill.trigger('click'), skill.trigger('click')]);
    expect(actionMock.mock.calls).toEqual([['mountain', { skillKey: 'ngung_thien_chuong', expectedTurn: 2 }]]);
    expect(skill.element.disabled).toBe(true);
    expect(basic.element.disabled).toBe(true);
    resolveTurn(encounter(key, 'mountain', { mechanic: 'ASSASSIN_STRIKE', turns: 3, counterReady: true }));
    await flushPromises();
    expect(view.find('[data-testid="story-trial-telegraph"]').exists()).toBe(false);
    expect(view.get('[data-testid="story-trial-counter"]').text()).toBe('Phản công');
    expect(view.get<HTMLButtonElement>(skillSelector).element.disabled).toBe(false);
    view.unmount();
  });
});

describe('StoryDungeonView — Hậu Sơn search', () => {
  it.each([
    ['stream', '15 MP'],
    ['tracks', '10 thể lực'],
  ])('uses the %s path and makes the normal reward claim available', async (path, cost) => {
    const dungeon = buildDungeon({ key: HAU_SON_DUNGEON_KEY, status: 'available' });
    const active = buildRun({ id: 'back-mountain', templateKey: HAU_SON_DUNGEON_KEY, status: 'ACTIVE' });
    const cleared = { ...active, status: 'CLEARED' as const, currentStep: active.totalSteps };
    fetchListMock.mockResolvedValueOnce({ dungeons: [dungeon], activeRun: active })
      .mockResolvedValueOnce({ dungeons: [dungeon], activeRun: cleared });
    searchMock.mockResolvedValue(cleared);
    const view = mountView();
    await flushPromises();
    expect(view.find('[data-testid="story-dungeon-run-advance"]').exists()).toBe(false);
    const action = view.get(`[data-testid="story-dungeon-search-${path}"]`);
    expect(action.text()).toContain(cost);
    await action.trigger('click');
    await flushPromises();
    expect(searchMock.mock.calls).toEqual([['back-mountain', path]]);
    expect(view.find('[data-testid="story-dungeon-run-claim"]').exists()).toBe(true);
    view.unmount();
  });
});

describe('StoryDungeonView — render danh sách + status badges', () => {
  it('loaded → render list + status badge available/locked/cleared + counters', async () => {
    fetchListMock.mockResolvedValue({
      dungeons: [
        buildDungeon({ key: 'd_avail', status: 'available', titleVi: 'Bí cảnh A' }),
        buildDungeon({ key: 'd_lock', status: 'locked', titleVi: 'Bí cảnh B' }),
        buildDungeon({ key: 'd_clr', status: 'cleared', titleVi: 'Bí cảnh C' }),
      ],
      activeRun: null,
    });
    const w = mountView();
    await flushPromises();

    expect(w.find('[data-testid="story-dungeon-view"]').exists()).toBe(true);
    expect(w.find('[data-testid="story-dungeon-list"]').exists()).toBe(true);

    // Status badges
    expect(w.find('[data-testid="story-dungeon-status-d_avail"]').text()).toBe('Có thể vào');
    expect(w.find('[data-testid="story-dungeon-status-d_lock"]').text()).toBe('Đang khoá');
    expect(w.find('[data-testid="story-dungeon-status-d_clr"]').text()).toBe('Đã thông');

    // Rows
    expect(w.find('[data-testid="story-dungeon-row-d_avail"]').exists()).toBe(true);
    expect(w.find('[data-testid="story-dungeon-row-d_lock"]').exists()).toBe(true);
    expect(w.find('[data-testid="story-dungeon-row-d_clr"]').exists()).toBe(true);

    // Counters
    expect(w.find('[data-testid="story-dungeon-total-count"]').text()).toContain('3');
    expect(w.find('[data-testid="story-dungeon-available-count"]').text()).toContain('1');
    expect(w.find('[data-testid="story-dungeon-cleared-count"]').text()).toContain('1');
    w.unmount();
  });

  it('start button: locked → disabled, available → enabled', async () => {
    fetchListMock.mockResolvedValue({
      dungeons: [
        buildDungeon({ key: 'd_avail', status: 'available' }),
        buildDungeon({ key: 'd_lock', status: 'locked' }),
        buildDungeon({ key: 'd_clr', status: 'cleared' }),
      ],
      activeRun: null,
    });
    const w = mountView();
    await flushPromises();
    const avail = w.find('[data-testid="story-dungeon-start-d_avail"]')
      .element as HTMLButtonElement;
    const lock = w.find('[data-testid="story-dungeon-start-d_lock"]')
      .element as HTMLButtonElement;
    const clr = w.find('[data-testid="story-dungeon-start-d_clr"]')
      .element as HTMLButtonElement;
    expect(avail.disabled).toBe(false);
    expect(lock.disabled).toBe(true);
    expect(clr.disabled).toBe(true);
    w.unmount();
  });

  it('filter "available" → ẩn locked/cleared rows', async () => {
    fetchListMock.mockResolvedValue({
      dungeons: [
        buildDungeon({ key: 'd_avail', status: 'available' }),
        buildDungeon({ key: 'd_lock', status: 'locked' }),
        buildDungeon({ key: 'd_clr', status: 'cleared' }),
      ],
      activeRun: null,
    });
    const w = mountView();
    await flushPromises();
    await w.find('[data-testid="story-dungeon-filter-available"]').trigger('click');
    await flushPromises();
    expect(w.find('[data-testid="story-dungeon-row-d_avail"]').exists()).toBe(true);
    expect(w.find('[data-testid="story-dungeon-row-d_lock"]').exists()).toBe(false);
    expect(w.find('[data-testid="story-dungeon-row-d_clr"]').exists()).toBe(false);
    w.unmount();
  });

  it('filter rỗng → render empty filtered placeholder', async () => {
    fetchListMock.mockResolvedValue({
      dungeons: [buildDungeon({ key: 'd_avail', status: 'available' })],
      activeRun: null,
    });
    const w = mountView();
    await flushPromises();
    await w.find('[data-testid="story-dungeon-filter-locked"]').trigger('click');
    await flushPromises();
    const empty = w.find('[data-testid="story-dungeon-empty"]');
    expect(empty.exists()).toBe(true);
    w.unmount();
  });
});

describe('StoryDungeonView — start CTA', () => {
  it('start success → call API + toast success + auto-load reload', async () => {
    fetchListMock
      .mockResolvedValueOnce({
        dungeons: [buildDungeon({ key: 'd1', status: 'available', titleVi: 'Bí Cảnh X' })],
        activeRun: null,
      })
      .mockResolvedValueOnce({
        dungeons: [buildDungeon({ key: 'd1', status: 'available', titleVi: 'Bí Cảnh X' })],
        activeRun: buildRun({ id: 'r1', status: 'ACTIVE', templateKey: 'd1' }),
      });
    startMock.mockResolvedValue(buildRun({ id: 'r1', status: 'ACTIVE', templateKey: 'd1' }));

    const w = mountView();
    await flushPromises();
    await w.find('[data-testid="story-dungeon-start-d1"]').trigger('click');
    await flushPromises();

    expect(startMock).toHaveBeenCalledWith('d1');
    expect(toastPushMock).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'success', text: expect.stringContaining('Bí Cảnh X') }),
    );
    // After reload — activeRun set, RunPanel render
    expect(w.find('[data-testid="story-dungeon-run-panel"]').exists()).toBe(true);
    w.unmount();
  });

  it('start error envelope DUNGEON_LOCKED → toast error i18n', async () => {
    fetchListMock.mockResolvedValue({
      dungeons: [buildDungeon({ key: 'd1', status: 'available' })],
      activeRun: null,
    });
    startMock.mockRejectedValue({ code: 'DUNGEON_LOCKED' });

    const w = mountView();
    await flushPromises();
    await w.find('[data-testid="story-dungeon-start-d1"]').trigger('click');
    await flushPromises();

    expect(toastPushMock).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'error', text: 'Khoá: chưa đủ điều kiện.' }),
    );
    w.unmount();
  });

  it('start unknown error → toast UNKNOWN i18n (no crash)', async () => {
    fetchListMock.mockResolvedValue({
      dungeons: [buildDungeon({ key: 'd1', status: 'available' })],
      activeRun: null,
    });
    startMock.mockRejectedValue(new Error('boom'));

    const w = mountView();
    await flushPromises();
    await w.find('[data-testid="story-dungeon-start-d1"]').trigger('click');
    await flushPromises();

    expect(toastPushMock).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'error', text: 'Lỗi.' }),
    );
    w.unmount();
  });
});

describe('StoryDungeonView — active run panel + claim flow', () => {
  it('activeRun từ server → render StoryDungeonRunPanel inline', async () => {
    fetchListMock.mockResolvedValue({
      dungeons: [buildDungeon({ key: 'd1', status: 'available', titleVi: 'Bí Cảnh X' })],
      activeRun: buildRun({
        id: 'r1',
        status: 'ACTIVE',
        templateKey: 'd1',
        currentStep: 1,
        totalSteps: 3,
      }),
    });
    const w = mountView();
    await flushPromises();
    expect(w.find('[data-testid="story-dungeon-run-panel"]').exists()).toBe(true);
    expect(w.find('[data-testid="story-dungeon-run-title"]').text()).toBe('Bí Cảnh X');
    expect(w.find('[data-testid="story-dungeon-active-d1"]').exists()).toBe(true);
    w.unmount();
  });

  it('claim success → reward modal mở + toast success + linhThach/exp render', async () => {
    fetchListMock
      .mockResolvedValueOnce({
        dungeons: [buildDungeon({ key: 'd1', status: 'available' })],
        activeRun: buildRun({
          id: 'r1',
          status: 'CLEARED',
          templateKey: 'd1',
          currentStep: 3,
          totalSteps: 3,
          clearedAt: '2026-05-07T01:00:00.000Z',
        }),
      })
      .mockResolvedValueOnce({
        dungeons: [buildDungeon({ key: 'd1', status: 'cleared' })],
        activeRun: buildRun({
          id: 'r1',
          status: 'CLAIMED',
          templateKey: 'd1',
          currentStep: 3,
          totalSteps: 3,
          clearedAt: '2026-05-07T01:00:00.000Z',
          claimedAt: '2026-05-07T02:00:00.000Z',
        }),
      });
    const claimResult: StoryDungeonClaimResult = {
      runId: 'r1',
      templateKey: 'd1',
      claimedAt: '2026-05-07T02:00:00.000Z',
      granted: { linhThach: 250, tienNgoc: 1, exp: 800, items: [] },
    };
    claimMock.mockResolvedValue(claimResult);

    const w = mountView();
    await flushPromises();
    await w.find('[data-testid="story-dungeon-run-claim"]').trigger('click');
    await flushPromises();

    expect(claimMock).toHaveBeenCalledWith('r1');
    // Reward modal teleported → query body
    expect(document.querySelector('[data-testid="story-dungeon-reward-modal"]')).not.toBeNull();
    expect(
      document.querySelector('[data-testid="story-dungeon-reward-linh-thach"]')?.textContent,
    ).toContain('250');
    expect(
      document.querySelector('[data-testid="story-dungeon-reward-exp"]')?.textContent,
    ).toContain('800');
    expect(toastPushMock).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'success' }),
    );
    w.unmount();
  });

  it('advance success → toast info advance', async () => {
    fetchListMock
      .mockResolvedValueOnce({
        dungeons: [buildDungeon({ key: 'd1', status: 'available' })],
        activeRun: buildRun({
          id: 'r1',
          status: 'ACTIVE',
          templateKey: 'd1',
          currentStep: 0,
          totalSteps: 3,
        }),
      })
      .mockResolvedValueOnce({
        dungeons: [buildDungeon({ key: 'd1', status: 'available' })],
        activeRun: buildRun({
          id: 'r1',
          status: 'ACTIVE',
          templateKey: 'd1',
          currentStep: 1,
          totalSteps: 3,
        }),
      });
    advanceMock.mockResolvedValue(
      buildRun({
        id: 'r1',
        status: 'ACTIVE',
        templateKey: 'd1',
        currentStep: 1,
        totalSteps: 3,
      }),
    );

    const w = mountView();
    await flushPromises();
    await w.find('[data-testid="story-dungeon-run-advance"]').trigger('click');
    await flushPromises();
    expect(advanceMock).toHaveBeenCalledWith('r1');
    expect(toastPushMock).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'info', text: expect.stringContaining('1/3') }),
    );
    w.unmount();
  });
});

describe('StoryDungeonView — error / empty / loading', () => {
  it('lastError sau load fail → render error block (KHÔNG crash)', async () => {
    fetchListMock.mockRejectedValue({ code: 'NO_CHARACTER' });
    const w = mountView();
    await flushPromises();
    const err = w.find('[data-testid="story-dungeon-error"]');
    expect(err.exists()).toBe(true);
    expect(err.text()).toBe('Chưa có nhân vật.');
    expect(w.find('[data-testid="story-dungeon-list"]').exists()).toBe(false);
    w.unmount();
  });

  it('loaded + dungeons rỗng → render empty placeholder', async () => {
    fetchListMock.mockResolvedValue({ dungeons: [], activeRun: null });
    const w = mountView();
    await flushPromises();
    expect(w.find('[data-testid="story-dungeon-empty"]').exists()).toBe(true);
    w.unmount();
  });

  it('loading khi chưa loaded → render loading block', async () => {
    let resolveFn: (
      v: { dungeons: StoryDungeonViewModel[]; activeRun: StoryDungeonRunView | null },
    ) => void = () => {};
    fetchListMock.mockReturnValue(
      new Promise<{
        dungeons: StoryDungeonViewModel[];
        activeRun: StoryDungeonRunView | null;
      }>((resolve) => {
        resolveFn = resolve;
      }),
    );
    const w = mountView();
    await flushPromises();
    expect(w.find('[data-testid="story-dungeon-loading"]').exists()).toBe(true);
    resolveFn({ dungeons: [], activeRun: null });
    await flushPromises();
    w.unmount();
  });
});

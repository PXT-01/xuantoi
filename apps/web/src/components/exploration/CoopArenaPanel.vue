<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { RouterLink } from 'vue-router';
import {
  COOP_BOSS_LIMITS, COOP_ARENA_SECONDS_PER_TURN,
  type CoopArenaAction, type CoopArenaView,
} from '@xuantoi/shared';
import {
  actInCoopArena, cancelCoopBossRun, claimCoopBossReward, createCoopArena,
  getCoopArena, joinCoopBossRun, leaveCoopBossRun,
} from '@/api/coopBoss';
import ConfirmModal from '@/components/ui/ConfirmModal.vue';
import { extractApiErrorCodeOrDefault } from '@/lib/apiError';
import { EXPEDITION_PARTY_ROUTE } from '@/lib/explorationWorld';
import { itemName } from '@/lib/itemName';
import { useAuthStore } from '@/stores/auth';
import { useGameStore } from '@/stores/game';
import { on } from '@/ws/client';

const props = defineProps<{ runId?: string }>();
const emit = defineEmits<{ close: []; state: [value: CoopArenaView | null] }>();
const { t, locale } = useI18n();
const auth = useAuthStore();
const game = useGameStore();
const panel = ref<HTMLElement>();
const view = ref<CoopArenaView | null>(null);
const requested = ref(props.runId);
const loading = ref(true);
const busy = ref(false);
const error = ref('');
const confirm = ref(false);
let request = 0;
let disposed = false;
let refreshTimer: ReturnType<typeof setInterval> | undefined;
const subscriptions: Array<() => void> = [];

const run = computed(() => view.value?.run);
const arena = computed(() => view.value?.arena);
const teammates = computed(() => view.value?.participants.filter((p) => !p.leftAt) ?? []);
const joined = computed(() => teammates.value.some((p) => p.userId === auth.user?.id));
const myTurn = computed(() => Boolean(auth.user && arena.value?.actorUserId === auth.user.id));
const actor = computed(() => teammates.value.find((p) => p.userId === arena.value?.actorUserId));
const active = computed(() => run.value?.status === 'LOBBY' || run.value?.status === 'IN_PROGRESS');
const pending = computed(() => view.value?.pendingRunIds.filter((id) => id !== run.value?.id) ?? []);
const reward = computed(() => view.value?.myReward);
const seconds = computed(() => (arena.value?.turns ?? 0) * COOP_ARENA_SECONDS_PER_TURN);
const numbers = computed(() => new Intl.NumberFormat(locale.value));
const expired = computed(() => run.value?.status === 'IN_PROGRESS'
  && Date.now() - Date.parse(run.value.startedAt) >= COOP_BOSS_LIMITS.contributionWindowSeconds * 1000);

watch(view, (value) => emit('state', value));

function errorText(reason: unknown): string {
  const code = extractApiErrorCodeOrDefault(reason, 'UNKNOWN');
  const key = 'exploration.coopArena.errors.' + code;
  return t(key, t('exploration.coopArena.errors.UNKNOWN'));
}

function fighterHp(userId: string): string | undefined {
  const fighter = arena.value?.fighters.find((entry) => entry.userId === userId);
  if (fighter) return t('exploration.coopArena.fighterHp', { hp: fighter.hp, max: fighter.maxHp });
}

async function load(runId = requested.value, background = false): Promise<void> {
  if (disposed || busy.value || (background && loading.value)) return;
  const ticket = ++request;
  if (!background) { loading.value = true; error.value = ''; }
  try {
    const next = await getCoopArena(runId);
    if (ticket === request && !disposed) view.value = next;
  } catch (reason) {
    if (ticket === request && !disposed && !background) error.value = errorText(reason);
  } finally {
    if (ticket === request && !disposed) loading.value = false;
  }
}

async function operate(action: () => Promise<CoopArenaView>): Promise<void> {
  if (disposed || busy.value || loading.value) return;
  ++request;
  busy.value = true;
  error.value = '';
  try {
    const next = await action();
    if (!disposed) view.value = next;
  } catch (reason) {
    if (!disposed) error.value = errorText(reason);
  } finally {
    busy.value = false;
  }
  if (error.value) void load(requested.value, true);
}

function selectRun(id?: string): void {
  requested.value = id;
  void load(id);
}

function create(): void {
  void operate(async () => {
    const created = await createCoopArena();
    requested.value = undefined;
    return created;
  });
}

function act(action: CoopArenaAction): void {
  const id = run.value?.id;
  const revision = arena.value?.revision;
  if (id && revision !== undefined) void operate(() => actInCoopArena(id, revision, action));
}

function participation(kind: 'join' | 'leave' | 'cancel'): void {
  const id = run.value?.id;
  if (!id) return;
  const action = { join: joinCoopBossRun, leave: leaveCoopBossRun, cancel: cancelCoopBossRun }[kind];
  void operate(async () => { await action(id); return getCoopArena(id); });
}

function claim(): void {
  const id = run.value?.id;
  if (!id) return;
  void operate(async () => {
    await claimCoopBossReward(id);
    void game.fetchState().catch(() => undefined);
    return getCoopArena(id);
  });
}

onMounted(async () => {
  panel.value?.focus({ preventScroll: true });
  if (!auth.user) await auth.hydrate();
  if (disposed) return;
  for (const event of ['coop-boss:run-updated', 'coop-boss:finished', 'party:updated', 'party:leader-changed'] as const) {
    subscriptions.push(on(event, () => { void load(requested.value, true); }));
  }
  refreshTimer = setInterval(() => {
    if (!document.hidden) void load(requested.value, true);
  }, 8000);
  await load();
});

onBeforeUnmount(() => {
  disposed = true;
  if (refreshTimer) clearInterval(refreshTimer);
  for (const off of subscriptions) off();
});
</script>

<template>
  <section ref="panel" class="coop-arena-panel" tabindex="-1" aria-labelledby="coop-arena-title" data-testid="coop-arena-panel">
    <header class="arena-row">
      <h2 id="coop-arena-title" class="text-amber-100 font-semibold">{{ t('exploration.landmarks.arena-boss') }}</h2>
      <button class="arena-button" type="button" :disabled="busy" data-testid="coop-arena-close" @click="emit('close')">{{ t('common.close') }}</button>
    </header>
    <p v-if="loading" role="status">{{ t('common.loading') }}</p>
    <div v-if="error" class="arena-row">
      <p role="alert" class="text-rose-200" data-testid="coop-arena-error">{{ error }}</p>
      <button class="arena-button" type="button" :disabled="busy || loading" @click="load()">{{ t('common.retry') }}</button>
    </div>
    <template v-if="!loading && view">
      <button v-if="pending.length" type="button" class="arena-button justify-self-start" :disabled="busy" @click="selectRun(pending[0])">
        {{ t('exploration.coopArena.pending', { count: pending.length }) }}
      </button>
      <button v-if="requested" type="button" class="arena-button justify-self-start" :disabled="busy" @click="selectRun()">{{ t('exploration.coopArena.current') }}</button>

      <template v-if="!run || !active">
        <p v-if="run" role="status" data-testid="coop-arena-result">{{ t('coopBoss.status.' + run.status) }}</p>
        <div v-if="reward" class="arena-reward" data-testid="coop-arena-reward">
          <p>{{ t('coopBoss.tier.' + reward.rewardTier) }} · {{ t('exploration.coopArena.rewardCurrency', { amount: reward.rewardJson.linhThach ?? 0 }) }}</p>
          <ul v-if="reward.rewardJson.items?.length">
            <li v-for="item in reward.rewardJson.items" :key="item.itemKey">{{ itemName(item.itemKey, t) }} × {{ item.qty }}</li>
          </ul>
          <button v-if="reward.status === 'PENDING'" type="button" class="arena-button" :disabled="busy" data-testid="coop-arena-claim" @click="claim">
            {{ t('exploration.coopArena.claim') }}
          </button>
          <p v-else role="status" data-testid="coop-arena-claimed">{{ t('exploration.coopArena.claimed') }}</p>
        </div>
        <p v-else-if="run?.status === 'CLEARED'">{{ t('exploration.coopArena.noReward') }}</p>
        <button v-if="view.leader" type="button" class="arena-button justify-self-start" :disabled="busy" data-testid="coop-arena-create" @click="create">
          {{ t(run ? 'exploration.coopArena.retryRun' : 'exploration.coopArena.create') }}
        </button>
        <RouterLink v-else-if="!view.inParty" :to="EXPEDITION_PARTY_ROUTE" class="arena-button justify-self-start">{{ t('exploration.coopArena.needParty') }}</RouterLink>
        <p v-else>{{ t('exploration.coopArena.waitLeader') }}</p>
      </template>
      <RouterLink v-else-if="!arena" to="/party/coop-boss" class="arena-button justify-self-start">{{ t('exploration.coopArena.legacy') }}</RouterLink>
      <template v-else>
        <template v-if="run?.status === 'LOBBY'">
          <p role="status">{{ t('exploration.coopArena.members', { count: teammates.length, min: COOP_BOSS_LIMITS.minMembers }) }}</p>
          <button v-if="!joined" type="button" class="arena-button justify-self-start" :disabled="busy" data-testid="coop-arena-join" @click="participation('join')">
            {{ t('exploration.coopArena.join') }}
          </button>
          <div v-else-if="view.leader" class="arena-row">
            <button class="arena-button" type="button" :disabled="busy || teammates.length < COOP_BOSS_LIMITS.minMembers"
                    data-testid="coop-arena-start" @click="act('START')">{{ t('exploration.coopArena.start') }}</button>
            <button class="arena-button" type="button" :disabled="busy" @click="confirm = true">{{ t('exploration.coopArena.retreat') }}</button>
          </div>
          <button v-else type="button" class="arena-button justify-self-start" :disabled="busy" @click="participation('leave')">{{ t('exploration.coopArena.leave') }}</button>
        </template>
        <template v-else>
          <p role="status" data-testid="coop-arena-turn">{{ t(myTurn ? 'exploration.coopArena.yourTurn' : 'exploration.coopArena.waitTurn', { name: actor?.characterName ?? '…' }) }}</p>
          <p v-if="arena.heavy" class="text-amber-200" data-testid="coop-arena-telegraph">{{ t('exploration.coopArena.warning') }}</p>
          <div class="arena-row arena-turn-actions">
            <button class="arena-button" type="button" :disabled="busy || !myTurn || expired" data-testid="coop-arena-strike" @click="act('STRIKE')">{{ t('exploration.coopArena.strike') }}</button>
            <button class="arena-button" type="button" :disabled="busy || !myTurn || expired" data-testid="coop-arena-guard" @click="act('GUARD')">{{ t('exploration.coopArena.guard') }}</button>
          </div>
          <p>{{ t('exploration.coopArena.bossHp', { hp: numbers.format(arena.bossHp), max: numbers.format(arena.bossMaxHp) }) }}</p>
          <meter class="w-full" :min="0" :max="arena.bossMaxHp" :value="arena.bossHp" :aria-label="t('exploration.landmarks.arena-boss')" />
          <p v-if="arena.last">{{ t('exploration.coopArena.lastTurn', { damage: numbers.format(arena.last.damage), retaliation: arena.last.retaliation }) }}</p>
          <p data-testid="coop-arena-contribution">
            {{ t('exploration.coopArena.contribution', { points: view.myContribution?.contributionScore ?? 0, min: COOP_BOSS_LIMITS.minContributionScore, seconds, survival: COOP_BOSS_LIMITS.minSurvivalSeconds }) }}
          </p>
        </template>
        <ul class="arena-roster" data-testid="coop-arena-roster">
          <li v-for="p in teammates" :key="p.userId">
            <span>{{ p.characterName }}</span>
            <span v-if="arena.fighters.length">{{ fighterHp(p.userId) }}</span>
          </li>
        </ul>
        <button v-if="run?.status === 'IN_PROGRESS' && (view.leader || (joined && expired))"
                class="arena-button justify-self-start" type="button" :disabled="busy" data-testid="coop-arena-retreat"
                @click="confirm = true">{{ t('exploration.coopArena.retreat') }}</button>
      </template>
    </template>
    <ConfirmModal :open="confirm" :title="t('exploration.coopArena.retreat')" :message="t('exploration.coopArena.retreatConfirm')"
                  :confirm-text="t('exploration.coopArena.retreat')" :cancel-text="t('common.close')" danger
                  @cancel="confirm = false" @confirm="confirm = false; run?.status === 'LOBBY' ? participation('cancel') : act('RETREAT')" />
  </section>
</template>

<style scoped>
.coop-arena-panel { display: grid; grid-template-columns: minmax(0, 1fr); gap: 0.65rem; color: #eee3cd; }
.arena-row { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 0.4rem; }
.arena-turn-actions { justify-content: flex-start; }
.arena-button { display: inline-grid; place-items: center; min-height: 44px; padding: 0.25rem 0.6rem; border: 1px solid #a79764; border-radius: 0.35rem; color: #ffedba; }
.arena-button:disabled { opacity: 0.55; }
.arena-button:focus-visible { outline: 2px solid #ffe9a7; outline-offset: 2px; }
.arena-roster, .arena-reward { display: grid; gap: 0.35rem; border-block: 1px solid #a7976460; padding-block: 0.45rem; }
.arena-roster li { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 0.45rem; overflow-wrap: anywhere; }
</style>

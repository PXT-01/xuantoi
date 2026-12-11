<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { RouterLink } from 'vue-router';
import { getMapRegionByKey } from '@xuantoi/shared';
import { getActiveBosses, type BossView } from '@/api/boss';
import { COOP_ARENA_ROUTE, PARTY_FIELD_ROUTE, type ExpeditionLandmark } from '@/lib/explorationWorld';
import { on } from '@/ws/client';

const PartyPanel = defineAsyncComponent(() => import('@/components/PartyPanel.vue'));
const props = defineProps<{ landmark: ExpeditionLandmark }>();
defineEmits<{ close: []; guide: [key: string] }>();

const { t, locale } = useI18n();
const heading = ref<HTMLElement>();
const bosses = ref<BossView[]>([]);
const loading = ref(true);
const loadFailed = ref(false);
const now = ref(Date.now());
const active = computed(() => bosses.value.filter((boss) => boss.status === 'ACTIVE' && Date.parse(boss.expiresAt) > now.value));
let request: Promise<void> | undefined;
let clock: ReturnType<typeof setInterval> | undefined;
const unsubscribe: Array<() => void> = [];

function regionLabel(key: string): string {
  const region = getMapRegionByKey(key);
  if (key === 'world') return t('boss.region.world');
  return (locale.value === 'en' ? region?.nameEn : region?.nameVi) ?? key;
}

function hpLabel(boss: BossView): string {
  const format = new Intl.NumberFormat(locale.value);
  return format.format(BigInt(boss.currentHp)) + ' / ' + format.format(BigInt(boss.maxHp));
}

function refresh(): Promise<void> {
  if (request) return request;
  loading.value = true;
  loadFailed.value = false;
  request = getActiveBosses()
    .then((list) => { bosses.value = list; now.value = Date.now(); })
    .catch(() => { loadFailed.value = true; })
    .finally(() => { loading.value = false; request = undefined; });
  return request;
}

onMounted(() => {
  heading.value?.focus({ preventScroll: true });
  if (props.landmark.action !== 'boss') return;
  clock = setInterval(() => { now.value = Date.now(); }, 1000);
  unsubscribe.push(
    on<Pick<BossView, 'id' | 'currentHp' | 'status'>>('boss:update', ({ payload }) => {
      const boss = bosses.value.find((entry) => entry.id === payload.id);
      if (boss) Object.assign(boss, { currentHp: payload.currentHp, status: payload.status });
    }),
    on<{ id: string }>('boss:end', ({ payload }) => {
      bosses.value = bosses.value.filter((boss) => boss.id !== payload.id);
    }),
    on<{ id: string }>('boss:defeated', ({ payload }) => {
      bosses.value = bosses.value.filter((boss) => boss.id !== payload.id);
    }),
    on('boss:spawn', () => { void refresh(); }),
  );
  void refresh();
});

onBeforeUnmount(() => {
  if (clock) clearInterval(clock);
  for (const off of unsubscribe) off();
});
</script>

<template>
  <section class="expedition-panel" aria-labelledby="expedition-panel-title" data-testid="expedition-panel">
    <header class="expedition-row">
      <h2 id="expedition-panel-title" ref="heading" tabindex="-1" class="font-semibold text-amber-100">
        {{ t('exploration.landmarks.' + landmark.key) }}
      </h2>
      <button type="button" class="expedition-action" data-testid="expedition-close" @click="$emit('close')">
        {{ t('common.close') }}
      </button>
    </header>

    <template v-if="landmark.action === 'party'">
      <PartyPanel class="expedition-party">
        <template #activity>
          <nav class="expedition-row justify-start" :aria-label="t('exploration.landmarks.expedition-party')">
            <RouterLink to="/party/dungeon" class="expedition-action" data-testid="expedition-party-dungeon">
              {{ t('exploration.expedition.dungeon') }}
            </RouterLink>
            <RouterLink :to="PARTY_FIELD_ROUTE" class="expedition-action" data-testid="expedition-party-field">
              {{ t('exploration.areas.ai-song-tran') }}
            </RouterLink>
            <RouterLink to="/party/coop-boss" class="expedition-action" data-testid="expedition-coop-boss">
              {{ t('exploration.expedition.coopBoss') }}
            </RouterLink>
            <RouterLink :to="COOP_ARENA_ROUTE" class="expedition-action" data-testid="expedition-coop-arena">
              {{ t('exploration.areas.san-hop-luc') }}
            </RouterLink>
          </nav>
        </template>
      </PartyPanel>
    </template>
    <template v-else>
      <p v-if="loading" role="status">{{ t('common.loading') }}</p>
      <p v-else-if="loadFailed" role="alert" data-testid="expedition-boss-error">{{ t('exploration.expedition.bossUnavailable') }}</p>
      <p v-else-if="active.length === 0" role="status" data-testid="expedition-boss-empty">{{ t('boss.noneTitle') }}</p>
      <ul v-else class="divide-y divide-amber-200/20" data-testid="expedition-boss-list">
        <li v-for="boss in active" :key="boss.id" class="expedition-row py-2" :data-testid="'expedition-boss-' + boss.id">
          <div class="min-w-0">
            <p class="break-words font-semibold text-amber-100">{{ boss.name }}</p>
            <p>{{ regionLabel(boss.regionKey) }} · Lv.{{ boss.level }}</p>
            <p>{{ t('exploration.expedition.hp', { hp: hpLabel(boss) }) }}</p>
          </div>
          <RouterLink :to="{ path: '/boss', query: { boss: boss.id } }" class="expedition-action"
                      :aria-label="t('exploration.expedition.openBoss', { name: boss.name })"
                      :data-testid="'expedition-open-boss-' + boss.id">
            {{ t('exploration.expedition.open') }}
          </RouterLink>
        </li>
      </ul>
      <button type="button" class="expedition-action justify-self-start" :disabled="loading"
              data-testid="expedition-boss-refresh" @click="refresh">
        {{ t(loadFailed ? 'common.retry' : 'common.reload') }}
      </button>
    </template>
    <button type="button" class="expedition-action justify-self-start" data-testid="expedition-guide"
            @click="$emit('guide', landmark.action === 'party' ? 'expedition-boss' : 'expedition-party')">
      {{ t('exploration.approach', { destination: t('exploration.landmarks.' + (landmark.action === 'party' ? 'expedition-boss' : 'expedition-party')) }) }}
    </button>
  </section>
</template>

<style scoped>
.expedition-panel { display: grid; grid-template-columns: minmax(0, 1fr); gap: 0.6rem; min-width: 0; color: #e9e1cf; }
.expedition-row { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 0.5rem; }
.expedition-row.justify-start { justify-content: flex-start; }
.expedition-action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  padding: 0.3rem 0.65rem;
  color: #ffedba;
  border: 1px solid #a79764;
  border-radius: 0.35rem;
}
.expedition-action:disabled { opacity: 0.55; }
.expedition-action:focus-visible { outline: 2px solid #ffe9a7; outline-offset: 2px; }
.expedition-party :deep(button) { min-height: 44px; }
.expedition-party :deep(input) { min-width: 0; min-height: 44px; }
</style>

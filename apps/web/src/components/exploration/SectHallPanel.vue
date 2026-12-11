<script setup lang="ts">
import { computed, onMounted, provide, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import DailyLoginCard from '@/components/DailyLoginCard.vue';
import SectWarActivitySummary from '@/components/SectWarActivitySummary.vue';
import { createDailyLogin, dailyLoginKey } from '@/composables/dailyLogin';
import { useSectWarActivity } from '@/composables/sectWarActivity';
import type { SectHallLandmark } from '@/lib/explorationWorld';
import { useBadgesStore } from '@/stores/badges';
import { useGameStore } from '@/stores/game';

defineProps<{ landmark: SectHallLandmark }>();
const emit = defineEmits<{ close: []; guide: [key: string] }>();
const { t } = useI18n();
const game = useGameStore();
const badges = useBadgesStore();
const daily = createDailyLogin();
const activity = useSectWarActivity();
const heading = ref<HTMLElement>();
const me = computed(() => activity.state.value?.me);
const rewardClaimed = computed(() => daily.status.value?.canClaimToday === false);
provide(dailyLoginKey, daily);

watch(() => daily.status.value?.canClaimToday, (claimable, previouslyClaimable) => {
  if (claimable !== false || previouslyClaimable !== true) return;
  void activity.refresh();
  void game.fetchState().catch(() => undefined);
  void badges.refresh();
});

onMounted(() => {
  heading.value?.focus({ preventScroll: true });
  void activity.refresh();
  void daily.refresh();
});
</script>

<template>
  <section class="sect-hall-panel" aria-labelledby="sect-hall-panel-title" data-testid="sect-hall-panel">
    <header class="flex flex-wrap items-center justify-between gap-2">
      <h2 id="sect-hall-panel-title" ref="heading" tabindex="-1" class="font-semibold text-amber-100">
        {{ t('exploration.landmarks.' + landmark.key) }}
      </h2>
      <button type="button" class="hall-button" :disabled="daily.claiming.value" data-testid="sect-hall-close"
              @click="emit('close')">{{ t('common.close') }}</button>
    </header>
    <SectWarActivitySummary
      v-if="landmark.action === 'board'"
      :state="activity.state.value"
      :member="Boolean(game.character?.sectId)"
      :loading="activity.loading.value"
      :error="activity.error.value"
      :daily-reward-claimed="rewardClaimed"
      on-map
      @daily="emit('guide', 'sect-daily')"
      @retry="activity.refresh"
    />
    <template v-else>
      <p v-if="daily.loading.value && !daily.status.value" role="status" class="text-sm">{{ t('common.loading') }}</p>
      <div v-if="daily.loadFailed.value" class="flex flex-wrap items-center gap-2">
        <p role="alert" class="text-sm text-rose-200">{{ t('exploration.sectHall.dailyUnavailable') }}</p>
        <button type="button" class="hall-button" :disabled="daily.loading.value" @click="daily.refresh()">{{ t('common.retry') }}</button>
      </div>
      <DailyLoginCard v-if="!daily.loadFailed.value" class="hall-daily-card" />
      <p v-if="me?.hasSect" role="status" class="text-sm" data-testid="sect-hall-daily-score">
        {{ t('sectWar.activitySummary.points', { mine: me.personalPoints, sect: me.sectPoints ?? 0 }) }}
      </p>
      <button type="button" class="hall-button justify-self-start" :disabled="daily.claiming.value"
              data-testid="sect-hall-guide-board" @click="emit('guide', 'sect-board')">
        {{ t('exploration.approach', { destination: t('exploration.landmarks.sect-board') }) }}
      </button>
    </template>
  </section>
</template>

<style scoped>
.sect-hall-panel { display: grid; gap: 0.55rem; min-width: 0; color: #e4eee3; }
.hall-button { min-height: 44px; padding: 0.35rem 0.65rem; border: 1px solid #a79764; border-radius: 0.35rem; color: #fff0bc; }
.hall-button:disabled { opacity: 0.55; }
.hall-daily-card :deep(button) { min-height: 44px; }
</style>

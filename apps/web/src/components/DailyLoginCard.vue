<script setup lang="ts">
import { onMounted } from 'vue';
import { useI18n } from 'vue-i18n';
import { useDailyLogin, useDailyLoginClaim } from '@/composables/dailyLogin';

const { t } = useI18n();
const dailyLogin = useDailyLogin();
const { status, claiming, refresh } = dailyLogin;
const claim = useDailyLoginClaim(dailyLogin);

defineExpose({ refresh });
onMounted(refresh);
</script>

<template>
  <section
    v-if="status"
    class="rounded border border-amber-500/40 bg-amber-500/10 p-4"
    data-testid="daily-login-card"
  >
    <header class="mb-2 flex items-center justify-between">
      <h3 class="text-sm tracking-widest uppercase">
        {{ t('home.dailyLogin.title') }}
      </h3>
      <span v-if="status.currentStreak > 0" class="text-xs text-ink-300">
        × {{ status.currentStreak }}
      </span>
    </header>
    <p v-if="status.canClaimToday" class="text-sm">
      {{ t('home.dailyLogin.availableHint', { amount: status.nextRewardLinhThach }) }}
    </p>
    <p v-else class="text-sm text-ink-300">
      {{ t('home.dailyLogin.claimedHint', { streak: status.currentStreak }) }}
    </p>
    <button
      v-if="status.canClaimToday"
      type="button"
      :disabled="claiming"
      class="mt-3 rounded border border-amber-500/60 px-3 py-1 text-xs uppercase tracking-widest hover:bg-amber-500/20 disabled:opacity-50"
      data-testid="daily-login-claim-btn"
      @click="claim"
    >
      {{ claiming ? t('home.dailyLogin.claiming') : t('home.dailyLogin.claim') }}
    </button>
  </section>
</template>

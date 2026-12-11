<script setup lang="ts">
// The dashboard supplies the character, realm and current daily reward.
import {
  heroBanner,
  heroQuickActions,
  dailyReward,
  type HomeQuickAction,
} from '@/data/homeDashboardMock';
import XTCultivationSigil from './XTCultivationSigil.vue';

withDefaults(
  defineProps<{
    brand?: typeof heroBanner;
    quickActions?: HomeQuickAction[];
    reward?: typeof dailyReward | null;
    playerName?: string | null;
    realm?: string | null;
    cultivating?: boolean;
    motion?: boolean;
    testId?: string;
  }>(),
  {
    brand: () => heroBanner,
    quickActions: () => heroQuickActions,
    reward: () => dailyReward,
    playerName: null,
    realm: null,
    testId: 'home-hero',
  },
);

defineEmits<{
  'quick-action': [key: string];
  'claim-reward': [];
}>();
</script>

<template>
  <section
    class="xt-home-hero"
    :data-testid="testId"
    role="region"
    aria-label="Trang chủ — banner chính"
  >
    <div class="xt-home-hero__scene" aria-hidden="true" />

    <div class="xt-home-hero__border" aria-hidden="true" />
    <div class="xt-home-hero__corner xt-home-hero__corner--tl" aria-hidden="true" />
    <div class="xt-home-hero__corner xt-home-hero__corner--tr" aria-hidden="true" />
    <div class="xt-home-hero__corner xt-home-hero__corner--bl" aria-hidden="true" />
    <div class="xt-home-hero__corner xt-home-hero__corner--br" aria-hidden="true" />

    <XTCultivationSigil
      class="xt-home-hero__sigil"
      :energy="cultivating ? 'charging' : 'idle'"
      :motion="motion ?? true"
    />
    <div class="xt-home-hero__title-block">
      <h1 class="xt-home-hero__title" :data-testid="`${testId}-title`">
        <span class="xt-home-hero__title-main">{{ playerName || brand.brand }}</span>
      </h1>
      <p v-if="realm" class="xt-home-hero__realm">{{ realm }}</p>
    </div>

    <aside class="xt-home-hero__side" :data-testid="`${testId}-side`">
      <div class="xt-home-hero__card xt-home-hero__card--actions">
        <ul class="xt-home-hero__actions">
          <li v-for="action in quickActions" :key="action.key">
            <button
              type="button"
              class="xt-home-hero__action"
              :class="`xt-home-hero__action--${action.tone}`"
              :data-testid="`${testId}-action-${action.key}`"
              :aria-label="action.label"
              @click="$emit('quick-action', action.key)"
            >
              <span class="xt-home-hero__action-glyph" aria-hidden="true">{{ action.glyph }}</span>
              <span
                v-if="action.badge && action.badge > 0"
                class="xt-home-hero__action-badge"
              >{{ action.badge }}</span>
              <span class="xt-home-hero__action-label">{{ action.label }}</span>
            </button>
          </li>
        </ul>
      </div>

      <button
        v-if="reward"
        type="button"
        class="xt-home-hero__card xt-home-hero__card--reward"
        :data-testid="`${testId}-reward`"
        @click="$emit('claim-reward')"
      >
        <div class="xt-home-hero__reward-text">
          <p class="xt-home-hero__card-title">{{ reward.title }}</p>
          <p class="xt-home-hero__reward-counter">
            Đã nhận
            <span class="xt-home-hero__reward-counter-val">{{ reward.claimed }}/{{ reward.total }}</span>
          </p>
          <div class="xt-home-hero__reward-bar" aria-hidden="true">
            <div
              class="xt-home-hero__reward-bar-fill"
              :style="{ width: `${Math.round((reward.claimed / Math.max(reward.total, 1)) * 100)}%` }"
            />
          </div>
        </div>
        <span class="xt-home-hero__reward-chest" aria-hidden="true">
          <span class="xt-home-hero__reward-chest-body">▣</span>
          <span class="xt-home-hero__reward-chest-glow" />
        </span>
      </button>
    </aside>
  </section>
</template>

<style scoped>
.xt-home-hero {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(11rem, 14rem);
  gap: 1rem;
  align-items: end;
  min-height: clamp(19rem, 31vw, 27.5rem);
  padding: clamp(1.2rem, 4vw, 2.8rem);
  color: #fbefd4;
  border-radius: 10px;
  border: 1px solid rgb(205 172 107 / 55%);
  background: #101f24;
  box-shadow: 0 18px 38px rgb(3 10 12 / 27%);
}
.xt-home-hero__scene, .xt-home-hero__border { position: absolute; inset: 0; pointer-events: none; }
.xt-home-hero__scene {
  z-index: -2;
  background:
    linear-gradient(0deg, rgb(6 14 18 / 96%) 0%, rgb(10 23 26 / 18%) 58%, transparent 100%),
    linear-gradient(90deg, rgb(11 23 28 / 42%), transparent 70%),
    var(--xt-court-art) 65% 53% / cover;
}
.xt-home-hero__border { inset: 5px; border: 1px solid rgb(227 198 137 / 22%); border-radius: 6px; }
.xt-home-hero__corner { position: absolute; width: 1rem; height: 1rem; border: solid #d7b77b; border-width: 0; pointer-events: none; }
.xt-home-hero__corner--tl { inset: 4px auto auto 4px; border-top-width: 2px; border-left-width: 2px; }
.xt-home-hero__corner--tr { inset: 4px 4px auto auto; border-top-width: 2px; border-right-width: 2px; }
.xt-home-hero__corner--bl { inset: auto auto 4px 4px; border-bottom-width: 2px; border-left-width: 2px; }
.xt-home-hero__corner--br { inset: auto 4px 4px auto; border-bottom-width: 2px; border-right-width: 2px; }
.xt-home-hero__sigil {
  position: absolute;
  inset-block-start: 51%;
  inset-inline-start: 77%;
  translate: -50% -50%;
  --sigil-size: clamp(5rem, 12vw, 10rem);
  opacity: 0.55;
  z-index: -1;
}
.xt-home-hero__title-block { min-width: 0; }
.xt-home-hero__title {
  font-family: var(--xt-font-display);
  color: #ffefd2;
  font-size: clamp(2.35rem, 5.3vw, 5rem);
  line-height: 1.02;
  font-weight: 600;
  margin: 0;
  text-wrap: balance;
  overflow-wrap: anywhere;
  text-shadow: 0 2px 16px #0a1416;
}
.xt-home-hero__realm { margin-top: 0.5rem; color: #c1e4d3; font-size: clamp(0.8rem, 1.3vw, 1rem); }
.xt-home-hero__side { display: grid; gap: 0.5rem; min-width: 0; }
.xt-home-hero__card { background: rgb(10 24 27 / 90%); border: 1px solid rgb(229 199 141 / 38%); border-radius: 7px; padding: 0.44rem; }
.xt-home-hero__actions { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.25rem; }
.xt-home-hero__action {
  position: relative;
  display: grid;
  place-items: center;
  align-content: center;
  gap: 0.25rem;
  width: 100%;
  min-height: 3.7rem;
  color: #efdec0;
  border: 1px solid transparent;
  border-radius: 5px;
  transition: background-color 140ms, color 140ms;
}
.xt-home-hero__action:hover { background: #203e37; border-color: #6a8172; color: #fff0d3; }
.xt-home-hero__action-glyph { color: #dcbf81; font-size: 1.2rem; }
.xt-home-hero__action-label { font-size: 0.63rem; line-height: 1.25; text-wrap: balance; }
.xt-home-hero__action-badge {
  position: absolute;
  inset: 0 0 auto auto;
  border-radius: 30px;
  padding-inline: 4px;
  background: #964b39;
  color: #fff5dd;
  font-size: 0.66rem;
}
.xt-home-hero__card--reward {
  display: flex;
  gap: 0.75rem;
  align-items: center;
  justify-content: space-between;
  text-align: start;
  padding: 0.6rem 0.75rem;
}
.xt-home-hero__card--reward:hover { background: #254239; }
.xt-home-hero__reward-text { flex: 1; min-width: 0; }
.xt-home-hero__card-title { color: #f3ddb2; font-size: 0.82rem; font-weight: 600; }
.xt-home-hero__reward-counter { color: #d6dace; font-size: 0.68rem; }
.xt-home-hero__reward-counter-val, .xt-home-hero__reward-chest { color: #ffe0a0; }
.xt-home-hero__reward-bar { height: 3px; margin-top: 0.3rem; background: #343939; }
.xt-home-hero__reward-bar-fill { height: 100%; background: #b7d6ac; }
@media (max-width: 760px) {
  .xt-home-hero { grid-template-columns: 1fr; align-content: end; }
}
@media (prefers-reduced-motion: reduce) {
  .xt-home-hero__action { transition: none; }
}
</style>

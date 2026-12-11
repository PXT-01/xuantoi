<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import HomesteadPlots from '@/components/homestead/HomesteadPlots.vue';
import { useHomesteadStore } from '@/stores/homestead';
import { TRIAL_PILL_RECIPE_ROUTE } from '@/utils/storyItemGuidance';

const props = defineProps<{ tab: 'fields' | 'garden' }>();
defineEmits<{ close: [] }>();

const { t } = useI18n();
const store = useHomesteadStore();
const heading = ref<HTMLElement>();
const ready = ref(false);
const loading = ref(true);
const working = computed(() => store.fieldInFlight.size > 0 || store.gardenInFlight.size > 0);
const inventoryRoute = computed(() => {
  const result = props.tab === 'fields' ? store.lastHarvest : store.lastGardenClaim;
  return { path: '/inventory', query: { item: result?.itemKey } };
});

async function load(): Promise<void> {
  loading.value = true;
  await store.load();
  ready.value = Boolean(store.homestead && !store.lastError);
  loading.value = false;
}

onMounted(() => {
  heading.value?.focus({ preventScroll: true });
  void load();
});
</script>

<template>
  <section class="estate-panel" aria-labelledby="homestead-map-title" data-testid="homestead-map-panel">
    <header class="flex flex-wrap items-center justify-between gap-2">
      <h2 id="homestead-map-title" ref="heading" tabindex="-1" class="font-semibold text-amber-100">{{ t('homestead.tabs.' + tab) }}</h2>
      <button type="button" class="estate-button" :disabled="working" data-testid="homestead-map-close" @click="$emit('close')">{{ t('common.close') }}</button>
    </header>
    <p v-if="loading" role="status">{{ t('homestead.loading') }}</p>
    <template v-else-if="ready">
      <p v-if="store.homestead" class="text-sm">
        {{ t('homestead.energy') }} {{ store.homestead.spiritualEnergy }}/{{ store.homestead.storageCap }}
      </p>
      <HomesteadPlots :tab="tab" />
      <div class="flex flex-wrap gap-3 text-sm">
        <RouterLink v-if="tab === 'fields'" :to="TRIAL_PILL_RECIPE_ROUTE" data-testid="homestead-map-recipe">
          {{ t('inventory.itemGuide.links.brewBloodPill') }}
        </RouterLink>
        <RouterLink :to="inventoryRoute" data-testid="homestead-map-inventory">
          {{ t('homestead.map.inventory') }}
        </RouterLink>
      </div>
    </template>
    <div v-else class="flex flex-wrap items-center gap-2">
      <p role="alert">{{ t('homestead.map.loadFailed') }}</p>
      <button type="button" class="estate-button" @click="load">{{ t('common.retry') }}</button>
    </div>
  </section>
</template>

<style scoped>
.estate-panel { display: grid; gap: 0.55rem; min-width: 0; color: #e4eee3; }
.estate-panel a { color: #b7e4c3; text-decoration: underline; }
.estate-button { min-height: 44px; padding: 0.35rem 0.65rem; border: 1px solid #a79764; border-radius: 0.35rem; color: #fff0bc; }
.estate-button:disabled { opacity: 0.55; }
</style>

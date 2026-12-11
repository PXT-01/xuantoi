<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import type {
  HomesteadCropCatalogEntry, HomesteadGardenCatalogEntry, HomesteadFieldSlotView, HomesteadGardenSlotView,
} from '@/api/homestead';
import { itemName } from '@/lib/itemName';
import { useHomesteadStore } from '@/stores/homestead';
import { useToastStore } from '@/stores/toast';

type Plot = HomesteadFieldSlotView | HomesteadGardenSlotView;
type CatalogEntry = HomesteadCropCatalogEntry | HomesteadGardenCatalogEntry;

const props = defineProps<{ tab: 'fields' | 'garden' }>();
const store = useHomesteadStore();
const toast = useToastStore();
const { t, te, locale } = useI18n();
const fields = computed(() => props.tab === 'fields');
const catalog = computed(() => fields.value ? store.cropCatalog : store.gardenCatalog);
const plots = computed(() => fields.value ? store.fields : store.garden);
const selectedKey = computed({
  get: () => fields.value ? store.selectedCropKey : store.selectedProductionKey,
  set: (value: string | null) => {
    if (fields.value) store.selectedCropKey = value;
    else store.selectedProductionKey = value;
  },
});
const selected = computed(() => catalog.value.find((entry) => entry.key === selectedKey.value));
const waiting = ref(false);
const actionError = ref<string | null>(null);
const elapsed = ref(0);
let loadedAt = Date.now();
let checkedDeadline = false;
let timer: number | undefined;
const busy = computed(() => waiting.value || store.loading);
const canStart = computed(() => Boolean(selected.value?.unlocked
  && selected.value.spiritualEnergyCost <= (store.homestead?.spiritualEnergy ?? 0)));

function entryName(entry: CatalogEntry): string {
  return locale.value === 'vi' ? entry.nameVi : entry.nameEn;
}

function outputName(key: string): string {
  return itemName(key, te(`items.${key}`) ? t : undefined);
}

function plotName(plot: Exclude<Plot, { state: 'EMPTY' }>): string {
  const key = 'cropKey' in plot ? plot.cropKey : plot.productionKey;
  const entry = catalog.value.find((item) => item.key === key);
  return entry ? entryName(entry) : outputName(plot.outputItemKey);
}

function errorText(code: string): string {
  const key = `homestead.error.${code}`;
  return t(te(key) ? key : 'homestead.error.UNKNOWN');
}

function timeText(plot: Exclude<Plot, { state: 'EMPTY' }>): string {
  if (plot.state === 'READY') return t('homestead.ready');
  const remaining = Math.max(0, plot.remainingSeconds - elapsed.value);
  if (remaining === 0) return t('common.loading');
  const h = Math.floor(remaining / 3600);
  const m = Math.floor((remaining % 3600) / 60);
  const s = remaining % 60;
  return h > 0 ? `${h}h ${m}m` : m > 0 ? `${m}m ${s}s` : `${s}s`;
}

function disabled(plot: Plot): boolean {
  const slotBusy = fields.value ? store.isFieldBusy(plot.slotIndex) : store.isGardenBusy(plot.slotIndex);
  return busy.value || slotBusy || Boolean(store.lastError) || (plot.state === 'EMPTY' ? !canStart.value : plot.state !== 'READY');
}

async function workPlot(plot: Plot): Promise<void> {
  if (disabled(plot)) return;
  const index = plot.slotIndex;
  const isField = fields.value;
  actionError.value = null;
  waiting.value = true;
  try {
    if (plot.state === 'EMPTY') {
      if (!selectedKey.value) return;
      actionError.value = isField ? await store.plant(index, selectedKey.value) : await store.startGarden(index, selectedKey.value);
    } else {
      actionError.value = isField ? await store.harvest(index) : await store.claimGarden(index);
      if (!actionError.value) {
        const result = isField ? store.lastHarvest : store.lastGardenClaim;
        if (result) toast.push({ type: 'success', text: t(isField ? 'homestead.toast.harvested' : 'homestead.toast.claimed', { qty: result.qty }) });
      }
    }
    if (actionError.value) await store.load();
  } finally {
    waiting.value = false;
  }
}

watch(() => store.homestead?.serverTime, () => {
  loadedAt = Date.now();
  elapsed.value = 0;
  checkedDeadline = false;
});
watch(() => props.tab, () => { actionError.value = null; checkedDeadline = false; });
onMounted(() => {
  timer = window.setInterval(() => {
    elapsed.value = Math.floor((Date.now() - loadedAt) / 1000);
    if (busy.value || store.lastError || checkedDeadline) return;
    if (!plots.value.some((plot) => (plot.state === 'GROWING' || plot.state === 'PROCESSING')
      && plot.remainingSeconds <= elapsed.value)) return;
    checkedDeadline = true;
    void store.load();
  }, 1000);
});
onUnmounted(() => window.clearInterval(timer));
</script>

<template>
  <section class="space-y-3" :aria-busy="busy">
    <div class="plot-controls">
      <label class="text-sm font-semibold" :for="fields ? 'crop-select' : 'garden-select'">
        {{ t(fields ? 'homestead.selectCrop' : 'homestead.selectProduction') }}
      </label>
      <select :id="fields ? 'crop-select' : 'garden-select'" v-model="selectedKey" class="plot-select" :disabled="busy">
        <option v-for="entry in catalog" :key="entry.key" :value="entry.key">
          {{ entryName(entry) }} · T{{ entry.tier }} · +{{ entry.yieldQty }} {{ outputName(entry.outputItemKey) }}
          · {{ 'growthMinutes' in entry ? entry.growthMinutes : entry.durationMinutes }}m
          {{ 'rare' in entry && entry.rare ? `· ${t('homestead.rare')}` : '' }}
          {{ entry.unlocked ? '' : `(${t('homestead.locked')})` }}
        </option>
      </select>
      <p v-if="selected" class="text-xs text-ink-200">
        {{ t('homestead.costLine', { energy: selected.spiritualEnergyCost, cap: selected.dailyCapQty, item: outputName(selected.outputItemKey) }) }}
      </p>
      <p v-if="selected?.unlocked && !canStart" class="text-xs text-amber-200">{{ t('homestead.error.INSUFFICIENT_SPIRITUAL_ENERGY') }}</p>
    </div>
    <p v-if="actionError" role="alert" class="text-sm text-rose-200" data-testid="homestead-action-error">{{ errorText(actionError) }}</p>
    <div v-if="store.lastError" class="flex flex-wrap items-center gap-2">
      <p v-if="store.lastError !== actionError" role="alert" class="text-sm text-rose-200">{{ errorText(store.lastError) }}</p>
      <button type="button" class="plot-button" :disabled="busy" @click="store.load()">{{ t('common.retry') }}</button>
    </div>
    <div class="plot-grid">
      <article v-for="plot in plots" :key="plot.slotIndex" class="plot"
               :data-testid="`homestead-${fields ? 'field' : 'garden'}-${plot.slotIndex}`" :data-state="plot.state">
        <p class="flex flex-wrap justify-between gap-x-2 text-sm">
          <b>{{ t('homestead.slot', { n: plot.slotIndex + 1 }) }}</b>
          <span class="plot-state">{{ t('homestead.plotState.' + plot.state) }}</span>
        </p>
        <p v-if="plot.state !== 'EMPTY'" class="text-sm">
          {{ plotName(plot) }} · +{{ plot.expectedYield }} {{ outputName(plot.outputItemKey) }}<br />
          {{ timeText(plot) }}
        </p>
        <button type="button" class="plot-button" :disabled="disabled(plot)" @click="workPlot(plot)">
          {{ t(plot.state === 'EMPTY' ? (fields ? 'homestead.plant' : 'homestead.startGarden') : (fields ? 'homestead.harvest' : 'homestead.claim')) }}
        </button>
      </article>
    </div>
  </section>
</template>

<style scoped>
.plot-controls, .plot { display: grid; gap: 0.45rem; min-width: 0; padding: 0.6rem; border: 1px solid #52694d; border-radius: 0.35rem; background: #1a2b25; }
.plot-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 11rem), 1fr)); gap: 0.5rem; }
.plot-select, .plot-button { min-height: 44px; padding: 0.35rem 0.6rem; border: 1px solid #9f8d62; border-radius: 0.3rem; background: #263a30; color: #fff1c7; }
.plot-select { width: 100%; min-width: 0; }
.plot-button { justify-self: start; }
.plot-select:disabled, .plot-button:disabled { opacity: 0.6; }
.plot[data-state='READY'] { border-color: #d1b674; }
.plot[data-state='READY'] .plot-state { color: #f6d484; }
.plot-state { color: #c8dfc7; }
</style>

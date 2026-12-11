<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import AppShell from '@/components/shell/AppShell.vue';
import HomesteadPlots from '@/components/homestead/HomesteadPlots.vue';
import { HOMESTEAD_PATH } from '@/lib/explorationWorld';
import { useAuthStore } from '@/stores/auth';
import { useHomesteadStore } from '@/stores/homestead';
import { useToastStore } from '@/stores/toast';

const auth = useAuthStore();
const store = useHomesteadStore();
const toast = useToastStore();
const { t, locale } = useI18n();
const entering = ref(true);

const isVi = computed(() => locale.value === 'vi');

function errorText(code: string | null): string {
  if (!code) return '';
  const key = `homestead.error.${code}`;
  const text = t(key);
  return text === key ? t('homestead.error.UNKNOWN') : text;
}

async function refresh(): Promise<void> {
  await store.load();
  if (store.lastError) toast.push({ type: 'error', text: errorText(store.lastError) });
}

async function onUpgrade(): Promise<void> {
  const code = await store.upgradeHomestead();
  if (code) {
    toast.push({ type: 'error', text: errorText(code) });
    return;
  }
  toast.push({ type: 'success', text: t('homestead.toast.upgraded') });
}

onMounted(async () => {
  if (!auth.user) await auth.hydrate();
  if (auth.user) await refresh();
  entering.value = false;
});
</script>

<template>
  <AppShell>
    <section class="space-y-4 p-4" data-testid="homestead-page">
      <header class="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <h1 class="text-2xl font-bold mt-1">{{ t('homestead.title') }}</h1>
        <div class="flex flex-wrap items-center gap-2">
          <RouterLink :to="HOMESTEAD_PATH" class="rounded border border-amber-700 px-3 py-2 text-sm text-amber-200">
            {{ t('homestead.map.open') }}
          </RouterLink>
          <button type="button" class="rounded border border-gray-700 px-3 py-2 text-sm hover:border-amber-500 disabled:opacity-50"
                  :disabled="entering || store.loading" @click="refresh">{{ t('common.refresh') }}</button>
        </div>
      </header>

      <p
        v-if="entering || (store.loading && !store.homestead)"
        class="rounded border border-gray-800 bg-gray-900 p-4 text-center text-gray-400"
      >
        {{ t('homestead.loading') }}
      </p>

      <p
        v-else-if="store.lastError && !store.homestead"
        class="rounded border border-red-900 bg-red-950/40 p-4 text-sm text-red-200"
      >
        {{ errorText(store.lastError) }}
      </p>

      <template v-else-if="store.homestead">
        <article class="rounded-xl border border-amber-800 bg-gray-950 p-4 shadow">
          <div class="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div>
              <p class="text-xs uppercase tracking-widest text-amber-300">
                {{ t('homestead.level', { level: store.homestead.level }) }}
              </p>
              <h2 class="text-xl font-semibold">
                {{ isVi ? store.homestead.nameVi : store.homestead.nameEn }}
              </h2>
              <p class="mt-2 text-sm text-gray-300">
                {{ t('homestead.offlineCap', { hours: store.homestead.offlineCapHours }) }}
              </p>
            </div>
            <div class="grid grid-cols-2 gap-2 text-sm md:grid-cols-4">
              <span class="rounded bg-gray-900 px-3 py-2">
                {{ t('homestead.energy') }}:
                <b>{{ store.homestead.spiritualEnergy }}/{{ store.homestead.storageCap }}</b>
              </span>
              <span class="rounded bg-gray-900 px-3 py-2">
                {{ t('homestead.fields') }}: <b>{{ store.homestead.fieldSlots }}</b>
              </span>
              <span class="rounded bg-gray-900 px-3 py-2">
                {{ t('homestead.garden') }}: <b>{{ store.homestead.gardenSlots }}</b>
              </span>
              <span class="rounded bg-gray-900 px-3 py-2">
                {{ t('homestead.maxTier') }}:
                <b>{{ store.homestead.maxCropTier }}/{{ store.homestead.maxGardenTier }}</b>
              </span>
            </div>
          </div>

          <div v-if="store.upgrade" class="mt-4 rounded-lg border border-gray-800 bg-gray-900 p-3">
            <div class="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div class="text-sm text-gray-300">
                <p class="font-semibold text-gray-100">{{ t('homestead.upgradeTitle') }}</p>
                <p v-if="store.upgrade.available">
                  {{ t('homestead.upgradeCost', {
                    level: store.upgrade.toLevel,
                    linhThach: store.upgrade.linhThachCost,
                    energy: store.upgrade.spiritualEnergyCost,
                    realm: store.upgrade.requiredRealmKey ?? '-',
                  }) }}
                </p>
                <p v-else>{{ t('homestead.maxLevel') }}</p>
              </div>
              <button
                type="button"
                class="rounded bg-amber-700 px-4 py-2 text-sm font-semibold hover:bg-amber-600 disabled:opacity-50"
                :disabled="!store.upgrade.canUpgrade || store.upgradeInFlight"
                @click="onUpgrade"
              >
                {{ t('homestead.upgrade') }}
              </button>
            </div>
          </div>
        </article>

        <div class="flex gap-2">
          <button
            type="button"
            class="rounded px-4 py-2 text-sm"
            :class="store.activeTab === 'fields' ? 'bg-green-700' : 'bg-gray-800'"
            @click="store.activeTab = 'fields'"
          >
            {{ t('homestead.tabs.fields') }}
          </button>
          <button
            type="button"
            class="rounded px-4 py-2 text-sm"
            :class="store.activeTab === 'garden' ? 'bg-purple-700' : 'bg-gray-800'"
            @click="store.activeTab = 'garden'"
          >
            {{ t('homestead.tabs.garden') }}
          </button>
        </div>

        <HomesteadPlots :tab="store.activeTab" />
      </template>

      <p v-else class="rounded border border-gray-800 bg-gray-900 p-4 text-center text-gray-400">
        {{ t('homestead.empty') }}
      </p>
    </section>
  </AppShell>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { itemByKey, skillByKey, type StoryCombatPreparation } from '@xuantoi/shared';
import { fetchStoryTrialPreparation } from '@/api/storyDungeon';
import { TRIAL_PILL_RECIPE_ROUTE } from '@/utils/storyItemGuidance';

const props = defineProps<{ dungeonKey: string }>();
const { t } = useI18n();
const preparations = ref<StoryCombatPreparation[]>([]);
const loading = ref(false);
const failed = ref(false);

async function load(): Promise<void> {
  if (loading.value) return;
  loading.value = true;
  failed.value = false;
  try {
    preparations.value = await fetchStoryTrialPreparation(props.dungeonKey);
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

function onToggle(event: Event): void {
  if ((event.currentTarget as HTMLDetailsElement).open) void load();
}

function nameOf(itemKey: string): string {
  return itemByKey(itemKey)?.name ?? itemKey;
}

function range(min: number, max: number): string {
  return min === max ? String(min) : `${min}–${max}`;
}
</script>

<template>
  <details class="rounded border border-amber-400/30 p-3" data-testid="story-trial-preparation" @toggle="onToggle">
    <summary class="cursor-pointer text-sm font-medium text-amber-100 focus-visible:ring-2 focus-visible:ring-amber-300">
      {{ t('storyDungeon.preparation.compare') }}
    </summary>
    <p v-if="loading" role="status" class="mt-2 text-sm text-ink-300">{{ t('common.loadingData') }}</p>
    <div v-else-if="failed" class="mt-2 space-y-2 text-sm">
      <p role="alert" class="text-rose-200">{{ t('storyDungeon.preparation.loadFailed') }}</p>
      <button type="button" class="text-amber-200 underline" @click="load">{{ t('common.retry') }}</button>
    </div>
    <table v-else-if="preparations.length" class="mt-2 w-full table-fixed text-xs text-ink-100">
      <thead class="text-left text-amber-100">
        <tr>
          <th scope="col" class="w-[31%] pr-2"><span class="sr-only">{{ t('storyDungeon.preparation.metric') }}</span></th>
          <th v-for="prep in preparations" :key="prep.key" scope="col" class="p-1.5">
            {{ t(`storyDungeon.preparation.${prep.key}`) }}
          </th>
        </tr>
      </thead>
      <tbody class="divide-y divide-ink-300/20">
        <tr>
          <th scope="row" class="pr-2 text-left align-top font-medium">{{ t('storyDungeon.preparation.equipment') }}</th>
          <td v-for="prep in preparations" :key="prep.key" class="p-1.5 align-top">
            <ul v-if="prep.equippedItems.length" class="space-y-1">
              <li v-for="gear in prep.equippedItems" :key="gear.slot">
                <router-link
                  :to="gear.owned ? { path: '/inventory', query: { item: gear.itemKey } } : '/shop'"
                  class="break-words text-amber-200 underline hover:text-amber-100"
                >{{ nameOf(gear.itemKey) }}</router-link>
                <div v-if="!gear.owned" class="text-ink-300">{{ t('storyDungeon.preparation.missing') }}</div>
                <div v-else-if="gear.equipped" class="text-emerald-200">{{ t('inventory.itemGuide.equipped') }}</div>
              </li>
            </ul>
            <span v-else>—</span>
          </td>
        </tr>
        <tr>
          <th scope="row" class="pr-2 text-left font-medium">{{ t('storyDungeon.preparation.attackDefense') }}</th>
          <td v-for="prep in preparations" :key="prep.key" class="p-1.5 tabular-nums">{{ prep.stats.attack }} / {{ prep.stats.defense }}</td>
        </tr>
        <tr>
          <th scope="row" class="pr-2 text-left font-medium">HP</th>
          <td v-for="prep in preparations" :key="prep.key" class="p-1.5 tabular-nums">{{ prep.stats.hp }} / {{ prep.stats.hpMax }}</td>
        </tr>
        <tr>
          <th scope="row" class="pr-2 text-left font-medium">MP</th>
          <td v-for="prep in preparations" :key="prep.key" class="p-1.5 tabular-nums">{{ prep.stats.mp }} / {{ prep.stats.mpMax }}</td>
        </tr>
        <tr>
          <th scope="row" class="pr-2 text-left font-medium">{{ t('storyDungeon.preparation.basic') }}</th>
          <td v-for="prep in preparations" :key="prep.key" class="p-1.5 tabular-nums">{{ range(prep.basicDamage.min, prep.basicDamage.max) }}</td>
        </tr>
        <tr>
          <th scope="row" class="pr-2 text-left font-medium">{{ t('storyDungeon.preparation.skill') }}</th>
          <td v-for="prep in preparations" :key="prep.key" class="p-1.5 tabular-nums">
            <template v-if="prep.skill">
              {{ skillByKey(prep.skill.key)?.name ?? prep.skill.key }}
              <div>{{ range(prep.skill.min, prep.skill.max) }} · −{{ prep.skill.mpCost }} MP</div>
              <div v-if="prep.skill.hpCost">−{{ prep.skill.hpCost }} HP</div>
            </template>
            <span v-else>—</span>
          </td>
        </tr>
        <tr>
          <th scope="row" class="pr-2 text-left font-medium">{{ t('storyDungeon.preparation.incoming') }}</th>
          <td v-for="prep in preparations" :key="prep.key" class="p-1.5 tabular-nums">{{ range(prep.strikeDamage.min, prep.strikeDamage.max) }}</td>
        </tr>
        <tr>
          <th scope="row" class="pr-2 text-left font-medium">{{ t('storyDungeon.preparation.guarded') }}</th>
          <td v-for="prep in preparations" :key="prep.key" class="p-1.5 tabular-nums">{{ range(prep.strikeDamage.guardedMin, prep.strikeDamage.guardedMax) }}</td>
        </tr>
        <tr>
          <th scope="row" class="pr-2 text-left font-medium">{{ t('storyDungeon.preparation.counter') }}</th>
          <td v-for="prep in preparations" :key="prep.key" class="p-1.5 tabular-nums">{{ range(prep.counterDamage.min, prep.counterDamage.max) }}</td>
        </tr>
        <tr>
          <th scope="row" class="pr-2 text-left align-top font-medium">{{ t('storyDungeon.preparation.pills') }}</th>
          <td v-for="prep in preparations" :key="prep.key" class="p-1.5 align-top">
            <ul v-if="prep.pills.length" class="space-y-1">
              <li v-for="pill in prep.pills" :key="pill.itemKey">
                <router-link
                  :to="pill.qty > 0 ? { path: '/inventory', query: { item: pill.itemKey } } : TRIAL_PILL_RECIPE_ROUTE"
                  class="break-words text-emerald-200 underline hover:text-emerald-100"
                >{{ nameOf(pill.itemKey) }}</router-link>
                <div class="text-ink-200">
                  <span v-if="pill.hp">+{{ pill.hp }} HP </span>
                  <span v-if="pill.mp">+{{ pill.mp }} MP </span>
                  · {{ t('inventory.focusedPill.owned', { n: pill.qty }) }}
                </div>
              </li>
            </ul>
            <span v-else>—</span>
          </td>
        </tr>
      </tbody>
    </table>
  </details>
</template>

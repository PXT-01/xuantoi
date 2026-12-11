<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { storyItemGuidance } from '@/utils/storyItemGuidance';

const props = defineProps<{
  itemKey: string;
  sourcesOnly?: boolean;
}>();
const { t } = useI18n();
const guidance = computed(() => storyItemGuidance(props.itemKey));
</script>

<template>
  <div v-if="guidance" class="text-xs text-ink-300 space-y-0.5" :data-testid="`story-item-links-${itemKey}`">
    <p class="flex flex-wrap gap-x-2">
      <span>{{ t('inventory.itemGuide.source') }}</span>
      <router-link
        v-for="source in guidance.sources"
        :key="source.label"
        :to="source.to"
        class="text-amber-200 underline hover:text-amber-100"
      >
        {{ t(`inventory.itemGuide.links.${source.label}`) }}
      </router-link>
    </p>
    <p v-if="!sourcesOnly" class="flex flex-wrap gap-x-2">
      <span>{{ t('inventory.itemGuide.use') }}</span>
      <router-link :to="guidance.use.to" class="text-emerald-200 underline hover:text-emerald-100">
        {{ t(`inventory.itemGuide.links.${guidance.use.label}`) }}
      </router-link>
    </p>
  </div>
</template>

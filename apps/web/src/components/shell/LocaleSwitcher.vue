<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { setLocale, type LocaleKey } from '@/i18n';
import { useToastStore } from '@/stores/toast';

const { locale, t } = useI18n();
const changingLocale = ref(false);

async function toggle(): Promise<void> {
  if (changingLocale.value) return;
  const next: LocaleKey = (locale.value as LocaleKey) === 'vi' ? 'en' : 'vi';
  changingLocale.value = true;
  try {
    await setLocale(next);
  } catch {
    useToastStore().push({ type: 'error', text: t('settings.locale.loadFailed') });
  } finally {
    changingLocale.value = false;
  }
}
</script>

<template>
  <button
    type="button"
    class="px-2 py-0.5 rounded text-[11px] border border-ink-300/40 hover:bg-ink-700/60 text-ink-200 disabled:cursor-wait disabled:opacity-50"
    :title="$t('locale.label')"
    :disabled="changingLocale"
    :aria-busy="changingLocale"
    @click="toggle"
  >
    {{ locale === 'vi' ? 'VI' : 'EN' }}
  </button>
</template>

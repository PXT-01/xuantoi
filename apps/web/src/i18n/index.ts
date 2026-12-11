import type { Ref } from 'vue';
import { createI18n } from 'vue-i18n';
import vi from './vi.json';

export type MessageSchema = typeof vi;
export type LocaleKey = 'vi' | 'en';

const STORAGE_KEY = 'xt.locale';

function readStoredLocale(): LocaleKey {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    if (raw === 'vi' || raw === 'en') return raw;
  } catch {
    /* ignore */
  }
  return 'vi';
}

export const i18n = createI18n({
  legacy: false,
  locale: 'vi',
  fallbackLocale: 'vi',
  messages: { vi },
});

let englishLoad: Promise<void> | undefined;
let localeRequest = 0;

function localeRef(): Ref<LocaleKey> {
  return i18n.global.locale as unknown as Ref<LocaleKey>;
}

function loadEnglish(): Promise<void> {
  englishLoad ??= import('./en.json')
    .then(({ default: messages }) => i18n.global.setLocaleMessage('en', messages))
    .catch((error: unknown) => {
      englishLoad = undefined;
      throw error;
    });
  return englishLoad;
}

export async function setLocale(locale: LocaleKey): Promise<void> {
  const request = ++localeRequest;
  if (locale === 'en') await loadEnglish();
  if (request !== localeRequest) return;

  localeRef().value = locale;
  try {
    localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    /* ignore */
  }
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('lang', locale);
  }
}

export function getLocale(): LocaleKey {
  return localeRef().value;
}

export async function initializeLocale(): Promise<void> {
  if (readStoredLocale() === 'en') {
    await setLocale('en').catch(() => undefined);
  }
}

export default i18n;

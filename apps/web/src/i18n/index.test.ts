import { beforeEach, describe, expect, it, vi } from 'vitest';

describe('locale loading', () => {
  beforeEach(() => {
    vi.resetModules();
    localStorage.removeItem('xt.locale');
    document.documentElement.lang = 'vi';
  });

  it('uses Vietnamese without loading English messages', async () => {
    const { getLocale, i18n, initializeLocale } = await import('./index');
    await initializeLocale();
    expect(getLocale()).toBe('vi');
    expect(i18n.global.availableLocales).toEqual(['vi']);
  });

  it('restores the saved English locale with translated text before mount', async () => {
    localStorage.setItem('xt.locale', 'en');
    const { getLocale, i18n, initializeLocale } = await import('./index');
    await initializeLocale();

    expect(getLocale()).toBe('en');
    expect(i18n.global.t('app.title')).toBe('XT · Cultivation Path');
    expect(document.documentElement.lang).toBe('en');
  });

  it('applies only the latest request while a locale is loading', async () => {
    const { getLocale, setLocale } = await import('./index');
    const switchingToEnglish = setLocale('en');
    await setLocale('vi');
    await switchingToEnglish;

    expect(getLocale()).toBe('vi');
    expect(localStorage.getItem('xt.locale')).toBe('vi');
    expect(document.documentElement.lang).toBe('vi');
  });

  it('mounts with Vietnamese when saved English messages cannot be downloaded', async () => {
    localStorage.setItem('xt.locale', 'en');
    vi.doMock('./en.json', () => {
      throw new Error('Language chunk unavailable');
    });
    try {
      const { getLocale, i18n, initializeLocale } = await import('./index');
      await initializeLocale();
      expect(getLocale()).toBe('vi');
      expect(i18n.global.t('app.title')).toBe('XT · Tu Tiên Lộ');
      expect(localStorage.getItem('xt.locale')).toBe('en');
    } finally {
      vi.doUnmock('./en.json');
    }
  });
});

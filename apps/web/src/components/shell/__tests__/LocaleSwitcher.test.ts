import { describe, it, expect, vi, beforeEach } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import { createI18n } from 'vue-i18n';

const setLocaleMock = vi.fn();
const toastPushMock = vi.fn();
vi.mock('@/i18n', () => ({
  setLocale: (l: string) => setLocaleMock(l),
}));
vi.mock('@/stores/toast', () => ({
  useToastStore: () => ({ push: toastPushMock }),
}));

import LocaleSwitcher from '@/components/shell/LocaleSwitcher.vue';

function makeI18n(initialLocale: 'vi' | 'en') {
  return createI18n({
    legacy: false,
    locale: initialLocale,
    fallbackLocale: 'vi',
    missingWarn: false,
    fallbackWarn: false,
    messages: {
      vi: {
        locale: { label: 'Chuyển ngôn ngữ' },
        settings: { locale: { loadFailed: 'Không tải được ngôn ngữ. Hãy thử lại.' } },
      },
      en: { locale: { label: 'Switch language' } },
    },
  });
}

describe('LocaleSwitcher', () => {
  beforeEach(() => {
    setLocaleMock.mockReset();
    toastPushMock.mockReset();
  });

  it('hiển thị VI khi locale=vi', () => {
    const w = mount(LocaleSwitcher, { global: { plugins: [makeI18n('vi')] } });
    expect(w.text()).toBe('VI');
  });

  it('hiển thị EN khi locale=en', () => {
    const w = mount(LocaleSwitcher, { global: { plugins: [makeI18n('en')] } });
    expect(w.text()).toBe('EN');
  });

  it('click khi vi → setLocale(en)', async () => {
    const w = mount(LocaleSwitcher, { global: { plugins: [makeI18n('vi')] } });
    await w.find('button').trigger('click');
    expect(setLocaleMock).toHaveBeenCalledWith('en');
  });

  it('click khi en → setLocale(vi)', async () => {
    const w = mount(LocaleSwitcher, { global: { plugins: [makeI18n('en')] } });
    await w.find('button').trigger('click');
    expect(setLocaleMock).toHaveBeenCalledWith('vi');
  });

  it('button có title từ i18n', () => {
    const w = mount(LocaleSwitcher, { global: { plugins: [makeI18n('vi')] } });
    expect(w.find('button').attributes('title')).toBe('Chuyển ngôn ngữ');
  });

  it('locks duplicate language changes and allows retry after a load failure', async () => {
    let rejectChunk: (error: Error) => void = () => undefined;
    setLocaleMock.mockReturnValueOnce(new Promise<void>((_, reject) => {
      rejectChunk = reject;
    }));
    const view = mount(LocaleSwitcher, { global: { plugins: [makeI18n('vi')] } });
    const button = view.get('button');

    await button.trigger('click');
    expect(button.attributes('aria-busy')).toBe('true');
    expect(button.attributes('disabled')).toBeDefined();
    await button.trigger('click');
    expect(setLocaleMock).toHaveBeenCalledTimes(1);

    rejectChunk(new Error('Language chunk unavailable'));
    await flushPromises();
    expect(button.attributes('disabled')).toBeUndefined();
    expect(button.text()).toBe('VI');
    expect(toastPushMock).toHaveBeenCalledWith({
      type: 'error',
      text: 'Không tải được ngôn ngữ. Hãy thử lại.',
    });
    view.unmount();
  });
});

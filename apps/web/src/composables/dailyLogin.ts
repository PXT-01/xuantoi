import { inject, ref, type InjectionKey } from 'vue';
import { useI18n } from 'vue-i18n';
import { claimDailyLogin, getDailyLoginStatus, type DailyLoginStatus } from '@/api/dailyLogin';
import { useToastStore } from '@/stores/toast';

export function createDailyLogin() {
  const status = ref<DailyLoginStatus | null>(null);
  const claiming = ref(false);
  const loading = ref(false);
  const loadFailed = ref(false);
  let pending: Promise<void> | undefined;
  let revision = 0;

  function refresh(): Promise<void> {
    if (!pending) {
      loading.value = true;
      loadFailed.value = false;
      const requestedRevision = revision;
      pending = getDailyLoginStatus()
        .then((value) => {
          if (revision === requestedRevision) status.value = value;
        })
        .catch(() => {
          if (revision === requestedRevision) loadFailed.value = true;
        })
        .finally(() => { pending = undefined; loading.value = false; });
    }
    return pending;
  }

  async function claim() {
    if (claiming.value) return null;
    claiming.value = true;
    try {
      if (!status.value) await refresh();
      if (!status.value?.canClaimToday) return null;
      const result = await claimDailyLogin();
      if (!result) return null;
      revision++;
      status.value = {
        ...status.value,
        todayDateLocal: result.claimDateLocal,
        canClaimToday: false,
        currentStreak: result.newStreak,
      };
      return result;
    } finally {
      claiming.value = false;
    }
  }

  return { status, claiming, loading, loadFailed, refresh, claim };
}

export const dailyLoginKey: InjectionKey<ReturnType<typeof createDailyLogin>> = Symbol('dailyLogin');

export function useDailyLogin() {
  return inject(dailyLoginKey, null) ?? createDailyLogin();
}

export function useDailyLoginClaim(dailyLogin: ReturnType<typeof createDailyLogin>) {
  const { t } = useI18n();
  return async () => {
    const toast = useToastStore();
    try {
      const result = await dailyLogin.claim();
      if (!result) return;
      if (result.claimed) {
        toast.push({
          type: 'success',
          text: t('home.dailyLogin.successToast', {
            amount: result.linhThachDelta,
            streak: result.newStreak,
          }),
        });
      } else {
        toast.push({ type: 'system', text: t('home.dailyLogin.alreadyClaimedToast') });
      }
    } catch {
      toast.push({ type: 'error', text: t('home.dailyLogin.claimError') });
    }
  };
}

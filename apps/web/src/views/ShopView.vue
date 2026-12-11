<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { itemByKey, itemWithProgression, QUALITY_COLOR, REALMS, type Quality } from '@xuantoi/shared';
import { useAuthStore } from '@/stores/auth';
import { useGameStore } from '@/stores/game';
import { useToastStore } from '@/stores/toast';
import { buyFromShop, listNpcShop, type ShopEntry } from '@/api/shop';
import AppShell from '@/components/shell/AppShell.vue';
import XTPageEyebrow from '@/components/xianxia/XTPageEyebrow.vue';
import XTLuxHero from '@/components/xianxia/XTLuxHero.vue';
import XTGlyphBadge from '@/components/xianxia/XTGlyphBadge.vue';
import MButton from '@/components/ui/MButton.vue';
import { extractApiErrorCodeOrDefault } from '@/lib/apiError';
import { MARKET_STALLS, fromMarket, stallHasItem, stallRoute } from '@/lib/marketStalls';
import { TRIAL_PILL_RECIPE_ROUTE } from '@/utils/storyItemGuidance';

const auth = useAuthStore();
const game = useGameStore();
const toast = useToastStore();
const router = useRouter();
const route = useRoute();
const { t } = useI18n();

const entries = ref<ShopEntry[]>([]);
const loading = ref(true);
const loadFailed = ref(false);
const submittingKey = ref<string | null>(null);
const qtyByKey = ref<Record<string, number>>({});
const purchase = ref<{ itemKey: string; message: string } | null>(null);

const balance = computed(() => game.character?.linhThach ?? '0');
const stall = computed(() => MARKET_STALLS.find((key) => key === route.query.stall));
const visibleEntries = computed(() => {
  const current = stall.value;
  return current ? entries.value.filter((entry) => stallHasItem(current, entry)) : entries.value;
});
const gearRealms = computed(() => new Map(visibleEntries.value.flatMap(({ itemKey }) => {
  const item = itemByKey(itemKey);
  if (stall.value !== 'gear' || !item?.slot) return [];
  const order = itemWithProgression(item).requiredRealmOrder;
  const realm = REALMS.find((candidate) => candidate.order === order);
  return realm ? [[itemKey, realm.name] as const] : [];
})));
const recipeRoute = { ...TRIAL_PILL_RECIPE_ROUTE, query: { ...TRIAL_PILL_RECIPE_ROUTE.query, ...fromMarket } };

function getQty(itemKey: string): number {
  return qtyByKey.value[itemKey] ?? 1;
}

function setQty(itemKey: string, v: number): void {
  const clamped = Math.max(1, Math.min(99, Math.floor(Number(v) || 1)));
  qtyByKey.value = { ...qtyByKey.value, [itemKey]: clamped };
}

function totalPrice(e: ShopEntry): number {
  return e.price * getQty(e.itemKey);
}

function canAfford(e: ShopEntry): boolean {
  if (e.currency === 'TIEN_NGOC') {
    return (game.character?.tienNgoc ?? 0) >= totalPrice(e);
  }
  try {
    return BigInt(balance.value) >= BigInt(totalPrice(e));
  } catch {
    return false;
  }
}

async function refresh(): Promise<void> {
  loading.value = true;
  loadFailed.value = false;
  try {
    entries.value = await listNpcShop();
  } catch {
    loadFailed.value = true;
    toast.push({ type: 'error', text: t('shop.errors.loadFail') });
  } finally {
    loading.value = false;
  }
}

async function buy(e: ShopEntry): Promise<void> {
  if (submittingKey.value || loading.value || loadFailed.value || !canAfford(e)) return;
  const qty = e.stackable ? getQty(e.itemKey) : 1;
  submittingKey.value = e.itemKey;
  purchase.value = null;
  try {
    const r = await buyFromShop(e.itemKey, qty);
    const message = t('shop.buyOk', { name: e.name, qty: r.qty, price: r.totalPrice });
    purchase.value = { itemKey: r.itemKey, message };
    toast.push({ type: 'success', text: message });
    await game.fetchState().catch(() => null);
  } catch (err) {
    const code = extractApiErrorCodeOrDefault(err, 'UNKNOWN');
    toast.push({
      type: 'error',
      text: t(`shop.errors.${code}`, t('shop.errors.UNKNOWN')),
    });
  } finally {
    submittingKey.value = null;
  }
}

onMounted(async () => {
  await auth.hydrate();
  if (!auth.isAuthenticated) {
    router.replace('/auth');
    return;
  }
  await game.fetchState().catch(() => null);
  game.bindSocket();
  await refresh();
});
</script>

<template>
  <AppShell>
    <div class="max-w-4xl mx-auto space-y-4">
      <XTLuxHero
        :eyebrow="stall ? null : t('luxHero.shop.eyebrow')"
        :label="stall ? null : t('luxHero.shop.label')"
        :title="stall ? t('shop.marketStalls.' + stall) : t('shop.title')"
        :subtitle="stall ? null : t('shop.subtitle')"
        tone="gold"
        watermark-letter="T"
        :breadcrumb="stall ? null : t('luxHero.shop.breadcrumb')"
        test-id="shop-view-hero"
      >
        <XTPageEyebrow
          caps="TIÊN TRẠM CHÍNH BIỂN"
          label="Tiên Trạm Chính Biển"
          class="sr-only"
        />
        <template #meta>
          <XTGlyphBadge tone="gold" size="sm" glyph="❀">{{ balance }} Linh Thạch</XTGlyphBadge>
        </template>
      </XTLuxHero>

      <!-- Role hint -->
      <p v-if="!stall" class="text-sm text-gray-400 px-1" data-testid="shop-role-hint">
        {{ t('shop.roleHint') }}
      </p>

      <!-- Cross-navigation -->
      <nav v-if="!stall" class="flex gap-2 text-xs mb-2" data-testid="shop-cross-nav">
        <button
          class="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gray-800/60 hover:bg-gray-700/60 transition"
          data-testid="cross-nav-market"
          @click="$router.push('/market')"
        >
          <span>{{ t('shop.crossNav.market') }}</span>
          <span class="text-gray-500 hidden sm:inline">{{ t('shop.crossNav.marketDesc') }}</span>
        </button>
        <button
          class="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-gray-800/60 hover:bg-gray-700/60 transition"
          data-testid="cross-nav-inventory"
          @click="$router.push('/inventory')"
        >
          <span>{{ t('shop.crossNav.inventory') }}</span>
          <span class="text-gray-500 hidden sm:inline">{{ t('shop.crossNav.inventoryDesc') }}</span>
        </button>
      </nav>

      <nav v-if="stall" class="flex flex-wrap items-center gap-2" :aria-label="t('shop.marketStalls.label')">
        <RouterLink
          v-for="key in MARKET_STALLS"
          :key="key"
          :to="stallRoute(key)"
          class="rounded border border-amber-300/40 px-3 py-2 text-sm text-amber-100"
          :class="{ 'bg-amber-900/50': key === stall }"
          :aria-current="key === stall ? 'page' : undefined"
          :data-testid="'market-stall-' + key"
        >{{ t('shop.marketStalls.' + key) }}</RouterLink>
        <RouterLink v-if="stall === 'materials'" :to="recipeRoute" class="px-2 text-sm text-emerald-200 underline" data-testid="market-brew-link">
          {{ t('inventory.itemGuide.links.brewBloodPill') }}
        </RouterLink>
        <RouterLink v-if="stall === 'gear'" :to="{ path: '/equipment', query: fromMarket }" class="px-2 text-sm text-emerald-200 underline">
          {{ t('shell.nav.equipment') }}
        </RouterLink>
      </nav>

      <div v-if="stall && purchase" class="flex flex-wrap items-center gap-2 text-sm text-emerald-200">
        <p role="status" data-testid="market-purchase">{{ purchase.message }}</p>
        <RouterLink
          v-if="stall !== 'materials'"
          :to="{ path: '/inventory', query: { ...fromMarket, item: purchase.itemKey } }"
          class="underline"
          data-testid="market-open-purchase"
        >{{ t('shop.marketStalls.openItem') }}</RouterLink>
      </div>

      <div v-if="loading" role="status" class="text-ink-300 text-sm">{{ t('common.loading') }}</div>

      <div v-else-if="loadFailed" class="space-y-2 text-sm">
        <p role="alert" class="text-rose-200">{{ t('shop.errors.loadFail') }}</p>
        <MButton @click="refresh">{{ t('common.retry') }}</MButton>
      </div>

      <div
        v-else-if="visibleEntries.length === 0"
        class="bg-ink-700/30 border border-ink-300/20 rounded p-6 text-center text-ink-300"
      >
        {{ t('shop.empty') }}
      </div>

      <ul v-else class="xt-shop-shelves grid gap-3 md:grid-cols-2">
        <li
          v-for="e in visibleEntries"
          :key="e.itemKey"
          class="xt-material-panel border p-4 space-y-2"
          :data-testid="'shop-entry-' + e.itemKey"
        >
          <div class="flex flex-wrap items-baseline justify-between gap-2">
            <h3
              class="font-bold"
              :class="QUALITY_COLOR[e.quality as Quality]"
            >{{ e.name }}</h3>
            <span class="xt-price text-sm">
              {{ totalPrice(e) }} {{ e.currency === 'TIEN_NGOC' ? t('shop.currency.tienNgoc') : t('shop.currency.linhThach') }}
            </span>
          </div>
          <p class="text-xs text-ink-300 leading-relaxed">{{ e.description }}</p>
          <p v-if="gearRealms.has(e.itemKey)" class="text-xs text-amber-100">
            {{ t('shop.marketStalls.gearRealm', { realm: gearRealms.get(e.itemKey) }) }}
          </p>
          <div
            v-if="e.dailyLimit !== null"
            class="text-[10px] uppercase tracking-wider text-ink-400"
          >
            {{ t('shop.dailyLimit', { n: e.dailyLimit }) }}
          </div>
          <div class="xt-action-strip flex flex-wrap items-center gap-2">
            <label v-if="e.stackable" class="text-xs text-ink-300 inline-flex items-center gap-1">
              {{ t('shop.qty') }}
              <input
                type="number"
                min="1"
                max="99"
                :value="getQty(e.itemKey)"
                :disabled="submittingKey !== null"
                class="w-16 bg-ink-800/60 border border-ink-300/30 rounded px-2 py-1 text-sm text-ink-100"
                @input="setQty(e.itemKey, Number(($event.target as HTMLInputElement).value))"
              />
            </label>
            <span v-else class="text-xs text-ink-400 italic">{{ t('shop.nonStackable') }}</span>
            <span class="grow"></span>
            <MButton
              :loading="submittingKey === e.itemKey"
              :disabled="!canAfford(e) || submittingKey !== null"
              @click="buy(e)"
            >
              {{ t('shop.buy') }}
            </MButton>
          </div>
        </li>
      </ul>
    </div>
  </AppShell>
</template>

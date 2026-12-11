# Giao diện Vue trên mobile

Hướng dẫn bố cục, điều hướng và các thành phần dùng chung của giao diện Vue. Xem [hướng mỹ thuật pixel](./story/ART_DIRECTION_PIXEL_XUAN_TOI.md) cho bản đồ Phaser.

## Quick reference

| | Mobile (default, < lg) | Desktop (≥ lg / 1024px+) |
| --- | --- | --- |
| Top bar | `XTMobileTopBar` cao 60px, có resource chips cuộn ngang | Sidebar trái 232px (`--xt-desktop-sidebar-w`) + topbar legacy |
| Nav chính | `XTBottomNav` cố định 5 mục | Sidebar nhiều nhóm |
| Menu phụ | `XTMenuDrawer` (bottom sheet) | Sidebar đã chứa đầy đủ |
| Content | 1 cột, padding-bottom 96px tránh che bởi bottom nav | `max-w-7xl`, có right rail xl+ |
| Touch target | ≥ 40–44px | ≥ 36px |

## Layout shell

`AppShell.vue` là root layout cho mọi route. Có hai nhánh render song song:

- **Mobile (<lg)**: `XTMobileTopBar` (sticky, h-15) + `slot` (`pt-3 pb-24`) +
  `XTBottomNav` (fixed, h-16) + `XTMenuDrawer` (bottom sheet teleport `body`).
- **Desktop (≥lg)**: sidebar `[var(--xt-desktop-sidebar-w)]` + `main` với
  `max-w-7xl`. Sidebar dùng cùng `XT_NAV_GROUPS` (xem dưới) để hiển thị các
  nhóm chức năng.

Các `data-testid` cũ vẫn giữ để tương thích AppShell tests:
`shell-mobile-toggle`, `shell-mobile-backdrop`, `shell-sidebar`,
`shell-resource-chips`, `shell-equipped-title`. Toggle bây giờ điều khiển
drawer (không còn slide sidebar trên mobile).

## Navigation data source

`apps/web/src/lib/xtNav.ts` là **single source of truth** cho cả bottom nav,
menu drawer và sidebar. Bao gồm:

- `XT_BOTTOM_NAV: XTBottomNavEntry[]` — đúng **5 items**:
  1. `home` → `/home`
  2. `cultivation` → `/cultivation`
  3. `inventory` → `/inventory`
  4. `activity` → `/world`
  5. `menu` → `null` (pseudo-action mở drawer)
- `XT_NAV_GROUPS: XTNavGroup[]` — 8 nhóm (`core`, `cultivation`, `activity`,
  `inventory`, `social`, `market`, `longTerm`, `system`), mỗi nhóm có `accent`
  riêng (jade/cultivation/combat/secret/inventory/alchemy/sect/market/admin).
- `flattenNav()` — dùng cho tests và quick action mapping.

Mỗi item `XTNavItem` có thể đính kèm `badge` (`breakthrough` | `boss` |
`mission` | `mail` | `topup` | `notification`) — store badges/game cung cấp
giá trị count, drawer/sidebar render badge tự động.

## Mobile shell components

- `XTMobileTopBar.vue` — logo XT, character name + realm chip, resource chips
  (`linhThach`, `tienNgoc`, `power`), icon mail/notification/settings. Cuộn
  ngang khi quá nhiều resource (touch ≥ 32px chip, padding-right an toàn).
- `XTBottomNav.vue` — 5 mục từ `XT_BOTTOM_NAV`. Item active đánh dấu bằng
  `aria-current="page"` + ring emerald + amber dot top-right. Tap mục `menu`
  emit `open-menu`.
- `XTMenuDrawer.vue` — bottom sheet (teleport `body`), render tất cả
  `XT_NAV_GROUPS` (filter `staffOnly` theo role). Item click → `router.push`
  + emit `close`. ESC đóng. Backdrop emerald-950/35 + blur nhẹ.
- `XTBackButton.vue` — `window.history.length > 1 ? router.back() : push('/dashboard')`.
- `XTPageHeader.vue` — header cho function pages (Inventory, Cultivation, Sect,
  …). Hiển thị back button (trừ khi `hideBack`), title, subtitle, action slot.

## Icon system

`XTIcon.vue` chứa ICON_PATHS map ~60 icon line (style lucide), không cần
external dep:

- core: `home`, `dashboard`, `menu`, `close`, `chevronLeft`, `chevronRight`,
  `refresh`, `settings`, `mail`, `bell`, `search`.
- cultivation: `cultivation`, `breakthrough`, `bodyCultivation`, `method`,
  `spiritualRoot`, `skillBook`, `alchemy`.
- inventory: `inventory`, `equipment`, `artifact`, `material`, `gem`.
- combat/activity: `boss`, `secretRealm`, `farm`, `tower`, `roguelike`,
  `missions`, `event`.
- social/market: `sect`, `social`, `mentor`, `market`, `auction`, `shop`,
  `topup`.
- long-term: `achievement`, `title`, `reputation`, `season`, `leaderboard`.
- resources: `linhThach`, `tienNgoc`, `power`, `pet`.

Sizes: `xs / sm / md / lg / xl`. Tones: `jade / gold / cyan / violet / danger
/ muted / inherit`. Sources từ static map nên `v-html` an toàn (eslint-disable
local).

## Dashboard layout (mobile-first)

`DashboardView.vue`:

1. **Đạo Thân Card** (`CultivationHeroCard`) — full width.
2. **Stats grid** (`StatCard` × 4) — 2 cột mobile, 4 cột desktop.
3. **Warnings** — nếu có.
4. **Today + Featured** — `grid-cols-1` mobile, `xl:grid-cols-2`.
5. **Quick Actions** — 8 quick actions chính (Tu Luyện, Túi Đồ, Trang Bị,
   Linh Thú, Tông Môn, Chợ, Thành Tựu, Thư).
6. **Right rail** — chỉ render `xl:block`, chứa Sự Kiện / Boss / Bí Cảnh /
   Trang Bị / Thư với badge count, empty state khi mọi count = 0.

Test ids đã ổn định: `dashboard-modern`, `dashboard-character`,
`dashboard-counters`, `dashboard-loading`, `dashboard-error`,
`dashboard-warnings`, `dashboard-featured`, `dashboard-featured-empty`,
`dashboard-right-panel`, `dashboard-right-empty`.

## Featured activities

`FeaturedActivitiesCard.vue` hiển thị 2–4 hoạt động nổi bật. Mỗi item có
`status`, `cooldown`, `rewards` (max 3 chip), `tone` (`jade/combat/secret/
gold/event`), `route`. Empty state hiển thị khi mảng items rỗng. Button
"Tham Gia" disabled khi `route = null`.

## Giao diện và điều hướng

- Dùng các biến màu, bố cục và chuyển động trong [`tokens.css`](../apps/web/src/design/tokens.css) cho các component giao diện.
- Kiểm tra địa chỉ và redirect trong [`router/index.ts`](../apps/web/src/router/index.ts). Cập nhật [`xtNav.ts`](../apps/web/src/lib/xtNav.ts) cho mục menu. Các đường dẫn `/character`, `/cultivation` và `/notifications` dẫn tới các màn hình đang hoạt động.
- Dùng `formatRealmName`, `formatFeatureLabel` và `formatNumberCompact` trong [`xianxiaFormat.ts`](../apps/web/src/lib/xianxiaFormat.ts) cho nhãn hiển thị.

## Giảm chuyển động

`tokens.css` tôn trọng `prefers-reduced-motion` và class `.reduced-motion` từ cài đặt người chơi. `SpiritualAmbientLayer` ẩn hiệu ứng khi bật giảm chuyển động hoặc khi `visualEffectLevel` là `OFF`.

## Tests

Các test của shell và danh sách hoạt động:

- `XTShell.test.ts` (17): bottom nav, menu drawer, back button, page header,
  XTIcon, xtNav config.
- `FeaturedActivitiesCard.test.ts` (4): empty / render / navigate / disabled.

Test ids ổn định cho future tests:
`xt-bottomnav-{home|cultivation|inventory|activity|menu}`,
`xt-menu-drawer`, `xt-menu-close`, `xt-menu-group-*`, `xt-menu-item-*`,
`xt-back-button`, `xt-page-header`, `xt-icon`,
`dashboard-featured`, `dashboard-featured-empty`, `featured-*`,
`featured-*-go`.

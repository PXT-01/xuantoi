# Feature Progress Tracker — Xuân Tôi

Cập nhật phạm vi, trạng thái, bằng chứng và việc làm tiếp khi một mục thay đổi. Mục đã xong chỉ ghi một lần trong bảng hoàn thành.

## Priority Queue

| Rank | Task / PR | Status | Why It Matters | Scope | Main Files / Modules | Done Criteria | Last Updated |
|---|---|---|---|---|---|---|---|
| 65 | Sửa lỗi xác nhận được trước closed beta | PARTIAL | QA trình duyệt, lỗi cache phiên, đấu giá, nhận thưởng nhiệm vụ và cấu hình CSP. | Sửa lỗi tái hiện được và đo tải cục bộ. Còn mốc tải phối hợp, CDN và QA beta. | PWA, Market V2, Nhiệm Vụ, CSP, k6 | 321 ca API chọn lọc và ca nhận thưởng hai tab với stack thật đạt. Lượt tải gần nhất đạt khoảng 346 yêu cầu/giây. | 2026-11-29 |
| 80 | Thế giới tu tiên Phaser 4 | PARTIAL | Chơi trực tiếp trên bản đồ với hình ảnh mới. | Hoa Thiên, Sơn Cốc, Hang Sơn Cốc, Hậu Sơn và Hắc Lâm. Thu thập tài nguyên và giữ luồng chiến đấu theo lượt. | `ExplorationView.vue`, `worldScene.ts`, `WorldGatherController`, `world-art` | Bản chơi thử có năm cảnh mới. Cần hoàn thiện tài nguyên của tám khu còn lại, bộ khung hoạt ảnh và hiệu ứng theo võ kỹ. | 2026-12-12 |

## Current Recommended Next Task

Hoàn thiện hình ảnh và hoạt ảnh cho các khu Phaser đang dùng bản đồ tạm. [Hướng mỹ thuật](story/ART_DIRECTION_PIXEL_XUAN_TOI.md)

Sau đó ưu tiên chặng quái của Ải Song Trấn và các mốc còn mở của #65. Tải phối hợp hiện khoảng 423/415 yêu cầu/giây còn dưới mục tiêu 500. Cần xác minh tick khi đang tải, CDN/CSP và playtest trên môi trường beta. [Checklist beta](BETA_CHECKLIST.md#qa--launch) · [QA trước phát hành](QA_CHECKLIST.md#kiểm-tra-vận-hành-trước-phát-hành)

## Completed Tasks

| # | Task | PR | Branch | Date |
|---|---|---|---|---|
| 68 | Khu NPC Hoa Thiên và đường sang Sơn Cốc | — | Local | 2026-11-29 |
| 69 | Hang Sơn Cốc 2D | — | Local | 2026-11-29 |
| 70 | Hậu Sơn và Hắc Lâm 2D | — | Local | 2026-11-29 |
| 71 | Phường Thị dưới núi 2D | — | Local | 2026-11-29 |
| 67 | Rà logic vật phẩm, nhiệm vụ, phụ bản và tiền trên stack cục bộ | — | Local | 2026-11-29 |
| 66 | Sân Hoa Thiên 2D có di chuyển và tương tác | — | Local | 2026-11-29 |
| 64 | Lời dẫn A Linh Việt–Anh trong bốn bước nhập môn | — | Local | 2026-11-28 |
| 63 | Nhiệm Vụ sau Thiên Kiếp và cửa sổ tiến độ UTC | — | Local | 2026-11-28 |
| 62 | Phục hồi 37 nhóm smoke beta và kiểm chứng phần thưởng đột phá Phàm Nhân | — | Local | 2026-11-28 |
| 61 | Kết nối Tông Môn Chiến với vòng ngày và giảm tải giao diện | — | Local | 2026-11-28 |
| 60 | Nối chuẩn bị, lựa chọn, chiến đấu và phần thưởng của bốn bí cảnh chính tuyến đầu | — | Local | 2026-11-28 |
| 57 | Hắc Lâm Tâm Thử và vòng dùng phần thưởng | — | Local | 2026-11-28 |
| 55 | Audit 94 module directories and connect Hoa Thiên admission to the Hậu Sơn story | — | Local | 2026-11-19 |
| 56 | Connect the opening story through Hắc Lâm and guide the player from Home | — | Local | 2026-11-19 |
| 58 | Rewrite the 27-chapter story, align objectives and rewards, and add 27 side quests | — | Local | 2026-11-19 |
| 59 | Refresh the xianxia game UI and responsive interaction across player screens | — | Local | 2026-11-19 |
| 54 | Align cultivation and tribulation rules, enforce shop quotas, and correct Home actions | — | Local | 2026-11-19 |
| 53 | Resolve verified gameplay and player UI audit findings | — | Local | 2026-11-19 |
| 52 | Home daily activity translations and quest reward navigation | — | Local | 2026-11-19 |
| 51 | Backend refactor — share combat turn settlement and equipment upgrade costs | — | Local | 2026-11-19 |
| 1 | Daily Loop First Session Polish | #637 | feat/daily-loop-first-session-polish | 2026-05-19 |
| 2 | Equipment Flow Cleanup | — | feat/equipment-flow-cleanup | 2026-05-19 |
| 3 | Core Loop Smoke Proof Pack | — | feat/core-loop-smoke-proof-pack | 2026-05-19 |
| 4 | Combat Entry Consolidation | #640 | feat/combat-entry-consolidation | 2026-05-19 |
| 5 | Quest/Mission/Story Labeling Polish | #641 | feat/quest-mission-story-labeling | 2026-05-19 |
| 6 | Boss Notification Integration | #642 | feat/boss-notification-integration | 2026-05-19 |
| 7 | Party Membership / Invite Polish | — | feat/beta-polish-pack | 2026-05-19 |
| 8 | Admin Reload Guard Fix | — | feat/beta-polish-pack | 2026-05-19 |
| 9 | Beta Checklist Refresh | — | feat/beta-polish-pack | 2026-05-19 |
| 10 | Mobile Top Routes QA Pass | — | feat/beta-polish-pack | 2026-05-19 |
| 11 | Production Ops Polish | — | feat/production-ops-polish | 2026-05-19 |
| 12 | Market V2 Player UX Polish | #645 | feat/market-v2-ux-polish | 2026-05-19 |
| 13 | Admin Control Center Polish | #646 | feat/admin-cc-polish | 2026-05-19 |
| 14 | Co-op & Social Views Polish | — | feat/coop-social-ux-polish | 2026-05-19 |
| 15 | Views UX Polish Pack | #648 | feat/views-ux-polish-pack | 2026-05-19 |
| 16 | Sect & Market Positive-Path Smoke | — | feat/sect-market-positive-smoke | 2026-05-19 |
| 17 | Cross-Navigation Polish Pack | #650 | feat/cross-nav-polish-pack | 2026-05-19 |
| 18 | UX Polish Pack — Batch 1 | #652 | feat/ux-polish-batch-1 | 2026-05-19 |
| 19 | Market V2 Abuse Workflow | — | feat/market-v2-abuse-workflow | 2026-05-19 |
| 20 | Content Depth — Farm Map Expansion | #655 | feat/content-depth-farm-map-expansion | 2026-05-20 |
| 21 | Content Depth — Monster Catalog for Cửu La Điện | #656 | feat/content-depth-cuu-la-dien-monsters | 2026-05-20 |
| 22 | XTLuxHero for Remaining Views | — | feat/xt-lux-hero-remaining-views | 2026-05-20 |
| 23 | Test Coverage for 10 Views Missing Test Files | #658 | feat/test-coverage-10-views | 2026-05-20 |
| 24 | Admin Event Builder UI Polish | #659 | feat/admin-event-builder-polish | 2026-05-20 |
| 25 | EffectsPreviewView UX Polish | #660 | feat/effects-preview-polish | 2026-05-20 |
| 26 | XTLuxHero for Final 3 Views | #661 | feat/xt-lux-hero-final-3-views | 2026-05-20 |
| 27 | Equipment Upgrade Hub | #662 | feat/equipment-upgrade-hub | 2026-05-20 |
| 28 | Functional Test Coverage for 6 Views | #663 | feat/test-coverage-functional | 2026-05-20 |
| 29 | Story V2 — World Objective Deep Wire | — | feat/story-v2-deep-wire | 2026-05-20 |
| 30 | Story V2 — Daily/Weekly Quest Reset Scheduler | — | feat/story-v2-daily-weekly-reset | 2026-05-20 |
| 31 | Test Coverage for 6 Admin/Placeholder Views | — | feat/test-coverage-6-admin-views | 2026-05-21 |
| 32 | Sect 2.0 — Roles & Member Table | #667 | feat/sect-2-roles-member-table | 2026-05-21 |
| 33 | Sect Permission Guards + Audit Log | #668 | feat/sect-permission-guards | 2026-05-21 |
| 34 | Sect Epic — Boss, War Contribution & Elder UI | #670 | feat/sect-epic-boss-war-elder | 2026-05-22 |
| 35 | Phase 44.2 — Player Dashboard Dynamic Checklist | #671 | feat/phase-44-2-dashboard-dynamic-pet-wire | 2026-05-22 |
| 36 | Phase 44.2 — Onboarding Auto-Track Wire | #672 | feat/phase-44-2-onboarding-wire | 2026-05-22 |
| 37 | Phase 9 — Smoke Coverage Pack | #674 | feat/phase-9-smoke-coverage-pack | 2026-05-22 |
| 38 | Phase 44.2 — Pet Combat Bonus Completion Pack | #675 | feat/phase-44-2-pet-combat-boss-wire | 2026-05-22 |
| 39 | Phase 9 — Beta Hardening Pack | #685 | feat/phase-9-beta-hardening | 2026-05-27 |
| 40 | Content Depth Pack — Mission Expansion + Skill Book Drop | #678 | feat/content-depth-mission-skillbook-pack | 2026-05-27 |
| 41 | Admin LiveOps Polish Pack — Territory Cron + Economy Report | — | feat/phase-15-8-liveops-polish | 2026-05-27 |
| 42 | Playwright E2E Full-Stack Gate — Specs #23–#25 | #680 | feat/playwright-e2e-gate-specs-23-25 | 2026-05-27 |
| 43 | Fix Known Issues — QA-004 + QA-003 | — | feat/phase-15-8-liveops-polish | 2026-05-28 |
| 44 | Phase 45.1 — Feature Flags Wire + Remote Config History | — | feat/phase-45-1-flags-wire-history | 2026-05-28 |
| 45 | Phase 18.2 — Security Session Management Hardening | — | feat/phase-18-2-session-hardening | 2026-05-28 |
| 46 | Phase 26.1 — Alchemy V2 + PillGrade + Body Pill | — | feat/phase-26-1-alchemy-v2 | 2026-05-28 |
| 47 | Phase 44.2 — Gameplay Follow-up Completion | — | feat/phase-44-2-gameplay-followup | 2026-05-28 |
| 48 | Phase 27.1–27.5 — Monetization Systems V1 Completion | #693 | feat/phase-27-monetization-v1 | 2026-05-28 |
| 49 | Phase 17.3 — Monitoring Polish (Loki alert rules + Grafana log panels) | #691 | feat/phase-15-8-liveops-polish | 2026-05-28 |
| 50 | Beta Readiness — Smoke Expansion Pack | — | feat/beta-smoke-expansion-pack | 2026-05-29 |
| 72 | Mộc Huyền Lâm và Kim Sơn Thiên Lò 2D | — | — | 2026-11-29 |
| 73 | Bản đồ liên vùng và chỉ đường qua cổng | — | — | 2026-11-29 |
| 74 | Động Phủ 2D và chuỗi Linh Thảo | — | — | 2026-11-29 |
| 75 | Sảnh Tông Môn 2D | — | — | 2026-11-29 |
| 76 | Đo lại tải phối hợp trước beta | — | — | 2026-11-29 |
| 77 | Trạm Viễn Chinh 2D | — | — | 2026-11-29 |
| 78 | Sân Boss hợp lực 2D | — | — | 2026-11-29 |
| 79 | Phụ bản tổ đội 2D | — | — | 2026-11-29 |

## Deferred / Do Not Build

Xem [phạm vi hoãn](./LONG_TERM_ROADMAP.md#do-not-build-yet-list) và [quy tắc dự án](../AGENTS.md).

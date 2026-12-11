# Roadmap dài hạn — Xuân Tôi

Theo dõi công việc đang mở trong [Feature Progress Tracker](./FEATURE_PROGRESS_TRACKER.md). Các mốc dưới đây định hướng phạm vi và thứ tự phụ thuộc. [Tầm nhìn trò chơi](./GAME_DESIGN_BIBLE.md)

## 0. Nguyên tắc roadmap

- Chốt tiêu chí hoàn thành và cách kiểm chứng trước khi kéo thêm hệ thống phụ thuộc.
- Có thể làm song song hai hạng mục dùng dữ liệu và luồng độc lập.
- Thay đổi schema cần thử trên staging và có phương án rollback. Luồng tiền, vật phẩm và thưởng phải có test nhận lặp hoặc đồng thời.

## Ưu tiên đang mở

| Ưu tiên | Việc tiếp theo | Điều kiện hoàn thành |
| --- | --- | --- |
| Thế giới Phaser 4 | Hoàn thiện nền tám khu, hoạt ảnh theo hướng, phản hồi võ kỹ và đo trên thiết bị thật. | Chơi được cả desktop/mobile, vùng va chạm và cổng đúng, HUD phản ánh trạng thái máy chủ, hiệu năng đủ ổn định để chơi thử. [Mỹ thuật](./story/ART_DIRECTION_PIXEL_XUAN_TOI.md) |
| Tổ đội | Nối chặng chiến đấu vào Ải Song Trấn. | Hai người có trạng thái nhất quán khi tải lại, máy chủ xác nhận thắng và ghi thưởng một lần. |
| Closed beta | Hoàn tất tải phối hợp, thử CDN/CSP và playtest vòng chơi đầu. | Đạt mốc tải và tick, qua smoke ở môi trường beta và ghi nhận phản hồi của người chơi. [Điều kiện beta](./BETA_CHECKLIST.md#qa--launch) |

## Nền tảng đã có

| Giai đoạn | Phạm vi tra cứu |
| --- | --- |
| Phase 9–10 · Beta và nội dung | [QA](./QA_CHECKLIST.md), [quy trình nội dung](./CONTENT_PIPELINE.md) |
| Phase 11 · Tiến triển | Linh Căn, Công Pháp, đường cong theo cảnh giới và trang bị. [Cân bằng](./BALANCE_MODEL.md#2-cultivation-curve) |
| Phase 12 · Cốt truyện và bản đồ | NPC, vùng, nhiệm vụ, lựa chọn hội thoại và phụ bản. [Tiến độ cốt truyện](./story/PHASE12_STORY_PROGRESS.md) |
| Phase 13–14 · Tông môn, đấu trường và lãnh địa | Tông môn chiến, ảnh hưởng vùng, kết toán, buff và thư thưởng. [Tông môn và PvP](./PVP_SECT_WAR_SYSTEM.md) |
| Phase 15–17 · LiveOps, kinh tế và vận hành | Event, bảo trì, feature flags, audit, kiểm tra deploy và khôi phục. [LiveOps](./LIVE_OPS_MODEL.md) · [Deploy](./DEPLOY.md) |

## Do-not-build-yet list

Real-time PvP, gacha thú cưng, NFT/blockchain, giao dịch người chơi bằng tiền thật, voice chat, ứng dụng native và multi-region sharding cần yêu cầu rõ ràng trước khi lên kế hoạch. Khi mở rộng monetization, giữ chính sách phần thưởng và giới hạn hiện tại. [Quy tắc dự án](../AGENTS.md)

Mỗi lần phát hành dùng [checklist deploy](./DEPLOY.md) và cập nhật [ghi chú phát hành](./RELEASE_NOTES.md) với thay đổi người chơi cần biết.

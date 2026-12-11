# Quy trình thêm nội dung Xuân Tôi

## 1. Chọn nơi lưu

Dùng catalog shared cho định nghĩa cần kiểu dữ liệu và test. DB giữ tiến độ người chơi, trạng thái động và cấu hình vận hành. Các thay đổi tiền, thưởng và quyền qua API. [Schema Prisma](../apps/api/prisma/schema.prisma)

| Loại nội dung | Nguồn và kiểm tra |
| --- | --- |
| Cảnh giới, vật phẩm, kỹ năng | [Realms](../packages/shared/src/realms.ts), [Items](../packages/shared/src/items.ts), [Skill templates](../packages/shared/src/skill-templates.ts). Kiểm condition cảnh giới, ô đồ, chỉ số và trường hợp dùng dưới yêu cầu. |
| Quái, phụ bản và Boss | [Quái và phụ bản](../packages/shared/src/combat.ts), [Boss](../packages/shared/src/boss.ts). Giữ thống nhất vùng, quái và nguồn thưởng. |
| Nhiệm vụ và NPC | [Nhiệm vụ](../packages/shared/src/quests.ts), [NPC](../packages/shared/src/npcs.ts), [đối thoại](../packages/shared/src/dialogues.ts). Kiểm tra điều kiện, mục tiêu, phần thưởng, nhánh và mở khóa. |
| Thế giới 2D | [Hướng mỹ thuật](./story/ART_DIRECTION_PIXEL_XUAN_TOI.md), [API thế giới](./API.md). Kiểm tra kích thước cảnh, vùng đi bộ, điểm tương tác và cổng nối hai chiều. |
| Cấu hình sự kiện | [LiveOps](./LIVE_OPS_MODEL.md). Dùng audit, kỳ hạn, cap và quyền admin. |

## 2. Viết và nối nội dung

1. Chọn mục tiêu gameplay và vị trí trong tiến độ. Ghi rõ nguồn, điều kiện mở, đích sử dụng và phần thưởng.
2. Dùng key ASCII `snake_case` ổn định, ví dụ `kiem_thanh_van_linh` và `daily_cultivate_5min`. Với key đã phát hành, duy trì tương thích với dữ liệu cũ.
3. Tên và mô tả có cả Việt–Anh. Giữ nhất quán tên riêng và thuật ngữ Hán Việt. Mô tả ngắn, đủ công dụng và chi phí.
4. Thêm vào catalog, kiểm tra cross-reference giữa key quái, item, vùng, NPC và quest. Khi cần seed, dùng key ổn định và upsert để chạy lần hai cho cùng kết quả.
5. Chốt giới hạn chỉ số, kinh tế và phần thưởng. Với nhiệm vụ, so với chính tuyến của chương. Với World Content, truyền `sourceTier` và thời điểm reset phù hợp. [Cân bằng](./BALANCE_MODEL.md) · [Kinh tế](./ECONOMY_MODEL.md)
6. Nối route, API, điều kiện và hành động của UI. Nhãn phải giúp người chơi tìm được nơi bắt đầu, lý do khóa và việc có thể làm ngay.

## 3. Kiểm tra trước khi bàn giao

- Catalog có key duy nhất và tham chiếu hợp lệ. Chạy `pnpm test:balance` và test của loại nội dung.
- Qua cả điều kiện đầy đủ và điều kiện bị khóa. Kiểm tra trạng thái cũ, dùng sai cấp, nhánh hội thoại và nhận thưởng một lần.
- Việt–Anh có đủ chuỗi. Thử cách chơi thực tế trên mobile, gồm tải lại giữa chừng nếu thay đổi luồng lưu.
- Khi thay đổi cốt truyện, cập nhật [tiến độ](./story/PHASE12_STORY_PROGRESS.md) với chương, NPC, route và bằng chứng. Ghi rõ nội dung lấy từ [story bible](./story/TU_TIEN_LO_STORY_BIBLE.md) hay phần mở rộng.

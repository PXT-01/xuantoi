# Cân bằng Xuân Tôi

Đọc catalog, hằng số và test hiện tại trước khi chỉnh số. Một thay đổi cần ghi rõ mục tiêu, nhóm người chơi bị ảnh hưởng và số đo trước/sau. Cập nhật test cho biên, tính đơn điệu và dữ liệu đang có. [Quy trình nội dung](./CONTENT_PIPELINE.md)

## 2. Cultivation Curve

### 2.1 Tick và EXP cơ sở

Tick tu luyện dùng 30 giây và 5 EXP cơ sở. Với `order` của cảnh giới, EXP gốc là `max(5, round(5 × 1.45^order)) + floor(spirit / 4)`. Processor áp thêm hiệu ứng Linh Căn, Công Pháp, buff và các giới hạn trước khi ghi EXP. [Cấu hình tick](../packages/shared/src/ws-events.ts) · [Processor](../apps/api/src/modules/cultivation/cultivation.processor.ts)

EXP của trọng đầu là `round(1000 × 1.6^order)`. Mỗi trọng sau nhân thêm `1.4^(stage - 1)`. Giữ thời gian lên cảnh giới tăng dần qua các bậc. [Cảnh giới và công thức](../packages/shared/src/realms.ts)

### 2.5 Hiệu ứng và Công Pháp

Tính trần cho từng hiệu ứng trước khi tổng hợp. Kiểm tra trường hợp nhân vật cũ chưa có Linh Căn hoặc Công Pháp. Thể Tu quản lý EXP và thể lực riêng, lấy chỉ số sống sót làm phần thưởng chính. [Linh Căn](../packages/shared/src/spiritual-root.ts) · [Công Pháp V2](../packages/shared/src/cultivation-methods-v2.ts) · [Thể Tu](../packages/shared/src/body-cultivation.ts)

## 3. Sức mạnh và trang bị

### 3.3 Ngân sách chỉ số

So sánh vật phẩm cùng ô và cảnh giới. Xét tổng tác động của công, thủ, HP và linh lực, sau đó đo cả bộ đồ khi nâng cấp, cường hóa hoặc gắn ngọc. Kiểm tra nhân vật dưới cảnh giới yêu cầu và dữ liệu trang bị cũ. [Tiến triển trang bị](../packages/shared/src/equipment-progression.ts) · [Chi phí nâng cấp](../packages/shared/src/equipment-upgrade-economy.ts)

### 2.9.3.1C Set Bonus và Gear Resonance

Tổng set bonus và cộng hưởng dùng trần 30% qua `EQUIPMENT_BUILD_TOTAL_BONUS_CAP`. Áp trên chỉ số gốc của trang bị để tránh khuếch đại lần nữa qua tinh luyện, ngọc hoặc chỉ số phụ. [Công thức](../packages/shared/src/equipment-build.ts)

### 15.0.A Tinh luyện, tẩy luyện và phụ ma

So sánh chi phí, tỷ lệ và mức cộng chỉ số trên đồ cùng cấp. Kiểm tra giới hạn và vật phẩm đã nâng cấp trước đó. [Tinh luyện](../packages/shared/src/refine.ts) · [Trang bị](../packages/shared/src/equipment-upgrade.ts) · [Pháp Bảo](../packages/shared/src/phap-bao.ts)

## 4. Chiến đấu

### 4.2 Sát thương và tiêu hao

Đối chiếu hệ số kỹ năng, phòng thủ, ngũ hành, chí mạng và hiệu ứng theo lượt trong bộ giải trận. Dùng cùng seed và snapshot để so sánh thay đổi. Kiểm tra MP, hồi chiêu, hồi máu và giá bằng HP trước và sau thay đổi. [Combat](../packages/shared/src/combat.ts)

### 4.7 Trận có lưu trạng thái

Giữ kết quả nhất quán khi tải lại hoặc gửi lại lượt. Trận chính tuyến có dấu hiệu báo trước và cách phản ứng rõ. Tách thời gian, chi phí và phần thưởng khi đo độ khó giữa hai cấu hình. [Phụ bản truyện](../packages/shared/src/story-dungeons.ts)

### Kết quả thử tuyến mở đầu

- Hoa Thiên dùng 65–75 trên 100 thể lực khi chỉ cần một Sơn Thử. Cổ Thiên Đan đưa 512 lên 1.012 EXP. Hậu Sơn dùng 15 MP hoặc 10 thể lực.
- Hắc Lâm dùng cấu hình riêng ở `HAC_LAM_TRIAL_COMBAT`. Hai trận chính tuyến thử với trang bị đúng cảnh giới đều hoàn tất sau 4–5 lượt. Kiểm tra dấu hiệu giữ MP ở Mộc Huyền Lâm và ngắt đòn ở Kim Sơn Thiên Lò. [Bàn giao kiểm thử](AI_HANDOFF_REPORT.md#snapshots)

## 5. Phụ bản và vật liệu

### 5.1 Chi phí vào và độ khó

Cân chi phí thể lực và thời gian theo cảnh giới. Dùng test quái, phụ bản và Boss để kiểm HP, công, thủ, tốc độ và ngân sách thưởng. [Test quái](../packages/shared/src/monsters-balance.test.ts) · [Test phụ bản](../packages/shared/src/dungeons-balance.test.ts)

### 5.3 Drop Economy V2

Chọn tier vật liệu từ `min(playerTier, sourceTier)`; roll nhận vật liệu và roll trọng số tier là hai bước riêng. Nguồn phải mang đúng `sourceTier`. Kiểm tra giới hạn ngày/tuần và trường hợp nhân vật cấp cao đánh nguồn cấp thấp. [Công thức drop](../packages/shared/src/drop-economy.ts) · [Test](../packages/shared/src/drop-economy.test.ts)

### 5.6.3 Thiên Kiếp

Thử tiêu hao đan và vật hỗ trợ trên cả đường thử trực tiếp, encounter và mini-battle. Khi thất bại hoặc gửi lặp, giữ sổ vật phẩm và tiến độ nhất quán. [Thiên Kiếp](../packages/shared/src/tribulation.ts) · [Vật hỗ trợ](../packages/shared/src/tribulation-support-providers.ts)

### 5.8 Tỷ lệ thưởng nhiệm vụ

Lấy chính tuyến của chương làm 100%. Nhiệm vụ phụ dùng 25–45%, nhánh 35–60%, nhiệm vụ ẩn 20–50% cho giá trị tài nguyên. Ưu tiên danh hiệu, lore hoặc mở khóa cho phát hiện hiếm. Nhiệm vụ ngày và tuần dùng hạn mức theo chu kỳ.

## 6. Boss

### 6.1 HP và thưởng theo cảnh giới

Dùng cùng cảnh giới và đội hình khi đo lượt sống sót, sát thương và tỉ lệ thưởng. Tách Boss thế giới, tông môn và phụ bản khi so sánh. [Catalog](../packages/shared/src/boss.ts) · [Các giới hạn đang kiểm tra](../packages/shared/src/boss-balance.test.ts)

## 7. Thưởng và cân bằng kinh tế

Theo dõi EXP, Linh Thạch và vật liệu theo nguồn, gồm tỉ lệ nhận được và giới hạn ngày/tuần. Ưu tiên giá trị mở khóa và hỗ trợ tiến triển cho nội dung một lần. Luồng lặp cần mức thưởng thấp hơn và dùng sổ cái. [Kinh tế](./ECONOMY_MODEL.md) · [Giới hạn thưởng](../packages/shared/src/daily-reward-cap.ts)

## 9. Balance Dial Registry

Bảng hằng số và hàm kiểm tra nằm trong [balance-dials.ts](../packages/shared/src/balance-dials.ts). Đổi dial cùng test bất biến. Giải thích số liệu đo được khi phải đổi giá trị kỳ vọng trong snapshot.

### 10.5 Kiểm thử

`pnpm test:balance` chạy nhóm balance trong shared. Chạy thêm test domain tương ứng khi sửa đường thưởng, cách cộng hiệu ứng hoặc dữ liệu theo cảnh giới.

## Giới hạn theo hệ thống

| Hệ | Nguồn cần tra |
| --- | --- |
| Ngọc, tinh luyện và Pháp Bảo V2 | [Tinh luyện](../packages/shared/src/refine.ts), [Pháp Bảo V2](../packages/shared/src/artifacts-v2.ts) |
| Tông môn và lãnh địa | [Thưởng mùa](../packages/shared/src/sect-season-rewards.ts), [thư thưởng chủ vùng](../packages/shared/src/territory-owner-reward.ts) |
| Arena Anti-Wintrade | [Ngưỡng Arena](../packages/shared/src/arena-anti-wintrade.ts) và [vận hành PvP](./PVP_SECT_WAR_SYSTEM.md) |
| 11.27 Gameplay anti-cheat | [Luật phát hiện](../packages/shared/src/gameplay-anticheat.ts) |
| 11.28 Market trade abuse | [Luật phát hiện](../packages/shared/src/market-trade-abuse.ts) |
| LiveOps và hạn mức quà | [LiveOps](./LIVE_OPS_MODEL.md) và [chính sách thưởng](./REWARD_POLICY.md) |
| Farm, bí cảnh, tháp và nguồn tỷ lệ | [API thế giới](./API.md#world-content-v2--worldcontentcontroller-prefix-world-phase-265) và [catalog drop](../packages/shared/src/drop-economy.ts) |

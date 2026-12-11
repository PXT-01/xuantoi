# Hướng mỹ thuật thế giới 2D Xuân Tôi

## Phong cách

Xuân Tôi là thế giới tiên hiệp cổ phong nhìn từ trên xuống. Mái ngói tráng men, bậc đá, lan can gỗ, rừng trúc và mạch khoáng tạo điểm nhận diện cho từng khu. Tài nguyên mới dùng cụm pixel sắc, viền có trọng lượng và bóng rõ hướng. Xem bản đồ trong game ở kích thước desktop và mobile trước khi duyệt một cảnh.

| Khu vực | Màu, ánh sáng và bố cục |
| --- | --- |
| Hoa Thiên | Vàng ấm, xanh ngọc và gỗ son. Đại điện nằm phía bắc. Sân lát đá rộng nối các phòng dịch vụ và cổng ven vách núi. |
| Sơn Cốc | Cát vàng, trúc xanh đậm và nước xanh lạnh. Đường đất dẫn giữa các bụi trúc đến cửa hang. Dải ven suối dùng hiệu ứng nước và điểm tài nguyên dễ phân biệt. |
| Hang Sơn Cốc | Đá lam tối và tinh thể xanh. Giữ lòng hang thoáng quanh vòng trận để thấy yêu thú, chỉ dấu nguy hiểm và tiến trình trận. |
| Hậu Sơn | Nước ngọc nhạt và đá sáng. Đường vòng quanh hồ dẫn qua các điểm điều tra và tới bàn thờ. |
| Hắc Lâm | Cây tối, sương lạnh và trận văn hổ phách. Ánh trăng làm sáng nền chiến đấu và viền của Tịch Linh Ảnh. |

## Tài nguyên và nguồn

- Toàn bộ PNG dùng trong bản đồ hiện tại nằm ở [world-art](../../apps/web/public/world-art/). Năm hình nền, atlas nhân vật và atlas vật thể được tạo mới bằng OpenAI ImageGen riêng cho Xuân Tôi. Các PNG nhân vật và vật thể được cắt từ atlas mới, với nền trong suốt.
- Nền cảnh xuất ở 768 × 512 px và ánh xạ tới thế giới 1.200 × 800. Vị trí, chân nhân vật và vùng va chạm dùng cùng tọa độ. Thế giới dùng lọc nearest-neighbor. Cảnh có nền tạm được ghi rõ trong giao diện.
- Tu sĩ chính có các góc trước, nghiêng và sau. Lăng Vân Sinh, Mộc Thanh Y, A Linh, các NPC nghề nghiệp và yêu thú có hình dáng cùng đạo cụ riêng. Hoạt ảnh chuyển động và va chạm đang dùng các khung dáng hiện có. Bộ khung bước đi, chạy và thi triển riêng theo hướng vẫn cần sản xuất.
- Phiên bản này dùng hình nền raster theo cảnh. Tileset ghép ô, ánh sáng môi trường theo lớp, hình ảnh mới cho tám khu ngoài tuyến mở đầu và bộ biểu tượng vật phẩm độc lập còn trong phạm vi sản xuất mỹ thuật tiếp theo.

## Tích hợp

Phaser 4.3.0 dựng nền, nhân vật, độ sâu, camera, nước và hiệu ứng va chạm. Vue hiển thị lựa chọn tương tác, bản đồ nhỏ, thanh HP/MP, hội thoại và các bảng gameplay. Bộ tìm đường dùng vùng đi bộ hiện có và lưu vị trí cục bộ theo nhân vật. Pinia đồng bộ trạng thái với NestJS, bao gồm lượt đánh, tiến trình và phần thưởng. Giá trị HP/MP trên HUD lấy từ trạng thái nhân vật đã được máy chủ xác nhận.

Phần thưởng Linh Thảo và Tinh Thiết được ghi cùng giới hạn mỗi điểm một lượt mỗi ngày trong một giao dịch PostgreSQL. Vùng tương tác theo vị trí hiện được kiểm tra trong trình duyệt. Máy chủ xác minh phiên người chơi, loại điểm, giới hạn và số lượng. Ngày dùng múi giờ reset phần thưởng của dự án.

## Ảnh chơi thử

- [Hoa Thiên trên desktop](assets/phaser-playtest/hoa-thien-desktop.png)
- [Sơn Cốc trên mobile 390 px](assets/phaser-playtest/son-coc-mobile.png)
- [Hang Sơn Cốc và thanh võ kỹ trên desktop](assets/phaser-playtest/hang-son-coc-combat.png)

Playwright đạt 11/11 trên NestJS, PostgreSQL 16 và Redis 7. Trong mẫu `requestAnimationFrame` dài khoảng một giây trên Chromium headless, Hoa Thiên đạt 17 FPS, Hang Sơn Cốc đạt 13 FPS và Sơn Cốc trên viewport mobile đạt 55 FPS. Heap JavaScript đo được khoảng 92 MB ở mỗi mẫu. Hiệu năng desktop còn cần đo trên thiết bị chơi thật và tối ưu trước khi phát hành.

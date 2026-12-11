# Phase 17.5 — Load Test Baseline (k6)

Thư mục chứa k6 script chuẩn bị closed beta. **Không** chạy load test nặng trong CI / production khi chưa có phép.

## Yêu cầu

- [k6 >=0.50](https://grafana.com/docs/k6/latest/get-started/installation/) cài local hoặc trong runner staging.
- API target đã chạy (default `http://localhost:3000`).
- Test account đã onboard character (cho `k6-api-baseline.js` / `k6-ws-baseline.js`). Smoke chỉ hit health, không cần auth.

> k6 KHÔNG được install sẵn trong CI. Pipeline chỉ chạy unit/integration test; load test do team chạy thủ công.

## Scripts

### 1. `k6-smoke.js` — sanity check (1 VU × 10s)

Verify API alive, dùng trước khi chạy baseline.

```bash
k6 run scripts/load/k6-smoke.js
# Hoặc qua pnpm:
pnpm load:smoke

# Custom target:
BASE_URL=https://staging.xuantoi.example k6 run scripts/load/k6-smoke.js
```

Threshold:

- `http_req_failed` < 1%.
- `http_req_duration` p95 < 800ms.

### 2. `k6-api-baseline.js` — full user flow (3 VUs × 30s)

Mô phỏng login → state → daily-login → mission → dungeon → territory.

```bash
BASE_URL=http://localhost:3000 \
TEST_EMAIL=loadtest@example.com \
TEST_PASSWORD=ChangeMe!123 \
k6 run scripts/load/k6-api-baseline.js

# Custom VU/duration:
VUS=10 DURATION=2m k6 run scripts/load/k6-api-baseline.js

# Fixed demand on an isolated stack, six requests per flow:
FLOW_RATE=85 VUS=64 MAX_VUS=160 DURATION=32s k6 run scripts/load/k6-api-baseline.js

# Hoặc dùng pre-generated AUTH_TOKEN (giá trị cookie `xt_access`):
BASE_URL=http://localhost:3000 \
AUTH_TOKEN=eyJhbGciOi... \
k6 run scripts/load/k6-api-baseline.js
```

Threshold gợi ý closed beta:

- `http_req_failed` < 5%.
- `http_req_duration` p95 < 1500ms.
- `xt_login_failures` count < 10.
- `xt_flow_success_rate` > 90%.

### 3. `k6-ws-baseline.js` — WebSocket connect/auth/disconnect (5 VUs × 20s)

Verify Socket.IO `/ws` gateway authentication and an application ping/pong, then hold the connection for the configured duration.

```bash
BASE_URL=http://localhost:3000 \
TEST_EMAIL=loadtest@example.com \
TEST_PASSWORD=ChangeMe!123 \
k6 run scripts/load/k6-ws-baseline.js
```

Threshold gợi ý closed beta:

- `xt_ws_connect_success_rate` > 95%.
- `xt_ws_connect_failures` count < 20.

Client k6 hoàn tất Engine.IO và Socket.IO CONNECT, trả lời heartbeat, rồi gửi ping của ứng dụng. Đo chu kỳ tu luyện BullMQ bằng tài khoản đang nhập định và đối chiếu sự kiện `cultivate:tick` riêng.

### 4. Tải phối hợp cục bộ

Dùng một tiến trình NestJS riêng trên cổng 3217 với PostgreSQL và Redis dành cho thử tải. Chạy từ thư mục repo sau khi API sẵn sàng.

```powershell
$env:LOAD_API_URL='http://127.0.0.1:3217'
node scripts/load/run-combined-local.mjs
```

Runner tạo hai tài khoản thử bằng API. Một tài khoản giữ 1.000 kết nối Socket.IO và bật tu luyện. Tài khoản kia chạy 85 luồng HTTP mỗi giây trong 32 giây, mỗi luồng gồm sáu yêu cầu. Runner xác nhận từng kết nối nhận tick trước khi bắt đầu HTTP, rồi đếm riêng các tick trong lượt tải. Cuối lượt, runner dừng tu luyện, đóng các kết nối và in đường dẫn đến bản tổng hợp k6.

`K6_BIN` có thể trỏ tới k6 cục bộ khi chưa có trong PATH. Có thể chỉnh `LOAD_PREALLOC` và `LOAD_MAXVUS` để tách giới hạn VU của bộ phát tải khỏi giới hạn của API. Hai giá trị mặc định là 64 và 160. Lượt đo đạt khi thực thu ít nhất 500 yêu cầu/giây, k6 không bỏ lượt và cả 1.000 kết nối còn trực tuyến và nhận tick trong lượt tải.

Ngày 2026-11-29 dùng k6 0.56, API cổng 3217, PostgreSQL `xuantoi_load` và Redis DB 8. Các endpoint gồm healthz, nhân vật, điểm danh, nhiệm vụ, phụ bản và lãnh thổ. Migration mua gói của cửa hàng còn chờ trên cơ sở thử này. Kịch bản không sử dụng cửa hàng. Runner lưu bản tổng hợp k6 để giảm I/O trong lúc đo.

| VU đầu/tối đa | Yêu cầu | Yêu cầu/giây | HTTP p95 | Lượt bỏ | Lỗi HTTP | Tick trong/sau tải |
|---|---:|---:|---:|---:|---:|---:|
| 64/160 | 13.956 | 422,79 | 500,33 ms | 395 | 0 | 0/1.000 |
| 240/320 | 14.148 | 415,48 | 1.045,28 ms | 363 | 0 | 0/1.000 |

Cả hai lượt giữ đủ 1.000 kết nối đến cuối phép đo. Tick đầu đến sau 33,3 và 34,2 giây tính từ lúc khởi chạy k6. Tăng VU giảm số lượt bỏ nhẹ, trong khi p95 tăng và thông lượng thực giảm. Mốc phối hợp còn mở để đo thời gian theo endpoint và hàng đợi tu luyện.

## Env biến hệ thống

| Env | Default | Mô tả |
|-----|---------|------|
| `BASE_URL` | `http://localhost:3000` | API root, KHÔNG trailing slash. |
| `WS_URL` | derive từ `BASE_URL` (http→ws, https→wss) | WebSocket root. |
| `TEST_EMAIL` | — | Email tài khoản test, required nếu không có `AUTH_TOKEN`. |
| `TEST_PASSWORD` | — | Password tài khoản test. |
| `AUTH_TOKEN` | — | JWT cookie `xt_access` value, skip login flow. |
| `VUS` | smoke=1, api=3, ws=5 | Số VU đồng thời. |
| `DURATION` | smoke=10s, api=30s, ws=20s | k6 duration string (`30s`, `2m`, `1h`...). |
| `FLOW_RATE` | api=0 | Lượt luồng HTTP mỗi giây. Mỗi lượt gửi sáu yêu cầu. Giá trị dương dùng chế độ constant arrival. |
| `MAX_VUS` | api=`VUS` | Số VU tối đa trong chế độ constant arrival. |

## Đọc kết quả

k6 in tổng kết cuối run, ví dụ:

```
http_req_duration..............: avg=120ms min=30ms med=95ms max=2.1s p(95)=350ms p(99)=850ms
http_req_failed................: 0.42% ✓ 5    ✗ 1180
xt_flow_success_rate...........: 99.50% ✓ 199  ✗ 1
```

Field quan trọng:

- **`http_req_duration` p(95)** — thời gian xử lý request cho 95% case. Closed-beta target < 1500ms.
- **`http_req_failed` rate** — tỉ lệ HTTP 4xx/5xx. < 5% chấp nhận; > 10% phải điều tra.
- **`xt_flow_success_rate`** — tỉ lệ flow user complete đầy đủ.
- **`http_reqs` + `dropped_iterations`** — kiểm tra thông lượng thực và số lượt k6 phải bỏ. So với tải yêu cầu và giới hạn VU trước khi kết luận.

Combine với `/api/admin/metrics` để xem WS online count + queue depth + CPU/RSS sau load:

```bash
curl -b cookies.txt http://localhost:3000/api/admin/metrics | jq .data.system.memory
```

## SECURITY

- **KHÔNG** hardcode email/password/token vào script. Dùng env.
- **KHÔNG** commit token thật. Repo CI có gitleaks scan.
- **KHÔNG** chạy script vào production khi chưa có phép — rate-limit có thể trigger account lock, BAN_RISK audit, hoặc làm gián đoạn người chơi thật.
- Default chỉ chạy local / staging.
- Tài khoản test phải tạo riêng, có note `loadtest`, KHÔNG dùng tài khoản admin / GM / staff.

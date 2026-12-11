/**
 * Phase 17.5 — k6 WebSocket baseline.
 *
 * Verify `/ws` Socket.IO gateway: connect → authenticate (cookie
 * `xt_access`) → application ping/ack → hold the socket → disconnect
 * cleanly. Default 5 VU × 20s — đủ tạo baseline connect success rate.
 *
 * **CHÚ Ý**: API `/ws` dùng socket.io protocol; k6 hỗ trợ WebSocket
 * native nhưng KHÔNG handle socket.io handshake (engine.io v4). Script
 * này dùng raw WebSocket vào engine.io endpoint
 * `/ws/?EIO=4&transport=websocket` rồi gửi Socket.IO CONNECT và ping.
 * Yêu cầu pong từ app và socket giữ kết nối trong cửa sổ đo.
 *
 * Run:
 *   BASE_URL=http://localhost:3000 \
 *   AUTH_TOKEN=eyJhbGciOi... \
 *   k6 run scripts/load/k6-ws-baseline.js
 *
 * Hoặc dùng email/password (script tự login lấy cookie):
 *   BASE_URL=http://localhost:3000 \
 *   TEST_EMAIL=loadtest@example.com \
 *   TEST_PASSWORD=ChangeMe!123 \
 *   k6 run scripts/load/k6-ws-baseline.js
 *
 * Env:
 *   BASE_URL        — default `http://localhost:3000`. Sẽ derive WS_URL
 *                     bằng cách thay http→ws / https→wss.
 *   WS_URL          — override custom; mặc định derive từ BASE_URL.
 *   TEST_EMAIL      — required nếu KHÔNG có AUTH_TOKEN.
 *   TEST_PASSWORD   — required nếu KHÔNG có AUTH_TOKEN.
 *   AUTH_TOKEN      — JWT cookie value `xt_access`. Skip login nếu có.
 *   VUS             — số VU đồng thời, default 5.
 *   DURATION        — duration string k6, default '20s'.
 *   HOLD_MS         — giữ socket mở bao lâu mỗi iteration, default 2000.
 *
 * Threshold gợi ý closed beta:
 *   - WS connect success rate > 95%.
 *   - p95 connect duration < 1000ms.
 *
 * SECURITY: KHÔNG hardcode token; chỉ test staging trừ khi được phép.
 */
import http from 'k6/http';
import ws from 'k6/ws';
import { check, fail, sleep } from 'k6';
import { Counter, Rate, Trend } from 'k6/metrics';

const BASE_URL = (__ENV.BASE_URL || 'http://localhost:3000').replace(/\/$/, '');
const WS_URL = (__ENV.WS_URL || BASE_URL.replace(/^http/, 'ws')).replace(/\/$/, '');
const TEST_EMAIL = __ENV.TEST_EMAIL || '';
const TEST_PASSWORD = __ENV.TEST_PASSWORD || '';
const AUTH_TOKEN = __ENV.AUTH_TOKEN || '';

const VUS = parseInt(__ENV.VUS || '5', 10);
const DURATION = __ENV.DURATION || '20s';
const HOLD_MS = parseInt(__ENV.HOLD_MS || '2000', 10);

const wsConnectFail = new Counter('xt_ws_connect_failures');
const wsConnectSuccess = new Rate('xt_ws_connect_success_rate');
const wsAckTime = new Trend('xt_ws_ack_ms', true);

export const options = {
  vus: VUS,
  duration: DURATION,
  thresholds: {
    'xt_ws_connect_success_rate': ['rate>0.95'],
    'xt_ws_connect_failures': ['count<20'],
    'xt_ws_ack_ms': ['p(95)<1000'],
  },
};

function login() {
  if (AUTH_TOKEN) return AUTH_TOKEN;
  if (!TEST_EMAIL || !TEST_PASSWORD) {
    fail('TEST_EMAIL/TEST_PASSWORD missing và không có AUTH_TOKEN. Đặt env trước khi run.');
  }
  const res = http.post(
    `${BASE_URL}/api/_auth/login`,
    JSON.stringify({ email: TEST_EMAIL, password: TEST_PASSWORD }),
    { headers: { 'Content-Type': 'application/json' }, tags: { endpoint: 'login' } },
  );
  if (res.status !== 200) return '';
  const setCookie = res.headers['Set-Cookie'] || res.headers['set-cookie'] || '';
  const m = /xt_access=([^;]+)/.exec(String(setCookie));
  return m ? m[1] : '';
}

export function setup() {
  const token = login();
  if (!token) fail('Login thất bại — abort WS baseline.');
  return { token };
}

export default function (data) {
  // engine.io v4 native WebSocket transport URL.
  const url = `${WS_URL}/ws/?EIO=4&transport=websocket`;
  const params = {
    headers: {
      Cookie: `xt_access=${data.token}`,
    },
    tags: { endpoint: 'ws_connect' },
  };

  let acknowledged = false;
  let completedHold = false;
  let failed = false;
  const startedAt = Date.now();
  const res = ws.connect(url, params, function (socket) {
    socket.on('open', function open() {
      socket.setTimeout(function () {
        completedHold = true;
        socket.close();
      }, HOLD_MS);
    });

    socket.on('message', function (message) {
      if (message.startsWith('0')) {
        socket.send('40');
      } else if (message === '2') {
        socket.send('3');
      } else if (message.startsWith('40')) {
        socket.send('420["ping",{}]');
      } else if (message.startsWith('430')) {
        try {
          acknowledged = JSON.parse(message.slice(3))[0]?.type === 'pong';
          if (acknowledged) wsAckTime.add(Date.now() - startedAt);
        } catch {
          failed = true;
          socket.close();
        }
      } else if (message.startsWith('42["error",') || message.startsWith('41') || message.startsWith('44')) {
        failed = true;
        socket.close();
      }
    });

    socket.on('error', function () {
      failed = true;
    });
  });

  const success = Boolean(res && res.status === 101 && acknowledged && completedHold && !failed);
  wsConnectSuccess.add(success ? 1 : 0);
  wsConnectFail.add(success ? 0 : 1);
  check(res, { 'ws: handshake status 101': (r) => r && r.status === 101 });
  check(success, { 'ws: ứng dụng pong và giữ kết nối đến hết cửa sổ': (ok) => ok });
  if (!success) sleep(1);
}

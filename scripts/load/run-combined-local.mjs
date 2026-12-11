import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtemp, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const target = new URL(process.env.LOAD_API_URL ?? 'http://127.0.0.1:3217');
if (target.protocol !== 'http:' || target.hostname !== '127.0.0.1'
    || !target.port || target.port === '3000' || target.href !== target.origin + '/') {
  throw new Error('Use a separate loopback API port for the combined benchmark.');
}

const { io } = createRequire(new URL('../../apps/api/package.json', import.meta.url))('socket.io-client');
const k6 = process.env.K6_BIN ?? 'k6';
const apiScenario = fileURLToPath(new URL('./k6-api-baseline.js', import.meta.url));
const socketCount = 1000;
const ticked = new Set();
const sockets = [];
let firstTickAt;

async function request(path, data, token) {
  const response = await fetch(target.origin + '/api' + path, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Cookie: 'xt_access=' + token } : {}),
    },
    body: JSON.stringify(data),
    redirect: 'error',
  });
  if (!response.ok) throw new Error(`${path} returned HTTP ${response.status}`);
  return response;
}

async function newAccount() {
  const name = 'LT' + randomBytes(5).toString('hex');
  const response = await request('/_auth/register', {
    email: 'load-' + name + '@example.invalid',
    password: 'Qa!' + randomBytes(12).toString('hex') + '5',
  });
  const token = response.headers.getSetCookie().find((cookie) => cookie.startsWith('xt_access='))?.split(';')[0]?.slice(10);
  if (!token) throw new Error('Missing access cookie for benchmark account');
  await request('/character/onboard', { name, sectKey: 'thanh_van' }, token);
  return token;
}

function connect(token, index) {
  return new Promise((resolve, reject) => {
    const start = performance.now();
    const socket = io(target.origin, {
      path: '/ws', transports: ['websocket'], extraHeaders: { Cookie: 'xt_access=' + token },
      forceNew: true, autoConnect: false, reconnection: false, timeout: 7500,
    });
    sockets.push(socket);
    socket.on('cultivate:tick', (frame) => {
      if (frame?.type !== 'cultivate:tick') return;
      ticked.add(index);
      firstTickAt ??= Date.now();
    });
    socket.once('connect_error', reject);
    socket.once('error', (frame) => reject(new Error(frame?.code ?? 'Socket application error')));
    socket.once('connect', () => socket.timeout(7500).emit('ping', {}, (error, response) => {
      if (error || response?.type !== 'pong') reject(error ?? new Error('Missing application pong'));
      else resolve(performance.now() - start);
    }));
    socket.connect();
  });
}

async function waitForTicks(timeout) {
  const deadline = Date.now() + timeout;
  while (ticked.size < socketCount && Date.now() < deadline) await delay(150);
}

async function httpLoad(token, summary) {
  return new Promise((resolve, reject) => {
    const child = spawn(k6, ['run', '--quiet', '--summary-export', summary, apiScenario], {
      env: {
        ...process.env,
        K6_NO_USAGE_REPORT: 'true',
        BASE_URL: target.origin,
        AUTH_TOKEN: token,
        FLOW_RATE: '85',
        DURATION: '32s',
        VUS: process.env.LOAD_PREALLOC ?? '64',
        MAX_VUS: process.env.LOAD_MAXVUS ?? '160',
      },
      stdio: 'inherit',
      windowsHide: true,
    });
    child.once('error', reject);
    child.once('close', resolve);
  });
}

const [socketToken, httpToken] = [await newAccount(), await newAccount()];
const latency = [];
let cultivating = false;
try {
  for (let offset = 0; offset < socketCount; offset += 40) {
    latency.push(...await Promise.all(Array.from({ length: 40 }, (_, index) => connect(socketToken, offset + index))));
  }
  latency.sort((a, b) => a - b);
  console.log(JSON.stringify({ sockets: latency.length, pingP95Ms: latency[949] }));
  await request('/character/cultivate', { cultivating: true }, socketToken);
  cultivating = true;
  await waitForTicks(40_000);
  console.log(JSON.stringify({ warmupTickSockets: ticked.size }));
  if (ticked.size !== socketCount) throw new Error('Warmup did not deliver a cultivation tick to every socket');

  ticked.clear();
  firstTickAt = undefined;
  const summary = join(await mkdtemp(join(tmpdir(), 'xuantoi-combined-')), 'summary.json');
  const start = Date.now();
  const k6Exit = await httpLoad(httpToken, summary);
  const tickSocketsDuringLoad = ticked.size;
  await waitForTicks(12_000);
  const { metrics } = JSON.parse(await readFile(summary, 'utf8'));
  const result = {
    summary,
    connectedAfterLoad: sockets.filter((socket) => socket.connected).length,
    tickSocketsDuringLoad,
    tickSocketsAfterDrain: ticked.size,
    firstTickMs: firstTickAt === undefined ? null : firstTickAt - start,
    httpRequests: metrics.http_reqs.count,
    requestsPerSecond: metrics.http_reqs.rate,
    httpP95Ms: metrics.http_req_duration['p(95)'],
    httpErrorRate: metrics.http_req_failed.value,
    droppedFlows: metrics.dropped_iterations?.count ?? 0,
  };
  console.log(JSON.stringify(result));
  if (k6Exit !== 0 || result.requestsPerSecond < 500 || result.connectedAfterLoad !== socketCount
      || result.tickSocketsDuringLoad !== socketCount) process.exitCode = 1;
} finally {
  try {
    if (cultivating) await request('/character/cultivate', { cultivating: false }, socketToken);
  } finally {
    for (const socket of sockets) socket.disconnect();
  }
}

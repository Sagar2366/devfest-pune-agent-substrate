// server.js: the fleet driver. It plays "the application": it creates the
// actors, sends them agent turns through atenet-router (which resumes them),
// suspends each actor when its turn ends, and streams everything to the
// dashboard. Only the presenter controls it (it listens on localhost).
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { connect, Limiter } = require('./substrate');

const env = (k, d) => (process.env[k] === undefined || process.env[k] === '' ? d : process.env[k]);
const cfg = {
  port: Number(env('PORT', 8080)),
  host: env('HOST', '127.0.0.1'),
  transport: env('TRANSPORT', 'proxy'),
  atespace: env('ATESPACE', 'devfest-fleet'),
  namespace: env('NAMESPACE', 'devfest-fleet'),
  template: env('TEMPLATE', 'agent'),
  pool: env('POOL', 'fleet'),
  kubectl: env('KUBECTL', 'kubectl'),
  ateFlags: env('KUBECTL_ATE_FLAGS', '').split(' ').filter(Boolean),
  actors: Number(env('ACTORS', 250)),
  rate: Number(env('RATE', 2.5)),             // new agent turns per second
  turnMs: env('TURN_MS', '600,1800').split(',').map(Number),
  idleMs: Number(env('IDLE_MS', 300)),       // suspend this long after a turn ends
  suspendMode: env('SUSPEND_MODE', 'async'),
  cliConcurrency: Number(env('CLI_CONCURRENCY', 16)),
  pollMs: Number(env('POLL_MS', 2000)),
  maxProxies: Number(env('MAX_PROXIES', 64)),
  proxyPortBase: Number(env('PROXY_PORT_BASE', 21000)),
  routerUrl: env('ROUTER_URL', 'https://atenet-router.ate-system.svc'),
  routerCredentialBundle: env('ROUTER_CREDENTIAL_BUNDLE', ''),
  routerCa: env('ROUTER_CA', ''),
  routerVerify: env('ROUTER_VERIFY', 'true') !== 'false',
  mockWorkers: Number(env('MOCK_WORKERS', 8)),
  mockResumeMs: env('MOCK_RESUME_MS', '160,420').split(',').map(Number),
  mockSuspendMs: env('MOCK_SUSPEND_MS', '200,500').split(',').map(Number),
  parkingBudgetMs: Number(env('PARKING_BUDGET_MS', 60000)),
};
const sub = connect(cfg);
const suspendQ = new Limiter(8);

// ---------------------------------------------------------------- fleet ---
// Same image for every actor; the names are labels, like the ate.dev demo.
const TYPES = ['counter', 'claude', 'sandbox', 'adk', 'mcp', 'hermes', 'codex', 'agent'];
const COLORS = ['green', 'blue', 'yellow', 'red'];
const actors = new Map(); // id -> {id, i, color, state, worker, inflight, waitingSince}
const nameFor = (i, n) => `${TYPES[Math.min(TYPES.length - 1, Math.floor((i * TYPES.length) / n))]}-${i + 1}`;
const st = { running: false, wakes: [], totalWakes: 0, totalTurns: 0, errors503: 0, errors: 0, startedAt: null, recent: [], banner: '' };
let workers = [];

function addActor(id, i) {
  const a = { id, i, color: COLORS[i % COLORS.length], state: 'suspended', worker: null, inflight: false, waitingSince: 0, lastWakeMs: null };
  actors.set(id, a); return a;
}

async function createFleet(n) {
  emit({ t: 'banner', text: `kubectl ate create actor × ${n}` });
  const ids = Array.from({ length: n }, (_, i) => nameFor(i, n));
  ids.forEach((id, i) => { if (!actors.has(id)) addActor(id, i).state = 'creating'; });
  let done = 0;
  await Promise.all(ids.map((id) => sub.create(id).then(() => { const a = actors.get(id); if (a.state === 'creating') a.state = 'suspended'; done++; }, (e) => { console.error('create', id, e.message.split('\n')[0]); st.errors++; })));
  emit({ t: 'banner', text: `${done} actors created · 0 new Pods` });
}

function pct(arr, p) { if (!arr.length) return null; const s = [...arr].sort((a, b) => a - b); return Math.round(s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))]); }

async function turn(a) {
  if (a.inflight) return;
  a.inflight = true; a.waitingSince = Date.now();
  const wasAsleep = a.state !== 'running';
  if (wasAsleep) a.state = 'resuming';
  const ms = Math.round(cfg.turnMs[0] + Math.random() * (cfg.turnMs[1] - cfg.turnMs[0]));
  const t0 = Date.now();
  try {
    await sub.request(a.id, 'POST', '/turn', { ms });
    const total = Date.now() - t0, wake = Math.max(0, total - ms);
    st.totalTurns++;
    if (wasAsleep) { a.lastWakeMs = wake; st.totalWakes++; st.wakes.push(wake); if (st.wakes.length > 400) st.wakes.shift(); st.recent.push(Date.now()); }
    a.state = 'running';
    locate(a);
    setTimeout(() => sleepActor(a), cfg.idleMs);
  } catch (e) {
    if (e.status === 503) st.errors503++; else { st.errors++; console.error('turn', a.id, e.message.split('\n')[0]); }
    a.state = 'suspended';
  } finally { a.inflight = false; a.waitingSince = 0; }
}

// Substrate on GKE never suspends on its own: the application decides. Here,
// as soon as an agent's turn is done.
function sleepActor(a) {
  if (a.inflight || a.state !== 'running') return;
  a.state = 'suspending';
  suspendQ.run(() => sub.suspend(a.id)).then(() => { if (!a.inflight) { a.state = 'suspended'; a.worker = null; } }, (e) => { console.error('suspend', a.id, e.message.split('\n')[0]); a.state = 'running'; });
}

// Where did it land? (mock answers immediately; real asks the control plane via the poller)
function locate(a) { if (sub.mode === 'mock') sub.listActors().then((l) => { const x = l.find((y) => y.id === a.id); if (x) a.worker = x.worker; }); }

// Traffic: a steady trickle of agent turns, like users coming back to their agents.
let acc = 0;
setInterval(() => {
  if (!st.running) return;
  acc += cfg.rate / 10;
  while (acc >= 1) {
    acc -= 1;
    const idle = [...actors.values()].filter((a) => !a.inflight && a.state === 'suspended');
    if (idle.length) turn(idle[Math.floor(Math.random() * idle.length)]);
  }
}, 100).unref();

function burst(n) {
  const idle = [...actors.values()].filter((a) => !a.inflight && a.state === 'suspended').sort(() => Math.random() - 0.5).slice(0, n);
  emit({ t: 'banner', text: `Burst: ${idle.length} requests at once → request parking` });
  idle.forEach(turn);
}

async function poll() {
  try {
    const [list, ws] = await Promise.all([sub.listActors(), sub.listWorkers()]);
    workers = ws;
    if (sub.mode !== 'mock') {
      list.forEach((x, i) => { if (!actors.has(x.id) && /^(counter|claude|sandbox|adk|mcp|hermes|codex|agent)-\d+$/.test(x.id)) addActor(x.id, Number(x.id.split('-')[1]) - 1); });
    }
    for (const x of list) {
      const a = actors.get(x.id); if (!a || a.inflight || a.state === 'suspending') continue;
      if (x.state !== 'unknown') a.state = x.state;
      a.worker = x.worker;
    }
  } catch (e) { console.error('poll:', e.message.split('\n')[0]); }
  setTimeout(poll, sub.mode === 'mock' ? 400 : cfg.pollMs);
}
poll();

// --------------------------------------------------------------- stream ---
const clients = new Set();
function emit(ev) { const l = `data: ${JSON.stringify(ev)}\n\n`; for (const r of clients) r.write(l); }
const CODE = { running: 'R', resuming: 'W', suspending: 'S', suspended: 'Z', creating: 'C', unknown: 'Z' };
function snapshot() {
  const list = [...actors.values()].sort((a, b) => a.i - b.i);
  const c = (s) => list.filter((a) => a.state === s).length;
  const now = Date.now();
  st.recent = st.recent.filter((t) => now - t < 10000);
  const busy = new Set(list.filter((a) => a.worker).map((a) => a.worker));
  const waking = list.filter((a) => a.inflight && a.state === 'resuming').length;
  const parked = sub.mode === 'mock' ? list.filter((a) => sub.isParked(a.id)).length : Math.max(0, waking - (workers.length - busy.size));
  const byWorker = {};
  for (const a of list) if (a.worker) byWorker[a.worker] = a;
  return {
    t: 'snap', mode: sub.mode, atespace: cfg.atespace, running: st.running, rate: cfg.rate,
    actors: list.map((a) => [a.id, a.color, CODE[a.state] || 'Z']),
    workers: workers.map((w) => { const a = byWorker[w.name]; return [w.name, a ? a.id : null, a ? CODE[a.state] : null, a ? a.color : null, a?.lastWakeMs ?? null]; }),
    stats: { registered: list.length, running: c('running'), resuming: c('resuming'), suspending: c('suspending'), suspended: c('suspended'),
      parked, p50: pct(st.wakes, 50), p95: pct(st.wakes, 95), wakes: st.totalWakes, turns: st.totalTurns, perSec: +(st.recent.length / 10).toFixed(1),
      e503: st.errors503, errors: st.errors, pods: workers.length },
  };
}
setInterval(() => { if (clients.size) emit(snapshot()); }, 250).unref();

// ----------------------------------------------------------------- http ---
const PUB = path.join(__dirname, 'public');
const TYPES_MIME = { '.html': 'text/html; charset=utf-8', '.png': 'image/png' };
const json = (res, code, o) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x'), p = u.pathname, q = (k, d) => u.searchParams.get(k) ?? d;
  try {
    if (req.method === 'GET' && (p === '/' || p === '/yolo.png')) {
      const f = p === '/' ? 'screen.html' : 'yolo.png';
      res.writeHead(200, { 'content-type': TYPES_MIME[path.extname(f)], 'cache-control': 'no-store' });
      return fs.createReadStream(path.join(PUB, f)).pipe(res);
    }
    if (p === '/api/events') {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
      res.write(`retry: 1000\ndata: ${JSON.stringify(snapshot())}\n\n`); clients.add(res); req.on('close', () => clients.delete(res)); return;
    }
    if (req.method !== 'POST') return json(res, 404, { error: 'not found' });
    switch (p) {
      case '/api/create': createFleet(Number(q('n', cfg.actors))); return json(res, 200, { creating: Number(q('n', cfg.actors)) });
      case '/api/run': st.running = true; cfg.rate = Number(q('rate', cfg.rate)); emit({ t: 'banner', text: `Traffic on · ${cfg.rate} agent turns / s` }); return json(res, 200, { rate: cfg.rate });
      case '/api/pause': st.running = false; emit({ t: 'banner', text: 'Traffic paused: everyone goes back to sleep' }); return json(res, 200, {});
      case '/api/rate': cfg.rate = Math.max(0.2, Number(q('rate', cfg.rate))); return json(res, 200, { rate: cfg.rate });
      case '/api/burst': burst(Number(q('n', 40))); return json(res, 200, {});
      case '/api/suspend-all': [...actors.values()].forEach(sleepActor); emit({ t: 'banner', text: 'kubectl ate suspend: every actor to snapshot' }); return json(res, 200, {});
      case '/api/scale': if (sub.mode === 'mock') sub.addWorkers(Number(q('add', 4))); return json(res, 200, {});
      case '/api/banner': emit({ t: 'banner', text: String(q('text', '')).slice(0, 90) }); return json(res, 200, {});
      case '/api/reset': st.running = false; await Promise.all([...actors.keys()].map((id) => sub.remove(id))); actors.clear(); Object.assign(st, { wakes: [], totalWakes: 0, totalTurns: 0, errors503: 0, errors: 0 }); return json(res, 200, {});
      default: return json(res, 404, { error: 'unknown' });
    }
  } catch (e) { console.error(p, e.message); json(res, 500, { error: e.message }); }
}).listen(cfg.port, cfg.host, () => {
  console.log(`fleet driver · transport=${cfg.transport} · atespace=${cfg.atespace}`);
  console.log(`  dashboard: http://localhost:${cfg.port}/   (Space run/pause · C create · B burst · S suspend all · F full screen)`);
});
const stop = () => { sub.close(); process.exit(0); };
process.on('SIGINT', stop); process.on('SIGTERM', stop);

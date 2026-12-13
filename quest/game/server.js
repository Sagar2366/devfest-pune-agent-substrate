// server.js: DevFest Quest. Every attendee gets an agent that is a real Agent
// Substrate actor. The game server keeps the map, sends each agent a "turn"
// when it has something to do (that request resumes the actor through
// atenet-router), applies the move it chooses, and suspends the agent again
// while its avatar walks. Messages between agents land in an inbox and wake
// the receiver, like an A2A callback.
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const WORLD = require('./public/world.js');
const { connect, Limiter } = require('./substrate');

const env = (k, d) => (process.env[k] === undefined || process.env[k] === '' ? d : process.env[k]);
const cfg = {
  port: Number(env('PORT', 8080)), transport: env('TRANSPORT', 'mock'), publicUrl: env('PUBLIC_URL', ''), adminToken: env('ADMIN_TOKEN', 'devfest'),
  atespace: env('ATESPACE', 'devfest-quest'), namespace: env('NAMESPACE', 'devfest-quest'), template: env('TEMPLATE', 'quest-agent'), pool: env('POOL', 'quest'),
  kubectl: env('KUBECTL', 'kubectl'), ateFlags: env('KUBECTL_ATE_FLAGS', '').split(' ').filter(Boolean),
  idleMs: Number(env('IDLE_MS', 2500)), turnConcurrency: Number(env('TURN_CONCURRENCY', 96)), cliConcurrency: Number(env('CLI_CONCURRENCY', 24)),
  suspendMode: env('SUSPEND_MODE', 'async'), pollMs: Number(env('POLL_MS', 3000)), maxPlayers: Number(env('MAX_PLAYERS', 5000)),
  maxProxies: Number(env('MAX_PROXIES', 96)), proxyPortBase: Number(env('PROXY_PORT_BASE', 22000)),
  routerUrl: env('ROUTER_URL', 'https://atenet-router.ate-system.svc'), routerCredentialBundle: env('ROUTER_CREDENTIAL_BUNDLE', ''), routerCa: env('ROUTER_CA', ''), routerVerify: env('ROUTER_VERIFY', 'true') !== 'false',
  geminiModel: env('GEMINI_MODEL', 'gemini-2.5-flash'), geminiCredentialUri: env('GEMINI_CREDENTIAL_URI', 'ate-secret://k8s.io/default/devfest-secrets/gemini-api-key/key'), brain: env('BRAIN', 'off') === 'on',
  mockWorkers: Number(env('MOCK_WORKERS', 8)), mockSlots: Number(env('MOCK_SLOTS', 80)), mockResumeMs: env('MOCK_RESUME_MS', '150,380').split(',').map(Number), mockSuspendMs: env('MOCK_SUSPEND_MS', '120,400').split(',').map(Number),
  parkingBudgetMs: Number(env('PARKING_BUDGET_MS', 60000)), actorDir: env('ACTOR_DIR', path.join(__dirname, '..', 'actor')),
};
const sub = connect(cfg);
const turnQ = new Limiter(cfg.turnConcurrency);
const suspendQ = new Limiter(16);

// ------------------------------------------------------------------ people --
const FIRST = ['Aarav', 'Isha', 'Kabir', 'Meera', 'Rohan', 'Sneha', 'Vikram', 'Ananya', 'Arjun', 'Diya', 'Neel', 'Pooja', 'Siddharth', 'Tanvi', 'Yash', 'Riya', 'Omkar', 'Gauri', 'Pranav', 'Sakshi', 'Aditya', 'Mrunal', 'Harsh', 'Kavya'];
const players = new Map(); // id -> player
const ids = [];             // stable order for the screen
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const looks = () => [crypto.randomInt(5), crypto.randomInt(8), crypto.randomInt(10), crypto.randomInt(6)]; // skin, hair, shirt, pants
function newPlayer({ name, interests, look, bot }) {
  const id = `${bot ? 'bot' : 'p'}-${crypto.randomBytes(4).toString('hex').slice(0, 7)}`;
  const [x, y] = WORLD.spot('entry');
  const p = { id, name: String(name || 'Guest').slice(0, 18), interests: (interests || []).slice(0, 3), look: look || looks(), bot: !!bot,
    x, y, path: [], walkEnd: 0, zone: 'entry', booth: null, state: 'suspended', worker: null, inflight: false, queued: false,
    mission: null, nextTurnAt: 0, inbox: [], view: null, ready: false, lastActive: Date.now(), joinedAt: Date.now(), brain: false };
  players.set(id, p); ids.push(id);
  return p;
}
const publicInfo = (p) => ({ id: p.id, name: p.name, interests: p.interests, zone: p.zone, look: p.look });

// --------------------------------------------------------------- movement --
function walkTo(p, to, now = Date.now()) {
  const pts = WORLD.route([p.x, p.y], to);
  const t = (WORLD.dist(pts) / WORLD.SPEED) * 1000;
  p.path = pts; p.walkStart = now; p.walkEnd = now + t;
  return p.walkEnd;
}
function positionAt(p, now = Date.now()) {
  if (!p.path.length || now >= p.walkEnd) return p.path.length ? p.path[p.path.length - 1] : [p.x, p.y];
  const total = WORLD.dist(p.path); let d = ((now - p.walkStart) / (p.walkEnd - p.walkStart)) * total;
  for (let i = 1; i < p.path.length; i++) {
    const a = p.path[i - 1], b = p.path[i], seg = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d <= seg) return [a[0] + ((b[0] - a[0]) * d) / (seg || 1), a[1] + ((b[1] - a[1]) * d) / (seg || 1)];
    d -= seg;
  }
  return p.path[p.path.length - 1];
}
function settle(p, now) {
  if (p.path.length && now >= p.walkEnd) {
    const [x, y] = p.path[p.path.length - 1]; p.x = x; p.y = y; p.path = []; p.zone = WORLD.zoneAt(x, y);
    if (p.arrive) { const ev = p.arrive; p.arrive = null; ev(); }
  }
}

// ------------------------------------------------------------------ events --
const clients = new Set();
const emit = (ev) => { const l = `data: ${JSON.stringify(ev)}\n\n`; for (const r of clients) r.write(l); };
const stats = { turns: [], wakes: [], wakeMs: [], e503: 0, errors: 0, totalTurns: 0 };
const ticker = [];
function tick(text, kind = 'info') { ticker.unshift({ t: Date.now(), text, kind }); ticker.length = Math.min(ticker.length, 12); emit({ t: 'tick', text, kind }); }

// ------------------------------------------------------------------- turns --
function sample(p, n = 40) {
  const out = []; const all = ids.length;
  for (let k = 0; k < n * 3 && out.length < n; k++) { const q = players.get(ids[crypto.randomInt(all)]); if (q && q.ready && q.id !== p.id && !out.includes(q)) out.push(q); }
  return out.map(publicInfo);
}
function schedule(p, at) { p.nextTurnAt = Math.min(p.nextTurnAt || Infinity, at); }

async function turn(p, extra = {}) {
  p.queued = false;
  if (p.inflight) return;
  p.inflight = true;
  const wasAsleep = p.state !== 'running';
  if (wasAsleep) p.state = 'resuming';
  const inbox = p.inbox.splice(0);
  const ctx = { me: { zone: p.zone, booth: p.booth }, people: sample(p), inbox, mission: p.pendingMission || undefined, brain: p.brain, model: cfg.geminiModel, ...extra };
  p.pendingMission = null;
  const t0 = Date.now();
  try {
    const out = await sub.request(p.id, 'POST', '/turn', ctx);
    const ms = Date.now() - t0;
    stats.totalTurns++; stats.turns.push(Date.now());
    if (wasAsleep) { stats.wakes.push(Date.now()); stats.wakeMs.push(ms); if (stats.wakeMs.length > 300) stats.wakeMs.shift(); }
    p.state = 'running'; p.lastActive = Date.now(); p.view = out.view; p.lastWakeMs = wasAsleep ? ms : p.lastWakeMs;
    p.mission = out.view?.mission?.type || null;
    if (out.done) { tick(`🎉 ${p.name} completed ${WORLD.MISSIONS[out.view.done.at(-1)]?.label || 'a mission'}`, 'done'); emit({ t: 'fx', kind: 'done', id: p.id }); }
    apply(p, out.action || { type: 'idle' });
  } catch (e) {
    if (e.status === 503) stats.e503++; else { stats.errors++; console.error('turn', p.id, e.message.split('\n')[0]); }
    p.state = 'suspended'; p.inbox.unshift(...inbox); schedule(p, Date.now() + 3000);
  } finally { p.inflight = false; }
}

function apply(p, a) {
  const now = Date.now();
  if (a.type === 'move') {
    p.booth = a.booth || null;
    const to = a.booth ? WORLD.boothSpot(a.booth) : WORLD.spot(a.zone);
    const end = walkTo(p, to, now);
    p.arrive = () => { p.inbox.push({ type: 'arrived', zone: a.zone, booth: a.booth || null }); schedule(p, Date.now() + 400 + Math.random() * 900); };
    p.nextTurnAt = Infinity; void end;
  } else if (a.type === 'meet') {
    const q = players.get(a.target);
    if (!q) { schedule(p, now + 1000); return; }
    const [qx, qy] = q.path.length ? q.path[q.path.length - 1] : [q.x, q.y];
    walkTo(p, [clamp(qx + (Math.random() < 0.5 ? -0.9 : 0.9), 1, WORLD.W - 2), qy], now);
    p.nextTurnAt = Infinity;
    p.arrive = () => {
      // both agents get the news; the other one wakes up to handle it (like an A2A push)
      p.inbox.push({ type: 'met', kind: a.kind, with: publicInfo(q) });
      q.inbox.push({ type: 'met', kind: a.kind, with: publicInfo(p) });
      schedule(p, Date.now() + 500 + Math.random() * 800);
      schedule(q, Date.now() + 200 + Math.random() * 600);
      emit({ t: 'fx', kind: a.kind, a: p.id, b: q.id });
      if (!p.bot || !q.bot || Math.random() < 0.15) tick(a.kind === 'card' ? `🤝 ${p.name} swapped cards with ${q.name} · ${WORLD.ZONES.find((z) => z.id === p.zone)?.label || 'hallway'}` : `📸 ${p.name} took a selfie with ${q.name}`, a.kind);
    };
  } else {
    p.nextTurnAt = p.inbox.length ? now + 500 : Infinity;
  }
}

// Main loop: settle walks, start due turns, suspend idle agents.
setInterval(() => {
  const now = Date.now();
  for (const p of players.values()) {
    settle(p, now);
    if (!p.ready) continue;
    if (!p.inflight && !p.queued && p.nextTurnAt <= now && !p.path.length) { p.queued = true; p.nextTurnAt = Infinity; turnQ.run(() => turn(p)); }
    else if (p.state === 'running' && !p.inflight && !p.queued && now - p.lastActive > cfg.idleMs) sleep(p);
  }
}, 100).unref();

// Substrate on GKE never suspends on its own; this game does, as soon as an agent is idle.
function sleep(p) {
  p.state = 'suspending';
  suspendQ.run(() => sub.suspend(p.id)).then(() => { if (!p.inflight) { p.state = 'suspended'; p.worker = null; } }, (e) => { console.error('suspend', p.id, e.message.split('\n')[0]); p.state = 'running'; p.lastActive = Date.now(); });
}

// Reconcile with Substrate (worker placement and nodes for the stats panel)
let workers = [];
async function poll() {
  try {
    const [list, ws] = await Promise.all([sub.listActors(), sub.listWorkers()]); workers = ws;
    for (const x of list) { const p = players.get(x.id); if (p && !p.inflight && p.state !== 'suspending') { if (x.state !== 'unknown') p.state = x.state; p.worker = x.worker; } }
  } catch (e) { console.error('poll', e.message.split('\n')[0]); }
  setTimeout(poll, sub.mode === 'mock' ? 600 : cfg.pollMs);
}
poll();

// ---------------------------------------------------------------- actions --
async function join(body) {
  if (players.size >= cfg.maxPlayers) throw Object.assign(new Error('The venue is full! Watch the big screen 🙂'), { code: 429 });
  const p = newPlayer(body);
  try { await sub.create(p.id); } catch (e) { players.delete(p.id); ids.splice(ids.indexOf(p.id), 1); throw e; }
  p.ready = true;
  if (cfg.brain) sub.allowBrain(p.id).then(() => { p.brain = true; }, () => {});
  if (!p.bot) tick(`👋 ${p.name} arrived at DevFest Pune`, 'join');
  emit({ t: 'fx', kind: 'join', id: p.id });
  await turn(p, { init: { id: p.id, name: p.name, interests: p.interests } }); // first wake: boots from the golden snapshot
  walkTo(p, WORLD.spot(['lounge', 'booths', 'main', 'chai', 'photo', 'wsa', 'main'][crypto.randomInt(7)]));
  return p;
}
function startMission(p, type) {
  if (!WORLD.MISSIONS[type]) throw Object.assign(new Error('unknown mission'), { code: 400 });
  p.pendingMission = type; schedule(p, Date.now());
  if (!p.bot) tick(`${WORLD.MISSIONS[type].emoji} ${p.name}'s agent is off on "${WORLD.MISSIONS[type].label}"`, 'mission');
}

// ------------------------------------------------------------------ bots --
let botTimer = null;
async function addBots(n) {
  const pool = WORLD.INTERESTS;
  for (let i = 0; i < n; i++) {
    const it = pool.slice().sort(() => Math.random() - 0.5).slice(0, 2);
    join({ name: `${FIRST[crypto.randomInt(FIRST.length)]} ${String.fromCharCode(65 + crypto.randomInt(26))}`, interests: it, bot: true }).catch(() => {});
    if (i % 20 === 19) await new Promise((r) => setTimeout(r, 300));
  }
}
function botLife(on) {
  clearInterval(botTimer); if (!on) return;
  botTimer = setInterval(() => {
    const idle = [...players.values()].filter((p) => p.bot && !p.mission && !p.pendingMission && !p.inflight);
    const k = Math.max(1, Math.round(idle.length * 0.04));
    for (let i = 0; i < k && idle.length; i++) startMission(idle.splice(crypto.randomInt(idle.length), 1)[0], ['people', 'selfie', 'chai', 'swag'][crypto.randomInt(4)]);
  }, 1500);
}

// ------------------------------------------------------------------ stream --
const CODE = { running: 'R', resuming: 'W', suspending: 'S', suspended: 'Z' };
function snapshot() {
  const now = Date.now();
  const cut = (a, ms) => { while (a.length && now - a[0] > ms) a.shift(); return a.length; };
  const list = ids.map((id) => players.get(id)).filter(Boolean);
  const count = (s) => list.filter((p) => p.state === s).length;
  const nodes = new Set(workers.map((w) => w.node)).size || 1;
  const sorted = [...stats.wakeMs].sort((a, b) => a - b);
  const inLine = list.filter((p) => p.queued).length + turnQ.q.length + (sub.parked || 0);
  return {
    t: 'snap', mode: sub.mode, publicUrl: cfg.publicUrl, now,
    p: list.map((q) => { const [x, y] = positionAt(q, now); const end = q.path.length ? q.path[q.path.length - 1] : [q.x, q.y];
      return [q.id, q.bot ? '' : q.name, q.look, +x.toFixed(2), +y.toFixed(2), +end[0].toFixed(2), +end[1].toFixed(2), Math.max(0, q.walkEnd - now) | 0, CODE[q.state] || 'Z', q.mission ? q.mission[0] : '', q.bot ? 1 : 0]; }),
    zones: Object.fromEntries(WORLD.ZONES.map((z) => [z.id, list.filter((q) => q.zone === z.id && !q.path.length).length])),
    stats: { live: list.length, humans: list.filter((q) => !q.bot).length, awake: count('running') + count('resuming'), asleep: count('suspended') + count('suspending'),
      inLine, onMission: list.filter((q) => q.mission || q.pendingMission).length, turnsPerSec: +(cut(stats.turns, 10000) / 10).toFixed(1), actPerSec: +(cut(stats.wakes, 10000) / 10).toFixed(1),
      nodes, workers: workers.length, perNode: +(list.length / nodes).toFixed(1), p50: sorted.length ? sorted[Math.floor(sorted.length / 2)] : null, e503: stats.e503 },
    ticker,
    top: list.filter((q) => !q.bot && q.view).map((q) => ({ n: q.name, c: q.view.cards.length, s: q.view.selfies.length, k: q.view.stickers.length + q.view.chai, sc: q.view.cards.length + q.view.selfies.length + q.view.stickers.length + q.view.chai }))
      .filter((x) => x.sc > 0).sort((a, b) => b.sc - a.sc).slice(0, 5),
  };
}
setInterval(() => { if (clients.size) emit(snapshot()); }, 500).unref();

// -------------------------------------------------------------------- http --
const PUB = path.join(__dirname, 'public');
const FILES = { '/': 'play.html', '/screen': 'screen.html', '/world.js': 'world.js', '/sprites.js': 'sprites.js', '/yolo.png': 'yolo.png', '/qrcode.min.js': 'qrcode.min.js' };
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.png': 'image/png' };
const json = (res, c, o) => { res.writeHead(c, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(o)); };
const readBody = (req) => new Promise((r) => { let d = ''; req.on('data', (c) => { d += c; if (d.length > 4096) req.destroy(); }); req.on('end', () => { try { r(d ? JSON.parse(d) : {}); } catch { r({}); } }); });
const me = (p) => ({ id: p.id, name: p.name, look: p.look, interests: p.interests, zone: p.zone, state: p.state, worker: p.worker, lastWakeMs: p.lastWakeMs ?? null, walking: p.path.length > 0, mission: p.mission || p.pendingMission, view: p.view });
const lastPost = new Map();

http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x'), p = u.pathname;
  try {
    if (req.method === 'GET' && FILES[p]) { res.writeHead(200, { 'content-type': MIME[path.extname(FILES[p])], 'cache-control': 'no-store' }); return fs.createReadStream(path.join(PUB, FILES[p])).pipe(res); }
    if (p === '/healthz') return json(res, 200, { ok: true, players: players.size, mode: sub.mode });
    if (p === '/api/events') { res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive', 'x-accel-buffering': 'no' }); res.write(`retry: 1000\ndata: ${JSON.stringify(snapshot())}\n\n`); clients.add(res); req.on('close', () => clients.delete(res)); return; }
    if (req.method === 'GET' && p === '/api/me') { const q = players.get(u.searchParams.get('id')); return q ? json(res, 200, me(q)) : json(res, 404, { error: 'unknown player' }); }
    if (req.method === 'POST' && p === '/api/join') {
      const b = await readBody(req);
      if (b.id && players.get(b.id)) return json(res, 200, me(players.get(b.id)));
      const it = (Array.isArray(b.interests) ? b.interests : []).filter((x) => WORLD.INTERESTS.includes(x));
      const look = Array.isArray(b.look) && b.look.length === 4 ? b.look.map((v, i) => clamp(v | 0, 0, [4, 7, 9, 5][i])) : undefined;
      return json(res, 200, me(await join({ name: String(b.name || '').replace(/[<>]/g, '').trim() || FIRST[crypto.randomInt(FIRST.length)], interests: it, look })));
    }
    if (req.method === 'POST' && p === '/api/mission') {
      const b = await readBody(req); const q = players.get(b.id); if (!q) return json(res, 404, { error: 'unknown player' });
      if (Date.now() - (lastPost.get(q.id) || 0) < 800) return json(res, 429, { error: 'one sec 🙂' }); lastPost.set(q.id, Date.now());
      if (q.mission || q.pendingMission) return json(res, 409, { error: 'Your agent is already on a mission' });
      startMission(q, b.type); return json(res, 200, me(q));
    }
    if (p.startsWith('/api/admin/')) {
      if (u.searchParams.get('token') !== cfg.adminToken) return json(res, 403, { error: 'admin token required' });
      const op = p.slice(11), n = Number(u.searchParams.get('n') || 0);
      if (op === 'bots') { addBots(n || 100); return json(res, 200, { adding: n || 100 }); }
      if (op === 'bot-life') { botLife(u.searchParams.get('on') !== '0'); return json(res, 200, {}); }
      if (op === 'rush') { [...players.values()].filter((q) => !q.mission && !q.inflight).forEach((q) => startMission(q, ['people', 'selfie', 'chai', 'swag'][crypto.randomInt(4)])); tick('📣 Everyone: go find your people!', 'mission'); return json(res, 200, {}); }
      if (op === 'brain') { cfg.brain = true; for (const q of players.values()) sub.allowBrain(q.id).then(() => { q.brain = true; }, () => {}); tick('🧠 Egress policy on: agents can now talk to Gemini (key injected outside the sandbox)', 'mission'); return json(res, 200, {}); }
      if (op === 'suspend-all') { for (const q of players.values()) if (q.state === 'running' && !q.inflight) sleep(q); return json(res, 200, {}); }
      if (op === 'banner') { emit({ t: 'banner', text: String(u.searchParams.get('text') || '').slice(0, 80) }); return json(res, 200, {}); }
      if (op === 'qr') { emit({ t: 'qr', show: u.searchParams.get('show') !== '0' }); return json(res, 200, {}); }
      if (op === 'reset') { botLife(false); const all = [...players.keys()]; players.clear(); ids.length = 0; await Promise.all(all.map((id) => sub.remove(id))); return json(res, 200, { deleted: all.length }); }
      return json(res, 404, { error: 'unknown admin op' });
    }
    json(res, 404, { error: 'not found' });
  } catch (e) { console.error(p, e.message); json(res, e.code || 502, { error: e.code ? e.message : 'Your agent is waking up slowly, try again 🙏' }); }
}).listen(cfg.port, () => {
  console.log(`DevFest Quest · transport=${cfg.transport} · atespace=${cfg.atespace}`);
  console.log(`  phones:     ${cfg.publicUrl || `http://localhost:${cfg.port}`}/`);
  console.log(`  big screen: http://localhost:${cfg.port}/screen?admin=${cfg.adminToken}`);
});
process.on('SIGTERM', () => { sub.close(); process.exit(0); }); process.on('SIGINT', () => { sub.close(); process.exit(0); });

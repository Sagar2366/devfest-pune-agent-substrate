// substrate.js: how the quest game server talks to Agent Substrate.
//
// Control (create / suspend / list) uses the documented `kubectl ate` CLI.
// Requests reach an actor through one of three transports:
//   proxy  : `kubectl ate proxy actor <id> <port>:80` per recently used actor (LRU).
//            Runs on your laptop, authenticates to atenet-router like the docs do.
//   router : HTTPS to atenet-router with `ate-target-actor: <atespace>/<id>` and a
//            client cert whose SPIFFE ID is in the router's ingress allowlist (in-cluster).
//   mock   : in-process simulation for rehearsal only. The dashboard says SIMULATED.
// Either way, a request to a suspended actor makes the ROUTER resume it.
'use strict';
const { spawn, execFile } = require('node:child_process');
const http = require('node:http');
const https = require('node:https');
const net = require('node:net');
const fs = require('node:fs');

class Limiter {
  constructor(n) { this.n = n; this.active = 0; this.q = []; }
  run(fn) { return new Promise((resolve, reject) => { this.q.push({ fn, resolve, reject }); this.next(); }); }
  next() {
    if (this.active >= this.n || !this.q.length) return;
    const { fn, resolve, reject } = this.q.shift(); this.active++;
    Promise.resolve().then(fn).then(resolve, reject).finally(() => { this.active--; this.next(); });
  }
}

function sh(cmd, args, timeoutMs = 60000, stdin) {
  return new Promise((resolve, reject) => {
    const c = execFile(cmd, args, { timeout: timeoutMs, maxBuffer: 64 << 20 }, (err, out, errOut) => {
      if (err) { err.message = `${cmd} ${args.join(' ')}: ${errOut || err.message}`; return reject(err); }
      resolve(out);
    });
    if (stdin !== undefined) c.stdin.end(stdin);
  });
}

function httpJson(lib, opts, body) {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const req = lib.request({ ...opts, headers: { ...(opts.headers || {}), 'content-type': 'application/json', ...(data ? { 'content-length': Buffer.byteLength(data) } : {}) } }, (res) => {
      let buf = ''; res.on('data', (c) => { buf += c; });
      res.on('end', () => {
        if (res.statusCode >= 400) return reject(Object.assign(new Error(`HTTP ${res.statusCode}: ${buf.slice(0, 200)}`), { status: res.statusCode }));
        try { resolve(JSON.parse(buf)); } catch { resolve({ raw: buf }); }
      });
    });
    req.setTimeout(opts.timeout || 90000, () => req.destroy(new Error('request timed out')));
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

const waitForPort = (port, ms = 15000) => new Promise((resolve, reject) => {
  const until = Date.now() + ms;
  const go = () => { const s = net.connect(port, '127.0.0.1'); s.once('connect', () => { s.destroy(); resolve(); }); s.once('error', () => { s.destroy(); Date.now() > until ? reject(new Error(`proxy :${port} did not start`)) : setTimeout(go, 100); }); };
  go();
});

const listFrom = (j) => (Array.isArray(j) ? j : j.actors || j.items || j.workers || Object.values(j).find(Array.isArray) || []);
const STATE = { ACTOR_STATE_SUSPENDED: 'suspended', ACTOR_STATE_RESUMING: 'resuming', ACTOR_STATE_RUNNING: 'running', ACTOR_STATE_SUSPENDING: 'suspending' };

// ------------------------------------------------------------------ real ---
class Real {
  constructor(cfg) {
    this.cfg = cfg; this.mode = cfg.transport;
    this.ctl = new Limiter(cfg.cliConcurrency);
    if (this.mode === 'proxy') this.proxies = new ProxyPool(cfg);
    if (this.mode === 'router') this.router = new Router(cfg);
  }
  ate(args, ms, stdin) { return this.ctl.run(() => sh(this.cfg.kubectl, ['ate', ...this.cfg.ateFlags, ...args], ms, stdin)); }
  async create(id) {
    try { await this.ate(['create', 'actor', id, '-a', this.cfg.atespace, '--template', this.cfg.template]); }
    catch (e) { if (!/already exists|AlreadyExists/i.test(e.message)) throw e; }
  }
  async suspend(id) {
    const a = ['suspend', 'actor', id, '-a', this.cfg.atespace];
    if (this.cfg.suspendMode === 'sync') a.push('--mode', 'sync');
    await this.ate(a);
    if (this.proxies) this.proxies.release(id);
  }
  async remove(id) { if (this.proxies) this.proxies.release(id); await this.ate(['delete', 'actor', id, '-a', this.cfg.atespace]).catch(() => {}); }
  // One EgressPolicy per actor: allow only the Gemini API, inject the key outside the sandbox.
  async allowBrain(id) {
    const p = `rules:\n- https:\n    hostnames: [generativelanguage.googleapis.com]\n    effects:\n      replaceHeaders:\n      - header: x-goog-api-key\n        credentialUri: ${this.cfg.geminiCredentialUri}\n`;
    try { await this.ate(['create', 'egress-policy', id, '-a', this.cfg.atespace, '-f', '-'], 30000, p); } catch (e) { if (!/already exists/i.test(e.message)) throw e; }
  }
  async request(id, method, path, body) {
    if (this.mode === 'proxy') return httpJson(http, { host: '127.0.0.1', port: await this.proxies.portFor(id), method, path }, body);
    return this.router.request(id, method, path, body);
  }
  async listActors() {
    const out = await sh(this.cfg.kubectl, ['ate', ...this.cfg.ateFlags, 'get', 'actors', '-a', this.cfg.atespace, '-o', 'json'], 30000);
    return listFrom(JSON.parse(out)).map((a) => ({ id: a.metadata?.name, state: STATE[a.status?.state] || 'unknown', worker: a.status?.workerAssignment?.workerPod || null })).filter((a) => a.id);
  }
  async listWorkers() {
    const out = await sh(this.cfg.kubectl, ['get', 'pods', '-n', this.cfg.namespace, '-l', `ate.dev/worker-pool=${this.cfg.pool}`, '-o', 'json'], 30000);
    return JSON.parse(out).items.filter((p) => p.status?.phase === 'Running' && !p.metadata.deletionTimestamp).map((p) => ({ name: p.metadata.name, node: p.spec.nodeName }));
  }
  close() { if (this.proxies) this.proxies.closeAll(); }
}

class ProxyPool {
  constructor(cfg) { this.cfg = cfg; this.map = new Map(); this.nextPort = cfg.proxyPortBase; this.free = []; }
  async portFor(id) {
    let p = this.map.get(id);
    if (!p) {
      if (this.map.size >= this.cfg.maxProxies) { let o = null; for (const [k, v] of this.map) if (!o || v.used < o[1].used) o = [k, v]; if (o) this.release(o[0]); }
      const port = this.free.pop() || this.nextPort++;
      const proc = spawn(this.cfg.kubectl, ['ate', ...this.cfg.ateFlags, 'proxy', 'actor', id, `${port}:80`, '-a', this.cfg.atespace], { stdio: 'ignore' });
      p = { port, proc, used: Date.now(), ready: waitForPort(port) };
      proc.on('exit', () => { if (this.map.get(id) === p) this.map.delete(id); this.free.push(port); });
      this.map.set(id, p);
    }
    p.used = Date.now(); await p.ready; return p.port;
  }
  release(id) { const p = this.map.get(id); if (p) { this.map.delete(id); p.proc.kill(); } }
  closeAll() { for (const id of [...this.map.keys()]) this.release(id); }
}

class Router {
  constructor(cfg) {
    this.cfg = cfg; this.url = new URL(cfg.routerUrl); this.lib = this.url.protocol === 'https:' ? https : http;
    this.load(); setInterval(() => this.load(), 5 * 60000).unref(); // pod certs rotate on disk
  }
  load() {
    const read = (f) => (f && fs.existsSync(f) ? fs.readFileSync(f) : undefined);
    const bundle = read(this.cfg.routerCredentialBundle);
    this.agent = this.lib === https
      ? new https.Agent({ keepAlive: true, maxSockets: 512, cert: bundle, key: bundle, ca: read(this.cfg.routerCa), rejectUnauthorized: this.cfg.routerVerify })
      : new http.Agent({ keepAlive: true, maxSockets: 512 });
  }
  request(id, method, path, body) {
    return httpJson(this.lib, { agent: this.agent, host: this.url.hostname, port: this.url.port || (this.lib === https ? 443 : 80), method, path,
      headers: { 'ate-target-actor': `${this.cfg.atespace}/${id}` } }, body);
  }
}

// ------------------------------------------------------------------ mock ---
// Rehearsal only (the screen says SIMULATED): runs the real brain.js in-process,
// with the same snapshot semantics (state is frozen as JSON while suspended),
// a pool of workers with N actor slots each, and request parking.
class Mock {
  constructor(cfg) {
    this.cfg = cfg; this.mode = 'mock';
    this.brain = require(require('node:path').join(cfg.actorDir, 'brain.js'));
    const rs = () => Math.random().toString(36).slice(2, 7), hash = Math.random().toString(36).slice(2, 12);
    this.workers = Array.from({ length: cfg.mockWorkers }, (_, k) => ({ name: `${cfg.pool}-${hash}-${rs()}`, node: `gke-devfest-substrate-node-pool-${k}`, used: 0 }));
    this.actors = new Map(); this.brains = new Set(); this.parked = 0;
  }
  sleep(a, b = a) { return new Promise((r) => setTimeout(r, a + Math.random() * (b - a))); }
  async create(id) { if (!this.actors.has(id)) { await this.sleep(10, 40); this.actors.set(id, { state: 'suspended', worker: null, live: null, snap: JSON.stringify(this.brain.create()), frozenAt: Date.now() }); } }
  async resume(a) {
    a.state = 'resuming';
    const until = Date.now() + this.cfg.parkingBudgetMs; let w, parked = false;
    while (!(w = this.workers.filter((x) => x.used < this.cfg.mockSlots).sort((x, y) => x.used - y.used)[0])) {
      if (!parked) { parked = true; this.parked++; }
      if (Date.now() > until) { this.parked--; a.state = 'suspended'; throw Object.assign(new Error('HTTP 503 parking budget exhausted'), { status: 503 }); }
      await this.sleep(60, 140);
    }
    if (parked) this.parked--;
    w.used++; a.worker = w.name;
    await this.sleep(this.cfg.mockResumeMs[0], this.cfg.mockResumeMs[1]);
    const live = JSON.parse(a.snap); live.lastTick = a.frozenAt; this.brain.tick(live); a.live = live; a.state = 'running';
  }
  async request(id, method, path, body = {}) {
    const a = this.actors.get(id); if (!a) throw Object.assign(new Error('HTTP 404'), { status: 404 });
    while (a.state === 'suspending') await this.sleep(40);
    if (a.state !== 'running') { if (!a.resuming) a.resuming = this.resume(a).finally(() => { a.resuming = null; }); await a.resuming; }
    a.live.lastTick = Date.now();
    await this.sleep(8, 30);
    const out = this.brain.turn(a.live, body);
    if (body.brain && this.brains.has(id) && /swap|Selfie|selfie|Cards/.test(out.view.log.at(-1)?.text || '')) { out.view.log[out.view.log.length - 1].text = '🧠 (simulated Gemini) ' + out.view.log.at(-1).text; out.brain = 'gemini'; }
    return out;
  }
  async suspend(id) {
    const a = this.actors.get(id); if (!a || a.state !== 'running') return;
    a.state = 'suspending'; await this.sleep(this.cfg.mockSuspendMs[0], this.cfg.mockSuspendMs[1]);
    a.snap = JSON.stringify(a.live); a.frozenAt = Date.now(); a.live = null;
    const w = this.workers.find((x) => x.name === a.worker); if (w) w.used--; a.worker = null; a.state = 'suspended';
  }
  async allowBrain(id) { this.brains.add(id); }
  async remove(id) { const a = this.actors.get(id); if (a?.worker) { const w = this.workers.find((x) => x.name === a.worker); if (w) w.used--; } this.actors.delete(id); }
  async listActors() { return [...this.actors].map(([id, a]) => ({ id, state: a.state, worker: a.worker })); }
  async listWorkers() { return this.workers.map(({ name, node }) => ({ name, node })); }
  close() {}
}

function connect(cfg) {
  if (cfg.transport === 'mock') return new Mock(cfg);
  if (cfg.transport === 'proxy' || cfg.transport === 'router') return new Real(cfg);
  throw new Error(`unknown TRANSPORT ${cfg.transport}`);
}
module.exports = { connect, Limiter };

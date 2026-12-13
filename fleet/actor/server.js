// server.js: one "agent" Actor. Same image for all 250 actors; the names
// (counter-14, claude-39, ...) are labels, like on ate.dev.
//
//   GET  /readyz          wakeup probe
//   POST /                counter demo: increments and returns the count (kept in RAM)
//   POST /turn {ms}       one agent turn: think (burn CPU) for ms, then return
//   GET  /state           counter, turns, naps, bootId, last sleep
//   POST /egress          try to call Gemini with a placeholder key (egress beat)
//   GET  /secrets         look for credentials and open network paths from inside the sandbox
//
// State lives only in memory: the ActorTemplate uses SNAPSHOT_FIDELITY_MEMORY.

'use strict';
const http = require('node:http');
const https = require('node:https');
const tls = require('node:tls');
const fs = require('node:fs');
const os = require('node:os');

const PORT = Number(process.env.PORT || 80);
const st = { count: 0, turns: 0, naps: 0, lastSleepMs: 0, lastTick: Date.now(), bootId: Math.random().toString(36).slice(2, 8) };

// While suspended the process is frozen; after a restore the first tick sees
// the wall-clock gap. That is how the actor knows it slept.
setInterval(tick, 200);
function tick() {
  const now = Date.now(), gap = now - st.lastTick;
  st.lastTick = now;
  if (gap > 2000) { st.naps++; st.lastSleepMs = gap; }
}

function burn(ms) { const end = Date.now() + Math.min(ms, 10000); let x = 0; while (Date.now() < end) x += Math.sqrt(x + 1); return x; }

// ---- egress: Gemini through atenet-egress ------------------------------------
// An https EgressPolicy makes the egress gateway intercept TLS so it can swap the
// header; the actor must trust its CA (docs/guides/egress-trust-bundle).
const CA_PATHS = [process.env.EGRESS_CA_FILE, '/etc/ate/egress-ca.pem', '/app/egress-ca.pem'].filter(Boolean);
function ca() { for (const p of CA_PATHS) { try { return [...tls.rootCertificates, fs.readFileSync(p, 'utf8')]; } catch {} } return undefined; }

function gemini(prompt, model = 'gemini-2.5-flash') {
  const body = JSON.stringify({
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { maxOutputTokens: 60 },
  });
  return new Promise((resolve) => {
    const t0 = Date.now();
    const req = https.request({
      host: 'generativelanguage.googleapis.com', method: 'POST',
      path: `/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      headers: { 'content-type': 'application/json', 'x-goog-api-key': 'placeholder', 'content-length': Buffer.byteLength(body) },
      ca: ca(), agent: false, timeout: 8000,
    }, (res) => {
      let buf = ''; res.on('data', (c) => { buf += c; });
      res.on('end', () => {
        let j = {}; try { j = JSON.parse(buf); } catch {}
        const text = j.candidates?.[0]?.content?.parts?.map((p) => p.text).join('').trim();
        resolve({ sentHeader: 'x-goog-api-key: placeholder', status: res.statusCode, ms: Date.now() - t0,
          reply: text || null, error: text ? null : (j.error?.message || buf.slice(0, 160)) });
      });
    });
    req.on('timeout', () => req.destroy(new Error('timed out')));
    req.on('error', (e) => resolve({ sentHeader: 'x-goog-api-key: placeholder', status: null, ms: Date.now() - t0, reply: null, error: `${e.code || ''} ${e.message}`.trim() }));
    req.end(body);
  });
}

function probe(url, timeoutMs = 1500) {
  return new Promise((resolve) => {
    const req = http.get(url, { timeout: timeoutMs, headers: { 'Metadata-Flavor': 'Google' } }, (res) => { res.resume(); resolve(`REACHABLE (HTTP ${res.statusCode})`); });
    req.on('timeout', () => { req.destroy(); resolve('blocked (timed out)'); });
    req.on('error', (e) => resolve(`blocked (${e.code || e.message})`));
  });
}

async function secrets() {
  return {
    hostname: os.hostname(),
    envVarsThatLookLikeSecrets: Object.keys(process.env).filter((k) => /KEY|TOKEN|SECRET|PASSWORD|CREDENTIAL/i.test(k)),
    serviceAccountToken: fs.existsSync('/var/run/secrets/kubernetes.io/serviceaccount/token') ? 'PRESENT' : 'absent',
    gkeMetadataServer: await probe('http://169.254.169.254/computeMetadata/v1/'),
    kubernetesApi: await probe('http://kubernetes.default.svc/'),
    cloudStorage: await probe('http://storage.googleapis.com/'),
  };
}

// ---- HTTP ---------------------------------------------------------------------
const send = (res, code, obj) => { const b = JSON.stringify(obj, null, 2) + '\n'; res.writeHead(code, { 'content-type': 'application/json' }); res.end(b); };
const readBody = (req) => new Promise((r) => { let d = ''; req.on('data', (c) => { d += c; }); req.on('end', () => { try { r(d ? JSON.parse(d) : {}); } catch { r({}); } }); });
const view = () => ({ count: st.count, turns: st.turns, naps: st.naps, lastSleepMs: st.lastSleepMs, bootId: st.bootId });

http.createServer(async (req, res) => {
  tick();
  const url = req.url.split('?')[0];
  if (url === '/readyz') return send(res, 200, { ok: true });
  if (url === '/state') return send(res, 200, view());
  if (url === '/secrets') return send(res, 200, await secrets());
  if (req.method === 'POST' && url === '/turn') {
    const b = await readBody(req);
    burn(Number(b.ms || 800));
    st.turns++;
    return send(res, 200, view());
  }
  if (req.method === 'POST' && url === '/egress') {
    const b = await readBody(req);
    return send(res, 200, await gemini(b.prompt || 'Say hello to DevFest Pune in 10 words.', b.model));
  }
  if (req.method === 'POST' && url === '/') {
    st.count++;
    res.writeHead(200, { 'content-type': 'text/plain' });
    return res.end(`count: ${st.count} | naps: ${st.naps} | boot: ${st.bootId}${st.naps ? ` | last sleep ${Math.round(st.lastSleepMs / 1000)}s` : ''}\n`);
  }
  send(res, 404, { error: 'not found' });
}).listen(PORT, () => console.log(`agent actor on :${PORT}`));

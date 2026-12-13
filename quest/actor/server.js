// server.js: the HTTP face of one attendee's agent, inside its sandbox.
//   GET  /readyz   wakeup probe        POST /turn   one agent turn (brain.js)
//   GET  /state    public view         GET  /secrets   what can I reach from in here?
// With BRAIN on, the agent asks Gemini for its icebreaker lines. It sends the
// literal key "placeholder"; atenet-egress swaps in the real key outside the
// sandbox, if this actor's EgressPolicy allows it.
'use strict';
const http = require('node:http');
const https = require('node:https');
const tls = require('node:tls');
const fs = require('node:fs');
const os = require('node:os');
const brain = require('./brain');

const s = brain.create();
setInterval(() => brain.tick(s), 200);

const CA = ['/etc/ate/egress-ca.pem', '/app/egress-ca.pem'];
const ca = () => { for (const p of CA) { try { return [...tls.rootCertificates, fs.readFileSync(p, 'utf8')]; } catch {} } return undefined; };
function gemini(prompt, model = 'gemini-2.5-flash', ms = 2500) {
  const body = JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: 40 } });
  return new Promise((resolve) => {
    const req = https.request({ host: 'generativelanguage.googleapis.com', method: 'POST', path: `/v1beta/models/${model}:generateContent`,
      headers: { 'content-type': 'application/json', 'x-goog-api-key': 'placeholder', 'content-length': Buffer.byteLength(body) }, ca: ca(), agent: false, timeout: ms }, (res) => {
      let b = ''; res.on('data', (c) => { b += c; });
      res.on('end', () => { try { resolve(JSON.parse(b).candidates?.[0]?.content?.parts?.map((p) => p.text).join('').trim() || null); } catch { resolve(null); } });
    });
    req.on('timeout', () => req.destroy()); req.on('error', () => resolve(null)); req.end(body);
  });
}
const probe = (url) => new Promise((r) => { const q = http.get(url, { timeout: 1200, headers: { 'Metadata-Flavor': 'Google' } }, (x) => { x.resume(); r(`REACHABLE (HTTP ${x.statusCode})`); }); q.on('timeout', () => { q.destroy(); r('blocked (timeout)'); }); q.on('error', (e) => r(`blocked (${e.code})`)); });

const send = (res, code, o) => { const b = JSON.stringify(o); res.writeHead(code, { 'content-type': 'application/json' }); res.end(b); };
const body = (req) => new Promise((r) => { let d = ''; req.on('data', (c) => { d += c; }); req.on('end', () => { try { r(d ? JSON.parse(d) : {}); } catch { r({}); } }); });

http.createServer(async (req, res) => {
  brain.tick(s);
  const u = req.url.split('?')[0];
  if (u === '/readyz') return send(res, 200, { ok: true });
  if (u === '/state') return send(res, 200, brain.publicView(s));
  if (u === '/secrets') return send(res, 200, {
    host: os.hostname(), envSecrets: Object.keys(process.env).filter((k) => /KEY|TOKEN|SECRET/i.test(k)),
    saToken: fs.existsSync('/var/run/secrets/kubernetes.io/serviceaccount/token') ? 'PRESENT' : 'absent',
    metadata: await probe('http://169.254.169.254/computeMetadata/v1/'), kubeApi: await probe('http://kubernetes.default.svc/'),
  });
  if (req.method === 'POST' && u === '/turn') {
    const ctx = await body(req);
    const before = s.cards.length + s.selfies.length;
    const out = brain.turn(s, ctx);
    if (ctx.brain && s.cards.length + s.selfies.length > before) {
      const who = (s.cards.at(-1) || s.selfies.at(-1)).name;
      const line = await gemini(`You are ${s.name}'s friendly AI agent at DevFest Pune. You just met ${who}. Interests: ${s.interests.join(', ')}. Write one fun icebreaker under 16 words.`, ctx.model);
      if (line) { s.log[s.log.length - 1] = { t: Date.now(), text: `🧠 ${line}` }; out.view = brain.publicView(s); out.brain = 'gemini'; }
    }
    return send(res, 200, out);
  }
  send(res, 404, { error: 'not found' });
}).listen(Number(process.env.PORT || 80), () => console.log('quest agent ready'));

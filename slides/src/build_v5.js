// build_deck.js: DevFest Pune "Idle by Design" deck, Morph-ready.
// Objects that should animate between slides share a "!!name" (PowerPoint
// Morph matches on it). Transitions are injected afterwards by add_morph.py.
'use strict';
const pptxgen = require('pptxgenjs');
const path = require('path');

const BG = (n) => path.join(__dirname, 'bg', `${n}.png`);
const OUT = process.argv[2] || 'deck.pptx';

const INK = '1E1E1E', GREY = '5F6368', PAPER = 'F0F0F0', WHITE = 'FFFFFF';
const Y = 'FFE7A5', B = 'C3ECF6', G = 'CCF6C5', P = 'F8D8D8', LAV = 'E8F0FE';
const GBLUE = '4285F4', GGREEN = '34A853', GRED = 'EA4335', GYEL = 'FBBC04';
const HEAD = 'Arial', MONO = 'Courier New';

const pres = new pptxgen();
pres.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5
pres.author = 'Sagar Utekar';
pres.title = 'Idle by Design: Running Millions of AI Agents on GKE with Agent Substrate';
pres.theme = { headFontFace: HEAD, bodyFontFace: HEAD };
const SH = pres.shapes;

// ------------------------------------------------------------- helpers -----
function T(s, text, o) {
  s.addText(text, { isTextBox: true, fontFace: HEAD, color: INK, fontSize: 16, margin: 0, valign: 'top', ...o });
}
function box(s, x, y, w, h, fill, o = {}) {
  const r = o.r ?? 0.16;
  s.addShape(o.shape || SH.ROUNDED_RECTANGLE, {
    x, y, w, h, fill: { color: fill }, line: { color: o.line || INK, width: o.lw ?? 1.25, dashType: o.dash || 'solid' },
    rectRadius: Math.min(r, Math.min(w, h) / 2), objectName: o.name,
  });
}
// card with a bold heading and body text inside
function card(s, x, y, w, h, fill, head, body, o = {}) {
  box(s, x, y, w, h, fill, { name: o.name });
  const runs = [];
  if (head) runs.push({ text: head, options: { bold: true, fontSize: o.hs || 17, breakLine: !!body } });
  if (body) runs.push({ text: body, options: { fontSize: o.bs || 14, color: o.bodyColor || INK } });
  T(s, runs, { x: x + 0.18, y: y + 0.14, w: w - 0.36, h: h - 0.24, paraSpaceAfter: 4, objectName: o.name ? o.name + '-t' : undefined, valign: o.valign || 'top', align: o.align || 'left', fontFace: o.mono ? MONO : HEAD });
}
function title(s, text) {
  T(s, text, { x: 0.6, y: 0.42, w: 12.1, h: 0.8, fontSize: 32, bold: true, objectName: '!!title', valign: 'middle' });
}
function source(s, text) {
  T(s, text, { x: 0.6, y: 7.02, w: 12.1, h: 0.3, fontSize: 10, color: GREY, fontFace: MONO, objectName: 'src' });
}
function dot(s, i, x, y, d, fill) {
  s.addShape(SH.OVAL, { x, y, w: d, h: d, fill: { color: fill }, line: { color: INK, width: 1 }, objectName: `!!a${i}` });
}
function arrow(s, x1, y1, x2, y2, o = {}) {
  s.addShape(SH.LINE, {
    x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1),
    flipH: x2 < x1, flipV: y2 < y1, line: { color: o.color || INK, width: o.w || 1.5, endArrowType: o.noHead ? undefined : 'triangle', dashType: o.dash || 'solid' },
    objectName: o.name,
  });
}
function pill(s, x, y, w, h, fill, text, o = {}) {
  box(s, x, y, w, h, fill, { r: h / 2, name: o.name });
  T(s, text, { x, y, w, h, align: 'center', valign: 'middle', fontSize: o.fs || 14, bold: o.bold ?? true, fontFace: o.mono ? MONO : HEAD, objectName: o.name ? o.name + '-t' : undefined, color: o.color || INK });
}
function num(s, n, x, y, d = 0.5, fill = INK) {
  s.addShape(SH.OVAL, { x, y, w: d, h: d, fill: { color: fill }, line: { color: INK, width: 1 } });
  T(s, String(n), { x, y, w: d, h: d, align: 'center', valign: 'middle', bold: true, color: fill === INK ? WHITE : INK, fontSize: 16 });
}
function code(s, x, y, w, h, text, o = {}) {
  box(s, x, y, w, h, INK, { name: o.name });
  T(s, text, { x: x + 0.25, y: y + 0.2, w: w - 0.5, h: h - 0.4, fontFace: MONO, fontSize: o.fs || 14, color: 'E8EAED', valign: 'top', objectName: o.name ? o.name + '-t' : undefined });
}
function pune(s, x = 1.2) { // the pill under the DevFest logo on the template frames
  T(s, 'Pune', { x, y: 1.33, w: 2.4, h: 0.38, align: 'center', valign: 'middle', fontSize: 12, fontFace: MONO, bold: true });
}
let section = '';
function slide(bg, sec) {
  if (sec && sec !== section) { pres.addSection({ title: sec }); section = sec; }
  const s = pres.addSlide({ sectionTitle: section });
  s.background = bg ? { path: BG(bg) } : { color: PAPER };
  return s;
}

// deterministic pseudo-random for the actor scatter
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const N = 24;
const PATTERN = 'GGBBBBBGBBBBBBGBBBBBBBGB'; // 5 active of 24 ≈ 20%
const stateFill = (c) => (c === 'G' ? GGREEN : c === 'Y' ? GYEL : B);


// ===================================================================== v4 ==
// Idle by Design · DevFest Pune · Agent Substrate on GKE
// Morph: objects that move share a "!!name". postprocess.py adds Morph
// transitions, Yolo's puppet animations, click builds ("bN-" names), timed
// speaker notes ("[N s]" prefixes) and hides backup slides ("[0 s] Hidden").
source = () => {}; // credits live on the closing slide, not on every slide

const A = (f) => path.join(__dirname, 'assets', f);
function notes(s, sec, text) { s.addNotes(`[${sec} s] ${text}`); }

// Yolo, rebuilt from the project's SVG: body + three puppets as separate
// pictures, so the puppets can wiggle and fly off as actors.
const YB = { x0: 86, y0: 573, w: 3938, h: 3008 };
const YP = { body: [261, 573, 3451, 3008], blue: [86, 795, 702, 1071], yellow: [3184, 1143, 754, 1014], pink: [3349, 2124, 675, 820] };
function yolo(s, x, y, w, o = {}) {
  const k = w / YB.w;
  const put = (key, file, name) => {
    const [px, py, pw, ph] = YP[key];
    s.addImage({ path: A(file), x: x + (px - YB.x0) * k, y: y + (py - YB.y0) * k, w: pw * k, h: ph * k, objectName: name, altText: key === 'body' ? 'Yolo, the Agent Substrate mascot' : `Yolo's ${key} puppet` });
  };
  put('body', 'yolo_body.png', '!!yolo');
  if (o.puppets !== false) { put('blue', 'yolo_puppet_blue.png', '!!pup-blue'); put('yellow', 'yolo_puppet_yellow.png', '!!pup-yellow'); put('pink', 'yolo_puppet_pink.png', '!!pup-pink'); }
}
function puppet(s, color, x, y, h) {
  const [, , pw, ph] = YP[color];
  s.addImage({ path: A(`yolo_puppet_${color}.png`), x, y, w: (pw / ph) * h, h, objectName: `!!pup-${color}`, altText: `${color} puppet actor` });
}
function divider(n, head, sub, sec, sec_s, text) {
  const s = slide('section', sec);
  T(s, n, { x: 0.85, y: 0.75, w: 3, h: 1.2, fontSize: 64, fontFace: MONO, objectName: '!!secnum' });
  T(s, head, { x: 4.6, y: 0.8, w: 7.9, h: 2.2, fontSize: 42, bold: true, objectName: '!!title' });
  T(s, sub, { x: 4.6, y: 3.9, w: 5.2, h: 1.6, fontSize: 18, fontFace: MONO, objectName: '!!secsub' });
  notes(s, sec_s, text);
}
const PURPLE = '7B1FA2', LILAC = 'F3E5F5';
const DARK = '0E130F', DLINE = '243028', DMUTE = '9AA89F', DIDLE = '1F2A22', DSNAP = '2A372E';
const AC = { green: '61D76B', blue: '64B9DE', yellow: 'F3F17B', red: 'E77CB2' };

// ======================================================================= intro
{
  const s = slide('title', 'Intro');
  pune(s);
  T(s, 'Idle by Design', { x: 1.0, y: 2.45, w: 7.0, h: 1.1, fontSize: 54, bold: true, objectName: '!!title' });
  T(s, 'Running millions of AI agents on GKE with Agent Substrate', { x: 1.0, y: 3.6, w: 6.6, h: 0.9, fontSize: 22 });
  T(s, 'Sagar Utekar  ·  CrowdStrike', { x: 1.0, y: 5.25, w: 6, h: 0.4, fontSize: 16, fontFace: MONO });
  yolo(s, 8.1, 2.0, 4.0);
  notes(s, 30, 'Namaskar Pune! I am Sagar, SRE at CrowdStrike. Tonight is about agents that spend most of their life doing nothing, and the open-source runtime Google and Solo.io built so you stop paying for that. And this is Yolo. Watch the puppets.');
}
{
  const s = slide(null, 'Intro');
  title(s, 'Meet Yolo, the Agent Substrate mascot');
  yolo(s, 0.7, 1.75, 5.6);
  T(s, 'Its three robot puppets are named like actors:', { x: 7.0, y: 1.7, w: 5.7, h: 0.45, fontSize: 17, bold: true });
  [['b5d48c9b-f990-e499-ecd4-a691f086e4d4', B], ['dd91bdd4-b583-a580-f69c-e4d4e19cad87', Y], ['c29ca580-d69b-b198-f1b3-aba3e79baa93', P]].forEach(([id, f], k) => {
    box(s, 7.0, 2.25 + k * 0.72, 5.7, 0.6, f, { r: 0.12 });
    T(s, id, { x: 7.15, y: 2.25 + k * 0.72, w: 5.4, h: 0.6, fontSize: 13, fontFace: MONO, valign: 'middle' });
  });
  card(s, 7.0, 4.55, 5.7, 2.25, WHITE, 'Keep this picture in mind', 'Puppets are agents (actors). Arms are warm workers. One octopus runs many puppets, but only a few are on an arm at any moment; the rest nap in a drawer until someone needs them.', { hs: 18, bs: 15 });
  notes(s, 25, 'Yolo was designed by Nan Hockin and donated to the project. The puppets literally have UUIDs for names. Hold this picture: puppets are agents, arms are warm worker Pods, and most puppets sleep in a drawer, which is snapshot storage.');
}

// ======================================================================= 01 · the Pod problem
divider('01', 'Why one Pod per agent stops working', 'Agents are not microservices', 'The Pod problem', 10, 'Part one: why the obvious design breaks.');
{
  const s = slide(null, 'The Pod problem');
  title(s, 'What is your agent doing right now?');
  T(s, 'Mostly nothing. It is waiting.', { x: 0.6, y: 1.35, w: 12, h: 0.6, fontSize: 24, color: GREY });
  const x0 = 0.75, step = 0.5, d = 0.4, yy = 3.25;
  for (let i = 0; i < N; i++) dot(s, i, x0 + i * step, yy, d, stateFill(PATTERN[i]));
  [[0, 2, 'think'], [2, 7, 'waiting on the model'], [7, 8, 'tool'], [8, 14, 'waiting on a human'], [14, 15, 'think'], [15, 22, 'waiting on the model'], [22, 23, 'tool']].forEach(([a, b, t]) => {
    const busy = t === 'think' || t === 'tool';
    T(s, t, { x: x0 + a * step - 0.05, y: busy ? 2.75 : 2.6, w: Math.max(0.9, (b - a) * step), h: 0.35, fontSize: 12, fontFace: MONO, bold: busy, color: busy ? '137333' : GREY });
  });
  T(s, 'one agent session, time →', { x: x0, y: 3.8, w: 6, h: 0.35, fontSize: 12, fontFace: MONO, color: GREY });
  box(s, 0.75, 4.55, 5.6, 1.9, G);
  T(s, [{ text: '5 to 20%', options: { fontSize: 50, bold: true, breakLine: true } }, { text: 'thinking or calling tools: what you want to pay for', options: { fontSize: 15 } }], { x: 1.0, y: 4.65, w: 5.2, h: 1.7 });
  box(s, 6.75, 4.55, 5.85, 1.9, B);
  T(s, [{ text: '80 to 95%', options: { fontSize: 50, bold: true, breakLine: true } }, { text: 'waiting on inference, tools or the next prompt, inside a sandbox that still holds RAM', options: { fontSize: 15 } }], { x: 7.0, y: 4.65, w: 5.4, h: 1.7 });
  notes(s, 35, 'One agent session: a burst of thinking, then it waits for the model, a tool call, then it waits for you. Green is work, blue is waiting. Google says 90 to 95% of an interactive session is waiting. Measure your own.');
}
function assumptions(stage) {
  const s = slide(null, 'The Pod problem');
  title(s, 'Agents break the assumptions behind microservices');
  const rows = ['Who decides what runs', 'State', 'Waiting'];
  const ans = stage === 0
    ? ['You: code reviewed, tested, shipped through CI', 'None in the Pod: one database holds it', 'Never: replicas run hot, or you scale down']
    : ['The model: sed, curl, Python nobody reviewed', 'Everywhere: repo, edited files, tool sessions', 'Most of the time: model, tool or human'];
  rows.forEach((r, k) => {
    box(s, 0.6, 1.65 + k * 1.3, 3.3, 0.65, WHITE, { name: `!!row${k}` });
    T(s, r, { x: 0.8, y: 1.65 + k * 1.3, w: 3.0, h: 0.65, valign: 'middle', bold: true, fontSize: 17, objectName: `!!row${k}-t` });
    T(s, ans[k], { x: 0.65, y: 2.33 + k * 1.3, w: 3.4, h: 0.55, fontSize: 11, color: stage ? GRED : GREY, fontFace: MONO, objectName: `!!ans${k}` });
  });
  T(s, stage === 0 ? 'Service: orders' : 'one GitHub issue → three agent sessions', { x: 4.3, y: 1.55, w: 8.2, h: 0.4, fontFace: MONO, fontSize: 14, color: stage ? GRED : GBLUE, objectName: '!!svc' });
  const labels = stage === 0
    ? [['Pod', 'orders:1.4', 'sa/orders'], ['Pod', 'orders:1.4', 'sa/orders'], ['Pod', 'orders:1.4', 'sa/orders']]
    : [['sandbox', 'session/a', 'repo/ fix.py edited'], ['sandbox', 'session/b', 'repo/ + requests'], ['sandbox', 'session/c', 'notes.md · idle']];
  labels.forEach(([h1, h2, h3], k) => {
    const x = 4.3 + k * 2.85;
    box(s, x, 2.1, 2.55, 2.55, stage ? [G, Y, B][k] : WHITE, { name: `!!p${k}` });
    T(s, [{ text: h1, options: { bold: true, fontSize: 18, breakLine: true } }, { text: h2, options: { fontSize: 13, fontFace: MONO, breakLine: true, color: GBLUE } }, { text: h3, options: { fontSize: 12, fontFace: MONO, color: GREY } }], { x: x + 0.2, y: 2.25, w: 2.15, h: 1.3, align: 'center', objectName: `!!p${k}-t` });
    for (let j = 0; j < 3; j++) dot(s, k * 3 + j, x + 0.55 + j * 0.55, 3.75, 0.36, stage ? stateFill(k === 2 ? 'B' : j === k ? 'G' : 'B') : stateFill(j === 0 ? 'G' : 'B'));
  });
  if (stage === 0) {
    box(s, 5.6, 5.0, 5.6, 0.7, WHITE, { name: '!!db' });
    T(s, '🛢  one database holds the state', { x: 5.6, y: 5.0, w: 5.6, h: 0.7, align: 'center', valign: 'middle', fontSize: 15, objectName: '!!db-t' });
  } else {
    box(s, 4.3, 5.0, 8.25, 0.7, P, { name: '!!db' });
    T(s, 'Same identity? Same policy? Can one wait without paying?', { x: 4.3, y: 5.0, w: 8.25, h: 0.7, align: 'center', valign: 'middle', fontSize: 15, bold: true, objectName: '!!db-t' });
  }
  notes(s, stage ? 30 : 20, stage === 0
    ? 'Christian Posta framed it best at KubeCon. Microservices: we decide what runs, state lives in one database, replicas run hot and are interchangeable.'
    : 'Agents flip all three. The model decides what runs. Every session builds up its own state. And they wait, a lot. These are not replicas any more.');
}
assumptions(0); assumptions(1);
{
  const s = slide(null, 'The Pod problem');
  title(s, 'One Pod per agent pays for every second of waiting');
  const cols = 6, pw = 1.0, ph = 1.05, gx = 0.15, gy = 0.18, x0 = 0.7, y0 = 1.6;
  for (let i = 0; i < N; i++) {
    const c = i % cols, r = Math.floor(i / cols), x = x0 + c * (pw + gx), y = y0 + r * (ph + gy);
    box(s, x, y, pw, ph, WHITE, { name: `!!pp${i}`, r: 0.12 });
    T(s, 'pod', { x: x + 0.08, y: y + 0.06, w: 0.6, h: 0.22, fontSize: 10, fontFace: MONO, color: GREY });
    dot(s, i, x + pw / 2 - 0.17, y + 0.45, 0.34, stateFill(PATTERN[i]));
  }
  [[P, 'Untrusted code', 'Model-written code needs kernel isolation: gVisor or a microVM.'],
    [Y, 'Singleton state', 'One instance with its own files, memory and a stable name.'],
    [B, 'Mostly idle', 'A waiting Pod still holds its CPU and memory requests.'],
    [G, 'Latency-sensitive', 'Schedule + pull + attach takes longer than a user will wait.']].forEach(([f, h, b], k) =>
    card(s, 8.0 + (k % 2) * 2.4, 1.6 + Math.floor(k / 2) * 1.95, 2.25, 1.8, f, h, b, { hs: 15, bs: 12 }));
  T(s, 'Multiply by every employee or every pull request. Kubernetes cannot hibernate a Pod, and millions of idle Pods exhaust Pod limits and control-plane memory first.', { x: 8.0, y: 5.6, w: 4.7, h: 1.2, fontSize: 13, bold: true });
  notes(s, 35, 'The obvious design is one Pod per agent. Abdel Sghiouar lists four properties a Pod was never designed for: untrusted code, singleton state, mostly idle, latency-sensitive startup. Now multiply by every employee. Kubernetes cannot hibernate a Pod.');
}
function separate(stage) {
  const s = slide(null, 'The Pod problem');
  title(s, 'Separate the session from the Pod that runs it');
  const parts = ['state', 'identity', 'policy', 'compute'];
  if (stage === 0) {
    T(s, 'Today', { x: 0.6, y: 1.55, w: 4, h: 0.4, bold: true, fontSize: 18, objectName: '!!lbl' });
    box(s, 0.6, 2.1, 7.2, 2.0, WHITE, { name: '!!podbox' });
    T(s, 'Pod', { x: 0.85, y: 2.2, w: 5, h: 0.5, fontSize: 22, bold: true, objectName: '!!podl' });
    T(s, 'the Pod is the sandbox', { x: 4.3, y: 2.25, w: 3.3, h: 0.4, fontSize: 13, fontFace: MONO, color: GREY, align: 'right' });
    parts.forEach((t, k) => pill(s, 0.85 + k * 1.7, 3.15, 1.5, 0.6, k === 3 ? G : B, t, { name: `!!part${k}`, mono: true, fs: 14 }));
    T(s, 'Compute is welded to the session: an idle session still holds a Pod, a PVC and API objects.', { x: 0.6, y: 4.45, w: 7.2, h: 0.8, fontSize: 16 });
    card(s, 8.3, 2.1, 4.4, 3.15, P, 'One session = one Pod', '× millions of sessions\n+ millions of short-lived tool tasks\n= hundreds of millions of objects in the API server and etcd.', { bs: 15 });
  } else {
    T(s, 'What we want', { x: 0.6, y: 1.55, w: 4, h: 0.4, bold: true, fontSize: 18, color: PURPLE, objectName: '!!lbl' });
    box(s, 0.6, 2.1, 5.8, 2.0, LILAC, { name: '!!podbox' });
    T(s, 'Session (an Actor)', { x: 0.85, y: 2.2, w: 5, h: 0.5, fontSize: 22, bold: true, objectName: '!!podl' });
    parts.slice(0, 3).forEach((t, k) => pill(s, 0.85 + k * 1.8, 3.15, 1.6, 0.6, B, t, { name: `!!part${k}`, mono: true, fs: 14 }));
    box(s, 7.2, 2.1, 5.5, 2.0, WHITE, { name: '!!pod2' });
    T(s, 'Pod (a Worker)', { x: 7.45, y: 2.2, w: 5, h: 0.5, fontSize: 22, bold: true });
    pill(s, 7.45, 3.15, 2.2, 0.6, G, 'compute', { name: '!!part3', mono: true, fs: 14 });
    T(s, 'only while it runs', { x: 9.85, y: 3.2, w: 2.7, h: 0.5, fontSize: 13, fontFace: MONO, color: GREY, valign: 'middle' });
    arrow(s, 6.4, 3.1, 7.2, 3.1, { color: PURPLE, w: 2 });
    ['Idle without compute', 'Wake without a new Pod', 'A clean sandbox each time', 'Identity follows the session'].forEach((t, k) =>
      pill(s, 0.6 + (k % 2) * 6.1, 4.55 + Math.floor(k / 2) * 0.85, 5.95, 0.65, WHITE, `✓  ${t}`, { fs: 16 }));
  }
  notes(s, stage ? 30 : 15, stage === 0
    ? 'Today the Pod IS the sandbox: state, identity, policy and compute are welded together.'
    : 'What we want: the session owns state, identity and policy, and borrows compute only while it runs. Substrate calls that session an Actor.');
}
separate(0); separate(1);

// ======================================================================= 02 · birth
divider('02', 'How Agent Substrate was born', 'From the Pod (2014) to a CNCF project (2026)', 'Birth', 10, 'Part two, the backstory, mostly from Google\'s own CNCF donation post.');
function birth(stage) {
  const s = slide(null, 'Birth');
  title(s, ['2014: the Pod becomes the unit of compute', '2025: agents hit two bottlenecks', '2026: two teams, one design', 'Nov 2026: v1.0, and a home at the CNCF'][stage]);
  const ms = [['2014', 'Kubernetes'], ['2025', 'Agents at scale'], ['Spring 2026', 'Google + Solo.io'], ['Nov 2026', 'v1.0 · CNCF Sandbox']];
  s.addShape(SH.LINE, { x: 1.0, y: 2.05, w: 11.3, h: 0, line: { color: INK, width: 2 } });
  ms.forEach(([y, l], k) => {
    const x = 1.0 + k * 3.75;
    s.addShape(SH.OVAL, { x: x - 0.18, y: 1.87, w: 0.36, h: 0.36, fill: { color: k <= stage ? GGREEN : WHITE }, line: { color: INK, width: 1.5 }, objectName: `!!ms${k}` });
    T(s, [{ text: y, options: { bold: true, fontSize: 16, breakLine: true } }, { text: l, options: { fontSize: 13, color: GREY } }], { x: x - 1.2, y: 2.35, w: 2.4, h: 0.7, align: 'center' });
  });
  s.addShape(SH.OVAL, { x: 1.0 + stage * 3.75 - 0.32, y: 1.73, w: 0.64, h: 0.64, fill: { color: WHITE, transparency: 100 }, line: { color: GRED, width: 3 }, objectName: '!!ring' });
  const yy = 3.35;
  if (stage === 0) {
    card(s, 0.6, yy, 5.9, 3.4, WHITE, 'The design assumption', 'A program boots, binds to a port, serves traffic, and runs until you stop it. Kubernetes was built to manage stable application topologies, and it does that superbly.', { name: '!!detail', hs: 20, bs: 16 });
    for (let k = 0; k < 4; k++) { box(s, 7.0 + k * 1.45, yy + 0.7, 1.25, 1.25, WHITE, { r: 0.12 }); T(s, 'Pod', { x: 7.0 + k * 1.45, y: yy + 0.75, w: 1.25, h: 0.3, align: 'center', fontSize: 11, fontFace: MONO }); dot(s, k, 7.42 + k * 1.45, yy + 1.2, 0.42, GGREEN); }
    T(s, 'every Pod running hot, all day', { x: 7.0, y: yy + 2.15, w: 5.6, h: 0.4, fontSize: 13, fontFace: MONO, color: GREY });
  } else if (stage === 1) {
    card(s, 0.6, yy, 3.8, 1.6, B, 'Idle waste', '90 to 95% of a session is waiting, while it holds runtimes, git repos and edits.', { name: '!!detail', bs: 13 });
    card(s, 0.6, yy + 1.8, 3.8, 1.6, P, 'Control plane overload', 'RL and eval loops start thousands of sandboxes at once: etcd, kube-apiserver and subnet IPs give out.', { bs: 13 });
    T(s, 'Google: token serving capacity doubles every 6 months; agents may soon dominate CPU cycles.', { x: 4.7, y: 6.85, w: 8, h: 0.35, fontSize: 11, color: GREY });
    card(s, 4.7, yy, 3.9, 3.4, WHITE, 'Option 1: a Pod all day', 'Fast, because it is warm. But you pay for idle compute around the clock; at ten thousand users that is unsustainable.', { bs: 14 });
    card(s, 8.85, yy, 3.85, 3.4, WHITE, 'Option 2: scale to zero', 'Cheap while idle, but a cold resume re-clones repos, reinstalls packages and rebuilds memory: past 20 seconds.', { bs: 14 });
  } else if (stage === 2) {
    card(s, 0.6, yy, 6.0, 3.4, G, 'Three goals, one project', 'Security: an identity, no credentials, no open network, no way out. Density: billions of agents, most suspended at no cost. Speed: wake in a few hundred ms. Google and Solo.io (kagent) reached the same design and built it together; Anthropic joined with a bridge for Claude Managed Agents.', { name: '!!detail', hs: 19, bs: 15 });
    card(s, 6.9, yy, 2.75, 3.4, WHITE, 'Google', 'GKE and gVisor teams: the runtime, snapshots, the GKE installer.', { bs: 14 });
    card(s, 9.95, yy, 2.75, 3.4, WHITE, 'Solo.io', 'kagent and agentgateway: the router and egress data plane.', { bs: 14 });
  } else {
    card(s, 0.6, yy, 5.4, 3.4, Y, 'v1.0 · November 5, 2026', 'Stable API and CLI. Donated to the CNCF with gVisor at KubeCon NA. The keynote demo: thousands of attendees\' agents on one 24-node GKE cluster, about 65 per node, load-tested to 15,000.', { name: '!!detail', hs: 19, bs: 15 });
    [['L3', 'OpenRL', 'training and eval loops', LAV], ['L2', 'Agent Substrate', 'stateful actors on warm worker pools', LILAC], ['L1', 'gVisor', 'user-space kernel isolation + checkpointing', G]].forEach(([l, h, b, f], k) => {
      box(s, 6.3, yy + k * 1.15, 6.4, 1.0, f, { r: 0.12 });
      T(s, [{ text: `${l}  ${h}  `, options: { bold: true, fontSize: 17 } }, { text: b, options: { fontSize: 13, color: GREY } }], { x: 6.5, y: yy + k * 1.15, w: 6.1, h: 1.0, valign: 'middle' });
    });
  }
  notes(s, [20, 30, 20, 25][stage], [
    'Twelve years ago the Pod became the default unit of compute: boot, bind, serve, run until stopped.',
    'Agents broke that in two ways. Idle waste: they wait most of the time but hold state you cannot throw away. And control plane overload: RL and eval loops spin up thousands of sandboxes at once. Platform teams had two bad options: a Pod all day, or scale to zero with 20-second cold starts.',
    'Google and Solo.io, the kagent people, reached the same design independently, compared notes, and built one project together from spring 2026. Christian Posta tells this story in his KubeCon talk.',
    'Version 1.0 shipped on November 5th, and that week at KubeCon Google donated Substrate and gVisor to the CNCF. Think of it as a stack: gVisor isolates, Substrate runs the actors, OpenRL drives training loops.',
  ][stage]);
}
[0, 1, 2, 3].forEach(birth);

// ======================================================================= 03 · behind the scenes
divider('03', 'Behind the scenes', 'Actors, workers, snapshots, and a control plane that is not etcd', 'Behind the scenes', 10, 'Part three: how it works. Lots of moving pictures.');
{
  const s = slide(null, 'Behind the scenes');
  title(s, 'Agent Substrate is the layer on top');
  yolo(s, 10.55, 0.25, 2.15);
  [['What it is', 'A runtime and control plane on your cluster'], ['What it is for', 'Agent sessions, tool calls, MCP servers'], ['What it is not', 'An agent framework or SDK']].forEach(([h1, b1], k) => card(s, 0.6 + k * 3.35, 1.55, 3.15, 1.35, [G, B, P][k], h1, b1, { bs: 15 }));
  box(s, 0.6, 3.2, 12.1, 0.95, LILAC, { name: '!!stk2' });
  T(s, [{ text: 'Agent Substrate  ', options: { bold: true, fontSize: 18, color: PURPLE } }, { text: 'Actors · ActorTemplates · snapshots · identity · egress' }], { x: 0.85, y: 3.2, w: 8.3, h: 0.95, valign: 'middle', fontSize: 14 });
  for (let i = 0; i < 12; i++) dot(s, i, 9.3 + (i % 6) * 0.55, 3.3 + Math.floor(i / 6) * 0.4, 0.28, stateFill(i % 5 === 1 ? 'G' : 'B'));
  box(s, 0.6, 4.3, 12.1, 0.95, 'E3F4F9', { name: '!!stk1' });
  T(s, [{ text: 'Kubernetes  ', options: { bold: true, fontSize: 18, color: GBLUE } }, { text: 'WorkerPool CRD → Deployment of worker Pods · nodes · networking · autoscaling' }], { x: 0.85, y: 4.3, w: 8.5, h: 0.95, valign: 'middle', fontSize: 14 });
  for (let k = 0; k < 4; k++) pill(s, 9.4 + k * 0.82, 4.55, 0.72, 0.45, WHITE, 'Pod', { fs: 11, mono: true });
  T(s, [{ text: 'Bring any agent: ', options: { bold: true } }, { text: 'it is an OCI container. ADK · LangChain · Claude Code · Codex · Antigravity · MCP servers.' }], { x: 0.6, y: 5.5, w: 12.1, h: 0.45, fontSize: 15 });
  T(s, [{ text: 'Why it scales: ', options: { bold: true } }, { text: 'actors are rows in Substrate\'s PostgreSQL, not Kubernetes objects, so a resume never touches the scheduler, the kubelet or etcd.' }], { x: 0.6, y: 6.0, w: 12.1, h: 0.75, fontSize: 15 });
  notes(s, 30, 'Substrate is a runtime and control plane on your cluster, not an agent framework: any OCI container works. The key design choice: actors are rows in Substrate\'s own database, not Kubernetes objects. Now watch Yolo\'s puppets on the next slide.');
}
function coreIdea(stage) {
  const s = slide(null, 'Behind the scenes');
  title(s, 'Many actors, few warm workers');
  const caps = [
    ['Actors are many, and mostly asleep', 'An actor is one agent session: its memory, files and identity. Suspended actors live in object storage and use no CPU.'],
    ['A request wakes one up', 'The router sees a request for an actor, claims a warm worker that has room, and restores the snapshot into a fresh sandbox there. No new Pod.'],
    ['Idle again? Checkpoint it', 'Memory and disk go to the snapshot; the worker is free. Within 30 min it resumes from the node-local copy; later, from Cloud Storage onto any worker.'],
  ][stage];
  card(s, 0.6, 1.6, 4.2, 3.0, [B, G, Y][stage], caps[0], caps[1], { name: '!!cap', hs: 20, bs: 15 });
  T(s, ['1  suspended', '2  resume on request', '3  suspend when idle'].map((t, k) => ({ text: t, options: { bold: k === stage, color: k === stage ? INK : GREY, breakLine: k < 2 } })), { x: 0.6, y: 4.95, w: 4.2, h: 1.2, fontSize: 16, fontFace: MONO, objectName: '!!steps', paraSpaceAfter: 6 });
  // workers
  const wx = 5.3, ww = 2.3, wg = 0.3, wy = 1.55, wh = 2.0;
  for (let k = 0; k < 3; k++) {
    box(s, wx + k * (ww + wg), wy, ww, wh, WHITE, { name: `!!w${k}` });
    T(s, 'worker pod', { x: wx + k * (ww + wg) + 0.15, y: wy + 0.1, w: 1.6, h: 0.3, fontSize: 11, fontFace: MONO, color: GREY, objectName: `!!wl${k}` });
    box(s, wx + k * (ww + wg) + 0.55, wy + 0.55, 1.2, 1.2, PAPER, { name: `!!sb${k}`, dash: 'dash', r: 0.12, lw: 1 });
  }
  T(s, 'WorkerPool: pre-started, warm', { x: wx, y: wy + wh + 0.08, w: 7.5, h: 0.3, fontSize: 12, fontFace: MONO, color: GREY });
  // tray
  const tx = 5.3, ty = 4.2, tw = 7.5, th = 2.5;
  box(s, tx, ty, tw, th, LAV, { name: '!!tray' });
  T(s, 'Snapshot storage (Cloud Storage)', { x: tx + 0.2, y: ty + 0.12, w: 5, h: 0.35, fontSize: 14, bold: true, objectName: '!!trayl' });
  const inWorker = stage === 0 ? {} : stage === 1 ? { 3: 0, 10: 1, 17: 2 } : { 5: 0, 20: 1, 17: 2 };
  let slot = 0;
  for (let i = 0; i < N; i++) {
    const pup = { 3: 'blue', 10: 'yellow', 17: 'pink' }[i];
    if (i in inWorker) {
      const k = inWorker[i];
      if (pup) puppet(s, pup, wx + k * (ww + wg) + ww / 2 - 0.32, wy + 0.6, 1.0);
      else dot(s, i, wx + k * (ww + wg) + ww / 2 - 0.3, wy + 0.85, 0.6, GGREEN);
    } else {
      const c = slot % 11, r = Math.floor(slot / 11); slot++;
      if (pup) puppet(s, pup, tx + 0.39 + c * 0.64, ty + 0.55 + r * 0.6, 0.55);
      else dot(s, i, tx + 0.35 + c * 0.64, ty + 0.65 + r * 0.6, 0.4, B);
    }
  }
  if (stage === 1) pill(s, 9.9, 3.6, 2.8, 0.42, Y, 'request → blue puppet', { name: '!!req', mono: true, fs: 12 });
  notes(s, [20, 20, 25][stage], [
    'The core idea, with Yolo\'s puppets as three of the actors. Actors are agent sessions; workers are warm, pre-started sandboxes in a WorkerPool. Most actors, puppets included, sleep in snapshot storage.',
    'A request arrives for the blue puppet. Substrate claims a worker with room and restores the snapshot into it. Kubernetes is not asked for a Pod: the worker already exists.',
    'Idle again? Checkpoint it, free the worker. The pink puppet keeps working. For 30 minutes the snapshot stays on the node, so the blue puppet comes back fast; after that it can restore from Cloud Storage onto any worker.',
  ][stage]);
}

coreIdea(0); coreIdea(1); coreIdea(2);

function seeItRun(stage) {
  const s = slide(null, 'Behind the scenes');
  title(s, stage < 2 ? 'See it run: ~250 actors on 8 warm Pods' : 'See it run: the project\'s numbers');
  box(s, 0.6, 1.45, 12.1, 5.4, DARK, { line: DLINE, r: 0.2 });
  const run = [[14, 39, 72, 108, 143, 176, 204, 231], [21, 58, 72, 99, 150, 187, 211, 246], [5, 33, 80, 117, 143, 160, 222, 239]][stage];
  const wstate = [['R', 'R', 'W', 'R', 'S', 'R', 'R', 'R'], ['R', 'W', 'R', 'R', 'R', 'S', 'R', 'W'], ['R', 'R', 'R', 'W', 'R', 'R', 'S', 'R']][stage];
  const names = ['counter', 'claude', 'sandbox', 'adk', 'mcp', 'hermes', 'codex', 'agent'];
  const nm = (i) => `${names[Math.floor(i * 8 / 250)]}-${i}`;
  const colorOf = (i) => ['green', 'blue', 'yellow', 'red'][i % 4];
  const cnt = (x) => wstate.filter((y) => y === x).length;
  T(s, [{ text: 'ACTORS   ', options: { bold: true, color: DMUTE, fontSize: 12 } }, { text: '250', options: { color: 'E4EBE6' } }, { text: ' registered · ', options: { color: DMUTE } }, { text: `${cnt('R')} running`, options: { color: AC.green } }, { text: ' · ', options: { color: DMUTE } }, { text: `${cnt('W')} resuming`, options: { color: AC.blue } }, { text: ' · ', options: { color: DMUTE } }, { text: `${cnt('S')} suspending`, options: { color: AC.yellow } }],
    { x: 0.9, y: 1.6, w: 11.5, h: 0.35, fontSize: 13, fontFace: MONO, objectName: '!!sir-meta' });
  const cell = 11.5 / 50, q = 0.17;
  for (let i = 0; i < 250; i++) {
    const c = i % 50, r = Math.floor(i / 50), wi = run.indexOf(i), st = wi >= 0 ? wstate[wi] : null, col = AC[colorOf(i)];
    s.addShape(SH.ROUNDED_RECTANGLE, { x: 0.9 + c * cell, y: 2.05 + r * cell, w: q, h: q, rectRadius: 0.03, objectName: `!!q${i}`,
      fill: { color: st === 'R' ? col : st ? DARK : (i * 7) % 11 === 0 ? DSNAP : DIDLE }, line: st && st !== 'R' ? { color: col, width: 1.25, dashType: st === 'S' ? 'dash' : 'solid' } : { type: 'none' } });
  }
  const on = wstate.includes('W') ? AC.blue : DLINE;
  s.addShape(SH.LINE, { x: 0.9, y: 3.47, w: 3.9, h: 0, line: { color: on, width: 1 } });
  s.addShape(SH.LINE, { x: 8.5, y: 3.47, w: 3.9, h: 0, line: { color: on, width: 1 } });
  box(s, 4.85, 3.27, 3.6, 0.4, '111612', { line: AC.blue, r: 0.2, name: '!!sir-router' });
  T(s, `⇄ atenet-router → ${nm(run[wstate.indexOf('W')])}`, { x: 4.85, y: 3.27, w: 3.6, h: 0.4, align: 'center', valign: 'middle', fontSize: 11, fontFace: MONO, color: 'C8D3CB', objectName: '!!sir-router-t' });
  T(s, [{ text: 'READY WORKER PODS   ', options: { bold: true, color: DMUTE, fontSize: 12 } }, { text: '8', options: { color: 'E4EBE6' } }, { text: ' warm pods · each hosts 1 active actor', options: { color: DMUTE } }], { x: 0.9, y: 3.85, w: 11.5, h: 0.35, fontSize: 13, fontFace: MONO });
  const cw = (11.5 - 3 * 0.15) / 4;
  run.forEach((ai, k) => {
    const x = 0.9 + (k % 4) * (cw + 0.15), y = 4.3 + Math.floor(k / 4) * 0.9, stt = wstate[k], col = AC[colorOf(ai)];
    box(s, x, y, cw, 0.75, stt === 'W' ? '13202A' : '111612', { line: stt === 'R' ? '2F4A35' : col, lw: 1, r: 0.1, dash: stt === 'S' ? 'dash' : 'solid', name: `!!wk${k}` });
    T(s, [{ text: `worker-${k + 1}\n`, options: { fontSize: 9, color: '6E7D73' } }, { text: `actor/${nm(ai)}\n`, options: { fontSize: 12, color: col, bold: true } }, { text: stt === 'R' ? 'running in sandbox' : stt === 'W' ? `↻ resuming · ${[284, 311, 297][stage]}ms` : '⏸ suspending state', options: { fontSize: 9, color: stt === 'R' ? '8C9C92' : col } }],
      { x: x + 0.12, y: y + 0.03, w: cw - 0.2, h: 0.7, fontFace: MONO, objectName: `!!wk${k}-t`, valign: 'middle' });
  });
  if (stage < 2) {
    T(s, 'bright = running · outlined = resuming · dashed = suspending · dark = suspended (0 Pods)', { x: 0.9, y: 6.25, w: 11.5, h: 0.4, fontSize: 11, fontFace: MONO, color: DMUTE });
  } else {
    [['< 500 ms', 'to resume on any ready worker'], ['500+ / s', 'activations per second'], ['10×', 'density vs containers'], ['2 modes', 'microVM and gVisor']].forEach(([v, l], k) =>
      T(s, [{ text: v + '\n', options: { fontSize: 22, bold: true, color: AC.green } }, { text: l, options: { fontSize: 10, color: DMUTE } }], { x: 0.9 + k * 2.9, y: 6.08, w: 2.8, h: 0.7, fontFace: MONO }));
  }
  notes(s, [25, 15, 25][stage], [
    'This is the picture on ate.dev, rebuilt here. 250 registered actors, 8 warm worker Pods, each hosting one active actor. Dark squares are suspended and use zero Pods.',
    'A moment later: different actors are awake, others are resuming. Same 8 Pods.',
    'And the numbers the project publishes: under 500 ms to resume on any ready worker, 500-plus activations per second, 10x the density of containers, microVM or gVisor. You will see this live on GKE in a few minutes.',
  ][stage]);
}
[0, 1, 2].forEach(seeItRun);

function arch(stage) {
  const s = slide(null, 'Behind the scenes');
  title(s, stage === 0 ? 'Architecture: two control planes' : 'Follow one request');
  const ry = 1.5, rh = 0.8;
  const top = [
    ['client', 0.6, 1.4, WHITE, 'Client', 'your app'],
    ['router', 2.4, 2.3, B, 'atenet-router', 'agentgateway'],
    ['api', 5.1, 2.3, G, 'ate-api-server', 'Substrate control plane'],
    ['pg', 7.8, 1.75, WHITE, 'PostgreSQL', 'state store'],
    ['ctl', 10.0, 2.7, WHITE, 'atecontroller', 'reconciles WorkerPool CRD'],
  ];
  top.forEach(([id, x, w, f, h, sub]) => {
    box(s, x, ry, w, rh, f, { name: `!!c-${id}` });
    T(s, [{ text: h, options: { bold: true, fontSize: 14, breakLine: true } }, { text: sub, options: { fontSize: 11, fontFace: MONO, color: GREY } }], { x: x + 0.1, y: ry + 0.08, w: w - 0.2, h: rh - 0.1, align: 'center', objectName: `!!c-${id}-t` });
  });
  arrow(s, 2.0, ry + 0.4, 2.4, ry + 0.4, { name: '!!l1' });
  arrow(s, 4.7, ry + 0.4, 5.1, ry + 0.4, { name: '!!l2' });
  arrow(s, 7.4, ry + 0.4, 7.8, ry + 0.4, { name: '!!l3', noHead: true });
  // node
  box(s, 0.6, 2.75, 9.0, 2.85, 'E3F4F9', { name: '!!node', line: '7AA7B6' });
  T(s, 'Kubernetes worker node', { x: 0.8, y: 2.82, w: 4, h: 0.3, fontSize: 12, fontFace: MONO, color: GREY, objectName: '!!node-t' });
  box(s, 0.85, 3.3, 1.9, 1.15, Y, { name: '!!c-atelet' });
  T(s, [{ text: 'atelet', options: { bold: true, fontSize: 14, breakLine: true } }, { text: 'DaemonSet: moves snapshots', options: { fontSize: 11, fontFace: MONO } }], { x: 0.95, y: 3.38, w: 1.7, h: 1.0, align: 'center', objectName: '!!c-atelet-t' });
  box(s, 3.05, 3.15, 6.3, 2.25, WHITE, { name: '!!w0' });
  T(s, 'Worker pod: ateworker + atunnel', { x: 3.25, y: 3.22, w: 5, h: 0.3, fontSize: 12, fontFace: MONO, bold: true, objectName: '!!wl0' });
  box(s, 3.3, 3.6, 2.6, 1.6, G, { name: '!!sb0', dash: 'dash', r: 0.12, lw: 1 });
  box(s, 6.15, 3.6, 2.95, 1.6, PAPER, { name: '!!sb1', dash: 'dash', r: 0.12, lw: 1 });
  T(s, 'sandbox: gVisor or\nCloud Hypervisor microVM', { x: 6.25, y: 3.75, w: 2.75, h: 0.6, fontSize: 11, fontFace: MONO, color: GREY });
  T(s, 'other actors share this worker, each in its own sandbox', { x: 6.25, y: 4.4, w: 2.75, h: 0.7, fontSize: 11, color: GREY });
  // right column
  box(s, 10.0, 2.75, 2.7, 1.25, LAV, { name: '!!tray' });
  T(s, [{ text: 'Snapshot storage', options: { bold: true, fontSize: 14, breakLine: true } }, { text: 'GCS / S3 plugin', options: { fontSize: 11, fontFace: MONO } }], { x: 10.1, y: 2.85, w: 2.5, h: 1.0, align: 'center', objectName: '!!trayl' });
  box(s, 10.0, 4.3, 2.7, 1.3, P, { name: '!!c-egress' });
  T(s, [{ text: 'atenet-egress', options: { bold: true, fontSize: 14, breakLine: true } }, { text: 'policy + credentials', options: { fontSize: 11, fontFace: MONO } }], { x: 10.1, y: 4.4, w: 2.5, h: 1.0, align: 'center', objectName: '!!c-egress-t' });
  arrow(s, 3.55, ry + rh, 3.55, 3.15, { name: '!!l4' }); // router -> worker
  arrow(s, 6.25, ry + rh, 2.2, 3.3, { name: '!!l5', dash: 'dash' }); // api -> atelet
  arrow(s, 9.35, 4.95, 10.0, 4.95, { name: '!!l6' }); // worker -> egress
  // actor
  const ax = { 0: [4.3, 4.1, GGREEN], 1: [10.6, 3.6, B], 2: [10.6, 3.6, B], 3: [4.3, 4.1, GGREEN] }[stage];
  dot(s, 3, ax[0], ax[1], 0.55, ax[2]);
  if (stage === 0 || stage === 3) T(s, 'claude-40', { x: 3.4, y: 4.75, w: 2.4, h: 0.3, fontSize: 11, fontFace: MONO, align: 'center', objectName: '!!petl' });
  // packet + snapshot chip
  if (stage >= 1) {
    const pk = { 1: [0.6, 2.35, 'ate-target-actor: devfest-fleet/claude-40', Y], 2: [4.95, 2.35, 'ResumeActor → claim a worker', Y], 3: [3.3, 5.0, 'restored · request forwarded', G] }[stage];
    pill(s, pk[0], stage === 3 ? 5.12 : pk[1], stage === 1 ? 4.3 : 2.9, 0.36, pk[3], pk[2], { name: '!!pkt', mono: true, fs: 11 });
  }
  if (stage === 2) box(s, 11.1, 3.5, 0.5, 0.4, Y, { name: '!!chip', r: 0.06 });
  if (stage === 3) box(s, 3.45, 3.72, 0.5, 0.4, Y, { name: '!!chip', r: 0.06 });
  const steps = [
    ['Kubernetes runs the Workers; Substrate runs the Actors. ', "WorkerPool is a CRD reconciled into a Deployment. ActorTemplates and Actors are records in Substrate's own PostgreSQL, not etcd."],
    ['1. The request reaches atenet-router. ', 'It names the actor in the ate-target-actor header, not a Pod IP. claude-40 is asleep, so the router has no cached worker for it.'],
    ['2. The router calls ResumeActor. ', 'ate-api-server takes a lease on the actor and locks a worker row in PostgreSQL that still has room. No Pod is created and the Kubernetes scheduler is not involved.'],
    ['3. atelet pulls the snapshot; ateworker restores the sandbox. ', 'Once the wakeup probe passes, the router opens an mTLS tunnel to atunnel in that worker. Under 500 ms today; the design target is 100 ms at p95.'],
  ][stage];
  box(s, 0.6, 5.85, 12.1, 1.05, [WHITE, B, G, Y][stage], { name: '!!step' });
  T(s, [{ text: steps[0], options: { bold: true } }, { text: steps[1] }], { x: 0.8, y: 5.93, w: 11.7, h: 0.9, fontSize: 15, valign: 'middle', objectName: '!!step-t' });
  notes(s, [35, 15, 20, 25][stage], [
    'The moving parts. Top row: atenet-router, which is agentgateway; ate-api-server with PostgreSQL; atecontroller, which only reconciles WorkerPools. On each node atelet moves snapshots; each worker Pod runs ateworker and atunnel with many sandboxes. Kubernetes does the slow capacity work, Substrate the fast lifecycle work.',
    'Follow one request. It names the actor in a header. The router has no idea where claude-40 lives: it is asleep.',
    'Cache miss, so the router calls ResumeActor. The API server takes a lease so two replicas cannot both resume it, and locks a worker with room. No Pod creation, no scheduler.',
    'atelet fetches the snapshot, ateworker restores it, the wakeup probe passes, and the request goes through an mTLS tunnel. Under 500 milliseconds.',
  ][stage]);
}

arch(0); arch(1); arch(2); arch(3);

{
  const s = slide(null, 'Behind the scenes');
  title(s, 'When every worker is busy: request parking');
  box(s, 0.6, 1.6, 2.3, 3.9, WHITE);
  T(s, 'incoming requests', { x: 0.6, y: 1.65, w: 2.3, h: 0.35, align: 'center', fontSize: 12, fontFace: MONO, color: GREY });
  for (let i = 0; i < 10; i++) dot(s, i, 1.05 + (i % 3) * 0.5, 2.15 + Math.floor(i / 3) * 0.75, 0.36, i < 7 ? GYEL : B);
  box(s, 3.4, 2.75, 2.6, 1.3, B);
  T(s, [{ text: 'atenet-router', options: { bold: true, fontSize: 16, breakLine: true, align: 'center' } }, { text: 'holds + retries', options: { fontSize: 12, fontFace: MONO, align: 'center' } }], { x: 3.4, y: 2.75, w: 2.6, h: 1.3, align: 'center', valign: 'middle' });
  arrow(s, 2.9, 3.4, 3.4, 3.4); arrow(s, 6.0, 3.4, 6.6, 3.4);
  box(s, 6.6, 1.6, 6.1, 3.9, 'E3F4F9');
  T(s, 'WorkerPool: no room right now', { x: 6.8, y: 1.68, w: 5.8, h: 0.35, fontSize: 12, fontFace: MONO, bold: true });
  for (let k = 0; k < 8; k++) { const x = 6.85 + (k % 4) * 1.45, y = 2.2 + Math.floor(k / 4) * 1.5; box(s, x, y, 1.3, 1.25, WHITE, { r: 0.1 }); dot(s, 10 + k, x + 0.42, y + 0.4, 0.46, GGREEN); }
  card(s, 0.6, 5.75, 4.0, 1.05, Y, '60 s budget (default)', 'Requests for one actor share it and retry as slots free.', { bs: 12 });
  card(s, 4.75, 5.75, 3.9, 1.05, P, 'Then a 503', 'Budget spent, or > 1,024 parked per router replica.', { bs: 12 });
  card(s, 8.8, 5.75, 3.9, 1.05, G, 'Your scaling signal', 'Parked time says: grow the WorkerPool.', { bs: 12 });
  notes(s, 25, 'What if all 8 workers are busy? The router parks the request instead of failing and retries for up to 60 seconds by default. Only after that, or past 1,024 parked requests per replica, do you get a 503. Parked time tells you to scale the pool. You will see a burst parked in the demo.');
}
function snapshotJourney(stage) {
  const s = slide(null, 'Behind the scenes');
  title(s, ['The life of a snapshot: suspend', 'The life of a snapshot: upload', 'The life of a snapshot: restore'][stage]);
  box(s, 0.6, 1.55, 7.3, 3.4, 'E3F4F9');
  T(s, 'GKE node', { x: 0.8, y: 1.62, w: 3, h: 0.35, fontFace: MONO, fontSize: 12, bold: true });
  box(s, 0.85, 2.1, 3.3, 2.6, WHITE);
  T(s, 'worker Pod · gVisor sandbox', { x: 0.95, y: 2.15, w: 3.1, h: 0.35, fontFace: MONO, fontSize: 11 });
  box(s, 4.5, 2.1, 3.15, 2.6, Y);
  T(s, [{ text: 'node disk\n', options: { bold: true, fontSize: 14 } }, { text: '/var/lib/ate', options: { fontSize: 11, fontFace: MONO } }], { x: 4.6, y: 2.15, w: 2.95, h: 0.7 });
  box(s, 8.4, 1.55, 4.3, 3.4, LAV);
  T(s, [{ text: 'Cloud Storage\n', options: { bold: true, fontSize: 16 } }, { text: 'atespaces/<ns>/actors/<uid>/snapshots/', options: { fontSize: 10, fontFace: MONO } }], { x: 8.6, y: 1.65, w: 4.0, h: 0.8 });
  if (stage === 0) puppet(s, 'blue', 2.2, 2.65, 1.3);
  if (stage === 2) puppet(s, 'blue', 1.3, 2.65, 1.3);
  const chip = [[5.4, 3.15], [9.85, 3.15], [2.55, 3.1]][stage];
  box(s, chip[0], chip[1], 1.3, 0.75, GYEL, { r: 0.1, name: '!!chip' });
  T(s, 'memory\n+ files', { x: chip[0], y: chip[1], w: 1.3, h: 0.75, align: 'center', valign: 'middle', fontSize: 11, bold: true, objectName: '!!chip-t' });
  if (stage === 1) { box(s, 5.4, 3.15, 1.3, 0.75, WHITE, { r: 0.1, dash: 'dash' }); T(s, 'cached\n30 min', { x: 5.4, y: 3.15, w: 1.3, h: 0.75, align: 'center', valign: 'middle', fontSize: 11 }); }
  const fl = [[4.15, 3.5, 5.4, 3.5], [6.7, 3.5, 9.85, 3.5], [5.4, 3.5, 3.85, 3.5]][stage];
  arrow(s, fl[0], fl[1], fl[2], fl[3], { color: [GGREEN, GBLUE, GGREEN][stage], w: 2.5, name: '!!flow' });
  const txt = [
    [['1 · Freeze', 'ateworker checkpoints the sandbox: process tree, RAM, filesystem changes.', G], ['2 · Local first', 'The snapshot lands on node disk; the worker slot is free immediately.', Y], ['Async or sync', 'Async returns now, uploads later; sync waits for Cloud Storage.', P]],
    [['3 · Upload', '~5 min after an async suspend, atelet compresses (zstd, sparse) and uploads.', B], ['4 · Per-actor credentials', 'Each transfer uses an STS token that reaches only this actor\'s snapshots.', G], ['5 · Keep a copy', 'The node keeps the latest snapshot for 30 min, for fast local resumes.', Y]],
    [['Restore order', 'node-local copy → Cloud Storage (own or golden snapshot) → cold boot from the template.', G], ['Within 30 min', 'Resume on the same node from local disk: the fast path.', Y], ['Later, or node gone', 'Restore from Cloud Storage onto any compatible worker.', B]],
  ][stage];
  txt.forEach(([h, b, f], k) => card(s, 0.6 + k * 4.1, 5.2, 3.9, 1.6, f, h, b, { hs: 15, bs: 12, name: `!!sj${k}` }));
  notes(s, [25, 20, 25][stage], [
    'What does a suspend actually do? The worker checkpoints the blue puppet\'s sandbox, memory and files, onto node disk, and the slot is free right away.',
    'Then atelet compresses and uploads it to Cloud Storage, about five minutes later for an async suspend. On GKE each transfer gets a token that can touch only that one actor\'s snapshots. The node keeps a copy for 30 minutes.',
    'On resume, Substrate looks for the local copy first, then Cloud Storage, then cold-boots from the template. Within 30 minutes you usually land on the same node, which is why resumes are so fast.',
  ][stage]);
}
[0, 1, 2].forEach(snapshotJourney);
{
  const s = slide(null, 'Behind the scenes');
  title(s, 'What a snapshot keeps: choose the fidelity per template');
  box(s, 0.6, 1.55, 5.6, 4.0, WHITE);
  T(s, 'Each level includes the ones below', { x: 0.8, y: 1.65, w: 5.2, h: 0.4, fontSize: 14, bold: true });
  [['MEMORY', 'processes + RAM: continues mid-thought', P, 0], ['ROOTFS', 'root filesystem: processes restart', Y, 0.35], ['VOLUMES', 'DurableDir volumes only: cheapest', G, 0.7]].forEach(([h, b, f, ind], k) => {
    box(s, 0.85 + ind, 2.25 + k * 1.05, 5.1 - 2 * ind, 0.85, f, { r: 0.12 });
    T(s, [{ text: h + '\n', options: { bold: true, fontFace: MONO, fontSize: 14 } }, { text: b, options: { fontSize: 12 } }], { x: 1.0 + ind, y: 2.25 + k * 1.05, w: 4.8 - 2 * ind, h: 0.85, valign: 'middle', align: 'center' });
  });
  card(s, 6.6, 1.55, 6.1, 1.25, B, 'Golden snapshot', 'Each template boots once; new actors start warm from that snapshot, not a cold boot.', { bs: 14 });
  card(s, 6.6, 2.95, 6.1, 1.25, Y, 'Open connections do not survive', 'DB sessions or MCP connections drop on suspend: reconnect on resume.', { bs: 14 });
  card(s, 6.6, 4.35, 6.1, 1.25, P, 'Evicted worker = 30 min warning', 'On a node upgrade each actor gets SIGTERM: handle it with a sync suspend.', { bs: 14 });
  T(s, 'The demo uses MEMORY: its counter lives only in RAM, so it survives only if the snapshot really worked.', { x: 0.6, y: 5.85, w: 12.1, h: 0.7, fontSize: 15, bold: true });
  notes(s, 25, 'The template picks how much to keep: memory, root filesystem, or just volumes. Every template has a golden snapshot so new actors start warm. Design for two things: open connections drop on suspend, and an evicted worker gives each actor 30 minutes after SIGTERM, so suspend synchronously there.');
}

// %%BEHIND%% ----------------------------------------------------------------
{
  const s = slide(null, 'Behind the scenes');
  title(s, 'A framework checkpoint is not a snapshot');
  box(s, 0.6, 1.55, 5.9, 4.4, WHITE);
  T(s, [{ text: 'Framework checkpoint\n', options: { bold: true, fontSize: 20 } }, { text: 'e.g. LangGraph · many agents in one app-server process', options: { fontSize: 12, fontFace: MONO, color: GREY } }], { x: 0.8, y: 1.65, w: 5.5, h: 0.9 });
  box(s, 0.85, 2.7, 3.2, 1.6, 'E3F4F9', { r: 0.1 });
  T(s, 'app server\n(agent A, B, C…)', { x: 0.85, y: 2.7, w: 3.2, h: 1.6, align: 'center', valign: 'middle', fontSize: 13, fontFace: MONO });
  arrow(s, 4.05, 3.5, 4.75, 3.5); box(s, 4.75, 2.95, 1.55, 1.1, LAV, { r: 0.1 }); T(s, 'Postgres', { x: 4.75, y: 2.95, w: 1.55, h: 1.1, align: 'center', valign: 'middle', fontSize: 13, bold: true });
  [['messages', true], ['graph state', true], ['running subprocess', false], ['files in /tmp', false], ['in-memory cache', false]].forEach(([t, ok], k) => {
    pill(s, 0.85 + (k % 2) * 2.85, 4.5 + Math.floor(k / 2) * 0.48, 2.7, 0.4, ok ? G : P, `${ok ? '✓' : '✕'}  ${t}`, { fs: 12, bold: false });
  });
  box(s, 6.8, 1.55, 5.9, 4.4, LILAC);
  T(s, [{ text: 'Substrate snapshot\n', options: { bold: true, fontSize: 20, color: PURPLE } }, { text: 'one gVisor or microVM sandbox per actor', options: { fontSize: 12, fontFace: MONO, color: GREY } }], { x: 7.0, y: 1.65, w: 5.5, h: 0.9 });
  box(s, 7.05, 2.7, 3.2, 1.6, WHITE, { r: 0.1 });
  T(s, 'sandbox\n(actor A)', { x: 7.05, y: 2.7, w: 3.2, h: 1.6, align: 'center', valign: 'middle', fontSize: 13, fontFace: MONO });
  arrow(s, 10.25, 3.5, 10.95, 3.5); box(s, 10.95, 2.95, 1.55, 1.1, LAV, { r: 0.1 }); T(s, 'Cloud\nStorage', { x: 10.95, y: 2.95, w: 1.55, h: 1.1, align: 'center', valign: 'middle', fontSize: 13, bold: true });
  [['messages'], ['graph state'], ['running subprocess'], ['files in /tmp'], ['in-memory cache']].forEach(([t], k) => pill(s, 7.05 + (k % 2) * 2.85, 4.5 + Math.floor(k / 2) * 0.48, 2.7, 0.4, G, `✓  ${t}`, { fs: 12, bold: false }));
  T(s, [{ text: 'Any language, any harness: ', options: { bold: true } }, { text: 'it is just a container. But Substrate is a component: something (your code, kagent, AX) still decides when to suspend.' }], { x: 0.6, y: 6.15, w: 12.1, h: 0.7, fontSize: 15 });
  notes(s, 30, '');
}
function a2a(stage) {
  const s = slide(null, 'Behind the scenes');
  title(s, 'A2A: sleep until the callback');
  box(s, 0.6, 1.6, 3.6, 2.6, 'E3F4F9'); T(s, 'worker Pod', { x: 0.8, y: 1.66, w: 3, h: 0.3, fontSize: 11, fontFace: MONO, color: GREY });
  box(s, 0.9, 2.1, 3.0, 1.8, stage === 1 ? PAPER : G, { name: '!!a2a-me', dash: stage === 1 ? 'dash' : 'solid' });
  T(s, [{ text: 'team-a/my-agent', options: { bold: true, fontSize: 14, fontFace: MONO, breakLine: true, align: 'center' } }, { text: ['working: needs help', 'suspended: 0 CPU', 'running again, with the result'][stage], options: { fontSize: 12, align: 'center' } }], { x: 0.9, y: 2.15, w: 3.0, h: 1.1, align: 'center', valign: 'middle', objectName: '!!a2a-me-t' });
  box(s, 4.9, 1.6, 2.6, 1.0, P); T(s, 'atenet-egress', { x: 4.9, y: 1.6, w: 2.6, h: 1.0, align: 'center', valign: 'middle', bold: true, fontSize: 14 });
  box(s, 4.9, 3.2, 2.6, 1.0, B); T(s, 'atenet-router', { x: 4.9, y: 3.2, w: 2.6, h: 1.0, align: 'center', valign: 'middle', bold: true, fontSize: 14 });
  box(s, 8.3, 1.6, 4.4, 2.6, WHITE);
  T(s, [{ text: 'remote agent (A2A)\n', options: { bold: true, fontSize: 15 } }, { text: ['receives a task', 'working…', 'done: pushes the result'][stage], options: { fontSize: 13, color: GREY } }], { x: 8.4, y: 1.7, w: 4.2, h: 2.4, align: 'center', valign: 'middle', objectName: '!!a2a-remote-t' });
  box(s, 0.6, 4.4, 3.6, 1.2, LAV); T(s, 'snapshot: local disk or Cloud Storage', { x: 0.6, y: 4.45, w: 3.6, h: 0.4, align: 'center', fontSize: 12 });
  if (stage === 1) box(s, 1.6, 4.95, 1.6, 0.5, GYEL, { r: 0.08, name: '!!a2a-chip' });
  else box(s, 1.6, 3.35, 1.6, 0.4, GYEL, { r: 0.08, name: '!!a2a-chip' });
  const pk = [[4.4, 2.75, 'A2A task + push URL + token'], [4.6, 4.45, 'SuspendActor'], [4.3, 2.75, 'push → ResumeActor']][stage];
  pill(s, pk[0], pk[1], 3.6, 0.42, [Y, P, G][stage], pk[2], { name: '!!pkt', mono: true, fs: 11 });
  arrow(s, 3.9, 2.4, 4.9, 2.1); arrow(s, 7.5, 2.1, 8.3, 2.4); arrow(s, 8.3, 3.6, 7.5, 3.7, { dash: 'dash' }); arrow(s, 4.9, 3.7, 3.9, 3.4, { dash: 'dash' });
  const steps = [['1 · Ask and leave a callback. ', 'The task goes out through atenet-egress with the actor\'s JWT; the policy allows only this agent.'],
    ['2 · Sleep. ', 'Nothing to do until the reply: suspend. The worker slot is free for other actors.'],
    ['3 · Wake on the push. ', 'The callback hits atenet-router with the actor\'s address; ResumeActor restores it and delivers the result.']][stage];
  box(s, 0.6, 5.75, 12.1, 1.05, [Y, B, G][stage], { name: '!!step' });
  T(s, [{ text: steps[0], options: { bold: true } }, { text: steps[1] }], { x: 0.8, y: 5.8, w: 11.7, h: 0.95, valign: 'middle', fontSize: 15, objectName: '!!step-t' });
  notes(s, 20, '');
}
[0, 1, 2].forEach(a2a);


// ======================================================================= 04 · zero trust
divider('04', 'Zero trust, by design', 'Every actor is untrusted and mutually hostile', 'Zero trust', 10, 'Part four: security, for anyone running code they did not write.');
{
  const s = slide(null, 'Zero trust');
  title(s, 'Four security boundaries');
  card(s, 4.65, 1.6, 4.0, 1.55, G, '1  Sandbox', 'gVisor or microVM for every actor. Plain containers are not supported. No secrets inside.');
  card(s, 0.6, 1.6, 3.4, 1.55, B, '2  Ingress', 'Only via the router, for SPIFFE IDs you allow.');
  card(s, 9.3, 1.6, 3.4, 1.55, P, '2  Egress', 'Default-deny: TCP, UDP, DNS. Per-actor policy.');
  arrow(s, 4.0, 2.37, 4.65, 2.37); arrow(s, 8.65, 2.37, 9.3, 2.37);
  card(s, 2.6, 4.15, 3.9, 1.5, Y, '3  Control plane', 'API server, database, Kubernetes API: no path from the sandbox.');
  card(s, 6.85, 4.15, 3.9, 1.5, LAV, '4  Snapshot storage', 'On GKE, every transfer uses a token scoped to one actor.');
  arrow(s, 6.0, 3.15, 4.6, 4.15, { color: GRED, dash: 'dash' }); arrow(s, 7.3, 3.15, 8.7, 4.15, { color: GRED, dash: 'dash' });
  T(s, 'no path', { x: 5.9, y: 3.45, w: 1.5, h: 0.3, align: 'center', fontSize: 12, fontFace: MONO, color: GRED, bold: true });
  box(s, 0.6, 5.95, 12.1, 0.85, WHITE);
  T(s, [{ text: 'Identity: ', options: { bold: true } }, { text: 'every running actor gets a short-lived SPIFFE certificate; components use mTLS; actors cannot reach each other.' }], { x: 0.8, y: 5.95, w: 11.7, h: 0.85, valign: 'middle', fontSize: 15 });
  notes(s, 30, 'Four boundaries: the sandbox, ingress and egress through gateways, the control plane the sandbox cannot reach, and snapshot storage scoped per actor. Every running actor has its own short-lived SPIFFE identity.');
}
// %%ZT_GVISOR%% -------------------------------------------------------------
function gvisor(stage) {
  const s = slide(null, 'Zero trust');
  title(s, ['A plain container shares the host kernel', 'gVisor puts a kernel in user space', 'How Substrate runs gVisor'][stage]);
  if (stage < 2) {
    box(s, 0.6, 1.6, 6.2, 1.1, Y, { name: '!!gv-app' }); T(s, 'agent processes · untrusted code', { x: 0.6, y: 1.6, w: 6.2, h: 1.1, align: 'center', valign: 'middle', bold: true, fontSize: 16, objectName: '!!gv-app-t' });
    if (stage === 1) {
      box(s, 0.6, 3.0, 4.3, 1.4, G, { name: '!!gv-sentry' }); T(s, [{ text: 'Sentry\n', options: { bold: true, fontSize: 16 } }, { text: 'a Linux kernel in user space, in Go: syscalls, network stack', options: { fontSize: 12 } }], { x: 0.7, y: 3.0, w: 4.1, h: 1.4, align: 'center', valign: 'middle' });
      box(s, 5.1, 3.0, 1.7, 1.4, B); T(s, [{ text: 'Gofer\n', options: { bold: true, fontSize: 15 } }, { text: 'files via donated fds', options: { fontSize: 11 } }], { x: 5.1, y: 3.0, w: 1.7, h: 1.4, align: 'center', valign: 'middle' });
      box(s, 0.6, 4.7, 6.2, 0.6, WHITE, { name: '!!gv-filter' }); T(s, 'seccomp filter: a small, fixed set of syscalls', { x: 0.6, y: 4.7, w: 6.2, h: 0.6, align: 'center', valign: 'middle', fontSize: 13, fontFace: MONO, objectName: '!!gv-filter-t' });
    } else {
      s.addShape(SH.LINE, { x: 3.7, y: 2.7, w: 0, h: 2.85, line: { color: GRED, width: 3, endArrowType: 'triangle' }, objectName: '!!gv-arrow' });
      T(s, 'every syscall', { x: 3.9, y: 3.8, w: 2.5, h: 0.4, fontSize: 14, fontFace: MONO, color: GRED, bold: true });
    }
    box(s, 0.6, 5.55, 6.2, 1.1, stage ? 'E3F4F9' : P, { name: '!!gv-host' }); T(s, 'host Linux kernel (the node)', { x: 0.6, y: 5.55, w: 6.2, h: 1.1, align: 'center', valign: 'middle', bold: true, fontSize: 16, objectName: '!!gv-host-t' });
    card(s, 7.3, 1.6, 5.4, 2.4, stage ? G : P, stage ? 'The node sees very little' : 'One bug away from the node', stage ? 'The agent talks to Sentry, never to the host kernel. Sentry owns memory and process tables, which is also why a sandbox can be frozen and restored.' : 'Model-written code makes real syscalls on the node\'s kernel. A kernel exploit reaches every other tenant on that node.', { name: '!!gv-card', bs: 15 });
    card(s, 7.3, 4.25, 5.4, 2.4, WHITE, stage ? 'Restore is lazy' : 'Fine for code you wrote', stage ? 'After a restore the sandbox runs while memory pages in, like demand paging, so it can answer before the whole image is back.' : 'For trusted, reviewed services a shared kernel is a fair trade. Agents are not that.', { bs: 15 });
  } else {
    box(s, 0.6, 1.55, 12.1, 5.25, 'E3F4F9');
    T(s, 'GKE node', { x: 0.8, y: 1.6, w: 4, h: 0.35, fontSize: 12, fontFace: MONO, bold: true });
    box(s, 0.85, 2.05, 7.6, 4.5, WHITE);
    T(s, 'worker Pod: a cgroup · ateworker runs runsc create / checkpoint / restore', { x: 1.0, y: 2.1, w: 7.3, h: 0.35, fontSize: 11, fontFace: MONO, bold: true });
    [['actor A', G], ['actor B', B]].forEach(([n, f], k) => {
      const x = 1.1 + k * 3.65;
      box(s, x, 2.6, 3.4, 2.4, f);
      T(s, [{ text: `gVisor sandbox: ${n}\n`, options: { bold: true, fontSize: 13 } }, { text: 'child cgroup of the worker Pod\nits own netns', options: { fontSize: 11, fontFace: MONO } }], { x: x + 0.1, y: 2.65, w: 3.2, h: 1.1 });
      dot(s, k, x + 1.4, 3.95, 0.55, GGREEN);
    });
    box(s, 1.1, 5.2, 7.05, 1.15, Y);
    T(s, [{ text: 'gateway netns · ', options: { bold: true } }, { text: 'atunnel + DNS relay: the only way in or out' }], { x: 1.25, y: 5.2, w: 6.8, h: 1.15, valign: 'middle', fontSize: 14 });
    box(s, 8.8, 2.05, 3.65, 1.6, LILAC); T(s, [{ text: 'atelet (DaemonSet)\n', options: { bold: true, fontSize: 14 } }, { text: 'supervises workers, moves snapshots', options: { fontSize: 11 } }], { x: 8.9, y: 2.05, w: 3.45, h: 1.6, align: 'center', valign: 'middle' });
    box(s, 8.8, 3.95, 3.65, 1.1, P); T(s, 'atenet-egress', { x: 8.8, y: 3.95, w: 3.65, h: 1.1, align: 'center', valign: 'middle', bold: true, fontSize: 14 });
    box(s, 8.8, 5.25, 3.65, 1.1, B); T(s, 'atenet-router', { x: 8.8, y: 5.25, w: 3.65, h: 1.1, align: 'center', valign: 'middle', bold: true, fontSize: 14 });
    arrow(s, 8.15, 5.6, 8.8, 4.5); arrow(s, 8.8, 5.8, 8.15, 5.8);
  }
  notes(s, 20, '');
}
[0, 1, 2].forEach(gvisor);
{
  const s = slide(null, 'Zero trust');
  title(s, 'How isolated is each agent?');
  const hdr = (t, f, c = INK) => ({ text: t, options: { bold: true, fill: { color: f }, color: c, fontSize: 14 } });
  const rows = [['Kernel boundary', 'none: one shared process', 'a user-space kernel per actor', 'a guest kernel per actor'],
    ['Memory', 'one shared heap', 'separate per sandbox', 'separate per VM'],
    ['Host kernel sees', 'every syscall', 'a small, filtered set', 'the VMM and KVM'],
    ['After a restore', 're-run from your checkpoint', 'runs while memory pages in', 'loads memory, then runs'],
    ['Runs', 'code written for the framework', 'most Linux syscalls', 'a full Linux kernel']];
  s.addTable([[hdr(' ', PAPER), hdr('Framework (agents in one process)', WHITE), hdr('gVisor (default)', G), hdr('microVM (Cloud Hypervisor)', LILAC)],
    ...rows.map((r) => [{ text: r[0], options: { bold: true, fill: { color: WHITE } } }, { text: r[1], options: { fill: { color: 'FAFAFA' } } }, { text: r[2], options: { fill: { color: G } } }, { text: r[3], options: { fill: { color: LILAC } } }])],
    { x: 0.6, y: 1.55, w: 12.1, colW: [2.2, 3.3, 3.3, 3.3], rowH: 0.62, fontFace: HEAD, fontSize: 14, color: INK, border: { type: 'solid', color: INK, pt: 1 }, valign: 'middle', margin: 0.08 });
  T(s, [{ text: 'Choosing: ', options: { bold: true } }, { text: 'the sandbox is a property of the WorkerPool, not the agent. A SandboxConfig pins the runtime binaries by URL and SHA-256, so old snapshots still restore after an upgrade. microVM pools need /dev/kvm (nested virtualization on GKE).' }], { x: 0.6, y: 5.5, w: 12.1, h: 1.2, fontSize: 15 });
  notes(s, 30, '');
}



  // ---------------------------------------------------- deny by default
  {
    const s = slide(null, 'Zero trust');
    title(s, 'An actor reaches only what its own policy allows');
    box(s, 0.6, 1.6, 3.6, 3.3, 'E3F4F9');
    T(s, 'Worker Pod', { x: 0.8, y: 1.68, w: 3, h: 0.35, fontFace: MONO, fontSize: 13 });
    card(s, 0.85, 2.15, 3.1, 1.1, G, 'claude-40', 'actor/devfest-fleet/claude-40', { bs: 11, mono: true });
    card(s, 0.85, 3.5, 3.1, 1.1, B, 'counter-1', 'actor/devfest-fleet/counter-1', { bs: 11, mono: true });
    box(s, 4.85, 2.35, 3.1, 1.6, P);
    T(s, [{ text: 'atenet-egress', options: { bold: true, fontSize: 16, breakLine: true } }, { text: 'deny by default · policy per actor', options: { fontSize: 12, fontFace: MONO } }], { x: 4.95, y: 2.45, w: 2.9, h: 1.4, align: 'center', valign: 'middle' });
    arrow(s, 3.95, 2.7, 4.85, 2.9); arrow(s, 3.95, 4.05, 4.85, 3.5);
    card(s, 8.6, 1.7, 4.1, 1.15, G, '✓ generativelanguage.googleapis.com', 'claude-40 has an EgressPolicy that allows it', { hs: 14, bs: 13 });
    card(s, 8.6, 3.35, 4.1, 1.15, P, '✕ no policy for counter-1', 'DNS answers NXDOMAIN; nothing leaves', { hs: 14, bs: 13 });
    arrow(s, 7.95, 2.85, 8.6, 2.3, { color: GGREEN, w: 2 }); arrow(s, 7.95, 3.5, 8.6, 3.9, { color: GRED, w: 2, dash: 'dash' });
    code(s, 0.6, 5.15, 7.35, 1.65, 'kubectl ate create egress-policy claude-40 -a devfest-fleet -f - <<EOF\nrules:\n- https:\n    hostnames: [generativelanguage.googleapis.com]\nEOF', { fs: 12 });
    T(s, 'Also blocked in this release: WebSocket, CONNECT proxies, non-policy TCP, plain UDP. Policies reach the gateway asynchronously: allow a few seconds.', { x: 8.3, y: 5.15, w: 4.4, h: 1.65, fontSize: 13, color: GREY });
    notes(s, 30, 'Two actors on the same Pod, different permissions, because the gateway knows which actor each connection belongs to. No policy, and even DNS answers NXDOMAIN. You will see exactly this live: NXDOMAIN first, then one policy that allows only the Gemini API.');
  }

  // ---------------------------------------------------- credential injection (replaces old slide)
  {
    const s = slide(null, 'Zero trust');
    title(s, 'Credential injection: the sandbox never holds the key');
    card(s, 0.6, 1.65, 3.4, 1.9, G, 'Actor (claude-40)', 'x-goog-api-key:\nplaceholder', { name: '!!sbx', bs: 14, mono: false });
    box(s, 4.6, 1.5, 4.2, 2.2, P);
    T(s, [{ text: 'atenet-egress (agentgateway)', options: { bold: true, fontSize: 16, breakLine: true } }, { text: '1  who is this? actor/…/claude-40', options: { breakLine: true } }, { text: '2  does its EgressPolicy allow it?', options: { breakLine: true } }, { text: '3  swap in the real key' }], { x: 4.8, y: 1.6, w: 3.9, h: 2.0, fontSize: 14, paraSpaceAfter: 4 });
    card(s, 9.4, 1.65, 3.3, 1.9, WHITE, 'Gemini API', 'sees the real key, never the actor\'s code', { bs: 14 });
    arrow(s, 4.0, 2.6, 4.6, 2.6); arrow(s, 8.8, 2.6, 9.4, 2.6);
    card(s, 4.6, 4.0, 4.2, 1.35, Y, 'Credential provider (plugin)', 'Reads the key as the actor: Kubernetes Secrets today, or a vault such as OpenBao.', { bs: 13 });
    arrow(s, 6.7, 4.0, 6.7, 3.7, { dash: 'dash' });
    card(s, 0.6, 4.0, 3.7, 2.75, WHITE, 'Why it matters', 'A prompt-injected agent has nothing to steal: no API keys, cloud tokens or JWTs exist inside the sandbox.', { bs: 14 });
    card(s, 9.1, 4.0, 3.6, 2.75, B, 'And attribution', 'Add a per-actor JWT header, so the API (and your audit log) knows which actor made the call, not just "bot".', { bs: 14 });
    code(s, 4.6, 5.55, 4.2, 1.2, 'effects:\n  replaceHeaders:\n  - header: x-goog-api-key\n    credentialUri: ate-secret://k8s.io/…', { fs: 10 });
    notes(s, 40, 'In the demo an actor calls Gemini with the literal word placeholder as its API key. The egress gateway checks who it is, checks its policy, and swaps in the real key it reads through a credential provider. Christian demoed this with OpenBao and a git server; we do it with Gemini on Google Cloud. Add an actor JWT and the receiving side can attribute every call to one actor.');
  }

  // ---------------------------------------------------- the demo on Google Cloud


// ======================================================================= 05 · GKE
divider('05', 'Agent Substrate on GKE', 'Standard clusters · Cloud Storage · Workload Identity', 'On GKE', 10, 'Part five: running it on Google Cloud.');
{
  const s = slide(null, 'On GKE');
  title(s, 'Seven words to know on GKE');
  [['Actor', 'one running instance of an agent', G], ['ActorTemplate', 'blueprint: images, env, resources, snapshot policy', LILAC], ['Atespace', 'tenant boundary for actors and policies (not a namespace)', Y],
    ['AccessPolicy', 'owner, editor, viewer roles (not Kubernetes RBAC)', P], ['EgressPolicy', 'allowed hostnames + credential injection; default deny', P], ['Worker', 'a sandbox where an active actor runs', B], ['WorkerPool', 'pre-started, idle workers kept ready', B]].forEach(([t, d, f], k) => {
    const c = k < 4 ? 0 : 1, r = k < 4 ? k : k - 4, x = 0.6 + c * 6.2, y = 1.55 + r * 1.05;
    box(s, x, y, 5.9, 0.88, f, { r: 0.12 });
    T(s, [{ text: t + '\n', options: { bold: true, fontSize: 16, fontFace: MONO } }, { text: d, options: { fontSize: 12 } }], { x: x + 0.2, y, w: 5.5, h: 0.88, valign: 'middle' });
  });
  box(s, 6.8, 4.7, 5.9, 2.1, WHITE);
  T(s, [{ text: 'Built for\n', options: { bold: true, fontSize: 15 } }, { text: '• Productivity agents: live for weeks, work for minutes\n• Ephemeral sandboxes: run LLM code, then vanish\n• Coding agents: suspend between prompts', options: { fontSize: 13 } }], { x: 7.0, y: 4.8, w: 5.6, h: 1.9 });
  notes(s, 30, 'Google\'s GKE docs boil it down to seven terms. Atespace is a tenant boundary, not a namespace; AccessPolicy is Substrate\'s own authorization, not Kubernetes RBAC; EgressPolicy denies everything by default. Three target workloads: productivity agents, ephemeral sandboxes, coding agents.');
}
{
  const s = slide(null, 'On GKE');
  title(s, 'Install on GKE Standard: one command, a few prompts');
  box(s, 0.6, 1.55, 5.0, 5.25, Y);
  T(s, [{ text: 'Requirements\n', options: { bold: true, fontSize: 17 } },
    ...['GKE Standard 1.37+, not Autopilot', 'Not on the Extended channel (beta APIs)', 'Dataplane V2, Workload Identity Federation', 'c3-standard-4+, x86; no E2 for workers', 'No GKE Sandbox on Substrate node pools', 'From your laptop, not Cloud Shell (5 GB)', 'gcloud, kubectl, Go, git, make, Docker'].map((t, k, a) => ({ text: t, options: { bullet: true, breakLine: k < a.length - 1, fontSize: 13 } }))],
    { x: 0.8, y: 1.65, w: 4.6, h: 5.0, paraSpaceAfter: 5 });
  code(s, 5.9, 1.55, 6.8, 1.45, 'curl -sSL https://raw.githubusercontent.com/\\\n  ai-on-gke/substrate-gke/main/install.sh | bash\n# add  -s -- --demo  for the Counter demo', { fs: 12 });
  T(s, 'The installer asks for', { x: 5.9, y: 3.2, w: 6, h: 0.4, bold: true, fontSize: 15 });
  [['Setup track', 'Quickstart · Advanced · Upgrade'], ['Images', 'pre-built, or build from source'], ['Project + zone', 'default zone us-west1-c'], ['Snapshot bucket', 'ate-snapshots-<project>-…'], ['Cluster', 'new (substrate-test) or existing'], ['Ingress clients', 'SPIFFE IDs allowed to call actors']].forEach(([h, b], k) => {
    const x = 5.9 + (k % 2) * 3.45, y = 3.65 + Math.floor(k / 2) * 1.05;
    box(s, x, y, 3.3, 0.92, WHITE, { r: 0.1 });
    T(s, [{ text: h + '\n', options: { bold: true, fontSize: 13 } }, { text: b, options: { fontSize: 11, fontFace: MONO } }], { x: x + 0.12, y, w: 3.1, h: 0.92, valign: 'middle' });
  });
  notes(s, 35, 'Standard 1.37 or newer, not Autopilot, not the Extended channel because the installer turns on beta APIs. Run it from your laptop. It asks six things; the important one is ingress clients: the SPIFFE IDs of the services allowed to call your actors, like spiffe://cluster.local/ns/shop/sa/frontend.');
}
{
  const s = slide(null, 'On GKE');
  title(s, 'What the installer builds, step by step');
  box(s, 0.6, 1.5, 12.1, 5.3, 'F8FAFF', { line: GBLUE, r: 0.18 });
  T(s, 'Google Cloud project', { x: 0.8, y: 1.55, w: 4, h: 0.4, fontSize: 13, fontFace: MONO, bold: true, color: GBLUE });
  const step = (n, x, y, w, h, f, head, sub) => { box(s, x, y, w, h, f, { r: 0.12, name: `b${n}-${head}` }); T(s, [{ text: head + '\n', options: { bold: true, fontSize: 13 } }, { text: sub, options: { fontSize: 10, fontFace: MONO } }], { x: x + 0.1, y, w: w - 0.2, h, align: 'center', valign: 'middle', objectName: `b${n}-${head}-t` }); };
  step(1, 0.85, 2.05, 2.6, 0.95, WHITE, 'APIs enabled', 'setup-gcp');
  step(1, 0.85, 3.15, 2.6, 0.95, WHITE, 'ate-gke-node SA', 'node service account');
  step(1, 0.85, 4.25, 2.6, 0.95, WHITE, 'ate-images', 'Artifact Registry (if built)');
  box(s, 3.75, 2.0, 5.5, 4.55, 'E3F4F9', { r: 0.15, name: 'b2-cluster' });
  T(s, 'GKE Standard · Rapid · WIF · DPv2 · Managed OTel', { x: 3.9, y: 2.05, w: 5.3, h: 0.35, fontSize: 10, fontFace: MONO, bold: true, objectName: 'b2-cluster-t' });
  step(2, 3.95, 2.5, 1.65, 1.0, G, 'substrate-node-pool', 'c3-standard-4');
  step(2, 5.7, 2.5, 1.65, 1.0, LAV, 'ate-postgres', 'e2-standard-4');
  step(2, 7.45, 2.5, 1.65, 1.0, WHITE, 'ate-system-infra', 'e2-standard-4');
  step(3, 9.55, 2.05, 2.95, 0.95, LAV, 'Snapshot buckets', '<name> + <name>-assets');
  step(3, 9.55, 3.15, 2.95, 0.95, P, 'ate-snapshot-transfer', 'per-actor STS tokens');
  step(3, 9.55, 4.25, 2.95, 0.95, Y, 'Monitoring dashboards', 'routing latency · snapshot size');
  step(4, 3.95, 3.75, 2.55, 1.15, WHITE, 'CRDs', 'WorkerPool · SandboxConfig');
  step(4, 6.6, 3.75, 2.5, 1.15, WHITE, 'CAs + mTLS', 'pod certificates');
  step(4, 3.95, 5.05, 2.55, 1.3, G, 'ate-system', 'router · api-server · egress · atelet · gVisor');
  step(4, 6.6, 5.05, 2.5, 1.3, LAV, 'PostgreSQL', '500 GiB disk');
  notes(s, 40, 'Four clicks. One: setup-gcp enables APIs, creates the node service account and the image repo. Two: a Standard cluster on Rapid with Workload Identity, Dataplane V2 and Managed OpenTelemetry, with three node pools so Postgres and system pods never fight your workers. Three: snapshot buckets, the snapshot-transfer service account whose tokens reach one actor at a time, and Monitoring dashboards. Four: ate-setup installs CRDs, certificate authorities, the components and a 500 GiB Postgres.');
}
// %%GKE_HANDS_ON%% ----------------------------------------------------------
{
  const s = slide(null, 'On GKE');
  title(s, 'Platform team: a WorkerPool is a plain Kubernetes CRD');
  code(s, 0.6, 1.55, 6.3, 5.25, 'apiVersion: ate.dev/v1\nkind: WorkerPool\nmetadata:\n  name: agent-pool\n  namespace: team-a\n  labels:\n    workload: coding-agent\nspec:\n  replicas: 10\n  workerImage: <ateworker-gvisor image>\n  sandboxClasses:\n  - name: gvisor          # or microvm\n  template:\n    nodeSelector:\n      cloud.google.com/gke-nodepool:\n        substrate-node-pool\n    resources:\n      limits: {cpu: "8", memory: 32Gi}', { fs: 13 });
  code(s, 7.2, 1.55, 5.5, 2.4, '$ kubectl apply -f workerpool.yaml\n\n$ kubectl get pods -n team-a \\\n    -l ate.dev/worker-pool=agent-pool\n\n$ kubectl ate get workers -n team-a', { fs: 13 });
  card(s, 7.2, 4.2, 5.5, 2.6, Y, 'What this buys you', 'atecontroller turns it into a Deployment of warm worker Pods. Manage it with GitOps like the rest of the cluster. The limits are the capacity Substrate packs actors into: 8 CPU / 32 Gi holds several 1-CPU actors, but only the active ones.', { bs: 14 });
  notes(s, 30, '');
}
{
  const s = slide(null, 'On GKE');
  title(s, 'Agent team: a template, then one actor per session');
  code(s, 0.6, 1.55, 5.6, 5.25, '# coding-agent-v1.yaml\nmetadata:\n  atespace: team-a\n  name: coding-agent-v1\nworkerSelector:\n  matchLabels:\n    workload: coding-agent\ncontainers:\n- name: agent\n  image: …/coding-agent@sha256:7f28…\n  wakeupProbe:\n    httpGet: {path: /readyz, port: 8080}\nresources:\n  limits:\n    cpuMillicores: 1000\n    memoryBytes: 1073741824\nsnapshotConfig:\n  preferredFidelity: SNAPSHOT_FIDELITY_MEMORY', { fs: 12 });
  code(s, 6.5, 1.55, 6.2, 5.25, '$ kubectl ate create actor-template -f coding-agent-v1.yaml\n$ kubectl ate get actor-template coding-agent-v1 -a team-a\n    # GOLDEN TAG: booted once, snapshot ready\n\n$ kubectl ate create actor alice -a team-a \\\n    --template coding-agent-v1\n$ kubectl ate proxy actor alice -a team-a &\n$ curl -X POST localhost:8000/     # wakes it\n\n$ kubectl ate suspend actor alice -a team-a --mode sync\n$ kubectl ate get actor alice -a team-a -o json \\\n    | jq .status.workerAssignment\n\n# new version = new template (immutable)\n$ kubectl ate update actor alice -a team-a \\\n    --template coding-agent-v2', { fs: 11 });
  notes(s, 40, '');
}

{
  const s = slide(null, 'On GKE');
  title(s, 'Size it with Google\'s formula');
  code(s, 0.6, 1.55, 6.6, 2.4, 'peak_running = total × active_fraction × burst\npeak_resumes = peak_running / seconds_active\n\nslots/worker = min(max_actors,\n                   mem / actor_mem,\n                   cpu / actor_cpu)\nworkers      = peak_running / (slots × 0.8)', { fs: 14 });
  [['Total actors', '100,000'], ['Active × burst', '10% × 2'], ['Peak running', '20,000'], ['Seconds active per turn', '100 s'], ['Peak resumes', '200 / s'], ['STS token quota needed', '~12,000 / min']].forEach(([k, v], i) => {
    box(s, 7.6, 1.55 + i * 0.7, 5.1, 0.6, i === 2 || i === 4 ? G : WHITE, { r: 0.1 });
    T(s, k, { x: 7.75, y: 1.55 + i * 0.7, w: 2.8, h: 0.6, valign: 'middle', fontSize: 13 });
    T(s, v, { x: 10.2, y: 1.55 + i * 0.7, w: 2.4, h: 0.6, valign: 'middle', fontSize: 14, bold: true, fontFace: MONO, align: 'right' });
  });
  card(s, 0.6, 4.2, 3.2, 2.6, Y, 'Size for active, not total', 'You pay for the WorkerPool. Plan workers per active agent.', { bs: 13 });
  card(s, 4.0, 4.2, 3.2, 2.6, B, 'IPs scale with workers', 'Actors take no Pod IPs; plan the Pod range per node.', { bs: 13 });
  T(s, 'Also watch: node disk throughput for snapshots, the STS quota (default 6,000 / min), and Postgres connections across api-server replicas.', { x: 7.6, y: 5.85, w: 5.1, h: 0.95, fontSize: 12, color: GREY });
  notes(s, 30, 'Google\'s own worked example: 100,000 actors, 10% active, burst of two is 20,000 running at peak; at 100 seconds per turn that is 200 resumes a second, which needs about 12,000 STS token requests a minute, double the default quota. Size for active agents, not total.');
}
// %%GKE_OPERATE%% -----------------------------------------------------------
{
  const s = slide(null, 'On GKE');
  title(s, 'Operate it: watch the agent, not the Pod');
  card(s, 0.6, 1.55, 5.9, 2.4, B, 'Observability that follows the agent', 'An agent moves between workers over its life, so Pod dashboards cannot tell you what alice\'s agent did yesterday. Trace with OpenTelemetry keyed on the actor identity, plus prompts, tool calls and results.', { bs: 14 });
  card(s, 0.6, 4.2, 5.9, 2.6, G, 'On GKE, out of the box', 'Managed OpenTelemetry on the cluster and Cloud Monitoring dashboards from the installer: routing latency, snapshot size, gRPC traffic.', { bs: 14 });
  T(s, 'Platform metrics that matter', { x: 6.9, y: 1.55, w: 5.8, h: 0.45, bold: true, fontSize: 17 });
  [['Oversubscription', 'actors per worker', Y], ['Resume latency', 'p50 / p95 per template', B], ['Parked-request time', 'the signal to grow the pool', P], ['Snapshot storage', 'bytes and cost per atespace', LAV]].forEach(([h, b, f], k) => {
    box(s, 6.9, 2.1 + k * 1.18, 5.8, 1.02, f, { r: 0.12 });
    T(s, [{ text: h + '  ', options: { bold: true, fontSize: 16 } }, { text: b, options: { fontSize: 13 } }], { x: 7.1, y: 2.1 + k * 1.18, w: 5.5, h: 1.02, valign: 'middle' });
  });
  notes(s, 25, '');
}



{
  const s = slide(null, 'On GKE');
  title(s, 'On GKE: Agent Substrate or Agent Sandbox?');
  const hdr = (t, f, c = INK) => ({ text: t, options: { bold: true, fill: { color: f }, color: c, fontSize: 15 } });
  const rows = [
    ['Best for', 'Stateful CPU agents that suspend often', 'Always-on agents, full PodSpec, GPU/TPU'],
    ['Unit', 'Actors share a WorkerPool', 'One dedicated Pod per agent'],
    ['When idle', 'Suspend frees worker CPU and memory', 'Suspend deletes the Pod, keeps volumes'],
    ['Snapshots', 'Cloud Storage, restore under 1 s', 'GKE Pod snapshots (gVisor), 3 to 5 s'],
    ['Control plane', 'Its own control plane + database', 'kube-apiserver and etcd'],
    ['Clusters', 'Standard 1.37+, x86', 'Standard and Autopilot'],
    ['Secrets', 'Injected at the egress gateway', 'Mounted in the Pod'],
  ];
  const data = [[hdr(' ', PAPER), hdr('Agent Substrate (actors)', INK, WHITE), hdr('Agent Sandbox (Pods)', INK, WHITE)],
    ...rows.map((r, k) => [{ text: r[0], options: { bold: true, fill: { color: WHITE } } }, { text: r[1], options: { fill: { color: G } } }, { text: r[2], options: { fill: { color: B } } }])];
  s.addTable(data, { x: 0.6, y: 1.55, w: 12.1, colW: [2.3, 4.9, 4.9], rowH: 0.6, fontFace: HEAD, fontSize: 14, color: INK, border: { type: 'solid', color: INK, pt: 1 }, valign: 'middle', margin: 0.08 });
  notes(s, 25, 'GKE has two options. Agent Sandbox is a Pod per agent: right for always-on agents or GPUs. Substrate is for many stateful CPU agents that are mostly idle.');
}


{
  const s = slide(null, 'On GKE');
  title(s, 'Honest limits today');
  [[P, 'No GPU in actors', 'No device passthrough; gVisor cannot snapshot live CUDA contexts.'],
    [P, 'Actor-to-actor authz', 'Not built in yet. Use an authenticating proxy or app checks.'],
    [Y, 'Quotas and anti-DoS', 'Planned: per-atespace limits, API rate limits, egress bandwidth.'],
    [Y, 'Durability window', 'Async suspend can lose state if the node dies before upload.'],
    [B, 'Connections drop', 'DB and MCP sessions do not survive a suspend: reconnect.'],
    [B, 'Tooling sees workers', 'kubectl get pods shows workers, not agents. Trace per actor.']].forEach(([f, h, b], k) => card(s, 0.6 + (k % 3) * 4.1, 1.6 + Math.floor(k / 3) * 2.6, 3.8, 2.3, f, h, b, { hs: 20, bs: 16 }));
  notes(s, 25, 'Be honest about the edges: no GPUs inside actors, no built-in actor-to-actor authorization, quotas still planned, the async durability window, connections that drop on suspend, and your existing dashboards see workers, not agents.');
}

// ======================================================================= 06 · demo
{
  const s = slide('quote', 'Live demo');
  pune(s, 9.79);
  T(s, 'Live on GKE', { x: 1.5, y: 1.1, w: 6, h: 0.6, fontSize: 20, fontFace: MONO, bold: true, color: GBLUE });
  T(s, 'Your agent, live on GKE', { x: 1.5, y: 1.7, w: 6.0, h: 1.6, fontSize: 34, bold: true, objectName: '!!title' });
  T(s, 'First a starter, then phones out.', { x: 1.5, y: 3.45, w: 6.0, h: 0.9, fontSize: 18 });
  yolo(s, 2.2, 4.4, 2.9);
  notes(s, 10, 'Switch to the split screen: terminal with ./scripts/demo.sh on the left, dashboard on the right (press F).');
}
// %%DEMO_GAME%% -------------------------------------------------------------
{
  const s = slide('demo', 'Live demo');
  T(s, 'Starter: two coding agents, room for one', { x: 0.95, y: 0.85, w: 11, h: 0.7, fontSize: 30, bold: true, objectName: '!!title' });
  box(s, 1.0, 1.75, 4.6, 3.3, 'E3F4F9');
  T(s, '1 worker Pod (1 CPU)', { x: 1.15, y: 1.82, w: 4.3, h: 0.35, fontSize: 12, fontFace: MONO, bold: true });
  box(s, 1.3, 2.3, 1.85, 1.6, G); T(s, 'repo-\nworkbench-1\nstep 3', { x: 1.3, y: 2.3, w: 1.85, h: 1.6, align: 'center', valign: 'middle', fontSize: 12, fontFace: MONO, bold: true });
  box(s, 3.4, 2.3, 1.85, 1.6, PAPER, { dash: 'dash' }); T(s, 'repo-\nworkbench-2\nwaits', { x: 3.4, y: 2.3, w: 1.85, h: 1.6, align: 'center', valign: 'middle', fontSize: 12, fontFace: MONO, color: GREY });
  T(s, 'suspend one → the other runs → the first comes back at the same step', { x: 1.15, y: 4.1, w: 4.3, h: 0.8, fontSize: 12 });
  [['1', 'Create two actors: both SUSPENDED, still one Pod', Y], ['2', 'Resume #1, it works. #2: ResourceExhausted', B], ['3', 'Suspend #1 (sync), #2 runs on the same worker', G], ['4', '#1 again: resumes at step 3, files intact', Y], ['5', 'Credentials: placeholder → 401 → injected → actor JWT', P]].forEach(([n, t, f], k) => {
    box(s, 6.0, 1.75 + k * 0.68, 5.9, 0.58, f, { r: 0.1 }); num(s, n, 6.1, 1.82 + k * 0.68, 0.44);
    T(s, t, { x: 6.7, y: 1.75 + k * 0.68, w: 5.1, h: 0.58, valign: 'middle', fontSize: 13 });
  });
  T(s, 'Repo Workbench by Christian Posta / Solo.io · github.com/solo-io/substrate-book-src · kind on my laptop', { x: 1.0, y: 5.3, w: 10.5, h: 0.5, fontSize: 12, fontFace: MONO, color: GREY });
  notes(s, 0, '');
}
{
  const s = slide('demo', 'Live demo');
  T(s, 'DevFest Quest: scan to join', { x: 0.95, y: 0.85, w: 11, h: 0.7, fontSize: 30, bold: true, objectName: '!!title' });
  box(s, 1.0, 1.75, 3.9, 3.9, WHITE, { r: 0.12 });
  T(s, 'QR from\nscreen?admin=…\n(press Q)', { x: 1.0, y: 1.75, w: 3.9, h: 3.9, align: 'center', valign: 'middle', fontSize: 14, fontFace: MONO, color: GREY });
  [['1', 'Scan: no app, no login', Y], ['2', 'Join: name, pixel look, up to 3 interests', B], ['3', 'Pick a mission: people · selfies · chai · swag', G], ['4', 'Watch your agent play on the big screen and your phone', P]].forEach(([n, t, f], k) => {
    box(s, 5.4, 1.75 + k * 0.95, 6.2, 0.8, f, { r: 0.12 }); num(s, n, 5.55, 1.9 + k * 0.95, 0.5);
    T(s, t, { x: 6.2, y: 1.75 + k * 0.95, w: 5.3, h: 0.8, valign: 'middle', fontSize: 14 });
  });
  T(s, 'Your agent = one Agent Substrate actor in a gVisor sandbox on GKE. Look for the z: that means it is asleep, using 0 CPU.', { x: 1.0, y: 5.5, w: 10.2, h: 0.75, fontSize: 14, bold: true });
  notes(s, 30, '');
}
{
  const s = slide(null, 'Live demo');
  title(s, 'What is happening under the map');
  const n = (x, y, w, hh, f, h1, sub) => { box(s, x, y, w, hh, f); T(s, [{ text: h1, options: { bold: true, fontSize: 14, breakLine: true } }, { text: sub, options: { fontSize: 11, fontFace: MONO, color: GREY } }], { x: x + 0.1, y, w: w - 0.2, h: hh, align: 'center', valign: 'middle' }); };
  n(0.6, 1.6, 2.3, 1.1, WHITE, '📱 Your phone', 'join · missions');
  n(0.6, 3.0, 2.3, 1.1, WHITE, '🖥 Big screen', 'map + live stats');
  n(3.4, 2.2, 2.6, 1.3, Y, 'quest-game', 'GKE Deployment · the map');
  n(6.5, 1.6, 2.6, 1.1, B, 'atenet-router', 'resumes on a turn');
  n(6.5, 3.0, 2.6, 1.1, G, 'ate-api-server', 'create · suspend');
  box(s, 9.5, 1.5, 3.2, 2.7, 'E3F4F9');
  T(s, '8 gVisor workers\n~80 agents each', { x: 9.6, y: 1.55, w: 3.0, h: 0.7, fontSize: 12, fontFace: MONO, bold: true, align: 'center' });
  for (let k = 0; k < 12; k++) dot(s, k, 9.85 + (k % 6) * 0.45, 2.55 + Math.floor(k / 6) * 0.6, 0.32, stateFill(k % 4 ? 'B' : 'G'));
  arrow(s, 2.9, 2.15, 3.4, 2.6); arrow(s, 2.9, 3.55, 3.4, 3.1); arrow(s, 6.0, 2.6, 6.5, 2.15); arrow(s, 6.0, 3.1, 6.5, 3.55); arrow(s, 9.1, 2.15, 9.5, 2.3);
  [['A turn', 'The game server sends the agent what it can see; that request resumes it.', G], ['A walk', 'The agent picks a move; the avatar walks while the agent sleeps (suspended, 0 CPU).', B], ['A message', 'Someone swaps cards with you: it lands in your inbox and wakes your agent, like an A2A push.', Y]].forEach(([h, b, f], k) =>
    card(s, 0.6 + k * 4.1, 4.55, 3.9, 2.25, f, h, b, { hs: 18, bs: 14 }));
  notes(s, 25, '');
}
{
  const s = slide(null, 'Live demo');
  title(s, 'The demo, all on Google Cloud');
  const n = (x, y, w, hh, f, h1, sub) => { box(s, x, y, w, hh, f); T(s, [{ text: h1, options: { bold: true, fontSize: 14, breakLine: true } }, { text: sub, options: { fontSize: 11, fontFace: MONO, color: GREY } }], { x: x + 0.1, y, w: w - 0.2, h: hh, align: 'center', valign: 'middle' }); };
  n(0.6, 1.6, 2.4, 1.15, WHITE, '💻 My laptop', 'kubectl ate · demo.sh');
  n(0.6, 3.05, 2.4, 1.15, WHITE, 'Fleet driver', 'the "application"');
  box(s, 3.5, 1.4, 9.2, 4.1, 'E3F4F9');
  T(s, 'GKE Standard 1.37 · substrate-node-pool (c3-standard-4) · Dataplane V2', { x: 3.65, y: 1.45, w: 9, h: 0.35, fontFace: MONO, fontSize: 11, bold: true });
  n(3.75, 1.95, 2.6, 0.95, G, 'ate-api-server', 'Postgres state');
  n(3.75, 3.2, 2.6, 0.95, B, 'atenet-router', 'resumes on request');
  box(s, 6.7, 1.95, 5.75, 2.2, WHITE);
  T(s, 'WorkerPool "fleet": 8 warm gVisor workers → 12', { x: 6.85, y: 2.0, w: 5.5, h: 0.35, fontSize: 12, bold: true, fontFace: MONO });
  for (let k = 0; k < 8; k++) { box(s, 6.9 + k * 0.68, 2.5, 0.58, 0.75, PAPER, { r: 0.08 }); dot(s, k, 7.02 + k * 0.68, 2.7, 0.34, stateFill(k % 3 ? 'B' : 'G')); }
  T(s, '250 actors from one ActorTemplate, MEMORY fidelity', { x: 6.85, y: 3.45, w: 5.5, h: 0.5, fontSize: 12, fontFace: MONO, color: GREY });
  n(3.75, 4.4, 4.0, 0.9, P, 'atenet-egress', 'deny → allow → inject key');
  n(8.05, 4.4, 4.4, 0.9, WHITE, 'Secret devfest-secrets/gemini-api-key', 'read by the credential provider');
  n(0.6, 5.8, 3.0, 1.0, LAV, 'Cloud Storage', 'actor snapshots');
  n(3.85, 5.8, 2.8, 1.0, Y, 'Gemini API', 'the external call');
  n(6.9, 5.8, 2.8, 1.0, WHITE, 'Cloud Build → AR', 'agent image by digest');
  n(9.95, 5.8, 2.75, 1.0, WHITE, 'Cloud Monitoring', 'installer dashboards');
  arrow(s, 3.0, 2.2, 3.75, 2.4); arrow(s, 3.0, 3.6, 3.75, 3.65); arrow(s, 6.35, 3.65, 6.7, 3.45);
  arrow(s, 5.75, 5.3, 5.25, 5.8); arrow(s, 2.1, 5.5, 2.1, 5.8, { dash: 'dash' });
  notes(s, 20, 'What you are about to see: my laptop runs real kubectl ate commands and a small driver that plays the application. Everything else runs on Google Cloud: GKE, Cloud Storage for snapshots, Gemini behind the egress gateway, images from Cloud Build, and the Monitoring dashboards the installer created.');
}
{
  const s = slide('demo', 'Live demo');
  T(s, 'Seven beats', { x: 0.95, y: 0.85, w: 11, h: 0.7, fontSize: 30, bold: true, objectName: '!!title' });
  [['1', 'Kubernetes side', '8 warm worker Pods', G], ['2', '250 actors', 'the Pod count stays 8', B], ['3', 'One actor', 'state survives suspend; snapshot in Cloud Storage', Y], ['4', 'Traffic + burst', 'actors wake and sleep; the router parks', B],
    ['5', 'Scale', 'WorkerPool 8 → 12: a Kubernetes job', G], ['6', 'Zero trust', 'NXDOMAIN → placeholder → Gemini answers', P], ['7', 'Google Cloud', 'the Monitoring dashboards', Y]].forEach(([n, h, b, f], k) => {
    const x = 0.95 + (k % 2) * 5.3, y = 1.75 + Math.floor(k / 2) * 1.0;
    box(s, x, y, 5.1, 0.85, f, { r: 0.12 }); num(s, n, x + 0.15, y + 0.17, 0.5);
    T(s, [{ text: h + '  ', options: { bold: true, fontSize: 16 } }, { text: b, options: { fontSize: 13 } }], { x: x + 0.8, y, w: 4.2, h: 0.85, valign: 'middle' });
  });
  notes(s, 390, 'About seven minutes: ./scripts/demo.sh 1 to 7. 1: kubectl get pods, kubectl ate get workers. 2: create 250 actors; Pod count still 8. 3: counter-1 to 3, suspend --mode sync, show the snapshot URI and objects in Cloud Storage, curl again: count 4, naps 1, same boot id. 4: start traffic, then a burst of 40: waiting-at-router climbs, 503s stay at zero. 5: patch the WorkerPool to 12. 6: claude-40 calls Gemini: NXDOMAIN, then API key not valid (the placeholder reached Google), then a real answer with the injected key; /secrets finds nothing. 7: pause traffic, open Cloud Monitoring. If anything fails, unhide and play the backup video slide.');
}
{
  const s = slide('demo', 'Live demo');
  T(s, 'Backup: the project\'s own demo, 3 Claude Code agents on 2 worker Pods', { x: 0.95, y: 0.85, w: 11, h: 0.6, fontSize: 24, bold: true, objectName: '!!title' });
  const cover = 'data:image/jpeg;base64,' + require('fs').readFileSync(A('poster40.jpg')).toString('base64');
  s.addMedia({ type: 'video', path: A('multiplex-demo.mp4'), x: 1.3, y: 1.6, w: 5.86, h: 4.77, cover });
  card(s, 7.6, 1.6, 4.4, 1.5, G, 'Actor teleport', 'Each agent takes a turn owning a Pod, works, and lets go.', { bs: 14 });
  card(s, 7.6, 3.3, 4.4, 1.5, B, 'From ate.dev', 'Claude Code Multiplexing tutorial, 15 minutes on any cluster.', { bs: 14 });
  notes(s, 0, 'Hidden backup slide. Unhide and play if the live demo fails.');
}

// ======================================================================= close
{
  const s = slide(null, 'Close');
  title(s, 'On top: kagent decides what an agent does');
  box(s, 0.6, 1.55, 12.1, 2.1, G);
  T(s, 'kagent 1.0', { x: 0.85, y: 1.62, w: 3, h: 0.5, fontSize: 20, bold: true, color: '137333' });
  ['Users own conversations', 'Checkpoints and forks', 'Safe rollouts', 'Suspends at turn end', 'Bring your own harness', 'Access-checked A2A'].forEach((t, k) => pill(s, 0.85 + (k % 3) * 3.95, 2.2 + Math.floor(k / 3) * 0.7, 3.7, 0.55, WHITE, t, { fs: 14, bold: false }));
  box(s, 0.6, 3.85, 12.1, 1.0, LILAC);
  T(s, [{ text: 'Agent Substrate  ', options: { bold: true, color: PURPLE, fontSize: 18 } }, { text: 'decides where it runs: suspend and resume · sandbox · identity · egress' }], { x: 0.85, y: 3.85, w: 11.6, h: 1.0, valign: 'middle', fontSize: 14 });
  box(s, 0.6, 5.05, 12.1, 0.75, 'E3F4F9');
  T(s, [{ text: 'GKE  ', options: { bold: true, color: GBLUE, fontSize: 18 } }, { text: 'nodes · Pods · networking · storage · autoscaling' }], { x: 0.85, y: 5.05, w: 11.6, h: 0.75, valign: 'middle', fontSize: 14 });
  pill(s, 0.6, 6.1, 3.0, 0.6, INK, '$ kagent install', { mono: true, color: WHITE, fs: 15 });
  T(s, 'Also built on Substrate: Google\'s Agent Executor (AX), declarative Tasks with Workspaces.', { x: 3.85, y: 6.1, w: 8.85, h: 0.6, valign: 'middle', fontSize: 14 });
  notes(s, 25, 'Substrate does not know what a user or a conversation is, so it does not know when to suspend. That is kagent, 1.0 since KubeCon: it suspends at the end of a turn, handles rollouts and A2A. Google\'s Agent Executor is another layer on Substrate.');
}

{
  const s = slide(null, 'Close');
  title(s, 'Do you need this? Ask three questions');
  ['How idle?', 'How untrusted?', 'How much state per agent?'].forEach((q, k) => pill(s, 0.6 + k * 4.1, 1.6, 3.8, 0.9, [B, P, Y][k], q, { fs: 18 }));
  const list = (x, f, h, items) => {
    box(s, x, 2.9, 5.9, 3.9, f);
    T(s, [{ text: h, options: { bold: true, fontSize: 20, breakLine: true } }, ...items.map((t, k) => ({ text: t, options: { bullet: true, breakLine: k < items.length - 1 } }))], { x: x + 0.25, y: 3.05, w: 5.4, h: 3.6, fontSize: 16, paraSpaceAfter: 8 });
  };
  list(0.6, G, 'Good fit', ['Many agents, mostly idle', 'Untrusted or model-generated code', 'Stateful sessions: files, memory, tool state', 'One agent per user or per task, at scale']);
  list(6.8, WHITE, 'Plain Pods are probably fine', ['Agents busy nearly all the time', 'Trusted, stateless services', 'A handful of long-lived agents', 'You need GPUs in the sandbox, or features still marked future']);
  notes(s, 20, 'My rule of thumb. If your agents are mostly idle, run untrusted code and carry state, Substrate pays off. If not, plain Pods are the right answer, and that is fine.');
}

// =================================================================== 26 =====

{
  const s = slide(null, 'Close');
  title(s, 'Key takeaways');
  [[Y, 'Agents are idle 80 to 95% of the time. Stop paying for the waiting: suspend them.'],
    [B, 'Actors are rows, not Pods: many actors share a few warm workers; snapshots carry the state.'],
    [G, 'Zero trust: a sandbox per actor, default-deny egress, credentials injected outside.'],
    [P, 'On GKE: Standard 1.37+, one installer, size for active agents with Google\'s formula.'],
    [WHITE, 'Know the limits, put kagent or AX on top, and measure your own idle ratio.']].forEach(([f, t], k) => {
    num(s, k + 1, 0.6, 1.62 + k * 1.05, 0.55);
    box(s, 1.4, 1.55 + k * 1.05, 11.3, 0.8, f);
    T(s, t, { x: 1.6, y: 1.55 + k * 1.05, w: 10.9, h: 0.8, valign: 'middle', fontSize: 17 });
  });
  notes(s, 30, 'Five things to take home.');
}
{
  const s = slide('thanks', 'Close');
  pune(s, 9.79);
  T(s, 'Thank you.\nQuestions?', { x: 1.5, y: 0.95, w: 4.2, h: 1.9, fontSize: 44, bold: true, objectName: '!!title' });
  yolo(s, 5.3, 1.05, 2.4);
  T(s, [
    { text: 'Try it', options: { bold: true, breakLine: true, fontFace: HEAD, fontSize: 15 } },
    { text: 'ate.dev · tutorials · github.com/agent-substrate', options: { breakLine: true } },
    { text: 'GKE docs: about / install / design Agent Substrate', options: { breakLine: true } },
    { text: 'kagent.dev/substrate-calculator', options: { breakLine: true } },
    { text: 'Demo: github.com/<you>/devfest-fleet' },
  ], { x: 1.5, y: 3.05, w: 6.3, h: 1.75, fontSize: 13, fontFace: MONO, paraSpaceAfter: 4 });
  T(s, [
    { text: 'Built on the work of', options: { bold: true, breakLine: true, fontSize: 13 } },
    { text: 'Christian Posta (KubeCon NA 2026 talk and the book "Agent Substrate: From Pods to Sandboxes") · Mofi Rahman and Brandon Royal (Google Open Source Blog) · Abdel Sghiouar (platformengineering.org) · the Google Cloud GKE docs · ate.dev and its demos · Yolo by Nan Hockin (CC-BY-4.0).', options: { fontSize: 11 } },
  ], { x: 1.5, y: 4.95, w: 6.3, h: 1.9, color: '3C4043' });
  notes(s, 30, 'Q&A. After the talk: ./scripts/demo.sh reset.');
}

pres.writeFile({ fileName: OUT }).then(() => console.log('wrote', OUT));

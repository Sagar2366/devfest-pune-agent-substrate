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


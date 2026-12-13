// sprites.js: hand-drawn pixel art for DevFest Quest (no image assets except Yolo).
(function (root) {
  const SKIN = ['#ffdbac', '#f1c27d', '#e0ac69', '#c68642', '#8d5524'];
  const HAIR = ['#1b1b1b', '#3b2416', '#6a4423', '#a0522d', '#d4a017', '#5b5b5b', '#7b2d8b', '#c0392b'];
  const SHIRT = ['#4285F4', '#EA4335', '#FBBC04', '#34A853', '#ffffff', '#ff7043', '#26a69a', '#7e57c2', '#ec407a', '#212121'];
  const PANTS = ['#2c3e50', '#34495e', '#1a237e', '#4e342e', '#212121', '#546e7a'];
  // 8 x 12 pixel character, two walk frames (legs differ)
  const BODY = [
    '..hhhh..', '.hhhhhh.', '.hssssh.', '.sesses.', '..ssss..', '.cccccc.',
    'cccccccc', 's.cccc.s', '..cccc..', '..pppp..',
  ];
  const LEGS = [['..p..p..', '..k..k..'], ['.p....p.', '.k....k.']];
  function avatar(ctx, look, x, y, sc = 2, frame = 0, alpha = 1) {
    const [s, h, c, p] = look || [1, 0, 0, 0];
    const col = { h: HAIR[h % 8], s: SKIN[s % 5], e: '#111', c: SHIRT[c % 10], p: PANTS[p % 6], k: '#111' };
    ctx.globalAlpha = alpha;
    const rows = BODY.concat(LEGS[frame % 2]);
    const ox = Math.round(x - 4 * sc), oy = Math.round(y - 12 * sc);
    for (let r = 0; r < rows.length; r++) for (let q = 0; q < 8; q++) {
      const ch = rows[r][q]; if (ch === '.') continue;
      ctx.fillStyle = col[ch]; ctx.fillRect(ox + q * sc, oy + r * sc, sc, sc);
    }
    ctx.globalAlpha = 1;
  }

  // ---------------------------------------------------------------- the map
  function map(ctx, W, yolo) {
    const T = W.TILE, px = (n) => n * T;
    const rect = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(px(x)), Math.round(px(y)), Math.round(px(w)), Math.round(px(h))); };
    const text = (t, x, y, size, c, align = 'center', weight = 700) => { ctx.font = `${weight} ${size}px "Courier New", ui-monospace, monospace`; ctx.fillStyle = c; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(t, px(x), px(y)); };
    // hall checker
    for (let y = 0; y < W.H; y++) for (let x = 0; x < W.W; x++) rect(x, y, 1, 1, W.HALL.floor[(x + y) % 2]);
    // hall plants
    [[33, 12.6], [33, 21], [16.6, 35], [36.5, 35.5], [52.5, 27.5], [1, 21.5], [68.5, 13], [22.6, 21]].forEach(([x, y]) => plant(x, y));
    for (const z of W.ZONES) {
      const [x, y, w, h] = z.r;
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) rect(x + i, y + j, 1, 1, z.floor[(i + j) % 2]);
      // walls with a door gap
      const wall = '#15121f', t = 0.3;
      rect(x - t, y - t, w + 2 * t, t, wall); rect(x - t, y + h, w + 2 * t, t, wall); rect(x - t, y, t, h, wall); rect(x + w, y, t, h, wall);
      const [dx, dy] = z.door;
      if (dy <= y) rect(dx - 1.2, y - t - 0.05, 2.4, t + 0.1, z.floor[0]);
      else if (dy >= y + h) rect(dx - 1.2, y + h - 0.05, 2.4, t + 0.1, z.floor[0]);
      else if (dx <= x) rect(x - t - 0.05, dy - 1.2, t + 0.1, 2.4, z.floor[0]);
      else rect(x + w - 0.05, dy - 1.2, t + 0.1, 2.4, z.floor[0]);
      furnish(z);
    }
    function plant(x, y) { rect(x - 0.35, y + 0.1, 0.7, 0.55, '#8d5524'); rect(x - 0.55, y - 0.6, 1.1, 0.75, '#2e7d32'); rect(x - 0.3, y - 0.9, 0.6, 0.4, '#43a047'); }
    function sofa(x, y, w, c = '#26a69a') { rect(x, y, w, 0.9, c); rect(x, y - 0.35, w, 0.4, shade(c)); rect(x - 0.2, y - 0.2, 0.3, 1.1, shade(c)); rect(x + w - 0.1, y - 0.2, 0.3, 1.1, shade(c)); }
    function table(x, y, w = 1.6, h = 1) { rect(x, y, w, h, '#a1887f'); rect(x + 0.1, y + 0.1, w - 0.2, h - 0.25, '#bcaaa4'); }
    function shade(c) { const n = parseInt(c.slice(1), 16); const f = (v) => Math.max(0, Math.round(v * 0.75)); return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map(f).map((v) => v.toString(16).padStart(2, '0')).join('')}`; }
    function furnish(z) {
      const [x, y, w, h] = z.r;
      if (z.id === 'main') {
        rect(x + 4, y + 0.6, w - 8, 3.2, '#6d4c41'); rect(x + 4, y + 3.5, w - 8, 0.4, '#4e342e');
        rect(x + 8, y + 0.9, w - 16, 2.1, '#0e130f'); text('DevFest Pune', x + w / 2, y + 1.65, 22, '#61D76B');
        text('Idle by Design', x + w / 2, y + 2.5, 12, '#c8d3cb');
        rect(x + w / 2 - 0.6, y + 3.0, 1.2, 0.8, '#3e2723');
        for (let r = 0; r < 5; r++) for (let c = 0; c < 11; c++) { if (c === 5) continue; rect(x + 2.4 + c * 2.4, y + 6 + r * 2.2, 1.4, 0.8, '#7e57c2'); rect(x + 2.4 + c * 2.4, y + 6.7 + r * 2.2, 1.4, 0.25, '#5e35b1'); }
      }
      if (z.id === 'wsa' || z.id === 'wsb') {
        rect(x + 1, y + 0.6, w - 2, 1.2, '#eceff1'); text(z.id === 'wsa' ? 'Build with Gemini' : 'Flutter + Firebase', x + w / 2, y + 1.2, 11, '#37474f');
        for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { table(x + 1.3 + c * 5, y + 3.3 + r * 2.2, 3, 0.9); rect(x + 2.3 + c * 5, y + 3.1 + r * 2.2, 1, 0.5, '#455a64'); rect(x + 2.4 + c * 5, y + 3.15 + r * 2.2, 0.8, 0.35, '#64b5f6'); }
      }
      if (z.id === 'booths') {
        for (const b of W.BOOTHS) {
          rect(b.x, y + 1, 4.6, 5.6, '#efebe9'); rect(b.x, y + 1, 4.6, 1.3, b.color); text(b.label.toUpperCase(), b.x + 2.3, y + 1.65, 12, '#fff');
          rect(b.x + 0.4, y + 4.6, 3.8, 1.4, '#8d6e63'); rect(b.x + 0.4, y + 4.6, 3.8, 0.3, b.color);
          rect(b.x + 1.8, y + 2.8, 1, 1.2, '#455a64'); rect(b.x + 1.9, y + 2.9, 0.8, 0.8, b.color);
        }
      }
      if (z.id === 'photo') {
        rect(x + 0.8, y + 0.6, w - 1.6, 3.2, '#f8bbd0'); text('#DevFestPune', x + w / 2, y + 1.6, 16, '#ad1457'); text('📸 say cheese', x + w / 2, y + 2.8, 11, '#880e4f', 'center', 600);
        rect(x + w / 2 - 0.15, y + 7.2, 0.3, 2.2, '#212121'); rect(x + w / 2 - 0.6, y + 6.6, 1.2, 0.8, '#212121'); rect(x + w / 2 - 0.25, y + 6.75, 0.5, 0.5, '#90caf9');
        ctx.strokeStyle = '#fff59d'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(px(x + 2.5), px(y + 6.5), px(0.8), 0, 7); ctx.stroke();
      }
      if (z.id === 'lounge') {
        sofa(x + 1, y + 1.2, 4.5); sofa(x + w - 5.5, y + 1.2, 4.5, '#ef5350'); sofa(x + 1, y + h - 1.8, 4, '#ffca28'); sofa(x + w - 5, y + h - 1.8, 4, '#42a5f5');
        rect(x + w / 2 - 2, y + h / 2 - 1.6, 4, 3.6, '#2e7d32'); rect(x + w / 2 - 1.8, y + h / 2 - 1.4, 3.6, 3.2, '#388e3c');
        if (yolo && yolo.complete) ctx.drawImage(yolo, px(x + w / 2 - 1.7), px(y + h / 2 - 1.5), px(3.4), px(3.2));
        text('meet Yolo', x + w / 2, y + h / 2 + 2.4, 10, '#e8f5e9', 'center', 600);
        plant(x + 0.8, y + h / 2); plant(x + w - 0.8, y + h / 2);
      }
      if (z.id === 'chai') {
        rect(x + 1, y + 0.8, w - 2, 1.6, '#5d4037'); rect(x + 1, y + 0.8, w - 2, 0.4, '#ff7043'); text('☕ CUTTING CHAI · VADA PAV · MISAL', x + w / 2, y + 1.75, 12, '#fff3e0');
        for (let k = 0; k < 7; k++) { rect(x + 2 + k * 2.4, y + 2.6, 0.5, 0.6, '#fff8e1'); rect(x + 2.1 + k * 2.4, y + 2.75, 0.3, 0.3, '#a1662f'); }
        for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) { table(x + 2 + c * 4.4, y + 5 + r * 3, 2, 1.2); rect(x + 1.5 + c * 4.4, y + 5.3 + r * 3, 0.4, 0.5, '#6d4c41'); rect(x + 4.1 + c * 4.4, y + 5.3 + r * 3, 0.4, 0.5, '#6d4c41'); }
      }
      if (z.id === 'swag') {
        rect(x + 1, y + 0.8, w - 2, 1.4, '#311b92'); text('SWAG 🎁 STICKERS', x + w / 2, y + 1.5, 12, '#fff');
        for (let k = 0; k < 4; k++) { rect(x + 1.4 + k * 2.4, y + 3, 1.8, 1.4, ['#4285F4', '#EA4335', '#FBBC04', '#34A853'][k]); rect(x + 1.4 + k * 2.4, y + 3, 1.8, 0.3, '#fff'); }
        table(x + 1.5, y + 6, w - 3, 1.2);
      }
      if (z.id === 'help') {
        table(x + 2, y + 2.2, w - 4, 1.4); const g = ['#4285F4', '#EA4335', '#FBBC04', '#34A853'];
        g.forEach((c, k) => rect(x + 4 + k * 1.6, y + 0.7, 1.2, 1.1, c)); text('GDG', x + w / 2, y + 5, 16, '#e3f2fd'); text('ask us anything', x + w / 2, y + 6.2, 10, '#b3e5fc', 'center', 600);
      }
      if (z.id === 'entry') {
        table(x + 2, y + 2, w - 4, 1.4); text('REGISTRATION', x + w / 2, y + 1.2, 12, '#eeeeee');
        rect(x + w / 2 - 2.5, y + h - 2.2, 5, 1.4, '#c62828'); text('WELCOME', x + w / 2, y + h - 1.5, 12, '#fff');
        [['#4285F4', 2], ['#34A853', w - 3]].forEach(([c, ox]) => { rect(x + ox, y + 5, 1, 3.5, c); rect(x + ox + 0.2, y + 5.3, 0.6, 2.9, '#fff'); });
      }
    }
  }
  const api = { avatar, map, SKIN, HAIR, SHIRT, PANTS };
  if (typeof module !== 'undefined') module.exports = api; else root.SPRITES = api;
})(this);

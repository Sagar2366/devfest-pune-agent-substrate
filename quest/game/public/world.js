// world.js: the DevFest Pune venue, shared by the game server (Node) and the
// browser (screen + phone). Units are tiles; one tile is 20 px on the big screen.
(function (root) {
  const W = 70, H = 50, TILE = 20;
  // id, label, rect [x, y, w, h], floor colours, door [x, y] on the corridor side
  const ZONES = [
    { id: 'main',    label: 'MAIN HALL',         r: [2, 2, 30, 18],  floor: ['#4b3f7a', '#54478a'], door: [17, 20] },
    { id: 'wsa',     label: 'WORKSHOP A',        r: [34, 2, 16, 10], floor: ['#3e5c7a', '#456785'], door: [42, 12] },
    { id: 'wsb',     label: 'WORKSHOP B',        r: [52, 2, 16, 10], floor: ['#3e5c7a', '#456785'], door: [60, 12] },
    { id: 'booths',  label: 'SPONSOR BOOTHS',    r: [34, 14, 34, 12], floor: ['#6b5a3e', '#76644a'], door: [51, 26] },
    { id: 'photo',   label: 'PHOTO BOOTH',       r: [2, 23, 14, 11], floor: ['#7a3e5c', '#854567'], door: [9, 22] },
    { id: 'lounge',  label: 'COMMUNITY LOUNGE',  r: [18, 23, 14, 11], floor: ['#3e7a55', '#458560'], door: [25, 22] },
    { id: 'chai',    label: 'CHAI & VADA PAV',   r: [2, 37, 20, 11], floor: ['#7a5a3e', '#856549'], door: [12, 36] },
    { id: 'swag',    label: 'SWAG DESK',         r: [24, 37, 12, 11], floor: ['#5c3e7a', '#674585'], door: [30, 36] },
    { id: 'help',    label: 'GDG HELP DESK',     r: [38, 29, 14, 8],  floor: ['#3e6b7a', '#457685'], door: [45, 28] },
    { id: 'entry',   label: 'ENTRANCE',          r: [54, 29, 14, 19], floor: ['#5a5a5a', '#646464'], door: [53.4, 38] },
  ];
  // the open corridor everyone walks through between rooms
  const HALL = { floor: ['#2e2a40', '#332e47'] };
  // booth stands inside SPONSOR BOOTHS (swag hunt visits them)
  const BOOTHS = [
    { id: 'cloud',    label: 'Cloud',    x: 37, color: '#4285F4' },
    { id: 'android',  label: 'Android',  x: 42.5, color: '#34A853' },
    { id: 'flutter',  label: 'Flutter',  x: 48, color: '#42A5F5' },
    { id: 'firebase', label: 'Firebase', x: 53.5, color: '#FBBC04' },
    { id: 'gemini',   label: 'Gemini',   x: 59, color: '#A142F4' },
    { id: 'web',      label: 'Web',      x: 64.5, color: '#EA4335' },
  ];
  const INTERESTS = ['Kubernetes', 'AI agents', 'Gemini', 'Android', 'Flutter', 'Firebase', 'Web', 'Cloud', 'Security', 'Open source', 'Kotlin', 'Go'];
  const MISSIONS = {
    people: { label: 'Find my people', emoji: '🤝', goal: 3, blurb: 'Swap business cards with 3 people who share your interests.' },
    selfie: { label: 'Selfie squad',   emoji: '📸', goal: 3, blurb: 'Take selfies with 3 attendees at the photo booth.' },
    chai:   { label: 'Chai run',       emoji: '☕', goal: 2, blurb: 'Get chai and vada pav, then share it in the lounge.' },
    swag:   { label: 'Swag hunt',      emoji: '🎁', goal: 4, blurb: 'Collect stickers from 4 sponsor booths.' },
  };
  const zone = (id) => ZONES.find((z) => z.id === id);
  // A free standing spot inside a zone (keeps a margin from the walls)
  function spot(id, rnd = Math.random) {
    const z = zone(id); const [x, y, w, h] = z.r;
    if (id === 'booths') return [x + 2 + rnd() * (w - 4), y + 7.5 + rnd() * 3];
    if (id === 'main') return [x + 2 + rnd() * (w - 4), y + 7 + rnd() * (h - 9)];
    return [x + 1.5 + rnd() * (w - 3), y + 2.5 + rnd() * (h - 4)];
  }
  function boothSpot(bid, rnd = Math.random) { const b = BOOTHS.find((x) => x.id === bid); return [b.x + 1 + rnd() * 1.5, 22.5 + rnd() * 1.5]; }
  function zoneAt(x, y) { return (ZONES.find((z) => x >= z.r[0] && x < z.r[0] + z.r[2] && y >= z.r[1] && y < z.r[1] + z.r[3]) || { id: 'hall' }).id; }
  // Walk: leave through my door, cross the hall, enter through theirs.
  function route(from, to) {
    const a = zoneAt(from[0], from[1]), b = zoneAt(to[0], to[1]);
    const pts = [from];
    if (a !== b) {
      if (a !== 'hall') pts.push(zone(a).door.slice());
      if (b !== 'hall') pts.push(zone(b).door.slice());
    }
    pts.push(to);
    return pts;
  }
  const dist = (p) => { let d = 0; for (let i = 1; i < p.length; i++) d += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return d; };
  const api = { W, H, TILE, ZONES, HALL, BOOTHS, INTERESTS, MISSIONS, zone, spot, boothSpot, zoneAt, route, dist, SPEED: 4.5 /* tiles per second */ };
  if (typeof module !== 'undefined') module.exports = api; else root.WORLD = api;
})(this);

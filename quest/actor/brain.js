// brain.js: one attendee's agent. Runs INSIDE its Agent Substrate actor
// (gVisor sandbox). Everything it knows lives in this process's memory, and
// survives because the ActorTemplate uses SNAPSHOT_FIDELITY_MEMORY.
//
// Each request is one "turn": the game server sends what the agent can see
// (its spot, a sample of people, an inbox of things that happened to it), the
// agent decides what to do next, and the game server suspends it again.
'use strict';

const MISSIONS = {
  people: { goal: 3 }, selfie: { goal: 3 }, chai: { goal: 2 }, swag: { goal: 4 },
};
const BOOTHS = ['cloud', 'android', 'flutter', 'firebase', 'gemini', 'web'];

function create() {
  return {
    id: null, name: null, interests: [], born: Date.now(),
    cards: [], selfies: [], stickers: [], chai: 0,
    mission: null, plan: [], done: [],
    turns: 0, naps: 0, lastTick: Date.now(), lastSleepMs: 0,
    log: [],
    bootId: Math.random().toString(36).slice(2, 8), // same for everyone from one golden snapshot
  };
}

// Frozen while suspended: the first tick after a restore sees the gap.
function tick(s, now = Date.now()) {
  const gap = now - s.lastTick; s.lastTick = now;
  if (gap > 2000) { s.naps++; s.lastSleepMs = gap; }
}

const pick = (a, rnd = Math.random) => a[Math.floor(rnd() * a.length)];
const say = (s, text) => { s.log.push({ t: Date.now(), text }); if (s.log.length > 30) s.log.shift(); return text; };
const overlap = (a, b) => a.filter((x) => b.includes(x));

const HELLO = [
  (o, i) => `Hi ${o}! You're into ${i} too? Let's swap cards.`,
  (o, i) => `${o}, a fellow ${i} fan! Card?`,
  (o, i) => `Met ${o}. We talked ${i} for a minute. Cards swapped.`,
  (o, i) => `${o} and I both love ${i}. Adding them to my people.`,
];
const SELFIE = [(o) => `Selfie with ${o} at the photo booth! 📸`, (o) => `${o} and I, now in pixel form. 📸`, (o) => `Cheese! Selfie with ${o}.`];

function publicView(s) {
  return {
    name: s.name, interests: s.interests, cards: s.cards, selfies: s.selfies, stickers: s.stickers, chai: s.chai,
    mission: s.mission && { type: s.mission.type, progress: s.mission.progress, goal: s.mission.goal },
    done: s.done, turns: s.turns, naps: s.naps, lastSleepMs: s.lastSleepMs, bootId: s.bootId, log: s.log.slice(-8),
  };
}

// ctx: { me: {zone, spot, booth}, people: [{id, name, interests, zone}], inbox: [...], mission?: type, init?: {...} }
function turn(s, ctx) {
  tick(s);
  s.turns++;
  if (ctx.init && !s.id) { Object.assign(s, { id: ctx.init.id, name: ctx.init.name, interests: ctx.init.interests }); say(s, `Hi, I'm ${s.name}'s agent. I live in a sandbox on GKE and nap a lot.`); }
  if (ctx.mission && (!s.mission || s.mission.type !== ctx.mission)) {
    s.mission = { type: ctx.mission, goal: MISSIONS[ctx.mission].goal, progress: 0, met: [] };
    s.plan = ctx.mission === 'swag' ? BOOTHS.slice().sort(() => Math.random() - 0.5).slice(0, 4) : [];
    say(s, { people: 'On it: finding your people.', selfie: 'Heading to the photo booth.', chai: 'Chai run! Back soon.', swag: 'Swag hunt: four booths, here I go.' }[ctx.mission]);
  }
  // 1. Things that happened while I slept (A2A-style messages from other agents)
  for (const ev of ctx.inbox || []) {
    if (ev.type === 'met' && ev.kind === 'card' && !s.cards.find((c) => c.id === ev.with.id)) {
      s.cards.push({ id: ev.with.id, name: ev.with.name, interests: ev.with.interests });
      const common = overlap(s.interests, ev.with.interests);
      say(s, pick(HELLO)(ev.with.name, common[0] || pick(ev.with.interests)));
      if (s.mission?.type === 'people') s.mission.progress++;
    }
    if (ev.type === 'met' && ev.kind === 'selfie' && !s.selfies.find((c) => c.id === ev.with.id)) {
      s.selfies.push({ id: ev.with.id, name: ev.with.name, look: ev.with.look });
      say(s, pick(SELFIE)(ev.with.name));
      if (s.mission?.type === 'selfie') s.mission.progress++;
    }
    if (ev.type === 'arrived' && s.mission?.type === 'chai') {
      if (ev.zone === 'chai' && s.mission.progress === 0) { s.chai++; s.mission.progress = 1; say(s, 'One cutting chai and a vada pav. Heading to the lounge.'); }
      else if (ev.zone === 'lounge' && s.mission.progress === 1) { s.mission.progress = 2; say(s, 'Chai shared in the community lounge. ☕'); }
    }
    if (ev.type === 'arrived' && s.mission?.type === 'swag' && ev.booth && s.plan[0] === ev.booth) {
      s.plan.shift(); s.stickers.push(ev.booth); s.mission.progress++;
      say(s, `Got the ${ev.booth} sticker! ${s.mission.goal - s.mission.progress} to go.`);
    }
  }
  // 2. Mission done?
  if (s.mission && s.mission.progress >= s.mission.goal) {
    s.done.push(s.mission.type);
    say(s, `Mission complete: ${s.mission.type === 'people' ? 'found my people' : s.mission.type === 'selfie' ? 'selfie squad' : s.mission.type === 'chai' ? 'chai run' : 'swag hunt'}! 🎉`);
    s.mission = null;
    return { action: { type: 'idle' }, done: true, view: publicView(s) };
  }
  if (!s.mission) return { action: { type: 'idle' }, view: publicView(s) };

  // 3. Decide the next move
  const m = s.mission, me = ctx.me || {}, people = (ctx.people || []).filter((p) => p.id !== s.id);
  let action = { type: 'idle' };
  if (m.type === 'people' || m.type === 'selfie') {
    if (m.type === 'selfie' && me.zone !== 'photo' && !m.atBooth) { m.atBooth = true; action = { type: 'move', zone: 'photo' }; }
    else {
      const have = new Set((m.type === 'people' ? s.cards : s.selfies).map((c) => c.id).concat(m.met));
      const fresh = people.filter((p) => !have.has(p.id));
      const best = fresh.filter((p) => overlap(s.interests, p.interests).length).sort((a, b) => (b.zone === me.zone) - (a.zone === me.zone));
      const target = (m.type === 'people' ? best[0] : null) || (m.type === 'selfie' ? fresh.find((p) => p.zone === 'photo') : null) || pick(fresh);
      if (target) { m.met.push(target.id); action = { type: 'meet', target: target.id, kind: m.type === 'people' ? 'card' : 'selfie' }; }
      else action = { type: 'move', zone: pick(['lounge', 'booths', 'main', 'chai', 'wsa', 'wsb']) };
    }
  } else if (m.type === 'chai') action = { type: 'move', zone: m.progress === 0 ? 'chai' : 'lounge' };
  else if (m.type === 'swag') action = { type: 'move', zone: 'booths', booth: s.plan[0] };
  return { action, view: publicView(s) };
}

module.exports = { create, turn, tick, publicView };

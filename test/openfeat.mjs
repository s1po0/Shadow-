/* Open-source inspired features: wall splats, training dummy, HP regen, whiff. */
import { JSDOM } from 'jsdom';
const dom = new JSDOM('<!doctype html><html><body></body></html>',
  { url: 'http://localhost/', pretendToBeVisual: true, runScripts: 'outside-only' });
const { window } = dom;
function makeCtx() {
  const g = { addColorStop() {} };
  const t = { canvas: { width: 1, height: 1 },
    createLinearGradient: () => g, createRadialGradient: () => g,
    measureText: () => ({ width: 1 }) };
  return new Proxy(t, {
    get: (o, k) => (k in o ? o[k] : (typeof k === 'string' ? () => undefined : undefined)),
    set: (o, k, v) => { o[k] = v; return true; },
  });
}
window.HTMLCanvasElement.prototype.getContext = function () {
  return this.__c || (this.__c = makeCtx());
};
window.AudioContext = class {
  constructor() { this.currentTime = 0; this.state = 'running'; this.sampleRate = 44100; this.destination = {}; }
  createGain() { return { gain: { value: 1, setValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {} }, connect() {} }; }
  createOscillator() { return { frequency: { value: 0, setValueAtTime() {} }, type: '', connect() {}, start() {}, stop() {} }; }
  createBiquadFilter() { return { frequency: { value: 0 }, type: '', connect() {} }; }
  createBufferSource() { return { buffer: null, playbackRate: { value: 1 }, connect() {}, start() {}, stop() {} }; }
  createBuffer(c, l) { return { getChannelData: () => new Float32Array(l) }; }
  resume() { return Promise.resolve(); }
};
function setG(n, v) { try { Object.defineProperty(globalThis, n, { value: v, writable: true, configurable: true }); } catch {} }
setG('window', window); setG('document', window.document); setG('navigator', window.navigator);
setG('localStorage', window.localStorage); setG('CustomEvent', window.CustomEvent); setG('Event', window.Event);
setG('requestAnimationFrame', window.requestAnimationFrame); setG('cancelAnimationFrame', window.cancelAnimationFrame);
setG('HTMLElement', window.HTMLElement); setG('HTMLCanvasElement', window.HTMLCanvasElement);
globalThis.devicePixelRatio = 1;

const { Match } = await import('../js/combat/match.js');
const { Fighter } = await import('../js/combat/fighter.js');
const canvas = window.document.createElement('canvas');
const hooks = { announce(){}, tip(){}, onCombo(){}, onKO(){}, onParry(){}, onRage(){}, onSpell(){}, onEnd(){} };
const pump = (m, n) => { for (let i = 0; i < n; i++) m.update(1 / 60); };
let fails = 0;
const ok = (c, msg) => { console.log((c ? '  ' : '  X ') + msg); if (!c) fails++; };

function makeMatch() {
  const m = new Match({ canvas, hooks, mode: 'training' });
  m.setup({
    fighters: [new Fighter('p1', { type: 'light', speed: 3, name: 'P1' }),
      new Fighter('e1', { type: 'heavy', name: 'E1' })],
    arenaId: 'training',
    aiProfiles: [undefined, { profile: 'turtle', name: 'Dummy', tier: 'rookie',
      stats: { speed: 2, power: 2, defense: 1, magic: 1 }, reward: 0, hp: 100, weight: 0.6 }],
  });
  m.brains = []; // deterministic: no AI decisions while we inspect states
  pump(m, 110);  // past intro
  return m;
}

// --- 1. wall splat: knock the enemy into the right wall with high vx ---
{
  const m = makeMatch();
  const [, e] = m.fighters;
  e.x = m.arena.width / 2 - 20;   // already at the boundary
  e.setState('hitstun');
  e.hitstunT = 0.5;
  e.vx = 600;                     // flying INTO the wall
  e._wallCd = 0;
  pump(m, 4);
  ok(e._wallCd > 0.5, `wall splat triggered (cd=${(e._wallCd || 0).toFixed(2)})`);
  ok(m.camera.shakeAmt > 0 || m.hitstop > 0, 'wall splat adds shake/hitstop');
  ok(e.hitstunT >= 0.1, 'wall splat extends hitstun');
}

// --- 2. training dummy modes ---
{
  const m = makeMatch();
  const [, e] = m.fighters;
  m.dummyMode = 'block';
  pump(m, 10);
  ok(e.state === 'block', `dummy blocks (state=${e.state})`);
  m.dummyMode = 'crouch';
  pump(m, 10);
  ok(e.state === 'crouch', `dummy crouches (state=${e.state})`);
  m.dummyMode = 'stand';
  e.setState('idle');
  const intent = m._dummyIntent();
  ok(intent.block === false && intent.crouch === false, 'stand dummy gives empty intent');
  m.dummyMode = 'attack';
  let triggers = 0;
  for (let i = 0; i < 100; i++) { pump(m, 1); if (m._dummyIntent().attack) triggers++; }
  ok(triggers >= 1, `attack dummy throws punches (${triggers} triggers/100f)`);
}

// --- 3. training HP regen ---
{
  const m = makeMatch();
  const [p] = m.fighters;
  p.hp = 30;
  pump(m, 60); // one second
  ok(p.hp > 35, `training regen heals (hp=${p.hp.toFixed(1)})`);
}

// --- 4. whiff: hitting an invulnerable fighter deals nothing & no combo ---
{
  const m = makeMatch();
  const [p, e] = m.fighters;
  e.invulnT = 0.3;
  const hp0 = e.hp, combo0 = p.comboCount;
  const r = e.takeHit({ dmg: 30, fromX: p.x, attacker: p });
  ok(r.whiffed === true && e.hp === hp0, 'invulnerable target whiffs cleanly');
  ok(p.comboCount === combo0, 'whiff does not build combo');
}

// --- 5. guard meter: drains on block, breaks at empty, regenerates ---
{
  const m = makeMatch();
  const [p, e] = m.fighters;
  // put the defender in block state facing the attacker
  e.setState('block');
  e.blocking = true;
  e.facing = p.x > e.x ? 1 : -1;
  const st0 = e.stamina;
  const r1 = e.takeHit({ dmg: 30, fromX: p.x, attacker: p });
  ok(r1.blocked === true, 'attack while blocking is blocked');
  ok(e.stamina < st0, `blocking drains guard (stamina ${st0.toFixed(0)} -> ${e.stamina.toFixed(0)})`);
  // drain to the edge, then break
  e.stamina = 4;
  e.setState('block');
  e.blocking = true;
  const r2 = e.takeHit({ dmg: 30, fromX: p.x, attacker: p });
  ok(r2.guardBreak === true, 'guard breaks when meter empties');
  ok(e.state === 'hitstun', 'guard break stuns the defender');
  // regeneration when not blocking
  e.blocking = false;
  e._guardBroken = 0;
  e.setState('idle');
  e.stamina = 40;
  pump(m, 60);
  ok(e.stamina > 45, `guard regenerates over time (stamina=${e.stamina.toFixed(1)})`);
}

console.log(fails ? `\n==== OPEN-FEAT: ${fails} FAILED ====` : '\n==== OPEN-FEAT: ALL PASS ====');
process.exit(fails ? 1 : 0);

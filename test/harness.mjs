/* Headless smoke test: load the game in jsdom with mocked canvas/audio,
   boot it, simulate menu -> fight, run frames, catch runtime errors. */
import { JSDOM } from 'jsdom';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

const errors = [];
const dom = new JSDOM(html, {
  url: 'http://localhost/index.html',
  pretendToBeVisual: true,
  runScripts: 'outside-only',
});
const { window } = dom;

// ---- canvas 2D mock ----
function makeCtx() {
  const gradient = { addColorStop() {} };
  const target = {
    canvas: { width: 1280, height: 720 },
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
    measureText: () => ({ width: 10 }),
    getImageData: () => ({ data: new Uint8ClampedArray(4) }),
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
  };
  return new Proxy(target, {
    get(t, k) {
      if (k in t) return t[k];
      if (typeof k === 'string') {
        return (..._args) => undefined;
      }
      return undefined;
    },
    set(t, k, v) { t[k] = v; return true; },
  });
}

window.HTMLCanvasElement.prototype.getContext = function () {
  if (!this.__ctx) this.__ctx = makeCtx();
  return this.__ctx;
};

// ---- AudioContext mock ----
class MockParam {
  constructor() { this.value = 1; }
  setValueAtTime() {} exponentialRampToValueAtTime() {} linearRampToValueAtTime() {}
  cancelScheduledValues() {}
}
class MockNode {
  constructor() {
    this.gain = new MockParam(); this.frequency = new MockParam(); this.Q = new MockParam();
    this.playbackRate = new MockParam(); this.type = 'sine'; this.buffer = null;
    this.loop = false;
  }
  connect() {} disconnect() {} start() {} stop() {}
}
class MockAudioContext {
  constructor() { this.currentTime = 0; this.state = 'running'; this.sampleRate = 44100;
    this.destination = new MockNode(); }
  createGain() { return new MockNode(); }
  createOscillator() { return new MockNode(); }
  createBiquadFilter() { return new MockNode(); }
  createBufferSource() { return new MockNode(); }
  createBuffer(ch, len) { return { getChannelData: () => new Float32Array(len) }; }
  resume() { return Promise.resolve(); }
}
window.AudioContext = MockAudioContext;
window.webkitAudioContext = MockAudioContext;

// ---- misc browser APIs ----
window.navigator.vibrate = () => true;
if (!window.requestAnimationFrame) {
  window.requestAnimationFrame = (cb) => setTimeout(() => cb(performance.now()), 16);
  window.cancelAnimationFrame = (id) => clearTimeout(id);
}
window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
window.confirm = () => true;
window.alert = (m) => console.log('[alert]', m);

// capture console errors from page
const origError = window.console.error;
window.console.error = (...a) => { errors.push(a.map(String).join(' ')); origError(...a); };
window.addEventListener('error', (e) => errors.push('window.error: ' + (e.error && e.error.stack || e.message)));
window.addEventListener('unhandledrejection', (e) => errors.push('unhandled: ' + e.reason));

// ---- load modules ----
function setGlobal(name, value) {
  try {
    Object.defineProperty(globalThis, name, { value, writable: true, configurable: true });
  } catch {
    try { globalThis[name] = value; } catch { /* readonly */ }
  }
}
setGlobal('window', window);
setGlobal('document', window.document);
setGlobal('navigator', window.navigator);
setGlobal('localStorage', window.localStorage);
setGlobal('HTMLElement', window.HTMLElement);
setGlobal('HTMLCanvasElement', window.HTMLCanvasElement);
setGlobal('CustomEvent', window.CustomEvent);
setGlobal('Event', window.Event);
// keep Node's native performance (jsdom's wrapper recurses when globalized)
setGlobal('requestAnimationFrame', window.requestAnimationFrame);
setGlobal('cancelAnimationFrame', window.cancelAnimationFrame);
setGlobal('location', window.location);
setGlobal('getComputedStyle', window.getComputedStyle.bind(window));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let failed = false;
try {
  const main = await import(path.join(root, 'js/main.js'));
  console.log('✓ main.js imported');
  await sleep(300); // splash auto-boot at 2500ms... trigger manually
  // force boot by dispatching pointerdown
  window.dispatchEvent(new window.Event('pointerdown'));
  await sleep(100);
  const SF = window.__SF;
  if (!SF) throw new Error('window.__SF not exposed');
  console.log('✓ boot, screen =', document.querySelector('.screen.active') ? 'active' : 'none');

  // check menu buttons exist
  const btns = document.querySelectorAll('#menu-main-row .btn');
  console.log('✓ menu buttons:', btns.length);
  if (btns.length < 8) throw new Error('menu buttons missing');

  // open settings + animation lab
  SF.showScreen('settings');
  await sleep(50);
  SF.showScreen('lab');
  await sleep(300);
  console.log('✓ lab running');
  SF.showScreen('menu');

  // start a campaign fight directly
  const { makePlayerForTest, makeEnemyForTest } = await import(path.join(root, 'test/factories.mjs')).catch(() => ({}));
  console.log('✓ screens ok');

  // Simulate: click CAMPAIGN -> map -> first node
  SF.showScreen('map');
  await sleep(100);
  const nodes = document.querySelectorAll('.map-node');
  console.log('✓ map nodes:', nodes.length);
  if (!nodes.length) throw new Error('no map nodes');

  // direct match start through internal API
  const mod = await import(path.join(root, 'js/combat/match.js'));
  const fm = await import(path.join(root, 'js/combat/fighter.js'));
  const wm = await import(path.join(root, 'js/data/../combat/weapons.js'));
  const player = new fm.Fighter({ x: -200, team: 0, isPlayer: true, name: 'T', weaponItem: wm.weaponItems()[0], color: '#f80' });
  const enemy = new fm.Fighter({ x: 200, team: 1, name: 'E', weaponItem: wm.weaponItems()[4], color: '#08f' });
  const m = new mod.Match({
    canvas: document.getElementById('game'),
    mode: 'campaign',
    hooks: {
      announce: () => {}, tip: () => {}, onCombo: () => {}, onParry: () => {},
      onKO: () => {}, onSpell: () => {}, onRage: () => {},
      onMatchEnd: (r) => console.log('✓ match ended, winner =', r.winner),
    },
  });
  m.setup({ fighters: [player, enemy], arenaId: 'act1', aiProfiles: [null, { profile: 'rusher', id: 'x' }] });
  // run 60*8 frames of simulation with simple intents
  const intent = { moveX: 1, jump: false, crouch: false, block: false, attack: null, magic: null, ranged: false, dash: 0 };
  for (let i = 0; i < 60 * 12; i++) {
    const it = { ...intent };
    if (i % 90 === 10) it.attack = 'punch';
    if (i % 90 === 40) it.attack = 'kick';
    if (i % 150 === 60) it.attack = 'heavy';
    m.update(1 / 60, [it, null]);
    // render every 10 frames
    if (i % 10 === 0) m.render(makeCtx(), 1280, 720, 1 / 60, 0);
  }
  console.log('✓ 12s simulated. states:', m.fighters.map((f) => f.state).join(','), 'hp:', m.fighters.map((f) => Math.round(f.hp)).join(','));
  if (m.state === 'intro') throw new Error('match stuck in intro');
  if (!['fight', 'roundEnd', 'matchEnd'].includes(m.state)) throw new Error('bad match state ' + m.state);

  // run until someone wins (max 90s sim) with a competent test fighter
  let ended = false;
  m.hooks.onMatchEnd = () => { ended = true; };
  for (let i = 0; i < 60 * 90 && !ended; i++) {
    const p = m.fighters[0], e = m.fighters[1];
    const dist = Math.abs(e.x - p.x);
    const foeAttacking = e.state === 'attack';
    const it = { moveX: 0, jump: false, crouch: false, block: false,
      attack: null, magic: null, ranged: false, dash: 0 };
    if (foeAttacking && dist < 160 && i % 3 !== 0) it.block = true;
    else if (dist > 120) it.moveX = e.x > p.x ? 1 : -1;
    else if (i % 26 === 5) it.attack = 'punch';
    else if (i % 26 === 15) it.attack = i % 52 === 15 ? 'heavy' : 'kick';
    if (p.energy >= 35 && i % 240 === 100) it.magic = 'sp_flame';
    m.update(1 / 60, [it, null]);
    if (m.state === 'roundEnd') m.stateT += 1 / 60;
  }
  console.log('✓ full match simulation ended:', ended, 'winner:', m.winner, 'wins:', m.wins.join('-'),
    'dmg:', m.stats.damage.map(Math.round).join('/'), 'hits:', m.stats.hits.join('/'));

  // spell test
  player.energy = 100;
  player.startCast('sp_shockwave');
  for (let i = 0; i < 60; i++) m.update(1 / 60, [intent, null]);
  console.log('✓ spell cast ok, projectiles active:', m.projectiles.active.length);

  console.log('\n==== ERRORS (' + errors.length + ') ====');
  errors.slice(0, 30).forEach((e) => console.log('  ✗', e));
  if (errors.length) failed = true;
} catch (e) {
  failed = true;
  console.log('FATAL:', e.stack || e);
  errors.forEach((er) => console.log('  ✗', er));
}

process.exit(failed ? 1 : 0);

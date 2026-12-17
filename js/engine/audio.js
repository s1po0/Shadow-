/* WebAudio synthesized SFX + procedural music. No external audio files. */
import { loadSave } from './save.js';

let ctx = null;
let masterSfx, masterMusic, masterBus;
let musicTimer = 0;
let musicStep = 0;
let currentTrack = null;
let ambNodes = null;
let started = false;
const vol = { sfx: 0.9, music: 0.7 };

function ensureCtx() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  masterBus = ctx.createGain();
  masterSfx = ctx.createGain();
  masterMusic = ctx.createGain();
  masterSfx.gain.value = vol.sfx;
  masterMusic.gain.value = vol.music;
  masterSfx.connect(masterBus);
  masterMusic.connect(masterBus);
  masterBus.connect(ctx.destination);
  return ctx;
}

export function initAudio() {
  if (started) return;
  started = true;
  const kick = () => {
    ensureCtx();
    if (ctx && ctx.state === 'suspended') ctx.resume();
    window.removeEventListener('pointerdown', kick);
    window.removeEventListener('keydown', kick);
  };
  window.addEventListener('pointerdown', kick);
  window.addEventListener('keydown', kick);
}

export function setVolumes(sfx, music) {
  vol.sfx = sfx; vol.music = music;
  if (masterSfx) masterSfx.gain.value = sfx;
  if (masterMusic) masterMusic.gain.value = music;
}

/* ---------- helpers ---------- */
function env(g, t0, a, peak, d, sustain = 0) {
  g.gain.cancelScheduledValues(t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + a);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, sustain || 0.0001), t0 + a + d);
}

function noiseBuffer(dur = 1) {
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

function playNoise({ dur = 0.2, type = 'bandpass', freq = 1000, q = 1, peak = 0.5, rate = 1, when = 0 }) {
  const t0 = ctx.currentTime + when;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(Math.max(dur, 0.05));
  src.playbackRate.value = rate;
  const f = ctx.createBiquadFilter();
  f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain();
  env(g, t0, 0.005, peak, dur);
  src.connect(f); f.connect(g); g.connect(masterSfx);
  src.start(t0); src.stop(t0 + dur + 0.05);
}

function playTone({ freq = 440, endFreq = null, dur = 0.2, type = 'sine', peak = 0.4, when = 0, dest = null }) {
  const t0 = ctx.currentTime + when;
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (endFreq) o.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
  const g = ctx.createGain();
  env(g, t0, 0.004, peak, dur);
  o.connect(g);
  g.connect(dest || masterSfx);
  o.start(t0); o.stop(t0 + dur + 0.05);
}

/* ---------- SFX library ---------- */
const sfxTable = {
  swish() { playNoise({ dur: 0.13, type: 'bandpass', freq: 2600, q: 1.4, peak: 0.32, rate: 1.4 }); },
  swishHeavy() { playNoise({ dur: 0.2, type: 'bandpass', freq: 1500, q: 1.1, peak: 0.45, rate: 0.8 }); },
  hit() {
    playTone({ freq: 190, endFreq: 60, dur: 0.14, type: 'triangle', peak: 0.6 });
    playNoise({ dur: 0.1, type: 'lowpass', freq: 1400, peak: 0.5 });
  },
  hitHeavy() {
    playTone({ freq: 130, endFreq: 42, dur: 0.24, type: 'sawtooth', peak: 0.65 });
    playNoise({ dur: 0.18, type: 'lowpass', freq: 900, peak: 0.6 });
  },
  block() {
    playTone({ freq: 880, endFreq: 640, dur: 0.08, type: 'square', peak: 0.25 });
    playNoise({ dur: 0.07, type: 'highpass', freq: 3000, peak: 0.3 });
  },
  clang() {
    playTone({ freq: 2200, endFreq: 1750, dur: 0.22, type: 'square', peak: 0.16 });
    playTone({ freq: 3310, endFreq: 2900, dur: 0.18, type: 'sine', peak: 0.2 });
    playNoise({ dur: 0.12, type: 'highpass', freq: 4000, peak: 0.24 });
  },
  parry() {
    playTone({ freq: 1560, endFreq: 2340, dur: 0.16, type: 'sine', peak: 0.4 });
    playTone({ freq: 3120, dur: 0.2, type: 'sine', peak: 0.18, when: 0.02 });
  },
  footstep() { playNoise({ dur: 0.06, type: 'lowpass', freq: 500, peak: 0.14, rate: 0.9 }); },
  dash() { playNoise({ dur: 0.18, type: 'bandpass', freq: 900, q: 0.8, peak: 0.3, rate: 1.3 }); },
  jump() { playTone({ freq: 260, endFreq: 520, dur: 0.14, type: 'sine', peak: 0.24 }); },
  land() {
    playTone({ freq: 120, endFreq: 55, dur: 0.16, type: 'triangle', peak: 0.4 });
    playNoise({ dur: 0.1, type: 'lowpass', freq: 700, peak: 0.3 });
  },
  ko() {
    playTone({ freq: 90, endFreq: 30, dur: 0.7, type: 'sawtooth', peak: 0.6 });
    playNoise({ dur: 0.5, type: 'lowpass', freq: 500, peak: 0.4, rate: 0.5 });
  },
  whooshMagic() {
    playTone({ freq: 300, endFreq: 1400, dur: 0.3, type: 'sine', peak: 0.3 });
    playNoise({ dur: 0.3, type: 'bandpass', freq: 2000, q: 2, peak: 0.2 });
  },
  shockwave() {
    playTone({ freq: 70, endFreq: 36, dur: 0.5, type: 'sine', peak: 0.8 });
    playNoise({ dur: 0.4, type: 'lowpass', freq: 800, peak: 0.5 });
  },
  flame() { playNoise({ dur: 0.5, type: 'bandpass', freq: 700, q: 0.6, peak: 0.4, rate: 0.7 }); },
  lightning() {
    playNoise({ dur: 0.28, type: 'highpass', freq: 1600, peak: 0.55 });
    playTone({ freq: 1200, endFreq: 200, dur: 0.2, type: 'square', peak: 0.2 });
  },
  clone() {
    playTone({ freq: 520, endFreq: 780, dur: 0.2, type: 'triangle', peak: 0.3 });
    playTone({ freq: 390, endFreq: 585, dur: 0.2, type: 'triangle', peak: 0.24, when: 0.06 });
  },
  rage() {
    playTone({ freq: 55, endFreq: 110, dur: 0.7, type: 'sawtooth', peak: 0.55 });
    playNoise({ dur: 0.6, type: 'lowpass', freq: 420, peak: 0.4 });
  },
  throwKnife() { playNoise({ dur: 0.16, type: 'bandpass', freq: 3400, q: 3, peak: 0.28, rate: 1.6 }); },
  knifeHit() { playTone({ freq: 700, endFreq: 300, dur: 0.09, type: 'triangle', peak: 0.4 }); },
  ui() { playTone({ freq: 660, endFreq: 880, dur: 0.07, type: 'sine', peak: 0.22 }); },
  uiBack() { playTone({ freq: 520, endFreq: 330, dur: 0.09, type: 'sine', peak: 0.2 }); },
  uiGold() {
    playTone({ freq: 1046, dur: 0.1, type: 'sine', peak: 0.25 });
    playTone({ freq: 1568, dur: 0.14, type: 'sine', peak: 0.22, when: 0.08 });
  },
  buy() {
    playTone({ freq: 784, dur: 0.09, type: 'triangle', peak: 0.3 });
    playTone({ freq: 1175, dur: 0.12, type: 'triangle', peak: 0.28, when: 0.07 });
    playTone({ freq: 1568, dur: 0.16, type: 'triangle', peak: 0.26, when: 0.14 });
  },
  forge() {
    playNoise({ dur: 0.1, type: 'bandpass', freq: 2400, q: 1.5, peak: 0.4 });
    playTone({ freq: 140, endFreq: 70, dur: 0.3, type: 'triangle', peak: 0.5, when: 0.02 });
  },
  roundWin() {
    [523, 659, 784, 1046].forEach((f, i) =>
      playTone({ freq: f, dur: 0.16, type: 'triangle', peak: 0.3, when: i * 0.11 }));
  },
  roundLose() {
    [440, 392, 330, 247].forEach((f, i) =>
      playTone({ freq: f, dur: 0.18, type: 'triangle', peak: 0.3, when: i * 0.13 }));
  },
  achievement() {
    [659, 880, 1108, 1318].forEach((f, i) =>
      playTone({ freq: f, dur: 0.2, type: 'sine', peak: 0.26, when: i * 0.09 }));
  },
  heartbeat() { playTone({ freq: 58, endFreq: 40, dur: 0.18, type: 'sine', peak: 0.5 }); },
  typewriter() { playTone({ freq: 1700 + Math.random() * 400, dur: 0.02, type: 'square', peak: 0.05 }); },
  select() { playTone({ freq: 880, dur: 0.05, type: 'sine', peak: 0.2 }); },
};

export function sfx(name) {
  if (!ensureCtx() || ctx.state !== 'running') return;
  const fn = sfxTable[name];
  if (fn) { try { fn(); } catch { /* audio glitch safe */ } }
}

/* ---------- ambient + procedural music ---------- */
const SCALES = {
  menu:   [0, 3, 5, 7, 10, 12, 15],
  prologue: [0, 2, 3, 7, 8],
  act1:  [0, 2, 3, 5, 7, 8, 10],
  act2:  [0, 2, 5, 7, 9, 10],
  act3:  [0, 1, 4, 5, 8],
  act4:  [0, 3, 5, 6, 7, 10],
  act5:  [0, 2, 4, 7, 9, 11],
  act6:  [0, 1, 3, 6, 7, 9],
};
const ROOTS = { menu: 220, prologue: 196, act1: 174.6, act2: 233.1, act3: 146.8, act4: 164.8, act5: 196, act6: 130.8 };

let melodyMem = [];

function scheduleMusicStep(step) {
  if (!currentTrack || ctx.state !== 'running') return;
  const scale = SCALES[currentTrack] || SCALES.menu;
  const root = ROOTS[currentTrack] || 220;
  const t0 = ctx.currentTime + 0.03;
  const beat = 0.5; // 120bpm eighth-ish grid handled by caller interval

  // bass every 4 steps
  if (step % 4 === 0) {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    const g = ctx.createGain();
    o.frequency.value = root / 2;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 400;
    env(g, t0, 0.02, 0.16, beat * 1.8);
    o.connect(f); f.connect(g); g.connect(masterMusic);
    o.start(t0); o.stop(t0 + beat * 2);
  }
  // drums
  if (step % 4 === 0 || step % 8 === 6) { // kick-ish
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(120, t0);
    o.frequency.exponentialRampToValueAtTime(40, t0 + 0.1);
    const g = ctx.createGain();
    env(g, t0, 0.004, step % 8 === 0 ? 0.5 : 0.3, 0.14);
    o.connect(g); g.connect(masterMusic);
    o.start(t0); o.stop(t0 + 0.2);
  }
  if (step % 4 === 2) { // hat
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(0.05);
    const f = ctx.createBiquadFilter();
    f.type = 'highpass'; f.frequency.value = 7000;
    const g = ctx.createGain();
    env(g, t0, 0.002, 0.1, 0.04);
    src.connect(f); f.connect(g); g.connect(masterMusic);
    src.start(t0); src.stop(t0 + 0.06);
  }
  // melody: pseudo-random walk through scale, sparse
  if (step % 2 === 0 && Math.random() < 0.72) {
    let idx = melodyMem.length ? melodyMem[melodyMem.length - 1] : Math.floor(scale.length / 2);
    idx += Math.random() < 0.5 ? -1 : 1;
    idx = Math.max(0, Math.min(scale.length - 1, idx));
    melodyMem.push(idx);
    if (melodyMem.length > 8) melodyMem.shift();
    const semi = scale[idx] + (Math.random() < 0.25 ? 12 : 0);
    const freq = root * Math.pow(2, semi / 12);
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = freq;
    const g = ctx.createGain();
    env(g, t0, 0.02, 0.15, beat * 1.4);
    o.connect(g); g.connect(masterMusic);
    o.start(t0); o.stop(t0 + beat * 1.6);
    // harmony a fifth above, quieter
    const o2 = ctx.createOscillator();
    o2.type = 'sine';
    o2.frequency.value = freq * 1.4983;
    const g2 = ctx.createGain();
    env(g2, t0, 0.04, 0.07, beat * 1.2);
    o2.connect(g2); g2.connect(masterMusic);
    o2.start(t0); o2.stop(t0 + beat * 1.4);
  }
}

function startAmbient(track) {
  stopAmbient();
  if (!ensureCtx() || ctx.state !== 'running') { currentTrack = track; return; }
  const g = ctx.createGain();
  g.gain.value = 0.05;
  g.connect(masterMusic);
  // wind / drone
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(3);
  src.loop = true;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = track === 'act2' ? 900 : 420;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.13;
  const lfoG = ctx.createGain();
  lfoG.gain.value = 180;
  lfo.connect(lfoG); lfoG.connect(f.frequency);
  src.connect(f); f.connect(g);
  src.start(); lfo.start();
  ambNodes = { src, lfo, g };
}

function stopAmbient() {
  if (ambNodes) {
    try { ambNodes.src.stop(); ambNodes.lfo.stop(); ambNodes.g.disconnect(); } catch { /* noop */ }
    ambNodes = null;
  }
}

export function playMusic(track) {
  if (currentTrack === track) return;
  currentTrack = track;
  melodyMem = [];
  musicStep = 0;
  if (musicTimer) { clearInterval(musicTimer); musicTimer = 0; }
  startAmbient(track);
  if (!ctx) return;
  musicTimer = setInterval(() => {
    if (ctx.state !== 'running' || !currentTrack) return;
    scheduleMusicStep(musicStep);
    musicStep = (musicStep + 1) % 16;
  }, 260);
}

export function stopMusic() {
  currentTrack = null;
  if (musicTimer) { clearInterval(musicTimer); musicTimer = 0; }
  stopAmbient();
}

export function vibrate(pattern) {
  if (!loadSave().settings.vibration) return;
  if (navigator.vibrate) { try { navigator.vibrate(pattern); } catch { /* noop */ } }
}

export function audioReady() { return !!ctx && ctx.state === 'running'; }

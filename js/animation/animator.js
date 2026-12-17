/* Animator: samples move keyframes with easing, crossfades 4-6 frames,
   supports cancel windows, frame events (impact), playback speed. */

import { getMoveDefs } from './poses.js';
import { lerpPose } from './skeleton.js';

/* easing curves — NEVER plain linear unless explicitly asked */
export const EASING = {
  linear: (t) => t,
  easeIn: (t) => t * t * t,
  easeOut: (t) => 1 - Math.pow(1 - t, 3),
  easeInOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  backOut: (t) => { const c = 1.70158 + 1; return 1 + c * Math.pow(t - 1, 3) + (c - 1) * Math.pow(t - 1, 2); },
  overshoot: (t) => 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2),
  snap: (t) => 1 - Math.pow(1 - t, 5),
};

function sampleKeys(keys, frame) {
  if (!keys.length) return keys[0] && keys[0].pose;
  if (frame <= keys[0].f) return keys[0].pose;
  const last = keys[keys.length - 1];
  if (frame >= last.f) return last.pose;
  let i = 0;
  while (i < keys.length - 1 && keys[i + 1].f <= frame) i++;
  const a = keys[i];
  const b = keys[i + 1];
  const span = b.f - a.f;
  const t = span <= 0 ? 1 : (frame - a.f) / span;
  const easeName = b.ease || 'easeInOut';
  const ease = EASING[easeName] || EASING.easeInOut;
  return lerpPose(a.pose, b.pose, ease(Math.max(0, Math.min(1, t))));
}

export class Animator {
  constructor() {
    this.defs = getMoveDefs();
    this.moveId = null;
    this.frame = 0;          // frames elapsed in current move
    this.speed = 1;
    this.prevPose = null;    // pose snapshot at last transition
    this.blendT = 1;         // 0..1 blend from prevPose to current
    this.blendDur = 5;
    this.done = false;
    this.firedEvents = new Set();
    this.onEvent = null;
    this.loopIdle = null;
    this.timeScale = 1;      // for slow-mo lab / hitstop handled outside
  }

  play(moveId, { blend = 5, restart = true, speed = 1 } = {}) {
    if (this.moveId === moveId && !restart && !this.done) return;
    const def = this.defs[moveId];
    if (!def) return;
    this.prevPose = this.sampleRaw();
    this.moveId = moveId;
    this.frame = 0;
    this.done = false;
    this.blendT = 0;
    this.blendDur = Math.max(1, blend || def.blendIn || 4);
    this.speed = speed;
    this.firedEvents.clear();
  }

  get def() { return this.moveId ? this.defs[this.moveId] : null; }

  get totalFrames() {
    const d = this.def;
    if (!d) return 0;
    return d.keys[d.keys.length - 1].f;
  }

  get currentFrame() { return Math.floor(this.frame); }

  /* advance animation; emits events at startup->active and active->recovery */
  update(dt) {
    const d = this.def;
    if (!d) return;
    const prevFrame = this.frame;
    this.frame += dt * 60 * this.speed * this.timeScale;
    if (this.blendT < 1) {
      this.blendT = Math.min(1, this.blendT + (dt * 60) / this.blendDur);
    }
    // impact event at startup boundary
    const evs = [
      { at: d.startup, name: 'impact' },
      { at: d.startup + d.active, name: 'recover' },
      { at: this.totalFrames, name: 'end' },
    ];
    for (const ev of evs) {
      if (prevFrame < ev.at && this.frame >= ev.at && !this.firedEvents.has(ev.name)) {
        this.firedEvents.add(ev.name);
        if (this.onEvent) this.onEvent(ev.name, d);
      }
    }
    if (this.frame >= this.totalFrames) {
      this.frame = this.totalFrames;
      this.done = true;
    }
  }

  /* raw pose at current frame (no blend) */
  sampleRaw() {
    const d = this.def;
    if (!d) return null;
    return sampleKeys(d.keys, this.frame);
  }

  /* blended pose for rendering */
  sample() {
    const d = this.def;
    if (!d) return null;
    const cur = sampleKeys(d.keys, this.frame);
    if (!this.prevPose || this.blendT >= 1) return cur;
    const t = EASING.easeInOut(this.blendT);
    return lerpPose(this.prevPose, cur, t);
  }

  /* in active hit frames? */
  get inActive() {
    const d = this.def;
    if (!d) return false;
    return this.frame >= d.startup && this.frame < d.startup + d.active;
  }

  /* past cancel point (half of recovery) */
  get canCancel() {
    const d = this.def;
    if (!d || !d.cancelable) return false;
    return this.frame >= d.startup + d.active + Math.floor(d.recovery * 0.4);
  }

  reset() {
    this.moveId = null;
    this.frame = 0;
    this.prevPose = null;
    this.blendT = 1;
    this.done = true;
    this.firedEvents.clear();
  }
}

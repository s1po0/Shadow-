/* Pose keyframes + move animation tables.
   Every move: anticipation (startup) -> active (fast, overshoot) -> recovery.
   Angles in degrees. NEVER plain linear: easing lives in animator.js. */

import { basePose, lerpPose } from './skeleton.js';

/* ---------- stance & locomotion base poses ---------- */
export function stancePose() {
  const p = basePose();
  p.rootY = 6;
  p.lean = 4;
  p.spine = 6; p.chest = -4;
  p.neck = 2; p.head = -2;
  // guard: both arms up
  p.upperArmR = -55; p.foreArmR = -95; p.handR = -10;
  p.upperArmL = -40; p.foreArmL = -110; p.handL = 8;
  // legs bent, staggered stance
  p.thighL = -18; p.shinL = -34; p.footL = 22;
  p.thighR = 26; p.shinR = -48; p.footR = -18;
  return p;
}

export function crouchPose() {
  const p = stancePose();
  p.rootY = 52;
  p.lean = 14;
  p.spine = 14; p.chest = -8;
  p.thighL = -70; p.shinL = -95; p.footL = 62;
  p.thighR = -48; p.shinR = -110; p.footR = 44;
  p.upperArmR = -30; p.foreArmR = -110;
  p.upperArmL = -20; p.foreArmL = -120;
  return p;
}

export function jumpPose(phase) {
  const p = stancePose();
  if (phase === 'crouch') {
    p.rootY = 44; p.lean = 12;
    p.thighL = -55; p.shinL = -85;
    p.thighR = -40; p.shinR = -95;
    p.upperArmR = 30; p.foreArmR = -40;
    p.upperArmL = 20; p.foreArmL = -50;
  } else if (phase === 'rise') {
    p.rootY = -6; p.lean = -6;
    p.thighL = -50; p.shinL = -20; p.footL = 30;
    p.thighR = 30; p.shinR = -75; p.footR = -20;
    p.upperArmR = -90; p.foreArmR = -40;
    p.upperArmL = -70; p.foreArmL = -60;
    p.spine = -6;
  } else if (phase === 'fall') {
    p.rootY = -2; p.lean = 8;
    p.thighL = -30; p.shinL = -45;
    p.thighR = 15; p.shinR = -60;
    p.upperArmR = -110; p.foreArmR = -30;
    p.upperArmL = -95; p.foreArmL = -45;
  } else { // land
    p.rootY = 34; p.lean = 14;
    p.thighL = -55; p.shinL = -80;
    p.thighR = -35; p.shinR = -95;
    p.upperArmR = -10; p.foreArmR = -70;
    p.upperArmL = 0; p.foreArmL = -80;
  }
  return p;
}

export function blockPose(crouch = false) {
  const p = crouch ? crouchPose() : stancePose();
  p.lean = crouch ? 18 : 10;
  p.spine = crouch ? 18 : 10;
  p.upperArmR = -85; p.foreArmR = -115; p.handR = 20;
  p.upperArmL = -75; p.foreArmL = -125; p.handL = 15;
  p.chest = -14;
  return p;
}

export function dashPose(dir) {
  const p = stancePose();
  p.lean = dir > 0 ? 24 : -14;
  p.spine = dir > 0 ? 16 : -8;
  p.thighL = dir > 0 ? -60 : 40; p.shinL = -70;
  p.thighR = dir > 0 ? 55 : -55; p.shinR = -40;
  p.upperArmR = -20; p.foreArmR = -60;
  p.upperArmL = 30; p.foreArmL = -30;
  return p;
}

/* ---------- attack keyframes builder ----------
   keys: [{f: frame, pose, ease}] — ease defaults per phase. */

function K(f, pose, ease) { return { f, pose, ease }; }

function punchKeys(kind) {
  const s = stancePose();
  const out = [];
  if (kind === 'light') {
    const wind = { ...s, chest: -20, upperArmR: -30, foreArmR: -130, lean: -6, spine: -4 };
    const hit = { ...s, chest: 24, upperArmR: -95, foreArmR: -4, handR: 6, lean: 14, spine: 14, thighR: 34, shinR: -40 };
    const rec = { ...s, chest: -8, upperArmR: -55, foreArmR: -95, lean: 4 };
    out.push(K(0, wind, 'easeInOut'), K(5, hit, 'easeOut'), K(8, hit, 'linear'), K(16, rec, 'easeOut'));
  } else {
    const wind = { ...s, chest: -34, upperArmR: -14, foreArmR: -150, lean: -14, spine: -12, rootX: -8 };
    const hit = { ...s, chest: 34, upperArmR: -105, foreArmR: 2, handR: 10, lean: 22, spine: 20, rootX: 14, thighR: 44, shinR: -34 };
    const rec = { ...s, chest: -10, upperArmR: -50, foreArmR: -100, lean: 6, rootX: 0 };
    out.push(K(0, wind, 'easeInOut'), K(8, hit, 'easeOut'), K(12, hit, 'linear'), K(26, rec, 'easeOut'));
  }
  return out;
}

function kickKeys(kind) {
  const s = stancePose();
  const out = [];
  if (kind === 'light') {
    const wind = { ...s, thighR: 10, shinR: -70, lean: -8, upperArmR: -40, foreArmR: -80 };
    const hit = { ...s, thighR: -85, shinR: -6, footR: 40, lean: -16, spine: -10, rootX: 6, upperArmR: -20, foreArmR: -60, thighL: -6, shinL: -20 };
    const rec = { ...s, thighR: 26, shinR: -48, lean: 4 };
    out.push(K(0, wind, 'easeInOut'), K(6, hit, 'easeOut'), K(9, hit, 'linear'), K(18, rec, 'easeOut'));
  } else {
    const wind = { ...s, thighR: 44, shinR: -100, lean: -16, rootX: -10, upperArmR: -70, foreArmR: -60 };
    const hit = { ...s, thighR: -110, shinR: 4, footR: 50, lean: -30, spine: -18, rootX: 16, upperArmR: 10, foreArmR: -30, thighL: 8, shinL: -14, rootY: -4 };
    const rec = { ...s, thighR: 26, shinR: -48, lean: 4, rootX: 0, rootY: 6 };
    out.push(K(0, wind, 'easeInOut'), K(9, hit, 'easeOut'), K(13, hit, 'linear'), K(28, rec, 'easeOut'));
  }
  return out;
}

function sweepKeys() {
  const s = stancePose();
  const c = crouchPose();
  const wind = { ...c, lean: 22, thighR: -60, shinR: -120, upperArmR: -10 };
  const hit = { ...c, lean: 34, thighR: -95, shinR: -8, footR: 60, thighL: -75, shinL: -80, upperArmR: 30, foreArmR: -20, rootX: 20 };
  const rec = { ...c, lean: 20, thighR: -48, shinR: -110, upperArmR: -30 };
  return [K(0, wind, 'easeInOut'), K(7, hit, 'easeOut'), K(11, hit, 'linear'), K(24, rec, 'easeOut')];
}

function uppercutKeys() {
  const s = stancePose();
  const wind = { ...s, lean: 16, spine: 14, rootY: 30, upperArmR: 30, foreArmR: -120, thighR: -30, shinR: -70 };
  const hit = { ...s, lean: -18, spine: -16, rootY: -26, upperArmR: -150, foreArmR: -20, handR: -30, thighR: -20, shinR: -10, rootX: 8 };
  const rec = { ...s, lean: 6, rootY: 6, upperArmR: -55, foreArmR: -95 };
  return [K(0, wind, 'easeIn'), K(6, hit, 'easeOut'), K(10, hit, 'linear'), K(24, rec, 'easeOut')];
}

function flyingKickKeys() {
  const s = stancePose();
  const air = { ...s, lean: -26, spine: -16, thighR: -100, shinR: -4, footR: 46, thighL: 30, shinL: -80, upperArmR: 20, foreArmR: -40, upperArmL: -30, foreArmL: -70, rootY: -10 };
  const rec = { ...s, thighR: -30, shinR: -50, lean: -6 };
  return [K(0, s, 'easeOut'), K(6, air, 'easeOut'), K(14, air, 'linear'), K(26, rec, 'easeIn')];
}

function castKeys() {
  const s = stancePose();
  const wind = { ...s, lean: -14, spine: -12, upperArmR: 20, foreArmR: -140, upperArmL: 10, foreArmL: -130, rootX: -8, rootY: 14 };
  const hold = { ...s, lean: 10, spine: 8, upperArmR: -120, foreArmR: -10, handR: -20, upperArmL: -100, foreArmL: -30, rootX: 6, rootY: -4 };
  const rec = { ...s, upperArmR: -55, foreArmR: -95, upperArmL: -40, foreArmL: -110 };
  return [K(0, wind, 'easeInOut'), K(10, hold, 'easeOut'), K(16, hold, 'linear'), K(30, rec, 'easeOut')];
}

function throwKeys() {
  const s = stancePose();
  const wind = { ...s, lean: -12, upperArmR: -140, foreArmR: -60, chest: -26, rootX: -6 };
  const hit = { ...s, lean: 16, upperArmR: -60, foreArmR: -8, chest: 26, rootX: 10 };
  const rec = { ...s, upperArmR: -55, foreArmR: -95 };
  return [K(0, wind, 'easeInOut'), K(6, hit, 'easeOut'), K(10, hit, 'linear'), K(20, rec, 'easeOut')];
}

function weaponSwingKeys(style) {
  // style: 'slash' horizontal, 'overhead', 'thrust', 'dual', 'spin'
  const s = stancePose();
  const out = [];
  if (style === 'slash') {
    const wind = { ...s, chest: -40, lean: -18, spine: -14, upperArmR: -30, foreArmR: -140, rootX: -12, thighR: 10 };
    const hit = { ...s, chest: 40, lean: 24, spine: 20, upperArmR: -110, foreArmR: 6, handR: 20, rootX: 18, thighR: 40, shinR: -36 };
    const rec = { ...s, chest: -6, lean: 6, upperArmR: -55, foreArmR: -95, rootX: 0 };
    out.push(K(0, wind, 'easeInOut'), K(7, hit, 'easeOut'), K(11, hit, 'linear'), K(26, rec, 'easeOut'));
  } else if (style === 'overhead') {
    const wind = { ...s, lean: -24, spine: -18, upperArmR: -170, foreArmR: -30, rootY: 12, rootX: -10 };
    const hit = { ...s, lean: 30, spine: 24, upperArmR: -30, foreArmR: -4, handR: 30, rootY: -6, rootX: 16, thighR: 46, shinR: -30 };
    const rec = { ...s, lean: 6, upperArmR: -55, foreArmR: -95, rootY: 6, rootX: 0 };
    out.push(K(0, wind, 'easeIn'), K(8, hit, 'easeOut'), K(12, hit, 'linear'), K(28, rec, 'easeOut'));
  } else if (style === 'thrust') {
    const wind = { ...s, chest: -30, upperArmR: -70, foreArmR: -120, rootX: -14, lean: -10 };
    const hit = { ...s, chest: 30, upperArmR: -88, foreArmR: 0, rootX: 26, lean: 16, thighR: 48, shinR: -28, thighL: -30, shinL: -20 };
    const rec = { ...s, chest: -4, upperArmR: -55, foreArmR: -95, rootX: 0, lean: 4 };
    out.push(K(0, wind, 'easeInOut'), K(6, hit, 'easeOut'), K(10, hit, 'linear'), K(24, rec, 'easeOut'));
  } else if (style === 'dual') {
    const wind = { ...s, chest: -34, upperArmR: -20, foreArmR: -140, upperArmL: -60, foreArmL: -130, lean: -14, rootX: -8 };
    const hit1 = { ...s, chest: 30, upperArmR: -100, foreArmR: -6, lean: 16, rootX: 12 };
    const hit2 = { ...s, chest: -10, upperArmL: -110, foreArmL: -4, lean: 6, upperArmR: -40, foreArmR: -80, rootX: 6 };
    const rec = { ...s, chest: -4, upperArmR: -55, foreArmR: -95, upperArmL: -40, foreArmL: -110, rootX: 0 };
    out.push(K(0, wind, 'easeInOut'), K(6, hit1, 'easeOut'), K(10, hit1, 'linear'),
      K(15, hit2, 'easeOut'), K(19, hit2, 'linear'), K(32, rec, 'easeOut'));
  } else { // spin (nunchaku / chain)
    const wind = { ...s, lean: -20, chest: -36, upperArmR: -40, foreArmR: -150, rootX: -8 };
    const mid = { ...s, lean: 18, chest: 36, upperArmR: -120, foreArmR: 20, rootX: 14, thighR: 36 };
    const mid2 = { ...s, lean: -8, chest: -20, upperArmR: -60, foreArmR: -30, rootX: -4, upperArmL: -90, foreArmL: -40 };
    const rec = { ...s, lean: 4, chest: -4, upperArmR: -55, foreArmR: -95, rootX: 0 };
    out.push(K(0, wind, 'easeInOut'), K(6, mid, 'easeOut'), K(11, mid, 'linear'),
      K(17, mid2, 'easeOut'), K(22, mid2, 'linear'), K(36, rec, 'easeOut'));
  }
  return out;
}

function heavyWeaponKeys() {
  const s = stancePose();
  const wind = { ...s, lean: -28, spine: -20, upperArmR: -160, foreArmR: -40, rootX: -16, rootY: 14, chest: -30 };
  const hit = { ...s, lean: 34, spine: 26, upperArmR: -20, foreArmR: -6, handR: 30, rootX: 22, rootY: -4, chest: 34, thighR: 50, shinR: -26 };
  const rec = { ...s, lean: 8, upperArmR: -55, foreArmR: -95, rootX: 0, rootY: 6, chest: -4 };
  return [K(0, wind, 'easeIn'), K(10, hit, 'easeOut'), K(14, hit, 'linear'), K(34, rec, 'easeOut')];
}

function hitReactKeys(severity, fromFront) {
  const s = stancePose();
  const dir = fromFront ? 1 : -1;
  if (severity === 'light') {
    const flinch = { ...s, lean: 12 * dir, spine: 10 * dir, head: 16 * dir, upperArmR: -40, foreArmR: -80, rootX: 4 * dir };
    const rec = { ...s, lean: 4, spine: 6, head: -2, rootX: 0 };
    return [K(0, flinch, 'easeOut'), K(4, flinch, 'linear'), K(13, rec, 'easeOut')];
  }
  if (severity === 'heavy') {
    const stag = { ...s, lean: 30 * dir, spine: 26 * dir, head: 30 * dir, rootX: 16 * dir, rootY: 14,
      upperArmR: 30 * dir, foreArmR: -50, upperArmL: 20, foreArmL: -60, thighR: -10, shinR: -60, thighL: 30, shinL: -30 };
    const rec = { ...s, lean: 4, spine: 6, head: -2, rootX: 0, rootY: 6 };
    return [K(0, stag, 'easeOut'), K(6, stag, 'linear'), K(24, rec, 'easeOut')];
  }
  if (severity === 'launch') {
    const fly = { ...s, lean: 60 * dir, spine: 40 * dir, head: 40 * dir, rootY: -60, rootX: 30 * dir,
      thighL: -70, shinL: -30, thighR: -40, shinR: -70, upperArmR: -140, foreArmR: -20, upperArmL: -130, foreArmL: -30 };
    const fall = { ...s, lean: 80 * dir, rootY: -10, rootX: 44 * dir, thighL: -40, shinL: -60, thighR: -20, shinR: -80 };
    return [K(0, fly, 'easeOut'), K(14, fly, 'linear'), K(30, fall, 'easeIn')];
  }
  // knockdown
  const down = { ...s, lean: 95 * dir, rootY: 76, rootX: 40 * dir, spine: 20, head: 30,
    thighL: -50, shinL: -70, thighR: -30, shinR: -90, upperArmR: -160, foreArmR: -30, upperArmL: -150, foreArmL: -40 };
  const getup = { ...s, lean: 40 * dir, rootY: 40, rootX: 16 * dir, thighL: -50, shinL: -80, thighR: -20, shinR: -90 };
  return [K(0, down, 'easeOut'), K(10, down, 'linear'), K(34, getup, 'easeInOut'), K(48, s, 'easeOut')];
}

function blockRecoilKeys(crouch) {
  const s = blockPose(crouch);
  const push = { ...s, lean: (crouch ? 26 : 18), rootX: -8, spine: (crouch ? 24 : 14) };
  return [K(0, push, 'easeOut'), K(5, push, 'linear'), K(15, s, 'easeOut')];
}

function koKeys(fromFront) {
  const dir = fromFront ? 1 : -1;
  const s = stancePose();
  const fall = { ...s, lean: 110 * dir, rootY: 86, rootX: 54 * dir, spine: 26, head: 40,
    thighL: -30, shinL: -50, thighR: -10, shinR: -70,
    upperArmR: -170, foreArmR: -20, upperArmL: -160, foreArmL: -30 };
  return [K(0, { ...s, lean: 40 * dir, rootY: 30, rootX: 20 * dir }, 'easeOut'),
    K(10, fall, 'easeIn'), K(22, fall, 'linear')];
}

function turnKeys() {
  const s = stancePose();
  const mid = { ...s, lean: -14, spine: -10, upperArmR: -30, foreArmR: -70, thighL: 10, thighR: -10, rootY: 14 };
  return [K(0, s, 'easeOut'), K(6, mid, 'easeInOut'), K(14, s, 'easeOut')];
}

function tauntKeys() {
  const s = stancePose();
  const up = { ...s, upperArmR: -175, foreArmR: -30, chest: -20, lean: -12, head: -10 };
  return [K(0, s, 'easeOut'), K(8, up, 'easeOut'), K(18, up, 'linear'), K(32, s, 'easeOut')];
}

/* ---------- move table ----------
   startup/active/recovery in frames @60fps. hitF = active window frames. */
export function buildMoveDefs() {
  const mk = (o) => ({
    blendIn: 4, loop: false, cancelable: true, ...o,
  });
  const M = {};
  // unarmed
  M.punch_light = mk({ id: 'punch_light', keys: punchKeys('light'), startup: 5, active: 3, recovery: 8, damage: 6, hitstop: 4, reach: 74, kind: 'strike', chain: 'punch', next: 'punch_heavy', sound: 'swish' });
  M.punch_heavy = mk({ id: 'punch_heavy', keys: punchKeys('heavy'), startup: 8, active: 4, recovery: 14, damage: 11, hitstop: 6, reach: 84, kind: 'strike', chain: null, sound: 'swishHeavy' });
  M.kick_light = mk({ id: 'kick_light', keys: kickKeys('light'), startup: 6, active: 3, recovery: 9, damage: 7, hitstop: 4, reach: 92, kind: 'strike', chain: 'kick', next: 'kick_heavy', sound: 'swish' });
  M.kick_heavy = mk({ id: 'kick_heavy', keys: kickKeys('heavy'), startup: 9, active: 4, recovery: 15, damage: 12, hitstop: 7, reach: 104, kind: 'strike', chain: null, sound: 'swishHeavy' });
  M.sweep = mk({ id: 'sweep', keys: sweepKeys(), startup: 7, active: 4, recovery: 16, damage: 9, hitstop: 6, reach: 100, kind: 'sweep', knockdown: true, crouch: true, sound: 'swishHeavy' });
  M.uppercut = mk({ id: 'uppercut', keys: uppercutKeys(), startup: 6, active: 4, recovery: 18, damage: 13, hitstop: 7, reach: 70, kind: 'launch', sound: 'swishHeavy' });
  M.flying_kick = mk({ id: 'flying_kick', keys: flyingKickKeys(), startup: 6, active: 8, recovery: 12, damage: 11, hitstop: 6, reach: 110, kind: 'strike', air: true, sound: 'swishHeavy' });
  M.throw_knife = mk({ id: 'throw_knife', keys: throwKeys(), startup: 6, active: 2, recovery: 12, damage: 8, ranged: true, ammoCost: 1, sound: 'throwKnife' });
  M.cast = mk({ id: 'cast', keys: castKeys(), startup: 10, active: 2, recovery: 16, damage: 0, magic: true, sound: 'whooshMagic' });
  // weapon style variants
  M.w_slash = mk({ id: 'w_slash', keys: weaponSwingKeys('slash'), startup: 7, active: 4, recovery: 13, damage: 10, hitstop: 6, reach: 118, kind: 'strike', sound: 'swishHeavy' });
  M.w_slash2 = mk({ id: 'w_slash2', keys: weaponSwingKeys('slash'), startup: 5, active: 3, recovery: 11, damage: 8, hitstop: 5, reach: 112, kind: 'strike', chain: 'w_slash', next: 'w_slash2', sound: 'swish' });
  M.w_overhead = mk({ id: 'w_overhead', keys: weaponSwingKeys('overhead'), startup: 10, active: 4, recovery: 17, damage: 15, hitstop: 8, reach: 110, kind: 'strike', knockdown: true, sound: 'swishHeavy' });
  M.w_thrust = mk({ id: 'w_thrust', keys: weaponSwingKeys('thrust'), startup: 6, active: 3, recovery: 12, damage: 9, hitstop: 5, reach: 140, kind: 'strike', sound: 'swish' });
  M.w_dual = mk({ id: 'w_dual', keys: weaponSwingKeys('dual'), startup: 6, active: 3, recovery: 12, damage: 7, hitstop: 4, reach: 96, kind: 'strike', multi: true, sound: 'swish' });
  M.w_spin = mk({ id: 'w_spin', keys: weaponSwingKeys('spin'), startup: 8, active: 8, recovery: 14, damage: 8, hitstop: 4, reach: 108, kind: 'strike', multi: true, sound: 'swish' });
  M.w_heavy = mk({ id: 'w_heavy', keys: heavyWeaponKeys(), startup: 13, active: 5, recovery: 22, damage: 20, hitstop: 10, reach: 124, kind: 'strike', knockdown: true, sound: 'swishHeavy' });
  M.w_thrust_long = mk({ id: 'w_thrust_long', keys: weaponSwingKeys('thrust'), startup: 7, active: 4, recovery: 14, damage: 11, hitstop: 6, reach: 165, kind: 'strike', sound: 'swish' });
  // reactions
  M.hit_light = mk({ id: 'hit_light', keys: hitReactKeys('light', true), startup: 0, active: 0, recovery: 13, damage: 0, react: true, cancelable: false });
  M.hit_heavy = mk({ id: 'hit_heavy', keys: hitReactKeys('heavy', true), startup: 0, active: 0, recovery: 24, damage: 0, react: true, cancelable: false });
  M.hit_launch = mk({ id: 'hit_launch', keys: hitReactKeys('launch', true), startup: 0, active: 0, recovery: 30, damage: 0, react: true, cancelable: false, airborne: true });
  M.knockdown = mk({ id: 'knockdown', keys: hitReactKeys('knockdown', true), startup: 0, active: 0, recovery: 48, damage: 0, react: true, cancelable: false, down: true });
  M.block_recoil = mk({ id: 'block_recoil', keys: blockRecoilKeys(false), startup: 0, active: 0, recovery: 15, damage: 0, react: true, cancelable: true });
  M.block_recoil_c = mk({ id: 'block_recoil_c', keys: blockRecoilKeys(true), startup: 0, active: 0, recovery: 15, damage: 0, react: true, cancelable: true });
  M.ko = mk({ id: 'ko', keys: koKeys(true), startup: 0, active: 0, recovery: 22, damage: 0, react: true, cancelable: false, dead: true });
  M.turn = mk({ id: 'turn', keys: turnKeys(), startup: 0, active: 0, recovery: 14, damage: 0, react: false, cancelable: true });
  M.taunt = mk({ id: 'taunt', keys: tauntKeys(), startup: 8, active: 4, recovery: 20, damage: 0, sound: 'ui' });
  return M;
}

let MOVE_DEFS = null;
export function getMoveDefs() {
  if (!MOVE_DEFS) MOVE_DEFS = buildMoveDefs();
  return MOVE_DEFS;
}

/* weapon class -> move set mapping (light, heavy, overhead, special) */
export const WEAPON_MOVES = {
  fists:     { light: 'punch_light', heavy: 'punch_heavy', alt: 'kick_light', altHeavy: 'kick_heavy', sweep: 'sweep', launcher: 'uppercut' },
  sword:     { light: 'w_slash', heavy: 'w_overhead', alt: 'w_slash2', altHeavy: 'w_heavy', sweep: 'sweep', launcher: 'uppercut' },
  katana:    { light: 'w_slash', heavy: 'w_thrust', alt: 'w_slash2', altHeavy: 'w_overhead', sweep: 'sweep', launcher: 'uppercut' },
  daggers:   { light: 'w_dual', heavy: 'w_dual', alt: 'w_thrust', altHeavy: 'w_slash', sweep: 'sweep', launcher: 'uppercut' },
  nunchaku:  { light: 'w_spin', heavy: 'w_spin', alt: 'w_slash', altHeavy: 'w_overhead', sweep: 'sweep', launcher: 'uppercut' },
  axe:       { light: 'w_slash', heavy: 'w_heavy', alt: 'w_overhead', altHeavy: 'w_heavy', sweep: 'sweep', launcher: 'uppercut' },
  spear:     { light: 'w_thrust', heavy: 'w_thrust_long', alt: 'w_slash', altHeavy: 'w_overhead', sweep: 'sweep', launcher: 'uppercut' },
  twin:      { light: 'w_dual', heavy: 'w_slash', alt: 'w_thrust', altHeavy: 'w_dual', sweep: 'sweep', launcher: 'uppercut' },
};

export { lerpPose };

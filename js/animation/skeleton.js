/* Skeletal rig: joints with parent-relative angles, limits, bone lengths.
   FK for upper body; legs solved with two-bone IK (see ik.js).
   Units: pixels. Pose angles in degrees, 0 = rest direction. */

export const JOINTS = [
  // name, parent, rest angle (deg, canvas space where -90 = up), length, [min,max]
  { name: 'pelvis',  parent: null,      rest: 0,    len: 0,   min: -40, max: 40 },
  { name: 'spine',   parent: 'pelvis',  rest: -90,  len: 46,  min: -35, max: 45 },
  { name: 'chest',   parent: 'spine',   rest: 0,    len: 44,  min: -30, max: 30 },
  { name: 'neck',    parent: 'chest',   rest: -90,  len: 12,  min: -25, max: 25 },
  { name: 'head',    parent: 'neck',    rest: 0,    len: 26,  min: -30, max: 30 },
  // arms (rest hanging down = +90 in canvas space)
  { name: 'shoulderL', parent: 'chest', rest: 90,   len: 0,   min: -180, max: 180 },
  { name: 'upperArmL', parent: 'shoulderL', rest: 0, len: 40, min: -150, max: 150 },
  { name: 'foreArmL',  parent: 'upperArmL', rest: 0, len: 38, min: -150, max: 10 },
  { name: 'handL',     parent: 'foreArmL',  rest: 0, len: 12, min: -60, max: 60 },
  { name: 'shoulderR', parent: 'chest', rest: 90,   len: 0,   min: -180, max: 180 },
  { name: 'upperArmR', parent: 'shoulderR', rest: 0, len: 40, min: -150, max: 150 },
  { name: 'foreArmR',  parent: 'upperArmR', rest: 0, len: 38, min: -150, max: 10 },
  { name: 'handR',     parent: 'foreArmR',  rest: 0, len: 12, min: -60, max: 60 },
  // legs: rest pointing down (+90)
  { name: 'hipL',    parent: 'pelvis', rest: 90,   len: 0,   min: -180, max: 180 },
  { name: 'thighL',  parent: 'hipL',   rest: 0,    len: 52,  min: -95, max: 130 },
  { name: 'shinL',   parent: 'thighL', rest: 0,    len: 50,  min: -150, max: 5 },
  { name: 'footL',   parent: 'shinL',  rest: 90,   len: 20,  min: -50, max: 50 },
  { name: 'hipR',    parent: 'pelvis', rest: 90,   len: 0,   min: -180, max: 180 },
  { name: 'thighR',  parent: 'hipR',   rest: 0,    len: 52,  min: -95, max: 130 },
  { name: 'shinR',   parent: 'thighR', rest: 0,    len: 50,  min: -150, max: 5 },
  { name: 'footR',   parent: 'shinR',  rest: 90,   len: 20,  min: -50, max: 50 },
];

export const JOINT_INDEX = {};
JOINTS.forEach((j, i) => { JOINT_INDEX[j.name] = i; });

/* Base neutral pose (fighting stance handled by poses.js overlays) */
export function basePose() {
  const p = { rootX: 0, rootY: 0, lean: 0 };
  JOINTS.forEach((j) => { p[j.name] = 0; });
  return p;
}

export function clampPose(pose) {
  const out = { ...pose };
  for (const j of JOINTS) {
    if (out[j.name] !== undefined) {
      out[j.name] = Math.max(j.min, Math.min(j.max, out[j.name]));
    }
  }
  return out;
}

export function lerp(a, b, t) { return a + (b - a) * t; }

export function lerpPose(a, b, t) {
  const out = { rootX: lerp(a.rootX, b.rootX, t), rootY: lerp(a.rootY, b.rootY, t), lean: lerp(a.lean, b.lean, t) };
  for (const j of JOINTS) {
    const av = a[j.name] !== undefined ? a[j.name] : 0;
    const bv = b[j.name] !== undefined ? b[j.name] : 0;
    out[j.name] = lerp(av, bv, t);
  }
  return out;
}

/* Forward kinematics: compute world position + angle of every joint.
   Returns { pos: {name -> {x,y}}, ang: {name -> deg} }.
   `scale` sizes the fighter; `flip` mirrors for facing left. */
export function solveFK(pose, scale = 1, facing = 1) {
  const pos = Object.create(null);
  const ang = Object.create(null);
  const lean = (pose.lean || 0) * facing;
  for (const j of JOINTS) {
    let parentWorld = 0;
    let px = 0, py = 0;
    if (j.parent) {
      parentWorld = ang[j.parent];
      px = pos[j.parent].x;
      py = pos[j.parent].y;
    } else {
      // root: pelvis placed via rootX/rootY (facing-aware)
      pos.pelvis = { x: (pose.rootX || 0) * facing, y: pose.rootY || 0 };
      ang.pelvis = lean;
      continue;
    }
    let local = j.rest + (pose[j.name] || 0);
    if (j.parent === 'pelvis') local += 0;
    // shoulders/hips attach at pelvis/spine with lateral offset handled by rest
    let world = parentWorld + local;
    if (j.name === 'shoulderL') world = parentWorld + 90 + (pose[j.name] || 0) * facing;
    if (j.name === 'shoulderR') world = parentWorld + 90 + (pose[j.name] || 0) * facing;
    if (j.name === 'hipL' || j.name === 'hipR') world = parentWorld + 90 + (pose[j.name] || 0);
    ang[j.name] = world;
    const rad = (world * Math.PI) / 180;
    // attach point: offset from parent along parent's direction for chained bones,
    // shoulders/hips attach with lateral offset perpendicular to spine
    let ax = px, ay = py;
    if (j.name === 'shoulderL') { ax = px - 8 * scale * facing; ay = py + 4 * scale; }
    else if (j.name === 'shoulderR') { ax = px + 8 * scale * facing; ay = py + 4 * scale; }
    else if (j.name === 'hipL') { ax = px - 7 * scale * facing; ay = py - 2 * scale; }
    else if (j.name === 'hipR') { ax = px + 7 * scale * facing; ay = py - 2 * scale; }
    else {
      const prad = (parentWorld * Math.PI) / 180;
      const plen = (JOINTS[JOINT_INDEX[j.parent]].len || 0) * scale;
      ax = px + Math.cos(prad) * plen;
      ay = py + Math.sin(prad) * plen;
    }
    pos[j.name] = { x: ax + Math.cos(rad) * (j.len * scale) * 0, y: ay + Math.sin(rad) * (j.len * scale) * 0 };
    // store joint ORIGIN (attach point); bone extends from here by len along world angle
    pos[j.name] = { x: ax, y: ay };
  }
  // tip positions helper computed on demand
  return { pos, ang, scale, facing };
}

/* world point at the far end of a bone */
export function boneTip(fk, name) {
  const j = JOINTS[JOINT_INDEX[name]];
  const o = fk.pos[name];
  const rad = (fk.ang[name] * Math.PI) / 180;
  return {
    x: o.x + Math.cos(rad) * j.len * fk.scale,
    y: o.y + Math.sin(rad) * j.len * fk.scale,
  };
}

/* mid point of a bone (for hitbox capsules) */
export function boneMid(fk, name) {
  const j = JOINTS[JOINT_INDEX[name]];
  const o = fk.pos[name];
  const rad = (fk.ang[name] * Math.PI) / 180;
  return {
    x: o.x + Math.cos(rad) * j.len * fk.scale * 0.5,
    y: o.y + Math.sin(rad) * j.len * fk.scale * 0.5,
  };
}

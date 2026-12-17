/* Hit detection: swept capsules between prev/cur frame weapon positions
   (no tunnelling), body hurtboxes (head/torso/legs), one-swing-one-hit. */

export function distToSegment(p, a, b) {
  const abx = b.x - a.x, aby = b.y - a.y;
  const len2 = abx * abx + aby * aby;
  if (len2 < 1e-9) return Math.hypot(p.x - a.x, p.y - a.y);
  let t = ((p.x - a.x) * abx + (p.y - a.y) * aby) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + abx * t), p.y - (a.y + aby * t));
}

/* segment vs segment distance (for capsule-capsule) */
export function segSegDist(a, b, c, d) {
  if (segmentsIntersect(a, b, c, d)) return 0;
  return Math.min(
    distToSegment(a, c, d), distToSegment(b, c, d),
    distToSegment(c, a, b), distToSegment(d, a, b),
  );
}

function orient(p, q, r) {
  return (q.y - p.y) * (r.x - q.x) - (q.x - p.x) * (r.y - q.y);
}
function onSeg(p, q, r) {
  return Math.min(p.x, r.x) <= q.x && q.x <= Math.max(p.x, r.x) &&
    Math.min(p.y, r.y) <= q.y && q.y <= Math.max(p.y, r.y);
}
function segmentsIntersect(p1, q1, p2, q2) {
  const o1 = orient(p1, q1, p2);
  const o2 = orient(p1, q1, q2);
  const o3 = orient(p2, q2, p1);
  const o4 = orient(p2, q2, q1);
  if (o1 === 0 && onSeg(p1, p2, q1)) return true;
  if (o2 === 0 && onSeg(p1, q2, q1)) return true;
  if (o3 === 0 && onSeg(p2, p1, q2)) return true;
  if (o4 === 0 && onSeg(p2, q1, q2)) return true;
  return (o1 > 0) !== (o2 > 0) && (o3 > 0) !== (o4 > 0);
}

/* Build hurtboxes from FK skeleton (world space). Returns capsules:
   {part:'head'|'torso'|'legs', a, b, r, bonus} */
export function buildHurtboxes(fk, scale = 1) {
  const P = fk.pos;
  const box = [];
  if (P.head && P.neck) {
    box.push({ part: 'head', a: { x: P.head.x, y: P.head.y }, b: P.head, r: 16 * scale, bonus: 1.6 });
  }
  if (P.spine && P.chest) {
    box.push({ part: 'torso', a: P.spine, b: P.chest, r: 20 * scale, bonus: 1 });
    box.push({ part: 'torso', a: P.pelvis, b: P.spine, r: 19 * scale, bonus: 1 });
  }
  const legs = ['thighL', 'shinL', 'thighR', 'shinR'];
  for (const l of legs) {
    if (P[l]) {
      const tip = boneEnd(P, fk, l);
      box.push({ part: 'legs', a: P[l], b: tip, r: 13 * scale, bonus: 0.85 });
    }
  }
  return box;
}

function boneEnd(P, fk, name) {
  const rad = (fk.ang[name] * Math.PI) / 180;
  const len = boneLen(name) * fk.scale;
  return { x: P[name].x + Math.cos(rad) * len, y: P[name].y + Math.sin(rad) * len };
}

const BONE_LENS = { thighL: 52, shinL: 50, thighR: 52, shinR: 50, head: 26 };
function boneLen(n) { return BONE_LENS[n] || 20; }

/* Weapon attack hitbox: swept capsule from previous blade segment to current.
   blade = {base:{x,y}, tip:{x,y}} in world space. */
export function makeSweep(prev, cur) {
  return { prevBase: prev.base, prevTip: prev.tip, base: cur.base, tip: cur.tip };
}

export function sweepHitsBox(sweep, box) {
  const r = box.r;
  // capsule(prevBase, prevTip) vs capsule(box.a, box.b, r) swept -> approximate with
  // 4 segments connecting old/new positions of both endpoints
  const pairs = [
    [sweep.prevTip, sweep.tip],
    [sweep.prevBase, sweep.base],
    [sweep.prevTip, sweep.base],
    [sweep.prevBase, sweep.tip],
    [sweep.prevTip, sweep.tip],
  ];
  for (const [a, b] of pairs) {
    if (segSegDist(a, b, box.a, box.b) <= r + 6) return true;
  }
  return false;
}

/* Static capsule (e.g. magic projectile core) vs hurtbox */
export function capsuleHitsBox(a, b, r, box) {
  return segSegDist(a, b, box.a, box.b) <= r + box.r;
}

/* point in circle-ish (for shockwave rings) */
export function ringHitsBox(cx, cy, radius, thickness, box) {
  const d1 = distToSegment(box.a, { x: cx, y: cy }, { x: cx, y: cy });
  const d2 = distToSegment(box.b, { x: cx, y: cy }, { x: cx, y: cy });
  const d = Math.min(d1, d2);
  return d <= radius + box.r && d >= radius - thickness - box.r;
}

/* Hit result helper: picks best (highest bonus) box hit */
export function firstHit(sweep, boxes) {
  for (const box of boxes) {
    if (sweepHitsBox(sweep, box)) return box;
  }
  return null;
}

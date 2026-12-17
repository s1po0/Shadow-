/* Two-bone IK for legs so feet stay planted (no slide / float).
   Given hip origin, target foot position and bone lengths, returns
   thigh & shin world angles; converted back to parent-relative pose. */

const D2R = Math.PI / 180;
const R2D = 180 / Math.PI;

/* Solve in world space. Returns {thighDeg, shinDeg, knee:{x,y}} as WORLD angles. */
export function solveTwoBone(hip, target, l1, l2, bendDir = 1) {
  let dx = target.x - hip.x;
  let dy = target.y - hip.y;
  let d = Math.hypot(dx, dy);
  const maxD = (l1 + l2) * 0.999;
  const minD = Math.abs(l1 - l2) + 0.01;
  if (d < 0.0001) { dx = 0; dy = 1; d = 0.0001; }
  if (d > maxD) { dx *= maxD / d; dy *= maxD / d; d = maxD; }
  if (d < minD) { dx *= minD / d; dy *= minD / d; d = minD; }
  const baseAng = Math.atan2(dy, dx);
  const cosA = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
  const a = Math.acos(Math.max(-1, Math.min(1, cosA)));
  const thighWorld = baseAng - a * bendDir;
  const knee = {
    x: hip.x + Math.cos(thighWorld) * l1,
    y: hip.y + Math.sin(thighWorld) * l1,
  };
  const shinWorld = Math.atan2(target.y - knee.y, target.x - knee.x);
  return {
    thighDeg: thighWorld * R2D,
    shinDeg: shinWorld * R2D,
    knee,
    foot: { x: hip.x + Math.cos(thighWorld) * l1 + Math.cos(shinWorld) * l2,
            y: hip.y + Math.sin(thighWorld) * l1 + Math.sin(shinWorld) * l2 },
  };
}

/* Convert world bone angles into parent-relative pose deltas for the skeleton.
   parentWorldDeg: world angle of the parent joint at rest for this pose chain. */
export function worldToPose(worldDeg, parentWorldDeg, restDeg) {
  return worldDeg - parentWorldDeg - restDeg;
}

/* Convenience: given fk (from solveFK after upper-body pose), a leg side and a
   foot TARGET in world space, mutate pose thigh/shin so IK reaches it.
   Works iteratively: recompute hip position from current pose (legs only). */
export function applyLegIK(pose, fk, side, target, scale = 1, bendDir = 1) {
  const hipName = side === 'L' ? 'hipL' : 'hipR';
  const thighName = side === 'L' ? 'thighL' : 'thighR';
  const shinName = side === 'L' ? 'shinL' : 'shinR';
  const l1 = 52 * scale;
  const l2 = 50 * scale;
  const hip = fk.pos[hipName];
  if (!hip) return;
  const res = solveTwoBone(hip, target, l1, l2, bendDir);
  // parent world angles: hip world = pelvis world + 90 (+pose delta, ~0)
  const pelvisWorld = fk.ang.pelvis || 0;
  const thighParentWorld = pelvisWorld + 90;
  pose[thighName] = res.thighDeg - thighParentWorld;
  // shin parent = thigh world
  pose[shinName] = res.shinDeg - res.thighDeg;
  // clamp against joint limits
  const tDef = side === 'L' ? THIGH_LIMIT : THIGH_LIMIT;
  pose[thighName] = Math.max(tDef[0], Math.min(tDef[1], pose[thighName]));
  const sDef = SHIN_LIMIT;
  pose[shinName] = Math.max(sDef[0], Math.min(sDef[1], pose[shinName]));
}

const THIGH_LIMIT = [-95, 130];
const SHIN_LIMIT = [-150, 5];

/* Compute a foot target for locomotion: stride driven by distance travelled.
   phase 0..1, stanceHeight: ground y. Returns world {x,y}. */
export function footTarget(gx, gy, stridePhase, strideLen, lift, groundY, scale = 1) {
  const p = ((stridePhase % 1) + 1) % 1;
  // plant at -strideLen/2, lift off at +strideLen/2 (relative to body center)
  const x = gx + (p - 0.5) * strideLen;
  let y = groundY;
  if (p > 0.6) {
    const s = (p - 0.6) / 0.4;
    y = groundY - Math.sin(s * Math.PI) * lift * scale;
  }
  return { x, y };
}

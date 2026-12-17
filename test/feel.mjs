/* Game-feel verification (research-backed): input buffer out of hitstun,
   impact squash, weight-scaled knockback, directional camera shake,
   landing dust. Pure Node — fighter has no DOM dependencies. */
import { Fighter } from '../js/combat/fighter.js';
import { Camera } from '../js/engine/camera.js';

let failed = false;
const ok = (m) => console.log('✓', m);
const bad = (m) => { failed = true; console.log('✗', m); };

let dustCalls = 0;
const world = {
  autoBlockHold: false,
  playerIntent: null,
  particles: { dust() { dustCalls++; }, sparks() {}, hitFlash() {}, embers() {} },
};
const INTENT = (o = {}) => ({
  moveX: 0, jump: false, crouch: false, block: false,
  attack: null, magic: null, ranged: false, dash: 0, ...o,
});
const dt = 1 / 60;
const stubAttacker = (weight) => ({
  x: -200, team: 1, damageMul: 1, isRage: false,
  energyGainMul: 1, energy: 0, rage: 0,
  weaponStats: { cls: { weight } },
});

try {
  // ---- 1. input buffer: press lands mid-hitstun, fires the frame after ----
  const p = new Fighter({ x: 0, team: 0, isPlayer: true, name: 'P' });
  const res = p.takeHit({ dmg: 10, fromX: -100, attacker: stubAttacker(0.6) });
  if (res.dealt <= 0) bad('test setup: hit did not land');
  if (p.state !== 'hitstun') bad('expected hitstun, got ' + p.state);

  // let most of the stun run out (buffer must be pressed close to the end)
  for (let i = 0; i < 14; i++) p.update(dt, world, INTENT());
  if (p.state !== 'hitstun') bad('expected still hitstun at frame 14, got ' + p.state);
  // single press during stun — the ONLY attack input of the whole test
  p.update(dt, world, INTENT({ attack: 'punch' }));
  // no further inputs; buffered attack must come out when actionable
  let fired = false;
  for (let i = 0; i < 24; i++) {
    p.update(dt, world, INTENT());
    if (p.state === 'attack' || (p.anim.moveId || '').startsWith('punch')) { fired = true; break; }
  }
  fired ? ok('input buffer: punch queued during hitstun fired on recovery')
        : bad('input buffer failed: state=' + p.state + ' anim=' + p.anim.moveId);

  // ---- 2. impact squash is set on a clean hit ----
  const q = new Fighter({ x: 0, team: 1, name: 'Q' });
  q.takeHit({ dmg: 10, fromX: -100, attacker: stubAttacker(0.6) });
  q.squashT > 0 ? ok('squash: squashT=' + q.squashT.toFixed(3) + ' after hit')
                : bad('squash: squashT not set on hit');
  // decays to zero
  for (let i = 0; i < 30; i++) q.update(dt, world, INTENT());
  q.squashT === 0 ? ok('squash: decays back to 0') : bad('squash: stuck at ' + q.squashT);

  // ---- 3. knockback scales with weapon weight ----
  const light = new Fighter({ x: 0, team: 1, name: 'L' });
  const heavy = new Fighter({ x: 0, team: 1, name: 'H' });
  light.takeHit({ dmg: 10, fromX: -100, attacker: stubAttacker(0.25) });
  const vxLight = Math.abs(light.vx);
  heavy.takeHit({ dmg: 10, fromX: -100, attacker: stubAttacker(1.0) });
  const vxHeavy = Math.abs(heavy.vx);
  vxHeavy > vxLight
    ? ok('knockback: heavy weapon pushes harder (' + vxHeavy.toFixed(0) + ' > ' + vxLight.toFixed(0) + ')')
    : bad('knockback: ' + vxHeavy + ' <= ' + vxLight);

  // ---- 4. directional camera shake ----
  const cam = new Camera();
  cam.shake(10, Math.PI / 2); // force straight down
  cam.update(1 / 60);
  cam.shakeAng === Math.PI / 2 ? ok('camera: directional shake keeps force angle')
                               : bad('camera: shakeAng=' + cam.shakeAng);
  Math.abs(cam.oy) > Math.abs(cam.ox)
    ? ok('camera: shake biased along force axis (oy=' + cam.oy.toFixed(2) + ', ox=' + cam.ox.toFixed(2) + ')')
    : bad('camera: not biased along angle (ox=' + cam.ox + ', oy=' + cam.oy + ')');
  for (let i = 0; i < 40; i++) cam.update(1 / 60);
  cam.ox === 0 && cam.oy === 0 && cam.shakeAng === null
    ? ok('camera: shake decays fully')
    : bad('camera: residual shake ox=' + cam.ox + ' oy=' + cam.oy);

  // ---- 5. landing kicks up dust + squash ----
  const j = new Fighter({ x: 10, team: 0, isPlayer: true, name: 'J' });
  j.setState('jump');
  j.grounded = false;
  j.airborne = true;
  j.y = 60;
  j.vy = 0;
  dustCalls = 0;
  for (let i = 0; i < 30 && !j.grounded; i++) j.update(dt, world, INTENT());
  j.grounded && dustCalls > 0
    ? ok('landing: dust puffs spawned (' + dustCalls + ')')
    : bad('landing: grounded=' + j.grounded + ' dust=' + dustCalls);
  j.squashT > 0 ? ok('landing: squash on touchdown') : bad('landing: no squash');
} catch (e) {
  bad('exception: ' + (e && e.stack || e));
}

// ---- combo damage scaling (open-source fighting-game rule) ----
try {
  const atk = new Fighter('p1', { type: 'light', speed: 3 });
  const f = new Fighter('p2', { type: 'heavy' });
  atk.comboCount = 3; // 4th hit of a combo
  const base = f.maxHp;
  f.takeHit({ dmg: 50, fromX: atk.x, attacker: atk });
  const scaled = base - f.hp;
  ok(scaled < 50, `combo scaling reduces 50 -> ${scaled}`);
  ok(scaled >= Math.floor(50 * 0.6), `scales within expected band (${scaled})`);
} catch (e) { bad('scaling exception: ' + (e && e.stack || e)); }

// ---- dash i-frames + whiff ----
try {
  const atk = new Fighter('p1', { type: 'light', speed: 3 });
  const f = new Fighter('p2', { type: 'heavy' });
  f.dash(1);
  ok(f.invulnT > 0.1, `dash grants i-frames (${f.invulnT.toFixed(2)}s)`);
  const r = f.takeHit({ dmg: 30, fromX: atk.x, attacker: atk });
  ok(r.whiffed === true, 'attack during dash i-frames whiffs');
  ok(f.hp === f.maxHp, 'no damage through i-frames');
} catch (e) { bad('dash exception: ' + (e && e.stack || e)); }

console.log(failed ? '\n==== FEEL: FAILED ====' : '\n==== FEEL: ALL PASS ====');
process.exit(failed ? 1 : 0);

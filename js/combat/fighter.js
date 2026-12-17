/* Fighter: shared state machine for player AND AI (no cheating).
   Uses animator + FK skeleton + leg IK + hurtboxes + blade trail. */

import { Animator } from '../animation/animator.js';
import { solveFK, boneTip, clampPose, lerpPose } from '../animation/skeleton.js';
import { stancePose, crouchPose, jumpPose, blockPose, dashPose, getMoveDefs, WEAPON_MOVES } from '../animation/poses.js';
import { applyLegIK } from '../animation/ik.js';
import { Chain } from '../animation/springs.js';
import { buildHurtboxes, makeSweep } from './hitboxes.js';
import { BladeTrail, resolveWeapon, drawWeapon, WEAPON_CLASSES } from './weapons.js';
import { SPELLS } from './magic.js';

const GROUND_Y = 0;
const GRAVITY = 2400;
const MOVE_SPEED = 300;
const BACK_SPEED = 230;
const JUMP_VEL = -880;
const CROUCH_SPEED = 150;

export class Fighter {
  constructor({ x = 0, team = 0, scale = 1, name = 'Fighter', weaponItem = null,
    armorItem = null, helmetItem = null, stats = null, isPlayer = false, color = '#ff7a2f' }) {
    this.name = name;
    this.team = team;          // 0 = player side, 1 = enemy side
    this.isPlayer = isPlayer;
    this.color = color;
    this.scale = scale;
    this.x = x;
    this.y = GROUND_Y;         // foot line
    this.vx = 0; this.vy = 0;
    this.facing = team === 0 ? 1 : -1;
    this.state = 'idle';       // idle walk crouch jump attack block hitstun down getup dash dead cast win taunt
    this.stateT = 0;
    this.hp = 100;
    this.maxHp = (stats && stats.maxHp) || 100;
    this.energy = 0;           // shadow energy 0..100
    this.rage = 0;             // 0..100
    this.rageTimer = 0;
    this.rageFlash = 0;
    this.stamina = 100;
    this.ammo = 5; this.ammoMax = 5; this.ammoRegenT = 0;
    this.anim = new Animator();
    this.weaponItem = weaponItem || { id: 'w_fists_1', cls: 'fists', tier: 'common', damage: 6, speed: 1, reach: 70 };
    this.armorItem = armorItem;
    this.helmetItem = helmetItem;
    this.weaponStats = resolveWeapon(this.weaponItem);
    this.moveSet = WEAPON_MOVES[this.weaponStats.cls.id] || WEAPON_MOVES.fists;
    this.trail = new BladeTrail(10);
    this.scarf = new Chain({ segments: 7, segLen: 11, gravity: 900, damping: 0.84 });
    this.hair = new Chain({ segments: 5, segLen: 9, gravity: 700, damping: 0.82 });
    this.pose = stancePose();
    this.prevPose = stancePose();
    this.fk = null;
    this.hurtboxes = [];
    this.attackHit = false;    // one swing one hit
    this.attackId = 0;
    this.blocking = false;
    this.blockCrouch = false;
    this.perfectWindow = 0;   // frames remaining of parry window
    this.hitstunT = 0;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.lastHitBy = null;
    this.airborne = false;
    this.grounded = true;
    this.dashDir = 0;
    this.dashT = 0;
    this.turnPending = false;
    this.dead = false;
    this.koT = 0;
    this.invulnT = 0;
    this.cloneOwner = null;
    this.aiIntent = { moveX: 0, jump: false, crouch: false, block: false, attack: null, magic: null, ranged: false, dash: 0 };
    this.chainNext = null;
    this.chainT = 0;
    this._wallCd = 0;
    this.walkPhase = 0;
    this.walkDist = 0;
    this.footLPlant = null;
    this.footRPlant = null;
    this.settle = 0;
    this.hurtFlash = 0;
    this.squashT = 0;      // impact squash (game feel)
    this._buf = null;      // input buffer entry
    this._bufT = 0;        // buffer frames left
    this._world = null;
    this.castT = 0;
    this.energyGainMul = 1;
    this.damageMul = 1;
    this.speedMul = 1;
    this._applyStats(stats);
    this.reset(x);
  }

  _applyStats(stats) {
    if (!stats) return;
    if (stats.maxHp) { this.maxHp = stats.maxHp; this.hp = this.maxHp; }
    if (stats.damageMul) this.damageMul = stats.damageMul;
    if (stats.speedMul) this.speedMul = stats.speedMul;
    if (stats.energyGain) this.energyGainMul = stats.energyGain;
    if (stats.crit) this.baseCrit = stats.crit;
  }

  reset(x) {
    this.x = x;
    this.y = GROUND_Y;
    this.vx = 0; this.vy = 0;
    this.hp = this.maxHp;
    this.energy = 0;
    this.rage = 0;
    this.rageTimer = 0;
    this.stamina = 100;
    this.ammo = this.ammoMax;
    this.state = 'idle';
    this.stateT = 0;
    this.dead = false;
    this.airborne = false;
    this.grounded = true;
    this.anim.reset();
    this.pose = stancePose();
    this.facing = this.team === 0 ? 1 : -1;
    this.comboCount = 0;
    this.invulnT = 0;
    this.trail.buf.length = 0;
  }

  get weaponMoves() { return this.moveSet; }

  get isRage() { return this.rageTimer > 0; }

  /* ---------- state helpers ---------- */
  setState(s) {
    this.state = s;
    this.stateT = 0;
  }

  canAct() {
    return !this.dead && (this.state === 'idle' || this.state === 'walk' ||
      this.state === 'crouch' || this.state === 'block' || this.state === 'dash' ||
      (this.state === 'attack' && this.anim.canCancel) ||
      (this.state === 'jump' && this.airborne));
  }

  /* ---------- actions ---------- */
  startAttack(moveId) {
    const def = getMoveDefs()[moveId];
    if (!def || this.dead) return false;
    if (this.state === 'attack') {
      // combo chain window
      if (this.anim.canCancel && this.chainNext) {
        this.attackId++;
        this.attackHit = false;
        this.anim.play(this.chainNext, { blend: 3 });
        this.chainNext = null;
        this.stateT = 0;
        if (def.sound) this._sound = def.sound;
        return true;
      }
      return false;
    }
    if (!this.canAct() && this.state !== 'jump') return false;
    this.attackId++;
    this.attackHit = false;
    this.anim.play(moveId, { blend: 4 });
    this.setState('attack');
    this.blocking = false;
    const d = getMoveDefs()[moveId];
    this.chainNext = d.next || null;
    if (d.sound) this._sound = d.sound;
    if (d.ranged) this._throwNow = true;
    return true;
  }

  startBlock(crouch) {
    if (this.dead) return;
    if (this.state === 'attack' && !this.anim.canCancel) return;
    this.blocking = true;
    this.blockCrouch = crouch;
    if (this.state !== 'block') {
      this.setState('block');
      this.anim.play(crouch ? 'block_recoil_c' : 'block_recoil', { blend: 3, restart: false });
      // use pose directly via blockPose in sample override
    }
    this.perfectWindow = 6;
  }

  stopBlock() {
    this.blocking = false;
    if (this.state === 'block') this.setState('idle');
  }

  jump() {
    if (!this.grounded || this.dead) return;
    if (this.state === 'attack' && !this.anim.canCancel) return;
    this.vy = JUMP_VEL;
    this.grounded = false;
    this.airborne = true;
    this.setState('jump');
    this.anim.play('none', { blend: 2 });
    this._jumpPhase = 'crouch';
    this._jumpT = 0;
    this._sound = 'jump';
  }

  dash(dir) {
    if (this.dead) return;
    if (this.state === 'attack' && !this.anim.canCancel) return;
    if (this.state === 'dash' && this.stateT < 8) return;
    this.dashDir = dir;
    this.dashT = 0.22;
    this.invulnT = Math.max(this.invulnT, 0.16); // i-frames during dash
    this.setState('dash');
    this.invulnT = 0.08;
    this._sound = 'dash';
    this.anim.play('none', { blend: 2 });
  }

  startCast(spellId) {
    if (this.dead || this.energy < (SPELLS[spellId]?.cost || 999)) return false;
    if (!this.canAct()) return false;
    this.energy -= SPELLS[spellId].cost;
    this.pendingSpell = spellId;
    this.anim.play('cast', { blend: 5 });
    this.setState('cast');
    this.castT = 0;
    this._sound = 'whooshMagic';
    return true;
  }

  throwRanged() {
    if (this.dead || this.ammo < 1) return false;
    if (!this.canAct()) return false;
    this.ammo--;
    this.ammoRegenT = 0;
    this.anim.play('throw_knife', { blend: 4 });
    this.setState('attack');
    this.attackId++;
    this.attackHit = false;
    this._throwNow = true;
    this._sound = 'throwKnife';
    return true;
  }

  faceTowards(tx) {
    const want = tx > this.x ? 1 : -1;
    if (want !== this.facing && this.grounded &&
      (this.state === 'idle' || this.state === 'walk' || this.state === 'crouch')) {
      // state-based guard: 'turn' itself blocks retriggering
      this.anim.play('turn', { blend: 4 });
      this.setState('turn');
      this._turnTo = want;
    }
  }

  /* ---------- damage ---------- */
  takeHit({ dmg, fromX, kind = 'strike', knockdown = false, launch = false, headHit = false, attacker = null, canBlock = true }) {
    if (this.dead || this.invulnT > 0) return { dealt: 0, blocked: false, parried: false, whiffed: true };
    let damage = Math.max(1, Math.round(dmg * (attacker ? attacker.damageMul : 1)));
    if (attacker && attacker.isRage) damage = Math.round(damage * 1.4);
    if (headHit) damage = Math.round(damage * 1.6);
    const fromFront = (fromX - this.x) * this.facing > 0;

    // parry: blocking and within perfect window
    if (this.blocking && this.perfectWindow > 0 && canBlock) {
      this.perfectWindow = 0;
      this.stamina = Math.min(100, this.stamina + 10);
      this.anim.play('block_recoil', { blend: 2 });
      return { dealt: 0, blocked: true, parried: true, attacker };
    }
    // block reduces damage & drains stamina
    if (this.blocking && canBlock && !knockdown) {
      const chip = Math.max(1, Math.round(damage * 0.18));
      this.stamina -= damage * 0.55;
      this.hp -= chip;
      this.anim.play(this.blockCrouch ? 'block_recoil_c' : 'block_recoil', { blend: 2 });
      this.setState('block');
      this.vx = (fromX < this.x ? 1 : -1) * 140;
      if (this.stamina <= 0) {
        // guard break
        this.stamina = 0;
        this.blocking = false;
        this._guardBroken = 18;
        this.anim.play('hit_heavy', { blend: 3 });
        this.setState('hitstun');
        this.hitstunT = 0.5;
        return { dealt: chip, blocked: false, parried: false, guardBreak: true, attacker };
      }
      return { dealt: chip, blocked: true, parried: false, attacker };
    }

    // combo damage scaling: later hits in a combo deal less
    if (attacker && attacker.comboCount > 0) {
      damage = Math.max(1, Math.round(damage * Math.max(0.35, 1 - attacker.comboCount * 0.08)));
    }

    // clean hit
    this.hp -= damage;
    this.hurtFlash = 0.14;
    this.squashT = kind === 'launch' ? 0.18 : 0.14; // impact squash
    this.blocking = false;
    // knockback scales with attacker weapon weight (heavy pushes harder)
    const wMul = attacker && attacker.weaponStats && attacker.weaponStats.cls
      ? 0.75 + attacker.weaponStats.cls.weight * 0.5 : 1;
    const kb = (kind === 'sweep' ? 260 : kind === 'launch' ? 200 : 210) *
      wMul * (headHit ? 1.15 : 1);
    this.vx = (fromX < this.x ? 1 : -1) * kb;
    if (attacker) {
      attacker.energy = Math.min(100, attacker.energy + 7 * attacker.energyGainMul);
      this.energy = Math.min(100, this.energy + 5);
      attacker.rage = Math.min(100, attacker.rage + 6);
      this.rage = Math.min(100, this.rage + 4);
    }
    this.lastHitBy = attacker || null;

    if (this.hp <= 0) {
      this.hp = 0;
      this._die(fromX, attacker);
      return { dealt: damage, blocked: false, parried: false, ko: true, attacker };
    }

    if (launch || kind === 'launch') {
      this.anim.play('hit_launch', { blend: 3 });
      this.setState('hitstun');
      this.hitstunT = 0.5;
      this.vy = -560;
      this.grounded = false;
      this.airborne = true;
    } else if (knockdown || kind === 'sweep') {
      this.anim.play('knockdown', { blend: 3 });
      this.setState('down');
      this.hitstunT = 0.8;
    } else {
      const heavy = damage >= 12 || kind === 'heavy';
      this.anim.play(heavy ? 'hit_heavy' : 'hit_light', { blend: 3 });
      this.setState('hitstun');
      this.hitstunT = heavy ? 0.42 : 0.24;
    }
    return { dealt: damage, blocked: false, parried: false, headHit, attacker };
  }

  _die(fromX, attacker) {
    this.dead = true;
    this.koT = 0;
    this.blocking = false;
    const fromFront = (fromX - this.x) * this.facing > 0;
    this.anim.play('ko', { blend: 4 });
    this.setState('dead');
    this.vx = (fromX < this.x ? 1 : -1) * 320;
    this.vy = -420;
    this.grounded = false;
    if (attacker) attacker._lastKO = this;
  }

  /* ---------- per-frame update ---------- */
  update(dt, world, intentArg) {
    if (world) this._world = world;
    if (this.dead) {
      this.koT += dt;
      this.anim.update(dt); // KO anim advances here (no state handler runs)
      this._physics(dt);
      this._samplePose(dt);
      this._aftermath(dt);
      return;
    }
    this.stateT += dt;
    this.invulnT = Math.max(0, this.invulnT - dt);
    this.hurtFlash = Math.max(0, this.hurtFlash - dt);
    this.squashT = Math.max(0, this.squashT - dt);
    if (this._wallCd > 0) this._wallCd -= dt;
    this.rageFlash = Math.max(0, this.rageFlash - dt);
    if (this.rageTimer > 0) this.rageTimer -= dt;
    this.perfectWindow = Math.max(0, this.perfectWindow - 1);
    if (this._guardBroken > 0) this._guardBroken--;

    // ammo regen
    if (this.ammo < this.ammoMax) {
      this.ammoRegenT += dt;
      if (this.ammoRegenT > 2.6) { this.ammo++; this.ammoRegenT = 0; }
    }

    // combo decay
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }

    // stamina regen when not blocking
    if (!this.blocking && this.stamina < 100 && this._guardBroken <= 0) {
      this.stamina = Math.min(100, this.stamina + dt * 14);
    }

    let intent = intentArg ||
      (this.isPlayer ? (world.playerIntent || this.aiIntent) : this.aiIntent);

    // input buffer (~10 frames): presses made while unable to act are
    // queued and released the moment the fighter becomes actionable
    if (this._bufT > 0) {
      this._bufT -= 1;
      if (this._bufT <= 0) this._buf = null;
    }
    if (intent && !this.dead) {
      const wants = intent.attack || intent.magic || intent.ranged || intent.jump;
      if (wants && !this.canAct()) {
        this._buf = { attack: intent.attack, magic: intent.magic,
          ranged: intent.ranged, jump: intent.jump };
        this._bufT = 10;
      } else if (this._buf && this.canAct()) {
        intent = { ...intent,
          attack: intent.attack || this._buf.attack,
          magic: intent.magic || this._buf.magic,
          ranged: intent.ranged || this._buf.ranged,
          jump: intent.jump || this._buf.jump };
        this._buf = null;
        this._bufT = 0;
      }
    }

    switch (this.state) {
      case 'idle': case 'walk': case 'crouch':
        this._actLocomotion(dt, intent, world);
        break;
      case 'turn': {
        // animated turn-around: advances once here, interruptible by any action
        this.anim.update(dt);
        this.vx *= 0.85;
        const wants = intent.attack || intent.jump || intent.block || intent.dash ||
          intent.magic || intent.ranged || intent.moveX || intent.crouch;
        if (wants) {
          this.setState('idle');
          this._actLocomotion(dt, intent, world);
        } else if (this.anim.done) {
          this.facing = this._turnTo || this.facing;
          this.setState('idle');
          this._plantL = null; this._plantR = null;
        }
        break;
      }
      case 'getup':
        this.anim.update(dt);
        this.hitstunT -= dt;
        this.vx *= 0.85;
        if (this.hitstunT <= 0 && this.anim.done) {
          this.setState('idle');
          this.invulnT = 0.2;
        }
        break;
      case 'dash':
        this._actDash(dt, intent);
        break;
      case 'jump':
        this._actJump(dt, intent);
        break;
      case 'attack':
        this._actAttack(dt, intent, world);
        break;
      case 'cast':
        this._actCast(dt, world);
        break;
      case 'block':
        this._actBlock(dt, intent);
        break;
      case 'hitstun':
        this._actHitstun(dt);
        break;
      case 'down':
        this._actDown(dt);
        break;
      case 'dead':
        break;
      default:
        this.setState('idle');
    }

    this._physics(dt);
    this._samplePose(dt);
    this._aftermath(dt);
  }

  _actLocomotion(dt, intent, world) {
    const speed = (MOVE_SPEED * this.speedMul * (this.isRage ? 1.4 : 1));
    let mx = intent.moveX || 0;
    // holding away from opponent = block
    const away = -this.facing;
    const holdingAway = (mx === away) || (mx !== 0 && Math.sign(mx) === away);
    if (intent.block || (holdingAway && world && world.autoBlockHold)) {
      this.startBlock(intent.crouch || intent.moveDown);
      return;
    }
    if (intent.attack && this.canAct()) {
      const map = this.moveSet;
      let id = null;
      const a = intent.attack;
      if (a === 'punch') id = map.light;
      else if (a === 'kick') id = map.alt;
      else if (a === 'heavy') id = map.heavy;
      else if (a === 'heavyAlt') id = map.altHeavy;
      else if (a === 'sweep') id = map.sweep;
      else if (a === 'launcher') id = map.launcher;
      if (id && this.startAttack(id)) return;
    }
    if (intent.magic && this.canAct()) {
      if (this.startCast(intent.magic)) return;
    }
    if (intent.ranged && this.canAct()) {
      if (this.throwRanged()) return;
    }
    if (intent.jump && this.grounded) { this.jump(); return; }
    if (intent.dash && this.grounded) { this.dash(intent.dash); return; }

    if (intent.crouch) {
      this.setState('crouch');
      this.vx = 0;
      this._locoPose = crouchPose();
      return;
    }

    if (mx !== 0) {
      const fwd = Math.sign(mx) === this.facing;
      const sp = (fwd ? speed : BACK_SPEED * this.speedMul) * Math.abs(mx);
      this.vx = Math.sign(mx) * sp;
      this.setState('walk');
      this.walkDist += Math.abs(this.vx) * dt;
      this.walkPhase = (this.walkDist / 90) % 1;
      if (world && world.emitFootstep && this.grounded) {
        const p = this.walkPhase;
        if ((this._lastPhase !== undefined) && ((this._lastPhase < 0.5 && p >= 0.5) || (this._lastPhase > p))) {
          world.emitFootstep(this.x, this.y);
        }
        this._lastPhase = p;
      }
      this._locoPose = null;
    } else {
      this.vx = 0;
      this.setState('idle');
      this._locoPose = null;
      this.walkDist = 0;
      this.walkPhase = 0;
    }
  }

  _actDash(dt, intent) {
    this.dashT -= dt;
    const dir = this.dashDir;
    const ease = Math.max(0, this.dashT / 0.22);
    this.vx = dir * 620 * (0.4 + ease * 0.6);
    this._locoPose = dashPose(dir);
    if (this.dashT <= 0) {
      this.vx = dir * 120;
      this.setState('idle');
      this._locoPose = null;
    }
  }

  _actJump(dt, intent) {
    this._jumpT += dt;
    if (this.vy < -100) this._jumpPhase = 'rise';
    else if (this.vy > 100) this._jumpPhase = 'fall';
    this._locoPose = jumpPose(this._jumpPhase);
    // air attacks
    if (intent.attack && this._jumpPhase !== 'crouch') {
      const id = this.moveSet.altHeavy;
      if (this.state === 'jump' && !this._airAtk) {
        this._airAtk = true;
        this.attackId++;
        this.attackHit = false;
        this.anim.play('flying_kick', { blend: 3 });
        this.setState('attack');
        this._inAir = true;
        this._sound = 'swishHeavy';
        return;
      }
    }
    if (intent.moveX) this.vx += intent.moveX * 380 * dt * 6;
    this.vx = Math.max(-speedClamp(), Math.min(speedClamp(), this.vx));
  }

  _actAttack(dt, intent, world) {
    this.anim.update(dt);
    const def = this.anim.def;
    // slight forward lunge during startup/active
    if (def && !def.ranged && !def.magic) {
      const f = this.anim.frame;
      if (f < def.startup) this.vx *= 0.82;
      else if (f < def.startup + def.active) {
        this.vx = this.facing * 190 * (1 + (this.weaponStats.cls.weight || 0.3));
      } else this.vx *= 0.86;
    } else this.vx *= 0.85;

    // impact event (resolved by Match after pose sampling so the sweep is fresh)
    if (this.anim.firedEvents.has('impact') && !this.attackHit && def) {
      if (def.ranged && this._throwNow) {
        this._throwNow = false;
        this._pendingThrow = true;
      } else if (!def.ranged && !def.magic) {
        this._pendingSwing = def;
      }
    }
    if (this.anim.done) {
      this.setState(this.grounded ? 'idle' : 'jump');
      this._inAir = false;
      this._airAtk = false;
    }
    // buffer next chain input
    if (intent.attack && this.anim.canCancel && this.chainNext) {
      this.startAttack(this.chainNext === this.anim.moveId ? this.anim.moveId : this.chainNext);
    }
  }

  _actCast(dt, world) {
    this.anim.update(dt);
    this.castT += dt;
    this.vx *= 0.8;
    if (this.anim.frame >= 10 && this.pendingSpell && !this._spellFired) {
      this._spellFired = true;
      if (world && world.castSpellNow) world.castSpellNow(this, this.pendingSpell);
    }
    if (this.anim.done) {
      this.pendingSpell = null;
      this._spellFired = false;
      this.setState('idle');
    }
  }

  _actBlock(dt, intent) {
    this.anim.update(dt);
    this.vx *= 0.8;
    if (!intent.block) {
      this.stopBlock();
      return;
    }
    if (intent.crouch) this.blockCrouch = true;
    else if (!intent.moveDown) this.blockCrouch = false;
    this._locoPose = null;
  }

  _actHitstun(dt) {
    this.anim.update(dt);
    this.hitstunT -= dt;
    this.vx *= 0.9;
    if (this.hitstunT <= 0 && this.grounded) {
      this.setState('idle');
      this.vx = 0;
    }
    if (this.anim.done && this.grounded && this.hitstunT <= 0) this.setState('idle');
  }

  _actDown(dt) {
    this.anim.update(dt);
    this.hitstunT -= dt;
    this.vx *= 0.88;
    if (this.anim.done && this.hitstunT <= 0 && this.grounded) {
      this.setState('getup');
      this.anim.play('turn', { blend: 5 });
      this.hitstunT = 0.35;
    }
  }

  _physics(dt) {
    // gravity
    if (!this.grounded || this.vy < 0) {
      this.vy += GRAVITY * dt;
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.y >= GROUND_Y) {
      if (!this.grounded) {
        this.y = GROUND_Y;
        this.vy = 0;
        this.grounded = true;
        this.airborne = false;
        if (this.state === 'jump') {
          this.setState('idle');
          this._locoPose = jumpPose('land');
          this._landT = 0.14;
          this._sound = 'land';
          this._airAtk = false;
          this.squashT = Math.max(this.squashT, 0.1); // landing squash
          if (this._world && this._world.particles) this._world.particles.dust(this.x, this.y, 5, 0);
        }
        if (this.state === 'dead') { this.vx *= 0.4; }
        if (this.state === 'hitstun' && this.anim.moveId === 'hit_launch') {
          this.anim.play('knockdown', { blend: 3 });
          this.setState('down');
          this.hitstunT = 0.7;
        }
      } else { this.y = GROUND_Y; this.vy = 0; }
    } else {
      this.grounded = false;
      if (this.state !== 'jump' && this.state !== 'attack' && this.state !== 'dead' && this.state !== 'hitstun' && this.state !== 'down') {
        this.airborne = true;
        this.setState('jump');
        this._jumpPhase = 'fall';
      }
    }
    if (this._landT > 0) { this._landT -= dt; if (this._landT <= 0) this._locoPose = null; }
    // ground friction
    if (this.grounded && this.state !== 'dash') this.vx *= Math.pow(0.0018, dt);
    else if (!this.grounded) this.vx *= Math.pow(0.35, dt);
  }

  _samplePose(dt) {
    // NOTE: anim.update is called exactly once per frame by the state handler
    // (or the dead-branch at the top of update). This method only SAMPLES.
    this.prevPose = this.pose;
    let base;
    if (this.state === 'attack' || this.state === 'cast') {
      base = this.anim.sample() || stancePose();
    } else if (this.state === 'block') {
      base = blockPose(this.blockCrouch);
      const r = this.anim.sample();
      if (r && this.anim.moveId === (this.blockCrouch ? 'block_recoil_c' : 'block_recoil')) {
        base = lerpPose(base, r, 0.55);
      }
    } else if (this.state === 'hitstun' || this.state === 'down' ||
      this.state === 'dead' || this.state === 'turn' || this.state === 'getup') {
      base = this.anim.sample() || stancePose();
    } else if (this._locoPose) {
      base = this._locoPose;
      // blend toward it from stance for smoothness
      base = lerpPose(this.prevPose || stancePose(), base, Math.min(1, this.stateT * 14));
    } else {
      base = stancePose();
      // breathing idle: subtle weight shift
      const t = performance.now() / 1000;
      base.rootY += Math.sin(t * 2.4) * 1.6;
      base.chest += Math.sin(t * 2.4 + 0.6) * 2;
      base.spine += Math.sin(t * 1.2) * 1.2;
      base = lerpPose(this.prevPose || base, base, Math.min(1, dt * 10));
    }
    // settle after attacks
    if (this.settle > 0) this.settle -= dt;

    const pose = clampPose(base);
    // root motion from velocity (small lean into movement)
    if (this.state === 'walk') {
      pose.rootX += this.vx * 0.02;
      pose.lean += (this.vx > 0 ? 4 : -3) * this.facing;
    }
    this.pose = pose;

    const hipHeight = 104 * this.scale;
    this.fk = solveFK(this.pose, this.scale, this.facing);
    // offset FK to world: pelvis was computed at pose.rootX/pose.rootY; move to fighter pos
    const offX = this.x - this.fk.pos.pelvis.x;
    const offY = (this.y - hipHeight + (this.pose.rootY || 0)) - this.fk.pos.pelvis.y;
    for (const k in this.fk.pos) {
      this.fk.pos[k].x += offX;
      this.fk.pos[k].y += offY;
    }
    this.fk.scale = this.scale;
    this.fk.facing = this.facing;

    // leg IK: plant feet (no slide). Ground targets in world space.
    if (this.grounded && this.state !== 'down' && this.state !== 'dead') {
      this._plantFeet();
    }

    this.hurtboxes = buildHurtboxes(this.fk, this.scale);
    // weapon trail
    const blade = this.bladeSeg();
    if (this.state === 'attack' && this.anim.inActive) {
      this.trail.push(blade.base, blade.tip);
    }
    this.trail.fade(dt);
    // secondary motion
    const neck = this.fk.pos.neck || this.fk.pos.chest;
    if (neck) {
      this.scarf.pin(neck.x - 10 * this.facing, neck.y + 4);
      this.hair.pin(neck.x - 4 * this.facing, neck.y - 6);
      const w = Math.min(1, Math.abs(this.vx) / 300) * 60 + 18;
      this.scarf.step(dt, { windAmp: w });
      this.hair.step(dt, { windAmp: w * 0.7 });
    }
  }

  _plantFeet() {
    const scale = this.scale;
    const groundY = this.y;
    const stanceW = 46 * scale;
    const speed = Math.abs(this.vx);
    const strideLen = 62 * scale;
    const lift = 16 * scale;
    // walk cycle by distance
    if (this.state === 'walk' && speed > 20) {
      const ph = this.walkPhase;
      // L foot: planted during0..0.55, swing 0.55..1
      const mkFoot = (phase) => {
        const p = ((phase % 1) + 1) % 1;
        let lx = (p - 0.5) * strideLen;
        let ly = 0;
        if (p > 0.55) {
          const s = (p - 0.55) / 0.45;
          ly = -Math.sin(s * Math.PI) * lift;
          lx = (p - 0.5) * strideLen;
        } else {
          // planted: world-stationary — compensate body movement
          lx = (p - 0.5) * strideLen;
        }
        return { x: this.x + lx * this.facing + this.facing * 0, y: groundY + ly };
      };
      const fL = mkFoot(this.walkPhase + 0.5);
      const fR = mkFoot(this.walkPhase);
      this._ikTo('L', fL);
      this._ikTo('R', fR);
      this._plantL = fL; this._plantR = fR;
    } else {
      // stance: keep last planted positions, drift slowly to default
      const defL = { x: this.x - 18 * this.facing, y: groundY };
      const defR = { x: this.x + 22 * this.facing, y: groundY };
      if (!this._plantL) this._plantL = defL;
      if (!this._plantR) this._plantR = defR;
      // if body moved a lot (dash/attack), snap feet toward default to avoid overstretch
      const dxL = Math.abs(this._plantL.x - defL.x);
      const dxR = Math.abs(this._plantR.x - defR.x);
      const k = 0.14;
      this._plantL = { x: this._plantL.x + (defL.x - this._plantL.x) * k, y: groundY };
      this._plantR = { x: this._plantR.x + (defR.x - this._plantR.x) * k, y: groundY };
      if (dxL > 120) this._plantL = defL;
      if (dxR > 120) this._plantR = defR;
      // air pose keeps legs authored
      this._ikTo('L', this._plantL);
      this._ikTo('R', this._plantR);
    }
  }

  _ikTo(side, target) {
    if (!this.fk) return;
    // don't IK when pose explicitly airborne attack
    if (this.state === 'down' || this.state === 'dead') return;
    const wasAir = this.state === 'jump' && this._jumpPhase !== 'land';
    if (wasAir && this._jumpPhase !== 'crouch') return; // keep authored air legs
    applyLegIK(this.pose, this.fk, side, target, this.scale, 1);
    // rebuild FK quickly with new leg angles (only legs change)
    const fk2 = solveFK(this.pose, this.scale, this.facing);
    const offX = this.x - fk2.pos.pelvis.x;
    const offY = (this.y - 104 * this.scale + (this.pose.rootY || 0)) - fk2.pos.pelvis.y;
    for (const k in fk2.pos) { fk2.pos[k].x += offX; fk2.pos[k].y += offY; }
    fk2.scale = this.scale; fk2.facing = this.facing;
    this.fk = fk2;
  }

  _aftermath(dt) {
    // sound one-shots are consumed by the match after update
    if (this._sound) { this._playedSound = this._sound; this._sound = null; }
  }

  /* weapon blade segment in world space (for hit sweeps + trail) */
  bladeSeg() {
    const cls = this.weaponStats.cls.id;
    const reach = this.weaponStats.reach * this.scale;
    const hand = (this.fk && (this.fk.pos.handR || this.fk.pos.foreArmR)) || { x: this.x, y: this.y - 80 };
    const handTip = this.fk ? boneTip(this.fk, 'handR') : hand;
    const dir = this.fk ? { x: Math.cos(this.fk.ang.handR * Math.PI / 180), y: Math.sin(this.fk.ang.handR * Math.PI / 180) } : { x: this.facing, y: 0 };
    if (cls === 'fists') {
      return { base: hand, tip: { x: hand.x + dir.x * 24 * this.scale, y: hand.y + dir.y * 24 * this.scale } };
    }
    const len = reach * (cls === 'spear' ? 1.05 : 0.9);
    return {
      base: { x: hand.x - dir.x * 8, y: hand.y - dir.y * 8 },
      tip: { x: hand.x + dir.x * len, y: hand.y + dir.y * len },
    };
  }

  prevBladeSeg() {
    return this._prevBlade || this.bladeSeg();
  }

  rememberBlade() {
    this._prevBlade = this.bladeSeg();
  }

  get bladePrev() {
    return this._prevBlade || this.bladeSeg();
  }

  /* hurtbox for magic / body checks */
  torsoBox() {
    return this.hurtboxes.find((h) => h.part === 'torso') ||
      { a: { x: this.x, y: this.y - 70 }, b: { x: this.x, y: this.y - 40 }, r: 22, bonus: 1, part: 'torso' };
  }
}

function speedClamp() { return 640; }

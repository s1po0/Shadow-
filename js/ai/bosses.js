/* Boss logic: phase transitions at HP thresholds, telegraphed attacks,
   unique flavour per boss (still same fighter/animation code). */

import { Brain } from './brain.js';

export class BossBrain extends Brain {
  constructor(opts) {
    super(opts);
    this.bossId = opts.bossId || '';
    this.maxHp = opts.fighter ? opts.fighter.maxHp : 100;
    this.phaseCount = opts.phaseCount || 2;
    this.telegraphT = 0;
    this.specialCd = 4;
    this.phaseAnnounced = false;
    this.rageMode = false;
    this._phaseCheck();
  }

  _phaseCheck() {
    const hpFrac = this.f.hp / this.maxHp;
    const newPhase = hpFrac > 0.66 ? 0 : hpFrac > 0.33 ? 1 : 2;
    if (newPhase > this.phase) {
      this.phase = newPhase;
      this.setPhase(newPhase);
      this.phaseAnnounced = true;
      this.specialCd = 1.2; // quick special after transition
      // bosses get a brief invuln-less "roar" window: brain pauses
      this.telegraphT = 0.9;
      if (this.f.onPhase) this.f.onPhase(newPhase);
    }
  }

  update(dt) {
    if (!this.f || !this.t) return;
    this._phaseCheck();
    this.specialCd -= dt;
    if (this.telegraphT > 0) {
      this.telegraphT -= dt;
      // stand ground and telegraph (clear wind-up via taunt-ish stance)
      const I = this.f.aiIntent;
      I.moveX = 0; I.attack = null; I.block = false; I.magic = null;
      I.ranged = false; I.dash = 0; I.jump = false;
      this.f._bossTelegraph = true;
      return;
    }
    this.f._bossTelegraph = false;
    super.update(dt);
    this._bossSpecial(dt);
  }

  /* phase-specific specials with readable wind-up */
  _bossSpecial(dt) {
    if (this.specialCd > 0) return;
    const f = this.f;
    const dist = Math.abs(this.t.x - f.x);
    const dir = this.t.x > f.x ? 1 : -1;
    const I = f.aiIntent;

    switch (this.bossId) {
      case 'boss_dara':
        // phase2: chain sweep + dash attack
        if (this.phase >= 1 && dist < 240) {
          I.attack = 'sweep';
          this.specialCd = 3.4;
        } else if (dist > 260) {
          I.dash = dir;
          I.attack = 'punch';
          this.specialCd = 3.0;
        } else this.specialCd = 1.5;
        break;
      case 'boss_zhila':
        // fan of daggers: rapid dual strikes
        if (f.energy >= 35 && Math.random() < 0.5) {
          I.magic = 'sp_clone';
          this.specialCd = 4.5;
        } else {
          I.attack = 'punch';
          this.specialCd = 1.6 - this.phase * 0.3;
        }
        break;
      case 'boss_baran':
        // storm of projectiles
        if (f.ammo >= 2 && dist > 200) {
          I.ranged = true;
          this.specialCd = this.phase >= 1 ? 1.6 : 2.6;
        } else if (f.energy >= 35) {
          I.magic = 'sp_lightning';
          this.specialCd = 3.5;
        } else this.specialCd = 1.6;
        break;
      case 'boss_hawre':
        // quake: heavy overhead + shockwave
        if (dist < 200 && this.phase >= 1) {
          I.attack = 'heavy';
          this.specialCd = 3.2;
        } else if (f.energy >= 30 && dist > 150) {
          I.magic = 'sp_shockwave';
          this.specialCd = 3.8;
        } else {
          I.attack = 'heavy';
          this.specialCd = 2.8;
        }
        break;
      case 'boss_shirin':
        // clones + flame waves (phase 3: mirror)
        if (f.energy >= 45 && this.phase >= 1) {
          I.magic = 'sp_clone';
          this.specialCd = 4.0;
        } else if (f.energy >= 35) {
          I.magic = 'sp_flame';
          this.specialCd = 3.0;
        } else if (this.phase >= 2 && dist < 260) {
          I.attack = 'launcher';
          this.specialCd = 2.4;
        } else this.specialCd = 1.8;
        break;
      case 'boss_zuhak':
        // final: mix of rage, serpents (clone), lightning
        if (f.energy >= 100 && !f.isRage && this.phase >= 1) {
          I.magic = 'sp_rage';
          this.specialCd = 5.0;
        } else if (f.energy >= 45 && this.phase >= 1) {
          I.magic = 'sp_clone';
          this.specialCd = 3.6;
        } else if (f.energy >= 35 && this.phase >= 2) {
          I.magic = 'sp_lightning';
          this.specialCd = 2.6;
        } else if (dist < 240) {
          I.attack = this.phase >= 2 ? 'heavy' : 'punch';
          this.specialCd = 1.8 - this.phase * 0.3;
        } else this.specialCd = 1.2;
        break;
      default:
        this.specialCd = 2.5;
    }
  }
}

export function makeBossBrain(enemyDef, fighter, target, difficulty) {
  const phases = (enemyDef.phases) || 2;
  return new BossBrain({
    profile: enemyDef.profile,
    difficulty,
    fighter,
    target,
    bossId: enemyDef.id,
    phaseCount: phases,
  });
}

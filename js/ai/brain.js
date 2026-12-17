/* AI brain: state machine driving the SAME fighter actions as the player.
   States: approach, keepDistance, attack, defend, retreat, bait, punish,
   useRanged, useMagic. Stuck-prevention + variety. */

import { getProfile, DIFFICULTY } from './profiles.js';

const STATES = ['approach', 'keepDistance', 'attack', 'defend', 'retreat', 'bait', 'punish', 'useRanged', 'useMagic'];

export class Brain {
  constructor({ profile = 'rusher', difficulty = 'normal', fighter, target }) {
    this.profileName = profile;
    this.p = getProfile(profile);
    this.diff = DIFFICULTY[difficulty] || DIFFICULTY.normal;
    this.f = fighter;
    this.t = target;
    this.state = 'approach';
    this.stateT = 0;
    this.decideT = 0;
    this.attackCd = 0;
    this.variety = [];
    this.stuckT = 0;
    this.lastX = fighter ? fighter.x : 0;
    this.comboLeft = 0;
    this.rangedCd = 3;
    this.magicCd = 5;
    this.baitT = 0;
    this.phase = 0;
    this.aggression = this.p.aggro * this.diff.aggroMul;
    this.enabled = true;
  }

  setPhase(i) {
    this.phase = i;
    // phase shifts: more aggressive / new tools
    this.aggression = Math.min(1.2, this.p.aggro * this.diff.aggroMul + i * 0.15);
    this.attackCd = 0.4;
  }

  /* main tick — fills fighter.aiIntent */
  update(dt) {
    const f = this.f;
    const t = this.t;
    if (!f || !t || f.dead || !this.enabled) {
      if (f) this._clear();
      return;
    }
    this.stateT += dt;
    this.decideT -= dt;
    this.attackCd -= dt;
    this.rangedCd -= dt;
    this.magicCd -= dt;
    if (this.baitT > 0) this.baitT -= dt;

    // stuck detection: little movement while wanting to move
    const moved = Math.abs(f.x - this.lastX);
    this.lastX = f.x;
    if (this.state === 'approach' && moved < 12 * dt * 60 * 0.3) this.stuckT += dt;
    else this.stuckT = Math.max(0, this.stuckT - dt * 2);

    const dist = Math.abs(t.x - f.x);
    const dir = t.x > f.x ? 1 : -1;
    const react = this.p.react * this.diff.reactMul;

    if (this.decideT <= 0) {
      this.decideT = react * (0.7 + Math.random() * 0.6);
      this._decide(dist, dir, dt);
    }
    this._act(dt, dist, dir);
  }

  _decide(dist, dir) {
    const p = this.p;
    const d = this.diff;
    const roll = Math.random();
    // punish window: foe recovering from attack
    const foeVulnerable = this.t.state === 'attack' && this.t.anim && !this.t.anim.inActive &&
      this.t.anim.frame > (this.t.anim.def ? this.t.anim.def.startup + this.t.anim.def.active : 99);
    const foeAttacking = this.t.state === 'attack';

    if (foeVulnerable && roll < p.punish) {
      this._setState('punish');
      return;
    }
    if (foeAttacking && roll < p.block * d.blockMul) {
      this._setState('defend');
      return;
    }
    if (this.stuckT > 0.6) {
      // escape corner: jump or dash through
      this._setState('retreat');
      this._escape = true;
      this.stuckT = 0;
      return;
    }
    if (dist > p.spacing + 90) {
      if (roll < p.ranged && this.rangedCd <= 0 && this.f.ammo > 0) { this._setState('useRanged'); return; }
      if (roll < p.magic && this.magicCd <= 0 && this.f.energy >= 30) { this._setState('useMagic'); return; }
      this._setState('approach');
      return;
    }
    if (dist < p.spacing - 70) {
      if (roll > p.aggro * d.aggroMul && roll > 0.4) { this._setState('retreat'); return; }
      if (roll < 0.18 && p.dash > 0) { this._setState('bait'); return; }
      this._setState('attack');
      return;
    }
    // in preferred range
    if (roll < p.aggro * d.aggroMul) this._setState('attack');
    else if (roll > 0.75) this._setState('bait');
    else this._setState('keepDistance');
  }

  _setState(s) {
    if (this.state !== s) {
      this.state = s;
      this.stateT = 0;
      this._stateSeed = Math.random();
    }
  }

  _act(dt, dist, dir) {
    const f = this.f;
    const t = this.t;
    const p = this.p;
    const d = this.diff;
    const I = f.aiIntent;
    I.moveX = 0; I.jump = false; I.crouch = false; I.block = false;
    I.attack = null; I.magic = null; I.ranged = false; I.dash = 0;

    // face the foe automatically
    f.faceTowards(t.x);

    switch (this.state) {
      case 'approach': {
        I.moveX = dir;
        if (this.stuckT > 0.4 && Math.random() < 0.04) I.jump = true;
        if (dist < p.spacing && this.attackCd <= 0 && Math.random() < 0.03 + this.aggression * 0.05) {
          this._setState('attack');
        }
        break;
      }
      case 'keepDistance': {
        // strafe at range: hold spacing
        if (dist > p.spacing + 40) I.moveX = dir;
        else if (dist < p.spacing - 40) I.moveX = -dir;
        else I.moveX = (this._stateSeed > 0.5 ? dir : -dir) * 0.4;
        if (this.stateT > 1.2) this.decideT = 0;
        break;
      }
      case 'attack': {
        if (this.attackCd > 0) {
          // pressure with movement while cd
          if (dist > p.spacing - 30) I.moveX = dir;
          I.block = Math.random() < p.block * d.blockMul * 0.4;
          break;
        }
        if (this.comboLeft <= 0) {
          this.comboLeft = Math.max(1, Math.round(p.combo * d.comboMul + (Math.random() < 0.4 ? 1 : 0)));
        }
        if (dist <= p.spacing + 30) {
          I.attack = this._pickAttack(dist);
          this.attackCd = (0.32 + Math.random() * 0.35) / (0.8 + this.aggression * 0.5);
          this.comboLeft--;
          if (this.comboLeft <= 0) {
            this._setState(Math.random() < p.punish * 0.5 ? 'defend' : 'retreat');
            this.attackCd += 0.25;
          }
        } else {
          I.moveX = dir;
          if (dist > 260 && p.dash > Math.random() && this.attackCd <= 0) I.dash = dir;
        }
        break;
      }
      case 'defend': {
        I.block = true;
        I.moveX = -dir * 0.4;
        // parry attempt: hold block right before impact
        if (this.stateT > 0.15 && this.stateT < 0.4 && t.state === 'attack') I.block = true;
        if (this.stateT > 0.5 + Math.random() * 0.6) {
          this.decideT = 0; // re-evaluate: counter-attack window
          if (Math.random() < p.punish) this._setState('punish');
        }
        break;
      }
      case 'retreat': {
        I.moveX = -dir;
        if (this._escape && this.stateT < 0.3) {
          I.jump = true;
          I.moveX = dir * 0.6; // jump over/through
          if (this.stateT > 0.25) this._escape = false;
        }
        if (this.stateT > 0.55 + this._stateSeed * 0.5) this.decideT = 0;
        break;
      }
      case 'bait': {
        // feint: step in then out
        if (this.stateT < 0.3) I.moveX = dir;
        else if (this.stateT < 0.6) I.moveX = -dir;
        else { this.decideT = 0; }
        if (Math.random() < 0.02) I.attack = 'punch';
        break;
      }
      case 'punish': {
        I.moveX = dist > 100 ? dir : 0;
        if (this.attackCd <= 0 && dist <= p.spacing + 40) {
          I.attack = Math.random() < 0.5 ? 'heavy' : 'launcher';
          this.attackCd = 0.4;
          this.decideT = 0.3;
        }
        break;
      }
      case 'useRanged': {
        I.moveX = -dir * 0.5;
        if (this.stateT > 0.1) I.ranged = true;
        this.rangedCd = 3.5 + Math.random() * 2.5;
        if (this.stateT > 0.35) this.decideT = 0;
        break;
      }
      case 'useMagic': {
        I.moveX = 0;
        const spell = this._pickSpell();
        if (spell) I.magic = spell;
        this.magicCd = 5 + Math.random() * 4;
        if (this.stateT > 0.4) this.decideT = 0;
        break;
      }
      default:
        this._setState('approach');
    }
  }

  _pickAttack(dist) {
    const p = this.p;
    const r = Math.random();
    const map = this.f.moveSet;
    if (dist > 150) return r < 0.5 ? 'heavy' : 'punch';
    if (p.combo >= 4 && r < 0.3) return 'punch';
    if (r < 0.2) return 'sweep';
    if (r < 0.32) return 'launcher';
    if (r < 0.55) return 'kick';
    if (r < 0.8) return 'punch';
    return 'heavy';
  }

  _pickSpell() {
    const f = this.f;
    const opts = [];
    if (f.energy >= 30) opts.push('sp_shockwave');
    if (f.energy >= 35) opts.push('sp_flame');
    if (f.energy >= 40) opts.push('sp_lightning');
    if (f.energy >= 45 && this.phase >= 1) opts.push('sp_clone');
    if (f.energy >= 100 && this.p.boss) opts.push('sp_rage');
    if (!opts.length) return null;
    return opts[Math.floor(Math.random() * opts.length)];
  }

  _clear() {
    const I = this.f.aiIntent;
    I.moveX = 0; I.jump = false; I.crouch = false; I.block = false;
    I.attack = null; I.magic = null; I.ranged = false; I.dash = 0;
  }
}

/* Shadow magic: energy bar, 5 spells (shockwave, flame wave, lightning,
   shadow clone, RAGE). Projectiles use pooled objects. */

export const SPELLS = {
  sp_shockwave: {
    id: 'sp_shockwave', name: 'Shockwave', cost: 30, damage: 14, speed: 0,
    radius: 170, color: '#7af0c0', sfx: 'shockwave', kind: 'ring',
    desc: 'Slam the ground: a ring knocks foes back.',
  },
  sp_flame: {
    id: 'sp_flame', name: 'Flame Wave', cost: 35, damage: 18, speed: 460,
    radius: 34, color: '#ff8a3d', sfx: 'flame', kind: 'wave',
    desc: 'A rolling wave of sacred fire.',
  },
  sp_lightning: {
    id: 'sp_lightning', name: 'Lightning Strike', cost: 40, damage: 22, speed: 0,
    radius: 60, color: '#cfe9ff', sfx: 'lightning', kind: 'strike',
    desc: 'Bolt from above where the foe stands.',
  },
  sp_clone: {
    id: 'sp_clone', name: 'Shadow Clone', cost: 45, damage: 10, speed: 380,
    radius: 26, color: '#9a6bff', sfx: 'clone', kind: 'clone',
    desc: 'A shadow double strikes from behind.',
  },
  sp_rage: {
    id: 'sp_rage', name: 'RAGE', cost: 100, damage: 0, speed: 0,
    radius: 0, color: '#ff3d3d', sfx: 'rage', kind: 'rage',
    desc: '10s of fury: +40% speed & damage, red aura.',
  },
};

/* pooled projectile objects — no allocation in the loop */
export class ProjectilePool {
  constructor(size = 48) {
    this.items = [];
    for (let i = 0; i < size; i++) {
      this.items.push({ active: false, kind: '', x: 0, y: 0, vx: 0, vy: 0,
        r: 0, dmg: 0, owner: null, life: 0, color: '#fff', team: 0, hitSet: null, angle: 0 });
    }
    this.cursor = 0;
  }
  spawn(props) {
    // find a free slot (round-robin)
    for (let i = 0; i < this.items.length; i++) {
      const idx = (this.cursor + i) % this.items.length;
      const p = this.items[idx];
      if (!p.active) {
        Object.assign(p, { active: true, hitSet: new Set(), life: 2.5 }, props);
        this.cursor = idx + 1;
        return p;
      }
    }
    return null;
  }
  update(dt) {
    for (const p of this.items) {
      if (!p.active) continue;
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) p.active = false;
    }
  }
  clear() { for (const p of this.items) p.active = false; }
  get active() { return this.items.filter((p) => p.active); }
}

/* AI clone: a temporary fighter-ish entity handled by combat/fighter via `cloneOf` */
export function castSpell(spellId, caster, target, pool, fx) {
  const sp = SPELLS[spellId];
  if (!sp) return null;
  const dir = caster.facing;
  const cx = caster.x + dir * 30;
  const cy = caster.y - 70;
  switch (sp.kind) {
    case 'ring':
      pool.spawn({ kind: 'ring', x: caster.x, y: caster.y - 10, vx: 0, vy: 0,
        r: 10, grow: 420, maxR: sp.radius, dmg: sp.damage, owner: caster,
        team: caster.team, color: sp.color, life: 0.55, hitSet: new Set() });
      break;
    case 'wave':
      pool.spawn({ kind: 'wave', x: cx, y: caster.y - 6, vx: dir * sp.speed, vy: 0,
        r: sp.radius, dmg: sp.damage, owner: caster, team: caster.team,
        color: sp.color, life: 2.2, hitSet: new Set(), angle: dir > 0 ? 0 : Math.PI });
      break;
    case 'strike':
      pool.spawn({ kind: 'strike', x: target.x, y: 0, vx: 0, vy: 0,
        r: sp.radius, dmg: sp.damage, owner: caster, team: caster.team,
        color: sp.color, life: 0.5, hitSet: new Set(), warn: 0.45, y0: -560 });
      break;
    case 'clone':
      pool.spawn({ kind: 'clone', x: target.x - dir * 130, y: target.y, vx: dir * sp.speed, vy: 0,
        r: sp.radius, dmg: sp.damage, owner: caster, team: caster.team,
        color: sp.color, life: 1.4, hitSet: new Set(), spawnT: 0.25 });
      break;
    case 'rage':
      caster.rageTimer = 10;
      caster.rageFlash = 0.6;
      break;
    default: break;
  }
  if (fx && sp.sfx) fx.sound(sp.sfx);
  return sp;
}

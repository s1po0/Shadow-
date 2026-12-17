/* Weapon runtime: definitions for 8 classes × 4 tiers, blade trail ring buffer,
   stat resolution incl. upgrades and enchantments. */

import { WEAPON_MOVES } from '../animation/poses.js';

export const WEAPON_CLASSES = {
  fists:   { id: 'fists',   twoHand: false, weight: 0.3, speedMul: 1.15, reachMul: 0.7,  dmgMul: 0.85, style: null,      sound: 'swish' },
  sword:   { id: 'sword',   twoHand: false, weight: 0.6, speedMul: 1.0,  reachMul: 1.0,  dmgMul: 1.0,  style: 'sword',   sound: 'swishHeavy' },
  katana:  { id: 'katana',  twoHand: false, weight: 0.5, speedMul: 1.08, reachMul: 1.02, dmgMul: 1.05, style: 'katana',  sound: 'swish' },
  daggers: { id: 'daggers', twoHand: false, weight: 0.25,speedMul: 1.3,  reachMul: 0.75, dmgMul: 0.7,  style: 'daggers', sound: 'swish' },
  nunchaku: { id: 'nunchaku', twoHand: true, weight: 0.35,speedMul: 1.1, reachMul: 0.85, dmgMul: 0.75, style: 'chain',   sound: 'swish' },
  axe:     { id: 'axe',     twoHand: true,  weight: 1.0, speedMul: 0.82, reachMul: 0.95, dmgMul: 1.4,  style: 'axe',     sound: 'swishHeavy' },
  spear:   { id: 'spear',   twoHand: true,  weight: 0.7, speedMul: 0.95, reachMul: 1.45, dmgMul: 1.05, style: 'spear',   sound: 'swishHeavy' },
  twin:    { id: 'twin',    twoHand: false, weight: 0.3, speedMul: 1.22, reachMul: 0.8,  dmgMul: 0.72, style: 'twin',    sound: 'swish' },
};

export const TIERS = {
  common:    { id: 'common',    mul: 1.0,  color: '#9aa0b0', bonus: '' },
  rare:      { id: 'rare',      mul: 1.3,  color: '#4fd8ff', bonus: 'bonusSpeed' },
  epic:      { id: 'epic',      mul: 1.65, color: '#c46bff', bonus: 'bonusEnergy' },
  legendary: { id: 'legendary', mul: 2.1,  color: '#ffb347', bonus: 'bonusCrit' },
};

const NAMES = {
  fists: ['Wraps', 'Iron Knuckles', 'Ember Fists', 'Dragon Hands'],
  sword: ['Rusty Blade', 'Village Sword', 'Dusk Sabre', 'Sunrender'],
  katana: ['Plain Katana', 'Rain Katana', 'Storm Katana', 'Newroz Edge'],
  daggers: ['Kitchen Knives', 'Ash Daggers', 'Twin Vipers', 'Soulreavers'],
  nunchaku: ['Wooden Chucks', 'Chain Sticks', 'Storm Chucks', 'Serpent Coil'],
  axe: ['Hatchet', 'War Axe', 'Crusher', 'Mountain Splitter'],
  spear: ['Hunting Spear', 'Guard Spear', 'Storm Pike', 'Dragon Lance'],
  twin: ['Iron Sai', 'Ash Sai', 'Twin Comets', 'Twin Suns'],
};

export function weaponItems() {
  const items = [];
  for (const cls of Object.keys(WEAPON_CLASSES)) {
    const tierKeys = ['common', 'rare', 'epic', 'legendary'];
    tierKeys.forEach((tier, ti) => {
      const id = `w_${cls}_${ti + 1}`;
      const baseDmg = Math.round((7 + ti * 5) * WEAPON_CLASSES[cls].dmgMul);
      items.push({
        id,
        slot: 'weapon',
        cls,
        tier,
        name: NAMES[cls][ti],
        damage: baseDmg,
        speed: +(WEAPON_CLASSES[cls].speedMul * (1 + ti * 0.04)).toFixed(2),
        reach: Math.round(90 * WEAPON_CLASSES[cls].reachMul + ti * 6),
        price: [0, 260, 720, 1600][ti] + ti * 40,
        desc: '',
      });
    });
  }
  return items;
}

/* resolve final attack stats for a fighter */
export function resolveWeapon(item, upgrades = 0, enchantments = []) {
  const cls = WEAPON_CLASSES[item.cls] || WEAPON_CLASSES.fists;
  const tier = TIERS[item.tier] || TIERS.common;
  const upMul = 1 + upgrades * 0.08;
  let dmg = Math.round(item.damage * tier.mul * upMul);
  let speed = item.speed * (1 + upgrades * 0.01);
  let reach = Math.round(item.reach * (1 + upgrades * 0.02));
  const ench = { crit: 0.05, speed: 0, energy: 0, damage: 0 };
  for (const e of enchantments) {
    if (e === 'ench_crit') ench.crit += 0.12;
    if (e === 'ench_speed') ench.speed += 0.1;
    if (e === 'ench_energy') ench.energy += 0.25;
    if (e === 'ench_damage') ench.damage += 0.1;
  }
  if (tier.bonus === 'bonusSpeed') speed *= 1.08;
  if (tier.bonus === 'bonusEnergy') ench.energy += 0.2;
  if (tier.bonus === 'bonusCrit') ench.crit += 0.1;
  dmg = Math.round(dmg * (1 + ench.damage));
  speed *= 1 + ench.speed;
  return { cls, tier, dmg, speed, reach, crit: ench.crit, energyGain: ench.energy, item };
}

/* ---------- blade trail (ring buffer of last N positions) ---------- */
export class BladeTrail {
  constructor(len = 10) {
    this.len = len;
    this.buf = [];
    this.col = 'rgba(255,170,90,';
  }
  push(base, tip) {
    this.buf.push({ bx: base.x, by: base.y, tx: tip.x, ty: tip.y, a: 1 });
    if (this.buf.length > this.len) this.buf.shift();
  }
  fade(dt) {
    for (const p of this.buf) p.a -= dt * 3.4;
    while (this.buf.length && this.buf[0].a <= 0) this.buf.shift();
  }
  draw(ctx, color = '255,170,90') {
    const b = this.buf;
    if (b.length < 3) return;
    for (let i = 1; i < b.length; i++) {
      const p0 = b[i - 1], p1 = b[i];
      const alpha = Math.max(0, p1.a) * (i / b.length) * 0.75;
      ctx.beginPath();
      ctx.moveTo(p0.bx, p0.by);
      ctx.lineTo(p0.tx, p0.ty);
      ctx.lineTo(p1.tx, p1.ty);
      ctx.lineTo(p1.bx, p1.by);
      ctx.closePath();
      ctx.fillStyle = `rgba(${color},${alpha.toFixed(3)})`;
      ctx.fill();
    }
  }
}

/* draw weapon shape attached to hand, in fighter local space */
export function drawWeapon(ctx, cls, tier, len, color) {
  const tierCol = (TIERS[tier] || TIERS.common).color;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#0b0b12';
  ctx.fillStyle = '#0b0b12';
  const glow = tierCol;
  switch (cls) {
    case 'fists': break;
    case 'sword': {
      ctx.lineWidth = 9;
      ctx.strokeStyle = '#0b0b12';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len, 0); ctx.stroke();
      ctx.lineWidth = 3;
      ctx.strokeStyle = glow;
      ctx.beginPath(); ctx.moveTo(4, -3); ctx.lineTo(len - 4, -2); ctx.stroke();
      // guard
      ctx.fillStyle = '#0b0b12';
      ctx.fillRect(0, -9, 7, 18);
      break;
    }
    case 'katana': {
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#0b0b12';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(len * 0.5, -6, len, -4); ctx.stroke();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = glow;
      ctx.beginPath(); ctx.moveTo(4, -4); ctx.quadraticCurveTo(len * 0.5, -9, len - 3, -6); ctx.stroke();
      ctx.fillStyle = '#0b0b12'; ctx.fillRect(-14, -4, 16, 8);
      break;
    }
    case 'daggers': case 'twin': {
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#0b0b12';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len * 0.7, -2); ctx.stroke();
      ctx.lineWidth = 2.5; ctx.strokeStyle = glow;
      ctx.beginPath(); ctx.moveTo(3, -3); ctx.lineTo(len * 0.7 - 3, -4); ctx.stroke();
      break;
    }
    case 'nunchaku': {
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#0b0b12';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len * 0.45, 6); ctx.stroke();
      ctx.strokeStyle = '#333344'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(len * 0.45, 6); ctx.lineTo(len * 0.8, 18); ctx.stroke();
      ctx.strokeStyle = '#0b0b12'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(len * 0.8, 18); ctx.lineTo(len, 30); ctx.stroke();
      ctx.strokeStyle = glow; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(len * 0.82, 17); ctx.lineTo(len - 2, 28); ctx.stroke();
      break;
    }
    case 'axe': {
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#0b0b12';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(len, 0); ctx.stroke();
      ctx.fillStyle = '#0b0b12';
      ctx.beginPath();
      ctx.moveTo(len - 6, -6); ctx.lineTo(len + 16, -20); ctx.lineTo(len + 20, 0);
      ctx.lineTo(len + 16, 20); ctx.lineTo(len - 6, 6); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = glow; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(len - 2, -7); ctx.lineTo(len + 14, -17); ctx.stroke();
      break;
    }
    case 'spear': {
      ctx.lineWidth = 7;
      ctx.strokeStyle = '#0b0b12';
      ctx.beginPath(); ctx.moveTo(-len * 0.4, 0); ctx.lineTo(len, 0); ctx.stroke();
      ctx.fillStyle = '#0b0b12';
      ctx.beginPath(); ctx.moveTo(len - 4, -8); ctx.lineTo(len + 22, 0); ctx.lineTo(len - 4, 8); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = glow; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(len, -4); ctx.lineTo(len + 17, 0); ctx.stroke();
      break;
    }
    default: break;
  }
}

export function enchantmentList() {
  return [
    { id: 'ench_crit', name: 'Keen Edge', price: 180, desc: '+12% critical chance' },
    { id: 'ench_speed', name: 'Wind Rune', price: 160, desc: '+10% attack speed' },
    { id: 'ench_energy', name: 'Soul Glyph', price: 200, desc: '+25% shadow gain' },
    { id: 'ench_damage', name: 'Ember Sigil', price: 240, desc: '+10% damage' },
  ];
}

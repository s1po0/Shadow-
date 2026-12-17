/* Silhouette renderer: near-black tapered limbs, rim-light, glowing eyes,
   armor/helmet layers, weapon attach, blade trail. */

import { JOINTS, JOINT_INDEX, boneTip } from './skeleton.js';
import { drawWeapon } from '../combat/weapons.js';

const LIMB_W = { // widths at start/end of each bone (scale 1)
  spine: [30, 34], chest: [34, 30], neck: [10, 11],
  upperArmL: [13, 11], foreArmL: [11, 9], handL: [9, 7],
  upperArmR: [14, 11], foreArmR: [11, 9], handR: [9, 7],
  thighL: [17, 13], shinL: [13, 9], footL: [10, 7],
  thighR: [18, 13], shinR: [13, 9], footR: [10, 7],
};

const BACK_LIMBS = ['upperArmL', 'foreArmL', 'handL', 'thighL', 'shinL', 'footL'];
const FRONT_LIMBS = ['upperArmR', 'foreArmR', 'handR', 'thighR', 'shinR', 'footR'];

function boneEnd(fk, name) {
  return boneTip(fk, name);
}

/* tapered capsule polygon between two points with start/end widths */
function limbPath(ctx, a, b, w0, w1) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  ctx.beginPath();
  ctx.moveTo(a.x + nx * w0, a.y + ny * w0);
  ctx.lineTo(b.x + nx * w1, b.y + ny * w1);
  // rounded end
  ctx.arc(b.x, b.y, w1, Math.atan2(ny, nx), Math.atan2(-ny, -nx), false);
  ctx.lineTo(a.x - nx * w0, a.y - ny * w0);
  ctx.arc(a.x, a.y, w0, Math.atan2(-ny, -nx), Math.atan2(ny, nx), false);
  ctx.closePath();
}

function drawLimb(ctx, fk, name, s) {
  const w = LIMB_W[name] || [10, 8];
  const a = fk.pos[name];
  if (!a) return;
  const b = boneEnd(fk, name);
  limbPath(ctx, a, b, w[0] * s, w[1] * s);
}

function drawHead(ctx, fk, s, opts) {
  const neck = fk.pos.neck;
  if (!neck) return;
  const head = boneEnd(fk, 'neck');
  const r = 15 * s;
  // skull shape: slightly pointed back + jaw
  ctx.save();
  ctx.translate(head.x, head.y);
  ctx.rotate((fk.ang.neck + 90) * Math.PI / 180);
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.15, r * 0.95, r * 1.1, 0, 0, Math.PI * 2);
  // jaw / chin bump toward facing
  const f = fk.facing || 1;
  ctx.moveTo(r * 0.5 * f, r * 0.25);
  ctx.quadraticCurveTo(r * 1.05 * f, r * 0.45, r * 0.55 * f, r * 0.8);
  ctx.closePath();
  ctx.restore();
  // eye glow
  const eyeX = head.x + 7 * s * (fk.facing || 1);
  const eyeY = head.y + 1 * s;
  ctx.save();
  ctx.fillStyle = opts.eyeColor || '#4fd8ff';
  ctx.shadowColor = opts.eyeColor || '#4fd8ff';
  ctx.shadowBlur = 8 * s;
  ctx.beginPath();
  ctx.ellipse(eyeX, eyeY, 3.4 * s, 1.9 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/* armor / helmet layers that change the silhouette */
function drawArmorLayers(ctx, fk, s, items, color) {
  const chest = fk.pos.chest;
  const spine = fk.pos.spine;
  if (items.armor && chest && spine) {
    const a = spine, b = chest;
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    const tier = items.armorTier || 'common';
    const bulge = tier === 'legendary' ? 26 : tier === 'epic' ? 23 : tier === 'rare' ? 21 : 18;
    ctx.beginPath();
    ctx.moveTo(a.x + nx * bulge * s, a.y + ny * bulge * s);
    ctx.lineTo(b.x + nx * (bulge + 4) * s, b.y + ny * (bulge + 4) * s);
    // shoulder pads
    const shR = fk.pos.shoulderR, shL = fk.pos.shoulderL;
    if (shR) ctx.lineTo(shR.x + 12 * s * (fk.facing || 1), shR.y - 4 * s);
    if (shL) ctx.lineTo(shL.x - 12 * s * (fk.facing || 1), shL.y - 4 * s);
    ctx.lineTo(b.x - nx * 12 * s, b.y - ny * 12 * s);
    ctx.lineTo(a.x - nx * 16 * s, a.y - ny * 16 * s);
    ctx.closePath();
    ctx.fillStyle = '#050509';
    ctx.fill();
    // tier trim
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.4 * s;
    ctx.globalAlpha = 0.85;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  if (items.helmet && fk.pos.neck) {
    const head = boneEnd(fk, 'neck');
    const r = 15 * s;
    const f = fk.facing || 1;
    ctx.fillStyle = '#050509';
    ctx.beginPath();
    if (items.helmetTier === 'legendary') {
      // horned crown
      ctx.ellipse(head.x, head.y - r * 0.3, r * 1.1, r * 0.9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(head.x - r * 0.7, head.y - r * 0.7);
      ctx.quadraticCurveTo(head.x - r * 1.6, head.y - r * 1.9, head.x - r * 0.5, head.y - r * 1.5);
      ctx.moveTo(head.x + r * 0.7 * f, head.y - r * 0.7);
      ctx.quadraticCurveTo(head.x + r * 1.7 * f, head.y - r * 1.9, head.x + r * 0.6 * f, head.y - r * 1.5);
      ctx.lineWidth = 4 * s;
      ctx.strokeStyle = '#050509';
      ctx.stroke();
    } else if (items.helmetTier === 'epic') {
      ctx.ellipse(head.x, head.y - r * 0.35, r * 1.15, r * 0.95, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(head.x - r * 1.1, head.y - r * 0.4, r * 2.2 * f * 0 + r * 2.2, 3 * s);
    } else if (items.helmetTier === 'rare') {
      ctx.ellipse(head.x, head.y - r * 0.4, r * 1.05, r * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(head.x - r * f, head.y - r * 0.3);
      ctx.lineTo(head.x + r * 1.3 * f, head.y - r * 0.1);
      ctx.lineTo(head.x + r * 1.3 * f, head.y + r * 0.3);
      ctx.lineTo(head.x - r * f, head.y + r * 0.2);
      ctx.closePath();
      ctx.fill();
    } else {
      // simple wrap/hood
      ctx.ellipse(head.x, head.y - r * 0.25, r * 1.02, r * 0.9, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/* Main entry: draw a fighter from its fk + pose */
export function drawFighter(ctx, fighter, opts = {}) {
  const fk = fighter.fk;
  if (!fk) return;
  const s = fk.scale || 1;
  const color = fighter.color || '#ff7a2f';
  const rim = fighter.isRage ? '#ff3d3d' : color;
  const quality = opts.quality || 'high';

  ctx.save();

  // impact squash & stretch: energy transfer on hit / landing (10-20%)
  if (fighter.squashT > 0) {
    const k = Math.pow(Math.min(1, fighter.squashT / 0.16), 0.8);
    ctx.translate(fighter.x, fighter.y);
    ctx.scale(1 + 0.13 * k, 1 - 0.17 * k);
    ctx.translate(-fighter.x, -fighter.y);
  }

  // aura when raging
  if (fighter.isRage) {
    const g = ctx.createRadialGradient(fighter.x, fighter.y - 70, 10, fighter.x, fighter.y - 70, 120);
    g.addColorStop(0, 'rgba(255,60,60,0.35)');
    g.addColorStop(1, 'transparent');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(fighter.x, fighter.y - 70, 120, 0, Math.PI * 2);
    ctx.fill();
  }

  // hurt flash
  const flashing = fighter.hurtFlash > 0;

  const paintBody = (fillOnly) => {
    const fill = flashing ? '#ffffff' : '#040408';
    ctx.fillStyle = fill;
    ctx.strokeStyle = fill;
    // back limbs
    for (const n of BACK_LIMBS) { ctx.beginPath(); drawLimb(ctx, fk, n, s); ctx.fill(); }
    // torso: spine + chest as one mass
    if (fk.pos.spine && fk.pos.chest) {
      const a = fk.pos.pelvis, b = fk.pos.chest, c = fk.pos.spine;
      ctx.beginPath();
      limbPath(ctx, a, c, 20 * s, 24 * s);
      ctx.fill();
      ctx.beginPath();
      limbPath(ctx, c, b, 26 * s, 22 * s);
      ctx.fill();
      // pelvis block
      ctx.beginPath();
      ctx.ellipse(a.x, a.y, 20 * s, 15 * s, (fk.ang.pelvis || 0) * Math.PI / 180, 0, Math.PI * 2);
      ctx.fill();
    }
    // neck + head
    if (fk.pos.neck) {
      const nEnd = boneEnd(fk, 'neck');
      ctx.beginPath();
      limbPath(ctx, fk.pos.chest || fk.pos.neck, nEnd, 9 * s, 11 * s);
      ctx.fill();
      drawHeadSil(ctx, fk, s, fill);
    }
    // front limbs
    for (const n of FRONT_LIMBS) { ctx.beginPath(); drawLimb(ctx, fk, n, s); ctx.fill(); }
  };

  // backlight halo: silhouette pops off the scenery
  if (!flashing && quality !== 'low') {
    const hg = ctx.createRadialGradient(fighter.x, fighter.y - 78, 8, fighter.x, fighter.y - 78, 115 * s);
    hg.addColorStop(0, rim + '30');
    hg.addColorStop(1, 'transparent');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.arc(fighter.x, fighter.y - 78, 115 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // pass 1: rim glow (thick stroke of rim color)
  if (!flashing && quality !== 'low') {
    ctx.save();
    ctx.shadowColor = rim;
    ctx.shadowBlur = 11 * s;
    ctx.strokeStyle = rim;
    ctx.lineWidth = 4 * s;
    ctx.lineJoin = 'round';
    // stroke each part outline
    for (const n of [...BACK_LIMBS, ...FRONT_LIMBS]) {
      ctx.beginPath(); drawLimb(ctx, fk, n, s); ctx.stroke();
    }
    if (fk.pos.spine && fk.pos.chest) {
      const a = fk.pos.pelvis, b = fk.pos.chest, c = fk.pos.spine;
      ctx.beginPath(); limbPath(ctx, a, c, 20 * s, 24 * s); ctx.stroke();
      ctx.beginPath(); limbPath(ctx, c, b, 26 * s, 22 * s); ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(a.x, a.y, 20 * s, 15 * s, (fk.ang.pelvis || 0) * Math.PI / 180, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (fk.pos.neck) {
      const nEnd = boneEnd(fk, 'neck');
      ctx.beginPath(); limbPath(ctx, fk.pos.chest || fk.pos.neck, nEnd, 9 * s, 11 * s); ctx.stroke();
      drawHeadSil(ctx, fk, s, null, true, rim);
    }
    ctx.restore();
  }

  // pass 2: solid black body (covers interior strokes)
  paintBody(false);

  // armor layers on top
  drawArmorLayers(ctx, fk, s, {
    armor: fighter.armorItem, armorTier: fighter.armorTier,
    helmet: fighter.helmetItem, helmetTier: fighter.helmetTier,
  }, flashing ? '#fff' : color);

  // scarf / hair (secondary motion) behind head if quality allows
  if (quality !== 'low' && fighter.scarf) {
    fighter.scarf.draw(ctx, { width: 13 * s, color: '#040408', rim: flashing ? '#fff' : rim, rimW: 1.6 * s });
  }
  if (quality !== 'low' && fighter.hair) {
    fighter.hair.draw(ctx, { width: 9 * s, color: '#040408', rim: flashing ? '#fff' : rim, rimW: 1.4 * s });
  }

  // weapon in hand
  const cls = fighter.weaponStats && fighter.weaponStats.cls ? fighter.weaponStats.cls.id : 'fists';
  if (cls !== 'fists' && fk.pos.handR) {
    const tip = boneEnd(fk, 'handR');
    const ang = fk.ang.handR * Math.PI / 180;
    ctx.save();
    ctx.translate(tip.x, tip.y);
    ctx.rotate(ang);
    const tier = fighter.weaponStats.tier ? fighter.weaponStats.tier.id : 'common';
    const tierCol = fighter.isRage ? '#ff6a5a' : tierColor(tier);
    drawWeapon(ctx, cls, tier, fighter.weaponStats.reach * s * 0.9, tierCol);
    ctx.restore();
  }

  // blade trail (world space)
  if (quality !== 'low') {
    fighter.trail.draw(ctx, fighter.isRage ? '255,90,80' : '255,170,90');
  }

  // eyes last (on top of helmet)
  drawEyes(ctx, fk, s, flashing ? '#fff' : (fighter.eyeColor || '#4fd8ff'));

  ctx.restore();
}

function tierColor(tier) {
  return { common: '#9aa0b0', rare: '#4fd8ff', epic: '#c46bff', legendary: '#ffb347' }[tier] || '#9aa0b0';
}

function drawHeadSil(ctx, fk, s, fill, strokeOnly = false, rim = null) {
  const head = boneEnd(fk, 'neck');
  if (!head) return;
  const r = 15 * s;
  ctx.beginPath();
  ctx.ellipse(head.x, head.y - r * 0.15, r * 0.95, r * 1.08, 0, 0, Math.PI * 2);
  if (strokeOnly) ctx.stroke();
  else { ctx.fillStyle = fill; ctx.fill(); }
}

function drawEyes(ctx, fk, s, color) {
  const head = boneEnd(fk, 'neck');
  if (!head) return;
  const f = fk.facing || 1;
  ctx.save();
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 9 * s;
  ctx.beginPath();
  ctx.ellipse(head.x + 6.5 * s * f, head.y - 1 * s, 3.6 * s, 2 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/* quick portrait for versus/results screens */
export function drawPortrait(ctx, w, h, fighter, color) {
  ctx.clearRect(0, 0, w, h);
  const g = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w * 0.7);
  g.addColorStop(0, (color || '#ff7a2f') + '55');
  g.addColorStop(1, '#0a0a14');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // head + shoulders silhouette
  ctx.fillStyle = '#05050a';
  ctx.strokeStyle = color || '#ff7a2f';
  ctx.lineWidth = 2;
  const cx = w / 2, cy = h * 0.44, r = w * 0.16;
  ctx.beginPath();
  ctx.ellipse(cx, cy, r, r * 1.12, 0, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.32, h);
  ctx.quadraticCurveTo(cx - w * 0.3, cy + r * 1.5, cx - r * 0.6, cy + r * 1.15);
  ctx.lineTo(cx + r * 0.6, cy + r * 1.15);
  ctx.quadraticCurveTo(cx + w * 0.3, cy + r * 1.5, cx + w * 0.32, h);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  // eye
  ctx.fillStyle = color || '#4fd8ff';
  ctx.shadowColor = color || '#4fd8ff';
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.ellipse(cx + r * 0.4, cy, r * 0.22, r * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
}

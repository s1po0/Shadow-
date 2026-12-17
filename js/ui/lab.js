/* Animation Lab (debug): pick character, weapon, animation; loop + slow-mo;
   overlays: skeleton, hitboxes (red), hurtboxes (blue), frame counter. */
import { t } from '../engine/i18n.js';
import { sfx } from '../engine/audio.js';
import { Fighter } from '../combat/fighter.js';
import { getMoveDefs } from '../animation/poses.js';
import { weaponItems } from '../combat/weapons.js';
import { drawFighter } from '../animation/renderer.js';

function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
}

export class AnimationLab {
  constructor(root) {
    this.el = el('div');
    this.el.style.overflow = 'hidden';
    this.el.innerHTML = `
      <div class="lab-bar">
        <span style="color:#ff9a4a;font-weight:900">${t('lab.title')}</span>
        <label>${t('lab.weapon')} <select id="lab-weapon"></select></label>
        <label>${t('lab.anim')} <select id="lab-anim"></select></label>
        <label>${t('lab.speed')} <select id="lab-speed">
          <option value="1">1x</option><option value="0.5">0.5x</option><option value="0.25">0.25x</option>
        </select></label>
        <label class="lab-check"><input type="checkbox" id="lab-loop" checked> ${t('lab.loop')}</label>
        <label class="lab-check"><input type="checkbox" id="lab-sk"> ${t('lab.skeleton')}</label>
        <label class="lab-check"><input type="checkbox" id="lab-hb"> ${t('lab.hitboxes')}</label>
        <label class="lab-check"><input type="checkbox" id="lab-hurt"> ${t('lab.hurtboxes')}</label>
        <button class="btn small" id="lab-exit">${t('lab.exit')}</button>
      </div>
      <div class="lab-frame" id="lab-frame-read">frame 0 / 0</div>
    `;
    root.appendChild(this.el);

    this.fighter = null;
    this.moveId = 'punch_light';
    this.speed = 1;
    this.loop = true;
    this.showSkel = false;
    this.showHit = false;
    this.showHurt = false;
    this.running = false;
    this.trailSwing = null;

    const weaponSel = this.el.querySelector('#lab-weapon');
    const animSel = this.el.querySelector('#lab-anim');
    for (const w of weaponItems()) {
      const o = el('option', '', `${w.name}`);
      o.value = w.id;
      if (w.id === 'w_sword_1') o.selected = true;
      weaponSel.appendChild(o);
    }
    const defs = getMoveDefs();
    for (const id of Object.keys(defs)) {
      const o = el('option', '', id);
      o.value = id;
      animSel.appendChild(o);
    }
    animSel.value = 'punch_light';

    weaponSel.addEventListener('change', () => { sfx('ui'); this._makeFighter(); });
    animSel.addEventListener('change', () => { sfx('ui'); this.moveId = animSel.value; this._play(); });
    this.el.querySelector('#lab-speed').addEventListener('change', (e) => { this.speed = +e.target.value; if (this.fighter) this.fighter.anim.speed = this.speed; });
    this.el.querySelector('#lab-loop').addEventListener('change', (e) => { this.loop = e.target.checked; });
    this.el.querySelector('#lab-sk').addEventListener('change', (e) => { this.showSkel = e.target.checked; });
    this.el.querySelector('#lab-hb').addEventListener('change', (e) => { this.showHit = e.target.checked; });
    this.el.querySelector('#lab-hurt').addEventListener('change', (e) => { this.showHurt = e.target.checked; });
    this.el.querySelector('#lab-exit').addEventListener('click', () => { sfx('uiBack'); if (this.onExit) this.onExit(); });
    this._makeFighter();
  }

  _makeFighter() {
    const wid = this.el.querySelector('#lab-weapon').value;
    const item = weaponItems().find((w) => w.id === wid) || weaponItems()[0];
    this.fighter = new Fighter({
      x: 0, team: 0, scale: 1, name: 'Lab', weaponItem: item,
      color: '#ff7a2f', isPlayer: false,
    });
    this.fighter.armorTier = null;
    this._play();
  }

  _play() {
    const f = this.fighter;
    f.reset(0);
    f.setState('attack');
    f.attackId++;
    f.attackHit = false;
    f.anim.play(this.moveId, { blend: 1, speed: this.speed });
  }

  enter() {
    this.running = true;
    this._makeFighter();
  }
  exit() { this.running = false; }

  update(dt) {
    if (!this.running || !this.fighter) return;
    const f = this.fighter;
    // keep scale in sync with the last render view
    if (this.viewH) f.scale = Math.min(this.viewH / 560, 1.6);
    f.rememberBlade();
    f.update(dt, { autoBlockHold: false }, { moveX: 0, jump: false, crouch: false, block: false, attack: null, magic: null, ranged: false, dash: 0 });
    f.anim.speed = this.speed;
    if (f.anim.done && this.loop) this._play();
    const read = this.el.querySelector('#lab-frame-read');
    if (read) {
      read.textContent = `${t('lab.frames')} ${Math.floor(f.anim.frame)} / ${f.anim.totalFrames}` +
        ` · ${f.anim.moveId || ''}` +
        (f.anim.inActive ? ' · ACTIVE' : '');
    }
  }

  render(ctx, viewW, viewH, dt) {
    this.viewH = viewH;
    // backdrop
    const g = ctx.createLinearGradient(0, 0, 0, viewH);
    g.addColorStop(0, '#0c0c18');
    g.addColorStop(1, '#141428');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, viewW, viewH);
    // ground
    const gy = viewH * 0.82;
    ctx.strokeStyle = 'rgba(255,255,255,0.2)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(viewW, gy);
    ctx.stroke();
    // grid
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    for (let x = 0; x < viewW; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, viewH); ctx.stroke();
    }
    for (let y = 0; y < viewH; y += 40) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(viewW, y); ctx.stroke();
    }

    const f = this.fighter;
    if (!f) return;
    // fighter is anchored at its own origin (x=0, feet y=0) — translate to ground line
    ctx.save();
    ctx.translate(viewW / 2, gy);
    drawFighter(ctx, f, { quality: 'high' });
    ctx.restore();

    // overlays
    if (f.fk) {
      const fk = f.fk;
      if (this.showSkel) this._drawSkeleton(ctx, fk);
      if (this.showHurt) this._drawHurt(ctx, f);
      if (this.showHit) this._drawHit(ctx, f);
    }
  }

  _drawSkeleton(ctx, fk) {
    ctx.save();
    ctx.strokeStyle = '#7af0c0';
    ctx.fillStyle = '#7af0c0';
    ctx.lineWidth = 2;
    const pos = fk.pos;
    const names = Object.keys(pos);
    for (const n of names) {
      const p = pos[n];
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fill();
      // bone to tip
      const rad = (fk.ang[n] * Math.PI) / 180;
      const len = (fk.scale || 1) * 30;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + Math.cos(rad) * len, p.y + Math.sin(rad) * len);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawHurt(ctx, f) {
    ctx.save();
    ctx.strokeStyle = 'rgba(80,140,255,0.9)';
    ctx.lineWidth = 2;
    for (const b of f.hurtboxes) {
      ctx.beginPath();
      ctx.arc(b.a.x, b.a.y, b.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(b.b.x, b.b.y, b.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(b.a.x, b.a.y);
      ctx.lineTo(b.b.x, b.b.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawHit(ctx, f) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,60,60,0.95)';
    ctx.fillStyle = 'rgba(255,60,60,0.25)';
    ctx.lineWidth = 2;
    const blade = f.bladeSeg();
    ctx.beginPath();
    ctx.moveTo(blade.base.x, blade.base.y);
    ctx.lineTo(blade.tip.x, blade.tip.y);
    ctx.lineWidth = 14;
    ctx.stroke();
    // hurt of active window: draw reach arc
    const def = f.anim.def;
    if (def && f.anim.inActive) {
      ctx.beginPath();
      ctx.arc(blade.base.x, blade.base.y, def.reach * (f.scale || 1), -0.7, 0.7);
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }
}

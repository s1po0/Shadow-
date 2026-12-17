/* Fight HUD: health/energy/rage bars, round pips, timer, combo, announcements. */
import { t } from '../engine/i18n.js';

export class HUD {
  constructor(root) {
    this.el = document.createElement('div');
    this.el.id = 'hud';
    this.el.hidden = true;
    this.el.innerHTML = `
      <div class="hud-top">
        <div class="hp-side left">
          <div class="hp-name" id="hp-name-0">PLAYER</div>
          <div class="hp-bar"><div class="hp-ghost" id="hp-ghost-0"></div><div class="hp-fill" id="hp-fill-0"></div></div>
          <div class="rage-bar"><div class="rage-fill" id="rage-0"></div></div>
          <div class="shadow-bar"><div class="shadow-fill" id="shadow-0"></div></div>
          <div class="guard-bar"><div class="guard-fill" id="guard-0"></div></div>
        </div>
        <div class="hud-center">
          <div id="round-timer">60</div>
          <div id="round-wins">
            <span id="wins-label-0"></span><span class="win-dot" id="wd-0-0"></span><span class="win-dot" id="wd-0-1"></span>
            <span class="win-dot" id="wd-1-0"></span><span class="win-dot" id="wd-1-1"></span><span id="wins-label-1"></span>
          </div>
        </div>
        <div class="hp-side right">
          <div class="hp-name" id="hp-name-1">FOE</div>
          <div class="hp-bar"><div class="hp-ghost" id="hp-ghost-1"></div><div class="hp-fill" id="hp-fill-1"></div></div>
          <div class="rage-bar"><div class="rage-fill" id="rage-1"></div></div>
          <div class="shadow-bar"><div class="shadow-fill" id="shadow-1"></div></div>
          <div class="guard-bar"><div class="guard-fill" id="guard-1"></div></div>
        </div>
      </div>
      <div id="combo-readout"></div>
      <div id="announce"></div>
      <div id="tutorial-tip"></div>
      <button id="pause-btn" aria-label="pause">❚❚</button>
    `;
    root.appendChild(this.el);
    this.$ = (id) => this.el.querySelector('#' + id);
    this.ghost = [100, 100];
    this.ghostT = [0, 0];
    this._comboN = 0;
    this._comboEnemy = false;
    this.announceT = 0;
    this.tipT = 0;
    this.$('pause-btn').addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (this.onPause) this.onPause();
    });
  }

  show() { this.el.hidden = false; }
  hide() { this.el.hidden = true; }

  setNames(a, b) {
    this.$('hp-name-0').textContent = a;
    this.$('hp-name-1').textContent = b;
  }

  update(dt, f0, f1, timer, wins) {
    const h0 = Math.max(0, (f0.hp / f0.maxHp) * 100);
    const h1 = Math.max(0, (f1.hp / f1.maxHp) * 100);
    this.$('hp-fill-0').style.width = h0 + '%';
    this.$('hp-fill-1').style.width = h1 + '%';
    // ghost (damage trail)
    for (const [i, h] of [[0, h0], [1, h1]]) {
      if (h < this.ghost[i]) {
        this.ghostT[i] += dt;
        if (this.ghostT[i] > 0.35) this.ghost[i] += (h - this.ghost[i]) * Math.min(1, dt * 5);
      } else { this.ghost[i] = h; this.ghostT[i] = 0; }
      const g = this.$('hp-ghost-' + i);
      g.style.width = Math.max(h, this.ghost[i]) + '%';
      g.style.opacity = this.ghost[i] > h ? 0.75 : 0;
    }
    this.$('rage-0').style.width = f0.rage + '%';
    this.$('rage-1').style.width = f1.rage + '%';
    this.$('rage-0').classList.toggle('full', f0.rage >= 100);
    this.$('rage-1').classList.toggle('full', f1.rage >= 100);
    this.$('shadow-0').style.width = f0.energy + '%';
    this.$('shadow-1').style.width = f1.energy + '%';
    // guard meter (stamina) — drains on block, breaks at empty
    const g0 = Math.max(0, Math.min(100, f0.stamina));
    const g1 = Math.max(0, Math.min(100, f1.stamina));
    this.$('guard-0').style.width = g0 + '%';
    this.$('guard-1').style.width = g1 + '%';
    this.$('guard-0').classList.toggle('low', g0 < 30);
    this.$('guard-1').classList.toggle('low', g1 < 30);
    this.$('guard-0').classList.toggle('broken', f0._guardBroken > 0);
    this.$('guard-1').classList.toggle('broken', f1._guardBroken > 0);
    this.$('round-timer').textContent = Math.max(0, Math.ceil(timer));
    // round pips
    this.$('wd-0-0').classList.toggle('on', wins[0] >= 1);
    this.$('wd-0-1').classList.toggle('on', wins[0] >= 2);
    this.$('wd-1-0').classList.toggle('on', wins[1] >= 1);
    this.$('wd-1-1').classList.toggle('on', wins[1] >= 2);
    // combo counter (screen centre) — pops on every new hit, either side
    const cr = this.$('combo-readout');
    const c0 = f0.comboCount >= 2 && f0.comboTimer > 0;
    const c1 = f1.comboCount >= 2 && f1.comboTimer > 0;
    if (c0 || c1) {
      const n = c0 ? f0.comboCount : f1.comboCount;
      const enemy = !c0;
      if (n !== this._comboN || enemy !== this._comboEnemy) {
        cr.textContent = `${n} ${t('hud.combo')}!`;
        cr.classList.toggle('enemy', enemy);
        cr.classList.toggle('tier-mid', n >= 4 && n < 7);
        cr.classList.toggle('tier-high', n >= 7);
        cr.classList.remove('pop'); void cr.offsetWidth;
        cr.classList.add('pop', 'show');
        this._comboN = n; this._comboEnemy = enemy;
      }
    } else {
      cr.classList.remove('show');
      this._comboN = 0; this._comboEnemy = false;
    }
    if (this.announceT > 0) {
      this.announceT -= dt;
      if (this.announceT <= 0) this.$('announce').classList.remove('show');
    }
    if (this.tipT > 0) {
      this.tipT -= dt;
      if (this.tipT <= 0) this.$('tutorial-tip').classList.remove('show');
    }
  }

  announce(text, dur = 1.4) {
    const el = this.$('announce');
    el.textContent = text;
    el.classList.add('show');
    this.announceT = dur;
  }

  tip(text, dur = 5) {
    const el = this.$('tutorial-tip');
    el.textContent = text;
    el.classList.add('show');
    this.tipT = dur;
  }

  flashCombo(n, enemy = false) {
    const cr = this.$('combo-readout');
    cr.textContent = `${n} ${t('hud.combo')}!`;
    cr.classList.toggle('enemy', enemy);
    cr.classList.toggle('tier-mid', n >= 4 && n < 7);
    cr.classList.toggle('tier-high', n >= 7);
    cr.classList.remove('pop'); void cr.offsetWidth;
    cr.classList.add('pop', 'show');
    this._comboN = n; this._comboEnemy = enemy;
  }
}

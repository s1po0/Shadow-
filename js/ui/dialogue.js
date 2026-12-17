/* Dialogue boxes: typewriter text, silhouette portraits, skip button. */
import { t, getLang } from '../engine/i18n.js';
import { STORY_SCENES } from '../data/story.js';
import { drawPortrait } from '../animation/renderer.js';
import { sfx } from '../engine/audio.js';

const WHO_COLOR = {
  kawa: '#ff7a2f', ronak: '#4fd8ff', dara: '#ff5a4a', zhila: '#7ad8ff',
  baran: '#5affc0', hawre: '#ff9a3d', shirin: '#ffd76a', zuhak: '#b6ff4a',
};

export class DialoguePlayer {
  constructor(root) {
    this.el = document.createElement('div');
    this.el.id = 'dialogue-box';
    this.el.hidden = true;
    this.el.innerHTML = `
      <canvas id="dialogue-portrait" width="110" height="130"></canvas>
      <div id="dialogue-speaker"></div>
      <div id="dialogue-text"></div>
      <button id="dialogue-skip">${t('dialogue.skip')}</button>
    `;
    root.appendChild(this.el);
    this.speakerEl = this.el.querySelector('#dialogue-speaker');
    this.textEl = this.el.querySelector('#dialogue-text');
    this.portrait = this.el.querySelector('#dialogue-portrait');
    this.lines = [];
    this.idx = 0;
    this.charT = 0;
    this.charI = 0;
    this.full = '';
    this.done = true;
    this.onComplete = null;
    this.el.querySelector('#dialogue-skip').addEventListener('click', (e) => {
      e.stopPropagation();
      this.finishOrSkip();
    });
    this.el.addEventListener('pointerdown', () => this.advance());
  }

  play(sceneKey, onComplete) {
    const scene = STORY_SCENES[sceneKey];
    if (!scene || !scene.length) { if (onComplete) onComplete(); return; }
    this.lines = scene;
    this.idx = 0;
    this.onComplete = onComplete;
    this.done = false;
    this.el.hidden = false;
    this._showLine();
  }

  _showLine() {
    const line = this.lines[this.idx];
    const lang = getLang();
    this.full = lang === 'ku' ? line.ku : line.en;
    this.speakerEl.textContent = line.who.toUpperCase();
    this.speakerEl.style.color = WHO_COLOR[line.who] || '#ff7a2f';
    this.textEl.textContent = '';
    this.textEl.classList.remove('done');
    this.charI = 0;
    this.charT = 0;
    // portrait
    const pctx = this.portrait.getContext('2d');
    drawPortrait(pctx, 110, 130, null, WHO_COLOR[line.who] || '#ff7a2f');
  }

  advance() {
    if (this.done) return;
    if (this.charI < this.full.length) {
      // reveal all
      this.charI = this.full.length;
      this.textEl.textContent = this.full;
      this.textEl.classList.add('done');
      return;
    }
    this.idx++;
    if (this.idx >= this.lines.length) {
      this.finish();
    } else {
      sfx('ui');
      this._showLine();
    }
  }

  finishOrSkip() {
    if (this.done) return;
    this.finish();
  }

  finish() {
    this.done = true;
    this.el.hidden = true;
    const cb = this.onComplete;
    this.onComplete = null;
    if (cb) cb();
  }

  update(dt) {
    if (this.done || this.charI >= this.full.length) return;
    this.charT += dt;
    const perChar = 0.032;
    while (this.charT >= perChar && this.charI < this.full.length) {
      this.charT -= perChar;
      this.charI++;
      if (this.charI % 3 === 0) sfx('typewriter');
    }
    this.textEl.textContent = this.full.slice(0, this.charI);
    if (this.charI >= this.full.length) this.textEl.classList.add('done');
  }

  get visible() { return !this.done && !this.el.hidden; }
}

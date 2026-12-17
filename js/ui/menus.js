/* Screen system + all menus (splash, main, settings, pause, results,
   achievements, stats, credits, versus, modes). */
import { t, setLang, getLang } from '../engine/i18n.js';
import { loadSave, writeSave, resetSave } from '../engine/save.js';
import { setVolumes, sfx, playMusic } from '../engine/audio.js';
import { drawPortrait } from '../animation/renderer.js';

export class ScreenSystem {
  constructor(root) {
    this.root = root;
    this.screens = new Map();
    this.current = null;
    this.onNavigate = null;
  }

  register(id, el) {
    el.classList.add('screen');
    el.hidden = true;
    this.root.appendChild(el);
    this.screens.set(id, el);
  }

  show(id, data) {
    if (this.current && this.screens.get(this.current)) {
      const prev = this.screens.get(this.current);
      prev.classList.remove('active');
      prev.hidden = true;
    }
    const el = this.screens.get(id);
    if (!el) return;
    el.hidden = false;
    // force reflow for transition
    void el.offsetWidth;
    el.classList.add('active');
    this.current = id;
    if (this.onShow) this.onShow(id, data);
  }

  hideCurrent() {
    if (this.current) {
      const el = this.screens.get(this.current);
      if (el) { el.classList.remove('active'); el.hidden = true; }
      this.current = null;
    }
  }

  get(id) { return this.screens.get(id); }
}

function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
}

export function buildScreens(root, handlers) {
  const sys = new ScreenSystem(root);

  // ---------- splash ----------
  const splash = el('div');
  splash.innerHTML = `
    <div class="menu-title">${t('app.title')}</div>
    <div class="menu-sub">${t('app.tagline')}</div>
    <div class="hint" id="splash-hint">…</div>
  `;
  sys.register('splash', splash);

  // ---------- main menu ----------
  const menu = el('div');
  menu.innerHTML = `
    <div class="menu-title">${t('app.title')}</div>
    <div class="menu-sub">${t('app.tagline')}</div>
    <div class="btn-row" id="menu-main-row"></div>
    <div class="btn-row" id="menu-sub-row"></div>
    <div class="hint" id="menu-save-info"></div>
  `;
  sys.register('menu', menu);
  const mainRow = menu.querySelector('#menu-main-row');
  const subRow = menu.querySelector('#menu-sub-row');
  const menuItems = [
    ['menu.play', 'campaign', true],
    ['menu.duel', 'duel', true],
    ['menu.tournament', 'tournament', true],
    ['menu.survival', 'survival', true],
    ['menu.bossRush', 'bossRush', true],
    ['menu.training', 'training', true],
    ['menu.local2p', 'local2p', true],
    ['menu.daily', 'daily', true],
  ];
  for (const [key, action, primary] of menuItems) {
    const b = el('button', 'btn' + (primary ? ' primary' : ''), t(key));
    b.dataset.action = action;
    b.addEventListener('click', () => { sfx('ui'); handlers.onMenu(action); });
    mainRow.appendChild(b);
  }
  const subItems = [
    ['menu.shop', 'shop'], ['menu.equipment', 'equipment'], ['menu.forge', 'forge'],
    ['menu.achievements', 'achievements'], ['menu.stats', 'stats'],
    ['menu.settings', 'settings'], ['menu.credits', 'credits'],
  ];
  for (const [key, action] of subItems) {
    const b = el('button', 'btn small', t(key));
    b.dataset.action = action;
    b.addEventListener('click', () => { sfx('ui'); handlers.onMenu(action); });
    subRow.appendChild(b);
  }

  // ---------- pause ----------
  const pause = el('div');
  pause.innerHTML = `
    <div class="panel" style="text-align:center">
      <h2>${t('pause.title')}</h2>
      <div class="btn-row" style="flex-direction:column;align-items:center">
        <button class="btn primary" data-a="resume">${t('menu.resume')}</button>
        <button class="btn" data-a="restart">${t('menu.restart')}</button>
        <button class="btn" data-a="dummy" id="pause-dummy" hidden></button>
        <button class="btn" data-a="settings">${t('pause.settings')}</button>
        <button class="btn" data-a="quit">${t('menu.quit')}</button>
      </div>
    </div>
  `;
  sys.register('pause', pause);
  pause.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', () => {
    sfx('uiBack');
    handlers.onPause(b.dataset.a);
  }));

  // ---------- settings ----------
  const settings = el('div');
  settings.innerHTML = `
    <div class="panel">
      <h2>${t('settings.language')}</h2>
      <div class="row"><span>${t('settings.language')}</span>
        <select id="set-lang"><option value="en">English</option><option value="ku">کوردی (سۆرانی)</option></select></div>
      <div class="row"><span>${t('settings.music')}</span><input type="range" id="set-music" min="0" max="100"></div>
      <div class="row"><span>${t('settings.sfx')}</span><input type="range" id="set-sfx" min="0" max="100"></div>
      <div class="row"><span>${t('settings.quality')}</span>
        <select id="set-quality"><option value="low">${t('settings.quality.low')}</option>
        <option value="medium">${t('settings.quality.medium')}</option>
        <option value="high">${t('settings.quality.high')}</option></select></div>
      <div class="row"><span>${t('settings.vibration')}</span><input type="checkbox" id="set-vib" checked></div>
      <div class="row"><span>${t('settings.showFps')}</span><input type="checkbox" id="set-fps"></div>
      <div class="row"><span>${t('settings.controls')}</span><input type="range" id="set-size" min="48" max="96" step="4"></div>
      <div class="row"><span>${t('settings.opacity')}</span><input type="range" id="set-opac" min="40" max="100" step="5"></div>
      <div class="btn-row" style="margin-top:12px">
        <button class="btn small" id="set-lab">${t('settings.lab')}</button>
        <button class="btn small" id="set-reset">${t('settings.reset')}</button>
        <button class="btn primary small" id="set-back">${t('menu.back')}</button>
      </div>
    </div>
  `;
  sys.register('settings', settings);
  const sv = loadSave().settings;
  const langSel = settings.querySelector('#set-lang');
  langSel.value = getLang();
  settings.querySelector('#set-music').value = Math.round(sv.music * 100);
  settings.querySelector('#set-sfx').value = Math.round(sv.sfx * 100);
  settings.querySelector('#set-quality').value = sv.quality;
  settings.querySelector('#set-vib').checked = sv.vibration;
  settings.querySelector('#set-fps').checked = sv.showFps;
  settings.querySelector('#set-size').value = sv.buttons.size;
  settings.querySelector('#set-opac').value = Math.round(sv.buttons.opacity * 100);

  function applySettings() {
    const s = loadSave().settings;
    s.music = +settings.querySelector('#set-music').value / 100;
    s.sfx = +settings.querySelector('#set-sfx').value / 100;
    s.quality = settings.querySelector('#set-quality').value;
    s.vibration = settings.querySelector('#set-vib').checked;
    s.showFps = settings.querySelector('#set-fps').checked;
    s.buttons.size = +settings.querySelector('#set-size').value;
    s.buttons.opacity = +settings.querySelector('#set-opac').value / 100;
    setVolumes(s.music, s.sfx);
    applyControlCss(s);
    writeSave();
    if (handlers.onSettings) handlers.onSettings(s);
  }
  settings.querySelectorAll('input,select').forEach((i) => i.addEventListener('change', () => {
    sfx('ui'); applySettings();
  }));
  langSel.addEventListener('change', () => {
    setLang(langSel.value);
    if (handlers.onLangChange) handlers.onLangChange();
  });
  settings.querySelector('#set-lab').addEventListener('click', () => { sfx('ui'); handlers.onMenu('lab'); });
  settings.querySelector('#set-reset').addEventListener('click', () => {
    if (confirm(t('settings.resetConfirm'))) { resetSave(); if (handlers.onLangChange) handlers.onLangChange(); }
  });
  settings.querySelector('#set-back').addEventListener('click', () => { sfx('uiBack'); handlers.onSettingsBack(); });

  // ---------- versus ----------
  const versus = el('div');
  versus.innerHTML = `
    <div class="vs-row">
      <div class="vs-card"><h3 id="vs-name-0">PLAYER</h3>
        <div class="vs-portrait"><canvas id="vs-port-0" width="130" height="130"></canvas></div>
        <div class="hint" id="vs-sub-0"></div></div>
      <div class="vs-mark">VS</div>
      <div class="vs-card"><h3 id="vs-name-1">FOE</h3>
        <div class="vs-portrait"><canvas id="vs-port-1" width="130" height="130"></canvas></div>
        <div class="hint" id="vs-sub-1"></div></div>
    </div>
    <div class="hint" id="vs-round"></div>
  `;
  sys.register('versus', versus);

  // ---------- results ----------
  const results = el('div');
  results.innerHTML = `
    <div class="panel" style="text-align:center;min-width:min(90vw,520px)">
      <h2 id="res-title">${t('results.win')}</h2>
      <div id="res-rank" hidden></div>
      <div id="res-rewards"></div>
      <div class="hint" id="res-xp-label"></div>
      <div class="xp-bar"><div class="xp-fill" id="res-xp"></div></div>
      <div id="res-loot" style="margin-top:10px"></div>
      <div class="btn-row" style="margin-top:14px">
        <button class="btn primary" id="res-continue">${t('results.continue')}</button>
      </div>
    </div>
  `;
  sys.register('results', results);
  results.querySelector('#res-continue').addEventListener('click', () => {
    sfx('ui');
    if (handlers.onResultsContinue) handlers.onResultsContinue();
  });

  // ---------- achievements ----------
  const achievements = el('div');
  achievements.innerHTML = `
    <div class="panel"><h2>${t('ach.title')}</h2><div class="ach-grid" id="ach-grid"></div>
    <div class="btn-row" style="margin-top:12px"><button class="btn primary small" id="ach-back">${t('menu.back')}</button></div></div>
  `;
  sys.register('achievements', achievements);
  achievements.querySelector('#ach-back').addEventListener('click', () => { sfx('uiBack'); handlers.onBack(); });

  // ---------- stats ----------
  const stats = el('div');
  stats.innerHTML = `
    <div class="panel"><h2>${t('stats.title')}</h2><div id="stats-rows"></div>
    <div class="btn-row" style="margin-top:12px"><button class="btn primary small" id="st-back">${t('menu.back')}</button></div></div>
  `;
  sys.register('stats', stats);
  stats.querySelector('#st-back').addEventListener('click', () => { sfx('uiBack'); handlers.onBack(); });

  // ---------- credits ----------
  const credits = el('div');
  credits.innerHTML = `
    <div class="panel" style="text-align:center;white-space:pre-line"><h2>${t('credits.title')}</h2>
    <div class="hint" id="credits-body" style="font-size:15px;opacity:.9"></div>
    <div class="btn-row" style="margin-top:14px"><button class="btn primary small" id="cr-back">${t('menu.back')}</button></div></div>
  `;
  sys.register('credits', credits);
  credits.querySelector('#cr-back').addEventListener('click', () => { sfx('uiBack'); handlers.onBack(); });

  return { sys, menu, settings, versus, results, achievements, stats, credits, pause, splash };
}

export function applyControlCss(s) {
  document.documentElement.style.setProperty('--tc-size', s.buttons.size + 'px');
  document.documentElement.style.setProperty('--tc-opacity', s.buttons.opacity);
}

export function refreshMenuText(menuEl) {
  // re-label buttons after language change
  const map = {
    campaign: 'menu.play', duel: 'menu.duel', tournament: 'menu.tournament',
    survival: 'menu.survival', bossRush: 'menu.bossRush', training: 'menu.training',
    local2p: 'menu.local2p', daily: 'menu.daily', shop: 'menu.shop',
    equipment: 'menu.equipment', forge: 'menu.forge', achievements: 'menu.achievements',
    stats: 'menu.stats', settings: 'menu.settings', credits: 'menu.credits',
  };
  menuEl.querySelectorAll('.btn[data-action]').forEach((b) => {
    const k = map[b.dataset.action];
    if (k) b.textContent = t(k);
  });
  const title = menuEl.querySelector('.menu-title');
  if (title) title.textContent = t('app.title');
  const sub = menuEl.querySelector('.menu-sub');
  if (sub) sub.textContent = t('app.tagline');
  const info = menuEl.querySelector('#menu-save-info');
  if (info) {
    const s = loadSave();
    let line = t('menu.saveInfo')
      .replace('{0}', String(s.player.level))
      .replace('{1}', String(s.player.gold))
      .replace('{2}', String(s.player.gems));
    if (s.daily.streak > 1) line += ' · ' + t('daily.streak').replace('{0}', String(s.daily.streak));
    info.textContent = line;
  }
}

export function fillAchievements(gridEl) {
  const save = loadSave();
  const ACH = handlers_ach();
  gridEl.innerHTML = '';
  for (const a of ACH) {
    const got = !!save.achievements[a.id];
    const card = el('div', 'ach-card' + (got ? ' got' : ''),
      `<div class="aico">${got ? '🔥' : '🔒'}</div>
       <div class="aname">${t(a.nameKey)}</div>
       <div class="adesc">${t(a.descKey)}</div>`);
    gridEl.appendChild(card);
  }
}

function handlers_ach() {
  return [
    { id: 'firstWin', nameKey: 'ach.firstWin', descKey: 'ach.firstWin' },
    { id: 'combo10', nameKey: 'ach.combo10', descKey: 'ach.combo10' },
    { id: 'parry5', nameKey: 'ach.parry5', descKey: 'ach.parry5' },
    { id: 'boss1', nameKey: 'ach.boss1', descKey: 'ach.boss1' },
    { id: 'bossAll', nameKey: 'ach.bossAll', descKey: 'ach.bossAll' },
    { id: 'level10', nameKey: 'ach.level10', descKey: 'ach.level10' },
    { id: 'gold1k', nameKey: 'ach.gold1k', descKey: 'ach.gold1k' },
    { id: 'surv5', nameKey: 'ach.surv5', descKey: 'ach.surv5' },
    { id: 'perfectWin', nameKey: 'ach.perfectWin', descKey: 'ach.perfectWin' },
    { id: 'tournament', nameKey: 'ach.tournament', descKey: 'ach.tournament' },
    { id: 'nightmare', nameKey: 'ach.nightmare', descKey: 'ach.nightmare' },
    { id: 'spells20', nameKey: 'ach.spells20', descKey: 'ach.spells20' },
    { id: 'rage5', nameKey: 'ach.rage5', descKey: 'ach.rage5' },
    { id: 'daily7', nameKey: 'ach.daily7', descKey: 'ach.daily7' },
    { id: 'forge10', nameKey: 'ach.forge10', descKey: 'ach.forge10' },
    { id: 'ko50', nameKey: 'ach.ko50', descKey: 'ach.ko50' },
    { id: 'shop10', nameKey: 'ach.shop10', descKey: 'ach.shop10' },
    { id: 'duelWin', nameKey: 'ach.duelWin', descKey: 'ach.duelWin' },
    { id: 'bossRush', nameKey: 'ach.bossRush', descKey: 'ach.bossRush' },
    { id: 'noHitBoss', nameKey: 'ach.noHitBoss', descKey: 'ach.noHitBoss' },
    { id: 'tutorial', nameKey: 'ach.tutorial', descKey: 'ach.tutorial' },
    { id: 'local2p', nameKey: 'ach.local2p', descKey: 'ach.local2p' },
    { id: 'daily', nameKey: 'ach.daily', descKey: 'ach.daily' },
    { id: 'training', nameKey: 'ach.training', descKey: 'ach.training' },
    { id: 'allModes', nameKey: 'ach.allModes', descKey: 'ach.allModes' },
    { id: 'hp1', nameKey: 'ach.hp1', descKey: 'ach.hp1' },
    { id: 'speed', nameKey: 'ach.speed', descKey: 'ach.speed' },
    { id: 'magicKill', nameKey: 'ach.magicKill', descKey: 'ach.magicKill' },
    { id: 'block20', nameKey: 'ach.block20', descKey: 'ach.block20' },
    { id: 'gems10', nameKey: 'ach.gems10', descKey: 'ach.gems10' },
    { id: 'actClear', nameKey: 'ach.actClear', descKey: 'ach.actClear' },
  ];
}

export const ACHIEVEMENT_DEFS = handlers_ach();

export function fillStats(rowsEl) {
  const s = loadSave().stats;
  const rows = [
    ['stats.fights', s.fights], ['stats.wins', s.wins], ['stats.losses', s.losses],
    ['stats.ko', s.ko], ['stats.maxCombo', s.maxCombo], ['stats.damage', Math.round(s.damageDealt)],
    ['stats.gold', Math.round(s.goldEarned)], ['stats.bosses', s.bossesDefeated],
    ['stats.parries', s.parries], ['stats.spells', s.spellsCast],
  ];
  rowsEl.innerHTML = rows.map(([k, v]) => `<div class="row"><span>${t(k)}</span><span class="val">${v}</span></div>`).join('');
}

export function showVersus(versusEl, name0, sub0, color0, name1, sub1, color1, roundLabel) {
  versusEl.querySelector('#vs-name-0').textContent = name0;
  versusEl.querySelector('#vs-name-1').textContent = name1;
  versusEl.querySelector('#vs-sub-0').textContent = sub0 || '';
  versusEl.querySelector('#vs-sub-1').textContent = sub1 || '';
  versusEl.querySelector('#vs-round').textContent = roundLabel || '';
  drawPortrait(versusEl.querySelector('#vs-port-0').getContext('2d'), 130, 130, null, color0);
  drawPortrait(versusEl.querySelector('#vs-port-1').getContext('2d'), 130, 130, null, color1);
}

/* SHADOW & FLAME — main: boot, screen wiring, all game modes, progression. */
import { createLoop } from './engine/loop.js';
import { createInput } from './engine/input.js';
import { initI18n, t } from './engine/i18n.js';
import { loadSave, writeSave, startAutosave, saveNow } from './engine/save.js';
import { initAudio, setVolumes, sfx, playMusic, stopMusic, audioReady } from './engine/audio.js';
import { buildScreens, refreshMenuText, applyControlCss, fillAchievements, fillStats, showVersus, ACHIEVEMENT_DEFS } from './ui/menus.js';
import { HUD } from './ui/hud.js';
import { DialoguePlayer } from './ui/dialogue.js';
import { buildShop, buildEquipment } from './ui/shop.js';
import { buildForge } from './ui/forge.js';
import { buildMap } from './ui/map.js';
import { AnimationLab } from './ui/lab.js';
import { Match } from './combat/match.js';
import { Fighter } from './combat/fighter.js';
import { ENEMIES, bosses, regularEnemies } from './data/enemies.js';
import { ACTS, flatNodes } from './data/story.js';
import { weaponItems, resolveWeapon } from './combat/weapons.js';
import { armorItems, rangedItems, magicItems, equipmentStats } from './data/armor.js';
import { SPELLS } from './combat/magic.js';
import { Background } from './world/backgrounds.js';
import { sfx as _s } from './engine/audio.js';

/* ---------------- boot ---------------- */
initI18n();
initAudio();
const save = loadSave();
setVolumes(save.settings.music, save.settings.sfx);
applyControlCss(save.settings);
startAutosave();

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const uiRoot = document.getElementById('ui-root');
const touchControls = document.getElementById('touch-controls');
const rotateHint = document.getElementById('rotate-hint');

let viewW = 1280, viewH = 720, dpr = 1;
function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, save.settings.quality === 'high' ? 2.5 : 2);
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  canvas.width = Math.floor(viewW * dpr);
  canvas.height = Math.floor(viewH * dpr);
  canvas.style.width = viewW + 'px';
  canvas.style.height = viewH + 'px';
  // landscape hint
  const portrait = viewH > viewW && viewW < 900;
  rotateHint.hidden = !portrait;
  if (portrait) {
    rotateHint.querySelector('#rotate-inner').textContent = t('rotate.hint');
  }
}
window.addEventListener('resize', resize);
resize();

const input = createInput({});
input.bindDOM(document);

/* ---------------- screens ---------------- */
let backStack = [];
const handlers = {
  onMenu: (action) => handleMenu(action),
  onPause: (a) => handlePause(a),
  onBack: () => goBack(),
  onSettingsBack: () => { goBack(); },
  onSettings: (s) => { /* quality change applied live */ if (match) match.setQuality(s.quality); },
  onLangChange: () => relabelAll(),
  onResultsContinue: () => resultsContinue(),
  onNode: (node) => startCampaignNode(node),
  onEquip: () => {},
  onStatChange: () => {},
  onAchievement: (id) => grantAchievement(id),
  onGoldChange: () => {},
};

let screens, hud, dialogue, shop, equipment, forge, map, lab, fightScreen;

/** (Re)build every UI component. Called at boot and again on language
    change so every screen picks up the new strings (all built via t()). */
function buildUI() {
  screens = buildScreens(uiRoot, handlers);
  hud = new HUD(uiRoot);
  hud.onPause = () => handlePause('toggle');
  dialogue = new DialoguePlayer(uiRoot);
  shop = buildShop(uiRoot, handlers);
  equipment = buildEquipment(uiRoot, handlers);
  forge = buildForge(uiRoot, handlers);
  map = buildMap(uiRoot, handlers);
  lab = new AnimationLab(uiRoot);
  lab.onExit = () => { lab.exit(); showScreen('settings'); };

  // register dynamic screens
  screens.sys.register('shop', shop.el);
  screens.sys.register('equipment', equipment.el);
  screens.sys.register('forge', forge.el);
  screens.sys.register('map', map.el);
  screens.sys.register('lab', lab.el);

  // fight screen: transparent layer (canvas shows through, touch controls on top)
  fightScreen = document.createElement('div');
  fightScreen.classList.add('transparent');
  screens.sys.register('fight', fightScreen);
}
buildUI();

function showScreen(id, data) {
  screens.sys.show(id, data);
  const inFight = id === 'fight';
  touchControls.hidden = !inFight;
  if (inFight) hud.show(); // survives UI rebuilds (language change)
  if (id === 'menu') {
    playMusic('menu');
    hud.hide();
    stopFightMusic();
    refreshMenuText(screens.sys.get('menu'));
  }
  if (id === 'map') map.render();
  if (id === 'shop') shop.render();
  if (id === 'equipment') equipment.render();
  if (id === 'forge') forge.render();
  if (id === 'achievements') fillAchievements(screens.sys.get('achievements').querySelector('#ach-grid'));
  if (id === 'stats') fillStats(screens.sys.get('stats').querySelector('#stats-rows'));
  if (id === 'lab') lab.enter();
  if (id !== 'lab') lab.exit();
}

function pushBack(id) { backStack.push(id); }
function goBack() {
  const prev = backStack.pop() || 'menu';
  showScreen(prev);
}

function relabelAll() {
  // Full rebuild: every screen is labeled with t() at build time, so
  // recreating the UI applies the new language everywhere at once.
  const cur = screens.sys.current || 'menu';
  uiRoot.innerHTML = '';
  buildUI();
  if (screens.sys.get(cur)) showScreen(cur);
  else showScreen('menu');
}

/* ---------------- audio per context ---------------- */
let fightMusicTrack = null;
function startFightMusic(act) {
  fightMusicTrack = act;
  playMusic(act === 'prologue' ? 'prologue' : act);
}
function stopFightMusic() {
  fightMusicTrack = null;
  playMusic('menu');
}

/* ---------------- input -> intent ---------------- */
function baseIntent() {
  return {
    moveX: 0, jump: false, crouch: false, block: false,
    attack: null, magic: null, ranged: false, dash: 0,
  };
}

let awayHold = 0;
function readIntent(dt = 1 / 60) {
  const i = baseIntent();
  // in local 2P, arrows are reserved for P2 (see input.setArrowsDisabled)
  i.moveX = (input.isDown('right') ? 1 : 0) + (input.isDown('left') ? -1 : 0);
  i.crouch = input.isDown('down');
  i.block = input.isDown('block');
  if (input.wasPressed('up')) i.jump = true;
  if (input.wasPressed('punch')) i.attack = i.crouch ? 'launcher' : 'punch';
  if (input.wasPressed('kick')) i.attack = i.crouch ? 'sweep' : 'kick';
  if (input.wasPressed('punch') && input.isDown('kick')) i.attack = 'heavy';
  if (input.wasPressed('magic')) i.magic = currentSpell();
  if (input.wasPressed('ranged')) i.ranged = true;
  if (input.wasDoubleTapped('left')) i.dash = -1;
  if (input.wasDoubleTapped('right')) i.dash = 1;
  // block = hold away for a beat (auto) OR explicit button
  if (!i.block && match && match.fighters[0]) {
    const me = match.fighters[0];
    const foe = match.fighters[1];
    const holdingAway = foe && i.moveX !== 0 && Math.sign(foe.x - me.x) === -i.moveX;
    awayHold = holdingAway ? awayHold + dt : 0;
    if (awayHold > 0.16) { i.block = true; i.moveX = 0; }
  } else if (!i.block) awayHold = 0;
  if (input.wasPressed('pause')) handlePause('toggle');
  return i;
}

function currentSpell() {
  const eq = save.player.equipment.magic || 'sp_shockwave';
  return eq;
}

/* p2 for local versus: arrows already mapped; use I/O/P-style second cluster */
const p2Keys = { left: false, right: false, up: false, down: false, punch: false, kick: false, magic: false, block: false, ranged: false };
window.addEventListener('keydown', (e) => {
  const k = p2Key(e.code);
  if (k) { p2Keys[k] = true; e.preventDefault(); }
});
window.addEventListener('keyup', (e) => {
  const k = p2Key(e.code);
  if (k) { p2Keys[k] = false; e.preventDefault(); }
});
function p2Key(code) {
  switch (code) {
    case 'ArrowLeft': return match && match.mode === 'local2p' ? 'left' : null;
    case 'ArrowRight': return match && match.mode === 'local2p' ? 'right' : null;
    case 'ArrowUp': return match && match.mode === 'local2p' ? 'up' : null;
    case 'ArrowDown': return match && match.mode === 'local2p' ? 'down' : null;
    case 'Numpad1': return 'punch';
    case 'Numpad2': return 'kick';
    case 'Numpad3': return 'magic';
    case 'Numpad0': return 'block';
    case 'NumpadEnter': return 'ranged';
    default: return null;
  }
}
function readIntentP2() {
  const i = baseIntent();
  i.moveX = (p2Keys.right ? 1 : 0) + (p2Keys.left ? -1 : 0);
  i.crouch = p2Keys.down;
  i.block = p2Keys.block;
  if (p2Keys.up) { i.jump = true; p2Keys.up = false; }
  if (p2Keys.punch) { i.attack = 'punch'; p2Keys.punch = false; }
  if (p2Keys.kick) { i.attack = p2Keys.down ? 'sweep' : 'kick'; p2Keys.kick = false; }
  if (p2Keys.magic) { i.magic = currentSpell(); p2Keys.magic = false; }
  if (p2Keys.ranged) { i.ranged = true; p2Keys.ranged = false; }
  return i;
}

/* ---------------- fighter factory ---------------- */
function playerLoadout() {
  const p = save.player;
  const wItem = weaponItems().find((i) => i.id === p.equipment.weapon) || weaponItems()[0];
  const aItem = armorItems().find((i) => i.id === p.equipment.armor) || null;
  const hItem = armorItems().find((i) => i.id === p.equipment.helmet) || null;
  const rItem = rangedItems().find((i) => i.id === p.equipment.ranged) || rangedItems()[0];
  const eq = equipmentStats(p.equipment, p.upgrades);
  const lv = p.level;
  const st = p.stats;
  const maxHp = 100 + eq.hp + lv * 6 + (st.health || 0) * 8;
  const stats = {
    maxHp,
    damageMul: 1 + (st.damage || 0) * 0.05 + (lv - 1) * 0.02,
    speedMul: 1 + (st.speed || 0) * 0.04 + eq.speedMul - 1,
    energyGain: 1 + (st.energy || 0) * 0.08 + eq.energyMul - 1,
  };
  return { wItem, aItem, hItem, rItem, stats, eq };
}

function makePlayer(x = -260) {
  const L = playerLoadout();
  const f = new Fighter({
    x, team: 0, scale: 1, name: save.player.name || 'Kawa',
    weaponItem: L.wItem, armorItem: L.aItem ? L.aItem.id : null,
    helmetItem: L.hItem ? L.hItem.id : null,
    stats: L.stats, isPlayer: true, color: '#ff7a2f',
  });
  f.armorTier = L.aItem ? L.aItem.tier : null;
  f.helmetTier = L.hItem ? L.hItem.tier : null;
  f.weaponStats = resolveWeapon(L.wItem, save.player.upgrades[L.wItem.id] || 0,
    save.player.enchantments[L.wItem.id] || []);
  f.ammoMax = (L.rItem && L.rItem.ammo) || 5;
  f.ammo = f.ammoMax;
  return f;
}

function makeEnemy(defId, x = 260, opts = {}) {
  const def = ENEMIES[defId] || ENEMIES.ash_raider;
  const wItem = weaponItems().find((i) => i.id === def.weapon) || weaponItems()[0];
  const aItem = armorItems().find((i) => i.id === def.armor) || null;
  const hItem = armorItems().find((i) => i.id === def.helmet) || null;
  const hpScale = opts.hpScale || 1;
  const diffMul = { easy: 0.85, normal: 1, hard: 1.15, nightmare: 1.35 }[opts.difficulty || 'normal'] || 1;
  const f = new Fighter({
    x, team: 1, scale: def.scale || 1, name: t(def.nameKey),
    weaponItem: wItem, armorItem: aItem ? aItem.id : null,
    helmetItem: hItem ? hItem.id : null,
    stats: { maxHp: Math.round((def.hp || 100) * hpScale * diffMul),
      damageMul: (opts.dmgScale || 1), speedMul: 1, energyGain: 1 },
    isPlayer: false, color: def.color,
  });
  f.armorTier = aItem ? aItem.tier : null;
  f.helmetTier = hItem ? hItem.tier : null;
  f.enemyDef = def;
  return f;
}

/* ---------------- match lifecycle ---------------- */
let match = null;
let matchConfig = null;   // { onEnd(result), mode, arenaId, ... }
let matchResults = null;
let fightScreenActive = false;
let lastMode = 'campaign';

function startMatch({ player, enemy, arenaId, mode, difficulty = 'normal', tutorial = false, endless = false, onEnd, aiProfile }) {
  match = new Match({
    canvas, mode, difficulty, tutorial, endless,
    hooks: {
      announce: (txt, dur) => hud.announce(txt, dur),
      tip: (key, dur) => hud.tip(t(key), dur),
      onCombo: (n, f) => hud.flashCombo(n, !!(f && !f.isPlayer)),
      onParry: () => { save.stats.parries++; checkAchievements(); },
      onKO: () => { save.stats.ko++; checkAchievements(); },
      onSpell: () => { save.stats.spellsCast++; checkAchievements(); },
      onRage: () => { save.stats.rageUsed++; checkAchievements(); },
      onMatchEnd: (res) => finishMatch(res),
    },
  });
  match.setQuality(save.settings.quality);
  const profiles = [null, aiProfile || (enemy.enemyDef ? { ...enemy.enemyDef } : null)];
  match.setup({ fighters: [player, enemy], arenaId, aiProfiles: profiles });
  matchConfig = { onEnd, mode, arenaId, tutorial, enemyDef: enemy.enemyDef };
  save.stats.fights++;
  writeSave();
  // versus screen
  const modeKey = { duel: 'menu.duel', tournament: 'menu.tournament', survival: 'menu.survival',
    bossRush: 'menu.bossRush', training: 'menu.training', local2p: 'menu.local2p',
    daily: 'menu.daily' }[mode];
  const roundLabel = mode === 'campaign' ? t('vs.round', 1) : (modeKey ? t(modeKey) : mode);
  showScreen('versus');
  showVersus(
    screens.sys.get('versus'),
    player.name, t('vs.tier') + ': ' + (save.player.level), '#ff7a2f',
    enemy.name, enemy.enemyDef && enemy.enemyDef.boss ? t('map.boss') : '', enemy.color || '#ff5a4a',
    roundLabel,
  );
  setTimeout(() => {
    if (match) {
      showScreen('fight');
      hud.show();
      hud.setNames(player.name, enemy.name);
      fightScreenActive = true;
      startFightMusic(arenaId);
      if (match.tutorial) hud.tip(t('tutorial.move'), 6);
    }
  }, 1600);
}

/* performance rank S/A/B/C — arcade-style results scoring */
function computeRank(res, won) {
  const st = res.stats;
  const maxCombo = st.maxCombo[0] || 0;
  const taken = st.damage[1] || 0;
  const parries = st.parries || 0;
  let score = won ? 55 : 12;
  const hpRef = match && match.fighters[0] ? match.fighters[0].maxHp : 100;
  score += 25 * Math.max(0, 1 - Math.min(1, taken / (hpRef * 2)));
  score += Math.min(15, maxCombo * 1.5);
  score += Math.min(10, parries * 2);
  if (won && taken <= 0) score += 15;
  return score >= 95 ? 'S' : score >= 78 ? 'A' : score >= 60 ? 'B' : 'C';
}

function finishMatch(res) {
  fightScreenActive = false;
  hud.hide();
  touchControls.hidden = true;
  matchResults = res;
  const won = res.winner === 0;
  if (matchConfig.mode === 'local2p') {
    // no rewards; just results
    grantAchievement('local2p');
    showResults({
      won, gold: 0, gems: 0, xp: 0, loot: [],
      title: won ? t('results.p1win') : t('results.p2win'),
      rank: computeRank(res, won),
    });
    return;
  }
  // stats
  save.stats.wins += won ? 1 : 0;
  save.stats.losses += won ? 0 : 1;
  save.stats.roundsWon += res.wins[0];
  save.stats.maxCombo = Math.max(save.stats.maxCombo, res.stats.maxCombo[0]);
  save.stats.damageDealt += res.stats.damage[0];
  if (won) grantAchievement('firstWin');

  const cfg = matchConfig;
  const node = cfg.node;
  let gold = 0, gems = 0, xp = 0;
  const loot = [];
  if (cfg.mode === 'campaign' && node) {
    if (won) {
      gold = node.gold || 40;
      xp = node.xp || 30;
      if (node.type === 'boss') {
        gems += 1 + Math.floor(Math.random() * 2);
        save.stats.bossesDefeated++;
        grantAchievement('boss1');
        // loot drop
        const drop = randomLoot(node.type);
        if (drop) { loot.push(drop); giveItem(drop); }
        if (node.enemy === 'boss_zuhak') {
          grantAchievement('bossAll');
          save.campaign.endingSeen = true;
          save.campaign.nightmare = true;
        }
      } else if (Math.random() < 0.35) {
        const drop = randomLoot('normal');
        if (drop) { loot.push(drop); giveItem(drop); }
      }
      advanceCampaign(node);
    }
  } else if (cfg.mode === 'duel') {
    const bet = cfg.bet || 0;
    if (won) { gold = bet * 2; grantAchievement('duelWin'); }
    else gold = 0;
    xp = 40;
  } else if (cfg.mode === 'tournament') {
    gold = won ? 120 + cfg.round * 80 : 30;
    xp = won ? 90 : 30;
    if (cfg.round >= 2 && won) grantAchievement('tournament');
  } else if (cfg.mode === 'survival') {
    const wave = cfg.wave || 1;
    gold = Math.round(wave * 35 * (won ? 1 : 0.4));
    xp = wave * 22;
    if (wave >= 5) grantAchievement('surv5');
  } else if (cfg.mode === 'bossRush') {
    gold = won ? 200 + cfg.index * 150 : 40;
    xp = won ? 150 : 40;
    if (cfg.index >= 5 && won) grantAchievement('bossRush');
  } else if (cfg.mode === 'daily') {
    gold = won ? 150 : 40;
    gems = won ? 1 : 0;
    xp = 60;
  } else if (cfg.mode === 'training') {
    gold = 0; xp = 10;
    grantAchievement('training');
  } else {
    gold = won ? 80 : 20;
    xp = 40;
  }

  // ---- achievement checks at match end ----
  if (won && res.stats.damage[0] === 0) {
    grantAchievement('perfectWin');
    save.stats.perfect++;
  }
  if (won && res.stats.damage[0] === 0 && cfg.enemyDef && cfg.enemyDef.boss) grantAchievement('noHitBoss');
  if (res.stats.maxCombo[0] >= 10) grantAchievement('combo10');
  if (res.stats.blocks >= 20) grantAchievement('block20');
  if (res.stats.magicKill) grantAchievement('magicKill');
  if (res.rounds && res.rounds.some((r) => r.winner === 0 && r.elapsed < 15)) grantAchievement('speed');
  if (won && match && match.fighters[0].hp > 0 && match.fighters[0].hp < 10) grantAchievement('hp1');
  if (match && match.tutorial) grantAchievement('tutorial');
  if (save.stats.parries >= 5) grantAchievement('parry5');
  if (save.stats.spellsCast >= 20) grantAchievement('spells20');
  if (save.stats.rageUsed >= 5) grantAchievement('rage5');
  if (save.stats.goldEarned + gold >= 1000) grantAchievement('gold1k');

  save.player.gold += gold;
  save.player.gems += gems;
  save.stats.goldEarned += gold;
  grantXP(xp);

  showResults({ won, gold, gems, xp, loot, title: won ? t('results.win') : t('results.lose'),
    rank: computeRank(res, won) });
}

function randomLoot(type) {
  const pool = [...weaponItems(), ...armorItems()].filter((i) => i.price > 0);
  const weight = type === 'boss' ? ['rare', 'epic', 'legendary'] : ['common', 'rare'];
  const tier = weight[Math.floor(Math.random() * weight.length)];
  const picks = pool.filter((i) => i.tier === tier);
  if (!picks.length) return null;
  const item = picks[Math.floor(Math.random() * picks.length)];
  return item;
}

function giveItem(item) {
  if (!save.player.owned.includes(item.id)) save.player.owned.push(item.id);
}

function grantXP(amount) {
  if (!amount) return;
  save.player.xp += amount;
  const need = (lvl) => Math.round(80 * Math.pow(lvl, 1.35));
  while (save.player.xp >= need(save.player.level)) {
    save.player.xp -= need(save.player.level);
    save.player.level++;
    save.player.statPoints++;
    sfx('achievement');
    setTimeout(() => hud.announce(t('results.levelUp'), 2), 400);
  }
  if (save.player.level >= 10) grantAchievement('level10');
}

function grantAchievement(id) {
  if (save.achievements[id]) return;
  const def = ACHIEVEMENT_DEFS.find((a) => a.id === id);
  if (!def) return;
  save.achievements[id] = true;
  sfx('achievement');
  setTimeout(() => hud.announce('🔥 ' + t(def.nameKey), 2.2), 600);
}

function checkAchievements() {
  if (save.stats.parries >= 5) grantAchievement('parry5');
  if (save.stats.spellsCast >= 20) grantAchievement('spells20');
  if (save.stats.rageUsed >= 5) grantAchievement('rage5');
  if (save.stats.ko >= 50) grantAchievement('ko50');
  if (save.player.owned.length >= 10) grantAchievement('shop10');
  if (save.player.gems >= 10) grantAchievement('gems10');
}

/* results screen flow */
let pendingResults = null;
function showResults(data) {
  pendingResults = data;
  const elr = screens.sys.get('results');
  elr.querySelector('#res-title').textContent = data.title;
  elr.querySelector('#res-title').style.color = data.won ? '#ffd27a' : '#ff7a6a';
  const rankEl = elr.querySelector('#res-rank');
  if (rankEl) {
    if (data.rank) {
      rankEl.hidden = false;
      rankEl.textContent = t('results.rank', data.rank);
      rankEl.className = 'rank-' + data.rank;
    } else {
      rankEl.hidden = true;
    }
  }
  elr.querySelector('#res-rewards').innerHTML = data.won || data.gold ? `
    <div class="reward-line"><span>${t('results.gold')}</span><span class="amt">+${data.gold}</span></div>
    <div class="reward-line"><span>${t('results.gems')}</span><span class="amt">+${data.gems}</span></div>
    <div class="reward-line"><span>${t('results.xp')}</span><span class="amt">+${data.xp}</span></div>` : '';
  const need = Math.round(80 * Math.pow(save.player.level, 1.35));
  elr.querySelector('#res-xp-label').textContent =
    `Lv ${save.player.level} — ${save.player.xp}/${need}`;
  elr.querySelector('#res-xp').style.width = Math.min(100, (save.player.xp / need) * 100) + '%';
  elr.querySelector('#res-loot').innerHTML = (data.loot || []).map((it, i) =>
    `<div class="loot-card ${it.tier}" style="animation-delay:${0.3 + i * 0.25}s">${it.name}<br><small>${t('rarity.' + it.tier)}</small></div>`
  ).join('');
  showScreen('results');
  if (data.won) sfx('buy'); else sfx('roundLose');
}

function resultsContinue() {
  const cfg = matchConfig;
  const data = pendingResults;
  saveNow();
  if (!cfg) { showScreen('menu'); return; }
  // mode continuation
  if (cfg.mode === 'campaign') {
    showScreen('map');
    match = null;
    return;
  }
  if (cfg.mode === 'survival' && data.won) {
    startSurvivalWave((cfg.wave || 1) + 1, true);
    return;
  }
  if (cfg.mode === 'bossRush') {
    const next = (cfg.index || 0) + 1;
    if (data.won && next < bosses().length) { startBossRush(next); return; }
    showScreen('menu');
    match = null;
    return;
  }
  if (cfg.mode === 'tournament' && data.won) {
    const next = (cfg.round || 0) + 1;
    if (next <= 2) { startTournamentRound(next); return; }
    showScreen('menu');
    match = null;
    return;
  }
  showScreen('menu');
  match = null;
}

/* ---------------- campaign ---------------- */
function startCampaignNode(node) {
  if (node.type === 'scene') {
    // play dialogue then mark complete
    save.campaign.completed[node.id] = true;
    writeSave();
    dialogue.play(node.scene, () => {
      // unlock next
      save.campaign.completed[node.id] = true;
      writeSave();
      map.render();
      showScreen('map');
    });
    return;
  }
  // act intro dialogue on first node of act
  const act = ACTS.find((a) => a.id === node.actId);
  const firstOfAct = act && act.nodes[0] && act.nodes[0].id === node.id;
  const startFight = () => {
    const player = makePlayer();
    const enemy = makeEnemy(node.enemy, 260, {
      hpScale: node.scaleHp || (save.campaign.nightmare ? 1.5 : 1),
      difficulty: save.campaign.nightmare ? 'nightmare' : 'normal',
      dmgScale: save.campaign.nightmare ? 1.3 : 1,
    });
    startMatch({
      player, enemy, arenaId: node.arena || act.arena, mode: 'campaign',
      difficulty: save.campaign.nightmare ? 'nightmare' : 'normal',
      tutorial: !!node.tutorial,
      onEnd: null,
    });
    matchConfig.node = node;
    matchConfig.actId = node.actId;
  };
  if (firstOfAct && act.scene && !save.campaign['scene_' + act.scene]) {
    save.campaign['scene_' + act.scene] = true;
    writeSave();
    dialogue.play(act.scene, startFight);
  } else {
    startFight();
  }
}

function advanceCampaign(node) {
  save.campaign.completed[node.id] = true;
  // unlock logic: find next incomplete node
  const flat = flatNodes();
  const idx = flat.findIndex((n) => n.id === node.id);
  if (idx >= 0 && idx + 1 < flat.length) {
    const next = flat[idx + 1];
    save.campaign.unlockedAct = Math.max(save.campaign.unlockedAct, next.actId);
    save.campaign.unlockedNode = idx + 1;
  }
  // end of act?
  const act = ACTS.find((a) => a.id === node.actId);
  if (act) {
    const allDone = act.nodes.filter((n) => n.type !== 'scene').every((n) => save.campaign.completed[n.id]);
    if (allDone) {
      grantAchievement('actClear');
      if (node.actId === ACTS.length - 1) {
        // ending cinematic
        save.campaign.endingSeen = true;
        save.campaign.nightmare = true;
        grantAchievement('nightmare');
        setTimeout(() => dialogue.play('ending', () => { showScreen('map'); map.render(); }), 1500);
      }
    }
  }
  writeSave();
}

/* ---------------- other modes ---------------- */
function startDuel(bet) {
  const pool = regularEnemies();
  const def = pool[Math.floor(Math.random() * pool.length)];
  const player = makePlayer();
  const enemy = makeEnemy(def.id, 260, { difficulty: 'normal' });
  startMatch({
    player, enemy, arenaId: 'duel', mode: 'duel', difficulty: 'normal',
  });
  matchConfig.bet = bet;
}

function startTournamentRound(round) {
  const pool = regularEnemies();
  const def = pool[(round * 3 + save.stats.fights) % pool.length];
  const player = makePlayer();
  const enemy = makeEnemy(def.id, 260, { hpScale: 1 + round * 0.2, difficulty: round >= 2 ? 'hard' : 'normal' });
  startMatch({ player, enemy, arenaId: 'act4', mode: 'tournament', difficulty: round >= 2 ? 'hard' : 'normal' });
  matchConfig.round = round;
}

function startSurvivalWave(wave, keepGoing) {
  const pool = regularEnemies();
  const def = pool[(wave * 5) % pool.length];
  const player = keepGoing && match && match.fighters[0] ? match.fighters[0] : makePlayer();
  if (keepGoing && player) {
    player.hp = Math.min(player.maxHp, player.hp + Math.round(player.maxHp * 0.3));
    player.energy = Math.min(100, player.energy + 30);
    player.dead = false;
    player.setState('idle');
  }
  const enemy = makeEnemy(def.id, 260, {
    hpScale: 0.8 + wave * 0.18,
    difficulty: wave > 6 ? 'hard' : 'normal',
    dmgScale: 1 + wave * 0.05,
  });
  startMatch({ player, enemy, arenaId: 'survival', mode: 'survival', difficulty: wave > 6 ? 'hard' : 'normal', endless: true });
  matchConfig.wave = wave;
  hud.announce(t('mode.wave', wave), 1.6);
}

function startBossRush(index) {
  const bs = bosses();
  const def = bs[index];
  const player = index === 0 ? makePlayer() : (match && match.fighters[0]) || makePlayer();
  if (index > 0 && player) {
    player.hp = Math.min(player.maxHp, player.hp + Math.round(player.maxHp * 0.45));
    player.dead = false;
    player.setState('idle');
  }
  const enemy = makeEnemy(def.id, 260, { difficulty: 'hard' });
  startMatch({ player, enemy, arenaId: def.arena || 'act6', mode: 'bossRush', difficulty: 'hard' });
  matchConfig.index = index;
}

function startDaily() {
  const dayId = new Date().toISOString().slice(0, 10);
  const pool = [...regularEnemies(), ...bosses()];
  const seed = [...dayId].reduce((a, c) => a + c.charCodeAt(0), 0);
  const def = pool[seed % pool.length];
  const player = makePlayer();
  const enemy = makeEnemy(def.id, 260, { difficulty: 'hard', hpScale: 1.1 });
  startMatch({ player, enemy, arenaId: 'act6', mode: 'daily', difficulty: 'hard' });
}

function startTraining() {
  const player = makePlayer();
  const enemy = makeEnemy('shadow_scout', 260, { hpScale: 2 });
  startMatch({
    player, enemy, arenaId: 'training', mode: 'training',
    difficulty: 'easy', endless: true,
  });
  // dummy brain: minimal aggression
  if (match.brains[0]) match.brains[0].enabled = false;
}

function startLocal2P() {
  const p1 = makePlayer(-260);
  const p2 = makePlayer(260);
  p2.isPlayer = true;
  p2.team = 1;
  p2.name = 'P2';
  p2.color = '#4fd8ff';
  p2.facing = -1;
  const w2 = weaponItems().find((i) => i.id === 'w_katana_2') || weaponItems()[0];
  p2.weaponItem = w2;
  p2.weaponStats = resolveWeapon(w2);
  p2.moveSet = p2.weaponStats && p2.weaponStats.cls ? (p2.moveSet) : p2.moveSet;
  startMatch({
    player: p1, enemy: p2, arenaId: 'act5', mode: 'local2p', difficulty: 'normal',
    aiProfile: null,
  });
  // make enemy not AI-driven
  match.brains = [];
}

/* ---------------- menu routing ---------------- */
const modePlayed = new Set();
function handleMenu(action) {
  switch (action) {
    case 'campaign':
      pushBack('menu');
      showScreen('map');
      break;
    case 'duel': {
      pushBack('menu');
      // simple bet picker via prompt-like panel
      askBet();
      break;
    }
    case 'tournament':
      pushBack('menu');
      modePlayed.add('tournament');
      startTournamentRound(0);
      break;
    case 'survival':
      pushBack('menu');
      modePlayed.add('survival');
      startSurvivalWave(1, false);
      break;
    case 'bossRush':
      pushBack('menu');
      modePlayed.add('bossRush');
      startBossRush(0);
      break;
    case 'training':
      pushBack('menu');
      modePlayed.add('training');
      startTraining();
      break;
    case 'local2p':
      pushBack('menu');
      modePlayed.add('local2p');
      startLocal2P();
      break;
    case 'daily': {
      pushBack('menu');
      modePlayed.add('daily');
      claimDaily();
      startDaily();
      break;
    }
    case 'shop': pushBack('menu'); showScreen('shop'); break;
    case 'equipment': pushBack('menu'); showScreen('equipment'); break;
    case 'forge': pushBack('menu'); showScreen('forge'); break;
    case 'achievements': pushBack('menu'); showScreen('achievements'); break;
    case 'stats': pushBack('menu'); showScreen('stats'); break;
    case 'settings': pushBack('menu'); showScreen('settings'); break;
    case 'credits': pushBack('menu'); showScreen('credits'); break;
    case 'lab': showScreen('lab'); break;
    default: break;
  }
  if (modePlayed.size >= 6) grantAchievement('allModes');
}

function askBet() {
  // reuse results-style panel: create quick overlay
  const panel = document.createElement('div');
  panel.className = 'screen active';
  panel.innerHTML = `
    <div class="panel" style="text-align:center">
      <h2>${t('mode.duelBet')}</h2>
      <div class="hint">🪙 ${save.player.gold}</div>
      <div class="btn-row" style="margin-top:12px">
        <button class="btn" data-bet="50">50</button>
        <button class="btn" data-bet="100">100</button>
        <button class="btn" data-bet="200">200</button>
        <button class="btn small" data-bet="0">${t('menu.back')}</button>
      </div>
    </div>`;
  uiRoot.appendChild(panel);
  panel.querySelectorAll('[data-bet]').forEach((b) => b.addEventListener('click', () => {
    const bet = +b.dataset.bet;
    panel.remove();
    if (bet === 0) { sfx('uiBack'); return; }
    if (save.player.gold < bet) { sfx('uiBack'); alert(t('mode.noBets')); return; }
    save.player.gold -= bet;
    writeSave();
    sfx('ui');
    startDuel(bet);
  }));
}

function claimDaily() {
  const today = new Date().toISOString().slice(0, 10);
  if (save.daily.last !== today) {
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    save.daily.streak = save.daily.last === yesterday ? save.daily.streak + 1 : 1;
    save.daily.last = today;
    const gold = 50 * save.daily.streak;
    save.player.gold += gold;
    save.stats.goldEarned += gold;
    if (save.daily.streak >= 7) grantAchievement('daily7');
    grantAchievement('daily');
    writeSave();
    sfx('achievement');
  }
}

/* ---------------- pause ---------------- */
let pauseReturn = 'fight';
function handlePause(a) {
  if (a === 'toggle' || a === 'resume') {
    if (screens.sys.current === 'pause') {
      showScreen(pauseReturn);
      if (match) match.paused = false;
      touchControls.hidden = pauseReturn !== 'fight';
      return;
    }
    if (match && match.state !== 'matchEnd') {
      match.paused = true;
      pauseReturn = 'fight';
      showScreen('pause');
      touchControls.hidden = true;
      const dummyBtn = document.getElementById('pause-dummy');
      if (dummyBtn) {
        dummyBtn.hidden = match.mode !== 'training';
        if (!dummyBtn.hidden) {
          dummyBtn.textContent =
            t('training.dummy', t('training.d.' + (match.dummyMode || 'ai')));
        }
      }
      return;
    }
    return;
  }
  if (a === 'restart') {
    showScreen(pauseReturn);
    touchControls.hidden = pauseReturn !== 'fight';
    if (match) {
      match.paused = false;
      const [p, e] = match.fighters;
      p.reset(-260); e.reset(260);
      match.wins = [0, 0];
      match.round = 1;
      match.state = 'intro';
      match.stateT = 0;
      match.timer = 60;
      hud.announce(t('fight.roundN').replace('{n}', '1'), 1.1);
    }
    return;
  }
  if (a === 'dummy' && match && match.mode === 'training') {
    const order = ['ai', 'stand', 'block', 'crouch', 'attack'];
    const idx = order.indexOf(match.dummyMode || 'ai');
    match.dummyMode = order[(idx + 1) % order.length];
    const btn = document.getElementById('pause-dummy');
    if (btn) btn.textContent = t('training.dummy', t('training.d.' + match.dummyMode));
    sfx('move');
    return;
  }
  if (a === 'settings') {
    pushBack('pause');
    showScreen('settings');
    return;
  }
  if (a === 'quit') {
    match = null;
    matchConfig = null;
    fightScreenActive = false;
    hud.hide();
    stopMusic();
    showScreen('menu');
  }
}

/* ---------------- main loop ---------------- */
const loop = createLoop({
  update(dt) {
    if (screens.sys.current === 'lab') {
      lab.update(dt);
      input.endFrame();
      return;
    }
    if (screens.sys.current === 'fight' && match && !match.paused) {
      const inTwoP = match.mode === 'local2p';
      input.setArrowsDisabled(inTwoP); // local 2P: arrows belong to P2
      const intents = [readIntent(dt), inTwoP ? readIntentP2() : null];
      match.update(dt, intents);
      const [a, b] = match.fighters;
      hud.update(dt, a, b, match.timer, match.wins);
      // camera follows midpoint
      const midX = (a.x + b.x) / 2;
      const midY = (a.x + b.y) / 2 - 70;
      const dist = Math.abs(a.x - b.x);
      match.camera.follow(midX, midY, dist, dt);
    }
    dialogue.update(dt);
    input.endFrame(); // clear edge-triggers AFTER game logic consumed them
  },
  render(dt) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, viewW, viewH);
    if (screens.sys.current === 'lab') {
      lab.render(ctx, viewW, viewH, dt);
    } else if (match && (screens.sys.current === 'fight' || screens.sys.current === 'pause' ||
      screens.sys.current === 'versus' || screens.sys.current === 'results')) {
      match.render(ctx, viewW, viewH, dt, loop.alpha);
    } else {
      // menu backdrop: cinematic scene + drifting embers
      drawMenuBackdrop(ctx, viewW, viewH, dt, performance.now() / 1000);
    }
    if (save.settings.showFps) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#7af0c0';
      ctx.font = '13px monospace';
      ctx.fillText(loop.fps.toFixed(0) + ' fps', 10, viewH - 12);
    }
  },
});

const menuBg = new Background('prologue');
function drawMenuBackdrop(c, w, h, dt, time) {
  menuBg.draw(c, time * 10, -40, w, h, dt);
  menuBg.drawVignette(c, w, h);
  // drifting embers over the scene
  c.fillStyle = 'rgba(255,150,70,0.6)';
  for (let i = 0; i < 34; i++) {
    const t0 = (time * (26 + (i * 9) % 30) + i * 131) % (h + 80);
    const x = ((i * 167 + Math.sin(time * 0.7 + i) * 40) % (w + 60)) - 30;
    const y = h + 40 - t0;
    const s = 1.4 + (i % 3);
    c.globalAlpha = 0.2 + 0.5 * Math.abs(Math.sin(time * 1.6 + i));
    c.fillRect(x, y, s, s);
  }
  c.globalAlpha = 1;
}

/* ---------------- visibility / lifecycle ---------------- */
document.addEventListener('visibilitychange', () => {
  if (document.hidden && match && !match.paused && screens.sys.current === 'fight') {
    handlePause('toggle');
  }
});

// Esc on the pause screen resumes (Esc during the fight goes through input)
window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && screens.sys.current === 'pause') {
    e.preventDefault();
    handlePause('toggle');
  }
});

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

/* ---------------- start ---------------- */
showScreen('splash');
const splashHint = screens.sys.get('splash').querySelector('#splash-hint');
splashHint.textContent = t('splash.tap');
let booted = false;
function boot() {
  if (booted) return;
  booted = true;
  sfx('ui');
  showScreen('menu');
  playMusic('menu');
}
window.addEventListener('pointerdown', boot, { once: false });
window.addEventListener('keydown', boot, { once: false });

// auto-boot after splash delay if no interaction (desktop convenience)
setTimeout(boot, 2500);

loop.start();

// expose for debugging
window.__SF = {
  get match() { return match; },
  get loop() { return loop; },
  save, showScreen, startMatch,
};

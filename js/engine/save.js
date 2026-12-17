/* localStorage save with versioned schema + migration guard. */

const KEY = 'shadow-flame-save-v1';

export const defaultSave = () => ({
  version: 1,
  lang: 'en',
  settings: {
    music: 0.7,
    sfx: 0.9,
    quality: 'high',       // low | medium | high
    vibration: true,
    showFps: false,
    buttons: { size: 64, opacity: 0.72, side: 'auto' },
  },
  player: {
    name: 'Kawa',
    level: 1,
    xp: 0,
    gold: 250,
    gems: 5,
    statPoints: 0,
    stats: { health: 0, damage: 0, speed: 0, energy: 0 },
    equipment: {
      weapon: 'w_fists_1',
      helmet: null,
      armor: null,
      ranged: 'r_knife_1',
      magic: 'sp_shockwave',
    },
    owned: ['w_fists_1', 'r_knife_1', 'sp_shockwave'],
    upgrades: {},          // itemId -> +n
    enchantments: {},      // itemId -> [ids]
  },
  campaign: {
    unlockedAct: 0,
    unlockedNode: 0,
    completed: {},         // nodeId -> true
    nightmare: false,
    endingSeen: false,
  },
  achievements: {},        // id -> true
  stats: {
    fights: 0, wins: 0, losses: 0, ko: 0, perfect: 0,
    maxCombo: 0, damageDealt: 0, goldEarned: 0,
    bossesDefeated: 0, roundsWon: 0, parries: 0,
    spellsCast: 0, rageUsed: 0, survived: 0,
  },
  daily: { last: 0, streak: 0 },
  lastDailyId: '',
});

let cache = null;

export function loadSave() {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) { cache = defaultSave(); return cache; }
    const data = JSON.parse(raw);
    const def = defaultSave();
    // shallow-merge to tolerate schema growth
    cache = { ...def, ...data };
    cache.settings = { ...def.settings, ...(data.settings || {}) };
    cache.player = { ...def.player, ...(data.player || {}) };
    cache.player.stats = { ...def.player.stats, ...(data.player?.stats || {}) };
    cache.player.equipment = { ...def.player.equipment, ...(data.player?.equipment || {}) };
    cache.campaign = { ...def.campaign, ...(data.campaign || {}) };
    cache.stats = { ...def.stats, ...(data.stats || {}) };
    cache.daily = { ...def.daily, ...(data.daily || {}) };
    return cache;
  } catch {
    cache = defaultSave();
    return cache;
  }
}

export function writeSave() {
  if (!cache) return;
  try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch { /* quota */ }
}

export function resetSave() {
  cache = defaultSave();
  writeSave();
  return cache;
}

export function saveNow() { writeSave(); }

// autosave every few seconds while playing
let timer = null;
export function startAutosave(intervalMs = 4000) {
  if (timer) return;
  timer = setInterval(writeSave, intervalMs);
}
export function stopAutosave() {
  clearInterval(timer);
  timer = null;
}

/* Forge (Kawa's anvil): upgrade +1..+10 with gold & materials, enchantments. */
import { t } from '../engine/i18n.js';
import { loadSave, writeSave } from '../engine/save.js';
import { sfx } from '../engine/audio.js';
import { weaponItems, enchantmentList } from '../combat/weapons.js';
import { armorItems } from '../data/armor.js';

function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
}

/* upgrade chance by level */
export function upgradeChance(level) {
  const table = [1, 0.95, 0.9, 0.8, 0.7, 0.6, 0.5, 0.42, 0.35, 0.28];
  return table[Math.min(level, table.length - 1)];
}
export function upgradeCost(item, level) {
  const base = item.price || 100;
  return Math.round(base * 0.35 * (level + 1) + 40 * level);
}

export function buildForge(root, handlers) {
  const screen = el('div');
  screen.innerHTML = `
    <div class="panel" style="width:min(94vw,820px)">
      <h2>${t('forge.title')} 🔥</h2>
      <div class="row" style="border:none">
        <span>🪙 <b id="fg-gold">0</b></span>
        <span>🧱 ${t('forge.materials')}: <b id="fg-mat">0</b></span>
      </div>
      <div class="item-grid" id="fg-list" style="max-height:38vh;overflow-y:auto"></div>
      <div id="fg-detail" class="panel" style="margin-top:10px;background:rgba(8,8,16,.7);text-align:center">
        <div class="forge-plus" id="fg-plus">+0</div>
        <div id="fg-item-name" style="font-weight:800;color:#fff"></div>
        <div class="meter" style="margin:10px auto;width:70%"><i id="fg-chance"></i></div>
        <div class="hint" id="fg-cost"></div>
        <div class="btn-row" style="margin-top:8px;justify-content:center">
          <button class="btn primary" id="fg-up">${t('forge.upgrade')}</button>
          <button class="btn" id="fg-ench">${t('forge.enchant')}</button>
        </div>
        <div class="hint" id="fg-msg"></div>
      </div>
      <div class="btn-row" style="margin-top:12px"><button class="btn primary small" id="fg-back">${t('menu.back')}</button></div>
    </div>
  `;
  root.appendChild(screen);
  const listEl = screen.querySelector('#fg-list');
  const msgEl = screen.querySelector('#fg-msg');
  let selected = null;
  let mat = 0;

  function ownedUpgradable() {
    const save = loadSave();
    return [...weaponItems(), ...armorItems()].filter((i) =>
      save.player.owned.includes(i.id) && i.price > 0);
  }

  function render() {
    const save = loadSave();
    mat = save.player.gems; // ember shards = gems
    screen.querySelector('#fg-gold').textContent = save.player.gold;
    screen.querySelector('#fg-mat').textContent = mat;
    listEl.innerHTML = '';
    const items = ownedUpgradable();
    if (!items.length) {
      listEl.appendChild(el('div', 'hint', t('forge.noItem')));
    }
    for (const item of items) {
      const lv = save.player.upgrades[item.id] || 0;
      const card = el('div', 'item-card rarity-' + item.tier + (selected === item.id ? ' selected' : ''),
        `<div class="iname">${item.name}</div><div class="iprice">+${lv}</div>`);
      card.addEventListener('click', () => { sfx('ui'); selected = item.id; render(); });
      listEl.appendChild(card);
    }
    const item = items.find((i) => i.id === selected);
    const plusEl = screen.querySelector('#fg-plus');
    const nameEl = screen.querySelector('#fg-item-name');
    const chanceEl = screen.querySelector('#fg-chance');
    const costEl = screen.querySelector('#fg-cost');
    const upBtn = screen.querySelector('#fg-up');
    const enchBtn = screen.querySelector('#fg-ench');
    if (!item) {
      plusEl.textContent = '+0';
      nameEl.textContent = t('forge.noItem');
      chanceEl.style.width = '0%';
      costEl.textContent = '';
      upBtn.disabled = true;
      enchBtn.disabled = true;
      return;
    }
    const lv = save.player.upgrades[item.id] || 0;
    const maxed = lv >= 10;
    const chance = maxed ? 0 : upgradeChance(lv);
    const cost = upgradeCost(item, lv);
    const enchCost = 1; // gems
    plusEl.textContent = '+' + lv;
    nameEl.textContent = item.name;
    chanceEl.style.width = (chance * 100) + '%';
    costEl.textContent = maxed ? t('forge.max') :
      `${t('forge.cost')}: 🪙${cost} · ${t('forge.chance')}: ${Math.round(chance * 100)}%`;
    upBtn.disabled = maxed;
    const enchCount = (save.player.enchantments[item.id] || []).length;
    enchBtn.disabled = enchCount >= enchantmentList().length;
    enchBtn.textContent = `${t('forge.enchant')} (💎${enchCost})`;
  }

  screen.querySelector('#fg-up').addEventListener('click', () => {
    const save = loadSave();
    const items = ownedUpgradable();
    const item = items.find((i) => i.id === selected);
    if (!item) return;
    const lv = save.player.upgrades[item.id] || 0;
    const cost = upgradeCost(item, lv);
    if (save.player.gold < cost) { sfx('uiBack'); msgEl.textContent = t('shop.notEnough'); return; }
    save.player.gold -= cost;
    sfx('forge');
    if (Math.random() < upgradeChance(lv)) {
      save.player.upgrades[item.id] = lv + 1;
      msgEl.textContent = t('forge.success');
      if (lv + 1 >= 10 && handlers.onAchievement) handlers.onAchievement('forge10');
    } else {
      msgEl.textContent = '💥';
    }
    writeSave();
    render();
  });

  screen.querySelector('#fg-ench').addEventListener('click', () => {
    const save = loadSave();
    const items = ownedUpgradable();
    const item = items.find((i) => i.id === selected);
    if (!item) return;
    const have = save.player.enchantments[item.id] || [];
    const options = enchantmentList().filter((e) => !have.includes(e.id));
    if (!options.length) return;
    if (save.player.gems < 1) { sfx('uiBack'); msgEl.textContent = t('shop.notEnough'); return; }
    save.player.gems -= 1;
    const pick = options[Math.floor(Math.random() * options.length)];
    save.player.enchantments[item.id] = [...have, pick.id];
    writeSave();
    sfx('achievement');
    msgEl.textContent = `${t('forge.enchanted')} — ${pick.name}: ${pick.desc}`;
    if (handlers.onAchievement) handlers.onAchievement('gems10');
    render();
  });

  screen.querySelector('#fg-back').addEventListener('click', () => { sfx('uiBack'); handlers.onBack(); });

  return { el: screen, render, id: 'forge' };
}

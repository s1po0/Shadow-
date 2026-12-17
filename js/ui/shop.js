/* Shop + Equipment screens with stat comparison. */
import { t } from '../engine/i18n.js';
import { loadSave, writeSave } from '../engine/save.js';
import { sfx } from '../engine/audio.js';
import { weaponItems, WEAPON_CLASSES, TIERS } from '../combat/weapons.js';
import { armorItems, rangedItems, magicItems } from '../data/armor.js';

function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
}

function rarityName(id) { return t('rarity.' + id); }

export function buildShop(root, handlers) {
  const screen = el('div');
  screen.innerHTML = `
    <div class="panel" style="width:min(94vw,860px)">
      <h2 id="shop-title">${t('shop.title')}</h2>
      <div class="btn-row" id="shop-tabs"></div>
      <div class="row" style="border:none"><span>🪙 <b id="shop-gold">0</b></span><span>💎 <b id="shop-gems">0</b></span></div>
      <div class="item-grid" id="shop-grid"></div>
      <div class="btn-row" style="margin-top:12px"><button class="btn primary small" id="shop-back">${t('menu.back')}</button></div>
    </div>
  `;
  root.appendChild(screen);
  const grid = screen.querySelector('#shop-grid');
  const goldEl = screen.querySelector('#shop-gold');
  const gemsEl = screen.querySelector('#shop-gems');
  const tabs = screen.querySelector('#shop-tabs');
  let tab = 'weapons';

  const TABS = [
    ['weapons', 'shop.weapons'], ['armor', 'shop.armor'], ['helmets', 'shop.helmets'],
    ['ranged', 'shop.ranged'], ['magic', 'shop.magic'],
  ];
  for (const [id, key] of TABS) {
    const b = el('button', 'btn small', t(key));
    b.addEventListener('click', () => { sfx('ui'); tab = id; render(); });
    tabs.appendChild(b);
  }
  screen.querySelector('#shop-back').addEventListener('click', () => {
    sfx('uiBack');
    handlers.onBack();
  });

  function allItems() {
    const w = weaponItems().filter((i) => i.price > 0 || i.cls === 'fists');
    const a = armorItems();
    const r = rangedItems().filter((i) => i.id !== 'r_knife_1');
    const m = magicItems().filter((i) => i.id !== 'sp_shockwave');
    return { weapons: w.filter((i) => i.cls !== 'fists' || i.price > 0), armor: a.filter((i) => i.slot === 'armor'),
      helmets: a.filter((i) => i.slot === 'helmet'), ranged: r, magic: m };
  }

  function render() {
    const save = loadSave();
    goldEl.textContent = save.player.gold;
    gemsEl.textContent = save.player.gems;
    grid.innerHTML = '';
    const items = allItems()[tab] || [];
    if (!items.length) {
      grid.appendChild(el('div', 'hint', t('shop.empty')));
      return;
    }
    for (const item of items) {
      const owned = save.player.owned.includes(item.id);
      const card = el('div', 'item-card rarity-' + item.tier);
      const statsLine = item.damage !== undefined
        ? `${t('stats.damage')}: ${item.damage}${item.speed !== undefined ? ' · ×' + item.speed : ''}`
        : (item.desc || '');
      card.innerHTML = `
        <div class="iname">${item.name}</div>
        <div class="istats">${rarityName(item.tier)}<br>${statsLine}</div>
        <div class="iprice">${owned ? '✔ ' + t('shop.owned') : '🪙 ' + item.price}</div>
      `;
      if (!owned) {
        card.addEventListener('click', () => {
          const sv = loadSave();
          if (sv.player.gold < item.price) { sfx('uiBack'); alert(t('shop.notEnough')); return; }
          sv.player.gold -= item.price;
          sv.player.owned.push(item.id);
          writeSave();
          sfx('buy');
          if (handlers.onGoldChange) handlers.onGoldChange();
          render();
        });
      } else {
        card.addEventListener('click', () => { sfx('ui'); });
      }
      grid.appendChild(card);
    }
  }

  return { el: screen, render, id: 'shop' };
}

export function buildEquipment(root, handlers) {
  const screen = el('div');
  screen.innerHTML = `
    <div class="panel" style="width:min(94vw,860px)">
      <h2>${t('equip.title')}</h2>
      <div class="row"><span>${t('equip.name')}</span><input id="eq-name" maxlength="14"
        style="background:#141426;color:#fff;border:1px solid rgba(255,255,255,.14);border-radius:8px;padding:7px 10px;font-family:inherit"></div>
      <div class="btn-row" id="eq-slots"></div>
      <div class="stat-compare" id="eq-stats"></div>
      <div class="item-grid" id="eq-grid"></div>
      <div class="btn-row" style="margin-top:12px">
        <button class="btn primary small" id="eq-back">${t('menu.back')}</button>
      </div>
    </div>
  `;
  root.appendChild(screen);
  const slotsEl = screen.querySelector('#eq-slots');
  const grid = screen.querySelector('#eq-grid');
  const statsEl = screen.querySelector('#eq-stats');
  const nameInput = screen.querySelector('#eq-name');
  let slot = 'weapon';

  const SLOTS = [['weapon', 'equip.weapon'], ['helmet', 'equip.helmet'], ['armor', 'equip.armor'],
    ['ranged', 'equip.ranged'], ['magic', 'equip.magic']];
  for (const [id, key] of SLOTS) {
    const b = el('button', 'btn small', t(key));
    b.addEventListener('click', () => { sfx('ui'); slot = id; render(); });
    slotsEl.appendChild(b);
  }
  nameInput.addEventListener('change', () => {
    const v = nameInput.value.trim();
    if (v) { loadSave().player.name = v; writeSave(); }
  });
  screen.querySelector('#eq-back').addEventListener('click', () => { sfx('uiBack'); handlers.onBack(); });

  function itemsForSlot(s) {
    const all = [...weaponItems(), ...armorItems(), ...rangedItems(), ...magicItems()];
    return all.filter((i) => i.slot === s);
  }

  function statsOf(item) {
    if (!item) return null;
    if (item.slot === 'weapon') {
      return `${t('stats.damage')} ${item.damage} · ×${item.speed} · ${item.reach}reach`;
    }
    if (item.armor !== undefined) return `armor +${item.armor} · hp +${item.hp}`;
    if (item.damage !== undefined) return `${t('stats.damage')} ${item.damage}`;
    return item.desc || '';
  }

  function render() {
    const save = loadSave();
    nameInput.value = save.player.name;
    const equippedId = save.player.equipment[slot];
    grid.innerHTML = '';
    const items = itemsForSlot(slot);
    const eqItem = items.find((i) => i.id === equippedId);
    statsEl.innerHTML = `<span>${t('equip.weapon')}: ${eqItem ? eqItem.name : t('equip.noItem')}</span>`;
    for (const item of items) {
      const owned = save.player.owned.includes(item.id);
      if (!owned && item.price > 0 && !['sp_shockwave', 'r_knife_1'].includes(item.id)) continue;
      const isEq = item.id === equippedId;
      const card = el('div', 'item-card rarity-' + item.tier + (isEq ? ' equipped selected' : ''));
      card.innerHTML = `
        <div class="iname">${item.name}</div>
        <div class="istats">${rarityName(item.tier)}<br>${statsOf(item)}</div>
        <div class="iprice">${isEq ? t('shop.equipped') : owned ? t('shop.equip') : '🪙 ' + item.price}</div>
      `;
      card.addEventListener('click', () => {
        const sv = loadSave();
        if (!sv.player.owned.includes(item.id)) {
          if (sv.player.gold < item.price) { sfx('uiBack'); alert(t('shop.notEnough')); return; }
          sv.player.gold -= item.price;
          sv.player.owned.push(item.id);
          sfx('buy');
        } else {
          sfx('select');
        }
        sv.player.equipment[slot] = item.id;
        writeSave();
        if (handlers.onEquip) handlers.onEquip(slot, item.id);
        render();
      });
      grid.appendChild(card);
    }
    // stat points spending
    const sp = save.player.statPoints;
    if (sp > 0) {
      const box = el('div', 'item-card', `<div class="iname">${t('equip.points')}: ${sp}</div>`);
      const row = el('div', 'btn-row');
      const mk = (key, stat) => {
        const b = el('button', 'btn small', t(key));
        b.addEventListener('click', () => {
          const sv = loadSave();
          if (sv.player.statPoints <= 0) return;
          sv.player.statPoints--;
          sv.player.stats[stat] = (sv.player.stats[stat] || 0) + 1;
          writeSave();
          sfx('buy');
          if (handlers.onStatChange) handlers.onStatChange();
          render();
        });
        return b;
      };
      row.appendChild(mk('equip.addHealth', 'health'));
      row.appendChild(mk('equip.addDamage', 'damage'));
      row.appendChild(mk('equip.addSpeed', 'speed'));
      row.appendChild(mk('equip.addEnergy', 'energy'));
      box.appendChild(row);
      grid.appendChild(box);
    }
  }

  return { el: screen, render, id: 'equipment' };
}

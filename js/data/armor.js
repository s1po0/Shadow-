/* Armor & helmet items: 4 tiers each, stats + set bonuses, look layers. */

export function armorItems() {
  const out = [];
  const armors = [
    { id: 'a_cloth_1', name: 'Village Tunic', tier: 'common', armor: 2, hp: 0, price: 0 },
    { id: 'a_leather_1', name: 'Ash Leather', tier: 'common', armor: 4, hp: 6, price: 180 },
    { id: 'a_chain_1', name: 'Warden Chain', tier: 'rare', armor: 7, hp: 12, price: 520 },
    { id: 'a_plate_1', name: 'Citadel Plate', tier: 'epic', armor: 11, hp: 20, price: 1150 },
    { id: 'a_dragonscale_1', name: 'Serpent Scale', tier: 'legendary', armor: 15, hp: 32, price: 2400 },
  ];
  const helmets = [
    { id: 'h_wrap_1', name: 'Head Wrap', tier: 'common', armor: 1, hp: 0, price: 0 },
    { id: 'h_cap_1', name: 'Scout Hood', tier: 'common', armor: 2, hp: 4, price: 140 },
    { id: 'h_helm_1', name: 'Guard Helm', tier: 'rare', armor: 4, hp: 8, price: 460 },
    { id: 'h_crown_1', name: 'Iron Crown', tier: 'epic', armor: 6, hp: 14, price: 980 },
    { id: 'h_horns_1', name: 'Serpent Crown', tier: 'legendary', armor: 9, hp: 22, price: 2100 },
  ];
  for (const a of armors) out.push({ ...a, slot: 'armor', desc: `+${a.armor} armor, +${a.hp} health` });
  for (const h of helmets) out.push({ ...h, slot: 'helmet', desc: `+${h.armor} armor, +${h.hp} health` });
  return out;
}

export function rangedItems() {
  return [
    { id: 'r_knife_1', name: 'Throwing Knives', tier: 'common', damage: 8, price: 0, ammo: 5, desc: 'Basic knives, slow reload' },
    { id: 'r_knife_2', name: 'Ash Shuriken', tier: 'rare', damage: 11, price: 340, ammo: 6, desc: 'Faster reload, serrated' },
    { id: 'r_knife_3', name: 'Storm Stars', tier: 'epic', damage: 15, price: 860, ammo: 7, desc: 'Icy edge, +stun' },
    { id: 'r_knife_4', name: 'Soul Fangs', tier: 'legendary', damage: 20, price: 1900, ammo: 8, desc: 'Homes in on shadow' },
  ].map((r) => ({ ...r, slot: 'ranged', cls: 'ranged' }));
}

export function magicItems() {
  return [
    { id: 'sp_shockwave', name: 'Shockwave', tier: 'common', price: 120, desc: 'Ground ring knockback' },
    { id: 'sp_flame', name: 'Flame Wave', tier: 'rare', price: 420, desc: 'Rolling fire projectile' },
    { id: 'sp_lightning', name: 'Lightning', tier: 'rare', price: 480, desc: 'Strike where foe stands' },
    { id: 'sp_clone', name: 'Shadow Clone', tier: 'epic', price: 940, desc: 'Clone attacks from behind' },
    { id: 'sp_rage', name: 'RAGE', tier: 'legendary', price: 1500, desc: 'Full bar: 10s fury' },
  ].map((s) => ({ ...s, slot: 'magic', cls: 'magic' }));
}

export const SET_BONUSES = [
  { id: 'set_ash', name: 'Ash Set', pieces: ['a_leather_1', 'h_cap_1'], bonus: '+8% speed' },
  { id: 'set_chain', name: 'Warden Set', pieces: ['a_chain_1', 'h_helm_1'], bonus: '+10% health' },
  { id: 'set_serpent', name: 'Serpent Set', pieces: ['a_dragonscale_1', 'h_horns_1'], bonus: '+12% shadow gain' },
];

/* aggregate equipment stats for the player */
const ALL_EQUIP_CACHE = [...armorItems(), ...rangedItems(), ...magicItems()];

export function equipmentStats(equipment, upgrades = {}, ownedLevel = 1) {
  const list = [equipment.helmet, equipment.armor].filter(Boolean);
  let armor = 0, hp = 0, speedMul = 1, energyMul = 1;
  for (const id of list) {
    const item = ALL_EQUIP_CACHE.find((i) => i.id === id);
    if (item) {
      const up = 1 + (upgrades[id] || 0) * 0.06;
      armor += item.armor * up;
      hp += item.hp * up;
    }
  }
  // set bonus
  const have = new Set(list);
  for (const set of SET_BONUSES) {
    if (set.pieces.every((p) => have.has(p))) {
      if (set.id === 'set_ash') speedMul += 0.08;
      if (set.id === 'set_chain') hp += 18;
      if (set.id === 'set_serpent') energyMul += 0.12;
    }
  }
  return { armor, hp, speedMul, energyMul };
}

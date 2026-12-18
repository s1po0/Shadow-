# Armor & helmet items: tiers each, stats + set bonuses, look layers.
# Also ranged + magic item catalogs and equipment stat aggregation.
# Port of js/data/armor.js.
class_name GameArmor
extends RefCounted

const ARMORS := [
	{"id": "a_cloth_1", "name": "Village Tunic", "tier": "common", "armor": 2, "hp": 0, "price": 0},
	{"id": "a_leather_1", "name": "Ash Leather", "tier": "common", "armor": 4, "hp": 6, "price": 180},
	{"id": "a_chain_1", "name": "Warden Chain", "tier": "rare", "armor": 7, "hp": 12, "price": 520},
	{"id": "a_plate_1", "name": "Citadel Plate", "tier": "epic", "armor": 11, "hp": 20, "price": 1150},
	{"id": "a_dragonscale_1", "name": "Serpent Scale", "tier": "legendary", "armor": 15, "hp": 32, "price": 2400},
]

const HELMETS := [
	{"id": "h_wrap_1", "name": "Head Wrap", "tier": "common", "armor": 1, "hp": 0, "price": 0},
	{"id": "h_cap_1", "name": "Scout Hood", "tier": "common", "armor": 2, "hp": 4, "price": 140},
	{"id": "h_helm_1", "name": "Guard Helm", "tier": "rare", "armor": 4, "hp": 8, "price": 460},
	{"id": "h_crown_1", "name": "Iron Crown", "tier": "epic", "armor": 6, "hp": 14, "price": 980},
	{"id": "h_horns_1", "name": "Serpent Crown", "tier": "legendary", "armor": 9, "hp": 22, "price": 2100},
]

const RANGED := [
	{"id": "r_knife_1", "name": "Throwing Knives", "tier": "common", "damage": 8, "price": 0, "ammo": 5,
		"desc": "Basic knives, slow reload"},
	{"id": "r_knife_2", "name": "Ash Shuriken", "tier": "rare", "damage": 11, "price": 340, "ammo": 6,
		"desc": "Faster reload, serrated"},
	{"id": "r_knife_3", "name": "Storm Stars", "tier": "epic", "damage": 15, "price": 860, "ammo": 7,
		"desc": "Icy edge, +stun"},
	{"id": "r_knife_4", "name": "Soul Fangs", "tier": "legendary", "damage": 20, "price": 1900, "ammo": 8,
		"desc": "Homes in on shadow"},
]

const SPELL_ITEMS := [
	{"id": "sp_shockwave", "name": "Shockwave", "tier": "common", "price": 120, "desc": "Ground ring knockback"},
	{"id": "sp_flame", "name": "Flame Wave", "tier": "rare", "price": 420, "desc": "Rolling fire projectile"},
	{"id": "sp_lightning", "name": "Lightning", "tier": "rare", "price": 480, "desc": "Strike where foe stands"},
	{"id": "sp_clone", "name": "Shadow Clone", "tier": "epic", "price": 940, "desc": "Clone attacks from behind"},
	{"id": "sp_rage", "name": "RAGE", "tier": "legendary", "price": 1500, "desc": "Full bar: 10s fury"},
]

const SET_BONUSES := [
	{"id": "set_ash", "name": "Ash Set", "pieces": ["a_leather_1", "h_cap_1"], "bonus": "+8% speed"},
	{"id": "set_chain", "name": "Warden Set", "pieces": ["a_chain_1", "h_helm_1"], "bonus": "+10% health"},
	{"id": "set_serpent", "name": "Serpent Set", "pieces": ["a_dragonscale_1", "h_horns_1"], "bonus": "+12% shadow gain"},
]

static func armor_items() -> Array:
	var out: Array = []
	for a in ARMORS:
		var it: Dictionary = a.duplicate()
		it["slot"] = "armor"
		it["desc"] = "+%d armor, +%d health" % [int(it["armor"]), int(it["hp"])]
		out.append(it)
	for h in HELMETS:
		var it: Dictionary = h.duplicate()
		it["slot"] = "helmet"
		it["desc"] = "+%d armor, +%d health" % [int(it["armor"]), int(it["hp"])]
		out.append(it)
	return out

static func ranged_items() -> Array:
	var out: Array = []
	for r in RANGED:
		var it: Dictionary = r.duplicate()
		it["slot"] = "ranged"
		it["cls"] = "ranged"
		out.append(it)
	return out

static func magic_items() -> Array:
	var out: Array = []
	for s in SPELL_ITEMS:
		var it: Dictionary = s.duplicate()
		it["slot"] = "magic"
		it["cls"] = "magic"
		out.append(it)
	return out

static func _all_equip() -> Array:
	return armor_items() + ranged_items() + magic_items()

# aggregate equipment stats for the player
static func equipment_stats(equipment: Dictionary, upgrades: Dictionary = {}) -> Dictionary:
	var armor := 0.0
	var hp := 0.0
	var speed_mul := 1.0
	var energy_mul := 1.0
	var list: Array = []
	for key in ["helmet", "armor"]:
		var id := str(equipment.get(key, ""))
		if id != "":
			list.append(id)
	var all := _all_equip()
	for id in list:
		for item in all:
			if str(item["id"]) == id:
				var up := 1.0 + float(upgrades.get(id, 0)) * 0.06
				armor += float(item["armor"]) * up
				hp += float(item["hp"]) * up
				break
	# set bonuses
	for set_def in SET_BONUSES:
		var pieces: Array = set_def["pieces"]
		var have_all := true
		for piece in pieces:
			if not list.has(piece):
				have_all = false
				break
		if have_all:
			match str(set_def["id"]):
				"set_ash":
					speed_mul += 0.08
				"set_chain":
					hp += 18.0
				"set_serpent":
					energy_mul += 0.12
				_:
					pass
	return {"armor": armor, "hp": hp, "speedMul": speed_mul, "energyMul": energy_mul}

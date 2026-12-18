# Weapon runtime: definitions for 8 classes × 4 tiers, blade trail ring buffer,
# stat resolution incl. upgrades and enchantments. Port of js/combat/weapons.js.
class_name WeaponRig
extends RefCounted

const WEAPON_CLASSES := {
	"fists": {"id": "fists", "twoHand": false, "weight": 0.3, "speedMul": 1.15, "reachMul": 0.7, "dmgMul": 0.85, "style": "", "sound": "swish"},
	"sword": {"id": "sword", "twoHand": false, "weight": 0.6, "speedMul": 1.0, "reachMul": 1.0, "dmgMul": 1.0, "style": "sword", "sound": "swishHeavy"},
	"katana": {"id": "katana", "twoHand": false, "weight": 0.5, "speedMul": 1.08, "reachMul": 1.02, "dmgMul": 1.05, "style": "katana", "sound": "swish"},
	"daggers": {"id": "daggers", "twoHand": false, "weight": 0.25, "speedMul": 1.3, "reachMul": 0.75, "dmgMul": 0.7, "style": "daggers", "sound": "swish"},
	"nunchaku": {"id": "nunchaku", "twoHand": true, "weight": 0.35, "speedMul": 1.1, "reachMul": 0.85, "dmgMul": 0.75, "style": "chain", "sound": "swish"},
	"axe": {"id": "axe", "twoHand": true, "weight": 1.0, "speedMul": 0.82, "reachMul": 0.95, "dmgMul": 1.4, "style": "axe", "sound": "swishHeavy"},
	"spear": {"id": "spear", "twoHand": true, "weight": 0.7, "speedMul": 0.95, "reachMul": 1.45, "dmgMul": 1.05, "style": "spear", "sound": "swishHeavy"},
	"twin": {"id": "twin", "twoHand": false, "weight": 0.3, "speedMul": 1.22, "reachMul": 0.8, "dmgMul": 0.72, "style": "twin", "sound": "swish"},
}

const TIERS := {
	"common": {"id": "common", "mul": 1.0, "color": "#9aa0b0", "bonus": ""},
	"rare": {"id": "rare", "mul": 1.3, "color": "#4fd8ff", "bonus": "bonusSpeed"},
	"epic": {"id": "epic", "mul": 1.65, "color": "#c46bff", "bonus": "bonusEnergy"},
	"legendary": {"id": "legendary", "mul": 2.1, "color": "#ffb347", "bonus": "bonusCrit"},
}

const NAMES := {
	"fists": ["Wraps", "Iron Knuckles", "Ember Fists", "Dragon Hands"],
	"sword": ["Rusty Blade", "Village Sword", "Dusk Sabre", "Sunrender"],
	"katana": ["Plain Katana", "Rain Katana", "Storm Katana", "Newroz Edge"],
	"daggers": ["Kitchen Knives", "Ash Daggers", "Twin Vipers", "Soulreavers"],
	"nunchaku": ["Wooden Chucks", "Chain Sticks", "Storm Chucks", "Serpent Coil"],
	"axe": ["Hatchet", "War Axe", "Crusher", "Mountain Splitter"],
	"spear": ["Hunting Spear", "Guard Spear", "Storm Pike", "Dragon Lance"],
	"twin": ["Iron Sai", "Ash Sai", "Twin Comets", "Twin Suns"],
}

static func weapon_items() -> Array:
	var items: Array = []
	for cls in WEAPON_CLASSES.keys():
		var tier_keys := ["common", "rare", "epic", "legendary"]
		for ti in tier_keys.size():
			var tier: String = tier_keys[ti]
			var id := "w_%s_%d" % [cls, ti + 1]
			var base_dmg := int(round((7.0 + ti * 5.0) * float(WEAPON_CLASSES[cls]["dmgMul"])))
			items.append({
				"id": id, "slot": "weapon", "cls": cls, "tier": tier,
				"name": NAMES[cls][ti], "damage": base_dmg,
				"speed": snappedf(float(WEAPON_CLASSES[cls]["speedMul"]) * (1.0 + ti * 0.04), 0.01),
				"reach": int(round(90.0 * float(WEAPON_CLASSES[cls]["reachMul"]) + ti * 6.0)),
				"price": [0, 260, 720, 1600][ti] + ti * 40,
				"desc": "",
			})
	return items

# resolve final attack stats for a fighter
static func resolve_weapon(item: Dictionary, upgrades: int = 0, enchantments: Array = []) -> Dictionary:
	var cls: Dictionary = WEAPON_CLASSES.get(item.get("cls", "fists"), WEAPON_CLASSES["fists"])
	var tier: Dictionary = TIERS.get(item.get("tier", "common"), TIERS["common"])
	var up_mul := 1.0 + upgrades * 0.08
	var dmg := int(round(float(item["damage"]) * float(tier["mul"]) * up_mul))
	var speed: float = float(item["speed"]) * (1.0 + upgrades * 0.01)
	var reach := int(round(float(item["reach"]) * (1.0 + upgrades * 0.02)))
	var ench := {"crit": 0.05, "speed": 0.0, "energy": 0.0, "damage": 0.0}
	for e in enchantments:
		if e == "ench_crit":
			ench["crit"] += 0.12
		elif e == "ench_speed":
			ench["speed"] += 0.1
		elif e == "ench_energy":
			ench["energy"] += 0.25
		elif e == "ench_damage":
			ench["damage"] += 0.1
	if tier["bonus"] == "bonusSpeed":
		speed *= 1.08
	if tier["bonus"] == "bonusEnergy":
		ench["energy"] += 0.2
	if tier["bonus"] == "bonusCrit":
		ench["crit"] += 0.1
	dmg = int(round(dmg * (1.0 + float(ench["damage"]))))
	speed *= 1.0 + float(ench["speed"])
	return {"cls": cls, "tier": tier, "dmg": dmg, "speed": speed, "reach": reach,
		"crit": float(ench["crit"]), "energyGain": float(ench["energy"]), "item": item}

static func enchantment_list() -> Array:
	return [
		{"id": "ench_crit", "name": "Keen Edge", "price": 180, "desc": "+12% critical chance"},
		{"id": "ench_speed", "name": "Wind Rune", "price": 160, "desc": "+10% attack speed"},
		{"id": "ench_energy", "name": "Soul Glyph", "price": 200, "desc": "+25% shadow gain"},
		{"id": "ench_damage", "name": "Ember Sigil", "price": 240, "desc": "+10% damage"},
	]

# ---------- blade trail (ring buffer of last N positions) ----------
class BladeTrail:
	extends RefCounted
	var len := 10
	var buf: Array[Dictionary] = []

	func _init(len_v: int = 10) -> void:
		len = len_v

	func push(base: Vector2, tip: Vector2) -> void:
		buf.append({"b": base, "t": tip, "a": 1.0})
		if buf.size() > len:
			buf.pop_front()

	func fade(dt: float) -> void:
		for p in buf:
			p["a"] = float(p["a"]) - dt * 3.4
		while buf.size() > 0 and float(buf[0]["a"]) <= 0.0:
			buf.pop_front()

	func draw(ci: CanvasItem, color: Color = Color(1.0, 0.667, 0.353)) -> void:
		if buf.size() < 3:
			return
		for i in range(1, buf.size()):
			var p0: Dictionary = buf[i - 1]
			var p1: Dictionary = buf[i]
			var alpha := maxf(0.0, float(p1["a"])) * (float(i) / buf.size()) * 0.75
			var poly := PackedVector2Array([p0["b"], p0["t"], p1["t"], p1["b"]])
			var c := Color(color.r, color.g, color.b, alpha)
			ci.draw_colored_polygon(poly, c)

# draw weapon shape attached to hand, in fighter local space (rotated by caller)
static func draw_weapon(ci: CanvasItem, cls: String, tier: String, length: float, _color: Color) -> void:
	var tier_col: Color = Color.html(str(TIERS.get(tier, TIERS["common"])["color"]))
	var ink := Color("0b0b12")
	match cls:
		"fists":
			pass
		"sword":
			ci.draw_line(Vector2.ZERO, Vector2(length, 0), ink, 9.0)
			ci.draw_line(Vector2(4, -3), Vector2(length - 4, -2), tier_col, 3.0)
			ci.draw_rect(Rect2(0, -9, 7, 18), ink, true)
		"katana":
			var pts := PackedVector2Array([Vector2.ZERO,
				Vector2(length * 0.5, -6), Vector2(length, -4)])
			ci.draw_polyline(pts, ink, 8.0)
			var g_pts := PackedVector2Array([Vector2(4, -4),
				Vector2(length * 0.5, -9), Vector2(length - 3, -6)])
			ci.draw_polyline(g_pts, tier_col, 2.5)
			ci.draw_rect(Rect2(-14, -4, 16, 8), ink, true)
		"daggers", "twin":
			ci.draw_line(Vector2.ZERO, Vector2(length * 0.7, -2), ink, 7.0)
			ci.draw_line(Vector2(3, -3), Vector2(length * 0.7 - 3, -4), tier_col, 2.5)
		"nunchaku":
			ci.draw_line(Vector2.ZERO, Vector2(length * 0.45, 6), ink, 7.0)
			ci.draw_line(Vector2(length * 0.45, 6), Vector2(length * 0.8, 18), Color("333344"), 3.0)
			ci.draw_line(Vector2(length * 0.8, 18), Vector2(length, 30), ink, 7.0)
			ci.draw_line(Vector2(length * 0.82, 17), Vector2(length - 2, 28), tier_col, 2.0)
		"axe":
			ci.draw_line(Vector2.ZERO, Vector2(length, 0), ink, 8.0)
			var head := PackedVector2Array([
				Vector2(length - 6, -6), Vector2(length + 16, -20),
				Vector2(length + 20, 0), Vector2(length + 16, 20), Vector2(length - 6, 6)])
			ci.draw_colored_polygon(head, ink)
			ci.draw_line(Vector2(length - 2, -7), Vector2(length + 14, -17), tier_col, 2.5)
		"spear":
			ci.draw_line(Vector2(-length * 0.4, 0), Vector2(length, 0), ink, 7.0)
			var tip := PackedVector2Array([
				Vector2(length - 4, -8), Vector2(length + 22, 0), Vector2(length - 4, 8)])
			ci.draw_colored_polygon(tip, ink)
			ci.draw_line(Vector2(length, -4), Vector2(length + 17, 0), tier_col, 2.5)
		_:
			pass

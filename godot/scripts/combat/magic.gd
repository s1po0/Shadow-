# Shadow magic: energy bar, 5 spells (shockwave, flame wave, lightning,
# shadow clone, RAGE). Projectiles use pooled objects.
# Port of js/combat/magic.js.
class_name ShadowMagic
extends RefCounted

const SPELLS := {
	"sp_shockwave": {
		"id": "sp_shockwave", "name": "Shockwave", "cost": 30, "damage": 14, "speed": 0,
		"radius": 170, "color": "#7af0c0", "sfx": "shockwave", "kind": "ring",
		"desc": "Slam the ground: a ring knocks foes back.",
	},
	"sp_flame": {
		"id": "sp_flame", "name": "Flame Wave", "cost": 35, "damage": 18, "speed": 460,
		"radius": 34, "color": "#ff8a3d", "sfx": "flame", "kind": "wave",
		"desc": "A rolling wave of sacred fire.",
	},
	"sp_lightning": {
		"id": "sp_lightning", "name": "Lightning Strike", "cost": 40, "damage": 22, "speed": 0,
		"radius": 60, "color": "#cfe9ff", "sfx": "lightning", "kind": "strike",
		"desc": "Bolt from above where the foe stands.",
	},
	"sp_clone": {
		"id": "sp_clone", "name": "Shadow Clone", "cost": 45, "damage": 10, "speed": 380,
		"radius": 26, "color": "#9a6bff", "sfx": "clone", "kind": "clone",
		"desc": "A shadow double strikes from behind.",
	},
	"sp_rage": {
		"id": "sp_rage", "name": "RAGE", "cost": 100, "damage": 0, "speed": 0,
		"radius": 0, "color": "#ff3d3d", "sfx": "rage", "kind": "rage",
		"desc": "10s of fury: +40% speed & damage, red aura.",
	},
}

# pooled projectile objects — no allocation in the loop
class ProjectilePool:
	extends RefCounted
	var items: Array[Dictionary] = []
	var cursor := 0

	func _init(size: int = 48) -> void:
		for i in size:
			items.append({"active": false, "kind": "", "x": 0.0, "y": 0.0, "vx": 0.0, "vy": 0.0,
				"r": 0.0, "dmg": 0.0, "owner": null, "life": 0.0, "color": "#fff",
				"team": 0, "hitSet": {}, "angle": 0.0})

	func spawn(props: Dictionary) -> Variant:
		for i in items.size():
			var idx := (cursor + i) % items.size()
			var p: Dictionary = items[idx]
			if not bool(p["active"]):
				p.merge(props)
				p["active"] = true
				p["hitSet"] = {}
				p["life"] = 2.5
				cursor = idx + 1
				return p
		return null

	func update(dt: float) -> void:
		for p in items:
			if not bool(p["active"]):
				continue
			p["life"] = float(p["life"]) - dt
			p["x"] = float(p["x"]) + float(p["vx"]) * dt
			p["y"] = float(p["y"]) + float(p["vy"]) * dt
			if float(p["life"]) <= 0.0:
				p["active"] = false

	func clear() -> void:
		for p in items:
			p["active"] = false

	func active_items() -> Array:
		var out: Array = []
		for p in items:
			if bool(p["active"]):
				out.append(p)
		return out

# cast a spell: spawns projectiles / applies rage
static func cast_spell(spell_id: String, caster: Dictionary, target: Dictionary,
		pool: ProjectilePool, sound: Callable) -> Dictionary:
	var sp: Variant = SPELLS.get(spell_id)
	if sp == null:
		return {}
	var dir: int = int(caster["facing"])
	var cx: float = float(caster["x"]) + dir * 30.0
	match str(sp["kind"]):
		"ring":
			pool.spawn({"kind": "ring", "x": float(caster["x"]), "y": float(caster["y"]) - 10.0,
				"vx": 0.0, "vy": 0.0, "r": 10.0, "grow": 420.0, "maxR": float(sp["radius"]),
				"dmg": float(sp["damage"]), "owner": caster, "team": int(caster["team"]),
				"color": sp["color"], "life": 0.55})
		"wave":
			pool.spawn({"kind": "wave", "x": cx, "y": float(caster["y"]) - 6.0,
				"vx": dir * float(sp["speed"]), "vy": 0.0, "r": float(sp["radius"]),
				"dmg": float(sp["damage"]), "owner": caster, "team": int(caster["team"]),
				"color": sp["color"], "life": 2.2, "angle": 0.0 if dir > 0 else PI})
		"strike":
			pool.spawn({"kind": "strike", "x": float(target["x"]), "y": 0.0,
				"vx": 0.0, "vy": 0.0, "r": float(sp["radius"]), "dmg": float(sp["damage"]),
				"owner": caster, "team": int(caster["team"]), "color": sp["color"],
				"life": 0.5, "warn": 0.45, "y0": -560.0})
		"clone":
			pool.spawn({"kind": "clone", "x": float(target["x"]) - dir * 130.0,
				"y": float(target["y"]), "vx": dir * float(sp["speed"]), "vy": 0.0,
				"r": float(sp["radius"]), "dmg": float(sp["damage"]), "owner": caster,
				"team": int(caster["team"]), "color": sp["color"], "life": 1.4,
				"spawnT": 0.25})
		"rage":
			caster["rageTimer"] = 10.0
			caster["rageFlash"] = 0.6
		_:
			pass
	if sound.is_valid() and str(sp.get("sfx", "")) != "":
		sound.call(str(sp["sfx"]))
	return sp

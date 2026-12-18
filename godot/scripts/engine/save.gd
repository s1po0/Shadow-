# localStorage save port: user:// JSON, versioned schema + migration guard.
extends Node

const KEY_PATH := "user://shadow-flame-save-v1.json"

func default_save() -> Dictionary:
	return {
		"version": 1,
		"lang": "en",
		"settings": {
			"music": 0.7, "sfx": 0.9, "quality": "high",
			"vibration": true, "show_fps": false,
			"buttons": {"size": 64, "opacity": 0.72, "side": "auto"},
		},
		"player": {
			"name": "Kawa", "level": 1, "xp": 0, "gold": 250, "gems": 5,
			"stat_points": 0,
			"stats": {"health": 0, "damage": 0, "speed": 0, "energy": 0},
			"equipment": {
				"weapon": "w_fists_1", "helmet": null, "armor": null,
				"ranged": "r_knife_1", "magic": "sp_shockwave",
			},
			"owned": ["w_fists_1", "r_knife_1", "sp_shockwave"],
			"upgrades": {}, "enchantments": {},
		},
		"campaign": {
			"unlockedAct": 0, "unlockedNode": 0, "completed": {},
			"nightmare": false, "endingSeen": false,
		},
		"achievements": {},
		"stats": {
			"fights": 0, "wins": 0, "losses": 0, "ko": 0, "perfect": 0,
			"maxCombo": 0, "damageDealt": 0, "goldEarned": 0,
			"bossesDefeated": 0, "roundsWon": 0, "parries": 0,
			"spellsCast": 0, "rageUsed": 0, "survived": 0,
		},
		"daily": {"last": 0, "streak": 0},
		"lastDailyId": "",
	}

var data: Dictionary = {}

func _ready() -> void:
	data = load_save()

# recursive default-merge to tolerate schema growth
func _merge_defs(def: Dictionary, got: Dictionary) -> Dictionary:
	var out := def.duplicate(true)
	for k in got.keys():
		var g = got[k]
		if out.has(k) and out[k] is Dictionary and g is Dictionary:
			out[k] = _merge_defs(out[k], g)
		else:
			out[k] = g
	return out

func load_save() -> Dictionary:
	var def := default_save()
	if not FileAccess.file_exists(KEY_PATH):
		return def
	var f := FileAccess.open(KEY_PATH, FileAccess.READ)
	if f == null:
		return def
	var parsed = JSON.parse_string(f.get_as_text())
	if not (parsed is Dictionary):
		return def
	return _merge_defs(def, parsed)

func write_save() -> void:
	var f := FileAccess.open(KEY_PATH, FileAccess.WRITE)
	if f:
		f.store_string(JSON.stringify(data))

func reset_save() -> void:
	data = default_save()
	write_save()

func save_now() -> void:
	write_save()

func start_autosave(interval_s: float = 4.0) -> void:
	if has_node("Autosave"):
		return
	var t := Timer.new()
	t.name = "Autosave"
	t.wait_time = interval_s
	t.autostart = true
	t.timeout.connect(write_save)
	add_child(t)

func stop_autosave() -> void:
	var t = get_node_or_null("Autosave")
	if t:
		t.queue_free()

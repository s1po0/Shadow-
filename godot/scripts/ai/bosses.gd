# Boss logic: phase transitions at HP thresholds, telegraphed attacks,
# unique flavour per boss (still same fighter/animation code).
# Port of js/ai/bosses.js.
class_name BossBrain
extends AIBrain

var boss_id := ""
var max_hp := 100.0
var phase_count := 2
var telegraph_t := 0.0
var special_cd := 4.0
var phase_announced := false
var rage_mode := false

func _init(opts: Dictionary = {}) -> void:
	super._init(opts)
	boss_id = str(opts.get("bossId", ""))
	max_hp = float(f.max_hp) if f != null else 100.0
	phase_count = int(opts.get("phaseCount", 2))
	_phase_check()

func _phase_check() -> void:
	var hp_frac := f.hp / max_hp
	var new_phase := 0 if hp_frac > 0.66 else 1 if hp_frac > 0.33 else 2
	if new_phase > phase:
		phase = new_phase
		set_phase(new_phase)
		phase_announced = true
		special_cd = 1.2 # quick special after transition
		# bosses get a brief "roar" window: brain pauses
		telegraph_t = 0.9
		if f.has_signal("phase_changed"):
			f.emit_signal("phase_changed", new_phase)

func update(dt: float) -> void:
	if f == null or t == null:
		return
	_phase_check()
	special_cd -= dt
	if telegraph_t > 0.0:
		telegraph_t -= dt
		# stand ground and telegraph
		var I: Dictionary = f.ai_intent
		I["moveX"] = 0.0
		I["attack"] = ""
		I["block"] = false
		I["magic"] = ""
		I["ranged"] = false
		I["dash"] = 0
		I["jump"] = false
		f.set("_boss_telegraph", true)
		return
	f.set("_boss_telegraph", false)
	super.update(dt)
	_boss_special(dt)

# phase-specific specials with readable wind-up
func _boss_special(_dt: float) -> void:
	if special_cd > 0.0:
		return
	var dist := absf(t.x - f.x)
	var dir := 1 if t.x > f.x else -1
	var I: Dictionary = f.ai_intent
	match boss_id:
		"boss_dara":
			if phase >= 1 and dist < 240.0:
				I["attack"] = "sweep"
				special_cd = 3.4
			elif dist > 260.0:
				I["dash"] = dir
				I["attack"] = "punch"
				special_cd = 3.0
			else:
				special_cd = 1.5
		"boss_zhila":
			if f.energy >= 35.0 and randf() < 0.5:
				I["magic"] = "sp_clone"
				special_cd = 4.5
			else:
				I["attack"] = "punch"
				special_cd = 1.6 - phase * 0.3
		"boss_baran":
			if f.ammo >= 2 and dist > 200.0:
				I["ranged"] = true
				special_cd = 1.6 if phase >= 1 else 2.6
			elif f.energy >= 35.0:
				I["magic"] = "sp_lightning"
				special_cd = 3.5
			else:
				special_cd = 1.6
		"boss_hawre":
			if dist < 200.0 and phase >= 1:
				I["attack"] = "heavy"
				special_cd = 3.2
			elif f.energy >= 30.0 and dist > 150.0:
				I["magic"] = "sp_shockwave"
				special_cd = 3.8
			else:
				I["attack"] = "heavy"
				special_cd = 2.8
		"boss_shirin":
			if f.energy >= 45.0 and phase >= 1:
				I["magic"] = "sp_clone"
				special_cd = 4.0
			elif f.energy >= 35.0:
				I["magic"] = "sp_flame"
				special_cd = 3.0
			elif phase >= 2 and dist < 260.0:
				I["attack"] = "launcher"
				special_cd = 2.4
			else:
				special_cd = 1.8
		"boss_zuhak":
			if f.energy >= 100.0 and not f.is_rage and phase >= 1:
				I["magic"] = "sp_rage"
				special_cd = 5.0
			elif f.energy >= 45.0 and phase >= 1:
				I["magic"] = "sp_clone"
				special_cd = 3.6
			elif f.energy >= 35.0 and phase >= 2:
				I["magic"] = "sp_lightning"
				special_cd = 2.6
			elif dist < 240.0:
				I["attack"] = "heavy" if phase >= 2 else "punch"
				special_cd = 1.8 - phase * 0.3
			else:
				special_cd = 1.2
		_:
			special_cd = 2.5

static func make(enemy_def: Dictionary, fighter: Fighter, target: Fighter, difficulty: String) -> BossBrain:
	var phases := int(enemy_def.get("phases", 2))
	return BossBrain.new({
		"profile": str(enemy_def.get("profile", "rusher")),
		"difficulty": difficulty,
		"fighter": fighter,
		"target": target,
		"bossId": str(enemy_def.get("id", "")),
		"phaseCount": phases,
	})

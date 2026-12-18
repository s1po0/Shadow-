# AI brain: state machine driving the SAME fighter actions as the player.
# States: approach, keepDistance, attack, defend, retreat, bait, punish,
# useRanged, useMagic. Stuck-prevention + variety.
# Port of js/ai/brain.js — human-like reaction buffers, no cheating.
class_name AIBrain
extends RefCounted

var profile_name := "rusher"
var p: Dictionary
var diff: Dictionary
var f: Fighter
var t: Fighter
var state := "approach"
var state_t := 0.0
var decide_t := 0.0
var attack_cd := 0.0
var variety: Array = []
var stuck_t := 0.0
var last_x := 0.0
var combo_left := 0
var ranged_cd := 3.0
var magic_cd := 5.0
var bait_t := 0.0
var phase := 0
var aggression := 0.0
var enabled := true
var _state_seed := 0.0
var _escape := false

func _init(opts: Dictionary = {}) -> void:
	profile_name = str(opts.get("profile", "rusher"))
	p = AIProfiles.get_profile(profile_name)
	diff = AIProfiles.DIFFICULTY.get(str(opts.get("difficulty", "normal")), AIProfiles.DIFFICULTY["normal"])
	f = opts.get("fighter")
	t = opts.get("target")
	last_x = f.x if f != null else 0.0
	aggression = float(p["aggro"]) * float(diff["aggroMul"])

func set_phase(i: int) -> void:
	phase = i
	aggression = minf(1.2, float(p["aggro"]) * float(diff["aggroMul"]) + i * 0.15)
	attack_cd = 0.4

# main tick — fills fighter.ai_intent
func update(dt: float) -> void:
	if f == null or t == null or f.dead or not enabled:
		if f != null:
			_clear()
		return
	state_t += dt
	decide_t -= dt
	attack_cd -= dt
	ranged_cd -= dt
	magic_cd -= dt
	if bait_t > 0.0:
		bait_t -= dt

	# stuck detection: little movement while wanting to move
	var moved := absf(f.x - last_x)
	last_x = f.x
	if state == "approach" and moved < 12.0 * dt * 60.0 * 0.3:
		stuck_t += dt
	else:
		stuck_t = maxf(0.0, stuck_t - dt * 2.0)

	var dist := absf(t.x - f.x)
	var dir := 1 if t.x > f.x else -1
	var react: float = float(p["react"]) * float(diff["reactMul"])

	if decide_t <= 0.0:
		decide_t = react * (0.7 + randf() * 0.6)
		_decide(dist, dir)
	_act(dt, dist, dir)

func _decide(dist: float, dir: int) -> void:
	var roll := randf()
	# punish window: foe recovering from attack
	var foe_vulnerable: bool = t.state == "attack" and not t.anim.in_active() and \
		t.anim.frame > (float(t.anim.get_def()["startup"]) + float(t.anim.get_def()["active"])
			if t.anim.get_def() != null else 99.0)
	var foe_attacking: bool = t.state == "attack"

	if foe_vulnerable and roll < float(p["punish"]):
		_set_state("punish")
		return
	if foe_attacking and roll < float(p["block"]) * float(diff["blockMul"]):
		_set_state("defend")
		return
	if stuck_t > 0.6:
		_set_state("retreat")
		_escape = true
		stuck_t = 0.0
		return
	if dist > float(p["spacing"]) + 90.0:
		if roll < float(p["ranged"]) and ranged_cd <= 0.0 and f.ammo > 0:
			_set_state("useRanged")
			return
		if roll < float(p["magic"]) and magic_cd <= 0.0 and f.energy >= 30.0:
			_set_state("useMagic")
			return
		_set_state("approach")
		return
	if dist < float(p["spacing"]) - 70.0:
		if roll > float(p["aggro"]) * float(diff["aggroMul"]) and roll > 0.4:
			_set_state("retreat")
			return
		if roll < 0.18 and float(p["dash"]) > 0.0:
			_set_state("bait")
			return
		_set_state("attack")
		return
	# in preferred range
	if roll < float(p["aggro"]) * float(diff["aggroMul"]):
		_set_state("attack")
	elif roll > 0.75:
		_set_state("bait")
	else:
		_set_state("keepDistance")

func _set_state(s: String) -> void:
	if state != s:
		state = s
		state_t = 0.0
		_state_seed = randf()

func _act(_dt: float, dist: float, dir: int) -> void:
	var I: Dictionary = f.ai_intent
	I["moveX"] = 0.0
	I["jump"] = false
	I["crouch"] = false
	I["block"] = false
	I["attack"] = ""
	I["magic"] = ""
	I["ranged"] = false
	I["dash"] = 0

	# face the foe automatically
	f.face_towards(t.x)

	match state:
		"approach":
			I["moveX"] = float(dir)
			if stuck_t > 0.4 and randf() < 0.04:
				I["jump"] = true
			if dist < float(p["spacing"]) and attack_cd <= 0.0 and randf() < 0.03 + aggression * 0.05:
				_set_state("attack")
		"keepDistance":
			if dist > float(p["spacing"]) + 40.0:
				I["moveX"] = float(dir)
			elif dist < float(p["spacing"]) - 40.0:
				I["moveX"] = float(-dir)
			else:
				I["moveX"] = (float(dir) if _state_seed > 0.5 else float(-dir)) * 0.4
			if state_t > 1.2:
				decide_t = 0.0
		"attack":
			if attack_cd > 0.0:
				if dist > float(p["spacing"]) - 30.0:
					I["moveX"] = float(dir)
				I["block"] = randf() < float(p["block"]) * float(diff["blockMul"]) * 0.4
				break
			if combo_left <= 0:
				combo_left = maxi(1, int(round(float(p["combo"]) * float(diff["comboMul"]) + (1.0 if randf() < 0.4 else 0.0))))
			if dist <= float(p["spacing"]) + 30.0:
				I["attack"] = _pick_attack(dist)
				attack_cd = (0.32 + randf() * 0.35) / (0.8 + aggression * 0.5)
				combo_left -= 1
				if combo_left <= 0:
					_set_state("defend" if randf() < float(p["punish"]) * 0.5 else "retreat")
					attack_cd += 0.25
			else:
				I["moveX"] = float(dir)
				if dist > 260.0 and float(p["dash"]) > randf() and attack_cd <= 0.0:
					I["dash"] = dir
		"defend":
			I["block"] = true
			I["moveX"] = float(-dir) * 0.4
			if state_t > 0.15 and state_t < 0.4 and t.state == "attack":
				I["block"] = true
			if state_t > 0.5 + randf() * 0.6:
				decide_t = 0.0
				if randf() < float(p["punish"]):
					_set_state("punish")
		"retreat":
			I["moveX"] = float(-dir)
			if _escape and state_t < 0.3:
				I["jump"] = true
				I["moveX"] = float(dir) * 0.6
				if state_t > 0.25:
					_escape = false
			if state_t > 0.55 + _state_seed * 0.5:
				decide_t = 0.0
		"bait":
			# feint: step in then out
			if state_t < 0.3:
				I["moveX"] = float(dir)
			elif state_t < 0.6:
				I["moveX"] = float(-dir)
			else:
				decide_t = 0.0
			if randf() < 0.02:
				I["attack"] = "punch"
		"punish":
			I["moveX"] = float(dir) if dist > 100.0 else 0.0
			if attack_cd <= 0.0 and dist <= float(p["spacing"]) + 40.0:
				I["attack"] = "heavy" if randf() < 0.5 else "launcher"
				attack_cd = 0.4
				decide_t = 0.3
		"useRanged":
			I["moveX"] = float(-dir) * 0.5
			if state_t > 0.1:
				I["ranged"] = true
			ranged_cd = 3.5 + randf() * 2.5
			if state_t > 0.35:
				decide_t = 0.0
		"useMagic":
			I["moveX"] = 0.0
			var spell := _pick_spell()
			if spell != "":
				I["magic"] = spell
			magic_cd = 5.0 + randf() * 4.0
			if state_t > 0.4:
				decide_t = 0.0
		_:
			_set_state("approach")

func _pick_attack(dist: float) -> String:
	var r := randf()
	if dist > 150.0:
		return "heavy" if r < 0.5 else "punch"
	if int(p["combo"]) >= 4 and r < 0.3:
		return "punch"
	if r < 0.2:
		return "sweep"
	if r < 0.32:
		return "launcher"
	if r < 0.55:
		return "kick"
	if r < 0.8:
		return "punch"
	return "heavy"

func _pick_spell() -> String:
	var opts: Array = []
	if f.energy >= 30.0:
		opts.append("sp_shockwave")
	if f.energy >= 35.0:
		opts.append("sp_flame")
	if f.energy >= 40.0:
		opts.append("sp_lightning")
	if f.energy >= 45.0 and phase >= 1:
		opts.append("sp_clone")
	if f.energy >= 100.0 and bool(p.get("boss", false)):
		opts.append("sp_rage")
	if opts.is_empty():
		return ""
	return str(opts[int(floor(randf() * opts.size()))])

func _clear() -> void:
	var I: Dictionary = f.ai_intent
	I["moveX"] = 0.0
	I["jump"] = false
	I["crouch"] = false
	I["block"] = false
	I["attack"] = ""
	I["magic"] = ""
	I["ranged"] = false
	I["dash"] = 0

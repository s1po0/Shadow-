# Fighter: shared state machine for player AND AI (no cheating).
# Uses animator + FK skeleton + leg IK + hurtboxes + blade trail.
# Port of js/combat/fighter.js.
class_name Fighter
extends RefCounted

const GROUND_Y := 0.0
const GRAVITY := 2400.0
const MOVE_SPEED := 300.0
const BACK_SPEED := 230.0
const JUMP_VEL := -880.0
const CROUCH_SPEED := 150.0

var name := "Fighter"
var team := 0
var is_player := false
var color := Color("ff7a2f")
var scale := 1.0
var x := 0.0
var y := GROUND_Y
var vx := 0.0
var vy := 0.0
var facing := 1
var state := "idle"
var state_t := 0.0
var hp := 100.0
var max_hp := 100.0
var energy := 0.0
var rage := 0.0
var rage_timer := 0.0
var rage_flash := 0.0
var stamina := 100.0
var ammo := 5
var ammo_max := 5
var ammo_regen_t := 0.0
var anim: MoveAnimator
var weapon_item: Dictionary
var armor_item: Variant = null
var helmet_item: Variant = null
var weapon_stats: Dictionary
var move_set: Dictionary
var trail: WeaponRig.BladeTrail
var scarf: VerletChain
var hair: VerletChain
var pose: Dictionary
var prev_pose: Dictionary
var fk: Dictionary = {}
var hurtboxes: Array = []
var attack_hit := false
var attack_id := 0
var blocking := false
var block_crouch := false
var perfect_window := 0
var hitstun_t := 0.0
var combo_count := 0
var combo_timer := 0.0
var last_hit_by: Variant = null
var airborne := false
var grounded := true
var dash_dir := 0
var dash_t := 0.0
var turn_pending := false
var dead := false
var ko_t := 0.0
var invuln_t := 0.0
var clone_owner: Variant = null
var ai_intent := {"moveX": 0.0, "jump": false, "crouch": false, "block": false,
	"attack": "", "magic": "", "ranged": false, "dash": 0}
var chain_next := ""
var chain_t := 0.0
var _wall_cd := 0.0
var walk_phase := 0.0
var walk_dist := 0.0
var foot_l_plant: Variant = null
var foot_r_plant: Variant = null
var settle := 0.0
var hurt_flash := 0.0
var squash_t := 0.0
var _buf: Dictionary = {}
var _buf_t := 0
var _world: Variant = null
var cast_t := 0.0
var energy_gain_mul := 1.0
var damage_mul := 1.0
var speed_mul := 1.0
var base_crit := 0.0
# one-shot fields (consumed by Match after update)
var sound: String = ""
var played_sound: String = ""
var pending_swing: Dictionary = {}
var pending_throw := false
var throw_now := false
var guard_broken := 0
var pending_spell := ""
var spell_fired := false
var _boss_telegraph := false
signal phase_changed(phase: int)
var last_ko: Variant = null
# locomotion helpers
var loco_pose: Variant = null
var jump_phase := ""
var jump_t := 0.0
var air_atk := false
var in_air := false
var land_t := 0.0
var last_phase: Variant = null
var turn_to := 0
var plant_l: Variant = null
var plant_r: Variant = null
var prev_blade: Dictionary = {}
var armor_tier := "none"
var helmet_tier := "none"
var eye_color := Color("4fd8ff")
var enemy_def: Dictionary = {}

func _init(opts: Dictionary = {}) -> void:
	name = str(opts.get("name", "Fighter"))
	team = int(opts.get("team", 0))
	is_player = bool(opts.get("isPlayer", false))
	var col_v = opts.get("color", "#ff7a2f")
	color = col_v if col_v is Color else Color(str(col_v))
	scale = float(opts.get("scale", 1.0))
	x = float(opts.get("x", 0))
	var wi = opts.get("weaponItem")
	weapon_item = wi if wi is Dictionary else {
		"id": "w_fists_1", "cls": "fists", "tier": "common",
		"damage": 6, "speed": 1.0, "reach": 70}
	armor_item = opts.get("armorItem")
	helmet_item = opts.get("helmetItem")
	anim = MoveAnimator.new()
	trail = WeaponRig.BladeTrail.new(10)
	scarf = VerletChain.new(7, 11.0, 900.0, 0.84)
	hair = VerletChain.new(5, 9.0, 700.0, 0.82)
	weapon_stats = WeaponRig.resolve_weapon(weapon_item)
	move_set = Poses.WEAPON_MOVES.get(str(weapon_stats["cls"]["id"]), Poses.WEAPON_MOVES["fists"])
	pose = Poses.stance_pose()
	prev_pose = Poses.stance_pose()
	facing = 1 if team == 0 else -1
	_apply_stats(opts.get("stats"))
	reset(x)

func _apply_stats(stats: Variant) -> void:
	if stats == null or not (stats is Dictionary):
		return
	if stats.has("maxHp"):
		max_hp = float(stats["maxHp"])
		hp = max_hp
	if stats.has("damageMul"):
		damage_mul = float(stats["damageMul"])
	if stats.has("speedMul"):
		speed_mul = float(stats["speedMul"])
	if stats.has("energyGain"):
		energy_gain_mul = float(stats["energyGain"])
	if stats.has("crit"):
		base_crit = float(stats["crit"])

func reset(x_v: float) -> void:
	x = x_v
	y = GROUND_Y
	vx = 0.0
	vy = 0.0
	hp = max_hp
	energy = 0.0
	rage = 0.0
	rage_timer = 0.0
	stamina = 100.0
	ammo = ammo_max
	state = "idle"
	state_t = 0.0
	dead = false
	airborne = false
	grounded = true
	anim.reset()
	pose = Poses.stance_pose()
	facing = 1 if team == 0 else -1
	combo_count = 0
	invuln_t = 0.0
	trail.buf.clear()

var is_rage: bool:
	get:
		return rage_timer > 0.0

func set_state(s: String) -> void:
	state = s
	state_t = 0.0

func can_act() -> bool:
	return not dead and (state == "idle" or state == "walk" or
		state == "crouch" or state == "block" or state == "dash" or
		(state == "attack" and anim.can_cancel()) or
		(state == "jump" and airborne))

# ---------- actions ----------
func start_attack(move_id: String) -> bool:
	var defs := Poses.get_move_defs()
	if not defs.has(move_id) or dead:
		return false
	if state == "attack":
		if anim.can_cancel() and chain_next != "":
			attack_id += 1
			attack_hit = false
			anim.play(chain_next, 3)
			chain_next = ""
			state_t = 0.0
			if str(defs[move_id].get("sound", "")) != "":
				sound = str(defs[move_id]["sound"])
			return true
		return false
	if not can_act() and state != "jump":
		return false
	attack_id += 1
	attack_hit = false
	anim.play(move_id, 4)
	set_state("attack")
	blocking = false
	var d: Dictionary = defs[move_id]
	chain_next = str(d.get("next", ""))
	if str(d.get("sound", "")) != "":
		sound = str(d["sound"])
	if bool(d.get("ranged", false)):
		throw_now = true
	return true

func start_block(crouch: bool) -> void:
	if dead:
		return
	if state == "attack" and not anim.can_cancel():
		return
	blocking = true
	block_crouch = crouch
	if state != "block":
		set_state("block")
		anim.play("block_recoil_c" if crouch else "block_recoil", 3, false)
	perfect_window = 6

func stop_block() -> void:
	blocking = false
	if state == "block":
		set_state("idle")

func jump() -> void:
	if not grounded or dead:
		return
	if state == "attack" and not anim.can_cancel():
		return
	vy = JUMP_VEL
	grounded = false
	airborne = true
	set_state("jump")
	anim.play("none", 2)
	jump_phase = "crouch"
	jump_t = 0.0
	sound = "jump"

func dash(dir: int) -> void:
	if dead:
		return
	if state == "attack" and not anim.can_cancel():
		return
	if state == "dash" and state_t < 8.0:
		return
	dash_dir = dir
	dash_t = 0.22
	invuln_t = maxf(invuln_t, 0.16) # i-frames during dash
	set_state("dash")
	invuln_t = 0.08
	sound = "dash"
	anim.play("none", 2)

func start_cast(spell_id: String) -> bool:
	var cost := float(ShadowMagic.SPELLS.get(spell_id, {"cost": 999})["cost"])
	if dead or energy < cost:
		return false
	if not can_act():
		return false
	energy -= cost
	pending_spell = spell_id
	anim.play("cast", 5)
	set_state("cast")
	cast_t = 0.0
	sound = "whooshMagic"
	return true

func throw_ranged() -> bool:
	if dead or ammo < 1:
		return false
	if not can_act():
		return false
	ammo -= 1
	ammo_regen_t = 0.0
	anim.play("throw_knife", 4)
	set_state("attack")
	attack_id += 1
	attack_hit = false
	throw_now = true
	sound = "throwKnife"
	return true

func face_towards(tx: float) -> void:
	var want := 1 if tx > x else -1
	if want != facing and grounded and (state == "idle" or state == "walk" or state == "crouch"):
		anim.play("turn", 4)
		set_state("turn")
		turn_to = want

# ---------- damage ----------
func take_hit(opts: Dictionary) -> Dictionary:
	if dead or invuln_t > 0.0:
		return {"dealt": 0.0, "blocked": false, "parried": false, "whiffed": true}
	var dmg := float(opts.get("dmg", 0.0))
	var from_x := float(opts.get("fromX", x))
	var kind := str(opts.get("kind", "strike"))
	var knockdown := bool(opts.get("knockdown", false))
	var launch := bool(opts.get("launch", false))
	var head_hit := bool(opts.get("headHit", false))
	var attacker: Variant = opts.get("attacker")
	var can_block := bool(opts.get("canBlock", true))
	var damage := maxf(1.0, roundf(dmg * (attacker.damage_mul if attacker != null else 1.0)))
	if attacker != null and attacker.is_rage:
		damage = roundf(damage * 1.4)
	if head_hit:
		damage = roundf(damage * 1.6)

	# parry: blocking and within perfect window
	if blocking and perfect_window > 0 and can_block:
		perfect_window = 0
		stamina = minf(100.0, stamina + 10.0)
		anim.play("block_recoil", 2)
		return {"dealt": 0.0, "blocked": true, "parried": true, "attacker": attacker}
	# block reduces damage & drains stamina (guard meter)
	if blocking and can_block and not knockdown:
		var chip := maxf(1.0, roundf(damage * 0.18))
		stamina -= damage * 0.55
		hp -= chip
		anim.play("block_recoil_c" if block_crouch else "block_recoil", 2)
		set_state("block")
		vx = (1.0 if from_x < x else -1.0) * 140.0
		if stamina <= 0.0:
			stamina = 0.0
			blocking = false
			guard_broken = 18
			anim.play("hit_heavy", 3)
			set_state("hitstun")
			hitstun_t = 0.5
			return {"dealt": chip, "blocked": false, "parried": false,
				"guardBreak": true, "attacker": attacker}
		return {"dealt": chip, "blocked": true, "parried": false, "attacker": attacker}

	# combo damage scaling: later hits in a combo deal less
	if attacker != null and attacker.combo_count > 0.0:
		damage = maxf(1.0, roundf(damage * maxf(0.35, 1.0 - float(attacker.combo_count) * 0.08)))

	# clean hit
	hp -= damage
	hurt_flash = 0.14
	squash_t = 0.18 if kind == "launch" else 0.14
	blocking = false
	# knockback scales with attacker weapon weight
	var w_mul := 1.0
	if attacker != null and attacker.weapon_stats is Dictionary:
		w_mul = 0.75 + float(attacker.weapon_stats["cls"]["weight"]) * 0.5
	var kb := (260.0 if kind == "sweep" else 200.0 if kind == "launch" else 210.0) * w_mul * (1.15 if head_hit else 1.0)
	vx = (1.0 if from_x < x else -1.0) * kb
	if attacker != null:
		attacker.energy = minf(100.0, attacker.energy + 7.0 * attacker.energy_gain_mul)
		energy = minf(100.0, energy + 5.0)
		attacker.rage = minf(100.0, attacker.rage + 6.0)
		rage = minf(100.0, rage + 4.0)
	last_hit_by = attacker

	if hp <= 0.0:
		hp = 0.0
		_die(from_x, attacker)
		return {"dealt": damage, "blocked": false, "parried": false, "ko": true, "attacker": attacker}

	if launch or kind == "launch":
		anim.play("hit_launch", 3)
		set_state("hitstun")
		hitstun_t = 0.5
		vy = -560.0
		grounded = false
		airborne = true
	elif knockdown or kind == "sweep":
		anim.play("knockdown", 3)
		set_state("down")
		hitstun_t = 0.8
	else:
		var heavy := damage >= 12.0 or kind == "heavy"
		anim.play("hit_heavy" if heavy else "hit_light", 3)
		set_state("hitstun")
		hitstun_t = 0.42 if heavy else 0.24
	return {"dealt": damage, "blocked": false, "parried": false, "headHit": head_hit, "attacker": attacker}

func _die(from_x: float, attacker: Variant) -> void:
	dead = true
	ko_t = 0.0
	blocking = false
	anim.play("ko", 4)
	set_state("dead")
	vx = (1.0 if from_x < x else -1.0) * 320.0
	vy = -420.0
	grounded = false
	if attacker != null:
		attacker.last_ko = self

# ---------- per-frame update ----------
func update(dt: float, world: Variant, intent_arg: Dictionary = {}) -> void:
	if world != null:
		_world = world
	if dead:
		ko_t += dt
		anim.update(dt) # KO anim advances here (no state handler runs)
		_physics(dt)
		_sample_pose(dt)
		_aftermath(dt)
		return
	state_t += dt
	invuln_t = maxf(0.0, invuln_t - dt)
	hurt_flash = maxf(0.0, hurt_flash - dt)
	squash_t = maxf(0.0, squash_t - dt)
	if _wall_cd > 0.0:
		_wall_cd -= dt
	rage_flash = maxf(0.0, rage_flash - dt)
	if rage_timer > 0.0:
		rage_timer -= dt
	perfect_window = maxi(0, perfect_window - 1)
	if guard_broken > 0:
		guard_broken -= 1

	# ammo regen
	if ammo < ammo_max:
		ammo_regen_t += dt
		if ammo_regen_t > 2.6:
			ammo += 1
			ammo_regen_t = 0.0

	# combo decay
	if combo_timer > 0.0:
		combo_timer -= dt
		if combo_timer <= 0.0:
			combo_count = 0

	# stamina (guard meter) regen when not blocking
	if not blocking and stamina < 100.0 and guard_broken <= 0:
		stamina = minf(100.0, stamina + dt * 14.0)

	var intent := intent_arg
	if intent.is_empty():
		if is_player and _world != null:
			var pi = _world.get("player_intent")
			if pi is Dictionary and not (pi as Dictionary).is_empty():
				intent = pi
		else:
			intent = ai_intent

	# input buffer (~10 frames)
	if _buf_t > 0:
		_buf_t -= 1
		if _buf_t <= 0:
			_buf = {}
	if not intent.is_empty() and not dead:
		var wants: bool = str(intent.get("attack", "")) != "" or str(intent.get("magic", "")) != "" or bool(intent.get("ranged", false)) or bool(intent.get("jump", false))
		if wants and not can_act():
			_buf = {"attack": intent.get("attack", ""), "magic": intent.get("magic", ""),
				"ranged": intent.get("ranged", false), "jump": intent.get("jump", false)}
			_buf_t = 10
		elif not _buf.is_empty() and can_act():
			intent = intent.duplicate()
			if str(intent.get("attack", "")) == "":
				intent["attack"] = _buf.get("attack", "")
			if str(intent.get("magic", "")) == "":
				intent["magic"] = _buf.get("magic", "")
			if not bool(intent.get("ranged", false)):
				intent["ranged"] = _buf.get("ranged", false)
			if not bool(intent.get("jump", false)):
				intent["jump"] = _buf.get("jump", false)
			_buf = {}
			_buf_t = 0

	match state:
		"idle", "walk", "crouch":
			_act_locomotion(dt, intent, world)
		"turn":
			anim.update(dt)
			vx *= 0.85
			var wants2: bool = str(intent.get("attack", "")) != "" or bool(intent.get("jump", false)) or bool(intent.get("block", false)) or int(intent.get("dash", 0)) != 0 or str(intent.get("magic", "")) != "" or bool(intent.get("ranged", false)) or float(intent.get("moveX", 0.0)) != 0.0 or bool(intent.get("crouch", false))
			if wants2:
				set_state("idle")
				_act_locomotion(dt, intent, world)
			elif anim.done:
				facing = turn_to if turn_to != 0 else facing
				set_state("idle")
				plant_l = null
				plant_r = null
		"getup":
			anim.update(dt)
			hitstun_t -= dt
			vx *= 0.85
			if hitstun_t <= 0.0 and anim.done:
				set_state("idle")
				invuln_t = 0.2
		"dash":
			_act_dash(dt, intent)
		"jump":
			_act_jump(dt, intent)
		"attack":
			_act_attack(dt, intent, world)
		"cast":
			_act_cast(dt, world)
		"block":
			_act_block(dt, intent)
		"hitstun":
			_act_hitstun(dt)
		"down":
			_act_down(dt)
		"dead":
			pass
		_:
			set_state("idle")

	_physics(dt)
	_sample_pose(dt)
	_aftermath(dt)

func _act_locomotion(dt: float, intent: Dictionary, world: Variant) -> void:
	var speed := MOVE_SPEED * speed_mul * (1.4 if is_rage else 1.0)
	var mx := float(intent.get("moveX", 0.0))
	# holding away from opponent = block
	var away := -facing
	var holding_away := int(mx) == away or (mx != 0.0 and signf(mx) == float(away))
	if bool(intent.get("block", false)) or (holding_away and world != null and bool(world.get("auto_block_hold"))):
		start_block(bool(intent.get("crouch", false)) or bool(intent.get("moveDown", false)))
		return
	if str(intent.get("attack", "")) != "" and can_act():
		var map := move_set
		var id := ""
		var a := str(intent["attack"])
		if a == "punch":
			id = str(map["light"])
		elif a == "kick":
			id = str(map["alt"])
		elif a == "heavy":
			id = str(map["heavy"])
		elif a == "heavyAlt":
			id = str(map["altHeavy"])
		elif a == "sweep":
			id = str(map["sweep"])
		elif a == "launcher":
			id = str(map["launcher"])
		if id != "" and start_attack(id):
			return
	if str(intent.get("magic", "")) != "" and can_act():
		if start_cast(str(intent["magic"])):
			return
	if bool(intent.get("ranged", false)) and can_act():
		if throw_ranged():
			return
	if bool(intent.get("jump", false)) and grounded:
		jump()
		return
	if int(intent.get("dash", 0)) != 0 and grounded:
		dash(int(intent["dash"]))
		return

	if bool(intent.get("crouch", false)):
		set_state("crouch")
		vx = 0.0
		loco_pose = Poses.crouch_pose()
		return

	if mx != 0.0:
		var fwd := int(signf(mx)) == facing
		var sp := (speed if fwd else BACK_SPEED * speed_mul) * absf(mx)
		vx = signf(mx) * sp
		set_state("walk")
		walk_dist += absf(vx) * dt
		walk_phase = fposmod(walk_dist / 90.0, 1.0)
		if world is Object and (world as Object).has_method("emit_footstep") and grounded:
			var p := walk_phase
			if last_phase != null and ((float(last_phase) < 0.5 and p >= 0.5) or float(last_phase) > p):
				world.emit_footstep(x, y)
			last_phase = p
		loco_pose = null
	else:
		vx = 0.0
		set_state("idle")
		loco_pose = null
		walk_dist = 0.0
		walk_phase = 0.0

func _act_dash(_dt: float, _intent: Dictionary) -> void:
	dash_t -= _dt
	var dir := dash_dir
	var ease := maxf(0.0, dash_t / 0.22)
	vx = dir * 620.0 * (0.4 + ease * 0.6)
	loco_pose = Poses.dash_pose(dir)
	if dash_t <= 0.0:
		vx = dir * 120.0
		set_state("idle")
		loco_pose = null

func _act_jump(dt: float, intent: Dictionary) -> void:
	jump_t += dt
	if vy < -100.0:
		jump_phase = "rise"
	elif vy > 100.0:
		jump_phase = "fall"
	loco_pose = Poses.jump_pose(jump_phase)
	# air attacks
	if str(intent.get("attack", "")) != "" and jump_phase != "crouch":
		if state == "jump" and not air_atk:
			air_atk = true
			attack_id += 1
			attack_hit = false
			anim.play("flying_kick", 3)
			set_state("attack")
			in_air = true
			sound = "swishHeavy"
			return
	if float(intent.get("moveX", 0.0)) != 0.0:
		vx += float(intent["moveX"]) * 380.0 * dt * 6.0
	vx = clampf(vx, -640.0, 640.0)

func _act_attack(dt: float, intent: Dictionary, world: Variant) -> void:
	anim.update(dt)
	var d = anim.get_def()
	# slight forward lunge during startup/active
	if d != null and not bool(d.get("ranged", false)) and not bool(d.get("magic", false)):
		var f := anim.frame
		if f < float(d.get("startup", 0)):
			vx *= 0.82
		elif f < float(d.get("startup", 0)) + float(d.get("active", 0)):
			vx = facing * 190.0 * (1.0 + float(weapon_stats["cls"].get("weight", 0.3)))
		else:
			vx *= 0.86
	else:
		vx *= 0.85

	# impact event (resolved by Match after pose sampling so the sweep is fresh)
	if anim.fired_events.has("impact") and not attack_hit and d != null:
		if bool(d.get("ranged", false)) and throw_now:
			throw_now = false
			pending_throw = true
		elif not bool(d.get("ranged", false)) and not bool(d.get("magic", false)):
			pending_swing = d
	if anim.done:
		set_state("idle" if grounded else "jump")
		in_air = false
		air_atk = false
	# buffer next chain input
	if str(intent.get("attack", "")) != "" and anim.can_cancel() and chain_next != "":
		start_attack(chain_next)

func _act_cast(dt: float, world: Variant) -> void:
	anim.update(dt)
	cast_t += dt
	vx *= 0.8
	if anim.frame >= 10.0 and pending_spell != "" and not spell_fired:
		spell_fired = true
		if world is Object and (world as Object).has_method("cast_spell_now"):
			world.cast_spell_now(self, pending_spell)
	if anim.done:
		pending_spell = ""
		spell_fired = false
		set_state("idle")

func _act_block(dt: float, intent: Dictionary) -> void:
	anim.update(dt)
	vx *= 0.8
	if not bool(intent.get("block", false)):
		stop_block()
		return
	if bool(intent.get("crouch", false)):
		block_crouch = true
	elif not bool(intent.get("moveDown", false)):
		block_crouch = false
	loco_pose = null

func _act_hitstun(dt: float) -> void:
	anim.update(dt)
	hitstun_t -= dt
	vx *= 0.9
	if hitstun_t <= 0.0 and grounded:
		set_state("idle")
		vx = 0.0
	if anim.done and grounded and hitstun_t <= 0.0:
		set_state("idle")

func _act_down(dt: float) -> void:
	anim.update(dt)
	hitstun_t -= dt
	vx *= 0.88
	if anim.done and hitstun_t <= 0.0 and grounded:
		set_state("getup")
		anim.play("turn", 5)
		hitstun_t = 0.35

func _physics(dt: float) -> void:
	# gravity
	if not grounded or vy < 0.0:
		vy += GRAVITY * dt
	x += vx * dt
	y += vy * dt
	if y >= GROUND_Y:
		if not grounded:
			y = GROUND_Y
			vy = 0.0
			grounded = true
			airborne = false
			if state == "jump":
				set_state("idle")
				loco_pose = Poses.jump_pose("land")
				land_t = 0.14
				sound = "land"
				air_atk = false
				squash_t = maxf(squash_t, 0.1) # landing squash
				var parts = null if _world == null else _world.get("particles")
				if parts != null:
					parts.dust(x, y, 5, 0.0)
			if state == "dead":
				vx *= 0.4
			if state == "hitstun" and anim.move_id == "hit_launch":
				anim.play("knockdown", 3)
				set_state("down")
				hitstun_t = 0.7
		else:
			y = GROUND_Y
			vy = 0.0
	else:
		grounded = false
		if state != "jump" and state != "attack" and state != "dead" and state != "hitstun" and state != "down":
			airborne = true
			set_state("jump")
			jump_phase = "fall"
	if land_t > 0.0:
		land_t -= dt
		if land_t <= 0.0:
			loco_pose = null
	# ground friction
	if grounded and state != "dash":
		vx *= pow(0.0018, dt)
	elif not grounded:
		vx *= pow(0.35, dt)

func _sample_pose(dt: float) -> void:
	# NOTE: anim.update is called exactly once per frame by the state handler
	# (or the dead-branch at the top of update). This method only SAMPLES.
	prev_pose = pose
	var base: Dictionary
	if state == "attack" or state == "cast":
		base = anim.sample()
		if base.is_empty():
			base = Poses.stance_pose()
	elif state == "block":
		base = Poses.block_pose(block_crouch)
		var r := anim.sample()
		var want_id := "block_recoil_c" if block_crouch else "block_recoil"
		if not r.is_empty() and anim.move_id == want_id:
			base = SkeletonRig.lerp_pose(base, r, 0.55)
	elif state == "hitstun" or state == "down" or state == "dead" or state == "turn" or state == "getup":
		base = anim.sample()
		if base.is_empty():
			base = Poses.stance_pose()
	elif loco_pose != null:
		base = loco_pose
		base = SkeletonRig.lerp_pose(prev_pose if not prev_pose.is_empty() else Poses.stance_pose(),
			base, minf(1.0, state_t * 14.0))
	else:
		base = Poses.stance_pose()
		# breathing idle: subtle weight shift
		var t := Time.get_ticks_msec() / 1000.0
		base["rootY"] = float(base["rootY"]) + sin(t * 2.4) * 1.6
		base["chest"] = float(base["chest"]) + sin(t * 2.4 + 0.6) * 2.0
		base["spine"] = float(base["spine"]) + sin(t * 1.2) * 1.2
		base = SkeletonRig.lerp_pose(prev_pose if not prev_pose.is_empty() else base,
			base, minf(1.0, dt * 10.0))
	if settle > 0.0:
		settle -= dt

	var pose_c := SkeletonRig.clamp_pose(base)
	# root motion from velocity (small lean into movement)
	if state == "walk":
		pose_c["rootX"] = float(pose_c["rootX"]) + vx * 0.02
		pose_c["lean"] = float(pose_c["lean"]) + (4.0 if vx > 0.0 else -3.0) * facing
	pose = pose_c

	var hip_height := 104.0 * scale
	fk = SkeletonRig.solve_fk(pose, scale, facing)
	# offset FK to world
	var off_x := x - float(fk["pos"]["pelvis"].x)
	var off_y := (y - hip_height + float(pose.get("rootY", 0.0))) - float(fk["pos"]["pelvis"].y)
	for k in fk["pos"].keys():
		fk["pos"][k] = (fk["pos"][k] as Vector2) + Vector2(off_x, off_y)
	fk["scale"] = scale
	fk["facing"] = facing

	# leg IK: plant feet (no slide)
	if grounded and state != "down" and state != "dead":
		_plant_feet()

	hurtboxes = HitGeom.build_hurtboxes(fk, scale)
	# weapon trail
	var blade := blade_seg()
	if state == "attack" and anim.in_active():
		trail.push(blade["base"], blade["tip"])
	trail.fade(dt)
	# secondary motion
	var neck: Variant = fk["pos"].get("neck", fk["pos"].get("chest"))
	if neck != null:
		scarf.pin((neck as Vector2).x - 10.0 * facing, (neck as Vector2).y + 4.0)
		hair.pin((neck as Vector2).x - 4.0 * facing, (neck as Vector2).y - 6.0)
		var w := minf(1.0, absf(vx) / 300.0) * 60.0 + 18.0
		scarf.step(dt, w)
		hair.step(dt, w * 0.7)

func _plant_feet() -> void:
	var ground_y := y
	var stride_len := 62.0 * scale
	var lift := 16.0 * scale
	var speed := absf(vx)
	# walk cycle by distance
	if state == "walk" and speed > 20.0:
		var mk_foot := func(phase: float) -> Dictionary:
			var p := fposmod(phase, 1.0)
			var lx := (p - 0.5) * stride_len
			var ly := 0.0
			if p > 0.55:
				var s2 := (p - 0.55) / 0.45
				ly = -sin(s2 * PI) * lift
				lx = (p - 0.5) * stride_len
			return {"x": x + lx * facing, "y": ground_y + ly}
		var f_l: Dictionary = mk_foot.call(walk_phase + 0.5)
		var f_r: Dictionary = mk_foot.call(walk_phase)
		_ik_to("L", f_l)
		_ik_to("R", f_r)
		plant_l = f_l
		plant_r = f_r
	else:
		# stance: keep last planted positions, drift slowly to default
		var def_l := {"x": x - 18.0 * facing, "y": ground_y}
		var def_r := {"x": x + 22.0 * facing, "y": ground_y}
		if plant_l == null:
			plant_l = def_l
		if plant_r == null:
			plant_r = def_r
		var dx_l := absf(float(plant_l["x"]) - float(def_l["x"]))
		var dx_r := absf(float(plant_r["x"]) - float(def_r["x"]))
		var k := 0.14
		plant_l = {"x": float(plant_l["x"]) + (float(def_l["x"]) - float(plant_l["x"])) * k, "y": ground_y}
		plant_r = {"x": float(plant_r["x"]) + (float(def_r["x"]) - float(plant_r["x"])) * k, "y": ground_y}
		if dx_l > 120.0:
			plant_l = def_l
		if dx_r > 120.0:
			plant_r = def_r
		_ik_to("L", plant_l)
		_ik_to("R", plant_r)

func _ik_to(side: String, target: Dictionary) -> void:
	if fk.is_empty():
		return
	if state == "down" or state == "dead":
		return
	var was_air := state == "jump" and jump_phase != "land"
	if was_air and jump_phase != "crouch":
		return # keep authored air legs
	LegIK.apply_leg_ik(pose, fk, side, Vector2(float(target["x"]), float(target["y"])), scale, 1.0)
	# rebuild FK quickly with new leg angles
	var fk2 := SkeletonRig.solve_fk(pose, scale, facing)
	var off_x := x - float(fk2["pos"]["pelvis"].x)
	var off_y := (y - 104.0 * scale + float(pose.get("rootY", 0.0))) - float(fk2["pos"]["pelvis"].y)
	for k in fk2["pos"].keys():
		fk2["pos"][k] = (fk2["pos"][k] as Vector2) + Vector2(off_x, off_y)
	fk2["scale"] = scale
	fk2["facing"] = facing
	fk = fk2

func _aftermath(_dt: float) -> void:
	# sound one-shots are consumed by the match after update
	if sound != "":
		played_sound = sound
		sound = ""

# weapon blade segment in world space (for hit sweeps + trail)
func blade_seg() -> Dictionary:
	var cls := str(weapon_stats["cls"]["id"])
	var reach: float = float(weapon_stats["reach"]) * scale
	var hand: Vector2
	if not fk.is_empty() and (fk["pos"].has("handR") or fk["pos"].has("foreArmR")):
		hand = fk["pos"].get("handR", fk["pos"].get("foreArmR"))
	else:
		hand = Vector2(x, y - 80.0)
	var dir := Vector2(facing, 0.0)
	var hand_tip := hand
	if not fk.is_empty():
		hand_tip = SkeletonRig.bone_tip(fk, "handR")
		var rad := deg_to_rad(float(fk["ang"]["handR"]))
		dir = Vector2(cos(rad), sin(rad))
	if cls == "fists":
		return {"base": hand, "tip": hand + dir * 24.0 * scale}
	var length := reach * (1.05 if cls == "spear" else 0.9)
	return {"base": hand - dir * 8.0, "tip": hand + dir * length}

func prev_blade_seg() -> Dictionary:
	return prev_blade if not prev_blade.is_empty() else blade_seg()

func remember_blade() -> void:
	prev_blade = blade_seg()

# hurtbox for magic / body checks
func torso_box() -> Dictionary:
	for h in hurtboxes:
		if h["part"] == "torso":
			return h
	return {"a": Vector2(x, y - 70.0), "b": Vector2(x, y - 40.0), "r": 22.0, "bonus": 1.0, "part": "torso"}

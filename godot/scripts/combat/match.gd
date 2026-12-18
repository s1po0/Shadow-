# Match orchestration: rounds (best of 3), 60s timer, hit resolution with
# hit-stop / shake / combo / parry, projectiles, KO slow-mo, camera, rendering.
# Port of js/combat/match.js.
class_name Match
extends RefCounted

var hooks: Dictionary = {}
var mode := "campaign"
var difficulty := "normal"
var tutorial := false
var endless := false
var camera := GameCamera.new()
var particles: ParticlePool
var projectiles: ShadowMagic.ProjectilePool
var fighters: Array = []
var brains: Array = []
var state := "intro"   # intro | fight | roundEnd | matchEnd
var state_t := 0.0
var round := 1
var wins := [0, 0]
var timer := 60.0
var dummy_mode := "ai"
var hitstop := 0.0
var time_scale := 1.0
var slow_t := 0.0
var arena: Dictionary
var bg: WorldBackgrounds
var time := 0.0
var paused := false
var stats := {"damage": [0.0, 0.0], "maxCombo": [0, 0], "parries": 0,
	"blocks": 0, "hits": [0, 0], "magicKill": false, "koBy": -1}
var winner := -1
var round_history: Array = []
var player_intent: Dictionary = {}
var auto_block_hold := false
var _tutorial_step := 0
var _tutorial_t := 0.0
var _quality := "high"
var _projectile_seq := 0

func _init(opts: Dictionary = {}) -> void:
	hooks = opts.get("hooks", {})
	mode = str(opts.get("mode", "campaign"))
	difficulty = str(opts.get("difficulty", "normal"))
	tutorial = bool(opts.get("tutorial", false))
	endless = bool(opts.get("endless", false))
	particles = ParticlePool.new(420)
	projectiles = ShadowMagic.ProjectilePool.new(48)
	arena = WorldArenas.get_arena("prologue")
	bg = WorldBackgrounds.new("prologue")

func _hook(name: String, args: Array = []) -> void:
	var h: Variant = hooks.get(name)
	if h is Callable and (h as Callable).is_valid():
		(h as Callable).callv(args)

func setup(fighters_v: Array, arena_id: String = "prologue", ai_profiles: Array = []) -> void:
	fighters = fighters_v
	arena = WorldArenas.get_arena(arena_id)
	bg = WorldBackgrounds.new(str(arena["id"]))
	camera.set_bounds({
		"minX": -float(arena["width"]) / 2.0 + 420.0,
		"maxX": float(arena["width"]) / 2.0 - 420.0,
		"minY": -120.0, "maxY": 60.0,
	})
	camera.base_zoom = 1.0
	camera.x = 0.0
	camera.y = -60.0
	brains = []
	for i in fighters.size():
		var f: Fighter = fighters[i]
		if f.is_player:
			continue
		var def: Variant = ai_profiles[i] if i < ai_profiles.size() else null
		if def == null:
			continue
		var brain: RefCounted
		if bool(def.get("boss", false)):
			brain = BossBrain.make(def, f, fighters[0], difficulty)
		else:
			brain = AIBrain.new({"profile": str(def.get("profile", "rusher")),
				"difficulty": difficulty, "fighter": f, "target": fighters[0]})
		brains.append(brain)
	# face each other
	if fighters.size() >= 2:
		fighters[0].facing = 1
		fighters[1].facing = -1
		fighters[0].reset(-260)
		fighters[1].reset(260)
	state = "intro"
	state_t = 0.0
	timer = 60.0
	round = 1
	wins = [0, 0]
	_hook("announce", [_round_n(1), 1.1])
	Synth.sfx("roundWin")

func _round_n(n: int) -> String:
	return I18n.t("fight.roundN").replace("{n}", str(n))

func set_quality(q: String) -> void:
	_quality = q
	if bg.has_method("set_quality"):
		bg.set_quality(q)
	particles.clear()

# ---------- update ----------
func update(dt: float, intents: Array = []) -> void:
	if paused:
		return
	time += dt
	# hitstop freeze
	if hitstop > 0.0:
		hitstop -= dt
		camera.update(dt)
		return
	# slow motion (KO finisher)
	if slow_t > 0.0:
		slow_t -= dt
		time_scale = 0.28
	else:
		time_scale = 1.0
	var sdt := dt * time_scale
	state_t += sdt

	camera.update(sdt)
	particles.update(sdt)
	projectiles.update(sdt)
	_update_projectiles(sdt)

	# brains (skipped while the training dummy is overridden)
	if not (mode == "training" and dummy_mode != "ai"):
		for b in brains:
			b.update(sdt)

	# fighters
	for i in fighters.size():
		var f: Fighter = fighters[i]
		f.remember_blade()
		var intent: Dictionary = intents[i] if i < intents.size() and intents[i] is Dictionary else {}
		if mode == "training" and i == 1 and dummy_mode != "ai":
			intent = _dummy_intent()
		f.update(sdt, self, intent)
		if f.played_sound != "":
			Synth.sfx(f.played_sound)
			f.played_sound = ""
		if not f.pending_swing.is_empty():
			_resolve_swing(f, f.pending_swing)
			f.pending_swing = {}
		if f.pending_throw:
			f.pending_throw = false
			_spawn_knife(f)
		# clamp inside arena + wall splat when knocked into the boundary
		var half := float(arena["width"]) / 2.0 - 40.0
		var raw_x := f.x
		f.x = clampf(f.x, -half, half)
		if raw_x != f.x and f.state == "hitstun" and absf(f.vx) > 130.0 and \
				signf(f.vx) == signf(raw_x) and f._wall_cd <= 0.0:
			f._wall_cd = 0.9
			f.hitstun_t = maxf(f.hitstun_t, 0.16)
			f.vx = -signf(raw_x) * 90.0 # bounce off the wall
			hitstop = maxf(hitstop, 0.07)
			camera.shake(9.0, atan2(0.0, -signf(raw_x)))
			particles.dust(f.x, f.y - 50.0, 8, -signf(raw_x))
			particles.sparks(f.x, f.y - 50.0, 7, "255,200,140")
			Synth.sfx("clang")
			Synth.vibrate(24)
		_auto_face(f)
		# footstep particles
		if f.state == "walk" and f.grounded and randf() < 0.12:
			particles.dust(f.x, f.y, 1, -signf(f.vx if f.vx != 0.0 else float(f.facing)) * 0.4)
	_separate()

	# training dojo: regenerating HP
	if mode == "training":
		for f2 in fighters:
			var ff: Fighter = f2
			if not ff.dead and ff.hp < ff.max_hp and ff.state != "hitstun" and ff.state != "down":
				ff.hp = minf(ff.max_hp, ff.hp + 30.0 * sdt)

	_state_machine(sdt)
	_tutorial(sdt)

# always face the opponent when grounded & actionable (no walking past)
func _auto_face(f: Fighter) -> void:
	if not f.grounded or f.dead:
		return
	var foe: Fighter = fighters[1 - f.team]
	if foe == null or foe.dead:
		return
	var st := f.state
	if st != "idle" and st != "walk" and st != "crouch" and st != "block":
		return
	var want := 1 if foe.x >= f.x else -1
	if want == f.facing:
		return
	if st == "walk":
		f.facing = want # smooth flip while stepping
		f.plant_l = null
		f.plant_r = null
	else:
		f.face_towards(foe.x)

# keep fighters from overlapping: simple body separation
func _separate() -> void:
	if fighters.size() < 2:
		return
	var a: Fighter = fighters[0]
	var b: Fighter = fighters[1]
	if a.dead or b.dead:
		return
	var min_d := 52.0 * (a.scale + b.scale) / 2.0
	var dx := b.x - a.x
	var d := absf(dx)
	if d < min_d and d > 0.001:
		var push := (min_d - d) / 2.0
		var s := signf(dx)
		var a_half := float(arena["width"]) / 2.0 - 40.0
		a.x = clampf(a.x - s * push, -a_half, a_half)
		b.x = clampf(b.x + s * push, -a_half, a_half)

func _state_machine(dt: float) -> void:
	match state:
		"intro":
			if state_t > 1.15:
				state = "fight"
				state_t = 0.0
				_hook("announce", [I18n.t("fight.fight"), 0.9])
				Synth.sfx("select")
		"fight":
			if not endless and mode != "training":
				timer -= dt
				if timer <= 0.0:
					timer = 0.0
					_time_up()
					return
			var a: Fighter = fighters[0]
			var b: Fighter = fighters[1]
			if a.dead or b.dead:
				var w := 1 if a.dead else 0
				_round_ko(w)
		"roundEnd":
			if state_t > 2.1:
				if int(wins[0]) >= 2 or int(wins[1]) >= 2 or endless or mode == "training":
					if mode == "training":
						_training_reset()
						return
					_end_match(0 if int(wins[0]) >= 2 else 1)
				else:
					round += 1
					_start_round()
		"matchEnd":
			pass

func _start_round() -> void:
	var a: Fighter = fighters[0]
	var b: Fighter = fighters[1]
	a.reset(-260)
	b.reset(260)
	a.facing = 1
	b.facing = -1
	projectiles.clear()
	state = "intro"
	state_t = 0.0
	timer = 60.0
	_hook("announce", [_round_n(round), 1.1])
	Synth.sfx("roundWin")

# training dummy: ai | stand | block | crouch | attack
func _dummy_intent() -> Dictionary:
	var i := {"moveX": 0.0, "jump": false, "crouch": false, "block": false,
		"attack": "", "magic": "", "ranged": false, "dash": 0}
	match dummy_mode:
		"block":
			i["block"] = true
		"crouch":
			i["crouch"] = true
		"attack":
			if fposmod(time, 1.4) < 1.0 / 60.0:
				i["attack"] = "punch"
		_:
			pass
	return i

func _training_reset() -> void:
	var a: Fighter = fighters[0]
	var b: Fighter = fighters[1]
	a.hp = a.max_hp
	b.hp = b.max_hp
	a.reset(-260)
	b.reset(260)
	a.facing = 1
	b.facing = -1
	projectiles.clear()
	state = "intro"
	state_t = 0.0
	_hook("announce", [I18n.t("fight.training"), 1.0])

func _time_up() -> void:
	var a: Fighter = fighters[0]
	var b: Fighter = fighters[1]
	var fa := a.hp / a.max_hp
	var fb := b.hp / b.max_hp
	var w := 0 if fa >= fb else 1
	_hook("announce", [I18n.t("hud.timeup"), 1.3])
	Synth.sfx("roundWin" if fa >= fb else "roundLose")
	_award_round(w)

func _round_ko(w: int) -> void:
	var loser: Fighter = fighters[1 - w]
	if loser.dead and slow_t <= 0.0 and state == "fight":
		slow_t = 0.9
		var wf: Fighter = fighters[w]
		var lf: Fighter = fighters[1 - w]
		camera.shake(18.0, atan2(lf.y - wf.y, lf.x - wf.x))
		hitstop = 0.12
		_hook("announce", [I18n.t("hud.ko"), 1.4])
		Synth.sfx("ko")
		Synth.vibrate(3) # pattern [40,60,80] approximated by 3 pulses
		particles.shadow_burst(loser.x, loser.y - 70.0, 20, "60,40,120")
		# slow only on match point
		if int(wins[w]) >= 1:
			slow_t = 1.4
		_award_round(w)
		state = "roundEnd"
		state_t = 0.0
	elif state == "fight" and not loser.dead:
		pass
	elif state == "fight":
		state = "roundEnd"
		state_t = 0.0

func _award_round(w: int) -> void:
	if state != "fight":
		return
	wins[w] = int(wins[w]) + 1
	round_history.append({"round": round, "winner": w,
		"elapsed": snappedf(60.0 - timer, 0.1)})
	if not endless and mode != "training":
		_hook("announce", [I18n.t("hud.win") if w == 0 else I18n.t("hud.lose"), 1.6])
		Synth.sfx("roundWin" if w == 0 else "roundLose")

func _end_match(w: int) -> void:
	state = "matchEnd"
	winner = w
	var h: Variant = hooks.get("onMatchEnd")
	if h is Callable and (h as Callable).is_valid():
		(h as Callable).call({
			"winner": w,
			"wins": wins.duplicate(),
			"stats": stats,
			"rounds": round_history.duplicate(),
		})

# ---------- combat resolution ----------
func _resolve_swing(f: Fighter, def: Dictionary) -> void:
	var target: Fighter = fighters[1 - f.team]
	if target == null or target.dead:
		return
	var sweep := HitGeom.make_sweep(f.prev_blade_seg(), f.blade_seg())
	var box: Variant = HitGeom.first_hit(sweep, target.hurtboxes)
	if box == null:
		return
	f.attack_hit = true
	_apply_hit(f, target, def, box)

func _apply_hit(attacker: Fighter, target: Fighter, def: Dictionary, box: Dictionary) -> void:
	var head_hit: bool = box["part"] == "head"
	var dmg: float = float(def["damage"]) * (float(attacker.weapon_stats["dmg"]) / 10.0 if attacker.weapon_stats != null else 1.0)
	# damage scaling on long combos
	var scale_v := maxf(0.5, 1.0 - float(attacker.combo_count) * 0.07)
	var result := target.take_hit({
		"dmg": dmg * scale_v,
		"fromX": attacker.x,
		"kind": str(def.get("kind", "strike")),
		"knockdown": bool(def.get("knockdown", false)),
		"launch": str(def.get("kind", "strike")) == "launch",
		"headHit": head_hit,
		"attacker": attacker,
	})
	var hx := (attacker.x + target.x) / 2.0
	var hy := target.y - 70.0

	if bool(result.get("whiffed", false)):
		return # dodged / invulnerable: attack passes through
	if bool(result.get("parried", false)):
		stats["parries"] = int(stats["parries"]) + 1
		if attacker.team == 0:
			_hook("onParry")
		# stun attacker briefly
		attacker.anim.play("hit_light", 3)
		attacker.set_state("hitstun")
		attacker.hitstun_t = 0.45
		attacker.vx = (-1.0 if attacker.x < target.x else 1.0) * 200.0
		_hook("announce", [I18n.t("hud.perfect"), 0.9])
		Synth.sfx("parry")
		camera.shake(8.0, atan2(attacker.y - target.y, attacker.x - target.x))
		hitstop = 0.09
		particles.sparks(hx, hy, 14, "160,240,255")
		Synth.vibrate(30)
		return
	if bool(result.get("blocked", false)):
		stats["blocks"] = int(stats["blocks"]) + 1
		Synth.sfx("clang" if randf() < 0.4 else "block")
		camera.shake(4.0, atan2(target.y - attacker.y, target.x - attacker.x))
		hitstop = 0.05
		particles.sparks(hx, hy, 6, "200,210,255")
		if bool(result.get("guardBreak", false)):
			_hook("announce", [I18n.t("hud.guardBreak"), 1.0])
			Synth.sfx("hitHeavy")
			camera.shake(12.0, atan2(target.y - attacker.y, target.x - attacker.x))
		Synth.vibrate(20)
		# combo reset on block
		attacker.combo_count = 0
		return
	# clean hit
	var is_head: bool = bool(result.get("headHit", false))
	var heavy := float(def["damage"]) >= 12.0
	Synth.sfx("hitHeavy" if heavy else "hit")
	Synth.vibrate(3 if heavy else 1)
	camera.shake(minf(16.0, 4.0 + float(def["damage"]) * 0.6),
		atan2(target.y - attacker.y, target.x - attacker.x))
	hitstop = minf(0.14, 0.05 + float(def["damage"]) * 0.004)
	particles.hit_flash(hx, hy, 12 if heavy else 8)
	particles.sparks(hx, hy, 14 if heavy else 8, "255,240,180" if is_head else "255,160,90")
	particles.slash(hx, hy - 4.0,
		atan2(target.y - attacker.y, target.x - attacker.x),
		"255,170,100" if heavy else "255,230,190")
	attacker.combo_count += 1
	attacker.combo_timer = 1.3
	target.combo_count = 0
	var ci := attacker.team
	var hits: Array = stats["hits"]
	hits[ci] = int(hits[ci]) + 1
	var dmg_arr: Array = stats["damage"]
	dmg_arr[ci] = float(dmg_arr[ci]) + float(result["dealt"])
	var mc: Array = stats["maxCombo"]
	mc[ci] = maxi(int(mc[ci]), attacker.combo_count)
	if attacker.combo_count >= 3:
		_hook("onCombo", [attacker.combo_count, attacker])
	# energy & rage gain handled in take_hit
	if target.dead:
		stats["koBy"] = attacker.team
		if attacker.team == 0:
			_hook("onKO")

func _spawn_knife(f: Fighter) -> void:
	var dir := f.facing
	var blade := f.blade_seg()
	projectiles.spawn({
		"kind": "knife", "x": (blade["tip"] as Vector2).x, "y": (blade["tip"] as Vector2).y,
		"vx": dir * 780.0, "vy": -60.0, "r": 8.0,
		"dmg": 8.0 + (float(f.weapon_stats["item"]["damage"]) * 0.3 if f.weapon_stats != null else 0.0),
		"owner": f, "team": f.team, "color": "#dfe6ff", "life": 1.6,
		"angle": 0.0, "spin": dir * 18.0,
	})
	Synth.sfx("throwKnife")

func cast_spell_now(caster: Fighter, spell_id: String) -> void:
	var target: Fighter = fighters[1 - caster.team]
	if target == null:
		return
	var sp: Dictionary = ShadowMagic.SPELLS[spell_id]
	ShadowMagic.cast_spell(spell_id, caster, target, projectiles,
		func(n: String) -> void: Synth.sfx(n))
	if spell_id == "sp_rage":
		Synth.sfx("rage")
		camera.shake(14.0)
		particles.shadow_burst(caster.x, caster.y - 70.0, 18, "255,60,60")
		caster.rage = 0.0
		if caster.team == 0:
			_hook("onRage")
	elif str(sp["kind"]) == "strike":
		particles.lightning_fx(target.x, 0.0, 560.0)
	if caster.team == 0:
		_hook("onSpell", [spell_id])

func _update_projectiles(dt: float) -> void:
	for p in projectiles.items:
		if not bool(p["active"]):
			continue
		var target: Fighter = fighters[1 - int(p["team"])]
		var kind := str(p["kind"])
		if kind == "ring":
			p["r"] = float(p["r"]) + float(p.get("grow", 400.0)) * dt
			if target != null and not bool(p["hitSet"].get(target, false)) and not target.dead:
				if HitGeom.ring_hits_box(float(p["x"]), float(p["y"]), float(p["r"]), 40.0, target.torso_box()):
					p["hitSet"][target] = true
					_proj_hit(p, target, {})
			continue
		if kind == "strike":
			p["warn"] = float(p.get("warn", 0.0)) - dt
			if float(p["warn"]) <= 0.0 and not bool(p["hitSet"].get("go", false)):
				p["hitSet"]["go"] = true
				particles.lightning_fx(float(p["x"]), 0.0, 560.0)
				Synth.sfx("lightning")
				camera.shake(10.0, PI / 2.0)
			if float(p["warn"]) <= 0.0 and target != null and not bool(p["hitSet"].get(target, false)) and not target.dead:
				if absf(target.x - float(p["x"])) < float(p["r"]) and \
						absf((target.y - 70.0) - (float(p.get("y0", -560.0)) + 280.0)) < 320.0:
					p["hitSet"][target] = true
					_proj_hit(p, target, {})
			continue
		if kind == "clone":
			p["spawnT"] = float(p.get("spawnT", 0.0)) - dt
			if float(p["spawnT"]) <= 0.0 and target != null:
				var dx := target.x - float(p["x"])
				p["vx"] = signf(dx) * absf(float(p["vx"]) if float(p["vx"]) != 0.0 else 380.0)
				if absf(dx) < 40.0 and not bool(p["hitSet"].get(target, false)) and not target.dead:
					p["hitSet"][target] = true
					_proj_hit(p, target, {})
					p["active"] = false
			continue
		# knife / wave: moving capsule
		if target != null and not bool(p["hitSet"].get(target, false)) and not target.dead:
			var a := Vector2(float(p["x"]) - float(p["vx"]) * 0.02, float(p["y"]) - float(p["vy"]) * 0.02)
			var b := Vector2(float(p["x"]), float(p["y"]))
			var rr: float = float(p["r"]) * 0.6 if kind == "wave" else float(p["r"])
			for box in target.hurtboxes:
				if HitGeom.capsule_hits_box(a, b, rr, box):
					p["hitSet"][target] = true
					_proj_hit(p, target, box)
					if kind == "knife":
						p["active"] = false
					break
		if kind == "wave" and randf() < 0.5:
			particles.flame_fx(float(p["x"]), float(p["y"]), int(signf(float(p["vx"]))) if float(p["vx"]) != 0.0 else 1)
		if kind == "knife":
			p["angle"] = float(p["angle"]) + float(p.get("spin", 0.0)) * dt

func _proj_hit(p: Dictionary, target: Fighter, box: Dictionary) -> void:
	var result := target.take_hit({
		"dmg": float(p["dmg"]), "fromX": float(p["x"]), "kind": "strike",
		"attacker": p.get("owner"), "canBlock": true,
		"headHit": box.get("part", "") == "head" if not box.is_empty() else false,
	})
	if bool(result.get("whiffed", false)):
		return
	if bool(result.get("parried", false)):
		Synth.sfx("parry")
		_hook("announce", [I18n.t("hud.perfect"), 0.8])
		return
	if bool(result.get("blocked", false)):
		Synth.sfx("block")
		return
	Synth.sfx("knifeHit" if str(p["kind"]) == "knife" else "hit")
	camera.shake(6.0, atan2(target.y - float(p["y"]), target.x - float(p["x"])))
	particles.hit_flash(target.x, target.y - 70.0, 7)
	var owner: Variant = p.get("owner")
	if owner != null:
		owner.combo_count += 1
		owner.combo_timer = 1.3
		var hits2: Array = stats["hits"]
		hits2[owner.team] = int(hits2[owner.team]) + 1
		var dmg2: Array = stats["damage"]
		dmg2[owner.team] = float(dmg2[owner.team]) + float(result["dealt"])
	if target.dead and owner != null and owner.team == 0:
		if str(p["kind"]) != "knife":
			stats["magicKill"] = true # spell KO (ach: magicKill)
		_hook("onKO")

# footstep hook (called by Fighter during walks)
func emit_footstep(fx: float, fy: float) -> void:
	particles.dust(fx, fy, 1, 0.0)
	Synth.sfx("footstep")

# ---------- tutorial ----------
func _tutorial(dt: float) -> void:
	if not tutorial or state != "fight":
		return
	_tutorial_t += dt
	var steps := [
		[0.5, "tutorial.move", 6],
		[8.0, "tutorial.block", 7],
		[18.0, "tutorial.magic", 7],
		[28.0, "tutorial.win", 6],
	]
	if _tutorial_step < steps.size():
		var at: float = steps[_tutorial_step][0]
		var key: String = steps[_tutorial_step][1]
		var dur: int = steps[_tutorial_step][2]
		if _tutorial_t >= at:
			_hook("tip", [I18n.t(key), dur])
			_tutorial_step += 1

func dispose() -> void:
	particles.clear()
	projectiles.clear()
	fighters = []
	brains = []

# ---------- render (screen-space bg + world-space fight) ----------
func render(ci: CanvasItem, view_w: float, view_h: float, dt: float, _alpha: float) -> void:
	# background in screen space
	bg.draw(ci, camera.x, camera.y, view_w, view_h, dt)

	# world space transform (mirrors camera.apply in JS)
	var sc := camera.view_scale(view_w, view_h)
	var origin := Vector2(view_w * 0.5 - camera.x * sc + camera.ox,
		view_h * 0.5 - camera.y * sc + camera.oy)
	ci.draw_set_transform(origin, 0.0, Vector2(sc, sc))
	var half_w := view_w * 0.5 / sc
	WorldArenas.draw_ground(ci, arena, camera.x, half_w)
	WorldArenas.draw_torches(ci, arena, time)

	# ground shadows
	for f in fighters:
		var ff: Fighter = f
		WorldArenas.draw_fighter_shadow(ci, ff.x, ff.y, 46.0 * ff.scale, 0.3 if ff.dead else 0.5)

	# fighters
	for f in fighters:
		FighterRenderer.draw_fighter(ci, f, {"quality": _quality})

	_draw_projectiles(ci)
	particles.draw(ci, _quality)

	# reset + vignette + cinematic grade
	ci.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	bg.draw_vignette(ci, view_w, view_h)
	if _quality != "low":
		ci.draw_rect(Rect2(0, 0, view_w, view_h), Color(0.68, 0.75, 0.91, 0.14), true)
	# hitstop flash
	if hitstop > 0.06:
		ci.draw_rect(Rect2(0, 0, view_w, view_h), Color(1, 1, 1, 0.12), true)

func _draw_projectiles(ci: CanvasItem) -> void:
	for p in projectiles.items:
		if not bool(p["active"]):
			continue
		var kind := str(p["kind"])
		var col := Color.html(str(p["color"]))
		var px: float = p["x"]
		var py: float = p["y"]
		match kind:
			"ring":
				ci.draw_arc(Vector2(px, py), float(p["r"]), 0.0, TAU, 44, col, 8.0)
				ci.draw_arc(Vector2(px, py), float(p["r"]), 0.0, TAU, 44,
					Color(col.r, col.g, col.b, 0.3), 20.0)
			"strike":
				var warn: float = p.get("warn", 0.0)
				if warn > 0.0:
					# dashed ellipse warning
					var r: float = p["r"]
					for i in 14:
						var a0 := i * TAU / 14.0
						ci.draw_arc(Vector2(px, 0.0), r, a0, a0 + TAU / 28.0, 6,
							Color(0.78, 0.9, 1.0, 0.8), 3.0)
				else:
					ci.draw_line(Vector2(px, -560.0), Vector2(px, 0.0),
						Color(0.92, 1.0, 1.0), 10.0)
					DrawX.radial(ci, Vector2(px, -280.0), 40.0,
						Color(0.81, 0.91, 1.0, 0.5), Color(0.81, 0.91, 1.0, 0.0))
			"clone":
				var alpha := 0.4 if float(p.get("spawnT", 0.0)) > 0.0 else 0.85
				var body := Color(0.04, 0.04, 0.06, alpha)
				var body_pts := PackedVector2Array()
				for i in 18:
					var ea := i * TAU / 18.0
					body_pts.append(Vector2(px + cos(ea) * 22.0, py - 70.0 + sin(ea) * 56.0))
				ci.draw_colored_polygon(body_pts, body)
				body_pts.append(body_pts[0])
				ci.draw_polyline(body_pts, col, 3.0)
				ci.draw_circle(Vector2(px, py - 132.0), 15.0, body)
				ci.draw_arc(Vector2(px, py - 132.0), 15.0, 0.0, TAU, 20, col, 3.0)
			"wave":
				var tex := DrawX.radial_tex(96, Color(1.0, 0.95, 0.82), Color(col.r, col.g, col.b, 0.0))
				ci.draw_texture_rect(tex, Rect2(px - float(p["r"]), py - float(p["r"]) * 1.3,
					float(p["r"]) * 2.0, float(p["r"]) * 2.6), false)
			"knife":
				ci.draw_set_transform(Vector2(px, py), float(p.get("angle", 0.0)), Vector2.ONE)
				var knife := PackedVector2Array([
					Vector2(10, 0), Vector2(-6, 4), Vector2(-3, 0), Vector2(-6, -4)])
				ci.draw_colored_polygon(knife, Color("dfe6ff"))
				knife.append(knife[0])
				ci.draw_polyline(knife, Color("8aa0ff"), 1.5)
				ci.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
			_:
				pass

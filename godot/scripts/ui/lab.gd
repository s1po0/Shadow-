# Animation Lab (debug): pick weapon, animation; loop + slow-mo;
# overlays: skeleton, hitboxes (red), hurtboxes (blue), frame counter.
# Port of js/ui/lab.js.
class_name AnimationLab
extends RefCounted

var fighter: Fighter = null
var weapon_id := "w_sword_1"
var move_id := "punch_light"
var speed := 1.0
var loop := true
var show_skel := false
var show_hit := false
var show_hurt := false
var running := false
var view_h := 720.0
var on_exit: Callable = Callable()

func enter() -> void:
	running = true
	_make_fighter()

func exit() -> void:
	running = false

func _make_fighter() -> void:
	var item: Dictionary = WeaponRig.weapon_items()[0]
	for w in WeaponRig.weapon_items():
		if str(w["id"]) == weapon_id:
			item = w
			break
	fighter = Fighter.new({"x": 0, "team": 0, "scale": 1.0, "name": "Lab",
		"weaponItem": item, "color": "#ff7a2f", "isPlayer": false})
	fighter.armor_tier = "none"
	_play()

func _play() -> void:
	var f := fighter
	f.reset(0.0)
	f.set_state("attack")
	f.attack_id += 1
	f.attack_hit = false
	f.anim.play(move_id, {"blend": 1.0, "speed": speed})

func update(dt: float) -> void:
	if not running or fighter == null:
		return
	var f := fighter
	f.scale = minf(view_h / 560.0, 1.6)
	f.remember_blade()
	f.update(dt, {"autoBlockHold": false}, {"moveX": 0.0, "jump": false, "crouch": false,
		"block": false, "attack": "", "magic": "", "ranged": false, "dash": 0})
	f.anim.speed = speed
	if f.anim.done and loop:
		_play()

# ---------- draw ----------
func draw(ctx: UICtx) -> String:
	var vw := ctx.w
	view_h = ctx.h
	var gy := view_h * 0.82
	# backdrop
	var grad := DrawX.gradient_stops(4, int(view_h),
		PackedColorArray([Color("0c0c18"), Color("141428")]), PackedFloat32Array([0.0, 1.0]))
	ctx.ci.draw_texture_rect(grad, Rect2(0, 0, vw, view_h), false)
	# grid + ground
	for x in range(0, int(vw), 40):
		ctx.ci.draw_line(Vector2(x, 0), Vector2(x, view_h), Color(1, 1, 1, 0.05), 1.0)
	for y in range(0, int(view_h), 40):
		ctx.ci.draw_line(Vector2(0, y), Vector2(vw, y), Color(1, 1, 1, 0.05), 1.0)
	ctx.ci.draw_line(Vector2(0, gy), Vector2(vw, gy), Color(1, 1, 1, 0.2), 2.0)

	# toolbar
	var bar := Rect2(0, 0, vw, 54.0)
	ctx.ci.draw_rect(bar, Color(0.05, 0.05, 0.1, 0.95))
	ctx.label(I18n.t("lab.title"), Vector2(14, 34), 20.0, Color(1.0, 0.6, 0.29))
	# weapon chips (subset: cycle via buttons)
	var weapons := WeaponRig.weapon_items()
	var w_idx := 0
	for i in weapons.size():
		if str(weapons[i]["id"]) == weapon_id:
			w_idx = i
			break
	if ctx.button("lab_wprev", Rect2(210, 8, 44, 38), "◀", false, true):
		w_idx = (w_idx - 1 + weapons.size()) % weapons.size()
		weapon_id = str(weapons[w_idx]["id"])
		Synth.sfx("ui")
		_make_fighter()
	ctx.label(str(weapons[w_idx]["name"]), Vector2(262, 34), 16.0, Color(0.9, 0.9, 0.96))
	if ctx.button("lab_wnext", Rect2(430, 8, 44, 38), "▶", false, true):
		w_idx = (w_idx + 1) % weapons.size()
		weapon_id = str(weapons[w_idx]["id"])
		Synth.sfx("ui")
		_make_fighter()
	# anim cycle
	var defs := Poses.get_move_defs()
	var move_keys := defs.keys()
	var m_idx := maxi(0, move_keys.find(move_id))
	if ctx.button("lab_aprev", Rect2(500, 8, 44, 38), "◀", false, true):
		m_idx = (m_idx - 1 + move_keys.size()) % move_keys.size()
		move_id = str(move_keys[m_idx])
		Synth.sfx("ui")
		_play()
	ctx.label(move_id, Vector2(552, 34), 15.0, Color(0.85, 0.87, 0.95))
	if ctx.button("lab_anext", Rect2(760, 8, 44, 38), "▶", false, true):
		m_idx = (m_idx + 1) % move_keys.size()
		move_id = str(move_keys[m_idx])
		Synth.sfx("ui")
		_play()
	# speed chips
	var speeds := [1.0, 0.5, 0.25]
	var labels := ["1x", "0.5x", "0.25x"]
	for i in 3:
		if ctx.button("lab_sp%d" % i, Rect2(830 + i * 66, 8, 60, 38), labels[i], absf(speed - speeds[i]) < 0.01, true):
			speed = speeds[i]
			if fighter != null:
				fighter.anim.speed = speed
			Synth.sfx("ui")
	# toggles
	var tx := 1040.0
	for tdef in [["lab.loop", "loop"], ["lab.skeleton", "show_skel"],
			["lab.hitboxes", "show_hit"], ["lab.hurtboxes", "show_hurt"]]:
		var on: bool = bool(get(tdef[1]))
		if ctx.button("lab_t_" + str(tdef[1]), Rect2(tx, 8, 110, 38), I18n.t(str(tdef[0])), on, true):
			set(tdef[1], not on)
			Synth.sfx("ui")
		tx += 116.0
	if ctx.button("lab_exit", Rect2(vw - 116, 8, 104, 38), I18n.t("lab.exit"), false, true):
		Synth.sfx("uiBack")
		if on_exit.is_valid():
			on_exit.call()

	# fighter (anchored: translate to ground line)
	var f := fighter
	if f != null:
		ctx.ci.draw_set_transform(Vector2(vw * 0.5, gy), 0.0, Vector2.ONE)
		FighterRenderer.draw_fighter(ctx.ci, f, {"quality": "high"})
		ctx.ci.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
		# overlays
		if f.fk != null and show_skel:
			_draw_skeleton(ctx, f)
		if show_hurt:
			_draw_hurt(ctx, f)
		if show_hit:
			_draw_hit(ctx, f)
		# frame readout
		ctx.label("%s %d / %d · %s%s" % [I18n.t("lab.frames"), int(f.anim.frame),
			int(f.anim.total_frames()), f.anim.move_id,
			" · ACTIVE" if f.anim.in_active() else ""],
			Vector2(14, view_h - 16), 15.0, Color(0.48, 0.94, 0.75))
	return ""

func _draw_skeleton(ctx: UICtx, f: Fighter) -> void:
	var fk: Dictionary = f.fk
	var col := Color(0.48, 0.94, 0.75)
	for n in fk["pos"].keys():
		var p: Vector2 = fk["pos"][n]
		ctx.ci.draw_circle(p, 3.0, col)
		var rad := deg_to_rad(float(fk["ang"].get(n, 0.0)))
		var length := float(fk.get("scale", 1.0)) * 30.0
		ctx.ci.draw_line(p, p + Vector2(cos(rad), sin(rad)) * length, col, 2.0)

func _draw_hurt(ctx: UICtx, f: Fighter) -> void:
	var col := Color(0.31, 0.55, 1.0, 0.9)
	for b in f.hurtboxes:
		ctx.ci.draw_arc(b["a"], b["r"], 0.0, TAU, 20, col, 2.0)
		ctx.ci.draw_arc(b["b"], b["r"], 0.0, TAU, 20, col, 2.0)
		ctx.ci.draw_line(b["a"], b["b"], col, 2.0)

func _draw_hit(ctx: UICtx, f: Fighter) -> void:
	var blade := f.blade_seg()
	ctx.ci.draw_line(blade["base"], blade["tip"], Color(1.0, 0.24, 0.24, 0.95), 14.0)
	var def = f.anim.get_def()
	if def != null and f.anim.in_active():
		ctx.ci.draw_arc(blade["base"], float(def.get("reach", 90.0)) * f.scale,
			-0.7, 0.7, 12, Color(1.0, 0.24, 0.24, 0.95), 2.0)

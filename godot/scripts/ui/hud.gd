# Fight HUD: health/energy/rage/guard bars, round pips, timer,
# combo counter, announcements, tutorial tips, pause + touch controls.
# Port of js/ui/hud.js as an immediate-mode drawer.
class_name FightHUD
extends RefCounted

var visible := false
var names := ["PLAYER", "FOE"]
var ghost := [100.0, 100.0]
var ghost_t := [0.0, 0.0]
var combo_n := 0
var combo_enemy := false
var combo_t := 0.0
var combo_pop := 0.0
var announce_text := ""
var announce_t := 0.0
var announce_max := 1.4
var tip_text := ""
var tip_t := 0.0
var pause_rect := Rect2()
var touch_rects := {}   # action -> Rect2
var on_pause: Callable = Callable()
var on_touch: Callable = Callable()   # func(action: String) -> void
var _touching := ""    # active touch id

func show_hud() -> void:
	visible = true

func hide_hud() -> void:
	visible = false

func set_names(a: String, b: String) -> void:
	names = [a, b]

func update(dt: float, f0: Fighter, f1: Fighter, timer: float, wins: Array) -> void:
	var h0 := maxf(0.0, f0.hp / f0.max_hp * 100.0)
	var h1 := maxf(0.0, f1.hp / f1.max_hp * 100.0)
	for i in 2:
		var hh := h0 if i == 0 else h1
		if hh < float(ghost[i]):
			ghost_t[i] += dt
			if float(ghost_t[i]) > 0.35:
				ghost[i] = float(ghost[i]) + (hh - float(ghost[i])) * minf(1.0, dt * 5.0)
		else:
			ghost[i] = hh
			ghost_t[i] = 0.0
	# combo counter (screen centre) — pops on every new hit, either side
	var c0: bool = f0.combo_count >= 2 and f0.combo_timer > 0.0
	var c1: bool = f1.combo_count >= 2 and f1.combo_timer > 0.0
	if c0 or c1:
		var n := f0.combo_count if c0 else f1.combo_count
		var enemy := not c0
		if n != combo_n or enemy != combo_enemy:
			combo_n = n
			combo_enemy = enemy
			combo_pop = 0.35
			combo_t = 1.2
	else:
		combo_n = 0
		combo_enemy = false
	combo_pop = maxf(0.0, combo_pop - dt)
	combo_t = maxf(0.0, combo_t - dt)
	announce_t = maxf(0.0, announce_t - dt)
	tip_t = maxf(0.0, tip_t - dt)

func announce(text: String, dur := 1.4) -> void:
	announce_text = text
	announce_t = dur
	announce_max = dur

func tip(text: String, dur := 5.0) -> void:
	tip_text = text
	tip_t = dur

func flash_combo(n: int, enemy: bool) -> void:
	combo_n = n
	combo_enemy = enemy
	combo_pop = 0.35
	combo_t = 1.2

func combo_label() -> String:
	return "%d %s!" % [combo_n, I18n.t("hud.combo")]

# ---------- draw (called each frame during fight) ----------
func draw(ctx: UICtx, f0: Fighter, f1: Fighter, timer: float, wins: Array) -> void:
	if not visible:
		return
	var w := ctx.w
	_draw_side(ctx, 0, f0, float(wins[0]), false)
	_draw_side(ctx, 1, f1, float(wins[1]), true)
	# centre: timer + round pips
	ctx.font.size = 44
	var tstr := str(int(ceilf(maxf(0.0, timer))))
	var tw := ctx.font.get_string_size(tstr, HORIZONTAL_ALIGNMENT_CENTER, -1, 44).x
	ctx.ci.draw_string(ctx.font, Vector2((w - tw) * 0.5, 56.0), tstr,
		HORIZONTAL_ALIGNMENT_LEFT, -1, 44, Color(0.95, 0.96, 1.0))
	# pips under timer
	var pip_y := 70.0
	var cx := w * 0.5
	for side in 2:
		for k in 2:
			var on := int(wins[side]) >= k + 1
			var px := cx + (-34.0 if side == 0 else 14.0) + k * 20.0
			var col := Color(1.0, 0.824, 0.478) if on else Color(0.3, 0.3, 0.4, 0.5)
			ctx.ci.draw_circle(Vector2(px, pip_y), 6.0, col)
	# combo counter (screen centre)
	if combo_n >= 2 and combo_t > 0.0:
		var scale := 1.0 + combo_pop * 1.6
		var size := (34.0 if combo_n < 7 else 44.0) * scale
		var col2 := Color(1.0, 0.824, 0.478) if combo_n >= 7 else (Color(1.0, 0.55, 0.3) if combo_n >= 4 else Color(0.95, 0.95, 1.0))
		if combo_enemy:
			col2 = Color(1.0, 0.42, 0.42)
		ctx.font.size = int(size)
		var lbl := combo_label()
		var lw := ctx.font.get_string_size(lbl, HORIZONTAL_ALIGNMENT_CENTER, -1, int(size)).x
		ctx.ci.draw_string(ctx.font, Vector2((w - lw) * 0.5 + 2, 208.0 + 2), lbl,
			HORIZONTAL_ALIGNMENT_LEFT, -1, int(size), Color(0, 0, 0, 0.7))
		ctx.ci.draw_string(ctx.font, Vector2((w - lw) * 0.5, 208.0), lbl,
			HORIZONTAL_ALIGNMENT_LEFT, -1, int(size), col2)
	# announcement (fight intro / round / KO)
	if announce_t > 0.0:
		var a := minf(1.0, announce_t / maxf(0.2, announce_max * 0.35))
		var asize := 52.0 + (1.0 - a) * 8.0
		ctx.font.size = int(asize)
		var aw := ctx.font.get_string_size(announce_text, HORIZONTAL_ALIGNMENT_CENTER, -1, int(asize)).x
		var ax := (w - aw) * 0.5
		ctx.ci.draw_string(ctx.font, Vector2(ax + 3, 300.0 + 3), announce_text,
			HORIZONTAL_ALIGNMENT_LEFT, -1, int(asize), Color(0, 0, 0, 0.75))
		ctx.ci.draw_string(ctx.font, Vector2(ax, 300.0), announce_text,
			HORIZONTAL_ALIGNMENT_LEFT, -1, int(asize), Color(1.0, 0.9, 0.75, a))
	# tutorial tip
	if tip_t > 0.0:
		ctx.font.size = 20
		var twd := ctx.font.get_string_size(tip_text, HORIZONTAL_ALIGNMENT_CENTER, -1, 20).x
		var tx := (w - twd) * 0.5
		var panel := Rect2(tx - 18.0, 330.0, twd + 36.0, 38.0)
		ctx.ci.draw_rect(panel, Color(0.04, 0.04, 0.08, 0.85))
		ctx.ci.draw_rect(panel, Color(1.0, 0.667, 0.353, 0.5), false, 1.5)
		ctx.ci.draw_string(ctx.font, Vector2(tx, 356.0), tip_text,
			HORIZONTAL_ALIGNMENT_LEFT, -1, 20, Color(1.0, 0.9, 0.75, minf(1.0, tip_t)))
	# pause button (top-right corner)
	pause_rect = Rect2(w - 74.0, 14.0, 54.0, 44.0)
	var ph := ctx.is_hover(pause_rect)
	ctx.ci.draw_rect(pause_rect, Color(0.1, 0.1, 0.17, 0.9 if ph else 0.7))
	ctx.ci.draw_rect(pause_rect, Color(1.0, 0.667, 0.353, 0.7), false, 2.0)
	ctx.font.size = 22
	ctx.ci.draw_string(ctx.font, Vector2(pause_rect.position.x + 16, pause_rect.position.y + 30), "❚❚",
		HORIZONTAL_ALIGNMENT_LEFT, -1, 22, FONT_COL)
	if ctx._consume(pause_rect) and on_pause.is_valid():
		on_pause.call()
	# touch controls (mobile): draw only when touch is active
	_draw_touch(ctx)

const FONT_COL := Color(0.92, 0.94, 0.99)

func _draw_side(ctx: UICtx, side: int, f: Fighter, wins_f: float, right: bool) -> void:
	var w := ctx.w
	var bw := w * 0.33
	var x := 24.0 if not right else w - 24.0 - bw
	if right:
		x = w - 24.0 - bw
	# name
	ctx.font.size = 19
	var nm := names[side]
	ctx.label(nm, Vector2(x, 26.0), 19.0, Color(0.85, 0.87, 0.95))
	# hp bar
	var hp_frac := clampf(f.hp / f.max_hp, 0.0, 1.0) * 100.0
	var bar := Rect2(x, 32.0, bw, 18.0)
	ctx.ci.draw_rect(bar, Color(0.1, 0.05, 0.06))
	# ghost (damage trail)
	var gh := float(ghost[side])
	var ghost_a := 0.75 if gh > hp_frac else 0.0
	var gw := bar.size.x * maxf(hp_frac, gh) / 100.0
	var gx := bar.position.x if not right else bar.position.x + bar.size.x - gw
	ctx.ci.draw_rect(Rect2(gx, bar.position.y, gw, bar.size.y),
		Color(1.0, 0.85, 0.4, ghost_a))
	var hw := bar.size.x * hp_frac / 100.0
	var hx := bar.position.x if not right else bar.position.x + bar.size.x - hw
	var hp_col := Color(0.75, 0.16, 0.2)
	if hp_frac > 45.0:
		hp_col = Color(0.2, 0.68, 0.3)
	elif hp_frac > 20.0:
		hp_col = Color(0.85, 0.6, 0.15)
	ctx.ci.draw_rect(Rect2(hx, bar.position.y, hw, bar.size.y), hp_col)
	ctx.ci.draw_rect(bar, Color(1, 1, 1, 0.25), false, 1.0)
	# rage bar
	var rage := clampf(f.rage, 0.0, 100.0)
	var rb := Rect2(x, 54.0, bw, 7.0)
	ctx.ci.draw_rect(rb, Color(0.1, 0.08, 0.05))
	var rw := rb.size.x * rage / 100.0
	var rx := rb.position.x if not right else rb.position.x + rb.size.x - rw
	var rage_col := Color(1.0, 0.3, 0.2) if rage >= 100.0 else Color(0.8, 0.45, 0.1)
	ctx.ci.draw_rect(Rect2(rx, rb.position.y, rw, rb.size.y), rage_col)
	# shadow (energy) bar
	var en := clampf(f.energy, 0.0, 100.0)
	var sb := Rect2(x, 64.0, bw, 6.0)
	ctx.ci.draw_rect(sb, Color(0.07, 0.07, 0.12))
	var sw := sb.size.x * en / 100.0
	var sx := sb.position.x if not right else sb.position.x + sb.size.x - sw
	ctx.ci.draw_rect(Rect2(sx, sb.position.y, sw, sb.size.y), Color(0.55, 0.4, 1.0))
	# guard meter (stamina) — drains on block, breaks at empty
	var st := clampf(f.stamina, 0.0, 100.0)
	var gb := Rect2(x, 73.0, bw, 6.0)
	ctx.ci.draw_rect(gb, Color(0.08, 0.09, 0.1))
	var stw := gb.size.x * st / 100.0
	var stx := gb.position.x if not right else gb.position.x + gb.size.x - stw
	var st_col := Color(0.85, 0.75, 0.3)
	if st < 30.0:
		st_col = Color(1.0, 0.35, 0.25)
	if f.guard_broken > 0:
		st_col = Color(1.0, 0.2, 0.2)
	ctx.ci.draw_rect(Rect2(stx, gb.position.y, stw, gb.size.y), st_col)

# touch controls: left stick cluster + action buttons (mobile landscape)
func _draw_touch(ctx: UICtx) -> void:
	touch_rects.clear()
	# on desktop/keyboard the action keys cover everything; only show the
	# on-screen pad on touch devices (mirrors the HTML5 media query)
	if not DisplayServer.is_touchscreen_available():
		return
	var h := ctx.h
	var s := 64.0
	# movement pad (left)
	var pad := [
		["left", Vector2(24.0, h - 86.0)],
		["right", Vector2(24.0 + s + 10.0, h - 86.0)],
		["jump", Vector2(24.0 + (s + 10.0) * 0.5, h - 86.0 - s - 10.0)],
		["crouch", Vector2(24.0 + (s + 10.0) * 0.5, h - 78.0)],
	]
	for e in pad:
		_touch_btn(ctx, str(e[0]), Rect2(e[1], Vector2(s, s)), _touch_icon(str(e[0])), false)
	# action cluster (right)
	var acts := [
		["punch", Vector2(ctx.w - 24.0 - s, h - 86.0), Color(0.9, 0.3, 0.25)],
		["kick", Vector2(ctx.w - 24.0 - s * 2.0 - 14.0, h - 86.0), Color(0.9, 0.55, 0.2)],
		["block", Vector2(ctx.w - 24.0 - s * 3.0 - 28.0, h - 86.0), Color(0.3, 0.55, 0.9)],
		["magic", Vector2(ctx.w - 24.0 - s * 2.0 - 14.0, h - 86.0 - s - 12.0), Color(0.65, 0.4, 1.0)],
		["ranged", Vector2(ctx.w - 24.0 - s, h - 86.0 - s - 12.0), Color(0.5, 0.8, 0.9)],
	]
	for e in acts:
		_touch_btn(ctx, str(e[0]), Rect2(e[1], Vector2(s, s)), _touch_icon(str(e[0])), true, e[2])

func _touch_icon(action: String) -> String:
	match action:
		"left":
			return "◀"
		"right":
			return "▶"
		"jump":
			return "▲"
		"crouch":
			return "▼"
		"punch":
			return "👊"
		"kick":
			return "🦵"
		"block":
			return "🛡"
		"magic":
			return "✦"
		"ranged":
			return "➶"
	return ""

func _touch_btn(ctx: UICtx, action: String, rect: Rect2, icon: String, right_side: bool, tint := Color(0.16, 0.16, 0.26)) -> void:
	touch_rects[action] = rect
	var pressed := false
	# touch/mouse held inside the rect keeps the action active
	if ctx.pointer.x > -900.0 and rect.has_point(ctx.pointer) and Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT):
		pressed = true
	var bg := tint
	bg.a = 0.85 if pressed else 0.55
	ctx.ci.draw_rect(rect, bg, true)
	ctx.ci.draw_rect(rect, Color(1, 1, 1, 0.5 if pressed else 0.3), false, 2.0)
	ctx.font.size = 26
	var tw := ctx.font.get_string_size(icon, HORIZONTAL_ALIGNMENT_CENTER, -1, 26).x
	ctx.ci.draw_string(ctx.font, Vector2(rect.position.x + (rect.size.x - tw) * 0.5,
		rect.position.y + rect.size.y * 0.5 + 9.0), icon, HORIZONTAL_ALIGNMENT_LEFT, -1, 26, Color(1, 1, 1, 0.92))
	if ctx._consume(rect):
		if on_touch.is_valid():
			on_touch.call(action + ":down")
		_touching = action
	elif _touching == action and not Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT):
		if on_touch.is_valid():
			on_touch.call(action + ":up")
		_touching = ""

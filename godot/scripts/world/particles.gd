# Object-pooled particles: dust, sparks, embers, snow, blood-shadow, magic.
# Zero allocation inside the game loop. Port of js/world/particles.js.
class_name ParticlePool
extends RefCounted

var items: Array[Dictionary] = []
var cursor := 0

func _init(size: int = 420) -> void:
	for i in size:
		items.append({"active": false, "x": 0.0, "y": 0.0, "vx": 0.0, "vy": 0.0,
			"life": 0.0, "maxLife": 1.0, "size": 2.0, "color": "255,255,255",
			"kind": "dot", "drag": 0.9, "grav": 0.0, "alpha": 1.0, "spin": 0.0, "rot": 0.0})

func spawn(props: Dictionary) -> Variant:
	for i in items.size():
		var idx := (cursor + i) % items.size()
		var p: Dictionary = items[idx]
		if not bool(p["active"]):
			p.merge(props, true)
			p["active"] = true
			p["maxLife"] = p["life"]
			cursor = idx + 1
			return p
	return null

func update(dt: float) -> void:
	for p in items:
		if not bool(p["active"]):
			continue
		p["life"] = float(p["life"]) - dt
		if float(p["life"]) <= 0.0:
			p["active"] = false
			continue
		p["vy"] = float(p["vy"]) + float(p["grav"]) * dt
		var drag := pow(float(p["drag"]), dt * 60.0)
		p["vx"] = float(p["vx"]) * drag
		p["vy"] = float(p["vy"]) * drag
		p["x"] = float(p["x"]) + float(p["vx"]) * dt
		p["y"] = float(p["y"]) + float(p["vy"]) * dt
		p["rot"] = float(p["rot"]) + float(p["spin"]) * dt

func clear() -> void:
	for p in items:
		p["active"] = false

# ---- effect recipes ----
func dust(x: float, y: float, n: int = 6, dir: float = 0.0) -> void:
	for i in n:
		spawn({"x": x + randf_range(-0.5, 0.5) * 18.0, "y": y - randf() * 6.0,
			"vx": dir * 40.0 + randf_range(-0.5, 0.5) * 90.0, "vy": -randf() * 70.0,
			"life": 0.4 + randf() * 0.3, "size": 3.0 + randf() * 5.0,
			"color": "150,140,130", "kind": "puff", "drag": 0.86, "grav": 60.0})

func sparks(x: float, y: float, n: int = 10, color: String = "255,180,90") -> void:
	for i in n:
		var a := randf() * TAU
		var sp := 140.0 + randf() * 320.0
		spawn({"x": x, "y": y, "vx": cos(a) * sp, "vy": sin(a) * sp - 60.0,
			"life": 0.25 + randf() * 0.3, "size": 2.0 + randf() * 3.0,
			"color": color, "kind": "spark", "drag": 0.82, "grav": 420.0})

func slash(x: float, y: float, ang: float, color: String = "255,225,180") -> void:
	spawn({"x": x, "y": y, "vx": 0.0, "vy": 0.0, "life": 0.17, "size": 52.0,
		"color": color, "kind": "slash", "drag": 1.0, "rot": ang})

func hit_flash(x: float, y: float, n: int = 7) -> void:
	sparks(x, y, n, "255,240,200")
	spawn({"x": x, "y": y, "vx": 0.0, "vy": 0.0, "life": 0.12, "size": 26.0,
		"color": "255,255,255", "kind": "ring", "drag": 1.0})

func embers(x: float, y: float, n: int = 3) -> void:
	for i in n:
		spawn({"x": x + randf_range(-0.5, 0.5) * 40.0, "y": y - randf() * 30.0,
			"vx": randf_range(-0.5, 0.5) * 30.0, "vy": -30.0 - randf() * 60.0,
			"life": 1.2 + randf() * 1.4, "size": 2.0 + randf() * 2.4,
			"color": "255,140,60", "kind": "ember", "drag": 0.985, "grav": -14.0, "spin": 3.0})

func snow(x: float, y: float, w: float) -> void:
	spawn({"x": x + randf() * w, "y": y - 10.0,
		"vx": -30.0 - randf() * 50.0, "vy": 60.0 + randf() * 70.0,
		"life": 4.0, "size": 1.6 + randf() * 2.4, "color": "235,245,255",
		"kind": "snow", "drag": 0.999, "grav": 4.0})

func shadow_burst(x: float, y: float, n: int = 14, color: String = "90,60,255") -> void:
	for i in n:
		var a := randf() * TAU
		var sp := 60.0 + randf() * 240.0
		spawn({"x": x, "y": y, "vx": cos(a) * sp, "vy": sin(a) * sp,
			"life": 0.4 + randf() * 0.5, "size": 4.0 + randf() * 7.0,
			"color": color, "kind": "shadow", "drag": 0.8, "grav": -40.0})

func lightning_fx(x: float, y: float, h: float = 560.0) -> void:
	for i in 16:
		spawn({"x": x + randf_range(-0.5, 0.5) * 40.0, "y": y - randf() * h,
			"vx": randf_range(-0.5, 0.5) * 60.0, "vy": -40.0 - randf() * 120.0,
			"life": 0.18 + randf() * 0.2, "size": 3.0 + randf() * 4.0,
			"color": "220,240,255", "kind": "spark", "drag": 0.7, "grav": 100.0})
	spawn({"x": x, "y": y - h * 0.4, "vx": 0.0, "vy": 0.0, "life": 0.14, "size": 90.0,
		"color": "200,230,255", "kind": "ring", "drag": 1.0})

func flame_fx(x: float, y: float, dir: int = 1) -> void:
	for i in 8:
		spawn({"x": x + randf_range(-0.5, 0.5) * 20.0, "y": y + randf_range(-0.5, 0.5) * 30.0,
			"vx": dir * (80.0 + randf() * 160.0), "vy": -30.0 - randf() * 90.0,
			"life": 0.35 + randf() * 0.3, "size": 6.0 + randf() * 8.0,
			"color": "255,140,60" if randf() < 0.5 else "255,210,120",
			"kind": "ember", "drag": 0.9, "grav": -60.0})

static func _col(rgb: String, a: float) -> Color:
	var parts := rgb.split(",")
	if parts.size() >= 3:
		return Color8(int(parts[0]), int(parts[1]), int(parts[2]), int(clampf(a, 0.0, 1.0) * 255.0))
	return Color(1, 1, 1, a)

func draw(ci: CanvasItem, quality: String = "high") -> void:
	var max_n := 140 if quality == "low" else 260 if quality == "medium" else 420
	var drawn := 0
	for p in items:
		if not bool(p["active"]) or drawn >= max_n:
			continue
		var t := maxf(0.0, float(p["life"]) / float(p["maxLife"]))
		var a: float = t if str(p["kind"]) == "ring" else minf(1.0, t * 1.6) * float(p["alpha"])
		var px: float = p["x"]
		var py: float = p["y"]
		var sz: float = p["size"]
		var col: Color = _col(str(p["color"]), a)
		match str(p["kind"]):
			"spark":
				ci.draw_line(Vector2(px, py),
					Vector2(px - float(p["vx"]) * 0.03, py - float(p["vy"]) * 0.03),
					_col(str(p["color"]), 1.0), sz * 0.7)
			"slash":
				var grow := sz * (1.55 - t * 0.55)
				var sc := Color(col.r, col.g, col.b, t * 0.9)
				# partial ellipse arc as polyline
				var pts := PackedVector2Array()
				for i in 21:
					var ea := lerpf(-0.95, 0.95, i / 20.0) + float(p["rot"])
					pts.append(Vector2(px + cos(ea) * grow, py + sin(ea) * grow * 0.5))
				ci.draw_polyline(pts, sc, 2.0 + 5.0 * t)
			"ring":
				ci.draw_arc(Vector2(px, py), sz * (1.6 - t * 0.6), 0.0, TAU, 40,
					_col(str(p["color"]), t * 0.8), 3.0)
			"puff":
				ci.draw_circle(Vector2(px, py), sz * (1.4 - t * 0.5),
					_col(str(p["color"]), t * 0.4))
			"ember":
				ci.draw_circle(Vector2(px, py), sz * t + 0.6, col)
			"shadow":
				ci.draw_circle(Vector2(px, py), sz * (0.5 + t * 0.5),
					_col(str(p["color"]), t * 0.75))
			"snow":
				ci.draw_rect(Rect2(px, py, sz, sz), _col(str(p["color"]), 0.5 + t * 0.4), true)
			_:
				ci.draw_rect(Rect2(px - sz * 0.5, py - sz * 0.5, sz, sz), col, true)
		drawn += 1

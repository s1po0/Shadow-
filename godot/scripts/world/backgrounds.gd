# Cinematic procedural parallax backgrounds: 5 layers
# (sky, far ridges, mid scenery, near ground fog, foreground frame),
# aerial-perspective haze, moon + god rays, weather, vignette.
# Port of js/world/backgrounds.js — layers are drawn live from precomputed
# deterministic shape lists (equivalent to the JS baked canvases).
class_name WorldBackgrounds
extends RefCounted

const PALETTES := {
	"prologue": {
		"sky0": "#12070a", "sky1": "#31101c", "sky2": "#5a1e14", "horizon": "#8a3418",
		"farBack": "#3a1a22", "far": "#241016", "mid": "#170a0e", "near": "#0c0508",
		"glow": "#ff7a2f", "ground": "#120a08", "haze": "#5a2418", "moon": "#ffc9a0",
		"star": false, "ray": true,
	},
	"act1": {
		"sky0": "#180a10", "sky1": "#421018", "sky2": "#7a2414", "horizon": "#b04a1e",
		"farBack": "#4a1c26", "far": "#2e1016", "mid": "#1c0a10", "near": "#10060a",
		"glow": "#ff5a3c", "ground": "#180c0a", "haze": "#6a2a1a", "moon": "#ffb090",
		"star": false, "ray": true,
	},
	"act2": {
		"sky0": "#060a14", "sky1": "#12203a", "sky2": "#2c4a6e", "horizon": "#7fa8cc",
		"farBack": "#33506e", "far": "#1c2c44", "mid": "#101c2c", "near": "#0a141d",
		"glow": "#9adcff", "ground": "#dfe9f2", "haze": "#8fb4d8", "moon": "#eaf6ff",
		"star": true, "ray": false,
	},
	"act3": {
		"sky0": "#03040c", "sky1": "#0a0e24", "sky2": "#141a44", "horizon": "#2a3a7a",
		"farBack": "#141a3a", "far": "#0b1024", "mid": "#080c1a", "near": "#05060f",
		"glow": "#6bffce", "ground": "#0a0c16", "haze": "#1e2a55", "moon": "#9adcff",
		"star": true, "ray": false,
	},
	"act4": {
		"sky0": "#0e0705", "sky1": "#2c1208", "sky2": "#5a2410", "horizon": "#a05420",
		"farBack": "#3c1e10", "far": "#2a120a", "mid": "#1a0c06", "near": "#0e0704",
		"glow": "#ff9a3d", "ground": "#160b06", "haze": "#6a3418", "moon": "#ffc27a",
		"star": false, "ray": true,
	},
	"act5": {
		"sky0": "#0c0a06", "sky1": "#241c0c", "sky2": "#4a3a1a", "horizon": "#a08848",
		"farBack": "#3c3018", "far": "#2c2210", "mid": "#1c160a", "near": "#100c06",
		"glow": "#ffd76a", "ground": "#1a140a", "haze": "#6a5a30", "moon": "#ffe9a8",
		"star": true, "ray": true,
	},
	"act6": {
		"sky0": "#040604", "sky1": "#0e160c", "sky2": "#1c2a16", "horizon": "#3a5a2a",
		"farBack": "#182216", "far": "#121a0c", "mid": "#0c1208", "near": "#070a05",
		"glow": "#b6ff4a", "ground": "#0c1008", "haze": "#2a3a22", "moon": "#d8ffae",
		"star": false, "ray": false,
	},
}

static func hashf(n: float) -> float:
	var s := sin(n * 127.1 + 311.7) * 43758.5453
	return s - floorf(s)

var id := "prologue"
var pal: Dictionary = {}
var w := 1600
var h := 720
var ambient_t := 0.0
var lightning_t := 3.0
var flash := 0.0
# precomputed shape lists per layer
var _stars: Array = []
var _moon := Vector2.ZERO
var _rays: Array = []
var _ridge_back: PackedVector2Array = PackedVector2Array()
var _ridge_front: PackedVector2Array = PackedVector2Array()
var _mid_shapes: Array = []
var _near_rocks: Array = []
var _near_reeds: Array = []
var _fg_grass: Array = []

func _init(arena_id: String) -> void:
	id = arena_id
	pal = PALETTES.get(arena_id, PALETTES["prologue"])
	lightning_t = 3.0 + randf() * 5.0
	_build("high")

func set_quality(q: String) -> void:
	_build(q)

func _build(quality: String) -> void:
	w = 1200 if quality == "low" else 1600
	var s := float(id.length())
	var rnd := func(i: float) -> float: return hashf(i * 13.7 + s * 31.1)
	# stars
	_stars.clear()
	if bool(pal["star"]):
		for i in 130:
			_stars.append({
				"x": (rnd.call(i) as float) * w,
				"y": (rnd.call(i + 500.0) as float) * h * 0.55,
				"a": 0.25 + (rnd.call(i + 900.0) as float) * 0.7,
				"s": 2.0 if (rnd.call(i + 1300.0) as float) > 0.9 else 1.0,
			})
	# moon
	_moon = Vector2(w * (0.6 + (rnd.call(2.0) as float) * 0.2),
		h * (0.2 + (rnd.call(3.0) as float) * 0.12))
	# god rays
	_rays.clear()
	if bool(pal["ray"]):
		for i in 6:
			var spread := -0.9 + i * 0.36 + (rnd.call(i + 70.0) as float) * 0.12
			_rays.append({
				"ang": spread + 1.1,
				"len": h * 1.15,
				"rw": 26.0 + (rnd.call(i + 80.0) as float) * 46.0,
				"a": 0.05 + (rnd.call(i + 90.0) as float) * 0.05,
			})
	# ridges
	_ridge_back = _ridge_points(w, h, h * 0.42, h * 0.16, s, 96.0)
	_ridge_front = _ridge_points(w, h, h * 0.56, h * 0.15, s + 4.0, 72.0)
	# mid scenery
	_mid_shapes.clear()
	var mtype := int(s) % 4
	for i in 24:
		_mid_shapes.append({
			"x": (rnd.call(i * 3.0 + 1.0) as float) * w,
			"scale": 0.7 + (rnd.call(i * 5.0 + 2.0) as float) * 0.9,
			"i": i,
		})
	# near rocks + reeds
	_near_rocks.clear()
	for i in 20:
		_near_rocks.append({
			"x": (rnd.call(i * 11.0 + 5.0) as float) * w,
			"bw": 46.0 + (rnd.call(i * 13.0 + 6.0) as float) * 110.0,
			"bh": 26.0 + (rnd.call(i * 17.0 + 7.0) as float) * 54.0,
		})
	_near_reeds.clear()
	for i in 46:
		_near_reeds.append({
			"x": (rnd.call(i * 19.0 + 21.0) as float) * w,
			"hgt": 26.0 + (rnd.call(i * 23.0 + 22.0) as float) * 46.0,
		})
	_fg_grass.clear()
	for i in 40:
		_fg_grass.append({
			"x": (rnd.call(i * 29.0 + 41.0) as float) * w,
			"hgt": 16.0 + (rnd.call(i * 31.0 + 42.0) as float) * 34.0,
		})

func _ridge_points(w2: float, h2: float, base_y: float, amp: float, seed_v: float, step: float) -> PackedVector2Array:
	var n := maxi(6, int(round(w2 / step)))
	var ys: Array = []
	for i in n:
		ys.append(base_y - amp * (0.15 + hashf(i * 7.3 + seed_v) * 0.85))
	ys.append(ys[0])
	var pts := PackedVector2Array()
	pts.append(Vector2(0, h2 + 10.0))
	for i in n + 1:
		pts.append(Vector2(i * w2 / n, float(ys[i])))
	pts.append(Vector2(w2, h2 + 10.0))
	return pts

# ---- shape helpers (all wrap-safe: drawn at x, x-w, x+w) ----
func _wrapped(x: float, fn: Callable) -> void:
	fn.call(x)
	fn.call(x - w)
	fn.call(x + w)

static func _pine(ci: CanvasItem, x: float, y_base: float, hgt: float, wid: float, color: Color) -> void:
	ci.draw_rect(Rect2(x - 2, y_base - hgt * 0.12, 4, hgt * 0.14), color, true)
	for i in 3:
		var ty := y_base - hgt * (0.1 + i * 0.26)
		var tw := wid * (1.0 - i * 0.24)
		ci.draw_colored_polygon(PackedVector2Array([
			Vector2(x, ty - hgt * 0.34), Vector2(x - tw * 0.5, ty), Vector2(x + tw * 0.5, ty)]), color)

static func _dead_tree(ci: CanvasItem, x: float, y_base: float, hgt: float, color: Color) -> void:
	ci.draw_polyline(DrawX.quad_points(Vector2(x, y_base),
		Vector2(x + 6, y_base - hgt * 0.55), Vector2(x - 4, y_base - hgt)), color, 5.0)
	ci.draw_polyline(DrawX.quad_points(Vector2(x + 2, y_base - hgt * 0.55),
		Vector2(x + 26, y_base - hgt * 0.7), Vector2(x + 40, y_base - hgt * 0.92)), color, 3.0)
	ci.draw_polyline(DrawX.quad_points(Vector2(x, y_base - hgt * 0.75),
		Vector2(x - 22, y_base - hgt * 0.84), Vector2(x - 34, y_base - hgt)), color, 3.0)

static func _pagoda(ci: CanvasItem, x: float, y_base: float, sc: float, color: Color) -> void:
	ci.draw_rect(Rect2(x - 14 * sc, y_base - 60 * sc, 28 * sc, 60 * sc), color, true)
	for i in 3:
		var y := y_base - (52.0 + i * 26.0) * sc
		var half_w := (34.0 - i * 7.0) * sc
		var pts := PackedVector2Array()
		pts.append(Vector2(x - half_w, y))
		pts.append_array(DrawX.quad_points(Vector2(x - half_w, y),
			Vector2(x - half_w * 0.6, y - 7.0 * sc), Vector2(x, y - 12.0 * sc)))
		pts.append_array(DrawX.quad_points(Vector2(x, y - 12.0 * sc),
			Vector2(x + half_w * 0.6, y - 7.0 * sc), Vector2(x + half_w, y)))
		pts.append_array(DrawX.quad_points(Vector2(x + half_w, y),
			Vector2(x, y + 5.0 * sc), Vector2(x - half_w, y)))
		ci.draw_colored_polygon(pts, color)
		ci.draw_rect(Rect2(x - 10 * sc, y - 12.0 * sc, 20 * sc, 13 * sc), color, true)
	ci.draw_colored_polygon(PackedVector2Array([
		Vector2(x, y_base - 60.0 * sc - 78.0 * sc),
		Vector2(x - 4.0 * sc, y_base - 60.0 * sc - 66.0 * sc),
		Vector2(x + 4.0 * sc, y_base - 60.0 * sc - 66.0 * sc)]), color)

static func _column(ci: CanvasItem, x: float, y_base: float, hgt: float, color: Color) -> void:
	ci.draw_rect(Rect2(x - 11, y_base - hgt, 22, hgt), color, true)
	ci.draw_rect(Rect2(x - 16, y_base - hgt - 10, 32, 10), color, true)
	ci.draw_rect(Rect2(x - 15, y_base - 12, 30, 12), color, true)

static func _crystal(ci: CanvasItem, x: float, y_base: float, hgt: float, wid: float, color: Color, glow: Color) -> void:
	ci.draw_colored_polygon(PackedVector2Array([
		Vector2(x, y_base - hgt), Vector2(x - wid * 0.3, y_base), Vector2(x + wid * 0.3, y_base)]), color)
	var g2 := glow
	g2.a = 0.4
	ci.draw_colored_polygon(PackedVector2Array([
		Vector2(x, y_base - hgt * 0.82), Vector2(x - wid * 0.09, y_base - hgt * 0.06),
		Vector2(x + wid * 0.09, y_base - hgt * 0.06)]), g2)

# ---- parallax draw; camX/camY world units, called in screen space ----
func draw(ci: CanvasItem, cam_x: float, cam_y: float, view_w: float, view_h: float, dt: float) -> void:
	ambient_t += dt
	var scale_v := minf(view_w / 1280.0, view_h / 720.0)
	var design_w := view_w / scale_v
	# layer speeds/y offsets (matches JS layer table)
	var layer_defs := [
		{"speed": 0.04, "y": 0.0, "fog": 0.5, "kind": "sky"},
		{"speed": 0.15, "y": -24.0, "fog": 0.0, "kind": "far"},
		{"speed": 0.36, "y": -6.0, "fog": 0.72, "kind": "mid"},
		{"speed": 0.72, "y": 34.0, "fog": 0.0, "kind": "near"},
		{"speed": 1.25, "y": -30.0, "fog": 0.0, "kind": "fg"},
	]
	for L in layer_defs:
		var speed: float = L["speed"]
		var ox := -cam_x * speed
		var y_off: float = L["y"] - cam_y * speed * 0.3
		# wrap: draw the layer content three times for seamless tiling
		var base := fposmod(ox, float(w)) - float(w)
		_draw_layer(ci, str(L["kind"]), base, y_off, design_w, view_h)
		_draw_layer(ci, str(L["kind"]), base + float(w), y_off, design_w, view_h)
		_draw_layer(ci, str(L["kind"]), base + float(w) * 2.0, y_off, design_w, view_h)
		# haze band after sky and after mid
		var fog: float = L["fog"]
		if fog > 0.0:
			var y := h * fog + y_off * 0.4
			var hz := DrawX.gradient_stops(4, 160,
				PackedColorArray([Color(0, 0, 0, 0), Color.html(str(pal["haze"]), 0.23), Color(0, 0, 0, 0)]),
				PackedFloat32Array([0.0, 0.5, 1.0]))
			ci.draw_texture_rect(hz, Rect2(0, y - 70.0, design_w, 160.0), false)
	_weather(ci, view_w, view_h, dt)
	# lightning flash (act2/act6)
	if id == "act2" or id == "act6":
		lightning_t -= dt
		if lightning_t <= 0.0:
			flash = 1.0
			lightning_t = 3.5 + randf() * 6.0
		if flash > 0.0:
			flash -= dt * 4.0
			ci.draw_rect(Rect2(0, 0, view_w, view_h),
				Color(0.87, 0.92, 1.0, maxf(0.0, flash) * 0.35), true)

func _draw_layer(ci: CanvasItem, kind: String, x0: float, y_off: float, design_w: float, view_h: float) -> void:
	match kind:
		"sky":
			var sky := DrawX.gradient_stops(w, h,
				PackedColorArray([Color.html(str(pal["sky0"])), Color.html(str(pal["sky1"])),
					Color.html(str(pal["sky2"])), Color.html(str(pal["horizon"]))]),
				PackedFloat32Array([0.0, 0.45, 0.78, 1.0]))
			ci.draw_texture(sky, Vector2(x0, y_off))
			for st in _stars:
				ci.draw_rect(Rect2(x0 + float(st["x"]), y_off + float(st["y"]),
					float(st["s"]), float(st["s"])),
					Color(0.93, 0.96, 1.0, float(st["a"])), true)
			# god rays
			for r2 in _rays:
				var ang: float = r2["ang"]
				var length: float = r2["len"]
				var rw: float = r2["rw"]
				var m := Vector2(x0 + _moon.x, y_off + _moon.y)
				var d1 := Vector2(cos(ang), sin(ang)) * length
				ci.draw_colored_polygon(PackedVector2Array([
					m, m + d1 - Vector2(rw, 0), m + d1 + Vector2(rw, 0)]),
					Color.html(str(pal["moon"]), float(r2["a"])))
			# backlight glow behind the fighters
			DrawX.radial(ci, Vector2(x0 + w * 0.5, y_off + h * 0.86), h * 0.7,
				Color.html(str(pal["glow"]), 0.33), Color.html(str(pal["glow"]), 0.0))
			# moon body + halo (after rays, like JS order: halo then disc)
			DrawX.radial(ci, Vector2(x0 + _moon.x, y_off + _moon.y), 190.0,
				Color.html(str(pal["moon"]), 0.8), Color.html(str(pal["moon"]), 0.0))
			ci.draw_circle(Vector2(x0 + _moon.x, y_off + _moon.y), 42.0, Color.html(str(pal["moon"])))
			ci.draw_circle(Vector2(x0 + _moon.x - 14, y_off + _moon.y - 8), 12.0, Color(0, 0, 0, 0.16))
			ci.draw_circle(Vector2(x0 + _moon.x + 12, y_off + _moon.y + 14), 9.0, Color(0, 0, 0, 0.16))
			ci.draw_circle(Vector2(x0 + _moon.x + 18, y_off + _moon.y - 16), 6.0, Color(0, 0, 0, 0.16))
		"far":
			_ridge(ci, x0, y_off, _ridge_back, Color.html(str(pal["farBack"])))
			_pagoda(ci, x0 + w * 0.24, y_off + h * 0.44, 0.7, Color.html(str(pal["farBack"])))
			_pagoda(ci, x0 + w * 0.71, y_off + h * 0.43, 0.5, Color.html(str(pal["farBack"])))
			_ridge(ci, x0, y_off, _ridge_front, Color.html(str(pal["far"])))
			var hz := DrawX.gradient_stops(4, int(h * 0.4),
				PackedColorArray([Color(0, 0, 0, 0), Color.html(str(pal["haze"]), 0.33), Color.html(str(pal["haze"]), 0.13)]),
				PackedFloat32Array([0.0, 0.7, 1.0]))
			ci.draw_texture_rect(hz, Rect2(x0, y_off + h * 0.3, w, h * 0.4), false)
		"mid":
			var mtype := int(float(id.length())) % 4
			var base := y_off + h * 0.86
			for ms in _mid_shapes:
				var sx: float = x0 + float(ms["x"])
				var sc: float = float(ms["scale"])
				var ii: int = int(ms["i"])
				_wrapped(sx, func(xx: float) -> void:
					match mtype:
						0: _dead_tree(ci, xx, base, 130.0 * sc, Color.html(str(pal["mid"])))
						1: _pine(ci, xx, base, 170.0 * sc, 74.0 * sc, Color.html(str(pal["mid"])))
						2:
							if ii % 3 == 0:
								_pagoda(ci, xx, base, sc * 0.9, Color.html(str(pal["mid"])))
							elif ii % 3 == 1:
								_column(ci, xx, base, 120.0 * sc, Color.html(str(pal["mid"])))
							else:
								_dead_tree(ci, xx, base, 110.0 * sc, Color.html(str(pal["mid"])))
						_: _crystal(ci, xx, base, 150.0 * sc, 70.0 * sc,
							Color.html(str(pal["mid"])), Color.html(str(pal["glow"])))
				)
			var fg := DrawX.gradient_stops(4, int(h * 0.4),
				PackedColorArray([Color(0, 0, 0, 0), Color.html(str(pal["haze"]), 0.4)]),
				PackedFloat32Array([0.0, 1.0]))
			ci.draw_texture_rect(fg, Rect2(x0, y_off + h * 0.6, w, h * 0.4), false)
		"near":
			var near_c := Color.html(str(pal["near"]))
			for rk in _near_rocks:
				var rx: float = x0 + float(rk["x"])
				_wrapped(rx, func(xx: float) -> void:
					DrawX.radial_ellipse(ci, Vector2(xx, y_off + h - 8.0),
						float(rk["bw"]), float(rk["bh"]), near_c, Color(near_c.r, near_c.g, near_c.b, 0.0)))
			for rd in _near_reeds:
				var px: float = x0 + float(rd["x"])
				_wrapped(px, func(xx: float) -> void:
					ci.draw_polyline(DrawX.quad_points(Vector2(xx, y_off + h),
						Vector2(xx + 5, y_off + h - float(rd["hgt"]) * 0.6),
						Vector2(xx + 12, y_off + h - float(rd["hgt"]))), near_c, 2.4))
			var fg2 := DrawX.gradient_stops(4, int(h * 0.32),
				PackedColorArray([Color(0, 0, 0, 0), Color.html(str(pal["near"]), 0.93)]),
				PackedFloat32Array([0.0, 1.0]))
			ci.draw_texture_rect(fg2, Rect2(x0, y_off + h * 0.68, w, h * 0.32), false)
		"fg":
			var ink := Color("030306")
			# hanging branches top-left / top-right
			_branch(ci, x0 + w * 0.04, y_off - 8.0, 1.0, ink)
			_branch(ci, x0 + w * 0.96, y_off - 14.0, -1.0, ink)
			for g2 in _fg_grass:
				var gx: float = x0 + float(g2["x"])
				_wrapped(gx, func(xx: float) -> void:
					ci.draw_polyline(DrawX.quad_points(Vector2(xx, y_off + h + 4.0),
						Vector2(xx + 4, y_off + h - float(g2["hgt"]) * 0.5),
						Vector2(xx + 10, y_off + h - float(g2["hgt"]))), ink, 2.6))
		_:
			pass

static func _branch(ci: CanvasItem, x0: float, y0: float, dir: float, ink: Color) -> void:
	ci.draw_polyline(DrawX.quad_points(Vector2(x0, y0),
		Vector2(x0 + 90 * dir, y0 + 46), Vector2(x0 + 190 * dir, y0 + 64)), ink, 7.0)
	for i in range(1, 7):
		var t := i / 7.0
		var bx := x0 + 190.0 * dir * t
		var by := y0 + (46.0 * 2.0 * t * (1.0 - t) + 64.0 * t * t) * 0.9
		ci.draw_polyline(DrawX.quad_points(Vector2(bx, by),
			Vector2(bx + 26 * dir, by + 34), Vector2(bx + 14 * dir, by + 62)), ink, 3.0)
		# needle cluster (rotated ellipse approx as small polygon)
		var pts := PackedVector2Array()
		for k in 12:
			var a := k * TAU / 12.0
			var ex := cos(a) * 26.0
			var ey := sin(a) * 9.0
			var rot := 0.5 * dir
			pts.append(Vector2(bx + 16 * dir + ex * cos(rot) - ey * sin(rot),
				by + 56 + ex * sin(rot) + ey * cos(rot)))
		ci.draw_colored_polygon(pts, ink)

static func _ridge(ci: CanvasItem, x0: float, y_off: float, pts: PackedVector2Array, color: Color) -> void:
	var world := PackedVector2Array()
	for p in pts:
		world.append(Vector2(p.x + x0, p.y + y_off))
	ci.draw_colored_polygon(world, color)

func _weather(ci: CanvasItem, view_w: float, view_h: float, _dt: float) -> void:
	match id:
		"act2":
			for i in 46:
				var t := fposmod(ambient_t * (60.0 + float(i * 13 % 50)) + i * 97.0, view_h + 40.0)
				var x := fposmod(i * 173.0 + ambient_t * -40.0, view_w + 40.0) - 20.0
				ci.draw_line(Vector2(x, t), Vector2(x - 6, t + 12),
					Color(0.92, 0.96, 1.0, 0.35), 1.5)
		"act1", "prologue", "act4":
			for i in 30:
				var t2 := fposmod(ambient_t * (20.0 + float(i * 7 % 26)) + i * 71.0, view_h + 60.0)
				var x2 := fposmod(i * 211.0 + sin(ambient_t + i) * 30.0, view_w + 40.0) - 20.0
				var y2 := view_h + 30.0 - t2
				var sz := 1.5 + float(i % 3)
				var a := 0.25 + 0.4 * absf(sin(ambient_t * 2.0 + i))
				ci.draw_rect(Rect2(x2, y2, sz, sz), Color(1.0, 0.59, 0.27, a), true)
		"act3":
			for i in 24:
				var x3 := fposmod(i * 197.0, view_w)
				var y3 := view_h * 0.35 + fposmod(i * 83.0, view_h * 0.6)
				var a3 := 0.2 + 0.3 * absf(sin(ambient_t * 1.4 + i))
				ci.draw_circle(Vector2(x3, y3), 2.0 + float(i % 3), Color(0.42, 1.0, 0.8, a3))
		"act5":
			var sweep := DrawX.gradient_stops(4, 4,
				PackedColorArray([Color(0, 0, 0, 0), Color.html("#ffd76a"), Color(0, 0, 0, 0)]),
				PackedFloat32Array([0.0, 0.5, 1.0]))
			var a4 := 0.08 + 0.05 * sin(ambient_t * 2.0)
			ci.draw_texture_rect(sweep, Rect2(0, 0, view_w, view_h), false,
				Color(1, 1, 1, a4))
		"act6":
			for i in 52:
				var t5 := fposmod(ambient_t * 340.0 + i * 97.0, view_h + 60.0)
				var x5 := fposmod(i * 149.0 + ambient_t * -90.0, view_w + 40.0) - 20.0
				ci.draw_line(Vector2(x5, t5), Vector2(x5 - 10, t5 + 18),
					Color(0.63, 0.86, 0.47, 0.3), 1.2)
		_:
			pass

# vignette + cool cinematic grade in screen space
func draw_vignette(ci: CanvasItem, view_w: float, view_h: float) -> void:
	var tex := DrawX.radial_tex(128, Color(0, 0, 0, 0), Color(0, 0, 0, 0.62))
	# stretch inner transparent radius: use rect covering view
	ci.draw_texture_rect(tex, Rect2(0, 0, view_w, view_h), false)

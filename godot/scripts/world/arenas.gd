# Arena definitions: bounds, ground rendering, torch positions, reflections.
# Port of js/world/arenas.js.
class_name WorldArenas
extends RefCounted

const ARENAS := {
	"prologue": {"id": "prologue", "width": 1500, "groundY": 0.0, "torches": [-420, 420], "surface": "stone", "pit": false},
	"act1": {"id": "act1", "width": 1560, "groundY": 0.0, "torches": [-500, -160, 220, 540], "surface": "ash", "pit": false},
	"act2": {"id": "act2", "width": 1600, "groundY": 0.0, "torches": [-480, 480], "surface": "snow", "pit": false},
	"act3": {"id": "act3", "width": 1520, "groundY": 0.0, "torches": [-520, -140, 180, 520], "surface": "stone", "pit": false},
	"act4": {"id": "act4", "width": 1640, "groundY": 0.0, "torches": [-560, -200, 200, 560], "surface": "metal", "pit": false},
	"act5": {"id": "act5", "width": 1700, "groundY": 0.0, "torches": [-540, 0, 540], "surface": "marble", "pit": false},
	"act6": {"id": "act6", "width": 1760, "groundY": 0.0, "torches": [-600, -220, 220, 600], "surface": "stone", "pit": false},
	"duel": {"id": "duel", "width": 1500, "groundY": 0.0, "torches": [-460, 460], "surface": "ash", "pit": false},
	"survival": {"id": "act4", "width": 1640, "groundY": 0.0, "torches": [-560, 0, 560], "surface": "metal", "pit": false},
	"training": {"id": "prologue", "width": 1400, "groundY": 0.0, "torches": [-400, 400], "surface": "stone", "pit": false},
}

static func get_arena(id: String) -> Dictionary:
	return ARENAS.get(id, ARENAS["prologue"])

const GROUND_COLORS := {
	"ash": ["#1c1210", "#2a1a14", "#3a241a"],
	"snow": ["#c9d6e2", "#e8f0f7", "#aebfd0"],
	"stone": ["#14141c", "#1e1e28", "#282834"],
	"metal": ["#181410", "#24201a", "#302820"],
	"marble": ["#241e12", "#342c1a", "#443a24"],
}

# ground plane + reflections, drawn in WORLD space
static func draw_ground(ci: CanvasItem, arena: Dictionary, cam_x: float, view_half_w: float) -> void:
	var cols: Array = GROUND_COLORS.get(str(arena["surface"]), GROUND_COLORS["stone"])
	var gy: float = arena["groundY"]
	var x0 := cam_x - view_half_w - 120.0
	var x1 := cam_x + view_half_w + 120.0
	# deep floor with a subtle sheen near the surface line
	var grd := DrawX.gradient(4, 260, Color.html(str(cols[2])), Color.html(str(cols[0])))
	ci.draw_texture_rect(grd, Rect2(x0, gy, x1 - x0, 420.0), false)
	# sheen band under horizon
	ci.draw_rect(Rect2(x0, gy + 3.0, x1 - x0, 90.0),
		Color(1, 1, 1, 0.10 * (1.0 - 0.0)), true)
	# crisp surface line
	ci.draw_rect(Rect2(x0, gy - 2.0, x1 - x0, 3.0), Color.html(str(cols[2])).lerp(Color(1, 1, 1, 1), 0.0), true)
	# cracks; ember glow on hot surfaces
	var hot: bool = arena["surface"] == "ash" or arena["surface"] == "metal"
	var step := 140.0
	var start := floorf(x0 / step) * step
	var x := start
	while x < x1:
		var seed_v := fposmod(absf(sin(x * 12.9898) * 43758.5453), 1.0)
		var pts := PackedVector2Array([Vector2(x + 20, gy + 6), Vector2(x + 70, gy + 30), Vector2(x + 40, gy + 70)])
		ci.draw_polyline(pts, Color(0, 0, 0, 0.55), 2.0)
		if hot and seed_v > 0.55:
			ci.draw_polyline(PackedVector2Array([Vector2(x + 24, gy + 10), Vector2(x + 64, gy + 32)]),
				Color(1.0, 0.43, 0.16, 0.16 + seed_v * 0.2), 1.4)
		x += step
	if arena["surface"] == "snow":
		x = start
		while x < x1:
			ci.draw_rect(Rect2(x + 10, gy + 2.0, 60, 3), Color(1, 1, 1, 0.55), true)
			x += 90.0
		x = start
		while x < x1:
			ci.draw_rect(Rect2(x + 7, gy + 1.0, 3, 2), Color(1, 1, 1, 0.8), true)
			x += 47.0
	if arena["surface"] == "marble":
		x = start
		while x < x1:
			var pts2 := PackedVector2Array()
			for i in 9:
				var tt := i / 8.0
				# quadratic curve sampled
				var qx := lerpf(lerpf(x, x + 60.0, tt), lerpf(x + 60.0, x + 30.0, tt), tt)
				var qy := lerpf(lerpf(gy + 14.0, gy + 44.0, tt), lerpf(gy + 44.0, gy + 86.0, tt), tt)
				pts2.append(Vector2(qx, qy))
			ci.draw_polyline(pts2, Color(1.0, 0.9, 0.667, 0.10), 1.2)
			x += 210.0
	# ground mist hugging the floor line
	ci.draw_rect(Rect2(x0, gy - 46.0, x1 - x0, 72.0), Color(0.63, 0.67, 0.78, 0.06), true)

static func draw_torches(ci: CanvasItem, arena: Dictionary, time_v: float) -> void:
	var torches: Array = arena["torches"]
	for i in torches.size():
		var tx := float(torches[i])
		var flick := 0.75 + sin(time_v * 9.0 + i * 2.4) * 0.15 + sin(time_v * 23.0 + i) * 0.1
		# warm pool of light on the floor
		DrawX.radial_ellipse(ci, Vector2(tx, 6), 190.0 * flick, 58.0 * flick,
			Color(1.0, 0.59, 0.27, 0.30), Color(1.0, 0.47, 0.2, 0.10))
		# pole with bracket
		ci.draw_rect(Rect2(tx - 4, -150, 8, 150), Color("08080e"), true)
		ci.draw_rect(Rect2(tx - 12, -150, 24, 6), Color("08080e"), true)
		# flame glow
		DrawX.radial(ci, Vector2(tx, -164), 110.0 * flick,
			Color(1.0, 0.78, 0.51, 0.95), Color(1.0, 0.51, 0.22, 0.5))
		# flame body: outer + core
		ci.draw_circle(Vector2(tx, -164), 9.0 * flick, Color("ff9a4a"))
		ci.draw_circle(Vector2(tx, -168), 4.5 * flick, Color("ffe0b0"))
		ci.draw_circle(Vector2(tx, -158), 6.0 * flick, Color("ff7a2f"))

# soft ground shadow / reflection under a fighter
static func draw_fighter_shadow(ci: CanvasItem, x: float, y: float, width: float, alpha: float = 0.45) -> void:
	DrawX.radial_ellipse(ci, Vector2(x, y + 4.0), width, width * 0.22,
		Color(0, 0, 0, alpha), Color(0, 0, 0, 0.0))

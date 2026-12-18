# Verlet chains for secondary motion: scarf, hair, cape.
# Port of js/animation/springs.js — draws tapered ribbons on a CanvasItem.
class_name VerletChain
extends RefCounted

var n := 6
var seg_len := 10.0
var gravity := 620.0
var damping := 0.86
var stiffness := 0.6
var max_stretch := 1.25
var pts: Array[Vector2] = []
var prev: Array[Vector2] = []
var wind := 0.0
var wind_t := 0.0
var root_x: Variant = null
var root_dir_x := 0.0
var root_dir_y := 0.0

func _init(segments: int = 6, seg_len_v: float = 10.0, gravity_v: float = 620.0,
		damping_v: float = 0.86, stiffness_v: float = 0.6, max_stretch_v: float = 1.25) -> void:
	n = segments
	seg_len = seg_len_v
	gravity = gravity_v
	damping = damping_v
	stiffness = stiffness_v
	max_stretch = max_stretch_v
	for i in n:
		pts.append(Vector2(0, i * seg_len))
		prev.append(Vector2(0, i * seg_len))
	wind_t = randf() * 10.0

func pin(x: float, y: float) -> void:
	root_x = x
	pts[0] = Vector2(x, y)
	prev[0] = Vector2(x, y)

func set_root(x: float, y: float, dir_x: float = 0.0, dir_y: float = 0.0) -> void:
	pin(x, y)
	root_dir_x = dir_x
	root_dir_y = dir_y

func step(dt: float, wind_amp: float = 40.0, attach_second: Variant = null) -> void:
	if dt <= 0.0:
		return
	wind_t += dt
	wind = sin(wind_t * 2.1) * wind_amp
	var g := gravity * dt * dt
	for i in range(1, n):
		var p := pts[i]
		var pr := prev[i]
		var vx := (p.x - pr.x) * damping
		var vy := (p.y - pr.y) * damping
		prev[i] = p
		pts[i] = Vector2(
			p.x + vx + wind * dt * dt * (float(i) / n) * 60.0,
			p.y + vy + g)
	if attach_second != null:
		var a2: Vector2 = attach_second
		pts[1] = a2
		prev[1] = a2
	# constraints (2 iterations)
	for _it in 2:
		for i in n - 1:
			var a := pts[i]
			var b := pts[i + 1]
			var dx := b.x - a.x
			var dy := b.y - a.y
			var d := sqrt(dx * dx + dy * dy)
			if d == 0.0:
				d = 0.0001
			var diff := (d - seg_len) / d * stiffness
			var mx := dx * diff
			var my := dy * diff
			if i == 0:
				pts[i + 1] = b - Vector2(mx, my) * 2.0
			else:
				pts[i] = a + Vector2(mx, my)
				pts[i + 1] = b - Vector2(mx, my)
	# keep root pinned
	if root_x != null:
		pts[0].x = float(root_x)

# draw tapered ribbon with width falling off along the chain
func draw(ci: CanvasItem, width: float = 14.0, color: Color = Color("0b0b12"),
		rim: Color = Color(0, 0, 0, 0), rim_w: float = 3.0) -> void:
	if n < 2:
		return
	var poly := PackedVector2Array()
	for i in n:
		var p := pts[i]
		var q := pts[mini(i + 1, n - 1)]
		var d := q - p
		var ln := d.length()
		if ln == 0.0:
			ln = 1.0
		var normal := Vector2(-d.y / ln, d.x / ln)
		var w := (width * (1.0 - float(i) / n)) * 0.5
		poly.append(p + normal * w)
	for i in range(n - 1, -1, -1):
		var p := pts[i]
		var q := pts[maxi(i - 1, 0)]
		var d := q - p
		var ln := d.length()
		if ln == 0.0:
			ln = 1.0
		var normal := Vector2(-d.y / ln, d.x / ln)
		var w := (width * (1.0 - float(i) / n)) * 0.5
		poly.append(p - normal * w)
	ci.draw_colored_polygon(poly, color)
	if rim.a > 0.0:
		poly.append(poly[0])
		ci.draw_polyline(poly, rim, rim_w)

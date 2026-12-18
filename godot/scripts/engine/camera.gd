# Camera: follows fighter midpoint, smooth zoom, directional shake.
class_name GameCamera
extends RefCounted

var x := 0.0
var y := 0.0
var zoom := 1.0
var target_zoom := 1.0
var shake_amt := 0.0
var shake_t := 0.0
var base_zoom := 1.0
var bounds := {"minX": -1e9, "maxX": 1e9, "minY": -1e9, "maxY": 1e9}
var smooth := 6.0
var ox := 0.0
var oy := 0.0
var shake_ang: Variant = null  # null or float angle

func set_bounds(b: Dictionary) -> void:
	bounds = b

func follow(mid_x: float, mid_y: float, dist: float, dt: float) -> void:
	# zoom out when fighters apart, in when close
	var want := base_zoom * clampf(640.0 / maxf(420.0, dist), 0.62, 1.18)
	target_zoom = want
	var k := 1.0 - exp(-smooth * dt)
	x += (mid_x - x) * k
	y += (mid_y - y) * k
	zoom += (target_zoom - zoom) * (1.0 - exp(-4.0 * dt))
	x = clampf(x, bounds["minX"], bounds["maxX"])
	y = clampf(y, bounds["minY"], bounds["maxY"])

# directional shake: kick along the force angle, pow-1.6 taper
func shake(amount: float, angle: Variant = null) -> void:
	shake_amt = minf(26.0, maxf(shake_amt, amount))
	shake_t = 0.32
	if angle != null:
		shake_ang = angle

func update(dt: float) -> void:
	if shake_t > 0.0:
		shake_t -= dt
		var s := shake_amt * pow(maxf(0.0, shake_t) / 0.32, 1.6)
		if shake_ang != null:
			var a := float(shake_ang)
			ox = cos(a) * s * 0.75 + randf_range(-1.0, 1.0) * s * 0.45
			oy = sin(a) * s * 0.75 + randf_range(-1.0, 1.0) * s * 0.45
		else:
			ox = randf_range(-1.0, 1.0) * s
			oy = randf_range(-1.0, 1.0) * s
		if shake_t <= 0.0:
			shake_amt = 0.0
			shake_ang = null
			ox = 0.0
			oy = 0.0
	else:
		ox = 0.0
		oy = 0.0

# uniform scale for design space 1280x720
func view_scale(view_w: float, view_h: float) -> float:
	return minf(view_w / 1280.0, view_h / 720.0) * zoom

func screen_to_world(px: float, py: float, view_w: float, view_h: float) -> Vector2:
	var s := view_scale(view_w, view_h)
	return Vector2((px - view_w / 2.0) / s + x, (py - view_h / 2.0) / s + y)

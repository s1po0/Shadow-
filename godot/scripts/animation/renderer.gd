# Silhouette renderer: near-black tapered limbs, rim-light, glowing eyes,
# armor/helmet layers, weapon attach, blade trail.
# Port of js/animation/renderer.js — glow approximated with layered strokes.
class_name FighterRenderer
extends RefCounted

const LIMB_W := {
	"spine": [30, 34], "chest": [34, 30], "neck": [10, 11],
	"upperArmL": [13, 11], "foreArmL": [11, 9], "handL": [9, 7],
	"upperArmR": [14, 11], "foreArmR": [11, 9], "handR": [9, 7],
	"thighL": [17, 13], "shinL": [13, 9], "footL": [10, 7],
	"thighR": [18, 13], "shinR": [13, 9], "footR": [10, 7],
}
const BACK_LIMBS := ["upperArmL", "foreArmL", "handL", "thighL", "shinL", "footL"]
const FRONT_LIMBS := ["upperArmR", "foreArmR", "handR", "thighR", "shinR", "footR"]

# tapered capsule polygon between two points with start/end widths
static func limb_poly(a: Vector2, b: Vector2, w0: float, w1: float) -> PackedVector2Array:
	var d := b - a
	var length := d.length()
	if length == 0.0:
		length = 1.0
		d = Vector2(1, 0)
	var n := Vector2(-d.y / length, d.x / length)
	var pts := PackedVector2Array()
	# side A
	pts.append(a + n * w0)
	pts.append(b + n * w1)
	# rounded end at b
	var base := atan2(n.y, n.x)
	for i in range(1, 12):
		var ang := base + PI * (float(i) / 12.0)
		pts.append(b + Vector2(cos(ang), sin(ang)) * w1)
	pts.append(b - n * w1)
	pts.append(a - n * w0)
	# rounded end at a
	var base2 := atan2(-n.y, -n.x)
	for i in range(1, 12):
		var ang := base2 + PI * (float(i) / 12.0)
		pts.append(a + Vector2(cos(ang), sin(ang)) * w0)
	return pts

static func _limb_pts(fk: Dictionary, name: String, s: float) -> PackedVector2Array:
	if not fk["pos"].has(name):
		return PackedVector2Array()
	var w: Array = LIMB_W.get(name, [10, 8])
	var a: Vector2 = fk["pos"][name]
	var b := SkeletonRig.bone_tip(fk, name)
	return limb_poly(a, b, float(w[0]) * s, float(w[1]) * s)

static func _stroke_pass(ci: CanvasItem, fk: Dictionary, s: float, rim: Color) -> void:
	# layered strokes approximate ctx.shadowBlur glow
	for pass_i in 3:
		var width := (4.0 + (2.0 - pass_i) * 1.5) * s
		var alpha := [0.16, 0.3, 1.0][pass_i]
		var col := Color(rim.r, rim.g, rim.b, alpha)
		for n in BACK_LIMBS + FRONT_LIMBS:
			var pts := _limb_pts(fk, n, s)
			if pts.size() > 2:
				pts.append(pts[0])
				ci.draw_polyline(pts, col, width)
		if fk["pos"].has("spine") and fk["pos"].has("chest"):
			var pelvis: Vector2 = fk["pos"]["pelvis"]
			var spine: Vector2 = fk["pos"]["spine"]
			var chest: Vector2 = fk["pos"]["chest"]
			var p1 := limb_poly(pelvis, spine, 20.0 * s, 24.0 * s)
			p1.append(p1[0])
			ci.draw_polyline(p1, col, width)
			var p2 := limb_poly(spine, chest, 26.0 * s, 22.0 * s)
			p2.append(p2[0])
			ci.draw_polyline(p2, col, width)
			var ellipse_pts := PackedVector2Array()
			var ang0 := deg_to_rad(float(fk["ang"].get("pelvis", 0.0)))
			for i in 20:
				var ea := i * TAU / 20.0
				ellipse_pts.append(pelvis + Vector2(cos(ea + ang0) * 20.0 * s, sin(ea + ang0) * 15.0 * s))
			ellipse_pts.append(ellipse_pts[0])
			ci.draw_polyline(ellipse_pts, col, width)
		if fk["pos"].has("neck"):
			var n_end := SkeletonRig.bone_tip(fk, "neck")
			var src: Vector2 = fk["pos"].get("chest", fk["pos"]["neck"])
			var p3 := limb_poly(src, n_end, 9.0 * s, 11.0 * s)
			p3.append(p3[0])
			ci.draw_polyline(p3, col, width)
			# head silhouette stroke
			var head_pts := _head_ellipse(fk, s)
			head_pts.append(head_pts[0])
			ci.draw_polyline(head_pts, col, width)

static func _head_ellipse(fk: Dictionary, s: float) -> PackedVector2Array:
	var head := SkeletonRig.bone_tip(fk, "neck")
	var r := 15.0 * s
	var pts := PackedVector2Array()
	for i in 24:
		var ea := i * TAU / 24.0
		pts.append(head + Vector2(cos(ea) * r * 0.95, sin(ea) * r * 1.08 - r * 0.15))
	return pts

static func _paint_body(ci: CanvasItem, fk: Dictionary, s: float, fill: Color) -> void:
	for n in BACK_LIMBS:
		var pts := _limb_pts(fk, n, s)
		if pts.size() > 2:
			ci.draw_colored_polygon(pts, fill)
	# torso: spine + chest as one mass
	if fk["pos"].has("spine") and fk["pos"].has("chest"):
		var pelvis: Vector2 = fk["pos"]["pelvis"]
		var spine: Vector2 = fk["pos"]["spine"]
		var chest: Vector2 = fk["pos"]["chest"]
		ci.draw_colored_polygon(limb_poly(pelvis, spine, 20.0 * s, 24.0 * s), fill)
		ci.draw_colored_polygon(limb_poly(spine, chest, 26.0 * s, 22.0 * s), fill)
		# pelvis block
		var ang0 := deg_to_rad(float(fk["ang"].get("pelvis", 0.0)))
		var ep := PackedVector2Array()
		for i in 20:
			var ea := i * TAU / 20.0
			ep.append(pelvis + Vector2(cos(ea + ang0) * 20.0 * s, sin(ea + ang0) * 15.0 * s))
		ci.draw_colored_polygon(ep, fill)
	# neck + head
	if fk["pos"].has("neck"):
		var n_end := SkeletonRig.bone_tip(fk, "neck")
		var src: Vector2 = fk["pos"].get("chest", fk["pos"]["neck"])
		ci.draw_colored_polygon(limb_poly(src, n_end, 9.0 * s, 11.0 * s), fill)
		ci.draw_colored_polygon(_head_ellipse(fk, s), fill)
	for n in FRONT_LIMBS:
		var pts2 := _limb_pts(fk, n, s)
		if pts2.size() > 2:
			ci.draw_colored_polygon(pts2, fill)

static func _draw_eyes(ci: CanvasItem, fk: Dictionary, s: float, color: Color) -> void:
	if not fk["pos"].has("neck"):
		return
	var head := SkeletonRig.bone_tip(fk, "neck")
	var f := int(fk.get("facing", 1))
	for i in 2:
		DrawX.radial(ci, Vector2(head.x + 6.5 * s * f + float(i) * 2.4 * s * f, head.y - 1.0 * s),
			6.0 * s, Color(color.r, color.g, color.b, 0.9), Color(color.r, color.g, color.b, 0.0))
	# actual eye dots
	ci.draw_circle(Vector2(head.x + 6.5 * s * f, head.y - 1.0 * s), 3.6 * s, color)

# armor / helmet layers that change the silhouette
static func _draw_armor(ci: CanvasItem, fk: Dictionary, s: float, fighter: Fighter, color: Color) -> void:
	if fighter.armor_item != null and fk["pos"].has("chest") and fk["pos"].has("spine"):
		var a: Vector2 = fk["pos"]["spine"]
		var b: Vector2 = fk["pos"]["chest"]
		var d := b - a
		var length := d.length()
		if length == 0.0:
			length = 1.0
			d = Vector2(0, -1)
		var n := Vector2(-d.y / length, d.x / length)
		var tier := str(fighter.get("armorTier", "common"))
		var bulge := 26.0 if tier == "legendary" else 23.0 if tier == "epic" else 21.0 if tier == "rare" else 18.0
		var f := int(fk.get("facing", 1))
		var poly := PackedVector2Array([
			a + n * bulge * s, b + n * (bulge + 4.0) * s])
		if fk["pos"].has("shoulderR"):
			var shR: Vector2 = fk["pos"]["shoulderR"]
			poly.append(Vector2(shR.x + 12.0 * s * f, shR.y - 4.0 * s))
		if fk["pos"].has("shoulderL"):
			var shL: Vector2 = fk["pos"]["shoulderL"]
			poly.append(Vector2(shL.x - 12.0 * s * f, shL.y - 4.0 * s))
		poly.append(b - n * 12.0 * s)
		poly.append(a - n * 16.0 * s)
		ci.draw_colored_polygon(poly, Color("050509"))
		var trim := Color(color.r, color.g, color.b, 0.85)
		poly.append(poly[0])
		ci.draw_polyline(poly, trim, 2.4 * s)
	if fighter.helmet_item != null and fk["pos"].has("neck"):
		var head := SkeletonRig.bone_tip(fk, "neck")
		var r := 15.0 * s
		var f2 := int(fk.get("facing", 1))
		var ink := Color("050509")
		var htier := str(fighter.get("helmetTier", "common"))
		var hel := PackedVector2Array()
		for i in 20:
			var ea := i * TAU / 20.0
			hel.append(head + Vector2(cos(ea) * r * 1.05, sin(ea) * r * 0.9 - r * 0.35))
		ci.draw_colored_polygon(hel, ink)
		match htier:
			"legendary":
				# horned crown strokes
				ci.draw_polyline(DrawX.quad_points(head + Vector2(-r * 0.7, -r * 0.7),
					head + Vector2(-r * 1.6, -r * 1.9), head + Vector2(-r * 0.5, -r * 1.5)), ink, 4.0 * s)
				ci.draw_polyline(DrawX.quad_points(head + Vector2(r * 0.7 * f2, -r * 0.7),
					head + Vector2(r * 1.7 * f2, -r * 1.9), head + Vector2(r * 0.6 * f2, -r * 1.5)), ink, 4.0 * s)
			"epic":
				ci.draw_rect(Rect2(head.x - r * 1.1, head.y - r * 0.4, r * 2.2, 3.0 * s), ink, true)
			"rare":
				var visor := PackedVector2Array([
					Vector2(head.x - r * f2, head.y - r * 0.3),
					Vector2(head.x + r * 1.3 * f2, head.y - r * 0.1),
					Vector2(head.x + r * 1.3 * f2, head.y + r * 0.3),
					Vector2(head.x - r * f2, head.y + r * 0.2)])
				ci.draw_colored_polygon(visor, ink)
			_:
				pass

# Main entry: draw a fighter from its fk + pose
static func draw_fighter(ci: CanvasItem, fighter: Fighter, opts: Dictionary = {}) -> void:
	var fk: Dictionary = fighter.fk
	if fk.is_empty():
		return
	var s: float = fk.get("scale", 1.0)
	var color: Color = fighter.color
	var rim := Color("ff3d3d") if fighter.is_rage else color
	var quality := str(opts.get("quality", "high"))
	var flashing := fighter.hurt_flash > 0.0

	# impact squash & stretch: energy transfer on hit / landing (10-20%)
	if fighter.squash_t > 0.0:
		var k := pow(minf(1.0, fighter.squash_t / 0.16), 0.8)
		ci.draw_set_transform(Vector2(fighter.x, fighter.y), 0.0,
			Vector2(1.0 + 0.13 * k, 1.0 - 0.17 * k))
	else:
		ci.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)

	# aura when raging
	if fighter.is_rage:
		DrawX.radial(ci, Vector2(fighter.x, fighter.y - 70.0), 120.0,
			Color(1.0, 0.235, 0.235, 0.35), Color(1.0, 0.235, 0.235, 0.0))

	# backlight halo: silhouette pops off the scenery
	if not flashing and quality != "low":
		DrawX.radial(ci, Vector2(fighter.x, fighter.y - 78.0), 115.0 * s,
			Color(rim.r, rim.g, rim.b, 0.19), Color(rim.r, rim.g, rim.b, 0.0))

	# pass 1: rim glow (layered stroke)
	if not flashing and quality != "low":
		_stroke_pass(ci, fk, s, rim)

	# pass 2: solid black body (covers interior strokes)
	var fill := Color.WHITE if flashing else Color("040408")
	_paint_body(ci, fk, s, fill)

	# armor layers on top
	_draw_armor(ci, fk, s, fighter, Color.WHITE if flashing else color)

	# scarf / hair behind head
	if quality != "low":
		fighter.scarf.draw(ci, 13.0 * s, Color("040408"),
			Color.WHITE if flashing else rim, 1.6 * s)
		fighter.hair.draw(ci, 9.0 * s, Color("040408"),
			Color.WHITE if flashing else rim, 1.4 * s)

	# weapon in hand
	var cls := str(fighter.weapon_stats["cls"]["id"]) if fighter.weapon_stats != null else "fists"
	if cls != "fists" and fk["pos"].has("handR"):
		var tip := SkeletonRig.bone_tip(fk, "handR")
		var ang := deg_to_rad(float(fk["ang"]["handR"]))
		ci.draw_set_transform(tip, ang, Vector2.ONE)
		var tier := str(fighter.weapon_stats["tier"]["id"]) if fighter.weapon_stats != null else "common"
		var tier_col := Color("ff6a5a") if fighter.is_rage else tier_color(tier)
		WeaponRig.draw_weapon(ci, cls, tier, float(fighter.weapon_stats["reach"]) * s * 0.9, tier_col)
		ci.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)

	# blade trail (world space)
	if quality != "low":
		fighter.trail.draw(ci, Color("ff5a50") if fighter.is_rage else Color(1.0, 0.667, 0.353))

	# eyes last (on top of helmet)
	_draw_eyes(ci, fk, s, Color.WHITE if flashing else fighter.get("eyeColor", Color("4fd8ff")))
	ci.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)

static func tier_color(tier: String) -> Color:
	match tier:
		"rare":
			return Color("4fd8ff")
		"epic":
			return Color("c46bff")
		"legendary":
			return Color("ffb347")
		_:
			return Color("9aa0b0")

# quick portrait for versus/results screens
static func draw_portrait(ci: CanvasItem, w: float, h: float, color: Color) -> void:
	DrawX.radial(ci, Vector2(w * 0.5, h * 0.5), w * 0.7,
		Color(color.r, color.g, color.b, 0.33), Color("0a0a14"))
	var body := Color("05050a")
	var cx := w * 0.5
	var cy := h * 0.44
	var r := w * 0.16
	var head := PackedVector2Array()
	for i in 20:
		var ea := i * TAU / 20.0
		head.append(Vector2(cx + cos(ea) * r, cy + sin(ea) * r * 1.12))
	ci.draw_colored_polygon(head, body)
	head.append(head[0])
	ci.draw_polyline(head, color, 2.0)
	var shoulders := PackedVector2Array()
	shoulders.append(Vector2(cx - w * 0.32, h))
	shoulders.append_array(DrawX.quad_points(Vector2(cx - w * 0.3, cy + r * 1.5),
		Vector2(cx - r * 0.6, cy + r * 1.15), Vector2(cx - r * 0.6, cy + r * 1.15)))
	shoulders.append(Vector2(cx + r * 0.6, cy + r * 1.15))
	shoulders.append_array(DrawX.quad_points(Vector2(cx + r * 0.6, cy + r * 1.15),
		Vector2(cx + w * 0.3, cy + r * 1.5), Vector2(cx + w * 0.32, h)))
	ci.draw_colored_polygon(shoulders, body)
	shoulders.append(shoulders[0])
	ci.draw_polyline(shoulders, color, 2.0)
	ci.draw_circle(Vector2(cx + r * 0.4, cy), r * 0.16, color)

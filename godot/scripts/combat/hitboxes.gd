# Hit detection: swept capsules between prev/cur frame weapon positions
# (no tunnelling), body hurtboxes (head/torso/legs), one-swing-one-hit.
# Port of js/combat/hitboxes.js.
class_name HitGeom
extends RefCounted

static func dist_to_segment(p: Vector2, a: Vector2, b: Vector2) -> float:
	var ab := b - a
	var len2 := ab.length_squared()
	if len2 < 1e-9:
		return p.distance_to(a)
	var t := clampf((p - a).dot(ab) / len2, 0.0, 1.0)
	return p.distance_to(a + ab * t)

static func _orient(p: Vector2, q: Vector2, r: Vector2) -> float:
	return (q.y - p.y) * (r.x - q.x) - (q.x - p.x) * (r.y - q.y)

static func _on_seg(p: Vector2, q: Vector2, r: Vector2) -> bool:
	return minf(p.x, r.x) <= q.x and q.x <= maxf(p.x, r.x) and \
		minf(p.y, r.y) <= q.y and q.y <= maxf(p.y, r.y)

static func segments_intersect(p1: Vector2, q1: Vector2, p2: Vector2, q2: Vector2) -> bool:
	var o1 := _orient(p1, q1, p2)
	var o2 := _orient(p1, q1, q2)
	var o3 := _orient(p2, q2, p1)
	var o4 := _orient(p2, q2, q1)
	if o1 == 0.0 and _on_seg(p1, p2, q1):
		return true
	if o2 == 0.0 and _on_seg(p1, q2, q1):
		return true
	if o3 == 0.0 and _on_seg(p2, p1, q2):
		return true
	if o4 == 0.0 and _on_seg(p2, q1, q2):
		return true
	return (o1 > 0.0) != (o2 > 0.0) and (o3 > 0.0) != (o4 > 0.0)

# segment vs segment distance (for capsule-capsule)
static func seg_seg_dist(a: Vector2, b: Vector2, c: Vector2, d: Vector2) -> float:
	if segments_intersect(a, b, c, d):
		return 0.0
	return minf(minf(dist_to_segment(a, c, d), dist_to_segment(b, c, d)),
		minf(dist_to_segment(c, a, b), dist_to_segment(d, a, b)))

const BONE_LENS := {"thighL": 52.0, "shinL": 50.0, "thighR": 52.0, "shinR": 50.0, "head": 26.0}

static func _bone_end(fk: Dictionary, name: String) -> Vector2:
	var rad := deg_to_rad(float(fk["ang"][name]))
	var length := float(BONE_LENS.get(name, 20.0)) * float(fk["scale"])
	return fk["pos"][name] + Vector2(cos(rad), sin(rad)) * length

# Build hurtboxes from FK skeleton (world space). Capsules:
# {part, a, b, r, bonus}
static func build_hurtboxes(fk: Dictionary, sc: float = 1.0) -> Array:
	var P: Dictionary = fk["pos"]
	var box: Array = []
	if P.has("head") and P.has("neck"):
		box.append({"part": "head", "a": P["head"], "b": P["head"], "r": 16.0 * sc, "bonus": 1.6})
	if P.has("spine") and P.has("chest"):
		box.append({"part": "torso", "a": P["spine"], "b": P["chest"], "r": 20.0 * sc, "bonus": 1.0})
		box.append({"part": "torso", "a": P["pelvis"], "b": P["spine"], "r": 19.0 * sc, "bonus": 1.0})
	for l in ["thighL", "shinL", "thighR", "shinR"]:
		if P.has(l):
			box.append({"part": "legs", "a": P[l], "b": _bone_end(fk, l), "r": 13.0 * sc, "bonus": 0.85})
	return box

# Weapon attack hitbox: swept capsule from previous blade segment to current.
static func make_sweep(prev: Dictionary, cur: Dictionary) -> Dictionary:
	return {"prevBase": prev["base"], "prevTip": prev["tip"], "base": cur["base"], "tip": cur["tip"]}

static func sweep_hits_box(sweep: Dictionary, box: Dictionary) -> bool:
	var r: float = box["r"]
	var pairs := [
		[sweep["prevTip"], sweep["tip"]],
		[sweep["prevBase"], sweep["base"]],
		[sweep["prevTip"], sweep["base"]],
		[sweep["prevBase"], sweep["tip"]],
	]
	for pair in pairs:
		if seg_seg_dist(pair[0], pair[1], box["a"], box["b"]) <= r + 6.0:
			return true
	return false

# Static capsule (e.g. magic projectile core) vs hurtbox
static func capsule_hits_box(a: Vector2, b: Vector2, r: float, box: Dictionary) -> bool:
	return seg_seg_dist(a, b, box["a"], box["b"]) <= r + float(box["r"])

# point in ring (for shockwave rings)
static func ring_hits_box(cx: float, cy: float, radius: float, thickness: float, box: Dictionary) -> bool:
	var c := Vector2(cx, cy)
	var d1 := dist_to_segment(box["a"], c, c)
	var d2 := dist_to_segment(box["b"], c, c)
	var d := minf(d1, d2)
	return d <= radius + float(box["r"]) and d >= radius - thickness - float(box["r"])

# Hit result helper: picks first box hit
static func first_hit(sweep: Dictionary, boxes: Array) -> Variant:
	for box in boxes:
		if sweep_hits_box(sweep, box):
			return box
	return null

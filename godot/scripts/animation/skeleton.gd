# Skeletal rig: joints with parent-relative angles, limits, bone lengths.
# FK for upper body; legs solved with two-bone IK (ik.gd). Units: pixels.
# Pose angles in degrees, 0 = rest direction. Port of js/animation/skeleton.js.
class_name SkeletonRig
extends RefCounted

const JOINTS: Array[Dictionary] = [
	{"name": "pelvis", "parent": "", "rest": 0, "len": 0, "min": -40, "max": 40},
	{"name": "spine", "parent": "pelvis", "rest": -90, "len": 46, "min": -35, "max": 45},
	{"name": "chest", "parent": "spine", "rest": 0, "len": 44, "min": -30, "max": 30},
	{"name": "neck", "parent": "chest", "rest": -90, "len": 12, "min": -25, "max": 25},
	{"name": "head", "parent": "neck", "rest": 0, "len": 26, "min": -30, "max": 30},
	{"name": "shoulderL", "parent": "chest", "rest": 90, "len": 0, "min": -180, "max": 180},
	{"name": "upperArmL", "parent": "shoulderL", "rest": 0, "len": 40, "min": -150, "max": 150},
	{"name": "foreArmL", "parent": "upperArmL", "rest": 0, "len": 38, "min": -150, "max": 10},
	{"name": "handL", "parent": "foreArmL", "rest": 0, "len": 12, "min": -60, "max": 60},
	{"name": "shoulderR", "parent": "chest", "rest": 90, "len": 0, "min": -180, "max": 180},
	{"name": "upperArmR", "parent": "shoulderR", "rest": 0, "len": 40, "min": -150, "max": 150},
	{"name": "foreArmR", "parent": "upperArmR", "rest": 0, "len": 38, "min": -150, "max": 10},
	{"name": "handR", "parent": "foreArmR", "rest": 0, "len": 12, "min": -60, "max": 60},
	{"name": "hipL", "parent": "pelvis", "rest": 90, "len": 0, "min": -180, "max": 180},
	{"name": "thighL", "parent": "hipL", "rest": 0, "len": 52, "min": -95, "max": 130},
	{"name": "shinL", "parent": "thighL", "rest": 0, "len": 50, "min": -150, "max": 5},
	{"name": "footL", "parent": "shinL", "rest": 90, "len": 20, "min": -50, "max": 50},
	{"name": "hipR", "parent": "pelvis", "rest": 90, "len": 0, "min": -180, "max": 180},
	{"name": "thighR", "parent": "hipR", "rest": 0, "len": 52, "min": -95, "max": 130},
	{"name": "shinR", "parent": "thighR", "rest": 0, "len": 50, "min": -150, "max": 5},
	{"name": "footR", "parent": "shinR", "rest": 90, "len": 20, "min": -50, "max": 50},
]

static var JOINT_INDEX: Dictionary = {}

static func _static_init() -> void:
	for i in JOINTS.size():
		JOINT_INDEX[JOINTS[i]["name"]] = i

static func base_pose() -> Dictionary:
	var p := {"rootX": 0.0, "rootY": 0.0, "lean": 0.0}
	for j in JOINTS:
		p[j["name"]] = 0.0
	return p

# merge overlay onto a duplicate of base (port of JS object spread)
static func overlay(base: Dictionary, over: Dictionary) -> Dictionary:
	var d := base.duplicate()
	for k in over.keys():
		d[k] = over[k]
	return d

static func clamp_pose(pose: Dictionary) -> Dictionary:
	var out := pose.duplicate()
	for j in JOINTS:
		var n: String = j["name"]
		if out.has(n):
			out[n] = clampf(float(out[n]), float(j["min"]), float(j["max"]))
	return out

static func lerp(a: float, b: float, t: float) -> float:
	return a + (b - a) * t

static func lerp_pose(a: Dictionary, b: Dictionary, t: float) -> Dictionary:
	var out := {
		"rootX": lerp(float(a.get("rootX", 0)), float(b.get("rootX", 0)), t),
		"rootY": lerp(float(a.get("rootY", 0)), float(b.get("rootY", 0)), t),
		"lean": lerp(float(a.get("lean", 0)), float(b.get("lean", 0)), t),
	}
	for j in JOINTS:
		var n: String = j["name"]
		out[n] = lerp(float(a.get(n, 0.0)), float(b.get(n, 0.0)), t)
	return out

# Forward kinematics: world position + angle of every joint.
# Returns {"pos": {name: Vector2}, "ang": {name: deg}, "scale", "facing"}.
static func solve_fk(pose: Dictionary, sc: float = 1.0, facing: int = 1) -> Dictionary:
	var pos: Dictionary = {}
	var ang: Dictionary = {}
	var lean: float = float(pose.get("lean", 0.0)) * facing
	for j in JOINTS:
		var name: String = j["name"]
		var parent: String = j["parent"]
		var parent_world := 0.0
		var px := 0.0
		var py := 0.0
		if parent != "":
			parent_world = float(ang[parent])
			var pw: Vector2 = pos[parent]
			px = pw.x
			py = pw.y
		else:
			pos["pelvis"] = Vector2(float(pose.get("rootX", 0.0)) * facing, float(pose.get("rootY", 0.0)))
			ang["pelvis"] = lean
			continue
		var local: float = float(j["rest"]) + float(pose.get(name, 0.0))
		var world := parent_world + local
		if name == "shoulderL" or name == "shoulderR":
			world = parent_world + 90.0 + float(pose.get(name, 0.0)) * facing
		if name == "hipL" or name == "hipR":
			world = parent_world + 90.0 + float(pose.get(name, 0.0))
		ang[name] = world
		var rad := deg_to_rad(world)
		var ax := px
		var ay := py
		if name == "shoulderL":
			ax = px - 8.0 * sc * facing
			ay = py + 4.0 * sc
		elif name == "shoulderR":
			ax = px + 8.0 * sc * facing
			ay = py + 4.0 * sc
		elif name == "hipL":
			ax = px - 7.0 * sc * facing
			ay = py - 2.0 * sc
		elif name == "hipR":
			ax = px + 7.0 * sc * facing
			ay = py - 2.0 * sc
		else:
			var prad := deg_to_rad(parent_world)
			var plen := float(JOINTS[JOINT_INDEX[parent]].get("len", 0)) * sc
			ax = px + cos(prad) * plen
			ay = py + sin(prad) * plen
		# store joint ORIGIN; bone extends from here by len along world angle
		pos[name] = Vector2(ax, ay)
	return {"pos": pos, "ang": ang, "scale": sc, "facing": facing}

# world point at the far end of a bone
static func bone_tip(fk: Dictionary, name: String) -> Vector2:
	var j: Dictionary = JOINTS[JOINT_INDEX[name]]
	var o: Vector2 = fk["pos"][name]
	var rad := deg_to_rad(float(fk["ang"][name]))
	return o + Vector2(cos(rad), sin(rad)) * float(j["len"]) * float(fk["scale"])

# mid point of a bone (for hitbox capsules)
static func bone_mid(fk: Dictionary, name: String) -> Vector2:
	var j: Dictionary = JOINTS[JOINT_INDEX[name]]
	var o: Vector2 = fk["pos"][name]
	var rad := deg_to_rad(float(fk["ang"][name]))
	return o + Vector2(cos(rad), sin(rad)) * float(j["len"]) * float(fk["scale"]) * 0.5

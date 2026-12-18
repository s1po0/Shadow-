# Two-bone IK for legs so feet stay planted (no slide / float).
# Port of js/animation/ik.js — angles in degrees, positions in pixels.
class_name LegIK
extends RefCounted

const THIGH_LIMIT := [-95.0, 130.0]
const SHIN_LIMIT := [-150.0, 5.0]

# Solve in world space. Returns {thighDeg, shinDeg, knee, foot} (WORLD angles).
static func solve_two_bone(hip: Vector2, target: Vector2, l1: float, l2: float, bend_dir: float = 1.0) -> Dictionary:
	var dx := target.x - hip.x
	var dy := target.y - hip.y
	var d := sqrt(dx * dx + dy * dy)
	var max_d := (l1 + l2) * 0.999
	var max_min := absf(l1 - l2) + 0.01
	if d < 0.0001:
		dx = 0.0
		dy = 1.0
		d = 0.0001
	if d > max_d:
		dx *= max_d / d
		dy *= max_d / d
		d = max_d
	if d < max_min:
		dx *= max_min / d
		dy *= max_min / d
		d = max_min
	var base_ang := atan2(dy, dx)
	var cos_a := (l1 * l1 + d * d - l2 * l2) / (2.0 * l1 * d)
	var a := acos(clampf(cos_a, -1.0, 1.0))
	var thigh_world := base_ang - a * bend_dir
	var knee := hip + Vector2(cos(thigh_world), sin(thigh_world)) * l1
	var shin_world := atan2(target.y - knee.y, target.x - knee.x)
	return {
		"thighDeg": rad_to_deg(thigh_world),
		"shinDeg": rad_to_deg(shin_world),
		"knee": knee,
		"foot": knee + Vector2(cos(shin_world), sin(shin_world)) * l2,
	}

# Convert world bone angle into parent-relative pose delta.
static func world_to_pose(world_deg: float, parent_world_deg: float, rest_deg: float) -> float:
	return world_deg - parent_world_deg - rest_deg

# Mutate pose thigh/shin so the leg IK reaches the world-space foot target.
static func apply_leg_ik(pose: Dictionary, fk: Dictionary, side: String, target: Vector2,
		sc: float = 1.0, bend_dir: float = 1.0) -> void:
	var hip_name := "hipL" if side == "L" else "hipR"
	var thigh_name := "thighL" if side == "L" else "thighR"
	var shin_name := "shinL" if side == "L" else "shinR"
	var l1 := 52.0 * sc
	var l2 := 50.0 * sc
	if not fk["pos"].has(hip_name):
		return
	var hip: Vector2 = fk["pos"][hip_name]
	var res := solve_two_bone(hip, target, l1, l2, bend_dir)
	var pelvis_world := float(fk["ang"].get("pelvis", 0.0))
	var thigh_parent_world := pelvis_world + 90.0
	pose[thigh_name] = clampf(float(res["thighDeg"]) - thigh_parent_world, THIGH_LIMIT[0], THIGH_LIMIT[1])
	pose[shin_name] = clampf(float(res["shinDeg"]) - float(res["thighDeg"]), SHIN_LIMIT[0], SHIN_LIMIT[1])

# Foot target for locomotion: stride driven by distance travelled.
# phase 0..1, ground_y: ground y. Returns world Vector2.
static func foot_target(gx: float, gy: float, stride_phase: float, stride_len: float,
		lift: float, ground_y: float, sc: float = 1.0) -> Vector2:
	var p := fposmod(stride_phase, 1.0)
	var x := gx + (p - 0.5) * stride_len
	var y := ground_y
	if p > 0.6:
		var s := (p - 0.6) / 0.4
		y = ground_y - sin(s * PI) * lift * sc
	return Vector2(x, y)

# Pose keyframes + move animation tables.
# Every move: anticipation (startup) -> active (fast, overshoot) -> recovery.
# Angles in degrees. NEVER plain linear: easing lives in animator.gd.
# Port of js/animation/poses.js.
class_name Poses
extends RefCounted

const K_DEFAULTS := {"blendIn": 4, "loop": false, "cancelable": true}

static func _p(base: Dictionary, over: Dictionary) -> Dictionary:
	return SkeletonRig.overlay(base, over)

static func _k(f: int, pose: Dictionary, ease: String) -> Dictionary:
	return {"f": f, "pose": pose, "ease": ease}

static func _mk(o: Dictionary) -> Dictionary:
	var d := K_DEFAULTS.duplicate()
	d.merge(o)
	return d

# ---------- stance & locomotion base poses ----------
static func stance_pose() -> Dictionary:
	var p := SkeletonRig.base_pose()
	p["rootY"] = 6.0
	p["lean"] = 4.0
	p["spine"] = 6.0
	p["chest"] = -4.0
	p["neck"] = 2.0
	p["head"] = -2.0
	# guard: both arms up
	p["upperArmR"] = -55.0
	p["foreArmR"] = -95.0
	p["handR"] = -10.0
	p["upperArmL"] = -40.0
	p["foreArmL"] = -110.0
	p["handL"] = 8.0
	# legs bent, staggered stance
	p["thighL"] = -18.0
	p["shinL"] = -34.0
	p["footL"] = 22.0
	p["thighR"] = 26.0
	p["shinR"] = -48.0
	p["footR"] = -18.0
	return p

static func crouch_pose() -> Dictionary:
	var p := stance_pose()
	p["rootY"] = 52.0
	p["lean"] = 14.0
	p["spine"] = 14.0
	p["chest"] = -8.0
	p["thighL"] = -70.0
	p["shinL"] = -95.0
	p["footL"] = 62.0
	p["thighR"] = -48.0
	p["shinR"] = -110.0
	p["footR"] = 44.0
	p["upperArmR"] = -30.0
	p["foreArmR"] = -110.0
	p["upperArmL"] = -20.0
	p["foreArmL"] = -120.0
	return p

static func jump_pose(phase: String) -> Dictionary:
	var p := stance_pose()
	match phase:
		"crouch":
			p["rootY"] = 44.0
			p["lean"] = 12.0
			p["thighL"] = -55.0
			p["shinL"] = -85.0
			p["thighR"] = -40.0
			p["shinR"] = -95.0
			p["upperArmR"] = 30.0
			p["foreArmR"] = -40.0
			p["upperArmL"] = 20.0
			p["foreArmL"] = -50.0
		"rise":
			p["rootY"] = -6.0
			p["lean"] = -6.0
			p["thighL"] = -50.0
			p["shinL"] = -20.0
			p["footL"] = 30.0
			p["thighR"] = 30.0
			p["shinR"] = -75.0
			p["footR"] = -20.0
			p["upperArmR"] = -90.0
			p["foreArmR"] = -40.0
			p["upperArmL"] = -70.0
			p["foreArmL"] = -60.0
			p["spine"] = -6.0
		"fall":
			p["rootY"] = -2.0
			p["lean"] = 8.0
			p["thighL"] = -30.0
			p["shinL"] = -45.0
			p["thighR"] = 15.0
			p["shinR"] = -60.0
			p["upperArmR"] = -110.0
			p["foreArmR"] = -30.0
			p["upperArmL"] = -95.0
			p["foreArmL"] = -45.0
		_:
			p["rootY"] = 34.0
			p["lean"] = 14.0
			p["thighL"] = -55.0
			p["shinL"] = -80.0
			p["thighR"] = -35.0
			p["shinR"] = -95.0
			p["upperArmR"] = -10.0
			p["foreArmR"] = -70.0
			p["upperArmL"] = 0.0
			p["foreArmL"] = -80.0
	return p

static func block_pose(crouch: bool = false) -> Dictionary:
	var p := crouch_pose() if crouch else stance_pose()
	p["lean"] = 18.0 if crouch else 10.0
	p["spine"] = 18.0 if crouch else 10.0
	p["upperArmR"] = -85.0
	p["foreArmR"] = -115.0
	p["handR"] = 20.0
	p["upperArmL"] = -75.0
	p["foreArmL"] = -125.0
	p["handL"] = 15.0
	p["chest"] = -14.0
	return p

static func dash_pose(dir: int) -> Dictionary:
	var p := stance_pose()
	p["lean"] = 24.0 if dir > 0 else -14.0
	p["spine"] = 16.0 if dir > 0 else -8.0
	p["thighL"] = -60.0 if dir > 0 else 40.0
	p["shinL"] = -70.0
	p["thighR"] = 55.0 if dir > 0 else -55.0
	p["shinR"] = -40.0
	p["upperArmR"] = -20.0
	p["foreArmR"] = -60.0
	p["upperArmL"] = 30.0
	p["foreArmL"] = -30.0
	return p

# ---------- attack keyframes ----------
static func _punch_keys(kind: String) -> Array:
	var s := stance_pose()
	var out: Array = []
	if kind == "light":
		var wind := _p(s, {"chest": -20.0, "upperArmR": -30.0, "foreArmR": -130.0, "lean": -6.0, "spine": -4.0})
		var hit := _p(s, {"chest": 24.0, "upperArmR": -95.0, "foreArmR": -4.0, "handR": 6.0, "lean": 14.0, "spine": 14.0, "thighR": 34.0, "shinR": -40.0})
		var rec := _p(s, {"chest": -8.0, "upperArmR": -55.0, "foreArmR": -95.0, "lean": 4.0})
		out = [_k(0, wind, "easeInOut"), _k(5, hit, "easeOut"), _k(8, hit, "linear"), _k(16, rec, "easeOut")]
	else:
		var wind := _p(s, {"chest": -34.0, "upperArmR": -14.0, "foreArmR": -150.0, "lean": -14.0, "spine": -12.0, "rootX": -8.0})
		var hit := _p(s, {"chest": 34.0, "upperArmR": -105.0, "foreArmR": 2.0, "handR": 10.0, "lean": 22.0, "spine": 20.0, "rootX": 14.0, "thighR": 44.0, "shinR": -34.0})
		var rec := _p(s, {"chest": -10.0, "upperArmR": -50.0, "foreArmR": -100.0, "lean": 6.0, "rootX": 0.0})
		out = [_k(0, wind, "easeInOut"), _k(8, hit, "easeOut"), _k(12, hit, "linear"), _k(26, rec, "easeOut")]
	return out

static func _kick_keys(kind: String) -> Array:
	var s := stance_pose()
	var out: Array = []
	if kind == "light":
		var wind := _p(s, {"thighR": 10.0, "shinR": -70.0, "lean": -8.0, "upperArmR": -40.0, "foreArmR": -80.0})
		var hit := _p(s, {"thighR": -85.0, "shinR": -6.0, "footR": 40.0, "lean": -16.0, "spine": -10.0, "rootX": 6.0, "upperArmR": -20.0, "foreArmR": -60.0, "thighL": -6.0, "shinL": -20.0})
		var rec := _p(s, {"thighR": 26.0, "shinR": -48.0, "lean": 4.0})
		out = [_k(0, wind, "easeInOut"), _k(6, hit, "easeOut"), _k(9, hit, "linear"), _k(18, rec, "easeOut")]
	else:
		var wind := _p(s, {"thighR": 44.0, "shinR": -100.0, "lean": -16.0, "rootX": -10.0, "upperArmR": -70.0, "foreArmR": -60.0})
		var hit := _p(s, {"thighR": -110.0, "shinR": 4.0, "footR": 50.0, "lean": -30.0, "spine": -18.0, "rootX": 16.0, "upperArmR": 10.0, "foreArmR": -30.0, "thighL": 8.0, "shinL": -14.0, "rootY": -4.0})
		var rec := _p(s, {"thighR": 26.0, "shinR": -48.0, "lean": 4.0, "rootX": 0.0, "rootY": 6.0})
		out = [_k(0, wind, "easeInOut"), _k(9, hit, "easeOut"), _k(13, hit, "linear"), _k(28, rec, "easeOut")]
	return out

static func _sweep_keys() -> Array:
	var c := crouch_pose()
	var wind := _p(c, {"lean": 22.0, "thighR": -60.0, "shinR": -120.0, "upperArmR": -10.0})
	var hit := _p(c, {"lean": 34.0, "thighR": -95.0, "shinR": -8.0, "footR": 60.0, "thighL": -75.0, "shinL": -80.0, "upperArmR": 30.0, "foreArmR": -20.0, "rootX": 20.0})
	var rec := _p(c, {"lean": 20.0, "thighR": -48.0, "shinR": -110.0, "upperArmR": -30.0})
	return [_k(0, wind, "easeInOut"), _k(7, hit, "easeOut"), _k(11, hit, "linear"), _k(24, rec, "easeOut")]

static func _uppercut_keys() -> Array:
	var s := stance_pose()
	var wind := _p(s, {"lean": 16.0, "spine": 14.0, "rootY": 30.0, "upperArmR": 30.0, "foreArmR": -120.0, "thighR": -30.0, "shinR": -70.0})
	var hit := _p(s, {"lean": -18.0, "spine": -16.0, "rootY": -26.0, "upperArmR": -150.0, "foreArmR": -20.0, "handR": -30.0, "thighR": -20.0, "shinR": -10.0, "rootX": 8.0})
	var rec := _p(s, {"lean": 6.0, "rootY": 6.0, "upperArmR": -55.0, "foreArmR": -95.0})
	return [_k(0, wind, "easeIn"), _k(6, hit, "easeOut"), _k(10, hit, "linear"), _k(24, rec, "easeOut")]

static func _flying_kick_keys() -> Array:
	var s := stance_pose()
	var air := _p(s, {"lean": -26.0, "spine": -16.0, "thighR": -100.0, "shinR": -4.0, "footR": 46.0, "thighL": 30.0, "shinL": -80.0, "upperArmR": 20.0, "foreArmR": -40.0, "upperArmL": -30.0, "foreArmL": -70.0, "rootY": -10.0})
	var rec := _p(s, {"thighR": -30.0, "shinR": -50.0, "lean": -6.0})
	return [_k(0, s, "easeOut"), _k(6, air, "easeOut"), _k(14, air, "linear"), _k(26, rec, "easeIn")]

static func _cast_keys() -> Array:
	var s := stance_pose()
	var wind := _p(s, {"lean": -14.0, "spine": -12.0, "upperArmR": 20.0, "foreArmR": -140.0, "upperArmL": 10.0, "foreArmL": -130.0, "rootX": -8.0, "rootY": 14.0})
	var hold := _p(s, {"lean": 10.0, "spine": 8.0, "upperArmR": -120.0, "foreArmR": -10.0, "handR": -20.0, "upperArmL": -100.0, "foreArmL": -30.0, "rootX": 6.0, "rootY": -4.0})
	var rec := _p(s, {"upperArmR": -55.0, "foreArmR": -95.0, "upperArmL": -40.0, "foreArmL": -110.0})
	return [_k(0, wind, "easeInOut"), _k(10, hold, "easeOut"), _k(16, hold, "linear"), _k(30, rec, "easeOut")]

static func _throw_keys() -> Array:
	var s := stance_pose()
	var wind := _p(s, {"lean": -12.0, "upperArmR": -140.0, "foreArmR": -60.0, "chest": -26.0, "rootX": -6.0})
	var hit := _p(s, {"lean": 16.0, "upperArmR": -60.0, "foreArmR": -8.0, "chest": 26.0, "rootX": 10.0})
	var rec := _p(s, {"upperArmR": -55.0, "foreArmR": -95.0})
	return [_k(0, wind, "easeInOut"), _k(6, hit, "easeOut"), _k(10, hit, "linear"), _k(20, rec, "easeOut")]

static func _weapon_swing_keys(style: String) -> Array:
	var s := stance_pose()
	var out: Array = []
	match style:
		"slash":
			var wind := _p(s, {"chest": -40.0, "lean": -18.0, "spine": -14.0, "upperArmR": -30.0, "foreArmR": -140.0, "rootX": -12.0, "thighR": 10.0})
			var hit := _p(s, {"chest": 40.0, "lean": 24.0, "spine": 20.0, "upperArmR": -110.0, "foreArmR": 6.0, "handR": 20.0, "rootX": 18.0, "thighR": 40.0, "shinR": -36.0})
			var rec := _p(s, {"chest": -6.0, "lean": 6.0, "upperArmR": -55.0, "foreArmR": -95.0, "rootX": 0.0})
			out = [_k(0, wind, "easeInOut"), _k(7, hit, "easeOut"), _k(11, hit, "linear"), _k(26, rec, "easeOut")]
		"overhead":
			var wind := _p(s, {"lean": -24.0, "spine": -18.0, "upperArmR": -170.0, "foreArmR": -30.0, "rootY": 12.0, "rootX": -10.0})
			var hit := _p(s, {"lean": 30.0, "spine": 24.0, "upperArmR": -30.0, "foreArmR": -4.0, "handR": 30.0, "rootY": -6.0, "rootX": 16.0, "thighR": 46.0, "shinR": -30.0})
			var rec := _p(s, {"lean": 6.0, "upperArmR": -55.0, "foreArmR": -95.0, "rootY": 6.0, "rootX": 0.0})
			out = [_k(0, wind, "easeIn"), _k(8, hit, "easeOut"), _k(12, hit, "linear"), _k(28, rec, "easeOut")]
		"thrust":
			var wind := _p(s, {"chest": -30.0, "upperArmR": -70.0, "foreArmR": -120.0, "rootX": -14.0, "lean": -10.0})
			var hit := _p(s, {"chest": 30.0, "upperArmR": -88.0, "foreArmR": 0.0, "rootX": 26.0, "lean": 16.0, "thighR": 48.0, "shinR": -28.0, "thighL": -30.0, "shinL": -20.0})
			var rec := _p(s, {"chest": -4.0, "upperArmR": -55.0, "foreArmR": -95.0, "rootX": 0.0, "lean": 4.0})
			out = [_k(0, wind, "easeInOut"), _k(6, hit, "easeOut"), _k(10, hit, "linear"), _k(24, rec, "easeOut")]
		"dual":
			var wind := _p(s, {"chest": -34.0, "upperArmR": -20.0, "foreArmR": -140.0, "upperArmL": -60.0, "foreArmL": -130.0, "lean": -14.0, "rootX": -8.0})
			var hit1 := _p(s, {"chest": 30.0, "upperArmR": -100.0, "foreArmR": -6.0, "lean": 16.0, "rootX": 12.0})
			var hit2 := _p(s, {"chest": -10.0, "upperArmL": -110.0, "foreArmL": -4.0, "lean": 6.0, "upperArmR": -40.0, "foreArmR": -80.0, "rootX": 6.0})
			var rec := _p(s, {"chest": -4.0, "upperArmR": -55.0, "foreArmR": -95.0, "upperArmL": -40.0, "foreArmL": -110.0, "rootX": 0.0})
			out = [_k(0, wind, "easeInOut"), _k(6, hit1, "easeOut"), _k(10, hit1, "linear"),
				_k(15, hit2, "easeOut"), _k(19, hit2, "linear"), _k(32, rec, "easeOut")]
		_:
			var wind := _p(s, {"lean": -20.0, "chest": -36.0, "upperArmR": -40.0, "foreArmR": -150.0, "rootX": -8.0})
			var mid := _p(s, {"lean": 18.0, "chest": 36.0, "upperArmR": -120.0, "foreArmR": 20.0, "rootX": 14.0, "thighR": 36.0})
			var mid2 := _p(s, {"lean": -8.0, "chest": -20.0, "upperArmR": -60.0, "foreArmR": -30.0, "rootX": -4.0, "upperArmL": -90.0, "foreArmL": -40.0})
			var rec := _p(s, {"lean": 4.0, "chest": -4.0, "upperArmR": -55.0, "foreArmR": -95.0, "rootX": 0.0})
			out = [_k(0, wind, "easeInOut"), _k(6, mid, "easeOut"), _k(11, mid, "linear"),
				_k(17, mid2, "easeOut"), _k(22, mid2, "linear"), _k(36, rec, "easeOut")]
	return out

static func _heavy_weapon_keys() -> Array:
	var s := stance_pose()
	var wind := _p(s, {"lean": -28.0, "spine": -20.0, "upperArmR": -160.0, "foreArmR": -40.0, "rootX": -16.0, "rootY": 14.0, "chest": -30.0})
	var hit := _p(s, {"lean": 34.0, "spine": 26.0, "upperArmR": -20.0, "foreArmR": -6.0, "handR": 30.0, "rootX": 22.0, "rootY": -4.0, "chest": 34.0, "thighR": 50.0, "shinR": -26.0})
	var rec := _p(s, {"lean": 8.0, "upperArmR": -55.0, "foreArmR": -95.0, "rootX": 0.0, "rootY": 6.0, "chest": -4.0})
	return [_k(0, wind, "easeIn"), _k(10, hit, "easeOut"), _k(14, hit, "linear"), _k(34, rec, "easeOut")]

static func _hit_react_keys(severity: String, from_front: bool) -> Array:
	var s := stance_pose()
	var dir := 1.0 if from_front else -1.0
	if severity == "light":
		var flinch := _p(s, {"lean": 12.0 * dir, "spine": 10.0 * dir, "head": 16.0 * dir, "upperArmR": -40.0, "foreArmR": -80.0, "rootX": 4.0 * dir})
		var rec := _p(s, {"lean": 4.0, "spine": 6.0, "head": -2.0, "rootX": 0.0})
		return [_k(0, flinch, "easeOut"), _k(4, flinch, "linear"), _k(13, rec, "easeOut")]
	if severity == "heavy":
		var stag := _p(s, {"lean": 30.0 * dir, "spine": 26.0 * dir, "head": 30.0 * dir, "rootX": 16.0 * dir, "rootY": 14.0,
			"upperArmR": 30.0 * dir, "foreArmR": -50.0, "upperArmL": 20.0, "foreArmL": -60.0, "thighR": -10.0, "shinR": -60.0, "thighL": 30.0, "shinL": -30.0})
		var rec := _p(s, {"lean": 4.0, "spine": 6.0, "head": -2.0, "rootX": 0.0, "rootY": 6.0})
		return [_k(0, stag, "easeOut"), _k(6, stag, "linear"), _k(24, rec, "easeOut")]
	if severity == "launch":
		var fly := _p(s, {"lean": 60.0 * dir, "spine": 40.0 * dir, "head": 40.0 * dir, "rootY": -60.0, "rootX": 30.0 * dir,
			"thighL": -70.0, "shinL": -30.0, "thighR": -40.0, "shinR": -70.0, "upperArmR": -140.0, "foreArmR": -20.0, "upperArmL": -130.0, "foreArmL": -30.0})
		var fall := _p(s, {"lean": 80.0 * dir, "rootY": -10.0, "rootX": 44.0 * dir, "thighL": -40.0, "shinL": -60.0, "thighR": -20.0, "shinR": -80.0})
		return [_k(0, fly, "easeOut"), _k(14, fly, "linear"), _k(30, fall, "easeIn")]
	# knockdown
	var down := _p(s, {"lean": 95.0 * dir, "rootY": 76.0, "rootX": 40.0 * dir, "spine": 20.0, "head": 30.0,
		"thighL": -50.0, "shinL": -70.0, "thighR": -30.0, "shinR": -90.0, "upperArmR": -160.0, "foreArmR": -30.0, "upperArmL": -150.0, "foreArmL": -40.0})
	var getup := _p(s, {"lean": 40.0 * dir, "rootY": 40.0, "rootX": 16.0 * dir, "thighL": -50.0, "shinL": -80.0, "thighR": -20.0, "shinR": -90.0})
	return [_k(0, down, "easeOut"), _k(10, down, "linear"), _k(34, getup, "easeInOut"), _k(48, s, "easeOut")]

static func _block_recoil_keys(crouch: bool) -> Array:
	var s := block_pose(crouch)
	var push := _p(s, {"lean": 26.0 if crouch else 18.0, "rootX": -8.0, "spine": 24.0 if crouch else 14.0})
	return [_k(0, push, "easeOut"), _k(5, push, "linear"), _k(15, s, "easeOut")]

static func _ko_keys(from_front: bool) -> Array:
	var dir := 1.0 if from_front else -1.0
	var s := stance_pose()
	var fall := _p(s, {"lean": 110.0 * dir, "rootY": 86.0, "rootX": 54.0 * dir, "spine": 26.0, "head": 40.0,
		"thighL": -30.0, "shinL": -50.0, "thighR": -10.0, "shinR": -70.0,
		"upperArmR": -170.0, "foreArmR": -20.0, "upperArmL": -160.0, "foreArmL": -30.0})
	return [_k(0, _p(s, {"lean": 40.0 * dir, "rootY": 30.0, "rootX": 20.0 * dir}), "easeOut"),
		_k(10, fall, "easeIn"), _k(22, fall, "linear")]

static func _turn_keys() -> Array:
	var s := stance_pose()
	var mid := _p(s, {"lean": -14.0, "spine": -10.0, "upperArmR": -30.0, "foreArmR": -70.0, "thighL": 10.0, "thighR": -10.0, "rootY": 14.0})
	return [_k(0, s, "easeOut"), _k(6, mid, "easeInOut"), _k(14, s, "easeOut")]

static func _taunt_keys() -> Array:
	var s := stance_pose()
	var up := _p(s, {"upperArmR": -175.0, "foreArmR": -30.0, "chest": -20.0, "lean": -12.0, "head": -10.0})
	return [_k(0, s, "easeOut"), _k(8, up, "easeOut"), _k(18, up, "linear"), _k(32, s, "easeOut")]

# ---------- move table ----------
# startup/active/recovery in frames @60fps.
static func build_move_defs() -> Dictionary:
	var m: Dictionary = {}
	# unarmed
	m["punch_light"] = _mk({"id": "punch_light", "keys": _punch_keys("light"), "startup": 5, "active": 3, "recovery": 8, "damage": 6, "hitstop": 4, "reach": 74, "kind": "strike", "chain": "punch", "next": "punch_heavy", "sound": "swish"})
	m["punch_heavy"] = _mk({"id": "punch_heavy", "keys": _punch_keys("heavy"), "startup": 8, "active": 4, "recovery": 14, "damage": 11, "hitstop": 6, "reach": 84, "kind": "strike", "chain": "", "sound": "swishHeavy"})
	m["kick_light"] = _mk({"id": "kick_light", "keys": _kick_keys("light"), "startup": 6, "active": 3, "recovery": 9, "damage": 7, "hitstop": 4, "reach": 92, "kind": "strike", "chain": "kick", "next": "kick_heavy", "sound": "swish"})
	m["kick_heavy"] = _mk({"id": "kick_heavy", "keys": _kick_keys("heavy"), "startup": 9, "active": 4, "recovery": 15, "damage": 12, "hitstop": 7, "reach": 104, "kind": "strike", "chain": "", "sound": "swishHeavy"})
	m["sweep"] = _mk({"id": "sweep", "keys": _sweep_keys(), "startup": 7, "active": 4, "recovery": 16, "damage": 9, "hitstop": 6, "reach": 100, "kind": "sweep", "knockdown": true, "crouch": true, "sound": "swishHeavy"})
	m["uppercut"] = _mk({"id": "uppercut", "keys": _uppercut_keys(), "startup": 6, "active": 4, "recovery": 18, "damage": 13, "hitstop": 7, "reach": 70, "kind": "launch", "sound": "swishHeavy"})
	m["flying_kick"] = _mk({"id": "flying_kick", "keys": _flying_kick_keys(), "startup": 6, "active": 8, "recovery": 12, "damage": 11, "hitstop": 6, "reach": 110, "kind": "strike", "air": true, "sound": "swishHeavy"})
	m["throw_knife"] = _mk({"id": "throw_knife", "keys": _throw_keys(), "startup": 6, "active": 2, "recovery": 12, "damage": 8, "ranged": true, "ammoCost": 1, "sound": "throwKnife"})
	m["cast"] = _mk({"id": "cast", "keys": _cast_keys(), "startup": 10, "active": 2, "recovery": 16, "damage": 0, "magic": true, "sound": "whooshMagic"})
	# weapon style variants
	m["w_slash"] = _mk({"id": "w_slash", "keys": _weapon_swing_keys("slash"), "startup": 7, "active": 4, "recovery": 13, "damage": 10, "hitstop": 6, "reach": 118, "kind": "strike", "sound": "swishHeavy"})
	m["w_slash2"] = _mk({"id": "w_slash2", "keys": _weapon_swing_keys("slash"), "startup": 5, "active": 3, "recovery": 11, "damage": 8, "hitstop": 5, "reach": 112, "kind": "strike", "chain": "w_slash", "next": "w_slash2", "sound": "swish"})
	m["w_overhead"] = _mk({"id": "w_overhead", "keys": _weapon_swing_keys("overhead"), "startup": 10, "active": 4, "recovery": 17, "damage": 15, "hitstop": 8, "reach": 110, "kind": "strike", "knockdown": true, "sound": "swishHeavy"})
	m["w_thrust"] = _mk({"id": "w_thrust", "keys": _weapon_swing_keys("thrust"), "startup": 6, "active": 3, "recovery": 12, "damage": 9, "hitstop": 5, "reach": 140, "kind": "strike", "sound": "swish"})
	m["w_dual"] = _mk({"id": "w_dual", "keys": _weapon_swing_keys("dual"), "startup": 6, "active": 3, "recovery": 12, "damage": 7, "hitstop": 4, "reach": 96, "kind": "strike", "multi": true, "sound": "swish"})
	m["w_spin"] = _mk({"id": "w_spin", "keys": _weapon_swing_keys("spin"), "startup": 8, "active": 8, "recovery": 14, "damage": 8, "hitstop": 4, "reach": 108, "kind": "strike", "multi": true, "sound": "swish"})
	m["w_heavy"] = _mk({"id": "w_heavy", "keys": _heavy_weapon_keys(), "startup": 13, "active": 5, "recovery": 22, "damage": 20, "hitstop": 10, "reach": 124, "kind": "strike", "knockdown": true, "sound": "swishHeavy"})
	m["w_thrust_long"] = _mk({"id": "w_thrust_long", "keys": _weapon_swing_keys("thrust"), "startup": 7, "active": 4, "recovery": 14, "damage": 11, "hitstop": 6, "reach": 165, "kind": "strike", "sound": "swish"})
	# reactions
	m["hit_light"] = _mk({"id": "hit_light", "keys": _hit_react_keys("light", true), "startup": 0, "active": 0, "recovery": 13, "damage": 0, "react": true, "cancelable": false})
	m["hit_heavy"] = _mk({"id": "hit_heavy", "keys": _hit_react_keys("heavy", true), "startup": 0, "active": 0, "recovery": 24, "damage": 0, "react": true, "cancelable": false})
	m["hit_launch"] = _mk({"id": "hit_launch", "keys": _hit_react_keys("launch", true), "startup": 0, "active": 0, "recovery": 30, "damage": 0, "react": true, "cancelable": false, "airborne": true})
	m["knockdown"] = _mk({"id": "knockdown", "keys": _hit_react_keys("knockdown", true), "startup": 0, "active": 0, "recovery": 48, "damage": 0, "react": true, "cancelable": false, "down": true})
	m["block_recoil"] = _mk({"id": "block_recoil", "keys": _block_recoil_keys(false), "startup": 0, "active": 0, "recovery": 15, "damage": 0, "react": true, "cancelable": true})
	m["block_recoil_c"] = _mk({"id": "block_recoil_c", "keys": _block_recoil_keys(true), "startup": 0, "active": 0, "recovery": 15, "damage": 0, "react": true, "cancelable": true})
	m["ko"] = _mk({"id": "ko", "keys": _ko_keys(true), "startup": 0, "active": 0, "recovery": 22, "damage": 0, "react": true, "cancelable": false, "dead": true})
	m["turn"] = _mk({"id": "turn", "keys": _turn_keys(), "startup": 0, "active": 0, "recovery": 14, "damage": 0, "react": false, "cancelable": true})
	m["taunt"] = _mk({"id": "taunt", "keys": _taunt_keys(), "startup": 8, "active": 4, "recovery": 20, "damage": 0, "sound": "ui"})
	return m

static var _MOVE_DEFS: Dictionary = {}

static func get_move_defs() -> Dictionary:
	if _MOVE_DEFS.is_empty():
		_MOVE_DEFS = build_move_defs()
	return _MOVE_DEFS

# weapon class -> move set mapping
const WEAPON_MOVES := {
	"fists": {"light": "punch_light", "heavy": "punch_heavy", "alt": "kick_light", "altHeavy": "kick_heavy", "sweep": "sweep", "launcher": "uppercut"},
	"sword": {"light": "w_slash", "heavy": "w_overhead", "alt": "w_slash2", "altHeavy": "w_heavy", "sweep": "sweep", "launcher": "uppercut"},
	"katana": {"light": "w_slash", "heavy": "w_thrust", "alt": "w_slash2", "altHeavy": "w_overhead", "sweep": "sweep", "launcher": "uppercut"},
	"daggers": {"light": "w_dual", "heavy": "w_dual", "alt": "w_thrust", "altHeavy": "w_slash", "sweep": "sweep", "launcher": "uppercut"},
	"nunchaku": {"light": "w_spin", "heavy": "w_spin", "alt": "w_slash", "altHeavy": "w_overhead", "sweep": "sweep", "launcher": "uppercut"},
	"axe": {"light": "w_slash", "heavy": "w_heavy", "alt": "w_overhead", "altHeavy": "w_heavy", "sweep": "sweep", "launcher": "uppercut"},
	"spear": {"light": "w_thrust", "heavy": "w_thrust_long", "alt": "w_slash", "altHeavy": "w_overhead", "sweep": "sweep", "launcher": "uppercut"},
	"twin": {"light": "w_dual", "heavy": "w_slash", "alt": "w_thrust", "altHeavy": "w_dual", "sweep": "sweep", "launcher": "uppercut"},
}

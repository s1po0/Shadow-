# Animator: samples move keyframes with easing, crossfades frames,
# supports cancel windows and frame events (impact). Port of js/animation/animator.js.
class_name MoveAnimator
extends RefCounted

const PosesScript = preload("res://scripts/animation/poses.gd")

static func easing(name: String) -> Callable:
	match name:
		"linear": return func(t: float) -> float: return t
		"easeIn": return func(t: float) -> float: return t * t * t
		"easeOut": return func(t: float) -> float: return 1.0 - pow(1.0 - t, 3.0)
		"easeInOut":
			return func(t: float) -> float:
				return 4.0 * t * t * t if t < 0.5 else 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0
		"backOut":
			return func(t: float) -> float:
				var c := 2.70158
				return 1.0 + c * pow(t - 1.0, 3.0) + (c - 1.0) * pow(t - 1.0, 2.0)
		"overshoot":
			return func(t: float) -> float:
				return 1.0 + 2.70158 * pow(t - 1.0, 3.0) + 1.70158 * pow(t - 1.0, 2.0)
		"snap": return func(t: float) -> float: return 1.0 - pow(1.0 - t, 5.0)
		_: return func(t: float) -> float:
			return 4.0 * t * t * t if t < 0.5 else 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0

static func sample_keys(keys: Array, frame: float) -> Dictionary:
	if keys.is_empty():
		return {}
	if frame <= float(keys[0]["f"]):
		return keys[0]["pose"]
	var last: Dictionary = keys[keys.size() - 1]
	if frame >= float(last["f"]):
		return last["pose"]
	var i := 0
	while i < keys.size() - 1 and float(keys[i + 1]["f"]) <= frame:
		i += 1
	var a: Dictionary = keys[i]
	var b: Dictionary = keys[i + 1]
	var span := float(b["f"]) - float(a["f"])
	var t := 1.0 if span <= 0.0 else (frame - float(a["f"])) / span
	var ease_name := str(b.get("ease", "easeInOut"))
	var ez := easing(ease_name)
	return SkeletonRig.lerp_pose(a["pose"], b["pose"], ez.call(clampf(t, 0.0, 1.0)))

var defs: Dictionary = {}
var move_id := ""
var frame := 0.0
var speed := 1.0
var prev_pose: Dictionary = {}
var blend_t := 1.0
var blend_dur := 5.0
var done := true
var fired_events: Dictionary = {}
var on_event: Callable = Callable()
var time_scale := 1.0

func _init() -> void:
	defs = PosesScript.get_move_defs()

func play(move_id_v: String, blend: int = 5, restart: bool = true, speed_v: float = 1.0) -> void:
	if move_id == move_id_v and not restart and not done:
		return
	if not defs.has(move_id_v):
		return
	prev_pose = sample_raw()
	move_id = move_id_v
	frame = 0.0
	done = false
	blend_t = 0.0
	blend_dur = maxf(1.0, float(blend) if blend > 0 else float(defs[move_id_v].get("blendIn", 4)))
	speed = speed_v
	fired_events.clear()

func get_def() -> Variant:
	return defs.get(move_id) if move_id != "" else null

func total_frames() -> float:
	var d = get_def()
	if d == null:
		return 0.0
	var keys: Array = d["keys"]
	return float(keys[keys.size() - 1]["f"])

func current_frame() -> int:
	return int(frame)

# advance animation; emits events at startup->active and active->recovery
func update(dt: float) -> void:
	var d = get_def()
	if d == null:
		return
	var prev_frame := frame
	frame += dt * 60.0 * speed * time_scale
	if blend_t < 1.0:
		blend_t = minf(1.0, blend_t + (dt * 60.0) / blend_dur)
	var evs := [
		{"at": float(d.get("startup", 0)), "name": "impact"},
		{"at": float(d.get("startup", 0)) + float(d.get("active", 0)), "name": "recover"},
		{"at": total_frames(), "name": "end"},
	]
	for ev in evs:
		var at: float = ev["at"]
		var nm: String = ev["name"]
		if prev_frame < at and frame >= at and not fired_events.has(nm):
			fired_events[nm] = true
			if on_event.is_valid():
				on_event.call(nm, d)
	if frame >= total_frames():
		frame = total_frames()
		done = true

func sample_raw() -> Dictionary:
	var d = get_def()
	if d == null:
		return {}
	return sample_keys(d["keys"], frame)

# blended pose for rendering
func sample() -> Dictionary:
	var d = get_def()
	if d == null:
		return {}
	var cur := sample_keys(d["keys"], frame)
	if prev_pose.is_empty() or blend_t >= 1.0:
		return cur
	var t: float = easing("easeInOut").call(blend_t)
	return SkeletonRig.lerp_pose(prev_pose, cur, t)

func in_active() -> bool:
	var d = get_def()
	if d == null:
		return false
	return frame >= float(d.get("startup", 0)) and frame < float(d.get("startup", 0)) + float(d.get("active", 0))

# past cancel point (half of recovery)
func can_cancel() -> bool:
	var d = get_def()
	if d == null or not bool(d.get("cancelable", false)):
		return false
	return frame >= float(d.get("startup", 0)) + float(d.get("active", 0)) + floor(float(d.get("recovery", 0)) * 0.4)

func reset() -> void:
	move_id = ""
	frame = 0.0
	prev_pose = {}
	blend_t = 1.0
	done = true
	fired_events.clear()

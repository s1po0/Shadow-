# Multi-touch + keyboard input. Held state, edge presses, double-tap detection.
# Port of js/engine/input.js — keyboard handled by Game forwarding _input here;
# touch buttons call press()/release() directly.
class_name InputState
extends Node

const KEYMAP := {
	KEY_LEFT: "left", KEY_A: "left",
	KEY_RIGHT: "right", KEY_D: "right",
	KEY_UP: "up", KEY_W: "up",
	KEY_DOWN: "down", KEY_S: "down",
	KEY_J: "punch", KEY_Z: "punch",
	KEY_K: "kick", KEY_X: "kick",
	KEY_L: "magic", KEY_C: "magic",
	KEY_I: "ranged", KEY_V: "ranged",
	KEY_SPACE: "block", KEY_B: "block", KEY_SHIFT: "block",
	KEY_ESCAPE: "pause", KEY_P: "pause",
	KEY_ENTER: "confirm",
}
const DIR_ACTIONS := ["left", "right", "up", "down"]

var held: Dictionary = {}
var pressed: Dictionary = {}
var released: Dictionary = {}
var last_tap: Dictionary = {}      # action -> ms timestamp
var double_tap: Dictionary = {}    # action -> true for one frame
var raw_down: Dictionary = {}      # keycode -> true
var arrows_disabled := false       # local 2P: arrows belong to P2
var any_press := false

func is_down(a: String) -> bool:
	return held.get(a, false)

func was_pressed(a: String) -> bool:
	return pressed.get(a, false)

func was_released(a: String) -> bool:
	return released.get(a, false)

func was_double_tapped(a: String) -> bool:
	return double_tap.get(a, false)

func is_code(code: Key) -> bool:
	return raw_down.has(code)

func set_arrows_disabled(v: bool) -> void:
	arrows_disabled = v

func press(action: String) -> void:
	if not held.get(action, false):
		pressed[action] = true
	held[action] = true
	any_press = true
	if action in DIR_ACTIONS:
		var now := Time.get_ticks_msec()
		if now - int(last_tap.get(action, 0)) < 260:
			double_tap[action] = true
		last_tap[action] = now

func release(action: String) -> void:
	if held.get(action, false):
		released[action] = true
	held[action] = false

# ---- keyboard (forwarded from Game._input) ----
func handle_key(event: InputEventKey, down: bool) -> void:
	var code := event.keycode
	if down:
		raw_down[code] = true
		if arrows_disabled and (code == KEY_LEFT or code == KEY_RIGHT or code == KEY_UP or code == KEY_DOWN):
			return
		var a = KEYMAP.get(code)
		if a == null:
			return
		if not event.pressed or event.echo:
			return
		press(a)
	else:
		raw_down.erase(code)
		var a2 = KEYMAP.get(code)
		if a2 == null:
			return
		release(a2)

# called once per update AFTER game logic consumed edges (port of endFrame)
func end_frame() -> void:
	pressed.clear()
	released.clear()
	double_tap.clear()
	any_press = false

func clear_all() -> void:
	for k in held.keys():
		held[k] = false
	pressed.clear()
	released.clear()
	raw_down.clear()

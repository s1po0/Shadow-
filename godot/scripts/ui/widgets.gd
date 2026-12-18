# Immediate-mode UI toolkit: buttons, panels, labels, sliders, toggles.
# Each frame a screen rebuilds its widgets through UICtx; a click event
# is consumed by the widget whose rect contains it (Godot's draw+input
# run in the same frame, matching the Canvas 2D approach).
class_name UICtx
extends RefCounted

const FONT_COLOR := Color(0.92, 0.94, 0.99)
const GOLD := Color(1.0, 0.824, 0.478)
const DIM := Color(0.62, 0.66, 0.78)
const ACCENT := Color(1.0, 0.478, 0.184)

var ci: CanvasItem
var w := 1280.0
var h := 720.0
var pointer := Vector2(-999, -999)
var click_pos := Vector2(-999, -999)   # pending click, consumed by a widget
var click_consumed := false
var dt := 0.016
var rtl := false
var hover_id := ""
var font: Font
var font_bold: Font
# slider dragging state (survives frames)
var _drag_id := ""

func begin(canvas: CanvasItem, view_w: float, view_h: float, click: Vector2, dt2: float) -> void:
	ci = canvas
	w = view_w
	h = view_h
	rtl = I18n.is_rtl()
	click_pos = click
	click_consumed = false
	dt = dt2
	if font == null:
		font = ThemeDB.fallback_font
	if font_bold == null:
		font_bold = ThemeDB.fallback_font

func end() -> void:
	# keep the drag id while the mouse button stays down; release ends it
	if _drag_id != "" and not Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT):
		_drag_id = ""

func _consume(rect: Rect2) -> bool:
	if click_consumed or click_pos.x < -900.0:
		return false
	if rect.has_point(click_pos):
		click_consumed = true
		return true
	return false

func is_hover(rect: Rect2) -> bool:
	return rect.has_point(pointer)

# ---------- primitives ----------
func panel(rect: Rect2, alpha := 0.86) -> void:
	ci.draw_rect(rect, Color(0.043, 0.043, 0.078, alpha))
	var border := Color(1.0, 0.667, 0.353, 0.4)
	ci.draw_rect(rect, border, false, 2.0)

func label(text: String, pos: Vector2, size := 18.0, color := FONT_COLOR, align := HORIZONTAL_ALIGNMENT_LEFT, width := 0.0) -> void:
	font.size = int(size)
	var flags := 0
	if align == HORIZONTAL_ALIGNMENT_CENTER:
		flags = HORIZONTAL_ALIGNMENT_CENTER
	elif align == HORIZONTAL_ALIGNMENT_RIGHT:
		flags = HORIZONTAL_ALIGNMENT_RIGHT
	ci.draw_string(font, pos, text, flags, width, int(size), color)

func title(text: String, y := 90.0, size := 46.0) -> void:
	font.size = int(size)
	var tw := font.get_string_size(text, HORIZONTAL_ALIGNMENT_CENTER, -1, int(size)).x
	var x := (w - tw) * 0.5
	if rtl:
		x = (w - tw) * 0.5
	# gold cinematic title with dark outline
	ci.draw_string(font, Vector2(x + 2, y + 2), text, HORIZONTAL_ALIGNMENT_LEFT, -1, int(size), Color(0, 0, 0, 0.7))
	ci.draw_string(font, Vector2(x, y), text, HORIZONTAL_ALIGNMENT_LEFT, -1, int(size), GOLD)

# button: draws + returns true when clicked this frame
func button(id: String, rect: Rect2, text: String, primary := false, small := false, disabled := false) -> bool:
	var hover := is_hover(rect) and not disabled
	var bg := Color(0.09, 0.09, 0.16)
	if disabled:
		bg = Color(0.07, 0.07, 0.11)
	elif primary:
		bg = Color(0.42, 0.16, 0.05) if hover else Color(0.29, 0.11, 0.04)
	elif hover:
		bg = Color(0.15, 0.15, 0.25)
	ci.draw_rect(rect, bg)
	var border := ACCENT if primary else Color(1.0, 0.667, 0.353, 0.55 if hover else 0.3)
	if disabled:
		border = Color(0.3, 0.3, 0.36, 0.3)
	ci.draw_rect(rect, border, false, 2.0)
	font.size = 20 if small else 24
	var col := Color(0.45, 0.45, 0.5) if disabled else (Color(1.0, 0.9, 0.75) if primary else FONT_COLOR)
	var tw := font.get_string_size(text, HORIZONTAL_ALIGNMENT_CENTER, -1, font.size).x
	var tx := rect.position.x + (rect.size.x - tw) * 0.5
	ci.draw_string(font, Vector2(tx, rect.position.y + rect.size.y * 0.5 + 7.0), text,
		HORIZONTAL_ALIGNMENT_LEFT, -1, font.size, col)
	if disabled:
		return false
	return _consume(rect)

# slider row: label left, track right; returns new value 0..1
func slider(id: String, rect: Rect2, text: String, value: float) -> float:
	label(text, Vector2(rect.position.x, rect.position.y + 22.0), 19.0, FONT_COLOR)
	var track := Rect2(rect.position.x + rect.size.x * 0.45, rect.position.y + 10.0, rect.size.x * 0.5, 12.0)
	ci.draw_rect(track, Color(0.16, 0.16, 0.24))
	var fill := Rect2(track.position, Vector2(track.size.x * clampf(value, 0.0, 1.0), track.size.y))
	ci.draw_rect(fill, ACCENT)
	var knob_x := track.position.x + track.size.x * clampf(value, 0.0, 1.0)
	ci.draw_circle(Vector2(knob_x, track.position.y + 6.0), 11.0, Color(0.95, 0.9, 0.85))
	var hit := Rect2(track.position - Vector2(10, 8), track.size + Vector2(20, 28))
	if _drag_id == id and Input.is_mouse_button_pressed(MOUSE_BUTTON_LEFT):
		var nx := clampf((pointer.x - track.position.x) / track.size.x, 0.0, 1.0)
		return nx
	if _consume(hit) and hit.has_point(click_pos):
		_drag_id = id
		return clampf((click_pos.x - track.position.x) / track.size.x, 0.0, 1.0)
	return value

# toggle row: returns new bool
func toggle(id: String, rect: Rect2, text: String, value: bool) -> bool:
	label(text, Vector2(rect.position.x, rect.position.y + 24.0), 19.0, FONT_COLOR)
	var box := Rect2(rect.position.x + rect.size.x - 46.0, rect.position.y + 4.0, 40.0, 28.0)
	ci.draw_rect(box, Color(0.35, 0.14, 0.05) if value else Color(0.14, 0.14, 0.2))
	ci.draw_rect(box, ACCENT if value else Color(0.4, 0.4, 0.5), false, 2.0)
	var kx := box.position.x + (26.0 if value else 8.0)
	ci.draw_rect(Rect2(kx, box.position.y + 5.0, 18.0, 18.0),
		Color(1.0, 0.85, 0.6) if value else Color(0.7, 0.7, 0.78))
	if _consume(box):
		return not value
	return value

# segmented choice (e.g. language / quality): options Array of strings
func segmented(id: String, rect: Rect2, text: String, options: Array, selected: int) -> int:
	label(text, Vector2(rect.position.x, rect.position.y + 24.0), 19.0, FONT_COLOR)
	var n := options.size()
	var seg_w := rect.size.x / float(n)
	for i in n:
		var r := Rect2(rect.position.x + seg_w * i, rect.position.y + 4.0, seg_w - 4.0, 30.0)
		var on := i == selected
		ci.draw_rect(r, Color(0.35, 0.14, 0.05) if on else Color(0.12, 0.12, 0.19))
		ci.draw_rect(r, ACCENT if on else Color(0.35, 0.35, 0.45), false, 1.5)
		font.size = 16
		var t2 := str(options[i])
		var tw := font.get_string_size(t2, HORIZONTAL_ALIGNMENT_CENTER, -1, 16).x
		ci.draw_string(font, Vector2(r.position.x + (r.size.x - tw) * 0.5, r.position.y + 21.0),
			t2, HORIZONTAL_ALIGNMENT_LEFT, -1, 16,
			Color(1.0, 0.9, 0.75) if on else DIM)
		if _consume(r):
			return i
	return selected

# horizontal list of chip buttons; returns clicked index or -1
func chip_row(ids: Array, labels: Array, y: float, chip_w: float, gap: float) -> int:
	var total := labels.size() * chip_w + (labels.size() - 1) * gap
	var x := (w - total) * 0.5
	for i in labels.size():
		var r := Rect2(x, y, chip_w, 46.0)
		if button(str(ids[i]), r, str(labels[i]), false, true):
			return i
		x += chip_w + gap
	return -1

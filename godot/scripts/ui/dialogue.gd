# Dialogue boxes: typewriter text, silhouette portraits, skip button.
# Port of js/ui/dialogue.js.
class_name DialoguePlayer
extends RefCounted

const WHO_COLOR := {
	"kawa": Color("ff7a2f"), "ronak": Color("4fd8ff"), "dara": Color("ff5a4a"),
	"zhila": Color("7ad8ff"), "baran": Color("5affc0"), "hawre": Color("ff9a3d"),
	"shirin": Color("ffd76a"), "zuhak": Color("b6ff4a"),
}

var lines: Array = []
var idx := 0
var char_t := 0.0
var char_i := 0
var full := ""
var done := true
var on_complete: Callable = Callable()

func play(scene_key: String, callback: Callable = Callable()) -> void:
	var scene: Array = GameStory.STORY_SCENES.get(scene_key, [])
	if scene.is_empty():
		if callback.is_valid():
			callback.call()
		return
	lines = scene
	idx = 0
	on_complete = callback
	done = false
	_show_line()

func _show_line() -> void:
	var line: Dictionary = lines[idx]
	full = str(line["ku"] if I18n.get_lang() == "ku" else line["en"])
	char_i = 0
	char_t = 0.0

func speaker() -> String:
	if lines.is_empty():
		return ""
	return str(lines[idx]["who"])

func speaker_color() -> Color:
	return WHO_COLOR.get(speaker(), Color("ff7a2f"))

func advance() -> void:
	if done:
		return
	if char_i < full.length():
		char_i = full.length()
		return
	idx += 1
	if idx >= lines.size():
		finish()
	else:
		Synth.sfx("ui")
		_show_line()

func finish_or_skip() -> void:
	if done:
		return
	finish()

func finish() -> void:
	done = true
	var cb := on_complete
	on_complete = Callable()
	if cb.is_valid():
		cb.call()

func update(dt: float) -> void:
	if done or char_i >= full.length():
		return
	char_t += dt
	var per_char := 0.032
	while char_t >= per_char and char_i < full.length():
		char_t -= per_char
		char_i += 1
		if char_i % 3 == 0:
			Synth.sfx("typewriter")

func visible() -> bool:
	return not done

# ---------- draw ----------
func draw(ctx: UICtx) -> String:
	if done:
		return ""
	var w := ctx.w
	var h := ctx.h
	# dim veil
	ctx.ci.draw_rect(Rect2(0, 0, w, h), Color(0, 0, 0, 0.45))
	# bottom dialogue band
	var band := Rect2(0, h - 190.0, w, 190.0)
	ctx.ci.draw_rect(band, Color(0.043, 0.043, 0.078, 0.95))
	ctx.ci.draw_rect(Rect2(0, h - 190.0, w, 2.0), Color(1.0, 0.667, 0.353, 0.6))
	# portrait
	var pr := Rect2(36.0, h - 168.0, 110.0, 130.0)
	ctx.ci.draw_rect(pr, Color(0.03, 0.03, 0.06))
	FighterRenderer.draw_portrait(ctx.ci, pr.size.x, pr.size.y, speaker_color())
	ctx.ci.draw_rect(pr, speaker_color(), false, 2.0)
	# speaker name (coloured, like JS)
	ctx.label(speaker().to_upper(), Vector2(176.0, h - 156.0), 22.0, speaker_color())
	# typewriter text (wrap manually to width)
	var shown := full.substr(0, mini(char_i, full.length()))
	var text_w := w - 176.0 - 200.0
	ctx.font.size = 21
	var lines_wrapped := _wrap(ctx, shown, text_w, 21)
	var ty := h - 124.0
	for wl in lines_wrapped:
		ctx.label(wl, Vector2(176.0, ty), 21.0, Color(0.93, 0.94, 0.99))
		ty += 30.0
	# skip button
	var skip := Rect2(w - 176.0, h - 168.0, 140.0, 46.0)
	if ctx.button("dlg_skip", skip, I18n.t("dialogue.skip"), false, true):
		return "skip"
	# click anywhere else advances
	if ctx.click_pos.x > -900.0 and not ctx.click_consumed and band.has_point(ctx.click_pos):
		ctx.click_consumed = true
		return "advance"
	return ""

func _wrap(ctx: UICtx, text: String, max_w: float, size: int) -> Array:
	var out: Array = []
	var words := text.split(" ")
	var cur := ""
	for word in words:
		var test := word if cur == "" else cur + " " + word
		if ctx.font.get_string_size(test, HORIZONTAL_ALIGNMENT_LEFT, -1, size).x > max_w and cur != "":
			out.append(cur)
			cur = word
		else:
			cur = test
	if cur != "":
		out.append(cur)
	return out

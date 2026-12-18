# Campaign map: path of nodes per act (locked/unlocked/completed),
# act banners, rewards preview, node info panel.
# Port of js/ui/map.js.
class_name CampaignMap
extends RefCounted

const TYPE_ICON := {"duel": "⚔", "mini": "☠", "gate": "⛨", "boss": "👑", "scene": "📜"}

var act_id := 0
var picked: Dictionary = {}
var info_open := false

static func _act_of(id: int) -> Dictionary:
	for a in GameStory.ACTS:
		if int(a["id"]) == id:
			return a
	return GameStory.ACTS[0]

static func _flat_nodes() -> Array:
	var out: Array = []
	for act in GameStory.ACTS:
		for n in act["nodes"]:
			var node: Dictionary = n.duplicate()
			node["actId"] = act["id"]
			out.append(node)
	return out

static func unlocked_node_index() -> int:
	var flat := _flat_nodes()
	var completed: Dictionary = Save.data["campaign"]["completed"]
	for i in flat.size():
		var n: Dictionary = flat[i]
		if str(n.get("type", "")) == "scene":
			continue
		if not bool(completed.get(str(n["id"]), false)):
			return i
	return flat.size() - 1

static func is_node_open(node: Dictionary, flat_idx: int) -> bool:
	if str(node.get("type", "")) == "scene":
		return true
	if bool(Save.data["campaign"]["completed"].get(str(node["id"]), false)):
		return true
	return flat_idx == unlocked_node_index()

# returns action: {"type": "back"/"prev"/"next"/"pick"/"fight"/"close"}
func draw(ctx: UICtx) -> Dictionary:
	var w := ctx.w
	var h := ctx.h
	var act := _act_of(act_id)
	var lang := I18n.get_lang()
	# act banner
	var banner := I18n.t("map.prologue") if act_id == 0 else \
		"%s %d — %s" % [I18n.t("map.act"), act_id,
			str(act["nameKu"]) if lang == "ku" else str(act["nameEn"])]
	ctx.label(banner, Vector2(0, 54.0), 30.0, Color(1.0, 0.824, 0.478),
		HORIZONTAL_ALIGNMENT_CENTER, w)

	var nodes: Array = act["nodes"]
	var n := nodes.size()
	# connecting dashed path
	var pts := PackedVector2Array()
	for i in n:
		var x := w * (0.12 + (float(i) / float(maxi(1, n - 1))) * 0.76)
		var y := h * 0.5 + sin(i * 1.15 + act_id) * h * 0.16
		pts.append(Vector2(x, y))
	for i in range(1, pts.size()):
		var a := pts[i - 1]
		var b := pts[i]
		var steps := 10
		for k in steps:
			var t0 := float(k) / steps
			var t1 := float(k + 1) / steps
			var p0 := a.lerp(b, t0)
			var p1 := a.lerp(b, t1)
			if k % 2 == 0:
				ctx.ci.draw_line(p0, p1, Color(1.0, 0.667, 0.353, 0.5), 4.0)

	# nodes
	var unlocked := unlocked_node_index()
	var flat := _flat_nodes()
	for i in n:
		var node: Dictionary = nodes[i]
		var x2 := w * (0.12 + (float(i) / float(maxi(1, n - 1))) * 0.76)
		var y2 := h * 0.5 + sin(i * 1.15 + act_id) * h * 0.16
		var flat_idx := -1
		for fi in flat.size():
			if str(flat[fi]["id"]) == str(node["id"]):
				flat_idx = fi
				break
		var open := is_node_open(node, flat_idx)
		var done := bool(Save.data["campaign"]["completed"].get(str(node["id"]), false))
		var is_boss := str(node.get("type", "")) == "boss"
		var current: bool = open and not done and flat_idx == unlocked
		var rect := Rect2(x2 - 30.0, y2 - 30.0, 60.0, 60.0)
		var bg := Color(0.1, 0.1, 0.17)
		var border := Color(1.0, 0.667, 0.353, 0.4)
		if is_boss:
			bg = Color(0.16, 0.07, 0.06)
			border = Color(1.0, 0.4, 0.3, 0.7)
		if done:
			bg = Color(0.07, 0.13, 0.08)
			border = Color(0.4, 0.9, 0.5, 0.7)
		if not open and not done:
			bg = Color(0.06, 0.06, 0.09)
			border = Color(0.3, 0.3, 0.36, 0.4)
		if current:
			border = Color(1.0, 0.85, 0.4)
		ctx.ci.draw_circle(Vector2(x2, y2), 34.0, Color(0, 0, 0, 0.35))
		ctx.ci.draw_rect(rect, bg)
		ctx.ci.draw_rect(rect, border, false, 3.0 if current else 2.0)
		ctx.font.size = 26
		var icon: String = TYPE_ICON.get(str(node.get("type", "duel")), "⚔")
		if not open and not done:
			icon = "🔒"
		var tw := ctx.font.get_string_size(icon, HORIZONTAL_ALIGNMENT_CENTER, -1, 26).x
		ctx.ci.draw_string(ctx.font, Vector2(x2 - tw * 0.5, y2 + 10.0), icon,
			HORIZONTAL_ALIGNMENT_LEFT, -1, 26, Color(1, 1, 1, 0.95))
		if ctx._consume(rect):
			if not open and not done:
				Synth.sfx("uiBack")
			else:
				Synth.sfx("ui")
				picked = node.duplicate()
				picked["actId"] = act_id
				picked["arena"] = act["arena"]
				picked["sceneKey"] = act["scene"]
				info_open = true
				return {"type": "pick"}

	# bottom controls: prev / back / next
	var y3 := h - 64.0
	if ctx.button("map_prev", Rect2(w * 0.5 - 210.0, y3, 90.0, 46.0), "◀", false, true):
		return {"type": "prev"}
	if ctx.button("map_back", Rect2(w * 0.5 - 110.0, y3, 200.0, 46.0), I18n.t("menu.back"), true, true):
		return {"type": "back"}
	if ctx.button("map_next", Rect2(w * 0.5 + 100.0, y3, 90.0, 46.0), "▶", false, true):
		return {"type": "next"}

	# node info panel
	if info_open and not picked.is_empty():
		var pw := 440.0
		var ph := 190.0
		var pr := Rect2((w - pw) * 0.5, h - 260.0, pw, ph)
		ctx.panel(pr)
		var nm := str(picked["nameKu"]) if lang == "ku" else str(picked["nameEn"])
		ctx.label(nm, Vector2(pr.position.x, pr.position.y + 44.0), 26.0, Color(1, 1, 1),
			HORIZONTAL_ALIGNMENT_CENTER, pw)
		ctx.label("%s: 🪙%d · ⭐%d" % [I18n.t("map.reward"), int(picked.get("gold", 0)), int(picked.get("xp", 0))],
			Vector2(pr.position.x, pr.position.y + 84.0), 19.0, Color(0.8, 0.8, 0.9),
			HORIZONTAL_ALIGNMENT_CENTER, pw)
		if ctx.button("mi_fight", Rect2(pr.position.x + 60.0, pr.position.y + 110.0, 200.0, 52.0),
				I18n.t("menu.play"), true):
			return {"type": "fight"}
		if ctx.button("mi_close", Rect2(pr.position.x + 280.0, pr.position.y + 116.0, 120.0, 44.0),
				I18n.t("menu.close"), false, true):
			return {"type": "close"}
	return {}

func prev_act() -> void:
	act_id = maxi(0, act_id - 1)
	info_open = false

func next_act() -> void:
	var max_act := mini(int(Save.data["campaign"].get("unlockedAct", 0)), GameStory.ACTS.size() - 1)
	act_id = mini(max_act, act_id + 1)
	info_open = false

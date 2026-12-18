# Static screens drawn immediate-mode: splash, main menu, pause, settings,
# versus, results, achievements, stats, credits, duel-bet.
# Port of js/ui/menus.js — every label comes from I18n (no hard-coded text).
class_name Menus
extends RefCounted

const ACHIEVEMENT_DEFS := [
	{"id": "firstWin", "nameKey": "ach.firstWin"}, {"id": "combo10", "nameKey": "ach.combo10"},
	{"id": "parry5", "nameKey": "ach.parry5"}, {"id": "boss1", "nameKey": "ach.boss1"},
	{"id": "bossAll", "nameKey": "ach.bossAll"}, {"id": "level10", "nameKey": "ach.level10"},
	{"id": "gold1k", "nameKey": "ach.gold1k"}, {"id": "surv5", "nameKey": "ach.surv5"},
	{"id": "perfectWin", "nameKey": "ach.perfectWin"}, {"id": "tournament", "nameKey": "ach.tournament"},
	{"id": "nightmare", "nameKey": "ach.nightmare"}, {"id": "spells20", "nameKey": "ach.spells20"},
	{"id": "rage5", "nameKey": "ach.rage5"}, {"id": "daily7", "nameKey": "ach.daily7"},
	{"id": "forge10", "nameKey": "ach.forge10"}, {"id": "ko50", "nameKey": "ach.ko50"},
	{"id": "shop10", "nameKey": "ach.shop10"}, {"id": "duelWin", "nameKey": "ach.duelWin"},
	{"id": "bossRush", "nameKey": "ach.bossRush"}, {"id": "noHitBoss", "nameKey": "ach.noHitBoss"},
	{"id": "tutorial", "nameKey": "ach.tutorial"}, {"id": "local2p", "nameKey": "ach.local2p"},
	{"id": "daily", "nameKey": "ach.daily"}, {"id": "training", "nameKey": "ach.training"},
	{"id": "allModes", "nameKey": "ach.allModes"}, {"id": "hp1", "nameKey": "ach.hp1"},
	{"id": "speed", "nameKey": "ach.speed"}, {"id": "magicKill", "nameKey": "ach.magicKill"},
	{"id": "block20", "nameKey": "ach.block20"}, {"id": "gems10", "nameKey": "ach.gems10"},
	{"id": "actClear", "nameKey": "ach.actClear"},
]

const MENU_MAIN := [
	["menu.play", "campaign"], ["menu.duel", "duel"], ["menu.tournament", "tournament"],
	["menu.survival", "survival"], ["menu.bossRush", "bossRush"], ["menu.training", "training"],
	["menu.local2p", "local2p"], ["menu.daily", "daily"],
]
const MENU_SUB := [
	["menu.shop", "shop"], ["menu.equipment", "equipment"], ["menu.forge", "forge"],
	["menu.achievements", "achievements"], ["menu.stats", "stats"],
	["menu.settings", "settings"], ["menu.credits", "credits"],
]

# ---------- splash ----------
func draw_splash(ctx: UICtx, hint: String) -> void:
	ctx.title(I18n.t("app.title"), ctx.h * 0.42, 64.0)
	ctx.label(I18n.t("app.tagline"), Vector2(0, ctx.h * 0.42 + 54.0), 22.0,
		Color(0.75, 0.72, 0.7), HORIZONTAL_ALIGNMENT_CENTER, ctx.w)
	var pulse := 0.55 + 0.45 * sin(Time.get_ticks_msec() / 300.0)
	ctx.label(hint, Vector2(0, ctx.h - 70.0), 20.0,
		Color(1.0, 0.85, 0.6, pulse), HORIZONTAL_ALIGNMENT_CENTER, ctx.w)

# ---------- main menu ----------
func draw_menu(ctx: UICtx, save_data: Dictionary) -> String:
	ctx.title(I18n.t("app.title"), 110.0, 56.0)
	ctx.label(I18n.t("app.tagline"), Vector2(0, 150.0), 20.0,
		Color(0.72, 0.7, 0.68), HORIZONTAL_ALIGNMENT_CENTER, ctx.w)
	# primary actions: 4 x 2 grid
	var bw := 250.0
	var bh := 58.0
	var gap := 16.0
	var cols := 4
	var total_w := cols * bw + (cols - 1) * gap
	var x0 := (ctx.w - total_w) * 0.5
	for i in MENU_MAIN.size():
		var col := i % cols
		var row := i / cols
		var r := Rect2(x0 + col * (bw + gap), 210.0 + row * (bh + gap), bw, bh)
		if ctx.button(str(MENU_MAIN[i][1]), r, I18n.t(str(MENU_MAIN[i][0])), true):
			return str(MENU_MAIN[i][1])
	# secondary actions: single row of small buttons
	var sw := 160.0
	var total_s := MENU_SUB.size() * sw + (MENU_SUB.size() - 1) * 8.0
	var sx := (ctx.w - total_s) * 0.5
	for i in MENU_SUB.size():
		var r2 := Rect2(sx, 380.0, sw, 46.0)
		if ctx.button(str(MENU_SUB[i][1]), r2, I18n.t(str(MENU_SUB[i][0])), false, true):
			return str(MENU_SUB[i][1])
		sx += sw + 8.0
	# save info
	var p: Dictionary = save_data["player"]
	var line := I18n.t("menu.saveInfo") \
		.replace("{0}", str(int(p["level"]))).replace("{1}", str(int(p["gold"]))).replace("{2}", str(int(p["gems"])))
	var streak := int((save_data["daily"] as Dictionary).get("streak", 0))
	if streak > 1:
		line += " · " + I18n.t("daily.streak").replace("{0}", str(streak))
	ctx.label(line, Vector2(0, ctx.h - 40.0), 17.0,
		Color(0.6, 0.62, 0.72), HORIZONTAL_ALIGNMENT_CENTER, ctx.w)
	return ""

# ---------- pause ----------
# returns clicked action id or ""
func draw_pause(ctx: UICtx, match_ref: Match) -> String:
	var pw := 420.0
	var ph := 470.0
	var pr := Rect2((ctx.w - pw) * 0.5, (ctx.h - ph) * 0.5, pw, ph)
	ctx.panel(pr)
	ctx.label(I18n.t("pause.title"), Vector2(pr.position.x, pr.position.y + 56.0), 34.0,
		Color(1.0, 0.824, 0.478), HORIZONTAL_ALIGNMENT_CENTER, pw)
	var bw := 300.0
	var bx := pr.position.x + (pw - bw) * 0.5
	var y := pr.position.y + 96.0
	if ctx.button("resume", Rect2(bx, y, bw, 54.0), I18n.t("menu.resume"), true):
		return "resume"
	y += 66.0
	if ctx.button("restart", Rect2(bx, y, bw, 54.0), I18n.t("menu.restart")):
		return "restart"
	y += 66.0
	if match_ref != null and match_ref.mode == "training":
		var dm := I18n.t("training.dummy", I18n.t("training.d." + str(match_ref.dummy_mode)))
		if ctx.button("dummy", Rect2(bx, y, bw, 54.0), dm):
			return "dummy"
		y += 66.0
	if ctx.button("settings", Rect2(bx, y, bw, 54.0), I18n.t("pause.settings")):
		return "settings"
	y += 66.0
	if ctx.button("quit", Rect2(bx, y, bw, 54.0), I18n.t("menu.quit")):
		return "quit"
	return ""

# ---------- settings ----------
# returns action: {"kind": "back"/"lang"/"quality"/"lab"/"reset"/"change", ...}
func draw_settings(ctx: UICtx, s: Dictionary) -> Dictionary:
	var pw := 760.0
	var ph := 600.0
	var pr := Rect2((ctx.w - pw) * 0.5, (ctx.h - ph) * 0.5, pw, ph)
	ctx.panel(pr)
	ctx.label(I18n.t("settings.language"),
		Vector2(pr.position.x, pr.position.y + 56.0), 32.0,
		Color(1.0, 0.824, 0.478), HORIZONTAL_ALIGNMENT_CENTER, pw)
	var x := pr.position.x + 40.0
	var w2 := pw - 80.0
	var y := pr.position.y + 90.0
	var row := Rect2(x, y, w2, 40.0)
	var langs := ["English", "کوردی (سۆرانی)"]
	var lang_i := 0 if str(I18n.get_lang()) == "en" else 1
	var new_lang := ctx.segmented("lang", row, I18n.t("settings.language"), langs, lang_i)
	if new_lang != lang_i:
		return {"kind": "lang", "lang": "en" if new_lang == 0 else "ku"}
	y += 54.0
	var mus := ctx.slider("music", Rect2(x, y, w2, 40.0), I18n.t("settings.music"), float(s.get("music", 0.7)))
	if absf(mus - float(s.get("music", 0.7))) > 0.001:
		return {"kind": "change", "key": "music", "value": mus}
	y += 50.0
	var sfx_v := ctx.slider("sfx", Rect2(x, y, w2, 40.0), I18n.t("settings.sfx"), float(s.get("sfx", 0.8)))
	if absf(sfx_v - float(s.get("sfx", 0.8))) > 0.001:
		return {"kind": "change", "key": "sfx", "value": sfx_v}
	y += 50.0
	var qs := ["low", "medium", "high"]
	var q_i := ["low", "medium", "high"].find(str(s.get("quality", "high")))
	var new_q := ctx.segmented("quality", Rect2(x, y, w2, 40.0), I18n.t("settings.quality"),
		[I18n.t("settings.quality.low"), I18n.t("settings.quality.medium"), I18n.t("settings.quality.high")], q_i)
	if new_q != q_i:
		return {"kind": "change", "key": "quality", "value": qs[new_q]}
	y += 50.0
	var vib := ctx.toggle("vib", Rect2(x, y, w2, 40.0), I18n.t("settings.vibration"), bool(s.get("vibration", true)))
	if vib != bool(s.get("vibration", true)):
		return {"kind": "change", "key": "vibration", "value": vib}
	y += 46.0
	var fps := ctx.toggle("fps", Rect2(x, y, w2, 40.0), I18n.t("settings.showFps"), bool(s.get("showFps", false)))
	if fps != bool(s.get("showFps", false)):
		return {"kind": "change", "key": "showFps", "value": fps}
	y += 46.0
	var btns: Dictionary = s.get("buttons", {"size": 72.0, "opacity": 0.85})
	var bsz := ctx.slider("size", Rect2(x, y, w2, 40.0), I18n.t("settings.controls"),
		(float(btns.get("size", 72.0)) - 48.0) / 48.0)
	var old_bsz := (float(btns.get("size", 72.0)) - 48.0) / 48.0
	if absf(bsz - old_bsz) > 0.001:
		return {"kind": "change", "key": "buttons.size", "value": 48.0 + bsz * 48.0}
	y += 50.0
	var bop := ctx.slider("opac", Rect2(x, y, w2, 40.0), I18n.t("settings.opacity"),
		float(btns.get("opacity", 0.85)))
	if absf(bop - float(btns.get("opacity", 0.85))) > 0.001:
		return {"kind": "change", "key": "buttons.opacity", "value": bop}
	y += 64.0
	var bw := 210.0
	if ctx.button("lab", Rect2(x, y, bw, 48.0), I18n.t("settings.lab"), false, true):
		return {"kind": "lab"}
	if ctx.button("reset", Rect2(x + bw + 14.0, y, bw, 48.0), I18n.t("settings.reset"), false, true):
		return {"kind": "reset"}
	if ctx.button("back", Rect2(x + w2 - bw, y, bw, 48.0), I18n.t("menu.back"), true, true):
		return {"kind": "back"}
	return {}

# ---------- versus ----------
var vs_names := ["PLAYER", "FOE"]
var vs_subs := ["", ""]
var vs_colors := [Color("ff7a2f"), Color("ff5a4a")]
var vs_round := ""

func draw_versus(ctx: UICtx) -> void:
	var card_w := 340.0
	var y := ctx.h * 0.28
	var left_x := ctx.w * 0.5 - card_w - 60.0
	var right_x := ctx.w * 0.5 + 60.0
	_draw_vs_card(ctx, Rect2(left_x, y, card_w, 300.0), 0)
	_draw_vs_card(ctx, Rect2(right_x, y, card_w, 300.0), 1)
	# VS mark
	ctx.font.size = 72
	var vst := "VS"
	var tw := ctx.font.get_string_size(vst, HORIZONTAL_ALIGNMENT_CENTER, -1, 72).x
	ctx.ci.draw_string(ctx.font, Vector2((ctx.w - tw) * 0.5, y + 190.0), vst,
		HORIZONTAL_ALIGNMENT_LEFT, -1, 72, Color(1.0, 0.4, 0.25))
	ctx.label(vs_round, Vector2(0, ctx.h - 70.0), 22.0,
		Color(0.8, 0.8, 0.9), HORIZONTAL_ALIGNMENT_CENTER, ctx.w)

func _draw_vs_card(ctx: UICtx, r: Rect2, side: int) -> void:
	ctx.panel(r)
	ctx.label(vs_names[side], Vector2(r.position.x, r.position.y + 44.0), 28.0,
		Color(1.0, 0.85, 0.6) if side == 0 else Color(1.0, 0.55, 0.5),
		HORIZONTAL_ALIGNMENT_CENTER, r.size.x)
	# portrait
	var pr := Rect2(r.position.x + (r.size.x - 130.0) * 0.5, r.position.y + 64.0, 130.0, 130.0)
	ctx.ci.draw_rect(pr, Color(0.03, 0.03, 0.06))
	FighterRenderer.draw_portrait(ctx.ci, pr.size.x, pr.size.y, vs_colors[side])
	ctx.label(vs_subs[side], Vector2(r.position.x, r.position.y + r.size.y - 24.0), 17.0,
		Color(0.65, 0.67, 0.78), HORIZONTAL_ALIGNMENT_CENTER, r.size.x)

# ---------- results ----------
var res_data := {}
func draw_results(ctx: UICtx) -> String:
	var pw := 560.0
	var ph := 520.0
	var pr := Rect2((ctx.w - pw) * 0.5, (ctx.h - ph) * 0.5, pw, ph)
	ctx.panel(pr)
	var won := bool(res_data.get("won", false))
	var title_col := Color(1.0, 0.824, 0.478) if won else Color(1.0, 0.48, 0.42)
	ctx.label(str(res_data.get("title", "")), Vector2(pr.position.x, pr.position.y + 56.0), 34.0,
		title_col, HORIZONTAL_ALIGNMENT_CENTER, pw)
	var rank := str(res_data.get("rank", ""))
	if rank != "":
		var rank_col := {"S": Color(1.0, 0.85, 0.3), "A": Color(0.5, 0.9, 0.5),
			"B": Color(0.5, 0.75, 1.0), "C": Color(0.7, 0.7, 0.75)}.get(rank, Color.WHITE)
		ctx.label(I18n.t("results.rank", [rank]), Vector2(pr.position.x, pr.position.y + 104.0), 40.0,
			rank_col, HORIZONTAL_ALIGNMENT_CENTER, pw)
	var y := pr.position.y + 150.0
	if won or int(res_data.get("gold", 0)) > 0:
		for pair in [["results.gold", int(res_data.get("gold", 0))],
				["results.gems", int(res_data.get("gems", 0))],
				["results.xp", int(res_data.get("xp", 0))]]:
			ctx.label(I18n.t(str(pair[0])), Vector2(pr.position.x + 70.0, y), 20.0, Color(0.75, 0.77, 0.86))
			ctx.label("+%d" % int(pair[1]), Vector2(pr.position.x + pw - 170.0, y), 20.0, Color(1.0, 0.824, 0.478))
			y += 34.0
	# xp bar
	var save_data := Save.data
	var p: Dictionary = save_data["player"]
	var need := xp_need(int(p["level"]))
	ctx.label("Lv %d — %d/%d" % [int(p["level"]), int(p["xp"]), need],
		Vector2(pr.position.x, y + 16.0), 17.0, Color(0.6, 0.62, 0.75), HORIZONTAL_ALIGNMENT_CENTER, pw)
	y += 26.0
	var bar := Rect2(pr.position.x + 60.0, y, pw - 120.0, 14.0)
	ctx.ci.draw_rect(bar, Color(0.12, 0.12, 0.19))
	var frac := minf(1.0, float(p["xp"]) / float(maxi(1, need)))
	ctx.ci.draw_rect(Rect2(bar.position, Vector2(bar.size.x * frac, bar.size.y)), Color(0.55, 0.4, 1.0))
	# loot cards
	y += 34.0
	var loot: Array = res_data.get("loot", [])
	var lx := pr.position.x + 40.0
	for it in loot:
		var lr := Rect2(lx, y, 150.0, 70.0)
		var tier := str(it.get("tier", "common"))
		var tcol := {"rare": Color(0.31, 0.85, 1.0), "epic": Color(0.77, 0.42, 1.0),
			"legendary": Color(1.0, 0.7, 0.28)}.get(tier, Color(0.7, 0.72, 0.8))
		ctx.ci.draw_rect(lr, Color(0.07, 0.07, 0.12))
		ctx.ci.draw_rect(lr, tcol, false, 2.0)
		ctx.label(str(it.get("name", "")), Vector2(lr.position.x + 8, lr.position.y + 28.0), 15.0, tcol, HORIZONTAL_ALIGNMENT_LEFT, 134.0)
		ctx.label(I18n.t("rarity." + tier), Vector2(lr.position.x + 8, lr.position.y + 52.0), 13.0, Color(0.6, 0.62, 0.72))
		lx += 162.0
	if ctx.button("continue", Rect2(pr.position.x + (pw - 300.0) * 0.5, pr.position.y + ph - 76.0, 300.0, 54.0),
			I18n.t("results.continue"), true):
		return "continue"
	return ""

func xp_need(level: int) -> int:
	return int(round(80.0 * pow(float(level), 1.35)))

# ---------- achievements ----------
func draw_achievements(ctx: UICtx, save_data: Dictionary) -> String:
	var pw := 980.0
	var ph := 600.0
	var pr := Rect2((ctx.w - pw) * 0.5, (ctx.h - ph) * 0.5, pw, ph)
	ctx.panel(pr)
	ctx.label(I18n.t("ach.title"), Vector2(pr.position.x, pr.position.y + 54.0), 32.0,
		Color(1.0, 0.824, 0.478), HORIZONTAL_ALIGNMENT_CENTER, pw)
	var ach: Dictionary = save_data.get("achievements", {})
	var cols := 5
	var cw := (pw - 60.0) / cols
	var ch := 86.0
	for i in ACHIEVEMENT_DEFS.size():
		var d: Dictionary = ACHIEVEMENT_DEFS[i]
		var got := bool(ach.get(str(d["id"]), false))
		var col := i % cols
		var row := i / cols
		var r := Rect2(pr.position.x + 30.0 + col * cw, pr.position.y + 80.0 + row * ch, cw - 10.0, ch - 10.0)
		ctx.ci.draw_rect(r, Color(0.08, 0.08, 0.14) if got else Color(0.05, 0.05, 0.09))
		ctx.ci.draw_rect(r, Color(1.0, 0.6, 0.2, 0.7) if got else Color(0.25, 0.25, 0.32), false, 1.5)
		ctx.label("🔥" if got else "🔒", Vector2(r.position.x + 8, r.position.y + 30.0), 20.0)
		ctx.label(I18n.t(str(d["nameKey"])), Vector2(r.position.x + 38, r.position.y + 28.0), 14.0,
			Color(0.95, 0.9, 0.8) if got else Color(0.55, 0.56, 0.64), HORIZONTAL_ALIGNMENT_LEFT, r.size.x - 46.0)
		ctx.label(I18n.t(str(d["nameKey"])), Vector2(r.position.x + 38, r.position.y + 54.0), 12.0,
			Color(0.6, 0.62, 0.72), HORIZONTAL_ALIGNMENT_LEFT, r.size.x - 46.0)
	if ctx.button("back", Rect2(pr.position.x + pw - 200.0, pr.position.y + ph - 60.0, 170.0, 44.0),
			I18n.t("menu.back"), true, true):
		return "back"
	return ""

# ---------- stats ----------
func draw_stats(ctx: UICtx, save_data: Dictionary) -> String:
	var pw := 560.0
	var ph := 560.0
	var pr := Rect2((ctx.w - pw) * 0.5, (ctx.h - ph) * 0.5, pw, ph)
	ctx.panel(pr)
	ctx.label(I18n.t("stats.title"), Vector2(pr.position.x, pr.position.y + 54.0), 32.0,
		Color(1.0, 0.824, 0.478), HORIZONTAL_ALIGNMENT_CENTER, pw)
	var st: Dictionary = save_data.get("stats", {})
	var rows := [
		["stats.fights", int(st.get("fights", 0))], ["stats.wins", int(st.get("wins", 0))],
		["stats.losses", int(st.get("losses", 0))], ["stats.ko", int(st.get("ko", 0))],
		["stats.maxCombo", int(st.get("maxCombo", 0))], ["stats.damage", int(st.get("damageDealt", 0))],
		["stats.gold", int(st.get("goldEarned", 0))], ["stats.bosses", int(st.get("bossesDefeated", 0))],
		["stats.parries", int(st.get("parries", 0))], ["stats.spells", int(st.get("spellsCast", 0))],
	]
	var y := pr.position.y + 96.0
	for row in rows:
		ctx.label(I18n.t(str(row[0])), Vector2(pr.position.x + 60.0, y), 20.0, Color(0.78, 0.8, 0.88))
		ctx.label(str(int(row[1])), Vector2(pr.position.x + pw - 160.0, y), 20.0, Color(1.0, 0.824, 0.478))
		y += 38.0
	if ctx.button("back", Rect2(pr.position.x + pw - 200.0, pr.position.y + ph - 60.0, 170.0, 44.0),
			I18n.t("menu.back"), true, true):
		return "back"
	return ""

# ---------- credits ----------
func draw_credits(ctx: UICtx) -> String:
	var pw := 720.0
	var ph := 540.0
	var pr := Rect2((ctx.w - pw) * 0.5, (ctx.h - ph) * 0.5, pw, ph)
	ctx.panel(pr)
	ctx.label(I18n.t("credits.title"), Vector2(pr.position.x, pr.position.y + 54.0), 32.0,
		Color(1.0, 0.824, 0.478), HORIZONTAL_ALIGNMENT_CENTER, pw)
	var body := I18n.t("credits.text")
	var y := pr.position.y + 110.0
	for line in body.split("\n"):
		ctx.label(line, Vector2(pr.position.x + 50.0, y), 17.0, Color(0.8, 0.82, 0.9), HORIZONTAL_ALIGNMENT_LEFT, pw - 100.0)
		y += 30.0
	if ctx.button("back", Rect2(pr.position.x + pw - 200.0, pr.position.y + ph - 60.0, 170.0, 44.0),
			I18n.t("menu.back"), true, true):
		return "back"
	return ""

# ---------- duel bet overlay ----------
func draw_bet(ctx: UICtx, gold: int) -> Dictionary:
	var pw := 480.0
	var ph := 320.0
	var pr := Rect2((ctx.w - pw) * 0.5, (ctx.h - ph) * 0.5, pw, ph)
	ctx.panel(pr)
	ctx.label(I18n.t("mode.duelBet"), Vector2(pr.position.x, pr.position.y + 54.0), 30.0,
		Color(1.0, 0.824, 0.478), HORIZONTAL_ALIGNMENT_CENTER, pw)
	ctx.label("🪙 %d" % gold, Vector2(pr.position.x, pr.position.y + 96.0), 20.0,
		Color(1.0, 0.85, 0.4), HORIZONTAL_ALIGNMENT_CENTER, pw)
	var bets := [50, 100, 200]
	var bw := 110.0
	var x := pr.position.x + 30.0
	for b in bets:
		if ctx.button("bet%d" % b, Rect2(x, pr.position.y + 140.0, bw, 56.0), str(b), true):
			return {"bet": b}
		x += bw + 12.0
	if ctx.button("betback", Rect2(pr.position.x + (pw - 160.0) * 0.5, pr.position.y + 220.0, 160.0, 46.0),
			I18n.t("menu.back"), false, true):
		return {"bet": 0}
	return {}

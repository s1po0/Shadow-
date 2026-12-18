# Forge (Kawa's anvil): upgrade +1..+10 with gold & shards, enchantments.
# Port of js/ui/forge.js.
class_name ForgeUI
extends RefCounted

var selected := ""
var msg := ""
var msg_t := 0.0

static func upgrade_chance(level: int) -> float:
	var table := [1.0, 0.95, 0.9, 0.8, 0.7, 0.6, 0.5, 0.42, 0.35, 0.28]
	return table[mini(level, table.size() - 1)]

static func upgrade_cost(item: Dictionary, level: int) -> int:
	var base := int(item.get("price", 100))
	if base == 0:
		base = 100
	return int(round(base * 0.35 * (level + 1) + 40 * level))

static func owned_upgradable() -> Array:
	var owned: Array = Save.data["player"].get("owned", [])
	var out: Array = []
	for i in WeaponRig.weapon_items() + GameArmor.armor_items():
		if owned.has(str(i["id"])) and int(i.get("price", 0)) > 0:
			out.append(i)
	return out

func _set_msg(text: String) -> void:
	msg = text
	msg_t = 3.0

# returns action: "back" or ""
func draw(ctx: UICtx) -> String:
	msg_t = maxf(0.0, msg_t - ctx.dt)
	var pw := 840.0
	var ph := 640.0
	var pr := Rect2((ctx.w - pw) * 0.5, (ctx.h - ph) * 0.5, pw, ph)
	ctx.panel(pr)
	ctx.label(I18n.t("forge.title") + " 🔥", Vector2(pr.position.x, pr.position.y + 52.0), 32.0,
		Color(1.0, 0.824, 0.478), HORIZONTAL_ALIGNMENT_CENTER, pw)
	var p: Dictionary = Save.data["player"]
	ctx.label("🪙 %d" % int(p["gold"]), Vector2(pr.position.x + 40.0, pr.position.y + 84.0), 20.0,
		Color(1.0, 0.824, 0.478))
	ctx.label("🧱 %s: %d" % [I18n.t("forge.materials"), int(p.get("gems", 0))],
		Vector2(pr.position.x + pw - 260.0, pr.position.y + 84.0), 20.0, Color(0.55, 0.85, 1.0))
	# item list (2 rows scroll-less: show up to 8)
	var items := owned_upgradable()
	if items.is_empty():
		ctx.label(I18n.t("forge.noItem"), Vector2(pr.position.x, pr.position.y + 200.0), 20.0,
			Color(0.6, 0.62, 0.72), HORIZONTAL_ALIGNMENT_CENTER, pw)
	var upgrades: Dictionary = p.get("upgrades", {})
	var cols := 4
	var cw := (pw - 70.0) / cols
	for i in mini(items.size(), 8):
		var item: Dictionary = items[i]
		var lv := int(upgrades.get(str(item["id"]), 0))
		var col := i % cols
		var row := i / cols
		var card := Rect2(pr.position.x + 30.0 + col * cw, pr.position.y + 110.0 + row * 92.0,
			cw - 10.0, 82.0)
		var is_sel: bool = str(item["id"]) == selected
		var tcol := ShopUI._tier_color(str(item.get("tier", "common")))
		ctx.ci.draw_rect(card, Color(0.1, 0.1, 0.17) if is_sel else Color(0.07, 0.07, 0.13))
		ctx.ci.draw_rect(card, Color(1.0, 0.824, 0.478) if is_sel else tcol, false, 3.0 if is_sel else 2.0)
		ctx.label(str(item["name"]), Vector2(card.position.x + 10, card.position.y + 34.0), 15.0,
			Color(0.95, 0.95, 1.0), HORIZONTAL_ALIGNMENT_LEFT, card.size.x - 20.0)
		ctx.label("+%d" % lv, Vector2(card.position.x + 10, card.position.y + 64.0), 18.0,
			Color(1.0, 0.824, 0.478))
		if ctx._consume(card):
			Synth.sfx("ui")
			selected = str(item["id"])
	# detail panel
	var detail := Rect2(pr.position.x + 30.0, pr.position.y + 310.0, pw - 60.0, 220.0)
	ctx.ci.draw_rect(detail, Color(0.03, 0.03, 0.06, 0.7))
	ctx.ci.draw_rect(detail, Color(1.0, 0.667, 0.353, 0.3), false, 1.5)
	var item2: Dictionary = {}
	for it in items:
		if str(it["id"]) == selected:
			item2 = it
			break
	if item2.is_empty():
		ctx.label("+0", Vector2(detail.position.x, detail.position.y + 50.0), 34.0,
			Color(0.5, 0.5, 0.6), HORIZONTAL_ALIGNMENT_CENTER, detail.size.x)
		ctx.label(I18n.t("forge.noItem"), Vector2(detail.position.x, detail.position.y + 96.0), 20.0,
			Color(0.6, 0.62, 0.72), HORIZONTAL_ALIGNMENT_CENTER, detail.size.x)
	else:
		var lv2 := int(upgrades.get(str(item2["id"]), 0))
		var maxed := lv2 >= 10
		var chance := 0.0 if maxed else upgrade_chance(lv2)
		var cost := upgrade_cost(item2, lv2)
		ctx.label("+%d" % lv2, Vector2(detail.position.x, detail.position.y + 48.0), 40.0,
			Color(1.0, 0.7, 0.3), HORIZONTAL_ALIGNMENT_CENTER, detail.size.x)
		ctx.label(str(item2["name"]), Vector2(detail.position.x, detail.position.y + 84.0), 22.0,
			Color(1, 1, 1), HORIZONTAL_ALIGNMENT_CENTER, detail.size.x)
		# chance meter
		var meter := Rect2(detail.position.x + detail.size.x * 0.15, detail.position.y + 100.0,
			detail.size.x * 0.7, 14.0)
		ctx.ci.draw_rect(meter, Color(0.14, 0.14, 0.22))
		ctx.ci.draw_rect(Rect2(meter.position, Vector2(meter.size.x * chance, meter.size.y)),
			Color(0.3, 0.85, 0.5))
		var cost_line := I18n.t("forge.max") if maxed else \
			"%s: 🪙%d · %s: %d%%" % [I18n.t("forge.cost"), cost, I18n.t("forge.chance"), int(chance * 100)]
		ctx.label(cost_line, Vector2(detail.position.x, detail.position.y + 140.0), 18.0,
			Color(0.75, 0.77, 0.88), HORIZONTAL_ALIGNMENT_CENTER, detail.size.x)
		var ench_count: int = (p.get("enchantments", {}) as Dictionary).get(str(item2["id"]), []).size()
		var ench_full: bool = ench_count >= WeaponRig.enchantment_list().size()
		if ctx.button("fg_up", Rect2(detail.position.x + detail.size.x * 0.5 - 240.0, detail.position.y + 158.0, 220.0, 48.0),
				I18n.t("forge.upgrade"), true, false, maxed):
			_do_upgrade(item2, lv2, cost)
		if ctx.button("fg_ench", Rect2(detail.position.x + detail.size.x * 0.5 + 20.0, detail.position.y + 158.0, 240.0, 48.0),
				"%s (💎1)" % I18n.t("forge.enchant"), false, false, ench_full):
			_do_enchant(item2)
	# message
	if msg_t > 0.0 and msg != "":
		ctx.label(msg, Vector2(detail.position.x, detail.position.y + detail.size.y + 26.0), 17.0,
			Color(1.0, 0.85, 0.55, minf(1.0, msg_t)), HORIZONTAL_ALIGNMENT_CENTER, detail.size.x)
	if ctx.button("fg_back", Rect2(pr.position.x + (pw - 220.0) * 0.5, pr.position.y + ph - 64.0, 220.0, 46.0),
			I18n.t("menu.back"), true, true):
		return "back"
	return ""

func _do_upgrade(item: Dictionary, lv: int, cost: int) -> void:
	var p: Dictionary = Save.data["player"]
	if int(p["gold"]) < cost:
		Synth.sfx("uiBack")
		_set_msg(I18n.t("shop.notEnough"))
		return
	p["gold"] = int(p["gold"]) - cost
	Synth.sfx("forge")
	if randf() < upgrade_chance(lv):
		var up: Dictionary = p.get("upgrades", {})
		up[str(item["id"])] = lv + 1
		p["upgrades"] = up
		_set_msg(I18n.t("forge.success"))
		if lv + 1 >= 10:
			# achievement hook resolved by game via signal below
			_pending_ach = "forge10"
			_pending_ach_t = 0.3
	else:
		_set_msg("💥")
	Save.write_save()

var _pending_ach := ""
var _pending_ach_t := 0.0

func _do_enchant(item: Dictionary) -> void:
	var p: Dictionary = Save.data["player"]
	var ench: Dictionary = p.get("enchantments", {})
	var have: Array = ench.get(str(item["id"]), [])
	var options: Array = []
	for e in WeaponRig.enchantment_list():
		if not have.has(str(e["id"])):
			options.append(e)
	if options.is_empty():
		return
	if int(p.get("gems", 0)) < 1:
		Synth.sfx("uiBack")
		_set_msg(I18n.t("shop.notEnough"))
		return
	p["gems"] = int(p["gems"]) - 1
	var pick: Dictionary = options[int(randf() * options.size())]
	var have2: Array = have.duplicate()
	have2.append(str(pick["id"]))
	ench[str(item["id"])] = have2
	p["enchantments"] = ench
	Save.write_save()
	Synth.sfx("achievement")
	_set_msg("%s — %s: %s" % [I18n.t("forge.enchanted"), str(pick["name"]), str(pick["desc"])])
	_pending_ach = "gems10"
	_pending_ach_t = 0.3

func tick(dt: float) -> void:
	msg_t = maxf(0.0, msg_t - dt)
	if _pending_ach_t > 0.0:
		_pending_ach_t -= dt
		if _pending_ach_t <= 0.0 and _pending_ach != "":
			pending_achievement.emit(_pending_ach)
			_pending_ach = ""

signal pending_achievement(id: String)

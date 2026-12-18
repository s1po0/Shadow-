# Shop + Equipment screens with stat comparison (immediate-mode).
# Port of js/ui/shop.js.
class_name ShopUI
extends RefCounted

const TABS := [["weapons", "shop.weapons"], ["armor", "shop.armor"], ["helmets", "shop.helmets"],
	["ranged", "shop.ranged"], ["magic", "shop.magic"]]
const SLOTS := [["weapon", "equip.weapon"], ["helmet", "equip.helmet"], ["armor", "equip.armor"],
	["ranged", "equip.ranged"], ["magic", "equip.magic"]]

var tab := "weapons"
var slot := "weapon"
var name_edit := false
var flash_msg := ""
var flash_t := 0.0

static func rarity_name(tier: String) -> String:
	return I18n.t("rarity." + tier)

static func all_items() -> Dictionary:
	var w: Array = []
	for i in WeaponRig.weapon_items():
		if int(i.get("price", 0)) > 0 or str(i["cls"]) == "fists":
			if str(i["cls"]) != "fists" or int(i.get("price", 0)) > 0:
				w.append(i)
	var a := GameArmor.armor_items()
	var r: Array = []
	for i in GameArmor.ranged_items():
		if str(i["id"]) != "r_knife_1":
			r.append(i)
	var m: Array = []
	for i in GameArmor.magic_items():
		if str(i["id"]) != "sp_shockwave":
			m.append(i)
	return {"weapons": w,
		"armor": a.filter(func(i): return str(i["slot"]) == "armor"),
		"helmets": a.filter(func(i): return str(i["slot"]) == "helmet"),
		"ranged": r, "magic": m}

func _flash(text: String) -> void:
	flash_msg = text
	flash_t = 2.0

# ---------- shop screen ----------
# returns action: "back" or ""
func draw_shop(ctx: UICtx) -> String:
	flash_t = maxf(0.0, flash_t - ctx.dt)
	var pw := 880.0
	var ph := 620.0
	var pr := Rect2((ctx.w - pw) * 0.5, (ctx.h - ph) * 0.5, pw, ph)
	ctx.panel(pr)
	ctx.label(I18n.t("shop.title"), Vector2(pr.position.x, pr.position.y + 52.0), 32.0,
		Color(1.0, 0.824, 0.478), HORIZONTAL_ALIGNMENT_CENTER, pw)
	# tabs
	var x := pr.position.x + 30.0
	for tdef in TABS:
		var active: bool = str(tdef[0]) == tab
		var r := Rect2(x, pr.position.y + 74.0, 150.0, 42.0)
		if ctx.button("tab_" + str(tdef[0]), r, I18n.t(str(tdef[1])), active, true):
			Synth.sfx("ui")
			tab = str(tdef[0])
		x += 158.0
	# gold / gems
	var p: Dictionary = Save.data["player"]
	ctx.label("🪙 %d" % int(p["gold"]), Vector2(pr.position.x + 40.0, pr.position.y + 150.0), 21.0,
		Color(1.0, 0.824, 0.478))
	ctx.label("💎 %d" % int(p["gems"]), Vector2(pr.position.x + pw - 170.0, pr.position.y + 150.0), 21.0,
		Color(0.55, 0.85, 1.0))
	# grid of item cards (4 columns)
	var items: Array = (all_items() as Dictionary).get(tab, [])
	if items.is_empty():
		ctx.label(I18n.t("shop.empty"), Vector2(pr.position.x, pr.position.y + 300.0), 20.0,
			Color(0.6, 0.62, 0.72), HORIZONTAL_ALIGNMENT_CENTER, pw)
	else:
		var cols := 4
		var cw := (pw - 70.0) / cols
		var ch := 106.0
		var owned: Array = p.get("owned", [])
		for i in items.size():
			var item: Dictionary = items[i]
			var col := i % cols
			var row := i / cols
			var card := Rect2(pr.position.x + 30.0 + col * cw, pr.position.y + 172.0 + row * ch,
				cw - 10.0, ch - 10.0)
			var is_owned: bool = owned.has(str(item["id"]))
			var tier := str(item.get("tier", "common"))
			var tcol := _tier_color(tier)
			ctx.ci.draw_rect(card, Color(0.07, 0.07, 0.13))
			ctx.ci.draw_rect(card, tcol, false, 2.0)
			ctx.label(str(item["name"]), Vector2(card.position.x + 10, card.position.y + 26.0), 16.0,
				Color(0.95, 0.95, 1.0), HORIZONTAL_ALIGNMENT_LEFT, card.size.x - 20.0)
			ctx.label(rarity_name(tier), Vector2(card.position.x + 10, card.position.y + 50.0), 13.0, tcol)
			var stats_line := ""
			if item.has("damage"):
				stats_line = "%s: %d" % [I18n.t("stats.damage"), int(item["damage"])]
				if item.has("speed"):
					stats_line += " · ×%s" % str(item["speed"])
			else:
				stats_line = str(item.get("desc", ""))
			ctx.label(stats_line, Vector2(card.position.x + 10, card.position.y + 72.0), 13.0,
				Color(0.65, 0.67, 0.78), HORIZONTAL_ALIGNMENT_LEFT, card.size.x - 20.0)
			var price_line := ("✔ " + I18n.t("shop.owned")) if is_owned else ("🪙 %d" % int(item["price"]))
			ctx.label(price_line, Vector2(card.position.x + 10, card.position.y + 94.0), 15.0,
				Color(0.5, 0.9, 0.55) if is_owned else Color(1.0, 0.824, 0.478))
			if ctx._consume(card):
				if not is_owned:
					if int(p["gold"]) < int(item["price"]):
						Synth.sfx("uiBack")
						_flash(I18n.t("shop.notEnough"))
					else:
						p["gold"] = int(p["gold"]) - int(item["price"])
						var owned2: Array = p.get("owned", [])
						owned2.append(str(item["id"]))
						p["owned"] = owned2
						Save.write_save()
						Synth.sfx("buy")
				else:
					Synth.sfx("ui")
	# flash message
	if flash_t > 0.0:
		ctx.label(flash_msg, Vector2(pr.position.x, pr.position.y + ph - 96.0), 18.0,
			Color(1.0, 0.45, 0.4, minf(1.0, flash_t)), HORIZONTAL_ALIGNMENT_CENTER, pw)
	if ctx.button("shop_back", Rect2(pr.position.x + (pw - 220.0) * 0.5, pr.position.y + ph - 70.0, 220.0, 46.0),
			I18n.t("menu.back"), true, true):
		return "back"
	return ""

# ---------- equipment screen ----------
func draw_equipment(ctx: UICtx) -> String:
	flash_t = maxf(0.0, flash_t - ctx.dt)
	var pw := 880.0
	var ph := 640.0
	var pr := Rect2((ctx.w - pw) * 0.5, (ctx.h - ph) * 0.5, pw, ph)
	ctx.panel(pr)
	ctx.label(I18n.t("equip.title"), Vector2(pr.position.x, pr.position.y + 52.0), 32.0,
		Color(1.0, 0.824, 0.478), HORIZONTAL_ALIGNMENT_CENTER, pw)
	var p: Dictionary = Save.data["player"]
	# name row (click to edit; typing handled via game forwarding)
	var name_rect := Rect2(pr.position.x + 30.0, pr.position.y + 72.0, pw - 60.0, 42.0)
	ctx.label(I18n.t("equip.name"), Vector2(name_rect.position.x, name_rect.position.y + 28.0), 19.0)
	var field := Rect2(name_rect.position.x + 220.0, name_rect.position.y + 4.0, 340.0, 34.0)
	ctx.ci.draw_rect(field, Color(0.08, 0.08, 0.15))
	ctx.ci.draw_rect(field, Color(1.0, 0.667, 0.353, 0.8 if name_edit else 0.35), false, 2.0)
	var caret := "_" if (name_edit and int(Time.get_ticks_msec() / 400.0) % 2 == 0) else ""
	ctx.label(str(p.get("name", "Kawa")) + caret, Vector2(field.position.x + 10, field.position.y + 25.0), 18.0)
	if ctx._consume(field):
		name_edit = true
		Synth.sfx("ui")
	elif name_edit and ctx.click_pos.x > -900.0 and ctx.click_consumed == false:
		name_edit = false
	# slot tabs
	var x := pr.position.x + 30.0
	for sdef in SLOTS:
		var active: bool = str(sdef[0]) == slot
		var r := Rect2(x, pr.position.y + 130.0, 150.0, 42.0)
		if ctx.button("slot_" + str(sdef[0]), r, I18n.t(str(sdef[1])), active, true):
			Synth.sfx("ui")
			slot = str(sdef[0])
		x += 158.0
	# equipped line
	var equipped_id := str(p["equipment"].get(slot, ""))
	var items := _items_for_slot(slot)
	var eq_name := I18n.t("equip.noItem")
	for it in items:
		if str(it["id"]) == equipped_id:
			eq_name = str(it["name"])
			break
	ctx.label("%s: %s" % [I18n.t("equip." + ("weapon" if slot == "weapon" else slot)), eq_name],
		Vector2(pr.position.x + 30.0, pr.position.y + 204.0), 18.0, Color(0.85, 0.87, 0.95))
	# item grid
	var owned: Array = p.get("owned", [])
	var cols := 4
	var cw := (pw - 70.0) / cols
	var ch := 106.0
	var y0 := pr.position.y + 224.0
	for i in items.size():
		var item: Dictionary = items[i]
		var id := str(item["id"])
		var is_owned: bool = owned.has(id)
		var price := int(item.get("price", 0))
		if not is_owned and price > 0 and not ["sp_shockwave", "r_knife_1"].has(id):
			continue
		var is_eq: bool = id == equipped_id
		var col := i % cols
		var row := i / cols
		var card := Rect2(pr.position.x + 30.0 + col * cw, y0 + row * ch, cw - 10.0, ch - 10.0)
		var tier := str(item.get("tier", "common"))
		var tcol := _tier_color(tier)
		ctx.ci.draw_rect(card, Color(0.09, 0.09, 0.16) if is_eq else Color(0.07, 0.07, 0.13))
		ctx.ci.draw_rect(card, Color(1.0, 0.824, 0.478) if is_eq else tcol, false, 3.0 if is_eq else 2.0)
		ctx.label(str(item["name"]), Vector2(card.position.x + 10, card.position.y + 26.0), 16.0,
			Color(0.95, 0.95, 1.0), HORIZONTAL_ALIGNMENT_LEFT, card.size.x - 20.0)
		ctx.label(rarity_name(tier), Vector2(card.position.x + 10, card.position.y + 50.0), 13.0, tcol)
		ctx.label(_stats_of(item), Vector2(card.position.x + 10, card.position.y + 72.0), 13.0,
			Color(0.65, 0.67, 0.78), HORIZONTAL_ALIGNMENT_LEFT, card.size.x - 20.0)
		var price_line := I18n.t("shop.equipped") if is_eq else \
			(I18n.t("shop.equip") if is_owned else "🪙 %d" % price)
		ctx.label(price_line, Vector2(card.position.x + 10, card.position.y + 94.0), 15.0,
			Color(1.0, 0.824, 0.478) if is_eq else (Color(0.5, 0.9, 0.55) if is_owned else Color(0.9, 0.8, 0.5)))
		if ctx._consume(card):
			if not is_owned:
				if int(p["gold"]) < price:
					Synth.sfx("uiBack")
					_flash(I18n.t("shop.notEnough"))
					continue
				p["gold"] = int(p["gold"]) - price
				var owned2: Array = p.get("owned", [])
				owned2.append(id)
				p["owned"] = owned2
				Synth.sfx("buy")
			else:
				Synth.sfx("select")
			p["equipment"][slot] = id
			Save.write_save()
	# stat points spending
	var sp := int(p.get("statPoints", 0))
	if sp > 0:
		var box := Rect2(pr.position.x + 30.0, pr.position.y + ph - 150.0, pw - 60.0, 78.0)
		ctx.ci.draw_rect(box, Color(0.07, 0.07, 0.13))
		ctx.label("%s: %d" % [I18n.t("equip.points"), sp], Vector2(box.position.x + 12, box.position.y + 26.0), 17.0,
			Color(1.0, 0.824, 0.478))
		var bx := box.position.x + 12.0
		for stat_def in [["equip.addHealth", "health"], ["equip.addDamage", "damage"],
				["equip.addSpeed", "speed"], ["equip.addEnergy", "energy"]]:
			if ctx.button("sp_" + str(stat_def[1]), Rect2(bx, box.position.y + 38.0, 180.0, 34.0),
					I18n.t(str(stat_def[0])), false, true):
				if int(p.get("statPoints", 0)) > 0:
					p["statPoints"] = int(p["statPoints"]) - 1
					var stats_d: Dictionary = p.get("stats", {})
					stats_d[str(stat_def[1])] = int(stats_d.get(str(stat_def[1]), 0)) + 1
					p["stats"] = stats_d
					Save.write_save()
					Synth.sfx("buy")
			bx += 190.0
	if flash_t > 0.0:
		ctx.label(flash_msg, Vector2(pr.position.x, pr.position.y + ph - 160.0), 18.0,
			Color(1.0, 0.45, 0.4, minf(1.0, flash_t)), HORIZONTAL_ALIGNMENT_CENTER, pw)
	if ctx.button("eq_back", Rect2(pr.position.x + (pw - 220.0) * 0.5, pr.position.y + ph - 62.0, 220.0, 46.0),
			I18n.t("menu.back"), true, true):
		return "back"
	return ""

# typed characters while name_edit (called from game _input)
func type_char(ch: String) -> void:
	if not name_edit:
		return
	var p: Dictionary = Save.data["player"]
	var cur := str(p.get("name", "Kawa"))
	if ch == "backspace":
		if cur.length() > 0:
			cur = cur.substr(0, cur.length() - 1)
	elif cur.length() < 14 and ch.length() == 1:
		cur += ch
	p["name"] = cur
	Save.write_save()

static func _items_for_slot(s: String) -> Array:
	var all: Array = WeaponRig.weapon_items() + GameArmor.armor_items() + \
		GameArmor.ranged_items() + GameArmor.magic_items()
	return all.filter(func(i): return str(i.get("slot", "")) == s)

static func _stats_of(item: Dictionary) -> String:
	if item.has("damage") and item.has("reach"):
		return "%s %d · ×%s · %dreach" % [I18n.t("stats.damage"), int(item["damage"]),
			str(item.get("speed", 1)), int(item["reach"])]
	if item.has("armor"):
		return "armor +%d · hp +%d" % [int(item["armor"]), int(item["hp"])]
	if item.has("damage"):
		return "%s %d" % [I18n.t("stats.damage"), int(item["damage"])]
	return str(item.get("desc", ""))

static func _tier_color(tier: String) -> Color:
	match tier:
		"rare":
			return Color("4fd8ff")
		"epic":
			return Color("c46bff")
		"legendary":
			return Color("ffb347")
		_:
			return Color(0.7, 0.72, 0.8)

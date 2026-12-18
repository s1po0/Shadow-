# SHADOW & FLAME — root: fixed-step loop, screen system, all game modes,
# match lifecycle, progression (XP/achievements), pause, input → intents.
# Godot port of js/main.js.
extends Node2D

const FIXED := 1.0 / 60.0

var acc := 0.0
var boot_t := 0.0
var booted := false
var fps_show := false

# screens
var screen := "splash"
var back_stack: Array = []
var versus_t := 0.0
var ui_click := Vector2(-999, -999)
var menu_time := 0.0

# components
var hud := FightHUD.new()
var menus := Menus.new()
var ui := UICtx.new()
var menu_bg := WorldBackgrounds.new("prologue")
var dlg := DialoguePlayer.new()
var cmap := CampaignMap.new()
var shop_ui := ShopUI.new()
var forge_ui := ForgeUI.new()
var lab_ui := AnimationLab.new()

# match lifecycle
var match_ref: Match = null
var match_config: Dictionary = {}
var match_results: Dictionary = {}
var pending_results: Dictionary = {}
var last_mode := "campaign"
var mode_played: Dictionary = {}
var touch_held: Dictionary = {}
var touch_press: Dictionary = {}
var away_hold := 0.0
var p2_keys: Dictionary = {"left": false, "right": false, "up": false, "down": false,
	"punch": false, "kick": false, "magic": false, "block": false, "ranged": false}
# deferred actions (dialogue/ending timers)
var pending_action: Callable = Callable()
var pending_t := 0.0
var inp := InputState.new()

func _ready() -> void:
	Input.set_mouse_mode(Input.MOUSE_MODE_VISIBLE)
	add_child(inp)
	hud.on_pause = _on_hud_pause
	hud.on_touch = _on_touch
	forge_ui.pending_achievement.connect(func(id: String): _grant_achievement(id))
	lab_ui.on_exit = func():
		Synth.sfx("uiBack")
		show_screen("settings")
	Save.start_autosave(4.0)
	Synth.play_music("menu")
	var sv: Dictionary = Save.data.get("settings", {})
	Synth.set_volumes(float(sv.get("sfx", 0.8)), float(sv.get("music", 0.7)))
	fps_show = bool(sv.get("showFps", false))
	show_screen("splash")

# ---------------- screen system ----------------
func show_screen(id: String, data: Dictionary = {}) -> void:
	screen = id
	if id == "versus":
		versus_t = 1.6
	if id == "menu":
		Synth.play_music("menu")
		hud.hide_hud()
	if id == "fight":
		hud.show_hud()
	if id == "settings":
		menus_settings_dirty = true
	if id == "lab":
		lab_ui.enter()
	elif lab_ui.running:
		lab_ui.exit()

var menus_settings_dirty := false

func push_back(id: String) -> void:
	back_stack.append(id)

func go_back() -> void:
	var prev: String = back_stack.pop_back() if not back_stack.is_empty() else "menu"
	show_screen(prev)

# ---------------- fighter factories ----------------
func player_loadout() -> Dictionary:
	var p: Dictionary = Save.data["player"]
	var w_item := WeaponRig.weapon_items()[0]
	for it in WeaponRig.weapon_items():
		if str(it["id"]) == str(p["equipment"]["weapon"]):
			w_item = it
			break
	var a_item: Dictionary = {}
	for it in GameArmor.armor_items():
		if str(it["id"]) == str(p["equipment"].get("armor", "")):
			a_item = it
			break
	var h_item: Dictionary = {}
	for it in GameArmor.armor_items():
		if str(it["id"]) == str(p["equipment"].get("helmet", "")):
			h_item = it
			break
	var r_item: Dictionary = GameArmor.ranged_items()[0]
	for it in GameArmor.ranged_items():
		if str(it["id"]) == str(p["equipment"].get("ranged", "")):
			r_item = it
			break
	var eq := GameArmor.equipment_stats(p["equipment"], p.get("upgrades", {}))
	var lv := int(p["level"])
	var st: Dictionary = p.get("stats", {})
	var max_hp := 100.0 + float(eq["hp"]) + lv * 6.0 + float(st.get("health", 0)) * 8.0
	var stats := {
		"maxHp": max_hp,
		"damageMul": 1.0 + float(st.get("damage", 0)) * 0.05 + (lv - 1) * 0.02,
		"speedMul": 1.0 + float(st.get("speed", 0)) * 0.04 + float(eq["speedMul"]) - 1.0,
		"energyGain": 1.0 + float(st.get("energy", 0)) * 0.08 + float(eq["energyMul"]) - 1.0,
	}
	return {"wItem": w_item, "aItem": a_item, "hItem": h_item, "rItem": r_item, "stats": stats, "eq": eq}

func make_player(x := -260.0) -> Fighter:
	var L := player_loadout()
	var p: Dictionary = Save.data["player"]
	var f := Fighter.new({
		"x": x, "team": 0, "scale": 1.0, "name": str(p.get("name", "Kawa")),
		"weaponItem": L["wItem"], "armorItem": str((L["aItem"] as Dictionary).get("id", "")),
		"helmetItem": str((L["hItem"] as Dictionary).get("id", "")),
		"stats": L["stats"], "isPlayer": true, "color": "#ff7a2f",
	})
	f.armor_tier = str((L["aItem"] as Dictionary).get("tier", ""))
	if f.armor_tier == "":
		f.armor_tier = "none"
	f.helmet_tier = str((L["hItem"] as Dictionary).get("tier", ""))
	if f.helmet_tier == "":
		f.helmet_tier = "none"
	f.weapon_stats = WeaponRig.resolve_weapon(L["wItem"],
		int((p.get("upgrades", {}) as Dictionary).get(str((L["wItem"] as Dictionary)["id"]), 0)),
		(p.get("enchantments", {}) as Dictionary).get(str((L["wItem"] as Dictionary)["id"]), []))
	f.ammo_max = int((L["rItem"] as Dictionary).get("ammo", 5))
	f.ammo = f.ammo_max
	return f

func make_enemy(def_id: String, x := 260.0, opts: Dictionary = {}) -> Fighter:
	var def: Dictionary = GameEnemies.ENEMIES.get(def_id, GameEnemies.ENEMIES["ash_raider"])
	var w_item := WeaponRig.weapon_items()[0]
	for it in WeaponRig.weapon_items():
		if str(it["id"]) == str(def["weapon"]):
			w_item = it
			break
	var a_item: Dictionary = {}
	for it in GameArmor.armor_items():
		if str(it["id"]) == str(def.get("armor", "")):
			a_item = it
			break
	var h_item: Dictionary = {}
	for it in GameArmor.armor_items():
		if str(it["id"]) == str(def.get("helmet", "")):
			h_item = it
			break
	var hp_scale := float(opts.get("hpScale", 1.0))
	var diff_mul := {"easy": 0.85, "normal": 1.0, "hard": 1.15, "nightmare": 1.35} \
		.get(str(opts.get("difficulty", "normal")), 1.0)
	var f := Fighter.new({
		"x": x, "team": 1, "scale": float(def.get("scale", 1.0)), "name": I18n.t(str(def["nameKey"])),
		"weaponItem": w_item, "armorItem": str((a_item as Dictionary).get("id", "")),
		"helmetItem": str((h_item as Dictionary).get("id", "")),
		"stats": {"maxHp": roundf(float(def.get("hp", 100.0)) * hp_scale * diff_mul),
			"damageMul": float(opts.get("dmgScale", 1.0)), "speedMul": 1.0, "energyGain": 1.0},
		"isPlayer": false, "color": str(def.get("color", "#ff5a4a")),
	})
	f.armor_tier = str((a_item as Dictionary).get("tier", "none"))
	if f.armor_tier == "":
		f.armor_tier = "none"
	f.helmet_tier = str((h_item as Dictionary).get("tier", "none"))
	if f.helmet_tier == "":
		f.helmet_tier = "none"
	f.enemy_def = def
	return f

# ---------------- match lifecycle ----------------
func start_match(cfg: Dictionary) -> void:
	var player: Fighter = cfg["player"]
	var enemy: Fighter = cfg["enemy"]
	var arena_id := str(cfg.get("arenaId", "act1"))
	var mode := str(cfg.get("mode", "campaign"))
	match_ref = Match.new({
		"mode": mode,
		"difficulty": str(cfg.get("difficulty", "normal")),
		"tutorial": bool(cfg.get("tutorial", false)),
		"endless": bool(cfg.get("endless", false)),
		"hooks": {
			"announce": func(txt: String, dur: float = 1.4): hud.announce(txt, dur),
			"tip": func(key: String, dur: float = 5.0): hud.tip(key, dur),
			"onCombo": func(n: int, f: Fighter): hud.flash_combo(n, f != null and not f.is_player),
			"onParry": func(): _bump_stat("parries"),
			"onKO": func(): _bump_stat("ko"),
			"onSpell": func(_spell_id = null): _bump_stat("spellsCast"),
			"onRage": func(): _bump_stat("rageUsed"),
			"onMatchEnd": func(res: Dictionary): _finish_match(res),
		},
	})
	match_ref.set_quality(str(Save.data.get("settings", {}).get("quality", "high")))
	var profiles: Array = [null, cfg.get("aiProfile", enemy.enemy_def)]
	match_ref.setup([player, enemy], arena_id, profiles)
	match_config = cfg
	match_config["onEnd"] = null
	_bump_stat("fights")
	Save.write_save()
	# versus screen
	var mode_key := {"duel": "menu.duel", "tournament": "menu.tournament", "survival": "menu.survival",
		"bossRush": "menu.bossRush", "training": "menu.training", "local2p": "menu.local2p",
		"daily": "menu.daily"}.get(mode, "")
	var round_label := I18n.t("vs.round", [1]) if mode == "campaign" else (I18n.t(mode_key) if mode_key != "" else mode)
	menus.vs_names = [player.name, enemy.name]
	menus.vs_subs = [I18n.t("vs.tier") + ": " + str(int(Save.data["player"]["level"])),
		I18n.t("map.boss") if bool(enemy.enemy_def != null and enemy.enemy_def.get("boss", false)) else ""]
	menus.vs_colors = [Color("ff7a2f"), Color.html(str(enemy.enemy_def.get("color", "#ff5a4a")) if enemy.enemy_def != null else "#ff5a4a")]
	menus.vs_round = round_label
	show_screen("versus")

func _bump_stat(key: String) -> void:
	var st: Dictionary = Save.data["stats"]
	st[key] = int(st.get(key, 0)) + 1
	_check_achievements()

# ---------------- results ----------------
func _compute_rank(res: Dictionary, won: bool) -> String:
	var st: Dictionary = res["stats"]
	var max_combo: float = (st["maxCombo"] as Array)[0]
	var taken: float = (st["damage"] as Array)[1]
	var parries := float(st.get("parries", 0))
	var score := 55.0 if won else 12.0
	var hp_ref := match_ref.fighters[0].max_hp if match_ref != null else 100.0
	score += 25.0 * maxf(0.0, 1.0 - minf(1.0, taken / (hp_ref * 2.0)))
	score += minf(15.0, max_combo * 1.5)
	score += minf(10.0, parries * 2.0)
	if won and taken <= 0.0:
		score += 15.0
	if score >= 95.0:
		return "S"
	elif score >= 78.0:
		return "A"
	elif score >= 60.0:
		return "B"
	return "C"

func _finish_match(res: Dictionary) -> void:
	hud.hide_hud()
	match_results = res
	var won := int(res["winner"]) == 0
	var mode := str(match_config.get("mode", "campaign"))
	if mode == "local2p":
		_grant_achievement("local2p")
		_show_results({"won": won, "gold": 0, "gems": 0, "xp": 0, "loot": [],
			"title": I18n.t("results.p1win" if won else "results.p2win"),
			"rank": _compute_rank(res, won)})
		return
	var st: Dictionary = Save.data["stats"]
	st["wins"] = int(st.get("wins", 0)) + (1 if won else 0)
	st["losses"] = int(st.get("losses", 0)) + (0 if won else 1)
	st["roundsWon"] = int(st.get("roundsWon", 0)) + int((res["wins"] as Array)[0])
	st["maxCombo"] = maxi(int(st.get("maxCombo", 0)), int((res["stats"]["maxCombo"] as Array)[0]))
	st["damageDealt"] = float(st.get("damageDealt", 0.0)) + float((res["stats"]["damage"] as Array)[0])
	if won:
		_grant_achievement("firstWin")

	var gold := 0
	var gems := 0
	var xp := 0
	var loot: Array = []
	var node: Dictionary = match_config.get("node", {})
	match mode:
		"campaign":
			if won and not node.is_empty():
				gold = int(node.get("gold", 40))
				xp = int(node.get("xp", 30))
				if str(node.get("type", "")) == "boss":
					gems += 1 + int(randf() * 2.0)
					st["bossesDefeated"] = int(st.get("bossesDefeated", 0)) + 1
					_grant_achievement("boss1")
					var drop := _random_loot("boss")
					if drop != null:
						loot.append(drop)
						_give_item(drop)
					if str(node.get("enemy", "")) == "boss_zuhak":
						_grant_achievement("bossAll")
						Save.data["campaign"]["endingSeen"] = true
						Save.data["campaign"]["nightmare"] = true
				elif randf() < 0.35:
					var drop2 := _random_loot("normal")
					if drop2 != null:
						loot.append(drop2)
						_give_item(drop2)
				_advance_campaign(node)
		"duel":
			var bet := int(match_config.get("bet", 0))
			if won:
				gold = bet * 2
				_grant_achievement("duelWin")
			xp = 40
		"tournament":
			var round := int(match_config.get("round", 0))
			gold = (120 + round * 80) if won else 30
			xp = 90 if won else 30
			if round >= 2 and won:
				_grant_achievement("tournament")
		"survival":
			var wave := int(match_config.get("wave", 1))
			gold = int(wave * 35.0 * (1.0 if won else 0.4))
			xp = wave * 22
			if wave >= 5:
				_grant_achievement("surv5")
		"bossRush":
			var index := int(match_config.get("index", 0))
			gold = (200 + index * 150) if won else 40
			xp = 150 if won else 40
			if index >= 5 and won:
				_grant_achievement("bossRush")
		"daily":
			gold = 150 if won else 40
			gems = 1 if won else 0
			xp = 60
		"training":
			xp = 10
			_grant_achievement("training")
		_:
			gold = 80 if won else 20
			xp = 40

	# achievement checks at match end
	var rs: Dictionary = res["stats"]
	if won and float((rs["damage"] as Array)[0]) == 0.0:
		_grant_achievement("perfectWin")
		st["perfect"] = int(st.get("perfect", 0)) + 1
	if won and float((rs["damage"] as Array)[0]) == 0.0 and match_config.get("enemyDef", null) != null \
			and bool((match_config["enemyDef"] as Dictionary).get("boss", false)):
		_grant_achievement("noHitBoss")
	if int((rs["maxCombo"] as Array)[0]) >= 10:
		_grant_achievement("combo10")
	if int(rs.get("blocks", 0)) >= 20:
		_grant_achievement("block20")
	if bool(rs.get("magicKill", false)):
		_grant_achievement("magicKill")
	if won and match_ref != null and match_ref.fighters[0].hp > 0.0 and match_ref.fighters[0].hp < 10.0:
		_grant_achievement("hp1")
	if match_ref != null and match_ref.tutorial:
		_grant_achievement("tutorial")
	if int(st.get("parries", 0)) >= 5:
		_grant_achievement("parry5")
	if int(st.get("spellsCast", 0)) >= 20:
		_grant_achievement("spells20")
	if int(st.get("rageUsed", 0)) >= 5:
		_grant_achievement("rage5")
	if float(st.get("goldEarned", 0.0)) + gold >= 1000.0:
		_grant_achievement("gold1k")

	var p: Dictionary = Save.data["player"]
	p["gold"] = int(p["gold"]) + gold
	p["gems"] = int(p["gems"]) + gems
	st["goldEarned"] = float(st.get("goldEarned", 0.0)) + gold
	_grant_xp(xp)
	_show_results({"won": won, "gold": gold, "gems": gems, "xp": xp, "loot": loot,
		"title": I18n.t("results.win" if won else "results.lose"),
		"rank": _compute_rank(res, won)})

func _random_loot(type: String) -> Dictionary:
	var pool: Array = []
	for it in WeaponRig.weapon_items() + GameArmor.armor_items():
		if int(it.get("price", 0)) > 0:
			pool.append(it)
	var weight: Array = ["rare", "epic", "legendary"] if type == "boss" else ["common", "rare"]
	var tier := str(weight[int(randf() * weight.size())])
	var picks: Array = []
	for it in pool:
		if str(it.get("tier", "")) == tier:
			picks.append(it)
	if picks.is_empty():
		return {}
	return picks[int(randf() * picks.size())]

func _give_item(item: Dictionary) -> void:
	var p: Dictionary = Save.data["player"]
	var owned: Array = p.get("owned", [])
	if not owned.has(str(item["id"])):
		owned.append(str(item["id"]))
		p["owned"] = owned

func _grant_xp(amount: int) -> void:
	if amount == 0:
		return
	var p: Dictionary = Save.data["player"]
	p["xp"] = int(p["xp"]) + amount
	while int(p["xp"]) >= _xp_need(int(p["level"])):
		p["xp"] = int(p["xp"]) - _xp_need(int(p["level"]))
		p["level"] = int(p["level"]) + 1
		p["statPoints"] = int(p.get("statPoints", 0)) + 1
		Synth.sfx("achievement")
		pending_action = func(): hud.announce(I18n.t("results.levelUp"), 2.0)
		pending_t = 0.4
	if int(p["level"]) >= 10:
		_grant_achievement("level10")

func _xp_need(level: int) -> int:
	return int(round(80.0 * pow(float(level), 1.35)))

func _grant_achievement(id: String) -> void:
	var ach: Dictionary = Save.data.get("achievements", {})
	if bool(ach.get(id, false)):
		return
	var def: Dictionary = {}
	for d in Menus.ACHIEVEMENT_DEFS:
		if str(d["id"]) == id:
			def = d
			break
	if def.is_empty():
		return
	ach[id] = true
	Save.data["achievements"] = ach
	Synth.sfx("achievement")
	pending_action = func(): hud.announce("🔥 " + I18n.t(str(def["nameKey"])), 2.2)
	pending_t = 0.6

func _check_achievements() -> void:
	var st: Dictionary = Save.data["stats"]
	if int(st.get("parries", 0)) >= 5:
		_grant_achievement("parry5")
	if int(st.get("spellsCast", 0)) >= 20:
		_grant_achievement("spells20")
	if int(st.get("rageUsed", 0)) >= 5:
		_grant_achievement("rage5")
	if int(st.get("ko", 0)) >= 50:
		_grant_achievement("ko50")
	var p: Dictionary = Save.data["player"]
	if (p.get("owned", []) as Array).size() >= 10:
		_grant_achievement("shop10")
	if int(p.get("gems", 0)) >= 10:
		_grant_achievement("gems10")

func _show_results(data: Dictionary) -> void:
	pending_results = data
	menus.res_data = data
	Save.write_save()
	show_screen("results")
	Synth.sfx("buy" if bool(data.get("won", false)) else "roundLose")

func results_continue() -> void:
	Save.save_now()
	var mode := str(match_config.get("mode", "campaign"))
	if mode == "":
		show_screen("menu")
		return
	match mode:
		"campaign":
			show_screen("map")
			match_ref = null
			return
		"survival":
			if bool(pending_results.get("won", false)):
				_start_survival_wave(int(match_config.get("wave", 1)) + 1, true)
				return
		"bossRush":
			var next := int(match_config.get("index", 0)) + 1
			if bool(pending_results.get("won", false)) and next < GameEnemies.bosses().size():
				_start_boss_rush(next)
				return
			show_screen("menu")
			match_ref = null
			return
		"tournament":
			var next_r := int(match_config.get("round", 0)) + 1
			if bool(pending_results.get("won", false)) and next_r <= 2:
				_start_tournament_round(next_r)
				return
			show_screen("menu")
			match_ref = null
			return
		_:
			pass
	show_screen("menu")
	match_ref = null

# ---------------- campaign ----------------
func start_campaign_node(node: Dictionary) -> void:
	if str(node.get("type", "")) == "scene":
		Save.data["campaign"]["completed"][str(node["id"])] = true
		Save.write_save()
		play_dialogue(str(node["scene"]), func():
			Save.data["campaign"]["completed"][str(node["id"])] = true
			Save.write_save()
			show_screen("map"))
		return
	var act: Dictionary = {}
	for a in GameStory.ACTS:
		if int(a["id"]) == int(node.get("actId", -1)):
			act = a
			break
	var first_of_act: bool = not act.is_empty() and \
		str((act["nodes"] as Array)[0].get("id", "")) == str(node.get("id", ""))
	var start_fight := func():
		var p: Dictionary = Save.data
		var nightmare := bool(p["campaign"].get("nightmare", false))
		var player := make_player()
		var enemy := make_enemy(str(node["enemy"]), 260.0, {
			"hpScale": float(node.get("scaleHp", 1.5 if nightmare else 1.0)),
			"difficulty": "nightmare" if nightmare else "normal",
			"dmgScale": 1.3 if nightmare else 1.0,
		})
		start_match({"player": player, "enemy": enemy,
			"arenaId": str(node.get("arena", act.get("arena", "act1"))),
			"mode": "campaign",
			"difficulty": "nightmare" if nightmare else "normal",
			"tutorial": bool(node.get("tutorial", false))})
		match_config["node"] = node
		match_config["actId"] = int(node.get("actId", 0))
	if first_of_act and str(act.get("scene", "")) != "" and \
			not bool(Save.data["campaign"].get("scene_" + str(act["scene"]), false)):
		Save.data["campaign"]["scene_" + str(act["scene"])] = true
		Save.write_save()
		play_dialogue(str(act["scene"]), start_fight)
	else:
		start_fight.call()

func advance_campaign(node: Dictionary) -> void:
	Save.data["campaign"]["completed"][str(node["id"])] = true
	var flat := GameStory.flat_nodes()
	var idx := GameStory.node_index(str(node["id"]))
	if idx >= 0 and idx + 1 < flat.size():
		var next: Dictionary = flat[idx + 1]
		Save.data["campaign"]["unlockedAct"] = maxi(int(Save.data["campaign"].get("unlockedAct", 0)), int(next["actId"]))
		Save.data["campaign"]["unlockedNode"] = idx + 1
	var act: Dictionary = {}
	for a in GameStory.ACTS:
		if int(a["id"]) == int(node.get("actId", -1)):
			act = a
			break
	if not act.is_empty():
		var all_done := true
		for n in act["nodes"]:
			if str(n.get("type", "")) == "scene":
				continue
			if not bool(Save.data["campaign"]["completed"].get(str(n["id"]), false)):
				all_done = false
				break
		if all_done:
			_grant_achievement("actClear")
			if int(node.get("actId", 0)) == GameStory.ACTS.size() - 1:
				Save.data["campaign"]["endingSeen"] = true
				Save.data["campaign"]["nightmare"] = true
				_grant_achievement("nightmare")
				play_dialogue("ending", func(): show_screen("map"))
	Save.write_save()

# ---------------- other modes ----------------
func _start_duel(bet: int) -> void:
	var pool := GameEnemies.regular_enemies()
	var def: Dictionary = pool[int(randf() * pool.size())]
	start_match({"player": make_player(), "enemy": make_enemy(str(def["id"]), 260.0, {"difficulty": "normal"}),
		"arenaId": "duel", "mode": "duel", "difficulty": "normal"})
	match_config["bet"] = bet

func _start_tournament_round(round: int) -> void:
	var pool := GameEnemies.regular_enemies()
	var fights := int(Save.data["stats"].get("fights", 0))
	var def: Dictionary = pool[(round * 3 + fights) % pool.size()]
	var hard := round >= 2
	start_match({"player": make_player(),
		"enemy": make_enemy(str(def["id"]), 260.0, {"hpScale": 1.0 + round * 0.2, "difficulty": "hard" if hard else "normal"}),
		"arenaId": "act4", "mode": "tournament", "difficulty": "hard" if hard else "normal"})
	match_config["round"] = round

func _start_survival_wave(wave: int, keep_going: bool) -> void:
	var pool := GameEnemies.regular_enemies()
	var def: Dictionary = pool[(wave * 5) % pool.size()]
	var player: Fighter = null
	if keep_going and match_ref != null and match_ref.fighters.size() > 0:
		player = match_ref.fighters[0]
		player.hp = minf(player.max_hp, player.hp + roundf(player.max_hp * 0.3))
		player.energy = minf(100.0, player.energy + 30.0)
		player.dead = false
		player.set_state("idle")
	else:
		player = make_player()
	var hard := wave > 6
	start_match({"player": player,
		"enemy": make_enemy(str(def["id"]), 260.0, {"hpScale": 0.8 + wave * 0.18,
			"difficulty": "hard" if hard else "normal", "dmgScale": 1.0 + wave * 0.05}),
		"arenaId": "survival", "mode": "survival", "difficulty": "hard" if hard else "normal", "endless": true})
	match_config["wave"] = wave
	hud.announce(I18n.t("mode.wave", [wave]), 1.6)

func _start_boss_rush(index: int) -> void:
	var bs := GameEnemies.bosses()
	var def: Dictionary = bs[index]
	var player: Fighter = null
	if index == 0 or match_ref == null or match_ref.fighters.is_empty():
		player = make_player()
	else:
		player = match_ref.fighters[0]
		player.hp = minf(player.max_hp, player.hp + roundf(player.max_hp * 0.45))
		player.dead = false
		player.set_state("idle")
	start_match({"player": player, "enemy": make_enemy(str(def["id"]), 260.0, {"difficulty": "hard"}),
		"arenaId": str(def.get("arena", "act6")), "mode": "bossRush", "difficulty": "hard"})
	match_config["index"] = index

func _start_daily() -> void:
	var pool: Array = GameEnemies.regular_enemies() + GameEnemies.bosses()
	var day := Time.get_date_string_from_system()
	var seed_v := 0
	for i in day.length():
		seed_v += day.unicode_at(i)
	var def: Dictionary = pool[seed_v % pool.size()]
	start_match({"player": make_player(), "enemy": make_enemy(str(def["id"]), 260.0, {"difficulty": "hard", "hpScale": 1.1}),
		"arenaId": "act6", "mode": "daily", "difficulty": "hard"})

func _start_training() -> void:
	start_match({"player": make_player(), "enemy": make_enemy("shadow_scout", 260.0, {"hpScale": 2.0}),
		"arenaId": "training", "mode": "training", "difficulty": "easy", "endless": true})
	if match_ref.brains.size() > 0 and match_ref.brains[0] != null:
		match_ref.brains[0].enabled = false

func _start_local_2p() -> void:
	var p1 := make_player(-260.0)
	var p2 := make_player(260.0)
	p2.is_player = true
	p2.team = 1
	p2.name = "P2"
	p2.color = Color("4fd8ff")
	p2.facing = -1
	var w2 := WeaponRig.weapon_items()[0]
	for it in WeaponRig.weapon_items():
		if str(it["id"]) == "w_katana_2":
			w2 = it
			break
	p2.weapon_item = w2
	p2.weapon_stats = WeaponRig.resolve_weapon(w2)
	start_match({"player": p1, "enemy": p2, "arenaId": "act5", "mode": "local2p",
		"difficulty": "normal", "aiProfile": null})
	match_ref.brains = []

func claim_daily() -> void:
	var today := Time.get_date_string_from_system()
	var daily: Dictionary = Save.data["daily"]
	if str(daily.get("last", "")) != today:
		var yesterday := Time.get_date_string_from_system(Time.get_unix_time_from_system() - 86400.0)
		daily["streak"] = int(daily["streak"]) + 1 if str(daily.get("last", "")) == yesterday else 1
		daily["last"] = today
		var gold := 50 * int(daily["streak"])
		var p: Dictionary = Save.data["player"]
		p["gold"] = int(p["gold"]) + gold
		var st: Dictionary = Save.data["stats"]
		st["goldEarned"] = float(st.get("goldEarned", 0.0)) + gold
		if int(daily["streak"]) >= 7:
			_grant_achievement("daily7")
		_grant_achievement("daily")
		Save.write_save()
		Synth.sfx("achievement")

# ---------------- menu routing ----------------
func handle_menu(action: String) -> void:
	match action:
		"campaign":
			push_back("menu")
			show_screen("map")
		"duel":
			push_back("menu")
			show_screen("bet")
		"tournament":
			push_back("menu")
			mode_played["tournament"] = true
			_start_tournament_round(0)
		"survival":
			push_back("menu")
			mode_played["survival"] = true
			_start_survival_wave(1, false)
		"bossRush":
			push_back("menu")
			mode_played["bossRush"] = true
			_start_boss_rush(0)
		"training":
			push_back("menu")
			mode_played["training"] = true
			_start_training()
		"local2p":
			push_back("menu")
			mode_played["local2p"] = true
			_start_local_2p()
		"daily":
			push_back("menu")
			mode_played["daily"] = true
			claim_daily()
			_start_daily()
		"shop", "equipment", "forge", "achievements", "stats", "settings", "credits":
			push_back("menu")
			show_screen(action)
		"lab":
			show_screen("lab")
		_:
			pass
	if mode_played.size() >= 6:
		_grant_achievement("allModes")

# ---------------- pause ----------------
var pause_return := "fight"

func handle_pause(a: String) -> void:
	if a == "toggle" or a == "resume":
		if screen == "pause":
			show_screen(pause_return)
			if match_ref != null:
				match_ref.paused = false
			return
		if match_ref != null and match_ref.state != "matchEnd":
			match_ref.paused = true
			pause_return = "fight"
			show_screen("pause")
		return
	if a == "restart":
		show_screen(pause_return)
		if match_ref != null:
			match_ref.paused = false
			var p: Fighter = match_ref.fighters[0]
			var e: Fighter = match_ref.fighters[1]
			p.reset(-260.0)
			e.reset(260.0)
			match_ref.wins = [0, 0]
			match_ref.round = 1
			match_ref.state = "intro"
			match_ref.state_t = 0.0
			match_ref.timer = 60.0
			hud.announce(I18n.t("fight.roundN", ["1"]), 1.1)
		return
	if a == "dummy" and match_ref != null and match_ref.mode == "training":
		var order := ["ai", "stand", "block", "crouch", "attack"]
		var idx := order.find(str(match_ref.dummy_mode))
		match_ref.dummy_mode = order[(idx + 1) % order.size()]
		Synth.sfx("move")
		return
	if a == "settings":
		push_back("pause")
		show_screen("settings")
		return
	if a == "quit":
		match_ref = null
		match_config = {}
		hud.hide_hud()
		Synth.stop_music()
		show_screen("menu")

func _on_hud_pause() -> void:
	handle_pause("toggle")

# ---------------- touch ----------------
func _on_touch(ev: String) -> void:
	var parts := ev.split(":")
	var action := parts[0]
	var down := parts[1] == "down"
	touch_held[action] = down
	if down:
		touch_press[action] = true

# ---------------- input → intents ----------------
func _base_intent() -> Dictionary:
	return {"moveX": 0.0, "jump": false, "crouch": false, "block": false,
		"attack": "", "magic": "", "ranged": false, "dash": 0}

func _read_intent(dt: float) -> Dictionary:
	var i := _base_intent()
	i["moveX"] = (1.0 if inp.is_down("right") else 0.0) + (-1.0 if inp.is_down("left") else 0.0)
	# touch movement overlay
	if bool(touch_held.get("left", false)):
		i["moveX"] -= 1.0
	if bool(touch_held.get("right", false)):
		i["moveX"] += 1.0
	i["crouch"] = inp.is_down("down") or bool(touch_held.get("crouch", false))
	i["block"] = inp.is_down("block") or bool(touch_held.get("block", false))
	if inp.was_pressed("up") or bool(touch_press.get("jump", false)):
		i["jump"] = true
	var crouch: bool = i["crouch"]
	if inp.was_pressed("punch") or bool(touch_press.get("punch", false)):
		i["attack"] = "launcher" if crouch else "punch"
	if inp.was_pressed("kick") or bool(touch_press.get("kick", false)):
		i["attack"] = "sweep" if crouch else "kick"
	if inp.was_pressed("punch") and inp.is_down("kick"):
		i["attack"] = "heavy"
	if inp.was_pressed("magic") or bool(touch_press.get("magic", false)):
		i["magic"] = _current_spell()
	if inp.was_pressed("ranged") or bool(touch_press.get("ranged", false)):
		i["ranged"] = true
	if inp.was_double_tapped("left"):
		i["dash"] = -1
	if inp.was_double_tapped("right"):
		i["dash"] = 1
	# block = hold away for a beat (auto) OR explicit button
	if not bool(i["block"]) and match_ref != null and match_ref.fighters.size() > 0:
		var me: Fighter = match_ref.fighters[0]
		var foe: Fighter = match_ref.fighters[1]
		var move_x: float = i["moveX"]
		var holding_away: bool = foe != null and move_x != 0.0 and signf(foe.x - me.x) == -move_x
		away_hold = away_hold + dt if holding_away else 0.0
		if away_hold > 0.16:
			i["block"] = true
			i["moveX"] = 0.0
	else:
		away_hold = 0.0
	return i

func _read_intent_p2() -> Dictionary:
	var i := _base_intent()
	i["moveX"] = (1.0 if bool(p2_keys["right"]) else 0.0) + (-1.0 if bool(p2_keys["left"]) else 0.0)
	i["crouch"] = bool(p2_keys["down"])
	i["block"] = bool(p2_keys["block"])
	if bool(p2_keys["up"]):
		i["jump"] = true
		p2_keys["up"] = false
	if bool(p2_keys["punch"]):
		i["attack"] = "punch"
		p2_keys["punch"] = false
	if bool(p2_keys["kick"]):
		i["attack"] = "sweep" if bool(p2_keys["down"]) else "kick"
		p2_keys["kick"] = false
	if bool(p2_keys["magic"]):
		i["magic"] = _current_spell()
		p2_keys["magic"] = false
	if bool(p2_keys["ranged"]):
		i["ranged"] = true
		p2_keys["ranged"] = false
	return i

func _current_spell() -> String:
	var eq: Dictionary = Save.data["player"].get("equipment", {})
	return str(eq.get("magic", "sp_shockwave"))

# ---------------- fixed-step update ----------------
func _physics_process(delta: float) -> void:
	acc = minf(acc + delta, FIXED * 8.0)
	while acc >= FIXED:
		_tick(FIXED)
		acc -= FIXED

func _tick(dt: float) -> void:
	menu_time += dt
	boot_t += dt
	if screen == "splash" and boot_t > 2.5:
		_boot_from_input()
	# Esc / P pauses the fight (edge-triggered through input state)
	if screen == "fight" and inp.was_pressed("pause"):
		handle_pause("toggle")
	# deferred actions (results announcements, campaign transitions)
	if pending_t > 0.0:
		pending_t -= dt
		if pending_t <= 0.0 and pending_action.is_valid():
			var act := pending_action
			pending_action = Callable()
			act.call()
	# versus auto-advance to fight
	if screen == "versus":
		versus_t -= dt
		if versus_t <= 0.0 and match_ref != null:
			show_screen("fight")
			hud.set_names(match_ref.fighters[0].name, match_ref.fighters[1].name)
			var arena_id := str(match_config.get("arenaId", "act1"))
			Synth.play_music("prologue" if arena_id == "prologue" else arena_id)
			if match_ref.tutorial:
				hud.tip(I18n.t("tutorial.move"), 6.0)
	# fight update
	if screen == "fight" and match_ref != null and not match_ref.paused:
		var in_2p: bool = match_ref.mode == "local2p"
		inp.set_arrows_disabled(in_2p)
		var intents: Array = [_read_intent(dt), _read_intent_p2() if in_2p else null]
		match_ref.update(dt, intents)
		var a: Fighter = match_ref.fighters[0]
		var b: Fighter = match_ref.fighters[1]
		hud.update(dt, a, b, match_ref.timer, match_ref.wins)
		# camera follows midpoint (JS midY keeps its a.x quirk → ported as a.y here)
		var mid_x := (a.x + b.x) * 0.5
		var mid_y := (a.y + b.y) * 0.5 - 70.0
		var dist := absf(a.x - b.x)
		match_ref.camera.follow(mid_x, mid_y, dist, dt)
	# dialogue typewriter
	if screen == "dialogue":
		dlg.update(dt)
	forge_ui.tick(dt)
	if screen == "lab":
		lab_ui.update(dt)
	# clear one-frame touch presses after logic consumed them
	touch_press.clear()
	inp.end_frame()

# ---------------- pointer / keys ----------------
func _input(event: InputEvent) -> void:
	if event is InputEventMouseButton:
		var mb := event as InputEventMouseButton
		if mb.button_index in [MOUSE_BUTTON_LEFT, MOUSE_BUTTON_RIGHT] and mb.pressed:
			_boot_from_input()
			ui_click = get_viewport().get_canvas_transform().affine_inverse() * mb.position
	elif event is InputEventMouseMotion:
		var mm := event as InputEventMotion
		ui.pointer = get_viewport().get_canvas_transform().affine_inverse() * mm.position
	elif event is InputEventKey and event.pressed:
		_boot_from_input()
		var k := event as InputEventKey
		# equipment name editing
		if screen == "equipment" and shop_ui.name_edit:
			if k.keycode == KEY_BACKSPACE:
				shop_ui.type_char("backspace")
				get_viewport().set_input_as_handled()
				return
			var uni := k.unicode
			if uni >= 33 and uni < 0x110000:
				shop_ui.type_char(char(uni))
				get_viewport().set_input_as_handled()
				return
		if k.keycode == KEY_ESCAPE:
			if screen == "pause":
				handle_pause("toggle")
				get_viewport().set_input_as_handled()
				return
		# P2 cluster (local versus): numpad + arrows when in 2p
		if match_ref != null and match_ref.mode == "local2p":
			match k.keycode:
				KEY_KP_1:
					p2_keys["punch"] = true
				KEY_KP_2:
					p2_keys["kick"] = true
				KEY_KP_3:
					p2_keys["magic"] = true
				KEY_KP_0:
					p2_keys["block"] = true
				KEY_KP_ENTER:
					p2_keys["ranged"] = true
				KEY_LEFT:
					p2_keys["left"] = true
				KEY_RIGHT:
					p2_keys["right"] = true
				KEY_UP:
					p2_keys["up"] = true
				KEY_DOWN:
					p2_keys["down"] = true
				_:
					pass
		inp.handle_key(k, true)
	elif event is InputEventKey and not event.pressed:
		var k2 := event as InputEventKey
		if match_ref != null and match_ref.mode == "local2p":
			match k2.keycode:
				KEY_KP_1:
					p2_keys["punch"] = false
				KEY_KP_2:
					p2_keys["kick"] = false
				KEY_KP_3:
					p2_keys["magic"] = false
				KEY_KP_0:
					p2_keys["block"] = false
				KEY_KP_ENTER:
					p2_keys["ranged"] = false
				KEY_LEFT:
					p2_keys["left"] = false
				KEY_RIGHT:
					p2_keys["right"] = false
				KEY_UP:
					p2_keys["up"] = false
				KEY_DOWN:
					p2_keys["down"] = false
				_:
					pass
		inp.handle_key(k2, false)

func _boot_from_input() -> void:
	if booted:
		return
	booted = true
	Synth.sfx("ui")
	show_screen("menu")

# ---------------- render ----------------
func _draw() -> void:
	var view := get_viewport_rect().size
	var vw := view.x
	var vh := view.y
	var dt := FIXED
	# click routing happens during draw (immediate-mode)
	var click := ui_click
	ui_click = Vector2(-999, -999)
	ui.begin(self, vw, vh, click, dt)
	ui.font.size = 20

	if match_ref != null and ["fight", "pause", "versus", "results"].has(screen):
		match_ref.render(self, vw, vh, dt, 0.0)
		if screen == "fight":
			hud.draw(ui, match_ref.fighters[0], match_ref.fighters[1], match_ref.timer, match_ref.wins)
		elif screen == "pause":
			hud.draw(ui, match_ref.fighters[0], match_ref.fighters[1], match_ref.timer, match_ref.wins)
			var act := menus.draw_pause(ui, match_ref)
			if act != "":
				Synth.sfx("uiBack")
				handle_pause(act)
		elif screen == "versus":
			menus.draw_versus(ui)
		elif screen == "results":
			var act2 := menus.draw_results(ui)
			if act2 == "continue":
				Synth.sfx("ui")
				results_continue()
	elif screen == "lab":
		lab_ui.draw(ui)
	else:
		_draw_menu_backdrop(vw, vh, dt)
		_draw_screen(ui, vw, vh)

	# fps readout
	if fps_show:
		ui.font.size = 13
		ui.label("%d fps" % int(Engine.get_frames_per_second()),
			Vector2(10, vh - 12), 13.0, Color(0.48, 0.94, 0.75))
	ui.end()

func _draw_menu_backdrop(vw: float, vh: float, dt: float) -> void:
	menu_bg.draw(self, menu_time * 10.0, -40.0, vw, vh, dt)
	menu_bg.draw_vignette(self, vw, vh)
	# drifting embers over the scene
	for i in 34:
		var t0 := fposmod(menu_time * (26.0 + float(i * 9 % 30)) + i * 131.0, vh + 80.0)
		var x := fposmod(i * 167.0 + sin(menu_time * 0.7 + i) * 40.0, vw + 60.0) - 30.0
		var y := vh + 40.0 - t0
		var sz := 1.4 + float(i % 3)
		var a := 0.2 + 0.5 * absf(sin(menu_time * 1.6 + i))
		draw_rect(Rect2(x, y, sz, sz), Color(1.0, 0.59, 0.27, a), true)

func _draw_screen(ctx: UICtx, vw: float, vh: float) -> void:
	match screen:
		"splash":
			menus.draw_splash(ctx, I18n.t("splash.tap"))
		"menu":
			var mact := menus.draw_menu(ctx, Save.data)
			if mact != "":
				Synth.sfx("ui")
				handle_menu(mact)
		"settings":
			var act := menus.draw_settings(ctx, Save.data.get("settings", {}))
			if not act.is_empty():
				_apply_settings_action(act)
		"bet":
			var res := menus.draw_bet(ctx, int(Save.data["player"]["gold"]))
			if not res.is_empty():
				var bet := int(res["bet"])
				if bet == 0:
					Synth.sfx("uiBack")
					go_back()
				elif int(Save.data["player"]["gold"]) < bet:
					Synth.sfx("uiBack")
				else:
					Save.data["player"]["gold"] = int(Save.data["player"]["gold"]) - bet
					Save.write_save()
					Synth.sfx("ui")
					_start_duel(bet)
		"achievements":
			if menus.draw_achievements(ctx, Save.data) == "back":
				Synth.sfx("uiBack")
				go_back()
		"stats":
			if menus.draw_stats(ctx, Save.data) == "back":
				Synth.sfx("uiBack")
				go_back()
		"credits":
			if menus.draw_credits(ctx) == "back":
				Synth.sfx("uiBack")
				go_back()
		"map":
			var mact := cmap.draw(ctx)
			_handle_map_action(str(mact.get("type", "")))
		"dialogue":
			var dact := dlg.draw(ctx)
			if dact == "skip":
				dlg.finish_or_skip()
			elif dact == "advance":
				dlg.advance()
		"shop":
			if shop_ui.draw_shop(ctx) == "back":
				Synth.sfx("uiBack")
				go_back()
		"equipment":
			if shop_ui.draw_equipment(ctx) == "back":
				Synth.sfx("uiBack")
				go_back()
		"forge":
			if forge_ui.draw(ctx) == "back":
				Synth.sfx("uiBack")
				go_back()
		_:
			pass

func _handle_map_action(act: String) -> void:
	match act:
		"prev":
			Synth.sfx("ui")
			cmap.prev_act()
		"next":
			Synth.sfx("ui")
			cmap.next_act()
		"back":
			Synth.sfx("uiBack")
			go_back()
		"close":
			Synth.sfx("uiBack")
			cmap.info_open = false
		"fight":
			Synth.sfx("ui")
			cmap.info_open = false
			var node: Dictionary = cmap.picked
			cmap.picked = {}
			start_campaign_node(node)
		_:
			pass

# dialogue completion → back to map (wired by start_campaign_node scenes)
func play_dialogue(scene_key: String, callback: Callable) -> void:
	dlg.play(scene_key, callback)
	show_screen("dialogue")

func _apply_settings_action(act: Dictionary) -> void:
	match str(act.get("kind", "")):
		"back":
			Synth.sfx("uiBack")
			go_back()
		"lang":
			I18n.set_lang(str(act["lang"]))
		"change":
			var key := str(act["key"])
			var sv: Dictionary = Save.data.get("settings", {})
			if key.begins_with("buttons."):
				var bd: Dictionary = sv.get("buttons", {})
				bd[key.get_slice(".", 1)] = act["value"]
				sv["buttons"] = bd
			else:
				sv[key] = act["value"]
			Save.data["settings"] = sv
			if key == "music" or key == "sfx":
				Synth.set_volumes(float(sv.get("sfx", 0.8)), float(sv.get("music", 0.7)))
			if key == "quality" and match_ref != null:
				match_ref.set_quality(str(act["value"]))
			if key == "showFps":
				fps_show = bool(act["value"])
			Save.write_save()
		"lab":
			Synth.sfx("ui")
			show_screen("lab")
		"reset":
			Save.reset_save()
		_:
			pass

func _notification(what: int) -> void:
	if what == NOTIFICATION_APPLICATION_PAUSED and screen == "fight":
		handle_pause("toggle")

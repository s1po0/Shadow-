# Enemy roster: 12+ regular profiles + 6 bosses (Zuhak has 3 phases).
# Each profile = personality + gear + silhouette hints.
# Port of js/data/enemies.js.
class_name GameEnemies
extends RefCounted

const ENEMIES := {
	# ---- regulars ----
	"ash_raider": {
		"id": "ash_raider", "nameKey": "enemy.names.ash", "weapon": "w_sword_1", "tier": "common",
		"helmet": "", "armor": "a_leather_1", "profile": "rusher", "scale": 1.0, "hp": 90.0,
		"color": "#ff6a4a", "gold": 40, "xp": 30, "scarf": false,
	},
	"village_thug": {
		"id": "village_thug", "nameKey": "enemy.names.ash", "weapon": "w_fists_1", "tier": "common",
		"helmet": "h_wrap_1", "armor": "a_cloth_1", "profile": "brawler", "scale": 1.02, "hp": 95.0,
		"color": "#ff9a4a", "gold": 35, "xp": 28, "scarf": false,
	},
	"chain_guard": {
		"id": "chain_guard", "nameKey": "enemy.names.guard", "weapon": "w_nunchaku_1", "tier": "common",
		"helmet": "h_cap_1", "armor": "a_leather_1", "profile": "trickster", "scale": 1.0, "hp": 88.0,
		"color": "#ffb347", "gold": 48, "xp": 35, "scarf": true,
	},
	"spear_guard": {
		"id": "spear_guard", "nameKey": "enemy.names.guard", "weapon": "w_spear_1", "tier": "rare",
		"helmet": "h_helm_1", "armor": "a_chain_1", "profile": "zoner", "scale": 1.04, "hp": 105.0,
		"color": "#4fd8ff", "gold": 60, "xp": 44, "scarf": false,
	},
	"snow_stalker": {
		"id": "snow_stalker", "nameKey": "enemy.names.snow", "weapon": "w_katana_2", "tier": "rare",
		"helmet": "h_cap_1", "armor": "a_leather_1", "profile": "speedster", "scale": 0.96, "hp": 92.0,
		"color": "#9adcff", "gold": 65, "xp": 48, "scarf": true,
	},
	"ice_brute": {
		"id": "ice_brute", "nameKey": "enemy.names.snow", "weapon": "w_axe_1", "tier": "rare",
		"helmet": "h_helm_1", "armor": "a_chain_1", "profile": "brute", "scale": 1.16, "hp": 150.0,
		"color": "#7ab8ff", "gold": 75, "xp": 55, "scarf": false,
	},
	"cave_dweller": {
		"id": "cave_dweller", "nameKey": "enemy.names.cave", "weapon": "w_daggers_1", "tier": "common",
		"helmet": "", "armor": "a_cloth_1", "profile": "counter", "scale": 0.98, "hp": 86.0,
		"color": "#c46bff", "gold": 52, "xp": 40, "scarf": false,
	},
	"echo_archer": {
		"id": "echo_archer", "nameKey": "enemy.names.baran", "weapon": "w_spear_2", "tier": "rare",
		"helmet": "h_cap_1", "armor": "a_leather_1", "profile": "zoner", "scale": 1.0, "hp": 96.0,
		"color": "#6bffce", "gold": 70, "xp": 52, "scarf": true,
	},
	"forge_brute": {
		"id": "forge_brute", "nameKey": "enemy.names.forge", "weapon": "w_axe_2", "tier": "epic",
		"helmet": "h_crown_1", "armor": "a_plate_1", "profile": "brute", "scale": 1.2, "hp": 175.0,
		"color": "#ff7a2f", "gold": 95, "xp": 70, "scarf": false,
	},
	"citadel_elite": {
		"id": "citadel_elite", "nameKey": "enemy.names.guard", "weapon": "w_sword_3", "tier": "epic",
		"helmet": "h_crown_1", "armor": "a_plate_1", "profile": "turtle", "scale": 1.06, "hp": 160.0,
		"color": "#ffd27a", "gold": 110, "xp": 82, "scarf": false,
	},
	"mirror_shade": {
		"id": "mirror_shade", "nameKey": "enemy.names.mirror", "weapon": "w_twin_2", "tier": "epic",
		"helmet": "h_crown_1", "armor": "a_chain_1", "profile": "trickster", "scale": 1.0, "hp": 130.0,
		"color": "#ffe08a", "gold": 105, "xp": 80, "scarf": true,
	},
	"serpent_acolyte": {
		"id": "serpent_acolyte", "nameKey": "enemy.names.serpt", "weapon": "w_katana_3", "tier": "epic",
		"helmet": "h_horns_1", "armor": "a_plate_1", "profile": "aggressive", "scale": 1.05, "hp": 155.0,
		"color": "#9aff6a", "gold": 120, "xp": 90, "scarf": true,
	},
	"nightmare_shadow": {
		"id": "nightmare_shadow", "nameKey": "enemy.names.scout", "weapon": "w_sword_4", "tier": "legendary",
		"helmet": "h_horns_1", "armor": "a_dragonscale_1", "profile": "assassin", "scale": 1.0, "hp": 200.0,
		"color": "#ff4a6a", "gold": 160, "xp": 130, "scarf": true,
	},
	"shadow_scout": {
		"id": "shadow_scout", "nameKey": "enemy.names.scout", "weapon": "w_fists_2", "tier": "common",
		"helmet": "", "armor": "a_cloth_1", "profile": "tutorial", "scale": 1.0, "hp": 70.0,
		"color": "#8a8aff", "gold": 20, "xp": 25, "scarf": false,
	},
	# ---- bosses ----
	"boss_dara": {
		"id": "boss_dara", "nameKey": "enemy.names.dara", "weapon": "w_nunchaku_3", "tier": "epic",
		"helmet": "h_helm_1", "armor": "a_chain_1", "profile": "boss_brawler", "scale": 1.1, "hp": 320.0,
		"color": "#ff5a4a", "gold": 300, "xp": 220, "boss": true, "scarf": true,
		"phases": 2, "arena": "act1",
	},
	"boss_zhila": {
		"id": "boss_zhila", "nameKey": "enemy.names.zhila", "weapon": "w_daggers_3", "tier": "epic",
		"helmet": "h_cap_1", "armor": "a_leather_1", "profile": "boss_speed", "scale": 0.98, "hp": 340.0,
		"color": "#7ad8ff", "gold": 340, "xp": 250, "boss": true, "scarf": true,
		"phases": 2, "arena": "act2",
	},
	"boss_baran": {
		"id": "boss_baran", "nameKey": "enemy.names.baran", "weapon": "w_spear_4", "tier": "legendary",
		"helmet": "h_helm_1", "armor": "a_chain_1", "profile": "boss_zoner", "scale": 1.05, "hp": 360.0,
		"color": "#5affc0", "gold": 380, "xp": 280, "boss": true, "scarf": true,
		"phases": 2, "arena": "act3",
	},
	"boss_hawre": {
		"id": "boss_hawre", "nameKey": "enemy.names.hawre", "weapon": "w_axe_4", "tier": "legendary",
		"helmet": "h_crown_1", "armor": "a_plate_1", "profile": "boss_brute", "scale": 1.4, "hp": 520.0,
		"color": "#ff9a3d", "gold": 450, "xp": 340, "boss": true, "scarf": false,
		"phases": 2, "arena": "act4",
	},
	"boss_shirin": {
		"id": "boss_shirin", "nameKey": "enemy.names.shirin", "weapon": "w_twin_3", "tier": "legendary",
		"helmet": "h_horns_1", "armor": "a_dragonscale_1", "profile": "boss_mage", "scale": 1.0, "hp": 400.0,
		"color": "#ffd76a", "gold": 520, "xp": 400, "boss": true, "scarf": true,
		"phases": 3, "arena": "act5",
	},
	"boss_zuhak": {
		"id": "boss_zuhak", "nameKey": "enemy.names.zuhak", "weapon": "w_sword_4", "tier": "legendary",
		"helmet": "h_horns_1", "armor": "a_dragonscale_1", "profile": "boss_final", "scale": 1.25, "hp": 650.0,
		"color": "#b6ff4a", "gold": 900, "xp": 700, "boss": true, "scarf": true,
		"phases": 3, "arena": "act6",
	},
}

static func enemy_list() -> Array:
	return ENEMIES.values()

static func regular_enemies() -> Array:
	var out: Array = []
	for e in ENEMIES.values():
		if not bool(e.get("boss", false)):
			out.append(e)
	return out

static func bosses() -> Array:
	var out: Array = []
	for e in ENEMIES.values():
		if bool(e.get("boss", false)):
			out.append(e)
	return out

# AI personality profiles: 12+ regular types + boss archetypes.
# All tune the SAME brain parameters — no cheat moves.
# Port of js/ai/profiles.js.
class_name AIProfiles
extends RefCounted

const PROFILES := {
	"tutorial": {"react": 0.55, "aggro": 0.35, "block": 0.25, "combo": 1, "punish": 0.2, "spacing": 260, "spam": 0.15, "magic": 0.05, "ranged": 0.1, "dash": 0.15},
	"rusher": {"react": 0.30, "aggro": 0.92, "block": 0.18, "combo": 3, "punish": 0.55, "spacing": 130, "spam": 0.55, "magic": 0.05, "ranged": 0.05, "dash": 0.5},
	"turtle": {"react": 0.38, "aggro": 0.25, "block": 0.85, "combo": 2, "punish": 0.8, "spacing": 200, "spam": 0.1, "magic": 0.1, "ranged": 0.15, "dash": 0.2},
	"zoner": {"react": 0.42, "aggro": 0.28, "block": 0.45, "combo": 1, "punish": 0.35, "spacing": 430, "spam": 0.3, "magic": 0.35, "ranged": 0.75, "dash": 0.3},
	"counter": {"react": 0.24, "aggro": 0.4, "block": 0.7, "combo": 2, "punish": 0.9, "spacing": 220, "spam": 0.15, "magic": 0.15, "ranged": 0.2, "dash": 0.35},
	"trickster": {"react": 0.33, "aggro": 0.6, "block": 0.4, "combo": 4, "punish": 0.5, "spacing": 190, "spam": 0.4, "magic": 0.3, "ranged": 0.3, "dash": 0.65},
	"brute": {"react": 0.5, "aggro": 0.8, "block": 0.35, "combo": 2, "punish": 0.4, "spacing": 150, "spam": 0.35, "magic": 0.05, "ranged": 0.05, "dash": 0.15},
	"speedster": {"react": 0.2, "aggro": 0.85, "block": 0.3, "combo": 4, "punish": 0.6, "spacing": 140, "spam": 0.6, "magic": 0.1, "ranged": 0.15, "dash": 0.8},
	"brawler": {"react": 0.35, "aggro": 0.88, "block": 0.3, "combo": 3, "punish": 0.5, "spacing": 120, "spam": 0.5, "magic": 0.05, "ranged": 0.05, "dash": 0.45},
	"assassin": {"react": 0.18, "aggro": 0.9, "block": 0.5, "combo": 5, "punish": 0.85, "spacing": 160, "spam": 0.55, "magic": 0.25, "ranged": 0.2, "dash": 0.85},
	"aggressive": {"react": 0.26, "aggro": 0.95, "block": 0.28, "combo": 3, "punish": 0.6, "spacing": 130, "spam": 0.6, "magic": 0.2, "ranged": 0.1, "dash": 0.6},
	# bosses
	"boss_brawler": {"react": 0.26, "aggro": 0.9, "block": 0.5, "combo": 4, "punish": 0.7, "spacing": 150, "spam": 0.5, "magic": 0.25, "ranged": 0.1, "dash": 0.6, "boss": true},
	"boss_speed": {"react": 0.17, "aggro": 0.9, "block": 0.55, "combo": 5, "punish": 0.85, "spacing": 150, "spam": 0.6, "magic": 0.3, "ranged": 0.2, "dash": 0.9, "boss": true},
	"boss_zoner": {"react": 0.3, "aggro": 0.4, "block": 0.6, "combo": 2, "punish": 0.7, "spacing": 460, "spam": 0.4, "magic": 0.5, "ranged": 0.9, "dash": 0.5, "boss": true},
	"boss_brute": {"react": 0.45, "aggro": 0.85, "block": 0.55, "combo": 2, "punish": 0.55, "spacing": 170, "spam": 0.35, "magic": 0.15, "ranged": 0.05, "dash": 0.2, "boss": true},
	"boss_mage": {"react": 0.28, "aggro": 0.5, "block": 0.55, "combo": 3, "punish": 0.65, "spacing": 340, "spam": 0.45, "magic": 0.85, "ranged": 0.35, "dash": 0.6, "boss": true},
	"boss_final": {"react": 0.2, "aggro": 0.8, "block": 0.6, "combo": 5, "punish": 0.8, "spacing": 200, "spam": 0.5, "magic": 0.7, "ranged": 0.25, "dash": 0.75, "boss": true},
}

# difficulty scales reaction & aggression
const DIFFICULTY := {
	"easy": {"reactMul": 1.6, "blockMul": 0.6, "comboMul": 0.7, "aggroMul": 0.75, "dmgMul": 0.8, "hpMul": 0.85},
	"normal": {"reactMul": 1.0, "blockMul": 1.0, "comboMul": 1.0, "aggroMul": 1.0, "dmgMul": 1.0, "hpMul": 1.0},
	"hard": {"reactMul": 0.7, "blockMul": 1.3, "comboMul": 1.2, "aggroMul": 1.15, "dmgMul": 1.15, "hpMul": 1.15},
	"nightmare": {"reactMul": 0.5, "blockMul": 1.6, "comboMul": 1.4, "aggroMul": 1.3, "dmgMul": 1.3, "hpMul": 1.35},
}

static func get_profile(profile_name: String) -> Dictionary:
	return PROFILES.get(profile_name, PROFILES["rusher"])

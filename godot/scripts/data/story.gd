# Original story: mountain kingdom of Zagros, Kawa the blacksmith vs Zuhak.
# Scene = list of dialogue lines with speaker keys; text stored EN + ku.
# Also campaign structure: acts -> nodes (duels + miniboss + boss + gate).
# Port of js/data/story.js.
class_name GameStory
extends RefCounted

const STORY_SCENES := {
	"intro": [
		{"who": "ronak", "en": "The sun is chained atop Zagros. Zuhak swallowed its fire, and dusk has ruled for a hundred years.",
			"ku": "خۆر لەسەر زاگرۆس بە زنجیراوە. زوحەک ئاگری بواری و ئاسمانی ڕووناکی خواردەوە، و ئاوابوونیەکان سەد ساڵان پاڵەوانی کردوون."},
		{"who": "ronak", "en": "His shadow-serpents feed on the souls of the people. We must not forget the old promise.",
			"ku": "مارەکانی تاریکی لە جانی خەڵکی خواردەوە. نابێت لە پەیمانی کۆن بڵێم بکەین."},
		{"who": "kawa", "en": "My forge is ash. My family is gone. Give me the Ember Blade, elder — I will carve a new dawn.",
			"ku": "کورەخانەکەم بە خاکستر بوو. خێزانەکەم ڕۆشت. لەشی ئاگر بدەم بۆم، پیر — ڕۆژێکی نوێ دروست دەکەم."},
		{"who": "ronak", "en": "It holds the last spark of the sacred fire. Strike well, smith. The mountain is listening.",
			"ku": "دوگمەی کۆتایی ئاگری پارێزراو لەناودایە. باش لێبدە، تەختەکە. چیاکە گوێ دەگرێتەوە."},
	],
	"afterPrologue": [
		{"who": "kawa", "en": "The scout is down. Ashen Village — if any of my people still breathe, they are in chains there.",
			"ku": "پیشکەویەکە کەوت. شاری خاکستر — ئەگەر هێشتا کەسانێکم سەمایان بکەن، لەوێن لە زنجیردا."},
		{"who": "ronak", "en": "Then walk through the red dusk. Dara guards the village gate with his chain.",
			"ku": "پاش لە ئاوابوونی سووردا بڕۆ. دارا دەروازەکەی بە زنجیری پاراستیوە."},
	],
	"act1": [
		{"who": "dara", "en": "Another dog of the forge? Zuhak pays well for rebel bones.",
			"ku": "سەگێکی تری کورەخانە؟ زوحەک زۆر باش دەداتەوە بۆ لەقەکانی شەڕ."},
		{"who": "kawa", "en": "He pays with ash. Just like your village will.",
			"ku": "بە خاکستر دەداتەوە. وەک شارەکەی تۆش."},
		{"who": "dara", "en": "Come then, spark. Let your light end here.",
			"ku": "با وەرە، دوگمە. با ڕووناکیت لێرەوە کۆتایی پێبهێت."},
	],
	"act2": [
		{"who": "zhila", "en": "The pass is mine. Snow buries the loud, smith — only silence climbs.",
			"ku": "بەلاقەکە مالی منە. بەفر لە دەنگە گرنگەکان دادەگوێنێت، تەختەکە — تەنها بێدەنگی بەر دەبەت."},
		{"who": "kawa", "en": "My hammer is quiet too — before it lands.",
			"ku": "چەکوشەکەشم بێدەنگە — پێش ئەوەی داببەزێت."},
	],
	"act3": [
		{"who": "baran", "en": "I hear your steps in the dark, smith. Every echo betrays you.",
			"ku": "هەنگاوەکانت لە تاریکیدا دەبینم، تەختەکە. هەموو لێکۆڵینەوەکە پیشانی دەدات."},
		{"who": "kawa", "en": "Then hear this: the fire remembers your name.",
			"ku": "پاش لێرەوە ببینە: ئاگرەکە ناویت بیر دەکاتەوە."},
	],
	"act4": [
		{"who": "hawre", "en": "Stone does not burn, little spark.",
			"ku": "سەنگ ناوشەوێت، دوگمەی بچووک."},
		{"who": "kawa", "en": "No. But it cracks.",
			"ku": "نەخێر. بەڵام دەشکێت."},
	],
	"act5": [
		{"who": "shirin", "en": "Look in the mirror, Kawa. Is that a hero — or an orphan with a sharp piece of metal?",
			"ku": "لە وێنەکەدا ببینە، کاوا. ئەوە پاڵەوانێکە — یان کورەیەکی بێ باوک بە پارچە ئاسنێکی تیژ؟"},
		{"who": "kawa", "en": "It is the man who will unchain the sun.",
			"ku": "پیاوسەوەیە کە خۆر لە زنجیر دەڵێتەوە."},
		{"who": "shirin", "en": "Then shatter me along with your reflection.",
			"ku": "پاش لێرەوە وێنەکەت لەگەڵ خۆشم بشکێنە."},
	],
	"act6": [
		{"who": "zuhak", "en": "I am the dusk. I am the crown. I am the serpent that swallowed dawn.",
			"ku": "من ئاوابوونم. من تاجم. من مارمە کە بەری دەخواریوە."},
		{"who": "kawa", "en": "You are the cage. And cages open.",
			"ku": "تۆ قفاسە. و قفاساکان دەکرێنەوە."},
		{"who": "zuhak", "en": "Then witness my true shape!",
			"ku": "پاش شێوازی ڕاستیم ببینە!"},
	],
	"ending": [
		{"who": "ronak", "en": "The chains fall. Look — the mountaintops catch fire, one by one.",
			"ku": "زنجیرەکان دەکەن. ببینە — سەرچیاکان، یەک بە یەک، دەگیرسن."},
		{"who": "kawa", "en": "Newroz. Tell them, elder — the sun is home.",
			"ku": "نەورۆز. پیر، پێیان پێڕاست بکە — خۆر گەڕایەوە."},
		{"who": "ronak", "en": "The kingdom of Zagros breathes again. And your name, smith, will be carried by every flame.",
			"ku": "شاری زاگرۆس دووبارە سەمای دەکاتەوە. و ناویت، تەختەکە، لەلایەن هەموو ئاگرێک دەهاتەوە."},
	],
}

const ACTS := [
	{
		"id": 0, "key": "map.prologue", "nameEn": "Prologue — Burned Forge", "nameKu": "پێشکەشکردن — کورەخانەی سوورکراو",
		"arena": "prologue", "scene": "intro",
		"nodes": [
			{"id": "p0", "type": "duel", "enemy": "shadow_scout", "nameEn": "Shadow Scout", "nameKu": "پیشکەوی تاریکی", "gold": 30, "xp": 30, "tutorial": true},
			{"id": "p1", "type": "scene", "scene": "afterPrologue"},
		],
	},
	{
		"id": 1, "key": "act1", "nameEn": "Act I — Ashen Village", "nameKu": "پلەی ١ — شاری خاکستر",
		"arena": "act1", "scene": "act1",
		"nodes": [
			{"id": "a1n1", "type": "duel", "enemy": "ash_raider", "nameEn": "Ash Raider", "nameKu": "تاجەخشی خاکستر", "gold": 55, "xp": 45},
			{"id": "a1n2", "type": "duel", "enemy": "village_thug", "nameEn": "Village Thug", "nameKu": "تاجەخشی شار", "gold": 60, "xp": 50},
			{"id": "a1n3", "type": "mini", "enemy": "chain_guard", "nameEn": "Chain Sentinel", "nameKu": "پاسەوانی زنجیر", "gold": 90, "xp": 75},
			{"id": "a1n4", "type": "duel", "enemy": "ash_raider", "nameEn": "Ember Raider", "nameKu": "تاجەخشی ئاگر", "gold": 70, "xp": 60, "scaleHp": 1.2},
			{"id": "a1n5", "type": "gate", "enemy": "chain_guard", "nameEn": "Gate of Ash", "nameKu": "دەروازەی خاکستر", "gold": 120, "xp": 100},
			{"id": "a1boss", "type": "boss", "enemy": "boss_dara", "nameEn": "Dara, Chain Warden", "nameKu": "دارا، پاسەوانی زنجیر", "gold": 300, "xp": 220},
		],
	},
	{
		"id": 2, "key": "act2", "nameEn": "Act II — Frozen Pass", "nameKu": "پلەی ٢ — بەلاقی سەسک",
		"arena": "act2", "scene": "act2",
		"nodes": [
			{"id": "a2n1", "type": "duel", "enemy": "snow_stalker", "nameEn": "Snow Stalker", "nameKu": "شەوەکی بەفر", "gold": 80, "xp": 65},
			{"id": "a2n2", "type": "duel", "enemy": "ice_brute", "nameEn": "Ice Brute", "nameKu": "گەورەی سەسک", "gold": 95, "xp": 78},
			{"id": "a2n3", "type": "mini", "enemy": "snow_stalker", "nameEn": "Twin Stalkers", "nameKu": "دوو شەوەک", "gold": 130, "xp": 105, "scaleHp": 1.35},
			{"id": "a2n4", "type": "duel", "enemy": "spear_guard", "nameEn": "Frost Guard", "nameKu": "پاسەوانی سەسک", "gold": 100, "xp": 85},
			{"id": "a2n5", "type": "gate", "enemy": "ice_brute", "nameEn": "Gate of Snow", "nameKu": "دەروازەی بەفر", "gold": 160, "xp": 130},
			{"id": "a2boss", "type": "boss", "enemy": "boss_zhila", "nameEn": "Zhila, Veiled Blade", "nameKu": "ژیلا، لەشی پەڕگاوکراو", "gold": 340, "xp": 250},
		],
	},
	{
		"id": 3, "key": "act3", "nameEn": "Act III — Cave of Echoes", "nameKu": "پلەی ٣ — غاری لێکۆڵینەوە",
		"arena": "act3", "scene": "act3",
		"nodes": [
			{"id": "a3n1", "type": "duel", "enemy": "cave_dweller", "nameEn": "Cave Dweller", "nameKu": "وێڵەی غار", "gold": 110, "xp": 95},
			{"id": "a3n2", "type": "duel", "enemy": "echo_archer", "nameEn": "Echo Archer", "nameKu": "کەوانەی لێکۆڵینەوە", "gold": 125, "xp": 105},
			{"id": "a3n3", "type": "mini", "enemy": "cave_dweller", "nameEn": "Crystal Twins", "nameKu": "دوو کریستاڵ", "gold": 170, "xp": 140, "scaleHp": 1.4},
			{"id": "a3n4", "type": "duel", "enemy": "spear_guard", "nameEn": "Deep Warden", "nameKu": "پاسەوانی قوری", "gold": 140, "xp": 118},
			{"id": "a3n5", "type": "gate", "enemy": "echo_archer", "nameEn": "Gate of Echoes", "nameKu": "دەروازەی لێکۆڵینەوە", "gold": 200, "xp": 165},
			{"id": "a3boss", "type": "boss", "enemy": "boss_baran", "nameEn": "Baran, Rain Archer", "nameKu": "باران، کەوانەی باران", "gold": 380, "xp": 280},
		],
	},
	{
		"id": 4, "key": "act4", "nameEn": "Act IV — Iron Citadel", "nameKu": "پلەی ٤ — قەڵابی ئاسن",
		"arena": "act4", "scene": "act4",
		"nodes": [
			{"id": "a4n1", "type": "duel", "enemy": "forge_brute", "nameEn": "Forge Brute", "nameKu": "گەورەی کورەخانە", "gold": 155, "xp": 130},
			{"id": "a4n2", "type": "duel", "enemy": "citadel_elite", "nameEn": "Citadel Guard", "nameKu": "پاسەوانی قەڵاب", "gold": 170, "xp": 145},
			{"id": "a4n3", "type": "mini", "enemy": "forge_brute", "nameEn": "Twin Hammers", "nameKu": "دوو چەکوش", "gold": 220, "xp": 185, "scaleHp": 1.4},
			{"id": "a4n4", "type": "duel", "enemy": "citadel_elite", "nameEn": "Ember Guard", "nameKu": "پاسەوانی ئاگر", "gold": 190, "xp": 160},
			{"id": "a4n5", "type": "gate", "enemy": "forge_brute", "nameEn": "Gate of Iron", "nameKu": "دەروازەی ئاسن", "gold": 260, "xp": 215},
			{"id": "a4boss", "type": "boss", "enemy": "boss_hawre", "nameEn": "Hawre, Stone Giant", "nameKu": "هاوڕە، سەنگی گەورە", "gold": 450, "xp": 340},
		],
	},
	{
		"id": 5, "key": "act5", "nameEn": "Act V — Mirror Palace", "nameKu": "پلەی ٥ — قەڵای وێنە",
		"arena": "act5", "scene": "act5",
		"nodes": [
			{"id": "a5n1", "type": "duel", "enemy": "mirror_shade", "nameEn": "Mirror Shade", "nameKu": "سایەی وێنە", "gold": 210, "xp": 178},
			{"id": "a5n2", "type": "duel", "enemy": "serpent_acolyte", "nameEn": "Serpent Acolyte", "nameKu": "پەروەندەی مار", "gold": 230, "xp": 195},
			{"id": "a5n3", "type": "mini", "enemy": "mirror_shade", "nameEn": "Twin Reflections", "nameKu": "دوو ئاکاس", "gold": 290, "xp": 240, "scaleHp": 1.45},
			{"id": "a5n4", "type": "duel", "enemy": "serpent_acolyte", "nameEn": "Golden Guard", "nameKu": "پاسەوانی زێڕ", "gold": 255, "xp": 215},
			{"id": "a5n5", "type": "gate", "enemy": "mirror_shade", "nameEn": "Gate of Mirrors", "nameKu": "دەروازەی وێنە", "gold": 330, "xp": 275},
			{"id": "a5boss", "type": "boss", "enemy": "boss_shirin", "nameEn": "Shirin, Mirror Witch", "nameKu": "شیرین، ئافرەتی وێنە", "gold": 520, "xp": 400},
		],
	},
	{
		"id": 6, "key": "act6", "nameEn": "Act VI — Throne of Serpents", "nameKu": "پلەی ٦ — تختی مارەکان",
		"arena": "act6", "scene": "act6",
		"nodes": [
			{"id": "a6n1", "type": "duel", "enemy": "serpent_acolyte", "nameEn": "Serpent Fan", "nameKu": "شایەنی مار", "gold": 270, "xp": 230},
			{"id": "a6n2", "type": "duel", "enemy": "nightmare_shadow", "nameEn": "Nightmare Shadow", "nameKu": "سایەی شەوش", "gold": 300, "xp": 255},
			{"id": "a6n3", "type": "mini", "enemy": "nightmare_shadow", "nameEn": "Twin Nightmares", "nameKu": "دوو شەوش", "gold": 370, "xp": 310, "scaleHp": 1.5},
			{"id": "a6n4", "type": "duel", "enemy": "serpent_acolyte", "nameEn": "Throne Guard", "nameKu": "پاسەوانی تخت", "gold": 330, "xp": 280},
			{"id": "a6n5", "type": "gate", "enemy": "nightmare_shadow", "nameEn": "Gate of Serpents", "nameKu": "دەروازەی مارەکان", "gold": 420, "xp": 350},
			{"id": "a6boss", "type": "boss", "enemy": "boss_zuhak", "nameEn": "Zuhak, Serpent King", "nameKu": "زوحەک، پەریای مارەکان", "gold": 900, "xp": 700},
		],
	},
]

static func flat_nodes() -> Array:
	var out: Array = []
	for act in ACTS:
		for n in act["nodes"]:
			var node: Dictionary = n.duplicate()
			node["actId"] = act["id"]
			node["arena"] = act["arena"]
			node["sceneKey"] = act["scene"]
			out.append(node)
	return out

static func node_index(node_id: String) -> int:
	var nodes := flat_nodes()
	for i in nodes.size():
		if str(nodes[i]["id"]) == node_id:
			return i
	return -1

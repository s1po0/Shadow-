# Central i18n: English + Kurdish Sorani. RTL signalled via signal + is_rtl().
extends Node

signal langchange(lang: String)

const StringsScript = preload("res://scripts/data/strings.gd")
var STRINGS: Dictionary = {}
var lang := "en"

func _ready() -> void:
	STRINGS = StringsScript.get_strings()
	lang = "ku" if str(Save.data.get("lang", "en")) == "ku" else "en"

func set_lang(l: String) -> void:
	lang = "ku" if l == "ku" else "en"
	Save.data["lang"] = lang
	Save.save_now()
	langchange.emit(lang)

func get_lang() -> String:
	return lang

func is_rtl() -> bool:
	return lang == "ku"

# t("hud.pause") -> translated string; falls back to English then key.
func t(key: String, args: Array = []) -> String:
	var table: Dictionary = STRINGS.get(lang, STRINGS.get("en", {}))
	var s = table.get(key)
	if s == null:
		s = STRINGS.get("en", {}).get(key)
	if s == null:
		s = key
	s = str(s)
	for i in args.size():
		s = s.replace("{%d}" % i, str(args[i]))
	return s

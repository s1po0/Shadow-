# WebAudio-style synthesized SFX + procedural music, ported to a real-time
# sample renderer on top of AudioStreamGenerator. No external audio files.
extends Node

const SR := 22050
const TWO_PI := TAU

var vol := {"sfx": 0.9, "music": 0.7}
var sfx_voices: Array[Dictionary] = []
var music_voices: Array[Dictionary] = []
var amb: Dictionary = {}           # ambient voice or {}
var current_track := ""
var music_step := 0
var music_timer := 0.0
var melody_mem: Array[int] = []
var started := false
var rng := RandomNumberGenerator.new()

var _p_sfx: AudioStreamPlayer
var _p_music: AudioStreamPlayer
var _p_amb: AudioStreamPlayer
var _play_sfx: AudioStreamGeneratorPlayback
var _play_music: AudioStreamGeneratorPlayback
var _play_amb: AudioStreamGeneratorPlayback
var _samples_per_tick := int(SR / 60.0)

func _ready() -> void:
	rng.randomize()
	_p_sfx = _make_player("Sfx")
	_p_music = _make_player("Music")
	_p_amb = _make_player("Amb")

func _make_player(nm: String) -> AudioStreamPlayer:
	var p := AudioStreamPlayer.new()
	var gen := AudioStreamGenerator.new()
	gen.mix_rate = SR
	gen.buffer_length = 0.4
	p.stream = gen
	p.bus = "Master"
	add_child(p)
	p.play()
	return p

func _process(delta: float) -> void:
	if _play_sfx == null:
		_play_sfx = _p_sfx.get_stream_playback()
		_play_music = _p_music.get_stream_playback()
		_play_amb = _p_amb.get_stream_playback()
		if _play_sfx == null:
			return
	_advance_music(delta)
	var n := _samples_per_tick
	# SFX bus
	if _play_sfx != null:
		var avail := _play_sfx.get_frames_available()
		var take := mini(n, avail)
		for i in take:
			var s := _render(sfx_voices, vol["sfx"])
			_play_sfx.push_frame(Vector2(clampf(s.x, -1, 1), clampf(s.y, -1, 1)))
	# Music bus
	if _play_music != null:
		var avail_m := _play_music.get_frames_available()
		var take_m := mini(n, avail_m)
		for i in take_m:
			var m := _render(music_voices, vol["music"])
			_play_music.push_frame(Vector2(clampf(m.x, -1, 1), clampf(m.y, -1, 1)))
	# Ambient bus
	if _play_amb != null:
		var avail_a := _play_amb.get_frames_available()
		var take_a := mini(n, avail_a)
		for i in take_a:
			var a := _render_amb() * vol["music"]
			_play_amb.push_frame(Vector2(clampf(a.x, -1, 1), clampf(a.y, -1, 1)))

func _advance_music(dt: float) -> void:
	if current_track == "":
		return
	music_timer += dt
	while music_timer >= 0.26:
		music_timer -= 0.26
		_schedule_music_step(music_step)
		music_step = (music_step + 1) % 16

# ---- voice rendering ----
func _render(voices: Array[Dictionary], gain: float) -> Vector2:
	var out := Vector2.ZERO
	var keep: Array[Dictionary] = []
	for v in voices:
		var s := _voice_sample(v, gain)
		out += s
		if v["t"] < v["dur"] + 0.02:
			keep.append(v)
	voices.clear()
	for v in keep:
		voices.append(v)
	return out

func _voice_sample(v: Dictionary, gain: float) -> Vector2:
	var t := float(v["t"])
	var dur := float(v["dur"])
	var freq := float(v["freq"])
	var end_freq := float(v.get("end_freq", 0.0))
	if end_freq > 0.0 and dur > 0.0:
		freq = freq * pow(end_freq / freq, clampf(t / dur, 0.0, 1.0))
	# phase integration
	var ph := float(v["ph"]) + freq / SR
	v["ph"] = ph - floor(ph)
	var x := 0.0
	if v["kind"] == "noise":
		x = rng.randf_range(-1.0, 1.0)
	else:
		var p := float(v["ph"])
		match str(v["otype"]):
			"sine": x = sin(TWO_PI * p)
			"square": x = 1.0 if p < 0.5 else -1.0
			"saw": x = 2.0 * p - 1.0
			"triangle": x = 4.0 * absf(p - 0.5) - 1.0
			_: x = sin(TWO_PI * p)
	# one-pole filter chain (lowpass/highpass/bandpass)
	var filt: Dictionary = v.get("filter", {})
	if filt.size() > 0:
		var ftype := str(filt.get("type", "lowpass"))
		var fc := float(filt.get("freq", 1000.0))
		if v.has("lfo"):
			var lfo: Dictionary = v["lfo"]
			fc += float(lfo.get("depth", 0.0)) * sin(TWO_PI * float(lfo.get("rate", 0.13)) * t)
		var k := 1.0 - exp(-TAU * clampf(fc, 20.0, SR * 0.45) / SR)
		var lp := float(v.get("fy", 0.0))
		lp += k * (x - lp)
		v["fy"] = lp
		match ftype:
			"lowpass": x = lp
			"highpass": x = x - lp
			"bandpass":
				var hp := x - lp
				v["fy2"] = float(v.get("fy2", 0.0)) + k * (hp - float(v.get("fy2", 0.0)))
				x = float(v["fy2"])
	# envelope: exponential attack then decay-to-sustain (port of env())
	var a := float(v["a"])
	var peak := float(v["peak"])
	var d := float(v["d"])
	var sus := float(v.get("sustain", 0.0))
	var g := 0.0
	if t < a:
		g = 0.0001 * pow(maxf(peak, 0.0002) / 0.0001, t / maxf(a, 0.0001))
	elif t < a + d:
		g = maxf(peak, 0.0002) * pow(maxf(sus, 0.0001) / maxf(peak, 0.0002), (t - a) / maxf(d, 0.0001))
	else:
		g = maxf(sus, 0.0001)
		if sus <= 0.0001 and t >= a + d:
			g = 0.0001
	if t > dur:
		g = 0.0
	v["t"] = t + 1.0 / SR
	var out := x * g * v.get("level", 1.0) * gain
	return Vector2(out, out)

func _render_amb() -> Vector2:
	if amb.is_empty():
		return Vector2.ZERO
	amb["t"] = float(amb["t"]) + 1.0 / SR
	if float(amb["t"]) > float(amb["dur"]) and not amb.get("loop", false):
		amb = {}
		return Vector2.ZERO
	var v := amb.duplicate()
	var s := _voice_sample(v, 0.05)
	amb["ph"] = v["ph"]
	amb["fy"] = v.get("fy", 0.0)
	amb["t"] = v["t"]
	return s

# ---- voice creation (port of playTone / playNoise) ----
func _tone(o: Dictionary) -> void:
	var dur := float(o.get("dur", 0.2))
	var v := {
		"kind": "osc", "otype": o.get("type", "sine"),
		"freq": float(o.get("freq", 440.0)),
		"end_freq": float(o.get("endFreq", 0.0)),
		"dur": dur,
		"a": float(o.get("attack", 0.004)), "d": dur,
		"peak": float(o.get("peak", 0.4)),
		"sustain": 0.0, "t": -float(o.get("when", 0.0)),
		"ph": 0.0, "level": 1.0,
		"filter": o.get("filter", {}),
	}
	if str(o.get("dest", "sfx")) == "music":
		music_voices.append(v)
	else:
		sfx_voices.append(v)

func _noise(o: Dictionary) -> void:
	var dur := float(o.get("dur", 0.2))
	var v := {
		"kind": "noise", "otype": "noise",
		"freq": 0.0, "end_freq": 0.0,
		"dur": dur,
		"a": float(o.get("attack", 0.005)), "d": dur,
		"peak": float(o.get("peak", 0.5)),
		"sustain": 0.0, "t": -float(o.get("when", 0.0)),
		"ph": 0.0, "level": 1.0,
		"filter": o.get("filter", {}),
	}
	if o.has("lfo"):
		v["lfo"] = o["lfo"]
	if str(o.get("dest", "sfx")) == "music":
		music_voices.append(v)
	else:
		sfx_voices.append(v)

func _band(freq: float, q: float = 1.0) -> Dictionary:
	return {"type": "bandpass", "freq": freq, "q": q}
func _low(freq: float) -> Dictionary:
	return {"type": "lowpass", "freq": freq}
func _high(freq: float) -> Dictionary:
	return {"type": "highpass", "freq": freq}

# ---- public API ----
func set_volumes(sfx_v: float, music_v: float) -> void:
	vol["sfx"] = sfx_v
	vol["music"] = music_v

func sfx(name: String) -> void:
	if not started:
		started = true
	match name:
		"swish": _noise({"dur": 0.13, "filter": _band(2600, 1.4), "peak": 0.32})
		"swishHeavy": _noise({"dur": 0.2, "filter": _band(1500, 1.1), "peak": 0.45})
		"hit":
			_tone({"freq": 190, "endFreq": 60, "dur": 0.14, "type": "triangle", "peak": 0.6})
			_noise({"dur": 0.1, "filter": _low(1400), "peak": 0.5})
		"hitHeavy":
			_tone({"freq": 130, "endFreq": 42, "dur": 0.24, "type": "saw", "peak": 0.65})
			_noise({"dur": 0.18, "filter": _low(900), "peak": 0.6})
		"block":
			_tone({"freq": 880, "endFreq": 640, "dur": 0.08, "type": "square", "peak": 0.25})
			_noise({"dur": 0.07, "filter": _high(3000), "peak": 0.3})
		"clang":
			_tone({"freq": 2200, "endFreq": 1750, "dur": 0.22, "type": "square", "peak": 0.16})
			_tone({"freq": 3310, "endFreq": 2900, "dur": 0.18, "type": "sine", "peak": 0.2})
			_noise({"dur": 0.12, "filter": _high(4000), "peak": 0.24})
		"parry":
			_tone({"freq": 1560, "endFreq": 2340, "dur": 0.16, "type": "sine", "peak": 0.4})
			_tone({"freq": 3120, "dur": 0.2, "type": "sine", "peak": 0.18, "when": 0.02})
		"footstep": _noise({"dur": 0.06, "filter": _low(500), "peak": 0.14})
		"dash": _noise({"dur": 0.18, "filter": _band(900, 0.8), "peak": 0.3})
		"jump": _tone({"freq": 260, "endFreq": 520, "dur": 0.14, "type": "sine", "peak": 0.24})
		"land":
			_tone({"freq": 120, "endFreq": 55, "dur": 0.16, "type": "triangle", "peak": 0.4})
			_noise({"dur": 0.1, "filter": _low(700), "peak": 0.3})
		"ko":
			_tone({"freq": 90, "endFreq": 30, "dur": 0.7, "type": "saw", "peak": 0.6})
			_noise({"dur": 0.5, "filter": _low(500), "peak": 0.4})
		"whooshMagic":
			_tone({"freq": 300, "endFreq": 1400, "dur": 0.3, "type": "sine", "peak": 0.3})
			_noise({"dur": 0.3, "filter": _band(2000, 2.0), "peak": 0.2})
		"shockwave":
			_tone({"freq": 70, "endFreq": 36, "dur": 0.5, "type": "sine", "peak": 0.8})
			_noise({"dur": 0.4, "filter": _low(800), "peak": 0.5})
		"flame": _noise({"dur": 0.5, "filter": _band(700, 0.6), "peak": 0.4})
		"lightning":
			_noise({"dur": 0.28, "filter": _high(1600), "peak": 0.55})
			_tone({"freq": 1200, "endFreq": 200, "dur": 0.2, "type": "square", "peak": 0.2})
		"clone":
			_tone({"freq": 520, "endFreq": 780, "dur": 0.2, "type": "triangle", "peak": 0.3})
			_tone({"freq": 390, "endFreq": 585, "dur": 0.2, "type": "triangle", "peak": 0.24, "when": 0.06})
		"rage":
			_tone({"freq": 55, "endFreq": 110, "dur": 0.7, "type": "saw", "peak": 0.55})
			_noise({"dur": 0.6, "filter": _low(420), "peak": 0.4})
		"throwKnife": _noise({"dur": 0.16, "filter": _band(3400, 3.0), "peak": 0.28})
		"knifeHit": _tone({"freq": 700, "endFreq": 300, "dur": 0.09, "type": "triangle", "peak": 0.4})
		"ui": _tone({"freq": 660, "endFreq": 880, "dur": 0.07, "type": "sine", "peak": 0.22})
		"uiBack": _tone({"freq": 520, "endFreq": 330, "dur": 0.09, "type": "sine", "peak": 0.2})
		"uiGold":
			_tone({"freq": 1046, "dur": 0.1, "type": "sine", "peak": 0.25})
			_tone({"freq": 1568, "dur": 0.14, "type": "sine", "peak": 0.22, "when": 0.08})
		"buy":
			_tone({"freq": 784, "dur": 0.09, "type": "triangle", "peak": 0.3})
			_tone({"freq": 1175, "dur": 0.12, "type": "triangle", "peak": 0.28, "when": 0.07})
			_tone({"freq": 1568, "dur": 0.16, "type": "triangle", "peak": 0.26, "when": 0.14})
		"forge":
			_noise({"dur": 0.1, "filter": _band(2400, 1.5), "peak": 0.4})
			_tone({"freq": 140, "endFreq": 70, "dur": 0.3, "type": "triangle", "peak": 0.5, "when": 0.02})
		"roundWin": _seq([523, 659, 784, 1046], 0.16, 0.11, "triangle", 0.3)
		"roundLose": _seq([440, 392, 330, 247], 0.18, 0.13, "triangle", 0.3)
		"achievement": _seq([659, 880, 1108, 1318], 0.2, 0.09, "sine", 0.26)
		"heartbeat": _tone({"freq": 58, "endFreq": 40, "dur": 0.18, "type": "sine", "peak": 0.5})
		"typewriter": _tone({"freq": 1700 + rng.randf() * 400, "dur": 0.02, "type": "square", "peak": 0.05})
		"select": _tone({"freq": 880, "dur": 0.05, "type": "sine", "peak": 0.2})
		"move": _tone({"freq": 740, "endFreq": 980, "dur": 0.06, "type": "sine", "peak": 0.2})
		_: pass

func _seq(freqs: Array, dur: float, step: float, otype: String, peak: float) -> void:
	for i in freqs.size():
		_tone({"freq": freqs[i], "dur": dur, "type": otype, "peak": peak, "when": i * step})

# ---- music (port of scheduleMusicStep) ----
const SCALES := {
	"menu": [0, 3, 5, 7, 10, 12, 15],
	"prologue": [0, 2, 3, 7, 8],
	"act1": [0, 2, 3, 5, 7, 8, 10],
	"act2": [0, 2, 5, 7, 9, 10],
	"act3": [0, 1, 4, 5, 8],
	"act4": [0, 3, 5, 6, 7, 10],
	"act5": [0, 2, 4, 7, 9, 11],
	"act6": [0, 1, 3, 6, 7, 9],
}
const ROOTS := {
	"menu": 220.0, "prologue": 196.0, "act1": 174.6, "act2": 233.1,
	"act3": 146.8, "act4": 164.8, "act5": 196.0, "act6": 130.8,
}

func _schedule_music_step(step: int) -> void:
	if current_track == "":
		return
	var scale: Array = SCALES.get(current_track, SCALES["menu"])
	var root: float = ROOTS.get(current_track, 220.0)
	var beat := 0.5
	# bass every 4 steps
	if step % 4 == 0:
		_tone({"freq": root / 2.0, "dur": beat * 2.0, "type": "saw", "peak": 0.16,
			"dest": "music", "filter": _low(400), "attack": 0.02})
	# kick
	if step % 4 == 0 or step % 8 == 6:
		_tone({"freq": 120, "endFreq": 40, "dur": 0.2, "type": "sine",
			"peak": 0.5 if step % 8 == 0 else 0.3, "dest": "music", "attack": 0.004})
	# hat
	if step % 4 == 2:
		_noise({"dur": 0.05, "filter": _high(7000), "peak": 0.1, "dest": "music", "attack": 0.002})
	# melody: pseudo-random walk through the scale, sparse
	if step % 2 == 0 and rng.randf() < 0.72:
		var idx: int = melody_mem[melody_mem.size() - 1] if melody_mem.size() > 0 else int(scale.size() / 2)
		idx += -1 if rng.randf() < 0.5 else 1
		idx = clampi(idx, 0, scale.size() - 1)
		melody_mem.append(idx)
		if melody_mem.size() > 8:
			melody_mem.pop_front()
		var semi: float = scale[idx] + (12.0 if rng.randf() < 0.25 else 0.0)
		var f: float = root * pow(2.0, semi / 12.0)
		_tone({"freq": f, "dur": beat * 1.6, "type": "triangle", "peak": 0.15,
			"dest": "music", "attack": 0.02})
		_tone({"freq": f * 1.4983, "dur": beat * 1.4, "type": "sine", "peak": 0.07,
			"dest": "music", "attack": 0.04})

func play_music(track: String) -> void:
	if current_track == track:
		return
	current_track = track
	melody_mem.clear()
	music_step = 0
	music_timer = 0.0
	# ambient drone (port of startAmbient)
	amb = {
		"kind": "noise", "otype": "noise", "freq": 0.0, "end_freq": 0.0,
		"dur": 3.0, "a": 0.4, "d": 2.6, "peak": 1.0, "sustain": 0.6,
		"t": 0.0, "ph": 0.0, "level": 1.0, "loop": true,
		"filter": {"type": "lowpass", "freq": 900.0 if track == "act2" else 420.0},
		"lfo": {"rate": 0.13, "depth": 180.0},
	}

func stop_music() -> void:
	current_track = ""
	amb = {}
	music_voices.clear()

func vibrate(pattern: int) -> void:
	if not bool(Save.data.get("settings", {}).get("vibration", true)):
		return
	Input.vibrate_handheld(pattern)

func audio_ready() -> bool:
	return started

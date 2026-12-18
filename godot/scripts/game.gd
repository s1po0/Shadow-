# Root node: fixed 60 TPS accumulator + render interpolation (port of
# js/engine/loop.js + js/main.js boot). Grows screen-by-screen as phases land.
extends Node2D

const InputScript = preload("res://scripts/engine/input.gd")
const FIXED := 1.0 / 60.0

var inp: Node
var cam := GameCamera.new()
var acc := 0.0
var alpha := 0.0            # render interpolation 0..1
var boot_t := 0.0
var view_size := Vector2(1280, 720)

func _ready() -> void:
	inp = InputScript.new()
	inp.name = "Input"
	add_child(inp)
	view_size = get_viewport_rect().size
	get_viewport().size_changed.connect(func(): view_size = get_viewport_rect().size)
	Save.start_autosave(4.0)
	Synth.play_music("menu")

func _physics_process(delta: float) -> void:
	acc = minf(acc + delta, 0.25)
	while acc >= FIXED:
		tick(FIXED)
		acc -= FIXED
	alpha = acc / FIXED

func tick(dt: float) -> void:
	boot_t += dt
	cam.update(dt)
	inp.end_frame()

func _process(_delta: float) -> void:
	queue_redraw()

# keyboard forwarding to the input module
func _input(event: InputEvent) -> void:
	if event is InputEventKey:
		inp.handle_key(event, event.pressed)
	elif event is InputEventMouseButton and event.pressed:
		pass

func _draw() -> void:
	_draw_boot()

# cinematic boot splash: deep gradient, title, drifting embers
func _draw_boot() -> void:
	var w := view_size.x
	var h := view_size.y
	var bg := DrawX.gradient(int(w), int(h), Color(0.02, 0.015, 0.05), Color(0.07, 0.02, 0.03))
	draw_texture(bg, Vector2.ZERO, Color(1, 1, 1, 1))
	# embers drifting upward (procedural, deterministic per index)
	for i in 46:
		var seed_f := float(i) * 7.31
		var speed := 26.0 + float(i % 5) * 11.0
		var yy := fposmod(h + 40.0 - boot_t * speed - seed_f * 53.0, h + 80.0) - 40.0
		var xx := fposmod(seed_f * 137.0 + sin(boot_t * 0.7 + seed_f) * 34.0, w)
		var a := 0.16 + float(i % 4) * 0.07
		var r := 1.4 + float(i % 3) * 1.1
		draw_circle(Vector2(xx, yy), r, Color(1.0, 0.55 + 0.1 * float(i % 3), 0.2, a))
	# title
	var title := I18n.t("app.title")
	var pulse := 0.86 + 0.14 * sin(boot_t * 2.2)
	DrawX.text_c(self, w * 0.5, h * 0.46, title, 84,
		Color(0.98, 0.86, 0.6, pulse), DrawX.serif_font())
	DrawX.text_c(self, w * 0.5, h * 0.55, I18n.t("app.tagline"), 24,
		Color(0.75, 0.62, 0.5, 0.9), DrawX.serif_font())
	# thin ornamental rule
	var rw := 340.0
	draw_rect(Rect2(w * 0.5 - rw * 0.5, h * 0.49, rw, 2), Color(1.0, 0.62, 0.25, 0.75), true)
	# footer: language + version
	DrawX.text_c(self, w * 0.5, h - 34.0, "Godot 4 • v1.0", 15,
		Color(0.5, 0.5, 0.58, 0.8), DrawX.sans_font())

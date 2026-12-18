# Canvas drawing helpers: cached gradients, serif/sans fonts, glow circles.
class_name DrawX
extends RefCounted

static var _grad_cache: Dictionary = {}
static var _serif: Font = null
static var _sans: Font = null

# vertical or horizontal linear gradient texture (port of createLinearGradient)
static func gradient(w: int, h: int, c0: Color, c1: Color, vertical := true) -> ImageTexture:
	var key := "%d,%d,%s,%s,%d" % [w, h, c0.to_html(), c1.to_html(), 1 if vertical else 0]
	if _grad_cache.has(key):
		return _grad_cache[key]
	var img := Image.create(w, h, false, Image.FORMAT_RGBA8)
	var n := h if vertical else w
	for i in n:
		var t := float(i) / maxf(1.0, n - 1.0)
		var c := c0.lerp(c1, t)
		if vertical:
			for x in w:
				img.set_pixel(x, i, c)
		else:
			for y in h:
				img.set_pixel(i, y, c)
	var tex := ImageTexture.create_from_image(img)
	_grad_cache[key] = tex
	return tex

static func serif_font() -> Font:
	if _serif == null:
		var f := SystemFont.new()
		f.font_names = PackedStringArray(["Georgia", "Times New Roman", "Noto Serif", "serif"])
		_serif = f
	return _serif

static func sans_font() -> Font:
	if _sans == null:
		var f := SystemFont.new()
		f.font_names = PackedStringArray(["Inter", "Roboto", "Noto Sans", "sans-serif"])
		_sans = f
	return _sans

# draw a soft radial glow (used for aura, embers, halos)
static func glow(ci: CanvasItem, center: Vector2, radius: float, color: Color, rings := 8) -> void:
	for i in rings:
		var t := float(i) / rings
		var r := radius * (1.0 - t * 0.85)
		var a := color.a * (0.16 + t * 0.1)
		var c := Color(color.r, color.g, color.b, a)
		ci.draw_circle(center, r, c)

# centered text helper
static func text_c(ci: CanvasItem, x: float, y: float, s: String, size: int,
		color: Color, font: Font = null) -> void:
	var f := font if font != null else serif_font()
	var w := f.get_string_size(s, HORIZONTAL_ALIGNMENT_LEFT, -1, size).x
	f.draw_string(ci, Vector2(x - w * 0.5, y), s,
		HORIZONTAL_ALIGNMENT_LEFT, -1, size, color)

static func text_l(ci: CanvasItem, pos: Vector2, s: String, size: int,
		color: Color, font: Font = null) -> void:
	var f := font if font != null else sans_font()
	f.draw_string(ci, pos, s, HORIZONTAL_ALIGNMENT_LEFT, -1, size, color)

static func text_r(ci: CanvasItem, x: float, y: float, s: String, size: int,
		color: Color, font: Font = null) -> void:
	var f := font if font != null else sans_font()
	var w := f.get_string_size(s, HORIZONTAL_ALIGNMENT_LEFT, -1, size).x
	f.draw_string(ci, Vector2(x - w, y), s, HORIZONTAL_ALIGNMENT_LEFT, -1, size, color)

# rounded rect polygon helper (CanvasItem.draw_rounded_rect exists in 4.x too)
static func panel(ci: CanvasItem, rect: Rect2, fill: Color, border: Color = Color(0, 0, 0, 0),
		radius := 6.0, border_w := 1.0) -> void:
	ci.draw_rect(rect, fill, true)
	if border.a > 0.0:
		ci.draw_rect(rect, border, false, border_w)

# multi-stop vertical gradient texture
static var _grads_cache: Dictionary = {}
static func gradient_stops(w: int, h: int, colors: PackedColorArray, stops: PackedFloat32Array) -> ImageTexture:
	var key := "ms,%d,%d,%s" % [w, h, str(colors)]
	if _grads_cache.has(key):
		return _grads_cache[key]
	var img := Image.create(w, h, false, Image.FORMAT_RGBA8)
	for y in h:
		var t := float(y) / maxf(1.0, h - 1.0)
		var c := colors[colors.size() - 1]
		for i in range(1, colors.size()):
			if t <= stops[i]:
				var span := maxf(0.0001, stops[i] - stops[i - 1])
				c = colors[i - 1].lerp(colors[i], clampf((t - stops[i - 1]) / span, 0.0, 1.0))
				break
		for x in w:
			img.set_pixel(x, y, c)
	var tex := ImageTexture.create_from_image(img)
	_grads_cache[key] = tex
	return tex

# circular radial gradient texture (cached)
static var _radial_cache: Dictionary = {}
static func radial_tex(size: int, inner: Color, outer: Color) -> ImageTexture:
	var key := "r,%d,%s,%s" % [size, inner.to_html(), outer.to_html()]
	if _radial_cache.has(key):
		return _radial_cache[key]
	var img := Image.create(size, size, false, Image.FORMAT_RGBA8)
	var half := size * 0.5
	for y in size:
		for x in size:
			var d := Vector2(x - half + 0.5, y - half + 0.5).length() / half
			var c := inner.lerp(outer, clampf(d, 0.0, 1.0))
			img.set_pixel(x, y, c)
	var tex := ImageTexture.create_from_image(img)
	_radial_cache[key] = tex
	return tex

# draw a radial glow circle
static func radial(ci: CanvasItem, center: Vector2, radius: float, inner: Color, outer: Color) -> void:
	var tex := radial_tex(96, inner, outer)
	ci.draw_texture_rect(tex, Rect2(center.x - radius, center.y - radius, radius * 2.0, radius * 2.0), false)

# draw a radial glow ellipse (floor pools, shadows)
static func radial_ellipse(ci: CanvasItem, center: Vector2, rx: float, ry: float, inner: Color, outer: Color) -> void:
	var tex := radial_tex(96, inner, outer)
	ci.draw_texture_rect(tex, Rect2(center.x - rx, center.y - ry, rx * 2.0, ry * 2.0), false)

# quadratic bezier polyline helper (ports ctx.quadraticCurveTo)
static func quad_points(p0: Vector2, ctrl: Vector2, p1: Vector2, n: int = 8) -> PackedVector2Array:
	var pts := PackedVector2Array()
	for i in range(n + 1):
		var t := float(i) / n
		var a := p0.lerp(ctrl, t)
		var b := ctrl.lerp(p1, t)
		pts.append(a.lerp(b, t))
	return pts

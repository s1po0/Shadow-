# Bundle of verlet chains (scarf + hair strands).
# Port of js/animation/springs.js SecondaryMotion.
class_name SecondaryMotion
extends RefCounted

# bundle of chains (scarf + hair strands)
class_name SecondaryMotion
extends RefCounted

var chains: Array[VerletChain] = []

func _init(defs: Array) -> void:
	for d in defs:
		chains.append(VerletChain.new(
			int(d.get("segments", 6)), float(d.get("segLen", 10)),
			float(d.get("gravity", 620)), float(d.get("damping", 0.86)),
			float(d.get("stiffness", 0.6)), float(d.get("maxStretch", 1.25))))

func length() -> int:
	return chains.size()

func set_root(i: int, x: float, y: float, dx: float, dy: float) -> void:
	if i < chains.size():
		chains[i].set_root(x, y, dx, dy)

func step(dt: float, wind_amp: float = 40.0) -> void:
	for c in chains:
		c.step(dt, wind_amp)

func draw(ci: CanvasItem, i: int, width: float = 14.0, color: Color = Color("0b0b12"),
		rim: Color = Color(0, 0, 0, 0), rim_w: float = 3.0) -> void:
	if i < chains.size():
		chains[i].draw(ci, width, color, rim, rim_w)

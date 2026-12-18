# SHADOW & FLAME

A dark silhouette 2D fighting game — original title, characters, story and art.
HTML5 Canvas 2D + ES modules, mobile-landscape first, PWA offline-ready.

## Play

Serve the folder over HTTP (any static server) and open it:

```bash
python3 -m http.server 8080
```

## Tests

```bash
npm install          # jsdom, dev-only
for t in harness dbg flow modes input campaign perf lang feel openfeat; do node test/$t.mjs; done
```

## Godot 4 port (primary target)

The full game is ported to a native **Godot 4** project under `godot/`
(GDScript, `gl_compatibility`, 1280×720 canvas_items expand — scales to any
landscape display). The HTML5 build above stays in the repo as the reference
implementation with its test suite.

```bash
# open in Godot 4.2+ and press F5 (runs main.tscn → scripts/game.gd)
godot --path godot
# syntax gate used during development (no Godot binary in CI sandbox):
find godot -name "*.gd" | xargs gdparse
```

Layout (mirrors `js/`):

- `godot/project.godot` — autoloads `Save` (JSON save + autosave),
  `I18n` (EN + کوردی سۆرانی, RTL), `Synth` (WebAudio-style voice synth →
  Godot `AudioStreamPlayer`s).
- `scripts/engine/` — save, i18n, input (keyboard + pointer), camera,
  audio synth, `DrawX` (gradient/radial/bezier drawing helpers).
- `scripts/animation/` — skeleton rig, FK/IK, springs, secondary motion
  (scarf/hair), pose animator, **silhouette renderer** (rim glow, eyes,
  armor/helmet layers, blade trail, portraits).
- `scripts/combat/` — weapons, hit geometry, magic spells/projectiles,
  fighter state machine, `Match` (rounds, hitstop, camera, tutorial).
- `scripts/ai/` — personality profiles, reaction-limited brain, boss phases.
- `scripts/world/` — particle pool, arena props (torches/shadows),
  5-layer parallax backgrounds with weather + lightning.
- `scripts/ui/` — immediate-mode widgets, fight HUD (bars/combo/touch
  controls), menus, campaign map, dialogue, shop/equipment, forge, lab.
- `scripts/data/` — strings (all UI text via `I18n.t`, EN+ku), story/acts,
  enemies, armor catalogs.
- `scripts/game.gd` — fixed 60 TPS accumulator, screen system, all modes
  (campaign, duel, tournament, survival, boss rush, training, local 2P,
  daily), XP/achievements/results, pause.

Rendering is 100% procedural `_draw()` (no external image/model/audio files),
matching the HTML5 Canvas 2D + WebAudio constraint.

## Techniques adapted from open-source projects

Reimplemented in original code (no copied assets, names or story):

- **Input buffering (~10 frames)** — buffering attacks during hitstun/attack
  recovery so presses are never swallowed. Technique used across MIT-licensed
  fighting projects, notably [Ikemen-GO](https://github.com/ikemen-engine/Ikemen-GO).
- **Combo damage scaling** — later hits in a combo deal progressively less
  damage (floor 35%). Standard fighting-game rule.
- **Corner wall splats** — a strong knockback into the arena boundary causes a
  brief extra hit-stun, dust, sparks and camera shake.
- **Dash i-frames** — a short invulnerability window while dashing; hits during
  it pass through (whiff) instead of connecting.
- **Training dummy behaviours** — Stand / Block / Crouch / Attack / AI, cycled
  from the pause menu in Training mode, plus regenerating HP. Modelled on
  Ikemen-GO's training dummy options.
- **Results rank (S/A/B/C)** — arcade-style performance grade from damage
  taken, max combo and parries.

## License / originality

All names, characters, story, art and audio are original. Font and code are
hand-written for this project.

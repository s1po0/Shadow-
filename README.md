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

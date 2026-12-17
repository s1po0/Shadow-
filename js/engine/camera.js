/* Camera: follows fighter midpoint, smooth zoom, shake, hitstop-friendly. */

export class Camera {
  constructor() {
    this.x = 0; this.y = 0;
    this.zoom = 1;
    this.targetZoom = 1;
    this.shakeAmt = 0;
    this.shakeT = 0;
    this.baseZoom = 1;
    this.bounds = { minX: -1e9, maxX: 1e9, minY: -1e9, maxY: 1e9 };
    this.smooth = 6;
    this.ox = 0; this.oy = 0; // shake offset (render)
    this.shakeAng = null;     // directional shake (force direction)
  }

  setBounds(b) { this.bounds = b; }

  follow(midX, midY, dist, dt) {
    // zoom out when fighters apart, in when close
    const want = this.baseZoom * Math.max(0.62, Math.min(1.18, 640 / Math.max(420, dist)));
    this.targetZoom = want;
    const k = 1 - Math.exp(-this.smooth * dt);
    this.x += (midX - this.x) * k;
    this.y += (midY - this.y) * k;
    this.zoom += (this.targetZoom - this.zoom) * (1 - Math.exp(-4 * dt));
    const b = this.bounds;
    this.x = Math.max(b.minX, Math.min(b.maxX, this.x));
    this.y = Math.max(b.minY, Math.min(b.maxY, this.y));
  }

  /* directional shake: kick along the force angle, fast exponential taper */
  shake(amount, angle) {
    this.shakeAmt = Math.min(26, Math.max(this.shakeAmt, amount));
    this.shakeT = 0.32;
    if (angle !== undefined) this.shakeAng = angle;
  }

  update(dt) {
    if (this.shakeT > 0) {
      this.shakeT -= dt;
      const s = this.shakeAmt * Math.pow(Math.max(0, this.shakeT) / 0.32, 1.6);
      if (this.shakeAng !== null) {
        const c = Math.cos(this.shakeAng), sn = Math.sin(this.shakeAng);
        this.ox = c * s * 0.75 + (Math.random() * 2 - 1) * s * 0.45;
        this.oy = sn * s * 0.75 + (Math.random() * 2 - 1) * s * 0.45;
      } else {
        this.ox = (Math.random() * 2 - 1) * s;
        this.oy = (Math.random() * 2 - 1) * s;
      }
      if (this.shakeT <= 0) { this.shakeAmt = 0; this.shakeAng = null; this.ox = 0; this.oy = 0; }
    } else { this.ox = 0; this.oy = 0; }
  }

  /* apply world->screen transform. Design space: 1280x720 centered world. */
  apply(ctx, viewW, viewH) {
    const s = Math.min(viewW / 1280, viewH / 720) * this.zoom;
    ctx.setTransform(s, 0, 0, s,
      viewW / 2 + (-this.x + this.ox) * s,
      viewH / 2 + (-this.y + this.oy) * s + this.y * 0);
    // keep world y offset: center is view center; world y grows downward
    ctx.setTransform(s, 0, 0, s,
      viewW / 2 - this.x * s + this.ox,
      viewH / 2 - this.y * s + this.oy);
    return s;
  }

  screenToWorld(px, py, viewW, viewH) {
    const s = Math.min(viewW / 1280, viewH / 720) * this.zoom;
    return {
      x: (px - viewW / 2) / s + this.x,
      y: (py - viewH / 2) / s + this.y,
    };
  }
}

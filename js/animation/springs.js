/* Verlet chains for secondary motion: scarf, hair, cape.
   Also footstep / landing dust helpers consumed by world/particles. */

export class Chain {
  constructor({ segments = 6, segLen = 10, gravity = 620, damping = 0.86, stiffness = 0.6, maxStretch = 1.25 }) {
    this.n = segments;
    this.segLen = segLen;
    this.gravity = gravity;
    this.damping = damping;
    this.stiffness = stiffness;
    this.maxStretch = maxStretch;
    this.pts = [];
    this.prev = [];
    for (let i = 0; i < segments; i++) {
      this.pts.push({ x: 0, y: i * segLen });
      this.prev.push({ x: 0, y: i * segLen });
    }
    this.wind = 0;
    this.windT = Math.random() * 10;
  }

  /* pin root to a world point (e.g. neck joint) and face direction */
  setRoot(x, y, dirX = 0, dirY = 0) {
    this.pts[0].x = x; this.pts[0].y = y;
    this.prev[0].x = x; this.prev[0].y = y;
    this.rootDirX = dirX; this.rootDirY = dirY;
  }

  step(dt, { windAmp = 40, attachSecond = null } = {}) {
    if (dt <= 0) return;
    this.windT += dt;
    this.wind = Math.sin(this.windT * 2.1) * windAmp;
    const g = this.gravity * dt * dt;
    for (let i = 1; i < this.n; i++) {
      const p = this.pts[i];
      const pr = this.prev[i];
      const vx = (p.x - pr.x) * this.damping;
      const vy = (p.y - pr.y) * this.damping;
      pr.x = p.x; pr.y = p.y;
      p.x += vx + this.wind * dt * dt * (i / this.n) * 60;
      p.y += vy + g;
    }
    if (attachSecond) {
      this.pts[1].x = attachSecond.x;
      this.pts[1].y = attachSecond.y;
      this.prev[1].x = attachSecond.x;
      this.prev[1].y = attachSecond.y;
    }
    // constraints (2 iterations)
    for (let it = 0; it < 2; it++) {
      for (let i = 0; i < this.n - 1; i++) {
        const a = this.pts[i], b = this.pts[i + 1];
        let dx = b.x - a.x, dy = b.y - a.y;
        let d = Math.hypot(dx, dy) || 0.0001;
        const diff = (d - this.segLen) / d * this.stiffness;
        const mx = dx * diff, my = dy * diff;
        if (i === 0) { b.x -= mx * 2; b.y -= my * 2; }
        else {
          a.x += mx; a.y += my;
          b.x -= mx; b.y -= my;
        }
      }
    }
    // keep root pinned
    this.pts[0].x = this.rootX ?? this.pts[0].x;
  }

  pin(x, y) {
    this.rootX = x; this.rootY = y;
    this.pts[0].x = x; this.pts[0].y = y;
    this.prev[0].x = x; this.prev[0].y = y;
  }

  /* draw tapered ribbon with width falling off along the chain */
  draw(ctx, { width = 14, color = '#0b0b12', rim = null, rimW = 3 } = {}) {
    if (this.n < 2) return;
    ctx.beginPath();
    // left side
    for (let i = 0; i < this.n; i++) {
      const p = this.pts[i];
      const q = this.pts[Math.min(i + 1, this.n - 1)];
      let dx = q.x - p.x, dy = q.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      const nx = -dy / d, ny = dx / d;
      const w = (width * (1 - i / this.n)) * 0.5;
      if (i === 0) ctx.moveTo(p.x + nx * w, p.y + ny * w);
      else ctx.lineTo(p.x + nx * w, p.y + ny * w);
    }
    for (let i = this.n - 1; i >= 0; i--) {
      const p = this.pts[i];
      const q = this.pts[Math.max(i - 1, 0)];
      let dx = q.x - p.x, dy = q.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      const nx = -dy / d, ny = dx / d;
      const w = (width * (1 - i / this.n)) * 0.5;
      ctx.lineTo(p.x - nx * w, p.y - ny * w);
    }
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    if (rim) {
      ctx.strokeStyle = rim;
      ctx.lineWidth = rimW;
      ctx.stroke();
    }
  }
}

/* bundle of chains (e.g. scarf + hair strands) */
export class SecondaryMotion {
  constructor(defs) {
    this.chains = defs.map((d) => new Chain(d));
  }
  setRoot(i, x, y, dx, dy) {
    const c = this.chains[i];
    if (c) { c.pin(x, y); c.rootDirX = dx; c.rootDirY = dy; }
  }
  step(dt, opts) {
    for (const c of this.chains) c.step(dt, opts);
  }
  draw(ctx, i, style) {
    const c = this.chains[i];
    if (c) c.draw(ctx, style);
  }
  get length() { return this.chains.length; }
}

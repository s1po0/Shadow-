/* Object-pooled particles: dust, sparks, embers, snow, blood-shadow, magic.
   Zero allocation inside the game loop. */

export class ParticlePool {
  constructor(size = 420) {
    this.items = [];
    for (let i = 0; i < size; i++) {
      this.items.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1,
        size: 2, color: '#fff', kind: 'dot', drag: 0.9, grav: 0, alpha: 1, spin: 0, rot: 0 });
    }
    this.cursor = 0;
  }

  spawn(props) {
    for (let i = 0; i < this.items.length; i++) {
      const idx = (this.cursor + i) % this.items.length;
      const p = this.items[idx];
      if (!p.active) {
        Object.assign(p, { active: true, drag: 0.9, grav: 0, spin: 0, rot: 0, alpha: 1, kind: 'dot' }, props);
        p.maxLife = p.life;
        this.cursor = idx + 1;
        return p;
      }
    }
    return null;
  }

  update(dt) {
    for (const p of this.items) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      p.vy += p.grav * dt;
      p.vx *= Math.pow(p.drag, dt * 60);
      p.vy *= Math.pow(p.drag, dt * 60);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;
    }
  }

  clear() { for (const p of this.items) p.active = false; }

  /* ---- effect recipes ---- */
  dust(x, y, n = 6, dir = 0) {
    for (let i = 0; i < n; i++) {
      this.spawn({ x: x + (Math.random() - 0.5) * 18, y: y - Math.random() * 6,
        vx: dir * 40 + (Math.random() - 0.5) * 90, vy: -Math.random() * 70,
        life: 0.4 + Math.random() * 0.3, size: 3 + Math.random() * 5,
        color: '150,140,130', kind: 'puff', drag: 0.86, grav: 60 });
    }
  }

  sparks(x, y, n = 10, color = '255,180,90') {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 140 + Math.random() * 320;
      this.spawn({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
        life: 0.25 + Math.random() * 0.3, size: 2 + Math.random() * 3,
        color, kind: 'spark', drag: 0.82, grav: 420 });
    }
  }

  slash(x, y, ang, color = '255,225,180') {
    this.spawn({ x, y, vx: 0, vy: 0, life: 0.17, size: 52, color,
      kind: 'slash', drag: 1, rot: ang });
  }

  hitFlash(x, y, n = 7) {
    this.sparks(x, y, n, '255,240,200');
    this.spawn({ x, y, vx: 0, vy: 0, life: 0.12, size: 26, color: '255,255,255', kind: 'ring', drag: 1 });
  }

  embers(x, y, n = 3) {
    for (let i = 0; i < n; i++) {
      this.spawn({ x: x + (Math.random() - 0.5) * 40, y: y - Math.random() * 30,
        vx: (Math.random() - 0.5) * 30, vy: -30 - Math.random() * 60,
        life: 1.2 + Math.random() * 1.4, size: 2 + Math.random() * 2.4,
        color: '255,140,60', kind: 'ember', drag: 0.985, grav: -14, spin: 3 });
    }
  }

  snow(x, y, w) {
    this.spawn({ x: x + Math.random() * w, y: y - 10,
      vx: -30 - Math.random() * 50, vy: 60 + Math.random() * 70,
      life: 4, size: 1.6 + Math.random() * 2.4, color: '235,245,255',
      kind: 'snow', drag: 0.999, grav: 4 });
  }

  shadowBurst(x, y, n = 14, color = '90,60,255') {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 60 + Math.random() * 240;
      this.spawn({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: 0.4 + Math.random() * 0.5, size: 4 + Math.random() * 7,
        color, kind: 'shadow', drag: 0.8, grav: -40 });
    }
  }

  lightningFx(x, y, h = 560) {
    for (let i = 0; i < 16; i++) {
      this.spawn({ x: x + (Math.random() - 0.5) * 40, y: y - Math.random() * h,
        vx: (Math.random() - 0.5) * 60, vy: -40 - Math.random() * 120,
        life: 0.18 + Math.random() * 0.2, size: 3 + Math.random() * 4,
        color: '220,240,255', kind: 'spark', drag: 0.7, grav: 100 });
    }
    this.spawn({ x, y: y - h * 0.4, vx: 0, vy: 0, life: 0.14, size: 90,
      color: '200,230,255', kind: 'ring', drag: 1 });
  }

  flameFx(x, y, dir = 1) {
    for (let i = 0; i < 8; i++) {
      this.spawn({ x: x + (Math.random() - 0.5) * 20, y: y + (Math.random() - 0.5) * 30,
        vx: dir * (80 + Math.random() * 160), vy: -30 - Math.random() * 90,
        life: 0.35 + Math.random() * 0.3, size: 6 + Math.random() * 8,
        color: Math.random() < 0.5 ? '255,140,60' : '255,210,120',
        kind: 'ember', drag: 0.9, grav: -60 });
    }
  }

  draw(ctx, quality = 'high') {
    const max = quality === 'low' ? 140 : quality === 'medium' ? 260 : 420;
    let drawn = 0;
    for (const p of this.items) {
      if (!p.active || drawn >= max) continue;
      const t = Math.max(0, p.life / p.maxLife);
      const a = p.kind === 'ring' ? t : Math.min(1, t * 1.6) * p.alpha;
      ctx.globalAlpha = a;
      switch (p.kind) {
        case 'spark':
          ctx.strokeStyle = `rgba(${p.color},1)`;
          ctx.lineWidth = p.size * 0.7;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
          ctx.stroke();
          break;
        case 'slash': {
          const grow = p.size * (1.55 - t * 0.55);
          ctx.strokeStyle = `rgba(${p.color},${(t * 0.9).toFixed(3)})`;
          ctx.lineWidth = 2 + 5 * t;
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, grow, grow * 0.5, p.rot || 0, -0.95, 0.95);
          ctx.stroke();
          break;
        }
        case 'ring':
          ctx.strokeStyle = `rgba(${p.color},${(t * 0.8).toFixed(3)})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (1.6 - t * 0.6), 0, Math.PI * 2);
          ctx.stroke();
          break;
        case 'puff':
          ctx.fillStyle = `rgba(${p.color},${(t * 0.4).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (1.4 - t * 0.5), 0, Math.PI * 2);
          ctx.fill();
          break;
        case 'ember':
          ctx.fillStyle = `rgba(${p.color},${a.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * t + 0.6, 0, Math.PI * 2);
          ctx.fill();
          break;
        case 'shadow':
          ctx.fillStyle = `rgba(${p.color},${(t * 0.75).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (0.5 + t * 0.5), 0, Math.PI * 2);
          ctx.fill();
          break;
        case 'snow':
          ctx.fillStyle = `rgba(${p.color},${(0.5 + t * 0.4).toFixed(3)})`;
          ctx.fillRect(p.x, p.y, p.size, p.size);
          break;
        default:
          ctx.fillStyle = `rgba(${p.color},${a.toFixed(3)})`;
          ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
      drawn++;
    }
    ctx.globalAlpha = 1;
  }
}

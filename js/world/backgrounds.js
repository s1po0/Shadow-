/* Cinematic procedural parallax backgrounds: 5 cached layers
   (sky, far ridges, mid scenery, near ground fog, foreground frame),
   aerial-perspective haze, moon + god rays, weather, vignette. */

const PALETTES = {
  prologue: {
    sky0: '#12070a', sky1: '#31101c', sky2: '#5a1e14', horizon: '#8a3418',
    farBack: '#3a1a22', far: '#241016', mid: '#170a0e', near: '#0c0508',
    glow: '#ff7a2f', ground: '#120a08', haze: '#5a2418', moon: '#ffc9a0',
    star: false, ray: true,
  },
  act1: {
    sky0: '#180a10', sky1: '#421018', sky2: '#7a2414', horizon: '#b04a1e',
    farBack: '#4a1c26', far: '#2e1016', mid: '#1c0a10', near: '#10060a',
    glow: '#ff5a3c', ground: '#180c0a', haze: '#6a2a1a', moon: '#ffb090',
    star: false, ray: true,
  },
  act2: {
    sky0: '#060a14', sky1: '#12203a', sky2: '#2c4a6e', horizon: '#7fa8cc',
    farBack: '#33506e', far: '#1c2c44', mid: '#101c2c', near: '#0a141d',
    glow: '#9adcff', ground: '#dfe9f2', haze: '#8fb4d8', moon: '#eaf6ff',
    star: true, ray: false,
  },
  act3: {
    sky0: '#03040c', sky1: '#0a0e24', sky2: '#141a44', horizon: '#2a3a7a',
    farBack: '#141a3a', far: '#0b1024', mid: '#080c1a', near: '#05060f',
    glow: '#6bffce', ground: '#0a0c16', haze: '#1e2a55', moon: '#9adcff',
    star: true, ray: false,
  },
  act4: {
    sky0: '#0e0705', sky1: '#2c1208', sky2: '#5a2410', horizon: '#a05420',
    farBack: '#3c1e10', far: '#2a120a', mid: '#1a0c06', near: '#0e0704',
    glow: '#ff9a3d', ground: '#160b06', haze: '#6a3418', moon: '#ffc27a',
    star: false, ray: true,
  },
  act5: {
    sky0: '#0c0a06', sky1: '#241c0c', sky2: '#4a3a1a', horizon: '#a08848',
    farBack: '#3c3018', far: '#2c2210', mid: '#1c160a', near: '#100c06',
    glow: '#ffd76a', ground: '#1a140a', haze: '#6a5a30', moon: '#ffe9a8',
    star: true, ray: true,
  },
  act6: {
    sky0: '#040604', sky1: '#0e160c', sky2: '#1c2a16', horizon: '#3a5a2a',
    farBack: '#182216', far: '#121a0c', mid: '#0c1208', near: '#070a05',
    glow: '#b6ff4a', ground: '#0c1008', haze: '#2a3a22', moon: '#d8ffae',
    star: false, ray: false,
  },
};

function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

/* ---------- shape helpers (all wrap-safe: drawn at x, x-w, x+w) ---------- */
function wrapped(g, w, x, fn) {
  fn(x); fn(x - w); fn(x + w);
}

function pine(g, x, yBase, hgt, wid, color) {
  g.fillStyle = color;
  g.fillRect(x - 2, yBase - hgt * 0.12, 4, hgt * 0.14);
  for (let i = 0; i < 3; i++) {
    const ty = yBase - hgt * (0.1 + i * 0.26);
    const tw = wid * (1 - i * 0.24);
    g.beginPath();
    g.moveTo(x, ty - hgt * 0.34);
    g.lineTo(x - tw / 2, ty);
    g.lineTo(x + tw / 2, ty);
    g.closePath();
    g.fill();
  }
}

function deadTree(g, x, yBase, hgt, color) {
  g.strokeStyle = color;
  g.lineCap = 'round';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(x, yBase);
  g.quadraticCurveTo(x + 6, yBase - hgt * 0.55, x - 4, yBase - hgt);
  g.stroke();
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(x + 2, yBase - hgt * 0.55);
  g.quadraticCurveTo(x + 26, yBase - hgt * 0.7, x + 40, yBase - hgt * 0.92);
  g.moveTo(x, yBase - hgt * 0.75);
  g.quadraticCurveTo(x - 22, yBase - hgt * 0.84, x - 34, yBase - hgt);
  g.stroke();
}

function pagoda(g, x, yBase, s, color) {
  g.fillStyle = color;
  g.fillRect(x - 14 * s, yBase - 60 * s, 28 * s, 60 * s);
  for (let i = 0; i < 3; i++) {
    const y = yBase - (52 + i * 26) * s;
    const halfW = (34 - i * 7) * s;
    g.beginPath();
    g.moveTo(x - halfW, y);
    g.quadraticCurveTo(x - halfW * 0.6, y - 7 * s, x, y - 12 * s);
    g.quadraticCurveTo(x + halfW * 0.6, y - 7 * s, x + halfW, y);
    g.quadraticCurveTo(x, y + 5 * s, x - halfW, y);
    g.closePath();
    g.fill();
    g.fillRect(x - 10 * s, y - 12 * s, 20 * s, 13 * s);
  }
  g.beginPath();
  g.moveTo(x, yBase - 60 * s - 78 * s);
  g.lineTo(x - 4 * s, yBase - 60 * s - 66 * s);
  g.lineTo(x + 4 * s, yBase - 60 * s - 66 * s);
  g.closePath();
  g.fill();
}

function column(g, x, yBase, hgt, color) {
  g.fillStyle = color;
  g.fillRect(x - 11, yBase - hgt, 22, hgt);
  g.fillRect(x - 16, yBase - hgt - 10, 32, 10);
  g.fillRect(x - 15, yBase - 12, 30, 12);
  // crack chip
  g.clearRect(x + 2, yBase - hgt * 0.7, 8, 14);
}

function crystalSpike(g, x, yBase, hgt, wid, color, glow) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(x, yBase - hgt);
  g.lineTo(x - wid * 0.3, yBase);
  g.lineTo(x + wid * 0.3, yBase);
  g.closePath();
  g.fill();
  g.globalAlpha = 0.4;
  g.fillStyle = glow;
  g.beginPath();
  g.moveTo(x, yBase - hgt * 0.82);
  g.lineTo(x - wid * 0.09, yBase - hgt * 0.06);
  g.lineTo(x + wid * 0.09, yBase - hgt * 0.06);
  g.closePath();
  g.fill();
  g.globalAlpha = 1;
}

/* seamless ridge: points evenly spaced over [0, w], last y == first y */
function ridge(g, w, h, baseY, amp, seed, color, step = 80) {
  const n = Math.max(6, Math.round(w / step));
  const ys = [];
  for (let i = 0; i < n; i++) {
    ys.push(baseY - amp * (0.15 + hash(i * 7.3 + seed) * 0.85));
  }
  ys.push(ys[0]);
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(0, h + 10);
  g.lineTo(0, ys[0]);
  for (let i = 1; i <= n; i++) g.lineTo((i * w) / n, ys[i]);
  g.lineTo(w, h + 10);
  g.closePath();
  g.fill();
}

/* ---------- layer builders ---------- */
function buildLayer(kind, pal, w, h, seed) {
  const c = makeCanvas(w, h);
  const g = c.getContext('2d');
  const rnd = (i) => hash(i * 13.7 + seed * 31.1);

  if (kind === 'sky') {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, pal.sky0);
    grd.addColorStop(0.45, pal.sky1);
    grd.addColorStop(0.78, pal.sky2);
    grd.addColorStop(1, pal.horizon);
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);

    // stars
    if (pal.star) {
      for (let i = 0; i < 130; i++) {
        const x = rnd(i) * w;
        const y = rnd(i + 500) * h * 0.55;
        const a = 0.25 + rnd(i + 900) * 0.7;
        const s = rnd(i + 1300) > 0.9 ? 2 : 1;
        g.globalAlpha = a;
        g.fillStyle = '#eef4ff';
        g.fillRect(x, y, s, s);
      }
      g.globalAlpha = 1;
    }

    // moon / sun with halo
    const mx = w * (0.6 + rnd(2) * 0.2), my = h * (0.2 + rnd(3) * 0.12);
    const halo = g.createRadialGradient(mx, my, 6, mx, my, 190);
    halo.addColorStop(0, pal.moon + 'cc');
    halo.addColorStop(0.25, pal.moon + '44');
    halo.addColorStop(1, 'transparent');
    g.fillStyle = halo;
    g.fillRect(mx - 200, my - 200, 400, 400);
    g.fillStyle = pal.moon;
    g.beginPath();
    g.arc(mx, my, 42, 0, Math.PI * 2);
    g.fill();
    // craters / shading
    g.globalAlpha = 0.16;
    g.fillStyle = '#000';
    g.beginPath(); g.arc(mx - 14, my - 8, 12, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(mx + 12, my + 14, 9, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(mx + 18, my - 16, 6, 0, Math.PI * 2); g.fill();
    g.globalAlpha = 1;

    // god rays fanning from the moon
    if (pal.ray) {
      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i++) {
        const spread = -0.9 + i * 0.36 + rnd(i + 70) * 0.12;
        const len = h * 1.15;
        const rw = 26 + rnd(i + 80) * 46;
        g.globalAlpha = 0.05 + rnd(i + 90) * 0.05;
        g.fillStyle = pal.moon;
        g.beginPath();
        g.moveTo(mx, my);
        g.lineTo(mx + Math.cos(spread + 1.1) * len - rw, my + Math.sin(spread + 1.1) * len);
        g.lineTo(mx + Math.cos(spread + 1.1) * len + rw, my + Math.sin(spread + 1.1) * len);
        g.closePath();
        g.fill();
      }
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = 1;
    }

    // backlight glow behind the fighters
    const rg = g.createRadialGradient(w * 0.5, h * 0.86, 10, w * 0.5, h * 0.86, h * 0.7);
    rg.addColorStop(0, pal.glow + '55');
    rg.addColorStop(0.4, pal.glow + '22');
    rg.addColorStop(1, 'transparent');
    g.fillStyle = rg;
    g.fillRect(0, 0, w, h);
    return c;
  }

  if (kind === 'far') {
    // aerial perspective: back ridge hazier, front ridge darker
    ridge(g, w, h, h * 0.42, h * 0.16, seed, pal.farBack, 96);
    // distant temples on the back ridge
    pagoda(g, w * 0.24, h * 0.44, 0.7, pal.farBack);
    pagoda(g, w * 0.71, h * 0.43, 0.5, pal.farBack);
    ridge(g, w, h, h * 0.56, h * 0.15, seed + 4, pal.far, 72);
    // haze veil over the far band
    const hz = g.createLinearGradient(0, h * 0.3, 0, h * 0.66);
    hz.addColorStop(0, 'transparent');
    hz.addColorStop(0.7, pal.haze + '55');
    hz.addColorStop(1, pal.haze + '22');
    g.fillStyle = hz;
    g.fillRect(0, h * 0.3, w, h * 0.4);
    return c;
  }

  if (kind === 'mid') {
    const type = seed % 4;
    const base = h * 0.86;
    for (let i = 0; i < 24; i++) {
      const x = rnd(i * 3 + 1) * w;
      const scale = 0.7 + rnd(i * 5 + 2) * 0.9;
      wrapped(g, w, x, (xx) => {
        if (type === 0) deadTree(g, xx, base, 130 * scale, pal.mid);
        else if (type === 1) pine(g, xx, base, 170 * scale, 74 * scale, pal.mid);
        else if (type === 2) {
          if (i % 3 === 0) pagoda(g, xx, base, scale * 0.9, pal.mid);
          else if (i % 3 === 1) column(g, xx, base, 120 * scale, pal.mid);
          else deadTree(g, xx, base, 110 * scale, pal.mid);
        } else crystalSpike(g, xx, base, 150 * scale, 70 * scale, pal.mid, pal.glow);
      });
    }
    // low fog veil separating mid from near
    const fg = g.createLinearGradient(0, h * 0.6, 0, h);
    fg.addColorStop(0, 'transparent');
    fg.addColorStop(1, pal.haze + '66');
    g.fillStyle = fg;
    g.fillRect(0, h * 0.6, w, h * 0.4);
    return c;
  }

  if (kind === 'near') {
    // rocks + reeds hugging the bottom
    g.fillStyle = pal.near;
    for (let i = 0; i < 20; i++) {
      const x = rnd(i * 11 + 5) * w;
      const bw = 46 + rnd(i * 13 + 6) * 110;
      const bh = 26 + rnd(i * 17 + 7) * 54;
      wrapped(g, w, x, (xx) => {
        g.beginPath();
        g.ellipse(xx, h - 8, bw, bh, 0, Math.PI, Math.PI * 2);
        g.fill();
      });
    }
    g.strokeStyle = pal.near;
    g.lineCap = 'round';
    for (let i = 0; i < 46; i++) {
      const x = rnd(i * 19 + 21) * w;
      const hgt = 26 + rnd(i * 23 + 22) * 46;
      wrapped(g, w, x, (xx) => {
        g.lineWidth = 2.4;
        g.beginPath();
        g.moveTo(xx, h);
        g.quadraticCurveTo(xx + 5, h - hgt * 0.6, xx + 12, h - hgt);
        g.stroke();
      });
    }
    const fg = g.createLinearGradient(0, h * 0.68, 0, h);
    fg.addColorStop(0, 'transparent');
    fg.addColorStop(1, pal.near + 'ee');
    g.fillStyle = fg;
    g.fillRect(0, h * 0.68, w, h * 0.32);
    return c;
  }

  // fg: foreground frame — hanging branches top, grass blades bottom
  g.clearRect(0, 0, w, h);
  g.strokeStyle = '#030306';
  g.fillStyle = '#030306';
  g.lineCap = 'round';
  const branch = (x0, y0, dir) => {
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(x0, y0);
    g.quadraticCurveTo(x0 + 90 * dir, y0 + 46, x0 + 190 * dir, y0 + 64);
    g.stroke();
    for (let i = 1; i <= 6; i++) {
      const t = i / 7;
      const bx = x0 + 190 * dir * t;
      const by = y0 + (46 * 2 * t * (1 - t) + 64 * t * t) * 0.9;
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(bx, by);
      g.quadraticCurveTo(bx + 26 * dir, by + 34, bx + 14 * dir, by + 62);
      g.stroke();
      // needle clusters
      g.beginPath();
      g.ellipse(bx + 16 * dir, by + 56, 26, 9, 0.5 * dir, 0, Math.PI * 2);
      g.fill();
    }
  };
  branch(w * 0.04, -8, 1);
  branch(w * 0.96, -14, -1);
  for (let i = 0; i < 40; i++) {
    const x = rnd(i * 29 + 41) * w;
    const hgt = 16 + rnd(i * 31 + 42) * 34;
    wrapped(g, w, x, (xx) => {
      g.lineWidth = 2.6;
      g.beginPath();
      g.moveTo(xx, h + 4);
      g.quadraticCurveTo(xx + 4, h - hgt * 0.5, xx + 10, h - hgt);
      g.stroke();
    });
  }
  return c;
}

export class Background {
  constructor(arenaId) {
    this.id = arenaId;
    this.pal = PALETTES[arenaId] || PALETTES.prologue;
    this.layers = [];
    this.w = 1600;
    this.h = 720;
    this.ambientT = 0;
    this.lightningT = 3 + Math.random() * 5;
    this.flash = 0;
    this._build('high');
  }

  _build(quality) {
    const w = quality === 'low' ? 1200 : 1600;
    const h = this.h;
    const s = this.id.length;
    this.layers = [
      { img: buildLayer('sky', this.pal, w, h, s), speed: 0.04, y: 0, fog: 0.5 },
      { img: buildLayer('far', this.pal, w, h, s + 3), speed: 0.15, y: -24 },
      { img: buildLayer('mid', this.pal, w, h, s + 7), speed: 0.36, y: -6, fog: 0.72 },
      { img: buildLayer('near', this.pal, w, h, s + 11), speed: 0.72, y: 34 },
      { img: buildLayer('fg', this.pal, w, h, s + 17), speed: 1.25, y: -30 },
    ];
    this.w = w;
  }

  setQuality(q) { this._build(q); }

  /* parallax draw; camX/camY world units, called in screen space */
  draw(ctx, camX, camY, viewW, viewH, dt) {
    this.ambientT += dt;
    const pal = this.pal;
    const scale = Math.min(viewW / 1280, viewH / 720);
    const designW = viewW / scale;
    for (let li = 0; li < this.layers.length; li++) {
      const L = this.layers[li];
      const ox = -camX * L.speed;
      const tileW = this.w;
      let start = ((ox % tileW) + tileW) % tileW - tileW;
      const yOff = L.y - camY * L.speed * 0.3;
      for (let x = start; x < designW; x += tileW) {
        ctx.drawImage(L.img, x, yOff, tileW, this.h);
      }
      // haze band after sky and after mid: depth separation
      if (L.fog) {
        const y = this.h * L.fog + yOff * 0.4;
        const hz = ctx.createLinearGradient(0, y - 70, 0, y + 90);
        hz.addColorStop(0, 'transparent');
        hz.addColorStop(0.5, pal.haze + '3a');
        hz.addColorStop(1, 'transparent');
        ctx.fillStyle = hz;
        ctx.fillRect(0, y - 70, designW, 160);
      }
    }
    this._weather(ctx, camX, viewW, viewH, dt);
    // lightning flash (act2/act6)
    if (this.id === 'act2' || this.id === 'act6') {
      this.lightningT -= dt;
      if (this.lightningT <= 0) {
        this.flash = 1;
        this.lightningT = 3.5 + Math.random() * 6;
      }
      if (this.flash > 0) {
        this.flash -= dt * 4;
        ctx.globalAlpha = Math.max(0, this.flash) * 0.35;
        ctx.fillStyle = '#dfeaff';
        ctx.fillRect(0, 0, viewW, viewH);
        ctx.globalAlpha = 1;
      }
    }
  }

  _weather(ctx, camX, viewW, viewH, dt) {
    const id = this.id;
    if (id === 'act2') {
      ctx.strokeStyle = 'rgba(235,245,255,0.35)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 46; i++) {
        const t = (this.ambientT * (60 + (i * 13) % 50) + i * 97) % (viewH + 40);
        const x = ((i * 173 + this.ambientT * -40) % (viewW + 40)) - 20;
        ctx.beginPath();
        ctx.moveTo(x, t);
        ctx.lineTo(x - 6, t + 12);
        ctx.stroke();
      }
    } else if (id === 'act1' || id === 'prologue' || id === 'act4') {
      ctx.fillStyle = 'rgba(255,150,70,0.5)';
      for (let i = 0; i < 30; i++) {
        const t = (this.ambientT * (20 + (i * 7) % 26) + i * 71) % (viewH + 60);
        const x = ((i * 211 + Math.sin(this.ambientT + i) * 30) % (viewW + 40)) - 20;
        const y = viewH + 30 - t;
        const s = 1.5 + (i % 3);
        ctx.globalAlpha = 0.25 + 0.4 * Math.abs(Math.sin(this.ambientT * 2 + i));
        ctx.fillRect(x, y, s, s);
      }
      ctx.globalAlpha = 1;
    } else if (id === 'act3') {
      for (let i = 0; i < 24; i++) {
        const x = ((i * 197) % viewW);
        const y = viewH * 0.35 + ((i * 83) % (viewH * 0.6));
        const a = 0.2 + 0.3 * Math.abs(Math.sin(this.ambientT * 1.4 + i));
        ctx.fillStyle = `rgba(107,255,206,${a.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(x, y, 2 + (i % 3), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (id === 'act5') {
      ctx.globalAlpha = 0.08 + 0.05 * Math.sin(this.ambientT * 2);
      const grd = ctx.createLinearGradient(0, 0, viewW, viewH);
      grd.addColorStop(0, 'transparent');
      grd.addColorStop(0.5, '#ffd76a');
      grd.addColorStop(1, 'transparent');
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.globalAlpha = 1;
    } else if (id === 'act6') {
      ctx.strokeStyle = 'rgba(160,220,120,0.3)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 52; i++) {
        const t = (this.ambientT * 340 + i * 97) % (viewH + 60);
        const x = ((i * 149 + this.ambientT * -90) % (viewW + 40)) - 20;
        ctx.beginPath();
        ctx.moveTo(x, t);
        ctx.lineTo(x - 10, t + 18);
        ctx.stroke();
      }
    }
  }

  /* vignette + cool cinematic grade in screen space */
  drawVignette(ctx, viewW, viewH) {
    const g = ctx.createRadialGradient(viewW / 2, viewH / 2, viewH * 0.34, viewW / 2, viewH / 2, viewH * 0.9);
    g.addColorStop(0, 'transparent');
    g.addColorStop(1, 'rgba(0,0,0,0.62)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, viewW, viewH);
  }
}

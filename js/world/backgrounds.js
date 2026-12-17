/* Procedural parallax backgrounds per act: 4-5 cached layers,
   animated details (embers, snow, lightning, torches), backlight + vignette. */

const PALETTES = {
  prologue: { sky0: '#1a0b08', sky1: '#3d1408', far: '#241014', mid: '#180a0c', near: '#0d0608', glow: '#ff7a2f', ground: '#120a08' },
  act1: { sky0: '#2a0e12', sky1: '#6b1f10', far: '#33121a', mid: '#200a10', near: '#12060a', glow: '#ff5a3c', ground: '#180c0a' },
  act2: { sky0: '#0c1420', sky1: '#27405c', far: '#1c2c44', mid: '#12202f', near: '#0a141d', glow: '#9adcff', ground: '#dfe9f2' },
  act3: { sky0: '#05060e', sky1: '#101430', far: '#0b1024', mid: '#080c1a', near: '#05060f', glow: '#6bffce', ground: '#0a0c16' },
  act4: { sky0: '#180a06', sky1: '#4a1c08', far: '#2a120a', mid: '#1a0c06', near: '#0e0704', glow: '#ff9a3d', ground: '#160b06' },
  act5: { sky0: '#14100a', sky1: '#3c2e14', far: '#2c2210', mid: '#1c160a', near: '#100c06', glow: '#ffd76a', ground: '#1a140a' },
  act6: { sky0: '#080a08', sky1: '#1c2410', far: '#121a0c', mid: '#0c1208', near: '#070a05', glow: '#b6ff4a', ground: '#0c1008' },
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

/* build one cached layer */
function buildLayer(kind, pal, w, h, seed) {
  const c = makeCanvas(w, h);
  const g = c.getContext('2d');
  if (kind === 'sky') {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, pal.sky0);
    grd.addColorStop(1, pal.sky1);
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
    // backlight glow behind fighters
    const rg = g.createRadialGradient(w * 0.5, h * 0.72, 20, w * 0.5, h * 0.72, h * 0.75);
    rg.addColorStop(0, pal.glow + 'cc');
    rg.addColorStop(0.35, pal.glow + '44');
    rg.addColorStop(1, 'transparent');
    g.fillStyle = rg;
    g.fillRect(0, 0, w, h);
    // dim sun / moon for some acts
    if (seed % 2 === 0) {
      g.globalAlpha = 0.5;
      g.fillStyle = pal.glow;
      g.beginPath();
      g.arc(w * 0.7, h * 0.3, 34, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 1;
    }
    return c;
  }
  if (kind === 'far') {
    g.fillStyle = pal.far;
    g.beginPath();
    g.moveTo(0, h);
    let x = 0;
    let y = h * 0.55;
    while (x < w) {
      const nx = x + 60 + hash(x + seed) * 120;
      const ny = h * 0.3 + hash(x * 3 + seed) * h * 0.4;
      g.quadraticCurveTo((x + nx) / 2, Math.min(y, ny) - 40, nx, ny);
      x = nx; y = ny;
    }
    g.lineTo(w, h);
    g.closePath();
    g.fill();
    return c;
  }
  if (kind === 'mid') {
    g.fillStyle = pal.mid;
    // ruins / trees / towers depending on act
    const type = seed % 4;
    for (let i = 0; i < 14; i++) {
      const bx = hash(i + seed * 7) * w;
      const bw = 30 + hash(i * 3 + seed) * 70;
      const bh = 70 + hash(i * 5 + seed) * 160;
      const by = h - bh * 0.6;
      if (type === 0) { // burnt trees
        g.fillRect(bx, by, 6, bh);
        g.beginPath();
        g.moveTo(bx + 3, by + 20);
        g.lineTo(bx - 20, by + 4);
        g.moveTo(bx + 3, by + 40);
        g.lineTo(bx + 26, by + 18);
        g.lineWidth = 4;
        g.strokeStyle = pal.mid;
        g.stroke();
      } else if (type === 1) { // pines (snow)
        g.beginPath();
        g.moveTo(bx, by - bh * 0.5);
        g.lineTo(bx - bw / 2, by + bh * 0.4);
        g.lineTo(bx + bw / 2, by + bh * 0.4);
        g.closePath();
        g.fill();
      } else if (type === 2) { // towers
        g.fillRect(bx, by - bh * 0.3, bw * 0.5, bh);
        g.fillRect(bx - 4, by - bh * 0.36, bw * 0.5 + 8, 12);
      } else { // crystals / spikes
        g.beginPath();
        g.moveTo(bx, by - bh * 0.55);
        g.lineTo(bx - bw * 0.3, by + bh * 0.3);
        g.lineTo(bx + bw * 0.3, by + bh * 0.3);
        g.closePath();
        g.fill();
        g.globalAlpha = 0.35;
        g.fillStyle = pal.glow;
        g.beginPath();
        g.moveTo(bx, by - bh * 0.45);
        g.lineTo(bx - bw * 0.1, by + bh * 0.2);
        g.lineTo(bx + bw * 0.1, by + bh * 0.2);
        g.closePath();
        g.fill();
        g.globalAlpha = 1;
        g.fillStyle = pal.mid;
      }
    }
    return c;
  }
  // near: fog band + rocks
  g.fillStyle = pal.near;
  for (let i = 0; i < 18; i++) {
    const bx = hash(i * 11 + seed) * w;
    const bw = 40 + hash(i * 13 + seed) * 90;
    const bh = 24 + hash(i * 17 + seed) * 46;
    g.beginPath();
    g.ellipse(bx, h - 10, bw, bh, 0, Math.PI, Math.PI * 2);
    g.fill();
  }
  const fg = g.createLinearGradient(0, h * 0.7, 0, h);
  fg.addColorStop(0, 'transparent');
  fg.addColorStop(1, pal.near + 'dd');
  g.fillStyle = fg;
  g.fillRect(0, h * 0.7, w, h * 0.3);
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
    const w = quality === 'low' ? 1200 : this.w;
    const h = this.h;
    this.layers = [
      { img: buildLayer('sky', this.pal, w, h, this.id.length), speed: 0.04, y: 0 },
      { img: buildLayer('far', this.pal, w, h, this.id.length + 3), speed: 0.14, y: -40 },
      { img: buildLayer('mid', this.pal, w, h, this.id.length + 7), speed: 0.34, y: -10 },
      { img: buildLayer('near', this.pal, w, h, this.id.length + 11), speed: 0.7, y: 40 },
    ];
    this.w = w;
  }

  setQuality(q) { this._build(q); }

  /* parallax draw; camX in world units, groundY world y of the floor line */
  draw(ctx, camX, camY, viewW, viewH, dt) {
    this.ambientT += dt;
    const pal = this.pal;
    for (const L of this.layers) {
      const ox = -camX * L.speed;
      const tileW = this.w;
      let start = ((ox % tileW) + tileW) % tileW - tileW;
      const yOff = L.y - camY * L.speed * 0.3;
      for (let x = start; x < viewW / (Math.min(viewW / 1280, viewH / 720)); x += tileW) {
        // draw in screen space before camera transform is applied — caller uses identity
        ctx.drawImage(L.img, x, yOff, tileW, this.h);
      }
    }
    // weather details
    this._weather(ctx, camX, viewW, viewH, dt);
    // lightning flash (act2/6)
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
      // snow handled by particles in fight; draw simple streaks here
      ctx.strokeStyle = 'rgba(235,245,255,0.35)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 40; i++) {
        const t = (this.ambientT * (60 + (i * 13) % 50) + i * 97) % (viewH + 40);
        const x = ((i * 173 + this.ambientT * -40) % (viewW + 40)) - 20;
        ctx.beginPath();
        ctx.moveTo(x, t);
        ctx.lineTo(x - 6, t + 12);
        ctx.stroke();
      }
    } else if (id === 'act1' || id === 'prologue' || id === 'act4') {
      // floating embers (drawn as tiny dots; heavy ones via particles)
      ctx.fillStyle = 'rgba(255,150,70,0.5)';
      for (let i = 0; i < 26; i++) {
        const t = (this.ambientT * (20 + (i * 7) % 26) + i * 71) % (viewH + 60);
        const x = ((i * 211 + Math.sin(this.ambientT + i) * 30) % (viewW + 40)) - 20;
        const y = viewH + 30 - t;
        const s = 1.5 + (i % 3);
        ctx.globalAlpha = 0.25 + 0.4 * Math.abs(Math.sin(this.ambientT * 2 + i));
        ctx.fillRect(x, y, s, s);
      }
      ctx.globalAlpha = 1;
    } else if (id === 'act3') {
      // glowing crystal specks
      for (let i = 0; i < 20; i++) {
        const x = ((i * 197) % viewW);
        const y = viewH * 0.35 + ((i * 83) % (viewH * 0.6));
        const a = 0.2 + 0.3 * Math.abs(Math.sin(this.ambientT * 1.4 + i));
        ctx.fillStyle = `rgba(107,255,206,${a.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(x, y, 2 + (i % 3), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (id === 'act5') {
      // mirror shimmer
      ctx.globalAlpha = 0.08 + 0.05 * Math.sin(this.ambientT * 2);
      const grd = ctx.createLinearGradient(0, 0, viewW, viewH);
      grd.addColorStop(0, 'transparent');
      grd.addColorStop(0.5, '#ffd76a');
      grd.addColorStop(1, 'transparent');
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.globalAlpha = 1;
    } else if (id === 'act6') {
      // storm rain
      ctx.strokeStyle = 'rgba(160,220,120,0.3)';
      ctx.lineWidth = 1.2;
      for (let i = 0; i < 46; i++) {
        const t = (this.ambientT * 340 + i * 97) % (viewH + 60);
        const x = ((i * 149 + this.ambientT * -90) % (viewW + 40)) - 20;
        ctx.beginPath();
        ctx.moveTo(x, t);
        ctx.lineTo(x - 10, t + 18);
        ctx.stroke();
      }
    }
  }

  /* vignette in screen space */
  drawVignette(ctx, viewW, viewH) {
    const g = ctx.createRadialGradient(viewW / 2, viewH / 2, viewH * 0.32, viewW / 2, viewH / 2, viewH * 0.85);
    g.addColorStop(0, 'transparent');
    g.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, viewW, viewH);
  }
}

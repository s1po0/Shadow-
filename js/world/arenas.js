/* Arena definitions: bounds, ground rendering, torch positions, reflections. */

export const ARENAS = {
  prologue: { id: 'prologue', width: 1500, groundY: 0, torches: [-420, 420], surface: 'stone', pit: false },
  act1: { id: 'act1', width: 1560, groundY: 0, torches: [-500, -160, 220, 540], surface: 'ash', pit: false },
  act2: { id: 'act2', width: 1600, groundY: 0, torches: [-480, 480], surface: 'snow', pit: false },
  act3: { id: 'act3', width: 1520, groundY: 0, torches: [-520, -140, 180, 520], surface: 'stone', pit: false },
  act4: { id: 'act4', width: 1640, groundY: 0, torches: [-560, -200, 200, 560], surface: 'metal', pit: false },
  act5: { id: 'act5', width: 1700, groundY: 0, torches: [-540, 0, 540], surface: 'marble', pit: false },
  act6: { id: 'act6', width: 1760, groundY: 0, torches: [-600, -220, 220, 600], surface: 'stone', pit: false },
  duel: { id: 'duel', width: 1500, groundY: 0, torches: [-460, 460], surface: 'ash', pit: false },
  survival: { id: 'act4', width: 1640, groundY: 0, torches: [-560, 0, 560], surface: 'metal', pit: false },
  training: { id: 'prologue', width: 1400, groundY: 0, torches: [-400, 400], surface: 'stone', pit: false },
};

export function getArena(id) {
  return ARENAS[id] || ARENAS.prologue;
}

const GROUND_COLORS = {
  ash: ['#1c1210', '#2a1a14', '#3a241a'],
  snow: ['#c9d6e2', '#e8f0f7', '#aebfd0'],
  stone: ['#14141c', '#1e1e28', '#282834'],
  metal: ['#181410', '#24201a', '#302820'],
  marble: ['#241e12', '#342c1a', '#443a24'],
};

/* ground plane + reflections, drawn in WORLD space */
export function drawGround(ctx, arena, camX, viewHalfW) {
  const cols = GROUND_COLORS[arena.surface] || GROUND_COLORS.stone;
  const gy = arena.groundY;
  const x0 = camX - viewHalfW - 120;
  const x1 = camX + viewHalfW + 120;
  const grd = ctx.createLinearGradient(0, gy, 0, gy + 240);
  grd.addColorStop(0, cols[1]);
  grd.addColorStop(0.25, cols[0]);
  grd.addColorStop(1, '#05050a');
  ctx.fillStyle = grd;
  ctx.fillRect(x0, gy, x1 - x0, 400);
  // surface line highlight
  ctx.fillStyle = cols[2];
  ctx.globalAlpha = 0.7;
  ctx.fillRect(x0, gy - 3, x1 - x0, 4);
  ctx.globalAlpha = 0.25;
  ctx.fillRect(x0, gy, x1 - x0, 10);
  ctx.globalAlpha = 1;
  // texture cracks / planks
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 2;
  const step = 140;
  const start = Math.floor(x0 / step) * step;
  for (let x = start; x < x1; x += step) {
    ctx.beginPath();
    ctx.moveTo(x + 20, gy + 6);
    ctx.lineTo(x + 70, gy + 30);
    ctx.lineTo(x + 40, gy + 70);
    ctx.stroke();
  }
  if (arena.surface === 'snow') {
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (let x = start; x < x1; x += 90) {
      ctx.fillRect(x + 10, gy + 2, 60, 3);
    }
  }
}

export function drawTorches(ctx, arena, time) {
  for (let i = 0; i < arena.torches.length; i++) {
    const tx = arena.torches[i];
    const flick = 0.75 + Math.sin(time * 9 + i * 2.4) * 0.15 + Math.sin(time * 23 + i) * 0.1;
    // pole
    ctx.fillStyle = '#0b0b12';
    ctx.fillRect(tx - 4, -150, 8, 150);
    // flame glow
    const g = ctx.createRadialGradient(tx, -164, 4, tx, -164, 90 * flick);
    g.addColorStop(0, 'rgba(255,190,110,0.95)');
    g.addColorStop(0.3, 'rgba(255,120,50,0.45)');
    g.addColorStop(1, 'transparent');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(tx, -164, 90 * flick, 0, Math.PI * 2);
    ctx.fill();
    // flame body
    ctx.fillStyle = '#ffcf8a';
    ctx.beginPath();
    ctx.ellipse(tx, -166, 8 * flick, 16 * flick, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff7a2f';
    ctx.beginPath();
    ctx.ellipse(tx, -160, 6 * flick, 10 * flick, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/* soft ground shadow / reflection under a fighter */
export function drawFighterShadow(ctx, x, y, width, alpha = 0.45) {
  const g = ctx.createRadialGradient(x, y + 4, 2, x, y + 4, width);
  g.addColorStop(0, `rgba(0,0,0,${alpha})`);
  g.addColorStop(1, 'transparent');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(x, y + 4, width, width * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();
}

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
  // deep floor with a subtle sheen near the surface line
  const grd = ctx.createLinearGradient(0, gy, 0, gy + 260);
  grd.addColorStop(0, cols[2]);
  grd.addColorStop(0.06, cols[1]);
  grd.addColorStop(0.35, cols[0]);
  grd.addColorStop(1, '#040408');
  ctx.fillStyle = grd;
  ctx.fillRect(x0, gy, x1 - x0, 420);
  // wet sheen: soft vertical reflection band under the horizon
  const sheen = ctx.createLinearGradient(0, gy, 0, gy + 90);
  sheen.addColorStop(0, 'rgba(255,255,255,0.10)');
  sheen.addColorStop(1, 'transparent');
  ctx.fillStyle = sheen;
  ctx.fillRect(x0, gy + 3, x1 - x0, 90);
  // crisp surface line
  ctx.fillStyle = cols[2];
  ctx.globalAlpha = 0.85;
  ctx.fillRect(x0, gy - 2, x1 - x0, 3);
  ctx.globalAlpha = 1;
  // cracks; ember glow on hot surfaces
  const hot = arena.surface === 'ash' || arena.surface === 'metal';
  const step = 140;
  const start = Math.floor(x0 / step) * step;
  for (let x = start; x < x1; x += step) {
    const seed = Math.abs(Math.sin(x * 12.9898) * 43758.5453) % 1;
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + 20, gy + 6);
    ctx.lineTo(x + 70, gy + 30);
    ctx.lineTo(x + 40, gy + 70);
    ctx.stroke();
    if (hot && seed > 0.55) {
      ctx.strokeStyle = `rgba(255,110,40,${(0.16 + seed * 0.2).toFixed(2)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x + 24, gy + 10);
      ctx.lineTo(x + 64, gy + 32);
      ctx.stroke();
    }
  }
  if (arena.surface === 'snow') {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (let x = start; x < x1; x += 90) ctx.fillRect(x + 10, gy + 2, 60, 3);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let x = start; x < x1; x += 47) ctx.fillRect(x + 7, gy + 1, 3, 2);
  }
  if (arena.surface === 'marble') {
    ctx.strokeStyle = 'rgba(255,230,170,0.10)';
    ctx.lineWidth = 1.2;
    for (let x = start; x < x1; x += 210) {
      ctx.beginPath();
      ctx.moveTo(x, gy + 14);
      ctx.quadraticCurveTo(x + 60, gy + 44, x + 30, gy + 86);
      ctx.stroke();
    }
  }
  // ground mist hugging the floor line
  const mist = ctx.createLinearGradient(0, gy - 46, 0, gy + 26);
  mist.addColorStop(0, 'transparent');
  mist.addColorStop(1, 'rgba(160,170,200,0.10)');
  ctx.fillStyle = mist;
  ctx.fillRect(x0, gy - 46, x1 - x0, 72);
}

export function drawTorches(ctx, arena, time) {
  for (let i = 0; i < arena.torches.length; i++) {
    const tx = arena.torches[i];
    const flick = 0.75 + Math.sin(time * 9 + i * 2.4) * 0.15 + Math.sin(time * 23 + i) * 0.1;
    // warm pool of light on the floor
    const pool = ctx.createRadialGradient(tx, 6, 8, tx, 6, 190 * flick);
    pool.addColorStop(0, 'rgba(255,150,70,0.30)');
    pool.addColorStop(0.5, 'rgba(255,120,50,0.12)');
    pool.addColorStop(1, 'transparent');
    ctx.fillStyle = pool;
    ctx.beginPath();
    ctx.ellipse(tx, 6, 190 * flick, 58 * flick, 0, 0, Math.PI * 2);
    ctx.fill();
    // pole with bracket
    ctx.fillStyle = '#08080e';
    ctx.fillRect(tx - 4, -150, 8, 150);
    ctx.fillRect(tx - 12, -150, 24, 6);
    // flame glow
    const g = ctx.createRadialGradient(tx, -164, 4, tx, -164, 110 * flick);
    g.addColorStop(0, 'rgba(255,200,130,0.95)');
    g.addColorStop(0.25, 'rgba(255,130,55,0.5)');
    g.addColorStop(1, 'transparent');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(tx, -164, 110 * flick, 0, Math.PI * 2);
    ctx.fill();
    // flame body: outer + core
    ctx.fillStyle = '#ff9a4a';
    ctx.beginPath();
    ctx.ellipse(tx, -164, 9 * flick, 19 * flick, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe0b0';
    ctx.beginPath();
    ctx.ellipse(tx, -168, 4.5 * flick, 11 * flick, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff7a2f';
    ctx.beginPath();
    ctx.ellipse(tx, -158, 6 * flick, 10 * flick, 0, 0, Math.PI * 2);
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

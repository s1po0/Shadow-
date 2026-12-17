/* Campaign map: path of nodes per act (locked/unlocked/completed),
   act banners, rewards preview. */
import { t, getLang } from '../engine/i18n.js';
import { loadSave } from '../engine/save.js';
import { sfx } from '../engine/audio.js';
import { ACTS } from '../data/story.js';

let mapResizeHandler = null; // one listener across UI rebuilds

function el(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html !== undefined) e.innerHTML = html;
  return e;
}

const TYPE_ICON = { duel: '⚔', mini: '☠', gate: '⛨', boss: '👑', scene: '📜' };

export function buildMap(root, handlers) {
  const screen = el('div');
  screen.style.overflow = 'hidden';
  screen.innerHTML = `
    <canvas id="map-canvas"></canvas>
    <div class="act-banner" id="map-banner"></div>
    <div id="map-nodes"></div>
    <div class="btn-row" style="position:absolute;bottom:calc(12px + env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);z-index:3">
      <button class="btn small" id="map-prev">◀</button>
      <button class="btn primary small" id="map-back">${t('menu.back')}</button>
      <button class="btn small" id="map-next">▶</button>
    </div>
    <div class="panel" id="map-info" hidden style="position:absolute;bottom:70px;left:50%;transform:translateX(-50%);z-index:4;text-align:center;min-width:min(88vw,420px)">
      <h3 id="mi-name" style="margin:0 0 6px;color:#fff"></h3>
      <div class="hint" id="mi-reward"></div>
      <div class="btn-row" style="margin-top:10px">
        <button class="btn primary" id="mi-fight">${t('menu.play')}</button>
        <button class="btn small" id="mi-close">${t('menu.close')}</button>
      </div>
    </div>
  `;
  root.appendChild(screen);

  let actId = 0;
  let picked = null;
  const nodesWrap = screen.querySelector('#map-nodes');
  const banner = screen.querySelector('#map-banner');
  const info = screen.querySelector('#map-info');

  function actOf(id) { return ACTS.find((a) => a.id === id) || ACTS[0]; }

  function unlockedNodeIndex() {
    const save = loadSave();
    const flat = [];
    for (const act of ACTS) for (const n of act.nodes) flat.push(n);
    for (let i = 0; i < flat.length; i++) {
      const n = flat[i];
      if (n.type === 'scene') continue;
      if (!save.campaign.completed[n.id]) return i;
    }
    return flat.length - 1;
  }

  function isNodeOpen(node, flatIdx) {
    const save = loadSave();
    if (node.type === 'scene') return true;
    if (save.campaign.completed[node.id]) return true;
    // open if it's the first incomplete node overall
    return flatIdx === unlockedNodeIndex();
  }

  function flatNodes() {
    const out = [];
    for (const act of ACTS) for (const n of act.nodes) out.push({ ...n, actId: act.id });
    return out;
  }

  function render() {
    const save = loadSave();
    const act = actOf(actId);
    const lang = getLang();
    banner.textContent = actId === 0
      ? t('map.prologue')
      : `${t('map.act')} ${actId} — ${lang === 'ku' ? act.nameKu : act.nameEn}`;
    nodesWrap.innerHTML = '';
    const nodes = act.nodes;
    const W = screen.clientWidth || window.innerWidth;
    const H = screen.clientHeight || window.innerHeight;
    const n = nodes.length;
    nodes.forEach((node, i) => {
      const x = W * (0.12 + (i / Math.max(1, n - 1)) * 0.76);
      const y = H * 0.5 + Math.sin(i * 1.15 + actId) * H * 0.16;
      const flat = flatNodes();
      const flatIdx = flat.findIndex((f) => f.id === node.id);
      const open = isNodeOpen(node, flatIdx);
      const done = !!save.campaign.completed[node.id];
      const cls = 'map-node' +
        (node.type === 'boss' ? ' boss' : '') +
        (done ? ' done' : '') +
        (!open && !done ? ' locked' : '') +
        (open && !done && flatIdx === unlockedNodeIndex() ? ' current' : '');
      const b = el('button', cls, TYPE_ICON[node.type] || '⚔');
      b.style.left = x + 'px';
      b.style.top = y + 'px';
      b.title = lang === 'ku' ? node.nameKu : node.nameEn;
      b.addEventListener('click', () => {
        if (!open && !done) { sfx('uiBack'); return; }
        sfx('ui');
        picked = { ...node, actId: act.id, arena: act.arena, sceneKey: act.scene };
        screen.querySelector('#mi-name').textContent = lang === 'ku' ? node.nameKu : node.nameEn;
        screen.querySelector('#mi-reward').innerHTML =
          `${t('map.reward')}: 🪙${node.gold || 0} · ⭐${node.xp || 0}` +
          (node.scaleHp ? '' : '');
        info.hidden = false;
      });
      nodesWrap.appendChild(b);
    });
    // draw connecting path
    drawPath(act, nodes.length, W, H);
  }

  function drawPath(act, count, W, H) {
    const c = screen.querySelector('#map-canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.clearRect(0, 0, W, H);
    g.strokeStyle = 'rgba(255,170,90,0.5)';
    g.lineWidth = 4;
    g.setLineDash([10, 8]);
    g.beginPath();
    for (let i = 0; i < count; i++) {
      const x = W * (0.12 + (i / Math.max(1, count - 1)) * 0.76);
      const y = H * 0.5 + Math.sin(i * 1.15 + act.id) * H * 0.16;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
    g.setLineDash([]);
  }

  screen.querySelector('#map-prev').addEventListener('click', () => {
    sfx('ui');
    actId = Math.max(0, actId - 1);
    info.hidden = true;
    render();
  });
  screen.querySelector('#map-next').addEventListener('click', () => {
    sfx('ui');
    const save = loadSave();
    const maxAct = Math.min(save.campaign.unlockedAct, ACTS.length - 1);
    actId = Math.min(maxAct, actId + 1);
    info.hidden = true;
    render();
  });
  screen.querySelector('#map-back').addEventListener('click', () => {
    sfx('uiBack');
    handlers.onBack();
  });
  screen.querySelector('#mi-close').addEventListener('click', () => { sfx('uiBack'); info.hidden = true; });
  screen.querySelector('#mi-fight').addEventListener('click', () => {
    sfx('ui');
    if (picked && handlers.onNode) handlers.onNode(picked);
  });

  if (mapResizeHandler) window.removeEventListener('resize', mapResizeHandler);
  mapResizeHandler = () => render();
  window.addEventListener('resize', mapResizeHandler);

  return {
    el: screen,
    render,
    id: 'map',
    get actId() { return actId; },
    setAct(id) { actId = id; },
  };
}

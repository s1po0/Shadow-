/* Multi-touch (Pointer Events) + keyboard input.
   Exposes held state, edge-triggered presses and double-tap detection. */

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  KeyJ: 'punch', KeyZ: 'punch',
  KeyK: 'kick', KeyX: 'kick',
  KeyL: 'magic', KeyC: 'magic',
  KeyI: 'ranged', KeyV: 'ranged',
  Space: 'block', KeyB: 'block', ShiftLeft: 'block',
  Escape: 'pause', KeyP: 'pause',
  Enter: 'confirm',
};

export function createInput({ onAction } = {}) {
  const held = Object.create(null);
  const pressed = Object.create(null);
  const released = Object.create(null);
  const lastTap = Object.create(null);   // dir -> timestamp
  const doubleTap = Object.create(null); // dir -> true for one frame
  const pointers = new Map();            // pointerId -> action
  let anyPress = false;

  function press(action) {
    if (!held[action]) pressed[action] = true;
    held[action] = true;
    anyPress = true;
    if (action === 'left' || action === 'right' || action === 'up' || action === 'down') {
      const now = performance.now();
      if (now - (lastTap[action] || 0) < 260) doubleTap[action] = true;
      lastTap[action] = now;
    }
    if (onAction) onAction(action, true);
  }

  function release(action) {
    if (held[action]) released[action] = true;
    held[action] = false;
    if (onAction) onAction(action, false);
  }

  // ---- keyboard ----
  const rawDown = new Set();
  let arrowsDisabled = false; // local 2P: arrows belong to P2
  function onKeyDown(e) {
    rawDown.add(e.code);
    if (arrowsDisabled && e.code.startsWith('Arrow')) { e.preventDefault(); return; }
    const a = KEYMAP[e.code];
    if (!a) return;
    e.preventDefault();
    if (!e.repeat) press(a);
  }
  function onKeyUp(e) {
    rawDown.delete(e.code);
    const a = KEYMAP[e.code];
    if (!a) return;
    e.preventDefault();
    if (arrowsDisabled && e.code.startsWith('Arrow')) { release(a); return; }
    release(a);
  }

  // ---- pointer buttons (DOM) ----
  function bindButton(el) {
    const action = el.dataset.dir || el.dataset.act ||
      (el.id === 'pause-btn' || el.id === 'tc-pause' ? 'pause' : null);
    if (!action) return;
    const down = (e) => {
      e.preventDefault();
      el.setPointerCapture && el.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, action);
      el.classList.add('pressed');
      press(action);
    };
    const up = (e) => {
      e.preventDefault();
      if (pointers.get(e.pointerId) === action) {
        pointers.delete(e.pointerId);
        release(action);
      }
      // another pointer may still hold it
      if (![...pointers.values()].includes(action)) el.classList.remove('pressed');
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', up);
  }

  function bindDOM(root = document) {
    root.querySelectorAll('.tc-btn, #pause-btn, #tc-pause').forEach(bindButton);
  }

  function clearAll() {
    Object.keys(held).forEach((k) => { held[k] = false; });
    Object.keys(pressed).forEach((k) => { delete pressed[k]; });
    rawDown.clear();
    pointers.clear();
    document.querySelectorAll('.tc-btn.pressed').forEach((el) => el.classList.remove('pressed'));
  }

  // called once per update AFTER game logic consumed edges
  function endFrame() {
    for (const k in pressed) delete pressed[k];
    for (const k in released) delete released[k];
    for (const k in doubleTap) delete doubleTap[k];
    anyPress = false;
  }

  window.addEventListener('keydown', onKeyDown, { passive: false });
  window.addEventListener('keyup', onKeyUp, { passive: false });
  window.addEventListener('blur', clearAll);

  return {
    held,
    isDown: (a) => !!held[a],
    wasPressed: (a) => !!pressed[a],
    wasReleased: (a) => !!released[a],
    wasDoubleTapped: (a) => !!doubleTap[a],
    isCode: (code) => rawDown.has(code),
    setArrowsDisabled(v) { arrowsDisabled = !!v; },
    get anyPress() { return anyPress; },
    bindDOM,
    endFrame,
    clearAll,
    press,
    release,
    detach() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearAll);
    },
  };
}

/* Fixed-timestep game loop with accumulator + render interpolation. */
export function createLoop({ update, render, tps = 60 }) {
  const STEP = 1 / tps;
  let last = 0;
  let acc = 0;
  let raf = 0;
  let running = false;
  let fps = 60;
  let fpsAcc = 0;
  let fpsCount = 0;
  let alpha = 0; // interpolation factor for render

  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25; // clamp after tab switch
    acc += dt;
    let steps = 0;
    while (acc >= STEP && steps < 5) {
      update(STEP);
      acc -= STEP;
      steps++;
    }
    if (steps === 5) acc = 0;
    alpha = acc / STEP;
    render(alpha);
    fpsAcc += dt;
    fpsCount++;
    if (fpsAcc >= 0.5) {
      fps = fpsCount / fpsAcc;
      fpsAcc = 0;
      fpsCount = 0;
    }
  }

  return {
    start() {
      if (running) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
    },
    get fps() { return fps; },
    get alpha() { return alpha; },
    get running() { return running; },
  };
}

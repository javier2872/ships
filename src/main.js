// Juego: crea el mundo (viento, tierra, barco, mar) y la interfaz, gestiona la cámara (siempre
// fija en el barco, con zoom), los controles (joystick, teclado, pellizco, toques) y el bucle.
(() => {
  const { clamp } = MathX;
  const SE = ShipModel.SE;
  const WORLD = { w: MAP.w, h: MAP.h };
  const ZOOM_MIN = 0.3, ZOOM_MAX = 2.5;

  // ---- lienzo
  const cv = document.getElementById('c'), ctx = cv.getContext('2d');
  let DPR = 1, VW = 0, VH = 0;
  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1); VW = innerWidth; VH = innerHeight;
    cv.width = VW * DPR; cv.height = VH * DPR; cv.style.width = VW + 'px'; cv.style.height = VH + 'px';
  }
  addEventListener('resize', resize); resize();

  // ---- mundo
  const wind = new Wind();
  const land = new Land(MAP);
  wind.shelter = (x, y) => land.shelter(x, y);                  // la costa frena el viento
  const ship = new Ship(MAP.start.x, MAP.start.y);               // sale del puerto de Tiro
  ship.h = ship.desired = MAP.start.heading;
  const sea = new Sea(WORLD, wind, land);

  // ---- cámara: siempre sigue al barco (mirando un poco por delante); solo se cambia el zoom
  const cam = { x: ship.x, y: ship.y, z: clamp(Math.min(VW, VH * 1.6) / 650, 0.7, 1.6) };
  const zoomBy = f => { cam.z = clamp(cam.z * f, ZOOM_MIN, ZOOM_MAX); };
  function followShip(dt) {
    const [fx, fy] = ship.fwd, k = 1 - Math.exp(-dt * 2.2);
    cam.x += (ship.x + fx * ship.v * 1.2 - cam.x) * k;
    cam.y += (ship.y + fy * ship.v * 1.2 - cam.y) * k;
    cam.x = clamp(cam.x, 0, WORLD.w); cam.y = clamp(cam.y, 0, WORLD.h);
  }

  const ui = new UI({ ship, land, wind, cam, world: WORLD, zoomBy });

  // ---- toques en el mar: pellizco = zoom; toque corto = ficha de la ciudad tocada
  const ptrs = new Map(); let pinch0 = null, tap = null;
  cv.addEventListener('pointerdown', e => {
    cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    tap = ptrs.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null;
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = { d: Math.hypot(a.x - b.x, a.y - b.y), z: cam.z }; }
  });
  cv.addEventListener('pointermove', e => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    p.x = e.clientX; p.y = e.clientY;
    if (ptrs.size === 2 && pinch0) {
      const [a, b] = [...ptrs.values()];
      cam.z = clamp(pinch0.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch0.d, ZOOM_MIN, ZOOM_MAX);
    }
  });
  const up = e => {
    if (tap && ptrs.size === 1 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 10 && performance.now() - tap.t < 450) ui.tapAt(e.clientX, e.clientY);
    tap = null;
    ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch0 = null;
  };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); zoomBy(Math.exp(-e.deltaY * 0.0015)); }, { passive: false });

  // ---- joystick: fija el rumbo (el barco lo mantiene al soltar)
  const stick = document.getElementById('stick'), knob = document.getElementById('knob');
  let joy = false;
  function joyMove(e) {
    const r = stick.getBoundingClientRect(), R = r.width / 2;
    let dx = e.clientX - (r.left + R), dy = e.clientY - (r.top + R);
    const m = Math.hypot(dx, dy), lim = R * 0.75;
    if (m > lim) { dx *= lim / m; dy *= lim / m; }
    knob.style.transform = `translate(${dx}px,${dy}px)`;
    if (m > R * 0.25) ship.steer(Math.atan2(-dy / SE, dx));     // dirección en pantalla -> rumbo en el mar
  }
  stick.addEventListener('pointerdown', e => { e.stopPropagation(); joy = true; stick.setPointerCapture(e.pointerId); joyMove(e); });
  stick.addEventListener('pointermove', e => { if (joy) joyMove(e); });
  const joyEnd = () => { joy = false; knob.style.transform = ''; };
  stick.addEventListener('pointerup', joyEnd); stick.addEventListener('pointercancel', joyEnd);

  // ---- teclado: flechas / WASD = rumbo, Espacio = vela
  const keys = {};
  addEventListener('keydown', e => {
    keys[e.code] = true;
    if (e.code === 'Space') ui.toggleSail();
    if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  });
  addEventListener('keyup', e => { keys[e.code] = false; });

  // ---- bucle principal
  let last = performance.now();
  function frame(t) {
    const dt = Math.min(0.05, (t - last) / 1000); last = t;
    const kx = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0);
    const ky = (keys.ArrowUp || keys.KeyW ? 1 : 0) - (keys.ArrowDown || keys.KeyS ? 1 : 0);
    if (kx || ky) ship.steer(Math.atan2(ky, kx));
    if (joy) ship.idle = 0;

    wind.update(dt);
    const px = ship.x, py = ship.y;
    ship.update(dt, wind);
    if (ship.mode === 'sail') land.collide(ship, px, py);
    sea.update(dt, cam, VW, VH, ship);
    followShip(dt);

    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    sea.draw(ctx, cam, VW, VH, t);
    land.draw(ctx, cam, VW, VH, t);
    const sx = (ship.x - cam.x) * cam.z + VW / 2, sy = (ship.y - cam.y) * SE * cam.z + VH / 2;
    ShipModel.render(ctx, sx, sy, cam.z, ship.renderState());
    const z = cam.z, focus = ship.mode === 'sail' ? land.portNear(ship.x, ship.y) : ship.port;
    land.drawLabels(ctx, cam, VW, VH, { hidePortOf: ship.mode === 'sail' ? null : ship.port, focus, safe: ui.safeRect(VW, VH),
                                        shipRect: { x0: sx - 75 * z, y0: sy - 105 * z, x1: sx + 75 * z, y1: sy + 45 * z } });
    ui.update(dt, VW, VH);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // acceso para las pruebas automáticas (tests/)
  window.__demo = { wind, ship, cam, sea, land, ui, regionMap: ui.regionMap };
})();

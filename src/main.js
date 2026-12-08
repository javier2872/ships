// Demo: costa de Fenicia (mapa real) con sus ciudades, cámara que sigue al barco (o libre
// arrastrando), zoom, joystick, brújula de viento, aviso de puerto y minimapa.
(() => {
  const { clamp } = MathX;
  const SE = ShipModel.SE;
  const WORLD = { w: MAP.w, h: MAP.h };
  const cv = document.getElementById('c'), ctx = cv.getContext('2d');
  let DPR = 1, VW = 0, VH = 0;
  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1); VW = innerWidth; VH = innerHeight;
    cv.width = VW * DPR; cv.height = VH * DPR; cv.style.width = VW + 'px'; cv.style.height = VH + 'px';
  }
  addEventListener('resize', resize); resize();

  const wind = new Wind();
  const land = new Land(MAP);
  wind.shelter = (x, y) => land.shelter(x, y);                  // la costa frena el viento
  const ship = new Ship(MAP.start.x, MAP.start.y);               // sale del puerto de Tiro
  ship.h = ship.desired = MAP.start.heading;
  const sea = new Sea(WORLD, wind, land);
  const compass = new Compass(document.getElementById('compass'));
  const cam = { x: ship.x, y: ship.y, z: clamp(Math.min(VW, VH * 1.6) / 650, 0.7, 1.6) };
  let freeCam = false, lastPan = -1e9, now = 0;

  // ---- arrastrar para mover la cámara, pellizcar / rueda para zoom
  const ptrs = new Map(); let pinch0 = null;
  cv.addEventListener('pointerdown', e => {
    cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch0 = { d: Math.hypot(a.x - b.x, a.y - b.y), z: cam.z }; }
  });
  cv.addEventListener('pointermove', e => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (ptrs.size === 1) { cam.x -= dx / cam.z; cam.y -= dy / (cam.z * SE); freeCam = true; lastPan = now; }
    else if (ptrs.size === 2 && pinch0) { const [a, b] = [...ptrs.values()]; cam.z = clamp(pinch0.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch0.d, 0.3, 2.5); }
  });
  // un toque corto (sin arrastrar) sobre la etiqueta de una ciudad abre su ficha de mercancías
  const card = document.getElementById('cityCard');
  let tap = null;
  cv.addEventListener('pointerdown', e => { tap = ptrs.size === 1 ? { x: e.clientX, y: e.clientY, t: performance.now() } : null; });
  function openCard(c) {
    const ic = id => `<img src="${Goods.dataURL(id)}" alt="">`;
    const recipe = id => Goods.inputs(id).length ? ` <small>← ${Goods.inputs(id).map(s => ic(s) + Goods.name(s)).join(' + ')}</small>` : '';
    const row = (ids, withRecipe) => ids.map(id => `<span class="g">${ic(id)}${Goods.name(id)}${withRecipe ? recipe(id) : ''}</span>`).join('');
    card.innerHTML = `<b>${c.name}</b><div class="r p"><i>▲ Produce</i>${row(c.produce || [], true)}</div><div class="r n"><i>▼ Necesita</i>${row(c.needs || [], false)}</div>`;
    card.classList.add('on');
  }
  const up = e => {
    if (tap && ptrs.size === 1 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 10 && performance.now() - tap.t < 450) {
      const c = land.labelAt(e.clientX, e.clientY);
      if (c) openCard(c); else card.classList.remove('on');
    }
    tap = null;
    ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch0 = null;
  };
  card.addEventListener('pointerdown', e => { e.stopPropagation(); card.classList.remove('on'); });
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  cv.addEventListener('wheel', e => { e.preventDefault(); cam.z = clamp(cam.z * Math.exp(-e.deltaY * 0.0015), 0.3, 2.5); }, { passive: false });

  // ---- joystick: fija el rumbo (el barco lo mantiene al soltar)
  const stick = document.getElementById('stick'), knob = document.getElementById('knob');
  let joy = false;
  function joyMove(e) {
    const r = stick.getBoundingClientRect(), R = r.width / 2;
    let dx = e.clientX - (r.left + R), dy = e.clientY - (r.top + R);
    const m = Math.hypot(dx, dy), lim = R * 0.75;
    if (m > lim) { dx *= lim / m; dy *= lim / m; }
    knob.style.transform = `translate(${dx}px,${dy}px)`;
    if (m > R * 0.25) ship.steer(Math.atan2(-dy / SE, dx));   // dirección en pantalla -> rumbo en el mar
  }
  stick.addEventListener('pointerdown', e => { e.stopPropagation(); joy = true; stick.setPointerCapture(e.pointerId); joyMove(e); });
  stick.addEventListener('pointermove', e => { if (joy) joyMove(e); });
  const joyEnd = () => { joy = false; knob.style.transform = ''; };
  stick.addEventListener('pointerup', joyEnd); stick.addEventListener('pointercancel', joyEnd);

  // ---- teclado
  const keys = {};
  addEventListener('keydown', e => {
    keys[e.code] = true;
    if (e.code === 'Space') toggleSail();
    if (e.code === 'KeyC') center();
    if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  });
  addEventListener('keyup', e => { keys[e.code] = false; });

  // ---- botones
  const sailBtn = document.getElementById('sail');
  function syncSailBtn() {
    sailBtn.textContent = ship.sailUp ? '⛵ Arriar vela' : '⛵ Izar vela';
    sailBtn.style.opacity = ship.mode === 'sail' ? 1 : 0.4;
  }
  function toggleSail() { if (ship.mode !== 'sail') return; ship.sailUp = !ship.sailUp; syncSailBtn(); }
  function center() { freeCam = false; }
  sailBtn.onclick = toggleSail;
  document.getElementById('center').onclick = center;
  document.getElementById('zin').onclick = () => cam.z = clamp(cam.z * 1.25, 0.3, 2.5);
  document.getElementById('zout').onclick = () => cam.z = clamp(cam.z / 1.25, 0.3, 2.5);

  // ---- minimapa: viento en todo el mar, islas, barco y lo que ves
  const mm = document.getElementById('minimap'), mctx = mm.getContext('2d');
  const MH = 150, MW = Math.round(MH * WORLD.w / WORLD.h), FW = 30, FH = Math.round(30 * WORLD.h / WORLD.w);
  const field = document.createElement('canvas'); field.width = FW; field.height = FH;
  const fctx = field.getContext('2d');
  mm.width = MW * 2; mm.height = MH * 2; mm.style.width = MW + 'px'; mm.style.height = MH + 'px';
  const landMini = document.createElement('canvas'); landMini.width = MW * 2; landMini.height = MH * 2;
  { const g = landMini.getContext('2d'); g.scale(2, 2); land.drawMini(g, MW, MH); }
  document.documentElement.style.setProperty('--mmh', MH + 'px');
  let mmTimer = 0;
  function drawMinimap(dt) {
    mmTimer -= dt;
    if (mmTimer <= 0) {
      mmTimer = 0.4;
      const img = fctx.createImageData(FW, FH), d = img.data;
      for (let j = 0; j < FH; j++) for (let i = 0; i < FW; i++) {
        const s = wind.sample((i + 0.5) / FW * WORLD.w, (j + 0.5) / FH * WORLD.h).s, o = (j * FW + i) * 4;
        d[o] = 60 - 45 * s; d[o + 1] = 150 - 95 * s; d[o + 2] = 190 - 90 * s; d[o + 3] = 255;
      }
      fctx.putImageData(img, 0, 0);
    }
    mctx.setTransform(2, 0, 0, 2, 0, 0);
    mctx.imageSmoothingEnabled = true; mctx.drawImage(field, 0, 0, MW, MH);
    const kx = MW / WORLD.w, ky = MH / WORLD.h;
    mctx.drawImage(landMini, 0, 0, MW, MH);
    // flechas de viento
    mctx.strokeStyle = 'rgba(255,255,255,.55)'; mctx.lineWidth = 1;
    for (let j = 1; j < 6; j++) for (let i = 1; i < 4; i++) {
      const x = i / 4 * WORLD.w * 0.75, y = j / 6 * WORLD.h, w = wind.sample(x, y), l = 4 + 9 * w.s;
      if (land.onLand(x, y)) continue;
      const ux = Math.cos(w.dir), uy = -Math.sin(w.dir), X = x * kx, Y = y * ky;
      mctx.beginPath(); mctx.moveTo(X - ux * l, Y - uy * l); mctx.lineTo(X + ux * l, Y + uy * l);
      mctx.lineTo(X + ux * l - ux * 3 - uy * 2, Y + uy * l - uy * 3 + ux * 2); mctx.stroke();
    }
    // vista actual
    mctx.strokeStyle = '#fff'; mctx.lineWidth = 1;
    const vw = VW / cam.z, vh = VH / (cam.z * SE);
    mctx.strokeRect((cam.x - vw / 2) * kx, (cam.y - vh / 2) * ky, vw * kx, vh * ky);
    mctx.fillStyle = '#ffd34d'; mctx.beginPath(); mctx.arc(ship.x * kx, ship.y * ky, 3, 0, Math.PI * 2); mctx.fill();
  }
  mm.addEventListener('pointerdown', e => {
    e.stopPropagation();
    const r = mm.getBoundingClientRect();
    cam.x = (e.clientX - r.left) / r.width * WORLD.w; cam.y = (e.clientY - r.top) / r.height * WORLD.h;
    freeCam = true; lastPan = now;
  });

  // ---- aviso de puerto y botón Atracar / Zarpar
  const toast = document.getElementById('toast'), dockBtn = document.getElementById('dock');
  let uiKey = '';
  function updatePortUI(near) {
    const c = ship.mode === 'sail' ? near : ship.port;
    let msg = '', btn = '';
    if (ship.mode === 'sail' && c) { msg = '⚓ Puerto de ' + c.name; btn = c.berths && c.berths.length ? '⚓ Atracar' : ''; }
    else if (ship.mode === 'docking') msg = '⚓ Atracando en ' + c.name + '…';
    else if (ship.mode === 'docked') { msg = '⚓ Atracado en ' + c.name; btn = '⛵ Zarpar'; }
    else if (ship.mode === 'undocking') msg = '⛵ Zarpando de ' + c.name + '…';
    const key = msg + '|' + btn;
    if (key === uiKey) return;
    uiKey = key;
    toast.querySelector('b').textContent = msg;
    toast.classList.toggle('on', !!msg);
    dockBtn.textContent = btn;
    dockBtn.classList.toggle('on', !!btn);
    syncSailBtn();
  }
  dockBtn.onclick = () => {
    if (ship.mode === 'sail') { const c = land.portNear(ship.x, ship.y); if (c) ship.dock(c); }
    else if (ship.mode === 'docked') ship.undock();
  };

  // ---- bucle principal
  let last = performance.now();
  function frame(t) {
    const dt = Math.min(0.05, (t - last) / 1000); last = t; now = t;
    let kx = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0);
    let ky = (keys.ArrowUp || keys.KeyW ? 1 : 0) - (keys.ArrowDown || keys.KeyS ? 1 : 0);
    if (kx || ky) ship.steer(Math.atan2(ky, kx));
    if (joy) ship.idle = 0;

    wind.update(dt);
    const px = ship.x, py = ship.y;
    ship.update(dt, wind);
    if (ship.mode === 'sail') land.collide(ship, px, py);
    sea.update(dt, cam, VW, VH, ship);

    // cámara: sigue al barco (mirando un poco por delante) salvo que la estés moviendo tú
    if (freeCam && now - lastPan > 4000) freeCam = false;
    if (ship.mode !== 'sail') freeCam = false;                   // durante la maniobra, cámara en el barco
    if (!freeCam) {
      const [fx, fy] = ship.fwd, k = 1 - Math.exp(-dt * 2.2);
      cam.x += (ship.x + fx * ship.v * 1.2 - cam.x) * k;
      cam.y += (ship.y + fy * ship.v * 1.2 - cam.y) * k;
    }
    cam.x = clamp(cam.x, 0, WORLD.w); cam.y = clamp(cam.y, 0, WORLD.h);

    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    sea.draw(ctx, cam, VW, VH, t);
    land.draw(ctx, cam, VW, VH, t);
    const sx = (ship.x - cam.x) * cam.z + VW / 2, sy = (ship.y - cam.y) * SE * cam.z + VH / 2;
    ShipModel.render(ctx, sx, sy, cam.z, ship.renderState());
    land.drawLabels(ctx, cam, VW, VH, ship.mode === 'sail' ? null : ship.port);
    updatePortUI(land.portNear(ship.x, ship.y));
    compass.draw(ship);
    drawMinimap(dt);
    document.getElementById('centerWrap').style.opacity = freeCam ? 1 : 0.55;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // acceso para pruebas
  window.__demo = { wind, ship, cam, sea, land };
})();

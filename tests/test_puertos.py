"""Puertos: atracar y zarpar en los 6 puertos sin tocar tierra, y muelles sólidos."""
from helpers import check, open_page, FIX_WIND, SLEEP


def test_puertos(b):
    print('\n[puertos] atracar y zarpar en todos los puertos')
    # la partida empieza atracada en Tiro y el barco puede salir (antes quedaba atrapado en el muelle)
    pg = open_page(b, sail=False)
    r = pg.evaluate(f"""async () => {{ const d = window.__demo, sleep = {SLEEP};
      const ini = {{ modo: d.ship.mode, puerto: d.ship.port && d.ship.port.id, entrar: document.getElementById('enterCity').textContent,
                     zarpar: document.getElementById('dock').textContent, icono: !!document.querySelector('#dock svg.bi') }};
      document.getElementById('dock').click();
      let t = 0; while (d.ship.mode !== 'sail' && t < 20000) {{ await sleep(100); t += 100; }}
      const h = d.ship.h; ({FIX_WIND})(h, 0.8);                      // viento a favor, mar adentro
      const x0 = d.ship.x, y0 = d.ship.y; document.getElementById('sail').click();
      for (let i = 0; i < 60; i++) {{ d.ship.steer(h); await sleep(100); }}
      return {{ ...ini, final: d.ship.mode, recorrido: Math.round(Math.hypot(d.ship.x - x0, d.ship.y - y0)) }}; }}""")
    check('la partida empieza atracada en Tiro («Entrar en Tiro» y «Zarpar» con su icono) y al zarpar el barco navega sin quedarse atrapado',
          r['modo'] == 'docked' and r['puerto'] == 'tiro' and r['entrar'] == 'Entrar en Tiro' and r['zarpar'] == 'Zarpar' and r['icono']
          and r['final'] == 'sail' and r['recorrido'] > 150, r)
    r = pg.evaluate("""() => { const d = window.__demo, c = d.land.cities.find(c => c.id === 'tiro'), p = c.pier;
      Object.assign(d.ship, { mode: 'sail', x: p.x0 + 5, y: p.y0 + 5, h: 0, v: 0 });   // casco encima de la punta del muelle
      const px = d.ship.x, py = d.ship.y; d.ship.x += 3; d.land.collide(d.ship, px, py); return Math.round((d.ship.x - px) * 10) / 10; }""")
    check('si el barco ya está tocando un muelle, la colisión le deja salir en vez de atraparlo', r == 3, r)
    pg.close()
    pg = open_page(b)
    pg.evaluate(f"() => ({FIX_WIND})(0.5, 0.5)")
    for cid in ['tiro', 'sidon', 'aco', 'berito', 'sarepta', 'aczib']:
        r = pg.evaluate(f"""async () => {{ const d = window.__demo, sleep = {SLEEP};
          const c = d.land.cities.find(c => c.id === '{cid}');
          d.ship.mode = 'sail'; d.ship.berth = null; d.ship.sailUp = true; d.ship.v = 30; d.ship.h = 0;
          for (const [ox, oy] of [[-250, 150], [-250, -150], [0, -300], [-350, 0], [0, 300]])
            if (!d.land.inside(c.port[0] + ox, c.port[1] + oy) && d.land.seaDist(c.port[0] + ox, c.port[1] + oy) > 60) {{ d.ship.x = c.port[0] + ox; d.ship.y = c.port[1] + oy; break; }}
          await sleep(400);
          const btn = document.getElementById('dock'), boton = btn.classList.contains('on') ? btn.textContent : '';
          btn.click();
          // la etiqueta de la ciudad queda fija junto al muelle: su posición respecto al muelle no cambia
          const rel = () => {{ const L = d.land.labelRects.find(r => r.c === c); if (!L) return null;
            const qx = (c.pier.x1 - d.cam.x) * d.cam.z + innerWidth / 2, qy = (c.pier.y1 - d.cam.y) * d.ShipModel.SE * d.cam.z + innerHeight / 2;
            return [(L.x0 + L.x1) / 2 - qx, (L.y0 + L.y1) / 2 - qy]; }};
          let r0 = null, mueve = 0;
          let t = 0, tierra = 0; while (d.ship.mode !== 'docked' && t < 30000) {{ await sleep(100); t += 100; if (d.land.inside(d.ship.x, d.ship.y)) tierra++;
            const q = rel(); if (q) {{ if (!r0) r0 = q; mueve = Math.max(mueve, Math.hypot(q[0] - r0[0], q[1] - r0[1])); }} }}
          const atracado = d.ship.mode, err = Math.hypot(d.ship.x - d.ship.berth.x, d.ship.y - d.ship.berth.y);
          await sleep(1200);
          const aviso = document.querySelector('#toast b').textContent, boton2 = btn.textContent, remos = d.ship.stow;
          btn.click(); t = 0; let t2 = 0; while (d.ship.mode !== 'sail' && t2 < 20000) {{ await sleep(100); t2 += 100; if (d.land.inside(d.ship.x, d.ship.y)) tierra++; }}
          return {{ boton, atracado, mueve: Math.round(mueve * 10) / 10, err, aviso, boton2, remos, final: d.ship.mode, tierra, tAtraque: t / 1000 || null, tZarpe: t2 / 1000 }}; }}""")
        name = cid.capitalize()
        check(f'{name}: aparece «Atracar» (ancla de piedra), atraca junto al muelle y zarpa sin tocar tierra',
              r['boton'] == 'Atracar' and r['atracado'] == 'docked' and r['err'] < 3 and r['aviso'].startswith('⚓ Atracado en')
              and r['boton2'] == 'Zarpar' and r['remos'] > 0.8 and r['final'] == 'sail' and r['tierra'] == 0, r)
        check(f'{name}: la etiqueta de la ciudad no se mueve mientras el barco atraca', r['mueve'] <= 1, r['mueve'])
    # el muelle es sólido: lanzado contra él a toda vela, el barco no lo atraviesa
    for cid in ['tiro', 'sidon', 'aco', 'berito', 'sarepta', 'aczib']:
        r = pg.evaluate(f"""async () => {{ const d = window.__demo, sleep = {SLEEP};
          const c = d.land.cities.find(c => c.id === '{cid}'), B = c.berths[0], p = c.pier;
          const h = Math.atan2(B.ny, -B.nx);                        // proa hacia el muelle
          d.wind.sample = () => ({{ dir: h, s: 1, vx: Math.cos(h), vy: -Math.sin(h) }});
          const ux = p.x1 - p.x0, uy = p.y1 - p.y0, L = Math.hypot(ux, uy);
          const side = () => ((d.ship.x - p.x0) * uy - (d.ship.y - p.y0) * ux) / L;   // distancia con signo a la línea del muelle
          d.ship.mode = 'sail'; d.ship.berth = null; d.ship.sailUp = true; d.ship.reef = 1;
          d.ship.x = B.x + B.nx * 160; d.ship.y = B.y + B.ny * 160; d.ship.h = h; d.ship.v = 90;
          const along = () => ((d.ship.x - p.x0) * ux + (d.ship.y - p.y0) * uy) / L;
          const s0 = Math.sign(side()); let cruza = false, minD = 1e9;
          for (let t = 0; t < 5000; t += 50) {{ d.ship.h = h; await sleep(50); const a = along();
            if (a > 0 && a < L) {{ if (Math.sign(side()) !== s0) cruza = true; minD = Math.min(minD, Math.abs(side())); }} }}
          return {{ cruza, minD: Math.round(minD), v: Math.round(d.ship.v) }}; }}""")
        check(f'{cid.capitalize()}: el muelle es sólido (el barco no lo atraviesa)', not r['cruza'] and r['minD'] > 8, r)
    pg.evaluate(f"() => ({FIX_WIND})(0.5, 0.5)")
    check('sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()

    # camino de atraque: desde muchas posiciones alrededor de cada puerto, la maniobra bordea la
    # costa (proa, centro y popa nunca en tierra) y no cruza ningún muelle
    pg = open_page(b)
    r = pg.evaluate("""() => { const d = window.__demo, L = d.land, S = d.ship.constructor, out = {};
      const nearPier = (x, y) => L.ports.some(c => { const p = c.pier; if (!p) return false;
        const dx = p.x1 - p.x0, dy = p.y1 - p.y0, t = Math.max(0, Math.min(1, ((x - p.x0) * dx + (y - p.y0) * dy) / (dx * dx + dy * dy)));
        return Math.hypot(x - p.x0 - dx * t, y - p.y0 - dy * t) < 10; });
      for (const c of L.ports) { let bad = 0, n = 0;
        for (const R of [150, 230, 300]) for (let a = 0; a < 24; a++) for (const h of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
          const x = c.port[0] + Math.cos(a * Math.PI / 12) * R, y = c.port[1] + Math.sin(a * Math.PI / 12) * R;
          const fx = Math.cos(h), fy = -Math.sin(h);
          if (L.seaDist(x, y) < 60 || [0, 55, -55].some(k => L.inside(x + fx * k, y + fy * k)) || L.hitsPier({ x, y, fwd: [fx, fy] })) continue;   // varado o pegado a la orilla: no cuenta
          const B = c.berths.reduce((p, q) => Math.hypot(q.ax - x, q.ay - y) < Math.hypot(p.ax - x, p.ay - y) ? q : p);
          const P = S.measure(L.dockRoute(x, y, h, B)); n++;
          for (let s = 0; s < P.total - 60; s += 10) {
            const q = S.pathAt(P, s), gx = Math.cos(q.h), gy = -Math.sin(q.h);
            if ([0, 50, -50].some(k => L.inside(q.x + gx * k, q.y + gy * k)) || nearPier(q.x, q.y)) { bad++; break; }
          }
        }
        out[c.id] = bad + '/' + n; }
      return out; }""")
    check('el camino de atraque bordea la costa y no cruza muelles desde ~1.000 posiciones alrededor de los 6 puertos (a más de 600 m de la orilla)',
          all(v.startswith('0/') for v in r.values()), r)
    # atracar de verdad desde un punto en el que la curva directa rozaría la costa o cruzaría un muelle:
    # bordea la costa y llega al muelle sin tocar tierra
    r = pg.evaluate(f"""async () => {{ const d = window.__demo, L = d.land, S = d.ship.constructor, sleep = {SLEEP};
      let best = null;
      for (const c of L.ports) for (const R of [180, 240, 290]) for (let a = 0; a < 48; a++) for (const h of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {{
        if (best) break;
        const x = c.port[0] + Math.cos(a * Math.PI / 24) * R, y = c.port[1] + Math.sin(a * Math.PI / 24) * R, fx = Math.cos(h), fy = -Math.sin(h);
        if (L.seaDist(x, y) < 70 || L.portNear(x, y) !== c || L.hitsPier({{ x, y, fwd: [fx, fy] }})) continue;
        const B = c.berths.reduce((p, q) => Math.hypot(q.ax - x, q.ay - y) < Math.hypot(p.ax - x, p.ay - y) ? q : p);
        const direct = S.directPts(x, y, h, B).slice(0, 41);
        if (!L.pathFree(direct, [x, y])) best = {{ c: c.id, x, y, h }};   // la curva directa roza la costa o cruza un muelle
      }}
      if (!best) return {{ sinCaso: true }};
      Object.assign(d.ship, {{ mode: 'sail', berth: null, x: best.x, y: best.y, h: best.h, desired: best.h, v: 0 }}); await sleep(300);
      document.getElementById('dock').click();
      let tierra = 0;
      for (let i = 0; i < 200 && d.ship.mode !== 'docked'; i++) {{ await sleep(100); const [fx, fy] = d.ship.fwd;
        if ([0, 45, -45].some(k => L.inside(d.ship.x + fx * k, d.ship.y + fy * k))) tierra++; }}
      return {{ puerto: best.c, tierra, modo: d.ship.mode }}; }}""")
    check('atracar desde un punto en el que la curva directa rozaría la costa o cruzaría un muelle: la bordea y llega al muelle sin tocar tierra',
          not r.get('sinCaso') and r['tierra'] == 0 and r['modo'] == 'docked', r)
    # el aviso de puerto sale a menos de 300 u (~3 km), no antes
    r = pg.evaluate(f"""async () => {{ const d = window.__demo, sleep = {SLEEP}, c = d.land.cities.find(c => c.id === 'sidon');
      const at = async R => {{ const B = c.berths[0], k = Math.hypot(B.ax - c.port[0], B.ay - c.port[1]);
        Object.assign(d.ship, {{ mode: 'sail', berth: null, x: c.port[0] + (B.ax - c.port[0]) / k * R, y: c.port[1] + (B.ay - c.port[1]) / k * R, v: 0, sailUp: false }});
        await sleep(300); return document.getElementById('dock').classList.contains('on'); }};
      return {{ lejos: await at(340), cerca: await at(260) }}; }}""")
    check('el aviso y el botón Atracar salen a menos de 300 u del puerto, no a 340', not r['lejos'] and r['cerca'], r)
    check('sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()

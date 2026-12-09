"""Puertos: atracar y zarpar en los 6 puertos sin tocar tierra, y muelles sólidos."""
from helpers import check, open_page, FIX_WIND, SLEEP


def test_puertos(b):
    print('\n[puertos] atracar y zarpar en todos los puertos')
    # la partida empieza atracada en Tiro y el barco puede salir (antes quedaba atrapado en el muelle)
    pg = open_page(b, sail=False)
    r = pg.evaluate(f"""async () => {{ const d = window.__demo, sleep = {SLEEP};
      const ini = {{ modo: d.ship.mode, puerto: d.ship.port && d.ship.port.id, entrar: document.getElementById('enterCity').textContent,
                     zarpar: document.getElementById('dock').textContent }};
      document.getElementById('dock').click();
      let t = 0; while (d.ship.mode !== 'sail' && t < 20000) {{ await sleep(100); t += 100; }}
      const h = d.ship.h; ({FIX_WIND})(h, 0.8);                      // viento a favor, mar adentro
      const x0 = d.ship.x, y0 = d.ship.y; document.getElementById('sail').click();
      for (let i = 0; i < 60; i++) {{ d.ship.steer(h); await sleep(100); }}
      return {{ ...ini, final: d.ship.mode, recorrido: Math.round(Math.hypot(d.ship.x - x0, d.ship.y - y0)) }}; }}""")
    check('la partida empieza atracada en Tiro («Entrar en Tiro» y «⛵ Zarpar») y al zarpar el barco navega sin quedarse atrapado',
          r['modo'] == 'docked' and r['puerto'] == 'tiro' and r['entrar'] == 'Entrar en Tiro' and r['zarpar'] == '⛵ Zarpar'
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
        check(f'{name}: aparece «⚓ Atracar», atraca junto al muelle y zarpa sin tocar tierra',
              r['boton'] == '⚓ Atracar' and r['atracado'] == 'docked' and r['err'] < 3 and r['aviso'].startswith('⚓ Atracado en')
              and r['boton2'] == '⛵ Zarpar' and r['remos'] > 0.8 and r['final'] == 'sail' and r['tierra'] == 0, r)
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

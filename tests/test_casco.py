"""
Casco: la barra de vida, los daños (choques, roces con la orilla, arrecifes y bajos de arena), los
obstáculos del mar (rocas, arrecifes, islotes y bajos), el naufragio y la reparación en el astillero.
"""
from helpers import check, open_page, FIX_WIND, SLEEP

# coloca el barco navegando en (x, y) con rumbo h, velocidad v y la vela izada o no
PLACE = """(x, y, h, v, sailUp) => { const d = window.__demo, s = d.ship;
  Object.assign(s, { mode: 'sail', berth: null, port: null, stow: 0, x, y, h, desired: h, v, dvx: 0, dvy: 0, sailUp, reef: sailUp ? 1 : 0.12, strokeT: Infinity, hitCool: 0 });
  d.cam.x = x; d.cam.y = y; d.state.hull = 100; }"""


def test_casco(b):
    print('\n[casco] barra de vida, obstáculos, daños, naufragio y astillero')
    pg = open_page(b)
    js = lambda body: pg.evaluate(f"async () => {{ const d = window.__demo, sleep = {SLEEP}, fix = {FIX_WIND}, place = {PLACE}; {body} }}")

    # 1. barra de vida bajo la brújula
    r = js("""const b = document.getElementById('hull'), c = document.getElementById('compass').getBoundingClientRect(), r = b.getBoundingClientRect();
      d.state.hull = 37.2; await sleep(100);
      return { visible: r.width > 0 && r.top >= c.bottom - 2, num: b.querySelector('.num').textContent, w: b.querySelector('.fill').style.width, low: b.classList.contains('low') };""")
    check('barra de vida del casco bajo la brújula, con el número y la barra al 38 %', r['visible'] and r['num'] == '38/100' and r['w'] == '38%' and not r['low'], r)
    r = js("d.state.hull = 20; await sleep(100); return document.getElementById('hull').classList.contains('low');")
    check('con menos de 25 la barra parpadea', r, r)

    # 2. obstáculos: cuántos, en el mar y lejos de los puertos
    r = js("""const h = d.land.hazards, L = d.land, all = [...h.rocks, ...h.reefs, ...h.islets, ...h.banks];
      return { rocks: h.rocks.length, reefs: h.reefs.length, islets: h.islets.length, banks: h.banks.length,
        enTierra: all.filter(o => L.inside(o.x, o.y)).length,
        cercaPuerto: all.filter(o => L.ports.some(c => Math.hypot(o.x - c.port[0], o.y - c.port[1]) < 1000)).length };""")
    check('obstáculos: ~70 grupos de rocas, 10 arrecifes, 14 islotes (también mar adentro) y 8 bajos, en el mar y a más de 10 km de los puertos',
          r['rocks'] >= 60 and r['reefs'] == 10 and r['islets'] == 14 and r['banks'] == 8 and r['enTierra'] == 0 and r['cercaPuerto'] == 0, r)

    # 3. chocar con una roca: no la atraviesa y quita ~5 + 15 × velocidad
    r = js("""fix(0, 0); const o = d.land.hazards.rocks.reduce((a, b) => b.r > a.r ? b : a);
      place(o.x - o.r - 90, o.y, 0, d.ship.constructor.BASE, false); d.ship.speedMul = 1;
      await sleep(2500); const s = d.ship;
      return { hull: d.state.hull, pasa: s.x > o.x, dentro: d.land.hazards.solidAt(s.x + 55, s.y) };""")
    check('chocar con una roca a velocidad normal quita unos 20 puntos y no se atraviesa', 70 <= r['hull'] <= 85 and not r['pasa'] and not r['dentro'], r)

    # 4. arrecife y bajo de arena: frenan y dañan poco a poco; en el bajo el barco no se para
    for kind, slow, name in (('reefs', 0.6, 'arrecife'), ('banks', 0.35, 'bajo de arena')):
        r = js(f"""fix(0, 0.9); const o = d.land.hazards.{kind}[0];
          place(o.x - o.r * 0.3, o.y, 0, 0, true); await sleep(4000);
          return {{ v: d.ship.v, base: 55 * (1 + 0.9), hull: d.state.hull, zone: d.ship.hazard.zone }};""")
        check(f'en un {name} el barco va al ~{int(slow * 100)} % y el casco baja poco a poco',
              r['zone'] in ('reef', 'bank') and 0.3 * slow * r['base'] < r['v'] < 1.1 * slow * r['base'] and 85 < r['hull'] < 100, r)

    # 5. pegado a la orilla roza el fondo
    r = js("""fix(Math.PI / 2, 0.8); const L = d.land; let p = null;
      for (let y = 3000; y < 12000 && !p; y += 50) for (let x = 2000; x < 9000; x += 10)
        if (!L.inside(x, y) && L.seaDist(x, y) > 20 && L.seaDist(x, y) < 26 && !L.inside(x, y - 300) && L.seaDist(x, y - 300) < 26) { p = [x, y]; break; }
      if (!p) return null;
      place(p[0], p[1], Math.PI / 2, 60, true); await sleep(1500);
      return { scraping: d.ship.hazard.scraping, hull: d.state.hull };""")
    check('navegando pegado a la orilla se roza el fondo y baja el casco', r and r['scraping'] and r['hull'] < 100, r)

    # 6. daños que se ven y hundimiento: con el casco a 0 el barco se hunde y sale la ventana del rescate
    r = js("""const s = d.ship, st = d.state; st.hull = 60; await sleep(150); const a = s.renderState();
      st.hull = 20; await sleep(150); const b = s.renderState();
      return { a: [a.dmg1, a.dmg2, a.dmg3], b: [b.dmg1, b.dmg2, b.dmg3], escora: b.heel - a.heel > 0.03 };""")
    check('cuanto más dañado el casco, más roto se ve (manchas, boquetes, vela rota, escora y achicar agua)',
          r == {'a': [True, False, False], 'b': [True, True, True], 'escora': True}, r)
    r = js("""fix(0, 0); const st = d.state; st.money = 3000; st.addCargo('trigo', 5); const o = d.land.hazards.rocks.reduce((a, b) => b.r > a.r ? b : a);
      place(o.x - o.r - 90, o.y, 0, 70, false); st.hull = 3; await sleep(1500);
      const s = d.ship, near = [...d.land.ports].sort((a, b) => Math.hypot(a.port[0] - o.x, a.port[1] - o.y) - Math.hypot(b.port[0] - o.x, b.port[1] - o.y))[0];
      const sinking = { mode: s.mode, wreck: st.wreck && st.wreck.city, sink: s.renderState && document.getElementById('wreck').classList.contains('on') };
      await sleep(4000);
      const dlg = document.getElementById('wreck'), btn = dlg.querySelector('[data-act=rescue]');
      return { ...sinking, near: near.id, dialog: dlg.classList.contains('on'), precio: btn && btn.textContent.includes('200'), ok: btn && !btn.disabled };""")
    check('con el casco a 0 el barco se hunde poco a poco y después pregunta por el rescate (200 monedas si tienes 3.000)',
          r['mode'] == 'wreck' and r['wreck'] == r['near'] and not r['sink'] and r['dialog'] and r['precio'] and r['ok'], r)
    pg.click('#wreck [data-act=rescue]'); pg.wait_for_timeout(400)
    r = js("""const s = d.ship, st = d.state;
      return { mode: s.mode, port: s.port && s.port.id, nivel: st.shipLevel, hull: st.hull, carga: st.cargoUsed, monedas: st.money, wreck: st.wreck,
               dialog: document.getElementById('wreck').classList.contains('on'), aviso: document.getElementById('away').textContent };""")
    check('pagando el rescate: gaulo pequeño atracado en el puerto más cercano, sin carga, −200 monedas y la tripulación a salvo',
          r['mode'] == 'docked' and r['port'] is not None and r['nivel'] == 1 and r['hull'] == 100 and r['carga'] == 0 and r['monedas'] == 2800
          and r['wreck'] is None and not r['dialog'] and 'salvo' in r['aviso'], r)

    # 7. dársena: reparar con madera del mercado en Biblos (desde el 2027-01-01; antes Berito); en Tiro sin madera no se puede
    r = js("""const st = d.state, W = d.cityWin, city = id => d.land.cities.find(c => c.id === id);
      const dockAt = c => { const B = c.berths[0]; Object.assign(d.ship, { mode: 'docked', port: c, berth: B, x: B.x, y: B.y, h: B.h }); };
      st.cargo = {}; st.money = 1000; st.hull = 40;
      dockAt(city('tiro')); W.open(city('tiro'), 'astillero'); await sleep(200);
      const tiro = { tab: !!document.querySelector('#cityWin [data-tab=astillero].on'), off: document.querySelector('#cityWin [data-act=repair]').disabled,
                     txt: document.querySelector('#cityWin [data-repair]').textContent,
                     wood: [...document.querySelectorAll('#cityWin .hint')].map(e => e.textContent).find(t => t.startsWith('Madera:')) };
      dockAt(city('biblos')); W.open(city('biblos'), 'astillero'); await sleep(200);
      document.querySelector('#cityWin [data-repair="10"] button').click(); await sleep(100);
      const h10 = st.hull; document.querySelector('#cityWin [data-repair=all] button').click(); await sleep(100);
      const pic = document.querySelector('#cityWin .dock .shipPic'), drawn = pic && pic.toDataURL();
      W.render(); await sleep(50); // pintado otra vez, con el casco ya arreglado en el barco del mar
      const again = document.querySelector('#cityWin .dock .shipPic').toDataURL();
      return { tiro, h10, hAll: st.hull, money: st.money, pic: !!pic && pic.width > 0, bar: document.querySelector('#cityWin .hullBar b').textContent, fresh: drawn === again };""")
    check('astillero en Tiro sin madera: no se puede reparar y explica por qué', r['tiro']['tab'] and r['tiro']['off'] and 'madera' in r['tiro']['txt'], r['tiro'])
    # fallo (2027-01-01): decía «se compra en Berito» aunque Berito ya no vende madera
    check('astillero en Tiro: dice dónde se vende la madera ahora (Aczib, Biblos y Sarepta; no Berito)',
          all(n in r['tiro']['wood'] for n in ['Aczib', 'Biblos', 'Sarepta']) and 'Berito' not in r['tiro']['wood'], r['tiro'])
    check('astillero en Biblos: se compra la madera y se repara 10 y luego todo (con el dibujo del barco)',
          r['h10'] == 50 and r['hAll'] == 100 and r['money'] < 1000 and r['pic'] and r['bar'] == '100/100', r)
    # fallo visto por Javier (2027-01-01): al reparar, el dibujo del barco seguía roto hasta la siguiente acción
    check('al reparar, el dibujo del barco del Astillero sale ya arreglado', r['fresh'], r)
    # los caminos por el mar (el mercante de una escolta, los de tu grupo) rodean los remolinos
    r = js("""const L = d.land, w = L.hazards.whirls[0], A = [w.x - 1200, w.y], Bp = [w.x + 1200, w.y];
      const way = L.shortcut(L.searchSea(A, Bp), A); let min = 1e9;
      for (let i = 1; i < way.length; i++) for (let k = 0; k <= 40; k++) {
        const x = way[i - 1][0] + (way[i][0] - way[i - 1][0]) * k / 40, y = way[i - 1][1] + (way[i][1] - way[i - 1][1]) * k / 40;
        min = Math.min(min, Math.hypot(x - w.x, y - w.y) - w.r); }
      return { puntos: way.length, margen: Math.round(min), dentro: L.routeFree(w.x, w.y) };""")
    check('un camino por el mar que cruzaría un remolino lo rodea (a más de 100 u de su borde)', r['puntos'] > 2 and r['margen'] > 100 and r['dentro'] is False, r)

    # 8. corrientes traicioneras (2026-12-26): 3, alrededor de islotes, lejos de los puertos y de los remolinos
    r = js("""const h = d.land.hazards, L = d.land;
      return { n: h.currents.length,
        islote: h.currents.every(o => h.islets.some(i => i.x === o.x && i.y === o.y && i.r === o.ri)),
        puerto: Math.round(Math.min(...h.currents.flatMap(o => L.ports.map(c => Math.hypot(o.x - c.port[0], o.y - c.port[1]) - o.r)))),
        remolino: Math.round(Math.min(...h.currents.flatMap(o => h.whirls.map(w => Math.hypot(o.x - w.x, o.y - w.y) - o.r - w.r)))) };""")
    check('hay 3 corrientes, cada una alrededor de un islote, a más de 3 km de los puertos y lejos de los remolinos',
          r['n'] == 3 and r['islote'] and r['puerto'] > 3000 and r['remolino'] > 600, r)
    # con la vela arriada y quieto, la corriente te lleva hacia el islote y te gira la proa; sale el aviso
    r = js("""const o = d.land.hazards.currents[0], x0 = o.x + (o.r + o.ri) / 2;
      d.state.hull = 100; place(x0, o.y, Math.PI / 2, 0, false); await sleep(1500);
      const s = d.ship;
      return { antes: Math.round(x0 - o.x), ahora: Math.round(Math.hypot(s.x - o.x, s.y - o.y)), h: +s.h.toFixed(2), cur: +s.current.toFixed(2),
        aviso: document.getElementById('away').textContent.includes('Corrientes traicioneras') };""")
    check('dentro de una corriente el barco va hacia el islote, la proa gira hacia él y sale el aviso',
          r['ahora'] < r['antes'] - 20 and r['h'] > 1.6 and r['cur'] > 0 and r['aviso'], r)
    # fallo de la revisión del 2026-12-26: lo metía hasta el centro del islote. Se queda pegado, y se sale navegando
    r = js("""const o = d.land.hazards.currents[0], s = d.ship;
      place(o.x + o.ri + 80, o.y, Math.PI / 2, 0, false); await sleep(5000);
      const pegado = { d: Math.round(Math.hypot(s.x - o.x, s.y - o.y)), toca: d.land.hullHits(s) };
      const out = Math.atan2(-(s.y - o.y), s.x - o.x); d.wind.sample = () => ({ dir: out, s: 1, vx: Math.cos(out), vy: -Math.sin(out) });
      s.sailUp = true; const t0 = performance.now();
      while (performance.now() - t0 < 30000 && s.current > 0) { s.desired = out; await sleep(50); }
      return { ...pegado, ri: Math.round(o.ri), fuera: s.current === 0, casco: Math.round(d.state.hull) };""")
    check('la corriente deja el barco pegado al islote, sin meterlo dentro, y a vela se sale', not r['toca'] and r['d'] > r['ri'] * 0.86 and r['fuera'], r)
    pg.close()

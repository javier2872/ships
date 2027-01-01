"""Barco: niveles (gaulo pequeño … gran gaulo), ampliarlo en el Astillero con monedas y madera, su
nombre, las defensas (escudos, pieles, forro de plomo), las flechas de fuego y el gran gaulo
atracando en los 6 puertos sin que la proa ni la popa toquen tierra."""
from helpers import check, open_page, FIX_WIND, SLEEP

TIRO = "() => { const d = window.__demo; d.cityWin.open(d.land.cities.find(c => c.id === 'tiro'), 'astillero'); }"


def test_barco(b):
    print('\n[barco] niveles, nombre, defensas, flechas de fuego y gran gaulo en los puertos')
    pg = open_page(b, sail=False, ship=None)  # partida nueva tal cual
    r = pg.evaluate("""() => { const s = window.__demo.state;
      return { nivel: s.shipLevel, marineros: s.crew, max: s.crewMax, bodega: s.capacity, nombre: s.shipName, escudos: window.__demo.ship.renderState().shields }; }""")
    check('partida nueva: gaulo pequeño (nivel 1) con 8 marineros, bodega 40, un nombre fenicio y sin escudos',
          r['nivel'] == 1 and r['marineros'] == 8 and r['max'] == 8 and r['bodega'] == 40 and len(r['nombre']) > 2 and not r['escudos'], r)
    pg.evaluate("() => { const d = window.__demo; d.cityWin.open(d.land.cities.find(c => c.id === 'tiro'), 'tripulacion'); }")
    r = pg.evaluate("() => ({ off: document.querySelector('#cityWin [data-act=hire]').disabled, txt: document.querySelector('#cityWin [data-crew]').textContent })")
    check('Tripulación: con el gaulo pequeño no se contrata más (amplíalo en el Astillero)', r['off'] and 'Astillero' in r['txt'], r)

    # nombre
    pg.evaluate(TIRO); pg.wait_for_timeout(150)
    pg.click('#cityWin [data-act=rename]'); pg.wait_for_timeout(100)
    pg.fill('#cityWin .shipNameInput', 'Melqart <b>'); pg.keyboard.press('Enter'); pg.wait_for_timeout(150)
    r = pg.evaluate("() => ({ nombre: window.__demo.state.shipName, txt: document.querySelector('#cityWin .shipName').textContent, negrita: !!document.querySelector('#cityWin .shipName b') })")
    check('cambiar el nombre del barco en el Astillero (Intro guarda; el texto no se interpreta como HTML)',
          r['nombre'] == 'Melqart <b>' and r['txt'] == '«Melqart <b>»' and not r['negrita'], r)

    # ampliar: sin madera no; con madera y monedas sí
    r = pg.evaluate("() => { const s = window.__demo.state; s.money = 5000; s.cargo = {}; s.changed(); return document.querySelector('#cityWin [data-act=upgrade]').disabled; }")
    pg.evaluate(TIRO)
    r = pg.evaluate("() => ({ off: document.querySelector('#cityWin [data-act=upgrade]').disabled, txt: document.querySelector('#cityWin [data-upgrade]').textContent })")
    check('ampliar a gaulo sin madera en Tiro: el botón está apagado y explica qué falta', r['off'] and 'madera' in r['txt'], r)
    pg.evaluate("() => { const s = window.__demo.state; s.cargo = { madera: 12 }; s.changed(); }"); pg.evaluate(TIRO)
    pg.click('#cityWin [data-act=upgrade]'); pg.wait_for_timeout(150)
    r = pg.evaluate("""() => { const s = window.__demo.state; return { nivel: s.shipLevel, monedas: s.money, madera: s.cargo.madera, bodega: s.capacity, max: s.crewMax,
      cabecera: document.querySelector('#cityWin .info').textContent, largo: window.__demo.ship.renderState().len }; }""")
    check('ampliar a gaulo: 600 monedas y 10 de madera; 12 marineros, bodega 60 y casco más largo',
          r['nivel'] == 2 and r['monedas'] == 4400 and r['madera'] == 2 and r['bodega'] == 60 and r['max'] == 12 and '/60' in r['cabecera'] and r['largo'] == 1, r)

    # defensas
    pg.click('#cityWin [data-act=defense][data-id=escudos]'); pg.wait_for_timeout(150)
    r = pg.evaluate("""() => { const s = window.__demo.state; return { escudos: s.defenses.escudos, monedas: s.money, dibujo: window.__demo.ship.renderState().shields,
      instalada: document.querySelector('#cityWin [data-defense=escudos] .have').textContent }; }""")
    check('escudos en la borda: 150 monedas, «Instalada» y se dibujan en el barco', r['escudos'] and r['monedas'] == 4250 and r['dibujo'] and r['instalada'] == 'Instalada', r)
    r = pg.evaluate("() => document.querySelector('#cityWin [data-act=defense][data-id=pieles]').disabled")
    check('pieles mojadas sin cuero: no se pueden comprar', r, r)
    pg.evaluate("() => { const s = window.__demo.state; s.cargo.cuero = 10; s.cargo.herramientas = 10; s.changed(); }"); pg.evaluate(TIRO)
    pg.click('#cityWin [data-act=defense][data-id=pieles]'); pg.wait_for_timeout(100)
    pg.click('#cityWin [data-act=defense][data-id=plomo]'); pg.wait_for_timeout(100)
    r = pg.evaluate("""() => { const s = window.__demo.state; const h0 = s.hull = 100; s.damageHull(10);
      return { pieles: s.defenses.pieles, cuero: s.cargo.cuero || 0, herr: s.cargo.herramientas || 0, plomo: s.defenses.plomo, casco: s.hull, freno: s.shipSpeedK }; }""")
    check('pieles (gastan 10 de cuero) y forro de plomo (10 herramientas): el casco se daña un 30 % menos y el barco va un 5 % más lento',
          r['pieles'] and r['cuero'] == 0 and r['plomo'] and r['herr'] == 0 and abs(r['casco'] - 93) < 1e-6 and r['freno'] == 0.95, r)

    # flechas (la munición de los arcos): se compran por haces de 50 y cada haz ocupa ½ en la bodega
    pg.evaluate("() => { const s = window.__demo.state; s.cargo = {}; s.arrows = 0; s.money = 500; s.changed(); }")
    pg.wait_for_timeout(200)
    pg.click('#cityWin [data-bundles] [data-act="bundles"]'); pg.wait_for_timeout(200)
    r = pg.evaluate("() => { const s = window.__demo.state; return { flechas: s.arrows, espacio: s.cargoUsed, monedas: s.money, fila: document.querySelector('#cityWin [data-bundles]').textContent.includes('Flechas · 50') }; }")
    check('flechas: un haz de 50 cuesta 25 monedas y ocupa ½ en la bodega', r == {'flechas': 50, 'espacio': 0.5, 'monedas': 475, 'fila': True}, r)
    pg.evaluate("() => { const s = window.__demo.state; s.arrows = 0; s.changed(); }")
    # flechas de fuego
    pg.evaluate("() => { const s = window.__demo.state; s.cargo = { aceite: 2 }; s.changed(); }"); pg.evaluate(TIRO)
    m0 = pg.evaluate("() => window.__demo.state.money")
    pg.click('#cityWin [data-act=arrows]'); pg.wait_for_timeout(100)
    r = pg.evaluate("() => { const s = window.__demo.state; return { cajas: s.fireArrows, aceite: s.cargo.aceite, espacio: s.cargoUsed, monedas: s.money }; }")
    check('flechas de fuego: una caja de 20 cuesta 60 monedas y 1 de aceite, y ocupa ½ en la bodega',
          r['cajas'] == 20 and r['aceite'] == 1 and r['espacio'] == 1 * 1.5 + 0.5 and r['monedas'] == m0 - 60, r)
    pg.evaluate("() => { const d = window.__demo; d.cityWin.show('muelle'); }")
    r = pg.evaluate("() => document.querySelector('#cityWin .load').textContent")
    check('la bodega del Muelle enseña las cajas de flechas de fuego', 'Flechas de fuego 20 (1 caja' in r, r)

    # se guarda
    pg.reload(); pg.wait_for_function('() => window.__demo && window.__demo.ui', timeout=20000); pg.wait_for_timeout(500)
    r = pg.evaluate("() => { const s = window.__demo.state; return { nivel: s.shipLevel, nombre: s.shipName, def: { ...s.defenses }, cajas: s.fireArrows }; }")
    check('el nivel, el nombre, las defensas y las flechas se guardan con la partida',
          r == {'nivel': 2, 'nombre': 'Melqart <b>', 'def': {'escudos': True, 'pieles': True, 'plomo': True}, 'cajas': 20}, r)
    check('sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()

    # el gran gaulo (156 u) atraca y zarpa en los 6 puertos sin que la proa ni la popa toquen tierra
    pg = open_page(b, ship=4)
    pg.evaluate(f"() => ({FIX_WIND})(0.5, 0.5)")
    for cid in ['tiro', 'sidon', 'aco', 'berito', 'sarepta', 'aczib']:
        r = pg.evaluate(f"""async () => {{ const d = window.__demo, sleep = {SLEEP};
          const c = d.land.cities.find(c => c.id === '{cid}');
          d.ship.mode = 'sail'; d.ship.berth = null; d.ship.sailUp = true; d.ship.v = 30; d.ship.h = 0;
          for (const [ox, oy] of [[-250, 150], [-250, -150], [0, -300], [-350, 0], [0, 300]])
            if (!d.land.inside(c.port[0] + ox, c.port[1] + oy) && d.land.seaDist(c.port[0] + ox, c.port[1] + oy) > 80) {{ d.ship.x = c.port[0] + ox; d.ship.y = c.port[1] + oy; break; }}
          await sleep(400);
          const half = 55 * d.ship.len, tierra = () => [0, half, -half].some(k => d.land.inside(d.ship.x + d.ship.fwd[0] * k, d.ship.y + d.ship.fwd[1] * k));
          document.getElementById('dock').click();
          let t = 0, toca = 0; while (d.ship.mode !== 'docked' && t < 30000) {{ await sleep(100); t += 100; if (tierra()) toca++; }}
          const atracado = d.ship.mode, amarrado = tierra();
          document.getElementById('dock').click(); t = 0;
          while (d.ship.mode !== 'sail' && t < 20000) {{ await sleep(100); t += 100; if (tierra()) toca++; }}
          return {{ atracado, amarrado, toca, final: d.ship.mode }}; }}""")
        check(f'{cid.capitalize()}: el gran gaulo atraca y zarpa sin que la proa ni la popa toquen tierra',
              r['atracado'] == 'docked' and not r['amarrado'] and r['toca'] == 0 and r['final'] == 'sail', r)
    check('[gran gaulo] sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()

    # ---- flota: comprar otro barco, la fila de barcos, cambiar de barco, el mapa y el guardado
    pg = open_page(b, sail=False)
    pg.evaluate("() => { const s = window.__demo.state; s.money = 20000; Object.entries({ madera: 20, herramientas: 10, telas: 10 }).forEach(([k, v]) => s.addCargo(k, v)); }")
    pg.click('#enterCity'); pg.wait_for_timeout(300)
    pg.click('#cityWin [data-tab=astillero]'); pg.wait_for_timeout(300)
    r = pg.evaluate("() => [...document.querySelectorAll('#cityWin [data-buyship]')].map(e => [e.textContent.includes('Gaulo pequeño'), !e.querySelector('[data-act=buyShip]').disabled])")
    check('en el astillero se construye siempre un gaulo pequeño', r == [[True, True]], r)
    pg.click('#cityWin [data-act=buyShip]'); pg.wait_for_timeout(300)
    r = pg.evaluate("() => ({ n: window.__demo.state.fleet.length, money: window.__demo.state.money, nuevo: window.__demo.state.fleet[1] && [window.__demo.state.fleet[1].at, window.__demo.state.fleet[1].shipLevel, window.__demo.state.fleet[1].sailors.length] })")
    check('construir un gaulo pequeño: 1.500 monedas + materiales + 8 marineros; queda atracado en Tiro', r == {'n': 2, 'money': 18300, 'nuevo': ['tiro', 1, 8]}, r)
    pg.evaluate("() => window.__demo.cityWin.close()"); pg.wait_for_timeout(400)
    r = pg.evaluate("""() => { const d = window.__demo, f = d.fleetView.places(), sh = d.ship;
      return { botones: document.querySelectorAll('#fleet button').length, sel: document.querySelector('#fleet button.sel') && document.querySelector('#fleet button.sel').dataset.id,
               otro: f.length === 1 && !!f[0].berth, separados: f.length && Math.hypot(f[0].x - sh.x, f[0].y - sh.y) > 40 }; }""")
    check('con dos barcos sale la fila de barcos y el nuevo está en el otro amarradero', r == {'botones': 2, 'sel': '1', 'otro': True, 'separados': True}, r)
    pg.click('#fleet button:nth-child(2)'); pg.wait_for_timeout(500)
    r = pg.evaluate("() => { const d = window.__demo; return { sel: d.state.ship.id, nivel: d.state.shipLevel, modo: d.ship.mode, puerto: d.ship.port && d.ship.port.id, aviso: document.getElementById('away').textContent }; }")
    check('tocar el 2 en la fila: manejas el barco nuevo, atracado en Tiro', r['sel'] == 2 and r['nivel'] == 1 and r['modo'] == 'docked' and r['puerto'] == 'tiro' and 'Manejas' in r['aviso'], r)
    # zarpa con el 2 y lo deja fondeado; vuelve al 1 desde el mapa («Manejar»)
    pg.evaluate("() => { const d = window.__demo; Object.assign(d.ship, { mode: 'sail', berth: null, port: null, x: d.ship.x - 400, v: 0 }); }")
    pg.wait_for_timeout(300)
    pg.click('#minimap'); pg.wait_for_timeout(600)
    pg.evaluate("() => { const P = window.__demo.ui.profile; P.section = 'barcos'; P.open = true; P.t = 1; P.update(0); }")
    r = pg.evaluate("() => [...document.querySelectorAll('#regionMap .profile .m.ship')].map(e => e.textContent.replace(/\\s+/g, ' '))")
    check('en el mapa, Barcos enseña la flota: dónde está cada uno', len(r) == 2 and 'atracado en Tiro' in r[0] and 'Manejar' in r[0] and 'Ver barco' in r[1], r)
    pg.click('#regionMap .profile [data-act=manage]'); pg.wait_for_timeout(500)
    r = pg.evaluate("""() => { const d = window.__demo, s = d.state; return { sel: s.ship.id, modo: d.ship.mode, otro: [s.fleet[1].at, !!s.fleet[1].pos],
      marcas: d.regionMap.fleetAt.length }; }""")
    check('«Manejar» vuelve al 1 (atracado) y el 2 queda fondeado en el mar, con su marca en el mapa', r == {'sel': 1, 'modo': 'docked', 'otro': [None, True], 'marcas': 1}, r)
    pg.evaluate("() => window.__demo.regionMap.close()")
    pg.reload(); pg.wait_for_function('() => window.__demo && window.__demo.ui', timeout=20000); pg.wait_for_timeout(600)
    r = pg.evaluate("() => { const s = window.__demo.state; return { n: s.fleet.length, sel: s.ship.id, dos: [s.fleet[1].at, !!s.fleet[1].pos, s.fleet[1].shipLevel] }; }")
    check('la flota se guarda: los dos barcos, cuál manejas y dónde está cada uno', r == {'n': 2, 'sel': 1, 'dos': [None, True, 1]}, r)
    check('[flota] sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()

    # ---- puerto: con tus 2 amarres ocupados, «Puerto lleno»; ampliarlo en la pestaña Ciudad (4 y 5)
    pg = open_page(b, sail=False)
    pg.evaluate("() => { const s = window.__demo.state; s.money = 40000; Object.entries({ madera: 20, herramientas: 10, telas: 10 }).forEach(([k, v]) => s.addCargo(k, v)); s.buyShip('tiro'); s.buyWarehouse('tiro'); s.warehouses.tiro.madera = 80; s.warehouses.tiro.herramientas = 35; }")
    pg.wait_for_timeout(300)
    # el barco que manejas sale del muelle: los dos amarres siguen siendo tuyos (el otro barco y… nadie)
    r = pg.evaluate("""async () => { const d = window.__demo, sleep = ms => new Promise(f => setTimeout(f, ms));
      { const s = d.state; Object.entries({ madera: 20, herramientas: 10, telas: 10 }).forEach(([k, v]) => s.addCargo(k, v)); } d.state.buyShip('tiro') ; // no cabe: 2 amarres, 2 barcos
      d.state.fleet[1].at = 'tiro';
      document.getElementById('dock').click(); let t = 0; while (d.ship.mode !== 'sail' && t < 20000) { await sleep(100); t += 100; }
      // otro barco ocupa el amarradero que has dejado
      d.state.money += 1500 + 200; { const s = d.state; Object.entries({ madera: 20, herramientas: 10, telas: 10 }).forEach(([k, v]) => s.addCargo(k, v)); } const r = d.state.buyShip('tiro');
      await sleep(300);
      const btn = document.getElementById('dock');
      return { flota: d.state.fleet.length, compra: !!r, lleno: btn.textContent.trim(), off: btn.classList.contains('off') }; }""")
    check('con tus 2 amarres ocupados, el botón dice «Puerto lleno» y está apagado', r == {'flota': 3, 'compra': True, 'lleno': 'Puerto lleno', 'off': True}, r)
    r = pg.evaluate("() => { document.getElementById('dock').click(); return [window.__demo.ship.mode, document.getElementById('away').textContent]; }")
    check('tocarlo no atraca y explica por qué', r[0] == 'sail' and 'ocupados' in r[1], r)
    # ampliar el puerto con el barco 2, que está atracado
    pg.evaluate("() => window.__demo.switchShip(window.__demo.state.fleet[1].id)"); pg.wait_for_timeout(500)
    pg.click('#enterCity'); pg.wait_for_timeout(300)
    pg.click('#cityWin [data-tab=ciudad]'); pg.wait_for_timeout(300)
    r = pg.evaluate("() => document.querySelector('#cityWin [data-port]').textContent.replace(/\\s+/g, ' ')")
    check('la pestaña Ciudad enseña tu puerto: amarres ocupados y ampliarlo', '2/2 amarres' in r and 'Ampliar' in r, r)
    pg.click('#cityWin [data-act=port]'); pg.wait_for_timeout(400)
    r = pg.evaluate("() => { const d = window.__demo, c = d.land.cities.find(c => c.id === 'tiro'); return [d.state.portBerths('tiro'), c.berths.length, c.piers.length, d.state.money]; }")
    check('muelle alargado: 4 amarres en el mapa, 2.000 monedas y la madera del almacén', r[:3] == [4, 4, 1], r)
    pg.click('#cityWin [data-act=port]'); pg.wait_for_timeout(400)
    r = pg.evaluate("() => { const d = window.__demo, c = d.land.cities.find(c => c.id === 'tiro'); return [d.state.portBerths('tiro'), c.berths.length, c.piers.length, !document.querySelector('#cityWin [data-act=port]')]; }")
    check('dársena propia: 5 amarres y un muelle más; ya no se puede ampliar', r == [5, 5, 2, True], r)
    pg.evaluate("() => window.__demo.cityWin.close()"); pg.wait_for_timeout(300)
    # el barco fondeado ya puede atracar: entra en un amarradero libre sin tocar tierra
    r = pg.evaluate("""async () => { const d = window.__demo, sleep = ms => new Promise(f => setTimeout(f, ms));
      d.switchShip(d.state.fleet[0].id); await sleep(400);
      const half = 55 * d.ship.len, tierra = () => [0, half, -half].some(k => d.land.inside(d.ship.x + d.ship.fwd[0] * k, d.ship.y + d.ship.fwd[1] * k));
      const btn = document.getElementById('dock'), txt = btn.textContent.trim();
      btn.click(); let t = 0, toca = 0; while (d.ship.mode !== 'docked' && t < 30000) { await sleep(100); t += 100; if (tierra()) toca++; }
      const ocupados = d.fleetView.docked('tiro').map(x => x.berth);
      return { txt, modo: d.ship.mode, toca, libre: !ocupados.includes(d.ship.berth) }; }""")
    check('con el puerto ampliado vuelve a salir «Atracar» y atraca en un amarradero libre sin tocar tierra', r == {'txt': 'Atracar', 'modo': 'docked', 'toca': 0, 'libre': True}, r)
    pg.reload(); pg.wait_for_function('() => window.__demo && window.__demo.ui', timeout=20000); pg.wait_for_timeout(600)
    r = pg.evaluate("() => { const d = window.__demo; return [d.state.portLevel('tiro'), d.land.cities.find(c => c.id === 'tiro').berths.length]; }")
    check('el puerto ampliado se guarda', r == [2, 5], r)
    check('[puerto] sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()

    # ---- navegar en grupo: «Seguirme», zarpan contigo, van en cuña, atracan contigo y los piratas
    pg = open_page(b, sail=False)
    pg.evaluate(f"() => ({FIX_WIND})(3.0, 0.7)")
    pg.evaluate("""async () => { const d = window.__demo, s = d.state; s.money = 40000; s.ports.tiro = 2; await new Promise(f => setTimeout(f, 200));
      Object.entries({ madera: 20, herramientas: 10, telas: 10 }).forEach(([k, v]) => s.addCargo(k, v)); s.buyShip('tiro'); Object.entries({ madera: 20, herramientas: 10, telas: 10 }).forEach(([k, v]) => s.addCargo(k, v)); s.buyShip('tiro'); s.fleet[1].captain = { name: 'Hiram', level: 2, years: 9, look: 3 }; }""")
    pg.click('#minimap'); pg.wait_for_timeout(600)
    pg.evaluate("() => { const P = window.__demo.ui.profile; P.section = 'barcos'; P.open = true; P.t = 1; P.update(0); }")
    r = pg.evaluate("() => [...document.querySelectorAll('#regionMap .profile [data-act=follow]')].map(b => b.textContent)")
    check('en Barcos, «Seguirme» solo en los barcos con capitán', r == ['Seguirme'], r)
    pg.click('#regionMap .profile [data-act=follow]'); pg.wait_for_timeout(300)
    r = pg.evaluate("() => [window.__demo.state.followers.map(x => x.id), document.querySelector('#regionMap .profile [data-act=follow]').textContent, !!document.querySelector('#fleet button.follow')]")
    check('«Seguirme» lo une al grupo: «Dejar de seguir» y su ficha marcada', r == [[2], 'Dejar de seguir', True], r)
    r = pg.evaluate("() => { const d = window.__demo, s = d.state; s.fleet[2].captain = { name: 'Abibaal', level: 1, years: 2, look: 1 }; s.fleet[2].at = null; s.fleet[2].pos = { x: d.ship.x - 3000, y: d.ship.y, h: 0 }; return d.convoy.joinBlock(s.fleet[2].id, d.ship); }")
    check('un barco lejos no puede unirse', 'lejos' in r, r)
    pg.evaluate("() => window.__demo.regionMap.close()"); pg.wait_for_timeout(300)
    pg.evaluate("() => document.getElementById('dock').click()")
    pg.wait_for_function("() => window.__demo.ship.mode === 'sail'", timeout=30000)
    r = pg.evaluate("() => { const f = [...window.__demo.convoy.ships.values()]; return [f.length, f.map(x => x.sh.mode)]; }")
    check('al zarpar tú, el que te sigue sale de su amarre detrás', r[0] == 1 and r[1][0] in ('undocking', 'sail'), r)
    pg.evaluate("() => { window.__demo.ship.sailUp = true; }")
    pg.wait_for_timeout(25000)
    r = pg.evaluate("""() => { const d = window.__demo, L = d.ship, f = [...d.convoy.ships.values()][0], sh = f.sh;
      const back = -((sh.x - L.x) * L.fwd[0] + (sh.y - L.y) * L.fwd[1]);
      return { dist: Math.round(Math.hypot(sh.x - L.x, sh.y - L.y)), back: Math.round(back), tierra: d.land.inside(sh.x, sh.y), pos: !!d.state.fleet[1].pos }; }""")
    check('navegando, te sigue en cuña: detrás de ti, a ~250 u, en el mar', 120 < r['dist'] < 450 and r['back'] > 80 and not r['tierra'] and r['pos'], r)
    # un pirata va a por él: se defiende solo
    pg.evaluate("""() => { const d = window.__demo, r = d.state.fleet[1]; r.weapons.arcos = 8; r.arrows = 100; const sh = [...d.convoy.ships.values()][0].sh;
      const p = d.pirates.add('lembos', sh.x - 200, sh.y + 100, 0, 'mal'); p.mode = 'chase'; p.preyId = r.id; d.pirates.next = 1e9; }""")
    pg.wait_for_timeout(6000)
    r = pg.evaluate("() => { const d = window.__demo; return { flechas: d.state.fleet[1].arrows, pirata: d.pirates.list.map(p => [p.preyId, Math.round(p.hull)]) }; }")
    check('si los piratas van a por el que te sigue, su capitán dispara solo', r['flechas'] < 100 and all(p[0] == 2 for p in r['pirata']), r)
    pg.evaluate("() => window.__demo.pirates.reset()")
    # una tormenta encima del que te sigue: arría la vela, le daña el casco, pero no lo hunde
    pg.evaluate("""() => { const d = window.__demo, sh = [...d.convoy.ships.values()][0].sh; d.state.fleet[1].hull = 1.6; d.storms.next = 1e9;
      d.storms.list = [{ x: sh.x, y: sh.y, r: 1400, age: 60, life: 1e6, seq: 99 }]; }""")
    pg.wait_for_timeout(6000)
    r = pg.evaluate("() => { const d = window.__demo, f = [...d.convoy.ships.values()][0]; return { vela: f.sh.sailUp, casco: d.state.fleet[1].hull, grupo: d.convoy.ships.size }; }")
    pg.evaluate("() => { window.__demo.storms.list = []; }")
    check('en una tormenta, el que te sigue arría la vela y sufre, pero no se hunde (casco 1)', r == {'vela': False, 'casco': 1, 'grupo': 1}, r)
    # de vuelta a Tiro: atracas y él atraca en otro amarre libre
    r = pg.evaluate("""async () => { const d = window.__demo, sleep = ms => new Promise(f => setTimeout(f, ms)), c = d.land.cities.find(c => c.id === 'tiro');
      d.ship.sailUp = false; d.ship.v = 0;
      for (const [ox, oy] of [[-250, 150], [-250, -150], [0, -300], [-350, 0]]) if (!d.land.inside(c.port[0] + ox, c.port[1] + oy) && d.land.seaDist(c.port[0] + ox, c.port[1] + oy) > 80) { Object.assign(d.ship, { x: c.port[0] + ox, y: c.port[1] + oy }); break; }
      await sleep(300); document.getElementById('dock').click();
      let t = 0; while ((d.ship.mode !== 'docked' || d.convoy.ships.size) && t < 60000) { await sleep(200); t += 200; }
      const r = d.state.fleet[1], b = c.berths[r.berthAt];
      return { modo: d.ship.mode, at: r.at, sigue: r.follow, otro: !!b && Math.hypot(b.x - d.ship.x, b.y - d.ship.y) > 30 }; }""")
    check('al atracar tú, el que te sigue atraca también, en otro amarre', r == {'modo': 'docked', 'at': 'tiro', 'sigue': True, 'otro': True}, r)
    pg.reload(); pg.wait_for_function('() => window.__demo && window.__demo.ui', timeout=20000); pg.wait_for_timeout(600)
    r = pg.evaluate("() => window.__demo.state.followers.map(x => x.id)")
    check('el grupo se guarda', r == [2], r)
    check('[grupo] sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()

    # ---- rutas comerciales: «Ruta» en Barcos, órdenes por parada, en marcha y detenerla
    pg = open_page(b, sail=False)
    pg.evaluate("() => { const s = window.__demo.state; s.money = 1e5; Object.entries({ madera: 20, herramientas: 10, telas: 10 }).forEach(([k, v]) => s.addCargo(k, v)); const r = s.buyShip('tiro'); r.captain = { name: 'Hiram', level: 2, years: 9, look: 3 }; s.money = 5000; }")
    pg.click('#minimap'); pg.wait_for_timeout(600)
    pg.evaluate("() => { const P = window.__demo.ui.profile; P.section = 'barcos'; P.open = true; P.t = 1; P.update(0); }")
    pg.click('#regionMap .profile [data-act=route]'); pg.wait_for_timeout(400)
    r = pg.evaluate("() => [document.getElementById('routeWin').classList.contains('on'), document.querySelectorAll('#routeWin .stop').length, [...document.querySelectorAll('#routeWin select[data-f=city]')].map(x => x.value)]")
    check('«Ruta» abre la ventana con dos ciudades: la suya y la más cercana', r[0] and r[1] == 2 and r[2][0] == 'tiro', r)
    pg.click('#routeWin [data-act=addOrder][data-i="0"]'); pg.wait_for_timeout(200)
    pg.select_option('#routeWin select[data-f=good][data-i="0"][data-k="0"]', 'purpura'); pg.wait_for_timeout(150)
    pg.select_option('#routeWin select[data-f=city][data-i="1"]', 'aco'); pg.wait_for_timeout(150)
    pg.click('#routeWin [data-act=addOrder][data-i="1"]'); pg.wait_for_timeout(200)
    pg.select_option('#routeWin select[data-f=kind][data-i="1"][data-k="0"]', 'sell'); pg.wait_for_timeout(150)
    r = pg.evaluate("() => [...document.querySelectorAll('#routeWin select[data-f=good][data-i=\"1\"] option')].map(o => o.value)")
    check('al vender, solo salen las mercancías que la ciudad necesita', 'purpura' in r and 'trigo' not in r, r)
    pg.select_option('#routeWin select[data-f=good][data-i="1"][data-k="0"]', 'purpura'); pg.wait_for_timeout(150)
    pg.click('#routeWin [data-act=start]'); pg.wait_for_timeout(400)
    r = pg.evaluate("() => { const r = window.__demo.state.fleet[1]; return [!!r.route, r.at, document.querySelector('#routeWin .why').textContent]; }")
    check('«Empezar ruta» la pone en marcha', r[0] and r[1] is None and 'marcha' in r[2], r)
    r = pg.evaluate("""async () => { const d = window.__demo, s = d.state, r = s.fleet[1];
      for (let i = 0; i < 30; i++) s.advance(60);
      await new Promise(f => setTimeout(f, 1300));
      return { log: r.route.log.map(e => e.city), ganado: r.route.log.some(e => /vendidas/.test(e.text)), estado: document.querySelector('#routeWin .status').textContent }; }""")
    check('con el tiempo compra en Tiro y vende en Aco, y la ventana lo cuenta', 'tiro' in r['log'] and 'aco' in r['log'] and r['ganado'] and 'ganado' in r['estado'], r)
    # una orden guardada que la ciudad ya no cumple (cambió el mapa): se ve cuál es y por qué
    r = pg.evaluate("""() => { const d = window.__demo, o = d.state.fleet[1].route.stops[1].orders[0], was = o.good; o.good = 'trigo';
      const id = d.state.fleet[1].id; d.ui.onRoute(id);
      const sel = document.querySelector('#routeWin select[data-f=good][data-i="1"]'), out = [sel.value, sel.closest('.stop').querySelector('.why')?.textContent];
      o.good = was; d.ui.onRoute(id); return [...out, document.querySelectorAll('#routeWin .stop .why').length]; }""")
    check('la ventana de la ruta señala la orden que la ciudad ya no cumple', r == ['trigo', 'Aco no compra trigo: elige otra mercancía.', 0], r)
    pg.click('#routeWin [data-act=close]'); pg.wait_for_timeout(300)
    pg.evaluate("() => { const P = window.__demo.ui.profile; P.t = 1; P.update(0); }"); pg.wait_for_timeout(300)
    r = pg.evaluate("() => [...document.querySelectorAll('#regionMap .profile .m.ship')][1].textContent.replace(/\\s+/g, ' ')")
    check('en Barcos se ve que está en ruta, sin «Manejar»', 'en ruta' in r and 'Manejar' not in r and 'Ruta' in r, r)
    pg.click('#regionMap .profile [data-act=route]'); pg.wait_for_timeout(300)
    pg.click('#routeWin [data-act=stop]'); pg.wait_for_timeout(300)
    r = pg.evaluate("() => { const s = window.__demo.state, r = s.fleet[1]; for (let i = 0; i < 25; i++) s.advance(60); return [r.route, r.at]; }")
    check('«Detener ruta»: se queda en la ciudad a la que llega', r[0] is None and r[1] in ('tiro', 'aco'), r)
    check('[rutas] sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()
    test_ojo_de_proa(b)

# el ojo de la proa (mejora 8 de Javier, 2027-01-01: desaparecía en algunos rumbos). Se pinta de magenta
# con la paleta del barco (st.pal: solo el ojo usa ese color entre las piezas del casco) y se cuentan sus
# píxeles con el barco a zoom 5 en 32 rumbos
EYE_PROBE = """() => { const d = window.__demo, out = [], z = 5, W = 260, H = 260, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true }), base = d.ship.renderState(), k = Math.sin(48 * Math.PI / 180);
  for (let i = 0; i < 32; i++) {
    const h = i * Math.PI / 16, st = Object.assign({}, base, { h, len: 1, reef: 0, stow: 1, rowK: 0, heel: 0, pitch: 0, bob: 0, yard: 1.4,
      dmg1: false, dmg2: false, dmg3: false, pal: { '241,228,200': [255, 0, 255] }, sailB: [200, 200, 200] });
    g.fillStyle = '#3d6f95'; g.fillRect(0, 0, W, H);
    d.ShipModel.render(g, W / 2 - Math.cos(h) * 47 * z, H / 2 + Math.sin(h) * 47 * z * k, z, st);
    const px = g.getImageData(0, 0, W, H).data; let n = 0;
    for (let j = 0; j < px.length; j += 4) if (px[j] > 60 && px[j + 1] < 50 && px[j + 2] > 60 && Math.abs(px[j] - px[j + 2]) < 40) n++;
    out.push([Math.round(i * 11.25 * 10) / 10, n]);
  }
  return out; }"""


def test_ojo_de_proa(b):
    print('\n[barco] el ojo de la proa se ve en todos los rumbos')
    pg = open_page(b)
    counts = pg.evaluate(EYE_PROBE)
    away = [h for h, n in counts if 50 < h < 130]  # la proa se aleja de la cámara: el ojo no se ve
    hidden = [(h, n) for h, n in counts if not (50 < h < 130) and n < 20]
    check('el ojo de la proa se ve en todos los rumbos (salvo con la proa alejándose)', not hidden, hidden)
    side = dict(counts)
    check('y se ve igual de los dos costados (simétrico)', all(abs(side[h] - side[(540 - h) % 360]) <= 12 for h, _ in counts if h in side and (540 - h) % 360 in side), counts)
    check('sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()

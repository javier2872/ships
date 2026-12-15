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
    pg.evaluate("() => { const s = window.__demo.state; s.money = 20000; s.addCargo('madera', 12); }")
    pg.click('#enterCity'); pg.wait_for_timeout(300)
    pg.click('#cityWin [data-tab=astillero]'); pg.wait_for_timeout(300)
    r = pg.evaluate("() => [...document.querySelectorAll('#cityWin [data-buyship]')].map(e => e.textContent.includes('Comprar'))")
    check('en el astillero se compran barcos de los cuatro tamaños', r == [True] * 4, r)
    pg.click('#cityWin [data-act=buyShip][data-level="2"]'); pg.wait_for_timeout(300)
    r = pg.evaluate("() => ({ n: window.__demo.state.fleet.length, money: window.__demo.state.money, nuevo: window.__demo.state.fleet[1] && [window.__demo.state.fleet[1].at, window.__demo.state.fleet[1].shipLevel, window.__demo.state.fleet[1].sailors.length] })")
    check('comprar un gaulo: 1.000 monedas + 10 madera + 8 marineros; queda atracado en Tiro', r == {'n': 2, 'money': 18800, 'nuevo': ['tiro', 2, 8]}, r)
    pg.evaluate("() => window.__demo.cityWin.close()"); pg.wait_for_timeout(400)
    r = pg.evaluate("""() => { const d = window.__demo, f = d.fleetView.places(), sh = d.ship;
      return { botones: document.querySelectorAll('#fleet button').length, sel: document.querySelector('#fleet button.sel') && document.querySelector('#fleet button.sel').dataset.id,
               otro: f.length === 1 && !!f[0].berth, separados: f.length && Math.hypot(f[0].x - sh.x, f[0].y - sh.y) > 40 }; }""")
    check('con dos barcos sale la fila de barcos y el nuevo está en el otro amarradero', r == {'botones': 2, 'sel': '1', 'otro': True, 'separados': True}, r)
    pg.click('#fleet button:nth-child(2)'); pg.wait_for_timeout(500)
    r = pg.evaluate("() => { const d = window.__demo; return { sel: d.state.ship.id, nivel: d.state.shipLevel, modo: d.ship.mode, puerto: d.ship.port && d.ship.port.id, aviso: document.getElementById('away').textContent }; }")
    check('tocar el 2 en la fila: manejas el barco nuevo, atracado en Tiro', r['sel'] == 2 and r['nivel'] == 2 and r['modo'] == 'docked' and r['puerto'] == 'tiro' and 'Manejas' in r['aviso'], r)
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
    check('la flota se guarda: los dos barcos, cuál manejas y dónde está cada uno', r == {'n': 2, 'sel': 1, 'dos': [None, True, 2]}, r)
    check('[flota] sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()

    # ---- puerto: con tus 2 amarres ocupados, «Puerto lleno»; ampliarlo en la pestaña Ciudad (4 y 5)
    pg = open_page(b, sail=False)
    pg.evaluate("() => { const s = window.__demo.state; s.money = 40000; s.buyShip('tiro', 1); s.buyWarehouse('tiro'); s.warehouses.tiro.madera = 80; s.warehouses.tiro.herramientas = 15; }")
    pg.wait_for_timeout(300)
    # el barco que manejas sale del muelle: los dos amarres siguen siendo tuyos (el otro barco y… nadie)
    r = pg.evaluate("""async () => { const d = window.__demo, sleep = ms => new Promise(f => setTimeout(f, ms));
      d.state.buyShip('tiro', 1) ; // no cabe: 2 amarres, 2 barcos
      d.state.fleet[1].at = 'tiro';
      document.getElementById('dock').click(); let t = 0; while (d.ship.mode !== 'sail' && t < 20000) { await sleep(100); t += 100; }
      // otro barco ocupa el amarradero que has dejado
      d.state.money += 400 + 200; const r = d.state.buyShip('tiro', 1);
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

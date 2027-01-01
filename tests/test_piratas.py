"""Piratas: te ven y te persiguen, se lanzan a por ti, te embisten y te abordan, botones de combate (flechas, fuego y lanzas) con su recarga,
el pirata arde y se hunde (botín), se retiran si atracas y, si te hunden, vuelves a Tiro con el
gaulo pequeño."""
from helpers import check, open_page

SEA = """() => { const d = window.__demo, s = d.state, B = d.ship.berth || d.land.cities.find(c => c.id === 'tiro').berths[0];
  s.weapons.arcos = 10; s.weapons.lanzas = 8; s.fireArrows = 40; s.arrows = 100; s.changed();
  Object.assign(d.ship, { mode: 'sail', berth: null, port: null, stow: 0, x: B.ax - 1700, y: B.ay + 200, h: 0.3, desired: 0.3, v: 0, sailUp: false });
  d.cam.x = d.ship.x; d.cam.y = d.ship.y; d.pirates.reset(); d.pirates.next = 1e9; }"""
BAR = """() => { const c = document.getElementById('combat');
  return { on: c.classList.contains('on'), b: Object.fromEntries([...c.querySelectorAll('button')].map(b => [b.dataset.k, { off: b.classList.contains('off'), n: b.querySelector('b').textContent }])) }; }"""


def test_piratas(b):
    print('\n[piratas] ver, perseguir, disparar, incendiar, hundir y barco destruido')
    pg = open_page(b, ship=2)
    pg.evaluate(SEA)
    pg.wait_for_timeout(300)
    r = pg.evaluate(BAR)
    check('sin piratas no hay botones de combate', not r['on'], r)
    pg.evaluate("() => { const d = window.__demo; d.pirates.add('hemiolia', d.ship.x + 400, d.ship.y, Math.PI, 'dientes'); }")
    pg.wait_for_timeout(2500)
    r = pg.evaluate("() => ({ modo: window.__demo.pirates.list[0].mode, aviso: document.getElementById('away').textContent, "
                    "nombres: window.__demo.state.sailors.map(s => s.name) })")
    check('la hemiolia te ve y te persigue, con el aviso «¡Piratas!»', r['modo'] == 'chase' and 'Una hemiolia pirata te ha visto' in r['aviso'], r)
    gritos = pg.evaluate("() => window.__demo.PIRATE_SHOUTS.dientes")
    check('un marinero tuyo grita cómo vienen armados (hasta los dientes)',
          any(f'{n} grita: «' in r['aviso'] for n in r['nombres']) and any(g in r['aviso'] for g in gritos), r['aviso'])
    pg.evaluate("() => { const d = window.__demo, p = d.pirates.list[0]; p.x = d.ship.x + 250; p.y = d.ship.y; }")
    pg.wait_for_timeout(200)
    r = pg.evaluate(BAR)
    check('botones Flechas (100 flechas), Fuego (40) y Lanzas (8, apagado: lejos)',
          r['on'] and r['b']['flechas'] == {'off': False, 'n': '100'} and r['b']['fuego'] == {'off': False, 'n': '40'} and r['b']['lanzas']['off'], r)
    h0 = pg.evaluate('() => window.__demo.pirates.list[0].hull')
    pg.click('#combat [data-k=flechas]'); pg.wait_for_timeout(150)
    r = pg.evaluate("""() => { const d = window.__demo, p = d.pirates.list[0], b = document.querySelector('#combat [data-k=flechas]');
      return { hull: p.hull, ring: b.style.getPropertyValue('--p'), shots: d.pirates.shots.length, flechas: d.state.arrows }; }""")
    check('Flechas: 10 de daño, gasta 10 flechas, el anillo de recarga se vacía y las flechas vuelan', h0 - r['hull'] == 10 and r['flechas'] == 90 and r['ring'] != '100%' and r['shots'] > 0, [h0, r])
    pg.evaluate("() => { const d = window.__demo; d.state.constructor.rand = () => 0; }")
    pg.click('#combat [data-k=fuego]'); pg.wait_for_timeout(150)
    r = pg.evaluate("() => { const d = window.__demo, p = d.pirates.list[0]; d.state.constructor.rand = Math.random; return { fuego: d.state.fireArrows, arde: p.burnT > 0 }; }")
    check('Fuego: gasta 10 flechas de fuego y prende el barco pirata', r == {'fuego': 30, 'arde': True}, r)
    pg.evaluate("() => { const d = window.__demo, p = d.pirates.list[0]; p.x = d.ship.x + 100; p.y = d.ship.y; }")
    pg.wait_for_timeout(200)
    pg.click('#combat [data-k=lanzas]'); pg.wait_for_timeout(150)
    r = pg.evaluate("() => window.__demo.state.weapons.lanzas")
    check('Lanzas a poca distancia: se lanzan las 8 y se pierden', r == 0, r)
    m0 = pg.evaluate("() => window.__demo.state.money")
    pg.evaluate("() => { window.__demo.pirates.list[0].hull = 0.5; }")
    pg.wait_for_timeout(800)
    r = pg.evaluate("() => ({ money: window.__demo.state.money, aviso: document.getElementById('away').textContent })")
    check('el pirata se hunde: +300 monedas de botín y aviso «¡Pirata hundido!»', r['money'] == m0 + 300 and 'Pirata hundido' in r['aviso'], r)
    pg.wait_for_timeout(3500)
    r = pg.evaluate("() => ({ n: window.__demo.pirates.list.length, on: document.getElementById('combat').classList.contains('on') })")
    check('al hundirse desaparece y se van los botones', r == {'n': 0, 'on': False}, r)

    # llegar a un puerto: los que te persiguen se retiran
    pg.evaluate("() => { const d = window.__demo; d.pirates.add('lembos', d.ship.x + 300, d.ship.y, Math.PI); }")
    pg.wait_for_timeout(1500)
    r0 = pg.evaluate("() => window.__demo.pirates.list[0].mode")
    pg.evaluate("() => { const d = window.__demo, B = d.land.cities.find(c => c.id === 'tiro').berths[0]; d.ship.x = B.ax; d.ship.y = B.ay; }")
    pg.wait_for_timeout(300)
    r = pg.evaluate("() => ({ modo: window.__demo.pirates.list[0].mode, aviso: document.getElementById('away').textContent })")
    check('si te refugias junto a un puerto, el lembos deja de perseguirte y se retira', r0 == 'chase' and r['modo'] == 'flee' and 'se atreve' in r['aviso'], [r0, r])

    # segunda entrega: se lanza a por ti, te embiste con el espolón y te aborda
    pg.evaluate(SEA)
    pg.evaluate("""() => { const d = window.__demo, s = d.state; s.cargo = { purpura: 10 }; s.weapons.lanzas = 0; s.weapons.escudos = 0; s.hull = 100; s.changed();
      d.ship.h = d.ship.desired = Math.PI / 2; // de costado: el espolón da el golpe entero
      d.state.constructor.rand = () => 0.5; const p = d.pirates.add('gran', d.ship.x + 240, d.ship.y, Math.PI); p.mode = 'chase'; p.chaseT = 99; }""")
    r = pg.evaluate("""async () => { const d = window.__demo, out = { modes: [] }, sleep = ms => new Promise(r => setTimeout(r, ms));
      // hasta 40 s: en GitHub el navegador va lento y el tiempo del juego avanza más despacio que el real
      // (el abordaje dura CUT_S + BOARD_S = 6,5 s de juego); se sale en cuanto el pirata huye
      for (let i = 0; i < 200; i++) { await sleep(200); const p = d.pirates.list[0]; if (!p) break;
        if (out.modes.at(-1) !== p.mode) out.modes.push(p.mode);
        if (p.mode === 'board' && out.lenta === undefined) { await sleep(300); out.lenta = Math.abs(d.ship.v) < 6; out.cartel = document.getElementById('away').textContent; }
        if (p.mode === 'flee') break; }
      d.state.constructor.rand = Math.random;
      return { ...out, casco: Math.round(d.state.hull), carga: d.state.cargo, aviso: document.getElementById('away').textContent }; }""")
    check('la gran hemiolia se lanza a por ti, te embiste (−26 de casco), te engancha y te aborda; enganchado no te mueves',
          r['modes'][:3] == ['close', 'board', 'flee'] and r['casco'] <= 100 - 26 and r['lenta'] and 'garfios' in r['cartel'], r)
    check('pierdes el abordaje (sin lanzas ni escudos contra 24 piratas): se llevan toda la carga',
          r['carga'] == {} and 'Te han abordado' in r['aviso'] and 'toda la carga' in r['aviso'], r)

    # batallas 1: aviso de embestida, cortar los cabos, órdenes y «Agua»
    pg.evaluate(SEA)
    pg.evaluate("""() => { const d = window.__demo; d.state.hull = 100; d.state.changed();
      const p = d.pirates.add('hemiolia', d.ship.x + 270, d.ship.y, Math.PI); p.mode = 'close'; }""")
    pg.wait_for_timeout(250)
    r = pg.evaluate("() => ({ carga: window.__demo.pirates.list[0].charging, aviso: document.getElementById('away').textContent })")
    check('una hemiolia que carga de frente avisa «¡Van a embestir!»', r['carga'] and 'Van a embestir' in r['aviso'], r)
    pg.evaluate("""() => { const d = window.__demo, p = d.pirates.list[0]; Object.assign(p, { mode: 'board', boardT: 0, x: d.ship.x + 60, y: d.ship.y }); }""")
    pg.wait_for_timeout(200)
    r = pg.evaluate("() => { const b = document.getElementById('boardBar'); return { on: b.classList.contains('on'), cut: !!b.querySelector('[data-act=cut]') }; }")
    check('al engancharte sale «¡Cortad los cabos!»', r == {'on': True, 'cut': True}, r)
    pg.click('#boardBar [data-act=cut]'); pg.wait_for_timeout(200)
    r = pg.evaluate("() => { const p = window.__demo.pirates.list[0]; return { modo: p.mode, cool: p.cutCool > 0, aviso: document.getElementById('away').textContent }; }")
    check('tocándolo a tiempo te sueltas y tardan en volver a intentarlo', r['modo'] == 'close' and r['cool'] and 'Cabos cortados' in r['aviso'], r)
    # fallo visto por Javier (2027-01-01): tras cortar los cabos, el botón se quedaba en la pantalla
    r = pg.evaluate("() => document.getElementById('boardBar').classList.contains('on')")
    check('tras cortar los cabos, el panel del abordaje se va', r is False, r)
    pg.evaluate("""() => { const d = window.__demo, p = d.pirates.list[0]; Object.assign(p, { mode: 'board', boardT: 2.6, cutCool: 0 }); }""")
    pg.wait_for_timeout(200)
    r = pg.evaluate("() => [...document.querySelectorAll('#boardBar [data-order]')].map(b => b.dataset.order)")
    check('después, las tres órdenes: defender la carga, al ataque y rendirse', r == ['defend', 'attack', 'surrender'], r)
    pg.click('#boardBar [data-order=defend]'); pg.wait_for_timeout(150)
    r = pg.evaluate("() => ({ orden: window.__demo.pirates.order, marcada: !!document.querySelector('#boardBar [data-order=defend].on') })")
    check('la orden elegida queda marcada', r == {'orden': 'defend', 'marcada': True}, r)
    pg.evaluate("() => { const d = window.__demo; d.pirates.reset(); d.pirates.next = 1e9; d.state.burnT = 14; }")
    pg.wait_for_timeout(200)
    on = pg.evaluate("() => document.getElementById('water').classList.contains('on')")
    pg.click('#water'); pg.wait_for_timeout(150)
    r = pg.evaluate("() => ({ fuego: window.__demo.state.burnT, remo: window.__demo.state.waterRowK })")
    check('con tu barco ardiendo sale «Agua»: cada cubo quita fuego y mientras tanto se rema menos', on and r['fuego'] < 10 and r['remo'] < 1, [on, r])
    pg.evaluate("() => { window.__demo.state.burnT = 0; }")

    # te hunden ardiendo: se hunde entre llamas, se van los piratas y, sin rescate, gaulo pequeño en el puerto más cercano
    pg.evaluate(SEA)
    pg.evaluate("() => { const d = window.__demo; d.state.hull = 1; d.state.burnT = 10; d.state.money = 555; d.state.wageAcc = 0; d.state.upkeepAcc = 0; /* que no se cobre 1 moneda de sueldo en medio de la prueba */ const p = d.pirates.add('gran', d.ship.x + 230, d.ship.y, Math.PI); p.mode = 'chase'; p.reload = 0; }")
    pg.wait_for_timeout(1500)
    r = pg.evaluate("() => { const d = window.__demo; return { modo: d.ship.mode, fuego: d.state.wreck && d.state.wreck.fire, piratas: d.pirates.list.length }; }")
    check('si los piratas o el fuego te hunden, el barco se hunde ardiendo y los piratas se van', r == {'modo': 'wreck', 'fuego': True, 'piratas': 0}, r)
    pg.wait_for_timeout(4200)
    pg.click('#wreck [data-act=none]'); pg.wait_for_timeout(400)
    r = pg.evaluate("""() => { const d = window.__demo, s = d.state;
      return { nivel: s.shipLevel, marineros: s.crew, capitan: s.captain, monedas: s.money, modo: d.ship.mode, piratas: d.pirates.list.length,
               aviso: document.getElementById('away').textContent }; }""")
    check('sin rescate: gaulo pequeño atracado con 8 marineros nuevos y sin capitán (conservas las monedas)',
          r['nivel'] == 1 and r['marineros'] == 8 and r['capitan'] is None and r['monedas'] == 555 and r['modo'] == 'docked' and r['piratas'] == 0
          and 'Sin rescate' in r['aviso'], r)
    check('sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()
    test_asedio(b)
    test_abordar(b)


def test_asedio(b):
    """Asedios (game/state_siege.js): aviso, pestaña Defensa, barcos frente al puerto, resistir y caer."""
    print('\n[piratas] asedios: aviso, barcos frente al puerto, resistir y caer')
    pg = open_page(b, ship=2)
    pg.evaluate("() => { const s = window.__demo.state; s.startSiege('sidon', 'piratas'); }")
    pg.wait_for_timeout(300)
    r = pg.evaluate("() => ({ aviso: document.getElementById('away').textContent, notas: document.getElementById('notes').classList.contains('on') })")
    check('se anuncia: «¡Piratas van hacia Sidón!» con sus barcos y cuándo llegan, y sale en los avisos del mar',
          'Piratas van hacia Sidón' in r['aviso'] and 'llegan en 10 min' in r['aviso'] and r['notas'], r)
    pg.evaluate("""() => { const d = window.__demo, c = d.land.cities.find(x => x.id === 'sidon'), B = c.berths[0];
      d.state.weapons.arcos = 12; d.state.arrows = 300;
      Object.assign(d.ship, { mode: 'sail', berth: null, port: null, stow: 0, x: B.ax, y: B.ay, v: 0, sailUp: false });
      d.cam.x = d.ship.x; d.cam.y = d.ship.y; d.state.advance(10 * 60 + 2); }""")
    pg.wait_for_timeout(600)
    r = pg.evaluate("""() => { const d = window.__demo; return { aviso: document.getElementById('away').textContent,
      barcos: d.pirates.list.filter(p => p.siege !== null).map(p => p.type) }; }""")
    check('al llegar, «¡Sidón está sitiada!» y sus barcos dan vueltas frente al puerto (gran hemiolia y dos hemiolias)',
          'Sidón está sitiada' in r['aviso'] and sorted(r['barcos']) == ['gran', 'hemiolia', 'hemiolia'], r)
    infl0 = pg.evaluate("() => window.__demo.state.influenceAt('sidon')")
    pg.evaluate("() => { for (const p of window.__demo.pirates.list) p.hull = 0; }")
    pg.wait_for_timeout(800)
    r = pg.evaluate("() => { const s = window.__demo.state; return { siege: s.siege, won: s.siegeResult && s.siegeResult.won, infl: s.influenceAt('sidon'), aviso: document.getElementById('away').textContent }; }")
    check('hundidos los tres, Sidón resiste: +15 de influencia (5 por barco) y «¡Sidón resiste!»',
          r['siege'] is None and r['won'] and r['infl'] >= min(100, infl0 + 15) and 'resiste' in r['aviso'], r)
    # una villa sin defensa cae ante una trirreme griega: mercado saqueado y vuelve a pueblo
    pg.evaluate("""() => { const d = window.__demo, s = d.state; s.setGrowth({ ...s.growth, aco: 150 });
      d.land.rebuildCity(d.land.cities.find(c => c.id === 'aco'));
      s.startSiege('aco', 'griegos'); s.constructor.rand = () => 0.5; }""")
    pg.wait_for_timeout(200)
    houses = pg.evaluate("() => window.__demo.land.cities.find(c => c.id === 'aco').buildings.length")
    pg.evaluate("() => window.__demo.state.advance(18 * 60 + 2)")
    pg.wait_for_timeout(600)
    r = pg.evaluate("""() => { const d = window.__demo, s = d.state; s.constructor.rand = Math.random;
      return { won: s.siegeResult.won, level: s.cityLevel('aco'), casas: d.land.cities.find(c => c.id === 'aco').buildings.length,
               aviso: document.getElementById('away').textContent }; }""")
    check('Aco cae: «¡Aco ha caído!», vuelve a ser un pueblo y se dibuja más pequeña',
          not r['won'] and r['level'] == 1 and r['casas'] < houses and 'Aco ha caído' in r['aviso'], (houses, r))
    check('sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()


# fallo visto por Javier (2026-12-26): un pirata pegado a tu barco, junto a Tiro, y tus marineros solo
# con espadas: no salía nada que tocar. Ahora sale «Abordar»
def test_abordar(b):
    print('\n[piratas] abordar tú: solo con espadas, al pirata que se retira pegado a ti')
    pg = open_page(b, ship=2)
    pg.evaluate(SEA)
    pg.evaluate("""() => { const d = window.__demo, s = d.state, w = s.weapons;
      Object.assign(w, { arcos: 0, lanzas: 0, escudos: 0, espadas: s.crew }); s.arrows = 0; s.fireArrows = 0; s.changed();
      const p = d.pirates.add('lembos', d.ship.x + 70, d.ship.y, Math.PI, 'mal'); p.mode = 'flee'; }""")
    pg.wait_for_timeout(500)
    r = pg.evaluate(BAR)
    check('con un pirata pegado salen los botones, aunque se esté retirando', r['on'], r)
    check('sin arcos ni lanzas, flechas, fuego y lanzas apagados; «Abordar» encendido con tus 12 marineros',
          all(r['b'][k]['off'] for k in ('flechas', 'fuego', 'lanzas')) and not r['b']['abordar']['off'] and r['b']['abordar']['n'] == '12', r)
    pg.click('#combat [data-k=abordar]')
    pg.wait_for_timeout(300)
    r = pg.evaluate("() => ({ modo: window.__demo.pirates.list[0].mode, fase: (window.__demo.pirates.boardState || {}).phase, aviso: document.getElementById('away').textContent })")
    check('al tocarlo, se le aborda: lucha al ataque y aviso «¡Al abordaje!»', r['modo'] == 'board' and r['fase'] == 'fight' and 'Al abordaje' in r['aviso'], r)
    pg.wait_for_timeout(int((5 + 1) * 1000))
    r = pg.evaluate("() => ({ modo: (window.__demo.pirates.list[0] || {}).mode, aviso: document.getElementById('away').textContent })")
    check('la lucha se decide y el pirata huye (o se hunde)', r['modo'] in ('flee', 'sinking', None) and ('Abordaje' in r['aviso'] or 'abordado' in r['aviso']), r)
    check('sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()

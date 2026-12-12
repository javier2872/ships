"""Piratas: te ven y te persiguen, botones de combate (flechas, fuego y lanzas) con su recarga,
el pirata arde y se hunde (botín), se retiran si atracas y, si te hunden, vuelves a Tiro con el
gaulo pequeño."""
from helpers import check, open_page

SEA = """() => { const d = window.__demo, s = d.state, B = d.ship.berth || d.land.cities.find(c => c.id === 'tiro').berths[0];
  s.weapons.arcos = 10; s.weapons.lanzas = 8; s.fireArrows = 40; s.changed();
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
    pg.evaluate("() => { const d = window.__demo; d.pirates.add('hemiolia', d.ship.x + 400, d.ship.y, Math.PI); }")
    pg.wait_for_timeout(2500)
    r = pg.evaluate("() => ({ modo: window.__demo.pirates.list[0].mode, aviso: document.getElementById('away').textContent })")
    check('la hemiolia te ve y te persigue, con el aviso «¡Piratas!»', r['modo'] == 'chase' and 'Una hemiolia pirata te ha visto' in r['aviso'], r)
    pg.evaluate("() => { const d = window.__demo, p = d.pirates.list[0]; p.x = d.ship.x + 250; p.y = d.ship.y; }")
    pg.wait_for_timeout(200)
    r = pg.evaluate(BAR)
    check('botones Flechas (10 arcos), Fuego (40) y Lanzas (8, apagado: lejos)',
          r['on'] and r['b']['flechas'] == {'off': False, 'n': '10'} and r['b']['fuego'] == {'off': False, 'n': '40'} and r['b']['lanzas']['off'], r)
    h0 = pg.evaluate('() => window.__demo.pirates.list[0].hull')
    pg.click('#combat [data-k=flechas]'); pg.wait_for_timeout(150)
    r = pg.evaluate("""() => { const d = window.__demo, p = d.pirates.list[0], b = document.querySelector('#combat [data-k=flechas]');
      return { hull: p.hull, ring: b.style.getPropertyValue('--p'), shots: d.pirates.shots.length }; }""")
    check('Flechas: 10 de daño, el anillo de recarga se vacía y las flechas vuelan', h0 - r['hull'] == 10 and r['ring'] != '100%' and r['shots'] > 0, [h0, r])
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

    # te hunden: vuelves a Tiro con el gaulo pequeño
    pg.evaluate(SEA)
    pg.evaluate("() => { const d = window.__demo; d.state.hull = 1; d.state.money = 555; const p = d.pirates.add('gran', d.ship.x + 230, d.ship.y, Math.PI); p.mode = 'chase'; p.reload = 0; }")
    pg.wait_for_timeout(1500)
    r = pg.evaluate("""() => { const d = window.__demo, s = d.state;
      return { nivel: s.shipLevel, marineros: s.crew, monedas: s.money, modo: d.ship.mode, puerto: d.ship.port && d.ship.port.id, piratas: d.pirates.list.length,
               aviso: document.getElementById('away').textContent }; }""")
    check('si los piratas hunden tu barco vuelves atracado en Tiro con el gaulo pequeño (conservas las monedas)',
          r['nivel'] == 1 and r['marineros'] == 8 and r['monedas'] == 555 and r['modo'] == 'docked' and r['puerto'] == 'tiro' and r['piratas'] == 0
          and 'destruido' in r['aviso'], r)
    check('sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()

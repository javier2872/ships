"""Edificios y almacén (fase 2 de la ventana de la ciudad): comprar almacén, construir edificios
que producen para ti cada día, talleres que gastan materias de tu almacén, límites, mover
mercancías entre el barco y el almacén, y partida guardada."""
from helpers import check, open_page
from test_ciudad import DOCK

ST = """() => { const s = window.__demo.state; return { money: s.money, wh: JSON.parse(JSON.stringify(s.warehouses)),
  b: JSON.parse(JSON.stringify(s.buildings)), cargo: { ...s.cargo }, tabs: [...document.querySelectorAll('#cityWin .tabs [data-tab]')].map(b => b.dataset.tab) }; }"""


def test_edificios(b):
    print('\n[edificios] almacén y edificios propios en la ciudad')
    pg = open_page(b)
    pg.evaluate(f"({DOCK})('sidon')")
    pg.evaluate("() => { window.__demo.state.money = 6000; }")
    pg.click('#enterCity'); pg.wait_for_timeout(200)
    pg.click('#cityWin .tabs [data-tab=ciudad]'); pg.wait_for_timeout(200)
    r = pg.evaluate("""() => { const w = document.getElementById('cityWin'), s = window.__demo.state, c = window.__demo.land.cities.find(c => c.id === 'sidon');
      return { edificios: [...w.querySelectorAll('[data-building]')].map(e => e.dataset.building), produce: c.produce,
               bloqueados: [...w.querySelectorAll('[data-act=build]')].every(b => b.disabled), sinAlmacen: s.build(c, 'purpura'),
               tabs: [...w.querySelectorAll('.tabs [data-tab]')].map(b => b.dataset.tab) }; }""")
    check('la pestaña Ciudad ofrece un edificio por cada mercancía que produce Sidón', r['edificios'] == r['produce'], r)
    check('sin almacén no se puede construir', r['bloqueados'] and r['sinAlmacen'] is False, r)

    m0 = pg.evaluate("() => window.__demo.state.money")
    pg.click('#cityWin [data-act=warehouse]'); pg.wait_for_timeout(150)
    st = pg.evaluate(ST)
    check('comprar el almacén cuesta 400 monedas y lleva a cargar en el Muelle', st['money'] == m0 - 400 and 'sidon' in st['wh'] and bool(pg.evaluate("() => document.querySelector('#cityWin [data-warehouse] [data-tab=muelle]')")), st)

    m0 = st['money']
    pg.click('#cityWin [data-act=build][data-id=purpura]'); pg.wait_for_timeout(150)
    st = pg.evaluate(ST)
    check('construir una mina de púrpura: pesquería de múrice (750 monedas)', st['b'].get('sidon', {}).get('purpura') == 1 and st['money'] == m0 - 750, st)
    r = pg.evaluate("""() => { const s = window.__demo.state, c = window.__demo.land.cities.find(c => c.id === 'sidon');
      for (let i = 0; i < 5; i++) s.build(c, 'purpura');
      return { purpura: s.count('sidon', 'purpura'), madera: s.build(c, 'madera') }; }""")
    # madera: Sidón la necesita y no la produce
    check('como máximo 3 edificios iguales y solo de lo que produce la ciudad', r == {'purpura': 3, 'madera': False}, r)

    # una hora: las minas producen y se paga el mantenimiento (y los sueldos, jugando)
    r = pg.evaluate("""() => { const s = window.__demo.state, B = window.__demo.Buildings; const m = s.money, up = s.upkeep(), crew = s.crew;
      s.advance(3600); return { purpura: s.stored('sidon', 'purpura'), pagado: m - s.money, esperado: up + crew * 12, up, h: B.forGood('purpura').perHour, coste: B.forGood('purpura').cost }; }""")
    check('en una hora las 3 pesquerías de múrice (6,3/hora cada una, se pagan en ~4 h) dejan ~19 de púrpura y se paga el mantenimiento y los sueldos',
          18 <= r['purpura'] <= 19 and abs(r['pagado'] - r['esperado']) <= 1 and r['up'] == 5 + 3 * 28 and r['h'] == 6.3 and r['coste'] == 750, r)

    # taller: gasta de tu almacén lo que necesita
    # (en Tiro: desde el 2027-01-01 Sidón no hace herramientas)
    r = pg.evaluate("""() => { const s = window.__demo.state, c = window.__demo.land.cities.find(c => c.id === 'tiro');
      s.money += 2000; s.buyWarehouse('tiro'); const W = s.warehouses.tiro;
      s.build(c, 'herramientas'); W.hierro = 1; W.madera = 5; s.advance(1800);
      const a = { herr: s.stored('tiro', 'herramientas'), hierro: s.stored('tiro', 'hierro'), madera: s.stored('tiro', 'madera'), falta: s.lastReport.tiro.herramientas.short };
      s.advance(1800); return { a, b: { herr: s.stored('tiro', 'herramientas'), falta: s.lastReport.tiro.herramientas.short } }; }""")
    check('la herrería gasta hierro y madera de tu almacén: con 1 de hierro hace 1 herramienta',
          r['a']['herr'] == 1 and r['a']['hierro'] == 0 and r['a']['madera'] == 4, r)
    check('sin hierro la herrería no fabrica y se avisa de lo que falta', r['b']['herr'] == 1 and r['b']['falta'] == ['hierro'], r)

    # almacén lleno
    r = pg.evaluate("""() => { const s = window.__demo.state, W = s.warehouses.sidon; for (const k in W) delete W[k];
      W.sal = 149; s.advance(3600); return { purpura: s.stored('sidon', 'purpura'), total: s.storedUsed('sidon'), lleno: s.lastReport.sidon.purpura.full }; }""")
    check('el almacén guarda como mucho 150 de espacio: 2 de púrpura (½ cada una) lo llenan y los edificios se paran', r == {'purpura': 2, 'total': 150, 'lleno': True}, r)

    # mover entre barco y almacén con los botones
    pg.evaluate("() => { const s = window.__demo.state, W = s.warehouses.sidon; for (const k in W) delete W[k]; W.purpura = 150; s.cargo = { lana: 7 }; s.changed(); }")
    pg.click('#cityWin .tabs [data-tab=muelle]'); pg.wait_for_timeout(150)
    pg.click('#cityWin [data-act=toWarehouse][data-id=lana][data-n="999"]'); pg.wait_for_timeout(100)
    pg.click('#cityWin [data-act=toShip][data-id=purpura][data-n="999"]'); pg.wait_for_timeout(100)
    st = pg.evaluate(ST)
    check('«Todo» deja la lana en el almacén y carga la púrpura hasta llenar la bodega (120 de púrpura = 60 de espacio)',
          st['cargo'] == {'purpura': 120} and st['wh']['sidon'] == {'purpura': 30, 'lana': 7}, st)
    pg.click('#cityWin [data-act=toWarehouse][data-id=purpura][data-n="5"]'); pg.wait_for_timeout(100)
    st = pg.evaluate(ST)
    check('«+5» devuelve 5 de púrpura al almacén', st['cargo'] == {'purpura': 115} and st['wh']['sidon']['purpura'] == 35, st)

    # partida guardada
    before = pg.evaluate(ST)
    pg.reload(); pg.wait_for_function('() => window.__demo && window.__demo.ui', timeout=20000); pg.wait_for_timeout(400)
    after = pg.evaluate(ST)
    check('el almacén y los edificios se guardan con la partida', before['wh'] == after['wh'] and before['b'] == after['b'], [before, after])
    check('sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()

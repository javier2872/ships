"""Ventana de la ciudad (con el barco atracado): pestañas, mercado (comprar lo que produce y
vender lo que necesita, con precios que cambian), puerto (bodega, marineros, armamento), paso
de los días y partida guardada. También que se vea bien en 5 tamaños de pantalla."""
from helpers import check, open_page, SLEEP, VIEWS

# atraca el barco al instante en una ciudad (sin hacer la maniobra)
DOCK = f"""async id => {{ const d = window.__demo, sleep = {SLEEP};
  const c = d.land.cities.find(c => c.id === id), B = c.berths[0];
  Object.assign(d.ship, {{ mode: 'docked', port: c, berth: B, x: B.x, y: B.y, h: B.h, v: 0, sailUp: false, stow: 1 }});
  d.cam.x = B.x; d.cam.y = B.y; await sleep(900); }}"""
WIN = """() => { const w = document.getElementById('cityWin'), s = window.__demo.state;
  return { on: w.classList.contains('on'), title: w.querySelector('.title').textContent,
           tabs: [...w.querySelectorAll('.tabs [data-tab]')].map(b => b.textContent), tab: window.__demo.cityWin.tabId,
           money: s.money, cargo: { ...s.cargo }, crew: s.crew, weapons: { ...s.weapons } }; }"""


def test_ciudad(b):
    print('\n[ciudad] ventana de la ciudad: mercado, puerto, tiempo real y partida guardada')
    pg = open_page(b, ship=3, crew=12)  # gaulo grande con 12: se puede contratar
    st = pg.evaluate(WIN)
    check('partida nueva: 1000 monedas, 12 marineros, bodega vacía',
          st['money'] == 1000 and st['crew'] == 12 and not st['cargo'], st)

    # navegando junto a Tiro: no se puede entrar en la ciudad; el nombre es solo un nombre (tocarlo no abre nada)
    r = pg.evaluate(f"""async () => {{ const d = window.__demo, sleep = {SLEEP}; const c = d.land.cities.find(c => c.id === 'tiro');
      d.ship.mode = 'sail'; d.ship.x = c.port[0] - 150; d.ship.y = c.port[1]; d.ship.v = 0; d.ship.sailUp = false; d.cam.z = 0.8; await sleep(1500);
      const L = d.land.labelRects.find(r => r.c === c); d.ui.tapAt((L.x0 + L.x1) / 2, (L.y0 + L.y1) / 2);
      const res = {{ enter: document.getElementById('enterCity').classList.contains('on'), card: document.getElementById('cityCard').classList.contains('on'),
                     win: document.getElementById('cityWin').classList.contains('on') }};
      d.ui.closeCard(); return res; }}""")
    check('navegando no aparece «Entrar en …» y tocar el nombre de la ciudad no abre nada',
          not r['enter'] and not r['card'] and not r['win'], r)

    # atracado: botón «Entrar en Tiro» y ventana con 4 pestañas
    pg.evaluate(f"({DOCK})('tiro')")
    pg.wait_for_timeout(500)
    txt = pg.evaluate("() => { const e = document.getElementById('enterCity'); return e.classList.contains('on') ? e.textContent : ''; }")
    check('atracado aparece el botón «Entrar en Tiro»', txt == 'Entrar en Tiro', txt)
    pg.click('#enterCity'); pg.wait_for_timeout(300)
    st = pg.evaluate(WIN)
    check('«Entrar en Tiro» abre la ventana de Tiro con Muelle, Astillero, Tripulación, Mercado, Ciudad, Misiones y Bajos fondos (empieza en Muelle)',
          st['on'] and st['title'] == 'Tiro' and st['tabs'] == ['Muelle', 'Astillero', 'Tripulación', 'Mercado', 'Ciudad', 'Defensa', 'Misiones', 'Palacio', 'Bajos fondos'] and st['tab'] == 'muelle', st)
    r = pg.evaluate("() => document.querySelector('#cityWin .body .intro').textContent")
    check('cada pestaña dice para qué sirve en su primera línea («Muelle: carga y descarga tu barco»)', r == 'Muelle: carga y descarga tu barco', r)
    pg.click('#cityWin .x'); pg.wait_for_timeout(200)
    r = pg.evaluate(f"""async () => {{ const d = window.__demo, sleep = {SLEEP}; await sleep(300);
      const L = d.land.labelRects.find(r => r.c.id === 'tiro'); d.ui.tapAt((L.x0 + L.x1) / 2, (L.y0 + L.y1) / 2); await sleep(200);
      const nombre = {{ win: document.getElementById('cityWin').classList.contains('on'), card: document.getElementById('cityCard').classList.contains('on') }};
      document.querySelector('#toast .res').click(); await sleep(200);
      const panel = {{ win: document.getElementById('cityWin').classList.contains('on'), card: document.getElementById('cityCard').dataset.city }};
      d.ui.closeCard(); document.getElementById('enterCity').click(); await sleep(200);
      return {{ nombre, panel, entrar: document.getElementById('cityWin').classList.contains('on') }}; }}""")
    check('atracado: tocar el nombre no hace nada, el panel de recursos abre la ficha y solo «Entrar en Tiro» abre la ciudad',
          r == {'nombre': {'win': False, 'card': False}, 'panel': {'win': False, 'card': 'tiro'}, 'entrar': True}, r)

    # mercado de Tiro
    pg.click('#cityWin [data-tab=mercado]'); pg.wait_for_timeout(200)
    m = pg.evaluate("""() => { const w = document.getElementById('cityWin');
      return { buy: [...w.querySelectorAll('.buy [data-good]')].map(e => e.dataset.good), sell: [...w.querySelectorAll('.sell [data-good]')].map(e => e.dataset.good),
               produce: window.__demo.land.cities.find(c => c.id === 'tiro').produce, needs: window.__demo.land.cities.find(c => c.id === 'tiro').needs }; }""")
    check('el mercado de Tiro compra lo que produce y vende lo que necesita', m['buy'] == m['produce'] and m['sell'] == m['needs'], m)
    pre = pg.evaluate("() => { const s = window.__demo.state, m = s.markets.tiro; return { cost: m.costToBuy('purpura', 5), price: m.buyPrice('purpura'), stock: m.stock('purpura'), money: s.money }; }")
    pg.click('#cityWin [data-act=buy][data-id=purpura][data-n="5"]'); pg.wait_for_timeout(200)
    post = pg.evaluate("() => { const s = window.__demo.state, m = s.markets.tiro; return { price: m.buyPrice('purpura'), stock: m.stock('purpura'), money: s.money, purpura: s.have('purpura'), note: (document.querySelector('#cityWin .note') || {}).textContent }; }")
    check('comprar 5 de púrpura: se pagan, van a la bodega y bajan las existencias de Tiro',
          post['money'] == pre['money'] - pre['cost'] and post['purpura'] == 5 and post['stock'] == pre['stock'] - 5, [pre, post])
    check('al comprar, el precio sube', post['price'] >= pre['price'] and pre['cost'] > 5 * (pre['price'] - 1), [pre, post])
    check('aparece un aviso con lo comprado', bool(post['note']) and 'Púrpura' in post['note'], post['note'])
    r = pg.evaluate("""() => { const s = window.__demo.state, out = {};
      const money = s.money; s.money = 0; out.sinDinero = s.buy('tiro', 'cobre', 1); s.money = money;
      const cargo = { ...s.cargo }; s.cargo = { herramientas: s.capacity }; out.llena = s.buy('tiro', 'cobre', 1); s.cargo = cargo;
      out.noProduce = s.buy('tiro', 'lana', 1); out.noNecesita = s.sell('tiro', 'purpura', 1); return out; }""")
    check('no se compra sin monedas, con la bodega llena ni lo que la ciudad no produce; no se vende lo que no necesita',
          r == {'sinDinero': 0, 'llena': 0, 'noProduce': 0, 'noNecesita': 0}, r)

    # vender la púrpura en Aco, que la necesita
    pg.click('#cityWin .x')
    pg.evaluate(f"({DOCK})('aco')")
    pg.click('#enterCity'); pg.wait_for_timeout(200)
    pg.click('#cityWin [data-tab=mercado]'); pg.wait_for_timeout(200)
    pre = pg.evaluate("() => { const s = window.__demo.state; return { value: s.markets.aco.valueToSell('purpura', 5), money: s.money, stock: s.markets.aco.stock('purpura') }; }")
    pg.click('#cityWin [data-act=sell][data-id=purpura][data-n="999"]'); pg.wait_for_timeout(200)
    post = pg.evaluate("() => { const s = window.__demo.state; return { money: s.money, purpura: s.have('purpura'), stock: s.markets.aco.stock('purpura') }; }")
    check('en Aco se venden las 5 de púrpura con «Todo»: se cobran y suben sus existencias',
          post['money'] == pre['money'] + pre['value'] and post['purpura'] == 0 and post['stock'] == pre['stock'] + 5, [pre, post])
    check('comprar púrpura en Tiro y venderla en Aco da beneficio', post['money'] > 1000, post['money'])

    # tripulación (caras, moral, capitán, paga, contratar y despedir)
    pg.click('#cityWin [data-tab=muelle]'); pg.wait_for_timeout(200)
    r = pg.evaluate("() => ({ hire: !!document.querySelector('#cityWin [data-act=hire]'), armas: !!document.querySelector('#cityWin [data-act=buyWeapon]'), ciudad: !!document.querySelector('#cityWin .wh [data-tab=ciudad]') })")
    check('el Muelle es solo carga: sin contratar ni armas, y sin almacén solo un aviso (sin botón a Ciudad)', r == {'hire': False, 'armas': False, 'ciudad': False}, r)
    pg.click('#cityWin .tabs [data-tab=tripulacion]'); pg.wait_for_timeout(200)
    r = pg.evaluate("""() => { const w = document.getElementById('cityWin'), s = window.__demo.state;
      return { caras: w.querySelectorAll('.faces .sailor svg.face').length, crew: s.crew,
        nombres: [...w.querySelectorAll('.faces .sailor small')].map(e => e.textContent).join() === s.sailors.map(m => m.name).join(),
        ficha: !!w.querySelector('.sailorCard') }; }""")
    check('Tripulación muestra la cara y el nombre de cada marinero y la ficha del más descontento', r['caras'] == r['crew'] and r['nombres'] and r['ficha'], r)
    pg.evaluate("() => { window.__demo.state.sailors[2].morale = 10; }")
    pg.click('#cityWin .faces .sailor[data-i="2"]'); pg.wait_for_timeout(150)
    r = pg.evaluate("""() => { const c = document.querySelector('#cityWin .sailorCard'), s = window.__demo.state;
      return { nombre: c.textContent.includes(s.sailors[2].name), moral: c.textContent.includes('moral 10/100'), furioso: c.querySelector('circle').getAttribute('fill') }; }""")
    check('tocar un marinero muestra su ficha con su moral (furioso, aro rojizo)', r['nombre'] and r['moral'] and r['furioso'] == 'rgb(154,51,36)', r)
    pg.click('#cityWin [data-act=pay][data-id=generosa]'); pg.wait_for_timeout(150)
    r = pg.evaluate("() => ({ pay: window.__demo.state.payLevel, on: document.querySelector('#cityWin [data-act=pay].on').dataset.id })")
    check('la paga se elige en Tripulación (generosa)', r == {'pay': 'generosa', 'on': 'generosa'}, r)
    pg.click('#cityWin [data-act=pay][data-id=normal]'); pg.wait_for_timeout(100)
    pg.click('#cityWin [data-act=captainPick]'); pg.wait_for_timeout(150)
    r = pg.evaluate("() => [...document.querySelectorAll('#cityWin .capPick .cand')].map(c => +c.dataset.level)")
    check('elegir capitán: 3 candidatos, de aprendiz a maestro', r == [1, 2, 3], r)
    m0 = pg.evaluate("() => window.__demo.state.money")
    pg.click('#cityWin [data-act=captainHire][data-level="1"]'); pg.wait_for_timeout(150)
    r = pg.evaluate("() => ({ lvl: window.__demo.state.captainLevel, money: window.__demo.state.money, dlg: !!document.querySelector('#cityWin .capPick'), fire: !!document.querySelector('#cityWin [data-act=captainFire]') })")
    check('contratar al aprendiz cuesta 90 y aparece como capitán', r == {'lvl': 1, 'money': m0 - 90, 'dlg': False, 'fire': True}, r)
    pg.click('#cityWin [data-act=captainFire]'); pg.wait_for_timeout(100)
    m0 = pg.evaluate("() => window.__demo.state.money")
    pg.click('#cityWin [data-act=hire]'); pg.wait_for_timeout(100)
    st = pg.evaluate(WIN)
    check('contratar un marinero cuesta 25 monedas', st['crew'] == 13 and st['money'] == m0 - 25, st)
    for _ in range(5): pg.click('#cityWin [data-act=fire]'); pg.wait_for_timeout(60)
    st = pg.evaluate(WIN); dis = pg.evaluate("() => document.querySelector('#cityWin [data-act=fire]').disabled")
    check('no se puede bajar de 8 marineros', st['crew'] == 8 and dis, [st['crew'], dis])
    pg.click('#cityWin [data-tab=astillero]'); pg.wait_for_timeout(150)
    m0 = st['money']
    pg.click('#cityWin [data-act=buyWeapon][data-id=lanzas]'); pg.wait_for_timeout(100)
    st = pg.evaluate(WIN)
    check('comprar una lanza', st['weapons']['lanzas'] == 1 and st['money'] == m0 - 15, st)
    r = pg.evaluate("() => { const s = window.__demo.state; for (let i = 0; i < 20; i++) s.buyWeapon('arcos'); return s.weapons.arcos; }")
    check('como máximo un arma de cada tipo por marinero', r == 8, r)
    r = pg.evaluate("""() => { const s = window.__demo.state; s.money = 5000; s.shipLevel = 4; for (let i = 0; i < 30; i++) s.hire();
      for (const w of ['espadas', 'lanzas', 'arcos', 'escudos']) for (let i = 0; i < 30; i++) s.buyWeapon(w);
      const out = { crew: s.crew, weapons: { ...s.weapons } }; while (s.crew > 8) s.fire(); s.shipLevel = 3; return out; }""")
    check('como máximo 20 marineros y 20 espadas, 20 lanzas, 20 arcos y 20 escudos', r == {'crew': 20, 'weapons': {'espadas': 20, 'lanzas': 20, 'arcos': 20, 'escudos': 20}}, r)
    pg.evaluate("() => { window.__demo.state.buy('aco', 'trigo', 3); }")
    r = pg.evaluate("""() => { const w = document.getElementById('cityWin');
      return { llenos: w.querySelectorAll('.hold .slot.full').length, huecos: w.querySelectorAll('.hold .slot').length, dibujo: w.querySelector('.shipPic').width > 0 }; }""")
    pg.click('#cityWin [data-tab=muelle]'); pg.wait_for_timeout(150)
    r = pg.evaluate("""() => { const w = document.getElementById('cityWin');
      return { llenos: w.querySelectorAll('.hold .slot.full').length, huecos: w.querySelectorAll('.hold .slot').length, dibujo: w.querySelector('.shipPic').width > 0 }; }""")
    check('la bodega del gaulo grande muestra 80 de espacio: 3 de trigo (2 cada uno) llenan 6 huecos, y el dibujo del barco', r == {'llenos': 6, 'huecos': 80, 'dibujo': True}, r)

    # paso del tiempo (real): 10 min jugando
    r = pg.evaluate("""() => { const s = window.__demo.state, m = s.markets.tiro; m.goods.cobre.stock = 20; m.goods.lana.stock = 40; /* Tiro no tiene taller que gaste lana: solo la consume la ciudad */
      const a = { money: s.money, produce: m.stock('cobre'), need: m.stock('lana') };
      s.advance(600); return { a, b: { money: s.money, produce: m.stock('cobre'), need: m.stock('lana') }, crew: s.crew, t: m.goods.lana.target }; }""")
    check('10 min jugando: se pagan los sueldos (1 moneda por marinero cada 5 min), la ciudad produce lo suyo (el cobre) y consume lo que necesita (Tiro, grande: ×1,5)',
          r['b']['money'] == r['a']['money'] - 2 * r['crew'] and r['b']['produce'] == r['a']['produce'] + 40 and r['t'] == 45 and r['b']['need'] == r['a']['need'] - 30, r)

    # noticias que mueven los precios: una fiesta en la ciudad de la ventana sube algo que necesita
    r = pg.evaluate("""() => { const d = window.__demo, s = d.state, cid = d.cityWin.city.id, g = [...s.markets[cid].needs].sort((a, b) => d.Goods.price(b) - d.Goods.price(a))[0], p0 = s.sellPrice(cid, g);
      s.news = [{ kind: 'fiesta', city: cid, good: g, k: 1.8, v: 0, start: s.t, end: s.t + 30 * 60000, seq: 99 }];
      s.applyNews(); s.changed(); document.querySelector('#cityWin [data-tab=mercado]').click();
      const row = document.querySelector(`#cityWin .sell .row[data-good=${g}]`), line = document.querySelector('#cityWin .newsLine');
      return { p0, p1: s.sellPrice(cid, g), tag: row && (row.querySelector('.nw') || {}).textContent, line: line && line.textContent }; }""")
    check('una noticia (fiesta en la ciudad) sube ×1,8 lo que necesita y se ve en el Mercado con su etiqueta',
          abs(r['p1'] / r['p0'] - 1.8) < 0.08 and r['tag'] and r['tag'].startswith('▲ ×1,8 ·') and 'Fiesta de' in (r['line'] or ''), r)
    pg.evaluate("() => { const s = window.__demo.state; s.news = []; s.applyNews(); s.changed(); }")

    # bajos fondos: prestamista, perista, piratas y ronda
    pg.click('#cityWin [data-tab=bajos]'); pg.wait_for_timeout(150)
    r = pg.evaluate("""() => { const w = document.getElementById('cityWin'), h = [...w.querySelectorAll('h3')].map(e => e.textContent);
      return { h, svg: w.querySelectorAll('.body svg.uw').length, dark: !!w.querySelector('.tabs .dark.on') }; }""")
    check('la pestaña «Bajos fondos» (oscura) tiene prestamista, perista, piratas, rumores y ronda, con iconos SVG',
          r['h'] == ['El prestamista', 'El perista', 'Piratas en la taberna', 'Rumores de piratas', 'Ronda para la tripulación'] and r['svg'] >= 5 and r['dark'], r)
    m0 = pg.evaluate('() => window.__demo.state.money')
    pg.click('#cityWin [data-act=rumor]'); pg.wait_for_timeout(150)
    r = pg.evaluate("""() => { const s = window.__demo.state, row = document.querySelector('#cityWin .row.rumor');
      return { money: s.money, heard: s.heardRumor && s.heardRumor.text, row: row.textContent, btn: !!row.querySelector('button') }; }""")
    check('invitar a un vino al viejo marinero (5 monedas): cuenta el rumor de piratas de este turno',
          r['money'] == m0 - 5 and r['heard'] and r['heard'] in r['row'] and not r['btn'], r)
    m0 = pg.evaluate('() => window.__demo.state.money')
    pg.click('#cityWin [data-act=loan][data-id=pequeno]'); pg.wait_for_timeout(750)
    r = pg.evaluate("""() => { const s = window.__demo.state, w = document.getElementById('cityWin');
      return { money: s.money, owe: s.loan && s.loan.owe, repay: !!w.querySelector('[data-act=repay]'), loan: !!w.querySelector('[data-act=loan]') }; }""")
    check('pedir el préstamo pequeño: +200 monedas, debes 240 y solo queda «Devolver»',
          r == {'money': m0 + 200, 'owe': 240, 'repay': True, 'loan': False}, r)
    pg.click('#cityWin [data-act=repay]'); pg.wait_for_timeout(150)
    r = pg.evaluate('() => ({ money: window.__demo.state.money, loan: window.__demo.state.loan })')
    check('devolverlo cuesta 240', r == {'money': m0 - 40, 'loan': None}, r)
    r = pg.evaluate("""() => { const d = window.__demo, s = d.state, other = d.cityWin.city.id === 'sidon' ? 'tiro' : 'sidon';
      s.takeLoan('pequeno', other); s.changed(); document.querySelector('#cityWin [data-tab=bajos]').click();
      const w = document.getElementById('cityWin'), out = { repay: !!w.querySelector('[data-act=repay]'), txt: w.textContent.includes('solo se devuelve en ' + s.cityName(other)) };
      s.loan = null; s.money = s.money - 200; s.changed(); return out; }""")
    check('un préstamo pedido en otra ciudad solo se devuelve allí (aquí no sale «Devolver»)', r == {'repay': False, 'txt': True}, r)
    pg.evaluate("() => { const s = window.__demo.state; s.cargo = { ...s.cargo, lana: 2 }; for (const x of s.sailors) x.morale = 40; s.changed(); }")
    pg.click('#cityWin [data-tab=bajos]'); pg.wait_for_timeout(150)
    r = pg.evaluate("""() => { const s = window.__demo.state, m = s.money; document.querySelector('#cityWin [data-act=fence][data-id=lana][data-n="999"]').click();
      const a = { cobro: s.money - m, lana: s.cargo.lana || 0, precio: s.fencePrice('lana') };
      document.querySelector('#cityWin [data-act=round]').click();
      return { ...a, moral: s.sailors[0].morale, otra: document.querySelector('#cityWin [data-act=round]').disabled }; }""")
    check('el perista se queda la lana al 60 % y la ronda de vino sube +15 la moral (y espera una hora)',
          r['cobro'] == 2 * r['precio'] and r['lana'] == 0 and 54.9 < r['moral'] < 55.5 and r['otra'], r)
    pg.click('#cityWin [data-act=smuggle]'); pg.wait_for_timeout(750)
    pg.click('#cityWin [data-tab=misiones]'); pg.wait_for_timeout(150)
    r = pg.evaluate("() => ({ activa: window.__demo.state.active.some(m => m.smuggle), marca: !!document.querySelector('#cityWin .smug') })")
    check('aceptar el contrabando de los piratas: sale en Misiones marcado «Contrabando»', r == {'activa': True, 'marca': True}, r)
    # el riesgo es el de su tipo de carga, no siempre el 25 % de la mercancía
    r = pg.evaluate("""() => { const s = window.__demo.state, w = window.__demo.cityWin, m = s.active.find(x => x.smuggle), was = m.kind;
      const out = ['goods', 'armas', 'paquetes', 'gente'].map(k => { m.kind = k; w.render(); return +document.querySelector(`#cityWin [data-active="${m.id}"] small`).textContent.match(/(\\d+) % de que te pillen/)[1]; });
      m.kind = was; return out; }""")
    check('Misiones dice el riesgo de cada tipo de contrabando (25, 35, 45 y 30 %)', r == [25, 35, 45, 30], r)
    pg.evaluate("() => { const s = window.__demo.state; s.active = s.active.filter(m => !m.smuggle); s.cargo = {}; s.changed(); }")

    # motín: con 8 marineros y la moral media < 20, aviso en Tripulación
    r = pg.evaluate("""() => { const s = window.__demo.state, saved = s.sailors.map(x => ({ ...x })); while (s.crew > 8) s.fire();
      for (const x of s.sailors) x.morale = 15; s.changed(); document.querySelector('#cityWin [data-tab=tripulacion]').click();
      const t = (document.querySelector('#cityWin .mutiny') || {}).textContent || '';
      s.sailors = saved; s.changed(); return t; }""")
    check('con 8 marineros y la moral media por debajo de 20 Tripulación avisa del motín', 'motín' in r.lower(), r)

    # partida guardada
    before = pg.evaluate(WIN)
    pg.reload(); pg.wait_for_function('() => window.__demo && window.__demo.ui', timeout=20000); pg.wait_for_timeout(500)
    after = pg.evaluate(WIN)
    check('la partida se guarda: al volver a abrir el juego siguen las monedas, la carga y los marineros',
          all(before[k] == after[k] for k in ['money', 'cargo', 'crew', 'weapons']), [before, after])
    check('sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()

    # mejoras del 2026-12-13: Muelle sin almacén, comprar al almacén, casco junto a Reparar,
    # espadas y Flechas, y no zarpar con menos de 8 marineros
    pg = open_page(b, 1280, 720)
    pg.evaluate(f"({DOCK})('tiro')")
    pg.evaluate("() => { const s = window.__demo.state; s.money = 5000; }")
    pg.click('#enterCity'); pg.wait_for_timeout(250)
    pg.click('#cityWin .tabs [data-tab=muelle]'); pg.wait_for_timeout(100)
    r = pg.evaluate("() => ({ btn: !!document.querySelector('#cityWin .wh button'), txt: document.querySelector('#cityWin .wh').textContent })")
    check('Muelle sin almacén: solo el aviso, sin botón', not r['btn'] and 'No tienes almacén en Tiro' in r['txt'], r)
    r = pg.evaluate("() => { const l = document.querySelector('#cityWin .ship .load'), h = document.querySelector('#cityWin .ship .hold'); return !!l && !!h && (l.compareDocumentPosition(h) & 4) > 0; }")
    check('Muelle: la lista de la bodega va encima de las casillas', r, r)
    pg.click('#cityWin .tabs [data-tab=mercado]'); pg.wait_for_timeout(100)
    check('Mercado sin almacén: no hay selector de destino', not pg.query_selector('#cityWin .buyTo'))
    pg.evaluate("() => { window.__demo.state.buyWarehouse('tiro'); window.__demo.cityWin.render(); }")
    pg.click('#cityWin .buyTo [data-to=warehouse]'); pg.wait_for_timeout(100)
    pg.click('#cityWin [data-act=buy][data-id=herramientas][data-n="5"]'); pg.wait_for_timeout(100)
    r = pg.evaluate("() => { const s = window.__demo.state; return { wh: s.stored('tiro', 'herramientas'), ship: s.cargo.herramientas || 0, on: document.querySelector('#cityWin .buyTo .on').dataset.to }; }")
    check('Mercado con almacén: «Llevar a: Almacén» y comprar +5 herramientas las deja en el almacén', r == {'wh': 5, 'ship': 0, 'on': 'warehouse'}, r)
    pg.click('#cityWin .buyTo [data-to=ship]'); pg.wait_for_timeout(100)
    pg.click('#cityWin [data-act=buy][data-id=herramientas][data-n="1"]'); pg.wait_for_timeout(100)
    r = pg.evaluate("() => window.__demo.state.cargo.herramientas || 0")
    check('…y con «Barco», a la bodega', r == 1, r)
    pg.click('#cityWin .tabs [data-tab=astillero]'); pg.wait_for_timeout(100)
    r = pg.evaluate("() => { const sec = document.querySelector('#cityWin .crewArms'); return { bar: !!sec.querySelector('.hullBar'), rep: !!sec.querySelector('[data-repair]'), names: [...sec.querySelectorAll('[data-weapon] .nm')].map(e => e.firstChild.textContent.trim()), fire: !!sec.querySelector('[data-arrows]') }; }")
    check('Astillero: la barra del casco está junto a Reparar; armas Espadas, Lanzas, Escudos y Flechas, y las flechas de fuego después',
          r['bar'] and r['rep'] and r['names'] == ['Espadas', 'Lanzas', 'Escudos', 'Arcos'] and r['fire'], r)
    pg.click('#cityWin .x'); pg.wait_for_timeout(100)
    pg.evaluate("() => { window.__demo.state.sailors.length = 6; }"); pg.wait_for_timeout(200)
    r = pg.evaluate("() => ({ off: document.getElementById('dock').classList.contains('off') })")
    pg.click('#dock'); pg.wait_for_timeout(300)
    r2 = pg.evaluate("() => ({ mode: window.__demo.ship.mode, aviso: (document.getElementById('away') || {}).textContent || '' })")
    check('con 6 marineros «Zarpar» sale apagado y al tocarlo avisa sin zarpar', r['off'] and r2['mode'] == 'docked' and 'Necesitas 8 marineros' in r2['aviso'], [r, r2])
    pg.evaluate("() => { const s = window.__demo.state; s.hire(); s.hire(); }"); pg.wait_for_timeout(200)
    pg.click('#dock'); pg.wait_for_timeout(400)
    r = pg.evaluate("() => window.__demo.ship.mode")
    check('con 8 marineros vuelve a zarpar', r == 'undocking', r)
    # la barra del casco lleva el nombre del barco y ya no es un botón; el estado del barco está en el mapa
    pg.evaluate("() => { const s = window.__demo.state; s.cargo = { vino: 6 }; s.weapons.espadas = 3; s.fireArrows = 20; s.changed(); }"); pg.wait_for_timeout(200)
    r = pg.evaluate("""() => { const s = window.__demo.state, h = document.getElementById('hull');
      return { nombre: h.querySelector('.nm').textContent === s.shipName, noBoton: getComputedStyle(h).pointerEvents === 'none',
               sinResumen: !document.getElementById('shipSum'), sinPanelMisiones: !document.getElementById('missions') }; }""")
    check('la barra del casco lleva el nombre del barco y no es un botón; en el mar ya no hay resumen del barco ni panel de misiones', all(r.values()), r)
    # mapa → «Ver barco»: ficha con escena, bodega, armamento y defensas; atracado, «Entrar en Tiro» abre el Muelle
    # (la prueba anterior acaba de zarpar: se vuelve a dejar atracado en Tiro)
    pg.evaluate("""() => { const d = window.__demo, c = d.land.ports.find(c => c.id === 'tiro'), B = c.berths[0];
      Object.assign(d.ship, { mode: 'docked', port: c, berth: B, x: B.x, y: B.y, h: B.h, v: 0, sailUp: false }); }""")
    pg.wait_for_timeout(300)
    pg.click('#minimap'); pg.wait_for_timeout(600)
    pg.click('#regionMap .profile .shipBtn'); pg.wait_for_timeout(800)
    r = pg.evaluate("""() => { const s = window.__demo.state, p = document.getElementById('shipCard'), t = p.textContent, cv = p.querySelector('canvas');
      const px = cv.getContext('2d').getImageData(cv.width >> 1, cv.height >> 1, 1, 1).data;
      return { on: p.classList.contains('on'), titulo: t.includes('«' + s.shipName + '»'), atracado: t.includes('Atracado en Tiro'),
               vino: /Vino\\s*6/.test(t), espadas: /Espadas\\s*3/.test(t), fuego: /Flechas de fuego\\s*20/.test(t), defensas: t.includes('Forro de plomo'),
               escena: px[3] > 0, entrar: !!p.querySelector('.go') && p.querySelector('.go').textContent.includes('Entrar en Tiro'),
               dentro: p.getBoundingClientRect().bottom <= innerHeight + 1 }; }""")
    check('en el mapa, «Ver barco» abre su ficha: escena, «Atracado en Tiro», bodega, armamento (espadas, flechas de fuego), defensas y «Entrar en Tiro»', all(r.values()), r)
    pg.click('#shipCard .x'); pg.wait_for_timeout(150)
    check('la ficha del barco se cierra con la ✕ (el mapa sigue abierto)',
          pg.evaluate("() => !document.getElementById('shipCard').classList.contains('on') && window.__demo.regionMap.isOpen"))
    pg.click('#regionMap .profile .shipBtn'); pg.wait_for_timeout(300)
    pg.click('#shipCard .go'); pg.wait_for_timeout(500)
    r = pg.evaluate("() => ({ mapa: window.__demo.regionMap.isOpen, ciudad: document.getElementById('cityWin').classList.contains('on'), pestana: (document.querySelector('#cityWin .tabs .on') || {}).textContent })")
    check('«Entrar en Tiro» cierra el mapa y abre la ciudad en el Muelle', not r['mapa'] and r['ciudad'] and r['pestana'] == 'Muelle', r)
    pg.evaluate("() => window.__demo.cityWin.close()"); pg.wait_for_timeout(200)
    # navegando: «Navegando cerca de …» con los nudos, sin botón de entrar, y la escena se mueve
    pg.evaluate("""() => { const d = window.__demo, B = d.ship.berth;
      Object.assign(d.ship, { mode: 'sail', berth: null, port: null, x: B.ax - 900, y: B.ay - 1500, h: -1.2, desired: -1.2, v: 40, sailUp: true }); d.cam.x = d.ship.x; d.cam.y = d.ship.y; }""")
    pg.wait_for_timeout(400); pg.click('#minimap'); pg.wait_for_timeout(500)
    pg.click('#regionMap .profile .shipBtn'); pg.wait_for_timeout(500)
    a1 = pg.evaluate("() => document.querySelector('#shipCard canvas').toDataURL()"); pg.wait_for_timeout(500)
    r = pg.evaluate("""(a1) => { const p = document.getElementById('shipCard'), t = p.querySelector('.hd').textContent;
      return { cerca: t.includes('Navegando cerca de'), nudos: /\\d+(,\\d)? nudos/.test(t), sinEntrar: !p.querySelector('.go'), mueve: p.querySelector('canvas').toDataURL() !== a1 }; }""", a1)
    check('navegando: «Navegando cerca de …» con los nudos, sin «Entrar» y el barco se mueve en la escena', all(r.values()), r)
    pg.mouse.click(int(pg.viewport_size['width'] * 0.98) - 60, int(pg.viewport_size['height']) - 30); pg.wait_for_timeout(200)
    check('sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()

    # la ventana en 5 tamaños de pantalla
    for W, H, tag in VIEWS:
        pg = open_page(b, W, H)
        pg.evaluate(f"({DOCK})('sidon')")
        r = pg.evaluate("""() => { const R = id => document.getElementById(id).getBoundingClientRect();
          const hit = (p, q) => p.left < q.right && q.left < p.right && p.top < q.bottom && q.top < p.bottom;
          return { solapan: hit(R('enterCity'), R('dock')) || hit(R('enterCity'), R('stick')) || hit(R('dock'), R('sail')) || hit(R('enterCity'), R('sail')),
                   dentro: R('enterCity').left >= 0 && R('dock').right <= innerWidth }; }""")
        check(f'[{tag}] «Entrar en Sidón» y «Zarpar» caben sin pisar el joystick ni la vela', not r['solapan'] and r['dentro'], r)
        pg.evaluate("() => { const s = window.__demo.state; s.money = 5000; s.buyWarehouse('sidon'); s.cargo = { lana: 3, sal: 2 }; }")
        pg.click('#enterCity'); pg.wait_for_timeout(250)
        bad = []
        for tab in ['muelle', 'astillero', 'tripulacion', 'mercado', 'ciudad', 'defensa', 'misiones', 'palacio', 'bajos']:
            pg.click(f'#cityWin .tabs [data-tab={tab}]'); pg.wait_for_timeout(150)
            r = pg.evaluate("""() => { const w = document.getElementById('cityWin'), q = s => w.querySelector(s).getBoundingClientRect();
              const x = q('.x'), bar = q('.tabs'), on = q('.tabs .on'), body = q('.body');
              const btns = [...w.querySelectorAll('.body button')].map(b => b.getBoundingClientRect()).filter(r => r.width);
              return { x: x.right <= innerWidth && x.top >= 0 && x.height >= 40, tabs: bar.right <= innerWidth && on.left >= bar.left - 1 && on.right <= bar.right + 1 && on.height >= 36 && on.top >= 4, arriba: w.querySelector('.head').getBoundingClientRect().top <= 12,
                       body: body.bottom <= innerHeight && body.height > 80, botones: btns.every(r => r.height >= 38 && r.right <= innerWidth + 1),
                       ancho: w.scrollWidth <= innerWidth }; }""")
            if not all(r.values()): bad.append({tab: r})
        check(f'[{tag}] la ventana cabe: ✕, la pestaña elegida entera (la fila se desliza si no caben las 9) y botones grandes dentro de la pantalla', not bad, bad)
        check(f'[{tag}] sin errores de JavaScript', not pg.errors, pg.errors)
        pg.close()
    test_toque_fantasma(b)
    test_crecer(b)
    test_defensa(b)
    test_palacio(b)


def test_crecer(b):
    """La partida de verdad: las ciudades empiezan con tamaños distintos y crecen con lo que les llevas."""
    print('\n[ciudad] las ciudades crecen: pueblo, villa, ciudad y metrópolis')
    pg = open_page(b, towns=True)
    r = pg.evaluate("() => { const s = window.__demo.state; return Object.fromEntries(s.cities.map(c => [c.id, s.cityInfo(c.id).name])); }")
    check('partida nueva: Sidón metrópolis, Tiro ciudad, Biblos y Aco villas y las demás pueblos',
          r == {'tiro': 'Ciudad', 'sarepta': 'Pueblo', 'aczib': 'Pueblo', 'sidon': 'Metrópolis', 'aco': 'Villa', 'berito': 'Pueblo', 'biblos': 'Villa', 'dor': 'Pueblo'}, r)
    # para ver cómo crece, Tiro vuelve a ser un pueblo
    pg.evaluate("""() => { const d = window.__demo, s = d.state; s.setGrowth({ ...s.growth, tiro: 0 }); d.land.rebuildCity(d.land.cities.find(c => c.id === 'tiro')); }""")
    pg.evaluate(f"({DOCK})('tiro')")
    pg.click('#enterCity'); pg.wait_for_timeout(250)
    pg.click('#cityWin .tabs [data-tab=mercado]'); pg.wait_for_timeout(150)
    r = pg.evaluate("""() => { const w = document.getElementById('cityWin'), d = window.__demo, c = d.land.cities.find(c => c.id === 'tiro');
      return { buy: [...w.querySelectorAll('.buy [data-good]')].map(e => e.dataset.good), sell: [...w.querySelectorAll('.sell [data-good]')].map(e => e.dataset.good),
               hint: w.querySelector('.buy .hint').textContent, crece: w.querySelector('.sell .hint').textContent, casas: c.buildings.length,
               templo: c.buildings.some(q => q.temple) }; }""")
    check('Tiro empieza siendo un pueblo: no produce nada y necesita madera, trigo, lana y frutas',
          r['buy'] == [] and r['sell'] == ['madera', 'trigo', 'lana', 'frutas'] and 'no produce nada' in r['hint'] and 'pueblo · 0/60' in r['crece'], r)
    check('un pueblo se dibuja pequeño (9 casas) y sin templo', r['casas'] <= 9 and not r['templo'], r)
    pg.click('#cityWin .tabs [data-tab=ciudad]'); pg.wait_for_timeout(150)
    t = pg.evaluate("() => document.querySelector('#cityWin [data-growth]').textContent.replace(/\\s+/g, ' ')")
    check('la pestaña Ciudad dice su tamaño y lo que le falta para crecer', 'Pueblo · 0/60' in t and 'Llévale 60 más' in t, t)
    r = pg.evaluate("""() => [...document.querySelectorAll('#cityWin [data-building]')].map(e => ({ id: e.dataset.building, locked: e.classList.contains('locked'),
      off: e.querySelector('button').disabled, txt: e.querySelector('button').textContent.trim() }))""")
    check('los edificios de lo que Tiro producirá salen desactivados, con el tamaño que le falta (cobre: villa; aceite, vino y herramientas: ciudad; púrpura: metrópolis)',
          [(b['id'], b['locked'], b['off'], b['txt']) for b in r] == [('cobre', True, True, 'Villa'), ('aceite', True, True, 'Ciudad'), ('vino', True, True, 'Ciudad'),
                                                                     ('herramientas', True, True, 'Ciudad'), ('purpura', True, True, 'Metrópolis')], r)

    # venderle 60 de lana: pasa a ser una villa
    pg.evaluate("() => { const s = window.__demo.state; s.shipLevel = 3; s.cargo = { lana: 40 }; s.changed(); }")
    pg.click('#cityWin .tabs [data-tab=mercado]'); pg.wait_for_timeout(150)
    pg.click('#cityWin .sell [data-act=sell][data-id=lana][data-n="999"]'); pg.wait_for_timeout(150)
    pg.evaluate("() => { const s = window.__demo.state; s.growCity('tiro', 20); s.changed(); }")
    pg.wait_for_timeout(500)
    pg.click('#cityWin .tabs [data-tab=mercado]'); pg.wait_for_timeout(150)
    r = pg.evaluate("""() => { const w = document.getElementById('cityWin'), d = window.__demo, s = d.state, c = d.land.cities.find(c => c.id === 'tiro');
      return { nivel: s.cityInfo('tiro').name, puntos: s.growth.tiro, buy: [...w.querySelectorAll('.buy [data-good]')].map(e => e.dataset.good),
               aviso: document.getElementById('away').textContent, casas: c.buildings.length, templo: c.buildings.some(q => q.temple) }; }""")
    check('venderle lo que necesita la hace crecer: con 60 Tiro ya es una villa y vende cobre',
          r['nivel'] == 'Villa' and r['puntos'] == 60 and r['buy'] == ['cobre'], r)
    check('al crecer sale el aviso «Tiro ya es una villa» con lo nuevo y se dibuja más grande, con su templo',
          'Tiro ya es una villa' in r['aviso'] and 'cobre' in r['aviso'].lower() and r['casas'] > 9 and r['templo'], r)

    pg.evaluate("() => { const d = window.__demo; d.state.money = 5000; d.state.buyWarehouse('tiro'); d.cityWin.open(d.land.cities.find(c => c.id === 'tiro'), 'ciudad'); }")
    pg.wait_for_timeout(200)
    r = pg.evaluate("""() => Object.fromEntries([...document.querySelectorAll('#cityWin [data-building]')].map(e => [e.dataset.building, e.querySelector('button').disabled]))""")
    check('ya villa, la mina de cobre se puede construir y los de más tamaño siguen desactivados',
          r == {'cobre': False, 'aceite': True, 'vino': True, 'herramientas': True, 'purpura': True}, r)
    pg.evaluate("() => window.__demo.cityWin.close()")
    # la ficha de la ciudad: tamaño y lo que tendrá al crecer
    r = pg.evaluate("""async () => { const d = window.__demo, c = d.land.cities.find(c => c.id === 'tiro'); d.cityWin.close(); d.ui.openCard(c);
      await new Promise(r => setTimeout(r, 200)); const k = document.getElementById('cityCard');
      const out = { txt: k.textContent.replace(/\\s+/g, ' '), later: k.querySelectorAll('.later img').length }; d.ui.closeCard(); return out; }""")
    check('la ficha dice «Villa · 60/210» y enseña lo que producirá y necesitará al crecer', 'Villa · 60/210' in r['txt'] and 'al crecer' in r['txt'] and r['later'] >= 4, r)

    # se guarda
    pg.reload(); pg.wait_for_function('() => window.__demo && window.__demo.ui', timeout=20000); pg.wait_for_timeout(400)
    r = pg.evaluate("() => { const d = window.__demo; return { nivel: d.state.cityLevel('tiro'), casas: d.land.cities.find(c => c.id === 'tiro').buildings.length }; }")
    check('al volver a abrir, Tiro sigue siendo una villa (y se dibuja como tal)', r['nivel'] == 2 and r['casas'] > 9, r)
    check('sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()


def test_defensa(b):
    """Pestaña Defensa: armero, granero y murallas (game/state_defense.js)."""
    print('\n[ciudad] defensa: armero, granero y murallas')
    pg = open_page(b, towns=True)
    # Sidón empieza siendo metrópolis (2026-12-26): para ver lo que quiere un pueblo, la volvemos pueblo
    pg.evaluate("""() => { const d = window.__demo, s = d.state; s.setGrowth({ ...s.growth, sidon: 0 }); d.land.rebuildCity(d.land.cities.find(c => c.id === 'sidon')); }""")
    pg.evaluate(f"({DOCK})('sidon')")
    pg.evaluate("() => { const s = window.__demo.state; s.money = 3000; s.cargo = { hierro: 10, madera: 12, trigo: 8 }; s.changed(); }")
    pg.click('#enterCity'); pg.wait_for_timeout(250)
    pg.click('#cityWin .tabs [data-tab=defensa]'); pg.wait_for_timeout(150)
    txt = pg.evaluate("() => document.querySelector('#cityWin .body').textContent.replace(/\\s+/g, ' ')")
    check('la pestaña Defensa dice para qué sirve y lo que quiere un pueblo (20 armas y 30 raciones)',
          'aguante un asedio' in txt and 'Arsenal · 5/20 armas' in txt and 'Granero · 7/30 raciones' in txt, txt[:300])
    pg.click('#cityWin [data-act=give][data-id=hierro]'); pg.wait_for_timeout(120)
    pg.click('#cityWin [data-act=give][data-id=madera]'); pg.wait_for_timeout(120)
    pg.click('#cityWin [data-act=give][data-id=trigo]'); pg.wait_for_timeout(120)
    r = pg.evaluate("() => { const s = window.__demo.state, d = s.defenseOf('sidon'); return { cargo: { ...s.cargo }, mats: { ...d.mats }, food: Math.round(d.food) }; }")
    check('«Entregar» deja en el armero el hierro y la madera (le faltan 15 armas) y en el granero el trigo',
          r['mats'] == {'hierro': 10, 'madera': 12} and r['food'] == 8 and r['cargo'] == {}, r)
    pg.evaluate("() => window.__demo.state.advance(3600)")
    pg.click('#cityWin .tabs [data-tab=defensa]'); pg.wait_for_timeout(150)
    r = pg.evaluate("() => { const s = window.__demo.state, i = s.defenseInfo('sidon'); return { arms: Math.round(i.arms), mine: Math.round(i.armsMine * 100), left: { ...s.defenseOf('sidon').mats } }; }")
    check('en una hora el armero de un pueblo hace 10 armas con hierro y madera (y se gasta un poco)', r['arms'] == 15 and r['left'] == {'madera': 2}, r)
    pg.click('#cityWin [data-act=work][data-id=guarnicion]'); pg.wait_for_timeout(150)
    r = pg.evaluate("() => { const s = window.__demo.state; return { built: s.defenseOf('sidon').works, power: s.defensePower('sidon'), up: s.defenseUpkeep(), money: s.money,"
                    " row: document.querySelector('#cityWin [data-work=guarnicion]').textContent.replace(/\\s+/g, ' ') }; }")
    check('se construye la guarnición: defensa +25 y sueldo de 10 monedas/hora', r['built'] == {'guarnicion': True} and r['power'] == 25 and r['up'] == 10 and 'Construida' in r['row'], r)
    pg.reload(); pg.wait_for_function('() => window.__demo && window.__demo.ui', timeout=20000); pg.wait_for_timeout(300)
    r = pg.evaluate("() => { const s = window.__demo.state; return { works: s.defenseOf('sidon').works, food: Math.round(s.defenseOf('sidon').food) }; }")
    check('al volver a abrir siguen la guarnición y el granero', r['works'] == {'guarnicion': True} and r['food'] >= 7, r)
    check('sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()


def test_palacio(b):
    """Pestaña Palacio: el rey te recibe con influencia 100 y te da cartas; si fallas, a prisión (game/state_royal.js)."""
    print('\n[ciudad] palacio: cartas del rey y prisión')
    pg = open_page(b)
    pg.evaluate(f"({DOCK})('tiro')")
    pg.click('#enterCity'); pg.wait_for_timeout(250)
    pg.click('#cityWin .tabs [data-tab=palacio]'); pg.wait_for_timeout(150)
    body = "() => document.querySelector('#cityWin .body').textContent.replace(/\\s+/g, ' ')"
    txt = pg.evaluate(body)
    check('sin influencia 100 el rey Azemilco no te recibe y no hay carta', 'Azemilco, rey de Tiro' in txt and 'Solo recibe' in txt
          and not pg.query_selector('#cityWin [data-act=letter]'), txt[:200])
    pg.evaluate("() => { const d = window.__demo; d.state.influence.tiro = 100; d.state.changed(); d.cityWin.render(); }")
    pg.wait_for_timeout(150)
    txt = pg.evaluate(body)
    check('con influencia 100 te ofrece una carta para Sarepta, perseguida por un lembos', 'Carta sellada para Eshmunazar de Sarepta' in txt and 'lembos' in txt, txt[:300])
    pg.click('#cityWin [data-act=letter]'); pg.wait_for_timeout(750)
    r = pg.evaluate("() => { const s = window.__demo.state, m = s.letter(); return { to: m && m.to, carta: s.cargo.carta, used: s.cargoUsed }; }")
    check('al aceptarla, la carta va en la bodega sin ocupar sitio', r == {'to': 'sarepta', 'carta': 1, 'used': 0}, r)
    pg.click('#cityWin .x'); pg.wait_for_timeout(150)
    # mar adentro salen a por la carta y no se retiran
    pg.evaluate("""() => { const d = window.__demo, B = d.ship.berth;
      Object.assign(d.ship, { mode: 'sail', berth: null, port: null, stow: 0, x: B.ax - 1700, y: B.ay + 200, h: 0.3, desired: 0.3, v: 0 });
      d.cam.x = d.ship.x; d.cam.y = d.ship.y; d.pirates.reset(); d.pirates.next = 1e9; }""")
    pg.wait_for_timeout(600)
    r = pg.evaluate("() => { const l = window.__demo.pirates.list; return { n: l.length, hunter: l.length && !!l[0].hunter, mode: l.length && l[0].mode, aviso: document.getElementById('away').textContent }; }")
    check('al navegar con la carta sale un lembos a por ella (aviso «¡Van a por la carta del rey!»)', r['n'] == 1 and r['hunter'] and r['mode'] in ('chase', 'close') and 'carta del rey' in r['aviso'], r)
    # se pasa el plazo: a prisión, estés donde estés
    pg.evaluate("() => { const d = window.__demo; d.pirates.reset(); d.state.advance(d.state.letter().mins * 60 + 60); }")
    pg.wait_for_timeout(600)
    r = pg.evaluate("""() => { const d = window.__demo, s = d.state; return { jailed: s.jailed, left: s.jailLeft(), mode: d.ship.mode, port: d.ship.port && d.ship.port.id,
      infl: s.influenceAt('tiro'), favor: s.royalOf('tiro').failed, aviso: document.getElementById('away').textContent }; }""")
    check('fuera de plazo: a prisión 10 min en el puerto más cercano, −25 de influencia', r['jailed'] and r['left'] == 10 and r['mode'] == 'docked'
          and r['port'] == 'tiro' and r['infl'] == 75 and r['favor'] == 1 and 'prisión' in r['aviso'], r)
    pg.click('#dock'); pg.wait_for_timeout(200)
    r = pg.evaluate("() => ({ mode: window.__demo.ship.mode, aviso: document.getElementById('away').textContent })")
    check('en prisión no se zarpa', r['mode'] == 'docked' and 'prisión' in r['aviso'], r)
    pg.click('#enterCity'); pg.wait_for_timeout(250)
    pg.click('#cityWin .tabs [data-tab=mercado]'); pg.wait_for_timeout(150)
    check('en prisión no se compra (aviso arriba de la ventana)', pg.evaluate("() => !!document.querySelector('#cityWin .hint.jail')")
          and pg.evaluate("() => window.__demo.state.maxBuy('tiro', window.__demo.state.markets.tiro && Object.keys(window.__demo.state.markets.tiro.goods)[0]) === 0"))
    pg.click('#cityWin .tabs [data-tab=bajos]'); pg.wait_for_timeout(150)
    m0 = pg.evaluate("() => { const s = window.__demo.state; s.constructor.rand = () => 0; return s.money; }")
    pg.click('#cityWin [data-act=bribe]'); pg.wait_for_timeout(750)
    r = pg.evaluate("() => { const s = window.__demo.state; s.constructor.rand = Math.random; return { jailed: s.jailed, money: s.money }; }")
    check('sobornando al carcelero (150 monedas) sales de prisión', not r['jailed'] and m0 - r['money'] == 150, (m0, r))
    check('sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()


def test_toque_fantasma(b):
    """Al tocar «Entrar en …» la ventana se abre al apoyar el dedo; el «click» que manda el móvil al
    levantarlo no debe pulsar el botón de la ventana que cae en el mismo sitio (fallo del 2026-12-24)."""
    print('\n[ciudad] el toque de «Entrar» no pulsa lo que hay debajo')
    pg = open_page(b, sail=False)
    pg.evaluate(f"({DOCK})('tiro')")
    pg.wait_for_timeout(400)
    r = pg.evaluate("""async () => { const sleep = ms => new Promise(r => setTimeout(r, ms));
      const btn = document.getElementById('enterCity'), R = btn.getBoundingClientRect(), x = R.left + R.width / 2, y = R.top + R.height / 2;
      let hits = 0; document.getElementById('cityWin').addEventListener('click', () => hits++);
      btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: x, clientY: y }));
      await sleep(120);
      const under = document.elementFromPoint(x, y), open = document.getElementById('cityWin').classList.contains('on');
      under.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: x, clientY: y })); // el «click» de levantar el dedo
      const ghost = hits;
      await sleep(800);
      under.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: x, clientY: y })); // un toque de verdad, después
      return { open, inWin: !!under.closest('#cityWin'), ghost, later: hits }; }""")
    check('se abre la ciudad y el «click» de levantar el dedo no llega a la ventana; un toque después, sí',
          r['open'] and r['inWin'] and r['ghost'] == 0 and r['later'] == 1, r)
    # los demás botones (la vela, el combate…) no abren nada encima: tras tocarlos, otro botón responde enseguida
    r = pg.evaluate(f"""async () => {{ const d = window.__demo, s = d.state, sleep = ms => new Promise(r => setTimeout(r, ms));
      d.cityWin.close(); s.accept('tiro', s.offers.tiro[0].id);
      Object.assign(d.ship, {{ mode: 'sail', berth: null, x: 2200, y: 6500, sailUp: true }}); await sleep(500);
      const notes = document.getElementById('notes'), head = notes.querySelector('button') || notes, was = notes.classList.contains('open');
      document.getElementById('sail').dispatchEvent(new PointerEvent('pointerdown', {{ bubbles: true }}));
      await sleep(250); head.click(); await sleep(100);
      return {{ was, open: notes.classList.contains('open') }}; }}""")
    check('tras tocar la vela, el botón de avisos responde enseguida (el bloqueo es solo de los botones que abren una ventana)',
          not r['was'] and r['open'], r)
    pg.close()

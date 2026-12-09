"""Misiones e influencia (fase 3 de la ventana de la ciudad): encargos de cada ciudad, aceptar,
entregar, plazos vencidos, influencia y su efecto en los precios, partida guardada; fecha de la
partida (losa de mármol, mapa y ventana de la ciudad) y panel desplegable de misiones."""
from helpers import check, open_page
from test_ciudad import DOCK


def test_misiones(b):
    print('\n[misiones] encargos de las ciudades e influencia')
    pg = open_page(b)
    r = pg.evaluate("""() => { const d = window.__demo, s = d.state, out = {};
      for (const c of d.land.cities) {
        const o = s.offers[c.id] || [];
        out[c.id] = { n: o.length, ok: o.every(m => m.due > s.day && m.qty > 0 && m.reward > 0 && m.infl > 0 && (m.type === 'deliver'
          ? m.to === c.id && c.needs.includes(m.good)
          : m.from === c.id && m.to !== c.id && c.produce.includes(m.good) && !d.land.cities.find(x => x.id === m.to).needs.includes(m.good))) };
      }
      return out; }""")
    check('cada ciudad ofrece 3 encargos: llevarle lo que necesita o transportar lo que produce a otra ciudad que no lo necesita',
          all(v['n'] == 3 and v['ok'] for v in r.values()), r)

    # aceptar un transporte en Tiro: te dan la carga
    pg.evaluate(f"({DOCK})('tiro')")
    pg.evaluate("""() => { const s = window.__demo.state, c = window.__demo.land.cities.find(c => c.id === 'tiro');
      s.offers.tiro[0] = { id: 900, type: 'transport', from: 'tiro', to: 'aco', good: 'telas', qty: 10, offered: s.day, due: s.day + 4, reward: 170, infl: 7 };
      s.offers.tiro[1] = { id: 901, type: 'deliver', from: 'tiro', to: 'tiro', good: 'lana', qty: 5, offered: s.day, due: s.day + 6, reward: 110, infl: 7 }; }""")
    pg.click('#enterCity'); pg.wait_for_timeout(200)
    pg.click('#cityWin .tabs [data-tab=misiones]'); pg.wait_for_timeout(200)
    r = pg.evaluate("() => ({ offers: [...document.querySelectorAll('#cityWin [data-offer]')].map(e => +e.dataset.offer), infl: document.querySelector('#cityWin .infl').textContent })")
    check('la pestaña Misiones muestra los encargos y tu influencia', 900 in r['offers'] and 'influencia en Tiro: 0' in r['infl'], r)
    pg.click('#cityWin [data-act=accept][data-id="900"]'); pg.wait_for_timeout(150)
    r = pg.evaluate("""() => { const s = window.__demo.state; return { activas: s.active.map(m => m.id), telas: s.have('telas'), ofertas: s.offers.tiro.map(m => m.id),
      entregar: document.querySelector('#cityWin [data-act=deliver][data-id="900"]').disabled }; }""")
    check('al aceptar el transporte te dan 10 telas y pasa a «Tus misiones» (no se entrega en Tiro)',
          r['activas'] == [900] and r['telas'] == 10 and 900 not in r['ofertas'] and r['entregar'], r)
    pg.click('#cityWin [data-act=accept][data-id="901"]'); pg.wait_for_timeout(150)
    r = pg.evaluate("() => { const s = window.__demo.state; s.offers.tiro.push({ id: 902, type: 'deliver', from: 'tiro', to: 'tiro', good: 'sal', qty: 5, offered: s.day, due: s.day + 6, reward: 60, infl: 6 });"
                    " s.offers.tiro.push({ id: 903, type: 'deliver', from: 'tiro', to: 'tiro', good: 'trigo', qty: 5, offered: s.day, due: s.day + 6, reward: 60, infl: 6 });"
                    " const a = s.accept('tiro', 902), b = s.accept('tiro', 903); return { a, b, n: s.active.length }; }")
    check('como máximo 3 misiones a la vez', r == {'a': True, 'b': False, 'n': 3}, r)

    # entregar la lana en Tiro (misión de llevar)
    m0 = pg.evaluate("() => { const s = window.__demo.state; s.cargo.lana = 5; s.changed(); window.__demo.cityWin.render(); return s.money; }")
    pg.click('#cityWin [data-act=deliver][data-id="901"]'); pg.wait_for_timeout(150)
    r = pg.evaluate("() => { const s = window.__demo.state; return { money: s.money, lana: s.have('lana'), infl: s.influenceAt('tiro'), activas: s.active.map(m => m.id), log: s.log[0] && s.log[0].text }; }")
    check('entregar 5 de lana en Tiro: +110 monedas, +7 de influencia en Tiro',
          r['money'] == m0 + 110 and r['lana'] == 0 and r['infl'] == 7 and 901 not in r['activas'] and 'cumplida' in r['log'], r)

    # entregar el transporte en Aco
    pg.click('#cityWin .x')
    pg.evaluate(f"({DOCK})('aco')")
    pg.click('#enterCity'); pg.wait_for_timeout(200)
    pg.click('#cityWin .tabs [data-tab=misiones]'); pg.wait_for_timeout(150)
    m0 = pg.evaluate("() => window.__demo.state.money")
    pg.click('#cityWin [data-act=deliver][data-id="900"]'); pg.wait_for_timeout(150)
    r = pg.evaluate("() => { const s = window.__demo.state; return { money: s.money, telas: s.have('telas'), tiro: s.influenceAt('tiro'), aco: s.influenceAt('aco') }; }")
    check('entregar las telas en Aco: +170 monedas, influencia en Tiro (+7) y en Aco (+2)',
          r == {'money': m0 + 170, 'telas': 0, 'tiro': 14, 'aco': 2}, r)

    # plazo vencido
    r = pg.evaluate("""() => { const s = window.__demo.state; s.influence.sidon = 3; s.cargo = {};
      s.active.push({ id: 950, type: 'transport', from: 'sidon', to: 'berito', good: 'plata', qty: 5, offered: s.day, due: s.day, reward: 200, infl: 6 });
      s.cargo.plata = 2; const m = s.money, up = s.upkeep(), crew = s.crew; s.newDay();
      return { activas: s.active.map(m => m.id), sidon: s.influenceAt('sidon'), plata: s.have('plata'), multa: m - up - crew - s.money, log: s.log[0].text }; }""")
    check('si vence el plazo la misión falla: pierdes influencia (sin bajar de 0), devuelves la carga y pagas lo que falta',
          950 not in r['activas'] and r['sidon'] == 0 and r['plata'] == 0 and r['multa'] == 3 * 40 and 'fallida' in r['log'], r)

    # influencia y precios
    r = pg.evaluate("""() => { const s = window.__demo.state; s.influence.tiro = 0;
      const a = { buy: s.buyPrice('tiro', 'telas'), sell: s.sellPrice('tiro', 'lana') }; s.influence.tiro = 100;
      const b = { buy: s.buyPrice('tiro', 'telas'), sell: s.sellPrice('tiro', 'lana') }; return { a, b }; }""")
    check('con 100 de influencia compras ~10 % más barato y vendes ~10 % más caro',
          r['b']['buy'] < r['a']['buy'] and r['b']['sell'] > r['a']['sell'] and abs(r['b']['buy'] / r['a']['buy'] - 0.9) < 0.06, r)
    r = pg.evaluate("() => { const s = window.__demo.state; s.influence.aco = 0; s.cargo = { ceramica: 20 }; s.sell('aco', 'ceramica', 20); return s.influenceAt('aco'); }")
    check('vender a una ciudad lo que necesita sube tu influencia (+1 por cada 10)', r == 2, r)
    levels = pg.evaluate("() => { const s = window.__demo.state, t = []; for (const i of [0, 25, 60, 90]) { s.influence.aco = i; window.__demo.cityWin.render(); t.push(document.querySelector('#cityWin .infl').textContent.split('·')[1].trim().split(/\\s/)[0]); } return t; }")
    check('niveles de influencia: Desconocido, Conocido, Respetado, Ilustre', levels == ['Desconocido', 'Conocido', 'Respetado', 'Ilustre'], levels)

    # cada día se reponen los encargos
    r = pg.evaluate("() => { const s = window.__demo.state; s.offers.aco = []; s.newDay(); return s.offers.aco.length; }")
    check('cada día las ciudades reponen sus encargos', r == 3, r)

    before = pg.evaluate("() => { const s = window.__demo.state; return JSON.stringify([s.influence, s.active, s.offers, s.log]); }")
    pg.reload(); pg.wait_for_function('() => window.__demo && window.__demo.ui', timeout=20000); pg.wait_for_timeout(400)
    after = pg.evaluate("() => { const s = window.__demo.state; return JSON.stringify([s.influence, s.active, s.offers, s.log]); }")
    check('la influencia y las misiones se guardan con la partida', before == after)
    check('sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()
    test_fecha_y_panel(b)


def test_fecha_y_panel(b):
    print('\n[misiones] fecha de la partida y panel de misiones')
    pg = open_page(b)
    r = pg.evaluate("""async () => { const d = window.__demo, s = d.state, G = d.GameState;
      const txt = n => { const o = s.day; s.day = n; const t = s.dateText; s.day = o; return t; };
      return { seg: G.DAY_SECONDS, d1: txt(1), d5: txt(5), d32: txt(32), d365: txt(365), d366: txt(366),
               losa: document.getElementById('dateSlab').textContent }; }""")
    check('un día dura lo que tarda el barco en hacer 100 km a 55 u/s (≈182 s)', abs(r['seg'] - 10000 / 55) < 0.01, r['seg'])
    check('calendario: día 1 = 1 de enero de 900 a.C.; 32 = 1 de febrero; 366 = 1 de enero de 899 a.C.',
          (r['d1'], r['d5'], r['d32'], r['d365'], r['d366']) == ('1 de enero de 900 a.C.', '5 de enero de 900 a.C.', '1 de febrero de 900 a.C.',
                                                                '31 de diciembre de 900 a.C.', '1 de enero de 899 a.C.'), r)
    check('la losa de mármol muestra la fecha al empezar', r['losa'] == '1 de enero de 900 a.C.', r['losa'])
    r = pg.evaluate(f"""async () => {{ const d = window.__demo, s = d.state, sleep = ms => new Promise(f => setTimeout(f, ms));
      s.dayTime = d.GameState.DAY_SECONDS - 0.05; await sleep(400);
      const losa = document.getElementById('dateSlab'), out = {{ losa: losa.textContent, brilla: losa.classList.contains('new') }};
      d.regionMap.open(); await sleep(150); out.mapa = d.regionMap.title; d.regionMap.close();
      return out; }}""")
    check('al pasar el día la losa cambia a «2 de enero de 900 a.C.» y brilla un momento', r['losa'] == '2 de enero de 900 a.C.' and r['brilla'], r)
    check('el mapa de la región muestra la misma fecha (en lugar de «Costa de Fenicia»)', r['mapa'] == '2 de enero de 900 a.C.', r)
    # panel de misiones: no aparece sin misiones; con misiones, cerrado muestra cuántas
    P = """() => { const e = document.getElementById('missions'), b = e.querySelector('.head b');
      return { on: e.classList.contains('on') && e.offsetHeight > 0, open: e.classList.contains('open'), n: b.textContent, late: b.classList.contains('late'),
               lineas: [...e.querySelectorAll('.m')].map(m => m.textContent) }; }"""
    st = pg.evaluate(P)
    check('sin misiones aceptadas no aparece el panel de misiones', not st['on'], st)
    pg.evaluate("""() => { const s = window.__demo.state;
      s.active.push({ id: 991, type: 'deliver', from: 'sidon', to: 'sidon', good: 'trigo', qty: 6, offered: s.day, due: s.day + 3, reward: 130, infl: 7 }); }""")
    pg.wait_for_timeout(200); st = pg.evaluate(P)
    check('con una misión aparece «📜 Misiones 1», cerrado y sin aviso', st['on'] and not st['open'] and st['n'] == '1' and not st['late'], st)
    pg.click('#missions .head'); pg.wait_for_timeout(200); st = pg.evaluate(P)
    check('al tocarlo se despliega: «6 Trigo → Sidón · 3 días · 130 monedas»', st['open'] and st['lineas'] == ['6 Trigo → Sidón3 días · 130 monedas'], st)
    pg.evaluate("""() => { const s = window.__demo.state;
      s.active.push({ id: 992, type: 'transport', from: 'tiro', to: 'aco', good: 'purpura', qty: 8, offered: s.day, due: s.day + 1, reward: 92, infl: 6 }); s.save(); }""")
    pg.wait_for_timeout(200); st = pg.evaluate(P)
    late = pg.evaluate("() => [...document.querySelectorAll('#missions .m small')].map(e => e.classList.contains('late'))")
    check('una misión que vence mañana sale «¡1 día!» en naranja y el contador también se pone naranja',
          st['n'] == '2' and st['late'] and st['lineas'][1] == '8 Púrpura → Aco¡1 día! · 92 monedas' and late == [False, True], (st, late))
    pg.mouse.click(420, 300); pg.wait_for_timeout(200)
    check('tocar fuera del panel lo cierra', not pg.evaluate(P)['open'])
    pg.click('#missions .head'); pg.wait_for_timeout(200)
    pg.click('#missions .m'); pg.wait_for_timeout(300)
    check('tocar una misión cierra el panel y abre el mapa de la región',
          not pg.evaluate(P)['open'] and pg.evaluate("() => window.__demo.regionMap.isOpen"))
    pg.click('#regionMap .close'); pg.wait_for_timeout(200)
    pg.click('#missions .head'); pg.wait_for_timeout(8600)
    check('abierto, se cierra solo a los 8 segundos', not pg.evaluate(P)['open'])
    pg.click('#missions .head'); pg.wait_for_timeout(200)
    pg.reload(); pg.wait_for_function('() => window.__demo && window.__demo.ui', timeout=20000); pg.wait_for_timeout(500)
    st = pg.evaluate(P)
    check('las misiones y si el panel estaba abierto se recuerdan al volver a abrir el juego', st['on'] and st['open'] and st['n'] == '2', st)
    # ventana de la ciudad: la fecha arriba y en el registro de misiones
    pg.evaluate("""() => { const d = window.__demo, s = d.state; s.note('Prueba de registro.');
      d.cityWin.open(d.land.cities.find(c => c.id === 'tiro'), 'misiones'); }""")
    pg.wait_for_timeout(300)
    r = pg.evaluate("""() => ({ info: document.querySelector('#cityWin .info').textContent, log: ([...document.querySelectorAll('#cityWin .hint')].pop() || {}).textContent || '',
                                fecha: window.__demo.state.dateText, dia: window.__demo.state.day })""")
    corta = r['fecha'].split(' de ')[0] + ' de ' + r['fecha'].split(' de ')[1]
    check('la ventana de la ciudad muestra la fecha arriba y el registro empieza por «2 de enero:»',
          r['info'].startswith(r['fecha'] + ' · ') and r['log'].startswith(corta + ': Prueba de registro.'), r)
    check('sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()

"""Misiones e influencia (fase 3 de la ventana de la ciudad): encargos de cada ciudad, aceptar,
entregar, plazos vencidos, influencia y su efecto en los precios, partida guardada; tiempo real (plazos, juego
cerrado) y panel desplegable de misiones."""
from helpers import check, open_page
from test_ciudad import DOCK


def test_misiones(b):
    print('\n[misiones] encargos de las ciudades e influencia')
    pg = open_page(b)
    r = pg.evaluate("""() => { const d = window.__demo, s = d.state, out = {};
      for (const c of d.land.cities) {
        const o = s.offers[c.id] || [];
        out[c.id] = { n: o.length, ok: o.every(m => m.mins >= 10 && m.mins <= 40 && m.offered <= s.t && m.qty > 0 && m.reward > 0 && m.infl > 0 && (m.type === 'deliver'
          ? m.to === c.id && c.needs.includes(m.good)
          : m.from === c.id && m.to !== c.id && c.produce.includes(m.good) && d.land.cities.find(x => x.id === m.to).needs.includes(m.good))) };
      }
      return out; }""")
    check('cada ciudad ofrece 3 encargos: llevarle lo que necesita o transportar lo que produce a otra ciudad que lo necesita',
          all(v['n'] == 3 and v['ok'] for v in r.values()), r)

    # aceptar un transporte en Tiro: te dan la carga
    pg.evaluate(f"({DOCK})('tiro')")
    pg.evaluate("""() => { const s = window.__demo.state, c = window.__demo.land.cities.find(c => c.id === 'tiro');
      s.offers.tiro[0] = { id: 900, type: 'transport', from: 'tiro', to: 'aco', good: 'purpura', qty: 10, offered: s.t, mins: 20, due: 0, reward: 170, infl: 7 };
      s.offers.tiro[1] = { id: 901, type: 'deliver', from: 'tiro', to: 'tiro', good: 'lana', qty: 5, offered: s.t, mins: 30, due: 0, reward: 110, infl: 7 }; }""")
    pg.click('#enterCity'); pg.wait_for_timeout(200)
    pg.click('#cityWin .tabs [data-tab=misiones]'); pg.wait_for_timeout(200)
    r = pg.evaluate("() => ({ offers: [...document.querySelectorAll('#cityWin [data-offer]')].map(e => +e.dataset.offer), infl: document.querySelector('#cityWin .infl').textContent })")
    check('la pestaña Misiones muestra los encargos y tu influencia', 900 in r['offers'] and 'influencia en Tiro: 0' in r['infl'], r)
    pg.click('#cityWin [data-act=accept][data-id="900"]'); pg.wait_for_timeout(750)
    r = pg.evaluate("""() => { const s = window.__demo.state; return { activas: s.active.map(m => m.id), purpura: s.have('purpura'), ofertas: s.offers.tiro.map(m => m.id),
      entregar: document.querySelector('#cityWin [data-act=deliver][data-id="900"]').disabled }; }""")
    check('al aceptar el transporte te dan 10 de púrpura y pasa a «Tus misiones» (no se entrega en Tiro)',
          r['activas'] == [900] and r['purpura'] == 10 and 900 not in r['ofertas'] and r['entregar'], r)
    pg.click('#cityWin [data-act=accept][data-id="901"]'); pg.wait_for_timeout(750)
    r = pg.evaluate("() => { const s = window.__demo.state; s.offers.tiro.push({ id: 902, type: 'deliver', from: 'tiro', to: 'tiro', good: 'sal', qty: 5, offered: s.t, mins: 30, due: 0, reward: 60, infl: 6 });"
                    " s.offers.tiro.push({ id: 903, type: 'deliver', from: 'tiro', to: 'tiro', good: 'trigo', qty: 5, offered: s.t, mins: 30, due: 0, reward: 60, infl: 6 });"
                    " const a = s.accept('tiro', 902), b = s.accept('tiro', 903); return { a, b, n: s.active.length }; }")
    check('como máximo 3 misiones a la vez', r == {'a': True, 'b': False, 'n': 3}, r)

    r = pg.evaluate("() => { const s = window.__demo.state, m = s.active.find(m => m.id === 900); return { mins: m.mins, falta: Math.round(s.left(m) / 1000) }; }")
    check('al aceptarla empieza el plazo en tiempo real: 20 min', r['mins'] == 20 and 1190 <= r['falta'] <= 1200, r)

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
    r = pg.evaluate("() => { const s = window.__demo.state; return { money: s.money, purpura: s.have('purpura'), tiro: s.influenceAt('tiro'), aco: s.influenceAt('aco') }; }")
    check('entregar la púrpura en Aco: +170 monedas, influencia en Tiro (+7) y en Aco (+2)',
          r == {'money': m0 + 170, 'purpura': 0, 'tiro': 14, 'aco': 2}, r)

    # plazo vencido
    r = pg.evaluate("""() => { const s = window.__demo.state; s.influence.sidon = 3; s.cargo = {};
      s.active.push({ id: 950, type: 'transport', from: 'sidon', to: 'berito', good: 'bronce', qty: 5, offered: s.t, mins: 10, due: s.t - 1, reward: 200, infl: 6 });
      s.cargo.bronce = 2; const m = s.money; s.expireMissions();
      return { activas: s.active.map(m => m.id), sidon: s.influenceAt('sidon'), plata: s.have('bronce'), multa: m - s.money, log: s.log[0].text }; }""")
    check('si vence un transporte falla: pierdes influencia (sin bajar de 0), la carga queda libre y debes 2 × su precio base',
          950 not in r['activas'] and r['sidon'] == 0 and r['plata'] == 2 and r['multa'] == 5 * 38 * 2 and 'debes 380 monedas' in r['log'], r)

    # carga bloqueada durante un transporte: se ve con candado y no se puede vender ni descargar
    r = pg.evaluate("""() => { const d = window.__demo, s = d.state; s.cargo = {}; s.active = []; s.money = 500;
      s.active.push({ id: 960, type: 'transport', from: 'tiro', to: 'sidon', good: 'purpura', qty: 5, offered: s.t, mins: 15, due: s.t + 9e5, reward: 100, infl: 6 });
      s.cargo.purpura = 7; d.cityWin.open(d.land.cities.find(c => c.id === 'aczib'), 'mercado');
      const row = document.querySelector('#cityWin [data-good=purpura]');
      const out = { maxSell: s.maxSell('aczib', 'purpura'), txt: row.textContent, lock: !!row.querySelector('.lock') };
      d.cityWin.open(d.land.cities.find(c => c.id === 'tiro'), 'muelle');
      out.slots = document.querySelectorAll('#cityWin .slot.locked').length;
      out.hold = document.querySelector('#cityWin .ld').textContent; return out; }""")
    check('la carga de un transporte va bloqueada: solo se venden las 2 libres, con candado en el mercado («del encargo de Tiro») y 3 huecos con candado en la bodega (5 de púrpura ocupan 2,5)',
          r['maxSell'] == 2 and '5 del encargo de Tiro' in r['txt'] and r['lock'] and r['slots'] == 3 and '5 del encargo de Tiro · 2,5 huecos' in r['hold'], r)
    pg.evaluate("() => { const d = window.__demo, s = d.state; s.active = []; s.cargo = {}; s.money = 1000; d.cityWin.open(d.land.cities.find(c => c.id === 'aco'), 'misiones'); }")

    # influencia y precios
    r = pg.evaluate("""() => { const s = window.__demo.state; s.influence.tiro = 0;
      const a = { buy: s.buyPrice('tiro', 'purpura'), sell: s.sellPrice('tiro', 'lana') }; s.influence.tiro = 100;
      const b = { buy: s.buyPrice('tiro', 'purpura'), sell: s.sellPrice('tiro', 'lana') }; return { a, b }; }""")
    check('con 100 de influencia compras ~15 % más barato y vendes ~15 % más caro',
          r['b']['buy'] < r['a']['buy'] and r['b']['sell'] > r['a']['sell'] and abs(r['b']['buy'] / r['a']['buy'] - 0.85) < 0.06, r)
    r = pg.evaluate("() => { const s = window.__demo.state; s.influence.aco = 0; s.cargo = { lana: 20 }; s.sell('aco', 'lana', 20); return s.influenceAt('aco'); }")
    check('vender a una ciudad lo que necesita sube tu influencia (+1 por cada 10)', r == 2, r)
    levels = pg.evaluate("() => { const s = window.__demo.state, t = []; for (const i of [0, 25, 60, 90]) { s.influence.aco = i; window.__demo.cityWin.render(); t.push(document.querySelector('#cityWin .infl').textContent.split('·')[1].trim().split(/\\s/)[0]); } return t; }")
    check('niveles de influencia: Desconocido, Conocido, Respetado, Ilustre', levels == ['Desconocido', 'Conocido', 'Respetado', 'Ilustre'], levels)

    # cada 15 min se reponen los encargos
    r = pg.evaluate("() => { const s = window.__demo.state; s.offers.aco = []; s.advance(15 * 60); return s.offers.aco.length; }")
    check('cada 15 minutos las ciudades reponen sus encargos', r == 3, r)

    before = pg.evaluate("() => { const s = window.__demo.state; return JSON.stringify([s.influence, s.active, s.offers, s.log]); }")
    pg.reload(); pg.wait_for_function('() => window.__demo && window.__demo.ui', timeout=20000); pg.wait_for_timeout(400)
    after = pg.evaluate("() => { const s = window.__demo.state; return JSON.stringify([s.influence, s.active, s.offers, s.log]); }")
    check('la influencia y las misiones se guardan con la partida', before == after)
    check('sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()
    test_capitan(b)


def test_capitan(b):
    # pedirle una misión al capitán: se lleva el barco y vuelve atracado en el destino
    pg = open_page(b)
    r = pg.evaluate("""() => { const d = window.__demo, s = d.state, c = d.land.cities.find(c => c.id === 'tiro'), B = c.berths[0];
      Object.assign(d.ship, { mode: 'docked', port: c, berth: B, x: B.x, y: B.y, h: B.h, v: 0 });
      d.GameState.rand = () => 0; s.money = 3000; s.hireCaptain('tiro', 2);
      s.active.push({ id: 990, type: 'transport', from: 'tiro', to: 'sidon', good: 'purpura', qty: 5, reward: 100, infl: 6, mins: 40, offered: s.t, due: s.t + 40 * 60000 });
      s.addCargo('purpura', 5); d.cityWin.open(c, 'misiones');
      const btn = document.querySelector('#cityWin [data-act=captain][data-id="990"]');
      return { btn: !!btn && !btn.disabled, info: btn ? btn.previousElementSibling.textContent : '' }; }""")
    check('con capitán, cada misión tiene «Pedírselo al capitán» con lo que tarda y su éxito', r['btn'] and 'éxito 92 %' in r['info'], r)
    pg.click('#cityWin [data-act=captain][data-id="990"]'); pg.wait_for_timeout(750)
    pg.evaluate("() => window.__demo.cityWin.close()"); pg.wait_for_timeout(600)
    r = pg.evaluate("""() => { const s = window.__demo.state;
      return { viaje: !!s.voyage, panel: document.getElementById('voyage').classList.contains('on'),
        zarpar: document.getElementById('dock').classList.contains('on'), entrar: document.getElementById('enterCity').classList.contains('on'),
        compra: s.maxBuy('tiro', 'purpura') }; }""")
    check('mientras viaja: panel con el viaje, sin «Zarpar», se puede entrar en la ciudad y no se compra',
          r == {'viaje': True, 'panel': True, 'zarpar': False, 'entrar': True, 'compra': 0}, r)
    r = pg.evaluate("""() => { const d = window.__demo, s = d.state; s.buyWarehouse('tiro'); s.addCargo('telas', 4);
      d.cityWin.open(d.ship.port, 'muelle'); const out = {};
      for (const t of ['muelle', 'mercado']) { d.cityWin.show(t); const w = document.getElementById('cityWin');
        out[t] = { aviso: !!w.querySelector('.hint.away'), carga: !!w.querySelector('.hold, [data-act=toWarehouse]') || /Tienes|Barco \\d/.test(w.textContent) }; }
      out.cabecera = document.querySelector('#cityWin').textContent.includes('Barco: de viaje hacia Sidón');
      d.cityWin.close(); return out; }""")
    check('con el barco de viaje, el Muelle (bodega y almacén) y el Mercado no enseñan su carga (avisan de que no está)',
          all(r[t] == {'aviso': True, 'carga': False} for t in ['muelle', 'mercado']) and r['cabecera'], r)
    pg.evaluate("() => { const s = window.__demo.state; s.advance((s.voyage.end - s.t) / 2000); }"); pg.wait_for_timeout(300)
    r = pg.evaluate("""() => { const d = window.__demo, p = d.ship.mapPos, c = id => d.land.cities.find(c => c.id === id).port;
      if (!p) return null; const a = c('tiro'), b = c('sidon'), f = Math.hypot(p.x - a[0], p.y - a[1]) / Math.hypot(b[0] - a[0], b[1] - a[1]);
      return Math.round(f * 100) / 100; }""")
    check('a mitad del viaje, el barco se ve en los mapas a mitad de camino entre Tiro y Sidón', r is not None and 0.4 <= r <= 0.6, r)
    pg.evaluate("() => { const s = window.__demo.state; s.advance((s.voyage.end - s.t) / 1000 + 1); }"); pg.wait_for_timeout(800)
    r = pg.evaluate("""() => { const d = window.__demo, s = d.state;
      return { puerto: d.ship.port.id, modo: d.ship.mode, misiones: s.active.length, panel: document.getElementById('voyage').classList.contains('on'),
        aviso: document.getElementById('away').textContent }; }""")
    check('al llegar, el barco está atracado en Sidón, la misión cumplida y sale el aviso',
          r['puerto'] == 'sidon' and r['modo'] == 'docked' and r['misiones'] == 0 and not r['panel'] and 'cumplido' in r['aviso'], r)
    check('al llegar, el barco vuelve a dibujarse donde está', pg.evaluate("() => window.__demo.ship.mapPos") is None)
    check('[capitán] sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()
    test_fecha_y_panel(b)


def test_fecha_y_panel(b):
    print('\n[misiones] tiempo real: panel de misiones, plazos y juego cerrado')
    pg = open_page(b)
    r = pg.evaluate("() => !!document.getElementById('dateSlab') || /a\\.C\\./.test(document.body.innerText)")
    check('no hay fecha en la pantalla (el juego no tiene principio ni fin)', not r, r)
    # en la pantalla del mar no hay panel de misiones: están en el perfil del mapa de la región
    check('en la pantalla del mar no hay panel de misiones', pg.evaluate("() => !document.getElementById('missions')"))
    pg.evaluate("""() => { const s = window.__demo.state;
      s.active.push({ id: 991, type: 'deliver', from: 'sidon', to: 'sidon', good: 'trigo', qty: 6, offered: s.t, mins: 30, due: s.t + 12 * 60000 + 30000, reward: 130, infl: 7 });
      s.active.push({ id: 992, type: 'transport', from: 'tiro', to: 'aco', good: 'purpura', qty: 8, offered: s.t, mins: 15, due: s.t + 2 * 60000 - 1000, reward: 92, infl: 6 }); s.save(); }""")
    pg.click('#minimap'); pg.wait_for_timeout(700)
    pg.click('#regionMap .rail [data-sec=misiones]'); pg.wait_for_timeout(300)
    st = pg.evaluate("""() => { const p = document.querySelector('#regionMap .profile');
      return { titulo: p.textContent.includes('Misiones (2/3)'), lineas: [...p.querySelectorAll('.m')].map(m => m.textContent.trim()),
               late: [...p.querySelectorAll('.m small')].map(e => e.classList.contains('late')) }; }""")
    check('las misiones salen en el perfil del mapa con su plazo y premio; la de menos de 3 min, en naranja',
          st['titulo'] and st['lineas'] == ['6 Trigo → Sidón13 min · 130 monedas', '8 Púrpura → Aco¡2 min! · 92 monedas'] and st['late'] == [False, True], st)
    pg.click('#regionMap .close'); pg.wait_for_timeout(200)
    # el plazo corre en tiempo real: pasados 2 min la misión de Aco falla
    r = pg.evaluate("() => { const s = window.__demo.state; s.advance(125); return { activas: s.active.map(m => m.id), log: s.log[0] && s.log[0].text }; }")
    check('pasado el plazo (tiempo real) la misión falla', r['activas'] == [991] and 'fallida' in r['log'], r)
    # ventana de la ciudad: sin fecha; el registro dice cuánto hace («ahora», «hace 2 min»)
    pg.evaluate("""() => { const d = window.__demo; d.cityWin.open(d.land.cities.find(c => c.id === 'tiro'), 'misiones'); }""")
    pg.wait_for_timeout(300)
    r = pg.evaluate("""() => ({ info: document.querySelector('#cityWin .info').textContent, log: ([...document.querySelectorAll('#cityWin .hint')].pop() || {}).textContent || '' })""")
    import re
    check('la ventana de la ciudad no lleva fecha y el registro dice cuánto hace («ahora: Misión fallida…»)',
          'a.C.' not in r['info'] and 'Día' not in r['info'] and re.match(r'^(ahora|hace \d+ min): Misión fallida', r['log']), r)
    pg.evaluate("() => window.__demo.cityWin.close()")
    check('sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()

    # con el juego cerrado la partida queda en pausa: al volver todo sigue igual
    pg = open_page(b)
    r = pg.evaluate("""() => { const d = window.__demo, s = d.state, c = d.land.cities.find(c => c.id === 'tiro');
      s.money = 5000; s.buyWarehouse('tiro'); s.build(c, 'purpura'); const m = s.offers.tiro[0]; s.accept('tiro', m.id); s.save();
      return { money: s.money, left: s.left(m) }; }""")
    pg.add_init_script("{ const n = Date.now; Date.now = () => n() + 2 * 3600e3; }")  # al volver a abrir, 2 h después
    pg.reload(); pg.wait_for_function('() => window.__demo && window.__demo.ui', timeout=20000); pg.wait_for_timeout(500)
    a = pg.evaluate("""() => { const s = window.__demo.state, m = s.active[0];
      return { purpura: s.stored('tiro', 'purpura'), money: s.money, activas: s.active.length, left: m ? s.left(m) : 0, t: s.t }; }""")
    check('2 h con el juego cerrado: la partida estaba en pausa (sin producir ni cobrar) y la misión sigue con el mismo plazo',
          a['purpura'] == 0 and abs(a['money'] - r['money']) <= 1 and a['activas'] == 1 and r['left'] - a['left'] < 3000, (r, a))
    check('sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()
    test_avisos_del_mar(b)
    test_escolta(b)
    test_doble_toque_y_registro(b)


def test_avisos_del_mar(b):
    print('[misiones] desplegable de misiones y noticias en la pantalla del mar (izquierda)')
    for w, h in [(915, 412), (1280, 720)]:
        pg = open_page(b, w=w, h=h)
        on = "() => getComputedStyle(document.getElementById('notes')).display !== 'none'"
        check(f'[{w}x{h}] sin misiones ni noticias no sale el desplegable', not pg.evaluate(on))
        pg.evaluate("""() => { const s = window.__demo.state; let n = 0;
          for (const c of Object.keys(s.offers)) for (const m of s.offers[c]) if (n < 2 && s.accept(c, m.id)) n++;
          s.news = [{ kind: 'fiesta', city: 'tiro', good: 'vino', k: 1.8, v: 0, start: s.t, end: s.t + 23 * 60000, seq: 1 }]; s.applyNews(); }""")
        pg.wait_for_timeout(300)
        r = pg.evaluate("() => [...document.querySelectorAll('#notes .head .c b')].map(e => e.textContent)")
        check(f'[{w}x{h}] la cabecera dice cuántas misiones (2) y noticias (1) hay', pg.evaluate(on) and r == ['2', '1'], r)
        box = pg.evaluate("""() => { const R = id => document.getElementById(id).getBoundingClientRect(), n = R('notes'), mm = R('minimap'), hl = R('hull');
          return { derecha: n.left > innerWidth / 2, bajoMinimapa: n.top >= mm.bottom - 1 && Math.abs(n.right - mm.right) < 2, lejosDelCasco: n.left > hl.right }; }""")
        check(f'[{w}x{h}] va a la derecha, debajo del minimapa (la izquierda queda libre)', all(box.values()), box)
        pg.click('#notes .head')
        pg.wait_for_timeout(200)
        r = pg.evaluate("() => [[...document.querySelectorAll('#notes .list h4')].map(e => e.textContent), [...document.querySelectorAll('#notes .list .m')].map(e => e.textContent)]")
        check(f'[{w}x{h}] al tocarla se despliegan las misiones (mercancía → ciudad, tiempo y premio) y las noticias',
              r[0] == ['Misiones', 'Noticias de la costa'] and len(r[1]) == 3 and all('→' in t and 'monedas' in t for t in r[1][:2]) and 'Melqart' in r[1][2], r)
        box = pg.evaluate("""() => { const l = document.querySelector('#notes .list').getBoundingClientRect(), st = document.getElementById('stick').getBoundingClientRect(),
          bot = [...document.querySelectorAll('#sailBar, #portBar')].map(e => e.getBoundingClientRect()).filter(r => r.height).map(r => r.top);
          return { sinBotones: bot.every(t => l.bottom <= t + 1) && l.bottom <= innerHeight - 70, sinJoystick: l.left >= st.right, dentro: l.right <= innerWidth }; }""")
        check(f'[{w}x{h}] abierto, la lista baja por la derecha sin tapar los botones de abajo ni el joystick', all(box.values()), box)
        pg.click('#notes .list .m >> nth=2')
        pg.wait_for_timeout(500)
        r = pg.evaluate("() => [window.__demo.ui.regionMap.isOpen, window.__demo.ui.profile.section, document.getElementById('notes').classList.contains('open')]")
        check(f'[{w}x{h}] tocar la noticia abre el mapa de la región en Noticias y cierra el desplegable', r == [True, 'noticias', False], r)
        check('sin errores de JavaScript', not pg.errors, pg.errors)
        pg.close()


def test_escolta(b):
    """Escoltas (game/state_escort.js, world/escort.js): aceptar, zarpa contigo, le salen piratas, hundirlos y llega."""
    print('\n[misiones] escoltar a un mercante')
    pg = open_page(b, ship=2)
    pg.evaluate(f"({DOCK})('tiro')")
    pg.click('#enterCity'); pg.wait_for_timeout(250)
    pg.click('#cityWin .tabs [data-tab=misiones]'); pg.wait_for_timeout(150)
    txt = pg.evaluate("() => document.querySelector('#cityWin .row.escort').textContent.replace(/\\s+/g, ' ')")
    check('Misiones ofrece escoltar a un mercante, con su destino, el premio y la deuda si lo pierdes', 'Escoltar a «' in txt and 'debes' in txt, txt)
    pg.click('#cityWin [data-act=escort]'); pg.wait_for_timeout(750)
    r = pg.evaluate("() => { const s = window.__demo.state; return s.escort && { phase: s.escort.phase, to: s.escort.to }; }")
    check('al aceptarla, el mercante espera en Tiro', r and r['phase'] == 'wait', r)
    pg.click('#cityWin .x'); pg.wait_for_timeout(150)
    pg.click('#dock')  # zarpas: el mercante sale contigo
    pg.wait_for_function("() => window.__demo.ship.mode === 'sail'", timeout=20000); pg.wait_for_timeout(300)
    r = pg.evaluate("() => { const d = window.__demo, s = d.state, m = d.escort.mark(); return { phase: s.escort.phase, mode: d.ship.mode, m, notas: document.getElementById('notes').classList.contains('on') && document.querySelector('#notes .c').textContent }; }")
    check('al zarpar tú, el mercante zarpa y sale en los avisos del mar', r['phase'] == 'sail' and r['m'] is not None and r['notas'] == '1', r)
    # su cartel se pinta después de todos los barcos: tu barco no lo tapa al pasar por encima (mejora 3 de Javier, 2027-01-01)
    r = pg.evaluate("""() => { const d = window.__demo, log = [], C = CanvasRenderingContext2D.prototype, ft = C.fillText, rd = d.ShipModel.render;
      C.fillText = function (t, ...a) { if (String(t).startsWith('Mercante')) log.push('cartel'); return ft.call(this, t, ...a); };
      d.ShipModel.render = function (...a) { log.push('barco'); return rd.apply(this, a); };
      try { d.drawFrame(performance.now()); } finally { C.fillText = ft; d.ShipModel.render = rd; }
      return { cartel: log.indexOf('cartel'), ultimo: log.lastIndexOf('barco'), barcos: log.filter(x => x === 'barco').length }; }""")
    check('el cartel del mercante se pinta después de todos los barcos (tu barco ya no lo tapa)', r['cartel'] > r['ultimo'] and r['barcos'] >= 2, r)
    # a su lado, llega la emboscada
    pg.evaluate("""() => { const d = window.__demo, s = d.state, e = s.escort;
      s.advance(e.dur * e.ambushAt / 1000 + 1 - (s.t - e.depart) / 1000);
      const m = d.escort.mark(); Object.assign(d.ship, { x: m.x + 150, y: m.y + 150, v: 0, mode: 'sail' }); d.cam.x = d.ship.x; d.cam.y = d.ship.y; s.escortNear = true; }""")
    pg.wait_for_timeout(800)
    r = pg.evaluate("() => { const d = window.__demo, s = d.state; return { phase: s.escort && s.escort.phase, piratas: d.pirates.list.filter(p => p.escort).length, aviso: document.getElementById('away').textContent }; }")
    check('le salen los piratas con el mercante a tu lado: «¡Atacan al mercante!» y van a por él', r['phase'] == 'attack' and r['piratas'] >= 1 and 'Atacan al mercante' in r['aviso'], r)
    pg.evaluate("() => { for (const p of window.__demo.pirates.list) p.hull = 0; }")
    pg.wait_for_timeout(4000)
    r = pg.evaluate("() => { const s = window.__demo.state; return s.escort && s.escort.phase; }")
    check('hundidos los piratas, el mercante sigue su camino', r == 'sail', r)
    m0 = pg.evaluate("() => window.__demo.state.money")
    pg.evaluate("() => { const s = window.__demo.state; s.advance(s.escort.dur / 1000 + 5); }")
    pg.wait_for_timeout(500)
    r = pg.evaluate("() => { const s = window.__demo.state; return { e: s.escort, ok: s.escortResult && s.escortResult.ok, money: s.money, aviso: document.getElementById('away').textContent }; }")
    check('llega a su destino: «Escolta cumplida» y el premio', r['e'] is None and r['ok'] and r['money'] > m0 and 'Escolta cumplida' in r['aviso'], (m0, r))
    check('sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()


def test_doble_toque_y_registro(b):
    """Dos toques seguidos en «Aceptar» solo aceptan una misión (la aceptada se queda un momento en su
    sitio) y el registro de Ajustes apunta los toques y las acciones (fallo visto por Javier el 2026-12-23)."""
    print('\n— Doble toque al aceptar y registro —')
    pg = open_page(b, 858, 396, towns=True)
    pg.evaluate(f"({DOCK})('tiro')")
    pg.evaluate("() => { const d = window.__demo; d.cityWin.open(d.land.city('tiro'), 'misiones'); }")
    pg.wait_for_timeout(200)
    n0 = pg.evaluate("() => window.__demo.state.offers.tiro.length")
    btn = pg.locator('#cityWin [data-act=accept]:not([disabled])').first
    box = btn.bounding_box()
    x, y = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
    pg.touchscreen.tap(x, y)
    pg.wait_for_timeout(120)
    pg.touchscreen.tap(x, y)  # el segundo toque, en el mismo sitio
    pg.wait_for_timeout(200)
    r = pg.evaluate("""() => { const s = window.__demo.state; return { activas: s.active.length, ofertas: s.offers.tiro.length,
      fila: [...document.querySelectorAll('#cityWin .row.done')].map(e => e.textContent).join(' ') }; }""")
    check('dos toques seguidos en «Aceptar» aceptan una sola misión y la aceptada se queda en su sitio («✓ Aceptada»)',
          r['activas'] == 1 and r['ofertas'] == n0 - 1 and 'Aceptada' in r['fila'], r)
    pg.wait_for_timeout(1800)
    r = pg.evaluate("() => document.querySelectorAll('#cityWin .row.done').length")
    check('al momento desaparece la fila «✓ Aceptada»', r == 0, r)
    pg.wait_for_timeout(500)
    pg.touchscreen.tap(x, y)  # pasado el bloqueo, se puede aceptar otra
    pg.wait_for_timeout(200)
    r = pg.evaluate("() => window.__demo.state.active.length")
    check('pasado el bloqueo (0,7 s) se puede aceptar otra', r == 2, r)
    log = pg.evaluate("() => localStorage.getItem('ships.registro') || ''")
    check('el registro apunta los toques, las acciones de la partida (con lo que salió y la bodega) y los cambios del barco',
          'tiro/misiones: accept' in log and 'partida: accept(tiro' in log and 'barco:' in log and 'misiones [' in log, log[-600:])
    r = pg.evaluate("""() => { const d = window.__demo, w = d.cityWin, b = document.querySelector('#cityWin [data-act=accept]:not([disabled])');
      w.oneShotAt = performance.now(); const n = d.state.active.length; b.click(); return [n, d.state.active.length]; }""")
    check('un toque en otro «Aceptar» justo después de aceptar no cuenta (bloqueo de 0,7 s)', r[0] == r[1], r)
    pg.evaluate("() => { const d = window.__demo; d.cityWin.close(); d.ui.openMap('ajustes'); }")
    pg.wait_for_timeout(500)
    r = pg.evaluate("() => { const b = document.querySelector('[data-act=traceCopy]'); return !!b && b.offsetParent !== null; }")
    check('en Ajustes está «Copiar registro»', r, r)
    pg.evaluate("() => document.querySelector('[data-act=traceClear]').click()")
    pg.wait_for_timeout(400)
    r = pg.evaluate("() => JSON.parse(localStorage.getItem('ships.registro') || '{}').lines")
    check('«Borrar» vacía el registro', r == [], r)
    check('sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()

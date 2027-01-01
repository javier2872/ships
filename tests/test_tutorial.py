"""Tutorial de la primera partida (ui/tutorial.js): sale en una partida nueva, se recorre entero (entrar en
Tiro, mercado, aceptar el encargo de madera, edificios, zarpar, navegar, mapa, comprar en Sarepta y
entregar en Tiro), la tarjeta no tapa lo iluminado, «Saltar tutorial» (dos toques) lo quita, «Repetir
tutorial» en Ajustes lo vuelve a empezar y los consejos sueltos salen una sola vez. Antes, la pantalla de
inicio (ui/intro.js): nombre del mercader y facción."""
from helpers import check, open_page

STATE = """() => { const t = window.__demo.tutorial, card = document.querySelector('#tut .card'), hole = document.querySelector('#tut .hole');
  const on = document.getElementById('tut').classList.contains('on'), c = card.getBoundingClientRect(), h = hole.getBoundingClientRect();
  const holeOn = getComputedStyle(hole).display !== 'none';
  const over = holeOn && !(c.right <= h.left || c.left >= h.right || c.bottom <= h.top || c.top >= h.bottom);
  const inside = c.left >= 0 && c.top >= 0 && c.right <= innerWidth && c.bottom <= innerHeight;
  return { status: t.data.status, step: t.step.id, on, title: on ? card.querySelector('h3').textContent : '', over, inside, holeOn }; }"""
DOCK = """id => { const d = window.__demo, c = d.land.city(id), B = c.berths[0];
  Object.assign(d.ship, { mode: 'docked', port: c, berth: B, x: B.x, y: B.y, h: B.h, v: 0 }); d.cam.x = B.x; d.cam.y = B.y; }"""


def walk(pg, steps, seen):
    """Toca cada cosa y apunta el paso al que se llega (y si la tarjeta tapa lo iluminado)."""
    for sel in steps:
        if sel.startswith('js:'):
            pg.evaluate(sel[3:])
        elif sel.startswith('wait:'):
            pg.wait_for_function(f"() => window.__demo.tutorial.step.id === '{sel[5:]}'", timeout=20000)
        else:
            pg.click(sel)
        pg.wait_for_timeout(260)
        seen.append(pg.evaluate(STATE))


def test_tutorial(b):
    print('\n[tutorial] la primera partida, saltar, repetir y consejos')
    pg = open_page(b, sail=False, ship=None, towns=True, tutorial=True)
    pg.wait_for_timeout(300)
    r = pg.evaluate(STATE)
    check('en una partida nueva sale el tutorial con la bienvenida', r['status'] == 'run' and r['step'] == 'hola' and r['on'] and 'Bienvenido' in r['title'], r)

    N = '#tut [data-act=next]'
    seen = []
    walk(pg, [N, '#enterCity', N, '#cityWin [data-tab=mercado]', N, '#cityWin [data-tab=misiones]'], seen)
    g = pg.evaluate("() => window.__demo.tutorial.goal")
    check('el primer encargo es llevar 5 de madera de Sarepta a Tiro, y está el primero en Misiones',
          g['good'] == 'madera' and g['from'] == 'sarepta' and g['to'] == 'tiro' and g['qty'] == 5
          and pg.evaluate("id => window.__demo.state.offers.tiro[0].id === id", g['id']), g)
    walk(pg, [f'#cityWin [data-act=accept][data-id="{g["id"]}"]', '#cityWin [data-tab=ciudad]', N, N, '#cityWin .head .x', '#dock', 'wait:timon',
              N, N, N, N, N, '#minimap', N, '#regionMap .close'], seen)
    check('los pasos avanzan al hacer lo que piden: aceptar, pestañas, cerrar, zarpar, timón, viento, vela, remar, casco y mapa',
          [s['step'] for s in seen] == ['entrar', 'cabecera', 'tabMercado', 'mercado', 'tabMisiones', 'aceptar', 'tabCiudad', 'ciudad', 'otras', 'cerrar',
                                        'zarpar', 'zarpar', 'timon', 'viento', 'vela', 'remar', 'casco', 'minimapa', 'region', 'cerrarMapa', 'ir'],
          [s['step'] for s in seen])
    r = pg.evaluate("""() => { const c = document.querySelector('#tut .card').getBoundingClientRect(), x = innerWidth / 2, y = innerHeight / 2;
      return { h: Math.round(c.height), libre: c.bottom < y - 40 || c.top > y + 40 || c.right < x - 40 || c.left > x + 40 }; }""")
    check('navegando, la tarjeta es pequeña y no tapa el barco (en el centro de la pantalla)', r['h'] < 100 and r['libre'], r)
    walk(pg, [f"js:({DOCK})('sarepta')", '#enterCity', '#cityWin [data-tab=mercado]', "js:window.__demo.state.buy('sarepta', 'madera', 5)",
              '#cityWin .head .x', f"js:({DOCK})('tiro')", '#enterCity', '#cityWin [data-tab=misiones]',
              f'#cityWin [data-act=deliver][data-id="{g["id"]}"]'], seen)
    r = seen[-1]
    check('comprar en Sarepta, volver a Tiro y entregar lleva al final «¡Encargo cumplido!»',
          [s['step'] for s in seen[-9:]] == ['comprar', 'comprar', 'comprar', 'volver', 'volver', 'entregar', 'entregar', 'entregar', 'fin']
          and r['title'] == '¡Encargo cumplido!', [s['step'] for s in seen[-9:]] + [r['title']])
    bad = [s['step'] for s in seen if s['over'] or not s['inside']]
    check('la tarjeta nunca tapa lo que ilumina ni se sale de la pantalla', not bad, bad)
    check('el último paso no tiene «Saltar tutorial»', pg.locator('#tut [data-act=skip]').count() == 0)
    pg.click(N)
    pg.wait_for_timeout(200)
    r = pg.evaluate(STATE)
    check('«Terminar» lo cierra y se recuerda como hecho', r['status'] == 'done' and not r['on'], r)
    check('sin errores en la consola', not pg.errors, pg.errors)

    # consejos: una sola vez
    pg.evaluate(f"({DOCK})('tiro')")
    pg.evaluate("""() => { const d = window.__demo, B = d.ship.berth;
      Object.assign(d.ship, { mode: 'sail', berth: null, port: null, stow: 0, x: B.ax - 2500, y: B.ay, h: B.h + Math.PI, desired: B.h + Math.PI, v: 0 }); d.cam.x = d.ship.x; d.cam.y = d.ship.y;
      d.state.weapons.arcos = 4; const p = d.pirates.add('lembos', d.ship.x + 300, d.ship.y, Math.PI); p.mode = 'chase'; }""")
    pg.wait_for_timeout(500)
    r = pg.evaluate(STATE)
    check('el primer pirata que va a por ti trae un consejo con los botones de combate', r['on'] and r['title'] == '¡Piratas!' and r['step'] == 'fin', r)
    pg.click('#tut [data-act=tip]')
    pg.wait_for_timeout(300)
    r = pg.evaluate("() => ({ on: document.getElementById('tut').classList.contains('on'), tips: window.__demo.tutorial.data.tips })")
    check('«Entendido» lo cierra y no vuelve a salir', not r['on'] and 'pirata' in r['tips'], r)
    pg.close()

    # saltar: dos toques
    pg = open_page(b, sail=False, ship=None, towns=True, tutorial=True)
    pg.wait_for_timeout(300)
    pg.click('#tut [data-act=skip]')
    pg.wait_for_timeout(200)
    r = pg.evaluate("() => ({ s: window.__demo.tutorial.data.status, txt: document.querySelector('#tut [data-act=skip]').textContent })")
    check('el primer toque en «Saltar tutorial» pregunta «¿Seguro?»', r['s'] == 'run' and 'Seguro' in r['txt'], r)
    pg.click('#tut [data-act=skip]')
    pg.wait_for_timeout(200)
    r = pg.evaluate(STATE)
    check('el segundo lo quita', r['status'] == 'skip' and not r['on'], r)
    pg.reload()
    pg.wait_for_function('() => window.__demo && window.__demo.tutorial', timeout=20000)
    pg.wait_for_timeout(400)
    r = pg.evaluate(STATE)
    check('al volver a abrir el juego no sale', r['status'] == 'skip' and not r['on'], r)

    # repetir desde Ajustes del mapa
    pg.click('#minimap')
    pg.wait_for_timeout(300)
    pg.click('#regionMap .rail [data-sec=ajustes]')
    pg.wait_for_timeout(300)
    pg.click('#regionMap [data-act=tutorial]')
    pg.wait_for_timeout(300)
    r = pg.evaluate("() => ({ ...(" + STATE + ")(), map: window.__demo.regionMap.isOpen })")
    check('«Repetir tutorial» en Ajustes cierra el mapa y lo empieza otra vez', r['status'] == 'run' and r['step'] == 'hola' and r['on'] and not r['map'], r)
    pg.close()

    # una partida que ya existía no lo enseña
    pg = open_page(b, sail=False, ship=None, towns=True, tutorial=True)
    r = pg.evaluate("() => { localStorage.removeItem('ships.tutorial'); const t = window.__demo.tutorial; window.__demo.state.isNew = false; return t.load().status; }")
    check('con una partida guardada de antes no sale solo', r == 'off', r)
    pg.close()
    test_intro(b)


INTRO = """() => { const d = window.__demo, el = document.getElementById('intro'), box = el.querySelector('.box').getBoundingClientRect();
  return { open: d.intro.isOpen, name: el.querySelector('.name').value, merchant: d.state.merchant,
    closed: [...el.querySelectorAll('.fac:disabled')].map(b => b.dataset.fac), chosen: [...el.querySelectorAll('.fac.on')].map(b => b.dataset.fac),
    warn: getComputedStyle(el.querySelector('.warn')).display !== 'none', tut: document.getElementById('tut').classList.contains('on'),
    inside: !d.intro.isOpen || (box.left >= 0 && box.top >= 0 && box.right <= innerWidth && box.bottom <= innerHeight) }; }"""


def test_intro(b):
    print('\n[tutorial] pantalla de inicio: nombre del mercader y facción')
    for w, h in [(640, 320), (844, 390), (1280, 720)]:
        pg = open_page(b, w=w, h=h, sail=False, ship=None, towns=True, tutorial=True, intro=True)
        r = pg.evaluate(INTRO)
        check(f'[{w}×{h}] partida nueva: sale la pantalla entera, con un nombre fenicio y sin tutorial todavía', r['open'] and r['inside'] and r['name'] and not r['tut'] and r['merchant'] is None, r)
        pg.close()

    pg = open_page(b, sail=False, ship=None, towns=True, tutorial=True, intro=True)
    r = pg.evaluate(INTRO)
    check('solo se elige la fenicia: griegos y egipcios en gris', r['chosen'] == ['fenicios'] and r['closed'] == ['griegos', 'egipcios'], r)
    pg.mouse.click(10, 10)  # fuera de la ventana: no la cierra ni toca el juego
    pg.click('#intro .fac[data-fac=griegos]', force=True)
    r2 = pg.evaluate(INTRO)
    check('tocar fuera o una facción en gris no cambia nada', r2['open'] and r2['chosen'] == ['fenicios'], r2)
    pg.click('#intro .dice')
    r2 = pg.evaluate(INTRO)
    check('los dados dan otro nombre', r2['name'] and r2['name'] != r['name'], [r['name'], r2['name']])
    pg.fill('#intro .name', '   ')
    pg.click('#intro .go')
    r = pg.evaluate(INTRO)
    check('sin nombre no deja empezar y lo dice', r['open'] and r['warn'] and r['merchant'] is None, r)
    pg.reload()
    pg.wait_for_function('() => window.__demo && window.__demo.intro', timeout=20000)
    r = pg.evaluate(INTRO)
    check('cerrado sin elegir, al volver a abrir sale otra vez', r['open'] and r['merchant'] is None, r)
    pg.fill('#intro .name', 'Abdmelqart <i>x</i>')
    pg.press('#intro .name', 'Enter')
    pg.wait_for_timeout(400)
    r = pg.evaluate(INTRO)
    t = pg.evaluate(STATE)
    check('con Intro empieza: se guarda el mercader y sale el tutorial con su nombre', not r['open'] and r['merchant'] == {'name': 'Abdmelqart <i>x</i>', 'faction': 'fenicios'}
          and t['on'] and t['title'] == 'Bienvenido, Abdmelqart <i>x</i>', [r, t])
    pg.reload()
    pg.wait_for_function('() => window.__demo && window.__demo.intro', timeout=20000)
    pg.wait_for_timeout(300)
    r = pg.evaluate(INTRO)
    check('al volver a abrir el juego ya no sale', not r['open'] and r['merchant']['name'] == 'Abdmelqart <i>x</i>', r)

    pg.evaluate("() => window.__demo.tutorial.skip()")
    pg.click('#minimap')
    pg.wait_for_timeout(300)
    pg.click('#regionMap .rail [data-sec=casa]')
    pg.wait_for_timeout(300)
    r = pg.evaluate("() => { const h = document.querySelector('#regionMap .profile h3.house'); return { text: h.textContent, img: !!h.querySelector('img.em'), tags: h.querySelectorAll('i').length }; }")
    check('en el mapa: «Casa de …» con el alef, y el nombre como texto (sin HTML)', r['text'] == 'Casa de Abdmelqart <i>x</i>' and r['img'] and r['tags'] == 0, r)
    pg.click('#regionMap .rail [data-sec=ajustes]')
    pg.wait_for_timeout(300)
    r = pg.evaluate("() => ({ row: document.querySelector('#regionMap .profile').textContent.includes('Mercader'), input: !!document.querySelector('#regionMap .profile input:not(.importBox)'), again: window.__demo.state.setMerchant('Tabnit') })")
    check('el nombre ya no se cambia: ni en Ajustes ni por la partida', r == {'row': False, 'input': False, 'again': ''}, r)

    # una partida de antes (sin mercader guardado): sale una vez para elegir el nombre, sin el tutorial
    pg.evaluate("""() => { const s = window.__demo.state, k = 'ships.partida.v1', save = JSON.parse(localStorage.getItem(k));
      delete save.merchant; s.storage = null; localStorage.setItem(k, JSON.stringify(save)); }""")
    pg.reload()
    pg.wait_for_function('() => window.__demo && window.__demo.intro', timeout=20000)
    pg.wait_for_timeout(300)
    r = pg.evaluate(INTRO)
    check('con una partida de antes sale una vez para elegir el nombre', r['open'] and r['merchant'] is None, r)
    pg.fill('#intro .name', 'Tabnit')
    pg.click('#intro .go')
    pg.wait_for_timeout(400)
    r = pg.evaluate(INTRO)
    t = pg.evaluate(STATE)
    check('…y después no empieza el tutorial (ya se había saltado)', not r['open'] and r['merchant']['name'] == 'Tabnit' and not t['on'], [r, t])
    check('sin errores en la consola', not pg.errors, pg.errors)
    pg.close()

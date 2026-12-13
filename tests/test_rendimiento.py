"""Rendimiento: tiempo de cálculo por fotograma con un presupuesto, resolución adaptable y panel de fps.

El tiempo que mide window.__demo.perf es el del JavaScript del juego en cada fotograma (partida,
barco, piratas, mar, dibujo e interfaz), no el de pintar los píxeles (que en el móvil hace la tarjeta
gráfica). El presupuesto es holgado porque los ordenadores de GitHub son más lentos y variables:
sirve para pillar un cambio que haga el juego varias veces más lento, no para afinar."""
from helpers import check, open_page

BUDGET_P50 = 8  # ms: la mediana de cálculo por fotograma (en local, ~2-3 ms; un fotograma a 60 fps dura 16,7)
BUDGET_P95 = 25  # ms: el 5 % peor
BATTLE = """() => { const d = window.__demo; d.ship.sailUp = true; d.pirates.next = 0; d.state.burnT = 60; }"""


def test_rendimiento(b):
    print('\n[rendimiento] cálculo por fotograma, resolución adaptable y panel de fps')
    pg = open_page(b, 844, 390)
    pg.evaluate(BATTLE)
    pg.wait_for_timeout(6000)  # ~4 s de fotogramas en el anillo del medidor, con el pirata cerca y fuego
    s = pg.evaluate("() => window.__demo.perf.stats()")
    info = {'fps': round(s['fps']), 'p50': round(s['p50'], 1), 'p95': round(s['p95'], 1),
            'partes': {k: round(v['p95'], 1) for k, v in s['parts'].items()}}
    print(f'     {info}')
    check('el medidor cronometra todas las partes del fotograma',
          {'partida', 'barco', 'piratas', 'mar', 'dibujo: mar', 'dibujo: tierra', 'dibujo: barcos', 'dibujo: nombres', 'interfaz'} <= set(s['parts']), s['parts'].keys())
    check(f'en batalla, cálculo por fotograma: mediana < {BUDGET_P50} ms', s['p50'] < BUDGET_P50, info)
    check(f'en batalla, cálculo por fotograma: 5 % peor < {BUDGET_P95} ms', s['p95'] < BUDGET_P95, info)

    # panel de fps: tres toques en la brújula lo encienden y otros tres lo apagan (y se recuerda)
    for _ in range(3):
        pg.locator('#compass').dispatch_event('pointerdown')
    pg.wait_for_timeout(700)
    txt = pg.evaluate("() => { const e = document.getElementById('perf'); return e && e.textContent; }")
    check('tres toques en la brújula encienden el panel de fps', bool(txt) and 'fps' in txt and 'ms' in txt, txt)
    check('el panel se recuerda encendido', pg.evaluate("() => localStorage.getItem('ships.fps')") == '1')
    for _ in range(3):
        pg.locator('#compass').dispatch_event('pointerdown')
    check('otros tres toques lo apagan', pg.evaluate("() => !document.getElementById('perf')"))
    pg.locator('#compass').dispatch_event('pointerdown'); pg.wait_for_timeout(900)
    pg.locator('#compass').dispatch_event('pointerdown'); pg.locator('#compass').dispatch_event('pointerdown')
    check('dos toques y uno suelto (más de 0,8 s) no lo encienden', pg.evaluate("() => !document.getElementById('perf')"))

    # resolución adaptable: con el procesador 6 veces más lento baja la resolución del lienzo
    cdp = pg.context.new_cdp_session(pg)
    d0 = pg.evaluate("() => ({ dpr: window.__demo.resolution.dpr, w: document.getElementById('c').width })")
    cdp.send('Emulation.setCPUThrottlingRate', {'rate': 6})
    pg.wait_for_timeout(7000)
    cdp.send('Emulation.setCPUThrottlingRate', {'rate': 1})
    d1 = pg.evaluate("() => ({ dpr: window.__demo.resolution.dpr, w: document.getElementById('c').width, fps: window.__demo.perf.stats().fps })")
    check('con el juego lento baja la resolución del lienzo', d1['dpr'] < d0['dpr'] and d1['w'] < d0['w'], [d0, d1])
    check('sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()

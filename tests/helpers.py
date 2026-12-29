"""
Utilidades comunes de las pruebas automáticas: abrir la demo en Chromium sin pantalla,
apuntar resultados (check) y fragmentos de JavaScript para controlar el juego.
Las pruebas controlan el juego a través de window.__demo (lo crea src/main.js).
"""
import functools
import http.server
import os
import threading

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def _serve_demo():
    """Sirve la carpeta demo/ por http en un puerto libre. Con file://, Chromium a veces pierde lo
    guardado en localStorage al recargar la página enseguida (la partida volvía a empezar en las
    pruebas de guardado); por http no pasa, como en el móvil."""
    handler = functools.partial(type('Quiet', (http.server.SimpleHTTPRequestHandler,), {'log_message': lambda *a: None}),
                                directory=os.path.join(ROOT, 'demo'))
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return f'http://127.0.0.1:{server.server_address[1]}/demo_barco_fenicio.html'


URL = _serve_demo()
VIEWS = [(844, 390, 'móvil'), (740, 360, 'móvil pequeño'), (640, 320, 'móvil muy pequeño'),
         (1280, 720, 'tablet'), (1920, 1080, 'ordenador')]

passed, failed = [], []


def check(name, cond, info=None):
    (passed if cond else failed).append(name)
    print(('  ✔ ' if cond else '  ✘ ') + name + ('' if cond or info is None else f'  →  {info}'), flush=True)


def open_page(browser, w=844, h=390, sail=True, ship=2, crew=None, towns=False, tutorial=False, intro=False):
    """Abre la demo. La partida empieza con el barco atracado en Tiro; con sail=True (lo normal en
    las pruebas) se pone en modo navegar mar adentro, delante del puerto de Tiro. Con ship=n el barco
    pasa al nivel n con todos sus bancos llenos (por defecto 2, el gaulo de 12 marineros y bodega 60
    con el que se escribieron la mayoría de las pruebas); ship=None deja la partida nueva tal cual
    (gaulo pequeño, 8 marineros, bodega 40). crew = marineros (si no, los que caben). El tutorial
    (ui/tutorial.js) se da por saltado salvo con tutorial=True, y el mercader (la pantalla de inicio,
    ui/intro.js) se da por elegido salvo con intro=True."""
    pg = browser.new_page(viewport={'width': w, 'height': h}, device_scale_factor=2, has_touch=True)
    pg.errors = []
    pg.on('pageerror', lambda e: pg.errors.append(str(e)))
    pg.on('console', lambda m: pg.errors.append(m.text) if m.type == 'error' else None)
    if not tutorial:
        pg.add_init_script("localStorage.setItem('ships.tutorial', JSON.stringify({ status: 'skip', step: 0, tips: [] }))")
    pg.goto(URL)
    pg.wait_for_function('() => window.__demo && window.__demo.ui', timeout=20000)
    pg.wait_for_timeout(800)
    if not intro:
        pg.evaluate("() => { const s = window.__demo.state; if (!s.merchant) s.setMerchant('Hiram', 'fenicios'); }")
        pg.wait_for_function("() => !window.__demo.intro.isOpen")
    pg.evaluate("() => { const s = window.__demo.state; window.__demo.pirates.next = 1e9; window.__demo.storms.next = 1e9; s.newsNext = 1e15; s.siegeNext = 1e15; s.siege = null; }")  # sin piratas, noticias ni asedios que lleguen solos (test_piratas.py y test_ciudad.py los ponen)
    if not towns:
        pg.evaluate("""() => { const d = window.__demo, s = d.state;
          s.setGrowth(Object.fromEntries(s.cities.map(c => [c.id, 850])));
          for (const c of d.land.cities) d.land.rebuildCity(c); }""")
    if ship:
        pg.evaluate("""([n, c]) => { const s = window.__demo.state; s.shipLevel = n; s.crew = c || s.crewMax; s.changed(); }""", [ship, crew])
    if sail:
        pg.evaluate("""() => { const d = window.__demo, B = d.ship.berth;
          Object.assign(d.ship, { mode: 'sail', berth: null, port: null, stow: 0, x: B.ax, y: B.ay, h: B.h + Math.PI, desired: B.h + Math.PI, v: 0 });
          d.cam.x = d.ship.x; d.cam.y = d.ship.y; }""")
        pg.wait_for_timeout(200)
    return pg


# JS de apoyo: viento fijo (dirección, fuerza) y esperas
FIX_WIND = """(dir, s) => { const d = window.__demo; d.wind.update = () => {};
  d.wind.sample = () => ({ dir, s, vx: Math.cos(dir) * s, vy: -Math.sin(dir) * s }); }"""
SLEEP = "ms => new Promise(r => setTimeout(r, ms))"

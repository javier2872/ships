"""Comparar el dibujo del juego píxel a píxel antes y después de una refactorización.

Dibuja 5 escenas (Tiro de cerca y de lejos, remolino + tormenta + islotes, un pirata y la flota)
con el azar fijado y el bucle del juego parado (`window.__demo.drawFrame`, solo en la demo), y
guarda la huella de cada imagen. Uso, desde la raíz del proyecto:
    npm run build && python3 tools/qa/pixels.py antes      # antes de tocar nada
    ... cambios ...
    npm run build && python3 tools/qa/pixels.py despues
    diff reports/pixels/antes.json reports/pixels/despues.json && echo IDÉNTICO
Las imágenes y las huellas quedan en reports/pixels/ (no se versiona)."""
import sys, json, hashlib, base64
import os
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'reports', 'pixels')
sys.path.insert(0, os.path.join(ROOT, 'tests'))
from playwright.sync_api import sync_playwright
from helpers import URL

INIT = """(() => { let s = 12345; Math.random = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  window.requestAnimationFrame = () => 0; performance.now = () => 1000; Date.now = () => 1.7e12; })();"""
SCENES = {
  'tiro': "d => { d.cam.z = 1; }",
  'tiro_lejos': "d => { d.cam.z = 0.35; }",
  'mar_peligros': """d => { const h = d.land.hazards, w = h.whirls[0]; Object.assign(d.ship, { mode: 'sail', berth: null, x: w.x + 500, y: w.y, h: 1 });
    d.cam.x = d.ship.x; d.cam.y = d.ship.y; d.cam.z = 0.5; d.storms.list = [{ x: w.x + 300, y: w.y - 200, r: 1000, age: 60, life: 200, seq: 9 }]; d.storms.here = 0.6; d.storms.flash = 0.3; }""",
  'piratas': """d => { Object.assign(d.ship, { mode: 'sail', berth: null, x: 2200, y: 6500, h: 0.4 }); d.cam.x = 2200; d.cam.y = 6500; d.cam.z = 1;
    const p = d.pirates.spawn(d.ship, 2, 'hemiolia', 'armados'); if (p) { p.x = 2450; p.y = 6450; p.h = 2; p.fire = 1; p.fireT = 3; } }""",
  'flota': """d => { const s = d.state; s.money = 1e6; s.addCargo('madera', 40); s.addCargo('herramientas', 20); s.addCargo('telas', 20);
    s.buyShip('tiro'); s.buyShip('tiro'); d.fleetView.sync(d.ship); d.fleetView.settle(); d.cam.z = 0.8; }""",
}

def run(out):
    os.makedirs(OUT, exist_ok=True)
    res = {}
    with sync_playwright() as p:
        b = p.chromium.launch()
        for name, js in SCENES.items():
            pg = b.new_page(viewport={'width': 844, 'height': 390}, device_scale_factor=1)
            pg.add_init_script(INIT)
            pg.add_init_script("localStorage.setItem('ships.tutorial', JSON.stringify({ status: 'skip' }))")
            pg.goto(URL); pg.wait_for_function('() => window.__demo && window.__demo.drawFrame')
            pg.evaluate(f"() => {{ const d = window.__demo; ({js})(d); d.drawFrame(5000); }}")
            png = base64.b64decode(pg.evaluate("() => document.getElementById('c').toDataURL('image/png').split(',')[1]"))
            open(os.path.join(OUT, f'{out}_{name}.png'), 'wb').write(png)
            res[name] = hashlib.sha256(png).hexdigest()[:16]
            pg.close()
    json.dump(res, open(os.path.join(OUT, f'{out}.json'), 'w'), indent=1)
    print(res)

run(sys.argv[1])

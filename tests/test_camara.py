"""Cámara: siempre fija en el barco; solo cambia el zoom."""
from helpers import check, open_page, SLEEP


def test_camara(b):
    print('\n[cámara] siempre fija en el barco; solo zoom')
    pg = open_page(b)
    r = pg.evaluate(f"""async () => {{ const d = window.__demo, sleep = {SLEEP};
      d.ship.v = 0; d.ship.sailUp = false; await sleep(3000);
      return {{ centrar: !!document.getElementById('center'), dist: Math.hypot(d.cam.x - d.ship.x, d.cam.y - d.ship.y), z: d.cam.z }}; }}""")
    check('no existe el botón «Centrar»', not r['centrar'])
    check('la cámara está sobre el barco', r['dist'] < 50, r)
    pg.mouse.move(300, 200); pg.mouse.down(); pg.mouse.move(600, 300, steps=10); pg.mouse.up(); pg.wait_for_timeout(300)
    r2 = pg.evaluate("() => { const d = window.__demo; return Math.hypot(d.cam.x - d.ship.x, d.cam.y - d.ship.y); }")
    check('arrastrar el mar no mueve la cámara', r2 < 50, r2)
    pg.mouse.move(420, 200)
    z0 = pg.evaluate("() => window.__demo.cam.z"); pg.mouse.wheel(0, -300); pg.wait_for_timeout(200); z1 = pg.evaluate("() => window.__demo.cam.z")
    pg.mouse.wheel(0, 600); pg.wait_for_timeout(200); z2 = pg.evaluate("() => window.__demo.cam.z")
    check('la rueda (y el pellizco en el móvil) acerca y aleja', z1 > z0 and z2 < z1, [z0, z1, z2])
    check('sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()

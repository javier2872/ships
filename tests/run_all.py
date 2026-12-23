"""
Pruebas automáticas del juego (Playwright + Chromium, sin pantalla).

Abren la demo (demo/demo_barco_fenicio.html), controlan el juego a través de window.__demo y
comprueban datos, física, puertos, cámara, interfaz, ventana de la ciudad, edificios, misiones, robustez y rendimiento en varios tamaños de pantalla.
Cada sección está en su fichero: test_datos.py, test_fisica.py, test_puertos.py,
test_camara.py, test_ui.py, test_ciudad.py, test_edificios.py, test_misiones.py, test_robustez.py, test_casco.py, test_barco.py, test_piratas.py, test_rendimiento.py y test_tutorial.py (utilidades comunes en helpers.py).

Uso:
    pip install playwright && python -m playwright install --with-deps chromium
    npm run build
    python3 tests/run_all.py              # todas
    python3 tests/run_all.py datos ui     # solo algunas secciones

Termina con código 1 si alguna prueba falla (así GitHub no publica el APK).
"""
import sys, time
from playwright.sync_api import sync_playwright
import helpers
from test_datos import test_datos
from test_fisica import test_fisica
from test_puertos import test_puertos
from test_camara import test_camara
from test_ui import test_ui
from test_ciudad import test_ciudad
from test_edificios import test_edificios
from test_misiones import test_misiones
from test_robustez import test_robustez
from test_casco import test_casco
from test_barco import test_barco
from test_piratas import test_piratas
from test_rendimiento import test_rendimiento
from test_tutorial import test_tutorial

SECTIONS = {'datos': test_datos, 'fisica': test_fisica, 'puertos': test_puertos, 'camara': test_camara, 'ui': test_ui, 'ciudad': test_ciudad, 'edificios': test_edificios, 'misiones': test_misiones, 'robustez': test_robustez, 'casco': test_casco, 'barco': test_barco, 'piratas': test_piratas, 'rendimiento': test_rendimiento, 'tutorial': test_tutorial}

if __name__ == '__main__':
    wanted = sys.argv[1:] or list(SECTIONS)
    unknown = [w for w in wanted if w not in SECTIONS]
    if unknown:
        sys.exit(f'Secciones desconocidas: {unknown}. Disponibles: {", ".join(SECTIONS)}')
    t0 = time.time()
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for name in wanted:
            SECTIONS[name](browser)
        browser.close()
    passed, failed = helpers.passed, helpers.failed
    print(f'\n{len(passed)} correctas, {len(failed)} fallidas  ({time.time() - t0:.0f} s)')
    if failed:
        print('FALLIDAS:\n  - ' + '\n  - '.join(failed))
        sys.exit(1)

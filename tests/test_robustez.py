"""
Robustez: fallos que no deben romper el juego.
Partida guardada con datos raros, vuelta desde segundo plano (la partida queda en pausa), pellizco con
los dos dedos en el mismo punto, teclas al perder el foco, minimapa al cambiar el tamaño de la
pantalla y barco «atracado» sin amarradero.
"""
from helpers import URL, check, open_page

SLEEP = 'ms => new Promise(f => setTimeout(f, ms))'


def test_robustez(b):
    print('\n[robustez] datos raros, segundo plano, pellizco, teclas, minimapa y barco')
    # 1. partida guardada con datos raros: valores por defecto, nada de NaN
    pg = open_page(b)
    pg.evaluate("""() => localStorage.setItem('ships.partida.v1', JSON.stringify({
      last: Date.now(), money: 'mucho', crew: 99, weapons: { lanzas: -3, arcos: 'x' }, cargo: { trigo: 5, oro: 9, sal: -2, lana: 2.7 },
      warehouses: { tiro: { purpura: 10 }, atlantida: { trigo: 5 } }, buildings: { tiro: { purpura: 9 } },
      influence: { tiro: 500, sidon: null }, markets: { tiro: { purpura: -40, pescado: 'x' } },
      active: [{ id: 1, type: 'deliver', from: 'tiro', to: 'tiro', good: 'lana' }],
      offers: { tiro: [null, 7] }, log: [{ t: 'ayer' }], nextMissionId: NaN }))""")
    pg.reload(); pg.wait_for_function('() => window.__demo && window.__demo.ui', timeout=20000); pg.wait_for_timeout(500)
    r = pg.evaluate("""() => { const s = window.__demo.state;
      return { money: s.money, crew: s.crew, weapons: s.weapons, cargo: s.cargo, wh: Object.keys(s.warehouses), bs: s.buildings.tiro,
               inf: s.influence.tiro, stock: s.markets.tiro.stock('purpura'), active: s.active.length, offers: s.offers.tiro.length,
               finite: [s.money, s.t, s.nextMissionId, s.upkeep()].every(Number.isFinite) }; }""")
    check('partida guardada con datos raros: valores por defecto y sin NaN',
          r['money'] == 1000 and r['crew'] == 20 and r['weapons'] == {'espadas': 0, 'lanzas': 0, 'arcos': 0, 'escudos': 0}
          and r['cargo'] == {'trigo': 5, 'lana': 2} and r['wh'] == ['tiro'] and r['bs'] == {'purpura': 3}
          and r['inf'] == 100 and r['stock'] >= 0 and r['active'] == 0 and r['offers'] == 3 and r['finite'], r)
    check('sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()

    # 2. vuelta desde segundo plano: la partida estuvo en pausa (no produce, no cobra, los plazos no corren)
    pg = open_page(b)
    r = pg.evaluate(f"""async () => {{ const d = window.__demo, s = d.state, sleep = {SLEEP}, C = d.land.cities.find(c => c.id === 'tiro');
      s.money = 5000; s.buyWarehouse('tiro'); s.build(C, 'purpura');
      const m = s.offers.tiro[0]; s.accept('tiro', m.id);
      const money = s.money, left = s.left(m), G = d.GameState, real = G.now;
      G.now = () => real() + 3600e3; await sleep(400);        // como si la app hubiera estado 1 h en segundo plano
      return {{ purpura: s.stored('tiro', 'purpura'), pagado: money - s.money, activas: s.active.length, perdido: left - s.left(m) }}; }}""")
    check('1 h en segundo plano: el juego queda en pausa (no produce, no cobra y el plazo de la misión no corre)',
          r['purpura'] == 0 and r['pagado'] <= 1 and r['activas'] == 1 and r['perdido'] < 2000, r)
    check('sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()

    # 3. pellizco con los dos dedos en el mismo punto: el zoom no se rompe
    pg = open_page(b)
    r = pg.evaluate(f"""async () => {{ const d = window.__demo, cv = document.getElementById('c'), sleep = {SLEEP}, z0 = d.cam.z;
      const ev = (type, id, x, y) => cv.dispatchEvent(new PointerEvent(type, {{ pointerId: id, clientX: x, clientY: y, bubbles: true }}));
      ev('pointerdown', 11, 400, 200); ev('pointerdown', 12, 400, 200); ev('pointermove', 12, 460, 200); ev('pointerup', 12, 460, 200); ev('pointerup', 11, 400, 200);
      await sleep(100); return {{ z: d.cam.z, z0 }}; }}""")
    check('pellizco con los dos dedos juntos: el zoom sigue siendo un número válido', isinstance(r['z'], (int, float)) and r['z'] == r['z'] and 0.29 < r['z'] < 2.6, r)
    # 4. teclas: al perder el foco se sueltan
    r = pg.evaluate(f"""async () => {{ const d = window.__demo;
      dispatchEvent(new KeyboardEvent('keydown', {{ code: 'ArrowLeft' }})); dispatchEvent(new Event('blur'));
      return Object.values(d.input.keys).some(Boolean); }}""")
    check('al perder el foco se sueltan las teclas (el barco no sigue girando)', r is False, r)
    # 5. barco «atracado» sin amarradero: vuelve a navegar sin romperse
    r = pg.evaluate(f"""async () => {{ const d = window.__demo, sleep = {SLEEP}; Object.assign(d.ship, {{ mode: 'docked', berth: null }}); await sleep(300); return d.ship.mode; }}""")
    check('barco «atracado» sin amarradero: vuelve a navegar', r == 'sail', r)
    check('sin errores de JavaScript', not pg.errors, pg.errors)
    # 6. minimapa al cambiar el tamaño de la pantalla
    h0 = pg.evaluate("() => document.getElementById('minimap').getBoundingClientRect().height")
    pg.set_viewport_size({'width': 640, 'height': 320}); pg.wait_for_timeout(400)
    r = pg.evaluate("""() => { const R = id => document.getElementById(id).getBoundingClientRect(), b = R('minimap'), s = R('sail');
      return { h: R('minimap').height, pisa: b.bottom > s.top && b.left < s.right && s.left < b.right }; }""")
    check('al cambiar el tamaño de la pantalla el minimapa se adapta y no pisa la vela',
          r['h'] < h0 - 15 and not r['pisa'], (h0, r))
    # 7. con un dedo en el joystick, el otro puede usar la vela (sin «click»: solo pointerdown)
    pg.set_viewport_size({'width': 844, 'height': 390}); pg.wait_for_timeout(300)
    r = pg.evaluate(f"""async () => {{ const d = window.__demo, sleep = {SLEEP}, s = d.ship;
      Object.assign(s, {{ mode: 'sail', berth: null, x: 2200, y: 6500, sailUp: true }}); await sleep(200);
      const ev = (el, type, id) => {{ const b = el.getBoundingClientRect();
        el.dispatchEvent(new PointerEvent(type, {{ bubbles: true, pointerId: id, isPrimary: id === 1, pointerType: 'touch', clientX: b.x + b.width / 2, clientY: b.y + b.height / 2 }})); }};
      const stick = document.getElementById('stick'), sail = document.getElementById('sail');
      ev(stick, 'pointerdown', 1); ev(stick, 'pointermove', 1); await sleep(100);
      const antes = s.sailUp; ev(sail, 'pointerdown', 2); ev(sail, 'pointerup', 2); await sleep(100);
      const despues = s.sailUp; ev(stick, 'pointerup', 1);
      return {{ antes, despues }}; }}""")
    check('con un dedo en el joystick, el botón de la vela responde al otro dedo', r == {'antes': True, 'despues': False}, r)
    pg.close()
    test_nombres_hostiles(b)
    test_csp(b)
    test_exportar_importar(b)


# 8. nombres con comillas o etiquetas (el del barco lo escribe el jugador): en ninguna parte de la
# interfaz se cuelan como HTML (fallo de la revisión del 2026-12-24: las fichas de la flota)
def test_nombres_hostiles(b):
    pg = open_page(b, sail=False)
    P = '"><i data-x=1>'
    r = pg.evaluate(f"""async () => {{ const d = window.__demo, s = d.state, sleep = {SLEEP}, P = {P!r}, bad = [];
      const look = where => {{ if (document.querySelector('[data-x]')) {{ bad.push(where); document.querySelectorAll('[data-x]').forEach(e => e.remove()); }} }};
      s.money = 1e6; s.addCargo('madera', 40); s.addCargo('herramientas', 20); s.addCargo('telas', 20);
      s.buyShip('tiro');
      s.hireCaptain('tiro', 2); if (s.captain) s.captain.name = P;
      s.sailors[0].name = P; s.renameShip(P);
      s.withShip(1, () => {{ s.renameShip(P); s.hireCaptain('tiro', 1); if (s.captain) s.captain.name = P; }});
      s.changed(); await sleep(400); look('mar');
      d.ui.notice(P, P); await sleep(100); look('aviso');
      d.ui.openCity('muelle'); await sleep(200);
      const tabs = [...document.querySelectorAll('#cityWin [data-tab]')].map(b => b.dataset.tab), seen = [];
      for (const id of tabs) {{ document.querySelector(`#cityWin [data-tab=${{id}}]`).click(); await sleep(150); seen.push(d.cityWin.tabId); look('pestaña ' + id); }}
      document.querySelector('#cityWin [data-tab=tripulacion]').click(); await sleep(150);
      document.querySelector('#cityWin [data-act=sailor]').click(); await sleep(150); look('marinero');
      for (const x of s.sailors) x.name = P;
      d.cityWin.act({{ dataset: {{ act: 'fire' }} }}); await sleep(100); look('aviso al despedir');
      d.cityWin.close(); await sleep(100);
      d.ui.openMap(); await sleep(300);
      for (const sec of ['casa', 'barcos', 'ciudades', 'misiones', 'noticias']) {{ d.ui.profile.select(sec); if (!d.ui.profile.open) d.ui.profile.select(sec); await sleep(150); look('mapa ' + sec); }}
      d.ui.shipCard.open(); await sleep(200); look('ficha del barco');
      d.ui.onRoute(s.fleet[1].id); await sleep(300); look('ruta');
      return {{ bad, pestanas: seen.length === 9 && seen.every((id, i) => id === tabs[i]), barcos: s.fleet.length, nombre: s.shipName }}; }}""")
    check('nombres con «\"» y «<» (barco, capitán, marinero) no se cuelan como HTML en ninguna parte (fichas de la flota, avisos, ciudad, mapa, ficha, ruta)',
          not r['bad'] and r['pestanas'] and r['barcos'] == 2 and r['nombre'] == P, r)
    check('sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()


# CSP (política de seguridad de contenido): solo se ejecuta el código del juego (por su huella SHA-256).
# Si un día se colara HTML en alguna ventana, su código no se ejecutaría
def test_csp(b):
    pg = open_page(b, sail=False)
    r = pg.evaluate(f"""async () => {{ const sleep = {SLEEP}, blocked = [];
      document.addEventListener('securitypolicyviolation', e => blocked.push(e.effectiveDirective));
      const box = document.createElement('div');
      box.innerHTML = '<img src="data:,x" onerror="window.HACK_ATTR = 1">';
      const s = document.createElement('script'); s.textContent = 'window.HACK_TAG = 1';
      document.body.append(box, s); await sleep(300); box.remove(); s.remove();
      return {{ attr: window.HACK_ATTR || 0, tag: window.HACK_TAG || 0, blocked: blocked.sort() }}; }}""")
    check('la CSP no deja ejecutar código colado (en un atributo o en una etiqueta script)',
          r == {'attr': 0, 'tag': 0, 'blocked': ['script-src-attr', 'script-src-elem']}, r)
    pg.close()
    # En los Android con un WebView antiguo, Capacitor mete su código justo detrás de <head>
    # (JSInjector.java): tiene que ejecutarse, y el juego también
    pg = b.new_page()
    errors = []
    pg.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    pg.route(URL, lambda route: route.fulfill(content_type='text/html; charset=utf-8',
             body=route.fetch().text().replace('<head>', '<head>\n<script type="text/javascript">window.PUENTE = 1</script>\n', 1)))
    pg.goto(URL)
    pg.wait_for_function('() => window.__demo && window.__demo.ui', timeout=20000)
    check('la CSP deja pasar el puente de Capacitor (WebView antiguo) y el juego arranca',
          pg.evaluate('() => window.PUENTE') == 1 and not errors, errors)
    pg.close()


# Exportar la partida, perderlo todo (como al reinstalar) e importarla (ui/save_panel.js)
def test_exportar_importar(b):
    print('\n[robustez] exportar e importar la partida')
    # tutorial=True: sin ella, open_page lo marca como saltado en cada recarga; aquí se quita a mano
    pg = open_page(b, sail=False, tutorial=True)
    pg.evaluate("() => { window.__demo.tutorial.data.status = 'skip'; }"); pg.wait_for_timeout(300)
    CLIP = "() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: async t => { window.CLIP = t; } } })"
    pg.evaluate(CLIP)
    pg.evaluate("() => { const d = window.__demo, s = d.state; s.money = 4350; s.renameShip('Ñandú <b>'); s.changed(); d.ui.openMap('ajustes'); }")
    pg.click('[data-act=saveExport]'); pg.wait_for_timeout(200)
    code = pg.evaluate('() => window.CLIP')
    check('«Exportar partida» la copia y lo dice', bool(code) and code.startswith('SHIPS1.') and 'Copiada' in pg.inner_text('.saveNote'), code and code[:30])
    # si el móvil no deja copiar, sale el texto para copiarlo a mano
    pg.evaluate("() => { navigator.clipboard.writeText = async () => { throw new Error('no'); }; }")
    pg.click('[data-act=saveExport]'); pg.wait_for_timeout(200)
    check('si el móvil no deja copiar, enseña el texto entero', pg.input_value('.saveBox').startswith('SHIPS1.') and 'No se ha podido' in pg.inner_text('.saveNote'))

    # como recién instalado, con el tutorial a medias
    pg.evaluate("() => { window.__demo.state.storage = null; localStorage.clear(); }")
    pg.add_init_script("if (!localStorage.getItem('ships.partida.v1')) localStorage.setItem('ships.tutorial', JSON.stringify({ status: 'run', step: 3, tips: [] }))")
    pg.goto(URL); pg.wait_for_function('() => window.__demo && window.__demo.ui', timeout=20000); pg.wait_for_timeout(500)
    check('recién instalado sale la pantalla de inicio', pg.evaluate('() => window.__demo.intro.isOpen'))
    pg.fill('#intro .name', 'Tabnit'); pg.click('#intro .go'); pg.wait_for_timeout(200)  # se elige un nombre y luego se importa
    m0 = pg.evaluate("() => { const d = window.__demo; d.tutorial.data.status = 'skip'; d.ui.openMap('ajustes'); return Math.floor(d.state.money); }")
    pg.evaluate("() => localStorage.setItem('ships.tutorial', JSON.stringify({ status: 'run', step: 3, tips: [] }))")
    pg.wait_for_timeout(400)
    pg.click('[data-act=saveImport]'); pg.wait_for_timeout(200)
    off = "() => document.querySelector('[data-act=saveLoad]').disabled"
    vacio = pg.evaluate(off)
    pg.fill('.importBox', code[:-200])
    check('con la partida a medias no deja cargarla y dice por qué', vacio and pg.evaluate(off) and 'incompleta' in pg.inner_text('.importInfo'))
    pg.fill('.importBox', code)
    pg.evaluate("() => { window.__demo.state.money += 1; }")  # la cabecera cambia: no debe borrar lo pegado
    pg.wait_for_timeout(700)
    info = pg.inner_text('.importInfo')
    check('dice lo que trae y lo que sustituye, y no se borra lo pegado', not pg.evaluate(off) and '4350 monedas' in info.replace('.', '') and '1 barco' in info
          and 'Sustituye a la partida de ahora' in info and pg.input_value('.importBox') == code, info)
    r = pg.evaluate("""() => { const p = document.querySelector('#regionMap .profile').getBoundingClientRect(), b = document.querySelector('[data-act=saveLoad]').getBoundingClientRect();
      return { dentro: b.bottom <= p.bottom, alto: b.height }; }""")
    check('«Cargar esta» se ve entero sin deslizar', r['dentro'], r)
    pg.click('[data-act=saveCancel]'); pg.wait_for_timeout(200)
    check('«Cancelar» vuelve a Ajustes sin cambiar nada', pg.locator('[data-act=saveImport]').count() == 1 and pg.evaluate('() => Math.floor(window.__demo.state.money)') == m0 + 1)
    pg.click('[data-act=saveImport]'); pg.wait_for_timeout(200)
    pg.fill('.importBox', code)
    with pg.expect_navigation():
        pg.click('[data-act=saveLoad]')
    pg.wait_for_function('() => window.__demo && window.__demo.ui', timeout=20000); pg.wait_for_timeout(600)
    r = pg.evaluate("() => { const d = window.__demo, s = d.state; return { m: Math.round(s.money), n: s.shipName, tut: JSON.parse(localStorage.getItem('ships.tutorial')).status, who: s.merchantName(), intro: d.intro.isOpen }; }")
    check('«Cargar esta» abre el juego con la partida importada (su mercader, sin pantalla de inicio ni el tutorial a medias)',
          r == {'m': 4350, 'n': 'Ñandú <b>', 'tut': 'done', 'who': 'Hiram', 'intro': False}, r)
    check('sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()

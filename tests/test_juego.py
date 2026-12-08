"""
Pruebas automáticas del juego (Playwright + Chromium, sin pantalla).

Abren la demo (demo/demo_barco_fenicio.html), controlan el juego a través de window.__demo y
comprueban datos, física, maniobras e interfaz en varios tamaños de pantalla.

Uso:
    pip install playwright && python -m playwright install --with-deps chromium
    python3 tools/build_demo.py
    python3 tests/test_juego.py            # todas
    python3 tests/test_juego.py datos ui   # solo algunas secciones

Termina con código 1 si alguna prueba falla (así GitHub no publica el APK).
"""
import os, sys, json, time
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
URL = 'file://' + os.path.join(ROOT, 'demo', 'demo_barco_fenicio.html')
VIEWS = [(844, 390, 'móvil'), (740, 360, 'móvil pequeño'), (640, 320, 'móvil muy pequeño'),
         (1280, 720, 'tablet'), (1920, 1080, 'ordenador')]

passed, failed = [], []


def check(name, cond, info=None):
    (passed if cond else failed).append(name)
    print(('  ✔ ' if cond else '  ✘ ') + name + ('' if cond or info is None else f'  →  {info}'), flush=True)


def open_page(browser, w=844, h=390):
    pg = browser.new_page(viewport={'width': w, 'height': h}, device_scale_factor=2, has_touch=True)
    pg.errors = []
    pg.on('pageerror', lambda e: pg.errors.append(str(e)))
    pg.on('console', lambda m: pg.errors.append(m.text) if m.type == 'error' else None)
    pg.goto(URL)
    pg.wait_for_function('() => window.__demo && window.__demo.ui', timeout=20000)
    pg.wait_for_timeout(800)
    return pg


# JS de apoyo: viento fijo (dirección, fuerza) y esperas
FIX_WIND = """(dir, s) => { const d = window.__demo; d.wind.update = () => {};
  d.wind.sample = () => ({ dir, s, vx: Math.cos(dir) * s, vy: -Math.sin(dir) * s }); }"""
SLEEP = "ms => new Promise(r => setTimeout(r, ms))"


# ------------------------------------------------------------------------------------------------
def test_datos(b):
    print('\n[datos] mercancías, recetas y ciudades')
    pg = open_page(b)
    d = pg.evaluate("""() => {
      const prod = new Set(MAP.cities.flatMap(c => c.produce));
      return {
        ciudades: MAP.cities.map(c => c.id), n: Goods.ids.length, raw: Goods.ids.filter(Goods.isRaw).length,
        recetas: Goods.RECIPES, nombres: Object.fromEntries(Goods.ids.map(id => [id, Goods.name(id)])),
        idsMalos: MAP.cities.flatMap(c => [...c.produce, ...c.needs]).filter(id => !Goods.LIST[id]),
        sinFuente: [...new Set(MAP.cities.flatMap(c => c.needs))].filter(n => !prod.has(n)),
        recetaSinFuente: Object.values(Goods.RECIPES).flat().filter(n => !prod.has(n)),
        carneCuero: MAP.cities.filter(c => c.produce.includes('carne')).every(c => c.produce.includes('cuero')),
        puertos: MAP.cities.filter(c => !c.port).map(c => c.id),
      }; }""")
    check('6 ciudades portuarias (sin Ushu)', sorted(d['ciudades']) == sorted(['tiro', 'sarepta', 'aczib', 'sidon', 'aco', 'berito']), d['ciudades'])
    check('todas las ciudades tienen puerto', not d['puertos'], d['puertos'])
    check('15 mercancías (10 materias primas + 5 elaboradas)', d['n'] == 15 and d['raw'] == 10, [d['n'], d['raw']])
    check('recetas', d['recetas'] == {'aceite': ['ceramica'], 'vino': ['ceramica'], 'telas': ['lana'],
                                      'herramientas': ['hierro', 'madera'], 'pescado': ['sal']}, d['recetas'])
    check('nombres (Telas, Cerámica, Madera, Pescado salado)',
          d['nombres'].get('telas') == 'Telas' and d['nombres'].get('ceramica') == 'Cerámica'
          and d['nombres'].get('madera') == 'Madera' and d['nombres'].get('pescado') == 'Pescado salado', d['nombres'])
    check('todas las mercancías de las ciudades existen', not d['idsMalos'], d['idsMalos'])
    check('todo lo que necesita una ciudad lo produce otra', not d['sinFuente'], d['sinFuente'])
    check('todas las materias de las recetas se producen', not d['recetaSinFuente'], d['recetaSinFuente'])
    check('quien produce carne produce cuero', d['carneCuero'])
    check('sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()


# ------------------------------------------------------------------------------------------------
def test_fisica(b):
    print('\n[física] viento, velocidad, vela arriada, remos y costa')
    pg = open_page(b)
    # mar abierto, lejos de la costa (sin abrigo)
    r = pg.evaluate(f"""async () => {{ const d = window.__demo, sleep = {SLEEP}, fix = {FIX_WIND}, out = {{}};
      const keep = h => setInterval(() => {{ d.ship.idle = 0; d.ship.desired = h; }}, 100);
      for (const [k, rel] of [['favor', 0], ['traves', Math.PI / 2], ['contra', Math.PI]]) {{
        d.ship.x = 1500; d.ship.y = 6000; d.ship.v = 55; d.ship.h = 0; d.ship.sailUp = true; d.ship.mode = 'sail';
        fix(rel, 1); const iv = keep(0);
        await sleep(400); const v1 = d.ship.v; await sleep(11000); clearInterval(iv);
        out[k] = {{ v1, v: d.ship.v, factor: d.ship.factor }};
      }}
      return out; }}""")
    check('viento máximo a favor: ×2 (≈110 u/s)', 100 < r['favor']['v'] <= 111, r['favor'])
    check('aceleración gradual (no salta de golpe)', r['favor']['v1'] < 62, r['favor']['v1'])
    check('viento de través: ×1 (≈55 u/s)', 50 < r['traves']['v'] < 60, r['traves'])
    check('viento máximo en contra mar adentro: se para', r['contra']['v'] < 3, r['contra'])
    # vela arriada
    r = pg.evaluate(f"""async () => {{ const d = window.__demo, sleep = {SLEEP}, fix = {FIX_WIND}, out = {{}};
      for (const s of [0.5, 1.0]) {{
        d.ship.x = 1500; d.ship.y = 6000; d.ship.sailUp = false; d.ship.mode = 'sail'; d.ship.v = 0; fix(1, s);
        await sleep(14000); const x0 = d.ship.x, y0 = d.ship.y; await sleep(2000);
        out['f' + Math.round(s * 10)] = {{ brujula: d.ship.groundSpeed / 11, medido: Math.hypot(d.ship.x - x0, d.ship.y - y0) / 2 / 11 }};
      }}
      return out; }}""")
    check('vela arriada con brisa: quieto (0 nudos)', r['f5']['medido'] < 0.02 and r['f5']['brujula'] < 0.02, r['f5'])
    check('vela arriada con temporal: deriva ≤ 0,1 nudos', r['f10']['medido'] <= 0.11, r['f10'])
    check('la brújula marca la velocidad real', abs(r['f10']['brujula'] - r['f10']['medido']) < 0.03, r['f10'])
    # remos: con la vela arriada no gira solo y vira a remo sin avanzar
    r = pg.evaluate(f"""async () => {{ const d = window.__demo, sleep = {SLEEP}, fix = {FIX_WIND};
      fix(1, 0.4); d.ship.x = 1500; d.ship.y = 6000; d.ship.sailUp = false; d.ship.v = 0; await sleep(6000);
      const h0 = d.ship.h; d.ship.idle = 10; await sleep(3000); const solo = Math.abs(d.ship.h - h0) * 57.3;
      const x0 = d.ship.x, y0 = d.ship.y; d.ship.steer(d.ship.h + Math.PI / 2); await sleep(1800);
      return {{ solo, rowK: d.ship.rowK, giro: Math.abs(d.ship.h - h0) * 57.3, mov: Math.hypot(d.ship.x - x0, d.ship.y - y0) }}; }}""")
    check('vela arriada y sin timón: no gira solo', r['solo'] < 0.5, r)
    check('vela arriada: vira a remo (remos animados)', r['rowK'] > 0.9 and r['giro'] > 15, r)
    check('vela arriada: vira sin avanzar', r['mov'] < 3, r)
    # sin timón con la vela izada: se deja llevar por el viento
    r = pg.evaluate(f"""async () => {{ const d = window.__demo, sleep = {SLEEP}, fix = {FIX_WIND};
      fix(0, 0.6); d.ship.x = 1500; d.ship.y = 6000; d.ship.sailUp = true; d.ship.h = 2.2; d.ship.steer(2.2); await sleep(15000);
      return Math.abs(Math.atan2(Math.sin(d.ship.h), Math.cos(d.ship.h))) * 57.3; }}""")
    check('vela izada y sin timón: acaba con el viento por la popa', r < 30, r)
    # abrigo de la costa
    r = pg.evaluate("""() => { const L = window.__demo.land, c = L.cities.find(c => c.id === 'sidon');
      return [L.shelter(c.port[0], c.port[1]), L.shelter(c.port[0] - 1500, c.port[1])]; }""")
    check('junto a la costa el viento sopla al 60 %, mar adentro al 100 %', abs(r[0] - 0.6) < 0.05 and r[1] > 0.99, r)
    # costa: no se puede entrar en tierra
    r = pg.evaluate(f"""async () => {{ const d = window.__demo, sleep = {SLEEP}, fix = {FIX_WIND};
      const c = d.land.cities.find(c => c.id === 'sarepta');
      fix(0, 1); d.ship.x = c.port[0] - 300; d.ship.y = c.port[1]; d.ship.h = 0; d.ship.sailUp = true; d.ship.mode = 'sail';
      let dentro = false; const iv = setInterval(() => {{ d.ship.idle = 0; d.ship.desired = 0; if (d.land.inside(d.ship.x, d.ship.y)) dentro = true; }}, 50);
      await sleep(10000); clearInterval(iv); return dentro; }}""")
    check('el barco no entra en tierra', not r)
    check('sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()


# ------------------------------------------------------------------------------------------------
def test_puertos(b):
    print('\n[puertos] atracar y zarpar en todos los puertos')
    pg = open_page(b)
    pg.evaluate(f"() => ({FIX_WIND})(0.5, 0.5)")
    for cid in ['tiro', 'sidon', 'aco', 'berito', 'sarepta', 'aczib']:
        r = pg.evaluate(f"""async () => {{ const d = window.__demo, sleep = {SLEEP};
          const c = d.land.cities.find(c => c.id === '{cid}');
          d.ship.mode = 'sail'; d.ship.berth = null; d.ship.sailUp = true; d.ship.v = 30; d.ship.h = 0;
          for (const [ox, oy] of [[-250, 150], [-250, -150], [0, -300], [-350, 0], [0, 300]])
            if (!d.land.inside(c.port[0] + ox, c.port[1] + oy) && d.land.seaDist(c.port[0] + ox, c.port[1] + oy) > 60) {{ d.ship.x = c.port[0] + ox; d.ship.y = c.port[1] + oy; break; }}
          await sleep(400);
          const btn = document.getElementById('dock'), boton = btn.classList.contains('on') ? btn.textContent : '';
          btn.click();
          let t = 0, tierra = 0; while (d.ship.mode !== 'docked' && t < 30000) {{ await sleep(100); t += 100; if (d.land.inside(d.ship.x, d.ship.y)) tierra++; }}
          const atracado = d.ship.mode, err = Math.hypot(d.ship.x - d.ship.berth.x, d.ship.y - d.ship.berth.y);
          await sleep(1200);
          const aviso = document.querySelector('#toast b').textContent, boton2 = btn.textContent, remos = d.ship.stow;
          btn.click(); t = 0; let t2 = 0; while (d.ship.mode !== 'sail' && t2 < 20000) {{ await sleep(100); t2 += 100; if (d.land.inside(d.ship.x, d.ship.y)) tierra++; }}
          return {{ boton, atracado, segAtraque: 0, err, aviso, boton2, remos, final: d.ship.mode, tierra, tAtraque: t / 1000 || null, tZarpe: t2 / 1000 }}; }}""")
        name = cid.capitalize()
        check(f'{name}: aparece «⚓ Atracar», atraca junto al muelle y zarpa sin tocar tierra',
              r['boton'] == '⚓ Atracar' and r['atracado'] == 'docked' and r['err'] < 3 and r['aviso'].startswith('⚓ Atracado en')
              and r['boton2'] == '⛵ Zarpar' and r['remos'] > 0.8 and r['final'] == 'sail' and r['tierra'] == 0, r)
    # el muelle es sólido: lanzado contra él a toda vela, el barco no lo atraviesa
    for cid in ['tiro', 'sidon', 'aco', 'berito', 'sarepta', 'aczib']:
        r = pg.evaluate(f"""async () => {{ const d = window.__demo, sleep = {SLEEP};
          const c = d.land.cities.find(c => c.id === '{cid}'), B = c.berths[0], p = c.pier;
          const h = Math.atan2(B.ny, -B.nx);                        // proa hacia el muelle
          d.wind.sample = () => ({{ dir: h, s: 1, vx: Math.cos(h), vy: -Math.sin(h) }});
          const ux = p.x1 - p.x0, uy = p.y1 - p.y0, L = Math.hypot(ux, uy);
          const side = () => ((d.ship.x - p.x0) * uy - (d.ship.y - p.y0) * ux) / L;   // distancia con signo a la línea del muelle
          d.ship.mode = 'sail'; d.ship.berth = null; d.ship.sailUp = true; d.ship.reef = 1;
          d.ship.x = B.x + B.nx * 160; d.ship.y = B.y + B.ny * 160; d.ship.h = h; d.ship.v = 90;
          const along = () => ((d.ship.x - p.x0) * ux + (d.ship.y - p.y0) * uy) / L;
          const s0 = Math.sign(side()); let cruza = false, minD = 1e9;
          for (let t = 0; t < 5000; t += 50) {{ d.ship.h = h; await sleep(50); const a = along();
            if (a > 0 && a < L) {{ if (Math.sign(side()) !== s0) cruza = true; minD = Math.min(minD, Math.abs(side())); }} }}
          return {{ cruza, minD: Math.round(minD), v: Math.round(d.ship.v) }}; }}""")
        check(f'{cid.capitalize()}: el muelle es sólido (el barco no lo atraviesa)', not r['cruza'] and r['minD'] > 8, r)
    pg.evaluate(f"() => ({FIX_WIND})(0.5, 0.5)")
    check('sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()


# ------------------------------------------------------------------------------------------------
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
    z0 = pg.evaluate("() => window.__demo.cam.z"); pg.click('#zin'); z1 = pg.evaluate("() => window.__demo.cam.z")
    pg.click('#zout'); pg.click('#zout'); z2 = pg.evaluate("() => window.__demo.cam.z")
    check('los botones de zoom funcionan', z1 > z0 and z2 < z1, [z0, z1, z2])
    check('sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()


# ------------------------------------------------------------------------------------------------
def test_ui(b):
    print('\n[interfaz] botones, ficha de ciudad y mapa de la región en varios tamaños')
    for W, H, tag in VIEWS:
        pg = open_page(b, W, H)
        r = pg.evaluate("""() => { const R = id => document.getElementById(id).getBoundingClientRect();
          const hit = (p, q) => p.left < q.right && q.left < p.right && p.top < q.bottom && q.top < p.bottom;
          return { btnsVela: hit(R('btns'), R('sail')), btnsMini: hit(R('btns'), R('minimap')), go: !!document.querySelector('.go') }; }""")
        check(f'[{tag}] los botones de la derecha no pisan la vela ni el minimapa', not r['btnsVela'] and not r['btnsMini'], r)
        # atracado en cada amarradero: el nombre y los recursos del puerto se ven enteros, cerca del
        # muelle y sin quedar debajo de la brújula, el minimapa, el aviso ni los botones
        P = pg.evaluate(f"""async () => {{ const d = window.__demo, sleep = {SLEEP}, mal = [];
          const R = id => document.getElementById(id).getBoundingClientRect();
          const hit = (p, q) => p.x0 < q.right && q.left < p.x1 && p.y0 < q.bottom && q.top < p.y1;
          for (const c of d.land.ports) for (const B of c.berths) {{
            Object.assign(d.ship, {{ mode: 'docked', port: c, berth: B, x: B.x, y: B.y, h: B.h, v: 0, sailUp: false }});
            d.cam.x = B.x; d.cam.y = B.y; await sleep(1200);
            const L = d.land.labelRects.find(r => r.c === c);
            if (!L) {{ mal.push(c.id + ': sin etiqueta'); continue; }}
            const r = {{ x0: L.x0 + 6, y0: L.y0 + 6, x1: L.x1 - 6, y1: L.y1 - 6 }};
            if (r.x0 < 0 || r.y0 < 0 || r.x1 > innerWidth || r.y1 > innerHeight) mal.push(c.id + ': fuera de la pantalla');
            for (const id of ['compass', 'minimap', 'btns', 'sail', 'dock', 'toast']) if (hit(r, R(id))) mal.push(c.id + ': pisa #' + id);
            const [qx, qy] = [(c.pier.x1 - d.cam.x) * d.cam.z + innerWidth / 2, (c.pier.y1 - d.cam.y) * ShipModel.SE * d.cam.z + innerHeight / 2];
            const dist = Math.hypot(Math.max(r.x0 - qx, 0, qx - r.x1), Math.max(r.y0 - qy, 0, qy - r.y1));
            if (dist > 140) mal.push(c.id + ': lejos del muelle (' + Math.round(dist) + ' px)');
          }}
          Object.assign(d.ship, {{ mode: 'sail', port: null, berth: null }});
          return mal; }}""")
        check(f'[{tag}] atracado, el nombre y los recursos del puerto se ven enteros junto al muelle', not P, P)
        # mapa de la región
        pg.click('#mapBtn'); pg.wait_for_timeout(400)
        check(f'[{tag}] «Mapa» abre el mapa de la región', pg.evaluate("() => window.__demo.regionMap.isOpen"))
        L = pg.evaluate("""() => { const L = window.__demo.regionMap.hits.filter(h => h.label); const ov = [];
          for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j];
            if (a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1) ov.push(a.c.id + '/' + b.c.id); }
          const m = window.__demo.regionMap, T = m.titleRect, G = m.legend;
          const pisa = (h, r) => h.x0 < r.x1 && r.x0 < h.x1 && h.y0 < r.y1 && r.y0 < h.y1;
          return { n: L.length, ov, fuera: L.filter(h => h.x0 < 0 || h.y0 < 24 || h.y1 > innerHeight || pisa(h, T)
                     || pisa(h, { x0: G.x, y0: G.y, x1: G.x + G.w, y1: G.y + G.h })).map(h => h.c.id),
                   pos: L.map(h => ({ id: h.c.id, x: (h.x0 + h.x1) / 2, y: (h.y0 + h.y1) / 2 })) }; }""")
        check(f'[{tag}] las 6 ciudades aparecen en el mapa sin pisarse, sin salirse y sin tapar el título ni la leyenda', L['n'] == 6 and not L['ov'] and not L['fuera'], L)
        G = pg.evaluate("""() => { const m = window.__demo.regionMap, G = m.legend, T = m.titleRect, x = document.querySelector('#regionMap .close').getBoundingClientRect();
          return { titulo: T.x0 >= m.ox && T.y0 >= m.oy && T.x1 <= m.ox + m.mapW && T.y1 <= m.oy + m.mapH && T.y0 >= 24,
                   leyenda: G.x >= m.ox + m.mapW && G.x + G.w <= innerWidth && G.y >= 0 && G.y + G.h <= innerHeight,
                   aspa: x.left >= G.x && x.right <= G.x + G.w && x.bottom <= G.y + G.headH + 4,
                   mercancias: G.goods.filter(g => g[0] === 'g').length, flechas: G.arrows.map(a => a[1]).join('/'),
                   tapaPunto: m.hits.filter(h => h.label).flatMap(h => m.hits.filter(d => !d.label && d.c !== h.c)
                     .filter(d => { const x = (d.x0 + d.x1) / 2, y = (d.y0 + d.y1) / 2; return x > h.x0 && x < h.x1 && y > h.y0 && y < h.y1; })
                     .map(d => h.c.id + '>' + d.c.id)) }; }""")
        check(f'[{tag}] el título va dentro del mapa (lejos de la barra del móvil) y la leyenda, con las 15 mercancías, '
              f'al lado sin pisar el mapa', G['titulo'] and G['leyenda'] and G['aspa'] and G['mercancias'] == 15
              and G['flechas'] == 'Produce/Necesita', G)
        check(f'[{tag}] ninguna etiqueta tapa el punto de otra ciudad', not G['tapaPunto'], G['tapaPunto'])
        pg.mouse.click(8, H / 2); pg.wait_for_timeout(300)
        check(f'[{tag}] el mapa está bloqueado: tocar fuera no lo cierra', pg.evaluate("() => window.__demo.regionMap.isOpen"))
        ok, info = True, {}
        for i, c in enumerate(L['pos']):
            pg.mouse.click(c['x'], c['y']); pg.wait_for_timeout(300)
            st = pg.evaluate("""() => { const k = document.getElementById('cityCard'), r = k.getBoundingClientRect();
              return { on: k.classList.contains('on'), id: k.dataset.city, x: !!k.querySelector('.x'), go: !!k.querySelector('.go'),
                       cabe: r.top >= 0 && r.bottom <= innerHeight + 1 }; }""")
            if not (st['on'] and st['id'] == c['id'] and st['x'] and not st['go'] and st['cabe']): ok = False; info[c['id']] = st
            hb = pg.evaluate("() => { const r = document.querySelector('#cityCard b').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }")
            pg.mouse.click(*hb); pg.wait_for_timeout(200)
            if not pg.evaluate("() => document.getElementById('cityCard').classList.contains('on')"): ok = False; info[c['id'] + ' dentro'] = 'se cerró'
            if i % 2 == 0: pg.click('#cityCard .x')
            else: pg.mouse.click(8, H / 2)
            pg.wait_for_timeout(300)
            st2 = pg.evaluate("() => ({ ficha: document.getElementById('cityCard').classList.contains('on'), mapa: window.__demo.regionMap.isOpen })")
            if st2['ficha'] or not st2['mapa']: ok = False; info[c['id'] + ' cerrar'] = st2
        check(f'[{tag}] cada ciudad abre su ficha (con ✕, sin «Ver en el mar»); tocar dentro no la cierra; '
              f'se cierra con ✕ o tocando el mapa y el mapa sigue abierto', ok, info)
        pg.mouse.click(L['pos'][0]['x'], L['pos'][0]['y']); pg.wait_for_timeout(300)
        pg.click('#regionMap .close'); pg.wait_for_timeout(300)
        st = pg.evaluate("() => ({ mapa: window.__demo.regionMap.isOpen, ficha: document.getElementById('cityCard').classList.contains('on') })")
        check(f'[{tag}] la ✕ del mapa lo cierra (y también la ficha)', not st['mapa'] and not st['ficha'], st)
        pg.click('#minimap'); pg.wait_for_timeout(300)
        check(f'[{tag}] tocar el minimapa abre el mapa de la región', pg.evaluate("() => window.__demo.regionMap.isOpen"))
        pg.click('#regionMap .close'); pg.wait_for_timeout(300)
        check(f'[{tag}] sin errores de JavaScript', not pg.errors, pg.errors)
        pg.close()

    # ficha desde el mar: tocar el nombre de una ciudad
    pg = open_page(b)
    pg.evaluate(f"""async () => {{ const d = window.__demo, sleep = {SLEEP}; const c = d.land.cities.find(c => c.id === 'sidon');
      d.ship.x = c.port[0] - 150; d.ship.y = c.port[1]; d.ship.v = 0; d.ship.sailUp = false; d.cam.z = 0.6; await sleep(3000); }}""")
    p = pg.evaluate("() => { const L = window.__demo.land.labelRects.find(r => r.c.id === 'sidon'); return L ? [(L.x0 + L.x1) / 2, (L.y0 + L.y1) / 2] : null; }")
    ok = bool(p)
    if p:
        pg.mouse.click(*p); pg.wait_for_timeout(300)
        abierta = pg.evaluate("() => document.getElementById('cityCard').dataset.city === 'sidon' && document.getElementById('cityCard').classList.contains('on')")
        rect = pg.evaluate("() => { const r = document.getElementById('cityCard').getBoundingClientRect(); return [r.left, r.top]; }")
        pg.mouse.click(rect[0] - 25, 200); pg.wait_for_timeout(300)
        cerrada = not pg.evaluate("() => document.getElementById('cityCard').classList.contains('on')")
        ok = abierta and cerrada
    check('en el mar, tocar el nombre de una ciudad abre su ficha y tocar el mar la cierra', ok)
    check('sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()


SECTIONS = {'datos': test_datos, 'fisica': test_fisica, 'puertos': test_puertos, 'camara': test_camara, 'ui': test_ui}

if __name__ == '__main__':
    wanted = sys.argv[1:] or list(SECTIONS)
    t0 = time.time()
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for name in wanted:
            SECTIONS[name](browser)
        browser.close()
    print(f'\n{len(passed)} correctas, {len(failed)} fallidas  ({time.time() - t0:.0f} s)')
    if failed:
        print('FALLIDAS:\n  - ' + '\n  - '.join(failed))
        sys.exit(1)

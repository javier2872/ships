"""Interfaz en 5 tamaños de pantalla: botones, etiqueta del puerto al atracar, mapa de la región
(sin título ni leyenda, ciudades), fichas de ciudad."""
from test_piratas import SEA
from test_ciudad import DOCK
from helpers import check, open_page, SLEEP, VIEWS



# mapa de la región: lo desliza hasta que la etiqueta de la ciudad id queda en el centro y devuelve su centro
# (también de lado: en un móvil muy pequeño el mapa es más ancho que lo que se ve y la etiqueta de
# Berito, con sus 7 mercancías desde el 2026-12-26, queda a la derecha; el jugador arrastra el mapa)
LABEL_IN_VIEW = """id => { const m = window.__demo.regionMap, h = () => m.hits.find(h => h.label && h.c.id === id);
  let a = h(); m.scrollTo(m.scroll + (a.y0 + a.y1) / 2 - (m.top + m.mapH / 2), m.scrollX + (a.x0 + a.x1) / 2 - (m.left + m.viewW / 2)); a = h();
  return [(a.x0 + a.x1) / 2, (a.y0 + a.y1) / 2]; }"""
# arriba del todo y abajo del todo: ¿cuántas etiquetas se ven enteras? (y deja el mapa como estaba)
SEEN_ALL = """() => { const m = window.__demo.regionMap, s0 = m.scroll, seen = new Set(), sh = m.shipAt;
  const barco = !!sh && Math.abs(sh.y - (m.top + m.mapH / 2)) < 2 || m.scroll === 0 || m.scroll === m.maxScroll;
  for (const v of [0, m.maxScroll / 2, m.maxScroll]) { m.scrollTo(v);
    for (const h of m.hits) if (h.label && h.y0 >= m.top && h.y1 <= m.top + m.mapH) seen.add(h.c.id); }
  m.scrollTo(s0); return { seen: seen.size, max: Math.round(m.maxScroll), barco }; }"""

def test_ui(b):
    print('\n[interfaz] botones, ficha de ciudad y mapa de la región en varios tamaños')
    for W, H, tag in VIEWS:
        pg = open_page(b, W, H)
        r = pg.evaluate("() => ['btns', 'zoom', 'zin', 'zout', 'music'].filter(id => document.getElementById(id))")
        check(f'[{tag}] en el mar no hay botones de zoom ni de sonido (zoom con los dedos; sonido en Ajustes)', r == [], r)
        # botón Remar junto a la vela: no pisa «Atracar», el joystick ni el panel de misiones; en
        # pantallas estrechas solo el icono
        r = pg.evaluate(f"""async () => {{ const d = window.__demo, sleep = {SLEEP}, R = id => document.getElementById(id).getBoundingClientRect();
          const hit = (p, q) => p.left < q.right && q.left < p.right && p.top < q.bottom && q.top < p.bottom;
          const c = d.land.cities.find(c => c.id === 'sidon');
          Object.assign(d.ship, {{ mode: 'sail', berth: null, x: c.port[0] - 150, y: c.port[1], v: 0, sailUp: false }}); await sleep(600);
          const row = R('row'), dock = R('dock'), txt = document.querySelector('#row span');
          return {{ visible: row.width > 40, dock: dock.width > 0, pisaAtracar: hit(row, dock), pisaJoystick: hit(row, R('stick')),
                   soloIcono: getComputedStyle(txt).display === 'none', icono: !!document.querySelector('#row svg.bi') }}; }}""")
        check(f'[{tag}] botón Remar visible junto a la vela, sin pisar «Atracar» ni el joystick' + (' (solo el icono)' if W <= 760 else ''),
              r['visible'] and r['dock'] and not r['pisaAtracar'] and not r['pisaJoystick'] and r['icono'] and r['soloIcono'] == (W <= 760), r)
        # brújula (más pequeña) arriba a la izquierda con la barra del casco debajo
        r = pg.evaluate("""() => { const R = id => document.getElementById(id).getBoundingClientRect();
          const hit = (p, q) => p.left < q.right && q.left < p.right && p.top < q.bottom && q.top < p.bottom;
          const C = R('compass');
          return { sinFecha: !document.getElementById('dateSlab'), brujula: C.top <= 12 && C.width <= 110, joystick: !hit(C, R('stick')),
                   vida: R('hull').top >= C.bottom - 2 && !hit(R('hull'), R('stick')) }; }""")
        check(f'[{tag}] sin fecha, brújula pequeña arriba a la izquierda con la barra del casco debajo (sin pisar el joystick)', all(r.values()), r)
        # atracado en cada amarradero: el nombre de la ciudad se ve entero junto al muelle (sin quedar
        # debajo de la brújula, el minimapa, el aviso ni los botones) y, bajo el aviso del puerto, el
        # panel con lo que produce y necesita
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
            for (const id of ['compass', 'hull', 'minimap', 'sailBar', 'dock', 'toast']) if (hit(r, R(id))) mal.push(c.id + ': pisa #' + id);
            const res = document.querySelector('#toast .res');
            const prod = [...res.querySelectorAll('.p img')].map(i => i.alt).join(), need = [...res.querySelectorAll('.n img')].map(i => i.alt).join();
            if (!res.classList.contains('on') || prod !== c.produce.map(d.Goods.name).join() || need !== c.needs.map(d.Goods.name).join()) mal.push(c.id + ': sin recursos bajo el aviso');
            const T = R('toast'), RR = res.getBoundingClientRect();
            if (RR.top < T.top || RR.bottom > T.bottom || RR.left < 0 || RR.right > innerWidth || ['compass', 'minimap'].some(id => hit({{ x0: RR.left, y0: RR.top, x1: RR.right, y1: RR.bottom }}, R(id)))) mal.push(c.id + ': el panel de recursos no cabe');
            if (L.y1 - L.y0 > 50) mal.push(c.id + ': la etiqueta del mar lleva más que el nombre');
            const [qx, qy] = [(c.pier.x1 - d.cam.x) * d.cam.z + innerWidth / 2, (c.pier.y1 - d.cam.y) * d.ShipModel.SE * d.cam.z + innerHeight / 2];
            const dist = Math.hypot(Math.max(r.x0 - qx, 0, qx - r.x1), Math.max(r.y0 - qy, 0, qy - r.y1));
            if (dist > 140) mal.push(c.id + ': lejos del muelle (' + Math.round(dist) + ' px)');
          }}
          Object.assign(d.ship, {{ mode: 'sail', port: null, berth: null }});
          return mal; }}""")
        check(f'[{tag}] atracado: el nombre fijo junto al muelle y los recursos bajo el aviso del puerto, enteros y sin pisar nada', not P, P)
        # mapa de la región
        check(f'[{tag}] ya no hay botón «Mapa»', pg.evaluate("() => !document.getElementById('mapBtn')"))
        pg.click('#minimap'); pg.wait_for_timeout(400)
        check(f'[{tag}] tocar el minimapa abre el mapa de la región', pg.evaluate("() => window.__demo.regionMap.isOpen"))
        L = pg.evaluate("""() => { const L = window.__demo.regionMap.hits.filter(h => h.label); const ov = [];
          for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j];
            if (a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1) ov.push(a.c.id + '/' + b.c.id); }
          const m = window.__demo.regionMap, X = document.querySelector('#regionMap .close').getBoundingClientRect();
          const pisa = (h, r) => h.x0 < r.x1 && r.x0 < h.x1 && h.y0 < r.y1 && r.y0 < h.y1;
          const seen = h => h.y1 > m.top && h.y0 < m.top + m.mapH; // se ve (el mapa se desliza de norte a sur)
          return { n: L.length, ov, fuera: L.filter(seen).filter(h => h.x0 < 0 || h.x1 > innerWidth
                     || pisa(h, { x0: X.left, y0: X.top, x1: X.right, y1: X.bottom })).map(h => h.c.id),
                   pos: L.map(h => ({ id: h.c.id, x: (h.x0 + h.x1) / 2, y: (h.y0 + h.y1) / 2 })) }; }""")
        check(f'[{tag}] las 8 ciudades aparecen en el mapa (con su símbolo fenicio) sin pisarse, sin salirse y sin tapar la ✕', L['n'] == 8 and not L['ov'] and not L['fuera'], L)
        V = pg.evaluate(f"({SEEN_ALL})()")
        check(f'[{tag}] el mapa se desliza de norte a sur si no cabe (abre centrado en tu barco) y se ven las 8 etiquetas enteras', V['seen'] == 8 and V['barco'], V)
        G = pg.evaluate("""() => { const m = window.__demo.regionMap, x = document.querySelector('#regionMap .close').getBoundingClientRect();
          return { titulo: !m.titleRect && m.top <= 12,
                   sinLeyenda: !m.legend, aspa: x.right <= innerWidth && x.top >= 0,
                   tapaPunto: m.hits.filter(h => h.label).flatMap(h => m.hits.filter(d => !d.label && d.c !== h.c)
                     .filter(d => { const x = (d.x0 + d.x1) / 2, y = (d.y0 + d.y1) / 2; return x > h.x0 && x < h.x1 && y > h.y0 && y < h.y1; })
                     .map(d => h.c.id + '>' + d.c.id)),
                   llena: { izq: Math.round(m.left - 12 - m.insets.left - m.panelW - 8), der: Math.round(innerWidth - 12 - m.insets.right - (m.left + m.mapW)),
                            abajo: Math.round(innerHeight - 8 - (m.top + m.mapH + m.constructor.HINT_H)) } }; }""")
        check(f'[{tag}] el mapa está limpio (sin leyenda ni título) y empieza arriba del todo', G['titulo'] and G['sinLeyenda'] and G['aspa'], G)
        check(f'[{tag}] ninguna etiqueta tapa el punto de otra ciudad', not G['tapaPunto'], G['tapaPunto'])
        check(f'[{tag}] el mapa (con la franja de «Toca una ciudad…» debajo) ocupa toda la pantalla menos el perfil', all(abs(v) <= 2 for v in G['llena'].values()), G['llena'])
        P = pg.evaluate("""() => { const m = window.__demo.regionMap, e = document.querySelector('#regionMap .profile'), r = e.getBoundingClientRect(),
            rail = document.querySelector('#regionMap .rail').getBoundingClientRect(), b = [...document.querySelectorAll('#regionMap .rail button')].map(x => x.getBoundingClientRect());
          return { visible: r.width > 150 && r.height > 100, izquierda: rail.left >= 0 && rail.left <= 20 + m.insets.left && rail.right < r.left, noPisa: r.right <= m.left,
                   dentro: r.top >= 0 && r.bottom <= innerHeight && rail.bottom <= innerHeight, monedas: e.querySelector('.head').textContent.includes('Monedas'),
                   iconos: b.length === 6 && b.every(x => x.height >= 44 && x.bottom <= rail.bottom + 1),
                   etiquetas: m.hits.filter(h => h.label).every(h => h.x0 >= r.right) }; }""")
        check(f'[{tag}] perfil a la izquierda: columna de 6 iconos (≥ 44 px) y panel con las monedas arriba, sin pisar el mapa ni las etiquetas',
              P['visible'] and P['izquierda'] and P['noPisa'] and P['dentro'] and P['monedas'] and P['iconos'] and P['etiquetas'], P)
        blank = pg.evaluate("() => { const m = window.__demo.regionMap; return [m.left + m.mapW - 14, m.top + m.mapH - 14]; }")  # abajo a la derecha del mapa (tierra, sin ciudades)
        pg.mouse.click(*blank); pg.wait_for_timeout(300)
        check(f'[{tag}] el mapa está bloqueado: tocar fuera no lo cierra', pg.evaluate("() => window.__demo.regionMap.isOpen"))
        ok, info = True, {}
        for i, c in enumerate(L['pos']):
            pg.mouse.click(*pg.evaluate(f"({LABEL_IN_VIEW})('{c['id']}')")); pg.wait_for_timeout(300)
            st = pg.evaluate("""() => { const k = document.getElementById('cityCard'), r = k.getBoundingClientRect();
              return { on: k.classList.contains('on'), id: k.dataset.city, x: !!k.querySelector('.x'), go: !!k.querySelector('.go'),
                       cabe: r.top >= 0 && r.bottom <= innerHeight + 1 }; }""")
            if not (st['on'] and st['id'] == c['id'] and st['x'] and not st['go'] and st['cabe']): ok = False; info[c['id']] = st
            hb = pg.evaluate("() => { const r = document.querySelector('#cityCard .t').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }")
            pg.mouse.click(*hb); pg.wait_for_timeout(200)
            if not pg.evaluate("() => document.getElementById('cityCard').classList.contains('on')"): ok = False; info[c['id'] + ' dentro'] = 'se cerró'
            if i % 2 == 0: pg.click('#cityCard .x')
            else: pg.mouse.click(*blank)
            pg.wait_for_timeout(300)
            st2 = pg.evaluate("() => ({ ficha: document.getElementById('cityCard').classList.contains('on'), mapa: window.__demo.regionMap.isOpen })")
            if st2['ficha'] or not st2['mapa']: ok = False; info[c['id'] + ' cerrar'] = st2
        check(f'[{tag}] cada ciudad abre su ficha (con ✕, sin «Ver en el mar»); tocar dentro no la cierra; '
              f'se cierra con ✕ o tocando el mapa y el mapa sigue abierto', ok, info)
        pg.mouse.click(*pg.evaluate(f"({LABEL_IN_VIEW})('{L['pos'][0]['id']}')")); pg.wait_for_timeout(300)
        pg.click('#regionMap .close'); pg.wait_for_timeout(300)
        st = pg.evaluate("() => ({ mapa: window.__demo.regionMap.isOpen, ficha: document.getElementById('cityCard').classList.contains('on') })")
        check(f'[{tag}] la ✕ del mapa lo cierra (y también la ficha)', not st['mapa'] and not st['ficha'], st)
        pg.click('#minimap'); pg.wait_for_timeout(300)
        check(f'[{tag}] tocar el minimapa abre el mapa de la región', pg.evaluate("() => window.__demo.regionMap.isOpen"))
        pg.click('#regionMap .close'); pg.wait_for_timeout(300)
        check(f'[{tag}] sin errores de JavaScript', not pg.errors, pg.errors)
        pg.close()

    # perfil del jugador: monedas, producción, barco, almacenes y edificios, misiones; tocar una ciudad
    # abre su ficha; las ciudades con almacén llevan un ánfora en el mapa
    pg = open_page(b)
    pg.evaluate("""() => { const d = window.__demo, s = d.state, C = id => d.land.cities.find(c => c.id === id); s.money = 6000;
      s.buyWarehouse('tiro'); s.build(C('tiro'), 'purpura'); s.build(C('tiro'), 'purpura'); s.build(C('tiro'), 'herramientas');
      s.buyWarehouse('sidon'); s.build(C('sidon'), 'bronce'); s.cargo = { trigo: 6 };
      s.active.push({ id: 991, type: 'deliver', from: 'sidon', to: 'sidon', good: 'trigo', qty: 6, offered: s.t, mins: 30, due: s.t + 13 * 60000 - 30000, reward: 130, infl: 7 });
      s.advance(1); s.changed(); }""")
    pg.click('#minimap'); pg.wait_for_timeout(600)
    r = pg.evaluate("""() => { const e = document.querySelector('#regionMap .profile'), s = window.__demo.state, B = window.__demo.Buildings, G = window.__demo.Goods, P = window.__demo.ui.profile;
      const prod = Math.round(2 * B.forGood('purpura').perHour * G.price('purpura') + B.forGood('herramientas').perHour * G.price('herramientas') + B.forGood('bronce').perHour * G.price('bronce'));
      let txt = ''; // las secciones una a una (la última, Ciudades, se queda abierta)
      for (const sec of ['casa', 'barcos', 'misiones', 'ciudades']) { P.section = sec; P.open = true; P.t = 1; P.update(0); txt += e.innerText + ' | '; }
      return { txt, money: s.money, up: s.upkeep(), prod, ciudades: [...e.querySelectorAll('.city')].map(c => c.textContent),
               marcas: window.__demo.regionMap.ownedMarks.map(m => m.id).sort() }; }""")
    t = r['txt']
    check('el perfil muestra monedas, producción, mantenimiento y sueldos por hora',
          f"Monedas\n{r['money']}" in t.replace('\t', '\n') or f"Monedas {r['money']}" in t.replace('\n', ' ') and f"+{r['prod']} /hora" in t and f"−{r['up']} /hora" in t and '−144 /hora' in t, t)
    check('el perfil muestra el barco (nombre, tipo, dónde está, bodega, marineros y armas)', '«' in t and 'Gaulo · Navegando cerca de Tiro' in t and 'bodega 12/60' in t and '12 marineros' in t, t)
    check('el perfil muestra almacenes y edificios por ciudad y si alguno está parado',
          r['ciudades'] == ['Tiro', 'Sidón'] and 'Pesquería de múrice ×2' in t and 'Herrería · parado: falta hierro y madera' in t and 'Fundición de bronce' in t, t)
    check('el perfil muestra las misiones con el tiempo que queda', 'Misiones (1/3)' in t.replace('MISIONES', 'Misiones') and '6 Trigo → Sidón' in t and '13 min · 130 monedas' in t, t)
    check('en el mapa, las ciudades con almacén (Tiro y Sidón) llevan un ánfora', r['marcas'] == ['sidon', 'tiro'], r['marcas'])
    pg.click('#regionMap .profile .city[data-city=sidon]'); pg.wait_for_timeout(300)
    check('tocar una ciudad del perfil abre su ficha', pg.evaluate("() => document.getElementById('cityCard').classList.contains('on') && document.getElementById('cityCard').dataset.city === 'sidon'"))
    pg.evaluate("() => window.__demo.ui.closeCard()")
    # la columna de iconos: Casa enseña las monedas; tocar el icono abierto pliega el panel y el mapa crece
    r = pg.evaluate("""() => { const d = window.__demo, m = d.regionMap, w0 = m.mapW, ox0 = m.left, rail = document.querySelector('#regionMap .rail');
      document.querySelector('#regionMap .rail [data-sec=ciudades]').click();
      const out = { coins: rail.querySelector('[data-sec=casa]').textContent.includes(String(Math.round(d.state.money))), hidden: document.querySelector('#regionMap .profile').style.display === 'none', crece: m.left < ox0 };
      document.querySelector('#regionMap .rail [data-sec=ajustes]').click();
      out.abierto = document.querySelector('#regionMap .profile').style.display !== 'none' && m.left === ox0;
      const on = d.music.enabled; document.querySelector('#regionMap .profile [data-act=sound]').click();
      out.sonido = d.music.enabled === !on;
      document.querySelector('#regionMap .profile [data-act=sound]').click();
      return out; }""")
    check('columna de iconos: Casa con las monedas, plegar el panel agranda el mapa y Ajustes enciende y apaga el sonido',
          r == {'coins': True, 'hidden': True, 'crece': True, 'abierto': True, 'sonido': True}, r)
    # tocar tu barco en el mapa: navegando abre su ficha; atracado, entras en la ciudad
    at = pg.evaluate("() => window.__demo.regionMap.shipAt")
    pg.mouse.click(at['x'], at['y']); pg.wait_for_timeout(400)
    check('tocar tu barco navegando en el mapa abre su ficha', pg.evaluate("() => window.__demo.ui.shipCard.isOpen"))
    pg.evaluate("() => window.__demo.ui.closeCard()")
    pg.evaluate("() => window.__demo.regionMap.close()")
    pg.evaluate(f"({DOCK})('tiro')"); pg.wait_for_timeout(300)
    pg.click('#minimap'); pg.wait_for_timeout(700)
    at = pg.evaluate("() => window.__demo.regionMap.shipAt")
    pg.mouse.click(at['x'], at['y']); pg.wait_for_timeout(400)
    r = pg.evaluate("() => ({ mapa: window.__demo.regionMap.isOpen, ciudad: window.__demo.cityWin.isOpen && window.__demo.cityWin.city.id })")
    check('tocar tu barco atracado en el mapa te lleva a esa ciudad', r == {'mapa': False, 'ciudad': 'tiro'}, r)
    # con el barco atracado, la etiqueta de la ciudad sigue abriendo su ficha (las etiquetas van primero)
    pg.evaluate("() => window.__demo.cityWin.close()")
    pg.click('#minimap'); pg.wait_for_timeout(700)
    lab = pg.evaluate("() => { const h = window.__demo.regionMap.hits.find(h => h.label && h.c.id === 'tiro'); return [(h.x0 + h.x1) / 2, (h.y0 + h.y1) / 2]; }")
    pg.mouse.click(*lab); pg.wait_for_timeout(400)
    r = pg.evaluate("() => ({ ficha: document.getElementById('cityCard').dataset.city, on: document.getElementById('cityCard').classList.contains('on'), mapa: window.__demo.regionMap.isOpen })")
    check('atracado, tocar la etiqueta de la ciudad abre su ficha (no entra en la ciudad)', r == {'ficha': 'tiro', 'on': True, 'mapa': True}, r)
    pg.evaluate("() => window.__demo.ui.closeCard()")
    # el préstamo se ve arriba del panel (cuánto, dónde y cuánto queda)
    r = pg.evaluate("""() => { const d = window.__demo, s = d.state, P = d.ui.profile;
      const sin = document.querySelector('#regionMap .profile .head').textContent.includes('Préstamo');
      s.takeLoan('pequeno', 'sidon'); P.t = 1; P.update(0);
      const head = document.querySelector('#regionMap .profile .head').textContent;
      s.loan.due = s.t - 1; P.t = 1; P.update(0);
      const late = !!document.querySelector('#regionMap .profile .head .loan.late');
      return { sin, debe: head.includes('Préstamo') && head.includes('−' + s.loan.owe) && head.includes('Sidón') && head.includes('quedan 1 h'), late }; }""")
    check('el préstamo se ve en el resumen del mapa: cuánto debes, dónde se devuelve, cuánto queda y si ha vencido', r == {'sin': False, 'debe': True, 'late': True}, r)
    check('sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()

    # en el mar, el nombre de la ciudad es solo un nombre: tocarlo no abre la ficha
    pg = open_page(b)
    pg.evaluate(f"""async () => {{ const d = window.__demo, sleep = {SLEEP}; const c = d.land.cities.find(c => c.id === 'sidon');
      d.ship.x = c.port[0] - 150; d.ship.y = c.port[1]; d.ship.v = 0; d.ship.sailUp = false; d.cam.z = 0.6; await sleep(3000); }}""")
    p = pg.evaluate("() => { const L = window.__demo.land.labelRects.find(r => r.c.id === 'sidon'); return L ? [(L.x0 + L.x1) / 2, (L.y0 + L.y1) / 2] : null; }")
    ok = bool(p)
    if p:
        pg.mouse.click(*p); pg.wait_for_timeout(300)
        ok = not pg.evaluate("() => document.getElementById('cityCard').classList.contains('on') || document.getElementById('cityWin').classList.contains('on')")
    check('en el mar, tocar el nombre de una ciudad no abre nada (es solo un nombre)', ok)
    # el panel de recursos sale con el aviso del puerto y se va al alejarse; tocarlo abre la ficha
    r = pg.evaluate(f"""async () => {{ const d = window.__demo, sleep = {SLEEP}; const c = d.land.cities.find(c => c.id === 'sarepta');
      const on = () => document.querySelector('#toast .res').classList.contains('on');
      d.ship.mode = 'sail'; d.ship.x = c.port[0] - 200; d.ship.y = c.port[1]; d.ship.v = 0; d.ship.sailUp = false; await sleep(600);
      const cerca = on(), aviso = document.querySelector('#toast b').textContent, ancla = !!document.querySelector('#toast b svg');
      document.querySelector('#toast .res').click(); await sleep(200);
      const ficha = document.getElementById('cityCard').dataset.city; d.ui.closeCard();
      d.ship.x = c.port[0] - 3000; await sleep(600); const lejos = on();
      return {{ cerca, aviso, ancla, ficha, lejos }}; }}""")
    check('cerca de Sarepta sale «Puerto de Sarepta» con el ancla y sus recursos debajo; tocarlos abre la ficha; al alejarse desaparecen',
          r == {'cerca': True, 'aviso': 'Puerto de Sarepta', 'ancla': True, 'ficha': 'sarepta', 'lejos': False}, r)
    # móvil con la cámara frontal a la izquierda (se simula un margen de seguridad de 40 px): el
    # mapa de la región se aparta de ese borde
    r = pg.evaluate("""() => { const p = document.getElementById('safeProbe'); p.style.paddingLeft = '40px'; p.style.paddingRight = '30px';
      const m = window.__demo.regionMap; m.open(); m.draw();
      const out = { izq: Math.round(m.left), der: Math.round(innerWidth - (m.left + m.mapW)) }; m.close(); p.style.paddingLeft = p.style.paddingRight = ''; return out; }""")
    check('con cámara frontal en un lado, el mapa de la región no se mete debajo', r['izq'] >= 52 and r['der'] >= 40, r)
    # ficha de la ciudad en dos columnas: mercancías (▲ Produce / ▼ Necesita) y la ciudad (tamaño,
    # influencia, edificios, almacén con su ventana)
    r = pg.evaluate(f"""async () => {{ const d = window.__demo, s = d.state, sleep = {SLEEP}, C = id => d.land.cities.find(c => c.id === id);
      s.money = 9000; s.influence.sidon = 34; s.buyWarehouse('sidon'); s.build(C('sidon'), 'bronce'); s.build(C('sidon'), 'bronce');
      Object.assign(s.warehouses.sidon, {{ bronce: 12, hierro: 4 }});
      const leer = () => {{ const k = document.getElementById('cityCard'), cols = k.querySelectorAll('.col'), t = k.querySelector('.t');
        const items = h => {{ const out = []; let e = k.querySelector('.h.' + h).nextElementSibling; while (e && e.classList.contains('it')) {{ out.push(e.dataset.good); e = e.nextElementSibling; }} return out; }};
        return {{ cols: cols.length, alef: !!t.querySelector('img.em'), nombre: t.textContent.trim(), produce: items('p'), necesita: items('n'),
                  ciudad: cols[1] ? cols[1].textContent.replace(/\\s+/g, ' ') : '', boton: !!k.querySelector('[data-act=almacen]') }}; }};
      d.ui.openCard(C('sidon')); await sleep(200); const sidon = leer();
      document.querySelector('#cityCard [data-act=almacen]').click(); document.querySelector('#cityCard [data-act=almacen]').dispatchEvent(new PointerEvent('pointerdown', {{ bubbles: true }})); await sleep(100);
      const pop = document.querySelector('#cityCard .whpop'), popTxt = pop.textContent.replace(/\\s+/g, ' '), popOn = pop.classList.contains('on');
      d.ui.closeCard(); d.ui.openCard(C('sarepta')); await sleep(200); const sarepta = leer(); d.ui.closeCard();
      return {{ sidon, popOn, popTxt, sarepta, prodS: C('sidon').produce, necS: C('sidon').needs }}; }}""")
    S = r['sidon']
    check('ficha: dos columnas, letra alef delante del nombre, «▲ Produce» y «▼ Necesita» con una mercancía por línea',
          S['cols'] == 2 and S['alef'] and S['nombre'] == 'Sidón' and S['produce'] == r['prodS'] and S['necesita'] == r['necS'], S)
    check('ficha: solo el tamaño (metrópolis, sin descripción), influencia y tus edificios',
          'Metrópolis' in S['ciudad'] and '34 · Conocido' in S['ciudad'] and 'Fundición de bronce ×2' in S['ciudad']
          and 'Metrópolis' in r['sarepta']['ciudad'] and 'depende' not in r['sarepta']['ciudad'] and 'rival' not in S['ciudad']
          and 'Ninguno' in r['sarepta']['ciudad'], [S['ciudad'], r['sarepta']['ciudad']])
    check('ficha: con almacén, «Ver almacén» abre una ventana con lo que hay dentro; sin almacén no hay botón',
          S['boton'] and r['popOn'] and 'Bronce12' in r['popTxt'].replace(' ', '') and 'Hierro4' in r['popTxt'].replace(' ', '') and not r['sarepta']['boton'], r['popTxt'])
    check('sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()

    # música: suena tras el primer toque, cambia de ambiente y se apaga en Ajustes (se recuerda)
    pg = open_page(b)
    r = pg.evaluate("() => ({ on: window.__demo.music.enabled, ctx: !!window.__demo.music.ctx })")
    check('música: encendida pero callada hasta el primer toque (el navegador no deja sonar antes)', r == {'on': True, 'ctx': False}, r)
    pg.evaluate(SEA)  # mar abierto, lejos de los puertos (allí los piratas huyen)
    pg.mouse.click(560, 230)  # un toque en el mar
    pg.wait_for_timeout(1500)
    r = pg.evaluate("() => { const m = window.__demo.music; return { state: m.ctx && m.ctx.state, played: m.played, mood: m.mood }; }")
    check('tras el primer toque suena: lira, aulós y pandero (ambiente «mar» navegando)', r['state'] == 'running' and r['played'] > 3 and r['mood'] == 'sea', r)
    pg.evaluate("() => { const d = window.__demo; d.pirates.add('lembos', d.ship.x + 300, d.ship.y, Math.PI); d.pirates.list[0].mode = 'chase'; }")
    pg.wait_for_timeout(5000)  # cambia al empezar el siguiente compás (~3,6 s en el mar)
    r = pg.evaluate("() => window.__demo.music.mood")
    check('con un pirata persiguiéndote suena la música de batalla', r == 'battle', r)
    r = pg.evaluate("""async () => { const d = window.__demo, fx = d.music.fx, sleep = ms => new Promise(r => setTimeout(r, ms));
      let c = fx.count; d.pirates.shots.push({ x0: d.ship.x, y0: d.ship.y, x1: d.ship.x + 200, y1: d.ship.y, t: 0, dur: 0.9, n: 6 }); await sleep(300);
      const flechas = fx.count - c; d.pirates.reset(); d.ship.sailUp = false; await sleep(1500);
      c = fx.count; d.ui.stroke(); await sleep(300); const palada = fx.count - c;
      return { flechas, palada }; }""")
    check('suenan las flechas al salir (silbido y, al llegar, el golpe en la madera) y cada palada (remos, tambor y «¡ho!»)',
          r['flechas'] >= 4 and r['palada'] >= 4, r)
    pg.evaluate("() => window.__demo.pirates.reset()")
    SOUND = "() => { const d = window.__demo, P = d.ui.profile; d.ui.openMap(); P.section = 'ajustes'; P.open = true; P.t = 1; P.update(0); document.querySelector('#regionMap .profile [data-act=sound]').click(); d.regionMap.close(); }"
    pg.evaluate(SOUND); pg.wait_for_timeout(300)
    r = pg.evaluate("""() => { const m = window.__demo.music;
      return { on: m.enabled, state: m.ctx.state, saved: localStorage.getItem('ships.musica') }; }""")
    check('el sonido se apaga en Ajustes (mapa de la región) y se recuerda', r == {'on': False, 'state': 'suspended', 'saved': '0'}, r)
    pg.reload(); pg.wait_for_function('() => window.__demo && window.__demo.ui', timeout=20000); pg.wait_for_timeout(500)
    pg.mouse.click(560, 230); pg.wait_for_timeout(300)
    r = pg.evaluate("() => ({ on: window.__demo.music.enabled, ctx: !!window.__demo.music.ctx })")
    check('al volver a abrir el juego sigue apagada', r == {'on': False, 'ctx': False}, r)
    pg.evaluate(SOUND); pg.wait_for_timeout(1200)
    r = pg.evaluate("() => { const m = window.__demo.music; return { on: m.enabled, state: m.ctx && m.ctx.state, played: m.played > 0 }; }")
    check('y al encenderlo otra vez en Ajustes vuelve a sonar', r == {'on': True, 'state': 'running', 'played': True}, r)
    pg.evaluate(f"({DOCK})('tiro')"); pg.wait_for_timeout(300)
    c0 = pg.evaluate('() => window.__demo.music.fx.count')
    pg.click('#enterCity'); pg.wait_for_timeout(5500)  # la música cambia al empezar el siguiente compás
    r = pg.evaluate("() => ({ mood: window.__demo.music.mood, sounds: window.__demo.music.fx.count })")
    check('en la ciudad suena su música (el mercado) y su bullicio (pregones, monedas, cacharros…)', r['mood'] == 'city' and r['sounds'] > c0 + 5, r)
    pg.click('#cityWin [data-tab=bajos]'); pg.wait_for_timeout(5000)
    r = pg.evaluate("() => window.__demo.music.playing")
    check('en los Bajos fondos, la música de la taberna', r['mood'] == 'tavern' and r['name'], r)
    pg.click('#cityWin [data-act=rumor]'); pg.wait_for_timeout(200)
    r = pg.evaluate("() => { const v = window.__demo.music.voice, s = window.__demo.state; return { said: (v.spoken.at(-1) || {}).text || '', rumor: s.heardRumor && s.heardRumor.text }; }")
    check('el viejo de la taberna te cuenta el rumor en voz alta', bool(r['rumor']) and r['rumor'] in r['said'] and 'patrón' in r['said'], r)
    pg.click('#cityWin [data-tab=tripulacion]'); pg.wait_for_timeout(150)
    pg.click('#cityWin [data-act=sailor][data-i="1"]'); pg.wait_for_timeout(200)
    r = pg.evaluate("""() => { const d = window.__demo, v = d.music.voice, s = d.state;
      return { said: v.spoken.at(-1), quote: s.talk(1).quote, name: s.sailors[1].name }; }""")
    check('al tocar un marinero, dice su frase con su voz', r['said'] and r['said']['who'] == r['name'] and r['said']['text'] == r['quote'].replace('«', '').replace('»', '').strip(), r)
    check('sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()

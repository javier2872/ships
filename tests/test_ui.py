"""Interfaz en 5 tamaños de pantalla: botones, etiqueta del puerto al atracar, mapa de la región
(título, leyenda, ciudades), fichas de ciudad."""
from helpers import check, open_page, SLEEP, VIEWS


def test_ui(b):
    print('\n[interfaz] botones, ficha de ciudad y mapa de la región en varios tamaños')
    for W, H, tag in VIEWS:
        pg = open_page(b, W, H)
        r = pg.evaluate("""() => { const R = id => document.getElementById(id).getBoundingClientRect();
          const hit = (p, q) => p.left < q.right && q.left < p.right && p.top < q.bottom && q.top < p.bottom;
          return { btnsVela: hit(R('btns'), R('sail')), btnsMini: hit(R('btns'), R('minimap')), go: !!document.querySelector('.go') }; }""")
        check(f'[{tag}] los botones de la derecha no pisan la vela ni el minimapa', not r['btnsVela'] and not r['btnsMini'], r)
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
            for (const id of ['compass', 'minimap', 'btns', 'sail', 'dock', 'toast']) if (hit(r, R(id))) mal.push(c.id + ': pisa #' + id);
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
          const m = window.__demo.regionMap, T = m.titleRect, G = m.legend;
          const pisa = (h, r) => h.x0 < r.x1 && r.x0 < h.x1 && h.y0 < r.y1 && r.y0 < h.y1;
          return { n: L.length, ov, fuera: L.filter(h => h.x0 < 0 || h.y0 < 4 || h.y1 > innerHeight || pisa(h, T)
                     || pisa(h, { x0: G.x, y0: G.y, x1: G.x + G.w, y1: G.y + G.h })).map(h => h.c.id),
                   pos: L.map(h => ({ id: h.c.id, x: (h.x0 + h.x1) / 2, y: (h.y0 + h.y1) / 2 })) }; }""")
        check(f'[{tag}] las 6 ciudades aparecen en el mapa sin pisarse, sin salirse y sin tapar el título ni la leyenda', L['n'] == 6 and not L['ov'] and not L['fuera'], L)
        G = pg.evaluate("""() => { const m = window.__demo.regionMap, G = m.legend, T = m.titleRect, x = document.querySelector('#regionMap .close').getBoundingClientRect();
          return { titulo: T.x0 >= m.ox && T.y0 >= m.oy && T.x1 <= m.ox + m.mapW && T.y1 <= m.oy + m.mapH && T.y0 >= 4 && m.oy <= 12,
                   leyenda: G.x >= m.ox + m.mapW && G.x + G.w <= innerWidth && G.y >= 0 && G.y + G.h <= innerHeight,
                   aspa: x.left >= G.x && x.right <= G.x + G.w && x.bottom <= G.y + G.headH + 4,
                   mercancias: G.goods.filter(g => g[0] === 'g').length, flechas: G.arrows.map(a => a[1]).join('/'),
                   tapaPunto: m.hits.filter(h => h.label).flatMap(h => m.hits.filter(d => !d.label && d.c !== h.c)
                     .filter(d => { const x = (d.x0 + d.x1) / 2, y = (d.y0 + d.y1) / 2; return x > h.x0 && x < h.x1 && y > h.y0 && y < h.y1; })
                     .map(d => h.c.id + '>' + d.c.id)),
                   llena: { mapaIzq: Math.round(m.ox - 12 - m.insets.left), mapaDer: Math.round(G.x - 12 - (m.ox + m.mapW)), mapaAbajo: Math.round(innerHeight - 26 - (m.oy + m.mapH)),
                            leyendaAlto: Math.round(innerHeight - 16 - G.h) },
                   anchoMapa: m.mapW / innerWidth, anchoLeyenda: G.w / innerWidth }; }""")
        check(f'[{tag}] el mapa empieza arriba del todo (sin margen para la barra del móvil), el título va dentro del mapa y la leyenda, con las 15 mercancías, '
              f'al lado sin pisar el mapa', G['titulo'] and G['leyenda'] and G['aspa'] and G['mercancias'] == 15
              and G['flechas'] == 'Produce/Necesita', G)
        check(f'[{tag}] ninguna etiqueta tapa el punto de otra ciudad', not G['tapaPunto'], G['tapaPunto'])
        check(f'[{tag}] el mapa ocupa al menos el 70 % del ancho y la leyenda como mucho el 30 %',
              G['anchoMapa'] >= 0.70 and G['anchoLeyenda'] <= 0.30, [round(G['anchoMapa'], 3), round(G['anchoLeyenda'], 3)])
        check(f'[{tag}] el mapa llena el espacio que deja la leyenda y la leyenda ocupa todo el alto',
              all(abs(v) <= 2 for v in G['llena'].values()), G['llena'])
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
    # el panel de recursos sale con el aviso del puerto y se va al alejarse; tocarlo abre la ficha
    r = pg.evaluate(f"""async () => {{ const d = window.__demo, sleep = {SLEEP}; const c = d.land.cities.find(c => c.id === 'sarepta');
      const on = () => document.querySelector('#toast .res').classList.contains('on');
      d.ship.mode = 'sail'; d.ship.x = c.port[0] - 200; d.ship.y = c.port[1]; d.ship.v = 0; d.ship.sailUp = false; await sleep(600);
      const cerca = on(), aviso = document.querySelector('#toast b').textContent;
      document.querySelector('#toast .res').click(); await sleep(200);
      const ficha = document.getElementById('cityCard').dataset.city; d.ui.closeCard();
      d.ship.x = c.port[0] - 3000; await sleep(600); const lejos = on();
      return {{ cerca, aviso, ficha, lejos }}; }}""")
    check('cerca de Sarepta sale «⚓ Puerto de Sarepta» con sus recursos debajo; tocarlos abre la ficha; al alejarse desaparecen',
          r == {'cerca': True, 'aviso': '⚓ Puerto de Sarepta', 'ficha': 'sarepta', 'lejos': False}, r)
    # móvil con la cámara frontal a la izquierda (se simula un margen de seguridad de 40 px): el
    # mapa de la región se aparta de ese borde
    r = pg.evaluate("""() => { const p = document.getElementById('safeProbe'); p.style.paddingLeft = '40px'; p.style.paddingRight = '30px';
      const m = window.__demo.regionMap; m.open(); m.draw(); const G = m.legend;
      const out = { mapa: Math.round(m.ox), leyenda: Math.round(innerWidth - (G.x + G.w)) }; m.close(); p.style.paddingLeft = p.style.paddingRight = ''; return out; }""")
    check('con cámara frontal en un lado, el mapa de la región no se mete debajo', r['mapa'] >= 52 and r['leyenda'] >= 40, r)
    check('sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()

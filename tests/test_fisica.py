"""Física del barco: viento a favor / de través / en contra, vela arriada, remos, sin timón,
abrigo de la costa y colisión con tierra."""
from helpers import check, open_page, FIX_WIND, SLEEP


def test_fisica(b):
    print('\n[física] viento, velocidad, vela arriada, remos y costa')
    pg = open_page(b)
    # mar abierto, lejos de la costa (sin abrigo)
    r = pg.evaluate(f"""async () => {{ const d = window.__demo, sleep = {SLEEP}, fix = {FIX_WIND}, out = {{}};
      const keep = h => setInterval(() => {{ d.ship.idle = 0; d.ship.desired = h; }}, 100);
      for (const [k, rel] of [['favor', 0], ['traves', Math.PI / 2], ['contra', Math.PI]]) {{
        d.ship.x = 2200; d.ship.y = 6500; d.ship.v = d.ship.constructor.BASE; d.ship.h = 0; d.ship.sailUp = true; d.ship.mode = 'sail';
        fix(rel, 1); const iv = keep(0);
        await sleep(400); const v1 = d.ship.v; await sleep(11000); clearInterval(iv);
        out[k] = {{ v1, v: d.ship.v, factor: d.ship.factor }};
      }}
      return out; }}""")
    B = pg.evaluate('() => window.__demo.ship.constructor.BASE')   # 55 × 1,6 (BALANCE.SEA_K)
    check('viento máximo a favor: ×2 (≈2 × BASE)', 1.82 * B < r['favor']['v'] <= 2.02 * B, r['favor'])
    check('aceleración gradual (no salta de golpe)', r['favor']['v1'] < 1.13 * B, r['favor']['v1'])
    check('viento de través: ×1 (≈55 u/s)', 50 / 55 * B < r['traves']['v'] < 60 / 55 * B, r['traves'])
    check('viento máximo en contra mar adentro: se para', r['contra']['v'] < 3, r['contra'])
    # vela arriada
    r = pg.evaluate(f"""async () => {{ const d = window.__demo, sleep = {SLEEP}, fix = {FIX_WIND}, out = {{}};
      for (const s of [0.5, 1.0]) {{
        d.ship.x = 2200; d.ship.y = 6500; d.ship.sailUp = false; d.ship.mode = 'sail'; d.ship.v = 0; fix(1, s);
        await sleep(14000); const x0 = d.ship.x, y0 = d.ship.y; await sleep(2000);
        out['f' + Math.round(s * 10)] = {{ brujula: d.ship.groundSpeed / d.ship.constructor.KNOT, medido: Math.hypot(d.ship.x - x0, d.ship.y - y0) / 2 / d.ship.constructor.KNOT }};
      }}
      return out; }}""")
    check('vela arriada con brisa: quieto (0 nudos)', r['f5']['medido'] < 0.02 and r['f5']['brujula'] < 0.02, r['f5'])
    check('vela arriada con temporal: deriva ≤ 0,1 nudos', r['f10']['medido'] <= 0.11, r['f10'])
    check('la brújula marca la velocidad real', abs(r['f10']['brujula'] - r['f10']['medido']) < 0.03, r['f10'])
    # remos: con la vela arriada no gira solo y vira a remo sin avanzar
    r = pg.evaluate(f"""async () => {{ const d = window.__demo, sleep = {SLEEP}, fix = {FIX_WIND};
      fix(1, 0.4); d.ship.x = 2200; d.ship.y = 6500; d.ship.sailUp = false; d.ship.v = 0; await sleep(6000);
      const h0 = d.ship.h; d.ship.idle = 10; await sleep(3000); const solo = Math.abs(d.ship.h - h0) * 57.3;
      const x0 = d.ship.x, y0 = d.ship.y; d.ship.steer(d.ship.h + Math.PI / 2); await sleep(1800);
      return {{ solo, rowK: d.ship.rowK, giro: Math.abs(d.ship.h - h0) * 57.3, mov: Math.hypot(d.ship.x - x0, d.ship.y - y0) }}; }}""")
    check('vela arriada y sin timón: no gira solo', r['solo'] < 0.5, r)
    check('vela arriada: vira a remo (remos animados)', r['rowK'] > 0.9 and r['giro'] > 15, r)
    check('vela arriada: vira sin avanzar', r['mov'] < 3, r)
    # sin timón con la vela izada: se deja llevar por el viento
    r = pg.evaluate(f"""async () => {{ const d = window.__demo, sleep = {SLEEP}, fix = {FIX_WIND};
      fix(0, 0.6); d.ship.x = 2200; d.ship.y = 6500; d.ship.sailUp = true; d.ship.h = 2.2; d.ship.steer(2.2); await sleep(15000);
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
    # remar: una palada por toque, solo con la vela arriada; velocidad según los remos (marineros
    # redondeados a par), el ritmo de los toques y el viento
    # rested=True: los remeros no se cansan (para medir solo la velocidad según los remos y el ritmo)
    row = lambda crew, wdir, ws, taps=10, gap=1230, rested=True: pg.evaluate(f"""async () => {{ const d = window.__demo, sleep = {SLEEP}, fix = {FIX_WIND}, s = d.ship;
      fix({wdir}, {ws}); d.state.crew = {crew}; d.state.hull = 100; // casco entero: desde el 2026-12-26 cualquier daño frena
      Object.assign(s, {{ mode: 'sail', berth: null, x: 2200, y: 6500, h: Math.PI / 2, desired: Math.PI / 2, v: 0, sailUp: false, reef: 0.12, strokeT: Infinity }});
      await sleep(400);
      const btn = document.getElementById('row'), tap = () => btn.dispatchEvent(new PointerEvent('pointerdown', {{ bubbles: true }}));
      for (let i = 0; i < {taps}; i++) {{ if ({'true' if rested else 'false'}) s.energy = 1; tap(); await sleep({gap}); }}
      const kn = s.v / d.ship.constructor.KNOT, energy = s.energy, color = getComputedStyle(btn).getPropertyValue('--e').trim(); await sleep(4500);
      return {{ remos: s.oars, dibujados: d.ShipModel.oarCount(s.oars), kn, glide: s.v / d.ship.constructor.KNOT, energy, color, rested: s.energy }}; }}""")
    r8, r9, r12, r20 = row(8, 0, 0), row(9, 0, 0), row(12, 0, 0), row(20, 0, 0)
    check('remos = marineros redondeado a par: 8→8, 9→8, 12→12, 20→20 (y se dibujan todos)',
          [x['remos'] for x in (r8, r9, r12, r20)] == [8, 8, 12, 20] and all(x['dibujados'] == x['remos'] for x in (r8, r9, r12, r20)), (r8, r9, r12, r20))
    # (en GitHub el navegador va más lento y los toques salen algo más espaciados: se comprueban
    # sobre todo las proporciones; los números exactos, en las pruebas unitarias)
    check('remando a ritmo normal, sin viento: ~2,2 nudos con 8 remos, ~2,7 con 12 y ~3,5 con 20 (8 y 12 = 63 % y 77 % de 20)',
          2.9 < r20['kn'] < 3.6 and abs(r8['kn'] / r20['kn'] - 0.632) < 0.05 and abs(r12['kn'] / r20['kn'] - 0.775) < 0.05,
          (r8['kn'], r12['kn'], r20['kn']))
    f8 = row(8, 0, 0, taps=24, gap=450)
    check('8 marineros remando rápido no llegan a la velocidad de 20 remando a ritmo normal', f8['kn'] < r20['kn'], (f8['kn'], r20['kn']))
    tired = pg.evaluate(f"""async () => {{ const d = window.__demo, sleep = {SLEEP}, fix = {FIX_WIND}, s = d.ship;
      fix(0, 0); d.state.crew = 12;
      Object.assign(s, {{ mode: 'sail', berth: null, x: 2200, y: 6500, h: Math.PI / 2, desired: Math.PI / 2, v: 0, sailUp: false, reef: 0.12, strokeT: Infinity, energy: 1, exhausted: false }});
      await sleep(300);
      const btn = document.getElementById('row'), tap = () => btn.dispatchEvent(new PointerEvent('pointerdown', {{ bubbles: true }}));
      for (let i = 0; i < 10; i++) {{ tap(); await sleep(450); }}
      const tras10 = s.energy; s.energy = 0.06;
      for (let i = 0; i < 6; i++) {{ tap(); await sleep(450); }}
      const agotados = s.exhausted, apagado = btn.classList.contains('tired'), color = parseFloat(getComputedStyle(btn).getPropertyValue('--e'));
      const st0 = s.strokeT; tap(); await sleep(50); const noRema = s.strokeT > st0;
      await sleep(4500); const vuelven = !s.exhausted && !btn.classList.contains('tired');
      return {{ tras10, agotados, apagado, color, noRema, vuelven, energy: s.energy }}; }}""")
    check('remando rápido la barra baja poco a poco (10 paladas ≈ −10-30 %) y pasa a óxido', 0.7 < tired['tras10'] < 0.92 and tired['color'] < 0.3, tired)
    check('agotados dejan de remar (el botón se apaga y los toques no cuentan) y a los ~4 s vuelven a remar',
          tired['agotados'] and tired['apagado'] and tired['noRema'] and tired['vuelven'] and tired['energy'] >= 0.3, tired)
    check('sin remar, el barco se va frenando (inercia)', r12['glide'] < r12['kn'] * 0.4, r12)
    rp, rc = row(12, -3.1416 / 2, 1), row(12, 3.1416 / 2, 1)   # el barco va al norte: viento hacia el sur = de proa
    check('con viento de proa se rema más despacio y con viento de popa algo más deprisa', rp['kn'] < r12['kn'] < rc['kn'], (rp['kn'], r12['kn'], rc['kn']))
    fast, slow = row(12, 0, 0, taps=24, gap=450), row(12, 0, 0, taps=7, gap=2100)
    check('cuanto más deprisa se toca Remar, más rápido: ~×1,4 tocando cada 0,45 s y más lento tocando cada 2 s',
          fast['kn'] > r12['kn'] * 1.3 and slow['kn'] < r12['kn'] * 0.8, (fast['kn'], r12['kn'], slow['kn']))
    turn = lambda tapping: pg.evaluate(f"""async () => {{ const d = window.__demo, sleep = {SLEEP}, fix = {FIX_WIND}, s = d.ship;
      fix(0, 0);
      Object.assign(s, {{ mode: 'sail', berth: null, x: 2200, y: 6500, h: 0, desired: 0, v: 0, sailUp: false, reef: 0.12, strokeT: Infinity }});
      await sleep(300); const h0 = s.h; s.desired = 3;
      const btn = document.getElementById('row'), tap = () => btn.dispatchEvent(new PointerEvent('pointerdown', {{ bubbles: true }}));
      for (let i = 0; i < 4; i++) {{ if ({'true' if tapping else 'false'}) tap(); s.desired = 3; await sleep(500); }}
      return Math.abs(s.h - h0) * 180 / Math.PI; }}""")
    giroRemando, giroSin = turn(True), turn(False)
    check('remando el barco gira más rápido (~32°/s) que virando a remo sin remar', giroRemando > 50 and giroRemando > giroSin * 1.4, (giroRemando, giroSin))
    vela = pg.evaluate(f"""async () => {{ const d = window.__demo, sleep = {SLEEP}, fix = {FIX_WIND}, s = d.ship;
      fix(Math.PI / 2, 0.8);
      Object.assign(s, {{ mode: 'sail', berth: null, x: 2200, y: 6500, h: Math.PI / 2, desired: Math.PI / 2, v: 110, sailUp: true, reef: 1, strokeT: Infinity }});
      await sleep(300); const h0 = s.h; for (let i = 0; i < 4; i++) {{ s.desired = s.h + 2; s.idle = 0; await sleep(500); }}
      return Math.abs(s.h - h0) * 180 / Math.PI; }}""")
    check('con la vela izada gira peor que remando (máx. ~23°/s)', 25 < vela < 50 and vela < giroRemando, (vela, giroRemando))
    r = pg.evaluate(f"""async () => {{ const d = window.__demo, sleep = {SLEEP}, s = d.ship, btn = document.getElementById('row');
      Object.assign(s, {{ mode: 'sail', v: 0, sailUp: true, reef: 1, strokeT: Infinity }}); await sleep(300);
      const off = btn.classList.contains('off'), conVela = s.stroke();
      s.sailUp = false; await sleep(300); const ok = s.stroke(), doble = s.stroke(); await sleep(500); const enMitad = s.stroke(); await sleep(150);
      const ilumina = btn.classList.contains('stroke');
      s.sailUp = true; await sleep(200); const paraAlIzar = !s.stroking;
      const c = d.land.cities.find(c => c.id === 'tiro'), B = c.berths[0];
      Object.assign(s, {{ mode: 'docked', port: c, berth: B, x: B.x, y: B.y, h: B.h }}); await sleep(300); const oculto = btn.classList.contains('hide');
      Object.assign(s, {{ mode: 'sail', berth: null, x: 2200, y: 6500 }});
      return {{ off, conVela, ok, doble, enMitad, ilumina, paraAlIzar, oculto }}; }}""")
    check('con la vela izada el botón Remar está apagado y no rema; al arriarla sí; un toque en mitad de la palada cuenta, un doble toque no',
          r['off'] and not r['conVela'] and r['ok'] and not r['doble'] and r['enMitad'] and r['ilumina'], r)
    check('al izar la vela se deja de remar; atracado, el botón Remar no se ve', r['paraAlIzar'] and r['oculto'], r)
    check('sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()

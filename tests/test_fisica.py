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

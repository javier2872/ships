// Pruebas unitarias de la tripulación, el capitán y los viajes con el capitán, con los números
// exactos de balance.js (para que las pruebas de mutación detecten cualquier cambio de cálculo).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BALANCE as B } from '../../src/game/balance.js';
import { Crew } from '../../src/game/crew.js';
import { SAYINGS } from '../../src/game/sayings.js';
import { Missions } from '../../src/game/missions.js';
import { city, fresh, withRand } from './helpers.mjs';

const M = B.MORALE;
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg || ''} ${a} ≠ ${b}`);
const sailor = (morale, sens = {}) => ({ name: 'X', look: 1, morale, sens: { cap: 1, sea: 1, pay: 1, ...sens } });
const captain = level => ({ name: 'Mattan', level, years: 10, look: 1 });

test('ánimo: los umbrales exactos de MORALE.MOODS', () => {
  const cases = [
    [100, 'contento'],
    [70, 'contento'],
    [69.9, 'tranquilo'],
    [45, 'tranquilo'],
    [44.9, 'triste'],
    [25, 'triste'],
    [24.9, 'furioso'],
    [0, 'furioso'],
  ];
  for (const [m, mood] of cases) assert.equal(Crew.mood(m), mood, String(m));
});

test('calma del capitán: nivel × sensibilidad, como mucho MAX_CALM', () => {
  assert.equal(Crew.calm(sailor(50), 0), 0);
  near(Crew.calm(sailor(50), 2), B.CAPTAINS[2].calm);
  near(Crew.calm(sailor(50, { cap: 0.5 }), 1), B.CAPTAINS[1].calm * 0.5);
  assert.equal(Crew.calm(sailor(50, { cap: 2 }), 3), M.MAX_CALM); // 0,6 × 2 = 1,2 → 0,9
});

test('moral en el mar: nada los primeros minutos; después SEA_DROP_PER_MIN por minuto', () => {
  const free = M.SEA_FREE_MIN * 60;
  const step = (seaS, d, s = sailor(50), lvl = 0, pay = 'normal') => {
    Crew.step(s, d, { atSea: true, seaS, pay, lvl });
    return s.morale;
  };
  assert.equal(step(free, 60), 50); // justo al acabar los minutos libres
  near(step(free + 60, 60), 50 - M.SEA_DROP_PER_MIN);
  near(step(free + 30, 60), 50 - M.SEA_DROP_PER_MIN / 2); // solo cuenta la parte del paso tras los libres
  near(step(free + 60, 60, sailor(50, { sea: 2 })), 50 - 2 * M.SEA_DROP_PER_MIN);
  near(step(free + 60, 60, sailor(50), 2), 50 - M.SEA_DROP_PER_MIN * (1 - B.CAPTAINS[2].calm));
  assert.equal(step(free + 600, 60, sailor(0.1)), 0); // nunca por debajo de 0
});

test('moral en puerto: sube PORT_RECOVER_PER_MIN por minuto hasta el tope del capitán', () => {
  const s = sailor(50);
  Crew.step(s, 60, { atSea: false, seaS: 0, pay: 'normal', lvl: 0 });
  near(s.morale, 50 + M.PORT_RECOVER_PER_MIN);
  const t = sailor(79);
  Crew.step(t, 3600, { atSea: false, seaS: 0, pay: 'normal', lvl: 0 });
  assert.equal(t.morale, B.CAPTAINS[0].max);
  for (const lvl of [1, 2, 3]) {
    const u = sailor(0);
    Crew.step(u, 3600, { atSea: false, seaS: 0, pay: 'normal', lvl });
    assert.equal(u.morale, B.CAPTAINS[lvl].max, `nivel ${lvl}`);
  }
});

test('paga: moralePerHour × sensibilidad (las bajadas con la rebaja del capitán)', () => {
  const at = (pay, lvl = 0, sens = {}) => {
    const s = sailor(50, sens);
    Crew.step(s, 3600, { atSea: true, seaS: 0, pay, lvl }); // una hora sin pasar de los minutos libres
    return s.morale;
  };
  near(at('baja'), 50 + B.PAY_LEVELS.baja.moralePerHour);
  near(at('normal'), 50);
  near(at('generosa'), 50 + B.PAY_LEVELS.generosa.moralePerHour);
  near(at('baja', 0, { pay: 2 }), 50 + 2 * B.PAY_LEVELS.baja.moralePerHour);
  near(at('baja', 2), 50 + B.PAY_LEVELS.baja.moralePerHour * (1 - B.CAPTAINS[2].calm));
  near(at('generosa', 2), 50 + B.PAY_LEVELS.generosa.moralePerHour); // la subida no la toca el capitán
});

test('paga sin cobrar: UNPAID × sensibilidad × (1 − calma)', () => {
  const s = sailor(50, { pay: 1.5 });
  Crew.unpaid(s, 1);
  near(s.morale, 50 - M.UNPAID * 1.5 * (1 - B.CAPTAINS[1].calm));
  const t = sailor(3);
  Crew.unpaid(t, 0);
  assert.equal(t.morale, 0);
});

test('marinero nuevo: siempre el mismo con la misma semilla, sin repetir nombre y con sensibilidades en rango', () => {
  assert.deepEqual(Crew.sailor(7), Crew.sailor(7));
  const a = Crew.sailor(7);
  assert.equal(a.morale, M.START);
  for (const k of ['cap', 'sea', 'pay']) assert.ok(a.sens[k] >= M.SENS[0] && a.sens[k] <= M.SENS[1], k);
  assert.notEqual(Crew.sailor(7, [a.name]).name, a.name);
  assert.ok(Crew.NAMES.includes(Crew.sailor(7, Crew.NAMES).name)); // todos usados: repite uno
});

test('capitanes de una ciudad: uno de cada nivel, años en su rango, nombres distintos y fijos por turno', () => {
  const offers = Crew.captains('sidon', 12);
  assert.deepEqual(offers, Crew.captains('sidon', 12));
  assert.deepEqual(
    offers.map(c => c.level),
    [1, 2, 3],
  );
  for (const c of offers) {
    const [a, b] = B.CAPTAINS[c.level].years;
    assert.ok(c.years >= a && c.years <= b, `${c.level}: ${c.years}`);
  }
  assert.equal(new Set(offers.map(c => c.name)).size, 3);
  assert.notDeepEqual(Crew.captains('sidon', 12), Crew.captains('tiro', 12));
});

test('lo que dice el marinero: frase según lo que más le pesa y su ánimo, datos en corto y aviso', () => {
  const s = fresh();
  const m = s.sailors[0];
  const says = (cause, mood) => SAYINGS[cause][mood].map(q => q.replaceAll('{cap}', s.captain ? s.captain.name : 'el capitán'));
  Object.assign(m, { morale: 10, look: 4, sens: { cap: 1, sea: 1, pay: 1, row: 1 } });
  s.atSea = true;
  s.seaS = 38 * 60;
  s.payLevel = 'baja';
  let t = s.talk(0);
  assert.ok(says('leave', 'furioso').includes(t.quote), t.quote); // moral < 25: se quiere ir
  assert.equal(t.facts, '38 min en el mar · paga baja · sin capitán');
  assert.equal(t.warning, 'Puede desertar en el próximo puerto.');
  m.morale = 30; // triste
  s.rowS = M.ROW_FREE_S + 1;
  t = s.talk(0);
  assert.ok(says('row', 'triste').includes(t.quote), t.quote);
  assert.equal(t.facts, '38 min en el mar · remando sin parar · paga baja · sin capitán');
  s.rowS = 0;
  assert.ok(says('sea', 'triste').includes(s.talk(0).quote));
  s.unpaidCount = 2;
  assert.ok(says('unpaid', 'triste').includes(s.talk(0).quote));
  s.unpaidCount = 0;
  s.atSea = false;
  s.captain = captain(1);
  assert.ok(says('payLow', 'triste').includes(s.talk(0).quote));
  s.payLevel = 'normal';
  assert.ok(says('rookie', 'triste').includes(s.talk(0).quote)); // con {cap} cambiado por su nombre
  m.morale = 95; // contento
  s.captain = captain(3);
  t = s.talk(0);
  assert.ok(says('goodCaptain', 'contento').includes(t.quote), t.quote);
  assert.equal(t.warning, '');
  s.captain = captain(1);
  assert.equal(s.talk(0).warning, `Con este capitán su moral irá bajando hasta ${B.CAPTAINS[1].max}.`);
  m.sens.pay = 2;
  assert.match(s.talk(0).facts, /lo que más le pesa: la paga$/);
  assert.equal(s.talk(0).quote, s.talk(0).quote); // siempre la misma para el mismo marinero
});

test('remar: los primeros ROW_FREE_S segundos seguidos no cuentan; después ROW_DROP_PER_MIN × ritmo²', () => {
  const step = (rowS, pace, d = 60, sens = 1, lvl = 0) => {
    const s = sailor(50, { row: sens });
    Crew.step(s, d, { atSea: true, seaS: 0, pay: 'normal', lvl, rowing: true, rowS, pace });
    return s.morale;
  };
  assert.equal(step(M.ROW_FREE_S, 1), 50);
  near(step(M.ROW_FREE_S + 60, 1), 50 - M.ROW_DROP_PER_MIN);
  near(step(M.ROW_FREE_S + 60, 1.4), 50 - M.ROW_DROP_PER_MIN * 1.96);
  near(step(M.ROW_FREE_S + 30, 1), 50 - M.ROW_DROP_PER_MIN / 2);
  near(step(M.ROW_FREE_S + 60, 1, 60, 2), 50 - 2 * M.ROW_DROP_PER_MIN);
  near(step(M.ROW_FREE_S + 60, 1, 60, 1, 2), 50 - M.ROW_DROP_PER_MIN * (1 - B.CAPTAINS[2].calm));
  const a = sailor(50, { row: 1.5 });
  Crew.exhausted(a, 0);
  near(a.morale, 50 - M.EXHAUSTED_DROP * 1.5);
  // en la partida: el contador sube remando y baja descansando
  const g = fresh();
  g.setRowing(true, 1);
  g.crewStep(90);
  assert.equal(g.rowS, 90);
  g.setRowing(false);
  g.crewStep(30);
  assert.equal(g.rowS, 60);
  g.crewStep(600);
  assert.equal(g.rowS, 0);
});

test('sueldos: marineros × WAGE × paga + capitán; por hora redondeado', () => {
  const s = fresh();
  near(s.wagePerPeriod, B.CREW_START * B.WAGE);
  s.setPay('baja');
  near(s.wagePerPeriod, B.CREW_START * B.WAGE * B.PAY_LEVELS.baja.k);
  s.setPay('generosa');
  s.captain = captain(3);
  near(s.wagePerPeriod, B.CREW_START * B.WAGE * B.PAY_LEVELS.generosa.k + B.CAPTAINS[3].wage);
  assert.equal(s.wagePerHour, Math.round((s.wagePerPeriod * 3600) / B.WAGE_S));
  assert.equal(s.setPay('generosa'), false); // ya es esa
  assert.equal(s.setPay('toString'), false);
});

test('moral media y remo: por debajo de SLOW_BELOW se rema a ROW_SLOW', () => {
  const s = fresh();
  for (const m of s.sailors) m.morale = M.SLOW_BELOW;
  assert.equal(s.rowMorale, 1);
  s.sailors[0].morale = M.SLOW_BELOW - 1;
  assert.equal(s.rowMorale, M.ROW_SLOW);
  assert.deepEqual(s.moods(), { contento: 0, tranquilo: B.CREW_START, triste: 0, furioso: 0 }); // 49 y 50: tranquilos
});

test('contratar y despedir: cuesta HIRE_COST; despedir revende sus armas a la mitad', () => {
  const s = fresh();
  s.shipLevel = 2; // gaulo: hasta 12 marineros
  const m0 = s.money;
  assert.ok(s.hire());
  assert.equal(s.money, m0 - B.HIRE_COST);
  s.weapons.lanzas = s.crew;
  const m1 = s.money;
  assert.ok(s.fire());
  assert.equal(s.weapons.lanzas, s.crew);
  assert.equal(s.money, m1 + Math.floor(B.WEAPONS.lanzas.price / 2));
  s.money = B.HIRE_COST - 1;
  assert.equal(s.hire(), false);
  s.money = 0;
  assert.equal(s.hireCaptain('tiro', 1), false); // sin monedas
});

test('deserción: con azar ≥ DESERT_CHANCE nadie se va; con moral ≥ DESERT_BELOW tampoco', () => {
  const s = fresh();
  for (const m of s.sailors) m.morale = M.DESERT_BELOW - 1;
  assert.equal(withRand(M.DESERT_CHANCE, () => s.arrive()).length, 0);
  for (const m of s.sailors) m.morale = M.DESERT_BELOW;
  assert.equal(withRand(0, () => s.arrive()).length, 0);
});

test('viaje: minutos exactos por nivel, probabilidad y daño al salir bien', () => {
  const s = fresh();
  const km = Missions.km(city('tiro'), city('sidon'));
  for (const lvl of [1, 2, 3]) {
    s.captain = captain(lvl);
    assert.equal(s.voyageMinutes('tiro', 'sidon'), Math.ceil((B.VOYAGE.BASE_MIN + km / B.VOYAGE.KM_PER_MIN) * B.VOYAGE.SPEED[lvl]));
  }
  s.captain = captain(2);
  s.active.push({
    id: 900,
    type: 'transport',
    from: 'tiro',
    to: 'sidon',
    good: 'purpura',
    qty: 5,
    reward: 100,
    infl: 6,
    mins: 40,
    offered: s.t,
    due: s.t + 40 * 60000,
  });
  s.addCargo('purpura', 5);
  const p = s.voyagePlan(900, 'tiro');
  assert.equal(p.chance, B.VOYAGE.CHANCE[2]);
  assert.equal(p.load, 0);
  withRand(0.5, () => assert.ok(s.startVoyage(900, 'tiro')));
  assert.equal(s.voyage.ok, true);
  assert.equal(s.voyage.dmg, Math.round(B.VOYAGE.OK_DAMAGE[0] + 0.5 * (B.VOYAGE.OK_DAMAGE[1] - B.VOYAGE.OK_DAMAGE[0])));
  assert.equal(s.voyage.end - s.voyage.start, p.mins * 60000);
  assert.equal(s.seaS, 0);
});

test('viaje: con el azar justo en la probabilidad, falla con FAIL_DAMAGE', () => {
  const s = fresh();
  s.captain = captain(1);
  s.active.push({
    id: 900,
    type: 'transport',
    from: 'tiro',
    to: 'sidon',
    good: 'purpura',
    qty: 5,
    reward: 100,
    infl: 6,
    mins: 40,
    offered: s.t,
    due: s.t + 40 * 60000,
  });
  s.addCargo('purpura', 5);
  withRand(B.VOYAGE.CHANCE[1], () => s.startVoyage(900, 'tiro'));
  assert.equal(s.voyage.ok, false);
  assert.equal(s.voyage.dmg, B.VOYAGE.FAIL_DAMAGE);
});

test('viaje: sin toda la carga en el barco o el almacén, el capitán no acepta', () => {
  const s = fresh();
  s.captain = captain(3);
  s.active.push({
    id: 900,
    type: 'transport',
    from: 'tiro',
    to: 'sidon',
    good: 'purpura',
    qty: 5,
    reward: 100,
    infl: 6,
    mins: 40,
    offered: s.t,
    due: s.t + 40 * 60000,
  });
  s.addCargo('purpura', 4); // falta una del transporte
  assert.equal(s.voyagePlan(900, 'tiro').why, 'falta la carga del transporte en el barco');
  s.active = [
    {
      id: 901,
      type: 'deliver',
      from: 'sidon',
      to: 'sidon',
      good: 'trigo',
      qty: 5,
      reward: 100,
      infl: 6,
      mins: 40,
      offered: s.t,
      due: s.t + 40 * 60000,
    },
  ];
  s.cargo = { trigo: 1 };
  s.buyWarehouse('tiro');
  s.warehouses.tiro.trigo = 3;
  assert.equal(s.voyagePlan(901, 'tiro').why, 'faltan 1 de trigo en el barco o en tu almacén de aquí');
  s.warehouses.tiro.trigo = 4;
  assert.equal(s.voyagePlan(901, 'tiro').load, 4);
  s.cargo = { trigo: 1, sal: s.capacity - 2 }; // solo cabe 1 más
  assert.equal(s.voyagePlan(901, 'tiro').why, 'no cabe en la bodega');
});

test('moral: sin capitán llega a 100; con un capitán poco experto baja poco a poco hasta su tope', () => {
  const s = sailor(99);
  Crew.step(s, 60, { atSea: false, seaS: 0, pay: 'normal', lvl: 0 });
  assert.equal(s.morale, 100);
  Crew.step(s, 60, { atSea: false, seaS: 0, pay: 'normal', lvl: 1 }); // aprendiz: tope 85
  near(s.morale, 100 - M.OVER_TOP_PER_MIN);
  Crew.step(s, 3600, { atSea: false, seaS: 0, pay: 'normal', lvl: 1 });
  assert.equal(s.morale, B.CAPTAINS[1].max);
  Crew.step(s, 3600, { atSea: false, seaS: 0, pay: 'normal', lvl: 3 }); // maestro: vuelve a subir
  assert.equal(s.morale, B.CAPTAINS[3].max);
});

test('moral 0: se va de la tripulación (en puerto enseguida, en el mar al llegar), pero nunca quedan menos de CREW_MIN', () => {
  const s = fresh();
  s.shipLevel = 2;
  s.crew = 12;
  s.captain = captain(3); // ni el maestro lo evita
  s.sailors[0].morale = 0;
  s.sailors[1].morale = 0;
  const names = [s.sailors[0].name, s.sailors[1].name];
  s.setAtSea(true);
  s.advance(60);
  assert.equal(s.crew, 12); // en el mar no se van
  s.arrive();
  assert.equal(s.crew, 10);
  assert.ok(names.every(n => !s.sailors.some(m => m.name === n)));
  assert.deepEqual(s.crewGone.names.sort(), names.sort());
  s.sailors[0].morale = 0;
  s.setAtSea(false);
  s.sailors[0].morale = 0;
  s.crewStep(1);
  assert.equal(s.crew, 9); // en puerto, enseguida
  const t = fresh();
  t.crew = B.CREW_MIN;
  for (const m of t.sailors) m.morale = 0;
  for (const m of t.sailors) m.morale = M.MUTINY_BELOW; // bajos, pero sin motín
  assert.deepEqual(t.arrive(), []); // con 8 no se va nadie
  assert.equal(t.crew, B.CREW_MIN);
  assert.equal(t.mutinyResult, null);
});

test('nombres heredados de JavaScript (toString, constructor…) no son armas, pagas ni mercancías', () => {
  const s = fresh();
  for (const k of ['toString', 'constructor', '__proto__', 'hasOwnProperty']) {
    assert.equal(s.buyWeapon(k), false, k);
    assert.equal(s.sellWeapon(k), false, k);
    assert.equal(s.setPay(k), false, k);
  }
  assert.deepEqual(Object.keys(s.weapons), Object.keys(B.WEAPONS));
  assert.equal(s.money, B.START_MONEY);
  const t = fresh({ last: 1, cargo: { constructor: 3, toString: 2, trigo: 1 } });
  assert.deepEqual(t.cargo, { trigo: 1 });
});

test('motín: con 8 marineros furiosos se llevan la carga, los almacenes y los edificios', () => {
  const s = fresh();
  s.crew = B.CREW_MIN;
  s.buyWarehouse('tiro');
  s.warehouses.tiro = { purpura: 5 };
  s.buildings.tiro = { purpura: 1 };
  s.addCargo('trigo', 4);
  for (const m of s.sailors) m.morale = M.MUTINY_WARN - 1;
  assert.ok(s.mutinyRisk()); // aviso en la Dársena
  assert.equal(s.mutinyRisk(M.MUTINY_BELOW), false);
  assert.ok(SAYINGS.mutiny.furioso.includes(s.talk(0).quote)); // moral 19: furioso
  const money = s.money;
  for (const m of s.sailors) m.morale = M.MUTINY_BELOW - 1;
  s.arrive();
  assert.equal(s.mutinyResult.lost, false);
  assert.deepEqual(s.cargo, {});
  assert.deepEqual(s.warehouses, { tiro: {} }); // el almacén se queda, vacío
  assert.deepEqual(s.buildings, {});
  assert.equal(s.money, money); // las monedas no
  assert.ok(s.sailors.every(m => m.morale === M.MUTINY_AFTER));
});

test('motín sin nada que llevarse: se pierde la partida y se empieza de cero', () => {
  const s = fresh();
  s.crew = B.CREW_MIN;
  s.money = 3;
  s.captain = captain(2);
  s.influence.tiro = 40;
  for (const m of s.sailors) m.morale = 0;
  s.arrive();
  assert.equal(s.mutinyResult.lost, true);
  assert.equal(s.money, B.START_MONEY);
  assert.equal(s.crew, B.CREW_START);
  assert.equal(s.captain, null);
  assert.equal(s.influenceAt('tiro'), 0);
});

test('fallo arreglado: el capitán no zarpa de viaje con menos de 8 marineros', () => {
  const s = fresh();
  s.captain = { name: 'Abibaal', level: 2, years: 12, look: 3 };
  s.active.push({
    id: 950,
    type: 'transport',
    from: 'tiro',
    to: 'sidon',
    good: 'purpura',
    qty: 2,
    reward: 100,
    infl: 6,
    mins: 40,
    offered: s.t,
    due: s.t + 40 * 60000,
  });
  s.addCargo('purpura', 2);
  assert.ok(s.voyagePlan(950, 'tiro').ok);
  s.sailors.length = 6;
  assert.match(s.voyagePlan(950, 'tiro').why, /faltan marineros/);
  assert.equal(s.startVoyage(950, 'tiro'), false);
});

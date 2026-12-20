// Pruebas unitarias de la defensa de las ciudades (game/state_defense.js): lo que quiere cada
// tamaño, entregar al armero y al granero (de la bodega y del almacén, sin pasarse), el armero que
// hace armas, el gasto con el tiempo, las murallas y su guardado.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BALANCE as B } from '../../src/game/balance.js';
import { serialize } from '../../src/game/save.js';
import { town } from './helpers.mjs';

const D = B.DEFENSE;

test('lo que quiere cada tamaño: 20/30 de pueblo hasta 200/300 de metrópolis, con una cuarta parte suya', () => {
  const s = town();
  let i = s.defenseInfo('tiro');
  assert.deepEqual([i.armsGoal, i.foodGoal, i.arms, i.food, i.armsMine, i.perHour, i.power], [20, 30, 5, 7.5, 0, 10, 0]);
  s.growCity('tiro', 850);
  i = s.defenseInfo('tiro');
  assert.deepEqual([i.armsGoal, i.foodGoal, i.arms, i.food, i.perHour], [200, 300, 50, 75, 24]);
});

test('entregar: primero de la bodega libre y luego del almacén, sin pasar de lo que le falta', () => {
  const s = town();
  s.money = 5000;
  s.buyWarehouse('sidon');
  s.cargo = { hierro: 6, trigo: 40 };
  s.warehouses.sidon = { hierro: 20, cuero: 3 };
  assert.equal(s.defenseWant('sidon', 'hierro'), 15); // 20 − 5 suyas
  assert.equal(s.maxDefenseGive('sidon', 'hierro'), 15);
  assert.equal(s.giveDefense('sidon', 'hierro', 99), 15);
  assert.deepEqual(s.cargo, { trigo: 40 });
  assert.equal(s.stored('sidon', 'hierro'), 11);
  assert.equal(s.defenseWant('sidon', 'cobre'), 0, 'ya tiene metal para lo que le falta');
  assert.equal(s.defenseWant('sidon', 'cuero'), 15);
  assert.equal(s.giveDefense('sidon', 'trigo', 99), 23); // 30 − 7,5 → 23
  assert.equal(s.have('trigo'), 17);
  assert.equal(s.giveDefense('sidon', 'sal', 5), 0, 'la sal no es comida para un asedio');
  assert.equal(s.giveDefense('sidon', 'telas', 5), 0);
});

test('la carga de un transporte no se entrega', () => {
  const s = town();
  s.cargo = { trigo: 10 };
  s.active.push({
    id: 7,
    type: 'transport',
    from: 'aco',
    to: 'tiro',
    good: 'trigo',
    qty: 10,
    offered: s.t,
    mins: 20,
    due: s.t + 1e6,
    reward: 50,
    infl: 5,
    ship: s.fleet[0].id,
  });
  assert.equal(s.maxDefenseGive('tiro', 'trigo'), 0);
});

test('el armero hace armas con 1 metal y 1 de madera o cuero; lo tuyo se gasta poco a poco', () => {
  const s = town();
  s.cargo = { hierro: 15, madera: 5, cuero: 10 };
  s.giveDefense('aco', 'hierro', 15);
  s.giveDefense('aco', 'madera', 5);
  s.giveDefense('aco', 'cuero', 10);
  s.defenseStep(3600); // una hora: un pueblo hace 10
  const d = s.defenseOf('aco');
  assert.ok(Math.abs(d.arms - 10 * (1 - D.ARMS_DECAY_H)) < 1e-9, `armas: ${d.arms}`);
  // gasta de lo que más tiene: primero cuero (10 > 5) y luego madera y cuero por igual
  assert.deepEqual(d.mats, { hierro: 5, madera: 2, cuero: 3 });
  s.defenseStep(3600);
  assert.equal(Math.round(d.arms), 15); // solo quedaban materias para 5 más
  assert.deepEqual(d.mats, {});
  // sin materias no hace nada y lo tuyo se sigue gastando
  const before = d.arms;
  s.defenseStep(3600);
  assert.ok(d.arms < before && d.forge === 0);
});

test('murallas, torre y guarnición: una vez cada una, con sus materiales; la guarnición cobra', () => {
  const s = town();
  s.money = 1000;
  assert.equal(s.worksPlan('tiro', 'muralla').ok, false, 'sin madera no hay muralla');
  assert.equal(s.buildWork('tiro', 'guarnicion'), true);
  assert.equal(s.money, 500);
  assert.equal(s.buildWork('tiro', 'guarnicion'), false, 'solo una');
  assert.equal(s.worksPlan('tiro', 'guarnicion').why, 'Ya está construida.');
  assert.equal(s.defensePower('tiro'), 25);
  assert.equal(s.defenseUpkeep(), 10);
  assert.equal(s.upkeep(), 10);
  s.cargo = { madera: 40 };
  s.money = 900;
  assert.equal(s.buildWork('tiro', 'muralla'), true);
  assert.deepEqual(s.cargo, {});
  assert.equal(s.defensePower('tiro'), 55);
  assert.equal(s.worksPlan('tiro', 'catapulta'), null);
});

test('guardado: armero, granero y obras; un dato raro se descarta', () => {
  const s = town();
  s.cargo = { hierro: 4, vino: 6 };
  s.giveDefense('sidon', 'hierro', 4);
  s.giveDefense('sidon', 'vino', 6);
  s.defenseOf('sidon').works.torre = true;
  const saved = JSON.parse(JSON.stringify(serialize(s)));
  const again = town(saved);
  assert.deepEqual(again.defenseOf('sidon').mats, { hierro: 4 });
  assert.equal(Math.round(again.defenseOf('sidon').food), 6);
  assert.deepEqual(again.defenseOf('sidon').works, { torre: true });
  saved.cityDefense = {
    sidon: { mats: { plomo: 5, hierro: -2, cobre: 3 }, arms: 'mucho', food: -4, forge: 7, works: { torre: true, catapulta: true } },
    roma: {},
  };
  const odd = town(saved);
  assert.deepEqual(odd.cityDefense, { sidon: { mats: { cobre: 3 }, arms: 0, food: 0, forge: 1, works: { torre: true } } });
});

test('defenseInfo con números exactos: la parte tuya del granero y del arsenal', () => {
  const s = town();
  s.cargo = { trigo: 10, cobre: 3, cuero: 3 };
  s.giveDefense('berito', 'trigo', 10);
  s.giveDefense('berito', 'cobre', 3);
  s.giveDefense('berito', 'cuero', 3);
  const i = s.defenseInfo('berito');
  assert.deepEqual(i, {
    armsGoal: 20,
    foodGoal: 30,
    arms: 5,
    food: 17.5,
    armsMine: 0,
    foodMine: 10 / 17.5,
    perHour: 10,
    pending: 3,
    power: 0,
  });
  s.defenseStep(1800); // media hora: 5 armas, pero solo hay materias para 3
  const j = s.defenseInfo('berito');
  assert.equal(j.pending, 0);
  assert.ok(Math.abs(j.armsMine - s.defenseOf('berito').arms / j.arms) < 1e-12);
  assert.ok(j.armsMine > 0.3 && j.armsMine < 0.4);
});

test('con el tiempo lo tuyo se acaba del todo (y la parte de la ciudad se queda)', () => {
  const s = town();
  s.cargo = { carne: 5 };
  s.giveDefense('aczib', 'carne', 5);
  s.defenseStep(500 * 3600);
  assert.equal(s.defenseOf('aczib').food, 0);
  assert.equal(s.defenseInfo('aczib').food, 7.5);
});

test('con deudas no se construye; la muralla no cobra sueldo y la guarnición sí', () => {
  const s = town();
  s.money = -10;
  assert.deepEqual(
    [s.worksPlan('sidon', 'guarnicion').ok, s.worksPlan('sidon', 'guarnicion').why],
    [false, 'Con deudas no se puede construir.'],
  );
  s.money = 5000;
  s.cargo = { madera: 40 };
  s.buildWork('sidon', 'muralla');
  assert.equal(s.defenseUpkeep(), 0);
  s.buildWork('sidon', 'guarnicion');
  assert.equal(s.defenseUpkeep(), 10);
  assert.equal(s.defensePower('sidon'), 55);
  assert.equal(s.defensePower('aco'), 0);
  assert.match(s.log[0].text, /Sidón ya tiene guarnición/);
});

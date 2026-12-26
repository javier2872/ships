// Pruebas exploratorias del combate (fuzzing): miles de batallas con piratas de los tres tipos y
// acciones al azar del jugador —moverse, girar, ir deprisa o parado, disparar flechas, fuego y
// lanzas, cortar los cabos, dar órdenes, rendirse, echar agua— y, tras cada paso, se comprueba que
// todo cuadra (números finitos, casco 0-100, modos válidos, el abordaje y su orden, armas y carga).
// Si algo falla, imprime la semilla y los últimos pasos.
//   node tools/qa/fuzz_combat.mjs [batallas=400] [pasos=600] [semilla=1]
import { GameState } from '../../src/game/state.js';
import { Pirates } from '../../src/world/pirates.js';
import { BALANCE as B } from '../../src/game/balance.js';
import { MAP } from '../../src/data/maps/fenicia.js';
import { Noise } from '../../src/core/noise.js';
import { openSea } from '../../tests/unit/helpers.mjs';

const [N, STEPS, SEED] = [400, 600, 1].map((d, i) => +(process.argv[2 + i] || d));
const P = B.PIRATES;
const MODES = ['patrol', 'chase', 'close', 'board', 'flee', 'sinking'];
let clock = 1.8e12;
GameState.now = () => clock;
const memory = () => ({ data: {}, getItem: k => null, setItem() {} });
// mar abierto con un puerto lejos (los piratas no huyen)
const sea = openSea([{ id: 'tiro', port: [0, 0] }]);

function check(s, pr, ship) {
  const bad = [];
  const fin = (v, what) => Number.isFinite(v) || bad.push(`${what} = ${v}`);
  fin(s.hull, 'casco');
  if (s.hull < 0 || s.hull > 100) bad.push(`casco fuera de 0-100: ${s.hull}`);
  fin(s.money, 'monedas');
  fin(s.burnT, 'fuego');
  if (s.crew < 1) bad.push('sin marineros');
  for (const [w, n] of Object.entries(s.weapons))
    if (!Number.isInteger(n) || n < 0 || n > s.crew) bad.push(`arma ${w} = ${n} con ${s.crew} marineros`);
  if (!Number.isInteger(s.fireArrows) || s.fireArrows < 0) bad.push(`flechas de fuego = ${s.fireArrows}`);
  if (!Number.isInteger(s.arrows) || s.arrows < 0) bad.push(`flechas = ${s.arrows}`);
  for (const p of pr.list) if (!Number.isInteger(p.arrows) || p.arrows < 0) bad.push(`flechas del pirata = ${p.arrows}`);
  for (const [id, n] of Object.entries(s.cargo)) if (!Number.isInteger(n) || n <= 0) bad.push(`bodega ${id} = ${n}`);
  if (s.cargoUsed > s.capacity + 1e-9) bad.push(`bodega de más ${s.cargoUsed}/${s.capacity}`);
  const boards = pr.list.filter(p => p.mode === 'board');
  if (boards.length > 1) bad.push('dos piratas abordando a la vez');
  if (!boards.length && pr.order) bad.push(`queda una orden sin abordaje: ${pr.order}`);
  if (pr.grappled !== boards.length > 0) bad.push('enganchado sin abordaje (o al revés)');
  for (const p of pr.list) {
    for (const k of ['x', 'y', 'h', 'v', 'hull', 'crew', 'boardT', 'oarsT', 'cutCool']) fin(p[k], `pirata ${k}`);
    if (!MODES.includes(p.mode)) bad.push(`modo raro ${p.mode}`);
    if (p.crew < 0) bad.push(`piratas negativos ${p.crew}`);
    if (p.charging && (p.rammed || p.oarsT > 0)) bad.push('carga con el espolón ya usado o sin remos');
  }
  for (const k of ['x', 'y', 'v']) fin(ship[k], `barco ${k}`);
  return bad;
}

function battle(seed) {
  const r = Noise.rng(seed),
    pick = a => a[Math.floor(r() * a.length)];
  GameState.rand = r;
  const s = new GameState(MAP.cities, memory());
  s.shipLevel = 1 + Math.floor(r() * 4);
  s.crew = s.crewMax;
  s.money = 5000;
  for (const w of Object.keys(s.weapons)) s.weapons[w] = Math.floor(r() * (s.crew + 1));
  s.fireArrows = Math.floor(r() * 60);
  s.arrows = Math.floor(r() * 120); // a veces se acaban en plena batalla
  s.cargo = { telas: 5, vino: 4 };
  for (const d of Object.keys(s.defenses)) s.defenses[d] = r() < 0.5;
  const pr = new Pirates(sea, r);
  const ship = { x: 5000, y: 0, h: r() * 6.28, v: 0, mode: 'sail' };
  const types = Object.keys(P.TYPES);
  for (let i = 0; i < 1 + Math.floor(r() * 2); i++) {
    const p = pr.add(pick(types), ship.x + (r() - 0.5) * 900, ship.y + (r() - 0.5) * 900, r() * 6.28, pick(Object.keys(B.PIRATES.ARMS)));
    p.mode = pick(['chase', 'close', 'patrol']);
  }
  const ACTIONS = [
    ['girar', () => (ship.h += (r() - 0.5) * 1.5)],
    ['deprisa', () => (ship.v = 30 + r() * 60)],
    ['parado', () => (ship.v = 0)],
    ['disparar', () => pr.attack(pick(['flechas', 'fuego', 'lanzas']), ship, s)],
    ['cortar', () => pr.cutLines()],
    ['orden', () => pr.giveOrder(pick(['defend', 'attack', 'surrender', 'otra']), s)],
    ['agua', () => s.douse()],
    ['nada', () => 0],
  ];
  const log = [];
  for (let step = 0; step < STEPS; step++) {
    const [name, fn] = pick(ACTIONS);
    fn();
    const dt = 0.05 + r() * 0.2;
    clock += dt * 1000;
    if (!pr.grappled) {
      ship.x += Math.cos(ship.h) * ship.v * dt;
      ship.y -= Math.sin(ship.h) * ship.v * dt;
    }
    const ev = pr.update(dt, ship, s);
    if (ev.some(e => e.type === 'destroyed')) return null; // barco hundido: fin de la batalla
    log.push(
      `${step} ${name} | casco ${Math.round(s.hull)} marineros ${s.crew} | ${pr.list.map(p => `${p.type}:${p.mode}`).join(' ')} | ${ev.map(e => e.type).join(',')}`,
    );
    const bad = check(s, pr, ship);
    if (bad.length) return { seed, step, bad, log: log.slice(-8) };
    if (!pr.list.length) return null;
  }
  return null;
}

const fails = new Map();
for (let i = 0; i < N; i++) {
  const f = battle(SEED * 100000 + i);
  if (!f) continue;
  const key = f.bad[0].replace(/[0-9.]+/g, 'N');
  if (!fails.has(key)) fails.set(key, { ...f, n: 0 });
  fails.get(key).n++;
}
console.log(`${N} batallas × ${STEPS} pasos: ${fails.size ? fails.size + ' tipos de fallo' : 'sin fallos'}`);
for (const f of fails.values()) {
  console.log(`\n✘ ${f.bad.join(' / ')}  (${f.n} batallas; semilla ${f.seed}, paso ${f.step})`);
  for (const l of f.log) console.log('   ' + l);
}
process.exit(fails.size ? 1 : 0);

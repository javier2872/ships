// El casco del barco (su vida, 0-100): daños, naufragio y reparación en el astillero.
// Métodos de GameState (se añaden en game/state.js). Los daños los calcula ship/hull.js en cada
// fotograma; los números están en game/balance.js.
import { BALANCE as B } from './balance.js';

export const HullMethods = {
  // resta vida al casco; devuelve true si el barco se hunde. Solo guarda cuando cambia el número
  // entero (los roces quitan décimas en cada fotograma)
  damageHull(n) {
    if (!(n > 0) || this.hull <= 0) return false;
    n *= B.CAPTAINS[this.captainLevel].hull; // un capitán con experiencia navega con más cuidado
    if (this.defenses.plomo) n *= B.SHIP.DEFENSES.plomo.hull; // forro de plomo
    const before = Math.ceil(this.hull);
    this.hull = Math.max(0, this.hull - n);
    if (Math.ceil(this.hull) !== before) this.changed();
    return this.hull <= 0;
  },
  // daño del mar (tormentas y remolinos) a los barcos de tu flota que no manejas (los de tu grupo,
  // world/convoy.js): como damageHull, pero no los hunde (el casco no baja de 1)
  weatherHull(n) {
    if (!(n > 0) || this.hull <= 1) return;
    const before = Math.ceil(this.hull);
    this.damageHull(Math.min(n, this.hull - 1)); // con capitán o plomo, aún menos
    this.hull = Math.max(1, this.hull);
    if (Math.ceil(this.hull) !== before) this.changed();
  },

  // ---------------------------------------------------------------- hundimiento y rescate
  // Con el casco a 0 (por la costa, las rocas, los piratas o el fuego) el barco se hunde: main.js
  // lo enseña hundiéndose y después pregunta si pagas el rescate. Mientras no decides, queda
  // apuntado en `wreck` (se guarda: si cierras el juego, la pregunta sale al volver).
  get rescueCost() {
    return Math.max(B.RESCUE.MIN, Math.round(this.money * B.RESCUE.K)); // 200 si tienes 3.000
  },
  get canRescue() {
    return this.money >= this.rescueCost;
  },
  // el barco se hunde cerca de cityId (el puerto más cercano); fire: se ha hundido ardiendo
  startWreck(cityId, fire = false) {
    if (this.wreck) return;
    this.wreck = { city: cityId, fire: !!fire };
    this.burnT = 0;
    this.burnAge = 0;
    this.hull = 0;
    this.changed();
  },
  // pagas el rescate (rescue) o no. Pierdes siempre el barco y todo lo que llevaba (carga, armas,
  // flechas y defensas; los transportes fallan con su deuda) y sigues con un gaulo pequeño en el
  // puerto más cercano. Con rescate salvas a tu tripulación (el capitán y los marineros que caben en
  // el gaulo pequeño, los más leales primero); sin él, contratas 8 marineros nuevos y sin capitán.
  // Si tienes más barcos y no pagas, el hundido y su tripulación se pierden del todo (removed) y
  // pasas a manejar otro.
  // → { rescued, cost, city, lost: marineros que no caben (o los perdidos), removed }
  resolveWreck(rescue) {
    const w = this.wreck;
    if (!w) return null;
    const rescued = !!rescue && this.canRescue,
      cost = rescued ? this.rescueCost : 0,
      name = this.shipName;
    this.loseCargo(' por el naufragio');
    if (!rescued && this.fleet.length > 1) return this.loseShip(w, name);
    this.money -= cost;
    this.resetShip();
    const lost = rescued ? this.keepLoyal() : this.newCrew();
    this.wreck = null;
    this.seaS = 0; // en tierra
    Object.assign(this.ship, { at: w.city, pos: null }); // el gaulo pequeño, atracado en el puerto más cercano
    const where = this.cityName(w.city);
    this.note(
      rescued
        ? `Se hundió el «${name}». Pagaste ${cost} monedas de rescate: tu tripulación está a salvo en ${where} con un gaulo pequeño.`
        : `Se hundió el «${name}». Sin rescate: empiezas en ${where} con un gaulo pequeño y 8 marineros nuevos.`,
    );
    this.changed();
    return { rescued, cost, city: w.city, lost, removed: false };
  },
  // sin rescate y con más barcos: se pierden el barco y su tripulación
  loseShip(w, name) {
    const lost = this.crew;
    this.removeShip(this.ship.id);
    this.note(`Se hundió el «${name}» con sus ${lost} marineros. Ahora manejas el «${this.shipName}».`);
    this.changed();
    return { rescued: false, cost: 0, city: w.city, lost, removed: true };
  },
  // el barco nuevo: gaulo pequeño, casco entero, sin defensas, armas ni flechas
  resetShip() {
    Object.assign(this, { shipLevel: 1, hull: B.HULL_MAX, burnT: 0, burnAge: 0, arrows: 0, fireArrows: 0 });
    this.defenses = { escudos: false, pieles: false, plomo: false };
    for (const w of Object.keys(this.weapons)) this.weapons[w] = 0;
  },
  // con rescate: el capitán y los más leales que caben en el gaulo pequeño (los demás se quedan en
  // tierra); si son menos de CREW_MIN, se contratan hasta tenerlos → marineros que no caben
  keepLoyal() {
    const room = this.crewMax,
      lost = Math.max(0, this.crew - room);
    this.sailors.sort((a, b) => b.morale - a.morale);
    this.sailors.length = Math.min(this.sailors.length, room);
    if (this.crew < B.CREW_MIN) this.crew = B.CREW_MIN;
    return lost;
  },
  // sin rescate: 8 marineros nuevos y sin capitán (la tripulación se ha perdido con el barco)
  newCrew() {
    const lost = this.crew;
    this.sailors = [];
    this.crew = B.CREW_MIN;
    this.captain = null;
    return lost;
  },

  // ---------------------------------------------------------------- reparar en el astillero
  get hullMissing() {
    return Math.max(0, Math.ceil(B.HULL_MAX - this.hull));
  },
  // de dónde sale la madera en esta ciudad: tu bodega (la libre), tu almacén y el mercado (solo si
  // la ciudad produce madera)
  woodSources(cityId) {
    const m = this.market(cityId),
      sells = !!(m && m.goods.madera && m.goods.madera.kind === 'produce');
    return {
      cargo: this.free('madera'),
      warehouse: (this.warehouses[cityId] || {}).madera || 0,
      market: sells ? m.stock('madera') : 0,
      sells,
    };
  },
  // cómo quedaría reparar `points` (como mucho lo que falta y lo que permita la madera):
  // { points, wood: { cargo, warehouse, buy }, buyCost, labor, cost, ok, why }
  repairPlan(cityId, points = this.hullMissing) {
    const src = this.woodSources(cityId);
    points = Math.min(Math.max(0, Math.floor(points)), this.hullMissing);
    const haveWood = src.cargo + src.warehouse + src.market;
    points = Math.min(points, haveWood * B.REPAIR_PER_WOOD);
    const need = Math.ceil(points / B.REPAIR_PER_WOOD);
    const fromCargo = Math.min(need, src.cargo),
      fromWarehouse = Math.min(need - fromCargo, src.warehouse),
      buy = need - fromCargo - fromWarehouse;
    const buyCost = buy ? this.costToBuy(cityId, 'madera', buy) : 0,
      labor = Math.ceil(points * B.REPAIR_COINS),
      cost = buyCost + labor;
    let why = '';
    if (this.voyage) why = 'Tu barco está de viaje con el capitán.';
    else if (!this.hullMissing) why = 'El casco está perfecto.';
    else if (!points)
      why = src.sells
        ? 'El mercado no tiene madera ahora.'
        : 'Te falta madera: lleva madera en la bodega o repara en una ciudad que la produzca.';
    else if (cost > this.money) why = 'No tienes monedas suficientes.';
    return { points, wood: { cargo: fromCargo, warehouse: fromWarehouse, buy }, buyCost, labor, cost, ok: points > 0 && !why, why };
  },
  // repara; devuelve los puntos reparados (0 si no se pudo)
  repair(cityId, points) {
    const p = this.repairPlan(cityId, points);
    if (!p.ok) return 0;
    this.addCargo('madera', -p.wood.cargo);
    if (p.wood.warehouse) {
      const W = this.warehouses[cityId];
      W.madera -= p.wood.warehouse;
      if (!W.madera) delete W.madera;
    }
    if (p.wood.buy) this.markets[cityId].goods.madera.stock -= p.wood.buy;
    this.money -= p.cost;
    this.hull = Math.min(B.HULL_MAX, this.hull + p.points);
    this.changed();
    return p.points;
  },
};

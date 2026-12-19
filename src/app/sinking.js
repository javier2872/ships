// Hundimiento de tu barco: con el casco a 0 (costa, rocas, piratas o fuego) se hunde poco a poco
// (ardiendo si era por el fuego) y después sale la ventana del rescate (ui/wreck_dialog.js).
// Usa las piezas de `app` (main.js): ship, state, land, ui, convoy, pirates, music, wreckDialog y
// placement.
import { BALANCE } from '../game/balance.js';

export class Sinking {
  /** @param {any} app las piezas del juego que crea main.js */
  constructor(app) {
    this.app = app;
    this.on = false;
    this.t = 0; // segundos desde que empezó a hundirse
    this.fire = false; // se hunde por el fuego (arde y se ennegrece)
    this.name = ''; // nombre del barco que se hunde (para los avisos)
  }

  begin(fire = this.app.ship.burning) {
    if (this.on) return;
    const { ship, state, land, ui, convoy, pirates, music } = this.app;
    convoy.releaseAll(); // los que te seguían se quedan fondeados donde están
    const c = land.berthNear(ship.x, ship.y);
    Object.assign(this, { on: true, t: 0, fire: !!fire, name: state.shipName });
    state.startWreck(c.id, fire);
    pirates.reset(); // los piratas se van con lo suyo
    if (ui.cityWin.isOpen) ui.cityWin.close();
    ship.mode = 'wreck'; // sin control ni física mientras se hunde
    ship.v = 0;
    if (music.fx) music.fx.event({ type: 'sunk' });
  }
  // el casco ha llegado a 0 navegando y aún no se está hundiendo
  get due() {
    const { state, ship } = this.app;
    return state.hull <= 0 && !this.on && !state.voyage && ship.mode === 'sail';
  }
  // el hundimiento avanza; al acabar, la pregunta del rescate
  step(dt) {
    const { state, wreckDialog, placement } = this.app;
    this.t += dt;
    if (this.t >= BALANCE.RESCUE.SINK_S && !wreckDialog.isOpen && state.wreck)
      wreckDialog.open({ name: this.name, city: placement.city(state.wreck.city).name });
  }
  // has decidido si pagas el rescate
  end(rescue) {
    const { state, ship, ui, placement } = this.app;
    const r = state.resolveWreck(rescue);
    this.on = false;
    ship.mode = 'sail';
    if (r.removed) {
      // se ha perdido del todo: pasas a manejar otro barco de la flota
      placement.relocateSelected();
      ui.notice('Barco perdido', `El «${this.name}» se ha hundido con sus ${r.lost} marineros. Ahora manejas el «${state.shipName}».`);
      return;
    }
    const c = placement.city(r.city);
    placement.relocate(c);
    ui.notice(
      r.rescued ? 'Tripulación a salvo' : 'Sin rescate',
      r.rescued
        ? `Has pagado ${r.cost} monedas: tu tripulación sigue contigo en un gaulo pequeño, en ${c.name}.${r.lost ? ` ${r.lost} marineros no caben y se quedan en tierra.` : ''}`
        : `Empiezas de nuevo en ${c.name} con un gaulo pequeño y 8 marineros nuevos.`,
    );
  }
  // se cerró el juego con el barco hundido y sin decidir el rescate: la pregunta sale al volver
  resume() {
    const { state, ship, placement } = this.app;
    if (!state.wreck) return;
    placement.relocate(placement.city(state.wreck.city));
    Object.assign(this, { on: true, t: BALANCE.RESCUE.SINK_S, fire: state.wreck.fire, name: state.shipName });
    ship.mode = 'wreck';
  }
  // cómo se dibuja hundiéndose: baja, escora y se desvanece; si fue por el fuego, arde y se ennegrece
  renderState(st) {
    if (!this.on) return st;
    const k = Math.min(1, this.t / BALANCE.RESCUE.SINK_S);
    return Object.assign(st, {
      sink: Math.max(0.001, k),
      char: this.fire ? Math.min(1, this.t / 2) : 0,
      fire: this.fire && k < 0.8 ? 3 : 0,
    });
  }
}

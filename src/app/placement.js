// Dónde está el barco que manejas: atracarlo en una ciudad, fondearlo en el mar, llevarlo a un
// puerto (naufragio, motín, fin de un viaje), cambiar de barco de la flota y poner los muelles de
// cada puerto según lo que lo hayas ampliado. Usa las piezas de `app` (main.js): ship, state,
// land, ui, cam, convoy, fleetView, pirates y sinking.

export class Placement {
  /** @param {any} app las piezas del juego que crea main.js */
  constructor(app) {
    this.app = app;
  }

  city(id) {
    return this.app.land.city(id);
  }

  // los muelles y amarraderos de cada puerto según lo que lo hayas ampliado (state_port.js); si
  // cambia el puerto donde está atracado tu barco, sigue en el mismo amarradero (el de las mismas
  // coordenadas en el muelle nuevo)
  syncPorts() {
    const { land, state, ship } = this.app;
    for (const c of land.ports) {
      if (!land.setPortLevel(c, state.portLevel(c.id))) continue;
      if (ship.port === c && ship.berth) {
        const b = ship.berth;
        ship.berth = c.berths.find(B => Math.hypot(B.x - b.x, B.y - b.y) < 1) || b;
      }
    }
  }

  // deja el barco atracado (amarrado al muelle) en la ciudad c, en un amarradero libre de la flota;
  // si todos tus amarres están ocupados, fondeado junto al puerto
  dockAt(c) {
    const { ship, fleetView } = this.app;
    ship.mode = 'sail'; // para que los demás barcos de la flota no cuenten su amarradero de antes
    const B = c && c.berths && fleetView.freeBerths(c)[0];
    if (!B) {
      if (c && c.port) this.anchorAt(fleetView.anchorage(c, 0));
      return false;
    }
    Object.assign(ship, { mode: 'docked', port: c, berth: B, x: B.x, y: B.y, h: B.h, desired: B.h });
    Object.assign(ship, { v: 0, dvx: 0, dvy: 0, sailUp: false, reef: 0, stow: 1, yard: 1.4, strokeT: Infinity });
    return true;
  }
  // fondea el barco en el mar en pos { x, y, h } (vela arriada, quieto)
  anchorAt(pos) {
    const ship = this.app.ship;
    Object.assign(ship, { mode: 'sail', port: null, berth: null, path: null, x: pos.x, y: pos.y, h: pos.h, desired: pos.h });
    Object.assign(ship, { v: 0, dvx: 0, dvy: 0, sailUp: false, reef: 0, stow: 1, strokeT: Infinity });
  }
  // el barco que manejas, donde lo dejaste: atracado en su ciudad o fondeado en el mar; si su
  // capitán está de viaje, en el puerto de salida; en una partida de antes de la flota, en Tiro
  placeSelected() {
    const s = this.app.state,
      r = s.ship;
    if (s.voyage) this.dockAt(this.city(s.voyage.from));
    else if (r.at) this.dockAt(this.city(r.at));
    else if (r.pos) this.anchorAt(r.pos);
    else this.dockAt(this.city('tiro'));
  }

  // llevar el barco a un puerto (naufragio, motín, fin del viaje): cierra la ventana de la ciudad,
  // lo deja atracado y centra la cámara
  relocate(c) {
    this.closeCity();
    this.app.convoy.releaseAll();
    this.dockAt(c);
    this.centerCamera();
    this.app.storms.reset(); // el barco ha saltado a otro sitio: la tormenta de antes ya no está
  }
  // pasa a manejar el barco seleccionado de la partida (allí donde lo dejaste) y centra la cámara
  relocateSelected() {
    this.closeCity();
    this.placeSelected();
    this.centerCamera();
    this.app.storms.reset();
  }
  closeCity() {
    const w = this.app.ui.cityWin;
    if (w.isOpen) w.close();
  }
  centerCamera() {
    const { cam, ship } = this.app;
    cam.x = ship.x;
    cam.y = ship.y;
  }

  // ---------------------------------------------------------------- cambiar de barco
  // (fila de barcos, mapa de la región): no en plena batalla, hundiéndose ni maniobrando
  switchBlock() {
    const { sinking, ship, pirates } = this.app;
    if (sinking.on) return 'Tu barco se está hundiendo.';
    if (ship.mode === 'docking' || ship.mode === 'undocking') return 'Espera a que termine de atracar o de zarpar.';
    if (pirates.list.some(p => ['chase', 'close', 'board'].includes(p.mode))) return 'Hay piratas cerca: no puedes dejar el timón ahora.';
    return '';
  }
  switchShip(id) {
    const { state, ui, convoy, fleetView, pirates, ship } = this.app;
    if (id === state.ship.id) return;
    const why = this.switchBlock() || state.selectBlock(id);
    if (why) {
      ui.notice('No puedes cambiar de barco', why);
      return;
    }
    const prev = state.ship,
      wasGroup = state.followers.length > 0;
    convoy.releaseAll(); // los que te seguían se quedan donde están…
    fleetView.sync(ship); // …y el que dejas, también
    state.selectShip(id);
    pirates.reset();
    this.relocateSelected();
    convoy.regroup(prev, wasGroup, ship); // el que dejas pasa a seguirte (si tiene capitán) y los lejanos dejan el grupo
    ui.notice(`Manejas el «${state.shipName}»`, `El ${state.shipInfo.name.toLowerCase()} ${this.whereText()}.`);
  }
  // dónde está el barco que manejas, para el aviso al cambiar
  whereText() {
    const s = this.app.state;
    if (s.voyage) return `va de viaje con su capitán hacia ${s.cityName(s.voyage.to)}`;
    return s.ship.at ? `está atracado en ${s.cityName(s.ship.at)}` : 'está fondeado en el mar';
  }

  // durante un viaje con el capitán, dónde va el barco (para el minimapa y el mapa de la región):
  // en línea entre el puerto de salida y el de llegada, según lo que lleva de viaje
  voyageMapPos() {
    const s = this.app.state,
      v = s.voyage;
    if (!v) return null;
    const a = this.city(v.from).port,
      b = this.city(v.to).port,
      k = s.voyageProgress;
    return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, h: Math.atan2(-(b[1] - a[1]), b[0] - a[0]) };
  }
}

// Tripulación y armamento del barco (métodos de GameState, se añaden en game/state.js).
// Marineros entre CREW_MIN y CREW_MAX; como mucho un arma de cada tipo por marinero; las armas
// se revenden a la mitad. Los números, en game/balance.js.
import { BALANCE as B } from './balance.js';

export const CrewMethods = {
  hire() {
    if (this.crew >= B.CREW_MAX || this.money < B.HIRE_COST) return false;
    this.crew++;
    this.money -= B.HIRE_COST;
    this.changed();
    return true;
  },
  fire() {
    if (this.crew <= B.CREW_MIN) return false;
    this.crew--;
    for (const w of Object.keys(this.weapons)) {
      // sobran armas: se revenden a mitad de precio
      const extra = Math.max(0, this.weapons[w] - this.crew);
      this.weapons[w] -= extra;
      this.money += extra * Math.floor(B.WEAPONS[w].price / 2);
    }
    this.changed();
    return true;
  },
  buyWeapon(w) {
    const W = B.WEAPONS[w];
    if (!W || this.weapons[w] >= this.crew || this.money < W.price) return false;
    this.weapons[w]++;
    this.money -= W.price;
    this.changed();
    return true;
  },
  sellWeapon(w) {
    const W = B.WEAPONS[w];
    if (!W || this.weapons[w] <= 0) return false;
    this.weapons[w]--;
    this.money += Math.floor(W.price / 2);
    this.changed();
    return true;
  },
};

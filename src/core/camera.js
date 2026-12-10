// Cámara: siempre sigue al barco, mirando un poco por delante según su velocidad. Solo se
// puede cambiar el zoom (0,3-2,5). El mundo se dibuja con escala vertical sin(48°) (ShipModel.SE).
import { MathX } from './math.js';

export class Camera {
  static ZOOM_MIN = 0.3;
  static ZOOM_MAX = 2.5;

  constructor(world, x, y, z) {
    this.world = world;
    this.x = x;
    this.y = y;
    this.z = z;
  }

  setZoom(z) {
    this.z = MathX.clamp(z, Camera.ZOOM_MIN, Camera.ZOOM_MAX);
  }
  zoomBy(f) {
    this.setZoom(this.z * f);
  }

  follow(ship, dt) {
    const [fx, fy] = ship.fwd,
      k = 1 - Math.exp(-dt * 2.2);
    this.x += (ship.x + fx * ship.v * 1.2 - this.x) * k;
    this.y += (ship.y + fy * ship.v * 1.2 - this.y) * k;
    this.x = MathX.clamp(this.x, 0, this.world.w);
    this.y = MathX.clamp(this.y, 0, this.world.h);
  }
}

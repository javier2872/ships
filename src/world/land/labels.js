// Etiquetas de las ciudades en el mar: el símbolo de la facción y el nombre, fijos junto a su
// muelle, y el ancla de cada puerto. Son solo un nombre (tocarlas no hace nada). Lo que la ciudad
// produce y necesita se ve en el panel bajo el aviso del puerto (ui/hud.js) y en el mapa de la región.
// Métodos de Land (se añaden a la clase en land.js).
import { ShipModel } from '../../ship/model3d.js';
import { Icons, FACTION_EMBLEM } from '../../ui/icons.js';
import { BUTTON_ICONS } from '../../ui/button_icons.js';

export const LabelMethods = {
  // Etiquetas de las ciudades: solo el símbolo y el nombre.
  // El bloque queda FIJO en el mapa, pegado al extremo del muelle que toca la costa: no se mueve
  // con el barco ni con la cámara. El lado del muelle donde va se elige una vez por ciudad (y por
  // tamaño de pantalla y zoom): el que, con el barco atracado y la cámara centrada en él, cabe en
  // la zona libre de la pantalla (safe: sin brújula, minimapa, aviso ni botones) sin tapar el barco.
  drawLabels(ctx, cam, VW, VH, { hidePortOf = null, safe = null } = {}) {
    const z = cam.z,
      SE = ShipModel.SE;
    const toS = (x, y) => [(x - cam.x) * z + VW / 2, (y - cam.y) * SE * z + VH / 2];
    this.labelRects = [];
    const view = { toS, z, VW, VH, safe }; // cómo se ve la pantalla en este fotograma
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const c of this.cities) {
      const L = this.labelBox(ctx, c);
      const [cx, cy] = this.labelCenter(c, L, view);
      const top = cy - L.bh / 2,
        left = cx - L.bw / 2;
      if (offscreen(left, top, L, view)) continue;
      this.drawLabel(ctx, c, L, cx, top);
      this.labelRects.push({ c, x0: left - 6, y0: top - 6, x1: left + L.bw + 6, y1: top + L.bh + 6 }); // dónde quedó cada etiqueta (para las pruebas)
      if (c.port && c !== hidePortOf) drawAnchor(ctx, ...toS(c.port[0], c.port[1]));
    }
    ctx.restore();
  },
  // tamaño del bloque: símbolo de la facción delante del nombre
  labelBox(ctx, c) {
    const fs = 13 + Math.min(c.size, 3) * 1.5; // las grandes, con letra más grande
    ctx.font = `bold ${fs}px Georgia`;
    const em = FACTION_EMBLEM[c.faction],
      ES = em ? Math.round(fs * 1.25) : 0;
    const bw = ctx.measureText(c.name).width + 18 + (em ? ES + 5 : 0),
      bh = fs * 1.6;
    return { fs, em, ES, bw, bh };
  },
  // centro de la etiqueta en pantalla: junto al muelle (lado elegido por labelSide) o, sin muelle,
  // encima de la ciudad
  labelCenter(c, L, view) {
    const toS = view.toS;
    if (c.pier) {
      const side = this.labelSide(c, L, view);
      const [ax, ay] = toS(c.pier.x1, c.pier.y1);
      return [ax + side[0], ay + side[1]];
    }
    const [sx, sy] = toS(c.x, c.y - c.R * 0.7);
    return [sx, sy - 26 - L.bh / 2];
  },
  drawLabel(ctx, c, { fs, em, ES, bw, bh }, cx, top) {
    const fac = this.map.factions[c.faction] || { color: '#555' };
    const y = top + bh / 2;
    ctx.font = `bold ${fs}px Georgia`;
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    ctx.beginPath();
    ctx.roundRect(cx - bw / 2 + 2, top + 2, bw, bh, 8);
    ctx.fill();
    ctx.fillStyle = fac.color;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.roundRect(cx - bw / 2, top, bw, bh, 8);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#f1e4c8';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    if (em) ctx.drawImage(Icons.icon(em), cx - bw / 2 + 7, y - ES / 2, ES, ES);
    ctx.fillStyle = '#f6ecd4';
    ctx.fillText(c.name, cx + (em ? (ES + 5) / 2 : 0), y + 1);
  },

  // desplazamiento en pantalla (px) del centro de la etiqueta respecto al extremo del muelle en la
  // costa. Se prueban posiciones alrededor (hacia tierra, a los lados, arriba y abajo, y si no caben
  // más lejos en 12 direcciones) suponiendo el barco
  // atracado en cada amarradero con la cámara centrada en él, y se queda la que mejor cabe en la
  // zona libre sin tapar el barco. Se guarda por ciudad mientras no cambien pantalla, zoom ni tamaño.
  // L = { bw, bh } tamaño de la etiqueta; view = { z, VW, VH, safe }
  labelSide(c, { bw, bh }, { z, VW, VH, safe }) {
    const key = [VW, VH, z.toFixed(3), bw, bh, c.berths.length, safe ? [safe.x0, safe.y0, safe.x1, safe.y1].join(',') : 0].join('|');
    const cache = this._labelSide || (this._labelSide = {});
    if (cache[c.id] && cache[c.id].key === key) return cache[c.id].off;
    const cands = labelCandidates(c.pier, { bw, bh }, z);
    let off = cands[0];
    if (safe && c.berths && c.berths.length) off = bestLabel(c, cands, { bw, bh }, { z, VW, VH, safe });
    cache[c.id] = { key, off };
    return off;
  },
};

// posiciones donde probar la etiqueta (px respecto al extremo del muelle en la costa): primero las 5
// pegadas al muelle; si ninguna cabe, más lejos y en más direcciones (cada 30°), siempre a la misma
// distancia fija del muelle
// ¿la etiqueta (arriba a la izquierda en left, top) queda fuera de la pantalla (con 20 px de margen)?
function offscreen(left, top, { bw, bh }, { VW, VH }) {
  return left > VW + 20 || left + bw < -20 || top > VH + 20 || top + bh < -20;
}
function labelCandidates(p, { bw, bh }, z) {
  let dx = (p.x1 - p.x0) * z,
    dy = (p.y1 - p.y0) * ShipModel.SE * z;
  const L = Math.hypot(dx, dy) || 1;
  dx /= L;
  dy /= L; // hacia tierra
  /** @returns {[number, number]} */
  const place = (ux, uy) => {
    const k = 12 + (Math.abs(ux) * bw) / 2 + (Math.abs(uy) * bh) / 2;
    return [ux * k, uy * k];
  };
  /** @type {[number, number][]} */
  const cands = [place(dx, dy), place(-dy, dx), place(dy, -dx), place(0, -1), place(0, 1)];
  for (const extra of [30, 70, 120, 180])
    for (let a = 0; a < 12; a++) {
      const [px, py] = place(Math.cos((a * Math.PI) / 6), Math.sin((a * Math.PI) / 6)),
        m = Math.hypot(px, py) || 1;
      cands.push([px + (px / m) * extra, py + (py / m) * extra]);
    }
  return cands;
}

// la mejor posición: la que menos se sale de la zona libre y menos tapa el barco, en el peor amarradero
function bestLabel(c, cands, { bw, bh }, { z, VW, VH, safe }) {
  const SE = ShipModel.SE,
    p = c.pier;
  const ship = { x0: VW / 2 - 75 * z, y0: VH / 2 - 105 * z, x1: VW / 2 + 75 * z, y1: VH / 2 + 45 * z }; // el barco, en el centro
  const score = ([ox, oy]) =>
    Math.max(
      ...c.berths.map(B => {
        const x = (p.x1 - B.x) * z + VW / 2 + ox,
          y = (p.y1 - B.y) * SE * z + VH / 2 + oy;
        return labelCost({ x0: x - bw / 2, y0: y - bh / 2, x1: x + bw / 2, y1: y + bh / 2 }, safe, ship);
      }),
    );
  // alejarse del muelle también cuenta un poco: mejor tapar un pelín algo que irse lejos
  const far = q => 0.3 * Math.max(0, Math.hypot(q[0], q[1]) - Math.hypot(cands[0][0], cands[0][1]) - 40);
  let bs = Infinity,
    off = cands[0];
  for (const q of cands) {
    const sc = score(q) + far(q);
    if (sc < bs - 0.5) {
      bs = sc;
      off = q;
    }
    if (bs <= 0) break;
  }
  return off;
}

// salirse de la zona libre (quedar debajo de un botón) pesa mucho más que tapar un poco el barco
function labelCost(r, safe, ship) {
  let o = 10 * (Math.max(0, safe.x0 - r.x0) + Math.max(0, r.x1 - safe.x1) + Math.max(0, safe.y0 - r.y0) + Math.max(0, r.y1 - safe.y1));
  const w = Math.min(r.x1, ship.x1) - Math.max(r.x0, ship.x0),
    h = Math.min(r.y1, ship.y1) - Math.max(r.y0, ship.y0);
  if (w > 0 && h > 0) o += Math.min(w, h);
  return o;
}

// ancla en el puerto
function drawAnchor(ctx, px, py) {
  ctx.fillStyle = 'rgba(20,30,40,.55)';
  ctx.beginPath();
  ctx.arc(px, py, 11, 0, Math.PI * 2);
  ctx.fill();
  const img = anchorImage();
  if (img.complete && img.naturalWidth) ctx.drawImage(img, px - 7.5, py - 7.5, 15, 15);
}
// el ancla clásica del aviso del puerto (ui/button_icons.js) en color pergamino, como imagen (se crea una vez)
let ANCHOR_IMG = null;
function anchorImage() {
  if (!ANCHOR_IMG) {
    const svg = BUTTON_ICONS.puerto
      .replace('class="bi"', 'xmlns="http://www.w3.org/2000/svg" width="64" height="64"')
      .replace(/currentColor/g, '#f6ecd4');
    ANCHOR_IMG = new Image();
    ANCHOR_IMG.src = 'data:image/svg+xml,' + encodeURIComponent(svg);
  }
  return ANCHOR_IMG;
}

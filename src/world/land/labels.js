// Etiquetas de las ciudades en el mar: solo el nombre, fijo junto a su muelle, y detección del
// toque sobre una etiqueta para abrir la ficha. Lo que la ciudad produce y necesita se ve en el
// panel bajo el aviso del puerto (ui/hud.js) y en el mapa de la región.
// Métodos de Land (se añaden a la clase en land.js).
import { Goods } from '../../data/goods.js';
import { ShipModel } from '../../ship/model3d.js';
import { Icons, FACTION_EMBLEM } from '../../ui/icons.js';

export const LabelMethods = {

  // Etiquetas de las ciudades: solo el nombre.
  // El bloque queda FIJO en el mapa, pegado al extremo del muelle que toca la costa: no se mueve
  // con el barco ni con la cámara. El lado del muelle donde va se elige una vez por ciudad (y por
  // tamaño de pantalla y zoom): el que, con el barco atracado y la cámara centrada en él, cabe en
  // la zona libre de la pantalla (safe: sin brújula, minimapa, aviso ni botones) sin tapar el barco.
  drawLabels(ctx, cam, VW, VH, { hidePortOf = null, safe = null } = {}) {
    const z = cam.z, SE = ShipModel.SE;
    const toS = (x, y) => [(x - cam.x) * z + VW / 2, (y - cam.y) * SE * z + VH / 2];
    const IS = 18, GAP = 3;
    this.labelRects = [];
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const c of this.cities) {
      // tamaño del bloque
      const fs = 12 + c.size * 2;
      ctx.font = `bold ${fs}px Georgia`;
      const em = FACTION_EMBLEM[c.faction], ES = em ? Math.round(fs * 1.25) : 0;   // símbolo de la facción delante del nombre
      const tw = ctx.measureText(c.name).width + 18 + (em ? ES + 5 : 0), nameH = fs * 1.6;
      const rows = [];                                   // los recursos van en el panel del aviso del puerto
      const rowW = n => 16 + n * (IS + GAP) + 3;
      const bw = Math.max(tw, ...rows.map(r => rowW(r[1].length))), bh = nameH + rows.length * (IS + 7) + (rows.length ? 4 : 0);
      let cx, cy;
      if (c.pier) {
        const side = this.labelSide(c, z, VW, VH, bw, bh, safe);
        const [ax, ay] = toS(c.pier.x1, c.pier.y1);
        [cx, cy] = [ax + side[0], ay + side[1]];
      } else {
        const [sx, sy] = toS(c.x, c.y - c.R * 0.7); cx = sx; cy = sy - 26 - bh / 2;
      }
      const top = cy - bh / 2, left = cx - bw / 2;
      if (left > VW + 20 || left + bw < -20 || top > VH + 20 || top + bh < -20) continue;
      // nombre
      const fac = this.map.factions[c.faction] || { color: '#555' };
      const y = top + nameH / 2;
      ctx.font = `bold ${fs}px Georgia`;
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.roundRect(cx - tw / 2 + 2, top + 2, tw, nameH, 8); ctx.fill();
      ctx.fillStyle = fac.color; ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.roundRect(cx - tw / 2, top, tw, nameH, 8); ctx.fill();
      ctx.globalAlpha = 1; ctx.strokeStyle = '#f1e4c8'; ctx.lineWidth = 1.5; ctx.stroke();
      if (em) ctx.drawImage(Icons.icon(em), cx - tw / 2 + 7, y - ES / 2, ES, ES);
      ctx.fillStyle = '#f6ecd4'; ctx.fillText(c.name, cx + (em ? (ES + 5) / 2 : 0), y + 1);
      // filas de mercancías
      let ry = top + nameH + 4;
      for (const [mark, ids, bg] of rows) {
        const w = rowW(ids.length), x0 = cx - w / 2;
        ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(x0, ry, w, IS + 4, 6); ctx.fill();
        ctx.strokeStyle = 'rgba(241,228,200,.7)'; ctx.lineWidth = 1; ctx.stroke();
        ctx.fillStyle = '#f6ecd4'; ctx.font = 'bold 10px Georgia'; ctx.fillText(mark, x0 + 9, ry + IS / 2 + 2.5);
        ids.forEach((id, k) => ctx.drawImage(Goods.icon(id), x0 + 16 + k * (IS + GAP), ry + 2, IS, IS));
        ry += IS + 7;
      }
      this.labelRects.push({ c, x0: left - 6, y0: top - 6, x1: left + bw + 6, y1: top + bh + 6 });
      if (c.port && c !== hidePortOf) {
        const [px, py] = toS(c.port[0], c.port[1]);
        ctx.fillStyle = 'rgba(20,30,40,.55)'; ctx.beginPath(); ctx.arc(px, py, 11, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f6ecd4'; ctx.font = 'bold 13px Georgia'; ctx.fillText('⚓', px, py + 1);
      }
    }
    ctx.restore();
  },


  // desplazamiento en pantalla (px) del centro de la etiqueta respecto al extremo del muelle en la
  // costa. Se prueban posiciones alrededor (hacia tierra, a los lados, arriba y abajo, y si no caben
  // más lejos en 12 direcciones) suponiendo el barco
  // atracado en cada amarradero con la cámara centrada en él, y se queda la que mejor cabe en la
  // zona libre sin tapar el barco. Se guarda por ciudad mientras no cambien pantalla, zoom ni tamaño.
  labelSide(c, z, VW, VH, bw, bh, safe) {
    const key = [VW, VH, z.toFixed(3), bw, bh, safe ? [safe.x0, safe.y0, safe.x1, safe.y1].join(',') : 0].join('|');
    const cache = this._labelSide || (this._labelSide = {});
    if (cache[c.id] && cache[c.id].key === key) return cache[c.id].off;
    const SE = ShipModel.SE, p = c.pier;
    let dx = (p.x1 - p.x0) * z, dy = (p.y1 - p.y0) * SE * z; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;   // hacia tierra
    const place = (ux, uy) => { const k = 12 + Math.abs(ux) * bw / 2 + Math.abs(uy) * bh / 2; return [ux * k, uy * k]; };
    // primero las 5 posiciones pegadas al muelle; si ninguna cabe, se prueban más lejos y en más
    // direcciones (cada 30°), siempre a la misma distancia fija del muelle
    const cands = [place(dx, dy), place(-dy, dx), place(dy, -dx), place(0, -1), place(0, 1)];
    for (const extra of [30, 70, 120, 180]) for (let a = 0; a < 12; a++) {
      const [px, py] = place(Math.cos(a * Math.PI / 6), Math.sin(a * Math.PI / 6)), m = Math.hypot(px, py) || 1;
      cands.push([px + px / m * extra, py + py / m * extra]);
    }
    let off = cands[0];
    if (safe && c.berths && c.berths.length) {
      const ship = { x0: VW / 2 - 75 * z, y0: VH / 2 - 105 * z, x1: VW / 2 + 75 * z, y1: VH / 2 + 45 * z };   // el barco, en el centro
      const score = ([ox, oy]) => Math.max(...c.berths.map(B => {
        const x = (p.x1 - B.x) * z + VW / 2 + ox, y = (p.y1 - B.y) * SE * z + VH / 2 + oy;
        const r = { x0: x - bw / 2, y0: y - bh / 2, x1: x + bw / 2, y1: y + bh / 2 };
        // salirse de la zona libre (quedar debajo de un botón) pesa mucho más que tapar un poco el barco
        let o = 10 * (Math.max(0, safe.x0 - r.x0) + Math.max(0, r.x1 - safe.x1) + Math.max(0, safe.y0 - r.y0) + Math.max(0, r.y1 - safe.y1));
        const w = Math.min(r.x1, ship.x1) - Math.max(r.x0, ship.x0), h = Math.min(r.y1, ship.y1) - Math.max(r.y0, ship.y0);
        if (w > 0 && h > 0) o += Math.min(w, h);
        return o;
      }));
      let bs = Infinity;
      // alejarse del muelle también cuenta un poco: mejor tapar un pelín algo que irse lejos
      const far = q => 0.3 * Math.max(0, Math.hypot(q[0], q[1]) - Math.hypot(cands[0][0], cands[0][1]) - 40);
      for (const q of cands) { const sc = score(q) + far(q); if (sc < bs - 0.5) { bs = sc; off = q; } if (bs <= 0) break; }
    }
    cache[c.id] = { key, off };
    return off;
  },

  // ¿se ha tocado la etiqueta de una ciudad? (coordenadas de pantalla)
  labelAt(x, y) {
    for (const r of this.labelRects || []) if (x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1) return r.c;
    return null;
  },
};

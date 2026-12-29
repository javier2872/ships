// El mercader: tu nombre y tu facción. Se eligen una sola vez, en la pantalla de inicio (ui/intro.js),
// y luego no se cambian (pedido por Javier, 2026-12-29).
// state.merchant: { name, faction } | null (aún sin elegir: partida nueva o de antes de esto)
import { BALANCE as B } from './balance.js';

const M = B.MERCHANT;

// un nombre escrito por el jugador: sin espacios de más y como mucho max letras ('' si no queda nada)
export const cleanName = (name, max = M.NAME_MAX) =>
  String(name ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
// facción con la que se puede jugar
export const openFaction = id => M.FACTIONS.some(f => f.id === id && f.open);
// un nombre fenicio al azar, distinto del de ahora (los dados de la pantalla de inicio)
export const randomMerchantName = (now = '', rand = Math.random) => {
  const pool = M.NAMES.filter(n => n !== now);
  return pool[Math.floor(rand() * pool.length) % pool.length];
};

export const MerchantMethods = {
  // elige el nombre y la facción → el nombre puesto, o '' si no vale o ya estaba elegido
  setMerchant(name, faction = M.FACTIONS[0].id) {
    const n = cleanName(name);
    if (this.merchant || !n || !openFaction(faction)) return '';
    this.merchant = { name: n, faction };
    this.changed();
    return n;
  },
  merchantName() {
    return this.merchant ? this.merchant.name : M.DEFAULT;
  },
};

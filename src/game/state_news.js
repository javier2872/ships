// Noticias que mueven los precios y rumores de piratas (métodos de GameState). Noticias: llegan cada cierto tiempo, cambian el
// precio de una mercancía en una ciudad mientras duran y se van solas. Qué noticia sale y su texto,
// en news.js; los números, en balance.js (NEWS).
import { BALANCE as B } from './balance.js';
import { makeNews, newsGap, newsText } from './news.js';
import { rumorNow, rumorText } from './rumors.js';
import { Missions } from './missions.js';

export const NewsMethods = {
  // tras cada paso de tiempo: quita las que se acabaron y trae las que tocan (también con el juego
  // cerrado; como mucho NEWS.MAX a la vez)
  newsStep() {
    const before = this.news.length;
    this.news = this.news.filter(n => n.end > this.t);
    let fresh = 0;
    while (this.t >= this.newsNext) {
      const n = this.news.length < B.NEWS.MAX ? makeNews(this.cities, this.news, this.newsNext, () => this.rand()) : null;
      if (n && n.end > this.t) {
        n.seq = ++this.newsSeq;
        this.news.push(n);
        fresh++;
      }
      this.newsNext += newsGap(() => this.rand()) * 60000;
    }
    if (fresh || this.news.length !== before) this.applyNews();
    return fresh;
  },
  // pone en cada mercado cuánto cambia el precio de cada mercancía por las noticias (Market.priceAt)
  applyNews() {
    for (const m of Object.values(this.markets)) for (const g of Object.values(m.goods)) g.news = 1;
    for (const n of this.news) {
      const g = this.markets[n.city] && this.markets[n.city].goods[n.good];
      if (g) g.news = n.k;
    }
  },
  // la noticia que toca a una mercancía en una ciudad (o null)
  newsFor(cityId, good) {
    return this.news.find(n => n.city === cityId && n.good === good) || null;
  },
  // las noticias de una ciudad (o todas), con su texto
  newsList(cityId = null) {
    return this.news.filter(n => !cityId || n.city === cityId).map(n => ({ ...n, text: newsText(n, this.cityName(n.city)) }));
  },
  // la última noticia que ha llegado (para el aviso de main.js)
  get latestNews() {
    const n = this.news.reduce((a, b) => (!a || b.seq > a.seq ? b : a), null);
    return n ? { ...n, text: newsText(n, this.cityName(n.city)) } : null;
  },

  // ---------------------------------------------------------------- rumores de piratas (rumors.js)
  // el rumor de este turno, con su texto (lo sepas o no)
  get rumor() {
    const r = rumorNow(this.t, this.cities);
    return { ...r, text: rumorText(r, this.cityName(r.city)) };
  },
  // el rumor de este turno si ya lo has oído (o null)
  get heardRumor() {
    return this.rumorHeard === Missions.slot(this.t) ? this.rumor : null;
  },
  // invitar a un vino al viejo marinero de la taberna: te cuenta el rumor (RUMORS.PRICE monedas;
  // si ya lo oíste en este turno, gratis). Devuelve el rumor o null si no tienes monedas
  hearRumor() {
    if (this.heardRumor) return this.heardRumor;
    if (this.money < B.RUMORS.PRICE) return null;
    this.money -= B.RUMORS.PRICE;
    this.rumorHeard = Missions.slot(this.t);
    this.changed();
    return this.heardRumor;
  },
  // la zona donde rondan los piratas ahora, si el rumor del turno es cierto: { x, y, r, arms } o null
  // (world/pirates.js la usa la hayas oído o no)
  pirateZone() {
    const r = rumorNow(this.t, this.cities);
    const c = r.real && this.cities.find(x => x.id === r.city);
    return c ? { x: c.port[0], y: c.port[1], r: B.RUMORS.R, arms: r.arms, city: c.id } : null;
  },
};

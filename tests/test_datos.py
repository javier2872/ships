"""Datos del juego: ciudades, mercancías y recetas (que todo lo que se necesita se produzca)."""
from helpers import check, open_page


def test_datos(b):
    print('\n[datos] mercancías, recetas y ciudades')
    pg = open_page(b)
    d = pg.evaluate("""() => {
      const { MAP, Goods } = window.__demo;
      const prod = new Set(MAP.cities.flatMap(c => c.trade.produce));
      return {
        ciudades: MAP.cities.map(c => c.id), n: Goods.ids.length, raw: Goods.ids.filter(Goods.isRaw).length,
        recetas: Goods.RECIPES, nombres: Object.fromEntries(Goods.ids.map(id => [id, Goods.name(id)])),
        idsMalos: MAP.cities.flatMap(c => [...c.trade.produce, ...c.trade.needs]).filter(id => !Goods.LIST[id]),
        sinFuente: [...new Set(MAP.cities.flatMap(c => c.trade.needs))].filter(n => !prod.has(n)),
        recetaSinFuente: Object.values(Goods.RECIPES).flat().filter(n => !prod.has(n)),
        carneCuero: MAP.cities.filter(c => c.trade.produce.includes('carne')).every(c => c.trade.produce.includes('cuero')),
        puertos: MAP.cities.filter(c => !c.port).map(c => c.id),
      }; }""")
    check('8 ciudades portuarias, de Biblos a Dor (sin Ushu)', sorted(d['ciudades']) == sorted(['tiro', 'sarepta', 'aczib', 'sidon', 'aco', 'berito', 'biblos', 'dor']), d['ciudades'])
    check('todas las ciudades tienen puerto', not d['puertos'], d['puertos'])
    check('17 mercancías (11 materias primas, con la púrpura y el cobre, + 6 elaboradas)', d['n'] == 17 and d['raw'] == 11, [d['n'], d['raw']])
    check('recetas', d['recetas'] == {'aceite': ['ceramica'], 'vino': ['ceramica'], 'telas': ['lana', 'purpura'],
                                      'herramientas': ['hierro', 'madera'], 'pescado': ['sal'], 'bronce': ['cobre']}, d['recetas'])
    check('nombres (Telas, Cerámica, Madera, Pescado salado)',
          d['nombres'].get('telas') == 'Telas' and d['nombres'].get('ceramica') == 'Cerámica'
          and d['nombres'].get('madera') == 'Madera' and d['nombres'].get('pescado') == 'Pescado salado', d['nombres'])
    check('todas las mercancías de las ciudades existen', not d['idsMalos'], d['idsMalos'])
    check('todo lo que necesita una ciudad lo produce otra', not d['sinFuente'], d['sinFuente'])
    check('todas las materias de las recetas se producen', not d['recetaSinFuente'], d['recetaSinFuente'])
    check('quien produce carne produce cuero', d['carneCuero'])
    r = pg.evaluate("() => { const M = window.__demo.MAP; return { prod: M.cities.filter(c => c.trade.produce.includes('purpura')).map(c => c.id).sort(), nec: M.cities.filter(c => c.trade.needs.includes('purpura')).map(c => c.id).sort() }; }")
    check('la púrpura la producen Tiro, Sidón, Sarepta y Dor y la necesitan Aco, Berito y Aczib', r == {'prod': ['dor', 'sarepta', 'sidon', 'tiro'], 'nec': ['aco', 'aczib', 'berito']}, r)
    check('sin errores de JavaScript', not pg.errors, pg.errors)
    pg.close()

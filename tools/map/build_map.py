"""
Genera el mapa de la costa de Fenicia (c. 350-333 a.C.) para el juego:
  - src/data/maps/fenicia.js   datos en coordenadas de mundo (tierra, isla de Tiro, ciudades)
  - docs/mapa_fenicia.svg mapa general con las ciudades

Costa: Natural Earth 10m (data/costa_fenicia_ne10m.json). Se corrige Tiro, que en esa época
era una isla (el istmo actual se formó tras el dique de Alejandro en el 332 a.C.).
Escala: 1 unidad de mundo = 10 m. Norte arriba.
"""
import json, math, os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
LON0, LON1, LAT0, LAT1 = 34.55, 35.75, 32.45, 34.25     # límites del mapa (de Dor a Biblos)
M_PER_U = 10.0
# la escala este-oeste se queda la del primer mapa (32,80-34,00° N) para que las x no cambien
KX = math.cos(math.radians((32.80 + 34.00) / 2)) * 111320 / M_PER_U
KY = 110950 / M_PER_U
W, H = round((LON1 - LON0) * KX), round((LAT1 - LAT0) * KY)
# versión del mapa: la 2 añade Biblos y Dor (34,25° N arriba en vez de 34,00°). Las partidas de la 1
# guardaban sus barcos fondeados en el mundo de entonces: hay que bajarlos SHIFT_Y (save.js)
MAP_VERSION = 2
SHIFT_Y = round((LAT1 - 34.00) * KY, 2)


def to_world(lon, lat):
    return [round((lon - LON0) * KX, 1), round((LAT1 - lat) * KY, 1)]


# ---------------------------------------------------------------- costa
coast = json.load(open(os.path.join(ROOT, "data", "costa_fenicia_ne10m.json"), encoding="utf-8"))["lonlat"]
# Tiro: quitar la península moderna (35.2097,33.2934 -> 35.1883,33.28 -> 35.2092,33.2546)
fixed = []
for lon, lat in coast:
    if (lon, lat) == (35.1883, 33.28):
        fixed += [[35.2150, 33.2815], [35.2172, 33.2700], [35.2140, 33.2600]]   # costa de tierra firme frente a la isla (antigua Ushu, sin puerto: no es ciudad del juego)
        continue
    fixed.append([lon, lat])
coast = fixed

# polígono de tierra: costa (norte -> sur) y se cierra por el este, fuera del mapa
land_ll = coast + [[LON1 + 0.3, coast[-1][1]], [LON1 + 0.3, coast[0][1]]]
land = [to_world(lon, lat) for lon, lat in land_ll]

# isla de Tiro. Las ciudades y la isla se EXAGERAN (~x4) para que se vean a la escala del barco
# (el barco mide 120 u = 1,2 km a esta escala); la costa sí es real.
tyre_c = (35.1600, 33.2722)
island = []
for k in range(28):
    a = 2 * math.pi * k / 28
    r = 1 + 0.07 * math.sin(3 * a) + 0.05 * math.cos(5 * a)
    island.append(to_world(tyre_c[0] + 0.034 * r * math.cos(a), tyre_c[1] + 0.022 * r * math.sin(a)))


def inside(pt, poly):
    x, y = pt; c = False
    for i in range(len(poly)):
        x1, y1 = poly[i]; x2, y2 = poly[i - 1]
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            c = not c
    return c


on_land = lambda p: inside(p, land) or inside(p, island)

# ---------------------------------------------------------------- ciudades
# (id, nombre, facción, ciudad lon/lat, puerto lon/lat, tamaño 1..3, descripción)
CITIES = [
    ("tiro", "Tiro", "fenicios", (35.1600, 33.2722), (35.1500, 33.3020), 3,
     "Reina del mar. Ciudad-isla, capital de la púrpura y madre de Cartago."),
    ("sarepta", "Sarepta", "fenicios", (35.2850, 33.4600), (35.2620, 33.4570), 1,
     "Pequeño puerto de alfareros y tintoreros, dependiente de Sidón."),
    ("aczib", "Aczib", "fenicios", (35.1080, 33.0480), (35.0880, 33.0490), 1,
     "Puerto fenicio al sur de Tiro, en la frontera con Israel."),
    ("sidon", "Sidón", "fenicios", (35.3760, 33.5610), (35.3530, 33.5660), 3,
     "La gran rival de Tiro: púrpura, pesca y astilleros."),
    ("aco", "Aco", "fenicios", (35.0770, 32.9230), (35.0560, 32.9200), 2,
     "Puerto en la bahía, puerta de las caravanas hacia Damasco."),
    ("berito", "Berito", "fenicios", (35.5050, 33.8950), (35.5060, 33.9100), 2,
     "Puerto del norte junto al cabo, entre Biblos y Sidón."),
    ("biblos", "Biblos", "fenicios", (35.6510, 34.1200), (35.6380, 34.1240), 2,
     "La más antigua de las ciudades fenicias: madera de cedro del Líbano y vino para Egipto."),
    ("dor", "Dor", "fenicios", (34.9220, 32.6100), (34.9080, 32.6140), 1,
     "Puerto del sur bajo Sidón (el Gran Rey se la dio): púrpura y salinas."),
]
FACTIONS = {"fenicios": {"nombre": "Fenicios", "color": "#7b2d8e"}}

# mercancías: lo que cada ciudad PRODUCE (barato) y lo que NECESITA (caro), según su historia
# y las cadenas de producción (src/data/goods.js, Goods.RECIPES): lo que necesita son las materias
# primas que le faltan para sus productos, más la comida
# (ver docs/bitacora_juego.md, "Las ciudades y sus mercancías"). Catálogo e iconos en src/data/goods.js
# 2026-12-26 (pedido por Javier: las materias estaban muy repartidas y había que cruzar todo el mapa;
# «que todas las ciudades puedan crecer y tengan los recursos a 55 km o menos»): cada cosa que
# necesita una ciudad la produce otra a 55 km o menos, y todas necesitan algo básico (nivel 1) para
# crecer siendo pueblos. Dor produce madera (robledales del Carmelo) y necesita trigo; Aco fabrica
# herramientas con su hierro; Sidón (su llanura costera) y Biblos producen trigo; Berito, lana y hierro
# de los montes del Líbano; Biblos necesita frutas; Aco ya no compra bronce ni Biblos telas
# (estaban a 77 y 67 km). Lo vigila improvements.test.mjs («mapa: … a 55 km o menos»).
# 2026-12-27: para crecer con dos cosas básicas desde el principio, Biblos y Aczib necesitan sal y
# Aco y Dor lana (Berito no puede: ya produce todo lo básico menos el trigo)
# 2027-01-01 (pedido por Javier: «parece que Sidón produce todo»): reparto nuevo. Cada ciudad
# empieza produciendo de 2 a 4 cosas (con su tamaño de partida, BALANCE.CITY_START) y como
# metrópolis de 4 a 6; Sidón, la metrópolis, vive del mar y de sus talleres (pescado, bronce, telas,
# púrpura) y compra lo demás. Siguen las reglas de antes: lo que necesita cada ciudad lo produce otra
# a 55 km o menos (también al empezar, con los tamaños de partida) y todas necesitan al menos dos
# cosas básicas para crecer (ahora también Berito, que antes solo necesitaba trigo).
GOODS = {
    "tiro":    {"produce": ["cobre", "aceite", "vino", "herramientas", "purpura"],          "needs": ["madera", "hierro", "trigo", "lana", "frutas", "bronce", "telas", "carne", "cuero"]},
    "sarepta": {"produce": ["lana", "madera", "ceramica", "vino"],                          "needs": ["frutas", "sal", "pescado", "herramientas", "bronce"]},
    "aczib":   {"produce": ["frutas", "madera", "carne", "cuero", "vino"],                  "needs": ["trigo", "sal", "pescado", "ceramica", "herramientas", "purpura"]},
    "sidon":   {"produce": ["pescado", "bronce", "telas", "purpura"],                       "needs": ["sal", "cobre", "lana", "madera", "trigo", "vino", "aceite"]},
    "aco":     {"produce": ["trigo", "hierro", "carne", "cuero", "herramientas"],           "needs": ["madera", "frutas", "lana", "sal", "aceite", "purpura"]},
    "berito":  {"produce": ["trigo", "sal", "cobre", "ceramica", "aceite", "herramientas"], "needs": ["madera", "frutas", "vino", "bronce", "telas"]},
    "biblos":  {"produce": ["madera", "frutas", "carne", "cuero", "vino"],                  "needs": ["trigo", "sal", "aceite", "herramientas"]},
    "dor":     {"produce": ["sal", "lana", "pescado", "purpura"],                           "needs": ["trigo", "madera", "hierro", "herramientas", "vino"]},
}
# vino y aceite: Sidón los compraba fuera (Ezequiel 27: Tiro recibía aceite de Judá e Israel y vino de
# Helbón por Damasco). El cobre llegaba sobre todo de Chipre, que aún no está en el mapa: aquí lo venden
# Tiro y Berito para el bronce de los metalistas de Sidón.
# Lo que produce y necesita cada ciudad es lo que tendrá como metrópolis: de pueblo solo tiene lo
# básico (src/game/city_level.js, Goods.TIER)

# comprobación: todo lo que se produce lo necesita alguna otra ciudad y todo lo que se necesita lo
# produce alguna otra (si no, habría mercancías que no se pueden vender o que no se pueden conseguir)
for g in sorted({x for c in GOODS.values() for x in c["produce"] + c["needs"]}):
    makers = [cid for cid, c in GOODS.items() if g in c["produce"]]
    buyers = [cid for cid, c in GOODS.items() if g in c["needs"]]
    if not buyers or not makers or set(makers + buyers) == set(makers) or set(makers + buyers) == set(buyers):
        raise SystemExit(f"mercancía {g}: la producen {makers or 'nadie'} y la necesitan {buyers or 'nadie'}")
    if set(makers) & set(buyers):
        raise SystemExit(f"mercancía {g}: {set(makers) & set(buyers)} la produce y la necesita a la vez")


FAME = {cid: size for cid, _n, _f, _c, _p, size, _d in CITIES}  # importancia histórica (solo para docs/mapa_fenicia.svg)
cities = []
for cid, name, fac, c, p, size, desc in CITIES:
    cw = to_world(*c)
    if not on_land(cw):
        raise SystemExit(f"{name}: la ciudad cae en el mar {c}")
    # trade: lo que producirá y necesitará cuando sea metrópolis (las ciudades crecen en la partida)
    item = {"id": cid, "name": name, "faction": fac, "x": cw[0], "y": cw[1], "desc": desc,
            "trade": {"produce": GOODS[cid]["produce"], "needs": GOODS[cid]["needs"]}}
    if p:
        pw = to_world(*p)
        if on_land(pw):
            raise SystemExit(f"{name}: el puerto cae en tierra {p}")
        item["port"] = pw
    cities.append(item)

# relieves conocidos (para el relieve procedural) y rótulos del mapa
RELIEFS = [{"name": "Monte Carmelo", "x": to_world(35.03, 32.80)[0], "y": to_world(35.03, 32.80)[1], "r": 900, "h": 0.95}]
LABELS = [{"text": "Montes del Líbano", "x": to_world(35.66, 33.72)[0], "y": to_world(35.66, 33.72)[1]},
          {"text": "Monte Carmelo", "x": to_world(35.09, 32.835)[0], "y": to_world(35.09, 32.835)[1]}]

data = {"name": "Costa de Fenicia", "version": MAP_VERSION, "shiftY": SHIFT_Y, "cityScale": 4, "reliefs": RELIEFS, "labels": LABELS, "era": "c. 350-333 a.C.", "w": W, "h": H, "metersPerUnit": M_PER_U,
        "land": land, "islands": [island], "cities": cities, "factions": FACTIONS,
        "start": {"x": to_world(35.150, 33.3080)[0], "y": to_world(35.150, 33.3080)[1], "heading": math.pi}}
js = ("// Generado por tools/map/build_map.py – no editar a mano.\n"
      "// Costa: Natural Earth 10m (dominio público). Escala 1 u = 10 m, norte arriba.\n"
      "export const MAP = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n")
open(os.path.join(ROOT, "src", "data", "maps", "fenicia.js"), "w", encoding="utf-8").write(js)

# ---------------------------------------------------------------- mapa SVG
S = 0.06                       # px por unidad
sw, sh = W * S, H * S
poly = lambda pts: " ".join(f"{x*S:.1f},{y*S:.1f}" for x, y in pts)
out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {sw+20:.0f} {sh+70:.0f}" width="{sw+20:.0f}" height="{sh+70:.0f}" font-family="Georgia,serif">',
       '<defs><linearGradient id="mar" x1="0" x2="1"><stop offset="0" stop-color="#1e6a92"/><stop offset="1" stop-color="#2f8ab5"/></linearGradient>',
       '<linearGradient id="tierra" x1="0" x2="1"><stop offset="0" stop-color="#9fb86a"/><stop offset=".55" stop-color="#8a9a5a"/><stop offset="1" stop-color="#6f6a48"/></linearGradient>',
       f'<clipPath id="c"><rect x="0" y="0" width="{sw:.0f}" height="{sh:.0f}"/></clipPath></defs>',
       f'<rect width="100%" height="100%" fill="#f1e4c8"/>',
       f'<text x="{(sw+20)/2:.0f}" y="26" text-anchor="middle" font-size="20" fill="#3e2410" font-weight="bold">Costa de Fenicia · c. 350-333 a.C.</text>',
       f'<g transform="translate(10,40)"><g clip-path="url(#c)">',
       f'<rect width="{sw:.0f}" height="{sh:.0f}" fill="url(#mar)"/>',
       f'<polygon points="{poly(land)}" fill="#a6d8de" stroke="#a6d8de" stroke-width="10" opacity=".45"/>',
       f'<polygon points="{poly(land)}" fill="url(#tierra)" stroke="#e3cf98" stroke-width="2.5"/>',
       f'<polygon points="{poly(island)}" fill="#cdbf98" stroke="#e3cf98" stroke-width="1.5"/>',
       '</g>']
for c in cities:
    x, y = c["x"] * S, c["y"] * S
    r = 3 + FAME[c["id"]] * 1.5
    if "port" in c:
        px, py = c["port"][0] * S, c["port"][1] * S
        out.append(f'<line x1="{x:.1f}" y1="{y:.1f}" x2="{px:.1f}" y2="{py:.1f}" stroke="#fff" stroke-width="1" stroke-dasharray="2 2"/>')
        out.append(f'<text x="{px:.1f}" y="{py+4:.1f}" text-anchor="middle" font-size="11" fill="#fff">⚓</text>')
    out.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r:.1f}" fill="#7b2d8e" stroke="#fff" stroke-width="1.5"/>')
    fs = 11 + FAME[c["id"]] * 2
    tx, ty, anc = {"tiro": (x - r - 4, y + 4, "end")}.get(c["id"], (x + r + 4, y + 4, "start"))
    out.append(f'<text x="{tx:.1f}" y="{ty:.1f}" text-anchor="{anc}" font-size="{fs}" fill="#2a1a0a" font-weight="bold" stroke="#f1e4c8" stroke-width="3" paint-order="stroke">{c["name"]}</text>')
# escala 20 km y norte
bar = 20000 / M_PER_U * S
out.append(f'<g transform="translate(14,{sh-18:.0f})"><rect width="{bar:.0f}" height="5" fill="#fff"/><rect width="{bar/2:.0f}" height="5" fill="#3e2410"/><text y="-4" font-size="11" fill="#fff">20 km</text></g>')
out.append(f'<g transform="translate({sw-28:.0f},30)"><polygon points="0,-18 6,4 0,0 -6,4" fill="#fff"/><text y="18" text-anchor="middle" font-size="12" fill="#fff" font-weight="bold">N</text></g>')
out.append('</g>')
out.append(f'<g transform="translate(10,{sh+56:.0f})" font-size="12" fill="#3e2410"><circle cx="6" cy="-4" r="5" fill="#7b2d8e"/><text x="16">Ciudades fenicias</text><text x="160">⚓ Puerto</text><text x="{sw:.0f}" text-anchor="end" font-size="10">Costa: Natural Earth (dominio público)</text></g>')
out.append('</svg>')
open(os.path.join(ROOT, "docs", "mapa_fenicia.svg"), "w", encoding="utf-8").write("\n".join(out))
print(f"mapa {W}x{H} u ({W*M_PER_U/1000:.0f} x {H*M_PER_U/1000:.0f} km), {len(land)} puntos de costa, {len(cities)} ciudades")

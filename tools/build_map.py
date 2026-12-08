"""
Genera el mapa de la costa de Fenicia (c. 800-600 a.C.) para el juego:
  - src/map_fenicia.js   datos en coordenadas de mundo (tierra, isla de Tiro, ciudades)
  - docs/mapa_fenicia.svg mapa general con las ciudades

Costa: Natural Earth 10m (data/costa_fenicia_ne10m.json). Se corrige Tiro, que en esa época
era una isla (el istmo actual se formó tras el dique de Alejandro en el 332 a.C.).
Escala: 1 unidad de mundo = 10 m. Norte arriba.
"""
import json, math, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LON0, LON1, LAT0, LAT1 = 34.55, 35.75, 32.80, 34.00     # límites del mapa
M_PER_U = 10.0
KX = math.cos(math.radians((LAT0 + LAT1) / 2)) * 111320 / M_PER_U
KY = 110950 / M_PER_U
W, H = round((LON1 - LON0) * KX), round((LAT1 - LAT0) * KY)


def to_world(lon, lat):
    return [round((lon - LON0) * KX, 1), round((LAT1 - lat) * KY, 1)]


# ---------------------------------------------------------------- costa
coast = json.load(open(os.path.join(ROOT, "data", "costa_fenicia_ne10m.json"), encoding="utf-8"))["lonlat"]
# Tiro: quitar la península moderna (35.2097,33.2934 -> 35.1883,33.28 -> 35.2092,33.2546)
fixed = []
for lon, lat in coast:
    if (lon, lat) == (35.1883, 33.28):
        fixed += [[35.2150, 33.2815], [35.2172, 33.2700], [35.2140, 33.2600]]   # costa de Ushu (tierra firme)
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
    ("ushu", "Ushu", "fenicios", (35.2290, 33.2690), None, 1,
     "Tiro de tierra firme: huertos, agua y talleres frente a la isla."),
    ("sarepta", "Sarepta", "fenicios", (35.2850, 33.4600), (35.2620, 33.4570), 1,
     "Pequeño puerto de alfareros y tintoreros, dependiente de Sidón."),
    ("aczib", "Aczib", "fenicios", (35.1080, 33.0480), (35.0880, 33.0490), 1,
     "Puerto fenicio al sur de Tiro, en la frontera con Israel."),
    ("sidon", "Sidón", "fenicios", (35.3760, 33.5610), (35.3530, 33.5660), 3,
     "La gran rival de Tiro: vidrio, púrpura y astilleros."),
    ("aco", "Aco", "fenicios", (35.0770, 32.9230), (35.0560, 32.9200), 2,
     "Puerto en la bahía, puerta de las caravanas hacia Damasco."),
    ("berito", "Berito", "fenicios", (35.5050, 33.8950), (35.5060, 33.9100), 2,
     "Puerto del norte junto al cabo, entre Biblos y Sidón."),
]
FACTIONS = {"fenicios": {"nombre": "Fenicios", "color": "#7b2d8e"}}

# mercancías: lo que cada ciudad PRODUCE (barato) y lo que NECESITA (caro), según su historia
# y las cadenas de producción (src/goods.js, Goods.RECIPES): lo que necesita son las materias
# primas que le faltan para sus productos, más la comida
# (ver docs/bitacora_juego.md, "Las ciudades y sus mercancías"). Catálogo e iconos en src/goods.js
GOODS = {
    "tiro":    {"produce": ["joyas", "tejidos"],                               "needs": ["plata", "marfil", "lana", "trigo"]},
    "ushu":    {"produce": ["trigo", "verduras", "lana"],                      "needs": ["herramientas"]},
    "sarepta": {"produce": ["ceramica", "aceite", "tejidos"],                  "needs": ["madera", "lana", "trigo"]},
    "aczib":   {"produce": ["ceramica", "aceite", "vino"],                     "needs": ["madera", "joyas"]},
    "sidon":   {"produce": ["plata", "tejidos", "herramientas", "vidrio"],     "needs": ["lana", "hierro", "madera", "trigo", "arena"]},
    "aco":     {"produce": ["trigo", "aceite", "hierro", "marfil", "arena"],   "needs": ["ceramica", "tejidos"]},
    "berito":  {"produce": ["madera", "vino"],                                 "needs": ["ceramica", "herramientas", "trigo"]},
}


cities = []
for cid, name, fac, c, p, size, desc in CITIES:
    cw = to_world(*c)
    if not on_land(cw):
        raise SystemExit(f"{name}: la ciudad cae en el mar {c}")
    item = {"id": cid, "name": name, "faction": fac, "x": cw[0], "y": cw[1], "size": size, "desc": desc,
            "produce": GOODS[cid]["produce"], "needs": GOODS[cid]["needs"]}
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

data = {"name": "Costa de Fenicia", "cityScale": 4, "reliefs": RELIEFS, "labels": LABELS, "era": "c. 800-600 a.C.", "w": W, "h": H, "metersPerUnit": M_PER_U,
        "land": land, "islands": [island], "cities": cities, "factions": FACTIONS,
        "start": {"x": to_world(35.150, 33.3080)[0], "y": to_world(35.150, 33.3080)[1], "heading": math.pi}}
js = ("// Generado por tools/build_map.py – no editar a mano.\n"
      "// Costa: Natural Earth 10m (dominio público). Escala 1 u = 10 m, norte arriba.\n"
      "const MAP = " + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n")
open(os.path.join(ROOT, "src", "map_fenicia.js"), "w", encoding="utf-8").write(js)

# ---------------------------------------------------------------- mapa SVG
S = 0.06                       # px por unidad
sw, sh = W * S, H * S
poly = lambda pts: " ".join(f"{x*S:.1f},{y*S:.1f}" for x, y in pts)
out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {sw+20:.0f} {sh+70:.0f}" width="{sw+20:.0f}" height="{sh+70:.0f}" font-family="Georgia,serif">',
       '<defs><linearGradient id="mar" x1="0" x2="1"><stop offset="0" stop-color="#1e6a92"/><stop offset="1" stop-color="#2f8ab5"/></linearGradient>',
       '<linearGradient id="tierra" x1="0" x2="1"><stop offset="0" stop-color="#9fb86a"/><stop offset=".55" stop-color="#8a9a5a"/><stop offset="1" stop-color="#6f6a48"/></linearGradient>',
       f'<clipPath id="c"><rect x="0" y="0" width="{sw:.0f}" height="{sh:.0f}"/></clipPath></defs>',
       f'<rect width="100%" height="100%" fill="#f1e4c8"/>',
       f'<text x="{(sw+20)/2:.0f}" y="26" text-anchor="middle" font-size="20" fill="#3e2410" font-weight="bold">Costa de Fenicia · c. 800-600 a.C.</text>',
       f'<g transform="translate(10,40)"><g clip-path="url(#c)">',
       f'<rect width="{sw:.0f}" height="{sh:.0f}" fill="url(#mar)"/>',
       f'<polygon points="{poly(land)}" fill="#a6d8de" stroke="#a6d8de" stroke-width="10" opacity=".45"/>',
       f'<polygon points="{poly(land)}" fill="url(#tierra)" stroke="#e3cf98" stroke-width="2.5"/>',
       f'<polygon points="{poly(island)}" fill="#cdbf98" stroke="#e3cf98" stroke-width="1.5"/>',
       '</g>']
for c in cities:
    x, y = c["x"] * S, c["y"] * S
    r = 3 + c["size"] * 1.5
    if "port" in c:
        px, py = c["port"][0] * S, c["port"][1] * S
        out.append(f'<line x1="{x:.1f}" y1="{y:.1f}" x2="{px:.1f}" y2="{py:.1f}" stroke="#fff" stroke-width="1" stroke-dasharray="2 2"/>')
        out.append(f'<text x="{px:.1f}" y="{py+4:.1f}" text-anchor="middle" font-size="11" fill="#fff">⚓</text>')
    out.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r:.1f}" fill="#7b2d8e" stroke="#fff" stroke-width="1.5"/>')
    fs = 11 + c["size"] * 2
    tx, ty, anc = {"tiro": (x - r - 4, y + 4, "end"), "ushu": (x + 2, y + r + 12, "start")}.get(c["id"], (x + r + 4, y + 4, "start"))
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

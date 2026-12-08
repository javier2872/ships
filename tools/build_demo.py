"""Junta los módulos de src/ en una demo autocontenida: demo/demo_barco_fenicio.html"""
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ORDER = ["noise.js", "wind.js", "goods.js", "map_fenicia.js", "ship3d.js", "ship.js", "land.js", "sea.js", "compass.js", "regionmap.js", "ui.js", "main.js"]

src = "\n\n".join(f"// ===== src/{name} =====\n" + open(os.path.join(ROOT, "src", name), encoding="utf-8").read() for name in ORDER)
tpl = open(os.path.join(ROOT, "tools", "demo_template.html"), encoding="utf-8").read()
out = os.path.join(ROOT, "demo", "demo_barco_fenicio.html")
open(out, "w", encoding="utf-8").write(tpl.replace("/*__SRC__*/", src))
print("demo generada:", out)

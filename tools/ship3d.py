"""
Barco fenicio modelado en 3D sencillo y proyectado con cámara oblicua
(estilo Patrician: vista alta inclinada) para generar sprites SVG en N direcciones.

Coordenadas del barco: x = eslora (proa +x), y = manga (babor +y), z = altura (agua z=0).
"""
import math, json, base64

ELEV = math.radians(48)          # inclinación de la cámara (90 = cenital)
LIGHT = (-0.45, -0.35, 0.82)     # luz fija en pantalla (arriba-izquierda)
L = 60.0                         # semieslora
W = 17.0                         # semimanga máxima

WOOD = (150, 98, 52)
WOOD_IN = (190, 140, 88)
DECK = (190, 145, 92)
RED = (178, 50, 42)
CREAM = (241, 228, 200)
SAILRED = (184, 56, 46)
DARK = "#3e2410"


def norm(v):
    l = math.sqrt(sum(c * c for c in v)) or 1
    return tuple(c / l for c in v)


def cross(a, b):
    return (a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0])


def sub(a, b):
    return tuple(x - y for x, y in zip(a, b))


def dot(a, b):
    return sum(x * y for x, y in zip(a, b))


def rgb(c, k=1.0):
    return "#%02x%02x%02x" % tuple(max(0, min(255, int(v * k))) for v in c)


def half_w(x):
    t = min(1.0, abs(x) / L)
    return W * max(0.0, 1 - t ** 2.3) ** 0.65


def zg(x):           # altura de la borda (arrufo)
    return 12 + 7 * (abs(x) / L) ** 3


class Scene:
    def __init__(self, heading_deg):
        self.h = math.radians(heading_deg)
        self.items = []
        lx, ly, lz = LIGHT
        self.light = norm((lx, ly, lz))
        # hacia la cámara en coordenadas de mundo
        self.cam = (0.0, -math.cos(ELEV), math.sin(ELEV))

    # mundo = barco rotado por el rumbo
    def world(self, p):
        x, y, z = p
        c, s = math.cos(self.h), math.sin(self.h)
        return (x * c - y * s, x * s + y * c, z)

    def proj(self, p):
        X, Y, Z = self.world(p)
        sx = X
        sy = -(Y * math.sin(ELEV) + Z * math.cos(ELEV))
        depth = Y * math.cos(ELEV) - Z * math.sin(ELEV)   # mayor = más lejos
        return sx, sy, depth

    def normal_w(self, pts):
        a, b, c = (self.world(p) for p in pts[:3])
        return norm(cross(sub(b, a), sub(c, a)))

    def shade(self, n, two_sided=False):
        d = dot(n, self.light)
        if two_sided:
            d = abs(d)
        return 0.62 + 0.45 * max(0.0, d)

    def poly(self, pts, color, cull=False, two_sided=False, stroke=None, sw=0.5, bias=0.0, flat=False, opacity=None):
        n = self.normal_w(pts)
        facing = dot(n, self.cam)
        if cull and facing <= 0:
            return
        if two_sided and facing < 0:
            n = tuple(-c for c in n)
        k = 1.0 if flat else self.shade(n, two_sided)
        P = [self.proj(p) for p in pts]
        depth = sum(p[2] for p in P) / len(P) + bias
        fill = rgb(color, k) if isinstance(color, tuple) else color
        st = stroke if stroke else fill
        op = f' opacity="{opacity}"' if opacity is not None else ""
        d = "M" + " L".join(f"{x:.2f},{y:.2f}" for x, y, _ in P) + " Z"
        self.items.append((depth, f'<path d="{d}" fill="{fill}" stroke="{st}" stroke-width="{sw}" stroke-linejoin="round"{op}/>'))

    def line(self, a, b, color, w, bias=0.0, cap="round", opacity=None):
        A, B = self.proj(a), self.proj(b)
        op = f' opacity="{opacity}"' if opacity is not None else ""
        self.items.append(((A[2] + B[2]) / 2 + bias,
                           f'<line x1="{A[0]:.2f}" y1="{A[1]:.2f}" x2="{B[0]:.2f}" y2="{B[1]:.2f}" stroke="{color}" stroke-width="{w}" stroke-linecap="{cap}"{op}/>'))

    def polyline(self, pts, color, w, bias=0.0):
        for a, b in zip(pts, pts[1:]):
            self.line(a, b, color, w, bias)

    def disc(self, center, nrm, r, color, ring=None, rx=None, ry=None, cull=True, bias=0.0, pupil=None):
        """Disco plano (escudo / ojo) orientado según nrm."""
        nrm = norm(nrm)
        u = norm(cross((0, 0, 1), nrm)) if abs(nrm[2]) < 0.95 else (1, 0, 0)
        v = cross(nrm, u)
        rx = rx or r
        ry = ry or r
        pts = []
        for i in range(16):
            a = 2 * math.pi * i / 16
            pts.append(tuple(center[j] + u[j] * rx * math.cos(a) + v[j] * ry * math.sin(a) for j in range(3)))
        nw = norm(self.world(nrm))
        if cull and dot(nw, self.cam) <= 0.05:
            return
        k = self.shade(nw)
        P = [self.proj(p) for p in pts]
        depth = sum(p[2] for p in P) / len(P) + bias
        d = "M" + " L".join(f"{x:.2f},{y:.2f}" for x, y, _ in P) + " Z"
        out = f'<path d="{d}" fill="{rgb(color, k)}" stroke="{ring or DARK}" stroke-width=".6"/>'
        if pupil:
            pc = self.proj(tuple(center[j] + u[j] * rx * 0.15 for j in range(3)))
            out += f'<circle cx="{pc[0]:.2f}" cy="{pc[1]:.2f}" r="{pupil}" fill="#1a0f06"/>'
        else:
            cc = self.proj(center)
            out += f'<circle cx="{cc[0]:.2f}" cy="{cc[1]:.2f}" r="{r*0.28:.2f}" fill="{DARK}"/>'
        self.items.append((depth, out))

    def svg_body(self):
        return "\n".join(s for _, s in sorted(self.items, key=lambda t: -t[0]))


def stations(n=22):
    return [-L * math.cos(math.pi * i / n) for i in range(n + 1)]


def build(heading):
    S = Scene(heading)
    xs = stations()
    under = []  # elementos de agua (siempre debajo)
    submerged = []

    # --- agua: sombra, espuma de la línea de flotación, ola de proa y estela
    wl = [(x, 0.78 * half_w(x) + 1.8, 0) for x in xs] + [(x, -(0.78 * half_w(x) + 1.8), 0) for x in reversed(xs)]
    P = [S.proj(p) for p in wl]
    under.append(f'<path d="M' + " L".join(f"{x:.2f},{y:.2f}" for x, y, _ in P) + ' Z" fill="#0b2a44" opacity=".28"/>')
    under.append(f'<path d="M' + " L".join(f"{x:.2f},{y:.2f}" for x, y, _ in P) + ' Z" fill="none" stroke="#ffffff" stroke-width="2.6" opacity=".28"/>')
    for sgn in (1, -1):
        bw = [(L + 2, 0, 0), (L - 14, sgn * (half_w(L - 14) + 6), 0), (L - 34, sgn * (half_w(L - 34) + 12), 0)]
        Pb = [S.proj(p) for p in bw]
        under.append(f'<path d="M{Pb[0][0]:.2f},{Pb[0][1]:.2f} Q{Pb[1][0]:.2f},{Pb[1][1]:.2f} {Pb[2][0]:.2f},{Pb[2][1]:.2f}" fill="none" stroke="#fff" stroke-width="1.6" opacity=".7" stroke-linecap="round"/>')
        wk = [(-L + 2, sgn * 3, 0), (-L - 12, sgn * 7, 0), (-L - 26, sgn * 12, 0)]
        Pw = [S.proj(p) for p in wk]
        under.append(f'<path d="M{Pw[0][0]:.2f},{Pw[0][1]:.2f} Q{Pw[1][0]:.2f},{Pw[1][1]:.2f} {Pw[2][0]:.2f},{Pw[2][1]:.2f}" fill="none" stroke="#fff" stroke-width="1.2" opacity=".45" stroke-dasharray="5 4" stroke-linecap="round"/>')

    # --- casco
    for a, b in zip(xs, xs[1:]):
        wa, wb = half_w(a), half_w(b)
        ga, gb = zg(a), zg(b)
        for s in (1, -1):
            top_a, top_b = (a, s * wa, ga), (b, s * wb, gb)
            band_a, band_b = (a, s * wa * 0.96, ga - 3), (b, s * wb * 0.96, gb - 3)
            bot_a, bot_b = (a, s * wa * 0.78, 0), (b, s * wb * 0.78, 0)
            order = (lambda q: q) if s == 1 else (lambda q: q[::-1])
            # obra viva (sumergida): tintada de agua, va en la capa inferior
            sub_a, sub_b = (a, s * wa * 0.5, -6), (b, s * wb * 0.5, -6)
            subq = [sub_a, sub_b, bot_b, bot_a] if s == -1 else [sub_a, sub_b, bot_b, bot_a][::-1]
            n = S.normal_w(subq)
            if dot(n, S.cam) > 0:
                P = [S.proj(p) for p in subq]
                submerged.append((sum(p[2] for p in P) / 4, '<path d="M' + " L".join(f"{x:.2f},{y:.2f}" for x, y, _ in P) + '" fill="#2f5d6e" stroke="#2f5d6e" stroke-width=".5" opacity=".55"/>'))
                # espuma en el contacto casco-agua (solo en el costado visible)
                S.line((a, s * wa * 0.78, 0.2), (b, s * wb * 0.78, 0.2), "#ffffff", 1.6, bias=-0.4, opacity=.8)
                # línea de agua húmeda/oscura justo encima
                S.line((a, s * wa * 0.8, 1.2), (b, s * wb * 0.8, 1.2), "#3b2a1c", 1.4, bias=-0.35, opacity=.45)
            # exterior (franja roja + madera)
            S.poly(order([band_a, band_b, top_b, top_a])[::-1] if s == 1 else [band_a, band_b, top_b, top_a], RED, cull=True)
            S.poly(order([bot_a, bot_b, band_b, band_a])[::-1] if s == 1 else [bot_a, bot_b, band_b, band_a], WOOD, cull=True)
            # interior de la borda
            dk_a, dk_b = (a, s * wa * 0.88, ga - 3.2), (b, s * wb * 0.88, gb - 3.2)
            S.poly([top_a, top_b, dk_b, dk_a] if s == 1 else [top_a, top_b, dk_b, dk_a][::-1], WOOD_IN, cull=True)
            # regala (canto superior)
            S.line(top_a, top_b, "#5a3518", 1.4, bias=-0.3)
        # cubierta
        S.poly([(a, -wa * 0.88, zg(a) - 3.2), (b, -wb * 0.88, zg(b) - 3.2), (b, wb * 0.88, zg(b) - 3.2), (a, wa * 0.88, zg(a) - 3.2)],
               DECK, two_sided=True, bias=0.5)
        for f in (-0.55, -0.2, 0.2, 0.55):
            S.line((a, f * wa, zg(a) - 3.15), (b, f * wb, zg(b) - 3.15), "#9c6c3c", 0.5, bias=0.2)

    # bancos de remeros
    for x in range(-36, 40, 12):
        w = half_w(x) * 0.86
        S.line((x, -w, zg(x) - 2.6), (x, w, zg(x) - 2.6), "#7a4a22", 1.6, bias=0.1)

    # --- escudos en la borda
    for i, x in enumerate(range(-40, 46, 9)):
        for s in (1, -1):
            w = half_w(x)
            c = (x, s * (w + 0.4), zg(x) - 0.6)
            S.disc(c, (0, s, 0.25), 3.1, (217, 180, 74) if i % 2 == 0 else (47, 95, 138), bias=-0.6)

    # --- ojos de proa
    for s in (1, -1):
        x = 49
        S.disc((x, s * (half_w(x) * 0.9 + 0.3), 4.8), (0.25, s, 0.1), 0, (243, 234, 210), rx=3.2, ry=1.5, bias=-0.6, pupil=0.8)

    # --- remos
    for x in range(-36, 40, 12):
        for s in (1, -1):
            w = half_w(x)
            a = (x, s * w * 0.97, zg(x) - 2.2)
            b0 = (x - 9, s * (w + 25), -3.5)
            t = a[2] / (a[2] - b0[2])
            b = tuple(a[i] + (b0[i] - a[i]) * t for i in range(3))   # punto donde entra al agua
            S.line(a, b, "#4a2c12", 1.5, bias=-0.2)
            P0, P1 = S.proj(b), S.proj(b0)
            submerged.append((P1[2], f'<line x1="{P0[0]:.2f}" y1="{P0[1]:.2f}" x2="{P1[0]:.2f}" y2="{P1[1]:.2f}" stroke="#2f5d6e" stroke-width="1.5" opacity=".6"/>'))
            S.disc(b, (0, 0, 1), 2.2, (255, 255, 255), ring="#ffffff", cull=False, bias=-0.15, pupil=0.01) if False else None
            Pc = S.proj(b)
            under.append(f'<ellipse cx="{Pc[0]:.2f}" cy="{Pc[1]:.2f}" rx="2.3" ry="{2.3*math.sin(ELEV):.2f}" fill="none" stroke="#fff" stroke-width=".7" opacity=".5"/>')
            continue
            S.disc(b, (0, 0, 1), 0, (122, 74, 34), rx=3.6, ry=1.3, cull=False, bias=-0.2, pupil=None) if False else None
            bl = [(b[0] - 1, b[1] - s * 0.5, b[2]), (b[0] + 1.6, b[1] + s * 4, b[2]), (b[0] - 0.6, b[1] + s * 4.5, b[2]), (b[0] - 2.4, b[1], b[2])]
            S.poly(bl, (122, 74, 34), two_sided=True, stroke="#4a2c12", sw=0.5, bias=-0.25)

    # --- timones (dos, a popa)
    for s in (1, -1):
        a = (-48, s * (half_w(-48) + 0.8), zg(-48) + 3)
        b = (-63, s * (half_w(-48) + 5), -1)
        S.line(a, b, "#5a3518", 2.3, bias=-0.4)
        m = tuple(a[i] + (b[i] - a[i]) * 0.75 for i in range(3))
        bl = [m, (b[0] - 1, b[1], b[2] + 0.5), (b[0] + 1.5, b[1] + s * 0.5, b[2] - 0.5), (m[0] + 2.5, m[1], m[2])]
        S.poly(bl, (122, 74, 34), two_sided=True, stroke="#4a2c12", sw=0.5, bias=-0.45)

    # --- roda (proa) con cabeza de caballo
    stem = [(L - 1, 0, zg(L)), (L + 3, 0, 19), (L + 5, 0, 24)]
    S.polyline(stem, "#7a4a22", 3.6, bias=-0.2)
    hx, hz = L + 5, 24
    prof = [(-2, -2), (-2.5, 4), (-0.5, 8), (3, 10.5), (7.5, 10), (11.5, 7.5), (12.5, 5.5), (10, 4.8), (6.5, 5.2), (3.5, 2.5), (3, -2)]
    prof = [(hx + px * 0.95, hz + pz * 0.95) for px, pz in prof]
    T = 2.0
    for s in (1, -1):
        pts = [(px, s * T, pz) for px, pz in prof]
        S.poly(pts if s == 1 else pts[::-1], (155, 101, 51), cull=True, stroke=DARK, sw=0.6, bias=-0.5)
        # ojo del caballo
        ex, ez = hx + 6.2, hz + 7.8
        S.disc((ex, s * (T + 0.05), ez), (0, s, 0), 0.9, (26, 15, 6), cull=True, bias=-0.7, pupil=0.4)
    for p, q in zip(prof, prof[1:] + prof[:1]):
        quad = [(p[0], T, p[1]), (q[0], T, q[1]), (q[0], -T, q[1]), (p[0], -T, p[1])]
        S.poly(quad, (130, 84, 42), cull=True, bias=-0.45)
    # orejas
    for s in (1, -1):
        e = [(hx + 1.0, s * 1.2, hz + 8.5), (hx + 1.8, s * 1.2, hz + 13.5), (hx + 3.4, s * 1.2, hz + 9.2)]
        S.poly(e, (122, 74, 34), two_sided=True, stroke=DARK, sw=0.5, bias=-0.6)

    # --- codaste (popa) en voluta
    curl = [(-L + 1, 0, zg(L)), (-L - 4, 0, 21), (-L - 5, 0, 27), (-L - 2, 0, 31), (-L + 2, 0, 30.5), (-L + 2.5, 0, 27.5), (-L + 0.5, 0, 26.5)]
    S.polyline(curl, "#7a4a22", 3.6, bias=-0.2)

    # --- mástil
    mx = 4
    zs = [6 + i * 11 for i in range(7)]
    for a, b in zip(zs, zs[1:]):
        S.line((mx, 0, a), (mx, 0, b), "#6b4220", 3.2, bias=0)
    # cofa (troncocono de 8 lados)
    ring = lambda r, z: [(mx + r * math.cos(2 * math.pi * i / 8), r * math.sin(2 * math.pi * i / 8), z) for i in range(8)]
    lo, hi = ring(3.4, 69), ring(4.6, 76)
    for i in range(8):
        j = (i + 1) % 8
        S.poly([lo[i], lo[j], hi[j], hi[i]], (138, 90, 43), cull=True, stroke="#4a2c12", sw=0.4, bias=-0.1)
    S.poly(hi[::-1], (70, 42, 18), cull=True, bias=0.3)

    # --- verga y vela (cuadrada, a rayas, hinchada hacia proa)
    yx = mx + 2.2
    ys = [-34 + i * (68 / 10) for i in range(11)]
    for a, b in zip(ys, ys[1:]):
        za = 63 + 1.5 * (a / 34) ** 2
        zb = 63 + 1.5 * (b / 34) ** 2
        S.line((yx, a, za), (yx, b, zb), "#5a3518", 2.4, bias=-0.15)
    NC, NR = 14, 5
    top, bottom, half = 62.5, 24, 31
    B = 11

    def sp(i, j):
        u = i / NC
        v = j / NR
        y = -half + 2 * half * u
        z = top - (top - bottom) * v
        x = yx + 0.6 + B * math.sin(math.pi * u) * math.sin(math.pi * (0.15 + 0.75 * v))
        return (x, y, z)

    for i in range(NC):
        col = SAILRED if i % 2 == 0 else CREAM
        for j in range(NR):
            S.poly([sp(i, j), sp(i + 1, j), sp(i + 1, j + 1), sp(i, j + 1)], col, two_sided=True, sw=0.6, bias=0)
    # bordes de la vela
    for i in range(NC):
        S.line(sp(i, NR), sp(i + 1, NR), "#4a2c12", 0.9, bias=-0.05)
    for j in range(NR):
        S.line(sp(0, j), sp(0, j + 1), "#4a2c12", 0.9, bias=-0.05)
        S.line(sp(NC, j), sp(NC, j + 1), "#4a2c12", 0.9, bias=-0.05)

    # --- jarcia
    rope = "#2e1f12"
    S.line((mx, 0, 70), (L + 3, 0, 19), rope, 0.6, bias=-0.1)
    S.line((mx, 0, 70), (-L - 3, 0, 22), rope, 0.6, bias=-0.1)
    for s in (1, -1):
        S.line(sp(0 if s < 0 else NC, NR), (-14, s * half_w(-14), zg(-14)), rope, 0.6, bias=-0.1)
        S.line((yx, s * 34, 64.5), (mx + 1, s * half_w(mx) * 0.95, zg(mx)), rope, 0.5, bias=-0.1)

    sub_svg = "\n".join(x for _, x in sorted(submerged, key=lambda t: -t[0]))
    return under[0] + "\n" + sub_svg + "\n" + "\n".join(under[1:]) + "\n" + S.svg_body()


DIRS = [  # (nombre, rumbo en grados: 0 = derecha, 90 = arriba)
    ("derecha", 0), ("arriba_derecha", 45), ("arriba", 90), ("arriba_izquierda", 135),
    ("izquierda", 180), ("abajo_izquierda", 225), ("abajo", 270), ("abajo_derecha", 315),
]

VB = "-100 -125 200 200"   # mismo viewBox para todos: el centro del barco en el agua es (0,0)


def svg_for(heading):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{VB}" width="250" height="250">\n'
            f'{build(heading)}\n</svg>\n')


if __name__ == "__main__":
    import os
    ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    OUT = os.path.join(ROOT, "assets", "ships", "fenicio")
    os.makedirs(OUT, exist_ok=True)
    uris = {}
    for k in range(16):
        h = k * 22.5
        s = svg_for(h)
        open(f"{OUT}/barco_fenicio_{k:02d}_{int(h*10):04d}.svg", "w").write(s)
    # 16 direcciones extra para la demo (giro más suave)
    uris16 = {}
    for k in range(16):
        uris16[str(k)] = "data:image/svg+xml;base64," + base64.b64encode(svg_for(k * 22.5).encode()).decode()
    html = open(os.path.join(ROOT, "tools", "demo2_template.html")).read().replace("__SPRITES16__", json.dumps(uris16))
    open(os.path.join(ROOT, "demo", "demo_barco_fenicio.html"), "w").write(html)
    print("ok")

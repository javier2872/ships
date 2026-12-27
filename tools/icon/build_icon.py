"""Icono del juego (elegido por Javier el 2026-12-26: opción E1): un gaulo fenicio con la vela a
rayas púrpura delante de un sol que es una moneda de plata con un delfín sobre las olas acuñado,
como en los siclos de Tiro.

Dibuja el icono en SVG y lo pasa a PNG con el Chromium de Playwright (el mismo de las pruebas del
navegador, así no hace falta otra dependencia). Escribe en mobile/res/ lo que GitHub copia encima de
los iconos que trae Capacitor (.github/workflows/android.yml):
  - mipmap-*/ic_launcher.png y ic_launcher_round.png: el icono entero (Android de antes de la 8)
  - mipmap-*/ic_launcher_background.png: el cielo (capa de fondo del icono adaptable)
  - mipmap-*/ic_launcher_foreground.png: la moneda, el mar y el barco, más pequeños (capa de delante),
    para que quepan en la parte que se ve cuando el móvil recorta el icono en círculo o en otra forma
  - mipmap-anydpi-v26/ic_launcher.xml y ic_launcher_round.xml: las dos capas
y en docs/img/icono.svg el dibujo. Uso: npm run icon
"""
import math
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
RES = ROOT / 'mobile' / 'res'
# tamaño en px por densidad: el icono de antes (48 dp) y las capas del adaptable (108 dp)
DENSITIES = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
# capa de delante: el móvil enseña el 66 % del centro (72 de 108 dp); lo importante va dentro
FRONT_K = 0.75

# plata: sombra, luz, cara, figura y canto
SH, HI, FACE, FIG, RIM = '#5d646e', '#ffffff', '#cfd5dc', '#b4bcc6', '#878f9a'


def emboss(path, width=0):
    """Una figura en relieve en el mismo metal: sombra abajo a la derecha y luz arriba a la izquierda."""
    def layer(dx, dy, color, opacity):
        paint = f'stroke="{color}" stroke-width="{width}" fill="none" stroke-linecap="round"' if width else f'fill="{color}"'
        return f'<path d="{path}" transform="translate({dx},{dy})" {paint} opacity="{opacity}"/>'
    return layer(2.5, 3, SH, 0.75) + layer(-1.5, -2, HI, 0.9) + layer(0, 0, FIG, 1)


# el delfín sobre dos olas, dibujado alrededor de (256, 156)
DOLPHIN = (emboss('M170 170 C200 120 280 105 330 128 C345 120 360 116 372 120 C362 128 356 136 352 146 '
                  'C368 160 372 178 362 196 C352 180 340 170 326 166 C290 182 240 186 200 178 L184 196 L176 176 '
                  'C168 176 164 174 170 170 Z')
           + emboss('M342 132 a4 4 0 1 0 0.1 0', 4)
           + emboss('M160 214 q24 -14 48 0 t48 0 t48 0 t48 0 M176 236 q20 -12 40 0 t40 0 t40 0 t40 0', 5))


def coin(cx, cy, r):
    """La moneda de plata hecha sol: resplandor, canto, cara, gráfila de puntos y el delfín."""
    dots = ''.join(f'<circle cx="{cx + r * 0.86 * math.cos(i * math.pi / 18):.1f}" '
                   f'cy="{cy + r * 0.86 * math.sin(i * math.pi / 18):.1f}" r="{r * 0.03:.1f}" fill="{RIM}"/>'
                   for i in range(36))
    return (f'<circle cx="{cx}" cy="{cy}" r="{r * 1.25}" fill="#fff6e8" opacity="0.30"/>'
            f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{RIM}"/><circle cx="{cx}" cy="{cy}" r="{r * 0.94}" fill="{FACE}"/>'
            f'<circle cx="{cx - r * 0.3}" cy="{cy - r * 0.35}" r="{r * 0.5}" fill="#ffffff" opacity="0.25"/>{dots}'
            f'<g transform="translate({cx},{cy}) scale({r / 210:.3f}) translate(-256,-156)">{DOLPHIN}</g>')


def ship(cx=256, base=318):
    """El gaulo: casco curvo con la cabeza de caballo en la proa y la vela cuadra a rayas púrpura."""
    return f'''
      <line x1="{cx}" y1="{base-10}" x2="{cx}" y2="{base-215}" stroke="#5a3a1c" stroke-width="10" stroke-linecap="round"/>
      <line x1="{cx-110}" y1="{base-205}" x2="{cx+110}" y2="{base-205}" stroke="#5a3a1c" stroke-width="9" stroke-linecap="round"/>
      <path d="M{cx-104} {base-200} Q{cx} {base-180} {cx+104} {base-200} L{cx+96} {base-70} Q{cx} {base-46} {cx-96} {base-70} Z" fill="#f4e6c4" stroke="#8a6a3a" stroke-width="4"/>
      <path d="M{cx-70} {base-195} L{cx-66} {base-62} M{cx} {base-188} L{cx} {base-56} M{cx+70} {base-195} L{cx+66} {base-62}" stroke="#7b2d8e" stroke-width="20"/>
      <path d="M{cx-175} {base-30} Q{cx-150} {base+40} {cx} {base+42} Q{cx+150} {base+40} {cx+178} {base-40} L{cx+150} {base-12} L{cx-150} {base-12} Z" fill="#8b5a2b" stroke="#4a2e14" stroke-width="5"/>
      <path d="M{cx-160} {base+2} Q{cx} {base+22} {cx+160} {base-6}" stroke="#c48a4a" stroke-width="7" fill="none"/>
      <path d="M{cx+170} {base-36} Q{cx+200} {base-90} {cx+186} {base-118} q16 -6 26 10 q-12 4 -16 14 q-6 30 -24 58 Z" fill="#8b5a2b" stroke="#4a2e14" stroke-width="5"/>
      <circle cx="{cx+200}" cy="{base-110}" r="4" fill="#2a1a0a"/>
      <path d="M{cx-176} {base-32} Q{cx-200} {base-60} {cx-188} {base-90}" stroke="#4a2e14" stroke-width="9" fill="none" stroke-linecap="round"/>'''


def waves(y):
    return (f'<path d="M0 {y} q32 -18 64 0 t64 0 t64 0 t64 0 t64 0 t64 0 t64 0 t64 0 V512 H0 Z" fill="#1f5f8b"/>'
            f'<path d="M0 {y+28} q32 -14 64 0 t64 0 t64 0 t64 0 t64 0 t64 0 t64 0 t64 0 V512 H0 Z" fill="#174a6e"/>')


SKY = ('<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9935a"/>'
       '<stop offset="1" stop-color="#b24d5c"/></linearGradient></defs><rect width="512" height="512" fill="url(#s)"/>')
# la moneda arriba y entera; el barco, más pequeño, delante de su borde de abajo
FRONT = coin(256, 196, 160) + waves(392) + f'<g transform="translate(256,390) scale(0.62) translate(-256,-318)">{ship()}</g>'


def svg(body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">{body}</svg>'


LAYERS = {
    'ic_launcher': svg(SKY + FRONT),
    'ic_launcher_background': svg(SKY),
    'ic_launcher_foreground': svg(f'<g transform="translate(256,256) scale({FRONT_K}) translate(-256,-256)">{FRONT}</g>'),
}
ADAPTIVE = '''<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
</adaptive-icon>
'''


def render(page, markup, px, round_mask=False):
    """El SVG a un PNG de px × px con fondo transparente (redondo para ic_launcher_round)."""
    clip = 'border-radius:50%;overflow:hidden;' if round_mask else ''
    page.set_viewport_size({'width': px, 'height': px})
    # solo la etiqueta <svg> (el rectángulo del cielo también mide 512 y no hay que tocarlo)
    sized = markup.replace('viewBox="0 0 512 512" width="512" height="512"', f'viewBox="0 0 512 512" width="{px}" height="{px}"', 1)
    page.set_content(f'<html><body style="margin:0;background:transparent"><div style="width:{px}px;height:{px}px;{clip}">'
                     f'{sized}</div></body></html>')
    return page.screenshot(omit_background=True, clip={'x': 0, 'y': 0, 'width': px, 'height': px})


def main():
    (ROOT / 'docs' / 'img').mkdir(parents=True, exist_ok=True)
    (ROOT / 'docs' / 'img' / 'icono.svg').write_text(LAYERS['ic_launcher'])
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page()
        for name, k in DENSITIES.items():
            folder = RES / f'mipmap-{name}'
            folder.mkdir(parents=True, exist_ok=True)
            small, layer = round(48 * k), round(108 * k)
            (folder / 'ic_launcher.png').write_bytes(render(page, LAYERS['ic_launcher'], small))
            (folder / 'ic_launcher_round.png').write_bytes(render(page, LAYERS['ic_launcher'], small, round_mask=True))
            for part in ('ic_launcher_background', 'ic_launcher_foreground'):
                (folder / f'{part}.png').write_bytes(render(page, LAYERS[part], layer))
        browser.close()
    anydpi = RES / 'mipmap-anydpi-v26'
    anydpi.mkdir(parents=True, exist_ok=True)
    for name in ('ic_launcher.xml', 'ic_launcher_round.xml'):
        (anydpi / name).write_text(ADAPTIVE)
    print(f'icono: {len(DENSITIES)} densidades en {RES.relative_to(ROOT)}')


if __name__ == '__main__':
    main()

"""Quita el fondo blanco de las imágenes de Lumi generadas con Nano Banana.

Uso:
  py design/recortar.py <base.jpeg> <salida.webp> [--ancho 768] [--variante otra.jpeg otra.webp ...]

Rellena desde los bordes todo lo que sea casi blanco y conectado con el borde
(así no se vuelven transparentes los ojos ni los brillos interiores), suaviza el
borde y guarda WebP con transparencia.

Las variantes (ojos cerrados, boca cerrada...) se recortan con la MISMA caja que
la imagen base, para que al alternarlas en la app Lumi no dé saltos.
"""
import argparse
from collections import deque

from PIL import Image, ImageChops, ImageFilter

TOLERANCIA = 22  # cuánto puede alejarse del blanco un píxel de fondo (0-255)


def es_fondo(px):
    r, g, b = px[:3]
    return min(r, g, b) >= 255 - TOLERANCIA and max(r, g, b) - min(r, g, b) < 18


def mascara_fondo(img):
    w, h = img.size
    px = img.load()
    fondo = Image.new("L", (w, h), 0)
    fm = fondo.load()
    cola = deque()
    for x in range(w):
        cola.extend([(x, 0), (x, h - 1)])
    for y in range(h):
        cola.extend([(0, y), (w - 1, y)])
    while cola:
        x, y = cola.popleft()
        if fm[x, y] or not es_fondo(px[x, y]):
            continue
        fm[x, y] = 255
        if x > 0: cola.append((x - 1, y))
        if x < w - 1: cola.append((x + 1, y))
        if y > 0: cola.append((x, y - 1))
        if y < h - 1: cola.append((x, y + 1))
    return fondo


def recortar(ruta, ancho):
    img = Image.open(ruta).convert("RGB")
    alto = round(img.height * ancho / img.width)
    img = img.resize((ancho, alto), Image.LANCZOS)
    alfa = mascara_fondo(img).point(lambda v: 255 - v).filter(ImageFilter.GaussianBlur(1.2))
    out = img.convert("RGBA")
    out.putalpha(alfa)
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("base")
    ap.add_argument("salida")
    ap.add_argument("--ancho", type=int, default=768)
    ap.add_argument("--variante", nargs=2, action="append", default=[], metavar=("ENTRADA", "SALIDA"))
    a = ap.parse_args()

    base = recortar(a.base, a.ancho)
    variantes = [(recortar(e, a.ancho), s) for e, s in a.variante]
    # Caja común: la unión de todo lo visible en base y variantes.
    caja = base.getbbox()
    for img, _ in variantes:
        b = img.getbbox()
        caja = (min(caja[0], b[0]), min(caja[1], b[1]), max(caja[2], b[2]), max(caja[3], b[3]))
    for img, salida in [(base, a.salida), *variantes]:
        img.crop(caja).save(salida, "WEBP", quality=88, method=6)
        print(f"{salida}: {caja[2] - caja[0]}x{caja[3] - caja[1]}")
    # Comprobación de alineación: cuánto difiere cada variante de la base.
    for img, salida in variantes:
        dif = ImageChops.difference(base.convert("RGB"), img.convert("RGB")).convert("L")
        cambiado = sum(1 for v in dif.getdata() if v > 40) / (dif.width * dif.height)
        print(f"  {salida}: {cambiado:.1%} de píxeles distintos a la base")


if __name__ == "__main__":
    main()

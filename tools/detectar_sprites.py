# tools/detectar_sprites.py
# Acha o bounding box de cada sprite nos sheets (fundo ciano vira "vazio").
# Uso: python tools/detectar_sprites.py
from PIL import Image
import os

BG = (64, 202, 201, 255)
TOL = 40  # soma mínima de diferença para considerar "conteúdo"

def eh_conteudo(px, x, y, w, h):
    r, g, b, a = px[x, y]
    if a < 10:
        return False
    return abs(r - BG[0]) + abs(g - BG[1]) + abs(b - BG[2]) > TOL

def componentes(path):
    img = Image.open(path).convert('RGBA')
    w, h = img.size
    px = img.load()
    visto = bytearray(w * h)
    out = []
    for sy in range(h):
        for sx in range(w):
            if visto[sy * w + sx] or not eh_conteudo(px, sx, sy, w, h):
                continue
            # flood fill iterativo
            stack = [(sx, sy)]
            visto[sy * w + sx] = 1
            x0 = x1 = sx
            y0 = y1 = sy
            n = 0
            while stack:
                x, y = stack.pop()
                n += 1
                if x < x0: x0 = x
                if x > x1: x1 = x
                if y < y0: y0 = y
                if y > y1: y1 = y
                for nx, ny in ((x-1,y),(x+1,y),(x,y-1),(x,y+1)):
                    if 0 <= nx < w and 0 <= ny < h and not visto[ny*w+nx] and eh_conteudo(px, nx, ny, w, h):
                        visto[ny*w+nx] = 1
                        stack.append((nx, ny))
            if n >= 60:  # ignora ruído de 1-2 px
                out.append({'x': x0, 'y': y0, 'w': x1-x0+1, 'h': y1-y0+1, 'px': n})
    out.sort(key=lambda c: (round(c['y']/20), c['x']))
    return out, (w, h)

if __name__ == '__main__':
    base = os.path.join('assets', 'sprites 1_0')
    for nome in ('player.png', 'Inimigos e obastaculos.png', 'Cenario.png'):
        comps, (w, h) = componentes(os.path.join(base, nome))
        print(f'=== {nome} ({w}x{h}): {len(comps)} componentes ===')
        for c in comps:
            print(f"  x={c['x']:4d} y={c['y']:4d} w={c['w']:3d} h={c['h']:3d} ({c['px']} px)")

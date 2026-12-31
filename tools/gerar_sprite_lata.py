#!/usr/bin/env python3
"""Gera a lata de lixo do modo chefe (assets/sprites 1_0/trash_sprite.png).

POR QUE este script existe: a lata anterior foi baixada do Vecteezy sem a
assinatura Pro que a licença do pack exigia (conteúdo Pro). Em vez de manter
arte sem cobertura legal, o projeto passa a usar ARTE ORIGINAL determinística,
desenhada pixel a pixel aqui — mesmo espírito do tools/gerar_sfx.py (sons
sintetizados, zero dependência). Regenerável a qualquer momento:

    python tools/gerar_sprite_lata.py

O tamanho (22x32) casa com o retângulo `OBJETOS.lata` em src/config.js; se
mudar um, mude o outro. PNG RGBA escrito com zlib/struct da stdlib.
"""

import struct
import zlib
from pathlib import Path

LARGURA, ALTURA = 22, 32
SAIDA = Path(__file__).resolve().parent.parent / "assets" / "sprites 1_0" / "trash_sprite.png"

# paleta cinza metálica, no estilo dos demais sprites do jogo
CORES = {
    ".": None,            # transparente
    "o": (26, 26, 26, 255),     # contorno
    "l": (205, 205, 205, 255),  # brilho (luz vem da esquerda)
    "b": (154, 154, 154, 255),  # metal base
    "d": (112, 112, 112, 255),  # friso vertical (sombra interna)
    "s": (88, 88, 88, 255),     # lado direito sombreado
}


def grade_vazia():
    return [["."] * LARGURA for _ in range(ALTURA)]


def desenhar():
    g = grade_vazia()

    def px(x, y, c):
        if 0 <= x < LARGURA and 0 <= y < ALTURA:
            g[y][x] = c

    def ret_borda(x0, y0, x1, y1, c="o"):
        for x in range(x0, x1 + 1):
            px(x, y0, c)
            px(x, y1, c)
        for y in range(y0, y1 + 1):
            px(x0, y, c)
            px(x1, y, c)

    # alça da tampa (aros 8..13, linhas 0..3)
    ret_borda(8, 0, 13, 3)
    # tampa: bloco largo (2..19, linhas 4..7) com brilho no topo
    ret_borda(2, 4, 19, 7)
    for x in range(3, 19):
        px(x, 5, "l" if x < 10 else "b")
        px(x, 6, "b" if x < 14 else "s")
    # corpo (4..17, linhas 8..31): frisos verticais e luz lateral
    ret_borda(4, 8, 17, 31)
    for y in range(9, 31):
        for x in range(5, 17):
            if x == 5:
                c = "l"
            elif x in (8, 12):
                c = "d"
            elif x == 16:
                c = "s"
            else:
                c = "b"
            px(x, y, c)
    return g


def escrever_png(g, caminho):
    bruto = b"".join(
        b"\x00" + bytes(v for c in linha for v in (CORES[c] or (0, 0, 0, 0)))
        for linha in g
    )

    def chunk(tipo, dados):
        bloco = tipo + dados
        return struct.pack(">I", len(dados)) + bloco + struct.pack(">I", zlib.crc32(bloco))

    png = b"\x89PNG\r\n\x1a\n"
    png += chunk(b"IHDR", struct.pack(">IIBBBBB", LARGURA, ALTURA, 8, 6, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(bruto, 9))
    png += chunk(b"IEND", b"")
    caminho.write_bytes(png)


if __name__ == "__main__":
    escrever_png(desenhar(), SAIDA)
    print(f"sprite original gerado: {SAIDA} ({LARGURA}x{ALTURA})")

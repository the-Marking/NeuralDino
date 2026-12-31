#!/usr/bin/env python3
"""Monta a pasta de publicação (F5) por ALLOWLIST em dist/.

Uso:  python tools/publicar.py     (na raiz do projeto)

Copia só o que o navegador carrega de verdade:
  - index.html (home, F6d) / jogar.html (casca do jogo) / treino.html / loja.html (F6b)
  - o grafo de módulos JS alcançável a partir dos <script> dessas páginas
    (imports estáticos e dinâmicos relativos são seguidos automaticamente)
  - fonte, favicon e os sprites referenciados em src/config.js (ASSETS)
  - genomas/legend-of-speed.json (bot padrão do VS, src/main.js)
  - os LICENSE.txt dos packs de escudo (crédito obrigatório)

O resto do repo (PLANOS.md, HANDOFF.md, CONVERSAS.md, testes/, tools/,
packs de assets não usados, .agents/, logs) NÃO entra — a raiz inteira tem
~28 MB; a cópia publicada fica em ~0,3 MB. A pasta dist/ é gerada do zero a
cada execução e está no .gitignore.

Depois, sirva a dist/ em qualquer host estático (GitHub Pages, Cloudflare
Pages, Vercel) ou teste localmente com:
    python -m http.server 8000 --directory dist
NÃO use servir.py em produção: os headers no-store dele são só para o dev
local (módulos ES com cache heurístico servem JS velho).
"""

import os
import re
import shutil
import stat
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
DIST = RAIZ / "dist"

# Arquivos fixos (não descobertos pelo grafo de imports). Se trocar um
# sprite em src/config.js (ASSETS), ajuste esta lista junto.
ARQUIVOS_FIXOS = [
    "index.html",
    "jogar.html",
    "treino.html",
    "loja.html",
    "assets/fonts/press-start-2p.woff2",
    "assets/favicon.svg",
    "assets/sprites 1_0/Cenario.png",
    "assets/sprites 1_0/player.png",
    "assets/sprites 1_0/Inimigos e obastaculos.png",
    "assets/sprites 1_0/Coin (16 x 16).png",
    "assets/sprites 1_0/Rocks moded.png",
    "assets/sprites 1_0/fusion_shields_v1/sprites_2x/iron_kite.png",
    "assets/sprites 1_0/fusion_shields_v1/LICENSE.txt",
    "assets/sprites 1_0/magic-shield-pixel-fx-v1/sheets-no-halo/fx-shield-clean.png",
    "assets/sprites 1_0/magic-shield-pixel-fx-v1/LICENSE.txt",
    "assets/sprites 1_0/magnet_sprite_preview_x10.png",
    "assets/sprites 1_0/bosses/Frogger/frogger_move.png",
    "assets/sprites 1_0/bosses/Frogger/frogger_hurt.png",
    "assets/sprites 1_0/bosses/Frogger/frogger_tongue.png",
    "assets/sprites 1_0/bosses/Frogger/frogger_idle.png",
    "assets/sprites 1_0/crates/dusk/png/1x/crate-cross.png",
    "assets/sprites 1_0/crates/LICENSE.txt",
    "assets/sprites 1_0/trash_sprite.png",
    "assets/sprites 1_0/log.png",
    # SFX sintetizados (tools/gerar_sfx.py) — o player busca assets/sfx/<nome>.wav
    *[f"assets/sfx/{n}.wav" for n in (
        "pulo", "pulo-duplo", "pouso", "moeda", "boost", "batida", "game-over",
        "vitoria", "escudo", "escudo-pop", "ima", "arremesso", "dano-chefe",
        "devorar", "clique",
    )],
    # NPCs da Campanha (F6c): o duelo baixa genomas/campanha/nivel-N.json
    *[f"genomas/campanha/nivel-{n}.json" for n in range(1, 9)],
    # NOTA: os Legends (legend-of-speed/beasts/distance) NÃO vão no dist —
    # são ferramenta de debug (?debug) e troféus de treino, não do site final.
]

# <script type="module" src="..."> dos HTMLs publicados (ponto de partida do grafo)
RE_SCRIPT = re.compile(r'<script[^>]+src="([^"]+)"')
# imports relativos: `from './x.js'`, `import './x.js'`, `import('./x.js')`
RE_IMPORT = re.compile(r"""(?:from\s+|import\s*\(?\s*)['"](\.[^'"]+)['"]""")


def grafo_js(entradas_html):
    """Todos os .js alcançáveis a partir dos <script> dos HTMLs dados."""
    vistos = set()
    fila = []
    for html in entradas_html:
        for src in RE_SCRIPT.findall((RAIZ / html).read_text(encoding="utf-8")):
            if not src.startswith(("http://", "https://", "/", "data:")):
                fila.append((RAIZ / src).resolve())
    while fila:
        arquivo = fila.pop()
        if arquivo in vistos:
            continue
        vistos.add(arquivo)
        if not arquivo.is_file():
            raise SystemExit(f"ERRO: import não encontrado no grafo: {arquivo}")
        for ref in RE_IMPORT.findall(arquivo.read_text(encoding="utf-8")):
            alvo = (arquivo.parent / ref).resolve()
            if alvo.suffix == ".js" and alvo not in vistos:
                fila.append(alvo)
    return sorted(vistos)


def main():
    if DIST.resolve() != (RAIZ / "dist").resolve():
        raise SystemExit("ERRO: destino inesperado, abortando por segurança.")

    js = grafo_js(["index.html", "jogar.html", "treino.html", "loja.html"])
    relativos = [str(p.relative_to(RAIZ)).replace("\\", "/") for p in js]
    todos = ARQUIVOS_FIXOS + relativos

    faltando = [r for r in todos if not (RAIZ / r).is_file()]
    if faltando:
        for r in faltando:
            print(f"ERRO: arquivo da allowlist não existe: {r}")
        raise SystemExit("Nada foi copiado. Corrija a lista/arquivos e rode de novo.")

    if DIST.exists():
        # arquivos copiados do OneDrive podem vir read-only: destrava no erro
        def _destravar(funcao, caminho, _exc):
            os.chmod(caminho, stat.S_IWRITE)
            funcao(caminho)

        shutil.rmtree(DIST, onerror=_destravar)
    DIST.mkdir(parents=True)

    total = 0
    for rel in todos:
        destino = DIST / rel
        destino.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(RAIZ / rel, destino)
        total += destino.stat().st_size

    # GitHub Pages: sem isto o Jekyll processa o site à toa (e pode quebrar URLs)
    (DIST / ".nojekyll").write_text("", encoding="utf-8")
    # Cloudflare Pages/Vercel leem _headers; no GitHub Pages é só um arquivo a
    # mais, inofensivo. Sem hash de conteúdo nos nomes, nada de `immutable`:
    # HTML revalida sempre, o resto cacheia 1h (stale de 1h é aceitável aqui).
    (DIST / "_headers").write_text(
        "/index.html\n  Cache-Control: public, max-age=0, must-revalidate\n"
        "/jogar.html\n  Cache-Control: public, max-age=0, must-revalidate\n"
        "/treino.html\n  Cache-Control: public, max-age=0, must-revalidate\n"
        "/loja.html\n  Cache-Control: public, max-age=0, must-revalidate\n"
        "/src/*\n  Cache-Control: public, max-age=3600\n"
        "/assets/*\n  Cache-Control: public, max-age=3600\n",
        encoding="utf-8",
    )

    print(f"dist/ montada: {len(todos)} arquivos, {total} bytes ({total / 1024:.0f} KB)")
    print(f"  -> {DIST}")
    print("  Teste local: python -m http.server 8000 --directory dist")


if __name__ == "__main__":
    main()

# =============================================================================
# EXTRAIDO em 19/12/2026 do log da conversa "chat1" (sessao ses_d9ea6a67dff...),
# onde este script existia apenas como arquivo temporario:
#   C:\Users\gemsi\AppData\Local\Temp\opencode\montar_gif.py  (maquina anterior)
# executado com: python montar_gif.py   (workdir = raiz do projeto)
#
# O CORPO ABAIXO ESTA VERBATIM (71 linhas, identico ao texto do log, incluindo
# os dados da captura original). Somente ESTE CABECALHO foi adicionado na
# extracao. Ver secao "chat1" e "Linha do tempo consolidada" em CONVERSAS.md.
#
# PARA REUSAR com uma captura nova, e preciso atualizar as constantes da
# captura original (elas apontam para a maquina/sessao em que o GIF foi feito):
#   TS        -> timestamps de performance.now() de cada screenshot
#   BASE      -> pasta ...\.cache\opencode\browser-exports\<hash da sessao>
#   IDS       -> ids dos screenshots capturados (um por frame, mesma ordem)
#   RECT      -> retangulo CSS do canvas na janela (x, y, w, h)
#   INNER_W   -> largura interna da janela (innerWidth) na captura
# Saida: docs/dino-vs.gif  (largura alvo 880px, loop infinito)
# =============================================================================
# Monta docs/dino-vs.gif a partir das capturas do navegador (F4).
# - recorta só o canvas (retângulo CSS -> pixels da imagem, escala = imgW/innerW)
# - remove frames consecuticos identicos (acumula a duracao deles)
# - duracoes vêm dos timestamps reais de performance.now()
import hashlib
import os
from PIL import Image

# dados da captura (ver execute anterior)
TS = [545561.2,545821.5,546052.6,546284.7,546515.9,546762.1,547024.3,547282.0,547528.2,547759.0,547989.8,548220.9,548451.2,548697.4,548943.2,549189.5,549422.9,549667.5,549913.1,550161.4,550424.0,550689.3]
BASE = r"C:\Users\gemsi\.cache\opencode\browser-exports\97abc4ed17a1b956412cc3a1bf6ec810adc2848149dc9cd209fa9d16d6a76b43"
IDS = [
    "fb5bf9ca-eec1-470c-9d34-f2ff23a1d79b","3b7586e0-fb94-4642-ae4d-989a75bbb9cb",
    "30b1c52e-54e5-42e2-98b2-eaf7322727f3","987782d3-0f04-4ac8-af1d-9360d4466330",
    "d600b788-9144-4827-8499-cfe0e6c36bff","fc7b525d-c0d4-4b04-867f-37d182c468a1",
    "df533745-7470-4190-a8d2-5f1347b74574","e11d8b93-643d-416f-9bc5-a9e348484b66",
    "8982f17a-4642-4eec-b0ba-b68008340138","cd66c56c-8114-4e4b-8ecc-8ad7de3a4675",
    "3755f764-dfe2-43ab-8553-a3b666fd562f","6b8a17b0-69ab-4f68-8b59-1555054f617f",
    "1ab35b3f-f069-4aa7-b59f-6f4058947c3a","6922e434-9122-438e-9b95-ef7e0eee2a2f",
    "8479b4df-6554-495b-b5db-9f4beeb4cde3","5d47d5db-e4b8-47af-9149-16458bca7ff7",
    "1d236ba1-a516-4c83-9ee7-aaa5f7cc4ec1","51fb3137-350f-4341-950f-c85935d85c73",
    "a8278d58-ae66-42d9-a577-d303cb4273ab","cbc03c36-606a-4028-868c-e01b23352d68",
    "2e7242b0-341a-472c-892b-61fca2a1419e","96684a5f-e99f-47f5-afba-6873d04d140f",
]
PATHS = [os.path.join(BASE, i, "0", "screenshot.jpeg") for i in IDS]

# geometria do canvas (CSS) e viewport
RECT = (308.0, 125.484375, 1320.0, 421.359375)  # x, y, w, h
INNER_W = 1936.0
ALVO_LARGURA = 880

quadros = []  # (imagem, duracao_ms)
for idx, caminho in enumerate(PATHS):
    img = Image.open(caminho).convert("RGB")
    escala = img.width / INNER_W
    x, y, w, h = RECT
    caixa = (int(x * escala) - 2, int(y * escala) - 2, int((x + w) * escala) + 2, int((y + h) * escala) + 2)
    img = img.crop(caixa)
    nh = max(1, round(img.height * ALVO_LARGURA / img.width))
    img = img.resize((ALVO_LARGURA, nh), Image.LANCZOS)
    if idx + 1 < len(TS):
        dur = int(round(TS[idx + 1] - TS[idx]))
    else:
        dur = 900  # ultimo quadro: tempo de ler o resultado
    dur = max(80, min(dur, 900))
    quadros.append((img, dur))

# dedupe: quadros consecutive identicos viram um so (duracao somada)
finais = []
for img, dur in quadros:
    marca = hashlib.md5(img.tobytes()).hexdigest()
    if finais and finais[-1][2] == marca:
        finais[-1][1] += dur
    else:
        finais.append([img, dur, marca])

imagens = [f[0] for f in finais]
duracoes = [f[1] for f in finais]

os.makedirs("docs", exist_ok=True)
saida = "docs/dino-vs.gif"
imagens[0].save(
    saida,
    save_all=True,
    append_images=imagens[1:],
    duration=duracoes,
    loop=0,
    optimize=True,
    disposal=2,
)
print(f"{saida}: {len(imagens)} quadros, {sum(duracoes)} ms, {os.path.getsize(saida)} bytes")

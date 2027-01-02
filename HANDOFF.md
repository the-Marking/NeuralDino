# HANDOFF — Dino IA

Documento de passagem de bastão: onde o projeto está, o que deu errado, o que
deu certo e qual é o próximo passo. Lido junto com `PLANOS.md` (plano geral),
`AGENTS.md` (regras do repositório) e `docs/ESPECIFICACAO-AMBIENTE.md`
(contrato do ambiente).

> ⚠️ **Estado atual:** a §2 e os apêndices datados abaixo são um DIÁRIO
> (valem como história, não como estado). Números de testes/campeões neles
> foram superados — o estado vigente é `README.md` + `PLANOS.md` §13 +
> a última seção deste arquivo. Não reescreva as seções antigas; anote a
> novidade como seção nova no fim (cronologia de baixo para cima).

---

## 1. Contexto e objetivo

**Vídeo de referência:** <https://www.youtube.com/watch?v=OQoBGuoQdhY>
— *"Inteligência Artificial DESTRUINDO no Dino Chrome 2.0"* (Universo Programado,
nov/2026).

**Objetivo:** recriar o projeto desse vídeo — um clone do Dino do Chrome em que
uma **rede neural aprende a jogar por neuroevolução** (algoritmo genético
evoluindo os pesos da rede), e não por pixel input: a entrada da rede são
**sensores** (distância/altura/largura do próximo obstáculo, estado do dino).

**Contexto do dono do projeto:**

- Só conhece **Python e GDScript**; o projeto é feito por *vibe coding* com IA.
- Conversa em **português** — identificadores, comentários e documentos em PT-BR.
- Projeto **pessoal** hoje; no futuro, possibilidade de publicar num site com
  anúncias (formato "vitrine": link que abre na hora, sem instalar nada).
- **Sem prazo**; desenvolvimento incremental, uma fase do `PLANOS.md` por vez.

**Decisões de plataforma (já tomadas):**

| Decisão | Valor |
|---|---|
| Stack | Web: HTML + JS + Canvas puro, **sem engine, sem dependências novas** |
| Arquitetura | Simulação (`src/core/mundo.js`) **estritamente separada** do render (`src/render.js`) |
| Passo lógico | Fixo em 60 Hz (sem `delta` variável) — determinismo é lei |
| Genoma | JSON congelado em `versao: 1` (mudou formato → sobe versão + migração) |
| Rede | `6 → 8 → 3` (tanh oculta, argmax saída), GA: elitismo 5%, torneio 3, mutação 10%/σ=0.2 |
| Assets | `assets/sprites 1_0/` — fundo ciano vira transparente (chroma key), estilo SNES |
| Jogo | Padrão do Dino primeiro (F1), sem mecânica extra; rede fica "na estante" até a F2 |

---

## 2. Estado atual do projeto

### Fases

- **F0 — concluída:** esqueleto de treino headless. População, GA, serialização
  de genoma, CLI `node src/treinar.js`, testes (`npm test`).
- **F1 — concluída:** jogo humano completo. Pular/agachar, game over/restart,
  recorde no localStorage, partículas de pouso, nuvens, pássaros (25% dos
  spawns), chroma key, sprites separados, HUD.
- **F2 — concluída em 11/12/2026:** rede `6→8→3` + GA + treino headless.
  Motor compartilhado `src/core/treino.js` (o mesmo código roda no CLI e no
  navegador). **Campeão: 4919.6 pts** (geração 269, retreinado em 13/12/2026 com
  buracos e moedas), validação em seeds nunca vistas 4856.3 — a rede **zerou** o episódio de 60 s
  (teto `maxTicks`; ~4900 por 250 gerações não é estagnação). O campeão antigo
  (4939.6, física velha) foi sobrescrito com `--forcar`.
- **F3 — concluída em 11/12/2026 (visualização):** página `treino.html` com a
  população inteira tingida correndo junto, gráfico de aptidão por geração,
  inspetor de cérebro ao vivo (pesos + ativações), botão "assistir o
  campeão", pausa, velocidade 1×–20×, "fechar geração agora" e barra de stats.
- **F4 — concluída em 11/12/2026 (item "Pronto" pendente do dono):**
  1. **Modo você × bot** em `index.html?vs` — cada corredor tem o **próprio mundo
     criado da mesma seed** (mesmos obstáculos, mortes independentes); decisão por
     sobrevivência (gap > 30 ticks encerra na hora); se você morrer o bot acelera
     `JOGO.vsAceleracao = 4`×; bot dourado atrás do seu; placar + banner via
     `info.mensagem`/`info.vs`; `?seed=` fixa o curso, senão curso novo por corrida;
     espaço = começar/revanche. Estados `vsPreparando|vsCorrendo|vsFim` em `src/jogo.js`.
  2. **Genoma por URL** — `main.js` lê `?vs`, `?seed=`, `?genoma=`; genoma inválido
     ou ausente cai no modo F1 com aviso no console; link de download do genoma no index.
  3. **Aceleração do treino** — botões 10×/100× e 🔥Turbo na F3; turbo pula o
     render e troca o cap de 600 passos por orçamento de 14 ms/frame
     (21 gerações em 3 s a 100×+turbo, verificado no browser).
  4. **README + GIF** — `README.md` reescrito (explicação didática, modos, tabela de
     arquivos) e `docs/dino-vs.gif` (corrida real capturada no navegador, montada
     com PIL).

### Última rodada de ajustes (encerrada nesta sessão)

| O que | Valor atual |
|---|---|
| Cacto grande (caixa) | `56 × 65` — mesma proporção do sprite `86 × 100`, encaixa sem cortar |
| Fragmento de cacto vizinho | Apagado por `ANIMACAO.lixoInimigos` + `apagarLixo()` no render |
| Tela | `MUNDO.largura 660 × altura 210` (canvas 1320×420, CSS cap 1320px) |
| Pulo | `impulsoPulo 720` → apogeu ≈ 100 px (era 81) |
| Sensores | `maxAltura 70`, `maxDistancia 660` (acompanham os valores novos) |

### Situação operacional

- `npm test` → **44/44 passando** (inclui equivalência bit a bit do motor com
  `simular`, determinismo, "o jogo é ganhável": baseline ≥ 15 obstáculos, e
  pássaro que mata em pé/passa agachado, e muro alto que exige pulo duplo).
- Servidor: **`npm run servir`** → `servir.py` na porta 8000 com
  `Cache-Control: no-store` (obrigatório — ver §3.1). Console deve mostrar
  `Assets OK ✓`.
- Páginas: `index.html` (F1 humano + modo VS com `?vs`) ↔ `treino.html` (F3, treino ao vivo).
- Debug no navegador: `window.__jogo()` (estado VS) e `window.__treino()` (estado do treino).
- Skills instaladas no projeto (`.agents/skills/`): `grill-me` + `grilling`,
  `caveman`, `find-skills`, `video-lens`, `frontend-design`, `ui-ux-pro-max`,
  `retro`, `minimal`, `glassmorphism` (todas registradas em `skills-lock.json`).
- Nada no git — o diretório **não é um repositório git**.

### Como rodar

```bash
npm test                  # 37 testes (node --test)
node src/treinar.js       # treino headless (salva genomas/melhor.json)
npm run servir            # servidor sem cache → http://localhost:8000
                          #   /index.html      = jogo humano (F1)
                          #   /index.html?vs   = você × o bot (F4)
                          #   /treino.html     = treino ao vivo (F3)
```

**Armadilha de ferramenta:** `browser.press` falha nestas páginas
("Input target changed") — para simular a espaço, dispatch de `KeyboardEvent` via
`evaluate` (mandar **keydown E keyup**; só keydown deixa `input.pular` preso e o
dino pula para sempre).

---

## 3. Principais erros (e o que eles ensinaram)

### 3.1 Erros de projeto

1. **Cache do navegador envenenado** — o `python -m http.server` do `AGENTS.md`
   não enviava `Cache-Control`, então o browser mantinha os **módulos ES antigos**
   (prova: linhas do console e valores do HUD não batiam com os arquivos no
   disco). Custo horas de debug e a sensação de "bug que volta sozinho".
   **Correção:** `servir.py` com `no-store, no-cache, must-revalidate, max-age=0`
   e `npm run servir` apontando para ele.
2. **Helpers de desenho no escopo errado** — funções declaradas fora de
   `criarRender` não enxergavam o `ctx` → `ctx is not defined` /
   `retanguloFallback is not defined` em runtime. **Correção:** *todos* os
   helpers vivem DENTRO de `criarRender`, fechados sobre o `ctx`.
3. **Render ignorava `dino.y`** — desenhava sempre em `MUNDO.chaoY`, então a
   hitbox subia no pulo mas o sprite ficava colado no chão e só "piscava"
   trocando de pose. **Correção:** `y = dino.y - altura` (`dino.y` são os pés,
   guardados pela física).
4. **Chroma key ingênuo** (tolerância de distância) — comia bordas
   anti-aliasadas e deixava fringes teal. **Correção:** regra da família ciano
   (`g > 100 && g > r + 40 && b > r + 40`) — remove o fundo e as bordas sem
   erodir cinza/branco.
5. **Layout das sheets assumido sem inspecionar** — o código cortava a folha de
   sprites "por porcentagem":
   - `Cenario.png` **não é um cenário pronto** — é um pacote de texturas
     (faixas de chão, cerca, balanço, mesa, montanha, créditos "Sprites ripped
     by..."). Desenhava lixo na tela.
   - `player.png` tem **9 linhas de variantes** do dino — a matemática de grid
     de frames quebrava.
   **Correção:** retângulos explícitos por sprite em `ANIMACAO` (config.js),
   detectados programaticamente por `tools/detectar_sprites.py` (flood fill no
   ciano).
6. **Frames sujos no ciclo de animação** — o frame 0 da corrida tinha linhas
   tracejadas nos pés (lixo do ripping) e outro tinha boca aberta/olho
   diferente; piscavam a cada troca. **Correção:** ciclo só com 3 frames limpos.
7. **Nuvens = retângulos cinza gigantes** e **"pílulas" do strip de chão
   aparecendo abaixo da linha** — a prévia "funcionava" mas era feia.
   **Correção:** sprite de nuvem do `Cenario.png` (teto de 6 nuvens, spawn raro)
   e strip de chão cortado em `h = 10`.
8. **Recorte do cacto grande pegava um cacto vizinho** — o retângulo
   `{433,197,86,100}` incluía um pedaço de outro cacto da sheet (começa em
   x509) empilhado embaixo do braço do duplo; **não dá para resolver mudando o
   retângulo** (braço do duplo e vizinho se empilham na mesma coluna).
   **Correção:** `ANIMACAO.lixoInimigos` + `apagarLixo()` apaga o pedaço do
   sheet depois do chroma key.
9. **Pose de pulo recortada "no chute"** — o retângulo foi escolhido olhando a
   sheet uma vez; só foi medir o bbox real do componente depois de reclamação do
   usuário. (No fim estava íntegra — mas era pra ter medido antes.)
10. **Pássaro decorativo** — a hitbox do pássaro ficava em `y = 95..117`, acima
    do dino em pé (`y = 123..170`), então 25% dos obstáculos nunca matavam
    ninguém. O baseline "passava por baixo" e o campeão antigo foi treinado num
    jogo mais fácil do que o exibido. **Correção:** `JOGO.passaroY = 120`
    (atinge em pé, passa agachado), baseline passou a agachar, teste novo
    "em pé morre / agachado passa" e retreino do campeão com `--forcar`.
11. **Servidor "connection refused"** — o `socketserver.TCPServer` do `servir.py`
    era single-thread: uma conexão aberta **sem requisição** (o OpenCode faz
    isso ao conectar na porta 8000) segurava o servidor inteiro e o navegador
    via `ERR_CONNECTION_REFUSED`/timeout. **Correção:** `servir.py` agora usa
    `http.server.ThreadingHTTPServer` (uma thread por conexão); verificado com
    uma conexão muda aberta ao lado de uma requisição normal.

### Ideias para F6/F7 (não implementar agora)

- **Moedas vinculadas à conta**: as moedas coletadas no jogo solo/VS devem
  persistir no perfil do jogador (`localStorage` no F6, servidor no F7) e
  gastar em cosméticos/skins. Valor sugerido: 150 pontos por moeda
  (`JOGO.bonusMoeda = 150` em `src/config.js`).


### 3.2 Erros de planejamento/contexto

1. **Escrever o render antes de inspecionar os assets** — foi o erro raiz dos
   itens 5, 6, 7 e 8 acima. A ordem certa era: *abrir as sheets, medir tudo
   (`detectar_sprites.py`), aí escrever o draw*.
2. **Validar no navegador antes de validar offline** — cada rodada virava
   ida-e-volta com print/vídeo do usuário. A **prévia offline em Python/PIL**
   (simular chroma key + posicionamento e olhar a imagem) matou o problema numa
   passada — tinha que ser o fluxo padrão desde o começo.
3. **17 testes verdes com o jogo visualmente quebrado** — os testes cobrem
   determinismo, física, rede e genética, mas **não cobrem render**. Nenhum teste
   pegou "dino não sai do chão" ou "sprite picotado". (Mitigação atual: prévia
   offline + confirmação visual do dono; se algum dia quiser, dá pra capturar
   frames do canvas em teste.)
4. **F0 calibrado antes do jogo estar visivelmente certo** — a ordem F0→F1 veio
   do `PLANOS.md`, mas como o visual só ficou bom na F1, a física foi ajustada
   depois (tela 660×210, pulo 720, cacto 56×65) e **invalidou o campeão F0**.
   Lição: números de balanceamento (pulo/caixa/tela) só depois do jogo *parecer*
   e *jogar* certo.
5. **Servidor de dev sem no-cache desde o início** — `AGENTS.md` mandava
   `python -m http.server`, que é justamente o que causou o item 3.1. O
   conhecimento existia, mas não virou regra do repo até o bug aparecer.

---

## 4. Principais acertos

1. **Arquitetura simulação/render separadas** — toda a física mora em
   `src/core/mundo.js`, o render só lê o estado. Ficou possível consertar todos
   os bugs visuais da F1 **sem tocar na física** (e sem quebrar os testes de
   determinismo).
2. **Determinismo como lei** — RNG mulberry32, passo fixo de 60 Hz, mesma seed
   + mesmo genoma = mesmo resultado, garantido por teste. É o que faz o treino
   valer alguma coisa.
3. **Todo número mágico no `src/config.js`** — "botões do experimento" num lugar
   só. Os ajustes finais (pulo, caixa, tela, sensores) foram 4 edições num
   arquivo, sem caçar hardcoded pelo código.
4. **Testes baseados em fórmula, não em valor fixo** — o teste de altura do pulo
   compara contra `v²/2g` calculado do config, então **sobrevive a tuning de
   física**. Igualmente, o teste "o jogo é ganhável" (baseline ≥ 15 obstáculos)
   pega regressão de balanceamento sem amarrar a números.
5. **Pipeline de validação offline com Python/PIL** — simula exatamente o que o
   navegador vai desenhar (chroma key, recorte, posicionamento, escala) e salva
   PNG. Achou: cacto picotado, dino no ar, chão limpo — tudo antes de abrir o
   browser. Virou a forma padrão de validar mudança visual.
6. **`tools/detectar_sprites.py`** — detecção programática (flood fill) dos
   retângulos de cada sprite. Quando a dúvida aparece ("onde começa a montanha?"),
   roda o script em vez de chutar coordenada.
7. **`servir.py` com `no-store`** — resolveu de vez a classe inteira de bug de
   cache; o servidor novo já nasceu com a resposta certa.
8. **Fallback honesto** — se os assets não carregarem, o jogo desenha retângulos
   cinza funcionais (nunca tela vazia), e o console diz exatamente o que falhou
   (`Falha ao carregar <path>` / `Assets OK ✓`).
9. **JS puro, zero dependências, português nos identificadores** — regra do dono
   cumprida; qualquer pessoa (ou IA) abre o repo e lê sem toolchain.
10. **Definition of Done por fase** — fase só fecha com `npm test` verde **e**
    algo mostrável. Funcionou: cada fase entregou tela, e o teste nunca deixou
    passar regressão de lógica.
11. **Retangulos explícitos de sprite em `ANIMACAO`** — sem "grid mágico" por
    porcentagem; cada sprite tem suas coordenadas documentadas e verificáveis.

---

## 5. Próximo passo

**F5 — publicação** (build estático: GitHub Pages / Cloudflare Pages, metatags,
favicon, mobile). Depois **F6 "seu dino tem dono"** (perfil local, campanha com
NPCs, moedas — sem servidor) e **F7 conta+ranking** (login social, duelo roda no
servidor, elo permanente) — o planejamento completo do multijogador está no
`PLANOS.md` §5.1. Antes disso, o dono valida visualmente o modo VS
(`/index.html?vs`) e o turbo da F3 — são os dois itens que dependem de
confirmação humana. O item "Pronto: outra pessoa abre o link e entende em 30 s"
da F4 também é do dono.

Arquivos novos desde a última passagem: `src/jogo.js` ganhou o modo VS +
`window.__jogo()`; `src/main.js` virou entrada por URL (`?vs&seed&genoma`);
`src/treino-ui.js` ganhou 10×/100×/turbo; `README.md` reescrito; `docs/dino-vs.gif`;
`PLANOS.md` e `HANDOFF.md` atualizados. Testes: **44/44**.

**Campeões nomeados (13/12/2026):** dois campeões separados —
`genomas/legend-of-speed.json` (**Legend of Speed**, treinado no modo corrida:
20/20 seeds chegando na meta, ~7565 ticks, 105 moedas) e
`genomas/legend-of-distance.json` (**Legend of Distance**, o campeão clássico:
0 mortes em 20 seeds, fitness média 4816,1). O VS usa o Legend of Speed por padrão. A invulnerabilidade pós-caverna
passou a durar 3 s (`CAVERNA.graciosoTicks = 180`) com o dino **piscando** no
render para indicar.

**Correção extra (13/12/2026):** buracos no chão (vão de 34/50 px, 15% dos
spawns): cair no chão sobre o vão mata; pulando passa. O vão corta a faixa e a
linha do chão, deixando a montanha/fundo aparecer (efeito de camadas), com dia e
noite funcionando (validação visual no navegador). O fitness passou a incluir as
moedas (`bonusMoeda`), que antes só apareciam no placar. Campeão retreinado:
4919.6, 0 mortes em 20 seeds. Testes: 37.

**Caverna B (13/12/2026):** o buraco agora é a entrada de uma caverna curta
(4 s, 8 moedas de 10 pts, profundidade 110 px, `CAVERNA` no `config.js`). Ao
cair, o dino desce até o piso subterrâneo (tela cresceu para `MUNDO.altura =
320`), a caverna aparece (antes era invisível), e depois de 4 s ele sobe de
volta com 30 ticks de invulnerabilidade. Tudo desenhado por código (rochas,
estalactites, luz ao redor do dino) — sem sprite novo. Buraco não mata mais;
armadilha com `!` fica para a v2.

**Ajustes da caverna (13/12/2026):** 16 moedas espaçadas de 120 px; teto no pulo
(`CAVERNA.teto`); intervalo mínimo de 10 s entre buracos; rampa de saída; a
caverna some ao sair; piso da queda era da superfície (teleporte) → corrigido;
`caixaObstaculo` ignorava o `y` das moedas → moedas da caverna não eram
coletadas; pulo na saída travava o mundo (`subindo` pendente) → pulo bloqueado
na caverna e estado zerado. O ciclo dia/noite virou 20 s + 20 s com transição
suave de 2 s (crossfade).

**Corrida (13/12/2026 — "F5" era o nome antigo; a F5 do PLANOS é publicação):** novo modo em `?vs` (substitui o VS por sobrevivência)
e opção no treino (botão "Modo: clássico/corrida"). Regras: todos começam juntos,
chegar em `CORRIDA.metaPx = 100000 px` vence (teto próprio de 18000 ticks), moeda acelera (+40 px/s por 1 s),
caverna rola 1,6× mais rápido, bater desacelera (−80 px/s por 2 s, acumula) em vez
de matar. O fitness do modo corrida é `distancia + 10·moedas + (maxTicks − tick)`
se venceu; no treino a geração fecha assim que os **10 primeiros** chegam na meta
(`CORRIDA.vencedoresParaFechar`) e quem ainda está na pista é avaliado onde
está. Núcleo em `mundo.js` (`config.corrida`, `acabou`/`venceu`,
`impulsos`), motor em `treino.js`, VS em `jogo.js` e visual em `render.js`.

**Correção extra (12/12/2026):** os pássaros existiam desde a F1, mas voavam
acima da hitbox do dino e **nunca colidiam**. Corrigido com `JOGO.passaroY = 120`
(atinge em pé, passa agachado), baseline atualizado para agachar, teste novo em
`testes/ambiente.test.js` e campeão retreinado (`genomas/melhor.json`).

**Ajustes finais (13/12/2026):** buraco-armadilha agora **não mata**: o dino
afunda e reaparece na superfície **à frente do buraco**, piscando (3 s de
invulnerabilidade); na corrida leva a penalidade de velocidade de uma batida.
A câmera desce 90 px ao entrar na caverna e volta ao sair
(`CAVERNA.deslocCamera`/`cameraPxPorTick`), com HUD e PiP fixos. O PiP do bot na
corrida foi reenquadrado (chão no rodapé da caixa) para mostrar melhor os
próximos obstáculos. O boost ↓↓↓ agora sobe o **teto de velocidade para
1500 px/s por 10 s** (`CORRIDA.boostLimiteVelocidade`/`boostLimiteTicks`) em vez
de ser engolido pelo teto de 780. A **rampa da caverna é fixa** (elemento de
fundo à frente, na diagonal cima-direita): o dino ganhou posição X própria
(`dino.x`) e corre até a base dela durante os 4 s, subindo por ela depois; um
escurecimento curto esconde a volta dele à posição normal na saída. Skills de
design instaladas: `frontend-design`, `ui-ux-pro-max`, `retro`, `minimal`,
`glassmorphism`. **Stamina do boost (13/12/2026):** o boost do jogador não exige
mais estar 2500 px atrás do bot — ele gasta `CORRIDA.boostMoedas = 15` moedas
coletadas (HUD mostra `BOOST: n/15`) e mantém o cooldown de 8 s. **Pulo duplo
(13/12/2026):** só no mundo humano (`config.puloDuplo`), 1 por salto, exige toque
novo no botão e consome `MUNDO.custoPuloDuplo = 5` moedas; o ambiente da IA não
mudou (campeões revalidados: 20/20 e 0 mortes).

**Seleção de campeão corrigida (13/12/2026):** o CLI salvava o "campeão" pelo
fitness de **uma** seed (gerou uma rede que decorava o cenário: 6352 numa seed,
95 nas outras). Agora o campeão salvo é escolhido pela **média em seeds de
validação** (`meta.validacao.media`), e `--forcar` ignora o campeão em disco.
Isso estabilizou os dois campeões nomeados (métricas no §5). Testes: **37/37**.

**Muro alto de pedra (15/12/2026):** novo obstáculo `TIPO.PAREDE` (caixa
`56×120`, seção `PAREDE` do `config.js`): o topo passa do apogeu do pulo simples
(~100 px), então **só o pulo duplo atravessa**. Chance de 5% dos spawns (raro de
propósito), com intervalo mínimo de 2,5 s entre muros (bloqueado, vira cacto). O
pulo duplo custa **5 moedas** em **todos os modos** (humano, bot da corrida e IA
do treino) e só sai em toque novo. `SENSORES.maxAltura` subiu de 70 para 150
para a rede distinguir o muro (0,8) do cacto grande (0,43). Visual: `Rocks moded.png`
(a formação ALTA do sheet, 4 variantes sorteadas por muro em `ANIMACAO.pedra`),
esticada sobre a hitbox em **tons de cinza** (como o resto do jogo) e **sem base
atrás** — o aspecto 14×30 é o mesmo do muro (56×120), então não distorce. No
jogo, a parede **só nasce se o dino tiver 5 moedas** para pagar o 2º pulo
(`paredeExigeMoedas`, ligado no `jogo.js`); no treino fica desligado para todos
os genomas enfrentarem o mesmo cenário. O
baseline roteirizado aprendeu a dar o 2º pulo no muro. As seeds de validação do
CLI passaram de 3 para 5 (a validação de 3 deixou passar um campeão decorado).
O treino longo (1200 gerações, pop. 300) empatou com o campeão anterior
(3600,6 × 3586,3 em 20 seeds) e o dono optou por manter o atual no `melhor.json`.

**Tela de debug (15/12/2026):** `debug.html` + `src/main-debug.js` (página
separada, sem link no menu). No jogo: pausa + step de 1 tick, velocidade,
moedas, invulnerabilidade, ciclo fixo (dia/noite), pulos infinitos, forçar o
próximo obstáculo, limpar pista, trocar o bot pelo nome do arquivo do genoma,
matar/reiniciar e inspetor ao vivo (sensores, ação do bot, próximo obstáculo).
No treino: pausa, step de tick, fechar geração, velocidade e modo corrida.
Para isso o `jogo.js` passou a devolver um handle de debug
(`window.__jogoDebug`), o tick do loop foi extraído (`tickJogando`/`tickVS`,
mesmo tick da simulação) e o `mundo.js` ganhou 3 ganchos de debug
(`forcarProximo`, `cicloFixo`, `pulosInfinitos`). **Bug achado no caminho:**
`escolherAcao` lia o buffer inteiro (8 posições) em vez das 3 saídas da rede e
podia escolher a ação 3 (inexistente) → corrigido em `rede.js` (visão só da
saída) com teste novo. Testes: **46/46**.

**Corrida focada no vencedor (15/12/2026):** `CORRIDA.vencedoresParaFechar` caiu
de 10 para **1**: o primeiro que chega na meta fecha a geração na hora. A
próxima população **desce do genoma dele** (`semente` em `proximaGeracao`,
`genetica.js`): a elite é clone do vencedor e todo filho cruza o vencedor com um
pai do torneio + mutação. O vencedor é quem chegou primeiro (menor `ticks` entre
os `acabou`). Teste cobre elite clonada em `testes/treino.test.js`.

**Escudo (17/12/2026):** power-up de UMA batida, com dois visuais:
`iron_kite.png` (64x64, recortado no conteúdo 34x52) quando o item está na
pista e a bolha animada `fx-shield-clean.png` (grade 8x6 de 64x64; up 9 →
idle 16 em loop → pop 10) quando equipado. No `mundo.js` o escudo é item como
a moeda (`TIPO.ESCUDO`, ignorado pelo sensor `proximoObstaculo`, não conta
obstáculo ultrapassado): 2% dos spawns (`JOGO.escudoChance`), topo em
`chaoY - 55`, e a próxima batida em cacto/pássaro/parede é absorvida (na
corrida, sem penalidade de velocidade), com 45 ticks de invulnerabilidade
(`ESCUDO.graciosoTicks`). A animação é só do render e derivada de
`mundo.tick`; as durações do atlas viram ticks em `config.js`. Debug: opção de
forçar o escudo e checkbox para equipar. Testes: **51/51** (5 novos em
`testes/escudo.test.js`).

**Ímã + moedas independentes + mergulho (17/12/2026):** o ímã é um power-up
de 8 s (`IMA.duracaoSegundos`) que atrai moedas num raio de 220 px
(`IMA.raio`, 480 px/s) e encurta o intervalo de spawn das moedas enquanto
dura. Se o dino bater num obstáculo com ele, não morre (na corrida, não leva a
penalidade), mas perde o ímã e METADE das moedas (`IMA.custoMoedas = 0.5`); o
escudo, se existir, é consumido primeiro. Um ímã por vez (e um escudo por
vez): o sorteio vira cacto enquanto o item está ativo, em cada mundo da
corrida. Visual: o preview 10× do ímã é reduzido para 33×37 no carregamento e
usado maior na pista e menor na mão (`IMA.mao`).
As **moedas saíram do stream dos obstáculos**: agora têm spawn próprio
(`MOEDA.intervaloMin/MaxSegundos = 2–4 s`, stream `seed + 101`), então não
disputam mais o slot do obstáculo; com o ímã o intervalo cai para 0,6–1,4 s.
**Agachar no ar** agora encurta a hitbox e multiplica a gravidade
(`MUNDO.gravidadeAgachadoAr = 2.5`): mergulho para desviar/pousar mais rápido.
Testes: **60/60** (9 novos em `testes/ima.test.js`; o teste da parede virou
comportamental para não depender de uma seed específica).

**Chuva de asteroides (15/12/2026):** à noite, o render desenha 9 asteroides com
rastro em diagonal (`desenharAsteroides` em `render.js`), com alpha acompanhando
o crossfade do ciclo. Puramente decorativo e determinístico (parâmetros da seed
do mundo, posição = f(tick)); some perto do chão e não aparece na caverna.
**Nuvens e asteroides passaram a ser desenhados ANTES da montanha** (dentro do
`desenharCenario`) para não atravessarem o contorno dela. Como a montanha é só
um contorno vazado, o interior dela agora é **preenchido com a cor do céu**
(preta de noite, branca de dia; `calcularContorno` + polígono no `render.js`) —
o que está atrás fica escondido de verdade. Testes: **45/45**.

---

**Rodada de otimização (19/12/2026):** auditoria em 4 frentes (core, site/
render/assets, genomas, código morto) e aplicação do lote aprovado pelo dono,
com fitness bit a bit idêntico antes/depois (treino seed 99 clássico e corrida)
e **69/69 testes** (9 novos em `testes/genoma.test.js`). Mudanças:

(Nesta máquina `node`/`python` não estavam no PATH: a verificação rodou com
Node v26 e Python 3.12 **portáteis em `%TEMP%\opencode`** — instalar Node 20+
e Python no PATH para as próximas sessões.)

- **Core:** colisão sem objetos por tick em `mundo.js` (`sobrepoeDino` com
  escalares; expressões idênticas às antigas caixas), impulsos compactados
  in-place, sensores com constantes locais, contadores no motor de treino
  (sem `every`/`filter` por tick em `treino.js`), pesos/vieses capturados na
  closure do executor em `rede.js`. Ciclo dia/noite **desligado nos mundos
  headless** (`config.ciclo=false` em `treino.js`/`avaliar.js`; o render força
  1×/frame no `mundoRepresentativo`).
- **Site/render:** folhas processadas compartilhadas entre instâncias (chroma
  1× só, não 2–3×) com boot em 2 estágios (críticos × escudo/ímã em segundo
  plano); solo não cria mais o render do PiP (genoma validado antes);
  noite cheia desenha 1 camada (sem o dia por baixo); canvas com escala por
  `devicePixelRatio` (máx. 2); paleta da população pré-computada; botões de
  toque só em `pointer:coarse`; `viewport-fit=cover` + safe-area; favicon,
  metas OG/theme-color. `window.__jogoDebug` só existe com `?debug` na URL.
- **Controle mobile novo (ideia do dono):** segurar o dedo na tela = agachar
  (no ar, mergulho); soltar = pular (toque rápido no ar = 2º pulo a 5 moedas);
  **botão BOOST dedicado** (⚡, chama `handle.usarBoost()`) para não brigar
  com o gesto — o ↓↓↓ continua valendo no teclado. Desligável na checkbox
  "Gesto na tela" (preferência em `localStorage`, chave
  `dino-ia-gesto-toque`). A casca corrige `data-modo` para solo se o genoma
  do bot falhar na validação.
- **Genomas:** `deJson` valida VALORES (número finito, arquitetura inteira
  positiva, camadas de vieses conferidas, ativação só `tanh`); o bot exige a
  arquitetura `[6,8,3]` no ponto de uso. `treinar.js`: gate anti-NaN (meta
  inválida não trava mais o salvamento), escrita atômica do campeão
  (tmp+rename) e `meta.modo`/`meta.maxTicks` nos treinos novos (modo
  divergente vira incomparável na leitura).
- **Limpeza:** `.gitignore` completo (antes de qualquer `git init`);
  `__pycache__/*.pyc` e `Hud.png` apagados; código morto fora (`DESENHO`,
  `CHROMA_KEY.cor`, `ASSETS.hud`, `contarParametros`, `pesoAleatorio`);
  docs reconciliados (contagens, §13 do PLANOS, F8, crédito das pedras).
  Os `chat1/chat2/chat3/chatUI1` (~21 MB) foram **resumidos em `CONVERSAS.md`**
  (editar esse arquivo a cada troca de máquina — foi para isso que ele existe)
  e os originais arquivados **fora do projeto**, junto com
  `genomas/treino-*/` e os `treino-*.log`, em `../arquivo-dino-ia/`.
  O script do GIF saiu do `chat1` para `tools/gerar_gif_vs.py`.
- **Publicação (F5):** `tools/publicar.py` monta `dist/` por allowlist
  (grafo de JS do navegador + 8 sprites + fonte/favicon + Legend of Speed +
  LICENSEs + `.nojekyll`/`_headers`): **341 KB** contra ~28 MB da raiz inteira.

> ⚠️ **Campeões clássicos desatualizados (achado da rodada):** revalidados em
> 19/12/2026, `melhor.json` marca média **166,8** e `legend-of-distance.json`
> **243,5** nas seeds 1001–5001 do ambiente atual (antes: ~5668 e ~4763 nas
> metas históricas de 13–14/12). NÃO são regressão da otimização: o fitness de
> treino novo ficou idêntico antes/depois, um treino do zero chegou a 2860 de
> validação em 80 gerações, e o Legend of Speed segue 5/5 na meta da corrida
> (média 110515). As mecânicas que entraram depois (parede, custo do pulo
> duplo, moedas em stream próprio, escudo/ímã, mergulho) degradaram a política
> antiga (pular e agachar em seguida no ar).
>
> **Retreino feito na mesma sessão (19/12/2026, a pedido do dono):** dois
> treinos candidatos em pasta temporária (pop. 300 × 300 gerações, seeds 1 e
> 7), comparados nas seeds comuns 1001–5001 e em 20 seeds novas (11–30), e só
> então promovidos — o caminho `--forcar` nem foi preciso. Novo
> `melhor.json`: ger.286, validação **2854,54**, teste-20 média 3115,5
> (mediana 5192,6; 9/20 mortes). Novo `legend-of-distance.json`: ger.176,
> validação própria 2477,28 (2086,9 nas seeds 1001–5001). O teto atual não é
> mais o episódio de 60 s: a **parede alta sem 5 moedas** derruba parte das
> seeds (a rede não vê moedas nos sensores) — 166,8 → 2854,5 é o tamanho real
> da degradação. Os arquivos antigos foram copiados para
> `../arquivo-dino-ia/genomas-antigos/historicos-2026-12-19/` antes da troca.

**GitHub (19/12/2026):** repositório criado em
<https://github.com/the-Marking/NeuralDino> (branch `main`, primeiro push
`0da32a4`). O remoto nasceu com um "Initial commit" só de README-template;
foi substituído pelo push com `--force-with-lease` (o README do projeto é o
nosso). Rotina daqui em diante: `git pull` no começo da sessão, `git add .` +
`git commit` + `git push` no fim. Nesta máquina o Git fica em
`C:\Program Files\Git\cmd\git.exe` — um terminal aberto antes da instalação
não o reconhece no PATH; abrir um terminal novo resolve.

> 📌 **Instrução permanente do dono para a publicação (anotada em 19/12/2026):**
> quando for publicar o site de verdade, o dono enviará um **comando explícito
> para o agente apagar os arquivos que só servem ao desenvolvimento do projeto**
> (ex.: `PLANOS.md`, `HANDOFF.md`, `CONVERSAS.md`, skills/`.agents`, testes,
> ferramentas) **da cópia publicada**. Até esse comando chegar, NÃO apagar nada
> do repo por conta própria — a `dist/` por allowlist já exclui esses arquivos
> sem precisar deletá-los do projeto.

---

**Indo para a F5 — publicação (19/12/2026, decisão do dono).** A fase deixou
de ser "pendente no `PLANOS.md`" e virou a fase atual. O que já está pronto
para publicar (verificado nesta sessão):

- `python tools/publicar.py` monta a `dist/` limpa: **26 arquivos copiados +
  `.nojekyll` + `_headers` = 28 arquivos, ~333 KB** (contra ~28 MB da raiz).
  O script segue o grafo de JS do navegador + os sprites usados; dev/testes/
  docs ficam de fora por allowlist — **nada precisa ser apagado do repo**
  (reforça a instrução permanente acima).
- Os caminhos são todos **relativos** (`assets/...`, `genomas/...`, imports
  `./...`), então o mesmo `dist/` funciona na raiz de um domínio, num
  subcaminho (`/NeuralDino/`) e dentro do iframe do itch.io. Não há caminho
  absoluto `/src/...` para quebrar.
- `index.html` já tem favicon, `description`, `theme-color` e OG
  title/description — mas **ainda não tem `og:url` nem `og:image`**: esses
  dois campos só fecham quando o domínio final existir (imagem 1200×630).
- Nesta máquina o `python` fora do PATH quebrou de novo no teste manual;
  rodou com o Python portátil em `%TEMP%\opencode\pyportable\python.exe`
  (registrado para a próxima sessão não perder tempo com isso).

**Onde publicar — opções avaliadas (decisão do dono pendente):**

| Host | Custo/limites (plano grátis) | Como publica a `dist/` | Ponto forte | Ponto fraco |
|---|---|---|---|---|
| **Cloudflare Pages** (recomendado p/ fase inicial) | Grátis, banda **ilimitada**, 500 builds/mês | Arrastar a pasta/`dist.zip` ou ligar o repo Git | URL limpa (`*.pages.dev`), respeita o `_headers` que já geramos, domínio próprio grátis depois, rápido no Brasil | Exige conta nova na Cloudflare (login do dono) |
| **GitHub Pages** | Grátis, site até 1 GB, ~100 GB/mês (limite suave) | GitHub Actions publicando o artefato `dist/` | Zero conta nova — o repo já está lá; URL `the-Marking.github.io/NeuralDino/` sai em minutos | Fica num **subcaminho** `/NeuralDino/`; ignora `_headers`; teto de banda menor se viralizar |
| **Netlify** | Grátis com franquia de banda mensal | Arrastar a `dist/` ou ligar o Git | Deploy por arrastar é o mais simples de entender | Franquia de banda pode acabar se o link bombar; mais um painel para aprender |
| **Vercel** | Grátis estilo "hobby" | Arrastar ou Git | Deploy muito bom | Plano hobby não é feito para uso comercial — atrapalha o plano futuro de anúncios |
| **itch.io** | Grátis | ZIP com `index.html` na raiz (até 1000 arquivos/500 MB) | Tem público de jogos indie; bom para **descoberta** | **Ruim como site principal:** o jogo roda num **iframe dentro da página do itch** — sem domínio próprio, OG/canonical são da página do itch, anúncios (AdSense) não funcionam bem dentro do iframe, URL/branding são do itch e cada atualização é um re-upload manual do ZIP |

**Plano da fase inicial (F5.1) — quando o dono escolher o host:**

1. Dono cria a conta/sessão no host escolhido (única parte que só ele faz) e
   publica a `dist/` atual. **Nenhum arquivo de dev é apagado do repo** — se o
   dono quiser uma limpeza extra da cópia publicada, vale a instrução
   permanente: só com comando explícito dele.
2. Teste com a URL pública (não só `localhost`): abas Jogar / Você × Bot
   (`?vs`) / Treino (`?aba=treino`), console sem 404 de sprite/fonte/genoma, e
   **teste no celular de verdade** — gesto "segurar = agachar, soltar =
   pular", toque rápido no ar = 2º pulo e botão BOOST dedicado (pendente
   desde a rodada de otimização).
3. Com o domínio/URL final: preencher `og:url` + `og:image` (1200×630) no
   `index.html`, ligar o site no campo "Website" do repo no GitHub e no
   README, e atualizar a mensagem ao canal Universo Programado com o link
   jogável.
4. Só então marcar os checkboxes restantes da F5 no `PLANOS.md` (host + OG
   final) e o "Pronto: link público" quando outra pessoa abrir o link e
   entender em 30 s. Aviso de cookies/privacidade e AdSense ficam para a
   etapa de monetização — **não** entram nesta fase inicial.

**Recomendação registrada:** publicar primeiro no **Cloudflare Pages**
(site próprio de verdade, banda ilimitada, `_headers` respeitado) e deixar
**GitHub Pages como espelho** rápido; itch.io só mais tarde, como vitrine de
descoberta, nunca como URL principal. Se o dono preferir não criar conta
nova agora, o caminho zero-conta é o GitHub Pages via Actions.

---

**Modo chefe perseguidor (27/12/2026):** implementado por decisão do dono
(após remover do catálogo a mecânica "3 pistas", que ele não quer no projeto).
O sapo das folhas em `assets/sprites 1_0/bosses/Frogger/` (move/hurt/tongue/
idle, recortes medidos por coluna de alpha em `ANIMACAO.chefe`) persegue o
dino num modo separado estilo corrida: bater não mata na hora, conta batida
e a **5ª devora**; objetos da pista (pedra/lata/caixa/tronco, spawn próprio
`seed + 202`) são auto-arremessados ao encostar com o dano 5/15/20/10 da
tabela do dono (vida 100, barra no topo); pressão constante do sapo e
**fúria abaixo de 50 HP**; céu avermelhado com asteroides sempre (só visual).
Decisão grande da sessão: **7º sensor** (distância do chefão, no fim da
lista) → rede `7→8→3`, genoma **`versao: 2`** com migração v1→v2 por padding
de zeros no `deJson` (campeões clássicos seguem bit a bit idênticos fora do
modo chefe — testado). Treino via `--chefe` no CLI e botão de modo cíclico
(3 estados) no treino ao vivo; humano em `index.html?chefe` (aba Chefão, sem
teto de ticks). Smoke de balanceamento: a pressão inicial (16px/s) era
impossível (baseline devorado em ~20–35s) → calibrada para 7/16 px/s com
spawn de objetos a cada 2–4s; baseline roteirizado agora vence 9/10 seeds em
~40–55s. Treino CLI de fumaça (3 gerações) salvou genoma v2 modo chefe.
Testes: **80/80** (11 novos em `testes/chefe.test.js`). Verificação visual no
navegador (chefe + treino chefe, sem erros de console) e `tools/publicar.py`
atualizado (15 sprites + LICENSE do pack crates; `dist/` 37 arquivos,
~393 KB). Pendências: **não há genoma chefe treinado ainda**
(o bot do modo chefe não existe — treinar com `--chefe --geracoes=300
--populacao=300` quando for promover um); a tela de debug não tem atalho
para o modo chefe; **SFX só depois** (decisão do dono); licença do pack do
sapo/`log.png`/`trash_sprite.png` sem README na pasta — conferir antes da
F5 (crédito do `crates` é obrigatório, item registrado no PLANOS).

**Ajustes do modo chefe a pedido do dono (28/12/2026):** o sapo estava
cortado na câmera (o vão da simulação de até 520px deixava ele fora da tela,
só a cara espreitava). Agora, conforme o esquema desenhado pelo dono: sapo
**inteiro à esquerda** e crescendo com a proximidade, **dino (e o mundo
visual) deslocados `CHEFE.deslocamentoDinoPx = 170`** para a direita dele
(só render — a simulação não muda), **barra de vida grande no topo** com o
número ao lado (vermelha; pisca laranja/vermelho e mostra "FURIOSO!" abaixo
de 50 HP). O dino corre no modo chefe com o frame de **olho arregalado**
(`ANIMACAO.dino.assustado`, x251 da folha do player). **Sem buracos/cavernas**
no modo (o sorteio vira cacto) e os **arremessáveis nascem no slot do
obstáculo** (`CHEFE.chanceObjeto`, stream `seed + 202`) — nunca sobre um
obstáculo. Baseline refez o smoke: 10/10 vitórias. Testes: **83/83**
(+3 em `testes/chefe.test.js`). Verificação visual no navegador (humano e
treino) sem erros de console.

**Correções visuais do chefe (28/12/2026, 2ª rodada):** (1) o dino não usa
mais SÓ o frame assustado: `CORRIDA_CHEFE = [...corrida, assustado]` (o
assustado entra como 1 dos 4 frames do ciclo); (2) a pedra arremessável
aparecia duplicada porque o recorte da folha pegava duas pedras empilhadas
(`h:29` → **`h:13`**, só a pedrinha de cima); (3) a animação de devorar usa
`frogger_tongue.png` (8 frames) e o mundo mantém o relógio andando por
`CHEFE.devorarAnimTicks = 64` **antes** do GAME OVER (humano: `tickJogando`
retorna true durante a janela; treino: campeão não pausa durante a língua —
corrigido o `pausaCampeao` que cortava a animação). Testes: **84/84** (+1:
relógio da devoração).

**F6a implementada (29/12/2026) — perfil local, cofrinho, 5 slots e treino pago:**
primeira fatia do multijogador, tudo local, sem dependência nova e sem tocar
na simulação (determinismo intacto). O que entrou:

- **`src/core/perfil.js`** (novo): perfil JSON versionado (`versao: 1`, chave
  `dino-ia-perfil`) — moedas, 5 slots (compráveis até 15 na F6b), boas-vindas,
  estatísticas. Storage injetável (testes usam Map falso); JSON corrompido
  recomeça perfil novo em vez de quebrar; `exportar/importarPerfilTexto`
  validam versão/valores (botões na tela ficam para a F6d).
  `recompensaSolo` = sobra + 5 por bloco de 10 s (ceil); `recompensaCorrida`
  = sobra + posição (10/8/5). `debitarMoedas` nunca deixa saldo negativo.
- **`src/config.js`**: seção `ECONOMIA` (10 moedas iniciais, 5 gerações
  grátis, 1 moeda/geração, blocos 50/100/300, fórmulas acima, slots e preços).
- **Crédito de fim de episódio:** `jogo.js` ganhou `opcoes.aoFinalizar`
  ({tipo, moedas, segundos, posicao, venceu}, 1x por episódio, rearmado no
  reiniciar) chamado nos 3 fins (morreu, venceu chefe, fim do VS). Quem
  credita é o `main.js` (carteira no perfil + linha "Carteira" no painel +
  seletor de bot do VS populado dos slots, trocando o cérebro via
  `trocarBot`). `?debug` passa `aoFinalizar: null` — debug não gera moedas
  (verificado no navegador: perfil inalterado após morte em sessão debug).
- **Treino pago (`treino-ui.js` rewired):** motor só nasce ao pagar o bloco
  (setup abre na abertura da aba; tela fica limpa até lá). Orçamento conta
  gerações fechadas — inclusive o "fechar geração agora". Ao zerar: pausa e
  reabre o setup com "Estender". "Continuar (já pago)" cobre o pause/reopen
  com saldo. Origem pode ser população nova ou **slot** (motor ganhou
  `genomaBase` + `mutacao`: população inicial = clones do bot mutados;
  escolhe população/taxa/sigma; genoma validado via `deJson` ANTES de debitar).
  Boas-vindas = bloco de 5 grátis 1x por perfil. Assistir campeão não gasta
  (anima sem orçamento). Salvar campeão (grátis) grava `paraJson` com meta
  (geração, fitness, modo, origem) no slot escolhido.
- **Verificação:** `node --test` **97/97** (13 novos: 10 em
  `testes/perfil.test.js` + 3 de genomaBase em `treino.test.js` — taxa 0 =
  clone exato e fitness = `simular()`). Navegador (servir.py): solo creditou
  +5 e salvou perfil; setup mostrou custo/carteira e desabilitou "Começar"
  sem saldo; boas-vindas treinou 5 gerações e esgotou (setup reabriu,
  Estender desabilitado); campeão salvo no slot 1; continuar-de-slot debitou
  200→150 com orçamento 50; seletor do VS listou o bot do slot; `?debug` não
  creditou. Bugs achados e corrigidos na verificação: guard de
  `atualizarSetup()` rodava antes de tirar o `hidden`; rótulo do botão pausar
  ao esgotar o bloco. `dist/` via `publicar.py`: 37 arquivos (~453 KB),
  `perfil.js` entra pelo grafo de imports (nada a ajustar na allowlist).
- **Assunções registradas:** export/import de perfil só como funções (sem
  botões — tela de perfil é F6d); slot guarda o fitness do treino no `meta`
  (sem força multi-seed recalculada — isso é o F7); trocar o bot no seletor
  do VS troca o cérebro na hora (vale 100% na revanche).
- **Próximo passo:** validação visual do dono (joga → treina → salva → corre
  contra o bot) e **F6b** (slots 6–15 + cosméticos; visual no chat de UI).

**Docs compactados + F6d (home) antecipada (29/12/2026, decisão do dono):** o
dono pediu para atualizar chats/planos/handoff a partir desta conversa,
"compactar o chat" (o resumo compacto mora em `CONVERSAS.md` § chat atual (2)
+ timeline item 6 + estado ao fim de 29/12, e nas seções do fim deste arquivo)
e começar a **página inicial** — que no roadmap era a F6d, depois da F6b/F6c;
a ordem foi antecipada por decisão explícita do dono (F6b/F6c seguem
pendentes). O que entrou:

- **`index.html` virou a home** (hero, cards de modos, como funciona em 3
  passos, perfil com carteira/nome/avatar inicial+cor/slots/export-import,
  ranking placeholder "chega na F7"); **a casca antiga foi preservada
  intacta em `jogar.html`** (cópia byte a byte + links da nav). Cards
  Campanha/Duelo online entram como "em breve" (F6c/F7). Cards Solo/VS/Chefão/
  Treino apontam para `jogar.html`, `jogar.html?vs`, `jogar.html?chefe`,
  `jogar.html?aba=treino`.
- **`src/home.js`** (novo): renderiza carteira/slots do perfil, salvar nome,
  exportar (download JSON) e importar (valida antes de trocar) — **fecha a
  ressalva da F6a** ("export/import só como funções"). Textos novos em
  `src/idioma.js` (PT/EN) + correção do link `rodapeHtml` → `jogar.html`.
- Links atualizados em `jogar.html` (nav + aba Início), `treino.html`
  (redirect → `jogar.html?aba=treino`), `debug.html`, comentário de topo do
  `src/main.js` e `tools/publicar.py` (allowlist + grafo + `_headers` ganham
  `jogar.html`; `dist/` = 39 arquivos, ~474 KB).
- **Verificação:** `node --test` **97/97**; navegador: home mostra carteira
  (150 da sessão de testes), slot "Campeão g4" listado e cards corretos;
  `jogar.html` boota com carteira; `treino.html` redireciona para
  `jogar.html?aba=treino` com o setup pago aberto. Sem erros de console.
  Screenshot conferida pelo agente — **validação visual do dono segue
  pendente** (roteiro: roda `python servir.py`, abre a home, clica Jogar →
  morre e confere +moedas; Treino paga/boas-vindas; salva campeão; volta ao
  VS e escolhe o bot no seletor).
- **Git não rolou nesta pasta:** `git status` → "not a git repository"
  (esta cópia em `Documents\bagui-do-davz\...` não é o clone ligado ao
  GitHub). Commit/push pendentes no ambiente onde o repo está ligado.
- **Armadilha nova:** sessão anterior deixou um `servir.py` zumbi na porta
  8000 (aceitava e fechava sem responder — `ERR_EMPTY_RESPONSE` no browser);
  se a home der resposta vazia, matar o dono da porta
  (`Get-NetTCPConnection -LocalPort 8000`) e subir de novo.
- **Próximo passo:** validação visual do dono → **F6b** (slots extras +
  cosméticos) → F6c. Visual final da home e publicação Netlify seguem no
  chat de UI/publicação.

**Visual da home aprovado pelo dono (29/12/2026):** o dono gostou do visual
atual da home (declarado provisório: ele pretende criar imagens e sons
próprios para adicionar depois — nada feito ainda). A validação visual do
loop da F6a (joga → treina → salva → corre contra o bot) segue pendente.
Git: commit `0fafdf1` enviado ao GitHub nesta máquina (repo inicializado
nesta pasta; credenciais antigas de outra conta foram apagadas do Windows —
403 resolvido, push com `--force-with-lease`).

**Publicação provisória pelo Netlify (29/12/2026, decisão do dono):** o dono
decidiu começar a publicação (de modo provisório) pelo **Netlify** — a
recomendação anterior (Cloudflare Pages) fica como opção para depois. Passos:
o dono cria a conta e arrasta a `dist/` (ou `dist.zip`) gerada por
`tools/publicar.py` → URL `*.netlify.app` na hora. O Netlify lê `_headers`
(mesmo formato do Cloudflare Pages), então o `dist/` atual deve funcionar como
está — conferir no teste público que os módulos ES não ficam presos em cache.
Com a URL pública: preencher `og:url` + `og:image` (1200×630), testar no
celular e só então marcar os checkboxes da F5. Host/domínio/OG continuam sendo
assunto do chat de UI/publicação. Para o F7, o Netlify Functions roda
JavaScript (Node) — dá para reusar o mesmo core JS no servidor do duelo.

**Realocação de itens + escudo/ímã independentes (30/12/2026):** itens que
nasceriam dentro de um obstáculo sólido (cacto/pássaro/parede/buraco) agora são
empurrados para a **direita** dele (+ `ITENS.folgaPx = 24`), mais para fora da
tela — `realocarItem`/`afastarItensDoObstaculo` em `mundo.js`, nos dois sentidos
(item sobre obstáculo e obstáculo sobre item que esperava na borda). Isso
permitiu tirar escudo/ímã do slot do obstáculo: eles nascem de um **stream
próprio** (`rngItem = seed + 303`, seção `ITENS` no config: sorteio a cada 2–4 s,
`chanceEscudo 0.07` / `chanceIma 0.05`), como as moedas. Regra "um de cada por
vez" agora cobre equipado **e** item não coletado na pista. `JOGO.escudoChance`/
`imaChance` removidos. Buraco conta como sólido pela horizontal (vão no chão).
A atração do ímã pode levar moedas sobre obstáculos durante o jogo (gameplay,
não spawn). Spec §5.5 nova; testes: **103/103** (+6 em `testes/spawn-itens.test.js`,
1 reescrito em `ima.test.js` para o stream novo). Determinismo intacto (mesma
seed + genoma = mesmo resultado); o curso de obstáculos mudou de consumo de RNG
(as faixas de item saíram), então os legends podem pedir retreino fino.

**Decisões de contas, economia e treino fechadas com o dono (29/12/2026):**
planejamento do multijogador fechado (nada implementado ainda; contrato em
`PLANOS.md` §5.1 / §5.1.1 e roadmap F6a–d / F7a–c):

- **Ordem:** F6 em 4 sub-fases (F6a perfil local + cofrinho + 5 slots + treino
  pago; F6b lojinha: cosméticos + slots extras; F6c campanha + duelo local
  melhor de 3; F6d home em página separada) e F7 em 3 (F7a backend + login +
  nuvem; F7b duelo no servidor + pontuação; F7c ranking).
- **Conta:** convidado por padrão (abre e joga sem login); login social
  Google + GitHub opcional, obrigatório só para nuvem/ranking/duelo online.
  Nome de exibição + username único (editável 1x). Avatar emoji/inicial + cor.
- **Dados:** F6 em `localStorage` (perfil JSON versionado, export/import);
  F7 servidor é a fonte da verdade, local vira cache. Migração: conta nova
  importa tudo; conta existente mantém a nuvem e oferece copiar bots locais
  para slots vazios (não soma moedas).
- **Slots:** 5 inclusos; extras 6º–15º crescentes 100→1000 (total 5.500).
  Conta nova: 5 slots + 10 moedas + treino de boas-vindas de até 5 gerações.
  No F6 não importa genoma JSON direto para slot (só bot treinado no navegador;
  `?genoma=` de dev continua).
- **Treino:** 1 moeda/geração (população 200), pago em bloco adiantado
  (50/100/300, extensível); começa de população nova OU de um bot de slot
  (população inicial = clones do bot com mutação; o jogador escolhe população,
  taxa de mutação e sigma); salvar o melhor no slot é grátis.
- **Moedas:** solo = sobra da partida + 5 moedas por 10 s vividos (arredonda
  para cima — 12 s → 10 moedas, 1 s já dá 5); corrida = sobra + bônus de
  posição (1º 10, 2º 8, 3º 5); campanha +20/vitória. Sem paywall para comprar
  moeda (ads + jogar; não é promessa).
- **Cosméticos:** recolor, arte nova e nick acima do dino em cores/fontes
  diferentes (arte visual → chat de UI/publicação).
- **Ranking/elo:** pontuação fixa por posição (não depende do elo do
  adversário), começa em 100; duelo 1×1: 1º +30 (20 + 10 de bônus), 2º −20;
  corrida com 5+ bots: 1º +30, 2º +28, 3º +25, 4º +20, 5º ou abaixo −20;
  permanente, sem temporada. Duelo melhor de 3 seeds no servidor; empate por
  seed = primeiro na meta, senão mais longe; máx. 3 duelos ranqueados por par
  por dia. Backend roda o mesmo JS do core (Netlify Functions/Node).
- **Modos bot × bot (catálogo, detalhados noutro chat):** corrida bot × bot
  com 10 jogadores (cada um com seu melhor bot), corrida jogador × próprio
  bot, chefe bot × bot com itens para atrapalhar adversários; economia própria.
- **Próximo passo de código:** F6a. Em paralelo (chat de publicação): publicar
  a `dist/` provisória no Netlify e fechar a OG image da F5.

**Git + UI mobile (29/12/2026, 2ª parte da sessão):** depois do commit
`0fafdf1` (F6a/F6d; repo inicializado nesta pasta, push ao GitHub com
`--force-with-lease` — o 403 era credencial antiga da conta `gemsilva`, apagada
do Gerenciador de Credenciais do Windows), o dono testou o jogo no celular
(Redmi Note 14) e pediu ajustes visuais, todos em `jogar.html` + `src/jogo.js`
+ `src/main.js` + `src/idioma.js` (simulação intacta; `node --test` **97/97**):

- **Ajuda "?" no treino pago:** População, Taxa de mutação e Sigma ganharam um
  `?` dourado com balão explicativo no hover/foco (foco cobre o toque); textos
  PT/EN em `ajudaPopulacao`/`ajudaTaxaMutacao`/`ajudaSigma` no `idioma.js`.
- **Abas de modo numa linha arrastável** (≤900px): rolam na horizontal sem
  quebra (fonte 10px, altura 40px, scrollbar escondida). A aba **Início** saiu
  e o **logo DINO IA virou link para `index.html`** (`.logo-link`).
- **Layout do sketch do dono no celular:** ordem HUD → canvas → botões →
  alternador → estatísticas → painel do bot (VS) → teclas → cartão, via
  `display:contents` em `.palco`/`.lateral` + `order`. Canvas fica na
  **proporção natural 660×320 (~2:1, mundo inteiro, sem corte)** — cortes
  tentados antes (660×205 e 660×175) foram revertidos: ficou menor e fatiou o
  dino na caverna (classe `na-caverna` removida do `jogo.js`). Margens
  laterais de 6px no celular.
- **Botões x gestual:** botões Pular/Agachar (72px; 54px ≤700px) são o
  **padrão** no 1º acesso (`dino-ia-gesto-toque === '1'` = gestual); no modo
  gestual os botões somem e uma **barra única de BOOST** (só VS) aparece; o
  botão ⟳ alterna e grava na mesma chave do localStorage de antes (a checkbox
  antiga saiu).
- **HUD compacto acima do canvas** (`#hud-partida`, só ≤900px; escondido no
  desktop): timer + progresso do VS (`Você: X/100000px · Bot: Y/... ·
  BOOST n/15`, com pronto/ativoagora) ou timer + 🪙 moedas (solo/chefe).
  No mobile o painel lateral do VS fica só com seletor de bot + PiP (sem título
  nem placar duplicado) e o painel "Tempo de corrida" do solo/chefe some.
  `jogo.js` alimenta os dois conjuntos (`stat-*` e `hud-*`).
- **Estado:** as mudanças desta 2ª parte foram commitadas depois
  (`8b98e9d`, enviado ao GitHub em 30/12 junto com a leva seguinte).
  Gate aberto: validação visual do dono no Redmi; depois **F6b**.
- **Armadilha:** um `servir.py` zumbi na porta 8000 responde vazio
  (`ERR_EMPTY_RESPONSE`) ou continua como ouvinte após `Stop-Process` — matar
  pelo dono da porta (`Get-NetTCPConnection -LocalPort 8000`) e conferir a
  contagem antes de subir de novo.

**Teacher Mode / "aprende com você" (30/12/2026):** implementado na aba de
treino (`jogar.html?aba=treino`), **só no clássico** por enquanto. Botão
"🎓 Professor" abre `#professor-painel`; custa **300 moedas**
(`ECONOMIA.professorCusto`, debitadas 1× no início do lote). O jogador faz
**5 partidas** clássicas no MESMO canvas do treino (teclado capturado em fase
de captura + botões de toque `.toque`); cada tick grava `{sensores[7], ação}`
(`src/professor.js`). Um overlay no canvas (canto direito) mostra os 7 sensores
com barras/valores, ação atual, contagem de amostras e banners de partida/
treino/conclusão. No fim, `src/core/clonagem.js` treina a MESMA rede 7→8→3 por
**backprop/Adam em lote completo** (CE ponderada por frequência de classe;
`PROFESSOR` no config; seed fixa → determinístico) e devolve genoma v2 válido.
O resultado mostra acurácia + balanceada e permite **salvar no slot do perfil**
(`salvarBotEmSlot`, modo `classico`, `meta.origem='teacher-mode'`) e **baixar
teacher-mode.json**. O controller tem loop rAF próprio; `treino-ui` trava o GA
no `frame()` enquanto `professor.ativo()` e ignora o atalho de Espaço.
Verificado no navegador (5 partidas auto-jogadas, 6792 amostras, 75%/56%,
salvou no slot 1, sem erros de console) e **107/107 testes** (+4 em
`testes/clonagem.test.js`). Decisões do dono: clonagem direta (não GA guiada),
slot + download, sem modo "assistir" — só número de precisão. Pendente:
auditoria visual/humana do dono e, se aprovar, estender a outros modos.

**Lojinha F6b (30/12/2026):** implementada na home (`index.html`, seção
"Lojinha"), com lógica pura em `src/core/perfil.js` e catálogo `LOJA` em
`src/config.js`. (1) **Slots 6–15** por `precosSlotExtra` (100→1000, teto 15):
`comprarSlotExtra` debita, incrementa `slotsComprados` e estende `slots`; sem
saldo não compra (nunca endivida). (2) **Cosméticos só-código**: recolor do dino
(tint no sprite via `info.cor`), nick acima do dino com cor+fonte (`desenharNick`
no render, contorno escuro p/ legir dia e noite), avatar emoji+cor na home.
"Arte nova" fica para o chat de UI, como manda o plano. Cada item: compra uma
vez, equipa/desequipa só o que possui; `cosmeticoEquipado` ignora id inválido.
(3) Perfil ganha `cosmeticos { possui, equipado }` com merge no `normalizarPerfil`
(perfis antigos importam sem migração manual). O jogo lê o equipado uma vez por
partida (refresca no restart) — não toca na simulação/fitness. Verificado no
navegador: comprou slot (5→6, próximo 200) + 4 cosméticos, dino dourado com nick
"Marking" em fonte pixel, avatar 🦖, tudo persiste ao recarregar. **113/113
testes** (+6 em `testes/loja.test.js`); paridade de idioma 210/210. Pendente:
auditoria visual do dono e o visual final da loja no chat de UI/publicação.

**Campanha F6c (31/12/2026):** escada de 8 NPCs + duelo melhor de 3, tudo local.
- **NPCs:** `genomas/campanha/nivel-1..8.json`, gerados por
  `tools/gerar_npc_campanha.mjs` (pool = rede aleatória + Legend of Speed
  degradado em vários sigmas + Legend intacto; mede fitness de corrida em 8
  seeds, ordena e amostra 8 pontos espaçados). **Decisão registrada:** a
  medição mostrou que no modo corrida o fitness SATURA (até rede aleatória
  termina a prova, ~72k), então habilidade sozinha não escala dificuldade; o
  eixo que separa degraus numa corrida é o **ritmo** → `CAMPANHA.handicapVelocidade`
  (0.60→1.24) multiplica a velocidade do mundo do BOT por nível (o humano corre
  com física normal). Genomas ordenados por fitness medido + handicap = escada
  monotônica.
- **Duelo:** **bot × bot** (decisão do dono, 31/12): o jogador escolhe qual bot
  dos seus slots — ou o Legend of Speed da casa — enfrenta o NPC; os dois lados
  rodam autônomos no motor do VS/corrida (`executorA` dirige o mundo do
  jogador), rounds auto-avançam após 1,5 s e um ⏩ 8× acelera a espectação.
  Empate por seed não pontua; se após as 3 ninguém fez 2, leva quem tem mais
  rounds (igualdade = nível NÃO vencido). **Voltar** cancela sem pagar nem
  perder. Rounds da campanha **não creditam** a recompensa de corrida por seed
  (evita farm); só o +20 do nível, **uma vez** (`registrarVitoriaCampanha`).
- **Perfil:** versão **2** com `migrarPerfil` v1→v2 (acrescenta
  `campanha.vencidos`); merge/limpeza no `normalizarPerfil` (dedupe, fora da
  faixa some). Escada na aba `?aba=campanha` (✓/▶/🔒, progresso X/8, nível atual
  clicável) e card da home sai do "em breve". Placar do duelo desenhado no
  canvas (nível · round · você×bot).
- **Verificação:** `node --test` **120/120** (+7 em `testes/campanha.test.js`:
  migração, recompensa única, nível inválido, limpeza de vencidos, zerar
  campanha, integridade dos 8 NPCs, handicap crescente); paridade de idioma
  228/228; navegador: venceu nível 1 (2×0, +20 moedas, escada 1/8, nível 2
  atual) e desistiu do nível 2 (sem pagar, volta à escada), sem erros de
  console novos. `tools/publicar.py` inclui os 8 NPCs na `dist/`.
- **Bug achado e corrigido no caminho:** `camp` estava `const` e o
  `novoDueloCampanha` (2º duelo no mesmo handle) reatribuía → `TypeError`;
  virou `let`.

**Legends só em debug + página admin (31/12/2026, decisão do dono):** os
genomas `legend-of-speed` / `legend-of-beasts` **não vão mais no site final**:
saíram da allowlist do `tools/publicar.py` (o `dist/` agora tem só os 8 NPCs da
campanha em `genomas/`) e todos os usos viraram ferramenta de `?debug` —
(1) o bot padrão do VS passou a ser o **1º bot dos slots do jogador**
(`resolverGenomaVs`: `?genoma=` > slot > legend só com `?debug`; sem nenhum cai
no solo com aviso no console); (2) o assist do Legend of Beasts no chefe só
carrega com `?debug`; (3) a opção "Legend da casa" no seletor da Campanha só
existe com `?debug` (sem bots próprios o seletor fica desabilitado e o duelo
mostra o aviso "treine e salve um bot"). O rodapé e o `botPadrao`/link de
download do legend saíram do HTML/i18n. **Admin:** nova `admin.html` +
`src/admin.js` (senha de sessão em `sessionStorage`, edita carteira, cosméticos
da loja, slots de bot, progresso da campanha e export/import do perfil). Ela
**não é referenciada** por `index.html`/`jogar.html`, então o grafo do
`publicar.py` a exclui do `dist/` (verificado: `dist/` sem `admin.*` e sem
`legend-*`); o único link fica na `debug.html` (também não-shippada). Verificado
no navegador: admin loga e edita (777 moedas, cor-ouro), VS sem bot cai no solo
sem pedir legend, campanha sem bot trava o seletor. **120/120 testes**, paridade
244/244.

**Idioma EN/PT, SFX, corrida 65k e fixes visuais (30/12/2026, 1ª metade da
sessão — registrado aqui em 31/12):** o site ganhou **tradução PT/EN completa**
(`src/idioma.js`, atributos `data-i18n`/`data-i18n-html`/`data-i18n-title`/
`data-i18n-aria`, troca persistida em `dino-ia-idioma` com reload; hoje 244
chaves com paridade conferida por script) + barras de progresso da corrida.
**SFX:** como o modelo não gera áudio, os efeitos são **sintetizados por código**
(`tools/gerar_sfx.py` → `assets/sfx/*.wav`, player em `src/audio.js` via
WebAudio); botão 🔊 persistido em `dino-ia-som` (a nota de 28/12 "SFX só
depois" foi superada). **Corrida:** meta caiu para `CORRIDA.metaPx = 65000`
(`maxTicks` 12000) e os **legends foram retreinados** no ambiente atual —
`legend-of-speed` promovido e **`legend-of-beasts` criado** para o assist PiP
do modo chefe (hoje o assist só carrega com `?debug`, ver entrada de 31/12).
**Fixes visuais/de jogo:** animação de devorar refeita (sapo estático, língua
conectada, dino arrastado e engolido); **bug de congelamento** no render — um
`t` local sombreava o `t()` de tradução → renomeado para `traduzir`; restart
por toque no solo mobile. **Skills:** poda em `skills-lock.json` (7 mantidas /
13 removidas — gsap×8, caveman, find-skills, minimal, glassmorphism, video-lens
— e 4 adicionadas: systematic-debugging, code-review, handoff, accessibility).

**Git (31/12/2026):** toda a leva da sessão foi commitada e enviada ao
`github.com/the-Marking/NeuralDino` (branch `main`, em sync com `origin`):
`8b98e9d` (UI mobile de 29/12, que estava pendente), `d6583ac` (SFX +
legends retreinados + corrida 65k + assist do chefe), `7028c44` (Teacher Mode +
realocação de itens + skills), `06440a1` (F6b + F6c + Legends só-debug +
admin fora do dist; incluiu `loja.html`/`src/loja.js` de sessão paralela para o
repo ficar coerente — a home já linkava a loja). Working tree limpo, com UMA
exceção proposital: `assets/_baixados_sem_licenca/` seguia **untracked** (assets
sem licença não entram num repo público; decisão de licença é do dono).
**Atualização do fim do dia (ver última seção):** a pasta não estava mais no
disco na checagem das 14:48 (e o `git status` não a lista); a lata do repo já é
arte original gerada por `tools/gerar_sprite_lata.py`.
Lembrete: no PowerShell o stderr do `git push` aparece como
`NativeCommandError` mesmo quando o push dá certo — conferir com
`git status`/`git log` em vez de confiar no "erro".

**Header novo da casca + loja em página própria + créditos (31/12/2026, 3ª
leva do dia — tarde):** trabalho de estrutura/UI desta sessão. O código (header,
loja separada, créditos, lata, F6c/admin do outro chat) foi tudo commitado no
**`06440a1` (31/12 01:21)**; os docs do outro chat (seção Idioma/SFX/Git +
CONVERSAS chat 3) entraram no **`78392e3` (14:44)** e ambos já estão no
`origin/main` (conferido: `origin/main` == `78392e3`). A mensagem do `06440a1`
cita F6b/F6c/legends/admin mas **não** o header/loja separada/créditos/lata,
que também estão no pacote. Esta seção e a seção "chat atual (4)" do CONVERSAS
foram escritas **depois** do `78392e3`, a pedido do dono, e seguem sem commit
até ele mandar.

- **Cabeçalho do `jogar.html` refeito no sketch do dono (31/12):**
  - Linha superior `.topo-linha`: logo (volta à home) + `.topo-controles` com
    **switch segmentado `#grupo-solo`/`#grupo-bots`** (`aria-pressed`),
    **dropdown de idioma** (`#botao-idioma-menu` + `#menu-idioma` +
    `[data-idioma-opcao]`, `instalarMenuIdioma()` em `idioma.js`; fecha em
    clique fora/Esc e atualiza `#idioma-codigo`), **chip de moedas**
    `#topo-carteira` (link para `loja.html`, title pela chave `lojaSecao`) e
    **chip de perfil** `#topo-perfil` (link `index.html#perfil`;
    `inicializarChipPerfil()` em `main.js` usa o avatar equipado ou a inicial
    do nome com cor HSL estável).
  - Abas divididas em **duas navs**: `#abas-solo` = Clássico/P×B/Chefão;
    `#abas-bots` = Treinamento/Campanha/Duelos. **Duelos é
    `<span class="aba-bloqueada" aria-disabled="true">`** com tooltip da F7
    (não é link). O switch é deduzido do modo pela URL via `GRUPOS_MODO`
    (`solo/vs/chefe` → Solo; `treino/campanha` → Bots); clicar no outro grupo
    **navega** para a primeira aba dele (`jogar.html` ou
    `jogar.html?aba=treino`); grupo ativo não recarrega.
  - `atualizarCarteira()` agora escreve em `#stat-carteira` (painel) **e**
    `#topo-carteira`. Chaves i18n novas PT/EN: `abaClassico`, `abaPxB`,
    `abaTreinoCurto`, `abaDuelos`/`abaDuelosTitulo`, `grupoSolo`, `grupoBots`,
    `grupoModosRotulo`, `idiomaRotulo`, `perfilAtalho`.
  - CSS mobile `≤700px`: controles compactos (`flex-wrap: nowrap`, chips
    38–40 px). Validado em iframe 390×844 (mesma origem): `scrollWidth` 375,
    sem overflow horizontal, chips numa fileira só (a 1ª versão quebrou o
    perfil para a 3ª linha; reduzir paddings/fonts resolveu). **Não substitui
    o teste no Redmi de verdade.**
- **Loja saiu da home:** agora é **`loja.html` + `src/loja.js`** (lógica
  movida de `home.js`/seção da home); a `index.html` ganhou o atalho
  `#botao-loja` (link `<a href="loja.html">`) no topo, entre carteira e idioma,
  e a seção da loja foi removida de lá. O botão simples
  `#botao-idioma`/`instalarBotaoIdioma()` segue na home e na loja; o dropdown
  existe só no `jogar.html`. `tools/publicar.py` inclui `loja.html` no grafo,
  nos arquivos fixos e no `_headers`.
- **Créditos/licenças:** nova seção `#creditos` na `index.html` (11 itens; o
  texto real fica em `creditosHtml` PT/EN no `idioma.js` — o HTML está em EN
  como fallback), com sapo Admurin, tronco Haven-Aqua, ímã
  Collaborapix/Vecteezy (atribuição obrigatória) e a lata declarada arte
  própria. O rodapé ganhou link `#creditos`.
- **Lata sem licença:** o `trash_sprite.png` do Vecteezy Pro baixado sem Pro
  pelo dono foi substituído por **arte original 22×32** gerada por
  `tools/gerar_sprite_lata.py` (157 bytes no commit; o antigo tinha 342). O
  original foi quarentenado em `assets/_baixados_sem_licenca/` (fora da
  allowlist); **no momento deste registro (31/12) essa pasta não existe mais
  no disco** — era untracked e nunca foi commitada; se o original for
  necessário, só no download/backup do dono.
- **Verificação final desta sessão (reconfirmada ao escrever este handoff):**
  `node --test` **120/120**; navegador sem erros em solo/vs/chefe/treino/
  campanha, dropdown PT↔EN, home e loja (15 itens). `dist/` rebuildada agora:
  **66 arquivos do grafo + `.nojekyll` + `_headers` = 68 arquivos no disco,
  767.211 bytes (~749 KB)**; `dist/loja.html` e os 8 NPCs presentes;
  `dist/genomas/` contém só `campanha/` (legends fora, decisão do
  `06440a1`).
- **Pendências que esta sessão deixou:**
  1. Validação do dono no **Redmi Note 14** (toque no switch, dropdown, abas
     arrastáveis) — o iframe 390 px simula largura, não toque/GPU.
  2. Este complemento de docs (esta seção do HANDOFF + a seção "chat atual (4)"
     do CONVERSAS) ficou **sem commit**; código e docs anteriores já estão no
     `origin/main` (`06440a1`, `78392e3`). Se o outro chat commitar antes,
     conferir `git pull --rebase` (os docs são os únicos arquivos em disputa).
  3. `PLANOS.md` com textos defasados (não editado porque o pedido foi só docs
     de conversa): F6b (linha ~312) ainda diz "UI na home (seção Loja)" —
     agora é `loja.html`; título da F6d (linha ~336) ainda diz "F6b/F6c
     seguem pendentes" (ambas ✅); F6c (linha ~327) ainda cita "Legend of Speed
     da casa" no seletor (só com `?debug` após o `06440a1`); o checkbox de
     créditos da F5 (linha ~281) segue `[ ]` embora `#creditos` exista e vá
     para a `dist/`.
  4. **Netlify:** arrastar a `dist/` atual (nunca a raiz do repo) no
     `app.netlify.com/drop`; a dist já reflete o HEAD.
  5. **Tronco `log.png`:** permissão da Haven-Aqua segue pendente; se for
     negada ou não responder, substituir por arte original como foi feito com
     a lata.
  6. **F7:** recomendação desta sessão = **Supabase** (Postgres + Auth
     Google/GitHub) acessado **exclusivamente por Netlify Functions** rodando o
     mesmo JS do core (chave não vaza, anti-cheat no servidor, sem dependência
     no front; free tier pausa após ~7 dias inativo). O dono **não bateu o
     martelo**; o PLANOS segue com "Netlify Functions/Node + banco" genérico.
  7. Servidor: `python servir.py` na 8000 foi reaberto ao atualizar estes docs
     (a porta estava livre); se cair de novo, checar listener zumbi
     (`Get-NetTCPConnection -LocalPort 8000`) antes de subir outro.

**F7a+F7b — nuvem Supabase e duelo no servidor (31/12/2026→01/01/2027, decisão
do dono):** o backend da F7 é **Supabase** (decisão do dono; a menção antiga a
Netlify Functions no PLANOS foi sobrescrita na bullet da F7a). **Sem
dependência nova** (regra 6): `src/core/nuvem.js` fala com PostgREST/GoTrue por
fetch puro; a publishable key mora em `NUVEM` no `src/config.js` (pública por
design — quem limita é o RLS) e a service_role só existe dentro da Edge
Function. `docs/supabase/schema.sql` (rodado pelo dono no SQL Editor):
`perfis_nuvem`, `bots_nuvem`, `duelos`, `elo_historico` + RLS dono-só-dono +
view `ranking_publico` (id/nome/avatar/elo — **moedas não são dado público**;
a 1ª política abria a linha inteira e o smoke pegou, corrigida; `create or
replace view` não muda lista de colunas, então é drop+create). Login convidado
= Anonymous sign-in do Supabase (o 422 `anonymous_provider_disabled` era toggle
não salvo). Home: botão "☁ Sincronizar" (`sincronizarPerfil`: 1º acesso sobe o
local; depois a nuvem manda em moedas/identidade e bots locais copiam para
slots vazios) + seção de duelos (ranking ao vivo, desafio, resultado com
rounds e delta de elo) + **desafio por link** `?duelo=<id>` com banner
"Aceitar duelo". **F7b servidor:** Edge Function `validar-duelo` (deploy Via
Editor): bearer validado no GoTrue, máx. 3 duelos/par/dia, genomas lidos com
service_role (o rival usa o 1º bot dele — quem desafia não escolhe), 3
corridas headless com o **mesmo core do site** (`tools/gerar_edge_duelo.mjs`
empacota config/sorteio/rede/genoma/mundo/avaliar + handler num arquivo único;
`testes/edge-duelo.test.js` prova o bundle bit a bit igual aos módulos),
**seeds sorteadas no servidor** (contrato), desempate por round (meta → menor
tick; senão maior distância; igual não pontua), elo fixo +30/−20 (empate no
confronto não mexe), grava `duelos` + `elo_historico`. **Armadilhas novas:**
chaves novas (`sb_secret_`/`sb_publishable_`) só autenticam no Kong se a chave
de serviço vai **também no header `apikey`** (só Bearer dava 401); os nomes de
env seguem os antigos (`SUPABASE_SERVICE_ROLE_KEY`/`SUPABASE_ANON_KEY`) com
valores novos — o handler aceita ambos; `browser`/fetch sem token leva 401 do
Kong antes do handler. **Verificação ao vivo:** smoke node (duelo 3×0, elo
130/80 no banco, RLS de participante) e navegador (sync, lista de rivais,
duelo +30, banner do link + aceite com seeds do servidor). **137/137 testes**,
paridade 274/274. Commits: `1b9510b` (F7a), `8a232e3` (F7b servidor) e o
seguinte (F7b cliente). **F7 em aberto:** login social Google/GitHub,
username único (edição 1×), página completa do ranking com W/L (F7c), corrida
5+ bots. Dados de teste no banco (SmokeTest/Duelista*/convidados do browser)
podem ser apagados em Authentication → Users (cascata limpa o resto).
- **Ajuste 01/01 (pedido do dono):** os duelos ganharam **aba própria no
  `jogar.html`** (`?aba=duelos`, no grupo "com bots", ao lado de Treino e
  Campanha); a home ficou só com o card (link) e o ☁ sync do perfil. A lógica
  de tela saiu do `home.js` para `src/duelo-ui.js` (`instalarAbaDuelos`,
  carregada sob demanda pelo `main.js`); o link de desafio agora é
  `jogar.html?aba=duelos&duelo=<id>`, com banner de aceite na própria aba.
  Verificado no navegador (lista, aceite do link, elo 160→190).

**Ajustes de treino a pedido do dono (01/01/2027):** (1) **boas-vindas = 50
gerações grátis** (`ECONOMIA.geracoesBoasVindas`, textos PT/EN e card da home
atualizados); (2) **canvas do treino ao lado do setup** (`.treino-lado` em
grid `1fr auto` no `jogar.html` — com o setup escondido a coluna colapsa e o
canvas volta a ocupar tudo; no celular empilha); (3) **fim do botão separado
de salvar**: o slot de destino é escolhido no setup ANTES de começar
(`#treino-slot`, default = 1º livre) e o campeão é **salvo automaticamente**
quando o bloco de gerações acaba ou quando se pede "novo treino" com campeão
vivo (`autoSalvarCampeao` no `treino-ui.js`, uma vez por trecho — estender
rearma); o `<details id="salvar-campeao">` saiu do HTML. Verificado no
navegador: layout lado a lado (canvas 464px + setup 400px), boas-vindas de 50
gerações com pop 10 em turbo e aviso "Campeão salvo automaticamente no slot 1"
com o bot `Campeão g34` no perfil. **137/137 testes**, paridade 278/278,
`dist/` regerado.

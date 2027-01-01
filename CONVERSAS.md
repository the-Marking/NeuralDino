# CONVERSAS.md — histórico das conversas do Dino IA

> **Para que serve:** é o registro curto do que foi decidido e feito em cada
> conversa (sessão do OpenCode) que gerou este projeto. Serve para reconstruir
> o estado do projeto ao trocar de máquina: este arquivo + `PLANOS.md` +
> `HANDOFF.md` devem bastar. Os exports originais (`chat1`, `chat2`, `chat3`,
> `chatUI1` e, desde 19/12/2026, o chat de otimização/Git/F5) **não moram no
> projeto** — ficam arquivados fora dele.
>
> **Criado em:** 19/12/2026, a partir dos 4 exports de sessão (~21 MB no total);
> atualizado na mesma data com o resumo do chat daquele dia (ver seção própria).

## Como atualizar (ao trocar de máquina / a cada conversa relevante)

1. Adicione uma entrada datada no fim da seção da conversa (ou uma seção nova),
   com o formato das seções abaixo: **objetivo → decisões → implementado/alterado
   (arquivos) → problemas/trampolins → pendências**.
2. Mantenha os resumos **curtos e concretos**: cite nomes de arquivos, números
   (testes, scores, constantes) e decisões — não cole a conversa inteira.
3. Anote a **máquina e o caminho da pasta** da sessão (ex.: usuário `gemsi`,
   `C:\Users\gemsi\...\dino`) — o projeto já morou em 3 máquinas.
4. Se um script/código importante existir **só dentro de uma conversa** (como
   aconteceu com o script do GIF), extraia-o para o projeto e registre aqui
   onde ele passou a morar.
5. Atualize a **Linha do tempo consolidada** no fim com qualquer fato novo.
6. Os exports originais das sessões devem ser arquivados **fora** do projeto
   (outra pasta/backup), nunca commitados junto.

## Como os logs foram lidos (nota de método, 19/12/2026)

- Formato dos 4 arquivos: JSON (pretty-printed) `{ info, messages[] }`; cada
  mensagem tem `content[]` com partes `reasoning` / `tool` / `text`. O texto
  final do assistente é a parte `text`; o `reasoning` foi ignorado.
- **`chat2` e `chat3` são a mesma sessão** (`ses_d94d28c7bfff...`): `chat3`
  contém as 521 mensagens do `chat2` (ids idênticos, prefixo byte a byte igual)
  mais 116 mensagens de continuação. Por isso há **uma seção só** para os dois.
- Todos legíveis, nenhum corrompido. Contagens: chat1 = 572 msgs; chat2 = 521;
  chat3 = 637; chatUI1 = 90.
- **Chat de 19/12/2026 (otimização → GitHub → F5):** o dono colocou o export
  novo na raiz como `chat1.json` (203 msgs, 1.993.227 bytes,
  `ses_d6fac64e2ffeQqfqI3eNRVqeyC`, título *"Dino com redes neurais"*) —
  **nome reutilizado, não é o chat1 antigo**. Foi arquivado fora do projeto
  como `arquivo-dino-ia/chats/chat-2026-12-19-otimizacao-e-f5.json` (hash
  conferido na cópia) e o `.gitignore` ganhou `chat*.json`: o padrão antigo
  (`chat1` sem extensão) não cobria exports `.json`, que apareciam como
  untracked e seriam commitados por engano (quase aconteceu nesta sessão).

---

## chat1 — `ses_d9ea6a67dffe...` ("dino AI") · 10–11/12/2026 · máquina do usuário `gemsi` (`...\teste do CRAUDEEEEE\dino`)

O nascimento do projeto: do vídeo ao modo você × bot (F0→F4) e o planejamento
do multijogador.

### Objetivo

Recriar o projeto do vídeo *"Inteligência Artificial DESTRUINDO no Dino Chrome
2.0"* (Universo Programado, `youtube.com/watch?v=OQoBGuoQdhY`) — o assistente
não assiste vídeo com áudio, então o contexto veio do link + frames extraídos
depois com `ffmpeg` e de perguntas ao dono.

### Decisões tomadas

- **Dono (respostas literais):** v1.0 = só o jogo do dino padrão, **sem
  mecânicas**; projeto pessoal por enquanto, com ideia futura de publicar/
  vender (site com anúncios); entrada por **sensores** (não pixels);
  linguagens conhecidas do dono: Python/GDScript, projeto feito por
  "vibe coding"; sem prazo.
- **Plataforma: web puro (HTML+JS+Canvas)** — build leve para monetizar,
  rede 6→8→3 minúscula roda em JS, e a rede é implementada à mão (~100 linhas),
  que é o objetivo. Godot 4 = plano B; Python = laboratório futuro.
- **Ordem de construção invertida a pedido do dono:** primeiro a parte visual/
  jogável por humano (F1), rede "na estante"; depois F2/F3.
- Após F4, **planejamento (sem implementar) do multijogador**: dono ter conta,
  IA guardada por jogador, máquina × máquina. Decisões fechadas via perguntas
  (detalhe no §5.1 do `PLANOS.md`): duelo assíncrono em **melhor de 3 seeds
  aleatórias do servidor**; modo ao vivo em **lockstep no navegador**; duelo
  de ranking **roda no servidor**; **login social** (Google/GitHub); guarda
  da rede começa **local**; treino no navegador; campanha com **NPCs
  pré-treinados no repo**; **elo permanente, sem reset/temporada**; moedas de
  vitória gastas em **cosméticos**; **desafio direto por link** (sem fila);
  público **fechado (dono + amigos)**; celular desde a F5. As **3 tensões**
  registradas: login social exige backend desde o dia 1; "temporada" não
  existe com elo permanente; moedas de ranking precisam viver no servidor.
- **Roadmap renumerado** por causa disso: F5 publicação → **F6 "seu dino tem
  dono" (multijogador sem servidor)** → **F7 conta+ranking (com servidor)** →
  F8 mecânicas 2.0 → F9 comparar algoritmos (NEAT/DQN/PPO) → F10 pixels (CNN).
- Skills instaladas a pedido: `grill-me`(+`grilling`), `caveman`, `find-skills`,
  `video-lens` (via `npx skills`); criação do `HANDOFF.md` pedida pelo dono
  (contexto+link do vídeo, estado atual, erros, acertos).

### O que foi implementado/alterado (arquivos)

- `PLANOS.md` (novo, com repos do GitHub citados com licença — MIT cópia,
  GPL/sem-licença só leitura) e `AGENTS.md` (regras: determinismo, headless,
  step 60 Hz, ordem dos sensores congelada, genoma `versao: 1`, sem deps novas,
  uma fase por vez).
- **F0:** esqueleto completo e já treinável — `src/config.js`, `src/core/{sorteio,rede,genoma,mundo,avaliar,genetica,baseline}.js`,
  `src/treinar.js`, `docs/ESPECIFICACAO-AMBIENTE.md`, `testes/` (17 testes),
  `genomas/melhor.json`. Primeiro treino real: 200 gerações em ~10 s, campeão
  **4879.6** (baseline roteirizado = 4219); episódio de 5 min = 22.939 pts vivo.
- **F1:** `src/jogo.js` (loop/input humano) + `src/render.js` (só desenha, não
  reimplementa física) sobre o `mundo.js`; pássaros, recorde, partículas, nuvens.
- **F2/F3:** `src/core/treino.js` (motor compartilhado CLI+navegador, com teste
  de equivalência bit a bit), `src/painel.js` (gráfico de aptidão + inspetor de
  cérebro), `src/treino-ui.js`, `treino.html`; líder dourado desenhado por cima
  da pilha. Retreino do campeão com a física nova: **4909.6 / 68 obstáculos**,
  validado em seeds novas (4879.6). Testes: **23/23**.
- **F4:** modo **você × bot** (`index.html?vs`, dois mundos na **mesma seed**,
  decisão por sobrevivência com gap > 30 ticks, bot acelera 4× se o humano
  morre — `JOGO.vsAceleracao`), genoma por URL (`?seed=&genoma=`, download do
  genoma), botões **10×/100×/Turbo** no treino (turbo: orçamento de 14 ms/frame;
  21 gerações em 3 s), `README.md` reescrito, **23/23 testes**.
- **`docs/dino-vs.gif`** montado com PIL a partir de 22 screenshots reais da
  corrida `?vs&seed=7` (880×282, ~600 KB, loop infinito).
  > ⚠️ **O script que montou o GIF existia só nesta conversa**, como
  > `montar_gif.py` temporário na máquina anterior. Foi recuperado **verbatim**
  > do log em 19/12/2026 e agora mora em **`tools/gerar_gif_vs.py`** (ver
  > cabeçalho do arquivo: as constantes `TS`/`BASE`/`IDS`/`RECT` são da captura
  > original e precisam ser trocadas para gerar um GIF novo).
- Correções de sprite no meio da F1: sheets reais em `assets/sprites 1_0/`
  (`player.png`, `Cenario.png` 2406×322, `Inimigos e obastaculos.png`), chroma
  key do fundo ciano `(64,202,201)`, recortes por bounding-box (montanha em
  x387–790, cactos 17×35 / 25×50 / duplo limpo sem pedaço do vizinho), sprite
  ancorado pela base, **`tools/detectar_sprites.py`** de apoio.

### Problemas / trampolins encontrados

- Telas brancas em série: import `./src/jogo.js` errado em `src/main.js`;
  abrir via `file://` (módulos ES bloqueados — **sempre servir via
  `python servir.py`**); `MUNDO is not defined` (nuvens); `const` reatribuído
  (`noChaoAntes`); `input.pular` nunca resetava no `keyup` e faltava o listener
  de `keydown` (dino "se contorcia" sem pular); `retanguloFallback`/`ctx` fora
  de escopo no `render.js`.
- **JS em cache envenenado** no navegador: corrigido com `servir.py` mandando
  `Cache-Control: no-store` (nunca mais confiar em F5 sem isso).
- Bug central do pulo: o `render.js` ignorava `dino.y` (desenhava sempre em
  `chaoY − altura`) — hitbox subia, sprite ficava no chão "piscando". Achado
  lendo o código + frames de vídeo gravados pelo dono.
- **Rascunho de VS com API errada sobrescreveu `jogo.js`** (passava objeto a
  `passo`, inventava `sensores()`; a API real é `passo(mundo, numero)` +
  `lerSensores(mundo, buffer)` + `mundo.vivo`). Como a pasta **não é git**, o
  `jogo.js` original (193 linhas) foi **recuperado do banco de sessões do
  OpenCode** (arquivo temporário `recuperar_jogo.py`). Lição que ficou:
  sem git, um `write` errado é quase irreversível.
- Console do PowerShell embaralha acentos — várias vezes era só a saída, os
  arquivos estavam íntegros em UTF-8.

### Pendências que ficaram

- Validação visual humana do modo VS e do turbo da F3 (ficou para o dono).
- Item "Pronto: outra pessoa abre o link e entende em 30 s" da F4 (do dono).
- F5 (publicação) e o multijogador F6/F7 planejados §5.1 — **não implementados**.

---

## chat2 + chat3 — `ses_d94d28c7bfff...` ("Leitura do conteúdo da pasta") · 12–13/12/2026 · máquina do usuário `Micro` (`...\CRAUDEE\dino`)

> `chat2` (521 msgs) é um snapshot anterior da **mesma sessão** que `chat3`
> (637 msgs): mesmo `info.id` e as mesmas mensagens no início, com continuação
> no fim. Resumo único abaixo; a parte do `chat2` termina na correção da spec/
> pássaro e no servidor travado, e o `chat3` continua nas mecânicas.

### Objetivo

Retomar o projeto noutra máquina, corrigir a spec e o bug do pássaro, e então
executar as **mecânicas** (que o dono trocou de ordem: antes da publicação).

### Decisões tomadas

- **Inversão de ordem pedida pelo dono:** mecânicas (F8 no roadmap novo) antes
  da F5 publicação. Catálogo lembrado do `PLANOS.md` §6: pássaros+agachar,
  velocidade crescente, buracos, moedas — uma por vez, retreinando a cada uma.
- **Moedas:** sprite 16×16 animado (4 frames) trazido pelo dono; valor final
  **10 pts no fitness** (passou por 5 → 150 no placar → separação:
  placar × fitness). Bot **não deve desviar** da moeda: `proximoObstaculo`
  passou a ignorar moedas.
- **Caverna B (planejada e aprovada em 4 respostas do dono):** buraco bom leva
  a um trecho subterrâneo procedural (sem sprite novo): descer visualmente,
  tela aumenta para baixo, caverna **invisível antes de entrar**, **~4 s**,
  **8 moedas** (depois 16), sem pulo dentro. Buraco-armadilha com `!` continua
  letal na ideia original.
- **Modo corrida substitui o VS por sobrevivência:** bot × pessoa numa meta de
  **100.000 px**; moeda acelera (+40 px/s por 1 s), batida **desacelera em vez
  de matar**; boost ↓↓↓; fitness do treino passa a otimizar a corrida
  (retreino do zero, `--corrida`); dois campeões nomeados:
  `genomas/legend-of-speed.json` (corrida/VS) e
  `genomas/legend-of-distance.json` (clássico), além do `melhor.json`.
- **Armadilha não mata (mudança tardia):** cair no buraco com `!` faz o dino
  **respawnar à frente do buraco**, piscando (invulnerável 3 s) e com
  penalidade de velocidade no modo corrida.
- **Boost:** durante o boost o teto de velocidade sobe para **1200 px/s por
  10 s** (antes o `Math.min` com o teto de 780 comia o bônus inteiro).
- **Seleção do campeão corrigida:** CLI passou a salvar pela **média de seeds
  de validação** (um campeão havia "decorado" a seed de treino: 6352 numa seed,
  95 nas outras).

### O que foi implementado/alterado (arquivos)

- `docs/ESPECIFICACAO-AMBIENTE.md` reescrita para o código real (mundo
  600×210→660×210/320, chão `y=170`, impulso 720 etc.) e atualizada a cada
  mecânica; `src/config.js` ganhou as seções das mecânicas (`CICLO`, `CAVERNA`,
  `CORRIDA`, armadilha, boost) — os números mágicos continuam morando lá.
- **Pássaro corrigido de verdade:** hitbox `y=120..138` (nascia em `95..117`,
  6 px acima da cabeça do dino em pé `125..168` e nunca colidia); baseline
  ensinado a agachar por baixo usando o sensor de tipo; campeão retreinado
  (4909.6, sobrevive a 20 seeds). A spec antiga dizia que "pássaros não
  colidem" — era bug, não contrato.
- **Moedas:** tipo novo no `mundo.js` (spawn, coleta, `moedasPegadas`), sprite
  animado no `render.js`, bônus no fitness via `estadoFinal` — detalhe: o
  `fitness()` inicialmente **não somava as moedas** (só o placar somava);
  corrigido junto do buraco. HUD ganhou contador de moedas.
- **Velocidade crescente + ciclo dia/noite:** contador de velocidade no HUD;
  dia/noite no mundo, depois suavizado para **20 s + 20 s com transição de
  2 s** (era "bruto": preto/branco de uma vez); teto base de 780 px/s.
- **Buracos → caverna → armadilha:** buraco simples (vão no chão) → tubo oval
  escuro com gravidade de queda (o dino cai de verdade, recorte no render) →
  queda só após o **centro do buraco passar do centro do dino**, largura
  **1,5× o dino (66 px)**; **caverna B** procedural (16 moedas, ~4 s, teto do
  pulo, rampa de saída, invulnerabilidade piscante na saída, câmera que desce
  90 px); **buraco-armadilha** com `!` vermelho procedural (25% dos buracos,
  `JOGO.chanceArmadilha`) — primeiro matava, depois passou a **respawnar** o
  dino à frente do buraco.
- **Modo corrida:** núcleo em `mundo.js`/`config.js` (meta **100.000 px**,
  `CORRIDA.maxTicks = 18000`, moeda +40 px/s, batida = penalidade de
  velocidade), apuração do VS reescrita em `jogo.js` (progresso em vez de
  vivo/caiu), alternância clássico/corrida no treino (`treino-ui.js`/
  `treino.html`), suporte a `--corrida` no CLI de treino, **PiP do bot** no
  VS e layout do treino sem colunas: clássico = todos juntos em x=30,
  corrida = bando ancorado à esquerda (lento na frente, rápido atrás).
- **Dois campeões nomeados:** `genomas/legend-of-speed.json` (corrida, usado
  no VS) e `genomas/legend-of-distance.json` (clássico), além do histórico
  `melhor.json` (4919.6, geração 269).
- Testes cresceram junto: 23 → 25 (moedas) → 28 (buraco) → 29 (caverna) →
  30 (ciclo suave) → 31 (saída da caverna) → 34 (núcleo de corrida) →
  36 (armadilhas); o `HANDOFF.md` de 13/12 registra **37/37**.

### Problemas / trampolins encontrados

- **Servidor "travado" na 8000:** o `servir.py` era single-thread
  (`socketserver.TCPServer`) e o OpenCode abriu uma conexão sem mandar
  requisição — o servidor ficava esperando para sempre. Corrigido para
  `ThreadingHTTPServer`.
- **Node/Python fora do PATH** nesta máquina: a sessão usou Node 26 portátil
  na pasta Temp do OpenCode para os testes e o Python do Thonny para o
  servidor. Máquina nova = rechecar `where node`/`where python` antes de tudo.
- **Noite quebrada duas vezes:** `globalCompositeOperation = 'source-in'`
  direto no canvas principal apagava tudo fora do retângulo (tela branca);
  antes disso, `desenharSprite` não aplicava a tintura noturna em imagem
  carregada. Correção final: silhuetas brancas geradas em **canvas offline**,
  com cache separado por chave dia/noite.
- **Caverna:** moedas nunca coletavam lá dentro (`caixaObstaculo` ignorava o
  `y` da moeda — no solo encostava por acidente); pular na saída deixava
  `subindo` pendente e o **mundo congelava para sempre** (`deslocamento = 0`) —
  corrigido com trava de pulo dentro da caverna + reset do estado ao sair;
  caverna "presa" aparecendo à toa e descida com teleporte no primeiro tick
  também corrigidos.
- **Campeões colapsando a cada mecânica:** buraco 1,5× derrubou o campeão em
  todas as seeds; armadilhas idem (1/20). Mineiro de retreinos: população 300,
  800 gerações, e a correção da **seleção do campeão pela validação** (um
  campeão tinha "decorado" a seed de treino: 6352 numa seed, 95 nas outras).
- **Boost que não boostava:** o bônus de +400 px/s era comido pelo teto de
  780 px/s; durante o boost o teto sobe para 1200 px/s (10 s).
- **Skills de design pedidas no fim e não concluídas:** a Anthropic
  `frontend-design` foi localizada (1,2M de instalações) via Skills CLI, mas a
  busca das outras duas morreu no meio (tool-call malformado + compactação da
  sessão). O dono perguntou "instalou?" duas vezes. Na conversa seguinte
  (chatUI1) as skills já carregavam (`frontend-design`, `ui-ux-pro-max`,
  `retro`, `minimal`) — ou seja, foram instaladas entre uma conversa e outra.

### Pendências que ficaram

- Instalar/concluir as skills de design — resolvido na prática no chatUI1.
- F5 (publicação) segue adiada de propósito: o dono trocou a ordem para fazer
  as mecânicas primeiro.
- Nada de multijogador implementado (o plano §5.1 do `PLANOS.md` continua só
  no papel).

---

## chatUI1 — `ses_d8eb5cc00ffe...` ("Jogo dinossauro com redes neurais") · 13/12/2026 · mesma máquina `Micro`

A última conversa dos logs: organizar o site (visual) sem tocar na simulação,
e parar de precisar pedir para ligar o servidor.

### Objetivo

Reorganizar o site usando as skills de design instaladas e criar um `.bat`
(ou `.exe`) que ligue o jogo com duplo clique. Depois, três rounds de ajuste
de layout no navegador a partir de prints/desenhos do dono.

### Decisões tomadas

- **Direção visual: híbrido pixel + minimal** (casca retro pixelada, conteúdo
  legível, jogo como herói) + **casca única com abas** (Jogar · Você × Bot ·
  Treino ao vivo). A busca da skill `ui-ux-pro-max` recomendou Pixel Art +
  Retro-Futurism/hero-centric; as outras direções descartadas: pixel puro,
  minimal puro, glassmorphism.
- **`.bat` em vez de `.exe`:** transparente, editável e sem compilar.
  `jogar.bat` detecta Python (`python` → `py -3` → `python3` → fallback no
  Python do Thonny, que é o que existe fora do PATH nesta máquina); se a porta
  8000 já está ocupada, só abre o jogo; senão sobe o `servir.py` numa janela
  minimizada ("Dino IA - servidor" — fechar ela desliga). Aceita argumento:
  `jogar.bat vs` / `jogar.bat treino`.
- **Layout final (desenho do dono):** **vermelho** = tela do jogo (esquerda),
  **azul** = PiP do bot no VS — no solo, só o **cronômetro** —, **amarelo** =
  painel de estatísticas **fora** do canvas, embaixo do PiP. Nos modos de jogo
  a página fica **travada na altura da janela** (não rola).
- **Agachar também no `Shift`** (esquerdo ou direito), além do ↓; o boost
  continua sendo só ↓↓↓.

### O que foi implementado/alterado (arquivos)

- **`jogar.bat`** (novo, raiz do projeto).
- **`index.html` reescrito como casca única:** fonte pixel local
  `assets/fonts/press-start-2p.woff2` (12,5 KB, sem dependência externa), abas
  com a ativa destacada em dourado (`rgb(242,201,76)`, `aria-current`), botões
  de toque **Pular/Agachar** (≥56 px, reemitem `keydown`+`keyup` — reuso do
  listener existente, sem tocar em `jogo.js` nessa etapa), acessibilidade
  (foco visível, `prefers-reduced-motion`, botões do treino sem emoji nos
  rótulos via edição de texto em `src/treino-ui.js`).
- **`src/main.js` reescrito como roteador das abas:** `?aba=treino` carrega o
  treino sob demanda; contratos antigos (`?vs`, `?seed=`, `?genoma=`)
  preservados. **`src/main-treino.js` removido** (papel migrado) e
  **`treino.html` virou redirect** para `index.html?aba=treino` (favoritos
  antigos continuam funcionando).
- **Canvas limitado pela altura da janela** (não só pela largura): canvas
  interno 1320×640 (33:16); a moldura usa `calc((100svh - 350px) * 33 / 16)`
  com barra lateral de 250 px — `350px` é o único número a ajustar se o rodapé
  cortar em telas baixas.
- **PiP/estatísticas fora do canvas:** flag `info.semHud` no `render.js`
  (pula HUD/placar/PiP internos), `desenharPip` generalizado +
  `desenharPipExterno()`; em `jogo.js`, segundo renderer só para o PiP,
  `atualizarPainel()` alimentando os `#stat-*` a cada frame e cronômetro
  `mm:ss` derivado do tick (para ao cair); `window.__jogo()` ganhou `tempo`
  e `agachado`.
- **`ArrowDown` com `preventDefault` sempre** (era por isso que agachar rolava
  a página); `body[data-modo]` travado em `100svh`/`overflow:hidden` nos modos
  solo/VS (desligado de propósito no celular ≤900px e na aba Treino);
  estatísticas em grade de 2 colunas.
- Docs: mapa do `AGENTS.md` e links do `README.md` atualizados para a casca
  única; `jogar.bat` entrou no mapa.

### Problemas / trampolins encontrados

- **Node fora do PATH** de novo nesta sessão: `node --test` **não foi rodado**
  (o handoff registra 37/37 em 13/12, mas sem revalidação). As mudanças foram
  só HTML/CSS/`main.js`/textos — nada de `core/`/`config.js`/física.
- Bug de CSS achado na verificação: no solo o PiP aparecia vazio porque
  `#pip{display:block}` (ID) vencia `.so-vs{display:none}`; corrigido tirando
  o `display` do ID.
- A aba ativa às vezes não pintava de dourado no print — era **timing** da
  captura, não bug (confirmado pelo CSS computado).
- O caminho feliz do `jogar.bat` (subir o servidor com a porta livre) **não
  foi testado** — só o ramo "servidor já ligado" e o ramo de erro (antes do
  fallback Thonny). Fica o teste real no próximo duplo clique.
- **Divergência anotada e não investigada:** o `meta.validacao.media` em disco
  do `legend-of-speed.json` é **153.04** (fitness de treino 112553.69), o que
  não bate com a afirmação do handoff de "20/20 seeds, ~7428 ticks". Antes de
  confiar nesse campeão, vale checar se a validação foi gravada noutro
  modo/escala.

### Pendências que ficaram

- Fechar a **F5**: hospedagem pública, favicon/OG image, aviso de cookies.
- Testar o ramo "porta livre" do `jogar.bat` e revalidar `node --test`
  quando o Node estiver no PATH.
- Investigar a divergência do `legend-of-speed.json` acima.
- Seguem abertas as validações humanas do VS/turbo e o item "Pronto" da F4.

---

## chat atual — `ses_d6fac64e2ffe...` ("Dino com redes neurais") · 19/12/2026 · máquina do usuário `ALINE` (`C:\Users\ALINE\OneDrive\Documentos\coisas do davz\craude\dino v0_5_1`)

A conversa que criou este arquivo: deixar o projeto mais leve e portátil,
retreinar os campeões clássicos, colocar o projeto no GitHub (com a home em
inglês), gerar a mensagem ao canal Universo Programado e **entrar na F5**
(publicação) — com a decisão de host ainda pendente do dono no fim do export.

### Objetivo

Na abertura ("quero deixar meu projeto mais leve, rodar em mais aparelhos,
limpar o repositório e preparar para publicar"), o dono pediu otimização
completa em vez de um ajuste pontual. No caminho entraram quatro pedidos
novos dele: (1) rodar o retreino clássico que o próprio assistente sinalizou
como pendente; (2) "fazer um git desse projeto" e pôr no GitHub
(`the-Marking/NeuralDino`); (3) traduzir a página do GitHub para inglês;
(4) gerar a mensagem ao dono do canal Universo Programado; por fim,
atualizar o `HANDOFF.md` "que vamos para a F5" e comparar formas de
publicar o site (a única ideia dele até então era o itch.io).

### Decisões tomadas

- **Auditoria antes de editar:** 4 agentes em modo somente-leitura em
  paralelo (core/performance; site/render/assets/mobile; genomas/carga;
  código morto/órfãos), cada um com tabela P0/P1/P2 e evidência
  `arquivo:linha`. Diagnóstico consolidado: o código estava limpo (grafo de
  imports fechado, só 4 símbolos mortos); o peso estava no processamento de
  imagem duplicado no boot, nas alocações por tick do core e em ~26 MB de
  registros/packs na raiz que o jogo nunca usa.
- **Menu clicável aprovou o lote inteiro** (core + site/render + genomas +
  limpeza segura + pasta de publicação local), incluindo as decisões de
  arquivo: arquivar — **não deletar** — os `chat*` antigos e os
  `genomas/treino-*/`/logs **fora** do projeto; ignorar `.agents/` no git
  confiando no `skills-lock.json`; gerar a `dist/` local **sem** publicar
  em host ainda. Itens P2 (parede sem moedas, sensor de moedas) ficaram de
  fora de propósito.
- **Controle mobile novo (ideia do dono, aprovada no menu):** segurar o
  dedo na tela = agachar (no ar, mergulho); soltar = pular; toque rápido no
  ar = 2º pulo (5 moedas); **botão BOOST dedicado** (⚡, chama
  `handle.usarBoost()`) separado do gesto para não brigar com ele; gesto
  **desligável** na checkbox "Gesto na tela", preferência persistida em
  `localStorage` (chave `dino-ia-gesto-toque`). Levantar o dedo após
  morte/fim de corrida **não** reinicia sozinho.
- **Instrução permanente do dono (registrada no `HANDOFF.md`):** quando for
  publicar de verdade, ele enviará um **comando explícito** para apagar os
  arquivos que só servem ao desenvolvimento **da cópia publicada**. Até lá,
  nada de apagar do repo — a `dist/` por allowlist já exclui sem tocar nos
  originais.
- **Retreino clássico com promoção só após comparação:** dois candidatos em
  pasta temporária (população 300 × 300 gerações, seeds de treino 1 e 7),
  comparados nas seeds de validação comuns (1001–5001) e em **20 seeds
  nunca usadas** (11–30); backup dos antigos antes da troca. O caminho
  `--forcar` nem foi necessário.
- **GitHub:** repositório do dono `the-Marking/NeuralDino` criado no site
  **com** um "Initial commit" só de README-template (`21618f8`) — conferido
  via `fetch` (só tinha o `README.md` template) e substituído pelo histórico
  local com `push --force-with-lease`. Rotina daqui em diante: `git pull` no
  começo, `git add .` + `commit` + `push` no fim.
- **Home do GitHub em inglês, português preservado:** decidido via menu —
  `README.md` virou a versão EN e a PT foi preservada com links cruzados no
  topo dos dois (`README.pt.md`). Os docs internos (`PLANOS.md`,
  `HANDOFF.md`, spec) seguem em português, assinalado na tabela da versão EN.
- **F5 como fase atual (decisão do dono):** ao considerar onde publicar,
  a única ideia dele era o itch.io ("mas parece meio ruim"). Comparativo
  apresentado com preços/limites de 2026: **Cloudflare Pages** (grátis,
  banda ilimitada, URL limpa, respeita `_headers` — recomendado como site
  principal), **GitHub Pages** (grátis, zero conta nova, ~100 GB/mês ≈ 300
  mil visitas, URL em subcaminho `/NeuralDino/`, ignora `_headers`),
  **Netlify** (grátis, mas o plano encolheu em 2026 para ~300 créditos ≈
  15 GB/mês — o teto pode pausar o site num pico), **Vercel** (grátis, mas
  o plano Hobby **proíbe uso comercial** — conflita com o plano futuro de
  anúncios do §10 do `PLANOS.md`), **itch.io** (grátis, ZIP até 1.000
  arquivos/500 MB; jogo roda em **iframe** na página do itch, sem domínio
  próprio, OG/canonical do itch e AdSense inviável dentro do iframe — boa
  vitrine de descoberta, ruim como site principal). O dono pediu a
  explicação detalhada **antes** de escolher — **a decisão de host ficou
  pendente** ao fim do export; a recomendação registrada é Cloudflare
  principal (ou GitHub Pages primeiro, se quiser zero conta nova) e itch.io
  só depois, como espelho.

### O que foi implementado/alterado (arquivos)

- **Core sem mudar fitness (bit a bit idêntico antes/depois, seed 99 nos
  dois modos):** colisão sem objetos por tick em `src/core/mundo.js`
  (`sobrepoeDino` com escalares pré-calculados), impulsos compactados
  in-place, constantes locais nos sensores, **ciclo dia/noite desligado nos
  mundos headless** (`ciclo: false` em `treino.js`/`avaliar.js`; o render
  força ciclo 1×/frame no mundo representativo); contadores no motor em
  `src/core/treino.js` (sem `every`/`filter` por tick); pesos/viéses
  capturados na closure em `src/core/rede.js`.
- **Site/render/mobile:** folhas processadas **compartilhadas entre
  instâncias** (chroma key 1× só, não 2–3×) com boot em **2 estágios**
  (críticos primeiro; escudo/ímã em segundo plano); solo **não cria mais o
  render do PiP** (genoma validado antes de montar renders — `src/jogo.js`);
  **noite cheia desenha 1 camada** (sem desenhar o dia por baixo); canvas
  com escala por `devicePixelRatio` (máx. 2); paleta de cores da população
  pré-computada; botões de toque só em `pointer:coarse`; `viewport-fit=cover`
  + safe-area; favicon, metas OG/`theme-color`; `window.__jogoDebug` só com
  `?debug`. Gesto mobile + BOOST em `src/jogo.js`/`src/main.js`/
  `index.html` conforme a decisão acima; a casca corrige `data-modo` para
  solo se a validação do genoma do bot falhar.
- **Genomas blindados:** `deJson` em `src/core/genoma.js` valida **valores**
  (número finito, arquitetura inteira positiva, camadas de viéses conferidas,
  ativação só `tanh`) e o bot exige `[6,8,3]` no ponto de uso; em
  `src/treinar.js`, gate anti-NaN (meta inválida não trava mais o
  salvamento), **escrita atômica** do campeão (tmp + rename) e
  `meta.modo`/`meta.maxTicks` nos treinos novos.
- **Limpeza:** código morto removido (`DESENHO`, `CHROMA_KEY.cor`,
  `ASSETS.hud`, `Hud.png`, `contarParametros`, `pesoAleatorio`) e
  `__pycache__/*.pyc`; `.gitignore` completado **antes** do primeiro
  `git init` (incl. `chat*.json` nesta atualização); os 4 chats antigos
  resumidos **neste arquivo** e o script do GIF extraído do log do chat1
  para **`tools/gerar_gif_vs.py`**; originais + `genomas/treino-*/` + logs
  arquivados em `../arquivo-dino-ia/` (ver estrutura no fim).
- **Publicação (F5 local):** **`tools/publicar.py`** monta a `dist/` por
  allowlist (grafo de JS do navegador + sprites usados + fonte/favicon +
  `legend-of-speed.json` + LICENSEs + `.nojekyll`/`_headers`): **341 KB** na
  primeira geração (~28 MB da raiz inteira); regenerada ao entrar na F5 com
  **26 arquivos copiados + `.nojekyll`/`_headers` = 28 arquivos, ~333 KB**.
  Caminhos todos relativos (funciona na raiz, em subcaminho e no iframe do
  itch). `index.html` ainda **sem** `og:url`/`og:image` — só fecha com o
  domínio final (imagem 1200×630).
- **Testes:** 60/60 antes das edições → **69/69** depois (9 novos em
  `testes/genoma.test.js`); fitness clássico **e** de corrida idênticos ao
  baseline pré-edição; smoke HTTP do projeto e da `dist/` (tudo 200;
  `PLANOS.md`/`testes/` corretamente 404 na `dist/`).
- **Retreino promovido (19/12/2026):** `genomas/melhor.json` = candidato da
  seed 1, ger. 286, validação **2854,54** (nas 20 seeds novas: média 3115,5,
  mediana 5192,6, 9/20 mortes); `genomas/legend-of-distance.json` =
  candidato da seed 7, ger. 176, validação própria **2477,28** (2086,9 nas
  seeds comuns). Antes da troca, os dois campeões clássicos marcavam média
  **166,8** e **243,5** nas seeds 1001–5001 do ambiente atual (metas
  históricas de 13–14/12: ~5668 e ~4763) — **não foi regressão da
  otimização**: um treino do zero no ambiente atual já validou 2860 em 80
  gerações, e o Legend of Speed seguiu 5/5 na meta da corrida (média
  ~110.515). Arquivos antigos em
  `arquivo-dino-ia/genomas-antigos/historicos-2026-12-19/`. O teto atual não
  é mais o episódio de 60 s: a **parede alta sem 5 moedas** derruba parte
  das seeds (a rede não enxerga moedas — sensores ignoram itens).
- **Git/GitHub:** projeto virou repositório git nesta máquina; commit raiz
  `0da32a4` (180 arquivos) → `32d9d59` (registro do repo no `HANDOFF.md`) →
  `8e61416` (README EN) → `a997571` (HANDOFF entrando na F5). Remoto:
  `https://github.com/the-Marking/NeuralDino`, branch `main`, sincronizado
  ao fim da sessão. Nesta máquina o git fica em
  `C:\Program Files\Git\cmd\git.exe` (fora do PATH das sessões).
- **README EN:** `README.md` traduzido (home do GitHub) e `README.pt.md`
  preservado, com links cruzados no topo; docs reconciliados na rodada
  (contagens de testes, genoma real, F8 feita, mapa do `AGENTS.md`).
- **Mensagem ao Universo Programado:** rascunhos gerados pelo assistente em
  versão e-mail (assinada "Marking", sem pedir divulgação/parceria) e
  versão curta para redes sociais — **o envio é do dono**, não foi feito
  pelo agente.
- **`HANDOFF.md`:** rodada de otimização registrada + seção nova no fim
  **"Indo para a F5 — publicação"** (cronologia de baixo para cima, sem
  reescrever as seções antigas), com a tabela de hosts e o plano F5.1 em 4
  passos; `PLANOS.md` §13 e F5 atualizados nos checkboxes já feitos.

### Problemas / trampolins encontrados

- **Node/Python/Git fora do PATH nesta máquina** (`node`/`python` só o stub
  da Windows Store): a sessão usou **portáteis em `%TEMP%\opencode`**
  (`nodeportable\...node.exe`, `pyportable\python.exe`; caminhos registrados
  em `nodepath.txt`/`pythonpath.txt`) só para testar — nada foi instalado no
  sistema. Um terminal aberto antes da instalação não reconhece o Git;
  abrir terminal novo resolve.
- **`tools/publicar.py` quebrou duas vezes no nascimento:** o filtro do
  grafo exigia `src` começando com `.` (o `<script src="src/main.js">` ficou
  de fora) e o `rmtree` batia em permissão read-only dos arquivos do
  OneDrive — ambos corrigidos no próprio script.
- **Campeões clássicos "mortos" no ambiente novo:** as hipóteses isoladas
  (gravidade do mergulho 2,5×; normalização do sensor de altura 70→150)
  foram **refutadas** simulando com os valores antigos; o conjunto de
  mecânicas pós-13/12 degradou a política antiga (pular e agachar em
  seguida no ar). Lição reforçada: **fitness subindo/divergindo = olhar o
  comportamento antes de acusar regressão** — e o fitness novo ficou
  bit a bit idêntico, o que separou "regressão da otimização" (não havia)
  de "campeão velho demais para o ambiente" (era isso).
- **Saga do primeiro `push`:** a janela de login do Git Credential Manager
  abria no **navegador errado** (o padrão do Windows estava noutro browser);
  fechar a janela no meio cancelava a autenticação; processos `git`
  pendurados das tentativas foram encerrados; e, com a auth funcionando,
  o GitHub rejeitou por o remoto já ter o "Initial commit" template —
  resolvido com `fetch` + conferência + `--force-with-lease`. A credencial
  ficou salva: pushes seguintes da sessão não pediram login de novo.
- **Validação visual não fechou nesta sessão:** o browser saiu de cena no
  meio (verificação visual do gesto/BOOST ficou para o dono, via
  `jogar.bat`); o que deu para provar foi testes + sintaxe + smoke HTTP.
- **Export novo quase commitado:** o dono salvou o JSON desta sessão como
  `chat1.json` na raiz, nome do chat antigo — e o `.gitignore` antigo não
  cobria a extensão `.json`. Arquivado fora com nome próprio e padrão
  `chat*.json` adicionado antes de qualquer `git add`.

### Pendências que ficaram

- **Escolher o host da F5** (Cloudflare Pages recomendado; GitHub Pages =
  zero conta nova; itch.io só como vitrine) e publicar a `dist/`: a parte
  de criar conta/login no host é **só do dono**.
- **Testar a URL pública** (abas Jogar / `?vs` / `?aba=treino`, console sem
  404) e **no celular de verdade** — gesto, toque rápido no ar (2º pulo) e
  botão BOOST (pendente desde a rodada de otimização).
- Fechar `og:url` + `og:image` (1200×630) com o domínio final, ligar o site
  no "Website" do repo e no README, **atualizar a mensagem ao Universo
  Programado com o link jogável** quando o site estiver no ar; só então
  marcar os checkboxes restantes da F5 no `PLANOS.md`. Aviso de
  cookies/privacidade e AdSense ficam para a etapa de monetização.
- **Parede sem moedas (decisão futura do dono):** sensor de moedas muda a
  arquitetura e pede retreino total; alternativa é ligar no treino a regra
  "parede só nasce com 5 moedas" que hoje só vale no jogo humano.
- Herdadas e ainda abertas: validação visual humana do VS/turbo/gesto,
  item "Pronto" da F4 (outra pessoa entende o link em 30 s) e instalar
  Node 20+ / Python no PATH do sistema (os portáteis são só do Temp).

---

## chat atual (2) — planejamento multiplayer + F6a + home · 29/12/2026 · máquina do usuário `gemsi` (`C:\Users\gemsi\Documents\bagui-do-davz\craude\NeuralDino`)

Resumo compacto desta conversa (o "compactar o chat" pedido pelo dono: o
estado completo vive aqui + `PLANOS.md` §5.1.1 + fim do `HANDOFF.md`).

### Objetivo

Fechar as decisões do multijogador (contas, moedas, treino pago, slots, loja,
elo), registrar a publicação provisória no Netlify, implementar a **F6a** e
começar a **página inicial**.

### Decisões tomadas

- **Host provisório (F5): Netlify** (decisão do dono; Cloudflare segue opção
  no chat de UI/publicação). Conta/domínio/OG são de lá.
- **Fases:** F6 em F6a–d e F7 em F7a–c. **Conta:** convidado por padrão; login
  Google+GitHub opcional (obrigatório só p/ nuvem/ranking); nome de exibição +
  username único editável 1×; avatar emoji/inicial+cor. **Dados:** F6 local
  (`localStorage`), F7 servidor (mesmo JS do core); migração só importa tudo
  em conta nova. **Slots:** 5 inclusos, extras 100→1000 (total 5.500), máx. 15;
  conta nova = 5 slots + 10 moedas + 5 gerações grátis. **Sem importar JSON
  no F6. Treino:** 1 moeda/geração, bloco adiantado 50/100/300, população nova
  ou continuar de slot (população/taxa/sigma escolhidos). **Moedas:** solo =
  sobra + 5/10 s (ceil); corrida = sobra + posição (10/8/5); campanha +20;
  sem paywall (ads+ jogar, não é promessa). **Elo:** fixo por posição, começa
  em 100; 1×1: 1º +30, 2º −20; corrida 5+: +30/+28/+25/+20/−20; melhor de 3
  seeds no servidor; máx. 3 duelos/par/dia. **Home:** página separada.
  Cosméticos e modos bot×bot catalogados (§5.1.1) — visual/economia fina no
  chat de UI/outros chats, pela regra de separação do dono.

### Implementado/alterado (arquivos)

- **F6a:** `src/core/perfil.js` (novo), seção `ECONOMIA` no `config.js`,
  callback `aoFinalizar` no `jogo.js` + crédito/seletor de bot no `main.js`,
  treino pago no `treino-ui.js`, `genomaBase`/`mutacao` no motor
  `core/treino.js`, textos em `idioma.js`, 13 testes novos (**97/97**).
  Verificado no navegador (crédito +5 solo, boas-vindas, orçamento, débito
  200→150, salvar slot, seletor VS, `?debug` não credita). `dist/` 37 arq.
- **F6d antecipada (decisão do dono, 29/12):** `index.html` virou a home
  (hero, cards, como funciona, perfil com export/import — fecha a ressalva da
  F6a — e ranking placeholder); casca antiga preservada em `jogar.html`;
  `src/home.js` novo; links em `treino.html`/`debug.html`/`idioma.js`;
  `publicar.py` com `jogar.html` (**97/97**, `dist/` 39 arq. ~474 KB);
  verificado no navegador (home/jogar/redirect do treino OK, sem erros).
- Docs: `PLANOS.md` (§5.1.1, roadmap F6a–d/F7a–c, §13, próximos passos),
  `HANDOFF.md` (seções 29/12 no fim), este arquivo.

### Problemas / trampolins

- Guard de `atualizarSetup()` rodava antes de tirar o `hidden` (setup vazio);
  `window.__treino` é objeto (`__treino.estado()`), não função; clique em
  "matar" no debug antes de começar não finalizava episódio (teste refeito).
- `servir.py` zumbi de sessão anterior na porta 8000 (resposta vazia):
  matar o dono da porta e subir de novo.
- **Git não rolou:** esta pasta não é clone (sem `.git`) — commit/push
  pendentes no ambiente ligado ao GitHub.

### Pendências

- **Validação visual do dono** (F6a + home): joga → junta moedas → treina →
  salva bot → corre contra ele; confere a home.
- **F6b** (slots 6–15 + cosméticos) e **F6c** (campanha + duelo local);
  visual final da home e publicação Netlify no chat de UI/publicação.

### Continuação da mesma sessão (29/12, 2ª parte) — Git + UI mobile

- **Git:** esta pasta virou repo (`git init`), commit `0fafdf1` (449 arquivos)
  enviado a `github.com/the-Marking/NeuralDino` com `--force-with-lease`; o
  403 inicial era credencial antiga da conta `gemsilva` — entradas apagadas do
  Gerenciador de Credenciais do Windows. Home aprovada pelo dono (visual
  provisório; ele criará imagens/sons próprios no futuro).
- **Ajuda "?" no treino pago:** População, Taxa de mutação e Sigma ganharam
  `?` dourado com balão no hover/foco (textos PT/EN no `idioma.js`).
- **UI mobile (teste real do dono num Redmi Note 14, seguindo o sketch dele):**
  abas de modo numa linha arrastável; ordem HUD → canvas → botões →
  alternador → estatísticas → painel do bot; canvas na proporção natural
  660×320 (~2:1, sem corte — os cortes 660×205/175 foram revertidos porque
  ficaram menores e fatiaram o dino na caverna); botões Pular/Agachar grandes
  como padrão (gestual = barra única de BOOST no VS, alternador ⟳, mesma chave
  `dino-ia-gesto-toque`); HUD compacto acima do canvas (`#hud-partida`: timer +
  progresso VS `Você/Bot/BOOST` ou timer + moedas no solo/chefe; desktop
  inalterado); aba Início removida e logo DINO IA virou link para `index.html`.
- **Verificação:** 97/97 testes; navegador sem erros (HUD preenchido no VS e
  no solo). Mudanças desta 2ª parte ainda sem commit/push quando estes docs
  foram atualizados.
- **Pendências:** validação visual do dono no celular; commit/push desta leva;
  F6b/F6c; Netlify (chat de publicação).

---

## chat atual (3) — idioma/SFX, Teacher Mode, F6b+F6c, Legends só-debug + admin · 30–31/12/2026 · máquina do usuário `gemsi` (`C:\Users\gemsi\Documents\bagui-do-davz\craude\NeuralDino`)

Resumo compacto desta conversa (estado completo no fim do `HANDOFF.md` +
`PLANOS.md` §5.1.1). Sessões paralelas editaram o mesmo repo (loja visual,
HUD mobile) — `git status` antes de commitar virou rotina.

### Objetivo

Fechar o site bilíngue (PT/EN) com som, criar o Teacher Mode ("aprende com
você"), implementar **F6b** (lojinha) e **F6c** (campanha), tirar os Legends e
ferramentas de dev do site final, e commitar/enviar tudo ao GitHub.

### Decisões tomadas

- **SFX sintetizados por código** (o modelo não gera áudio):
  `tools/gerar_sfx.py` → `assets/sfx/*.wav` + player `src/audio.js`; toggle 🔊
  persistido em `dino-ia-som`.
- **Teacher Mode = clonagem comportamental direta** (backprop/Adam em
  `src/core/clonagem.js`, não GA guiado): 300 moedas, 5 partidas clássicas no
  canvas do treino com overlay de sensores, saída = salvar no slot + download
  do JSON; sem modo "assistir".
- **Escudo/ímã fora do slot de obstáculo**: stream próprio de spawn
  (`rngItem = seed+303`, seção `ITENS` no config) e `realocarItem` empurra
  item que nasceria dentro de sólido.
- **Campanha é bot × bot** (dono): o jogador escolhe qual bot dos slots
  duelo. Dificuldade por **handicap de ritmo** (`CAMPANHA.handicapVelocidade`
  0.60→1.24) porque o fitness de corrida **satura** (até rede aleatória
  termina); genomas ordenados por fitness medido (`tools/gerar_npc_campanha.mjs`).
  Rounds **não pagam** recompensa por seed (anti-farm); só +20/nível 1×;
  empate após 3 = nível não vencido; "Voltar" cancela sem perda.
- **Legends fora do site final** (dono): VS padrão = 1º bot dos slots
  (`resolverGenomaVs`: `?genoma=` > slot > legend só com `?debug`); assist do
  chefe e opção "casa" da campanha só com `?debug`; `publicar.py` não envia
  `legend-*` no dist.
- **Admin é dev-only**: `admin.html` + `src/admin.js` (senha de sessão em
  `sessionStorage`) não são referenciados por páginas públicas → fora do
  dist; único link na `debug.html`.
- **Skills:** poda em `skills-lock.json` (7 mantidas / 13 removidas + 4 novas:
  systematic-debugging, code-review, handoff, accessibility).
- `assets/_baixados_sem_licenca/` fica **untracked** até o dono decidir a
  licença (repo é público).

### Implementado/alterado (arquivos)

- **Idioma/visual:** `src/idioma.js` (244 chaves PT/EN, paridade conferida),
  barras de progresso da corrida, animação de devorar refeita, fix do
  congelamento (`t` sombreado → `traduzir` no `render.js`), restart por toque
  no solo mobile.
- **SFX:** `src/audio.js`, `assets/sfx/*.wav`, `tools/gerar_sfx.py`, botão 🔊.
- **Corrida/legends:** `CORRIDA.metaPx = 65000` (`maxTicks` 12000);
  `legend-of-speed` retreinado/promovido; `legend-of-beasts` novo + assist PiP
  do chefe (agora só `?debug`).
- **Teacher Mode:** `src/professor.js`, `src/core/clonagem.js`,
  `ECONOMIA.professorCusto`/`PROFESSOR` no config, painel na aba Treino com
  balões `?`; testes `testes/clonagem.test.js`.
- **Itens:** `realocarItem`/`afastarItensDoObstaculo` + stream `rngItem` em
  `src/core/mundo.js`, `ITENS` no config; testes `testes/spawn-itens.test.js`.
- **F6b:** `loja.html` + `src/loja.js` (página, sessão paralela) e lógica pura
  em `src/core/perfil.js` (slots 6–15 por `precosSlotExtra`, cosméticos
  só-código: recolor/nick cor+fonte/avatar); `LOJA` no config; testes
  `testes/loja.test.js`.
- **F6c:** `genomas/campanha/nivel-1..8.json` + `tools/gerar_npc_campanha.mjs`;
  motor do duelo em `src/jogo.js` (`executorA`, `tickVS`, rounds, ⏩ 8×);
  escada em `src/main.js` (`?aba=campanha`); perfil **v2** com `migrarPerfil`
  v1→v2 (`campanha.vencidos`); testes `testes/campanha.test.js`.
- **Legends/admin:** `resolverGenomaVs` e gates `?debug` em `src/main.js`;
  `admin.html` + `src/admin.js`; allowlist do `tools/publicar.py` (dist sem
  admin/legends, com os 8 NPCs e `loja.html`).
- Docs: `HANDOFF.md`, `PLANOS.md` (F6b/F6c ✅), `AGENTS.md`.
- **Testes 120/120**; paridade PT/EN 244/244; verificado no navegador (admin
  edita, VS sem bot cai no solo, campanha sem bot trava o seletor, duelo
  nível 1 vencido +20, desistência sem pagar).
- **Git:** commits enviados — `8b98e9d` (UI mobile pendente de 29/12),
  `d6583ac` (SFX + legends + corrida 65k + assist), `7028c44` (Teacher +
  itens + skills), `06440a1` (F6b + F6c + Legends-debug + admin). `main` em
  sync com `origin`.

### Problemas / trampolins

- Freeze no render: `t` local sombreava o `t()` de tradução → alias
  `traduzir`.
- `camp` como `const` quebrava o 2º duelo no mesmo handle (`TypeError`) → `let`.
- Fitness de corrida satura (qualquer rede termina) → dificuldade da campanha
  só escala via handicap de ritmo, não só genoma.
- `browser.press` falha nas páginas do projeto ("Input target changed") →
  dispatch de `KeyboardEvent` keydown **e** keyup via `evaluate`.
- PowerShell mostra o stderr do `git push` como `NativeCommandError` mesmo com
  sucesso — conferir via `git log`/`git status`.

### Pendências

- **Auditoria visual/humana do dono:** Teacher Mode, SFX, lojinha, campanha;
  se aprovar o Teacher, estender a outros modos.
- **Licença** de `assets/_baixados_sem_licenca/` (decisão do dono; só então
  entra no repo).
- Publicação **Netlify** + visual final da home/loja no chat de UI/publicação.
- **F7** (backend/login/elo) segue próxima fase do roadmap.

### Continuação da mesma sessão (31/12→01/01) — F7a/F7b: nuvem Supabase + duelo no servidor

- **Decisão do dono:** backend da F7 = **Supabase** (free tier); Netlify
  Functions sai do plano. Sem dependência nova: `src/core/nuvem.js` fala
  PostgREST/GoTrue por fetch puro; publishable key no `src/config.js`
  (`NUVEM`), service_role só na Edge Function.
- **F7a:** `docs/supabase/schema.sql` (4 tabelas + RLS dono-só-dono + view
  `ranking_publico` sem moedas) rodado pelo dono; login **convidado anônimo**;
  sync na home ("☁ Sincronizar"): 1º acesso sobe o local, depois a nuvem é a
  fonte da verdade e bots locais copiam para slots vazios (regra §5.1.1).
- **F7b:** Edge Function `validar-duelo` (deploy Via Editor, arquivo único
  gerado por `tools/gerar_edge_duelo.mjs` com o core empacotado — teste prova
  bundle bit a bit igual aos módulos); 3 corridas headless no servidor,
  **seeds sorteadas lá**, elo fixo +30/−20, máx. 3 duelos/par/dia, desafio por
  link `?duelo=<id>` com banner de aceite na home; ranking ao vivo na home.
- **Armadilhas:** chaves novas `sb_secret_` só autenticam no Kong com a chave
  também no header `apikey`; `create or replace view` não muda colunas
  (drop+create); toggle de Anonymous sign-in "some" se não salvar.
- **Verificado ao vivo:** smoke node + navegador (duelo 3×0, elo 130→160,
  banner do link). **137/137 testes**, paridade 274/274. Commits `1b9510b`,
  `8a232e3` + o de fechamento da F7b cliente.
- **F7 em aberto:** login social Google/GitHub, username único (1×), página
  completa do ranking com W/L (F7c), corrida 5+ bots.

---

## chat atual (4) — header do sketch do dono (switch/idioma/moedas/perfil), loja própria, créditos e lata original · 31/12/2026 (tarde) · mesma máquina/pasta

Sessão paralela à do chat (3), que na mesma virada de dia fechou F6c/admin e
commitou tudo. O **código** desta sessão foi junto no `06440a1`; o registro em
docs só foi pedido pelo dono às ~14:40, depois do commit de docs `78392e3` do
outro chat — por isso esta seção é adicionada depois, e o HANDOFF ganhou uma
seção própria no fim (cuidado: o outro chat pode commitar docs de novo;
`git pull --rebase` antes de commitar).

### Objetivo

Implementar o sketch do dono para o topo do `jogar.html` e tirar a loja da
home para página própria, fechando também o placar de créditos dos assets.

### Decisões tomadas

- **Loja em página própria:** `loja.html` + `src/loja.js`; a home ganha só o
  atalho `#botao-loja` no topo.
- **Switch Solo × Com bots:** grupo deduzido do modo pela URL
  (`solo/vs/chefe` → Solo; `treino/campanha` → Bots); clicar no outro grupo
  **navega** para a primeira aba dele (`jogar.html` / `?aba=treino`); grupo
  ativo não recarrega.
- **Duelos** é aba tracejada desabilitada com tooltip da F7 (sem backend).
- **Idioma:** dropdown só no `jogar.html`; botão simples de alternar segue na
  home e na `loja.html`.
- **Chips:** moedas → `loja.html`; perfil → `index.html#perfil` (seção recebeu
  o id). Avatar = cosmético equipado ou inicial do nome + cor HSL estável.
- **Lata:** o asset Vecteezy Pro baixado sem Pro pelo dono é substituído por
  arte original gerada por `tools/gerar_sprite_lata.py` (22×32); o baixado
  ficava em `assets/_baixados_sem_licenca/` (untracked) — a pasta **sumiu do
  disco mais tarde** (nunca foi commitada); o que vale no repo é a arte própria.
- **F7:** recomendação da sessão = Supabase (Postgres + Auth Google/GitHub)
  acessado só por Netlify Functions com o mesmo JS do core; **dono não
  confirmou**.

### Implementado/alterado (arquivos)

- `jogar.html`: `.topo-linha` com logo + `.topo-controles` (switch
  `#grupo-solo`/`#grupo-bots`, dropdown `#botao-idioma-menu`/`#menu-idioma`,
  `#topo-carteira`, `#topo-perfil`); navs `#abas-solo` (Clássico/P×B/Chefão) e
  `#abas-bots` (Treinamento/Campanha/Duelos); CSS desktop + mobile
  (`≤700px`, chips 38–40 px, controles em uma fileira).
- `src/main.js`: `GRUPOS_MODO`, `sincronizarSwitchGrupo`,
  `inicializarChipPerfil`, `atualizarCarteira` atualizando também o chip;
  `src/idioma.js`: `instalarMenuIdioma()` + chaves PT/EN (`abaClassico`,
  `abaPxB`, `abaTreinoCurto`, `abaDuelos(+Titulo)`, `grupoSolo/Bots`,
  `grupoModosRotulo`, `idiomaRotulo`, `perfilAtalho`).
- `loja.html` + `src/loja.js` (novos); `index.html`: `#botao-loja`,
  `id="perfil"` e seção `#creditos` (11 itens; texto em `creditosHtml` PT/EN).
- `tools/gerar_sprite_lata.py` (novo) + `trash_sprite.png` substituído;
  `tools/publicar.py` com `loja.html` no grafo/`_headers`.

### Verificação

`node --test` **120/120**; navegador sem erros em solo/vs/chefe/treino/
campanha, dropdown PT↔EN, home e loja (15 itens); mobile simulado em iframe
390×844: `scrollWidth` 375, sem overflow, controles numa fileira (a 1ª versão
quebrou o perfil para a 3ª linha; padding/fonte menores resolveram).
`dist/` rebuildada no fim: **66 arquivos do grafo + `.nojekyll` + `_headers` =
68 arquivos no disco, 767.211 bytes (~749 KB)**; `dist/genomas/` só com
`campanha/`.

### Problemas / trampolins

- `Select-String -SimpleMatch` com `|` no padrão não é alternância (falso zero
  ao conferir a dist) — usar grep/regex.
- O `publicar.py` imprime a contagem do grafo (66); a dist no disco tem 68
  porque `.nojekyll` e `_headers` são gerados por fora.
- Sessões paralelas nos mesmos arquivos: o CONVERSAS/HANDOFF foram reescritos
  e commitados pelo outro chat (`78392e3`) enquanto esta sessão atualizava os
  docs — a seção do header precisou ser movida para o fim do HANDOFF para não
  ficar no meio das seções novas dele.

### Pendências

- Validação de toque no Redmi Note 14 (switch, dropdown, abas).
- Commit deste complemento de docs; Netlify arrastando a `dist/`.
- Permissão do `log.png` com a Haven-Aqua (se negada, arte original como a
  lata); decisão Supabase/F7; PLANOS com textos defasados (F6b ainda diz "UI na
  home"; título da F6d diz que F6b/F6c estão pendentes; F6c cita o Legend da
  casa no seletor, hoje só com `?debug`; checkbox de créditos da F5 segue
  `[ ]`).

---

## Linha do tempo consolidada

Reconstrução do projeto a partir deste arquivo + `PLANOS.md` + `HANDOFF.md`.
Três máquinas: `gemsi` (chat1) → `Micro` (chat2/3, chatUI1) → máquina atual.

1. **09–11/12/2026 (chat1) — Fundação F0→F4.** Vídeo do Universo Programado
   como inspiração; decisões do dono (sem mecânicas na v1.0, sensores, web
   puro, sem prazo). `PLANOS.md` + `AGENTS.md` nascem aqui. **F0** (esqueleto
   treinável, 17 testes, campeão 4879.6) → dono pede para inverter: **F1**
   primeiro (jogo humano jogável, `jogo.js`/`render.js`, sprites reais com
   chroma key, pássaro) → **F2/F3** (GA + visualização do treino, motor
   compartilhado, 23 testes, campeão 4909.6) → **F4** (modo você × bot `?vs`,
   genoma por URL, turbo 10×/100×, README + `docs/dino-vs.gif` montado com
   PIL — script hoje em `tools/gerar_gif_vs.py`).
2. **11/12/2026 (fim do chat1) — Multijogador planejado, não implementado.**
   Perguntas do dono fecham o desenho (melhor de 3 seeds, lockstep, login
   social, elo permanente, moedas→cosméticos, desafio por link) e **renumeram
   o roadmap**: F5 publicação, F6 perfil local sem servidor, F7 conta+ranking,
   F8 mecânicas, F9 algoritmos, F10 pixels. Registrado no `PLANOS.md` §5.1.
3. **12–13/12/2026 (chat2/chat3) — Correções + mecânicas adiantadas.** O dono
   **troca a ordem** e faz as mecânicas (futura F8) antes da publicação:
   spec reescrita para o código real; **pássaro que colide** de verdade
   (`y=120..138`); moedas (10 pts no fitness, bot não desvia); **velocidade
   crescente** e **ciclo dia/noite** suave (20s+20s); **buracos** com queda
   real → **caverna B** procedural (16 moedas, invulnerabilidade pós-saída);
   **modo corrida** 100.000 px substituindo o VS por sobrevivência (moeda
   acelera, batida desacelera, boost ↓↓↓ com teto de 1200 px/s); **buraco-
   armadilha** com `!` que respawna em vez de matar; dois campeões nomeados
   (`legend-of-speed.json`, `legend-of-distance.json`); seleção do campeão
   pela média de validação. Testes: 23 → 36 (37/37 no handoff de 13/12).
4. **13/12/2026 (chatUI1) — Site reorganizado.** Skills de design instaladas
   (o pedido ficou aberto no chat3). `jogar.bat` criado; `index.html` vira
   **casca única com abas** (Jogar · Você × Bot · Treino ao vivo), `treino.html`
   vira redirect, `main-treino.js` extinto; layout do dono (jogo | PiP/cronômetro
   | estatísticas HTML), página travada na altura da tela nos modos de jogo,
   agachar também no `Shift`, botões de toque. Nenhuma mudança em `core/`,
   `config.js` ou física.
5. **19/12/2026 (chat atual) — Otimização, retreino, GitHub e entrada na F5.**
   Auditoria em 4 frentes somente-leitura, lote aprovado por menu aplicado
   (core sem alocação por tick com fitness bit a bit idêntico, render 1× no
   solo, canvas por DPR, gesto mobile novo + BOOST dedicado, genomas
   blindados) e **69/69 testes**; limpeza com arquivamento **fora** do
   projeto (chats antigos resumidos neste arquivo, script do GIF extraído
   para `tools/gerar_gif_vs.py`) e **pasta de publicação `dist/` por
   allowlist** (`tools/publicar.py`, ~333–341 KB). Campeões clássicos
   estavam degradados pelas mecânicas novas (166,8/243,5) e foram
   **retreinados e promovidos após comparação** (`melhor.json` 2854,54;
   `legend-of-distance` 2477,28; teto atual = parede sem moedas). Projeto
   virou **git** e está em `github.com/the-Marking/NeuralDino` (home em
   inglês, PT em `README.pt.md`), mensagem ao Universo Programado redigida
   (envio do dono) e **F5 iniciada**: `HANDOFF.md` atualizado com hosts
   comparados (Cloudflare recomendado; itch.io só vitrine) — **decisão de
   host pendente do dono**. Instrução permanente: apagar arquivos de dev
   da cópia publicada só com comando explícito do dono.
6. **29/12/2026 (chat atual 2) — Multijogador planejado, F6a feita, home no ar.**
   Decisões fechadas via perguntas (contas, moedas, treino pago, slots, elo
   fixo por posição) e registradas no `PLANOS.md` §5.1.1; host provisório da
   F5 = **Netlify** (decisão do dono). **F6a implementada** (perfil local,
   cofrinho, 5 slots, treino pago 1 moeda/geração, continuar de slot;
   **97/97 testes**, verificado no navegador). **F6d antecipada** por decisão
   do dono: `index.html` virou a página inicial e a casca do jogo migrou para
   `jogar.html` (home verificada; visual final fica no chat de UI/publicação).
   Pendentes: validação visual do dono, **F6b/F6c**, publicação no Netlify e
   o commit/push (esta pasta não é clone git).
7. **30–31/12/2026 (chat atual 3) — Site bilíngue com som, Teacher Mode,
   F6b/F6c completas, Legends fora do site final.** Tradução PT/EN (244
   chaves) + SFX sintetizados por código + corrida 65k com legends
   retreinados (`legend-of-beasts` novo). **Teacher Mode** (clonagem
   comportamental, 300 moedas) e itens fora de obstáculos (stream próprio de
   escudo/ímã). **F6b** (slots 6–15 + cosméticos só-código) e **F6c**
   (campanha bot × bot: 8 NPCs por fitness medido + handicap de ritmo,
   melhor de 3, +20/nível 1×, perfil v2 com migração). Decisão do dono:
   **Legends e admin são ferramentas de dev** — VS usa o 1º bot dos slots,
   legends só com `?debug`, `admin.html` fora do dist; `dist/` sem
   `legend-*`/`admin.*`. **120/120 testes**; tudo commitado e enviado
   (`8b98e9d`, `d6583ac`, `7028c44`, `06440a1`; `main` == `origin`).
8. **31/12/2026 tarde (chat atual 4) — Header final da casca, loja própria e
   créditos.** Sketch do dono implementado no `jogar.html`: switch Solo/Com
   bots (navega para a 1ª aba do grupo), dropdown de idioma, chips de moedas
   (→ `loja.html`) e perfil (→ `index.html#perfil`), abas agrupadas
   `#abas-solo`/`#abas-bots` com Duelos bloqueado até a F7; CSS mobile
   validado em iframe 390 px. Loja movida de `index.html` para
   `loja.html`/`src/loja.js`; home ganha atalho; seção `#creditos` com 11 itens;
   lata Vecteezy substituída por arte original (`gerar_sprite_lata.py`,
   22×32). **120/120 testes**; dist rebuildada: 68 arquivos, ~749 KB. Código no
   `06440a1`; docs do chat 3 no `78392e3`; o complemento do chat 4 ficou sem
   commit no fim do dia.

### Estado ao fim da última conversa (13/12/2026) — para retomar em outra máquina

- **Feito:** F0–F4 completas; mecânicas da "F8" adiantadas na maior parte
  (pássaros, moedas, velocidade crescente, dia/noite, buracos, caverna,
  armadilha, corrida/boost); site em casca única com abas; `jogar.bat`.
- **Não feito (ordem sugerida no `PLANOS.md`):** F5 publicação (hospedagem,
  favicon/OG, cookies) → F6 perfil local/campanha/moedas sem servidor →
  F7 conta + elo (backend) → resto das mecânicas → F9 algoritmos → F10 pixels.
- **Pendências herdadas dos logs:** validações visuais humanas do VS e do
  turbo; item "Pronto" da F4; testar o `jogar.bat` com a porta livre;
  revalidar `node --test` (37/37 é do handoff, não reexecutado no chatUI1);
  investigar o `meta.validacao.media` do `legend-of-speed.json` (153.04 em
  disco vs. "20/20 seeds" no handoff).
- **Armadilhas conhecidas ao retomar** (todas registradas nos logs):
  sempre abrir via `python servir.py` (módulos ES falham em `file://`);
  o servidor é `no-store` + threading — nunca `python -m http.server`
  (cache envenenado) nem servidor single-thread (trava com conexão muda);
  `node --test` direto (npm pode estar bloqueado por policy);
  `browser.press` falha nas páginas do projeto — despachar `keydown` **e**
  `keyup` via `evaluate` (só keydown deixa `input.pular` preso);
  o console do PowerShell embaralha acentos à toa — os arquivos estão em
  UTF-8, confira por bytes/leitura, não pela saída do console;
  a pasta **não é git** — cuidado com `write` destruindo arquivo sem backup;
  campeões "decoram" seed de treino — seleção é pela média de validação.

### Estado ao fim da conversa de 19/12/2026 — para retomar em outra máquina

- **Feito:** F0–F4 + mecânicas da F8 completas (incl. parede, escudo, ímã,
  mergulho); lote de otimização aplicado e verificado (**69/69 testes**,
  fitness bit a bit idêntico); campeões clássicos **retreinados no ambiente
  atual** (`melhor.json` 2854,54; `legend-of-distance` 2477,28 — teto =
  parede sem moedas, sem sensor de moedas); `dist/` de publicação pronta
  por allowlist (~333 KB); **repositório git no GitHub**
  (`the-Marking/NeuralDino`, branch `main`, home em inglês com PT preservado
  em `README.pt.md`); mensagem ao Universo Programado redigida (envio do
  dono); **F5 iniciada** no `HANDOFF.md` com hosts comparados.
- **Não feito (ordem sugerida):** **escolher e publicar o host da F5**
  (recomendado: Cloudflare Pages como site principal; GitHub Pages como
  caminho zero-conta/espelho; itch.io só vitrine posterior) → testar a URL
  pública e o celular real (gesto/BOOST) → `og:url`/`og:image` finais →
  marcar a F5 no `PLANOS.md` → F6 perfil local sem servidor → F7
  conta/elo com servidor.
- **Pendências herdadas/atualizadas:** decisão de host é a próxima ação do
  dono (conta/login só ele faz); validação visual humana do VS, do turbo e
  do gesto mobile; item "Pronto" da F4 (link entendido em 30 s); decisão
  futura sobre a parede sem moedas (sensor de moedas × regra no treino);
  Node 20+/Python seguem só portáteis em `%TEMP%\opencode` nesta máquina.
- **Armadilhas novas ao retomar** (além das do bloco de 13/12, que seguem
  valendo — e a pasta **agora é git**, rotina
  `pull`/`add`/`commit`/`push`): exports de sessão **não moram no projeto**
  (arquivar em `../arquivo-dino-ia/chats/` com nome próprio — o export de
  19/12 veio como `chat1.json`, nome do chat antigo, e foi arquivado como
  `chat-2026-12-19-otimizacao-e-f5.json`; `.gitignore` cobre `chat*.json`);
  **não apagar arquivos de dev do repo nem da cópia publicada** sem comando
  explícito do dono (a allowlist da `dist/` já resolve); Git fica em
  `C:\Program Files\Git\cmd\git.exe` e o login do Credential Manager usa o
  **navegador padrão do Windows** — se abrir no browser errado, feche os
  processos `git` pendurados, acerte o padrão e rode de novo;
  `python tools/publicar.py` exige Python de verdade (nesta máquina, o
  portátil); campeões clássicos atuais **não** batem as metas históricas
  de 13–14/12 por causa da parede sem moedas — comparar sempre nas mesmas
  seeds (validação 1001–5001 + seeds novas) antes de promover genoma.

### Estado ao fim da conversa de 29/12/2026 — para retomar em outra máquina

- **Feito:** decisões do multijogador fechadas (`PLANOS.md` §5.1.1); **F6a**
  implementada e verificada (perfil local, moedas persistentes, 5 slots, treino
  pago, seletor de bot no VS; **97/97 testes**); **F6d antecipada** — home nova
  no `index.html`, casca do jogo em `jogar.html`, `src/home.js` com
  perfil/export-import; `dist/` por allowlist com os dois (39 arq., ~474 KB).
- **Não feito (ordem atual):** validação visual do dono (F6a+home) → **F6b**
  (slots extras + cosméticos) → **F6c** (campanha + duelo local) → F7
  (backend/login/elo). Publicação provisória no **Netlify** e visual final da
  home seguem no chat de UI/publicação.
- **Pendências herdadas:** validação visual humana (VS/turbo/gesto + F6a/home);
  publicar e testar a URL pública + celular real; `og:url`/`og:image` finais.
- **Git (resolvido):** repo inicializado nesta pasta e commit `0fafdf1`
  (F6a/F6d) enviado ao GitHub com `--force-with-lease`; a 2ª parte da sessão
  (ajuda "?", UI mobile, HUD, logo) ficou **sem commit/push**.
- **Armadilhas novas ao retomar** (além das anteriores): home é `index.html`,
  jogo é `jogar.html` (links antigos `index.html?vs` agora caem na home —
  usar `jogar.html?vs`/`jogar.html?aba=treino`); `servir.py` zumbi na porta
  8000 responde vazio — matar o dono da porta antes de culpar o código;
  treino no navegador só roda com orçamento pago (setup abre primeiro;
  "assistir campeão" não gasta); `?debug` não credita moedas de propósito;
  no celular o HUD principal é `#hud-partida` (acima do canvas) e o canvas é
  o mundo inteiro 660×320.

### Estado ao fim da conversa de 30–31/12/2026 — para retomar em outra máquina

- **Feito:** site **PT/EN** (`src/idioma.js`, 244 chaves, paridade conferida)
  + **SFX sintetizados** (`tools/gerar_sfx.py` → `assets/sfx/`, `src/audio.js`,
  botão 🔊); corrida **65k** com legends retreinados (`legend-of-beasts` novo);
  **Teacher Mode** (clonagem comportamental 300 moedas, `src/professor.js` +
  `src/core/clonagem.js`); itens fora de obstáculos + stream próprio de
  escudo/ímã; **F6b** lojinha (slots 6–15, cosméticos só-código, `loja.html`);
  **F6c** campanha **bot × bot** (8 NPCs em `genomas/campanha/`, handicap de
  ritmo 0.60→1.24, melhor de 3, +20/nível 1×, perfil v2 + migração);
  **Legends só `?debug`** (VS padrão = 1º bot dos slots) + **admin fora do
  dist** (`admin.html`/`src/admin.js`, link só na `debug.html`).
  **120/120 testes**; dist sem `admin.*`/`legend-*`, com os 8 NPCs e a loja.
- **Git:** `main` == `origin` (`the-Marking/NeuralDino`); commits `8b98e9d`,
  `d6583ac`, `7028c44`, `06440a1`. Untracked proposital:
  `assets/_baixados_sem_licenca/` (decisão de licença é do dono).
- **Não feito (ordem atual):** auditoria visual/humana do dono (Teacher, SFX,
  loja, campanha; se aprovar o Teacher, estender a outros modos) → decisão de
  licença dos assets baixados → publicação **Netlify** + visual final da
  home/loja (chat de UI/publicação) → **F7** (backend/login/elo).
- **Pendências herdadas:** `og:url`/`og:image` finais; validação visual no
  celular real; itens visuais "arte nova" da loja no chat de UI.
- **Armadilhas novas ao retomar** (além das anteriores): VS sem bot em slot
  **cai no solo** (legend só com `?debug` — o dist não tem `legend-*`);
  campanha sem bot próprio trava o seletor; rounds da campanha **não pagam**
  recompensa por seed (só +20 do nível, 1×); senha do admin mora em
  `src/admin.js` (`dino-admin-2026`, arquivo não-shippado); `git push` no
  PowerShell acusa `NativeCommandError` mesmo com sucesso (checar `git log`);
  tecla no browser de teste = dispatch de `KeyboardEvent` **keydown+keyup**
  via `evaluate` (`browser.press` falha com "Input target changed"); sessões
  paralelas editam o mesmo repo — `git status` antes de commitar.

### Estado ao fim da conversa do header (31/12/2026, tarde) — para retomar em outra máquina

- **Feito:** F6a–d todas implementadas; header novo do `jogar.html` no sketch
  do dono (switch Solo/Com bots, dropdown PT/EN, chips moedas/perfil, abas
  agrupadas com Duelos bloqueado); loja em `loja.html`/`src/loja.js` com atalho
  na home; seção `#creditos` (11 itens); lata como arte original
  (`tools/gerar_sprite_lata.py`, 22×32). **120/120 testes**; dist rebuildada
  com **68 arquivos / 767.211 bytes (~749 KB)**.
- **Git:** `origin/main` == `78392e3` no fim do registro (código no `06440a1`,
  docs do chat 3 no `78392e3`). O complemento do chat 4 (esta seção + item 8
  + seção no HANDOFF) ficou **modificado sem commit** — única árvore suja no
  momento. Se outro chat commitar docs antes, `git pull --rebase`.
- **Não feito (ordem):** validação de toque no Redmi Note 14 → arrastar a
  `dist/` para o Netlify → permissão do `log.png` (Haven-Aqua; se negada,
  substituir por arte original) → **F7** (recomendação Supabase + Netlify
  Functions não confirmada pelo dono).
- **Pendências de doc:** o `PLANOS.md` tem textos defasados da F6b/F6c/F6d
  (loja ainda descrita na home; F6d diz que F6b/F6c estão pendentes; F6c cita
  Legend da casa, hoje só `?debug`; checkbox de créditos da F5 ainda `[ ]`).
  Não foi editado neste pedido (escopo: CONVERSAS/HANDOFF).
- **Armadilhas novas ao retomar** (além das anteriores):
  - Switch do header **navega** entre grupos (não troca abas na mesma página);
    o grupo é deduzido da URL em `GRUPOS_MODO` no `main.js`.
  - Dropdown de idioma existe só no `jogar.html`; home e `loja.html` usam o
    botão simples que alterna + reload.
  - `publicar.py` imprime 66 arquivos (grafo); a `dist/` no disco tem 68
    (`.nojekyll` + `_headers`); `dist/genomas/` tem só `campanha/`.
  - A pasta `assets/_baixados_sem_licenca/` **não existe mais no disco** e
    nunca foi versionada; não recriar nem commitar asset sem licença.
  - Sessões paralelas mexem nos mesmos docs e dão commit: antes de commitar
    docs, `git fetch` + conferir se o HEAD mudou e se a seção não foi movida
    ou duplicada.
  - Servidor 8000 reaberto com `python servir.py` (conferido 200 OK); se cair,
    matar listener zumbi (`Get-NetTCPConnection -LocalPort 8000`) antes de
    subir outro.
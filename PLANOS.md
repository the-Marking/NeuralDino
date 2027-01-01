# PLANOS.md — Dino IA (neuroevolução com sensores)

> Documento de planejamento. Nada de código ainda. A ideia é fechar as decisões
> antes de escrever a primeira linha, para o "vibe coding" não virar retrabalho.

---

## 1. Visão

Recriar o projeto do vídeo **"Inteligência Artificial DESTRUINDO no Dino Chrome 2.0"**
(Universo Programado, nov/2026): um clone do Dino do Chrome em que uma **rede neural
aprende sozinha a jogar**, sem regras programadas à mão.

**O alvo principal é o modelo, não o jogo.** O jogo é o "ambiente de teste". A entrega
que importa é: *uma rede neural que eu implementei, treinei e vejo evoluir na tela.*

### 1.0 vs 2.0 (do vídeo)
- **1.0** = Dino padrão, sem mecânicas extras. Só pular cactos.
- **2.0** = Dino "hard mode": mecânicas novas (obstáculos aéreos, velocidade, etc.)
  e a IA tem que aprender de novo.

Nosso plano **começa no 1.0** (jogo padrão, sem mecânicas). As mecânicas entram
só depois que o loop de treino estiver funcionando.

---

## 2. Decisões já travadas

| # | Decisão | Escolha |
|---|---|---|
| 1 | Escopo inicial | Dino padrão, **sem mecânicas** (1.0) |
| 2 | Uso | Pessoal agora; no futuro **publicar site com anúncios** ou vender |
| 3 | Entrada da rede | **Sensores** (não pixels) |
| 4 | Linguagens conhecidas | Python e GDScript; vai usar **vibe coding** |
| 5 | Prazo | Sem prazo, **incremental** |

Consequências diretas:
- Sensores → rede minúscula (dezenas de pesos) → treino em segundos/minutos. Ótimo.
- Sem prazo → dá para fazer "certo" em vez de rápido: determinismo, seeds, gráficos.
- Site com anúncios → o build final precisa ser **leve** e **hospedável estático**.
- Vibe coding → precisamos de **spec escrita** (este doc) e tarefas pequenas.

---

## 3. Plataforma

### 3.1 Matriz de decisão (com os SEUS critérios)

| Plataforma | Você já sabe? | Treino | Demo/vitrine | Site + anúncios | Esforço |
|---|---|---|---|---|---|
| **Web puro (HTML + JS/Canvas)** | Não (mas é o mínimo que você vai precisar pro site) | Bom (rede pequena) | **Ótimo** | **Ótimo** (estático, leve) | Baixo |
| **Godot 4 (GDScript)** | **Sim** | Bom (headless) | Ótimo | Médio (export web é pesado ~30–50 MB, precisa de headers) | Médio |
| **Python (Pygame / headless)** | **Sim** | **Ótimo** | Fraco | Ruim | Baixo |
| Unity + ML-Agents | Não | Ótimo | Ótimo | Ruim (build pesado) | Alto |
| Roblox | Não | Ruim | Ótimo | Não é seu site | Médio |

### 3.2 Recomendação

**Caminho principal: Web puro — HTML + JavaScript + Canvas, sem engine.**

Motivos, na ordem que importa pra você:
1. **Monetização**: site com anúncios = arquivo estático leve. Um build de Godot web
   é dezenas de MB e exige `COOP/COEP` (SharedArrayBuffer) em alguns casos — dor de
   cabeça com hospedagem/anúncios. HTML+JS são ~50 KB.
2. **Vitrine**: link que abre na hora, sem instalar nada. É o formato do vídeo.
3. **A rede é minúscula**: 6–10 sensores → 8 neurônios → 3 saídas. Em JS isso é
   microssegundos. Não precisa de PyTorch pra isso.
4. **Você vai precisar de web de qualquer jeito** para o site com anúncios. Então
   aprender o básico de JS não é desvio, é investimento.
5. **Implementar a rede na mão** é o objetivo do projeto — e em JS são ~100 linhas.
6. Existe referência de altíssima qualidade nesse formato (ver §8).

**Plano B: Godot 4 (GDScript).** Troque para ele se:
- você quiser um **jogo** de verdade (fases, arte, física, mobile), ou
- se apaixonar por GDScript e não quiser sair dele.
Custo: export web mais pesado e treino menos flexível que Python/JS.

**Plano C: Python como "laboratório".** Use quando quiser NEAT, DQN/PPO, gráficos
de treino e multiprocessamento a sério. Treina em Python → exporta o genoma em JSON
→ a demo web roda a mesma rede. Isso é a arquitetura "híbrida" (§4.3).

> **Critério de troca:** se em qualquer fase você sentir que a engine está
> atrapalhando o modelo (e não o contrário), migre. O que **não** pode mudar é a
> especificação do ambiente (§4) — ela é a mesma em qualquer plataforma.

---

## 4. Arquitetura

> ⚠️ **Histórico:** as seções 1–4 são o plano pré-código e ficaram datadas
> (mundo 600×150, fitness sem moedas). O contrato vigente do ambiente é
> `docs/ESPECIFICACAO-AMBIENTE.md` — em divergência, vale a ESPEC.

### 4.1 Regra de ouro: simulação ≠ renderização

O treino roda **sem desenhar nada** (headless). A tela só assiste. Isso é 10–100×
mais rápido e é *a* diferença entre "treina em 30 s" e "treina em 2 h".

```
        ┌──────────────┐
        │  Simulação    │  step lógico fixo (60 Hz), determinística, sem draw
        │  (dino+cenário)│
        └──────┬───────┘
               │ sensores (vetor)
        ┌──────▼───────┐
        │  Rede neural  │  forward pass → ações
        └──────┬───────┘
               │ fitness
        ┌──────▼───────┐
        │  Algoritmo    │  seleção → crossover → mutação → nova geração
        │  genético     │
        └──────┬───────┘
               │
        ┌──────▼───────┐
        │  Renderer     │  opcional: desenha N dinos, gráfico, cérebro
        └──────────────┘
```

### 4.2 Spec do ambiente (contrato — vale para todas as plataformas)

**Tela / mundo**
- Mundo lógico: 600×150 (escala inteira para o canvas). Chão em `y = 130`.
- Câmera fixa; o mundo "rola" (obstáculos se movem para a esquerda).

**Física (determinística)**
- `dt` fixo: **1/60 s**. Nada de `delta` variável no treino.
- Dino: `y`, `vy`; `gravidade = -2600 px/s²`; pulo com `velocidade_inicial = +950 px/s`;
  opção de **pulo variável** (soltar o botão corta `vy` pela metade).
- Dino no chão: altura padrão; agachado: hitbox menor.
- Colisão: AABB (retângulo × retângulo). Simples e suficiente.

**Obstáculos**
- Cactos (chão) de 1–3 tamanhos; depois pássaros (aéreos, em 1–3 alturas).
- Geração pseudoaleatória **com seed**.

**Sensores (entrada da rede)** — versão 1, 6 entradas normalizadas em `[0,1]`:
1. distância X até o próximo obstáculo
2. largura do próximo obstáculo
3. altura do próximo obstáculo (relativa ao chão)
4. velocidade do jogo (normalizada)
5. tipo do próximo obstáculo (0 = cacto, 1 = pássaro)
6. estado do dino (0 = no chão, 1 = no ar / ou `vy` normalizado)

*(Versão 2 pode ter 8–10: 2º obstáculo, distância vertical até pássaro, tempo até impacto.)*

**Ações (saída)** — 3 saídas com `argmax`: `0 = nada`, `1 = pular`, `2 = agachar`.

**Fitness (recompensa)**
```
fitness = distancia_percorrida
        + 10 * obstaculos_ultrapassados
        + 0.01 * tempo_vivo
        - 50  (se ficar parado sem se mover, ex.: nunca sair do lugar)
```
Cuidado com *reward hacking*: se o fitness for só "tempo vivo", a rede aprende a
ficar pulando sem sair do lugar. **Sempre validar olhando os melhores agentes.**

**Determinismo (obrigatório)**
- Mesma seed + mesma rede = mesmo resultado. Sem isso, comparar genomas é comparar ruído.
- Uma seed fixa por geração (todos os genomas enfrentam o **mesmo** cenário) e,
  de tempos em tempos, uma geração com seeds aleatórias para medir generalização.

**Episódio**
- Termina na colisão. Limite de ticks (ex.: 60 s simulados) para não travar um
  genoma "imortal" que ficou preso.

### 4.3 Formato do genoma (JSON) — a "ponte" entre linguagens

```json
{
  "version": 1,
  "arch": [6, 8, 3],
  "activation": "tanh",
  "weights": [[...], [...]],
  "biases": [[...], [...]],
  "fitness": 1234.5,
  "seed": 42,
  "meta": { "generation": 87, "platform": "js", "created": "2026-12-10" }
}
```

Isso permite: treinar em Python, rodar em JS, versionar no Git, fazer leaderboard.
**Defina esse formato na F0.** Todo o resto depende dele.

### 4.4 O modelo: GA + rede fixa

**Topologia:** `6 → 8 → 3`, ativação `tanh` (oculta) + `argmax` (saída).

**Algoritmo genético**
```
populacao = 200 genomas aleatórios (pesos ~ N(0, 0.5))
para geracao in 1..N:
    para cada genoma:
        fitness[genoma] = simular(genoma, seed_da_geracao)   # headless
    ordenar por fitness
    nova_populacao = top 5% (elitismo)                    # campeões passam direto
    enquanto nova_populacao < 200:
        pai1 = torneio(populacao)   # melhor de 3 aleatórios
        pai2 = torneio(populacao)
        filho = crossover_uniforme(pai1, pai2)
        filho = mutar(filho, taxa=0.1, sigma=0.2)   # 10% dos pesos, N(0, 0.2)
        nova_populacao.append(filho)
    populacao = nova_populacao
    salvar(melhor_genoma)
```

Parâmetros iniciais (chutar e ajustar olhando os gráficos):
- população: 200 (100–300)
- elitismo: 5%
- torneio: 3
- mutação: 10% dos pesos, `sigma = 0.2`; 1% de chance de "reset" do peso
- gerações: sem limite; parar quando `melhor == limite_do_jogo` por 5 gerações

**Por que GA e não DQN/PPO na v1:** não precisa de gradiente, replay buffer nem
biblioteca; é 100% implementável na mão; e **a evolução fica visível** (que é o
apelo do vídeo). DQN/PPO entram depois, como comparação.

---

## 5. Roadmap (fases soltas, cada uma é "uma sessão")

> Cada fase termina com algo que você consegue mostrar. Sem pressa.

### F0 — Esqueleto e spec  ✅ concluída em 10/12/2026
- [x] Repo: `index.html`, `src/`, `PLANOS.md`, `AGENTS.md` (regras pro agente)
- [x] Escrever a spec do §4.2 numa função `simular(genoma, seed) -> fitness`
      → `src/core/avaliar.js` + `docs/ESPECIFICACAO-AMBIENTE.md`
- [x] Formato do genoma JSON congelado (`versao: 1`)
- [x] "Pronto": `node src/treinar.js` treina e imprime as gerações
- [x] Bonus: 17 testes (`npm test`), baseline roteirizado, campeão salvo em `genomas/`

**Resultado real:** em 200 gerações (~10 s) o melhor chegou a **4939 pontos / 66
obstáculos**, batendo o baseline roteirizado (4219). A F0 virou um "esqueleto andante":
já treina de ponta a ponta, mas ainda não tem render nem jogo jogável.

### F1 — Jogo jogável (humano)  ✅ concluída em 10/12/2026
- [x] Física do dino + cactos + colisão + score (vem de `mundo.js`, contrato F0)
- [x] Controles: espaço/↑ pular, ↓ agachar
- [x] `requestAnimationFrame` só para desenhar; lógica em ticks de 60 Hz (`src/jogo.js`)
- [x] `src/render.js` desenha dino, cactos, chão, HUD e "GAME OVER"; sem reimplementar física
- [x] Pronto: você joga e morre; o jogo é justo e repetível

### F2 — Rede + GA + treino headless  ✅ concluída em 11/12/2026
- [x] `forward(inputs) -> ações` (matrix mult + tanh) → `src/core/rede.js`
- [x] Loop do GA (§4.4) rodando sem canvas → motor compartilhado `src/core/treino.js`
      (o MESMO código roda no CLI `treinar.js` e na visualização `treino.html`)
- [x] Salvar `melhor.json` quando há novo recorde (+ `historico.csv` por geração)
- [x] Pronto: a rede passa de ~10 para **4909 pontos / 68 obstáculos em < 1 min**
      (300 gerações; validação em seeds nunca vistas: 4879 — generaliza, não decoreba).
      O teto ~4900 por 250 gerações = a rede **zerou** o episódio de 60 s
      (`JOGO.maxTicks`), não é estagnação.

### F3 — Visualização (o "uau")  ✅ concluída em 11/12/2026
- [x] Renderizar **N dinos ao mesmo tempo** (a população inteira) → `desenharTreino`
      em `render.js`: cenário/obstáculos uma vez (mesma seed = comparação justa),
      cada indivíduo tingido por arco-íris, mortos somem, líder com ▲ dourado
- [x] Gráfico: melhor / média / mediana por geração (canvas 2D puro) → `src/painel.js`
- [x] Inspetor de cérebro: pesos (espessura/cor) e ativações (nós) ao vivo → `src/painel.js`
- [x] Botão "assistir o campeão sozinho" (roda em seeds novas, mostra generalização)
- [x] Bônus: pausa, velocidade 1×–20×, "fechar geração agora", novo treino, barra de stats
- [ ] Pronto: dá pra gravar um GIF/vídeo de 30 s (gravação é com o dono)

### F4 — Polimento e reprodutibilidade  ✅ concluída em 11/12/2026 (item "Pronto" pendente)
- [x] Exportar/importar genoma (JSON), URL com `?seed=&genoma=`
      → `index.html?vs&seed=7&genoma=caminho.json`; download do genoma na página;
      genoma inválido/ausente volta pro modo F1 com aviso no console
- [x] Modo "acelerar" (treinar em 10×, 100×) e "turbo" (pular render)
      → botões na F3; turbo troca o cap de 600 passos por orçamento de 14 ms/frame
- [x] README com GIF + explicação didática → `README.md` + `docs/dino-vs.gif`
      (corrida real você × bot capturada no navegador)
- [x] Bônus: **modo você × bot** (F4 extra) — virou **corrida** (13/12): mesmas
      seeds, mundos separados, quem chega primeiro a 100.000 px vence; bater
      só desacelera. (Notas antigas chamam a corrida de "F5" — aqui F5 é publicação.)
- [ ] Pronto: outra pessoa abre o link e entende em 30 s *(com o dono)*

### F5 — Publicação (primeira versão monetizável)
- [x] Pasta de publicação por allowlist gerada localmente (`tools/publicar.py`
      → `dist/`, ~341 KB em vez dos ~28 MB da raiz; `.nojekyll` + `_headers`)
- [x] Metatags básicas, favicon e theme-color; mobile com gesto de toque
      (segurar = agachar/mergulhar, soltar = pular) e botão de boost dedicado
- [ ] Créditos/licenças das folhas de terceiros na página de créditos da publicação:
      obrigatório no pack `crates` (crédito ao criador + link do itch.io, ver
      `assets/sprites 1_0/crates/LICENSE.txt`); o pack `stone` pede menção ao
      autor; conferir os packs do sapo Frogger, `log.png` e `trash_sprite.png`
      (vieram sem README/licença na pasta) antes de publicar
- [ ] Publicar em host estático + OG image final com o domínio — **decisão do
      dono (29/12/2026): começar provisoriamente pelo Netlify** (arrastar a
      `dist/`; o Netlify lê o `_headers` gerado). Cloudflare Pages/GitHub Pages
      ficam como opções depois; detalhes no HANDOFF e no chat de publicação
- [ ] Aviso de cookies/ads (se for usar AdSense)
- [ ] Pronto: link público + anúncio

### F6 — "Seu dino tem dono" (multijogador **sem servidor**) ✅ decisões fechadas em 29/12/2026
Tudo local: perfil e dados no `localStorage`, campanha e cosméticos jogáveis de
verdade. O ranking ainda não existe — é a base que o F7 liga no backend.
Dividida em 4 sub-fases (uma sessão cada); detalhes em §5.1.1.

#### F6a — Perfil local, cofrinho, 5 slots e treino pago ✅ implementada em 29/12/2026 (verificação visual do dono pendente)
- [x] **Perfil local** (`localStorage`, JSON versionado — `src/core/perfil.js`) com
      exportar/importar como funções do módulo *(botões na tela ficam para a tela de perfil da F6d)*
- [x] **Cofrinho de moedas**: saldo creditado no fim do episódio (fórmula em §5.1.1);
      linha "Carteira" no painel do jogo; `?debug` não credita
- [x] **5 slots de bot** (nome, genoma, modo, fitness do treino no `meta`, data); sem importar JSON no F6
- [x] **Treino pago**: 1 moeda/geração (pop. 200), bloco adiantado (50/100/300, extensível);
      população nova ou continuando um bot do slot (clones mutados; escolhe população, taxa e sigma)
- [x] **Conta nova**: 5 slots + 10 moedas + treino de boas-vindas de até 5 gerações (1x por perfil)
- [x] Salvar o melhor do treino num slot (grátis) e correr contra ele no VS (seletor de bot no painel do VS)
- [x] Pronto: joga, junta moedas, treina um bot e corre contra ele *(verificado no navegador em 29/12/2026)*

#### F6b — Lojinha (cosméticos + slots extras) ✅ implementada em 30/12/2026
- [x] **Slots 6–15**: preço crescente 100→1000 (total 5.500) — `comprarSlotExtra`
      em `src/core/perfil.js`, UI na home (`index.html` → seção Loja)
- [x] **Cosméticos** (só código, catálogo `LOJA` em `src/config.js`): recolor do
      dino (tint no sprite via `info.cor`), nick acima do dino em cores/fontes
      (`desenharNick` no render, com contorno p/ legibilidade), avatar emoji +
      cor na home. **Arte nova fica para o chat de UI/publicação** (decisão do plano)
- [x] Pronto: compra uma skin e um slot e o progresso persiste ao fechar/abrir
      (verificado no navegador em 30/12/2026; testes em `testes/loja.test.js`)

#### F6c — Campanha e duelo melhor de 3 (local) ✅ implementada em 31/12/2026
- [x] **Campanha**: 8 NPCs pré-treinados no repo (`genomas/campanha/nivel-N.json`,
      gerados por `tools/gerar_npc_campanha.mjs`), dificuldade crescente **calibrada
      por medição** (fitness de corrida em 8 seeds) + **handicap de ritmo por nível**
      (`CAMPANHA.handicapVelocidade` 0.60→1.24); melhor de 3 seeds aleatórias por
      duelo; **+20 moedas por nível, paga 1x** (rejogar não paga)
- [x] **Duelo bot × bot melhor de 3**: o jogador escolhe qual bot dos seus slots
      (ou o Legend of Speed da casa) enfrenta o NPC; os dois lados rodam
      autônomos no motor do VS/corrida (⏩ 8× para acelerar; rounds auto-avançam).
      Empate por seed não pontua; **Voltar** cancela o duelo sem pagar nem perder
- [x] Progresso no perfil (`campanha.vencidos`, **versão 2 com migração v1→v2**);
      escada na aba `?aba=campanha` (✓ vencido / ▶ atual clicável / 🔒 travado,
      progresso X/8) e card da home sai do "em breve"
- [x] Pronto: zera a campanha (testes em `testes/campanha.test.js`; verificado no
      navegador em 31/12/2026 nos dois idiomas)

#### F6d — Página inicial ✅ implementada em 29/12/2026 (antecipada por decisão do dono; F6b/F6c seguem pendentes)
- [x] Home em **página separada** (`index.html` = home; casca do jogo em `jogar.html`, treino via
      `jogar.html?aba=treino`): cabeçalho com carteira, hero, cards de modos (Campanha/Duelo online
      como "em breve"), como funciona, perfil (nome, carteira, slots, export/import) e ranking
      placeholder. *(estrutura feita; visual final no chat de UI/publicação)*
- [x] Pronto: home navegável com os cards dos modos *(verificado no navegador em 29/12/2026;
      visual aprovado pelo dono no mesmo dia — ele pretende trocar por imagens/sons próprios
      no futuro, nada feito ainda; refinamento final segue no chat de UI/publicação)*

### F7 — Conta e ranking (**com servidor pequeno**) ✅ decisões fechadas em 29/12/2026
Dividida em 3 sub-fases; detalhes em §5.1.1.

#### F7a — Backend, login e nuvem
- [x] Backend rodando o **mesmo JS do core** (simulação idêntica; Supabase Edge
      Functions/Deno com o core empacotado por `tools/gerar_edge_duelo.mjs` —
      trocou Netlify Functions por decisão do dono em 31/12, ao escolher Supabase)
- [ ] Login social **Google + GitHub** (opcional: convidado joga tudo que é local; login só para nuvem/ranking)
- [x] **Migração**: conta nova importa o perfil local; conta existente mantém a nuvem e
      oferece copiar os bots locais para slots vazios (não soma moedas)
      (`mesclarNuvemComLocal`/`sincronizarPerfil` em `src/core/nuvem.js`)
- [ ] Perfil com nome de exibição + username único (editável 1x) e avatar emoji/inicial + cor

#### F7b — Duelo no servidor + ranking
- [x] **Desafio por link**: gera link/código, o outro aceita com um slot dele, sem fila
      automática (`?duelo=<id>` + banner "Aceitar duelo" na home; botão "Gerar link")
- [x] **Duelo roda no servidor**: sorteia 3 seeds e simula os dois genomas (60 s = ms);
      empate por seed = primeiro na meta, senão quem foi mais longe
      (Edge Function `validar-duelo`; seeds sorteadas NO servidor com `crypto`)
- [x] **Elo permanente** (sem reset, sem temporada): começa em 100; 1×1 = 1º +30 / 2º −20;
      corrida 5+ bots = 1º +30, 2º +28, 3º +25, 4º +20, 5º ou abaixo −20; máx. 3 duelos por par/dia
      (1×1 implementado e verificado ao vivo; o formato corrida 5+ fica para quando houver fila)
- [x] Força do genoma recalculada pelo servidor; moedas/cosméticos valem no servidor
- [x] Pronto: duas contas duelam por link e a pontuação muda de verdade
      (verificado: conta do navegador × conta de smoke, elo 130→160 / rival 100→80→60)

#### F7c — Top ranking na home
- [ ] Top 10 na home + página com todos (elo, W/L, bot)
- [ ] Pronto: ranking público funcionando

### F8 — Mecânicas (o "2.0")
Uma por vez, **retreinando** a cada adição (é o conteúdo):
- [x] Pássaros (aéreos) + agachar → +1 sensor *(feito antes da F5 por decisão do dono)*
- [x] Velocidade crescente → contador no HUD *(feito antes da F5)*
- [x] Buracos no chão → vão no chão, pula ou cai *(feito antes da F5)*
- [x] Moedas (risco × recompensa) — stream próprio na superfície, caverna
      com 16 moedas e buraco-armadilha com `!`
- [x] Ciclo dia/noite → fundo preto + entidades brancas *(feito antes da F5)*
- [x] Escudo (power-up) → absorve 1 batida; item no chão + bolha animada no dino *(17/12/2026)*
- [x] Ímã (power-up) → atrai moedas por 8 s; batida custa o ímã + metade das moedas *(17/12/2026)*
- [x] Agachar no ar → mergulho (gravidade extra) e hitbox menor *(17/12/2026)*
- [x] **Modo chefe perseguidor** *(implementado em 27/12/2026, ver HANDOFF;
      sprites do sapo em
      `assets/sprites 1_0/bosses/Frogger/` — move/perseguição, hurt/dano,
      tongue/devorar; objetos `Rocks moded.png`, `trash_sprite.png`,
      `crates/dusk/png/1x/crate-cross.png`, `log.png`)*: modo separado tipo
      corrida (bater não mata na hora); objeto tocado é auto-arremessado no
      chefão (dano + recuo); vida 100 do chefão com barra na tela; dano por
      objeto — pedra 5, tronco 10, lata 15, caixa 20; 5 batidas do dino =
      chefão alcança e devora (fim de jogo); chefão avança sozinho com o
      tempo (pressão anti-camping) e **enfurece abaixo de 50 HP** (avança
      mais rápido); céu avermelhado/alaranjado com chuva de asteroides
      sempre; modo humano sem limite de tempo; treino de bots no mesmo motor
      (fitness premia dano + distância − batidas). **Sensor novo:** 7º sensor
      de distância do chefão ao fim da lista (os 6 atuais não mudam de
      ordem) → arquitetura `7→8→3` e genoma `versao: 2`, com migração dos
      genomas `versao: 1` por padding de zeros na camada de entrada (fora do
      modo chefe o sensor fica constante, então os campeões antigos seguem
      jogando igual em clássico/corrida). SFX só depois do modo fechado
- Pronto: mostrar "antes vs depois" do treino em cada mecânica

### F9 — Comparar algoritmos
- [ ] NEAT (topologia evolui) — via `neat-python` ou port
- [ ] DQN ou PPO (Python, Stable-Baselines3) para comparar
- [ ] Post/vídeo: "GA vs NEAT vs RL no mesmo jogo"

### F10 — Opcional: pixels
- [ ] CNN lendo frames 84×84 → o "2.0" de verdade
- [ ] Comparar sensores vs visão

---

## 5.1 Decisões de multijogador (fechadas em 11/12/2026)

> Só planejamento — nada implementado ainda. Esta seção é o contrato do F6/F7.

| Área | Decisão |
|---|---|
| Duelo assíncrono | **Melhor de 3 seeds aleatórias** sorteadas pelo servidor |
| Modo "ao vivo" | **Lockstep no navegador**: baixa o genoma do oponente e roda os dois no mesmo tick — sem servidor de tempo real (o determinismo do projeto torna isso possível) |
| Quem roda o duelo do ranking | **Servidor** — ranking confiável; simulação de 60 s é barata |
| Conta | **Login social** (Google/GitHub) |
| Guarda da rede | Começa **local** (`localStorage` + JSON), migra pro servidor no F7 |
| Treino | No navegador (F3, já existe) |
| Campanha | **NPCs pré-treinados no repo** (dificuldade calibrada à mão, determinística) |
| Ranking | **Elo único de duelos, permanente, sem reset** |
| Temporada | **Fora do plano** — elo não reseta; sem "temporadas" como conceito |
| Moedas | Coletadas nas partidas + bônus (§5.1.1) → treino, slots extras e cosméticos |
| Oponente | **Desafio direto por link** (sem fila automática) |
| Público | **Fechado: você + amigos** (experimental/pessoal) |
| Celular | **Sim, desde a F5** (toque = pular) |

**Tensões conhecidas (resolvidas pela fase acima):**
1. Login social + duelo no servidor = backend obrigatório → por isso o "começa local"
   (F6) precede a conta (F7); perfil local é sempre possível sem servidor.
2. Elo permanente → "temporada" saiu do plano (nada de reset, nada de evento de elo).
3. Moedas de vitória com duelo no servidor → até o F7 as moedas são locais e não
   valem para ranking; a partir do F7 valem no servidor.

**Riscos novos:** abuso/conta falsa mesmo em grupo fechado (mitigação: duelo roda no
servidor, genoma validado ao importar); LGPD por ter login social (mesmo com poucos
usuários, ter aviso de privacidade na F5).

### 5.1.1 Contas, economia e treino (fechadas em 29/12/2026)

| Área | Decisão |
|---|---|
| Login | **Convidado por padrão** (abre e joga sem conta); login social **Google + GitHub** é opcional e obrigatório só para nuvem/ranking/duelo online |
| Nome | **Nome de exibição** (pode repetir) + **username** único (editável 1 vez por conta) |
| Avatar | Emoji/inicial + cor (sem upload de foto) |
| Dados | F6: `localStorage` (perfil JSON versionado, export/import). F7: servidor é a fonte da verdade; local vira cache |
| Migração local → nuvem | Conta nova importa tudo; conta existente mantém a nuvem e oferece copiar os bots locais para slots vazios (não soma moedas) |
| Slots | **5 inclusos**; extras 6º–15º crescentes 100, 200, …, 1000 (total 5.500) |
| Conta nova | **5 slots + 10 moedas + treino de boas-vindas de até 5 gerações** |
| Importar genoma | **Não** no F6 (slot só recebe bot treinado no navegador; o `?genoma=` de dev/VS continua). No F7 o servidor recalcula a força do genoma |
| Treino | **1 moeda/geração** (população 200), em **bloco adiantado** (50/100/300 gerações, extensível); começa de população nova **ou** de um bot de slot (população inicial = clones do bot com mutação; o jogador escolhe **população, taxa de mutação e sigma**). Salvar o melhor no slot é grátis |
| Cosméticos | Recolor do dino, arte nova e nick acima do dino em cores/fontes diferentes (arte/visual vai pro chat de UI/publicação) |
| Moedas (sem paywall) | Não há compra de moedas com dinheiro: só jogando e por anúncio (não é promessa fechada) |
| Ranking / elo | Pontuação fixa por posição, começa em **100** (regra detalhada abaixo); permanente, sem temporada |
| Desempate por seed | Primeiro a chegar na meta; se ninguém chegar, quem foi mais longe; empate nas 3 = empate |
| Duelos entre o mesmo par | Máximo **3 duelos ranqueados por par por dia** |
| Home | **Página separada** (`index.html` = home; jogo e treino em páginas próprias) — só estrutura aqui; visual no chat de UI |
| Backend (F7) | Roda o **mesmo JS do core** (simulação idêntica → determinismo garantido); Netlify Functions/Node |

**Economia de moedas (F6 em diante):**
- **Solo (com jogador — clássico/chefe):** moedas que restaram no fim do episódio + **5 moedas a cada 10 s vividos**, arredondando para cima (ex.: 12 s → 2 × 5 = 10 moedas; 1 s já dá 5).
- **Corrida (jogador × bot):** moedas que restaram + **bônus por posição** (1º: 10, 2º: 8, 3º: 5).
- **Campanha:** +20 moedas por vitória (herdado do quadro acima).
- Debug e treino não geram moedas.

**Pontuação de ranking (elo):** todo jogador começa com **100**; a mudança é fixa por posição (não depende do elo do adversário):
- **Duelo 1×1** (desafio por link / você × bot): 1º **+30** (20 + 10 de bônus), 2º **−20**.
- **Corrida com 5+ bots:** 1º +30, 2º +28, 3º +25, 4º +20, 5º ou abaixo −20.
- Permanente, sem reset e sem temporada; só duelo/corrida ranqueada mexe na pontuação.

**Modos bot × bot (catálogo; economia própria, a detalhar noutro chat):**
- **Corrida bot × bot:** 10 jogadores escolhem o seu melhor bot para correr.
- **Corrida jogador × próprio bot.**
- **Chefe bot × bot:** com itens para atrapalhar os adversários.

---

## 6. Mecânicas futuras (catálogo)

> Só depois da F2. Cada mecânica é um "capítulo" do projeto.

### Simples (adicionam profundidade sem quebrar o treino)
| Mecânica | O que ensina pra rede |
|---|---|
| Pulo com altura variável | controle contínuo (segurar ≠ tocar) |
| Agachar / deslizar | espaço de ações maior |
| Velocidade crescente | reagir a magnitude, não só distância |
| Obstáculos aéreos + terrestres | combinação de decisões |
| Buracos no chão | timing mais fino |
| Moedas em arco | trade-off risco/recompensa |
| Ciclo dia/noite | generalização a variação visual |

### Complexas (viram um jogo de verdade)
| Mecânica | Nota |
|---|---|
| Plataformas e paredes | precisa de física |
| Projéteis / inimigos que atiram | prever, não só reagir |
| Stamina / energia | gerenciar recurso |
| Power-ups (escudo, ímã, slow-mo) | decisão condicional |
| Chefe perseguindo atrás | pressão contínua |
| Clima / física variável | domain randomization de graça |

### Inovadoras (diferencial de verdade)
1. **IA × IA (gerador adversarial)** — uma rede cria padrões de obstáculo para matar
   a outra. Corrida armamentista. Visualmente impressionante.
2. **"Aprende com você"** — grava suas partidas, faz *behavioral cloning* e gera um
   **fantasma clone seu** para você correr contra. Gancho forte de vídeo.
3. **Diretor adaptativo (RL)** — um agente ajusta a dificuldade em tempo real para te
   manter "no limite" (flow).
4. **Inspetor de cérebro** — UI ao vivo com pesos, ativações e mutações; editar à mão
   e ver o efeito.
5. **Modo escola / currículo** — mini-fases que ensinam uma habilidade por vez, com
   promoção automática.
6. **Human-in-the-loop (DAgger)** — quando a IA vai morrer, você assume; ela aprende
   com sua correção.
7. **Vendado** — agente com 1 sensor (raycast) vs. agente com pixels: mede o valor da visão.
8. **Benchmark de transferência** — treina no fácil, testa no difícil; leaderboard público.
9. **Modelo de ilhas** — populações paralelas com migração de genomas (diversidade).

---

## 7. Métricas (definir antes de treinar)

- **melhor fitness**, **média**, **mediana** e **desvio** por geração
- **gerações até X pontos** (ex.: chegar a 500)
- **taxa de sucesso** em 20 seeds diferentes (generalização, não decoreba)
- **tempo de treino** (steps/s) — para saber se vale otimizar
- **diversidade da população** (variância dos pesos) — evita colapso prematuro

Sem gráfico, você está só torcendo. A F3 não é luxo.

---

## 8. Referências do GitHub (pesquisadas em 10/12/2026)

> ⚠️ **Licenças importam** porque você pretende publicar/vender.
> `MIT` / `BSD` / `Apache-2.0` = pode usar e adaptar (mantendo o aviso de copyright).
> `GPL` / `AGPL` = **não copie código** para um produto fechado; use só como leitura.
> **Sem licença = todos os direitos reservados**: leia, não copie.

### 8.1 O mesmo projeto (Dino + rede neural) — para estudar a abordagem

| Repo | Stack | ⭐ | Licença | Por que olhar |
|---|---|---|---|---|
| [`MaxRohowsky/neat-chrome-dinosaur`](https://github.com/MaxRohowsky/neat-chrome-dinosaur) | Python | 47 | sem licença | NEAT no Dino, o mais próximo do vídeo. **Só leitura** |
| [`santifiorino/dino-reinforcement-learning`](https://github.com/santifiorino/dino-reinforcement-learning) | Processing/Java | 92 | sem licença | RL evolutivo no Dino, bem documentado |
| [`Samuelpedroso-dev/neural-dino`](https://github.com/Samuelpedroso-dev/neural-dino) | HTML/JS | 3 | **MIT** | Neuroevolução no navegador — ótimo esqueleto |
| [`Capevace/chrome-dino-machine-learning`](https://github.com/Capevace/chrome-dino-machine-learning) | JS | 3 | **MIT** | Rede + GA no Dino em JS |
| [`kilian-kier/Dino-Game-AI`](https://github.com/kilian-kier/Dino-Game-AI) | Python/Pygame | 7 | GPL-3.0 | Pygame + NEAT (leitura) |
| [`bkrkhub/DinoAI`](https://github.com/bkrkhub/DinoAI) | Python | 4 | **MIT** | NEAT limpo e pequeno |
| [`feresr/ImDino`](https://github.com/feresr/ImDino) | JS | 16 | sem licença | GA + rede no dino, antigo mas didático |
| [`aayusharora/GeneticAlgorithms`](https://github.com/aayusharora/GeneticAlgorithms) | JS | 60 | sem licença | Dino automático, referência de GA |

### 8.2 Neuroevolução genérica (o padrão-ouro didático)

| Repo | Stack | ⭐ | Licença | Por que olhar |
|---|---|---|---|---|
| [`ssusnic/Machine-Learning-Flappy-Bird`](https://github.com/ssusnic/Machine-Learning-Flappy-Bird) | JS/Canvas | **1836** | **MIT** | **A melhor referência de rede+GA na mão.** Mesma estrutura, outro jogo |
| [`tsreaper/ai-plays-flappybird`](https://github.com/tsreaper/ai-plays-flappybird) | JS | 61 | **MIT** | Rede pequena, GA, código curto |
| [`victorqribeiro/aimAndShoot`](https://github.com/victorqribeiro/aimAndShoot) | JS | 235 | **MIT** | Neuroevolução divertida + visual |
| [`xcontcom/neuroparticles`](https://github.com/xcontcom/neuroparticles) | JS | 114 | **MIT** | Vida artificial com redes — inspiração visual |

### 8.3 Bibliotecas (quando não quiser implementar na mão)

| Lib | Stack | ⭐ | Licença | Uso |
|---|---|---|---|---|
| [`CodeReclaimers/neat-python`](https://github.com/CodeReclaimers/neat-python) | Python | 1587 | **BSD-3** | NEAT padrão da comunidade |
| [`ahmedfgad/GeneticAlgorithmPython`](https://github.com/ahmedfgad/GeneticAlgorithmPython) (PyGAD) | Python | 2235 | **BSD-3** | GA genérico + integração com redes |
| [`ahmedfgad/FlappyBirdPyGAD`](https://github.com/ahmedfgad/FlappyBirdPyGAD) | Python | 19 | — | Exemplo PyGAD em jogo |
| [`techwithtim/NEAT-Flappy-Bird`](https://github.com/techwithtim/NEAT-Flappy-Bird) | Python | 790 | sem licença | Referência de curso (leitura) |

*(Também vale conhecer, fora do GitHub: `stable-baselines3` (MIT), `gymnasium` (MIT),
`PyTorch` (BSD-3), `TensorFlow.js` (Apache-2.0), `Phaser` (MIT), `Kaboom.js` (MIT).)*

### 8.4 Godot (se for pelo Plano B)

| Repo | Godot | ⭐ | Licença | Nota |
|---|---|---|---|---|
| [`SinaMajdieh/godot-neural-network`](https://github.com/SinaMajdieh/godot-neural-network) | **4** (GDScript + compute shaders) | 68 | **MIT** | Framework de NN em GDScript, atualizado em 2025 |
| [`ZeroLikviz/godot_plugin-neural-network`](https://github.com/ZeroLikviz/godot_plugin-neural-network) (NNET) | 4 | 56 | **BSD-2** | Addon simples: criar/treinar/salvar redes |
| [`SetraC4Ci/Godot-Neural-Network-Genetic-Algorithm`](https://github.com/SetraC4Ci/Godot-Neural-Network-Genetic-Algorithm) | — (C#) | 5 | — | NN + GA pronto |
| [`CamGomezDev/SmartTetris`](https://github.com/CamGomezDev/SmartTetris) | 3/4 | 16 | sem licença | GA jogando Tetris |
| [`mohsenph69/Godot-Neural-Networks`](https://github.com/mohsenph69/Godot-Neural-Networks) | **3 (GDNative)** | 82 | MIT | Bom, mas **não roda em Godot 4** |

### 8.5 Dino em Godot (só o jogo, sem IA)

| Repo | Nota |
|---|---|
| [`renevalenz/dino`](https://github.com/renevalenz/dino) | Clone em Godot 4.7 |
| [`Palguna1121/dino-run-godot4`](https://github.com/Palguna1121/dino-run-godot4) | Clone pixel art Godot 4 |
| [`krishyaa-dev-coder/Dino-Run-3D`](https://github.com/krishyaa-dev-coder/Dino-Run-3D) | Runner 3D (MIT) — inspiração pra 2.0 |

**Como usar essas referências sem virar copiar-colar:** leia 2–3 (priorize as MIT),
entenda *a estrutura* (sensores → forward → fitness → seleção), e escreva a sua.
O valor do projeto está em você possuir o modelo.

---

## 9. Vibe coding — regras para não se perder

1. **Uma fase por vez.** Nunca peça "faz o jogo e a IA" na mesma tarefa.
2. **Spec antes do código.** Este doc é a fonte da verdade; atualize-o quando mudar de ideia.
3. **Determinismo é lei.** Teste: mesma seed + mesmo genoma = mesmo fitness.
4. **Sem render no treino.** Se o treino ficou lento, provavelmente está desenhando.
5. **Peça testes** para duas coisas só: física (pulo/colisão) e forward pass da rede.
6. **Sempre veja os números.** Se o fitness sobe mas o dino faz coisa estranha, o
   fitness está errado (reward hacking).
7. **Commit a cada fase.** Salve `melhor.json` no Git — é o seu "troféu".
8. **AGENTS.md** no repo com as regras acima, para o agente não reinventar.

---

## 10. Monetização futura (notas, não é agora)

- **Hospedagem estática** (GitHub Pages / Cloudflare Pages / Vercel) — grátis e
  aguenta anúncios. Build Godot web é bem mais pesado; mais um motivo para HTML+JS.
- **AdSense** exige: política de privacidade, aviso de cookies (LGPD), conteúdo
  original e site "com valor" — um jogo de IA evolutiva ajuda nisso.
- **Peso importa**: cada MB a mais derruba receita no mobile. Canvas puro ganha.
- **Alternativas**: vender o código como template/curso, ou versão premium (pixels,
  leaderboard, mecânicas 2.0). Definir depois da F5.

---

## 11. Riscos / armadilhas

| Risco | Mitigação |
|---|---|
| Fitness "hackeável" (dino pula sem sair do lugar) | exigir avanço no eixo X para pontuar |
| Comparar genomas em cenários diferentes | seed fixa por geração + validação multi-seed |
| Treino lento por render | headless; render só a cada N ticks |
| Colapso genético (população idêntica) | mutação mínima + diversidade no gráfico |
| Overfitting ao cenário | testar em 20 seeds aleatórias |
| Trocar de plataforma no meio | a spec (§4.2) e o `genoma.json` são portáveis |
| Escopo inflando (mecânicas antes da IA) | F0–F4 primeiro; mecânicas só na F8 |

---

## 12. Decisões ainda abertas

- [ ] **Plano A (Web/JS)** confirmado, ou prefere **Plano B (Godot)**?
      *(a F0 foi feita em Web/JS — trocar agora custa só portar a spec §4.2)*
- [x] Pulo binário ou variável na v1? → implementado **binário**;
      `JOGO.puloVariavel = true` liga o pulo variável (uma linha).
- [x] Agachar na v1? → a **ação existe** (saída 2), mas sem pássaros ainda ela é inútil;
      pássaros entram na F8.
- [x] Treinar no navegador ou headless? → **os dois**: `node src/treinar.js` treina,
      o navegador (F3) só assiste. O mesmo código roda nos dois lugares.
- [ ] Nome do projeto.

---

## 13. Estado atual do repositório

```
index.html                     página inicial (F6d): hero, cards de modos, como funciona, perfil, ranking placeholder
jogar.html                     casca do jogo: solo (F1) + corrida você × bot + chefe + treino via ?aba=treino
treino.html                    redirect para jogar.html?aba=treino (links antigos)
package.json                   node --test / node src/treinar.js / python servir.py
AGENTS.md                      regras para humanos e agentes
PLANOS.md                      este documento
README.md                      como rodar + explicação didática + GIF
docs/ESPECIFICACAO-AMBIENTE.md o contrato do ambiente
docs/dino-vs.gif               GIF da corrida você × bot (F4)
src/config.js                  todos os números mágicos
src/core/sorteio.js            RNG determinístico (mulberry32)
src/core/rede.js               forward pass + argmax
src/core/genoma.js             criar/clonar/cruzar/mutar/JSON
src/core/perfil.js             perfil local F6a: carteira, slots de bot, recompensas
src/core/mundo.js              física, obstáculos, sensores, fitness
src/core/avaliar.js            simular(genoma, seed) / rodarEpisodio(decidir, seed)
src/core/treino.js             motor compartilhado do treino (CLI + navegador)
src/core/genetica.js           população, torneio, próxima geração
src/core/baseline.js           jogador roteirizado (prova que o jogo é ganhável)
src/treinar.js                 CLI de treino
src/jogo.js                    jogo humano + modo VS (F1/F4)
src/render.js                  renderer (mundo e treino)
src/painel.js                  gráfico + inspetor de cérebro (F3)
src/treino-ui.js               orquestração da visualização (F3)
src/main.js                    entrada da casca do jogo em jogar.html (?vs, ?seed, ?genoma, ?aba=treino, ?chefe)
src/home.js                    página inicial (F6d): carteira/nome/slots/export-import do perfil
debug.html + src/main-debug.js tela de depuração (sem link no menu)
servir.py / jogar.bat          servidor local sem cache / atalho de duplo clique
tools/publicar.py              monta dist/ por allowlist (F5)
CONVERSAS.md                   resumo das sessões antigas (editar ao trocar de máquina)
testes/                        97 testes (determinismo, física, rede, genética, itens, genoma, perfil F6a)
genomas/melhor.json            campeão clássico retreinado em 19/12/2026 (ger.286, pop.300, seed 1;
                               validação 2854,54 nas seeds 1001–5001; em 20 seeds novas: média 3115,5,
                               9 mortes — parede sem moedas ainda derruba). O anterior (14/12) foi
                               arquivado em arquivo-dino-ia/genomas-antigos/historicos-2026-12-19/
genomas/legend-of-speed.json   Legend of Speed (bot padrão do VS) — revalidado em 19/12/2026:
                               5/5 seeds na meta da corrida, média 110515 (a meta do arquivo,
                               fitness 112553/validação 153, é histórica e incoerente)
genomas/legend-of-distance.json Legend of Distance (clássico) retreinado em 19/12/2026 (ger.176,
                               pop.300, seed 7; validação própria 2477,28; nas seeds 1001–5001: 2086,9)
dist/                          pasta de publicação gerada (não versionada; tools/publicar.py)
```

**Próximo passo:** validação visual do dono (F6a + home nova: joga → treina →
salva slot → corre contra o bot; confere a home e os cards). Depois **F6b**
(lojinha: slots extras 6–15 + cosméticos) e **F6c** (campanha + duelo local) —
a F6d foi antecipada por decisão do dono em 29/12/2026. Em paralelo, no chat
de UI/publicação: publicar a F5 provisoriamente no **Netlify** (a `dist/` já
sai pronta por `tools/publicar.py`, agora com a home; falta a conta do dono,
a URL pública e a OG image final) e o refinamento visual da home.

---

*Atualizada em 29/12/2026: host provisório da F5 (Netlify) e decisões do
multijogador fechadas (§5.1.1, F6a–d / F7a–c).*

*Última atualização: 19/12/2026 — rodada de otimização (core sem alocações
por tick, render 1× no solo, genomas blindados, limpeza) e F5 com pasta de
publicação gerada; campeões clássicos retreinados no ambiente atual.
Resumo em `HANDOFF.md` (última seção).* 
*Anterior: 11/12/2026 — F4 fechada (exceto validação visual do dono); planejamento do multijogador (§5.1) e roadmap reordenado F5–F10.*

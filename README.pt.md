# Dino IA

**Português (BR)** · [English](README.md)

O Dino do Chrome jogado por uma **rede neural que aprende sozinha**, sem regra escrita
à mão — o mesmo projeto do vídeo *"Inteligência Artificial DESTRUINDO no Dino Chrome
2.0"* (Universo Programado), refeito do zero para estudar neuroevolução.

![Você contra o bot](docs/dino-vs.gif)

*Acima: **você contra o campeão** (dino dourado). Mesmo cenário, dois mundos, um
vencedor — o bot é a rede treinada em `genomas/legend-of-speed.json`.*

- Rede: `6 sensores → 8 neurônios → 3 ações` (**83 parâmetros**)
- Entrada: sensores (distância, tamanho, altura, velocidade, tipo, no ar) — **não pixels**
- Treino: 100% no seu computador, headless, determinístico
- Sem dependências: JS puro (Node para treinar, navegador para jogar/assistir)

## Como funciona (a ideia em 6 passos)

1. **Simulação** — `src/core/mundo.js` roda o jogo em ticks fixos de 1/60 s, sem
   desenhar nada. Mesma seed + mesma rede = mesmo resultado (**determinismo é lei**).
2. **Sensores** — `lerSensores()` transforma o estado do mundo em 6 números em
   `[0,1]`: distância até o próximo obstáculo, largura, altura, velocidade, tipo
   (cacto/pássaro) e se o dino está no ar.
3. **Rede neural** — `src/core/rede.js` faz o forward pass (`6 → 8 → 3`, ativação
   `tanh`) e devolve 3 valores; o maior vira a ação: `nada`, `pular` ou `agachar`.
4. **Fitness** — quando o dino morre, a pontuação mede o desempenho:
   `distância + 10 × obstáculos ultrapassados + 0.01 × tempo vivo`.
5. **Algoritmo genético** — `src/core/genetica.js` pega os melhores (elitismo 5%),
   cruza por torneio e muta 10% dos pesos → próxima geração. Repete.
6. **Campeão** — o melhor genoma (por validação em seeds separadas) é salvo em
   `genomas/melhor.json` pelo treino clássico. Quem joga contra você no modo VS
   é o campeão da corrida, `genomas/legend-of-speed.json`.

> **Por que sensores e não pixels?** Rede minúscula (83 pesos) → treina em segundos,
> roda em qualquer coisa, e o projeto inteiro cabe no cérebro de quem lê o código.

## Começar

Requer Node 20+ (para treinar/testar) e Python (para servir as páginas).

```bash
node --test                 # 69 testes: determinismo, física, rede, genética, itens, genoma
node src/treinar.js         # treina e salva o campeão em genomas/melhor.json
node src/treinar.js --geracoes=50 --populacao=300 --seed=7
python servir.py            # servidor local em http://localhost:8000
```

Exemplo de saída do treino:

```
Dino IA — treino headless
  rede: 6 -> 8 -> 3  (83 parâmetros)
  população: 200  |  gerações: 200  |  seed: 1
  baseline roteirizado: 4219 pontos, 66 obstáculos

geracao   1 | melhor     128.0 | media      86.3 | mediana      85.0 | obst   1 | 0.01s
geracao  30 | melhor     441.1 | media      99.7 | mediana      88.0 | obst   7 | 0.01s
geracao  40 | melhor    4889.6 | media     173.5 | mediana      85.0 | obst  67 | 0.02s
geracao 200 | melhor    4879.6 | media     414.3 | mediana      87.0 | obst  66 | 0.06s
```

Repare no **salto entre a geração 30 e a 40**: é a "descoberta" de como pular. Antes
disso a rede só empurra cactos; depois, praticamente resolve o jogo.

> **Teto de pontuação:** `JOGO.maxTicks = 3600` (60 s). Por isso o melhor estabiliza
> perto de **4900 pontos** (sem contar o bônus de moedas) — não é a rede
> estagnando, é o episódio acabando.

## Ver no navegador

Módulos ES não abrem por `file://`, então use o servidor local:

```bash
python servir.py       # ou: npm run servir
```

Depois abra <http://localhost:8000>. Três páginas:

| Página | O que é |
|---|---|
| [**Você vs o bot**](http://localhost:8000/index.html?vs) | Corrida contra a rede treinada. Espaço pula; no ar, um novo toque = pulo duplo (5 moedas); ↓↓↓ com 15 moedas = boost. **Espaço** de novo = revanche |
| [**Jogar sozinho**](http://localhost:8000/index.html) | O Dino clássico, sem IA (F1) |
| [**Treino ao vivo**](http://localhost:8000/index.html?aba=treino) | A população inteira evoluindo, com gráfico e inspetor de cérebro (F3) |

Parâmetros por URL:

```text
index.html?vs                 # corrida você × bot (cenário novo a cada corrida)
index.html?vs&seed=7          # curso fixo — mesmos obstáculos sempre
index.html?vs&genoma=x.json   # bot de outro genoma (senão: genomas/legend-of-speed.json)
index.html?aba=treino      # treino visual; botões 1×…100× e Turbo
```

No modo VS os dois correm **até 100.000 px** no mesmo curso: moedas e cavernas aceleram, bater num obstáculo só desacelera (nada de morte). O escudo azul absorve uma batida; o ímã vermelho atrai moedas por 8 s e, se você bater com ele, perde o ímã e metade das moedas. Quem cruzar primeiro vence. O dino dourado é a rede; o cinza é você.

## Estrutura do código

| Arquivo | Papel |
|---|---|
| `src/config.js` | Todos os números mágicos (mundo, física, sensores, rede, GA) |
| `src/core/sorteio.js` | RNG determinístico (mulberry32) |
| `src/core/mundo.js` | O ambiente: física, obstáculos, sensores, fitness |
| `src/core/rede.js` | Forward pass + argmax |
| `src/core/genoma.js` | Criar/clonar/cruzar/mutar/serializar genoma |
| `src/core/genetica.js` | População, torneio, próxima geração |
| `src/core/avaliar.js` | `simular(genoma, seed)` — headless, é o que o GA chama |
| `src/core/treino.js` | Motor compartilhado do treino (CLI e navegador usam o mesmo) |
| `src/core/baseline.js` | Jogador roteirizado (prova que o jogo é ganhável) |
| `src/treinar.js` | CLI de treino |
| `src/main.js` | Entrada do navegador (casca única: solo / VS / treino por URL) |
| `src/jogo.js` | Jogo humano + modo VS (F1/F4) |
| `src/render.js` | Desenha o mundo (nunca reimplementa física) |
| `src/painel.js` | Gráfico de evolução + inspetor de cérebro (F3) |
| `src/treino-ui.js` | Orquestra a visualização do treino (F3) |
| `testes/` | `node --test` — 69 testes |
| `debug.html` + `src/main-debug.js` | Tela de depuração (jogo/treino ao vivo, inspetor) |
| `tools/publicar.py` | Monta a pasta de publicação por allowlist em `dist/` (F5) |
| `CONVERSAS.md` | Resumo das sessões antigas — é para editar ao trocar de máquina |

## Documentos

| Arquivo | O que tem |
|---|---|
| `PLANOS.md` | Plano geral: plataforma, modelo, mecânicas, roadmap, referências |
| `docs/ESPECIFICACAO-AMBIENTE.md` | O contrato: física, sensores, ações, fitness, genoma |
| `AGENTS.md` | Regras para quem for mexer no código (inclusive IA) |
| `HANDOFF.md` | Estado da sessão para retomar o trabalho |

## Estado

- [x] **F0** — esqueleto, contratos, testes, treino headless funcionando
- [x] **F1** — jogo jogável por humano (espaço/↑ pula, ↓ agacha)
- [x] **F2** — rede + GA + treino headless (campeão clássico retreinado em 19/12/2026 no ambiente atual: validação 2854,5; a parede alta sem moedas ainda derruba parte das seeds)
- [x] **F3** — visualização (população tingida, gráfico, inspetor de cérebro, 1×–100×)
- [x] **F4** — modo você × bot, genoma por URL, README com GIF
- [ ] F5 — publicação (site estático, metatags, mobile)
- [ ] F6 — "seu dino tem dono": perfil local, campanha com NPCs, moedas/cosméticos
- [ ] F7 — conta e ranking: login social, desafio por link, elo permanente (servidor)
- [x] F8 — mecânicas 2.0 (pássaros, velocidade crescente, buracos/caverna/armadilha, moedas, parede alta, ciclo dia/noite, escudo, ímã, mergulho)
- [ ] F9 — comparar algoritmos (NEAT, DQN/PPO)
- [ ] F10 — opcional: pixels (CNN)

> Decisões de multijogador fechadas: `PLANOS.md` §5.1.

## Créditos

- Pedra da parede alta (`assets/sprites 1_0/Rocks moded.png`): **SirCatIsCat**.
- Escudos: packs `fusion_shields_v1` e `magic-shield-pixel-fx-v1` (veja o
  `LICENSE.txt` de cada pasta de assets).

# AGENTS.md

Instruções para qualquer agente (humano ou IA) que for mexer neste repositório.

## Estilo de resposta (ordem do dono)

Vai direto na resposta e só depois explica. Sem elogio, sem rodeio e sem ficar
em cima do muro. Se eu estiver errado, me fale. Não deixe perguntas em aberto,
fale para que eu decida.

## Leia antes de codar

1. `PLANOS.md` — o plano geral e as decisões do dono do projeto.
2. `docs/ESPECIFICACAO-AMBIENTE.md` — o contrato do ambiente (sensores, ações, fitness, determinismo).
3. `src/config.js` — todos os números mágicos. **Se for ajustar valor, é aqui.**

## Regras que não se quebram

1. **Determinismo é lei.** Mesma seed + mesmo genoma = mesmo resultado. Se um teste de
   determinismo falhar, pare tudo e conserte.
2. **Treino é headless.** Nada de desenhar no meio do loop de treino. Render é módulo separado.
3. **Step lógico fixo em 60 Hz.** Não introduza `delta` variável na simulação.
4. **Não mude a ordem dos sensores** sem também mudar a arquitetura e retreinar tudo.
   A rede aprende posições, não nomes.
5. **Formato do genoma é congelado** (`versao: 2`, rede `7→8→3` desde o modo
   chefe; a v1 `[6,8,3]` é migrada no `deJson` com padding de zeros). Mudou o
   formato? Suba a versão e escreva a migração.
6. **Sem dependências novas** sem perguntar ao dono. O projeto é JS puro de propósito.
7. **Uma fase do PLANOS.md por vez.** F0 → F1 → F2… Não misture "mecânica nova" com "modelo novo".
8. **Sempre olhe os números e o comportamento.** Fitness subindo com dino fazendo coisa
   estranha = fitness errado (reward hacking).

## Convenções de código

- Idioma dos identificadores: **português** (`simular`, `genoma`, `populacao`).
- Módulos ES (`import`/`export`), sem bundler, sem TypeScript.
- `Float64Array` para pesos e sensores (velocidade e menos lixo no GC).
- Comentários em português explicando o *porquê*, não o *o quê*.
- Funções puras quando possível; estado explícito em objetos (`mundo`).

## Comandos

```bash
node --test                # testes (npm pode estar bloqueado por política de execução)
node src/treinar.js        # treino headless
node src/treinar.js --geracoes=50 --populacao=300 --seed=7
python servir.py           # servidor sem cache → http://localhost:8000
```

## Mapa do código

| Arquivo | Papel |
|---|---|
| `src/config.js` | Constantes (mundo, física, sensores, rede, GA, pontuação, VS) |
| `src/core/sorteio.js` | RNG determinístico (mulberry32, normal) |
| `src/core/rede.js` | Forward pass + argmax |
| `src/core/genoma.js` | Criar/clonar/cruzar/mutar/serializar genoma |
| `src/core/mundo.js` | **O ambiente**: física, obstáculos, sensores, fitness, `ACAO`, `passo` |
| `src/core/avaliar.js` | `simular(genoma, seed)` e `rodarEpisodio(decidir, seed)` |
| `src/core/perfil.js` | Perfil local versionado (moedas, slots, loja, campanha) + migrações |
| `src/core/nuvem.js` | Cliente F7a da nuvem (Supabase REST/auth via fetch puro), sessão convidado, sync/merge |
| `src/core/duelo.js` | F7b cliente: URL da Edge Function, chamada do duelo, resumo do confronto |
| `docs/supabase/schema.sql` | Schema F7a (tabelas, RLS, view `ranking_publico`) — rodar no SQL Editor |
| `src/core/treino.js` | Motor compartilhado do treino (CLI + navegador usam o mesmo) |
| `src/core/genetica.js` | População, torneio, próxima geração |
| `src/core/baseline.js` | Jogador roteirizado (prova que o jogo é ganhável) |
| `src/core/clonagem.js` | Teacher Mode: treino supervisionado (backprop/Adam) de sensores→ação |
| `src/treinar.js` | CLI de treino + salva `genomas/melhor.json` |
| `src/render.js` | Desenha o mundo/treino no canvas. Não reimplementa física. |
| `src/jogo.js`   | Loop, input humano, estados F1 e modo VS (F4); `window.__jogo()` |
| `src/main.js`   | Entrada do navegador: casca única com abas (`?vs`, `?seed=`, `?genoma=`, `?aba=treino`) |
| `src/painel.js` | Gráfico de aptidão + inspetor de cérebro (F3) |
| `src/audio.js` | SFX via WebAudio (WAVs sintetizados em `assets/sfx/`); botão 🔊 |
| `src/professor.js` | Teacher Mode: 5 partidas humanas, overlay de sensores, treino e save |
| `src/treino-ui.js` | Orquestra a visualização do treino (F3, inclui 10×/100×/turbo) |
| `treino.html`   | Redireciona para a aba de treino (`index.html?aba=treino`) |
| `jogar.bat`     | Liga o servidor + abre o jogo (duplo clique; aceita `vs`/`treino`) |
| `debug.html`    | Tela de depuração (jogo + treino ao vivo, com controle de tudo) |
| `src/main-debug.js` | Entrada da tela de debug (liga os controles aos handles) |
| `tools/publicar.py` | Monta `dist/` por allowlist para publicar (F5; `dist/` é gerada, não versionada) |
| `tools/gerar_gif_vs.py` | Remonta o GIF da corrida do README (script extraído das sessões antigas) |
| `tools/gerar_npc_campanha.mjs` | Gera/calibra os 8 NPCs da Campanha (F6c) por fitness medido |
| `genomas/campanha/nivel-N.json` | NPCs da escada da Campanha (F6c), dificuldade crescente |
| `CONVERSAS.md` | Resumo das conversas/sessões antigas — **editar ao trocar de máquina** com este projeto |
| `testes/` | `node --test` — determinismo, física, rede, genética, motor |

## Definition of done por fase

- A fase só termina quando: `npm test` passa **e** existe algo mostrável.
- Atualize os checkboxes do `PLANOS.md` quando fechar uma fase.

## Equipe, subagentes e skills (organização beta)

> Origem: `ORG DO PROJETO BETA.txt`. A ideia era uma equipe grande e fixa de
> subagentes (10 programadores, 10 designers, revisores…). **Neste harness isso não
> existe**: o tool `subagent` só tem `explore` (leitura) e `general` (tarefa); cada
> chamada é uma sessão-filha efêmera, com contexto novo, sem "nível de esforço" nem
> membro permanente. O que vale aqui é a **política de delegação** abaixo — não
> contagem de gente. A meta é um chat só orquestrando tudo.

### Papéis (framing da tarefa, não pessoas)

| Papel | Escopo | Skills |
|---|---|---|
| **Programadores** | Core/back-end: `src/core/*`, `src/treinar.js`, `tools/*.py`, testes. Donos do JS puro do projeto (leem o canvas, mas não o desenham) | `ponytail`, `systematic-debugging` |
| **Designers** | Visual/front-end: HTML/CSS/JS de `index.html`, `jogar.html`, `loja.html`, `src/render.js`, assets e áudio | `frontend-design`, `ponytail`, `retro`, `ui-ux-pro-max`, `unslop`, `accessibility`, `systematic-debugging` |
| **Revisores** | Topo da hierarquia: revisam o que os outros dois entregam **antes** de fechar a fase (`code-review`: padrões do repo × spec pedida) | `code-review`, `accessibility`, `grilling`, `grill-me`, `handoff`, `prompt-audit`, `prompt-gap-finder`, `prompt-pre-mortem`, `prompt-thoughtful-challenger`, `systematic-debugging` |

### Como delegar

1. Core/lógica → framing **programador** + skills dele.
2. Tela/arte/áudio → framing **designer** + skills dele.
3. Toda feature pronta passa por **revisor** antes do "Definition of done".
4. Tarefas paralelas e independentes podem virar vários `subagent` `general` ao mesmo
   tempo; o que depende de contexto acumulado fica na sessão principal.
5. Qualquer papel pode usar `browser`, `report` e os leitores de arquivo
   (`docx`, `pdf`, `pptx`, `xlsx`) — são globais (fora do repo).

### A organização beta NÃO quebra as regras acima

- **Não existe "outra linguagem back-end".** Regra 6: JS puro, sem dependência nova
  sem perguntar. Python só em `tools/` e `servir.py`.
- **Supabase/banco só entra quando a F7 for confirmada pelo dono** (hoje não está).
- **Sem portão de perguntas.** Ambiguidade se resolve afirmando a decisão (ou `question`
  tool só em bloqueio real) — nunca um "leitor de prompt" que trava tudo entrevistando.

## Armadilhas conhecidas

- **Fitness capado**: `JOGO.maxTicks = 3600` (60 s) limita a pontuação. Se o melhor
  parar de subir sempre no mesmo valor, provavelmente bateu no teto de tempo, não
  no limite da rede.
- **Mediana travada**: se a mediana fica igual por muitas gerações, a população
  colapsou (ou o fitness tem um "degrau"). Olhe a diversidade.
- **Média baixa com melhor alto**: normal no começo. O elitismo segura o campeão.
- **Editar `genomas/melhor.json` à mão**: pode, mas o formato tem que validar em `deJson`.
- **`browser.press` falha nas páginas do projeto** ("Input target changed"): dispatch
  de `KeyboardEvent` via `evaluate`, mandando **keydown E keyup** (só keydown deixa
  `input.pular` preso e o dino pula para sempre).

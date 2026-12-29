# Dino IA

**English** · [Português (BR)](README.pt.md)

The Chrome Dino played by a **neural network that teaches itself to play**, with
no hand-written rules — the same project as the video *"AI DESTROYING the Chrome
Dino 2.0"* (Universo Programado), rebuilt from scratch to study neuroevolution.

![You vs the bot](docs/dino-vs.gif)

*Above: **you vs the champion** (golden dino). Same course, two worlds, one
winner — the bot is the network trained into `genomas/legend-of-speed.json`.*

- Network: `6 sensors → 8 neurons → 3 actions` (**83 parameters**)
- Input: sensors (distance, width, height, speed, type, airborne) — **not pixels**
- Training: 100% on your computer, headless, deterministic
- No dependencies: pure JS (Node for training, browser for playing/watching)

## How it works (the idea in 6 steps)

1. **Simulation** — `src/core/mundo.js` runs the game in fixed 1/60 s ticks,
   drawing nothing. Same seed + same network = same result (**determinism is law**).
2. **Sensors** — `lerSensores()` turns the world state into 6 numbers in
   `[0,1]`: distance to the next obstacle, width, height, speed, type
   (cactus/bird) and whether the dino is airborne.
3. **Neural network** — `src/core/rede.js` runs the forward pass (`6 → 8 → 3`,
   `tanh` activation) and returns 3 values; the largest becomes the action:
   `do nothing`, `jump` or `duck`.
4. **Fitness** — when the dino dies, the score measures performance:
   `distance + 10 × obstacles passed + 0.01 × time alive`.
5. **Genetic algorithm** — `src/core/genetica.js` takes the best (5% elitism),
   crosses them by tournament and mutates 10% of the weights → next generation.
   Repeat.
6. **Champion** — the best genome (by validation on separate seeds) is saved to
   `genomas/melhor.json` by the classic training. Your opponent in VS mode is
   the race champion, `genomas/legend-of-speed.json`.

> **Why sensors instead of pixels?** Tiny network (83 weights) → trains in
> seconds, runs on anything, and the whole project fits in the head of whoever
> reads the code.

## Getting started

Requires Node 20+ (for training/testing) and Python (for serving the pages).

```bash
node --test                 # 69 tests: determinism, physics, network, genetics, items, genome
node src/treinar.js         # trains and saves the champion to genomas/melhor.json
node src/treinar.js --geracoes=50 --populacao=300 --seed=7
python servir.py            # local server at http://localhost:8000
```

Example training output (the program prints in Portuguese):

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

Notice the **jump between generation 30 and 40**: that is the "discovery" of
how to jump. Before that the network just runs into cacti; afterwards, it
practically solves the game.

> **Score ceiling:** `JOGO.maxTicks = 3600` (60 s). That is why the best
> settles near **4900 points** (not counting the coin bonus) — the network is
> not stagnating, the episode is ending.

## Viewing in the browser

ES modules do not open via `file://`, so use the local server:

```bash
python servir.py       # or: npm run servir
```

Then open <http://localhost:8000>. Three pages:

| Page | What it is |
|---|---|
| [**You vs the bot**](http://localhost:8000/index.html?vs) | Race against the trained network. Space jumps; mid-air, a fresh press = double jump (5 coins); ↓↓↓ with 15 coins = boost. **Space** again = rematch |
| [**Play solo**](http://localhost:8000/index.html) | The classic Dino, no AI (F1) |
| [**Live training**](http://localhost:8000/index.html?aba=treino) | The whole population evolving, with chart and brain inspector (F3) |

URL parameters:

```text
index.html?vs                 # you × bot race (new course every race)
index.html?vs&seed=7          # fixed course — same obstacles every time
index.html?vs&genoma=x.json   # bot from another genome file (default: genomas/legend-of-speed.json)
index.html?aba=treino      # visual training; 1×…100× and Turbo buttons
```

In VS mode both racers run **up to 100,000 px** on the same course: coins and
caves accelerate you, hitting an obstacle only slows you down (nobody dies).
The blue shield absorbs one hit; the red magnet attracts coins for 8 s and,
if you hit something while holding it, you lose the magnet and half your
coins. First to cross the finish wins. The golden dino is the network; the
gray one is you.

## Code structure

| File | Role |
|---|---|
| `src/config.js` | Every magic number (world, physics, sensors, network, GA) |
| `src/core/sorteio.js` | Deterministic RNG (mulberry32) |
| `src/core/mundo.js` | The environment: physics, obstacles, sensors, fitness |
| `src/core/rede.js` | Forward pass + argmax |
| `src/core/genoma.js` | Create/clone/crossover/mutate/serialize genome |
| `src/core/genetica.js` | Population, tournament, next generation |
| `src/core/avaliar.js` | `simular(genoma, seed)` — headless, what the GA calls |
| `src/core/treino.js` | Shared training engine (CLI and browser use the same one) |
| `src/core/baseline.js` | Scripted player (proves the game is winnable) |
| `src/treinar.js` | Training CLI |
| `src/main.js` | Browser entry point (single shell: solo / VS / training by URL) |
| `src/jogo.js` | Human game + VS mode (F1/F4) |
| `src/render.js` | Draws the world (never reimplements physics) |
| `src/painel.js` | Evolution chart + brain inspector (F3) |
| `src/treino-ui.js` | Orchestrates the training visualization (F3) |
| `testes/` | `node --test` — 69 tests |
| `debug.html` + `src/main-debug.js` | Debug screen (live game/training, inspector) |
| `tools/publicar.py` | Builds the publish folder by allowlist into `dist/` (F5) |
| `CONVERSAS.md` | Summary of the old sessions — meant to be edited when switching machines |

## Documents (in Portuguese)

| File | What it holds |
|---|---|
| `PLANOS.md` | The overall plan: platform, model, mechanics, roadmap, references |
| `docs/ESPECIFICACAO-AMBIENTE.md` | The contract: physics, sensors, actions, fitness, genome |
| `AGENTS.md` | Rules for anyone changing the code (humans and AI alike) |
| `HANDOFF.md` | Session state for resuming the work |

## Status

- [x] **F0** — skeleton, contracts, tests, headless training working
- [x] **F1** — human-playable game (space/↑ jumps, ↓ ducks)
- [x] **F2** — network + GA + headless training (classic champion retrained on 19/12/2026 in the current environment: validation 2,854.5; the high wall without coins still downs some seeds)
- [x] **F3** — visualization (tinted population, chart, brain inspector, 1×–100×)
- [x] **F4** — you × bot mode, genome by URL, README with GIF
- [ ] F5 — publication (static site, metatags, mobile; local `dist/` build ready, hosting pending)
- [ ] F6 — "your dino has an owner": local profile, NPC campaign, coins/cosmetics
- [ ] F7 — accounts and ranking: social login, challenge by link, permanent elo (server)
- [x] F8 — 2.0 mechanics (birds, rising speed, holes/cave/trap, coins, high wall, day/night cycle, shield, magnet, dive)
- [ ] F9 — comparing algorithms (NEAT, DQN/PPO)
- [ ] F10 — optional: pixels (CNN)

> Multiplayer decisions are settled: `PLANOS.md` §5.1 (in Portuguese).

## Credits

- High-wall stone (`assets/sprites 1_0/Rocks moded.png`): **SirCatIsCat**.
- Shields: packs `fusion_shields_v1` and `magic-shield-pixel-fx-v1` (see the
  `LICENSE.txt` in each assets folder).

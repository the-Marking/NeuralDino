# Especificação do ambiente (contrato)

> Este é o documento que **não pode mentir**. Se o código divergir daqui, o código está errado.
> Vale para JS, Python ou Godot — o ambiente é o mesmo em qualquer plataforma.

## 1. Unidades e sistema de coordenadas

- Unidades: **pixels** e **segundos**. Origem no canto superior esquerdo.
- Mundo lógico: **660 × 320** (`MUNDO.largura` × `MUNDO.altura`), escalado para o canvas.
- `y` cresce para **baixo** (como no canvas). O chão fica em `y = 170`.
- O dino é ancorado pelos **pés** (`dino.y` = base da hitbox).
- Velocidade negativa em `y` = subindo.

## 2. Passo lógico

- `dt = 1 / 60 s`, **fixo**. O mundo avança em *ticks*, não em tempo real.
- Renderização é independente: pode desenhar a 30, 60 ou 144 fps sem afetar o jogo.
- Um episódio termina quando o dino colide **ou** `tick >= 3600` (60 s).

## 3. Física

| Grandeza | Valor | Nota |
|---|---|---|
| Gravidade | `2600 px/s²` | para baixo |
| Impulso do pulo | `720 px/s` | altura ≈ `v²/2g` = 100 px |
| Integração | exata p/ aceleração constante | `y -= (vy - g·dt/2)·dt`; `vy -= g·dt` |
| Pulo variável | desligado (`JOGO.puloVariavel = false`) | se ligado, soltar subindo aplica `2g` |

- Só é possível pular com `noChao = true`.
- **Pulo duplo** (ligado em **todos os modos**: humano, bot da corrida e IA do
  treino): um **toque novo** em `PULAR` no ar, quando `pulos = 1` e há pelo
  menos `MUNDO.custoPuloDuplo = 5` moedas, reinicia `vy` e consome 5 moedas.
  Segurar o botão não gasta. Máximo de 2 pulos por salto; pousar zera. As
  **paredes altas** (§5) exigem o 2º pulo.
- `AGACHAR` vale no chão e no ar: reduz a hitbox de 47 para 26 px de altura e,
  no ar, multiplica a gravidade por `MUNDO.gravidadeAgachadoAr = 2.5`
  (mergulho: desce mais rápido e facilita a manobra).

## 4. Dino

```
x = 30 (fixo fora da caverna; na caverna o dino corre até a rampa), largura = 44
altura em pé = 47   |   agachado = 26
margem de colisão = 2 px (em todos os lados)
```

## 5. Mundo e obstáculos

- Largura visível: `660 px`. O mundo "rola": os obstáculos andam para a esquerda.
- Velocidade: começa em `340 px/s`, acelera `21 px/s²` até `780 px/s` (~21 s).
- Obstáculo nasce em `x = 680` (`largura 660 + margem de spawn 20`), fora da tela.
- Espaçamento entre spawns: `U(0.55, 1.25) s × velocidade`, mínimo `150 px`.
- Cactos (chão): `{17×35}`, `{25×50}`, `{56×65}`, apoiados no chão.
- Pássaros (aéreos): 25% dos spawns (`JOGO.passaroChance = 0.25`), caixa `44×22`
  com topo em `y = 120` (`JOGO.passaroY`). Nessa altura o pássaro atinge o dino
  em pé (hitbox `y = 125..168`) e passa quando ele agacha (`y = 146..168`).
- **Paredes altas**: `PAREDE.chance = 0.05` dos spawns, caixa `56×120`, apoiadas
  no chão. O topo (120 px) fica acima do apogeu do pulo simples (~100 px) e
  abaixo do pulo duplo (~200 px): **só passa quem usa o 2º pulo**. Respeitam um
  intervalo mínimo de `PAREDE.intervaloMinimoSegundos = 2.5 s` entre paredes
  (duas seguidas seriam injustas); quando ainda não passou, o spawn vira cacto.
  O sensor de altura satura em `SENSORES.maxAltura = 150` (a parede aparece como
  ~0,8; o cacto grande como ~0,43). No jogo (humano/VS) a parede **só nasce se o
  dino tiver `MUNDO.custoPuloDuplo` moedas** no momento do spawn
  (`paredeExigeMoedas`); no treino a regra fica desligada para todos os genomas
  enfrentarem o mesmo cenário.
- Buracos no chão: vão de `66 px` (= 1.5 × largura do dino, `JOGO.buracoChance
  = 0.15`). Parte deles é **armadilha** (`JOGO.chanceArmadilha`): marcada com um
  `!` desenhado acima da boca e borda avermelhada. Cair nela **não mata**: o dino
  afunda e reaparece na superfície **à frente do buraco** (ele fica para trás),
  piscando e invulnerável por `CAVERNA.graciosoTicks`; no modo corrida leva
  também a penalidade de velocidade de uma batida. Os demais buracos levam à
  caverna (§5.1). O dino só começa a cair quando está **dentro do buraco de
  verdade**: o centro do vão já passou do centro da hitbox do dino (ele passou
  da metade do buraco). Antes disso ele anda na borda. Pulando, passa por cima.
  O buraco é desenhado como um tubo oval escuro com borda, e o fundo/montanha
  aparece atrás (efeito de camadas).
- **Moedas** têm spawn próprio, independente do obstáculo: a cada
  `MOEDA.intervaloMinSegundos..MaxSegundos` (2–4 s) nasce uma moeda em
  `x = 680`, em arco sobre o chão, num stream de RNG separado (`seed + 101`)
  que não desloca o curso. Com o ímã ativo o intervalo cai para `0.6–1.4 s`
  (mais moedas no caminho).
- Um obstáculo é contado como "ultrapassado" quando `x + largura < 0`. Itens
  (moeda, escudo, ímã) não contam.

### 5.1 Caverna (buraco seguro)

- Buracos respeitam um **intervalo mínimo de 10 s** entre uma entrada e a
  seguinte (`JOGO.buracoIntervaloMinimoSegundos`); quando ainda não passou, o
  spawn vira cacto.
- Ao afundar até o piso (`chaoY + CAVERNA.profundidade = 280`), o mundo entra em
  `modo = 'caverna'`: o dino corre no piso subterrâneo por
  `CAVERNA.duracaoSegundos = 4 s` e a tela mostra o interior da caverna (só a
  partir daí; antes ela é invisível, e ao sair ela some de novo).
- Ao entrar, são colocadas **16 moedas** (`CAVERNA.moedas`) à frente, em 3
  alturas dentro da hitbox do dino correndo (todas coletáveis andando), com
  `CAVERNA.espacoMoedas = 120 px` entre elas. Cada moeda vale
  `PONTUACAO.bonusMoeda = 10` pontos.
- **Teto**: o pulo dentro da caverna é limitado a `chaoY + CAVERNA.teto = 200`
  (o dino não atravessa a rocha).
- Durante a caverna, obstáculos da superfície continuam rolando mas **não matam**
  (o dino está embaixo); o mundo continua rolando normalmente.
- Ao fim dos 4 s, o mundo **congela** e o dino sobe por uma **rampa** até o chão,
  ganhando `CAVERNA.graciosoTicks = 180` ticks (3 s) de invulnerabilidade — o
  dino pisca no render enquanto ela dura.
- **A rampa é fixa** (estrutura da caverna, base em `CAVERNA.rampaBaseX`): durante
  os 4 s o dino **corre até ela** (`dino.x` vai de `MUNDO.dinoX` até a base) e
  depois sobe pela borda esquerda dela (3 px por tick), em diagonal para a
  direita (`CAVERNA.rampaComprimento`), voltando a `dino.x = MUNDO.dinoX` na
  superfície sob um escurecimento curto. Fora da caverna `dino.x` é sempre
  `MUNDO.dinoX`.
- O sensor "próximo obstáculo" devolve "nada à frente" enquanto o dino está na
  caverna (não há obstáculo perigoso lá embaixo).

### 5.2 Escudo (power-up)

- É **item**, não obstáculo: nasce do **stream próprio de itens** (`seed + 303`,
  `ITENS.chanceEscudo = 0.07` por sorteio a cada 2–4 s), independente dos
  obstáculos — como as moedas. Caixa `32×32` (`ESCUDO.largura`/`altura`), topo
  em `chaoY - 55` (cruza a hitbox do dino correndo). Como a moeda, ele **não** é
  visto pelo sensor de "próximo obstáculo" (§6) e não conta como obstáculo
  ultrapassado. Se nascesse sobre um obstáculo sólido, a **realocação** o empurra
  para a direita dele (+ `ITENS.folgaPx`), mais para fora da tela (§5.5).
- Ao encostar, o dino fica equipado com **uma carga** (`mundo.escudo`). Não
  acumula: pegar outro com o escudo ativo não soma cargas.
- A próxima batida em obstáculo perigoso (cacto/pássaro/parede) é **absorvida**:
  no clássico o dino não morre; na corrida não leva a penalidade de velocidade.
  O escudo quebra (`escudoPopTick`) e dá `ESCUDO.graciosoTicks = 45` ticks
  (0,75 s) de invulnerabilidade, para o mesmo obstáculo não atingir de novo.
- Buraco/armadilha **não** é batida: o escudo não muda a queda nem a caverna.
- Visual: na pista, `iron_kite.png`; equipado, a bolha animada
  `fx-shield-clean.png` (up → idle em loop; pop na quebra). A animação é
  derivada de `mundo.tick` (nada de tempo variável na simulação) e não entra na
  silhueta branca da noite.

### 5.3 Ímã (power-up)

- Item: stream próprio (`ITENS.chanceIma = 0.05` por sorteio a cada 2–4 s),
  caixa `16×18`, topo em `chaoY - 50`, desenhado a partir de
  `magnet_sprite_preview_x10.png` (um preview 10× reduzido no carregamento para
  33×37). Como moeda e escudo, não é visto pelo sensor de "próximo obstáculo" e
  não conta como obstáculo. Realocação para fora de obstáculos: §5.5.
- Dura `IMA.duracaoSegundos = 8 s` a partir da coleta.
- **Atrai moedas**: cada moeda a até `IMA.raio = 220 px` anda
  `IMA.velocidade = 480 px/s` na direção do centro do dino (antes da colisão).
- Enquanto ativo, o spawn de moedas usa o intervalo curto (mais moedas).
- **Escudo com custo**: a batida num obstáculo perigoso não mata (nem aplica a
  penalidade da corrida), mas consome o ímã e **metade das moedas**
  (`IMA.custoMoedas = 0.5`, arredondando para baixo) e dá a mesma
  invulnerabilidade curta do escudo. Se houver escudo, ele é consumido antes.
- **Um de cada por vez**: com o ímã ativo (ou um ímã não coletado na pista) o
  sorteio não gera outro ímã; idem para o escudo — em cada mundo, inclusive nos
  mundos da corrida, onde cada dino tem o seu estado.
- Visual: na pista, o desenho maior (tamanho de moeda); na mão do dino, o
  mesmo desenho menor (`IMA.mao`), colado no corpo.

### 5.4 Modo chefe perseguidor

- Modo separado (`config.chefe`, ao lado de clássico/corrida): um sapo
  persegue o dino por trás, com **vida 100** exibida em barra. Bater em
  obstáculo não mata na hora (estilo corrida): conta **batida** e o chefão
  avança `CHEFE.avancoPorBatidaPx`; na **5ª batida** (ou vão zerado) ele
  **devora o dino** e o episódio acaba em derrota.
- **Objetos arremessáveis** (pedra/lata/caixa/tronco) nascem **no slot do
  obstáculo** (stream próprio `seed + 202`, chance `CHEFE.chanceObjeto` por
  spawn — nunca sobrepostos a um obstáculo), no chão, cruzando a hitbox
  correndo. Encostar **arremessa automaticamente** no chefão: dano pela
  tabela do dono (pedra 5, tronco 10, lata 15, caixa 20) + recuo
  (`recuoBasePx + dano × recuoPorDanoPx`), aplicados na coleta. Zerar a vida
  dele é a vitória.
- **Não há buracos nem cavernas** neste modo (o sorteio vira cacto).
- Visual (render): céu avermelhado com barra de vida grande no topo, sapo
  inteiro à esquerda escalando com a proximidade, dino deslocado
  `CHEFE.deslocamentoDinoPx` para a direita dele e correndo com o frame
  "assustado" (`ANIMACAO.dino.assustado`) como UM dos frames do ciclo
  (`CORRIDA_CHEFE` = corrida normal + assustado). Na devoração o sapo toca a
  animação da língua (`frogger_tongue.png`, 8 frames) e o relógio continua
  por `CHEFE.devorarAnimTicks` antes do GAME OVER. Só desenho — a simulação
  não muda (o relógio extra é só do episódio já encerrado).
- **Pressão constante**: o chefão avança sozinho (`avancoPorSegundo`; o dobro
  e um pouco mais — `avancoEnfurecidoPorSegundo` — abaixo de metade da vida,
  a **fúria**). Escudo/ímã absorvem batida sem contar, como nos outros modos;
  armadilha de buraco conta como batida.
- Céu avermelhado/alaranjado com chuva de asteroides sempre é **só visual**
  (render); a simulação do episódio no treino tem teto de `CHEFE.maxTicks`,
  mas o jogo humano não tem limite de tempo.
- Fitness do modo: pontos + obstáculos + moedas + `CHEFE.fitnessDano × dano`
  + `CHEFE.fitnessBatida × batidas` (+ bônus de tempo se venceu).

### 5.5 Realocação de itens fora de obstáculos

- Como moedas, escudo e ímã nascem de **streams próprios** (independentes do
  sorteio de obstáculos), um item pode nascer sobre um obstáculo já presente.
  A **realocação** (`realocarItem` em `mundo.js`) empurra o item para a
  **direita** do obstáculo sólido (+ `ITENS.folgaPx = 24`), mais para fora da
  tela — nunca para a esquerda, para não encurtar o tempo de reação do dino.
  Repete enquanto o item cair em outro obstáculo (o espaçamento mínimo de
  150 px garante a saída).
- Vale nos dois sentidos: item que nasce sobre obstáculo **e** obstáculo que
  nasce sobre um item que esperava fora da tela (`afastarItensDoObstaculo`).
- "Obstáculo sólido" = cacto/pássaro/parede/buraco. Para o **buraco** (vão no
  chão, altura 0) só a sobreposição horizontal importa: item flutuando sobre o
  vão também é empurrado para depois dele.
- A atração do ímã (`atratirMoedas`) pode levar moedas para cima de obstáculos
  durante o jogo — isso é gameplay, não spawn; a realocação só age no nascimento.
- Determinístico: nenhuma fonte de aleatoriedade nova além do stream `seed+303`.

## 6. Sensores (entrada da rede) — ordem imutável

Todos normalizados em `[0, 1]`.

| # | Sensor | Fórmula | Faixa real |
|---|---|---|---|
| 0 | distância até o próximo obstáculo | `(obs.x - (dino.x+44)) / 660` | 0..1 |
| 1 | largura do obstáculo | `obs.largura / 60` | 0..1 |
| 2 | altura do obstáculo | `obs.altura / 150` | 0..1 |
| 3 | velocidade do jogo | `(v - 340) / 440` | 0..1 |
| 4 | tipo do obstáculo | `0` cacto/caverna/parede, `0.5` buraco-armadilha, `1` pássaro | 0..1 |
| 5 | dino no ar? | `0` chão, `1` ar | 0/1 |
| 6 | distância do chefão | `chefao.distanciaPx / 520` | 0..1 |

Sem obstáculo à frente: `[1, 0, 0, _, 0, _]`. Itens coletáveis (moeda,
escudo, ímã e objetos do modo chefe) são ignorados: não são obstáculos
perigosos. O sensor 6 só varia no modo chefe (§5.4); nos outros modos é a
constante `1` — por isso genomas migrados da v1 jogam idêntico neles (§11).

## 7. Ações (saída da rede)

`argmax` de 3 saídas lineares:

| Índice | Ação |
|---|---|
| 0 | nada |
| 1 | pular |
| 2 | agachar |

## 8. Pontuação e fitness

```
pontos  = floor(distancia / 10)          // estilo jogo
fitness = pontos + 10·obstaculos + 0.01·segundos + 10·moedas
```

- `distancia` = soma de `velocidade · dt` no episódio.
- O escudo e o ímã **não** dão bônus direto: eles só mudam o que acontece
  (sobreviver mais, atrair moedas, perder metade delas na batida).
- **Nunca** use só "tempo vivo" como fitness: a rede aprende a ficar pulando no lugar.

## 9. Ciclo dia/noite

- Dia de `20 s` e noite de `20 s` (`CICLO.duracaoDiaSegundos` /
  `duracaoNoiteSegundos`), com transição suave de `2 s`
  (`CICLO.transicaoSegundos`).
- `mundo.ciclo.t` vai de `0` (dia cheio) a `1` (noite cheia); o render mistura as
  cores pelo `t` (fundo branco→preto; montanha, chão, dino, cactos, pássaros,
  moedas e nuvens escuros→brancos). `mundo.ciclo.noite` é `t >= 0.5`.
- A silhueta noturna é gerada uma vez por sheet no carregamento (nada de
  operações de composição no canvas principal).

## 10. Determinismo

- Todo sorteio passa por `criarSorteio(seed)` (mulberry32). Nada de `Math.random()`.
- Todos os genomas de uma geração usam a **mesma seed** → comparação justa.
- Validação: avaliar o campeão em seeds diferentes (`avaliarEmSeeds`).
- Invariantes testados em `testes/`:
  1. mesma seed + mesmo genoma → mesmo fitness;
  2. altura do pulo dentro de ±4 px do analítico;
  3. pulo simples não passa da parede alta; pulo duplo passa;
  4. cacto à frente sem pulo → morte;
  5. pássaro na altura da cabeça mata o dino em pé e passa quando ele agacha;
  6. o jogo é ganhável (baseline roteirizado ≥ 15 obstáculos).

## 11. Formato do genoma (`versao: 2`)

```json
{
  "versao": 2,
  "arquitetura": [7, 8, 3],
  "ativacao": "tanh",
  "pesos": [[/* 8*6 */], [/* 3*8 */]],
  "vieses": [[/* 8 */], [/* 3 */]],
  "meta": { "geracao": 196, "fitness": 5626.6, "validacao": { "media": 5668.27 } }
}
```

- `pesos[l][j * entradaN + i]` liga `i` da camada `l` a `j` da camada `l+1`.
- Camadas ocultas usam `tanh`; a saída é **linear** (logits) e vira `argmax`.
- `meta` é livre — serve para rastrear de onde o genoma veio.
- **Migração v1 → v2** (feita pelo `deJson` ao carregar): genomas `[6, 8, 3]`
  da v1 ganham a 7ª coluna da 1ª camada preenchida com **zeros** (a rede
  ignora o sensor novo). Como fora do modo chefe esse sensor é constante,
  o comportamento em clássico/corrida é bit a bit idêntico ao original —
  os campeões salvos não precisam retreinar.

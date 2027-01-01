// GERADO por tools/gerar_edge_duelo.mjs — NÃO EDITAR À MÃO.
// Core determinístico do NeuralDino + handler F7b (duelo melhor-de-3 no
// servidor). Cole este arquivo inteiro na Edge Function `validar-duelo`.

// ===== src/config.js (empacotado; não editar aqui — editar no original) =====
// src/config.js
// Todos os "botões" do experimento em um lugar só.
// Regra: se você for ajustar um número mágico, ele mora AQUI.

// ---------------------------------------------------------------------------
// Mundo (unidades: pixels, y cresce para BAIXO — como no canvas)
// ---------------------------------------------------------------------------
const MUNDO = {
  largura: 660, // tela um pouco maior (era 600)
  altura: 320, // cresceu para baixo para caber a caverna (era 210)
  chaoY: 170, // linha do chão (pés do dino) (era 130)

  dinoX: 30,
  dinoLargura: 44,
  dinoAltura: 47,
  dinoAlturaAgachado: 26,

  gravidade: 2600, // px/s²
  gravidadeAgachadoAr: 2.5, // multiplicador da gravidade ao agachar no ar (mergulho)
  impulsoPulo: 720, // px/s  -> altura do pulo = v²/(2g) ≈ 100 px
  custoPuloDuplo: 5, // moedas que o 2º pulo (no ar) consome
  margemColisao: 2, // px de "perdão" para não ser injusto
};

// ---------------------------------------------------------------------------
// Assets (sprites novos do jogo do Chrome Dino)
// Edite ASSETS_DIR se você mudou a pasta dos sprites.
// ---------------------------------------------------------------------------
const ASSETS_DIR = 'assets/sprites%201_0';

// Chroma key: fundo ciano dos sheets deve virar transparente.
// Regra efetiva (no render.js): pixel é "fundo" se G e B estão muito acima do R
// (família ciano), o que pega tanto o ciano cheio (64,202,201) quanto os pixels
// de borda anti-aliasados — sem deixar contorno teal em volta dos sprites.
const CHROMA_KEY = {
  minVerde: 100, // G mínimo para o pixel ser considerado ciano
  folgaCiano: 40, // quanto G e B precisam superar R para ser ciano
};

const ASSETS = {
  cenario: `${ASSETS_DIR}/Cenario.png`,
  inimigos: `${ASSETS_DIR}/Inimigos e obastaculos.png`,
  player: `${ASSETS_DIR}/player.png`,
  moeda: `${ASSETS_DIR}/Coin (16 x 16).png`,
  // pedras do novo conjunto (Rocks moded.png): usadas no muro
  pedra: `${ASSETS_DIR}/Rocks%20moded.png`,
  // escudo no chão (item) e a bolha mágica animada enquanto equipado
  escudoItem: `${ASSETS_DIR}/fusion_shields_v1/sprites_2x/iron_kite.png`,
  escudoFx: `${ASSETS_DIR}/magic-shield-pixel-fx-v1/sheets-no-halo/fx-shield-clean.png`,
  // ímã: o arquivo é um preview 10x (330x370) do sprite nativo 33x37. O render
  // reduz 10x uma vez no carregamento (nearest) e usa o mesmo desenho nos dois
  // estados: maior na pista, menor na mão do dino.
  ima: `${ASSETS_DIR}/magnet_sprite_preview_x10.png`,
  // modo chefe: o sapo perseguidor (folhas transparentes, frames medidos por
  // coluna de alpha — ver ANIMACAO.chefe) e os objetos arremessáveis dele
  chefeMove: `${ASSETS_DIR}/bosses/Frogger/frogger_move.png`,
  chefeHurt: `${ASSETS_DIR}/bosses/Frogger/frogger_hurt.png`,
  chefeTongue: `${ASSETS_DIR}/bosses/Frogger/frogger_tongue.png`,
  chefeIdle: `${ASSETS_DIR}/bosses/Frogger/frogger_idle.png`,
  objetoCaixa: `${ASSETS_DIR}/crates/dusk/png/1x/crate-cross.png`,
  objetoLata: `${ASSETS_DIR}/trash_sprite.png`,
  objetoTronco: `${ASSETS_DIR}/log.png`,
};

// Retângulos {x,y,w,h} dos sprites DENTRO de cada sheet (fundo ciano já removido).
// Coordenadas detectadas por tools/detectar_sprites.py — se trocar as sheets,
// rode o script de novo e atualize aqui.
const ANIMACAO = {
  dino: {
    // player.png linha 1: dinos pequenos (44x47 = hitbox exato do MUNDO)
    // Só frames LIMPOS: o frame em x6 tem linhas tracejadas nos pés (lixo do
    // ripping) e o de x251 tem boca aberta/olho diferente — fora do ciclo.
    corrida: [
      { x: 55, y: 3, w: 44, h: 47 },
      { x: 104, y: 3, w: 44, h: 47 },
      { x: 153, y: 3, w: 44, h: 47 },
    ],
    pulo: { x: 302, y: 5, w: 40, h: 43 },
    // frame de olho arregalado (a "cara de assustado"): no modo chefe é o
    // frame de corrida no chão (o sapo vem atrás dele, coitado)
    assustado: { x: 251, y: 3, w: 44, h: 47 },
    agachado: [
      { x: 349, y: 20, w: 59, h: 30 },
      { x: 413, y: 20, w: 59, h: 30 },
    ],
    ticksPorFrame: 6, // velocidade da animação de corrida/agachado
  },
  cacto: {
    // casam com VARIANTES_CACTO do core/mundo.js (17x35, 25x50, 56x65)
    pequeno: { x: 4, y: 150, w: 17, h: 35 },
    medio: { x: 137, y: 136, w: 25, h: 50 },
    // duplo (86x100) — a caixa 56x65 tem a MESMA proporção do sprite,
    // então ele encaixa sem cortar nem espremer.
    grande: { x: 433, y: 197, w: 86, h: 100 },
  },
  // Pedaço de um cacto VIZINHO que invade a borda direita do recorte do
  // grande (a sheet tem outro cacto começando em x509, colado no duplo).
  // Não dá para resolver mudando o retângulo: o braço do duplo (y211-240)
  // e o vizinho (y245+) se empilham na mesma coluna. O render apaga estes
  // retângulos do sheet depois do chroma key.
  lixoInimigos: [{ x: 509, y: 241, w: 10, h: 49 }],
  passaro: [
    // par de bater de asas (92x60 / 92x68)
    { x: 99, y: 46, w: 92, h: 60 },
    { x: 3, y: 58, w: 92, h: 68 },
  ],
  passaroTicksPorFrame: 10,
  moeda: [
    // 4 frames de 16x16 lado a lado em Coin (16 x 16).png (64x16 total)
    { x: 0, y: 0, w: 16, h: 16 },
    { x: 16, y: 0, w: 16, h: 16 },
    { x: 32, y: 0, w: 16, h: 16 },
    { x: 48, y: 0, w: 16, h: 16 },
  ],
  moedaTicksPorFrame: 8, // velocidade da animação de rotação da moeda
  // Rocks moded.png: formação ALTA (3ª linha do sheet), 4 variantes. O aspecto
  // 14x30 é o mesmo do muro (56x120), então esticar para a hitbox não distorce.
  pedra: [
    { x: 1, y: 32, w: 14, h: 30 },
    { x: 17, y: 32, w: 14, h: 30 },
    { x: 33, y: 33, w: 14, h: 28 },
    { x: 49, y: 33, w: 14, h: 29 },
  ],
  // iron_kite.png (64x64): escudo parado no chão. Recorte só do conteúdo
  // visível (medido: 34x52 em x14 y2) — a folga transparente em volta é
  // enorme e deixaria o item minúsculo dentro da hitbox.
  escudoItem: { x: 14, y: 2, w: 34, h: 52 },
  // fx-shield-clean.png (512x384): grade 8x6 de células 64x64, na ordem
  // up(9) -> idle(16) -> hit(7) -> pop(10). O índice de quadro é global na
  // folha; o render acha x/y por (índice % colunas, floor(índice / colunas)).
  escudoFx: {
    celula: 64,
    colunas: 8,
    inicio: { up: 0, idle: 9, pop: 32 }, // hit (25) não é usado: quebrar toca o pop
    // Durações do atlas em ms. Viram ticks de 60 Hz no render (nada de tempo
    // variável na simulação: a animação é só visual e sai de mundo.tick).
    duracoesMs: {
      up: [45, 45, 46, 47, 51, 56, 64, 75, 90],
      idle: [80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80, 80],
      pop: [45, 45, 45, 47, 49, 53, 58, 66, 77, 90],
    },
  },
  // magnet_sprite_preview_x10.png reduzido 10x => 33x37 (a célula inteira)
  ima: { x: 0, y: 0, w: 33, h: 37 },
  // Sapo do modo chefe: retângulos do CONTEÚDO (caixa de alpha) de cada frame,
  // medidos nas folhas 128px de altura (sem fundo, já transparentes). Eles
  // olham para a direita: perseguem o dino pela esquerda.
  chefe: {
    move: [
      { x: 154, y: 65, w: 85, h: 63 }, { x: 531, y: 61, w: 94, h: 67 },
      { x: 903, y: 55, w: 111, h: 68 }, { x: 1284, y: 58, w: 120, h: 59 },
      { x: 1673, y: 67, w: 116, h: 50 }, { x: 2061, y: 79, w: 107, h: 49 },
      { x: 2463, y: 78, w: 91, h: 50 }, { x: 2844, y: 70, w: 72, h: 58 },
    ],
    hurt: [
      { x: 156, y: 67, w: 72, h: 61 }, { x: 540, y: 67, w: 72, h: 61 },
      { x: 923, y: 70, w: 73, h: 58 }, { x: 1308, y: 71, w: 73, h: 57 },
    ],
    tongue: [
      { x: 156, y: 70, w: 72, h: 58 }, { x: 538, y: 65, w: 85, h: 63 },
      { x: 925, y: 73, w: 119, h: 55 }, { x: 1311, y: 74, w: 189, h: 54 },
      { x: 1696, y: 76, w: 166, h: 52 }, { x: 2080, y: 78, w: 143, h: 50 },
      { x: 2463, y: 78, w: 96, h: 50 }, { x: 2845, y: 74, w: 80, h: 54 },
    ],
    idle: [
      { x: 28, y: 70, w: 72, h: 58 }, { x: 156, y: 69, w: 72, h: 59 },
      { x: 284, y: 69, w: 72, h: 59 }, { x: 412, y: 69, w: 72, h: 59 },
      { x: 540, y: 69, w: 72, h: 59 },
    ],
    ticksPorFrame: 8,
  },
  // Objetos arremessáveis do modo chefe. A pedra vem da folha já usada na
  // parede (fileira de pedrinhas em y=1); os outros são arquivos inteiros.
  objeto: {
    // só a pedrinha de cima (y=1, h=13): y=1..29 são DUAS pedras empilhadas
    pedra: [
      { x: 1, y: 1, w: 14, h: 13 }, { x: 17, y: 1, w: 14, h: 13 },
      { x: 33, y: 1, w: 14, h: 13 }, { x: 49, y: 1, w: 14, h: 13 },
    ],
    caixa: { x: 0, y: 0, w: 26, h: 27 },
    lata: { x: 0, y: 0, w: 22, h: 32 },
    tronco: { x: 0, y: 0, w: 220, h: 150 },
  },
  // Cenario.png
  // h=10 corta as "pílulas" que existem abaixo da linha (y35-39 da sheet):
  // sobram só as pedrinhas ACIMA da linha (y25-32) e a própria linha (y33-34).
  chao: { x: 3, y: 25, w: 2400, h: 10 }, // linha do chão com pedrinhas (vira ao rolar)
  montanha: { x: 387, y: 226, w: 403, h: 92 }, // contorno cinza claro (parallax)
  nuvem: { x: 63, y: 115, w: 82, h: 25 }, // nuvem de contorno (usada no lugar dos retângulos)
  puloTrocaTick: 8,
};

// ---------------------------------------------------------------------------
// Regras do jogo
// ---------------------------------------------------------------------------
const JOGO = {
  ticksPorSegundo: 60, // passo lógico FIXO (determinismo)
  maxTicks: 3600, // 60 s de episódio: evita genoma "imortal" preso

  velocidadeInicial: 340, // px/s
  velocidadeMaxima: 780, // px/s
  aceleracao: 21, // px/s² -> chega ao máximo em ~21 s

  // Pulo variável (segurar = pulo mais alto). Aberto em PLANOS.md §12.
  // false = pulo binário. True = soltar o botão sobe menos.
  puloVariavel: false,

  // Espaçamento entre obstáculos, em SEGUNDOS (convertido para px pela velocidade)
  espacoMinSegundos: 0.55,
  espacoMaxSegundos: 1.25,
  espacoMinimoPx: 150,
  margemSpawnPx: 20, // nasce um pouco fora da tela

  // Pássaros (entram na F1 agora com os assets)
  // `passaroY` é o TOPO da hitbox do pássaro (y cresce para baixo).
  // 120 atinge o dino em pé (hitbox 125..168) e passa quando ele agacha
  // (146..168). Antes era 95: o pássaro voava acima da cabeça e nunca colidia.
  passaroY: 120,
  passaroLargura: 44,
  passaroAltura: 22,
  passaroChance: 0.25, // 25% dos obstáculos são pássaros
  buracoChance: 0.15, // 15% dos spawns geram buraco no chão (entrada da caverna)
  buracoIntervaloMinimoSegundos: 10, // distância mínima entre entradas de buracos
  chanceArmadilha: 0.25, // parte dos buracos é armadilha (morre ao cair)

  // ---------- Modo VS (F5: corrida bot vs jogador) ----------
  // A corrida termina em CORRIDA.metaPx (seção CORRIDA abaixo).
};

// ---------------------------------------------------------------------------
// Ciclo dia/noite (F8)
// ---------------------------------------------------------------------------
const CICLO = {
  duracaoDiaSegundos: 20, // quanto tempo dura o dia
  duracaoNoiteSegundos: 20, // quanto tempo dura a noite
  transicaoSegundos: 2, // quanto tempo leva para anoitecer/amanhecer
};

// ---------------------------------------------------------------------------
// Caverna (buraco seguro: desce, coleta moedas e volta)
// ---------------------------------------------------------------------------
const CAVERNA = {
  duracaoSegundos: 4, // tempo dentro da caverna
  moedas: 16, // moedas colocadas por caverna
  profundidade: 110, // px abaixo do chão (piso da caverna em chaoY + 110)
  teto: 30, // o dino não passa de chaoY + 30 (o pulo bate no teto)
  espacoMoedas: 120, // px entre uma moeda e outra
  aceleracao: 1.6, // o mundo rola mais rápido dentro da caverna
  subidaPxPorTick: 3, // velocidade vertical da subida de volta (rampa)
  rampaBaseX: MUNDO.dinoX + 350, // base da rampa de saída: FIXA na tela; o dino corre até ela
  rampaComprimento: 200, // a rampa sobe em diagonal para a direita até chaoY
  deslocCamera: 90, // quanto a câmera desce para enquadrar a caverna
  cameraPxPorTick: 6, // velocidade da descida/subida da câmera
  graciosoTicks: 180, // invulnerabilidade após sair (3 s, com o dino piscando)
};

// ---------------------------------------------------------------------------
// Modo corrida (VS): todo mundo começa junto; moedas/cavernas aceleram,
// batidas desaceleram; quem chega primeiro em `metaPx` vence.
// ---------------------------------------------------------------------------
const CORRIDA = {
  metaPx: 65000, // distância para vencer a corrida
  vencedoresParaFechar: 1, // a geração acaba no primeiro que chega (o vencedor semeia a próxima)
  maxTicks: 12000, // teto do episódio na corrida (65k px leva ~2 min)
  moedaPx: 40, // bônus de velocidade por moeda coletada
  moedaTicks: 60, // duração do bônus da moeda (1 s)
  obstaculoPx: -80, // penalidade ao bater num obstáculo
  obstaculoTicks: 120, // duração da penalidade (2 s, acumula)
  velocidadeMinima: 120, // piso da velocidade na corrida (nunca para)
  // boost do jogador (↓↓↓) para alcançar o bot
  boostPx: 400, // bônus de velocidade
  boostTicks: 360, // duração (6 s)
  boostLimiteVelocidade: 1500, // teto de velocidade durante o boost
  boostLimiteTicks: 600, // o teto elevado dura 10 s depois do boost
  boostCooldownSegundos: 8, // espera entre usos
  boostMoedas: 15, // moedas coletadas necessárias para dar o boost
};

// ---------------------------------------------------------------------------
// Parede alta: um muro que passa do apogeu do pulo simples (~100 px).
// Só o pulo duplo consegue atravessar.
// ---------------------------------------------------------------------------
const PAREDE = {
  chance: 0.05, // parte dos spawns que vira parede (rara: exige 5 moedas de pulo duplo)
  largura: 56, // largura da hitbox
  altura: 120, // topo acima do apogeu do pulo simples (100)
  intervaloMinimoSegundos: 2.5, // duas paredes seguidas exigiriam dois pulos duplos
  variantes: 4, // formações de pedra em ANIMACAO.pedra (mantenha em sincronia)
};

// ---------------------------------------------------------------------------
// Escudo (power-up): absorve UMA batida. O item no chão usa o iron_kite;
// equipado, a bolha mágica animada fica em volta do dino.
// ---------------------------------------------------------------------------
const ESCUDO = {
  largura: 32,
  altura: 32,
  alturaSobreChao: 55, // topo do item acima do chão (dá para pegar correndo)
  graciosoTicks: 45, // invulnerabilidade depois que o escudo quebra (0,75 s)
};

// ---------------------------------------------------------------------------
// Ímã (power-up): atrai moedas, aumenta o spawn delas e dura 8 s. Se o dino
// bater num obstáculo com ele equipado, perde o ímã e METADE das moedas
// (funciona como um escudo com custo). O escudo tem prioridade na batida.
// ---------------------------------------------------------------------------
const IMA = {
  largura: 16, // na pista: do tamanho de uma moeda
  altura: 18,
  alturaSobreChao: 50, // topo do item acima do chão (cruza a hitbox correndo)
  duracaoSegundos: 8,
  raio: 220, // px: moedas dentro disso são atraídas
  velocidade: 480, // px/s de atração
  // na mão do dino: menor que na pista. Os deslocamentos são a partir dos pés.
  mao: { largura: 11, altura: 12, deslocX: 30, deslocY: 28, deslocYAgachado: 16 },
  custoMoedas: 0.5, // fração das moedas perdidas ao levar uma batida
};

// ---------------------------------------------------------------------------
// Spawn de itens (escudo/ímã): stream próprio (seed + 303), independente dos
// obstáculos — como as moedas. A realocação (mundo.js) empurra o item para
// fora de qualquer obstáculo sólido, então os streams não se coordenam.
// ---------------------------------------------------------------------------
const ITENS = {
  intervaloMinSegundos: 2, // um sorteio a cada 2–4 s
  intervaloMaxSegundos: 4,
  chanceEscudo: 0.07, // por sorteio (~1 escudo a cada 45 s, frequência da época do slot)
  chanceIma: 0.05, // por sorteio (~1 ímã a cada 60 s)
  folgaPx: 24, // folga ao empurrar o item para a direita do obstáculo
};

// ---------------------------------------------------------------------------
// Modo chefe perseguidor: o sapo corre atrás do dino (sem matar de uma vez,
// estilo corrida). Objetos na pista são auto-arremessados nele ao encostar.
// ---------------------------------------------------------------------------
const CHEFE = {
  vida: 100, // vida do chefão
  maxBatidas: 5, // bateu 5 vezes em obstáculo → ele devora o dino
  // dano por tipo de objeto (decisão do dono): pedra leve mas fraca, caixa é a pancada
  dano: { pedra: 5, tronco: 10, lata: 15, caixa: 20 },
  // chances do sorteio do objeto (soma ~1): pedra é a comum
  chances: { pedra: 0.45, lata: 0.25, caixa: 0.18, tronco: 0.12 },
  // recuo do chefão por arremesso: base + dano × fator (caixa empurra mais)
  recuoBasePx: 40,
  recuoPorDanoPx: 2,
  // arremessável nasce NO SLOT do obstáculo (decisão do dono): a cada spawn
  // de obstáculo, esta chance troca o obstáculo por um objeto — nunca os
  // dois sobrepostos no mesmo lugar. O sorteio usa o stream próprio
  // (seed+202) para não deslocar o curso de obstáculos.
  chanceObjeto: 0.35,
  // deslocamento VISUAL do dino/objetos no modo chefe: abre a esquerda da
  // tela para o sapo caber inteiro (a simulação não muda; é só o desenho)
  deslocamentoDinoPx: 170,
  // distância (px) entre o chefão e o dino: começa perto e avança nas batidas
  distanciaInicialPx: 460,
  distanciaMaxPx: 520, // teto do recuo (e o "longe" do sensor 7)
  avancoPorBatidaPx: 80, // 5 batidas × 80 = 400: fecha a conta da derrota
  // pressão constante: ele avança sozinho andando (anti-camping defensivo).
  // Calibrada no smoke do baseline: mais que isso, ele alcança o dino antes
  // de qualquer jogador conseguir arremessar o suficiente.
  avancoPorSegundo: 7,
  avancoEnfurecidoPorSegundo: 16, // abaixo da vida limiar, ele acelera
  limiarFuriaVida: 50,
  maxTicks: 10800, // 180 s de episódio no treino (humano joga sem teto)
  // fitness do modo: dano pesa, batida penaliza (vista nos números do treino)
  fitnessDano: 60,
  fitnessBatida: -150,
  // voo visual do objeto (o dano aplica na coleta; o desenho só acompanha)
  projetilTicks: 24,
  // duração da animação de devorar (8 frames de língua × 8 ticks): o mundo
  // continua avançando só o relógio nesse intervalo, ANTES do fim de jogo
  devorarAnimTicks: 64,
};

// ---------------------------------------------------------------------------
// Spawn independente de moedas (não disputa o slot do obstáculo). Com o ímã,
// o intervalo encurta: mais moedas no caminho enquanto ele durar.
// ---------------------------------------------------------------------------
const MOEDA = {
  intervaloMinSegundos: 2.0,
  intervaloMaxSegundos: 4.0,
  intervaloMinComIma: 0.6,
  intervaloMaxComIma: 1.4,
};

// ---------------------------------------------------------------------------
// Economia (F6a): moedas coletadas no jogo viram saldo do perfil; o treino no
// navegador consome moedas. O CLI (src/treinar.js) continua grátis — é
// ferramenta de dev. Tudo local (localStorage) até o F7.
// ---------------------------------------------------------------------------
const ECONOMIA = {
  moedasIniciais: 10, // conta nova (perfil novo no navegador)
  geracoesBoasVindas: 5, // primeiro treino de cada perfil: até 5 gerações grátis
  custoPorGeracao: 1, // moedas por geração treinada no navegador

  // treino pago em bloco adiantado: escolhe, paga na hora, roda até o fim
  // (pode estender pagando outro bloco). Sem saldo, não começa — nada de dívida.
  blocosTreino: [50, 100, 300],

  // recompensa solo (clássico/chefe): moedas que sobraram no episódio
  // (coletadas − pulo duplo/boost já debitados no mundo) + blocos de
  // sobrevivência. 5 moedas a cada 10 s vividos, ARREDONDANDO PARA CIMA
  // (1 s já paga 1 bloco — decisão do dono).
  soloMoedasPorBloco: 5,
  soloBlocoSegundos: 10,

  // recompensa da corrida: moedas que sobraram + bônus por posição.
  // No VS 1×1: venceu = 1º, perdeu = 2º, empate = bônus do 2º.
  corridaBonusPosicao: { 1: 10, 2: 8, 3: 5 },

  slotsIniciais: 5, // slots de bot inclusos
  slotsMaximos: 15, // teto de slots por perfil (F6b vende os extras)
  // preço do 6º ao 15º slot, em ordem (crescente: 100 → 1000, total 5.500)
  precosSlotExtra: [100, 200, 300, 400, 500, 600, 700, 800, 900, 1000],

  // Teacher Mode (clonagem comportamental): 300 moedas pelo lote de 5 partidas
  professorCusto: 300,
};

// ---------------------------------------------------------------------------
// Lojinha (F6b): catálogo de cosméticos. Tudo é "só código" (tint do sprite,
// cor/fonte do nick, emoji do avatar) — arte nova fica para o chat de UI,
// como manda o PLANOS. O padrão (sem cosmético) é grátis e implícito.
//   tipo: 'cor' (recolor do dino) | 'nickCor' | 'nickFonte' | 'avatar'
//   valor: o que o render/home usa quando equipado (hex, 'pixel'/'mono', emoji)
// ---------------------------------------------------------------------------
const LOJA = {
  itens: [
    { id: 'cor-ouro', tipo: 'cor', valor: '#f2c94c', preco: 80 },
    { id: 'cor-rubi', tipo: 'cor', valor: '#e5534b', preco: 80 },
    { id: 'cor-jade', tipo: 'cor', valor: '#2a7e3f', preco: 80 },
    { id: 'cor-cobalto', tipo: 'cor', valor: '#2d7dd2', preco: 80 },
    { id: 'cor-ametista', tipo: 'cor', valor: '#8e44ad', preco: 120 },
    { id: 'nick-branco', tipo: 'nickCor', valor: '#ffffff', preco: 30 },
    { id: 'nick-ouro', tipo: 'nickCor', valor: '#f2c94c', preco: 30 },
    { id: 'nick-neon', tipo: 'nickCor', valor: '#7ee081', preco: 30 },
    { id: 'nick-rosa', tipo: 'nickCor', valor: '#ff6ec7', preco: 50 },
    { id: 'nick-pixel', tipo: 'nickFonte', valor: 'pixel', preco: 40 },
    { id: 'nick-mono', tipo: 'nickFonte', valor: 'mono', preco: 40 },
    { id: 'av-dino', tipo: 'avatar', valor: '🦖', preco: 20 },
    { id: 'av-fogo', tipo: 'avatar', valor: '🔥', preco: 20 },
    { id: 'av-raio', tipo: 'avatar', valor: '⚡', preco: 20 },
    { id: 'av-coroa', tipo: 'avatar', valor: '👑', preco: 60 },
  ],
};

// ---------------------------------------------------------------------------
// Campanha (F6c): escada de NPCs pré-treinados, dificuldade crescente. O
// esqueleto (aba + lista de níveis) mora em jogar.html/main.js; o DUELO
// (melhor de 3 seeds por nível, genomas dos NPCs, progresso no perfil) é a
// implementação do modo — ver PLANOS.md §F6c e o prompt do chat do modo.
// ---------------------------------------------------------------------------
const CAMPANHA = {
  niveis: 8, // NPCs pré-treinados em genomas/campanha/ (um por nível)
  sementesPorNivel: 3, // melhor de 3: venceu 2, levou o nível
  recompensa: 20, // moedas por nível vencido (PLANOS §F6c)
  // Handicap de ritmo do NPC por nível (multiplica a velocidade do bot).
  // Medição mostrou que no modo corrida até rede aleatória termina a prova
  // (fitness satura), então habilidade sozinha não escala dificuldade; o
  // ritmo é o eixo que separa degraus numa corrida. 1.0 = justo; >1 = boss.
  handicapVelocidade: [0.6, 0.7, 0.8, 0.9, 1.0, 1.08, 1.16, 1.24],
};

// ---------------------------------------------------------------------------
// Sensores (entrada da rede) — tudo normalizado em [0, 1]
// ---------------------------------------------------------------------------
const SENSORES = {
  maxDistancia: 660, // distância considerada "longe"
  maxLargura: 60,
  maxAltura: 150, // a parede alta tem 140 (o cacto grande tem 65)
  // 7 desde o modo chefe: os 6 primeiros NÃO mudam de ordem; o 7º (distância
  // do chefão, ver lerSensores) entra no FIM. Fora do modo chefe vale 1.
  quantidade: 7, // mantenha em sincronia com lerSensores() em mundo.js
};

// ---------------------------------------------------------------------------
// Rede neural
// ---------------------------------------------------------------------------
const REDE = {
  camadas: [SENSORES.quantidade, 8, 3], // 7 sensores -> 8 ocultos -> 3 ações
  ativacao: 'tanh', // camadas ocultas; saída é linear (argmax)
};

// ---------------------------------------------------------------------------
// Teacher Mode ("aprende com você"): clonagem comportamental supervisionada.
// O humano joga PROFESSOR.partidas corridas clássicas; cada tick gera um par
// (sensores → ação). A MESMA rede 7→8→3 é treinada por backprop (Adam) para
// imitar as ações — sem GA. Tudo determinístico (seed fixa do peso inicial).
// ---------------------------------------------------------------------------
const PROFESSOR = {
  partidas: 5,
  epocas: 220, // passadas completas pelo conjunto de dados (lote inteiro)
  taxaAprendizado: 0.01, // lr do Adam
  seedPesos: 20261230, // peso inicial reproduzível do professor
  // classes (ações) raras (pular/agachar): peso inverso à frequência, limitado
  pesoClasseMin: 0.5,
  pesoClasseMax: 4,
};

// ---------------------------------------------------------------------------
// Algoritmo genético
// ---------------------------------------------------------------------------
const GENETICA = {
  populacao: 200,
  elitismo: 0.05, // 5% dos melhores passam intactos
  tamanhoTorneio: 3,
  taxaMutacao: 0.1, // chance de mutar CADA peso
  sigmaMutacao: 0.2, // desvio padrão da mutação gaussiana
  chanceReset: 0.01, // chance de jogar um peso para um valor totalmente novo
  sigmaInicial: 0.5, // desvio padrão dos pesos iniciais
};

// ---------------------------------------------------------------------------
// Pontuação / fitness
// ---------------------------------------------------------------------------
const PONTUACAO = {
  divisaoDistancia: 10, // pontos = distância / 10 (parecido com o jogo)
  bonusObstaculo: 10,
  bonusSegundo: 0.01,
  bonusMoeda: 10, // cada moeda coletada vale 10 pontos (bônus de risco × recompensa)
};

// F7a — nuvem (Supabase). A chave publishable/anon É pública por design (vai
// no site); quem limita o acesso é o RLS do banco (docs/supabase/schema.sql).
// A service_role NUNCA vem para cá: fica só nas Edge Functions (F7b).
// Com anonKey vazia o módulo nuvem fica desligado e o jogo segue 100% local.
const NUVEM = {
  url: 'https://ckvubztgnkxlcowxgaci.supabase.co',
  anonKey: 'sb_publishable_LxUvLxImChszlG5jD3jgGQ_KodI-VWO', // publishable (pública por design; RLS limita)
  chaveSessao: 'dino-ia-sessao-nuvem', // localStorage: tokens do login/convidado
};

// ===== src/core/sorteio.js (empacotado; não editar aqui — editar no original) =====
// src/core/sorteio.js
// Gerador de números aleatórios com SEMENTE (seed).
//
// POR QUE ISSO IMPORTA: se o sorteio não for determinístico, dois genomas
// nunca enfrentam o mesmo cenário e o treino aprende ruído. Comparar fitness
// passa a ser injusto. Aqui usamos mulberry32: rápido, simples e reproduzível.

/**
 * Cria uma função `sortear()` determinística.
 * Mesma seed -> mesma sequência, sempre.
 * @param {number} seed
 * @returns {() => number} valores em [0, 1)
 */
function criarSorteio(seed) {
  let a = seed >>> 0;
  return function sortear() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Número real entre min e max. */
function entre(rng, min, max) {
  return min + rng() * (max - min);
}

/** Inteiro entre min e max (inclusive). */
function inteiro(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/**
 * Distribuição normal (Box-Muller). Usada para mutar pesos.
 * Chamamos rng() duas vezes por valor; a ordem fixa mantém o determinismo.
 */
function normal(rng) {
  let u1 = rng();
  if (u1 < 1e-12) u1 = 1e-12;
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

// ===== src/core/rede.js (empacotado; não editar aqui — editar no original) =====
// src/core/rede.js
// Forward pass de uma rede feedforward densa, escrita à mão.
//
// Formato do genoma (congelado na F0 — ver docs/ESPECIFICACAO-AMBIENTE.md):
//   {
//     versao: 1,
//     arquitetura: [6, 8, 3],
//     ativacao: 'tanh',
//     pesos:   [ Float64Array(8*6), Float64Array(3*8) ],  // por camada, "aplanado"
//     vieses:  [ Float64Array(8),   Float64Array(3)   ]
//   }
//
// Convenção dos pesos: pesos[l][j * entradaN + i] liga o neurônio i da camada l
// ao neurônio j da camada l+1. Ou seja: linha = neurônio de destino.

/**
 * Compila o genoma em uma função de execução com buffers reaproveitados.
 * Chame UMA vez por genoma e reuse em todos os ticks (evita lixo no GC).
 *
 * @param {{arquitetura: number[], pesos: Float64Array[], vieses: Float64Array[]}} genoma
 * @returns {(entrada: ArrayLike<number>) => Float64Array} saídas (logits, sem ativação)
 */
function criarExecutor(genoma) {
  const camadas = genoma.arquitetura;
  const quantidadeCamadas = camadas.length;
  const maiorCamada = Math.max(...camadas);
  // capturados na closure: nada de reler genoma.pesos[l]/vieses[l] por tick
  const pesos = genoma.pesos;
  const vieses = genoma.vieses;
  const entradaN = camadas[0];

  let atual = new Float64Array(maiorCamada);
  let proximo = new Float64Array(maiorCamada);
  const bufferA = atual;
  const bufferB = proximo;

  // Os buffers têm o tamanho da MAIOR camada (8), mas a saída tem só
  // camadas[última] valores (3). Sem limitar, escolherAcao leria lixo depois
  // do índice 2. As visões são criadas uma vez (nada de lixo por tick).
  const nSaida = camadas[quantidadeCamadas - 1];
  const visaoA = bufferA.subarray(0, nSaida);
  const visaoB = bufferB.subarray(0, nSaida);

  return function executar(entrada) {
    for (let i = 0; i < entradaN; i++) atual[i] = entrada[i];

    for (let l = 0; l < quantidadeCamadas - 1; l++) {
      const nEntrada = camadas[l];
      const nSaida = camadas[l + 1];
      const pesosL = pesos[l];
      const viesesL = vieses[l];
      const ultima = l === quantidadeCamadas - 2;

      for (let j = 0; j < nSaida; j++) {
        let soma = viesesL[j];
        const base = j * nEntrada;
        for (let i = 0; i < nEntrada; i++) soma += pesosL[base + i] * atual[i];
        // camada oculta ativa; camada de saída fica linear para o argmax
        proximo[j] = ultima ? soma : Math.tanh(soma);
      }

      const troca = atual;
      atual = proximo;
      proximo = troca;
    }

    return atual === bufferA ? visaoA : visaoB;
  };
}

/**
 * Índice do maior valor (a ação escolhida).
 * @param {ArrayLike<number>} valores
 */
function escolherAcao(valores) {
  let melhor = 0;
  for (let i = 1; i < valores.length; i++) {
    if (valores[i] > valores[melhor]) melhor = i;
  }
  return melhor;
}

/**
 * Como criarExecutor, mas expõe a ATIVAÇÃO DE CADA CAMADA — o inspetor de
 * cérebro da F3 precisa ver as camadas escondidas, não só a saída.
 *
 * A aritmética é idêntica a criarExecutor (mesma ordem de operações), então os
 * resultados batem bit a bit — garantido pelo teste de equivalência em
 * testes/treino.test.js.
 *
 * Buffers são reaproveitados: passe os seus (um Float64Array por camada) e
 * leia depois; sem argumento, o executor cria e guarda os dele.
 *
 * @param {{arquitetura: number[], pesos: Float64Array[], vieses: Float64Array[]}} genoma
 * @param {Float64Array[]} [buffers]
 * @returns {{executar: (entrada: ArrayLike<number>) => Float64Array, buffers: Float64Array[]}}
 */
function criarExecutorComCamadas(genoma, buffers) {
  const camadas = genoma.arquitetura;
  const camadasBuffers = buffers ?? camadas.map((n) => new Float64Array(n));
  const maiorCamada = Math.max(...camadas);
  const pesos = genoma.pesos;
  const vieses = genoma.vieses;
  const entradaN = camadas[0];

  let atual = new Float64Array(maiorCamada);
  let proximo = new Float64Array(maiorCamada);

  function executar(entrada) {
    for (let i = 0; i < entradaN; i++) atual[i] = entrada[i];
    for (let i = 0; i < entradaN; i++) camadasBuffers[0][i] = atual[i];

    for (let l = 0; l < camadas.length - 1; l++) {
      const nEntrada = camadas[l];
      const nSaida = camadas[l + 1];
      const pesosL = pesos[l];
      const viesesL = vieses[l];
      const ultima = l === camadas.length - 2;

      for (let j = 0; j < nSaida; j++) {
        let soma = viesesL[j];
        const base = j * nEntrada;
        for (let i = 0; i < nEntrada; i++) soma += pesosL[base + i] * atual[i];
        proximo[j] = ultima ? soma : Math.tanh(soma);
      }

      for (let i = 0; i < nSaida; i++) camadasBuffers[l + 1][i] = proximo[i];

      const troca = atual;
      atual = proximo;
      proximo = troca;
    }

    return camadasBuffers[camadas.length - 1];
  }

  return { executar, buffers: camadasBuffers };
}

// ===== src/core/genoma.js (empacotado; não editar aqui — editar no original) =====
// src/core/genoma.js
// Criar, clonar, cruzar, mutar e (de)serializar genomas.
// Genoma = a "rede neural" + metadados. O formato é o contrato do projeto.


const VERSAO_FORMATO = 2;
// Arquitetura da versao 1 (6 sensores, antes do modo chefe): genomas antigos
// são migrados por padding de zeros na camada de entrada (ver deJson).
const ARQUITETURA_V1 = [6, 8, 3];

/**
 * Cria um genoma com pesos aleatórios.
 * @param {number[]} arquitetura ex.: [7, 8, 3]
 * @param {() => number} rng
 * @param {string} [ativacao]
 */
function criarGenoma(arquitetura, rng, ativacao = 'tanh') {
  const pesos = [];
  const vieses = [];

  for (let l = 0; l < arquitetura.length - 1; l++) {
    const nEntrada = arquitetura[l];
    const nSaida = arquitetura[l + 1];
    const camada = new Float64Array(nSaida * nEntrada);
    for (let k = 0; k < camada.length; k++) camada[k] = normal(rng) * GENETICA.sigmaInicial;
    pesos.push(camada);

    const bias = new Float64Array(nSaida);
    for (let k = 0; k < nSaida; k++) bias[k] = normal(rng) * GENETICA.sigmaInicial;
    vieses.push(bias);
  }

  return { versao: VERSAO_FORMATO, arquitetura: [...arquitetura], ativacao, pesos, vieses };
}

/** Cópia profunda (os buffers não são compartilhados). */
function clonarGenoma(genoma) {
  return {
    versao: genoma.versao,
    arquitetura: [...genoma.arquitetura],
    ativacao: genoma.ativacao,
    pesos: genoma.pesos.map((p) => Float64Array.from(p)),
    vieses: genoma.vieses.map((v) => Float64Array.from(v)),
  };
}

/**
 * Crossover uniforme: cada peso vem de um dos pais, no cara-ou-coroa.
 * @returns {object} novo genoma
 */
function cruzarGenomas(paiA, paiB, rng) {
  const filho = clonarGenoma(paiA);
  for (let l = 0; l < filho.pesos.length; l++) {
    const pesos = filho.pesos[l];
    const vieses = filho.vieses[l];
    for (let k = 0; k < pesos.length; k++) {
      if (rng() < 0.5) pesos[k] = paiB.pesos[l][k];
    }
    for (let k = 0; k < vieses.length; k++) {
      if (rng() < 0.5) vieses[k] = paiB.vieses[l][k];
    }
  }
  return filho;
}

/**
 * Mutação gaussiana. Muta o genoma NO LUGAR (mutar em cópia é desperdício).
 * @param {object} genoma
 * @param {() => number} rng
 * @param {object} [opcoes]
 */
function mutarGenoma(genoma, rng, opcoes = {}) {
  const taxa = opcoes.taxaMutacao ?? GENETICA.taxaMutacao;
  const sigma = opcoes.sigmaMutacao ?? GENETICA.sigmaMutacao;
  const chanceReset = opcoes.chanceReset ?? GENETICA.chanceReset;
  const sigmaInicial = opcoes.sigmaInicial ?? GENETICA.sigmaInicial;

  for (const camada of genoma.pesos) {
    for (let k = 0; k < camada.length; k++) {
      if (rng() >= taxa) continue;
      camada[k] = rng() < chanceReset ? normal(rng) * sigmaInicial : camada[k] + normal(rng) * sigma;
    }
  }
  for (const camada of genoma.vieses) {
    for (let k = 0; k < camada.length; k++) {
      if (rng() >= taxa) continue;
      camada[k] = rng() < chanceReset ? normal(rng) * sigmaInicial : camada[k] + normal(rng) * sigma;
    }
  }
  return genoma;
}

/** Converte para JSON "puro" (Float64Array não sobrevive a JSON.stringify). */
function paraJson(genoma, meta = {}) {
  return {
    versao: genoma.versao,
    arquitetura: [...genoma.arquitetura],
    ativacao: genoma.ativacao,
    pesos: genoma.pesos.map((p) => Array.from(p)),
    vieses: genoma.vieses.map((v) => Array.from(v)),
    meta,
  };
}

/**
 * Lê JSON e valida o contrato. Lança erro se estiver corrompido.
 *
 * Valida ESTRUTURA e VALORES: edição à mão do JSON é permitida pelo projeto,
 * então um peso `null`/string/NaN ou arquitetura quebrada precisa falhar
 * aqui (erro claro, modo solo de reserva) em vez de virar NaN silencioso na
 * rede que o bot usaria. Arquiteturas diferentes da atual continuam aceitas
 * aqui (deJson é genérico; a clássica [6,8,3] da v1 é migrada — ver abaixo);
 * quem exige REDE.camadas é o ponto de uso.
 */
function deJson(obj) {
  if (!obj || typeof obj !== 'object') throw new Error('Genoma inválido: não é um objeto.');
  if (obj.versao !== 1 && obj.versao !== VERSAO_FORMATO) {
    throw new Error(`Versão de genoma não suportada: ${obj.versao}`);
  }
  if (!Array.isArray(obj.arquitetura) || obj.arquitetura.length < 2) {
    throw new Error('Genoma inválido: arquitetura ausente.');
  }
  for (const n of obj.arquitetura) {
    if (!Number.isInteger(n) || n <= 0) {
      throw new Error(`Genoma inválido: tamanho de camada não é inteiro positivo (${n}).`);
    }
  }
  if (obj.ativacao !== undefined && obj.ativacao !== 'tanh') {
    throw new Error(`Genoma inválido: ativação não suportada (${obj.ativacao}).`);
  }
  if (!Array.isArray(obj.pesos) || !Array.isArray(obj.vieses)) {
    throw new Error('Genoma inválido: pesos/vieses ausentes.');
  }
  if (obj.pesos.length !== obj.arquitetura.length - 1) {
    throw new Error('Genoma inválido: número de camadas de pesos não bate com a arquitetura.');
  }
  if (obj.vieses.length !== obj.arquitetura.length - 1) {
    throw new Error('Genoma inválido: número de camadas de vieses não bate com a arquitetura.');
  }

  const pesos = [];
  const vieses = [];
  for (let l = 0; l < obj.arquitetura.length - 1; l++) {
    const esperadoPesos = obj.arquitetura[l] * obj.arquitetura[l + 1];
    const esperadoVieses = obj.arquitetura[l + 1];
    const camadaPesos = obj.pesos[l];
    const camadaVieses = obj.vieses[l];
    if (!camadaPesos || typeof camadaPesos.length !== 'number' || camadaPesos.length !== esperadoPesos) {
      throw new Error(`Genoma inválido: camada ${l} tem ${camadaPesos?.length} pesos, esperado ${esperadoPesos}.`);
    }
    if (!camadaVieses || typeof camadaVieses.length !== 'number' || camadaVieses.length !== esperadoVieses) {
      throw new Error(`Genoma inválido: camada ${l} tem ${camadaVieses?.length} vieses, esperado ${esperadoVieses}.`);
    }
    for (const v of camadaPesos) {
      if (typeof v !== 'number' || !Number.isFinite(v)) {
        throw new Error(`Genoma inválido: peso não é número finito (${v}).`);
      }
    }
    for (const v of camadaVieses) {
      if (typeof v !== 'number' || !Number.isFinite(v)) {
        throw new Error(`Genoma inválido: viés não é número finito (${v}).`);
      }
    }
    pesos.push(Float64Array.from(camadaPesos));
    vieses.push(Float64Array.from(camadaVieses));
  }

  // Migração versao 1 → 2: a rede ganhou o 7º sensor (distância do chefão).
  // Os pesos da 1ª camada crescem uma coluna por neurônio oculto, preenchida
  // com ZERO: a rede antiga simplesmente ignora o sensor novo. Como fora do
  // modo chefe esse sensor é constante (1), o comportamento em clássico/
  // corrida fica BIT A BIT idêntico — os campeões salvos não precisam
  // retreinar. Arquiteturas genéricas da v1 (ex.: [4,2] de teste) não migram.
  const ehV1Classica =
    obj.versao === 1 &&
    obj.arquitetura.length === ARQUITETURA_V1.length &&
    obj.arquitetura.every((n, i) => n === ARQUITETURA_V1[i]) &&
    REDE.camadas[0] === 7;
  if (ehV1Classica) {
    const [nEntrada, nOculta] = ARQUITETURA_V1;
    const antiga = pesos[0];
    const nova = new Float64Array(nOculta * REDE.camadas[0]); // nasce zerada
    for (let j = 0; j < nOculta; j++) {
      for (let i = 0; i < nEntrada; i++) nova[j * REDE.camadas[0] + i] = antiga[j * nEntrada + i];
    }
    pesos[0] = nova;
    return {
      versao: VERSAO_FORMATO,
      arquitetura: [...REDE.camadas],
      ativacao: obj.ativacao ?? 'tanh',
      pesos,
      vieses,
    };
  }

  return {
    versao: obj.versao,
    arquitetura: [...obj.arquitetura],
    ativacao: obj.ativacao ?? 'tanh',
    pesos,
    vieses,
  };
}

// ===== src/core/mundo.js (empacotado; não editar aqui — editar no original) =====
// src/core/mundo.js
// O AMBIENTE. Esta é a peça mais importante do projeto.
//
// Contrato (não mude sem atualizar docs/ESPECIFICACAO-AMBIENTE.md):
//   criarMundo(seed)              -> estado inicial
//   lerSensores(mundo, buffer)    -> preenche buffer com N números em [0,1]
//   passo(mundo, acao)            -> avança 1 tick lógico (1/60 s)
//   estadoFinal(mundo)            -> resumo do episódio
//
// Nada aqui desenha. Render é outro módulo (F3). Isso é o que torna o treino rápido.


const DT = 1 / JOGO.ticksPorSegundo;
const FAIXA_VELOCIDADE = JOGO.velocidadeMaxima - JOGO.velocidadeInicial;

/** Ações possíveis (índices = saídas da rede). */
const ACAO = { NADA: 0, PULAR: 1, AGACHAR: 2 };

/**
 * Registra um evento sonoro do tick atual. Só o jogo humano drena a lista
 * (src/audio.js toca); treino/avaliação ignoram — não afeta fitness nem
 * determinismo (é um log de saída, nunca lido pela simulação).
 */
function emitir(mundo, nome) {
  mundo.eventos.push(nome);
}

/**
 * Drena os eventos sonoros acumulados desde a última chamada (o jogo humano
 * toca; headless nunca chama). Zera a lista para não crescer sem limite.
 */
function drenarEventos(mundo) {
  const eventos = mundo.eventos;
  if (eventos.length === 0) return eventos;
  mundo.eventos = [];
  return eventos;
}

/** Tipos de obstáculo. MOEDA, ESCUDO, IMA e OBJETO são itens (não matam). */
const TIPO = {
  CACTO: 'cacto',
  PASSARO: 'passaro',
  MOEDA: 'moeda',
  ESCUDO: 'escudo',
  IMA: 'ima',
  BURACO: 'buraco',
  PAREDE: 'parede',
  OBJETO: 'objeto', // modo chefe: arremessável no chefão ao encostar
};

/** Item coletável (não é obstáculo perigoso). */
function ehItem(tipo) {
  return tipo === TIPO.MOEDA || tipo === TIPO.ESCUDO || tipo === TIPO.IMA || tipo === TIPO.OBJETO;
}

/** Hitboxes dos objetos arremessáveis do modo chefe (variante → caixa). */
const VARIANTES_OBJETO = {
  pedra: { largura: 28, altura: 26 },
  lata: { largura: 24, altura: 32 },
  caixa: { largura: 28, altura: 28 },
  tronco: { largura: 42, altura: 28 },
};

const VARIANTES_CACTO = [
  { largura: 17, altura: 35 },
  { largura: 25, altura: 50 },
  // caixa do cacto grande: mesma proporção do sprite duplo (86x100),
  // para a textura encaixar sem cortar. Cabe no pulo (≈100 px de apogeu).
  { largura: 56, altura: 65 },
];

/** Pássaros voam em uma altura fixa: atingem o dino em pé, passam se agachar. */
const VARIANTES_PASSARO = [
  { largura: JOGO.passaroLargura, altura: JOGO.passaroAltura, y: JOGO.passaroY },
];

/** Moedas aparecem em "arco" acima do chão e dão bônus ao serem coletadas. */
const VARIANTES_MOEDA = [
  { largura: 16, altura: 16 },
];

/** Buracos no chão: não pulou → cai e morre. Largura = 1.5x o dino. */
const VARIANTES_BURACO = [{ largura: Math.round(MUNDO.dinoLargura * 1.5) }];

/** Paredes altas: exigem pulo duplo (o pulo simples sobe ~100 px). */
const VARIANTES_PAREDE = [{ largura: PAREDE.largura, altura: PAREDE.altura }];

/**
 * Cria um mundo novo e determinístico.
 * @param {number} seed
 * @param {object} [opcoes] { velocidadeMaxima, maxTicks, tipos }
 */
function criarMundo(seed, opcoes = {}) {
  const rng = criarSorteio(seed);
  const mundo = {
    seed,
    rng,
    // stream próprio das moedas: elas nascem independentes dos obstáculos,
    // sem deslocar o sorteio do curso (mesma seed => mesmo cenário)
    rngMoeda: criarSorteio(seed + 101),
    // stream próprio dos objetos do modo chefe (mesma ideia das moedas)
    rngObjeto: criarSorteio(seed + 202),
    // stream próprio de escudo/ímã: independem dos obstáculos (como as moedas)
    rngItem: criarSorteio(seed + 303),
    tick: 0,
    velocidade: JOGO.velocidadeInicial,
    velocidadeBase: JOGO.velocidadeInicial, // sem os impulsos da corrida
    impulsos: [], // corrida: [{ px, ticks }] que alteram a velocidade
    limiteExtraAte: -1, // corrida: tick até quando o teto é o do boost (1200)
    distancia: 0,
    obstaculos: [],
    obstaculosPassados: 0,
    vivo: true,
    acabou: false, // corrida: chegou na meta
    venceu: false, // corrida: chegou primeiro/chegou
    dino: { x: MUNDO.dinoX, y: MUNDO.chaoY, vy: 0, noChao: true, agachado: false, caindo: false, pulos: 0, acaoAnterior: 0 },
    faltaSpawn: MUNDO.largura * 0.5,
    faltaSpawnMoeda: MUNDO.largura * 0.5, // distância até a próxima moeda
    faltaSpawnItem: MUNDO.largura * 0.5, // distância até o 1º sorteio de escudo/ímã
    moedasPegadas: 0,
    tickUltimoBuraco: -100000, // controla o intervalo mínimo entre buracos
    tickUltimaParede: -100000, // controla o intervalo mínimo entre paredes
    // ---------- ganchos da tela de depuração (debug.html) ----------
    forcarProximo: null, // tipo do próximo obstáculo (null = sorteio normal)
    cicloFixo: null, // 0 = dia, 1 = noite, null = ciclo automático
    pulosInfinitos: false, // libera o 2º pulo mais de uma vez (só no debug)
    ciclo: { noite: false },
    // 'superficie' | 'caverna' (caverna inclui a subida de volta)
    modo: 'superficie',
    caverna: { visivel: false, ticksRestantes: 0, subindo: 0, entradaArmadilha: false, fade: 0 },
    cameraY: 0, // deslocamento vertical da câmera (desce na caverna)
    gracioso: 0, // ticks de invulnerabilidade (saída da caverna / escudo quebrado)
    // modo chefe: só existe com opcoes.chefe (null nos outros modos)
    chefao: opcoes.chefe
      ? {
          vida: CHEFE.vida,
          distanciaPx: CHEFE.distanciaInicialPx, // vão entre o chefão e o dino
          batidas: 0, // batidas em obstáculo (5 = devorado)
          danoTotal: 0,
          ultimoDanoTick: -100000, // quando levou o último arremesso (animação)
          fimTick: -1, // tick do fim (morte dele ou devoração)
          devorado: false,
        }
      : null,
    projeteis: [], // voo visual dos objetos arremessados (dano aplica na coleta)
    escudo: null, // { desdeTick } enquanto o dino carrega o escudo (absorve 1 batida)
    escudoPopTick: -1, // tick em que o escudo quebrou (animação de pop no render)
    eventos: [], // eventos sonoros do passo (o jogo drena p/ SFX; headless ignora)
    ima: null, // { desdeTick } enquanto o ímã está ativo (dura IMA.duracaoSegundos)
    config: {
      velocidadeMaxima: opcoes.velocidadeMaxima ?? JOGO.velocidadeMaxima,
      // a corrida é longa (65k px): teto próprio de episódio
      maxTicks:
        opcoes.maxTicks ?? ((opcoes.chefe ?? false) ? CHEFE.maxTicks : (opcoes.corrida ?? false) ? CORRIDA.maxTicks : JOGO.maxTicks),
      tipos: opcoes.tipos ?? [TIPO.CACTO],
      corrida: opcoes.corrida ?? false, // regras da corrida (modo VS)
      chefe: opcoes.chefe ?? false, // modo chefe perseguidor (sapo atrás do dino)
      puloDuplo: opcoes.puloDuplo ?? false, // 2º pulo no ar (ligado em todos os modos de jogo)
      // muro só nasce se der para pagar o pulo duplo (moedas no spawn). Fica
      // DESLIGADO no treino: todos os genomas precisam enfrentar o mesmo
      // cenário, e o saldo de moedas muda de indivíduo para indivíduo.
      paredeExigeMoedas: opcoes.paredeExigeMoedas ?? false,
      // ciclo dia/noite é só visual (nenhum sensor/física lê): o treino
      // headless passa ciclo:false e o render força 1 atualização por frame.
      ciclo: opcoes.ciclo ?? true,
    },
  };
  return mundo;
}

/** Altura atual da hitbox do dino. */
function alturaDino(dino) {
  return dino.agachado ? MUNDO.dinoAlturaAgachado : MUNDO.dinoAltura;
}

/**
 * Sobreposição da caixa do dino (escalares pré-calculados no passo) com a de
 * um obstáculo, SEM alocar objetos por tick. A aritmética é exatamente a das
 * antigas caixaDino/caixaObstaculo/sobrepoe — inclusive a assimetria do `y`
 * (obstáculo com `y` próprio NÃO soma a margem no topo) — então o resultado
 * é bit a bit o mesmo; só muda onde a conta é feita.
 */
function sobrepoeDino(dinoEsq, dinoDir, dinoCima, dinoBaixo, obs, margem) {
  const obsEsq = obs.x + margem;
  if (!(dinoEsq < obsEsq + (obs.largura - 2 * margem) && dinoDir > obsEsq)) return false;
  const obsCima = obs.y !== undefined ? obs.y : MUNDO.chaoY - obs.altura + margem;
  const obsBaixo = obsCima + (obs.altura - 2 * margem);
  return dinoCima < obsBaixo && dinoBaixo > obsCima;
}

/** O próximo obstáculo PERIGOSO à frente do dino (cacto ou pássaro).
 * Moedas e escudos são ignorados: não matam, só dão bônus ao serem coletados.
 * Na caverna não existe obstáculo perigoso: a rede vê o caminho livre. */
function proximoObstaculo(mundo) {
  if (mundo.modo !== 'superficie') return null;
  let melhor = null;
  for (const obs of mundo.obstaculos) {
    if (ehItem(obs.tipo)) continue; // item não é obstáculo perigoso
    if (obs.x + obs.largura <= mundo.dino.x) continue; // já passou
    if (!melhor || obs.x < melhor.x) melhor = obs;
  }
  return melhor;
}

/**
 * Atualiza o ciclo dia/noite baseado no tick do mundo.
 * `mundo.ciclo.t` vai de 0 (dia cheio) a 1 (noite cheia), com transição
 * linear de CICLO.transicaoSegundos nas trocas — o render usa o t para
 * misturar as cores em vez de trocar bruscamente.
 */
function atualizarCiclo(mundo) {
  // depuração: ciclo congelado a pedido (0 = dia, 1 = noite)
  if (mundo.cicloFixo !== null && mundo.cicloFixo !== undefined) {
    mundo.ciclo.t = mundo.cicloFixo;
    mundo.ciclo.noite = mundo.cicloFixo >= 0.5;
    return;
  }
  const segundos = mundo.tick / JOGO.ticksPorSegundo;
  const dia = CICLO.duracaoDiaSegundos;
  const total = dia + CICLO.duracaoNoiteSegundos;
  const posicao = segundos % total;
  const tr = CICLO.transicaoSegundos;

  let t;
  if (posicao < dia - tr) t = 0; // dia cheio
  else if (posicao < dia) t = (posicao - (dia - tr)) / tr; // anoitecendo
  else if (posicao < total - tr) t = 1; // noite cheia
  else t = 1 - (posicao - (total - tr)) / tr; // amanhecendo

  mundo.ciclo.t = t;
  mundo.ciclo.noite = t >= 0.5;
}

/** Retorna true se está noite no mundo. */
function estaNoite(mundo) {
  return mundo.ciclo.noite;
}

/**
 * Preenche `buffer` com os sensores normalizados em [0,1].
 * Ordem fixa — a rede depende dela. Se mudar, mude a arquitetura e retreine.
 *   0) distância X até o próximo obstáculo
 *   1) largura do obstáculo
 *   2) altura do obstáculo
 *   3) velocidade do jogo
 *   4) tipo do obstáculo (0 = cacto/caverna/parede, 0.5 = buraco-armadilha, 1 = pássaro)
 *   5) dino no ar? (0 = no chão, 1 = no ar)
 *   6) distância do chefão (0 = colado, 1 = longe/sem chefão) — 7º sensor,
 *      só varia no modo chefe; nos outros modos é a constante 1
 */
function lerSensores(mundo, buffer) {
  const obs = proximoObstaculo(mundo);
  const dino = mundo.dino;

  const bordaDino = dino.x + MUNDO.dinoLargura;

  if (obs) {
    // constantes em variáveis locais: lookups repetidos por tick fora do caminho quente
    const maxDistancia = SENSORES.maxDistancia;
    const maxLargura = SENSORES.maxLargura;
    const maxAltura = SENSORES.maxAltura;
    buffer[0] = limitar((obs.x - bordaDino) / maxDistancia, 0, 1);
    buffer[1] = limitar(obs.largura / maxLargura, 0, 1);
    buffer[2] = limitar(obs.altura / maxAltura, 0, 1);
    buffer[4] = obs.tipo === TIPO.PASSARO ? 1 : obs.armadilha ? 0.5 : 0;
  } else {
    buffer[0] = 1;
    buffer[1] = 0;
    buffer[2] = 0;
    buffer[4] = 0;
  }

  buffer[3] = limitar((mundo.velocidade - JOGO.velocidadeInicial) / FAIXA_VELOCIDADE, 0, 1);
  buffer[5] = dino.noChao ? 0 : 1;
  // 7º sensor: quão perto o chefão está (atrás). Sem chefão = longe (1) —
  // constante nos modos clássico/corrida, para genomas migrados não mudarem.
  buffer[6] = mundo.chefao ? limitar(mundo.chefao.distanciaPx / CHEFE.distanciaMaxPx, 0, 1) : 1;

  return buffer;
}

function limitar(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function sortearCacto(rng) {
  const v = VARIANTES_CACTO[inteiro(rng, 0, VARIANTES_CACTO.length - 1)];
  return { tipo: TIPO.CACTO, x: MUNDO.largura + JOGO.margemSpawnPx, largura: v.largura, altura: v.altura };
}

function sortearPassaro(rng) {
  const v = VARIANTES_PASSARO[0];
  return {
    tipo: TIPO.PASSARO,
    x: MUNDO.largura + JOGO.margemSpawnPx,
    largura: v.largura,
    altura: v.altura,
    y: v.y,
  };
}

function sortearMoeda(rng) {
  const v = VARIANTES_MOEDA[0];
  // Moeda nasce fora da tela, em um "arco" acima do chão (altura variável)
  const y = MUNDO.chaoY - 40 - Math.floor(rng() * 40);
  return {
    tipo: TIPO.MOEDA,
    x: MUNDO.largura + JOGO.margemSpawnPx,
    largura: v.largura,
    altura: v.altura,
    y,
    pegada: false,
  };
}

function sortearEscudo() {
  // Altura fixa: o topo do item sempre cruza a hitbox do dino correndo, para
  // a coleta não depender de um pulo que a rede (que não vê o item) não daria.
  return {
    tipo: TIPO.ESCUDO,
    x: MUNDO.largura + JOGO.margemSpawnPx,
    largura: ESCUDO.largura,
    altura: ESCUDO.altura,
    y: MUNDO.chaoY - ESCUDO.alturaSobreChao,
    pegada: false,
  };
}

function sortearIma() {
  // Menor que o escudo e na altura de moeda: cruza a hitbox do dino correndo.
  return {
    tipo: TIPO.IMA,
    x: MUNDO.largura + JOGO.margemSpawnPx,
    largura: IMA.largura,
    altura: IMA.altura,
    y: MUNDO.chaoY - IMA.alturaSobreChao,
    pegada: false,
  };
}

/**
 * Objeto arremessável do modo chefe: nasce no chão, cruzando a hitbox do dino
 * correndo (a coleta não depende de pulo que a rede não daria ao acaso).
 * A variante sai do stream próprio (rngObjeto) para não deslocar o curso.
 */
function sortearObjeto(rng) {
  const r = rng();
  let variante = 'pedra';
  let acumulado = 0;
  for (const nome of Object.keys(VARIANTES_OBJETO)) {
    acumulado += CHEFE.chances[nome] ?? 0;
    if (r < acumulado) {
      variante = nome;
      break;
    }
  }
  const v = VARIANTES_OBJETO[variante];
  return {
    tipo: TIPO.OBJETO,
    variante,
    x: MUNDO.largura + JOGO.margemSpawnPx,
    largura: v.largura,
    altura: v.altura,
    y: MUNDO.chaoY - v.altura - 2,
    pegada: false,
  };
}

function sortearBuraco(rng) {
  const v = VARIANTES_BURACO[inteiro(rng, 0, VARIANTES_BURACO.length - 1)];
  // altura 0: o buraco não é uma caixa no ar, é um vão no chão.
  // armadilha: em vez de caverna, a queda mata (o `!` em cima avisa).
  return {
    tipo: TIPO.BURACO,
    x: MUNDO.largura + JOGO.margemSpawnPx,
    largura: v.largura,
    altura: 0,
    armadilha: rng() < JOGO.chanceArmadilha,
  };
}

function sortearParede(rng) {
  const v = VARIANTES_PAREDE[inteiro(rng, 0, VARIANTES_PAREDE.length - 1)];
  return {
    tipo: TIPO.PAREDE,
    x: MUNDO.largura + JOGO.margemSpawnPx,
    largura: v.largura,
    altura: v.altura,
    // qual formação de pedra desenhar (ANIMACAO.pedra) — sorteada no spawn
    // para ser estável enquanto o muro rola (o render não tem RNG)
    variante: inteiro(rng, 0, PAREDE.variantes - 1),
  };
}

function sortearObstaculo(mundo) {
  // depuração: força o próximo tipo pedido pela tela de debug
  if (mundo.forcarProximo) {
    const tipo = mundo.forcarProximo;
    mundo.forcarProximo = null;
    if (tipo === TIPO.PAREDE) return sortearParede(mundo.rng);
    if (tipo === TIPO.PASSARO) return sortearPassaro(mundo.rng);
    if (tipo === TIPO.MOEDA) return sortearMoeda(mundo.rng);
    if (tipo === TIPO.ESCUDO) return sortearEscudo();
    if (tipo === TIPO.IMA) return sortearIma();
    if (tipo === TIPO.BURACO) return sortearBuraco(mundo.rng);
    return sortearCacto(mundo.rng);
  }

  // Modo chefe: o arremessável ocupa o SLOT do obstáculo (nunca nasce em
  // cima de um obstáculo). O sorteio sai do stream próprio dos objetos.
  if (mundo.config.chefe && mundo.rngObjeto() < CHEFE.chanceObjeto) {
    return sortearObjeto(mundo.rngObjeto);
  }

  // A moeda saiu daqui: ela nasce no stream próprio (passo(), seção 4b).
  const r = mundo.rng();
  if (r < JOGO.passaroChance) return sortearPassaro(mundo.rng);

  // buracos têm intervalo mínimo (em segundos, vira px pela velocidade):
  // se ainda não passou, o sorteio cai no cacto
  const limiteBuraco = JOGO.passaroChance;
  if (r < limiteBuraco + JOGO.buracoChance) {
    // No modo chefe não tem buraco nem caverna (decisão do dono): a fuga é
    // só pular/agachar, com o sapo no encalço. A sobra vira cacto.
    if (mundo.config.chefe) return sortearCacto(mundo.rng);
    const intervalo = JOGO.buracoIntervaloMinimoSegundos * JOGO.ticksPorSegundo;
    if (mundo.tick - mundo.tickUltimoBuraco >= intervalo) {
      mundo.tickUltimoBuraco = mundo.tick;
      return sortearBuraco(mundo.rng);
    }
    return sortearCacto(mundo.rng);
  }

  // paredes também têm intervalo mínimo: duas seguidas seriam injustas
  // (o dino precisaria de dois pulos duplos sem tocar o chão). No jogo, a
  // parede só nasce se o dino tiver moedas para pagar o pulo duplo.
  const limiteParede = limiteBuraco + JOGO.buracoChance;
  if (r < limiteParede + PAREDE.chance) {
    const intervalo = PAREDE.intervaloMinimoSegundos * JOGO.ticksPorSegundo;
    const temMoedas = !mundo.config.paredeExigeMoedas || mundo.moedasPegadas >= MUNDO.custoPuloDuplo;
    if (temMoedas && mundo.tick - mundo.tickUltimaParede >= intervalo) {
      mundo.tickUltimaParede = mundo.tick;
      return sortearParede(mundo.rng);
    }
    // a "sobra" da parede não vira item: mantém o sorteio previsível
    return sortearCacto(mundo.rng);
  }

  // Escudo e ímã saíram daqui: nascem no stream próprio (passo(), seção 4c),
  // com realocação para fora de obstáculos — como as moedas.
  return sortearCacto(mundo.rng);
}

function espacoAteProximoObstaculo(mundo) {
  const segundos = entre(mundo.rng, JOGO.espacoMinSegundos, JOGO.espacoMaxSegundos);
  return Math.max(JOGO.espacoMinimoPx, segundos * mundo.velocidade);
}

/**
 * Caixa do item × caixa do obstáculo. Buraco é um vão no chão (altura 0):
 * para ele só a horizontal importa — item flutuando sobre o vão também sai.
 */
function sobrepoeItem(item, obs) {
  if (!(item.x < obs.x + obs.largura && item.x + item.largura > obs.x)) return false;
  if (obs.tipo === TIPO.BURACO) return true;
  const obsCima = obs.y !== undefined ? obs.y : MUNDO.chaoY - obs.altura;
  const itemCima = item.y !== undefined ? item.y : MUNDO.chaoY - item.altura;
  return itemCima < obsCima + obs.altura && itemCima + item.altura > obsCima;
}

/**
 * Item que nasceria dentro de um obstáculo sólido é empurrado para a DIREITA
 * dele (+ folga), mais para fora da tela — nunca para a esquerda, para não
 * encurtar o tempo de reação do dino. Repete enquanto cair em outro obstáculo
 * (o espaçamento mínimo de 150 px garante a saída; o teto é só segurança).
 */
function realocarItem(mundo, item) {
  for (let tentativa = 0; tentativa < 16; tentativa++) {
    let empurrou = false;
    for (const obs of mundo.obstaculos) {
      if (ehItem(obs.tipo)) continue;
      if (!sobrepoeItem(item, obs)) continue;
      item.x = obs.x + obs.largura + ITENS.folgaPx;
      empurrou = true;
      break; // reconfere do início: pode ter caído no próximo obstáculo
    }
    if (!empurrou) break;
  }
}

/** Obstáculo nascido sobre um item que esperava fora da tela: empurra o item. */
function afastarItensDoObstaculo(mundo, obs) {
  if (ehItem(obs.tipo)) return;
  for (const item of mundo.obstaculos) {
    if (!ehItem(item.tipo) || item.pegada) continue;
    if (sobrepoeItem(item, obs)) realocarItem(mundo, item);
  }
}

/** Distância até a próxima moeda (o ímã encurta: mais moedas no caminho). */
function intervaloMoeda(mundo) {
  const comIma = mundo.ima !== null;
  const min = comIma ? MOEDA.intervaloMinComIma : MOEDA.intervaloMinSegundos;
  const max = comIma ? MOEDA.intervaloMaxComIma : MOEDA.intervaloMaxSegundos;
  return entre(mundo.rngMoeda, min, max) * mundo.velocidade;
}

/**
 * O ímã puxa as moedas para o dino. Determinístico (sem RNG, só sqrt):
 * cada moeda dentro do raio anda até IMA.velocidade por tick na direção do
 * centro do dino. Andar no máximo `dist` evita passar reto pela moeda.
 */
function atrairMoedas(mundo) {
  const dino = mundo.dino;
  const alvoX = dino.x + MUNDO.dinoLargura / 2;
  const alvoY = dino.y - alturaDino(dino) / 2;
  const porTick = IMA.velocidade / JOGO.ticksPorSegundo;
  for (const obs of mundo.obstaculos) {
    if (obs.tipo !== TIPO.MOEDA || obs.pegada) continue;
    const dx = alvoX - (obs.x + obs.largura / 2);
    const dy = alvoY - (obs.y + obs.altura / 2);
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist > IMA.raio || dist < 0.0001) continue;
    const passoAtracao = Math.min(dist, porTick);
    obs.x += (dx / dist) * passoAtracao;
    obs.y += (dy / dist) * passoAtracao;
  }
}

/**
 * Avança o mundo em 1 tick lógico.
 * @param {object} mundo
 * @param {number} acao 0 = nada, 1 = pular, 2 = agachar
 */
function passo(mundo, acao) {
  if (!mundo.vivo) {
    // devorado pelo chefão: o relógio continua por devorarAnimTicks para a
    // animação da língua tocar inteira ANTES do fim de jogo (o treino para
    // no !vivo de qualquer forma; só o jogo humano dirige esses ticks)
    const chefao = mundo.chefao;
    if (chefao?.devorado && mundo.tick - chefao.fimTick < CHEFE.devorarAnimTicks) {
      mundo.tick++;
      if (mundo.config.ciclo) atualizarCiclo(mundo);
    }
    return mundo;
  }
  if (mundo.acabou) return mundo; // corrida terminou (chegou na meta)

  mundo.tick++;

  // o ímã tem prazo: some sozinho depois de IMA.duracaoSegundos
  if (mundo.ima && mundo.tick - mundo.ima.desdeTick >= IMA.duracaoSegundos * JOGO.ticksPorSegundo) {
    mundo.ima = null;
  }

  // ciclo dia/noite (só visual; mundos headless desligam — ver config.ciclo)
  if (mundo.config.ciclo) atualizarCiclo(mundo);

  // 1) velocidade (acelera até o teto). Na corrida soma os impulsos
  // (moedas aceleram, batidas desaceleram) sem contaminar a base.
  mundo.velocidadeBase = Math.min(
    mundo.config.velocidadeMaxima,
    mundo.velocidadeBase + JOGO.aceleracao * DT,
  );
  let bonus = 0;
  if (mundo.impulsos.length > 0) {
    // compactação in-place (sem array/closure novos por tick). A ordem é a
    // mesma do filter antigo: TODOS somam o bônus, inclusive os que expiram.
    let escrita = 0;
    for (let i = 0; i < mundo.impulsos.length; i++) {
      const imp = mundo.impulsos[i];
      bonus += imp.px;
      imp.ticks--;
      if (imp.ticks > 0) mundo.impulsos[escrita++] = imp;
    }
    mundo.impulsos.length = escrita;
  }
  mundo.velocidade = Math.max(
    CORRIDA.velocidadeMinima,
    Math.min(
      // durante o boost o teto sobe (senão o bônus é engolido pelo limite)
      mundo.tick < mundo.limiteExtraAte ? CORRIDA.boostLimiteVelocidade : mundo.config.velocidadeMaxima,
      mundo.velocidadeBase + bonus,
    ),
  );

  const dino = mundo.dino;

  // 2) ação + física vertical
  // Agachar também vale no ar: encurta a hitbox (passa por baixo de pássaro)
  // e mergulha mais rápido (a gravidade extra vem logo abaixo).
  dino.agachado = acao === ACAO.AGACHAR;
  // Na caverna não dá para pular: o teto é baixo e o pulo na saída travava a
  // animação de subida (chegava à superfície com `subindo` pendente e o mundo
  // ficava congelado).
  // Pulo duplo: só num TOQUE novo (segurar o botão não dá outro pulo) e se
  // ainda só usou um pulo. É grátis (custo 0) e as paredes altas exigem ele.
  const toqueNovo = acao === ACAO.PULAR && dino.acaoAnterior !== ACAO.PULAR;
  if (acao === ACAO.PULAR && dino.noChao && mundo.modo !== 'caverna') {
    dino.vy = MUNDO.impulsoPulo;
    dino.noChao = false;
    dino.pulos = 1;
  } else if (
    toqueNovo &&
    !dino.noChao &&
    (dino.pulos === 1 || mundo.pulosInfinitos) &&
    mundo.config.puloDuplo &&
    mundo.modo !== 'caverna' &&
    mundo.moedasPegadas >= MUNDO.custoPuloDuplo
  ) {
    dino.vy = MUNDO.impulsoPulo;
    dino.pulos = mundo.pulosInfinitos ? 1 : 2; // no debug, pode repetir
    mundo.moedasPegadas -= MUNDO.custoPuloDuplo; // as moedas pagam o 2º pulo
  }
  if (!dino.noChao) {
    let g = MUNDO.gravidade;
    // pulo variável: soltar o botão subindo aplica gravidade extra
    if (JOGO.puloVariavel && acao !== ACAO.PULAR && dino.vy > 0) g *= 2;
    // mergulho: agachar no ar desce mais rápido (manobra mais precisa)
    if (acao === ACAO.AGACHAR) g *= MUNDO.gravidadeAgachadoAr;
    // Integração exata para aceleração constante (evita o pulo "mais baixo"
    // que aparece se você atualizar vy antes de y).
    dino.y -= (dino.vy - 0.5 * g * DT) * DT;
    dino.vy -= g * DT;
    // Piso depende do modo: na caverna (ou caindo para ela), o chão é mais
    // embaixo. Sem isso a queda "chegava" na caverna no primeiro tick.
    const piso = dino.caindo || mundo.modo === 'caverna' ? MUNDO.chaoY + CAVERNA.profundidade : MUNDO.chaoY;
    if (dino.caindo) {
      // Caindo no buraco: a gravidade continua agindo ABAIXO do chão, até o
      // piso da caverna. Buraco normal leva à caverna; buraco-armadilha faz o
      // dino reaparecer na superfície à frente do buraco (não morre).
      if (dino.y >= piso) {
        if (mundo.caverna.entradaArmadilha) respawnarDoBuraco(mundo);
        else entrarNaCaverna(mundo);
      }
    } else if (dino.y >= piso) {
      dino.y = piso;
      dino.vy = 0;
      dino.noChao = true;
      dino.pulos = 0; // encostou no chão: pode pular (e pular de novo) de novo
    }
    // Teto da caverna: o pulo não atravessa a rocha (só vale fora da subida).
    if (mundo.modo === 'caverna' && !dino.caindo && mundo.caverna.subindo === 0) {
      const teto = MUNDO.chaoY + CAVERNA.teto;
      const altura = alturaDino(dino);
      if (dino.y - altura < teto) {
        dino.y = teto + altura;
        if (dino.vy > 0) dino.vy = 0;
      }
    }
  }

  // 3) mover obstáculos e contar os ultrapassados
  // Caindo no buraco ou subindo a rampa o mundo congela: o buraco/rampa fica
  // embaixo do dino (é ele que cai/sobe) e a distância para de somar.
  // Na caverna o mundo rola mais rápido (CAVERNA.aceleracao).
  const congelado = dino.caindo || (mundo.modo === 'caverna' && mundo.caverna.subindo > 0);
  const fatorVelocidade = mundo.modo === 'caverna' ? CAVERNA.aceleracao : 1;
  const deslocamento = congelado ? 0 : mundo.velocidade * fatorVelocidade * DT;
  mundo.distancia += deslocamento;
  for (let i = mundo.obstaculos.length - 1; i >= 0; i--) {
    const obs = mundo.obstaculos[i];
    obs.x -= deslocamento;
    // Item coletado pelo dino (moeda/escudo): remove sem contar como obstáculo
    if (ehItem(obs.tipo) && obs.pegada) {
      mundo.obstaculos.splice(i, 1);
      continue;
    }
    if (obs.x + obs.largura < 0) {
      mundo.obstaculos.splice(i, 1);
      if (!ehItem(obs.tipo)) mundo.obstaculosPassados++;
    }
  }

  // 4) spawn dos obstáculos
  mundo.faltaSpawn -= deslocamento;
  if (mundo.faltaSpawn <= 0) {
    const novo = sortearObstaculo(mundo);
    mundo.obstaculos.push(novo);
    // item (objeto do chefe / debug) nunca nasce dentro de obstáculo; e um
    // obstáculo novo empurra para fora os itens que esperavam fora da tela
    if (ehItem(novo.tipo)) realocarItem(mundo, novo);
    else afastarItensDoObstaculo(mundo, novo);
    mundo.faltaSpawn = espacoAteProximoObstaculo(mundo);
  }

  // 4b) spawn próprio das moedas: independe do obstáculo. Com o ímã o
  // intervalo encurta (mais moedas no caminho enquanto ele durar).
  mundo.faltaSpawnMoeda -= deslocamento;
  if (mundo.faltaSpawnMoeda <= 0) {
    const moeda = sortearMoeda(mundo.rngMoeda);
    realocarItem(mundo, moeda); // nasceu sobre um obstáculo? vai para fora dele
    mundo.obstaculos.push(moeda);
    mundo.faltaSpawnMoeda = intervaloMoeda(mundo);
  }

  // 4c) spawn próprio de escudo/ímã (stream seed + 303): independe do
  // obstáculo, como as moedas. Um de cada por vez — equipado OU na pista.
  mundo.faltaSpawnItem -= deslocamento;
  if (mundo.faltaSpawnItem <= 0) {
    mundo.faltaSpawnItem =
      entre(mundo.rngItem, ITENS.intervaloMinSegundos, ITENS.intervaloMaxSegundos) * mundo.velocidade;
    let escudoNaPista = false;
    let imaNaPista = false;
    for (const obs of mundo.obstaculos) {
      if (obs.pegada) continue;
      if (obs.tipo === TIPO.ESCUDO) escudoNaPista = true;
      else if (obs.tipo === TIPO.IMA) imaNaPista = true;
    }
    const r = mundo.rngItem();
    let item = null;
    if (r < ITENS.chanceEscudo) {
      if (!mundo.escudo && !escudoNaPista) item = sortearEscudo();
    } else if (r < ITENS.chanceEscudo + ITENS.chanceIma) {
      if (!mundo.ima && !imaNaPista) item = sortearIma();
    }
    if (item) {
      realocarItem(mundo, item);
      mundo.obstaculos.push(item);
    }
  }

  // (objetos do modo chefe nascem no slot do obstáculo — ver sortearObstaculo)

  // 4d) ímã atrai as moedas num raio: elas andam na direção do dino antes da
  // colisão (assim a que chega é coletada no mesmo tick).
  if (mundo.ima && !congelado) atrairMoedas(mundo);

  // 5) colisão — caixa do dino em escalares (expressões idênticas às das
  // antigas caixas-objeto; ver sobrepoeDino). Nada de alocar por obstáculo.
  const margem = MUNDO.margemColisao;
  const alturaHit = alturaDino(dino);
  const dinoLarguraHit = MUNDO.dinoLargura - 2 * margem;
  const dinoEsq = dino.x + margem;
  const dinoDir = dinoEsq + dinoLarguraHit;
  const dinoCima = dino.y - alturaHit + margem;
  const dinoBaixo = dinoCima + (alturaHit - 2 * margem);
  // Na caverna, subindo ou em queda os obstáculos da superfície não matam.
  const intocavel = dino.caindo || mundo.modo !== 'superficie' || mundo.gracioso > 0;
  for (const obs of mundo.obstaculos) {
    if (obs.tipo === TIPO.MOEDA) {
      // Moeda não mata: se o dino encostar, ela é coletada (marcada como pegada)
      if (!obs.pegada && sobrepoeDino(dinoEsq, dinoDir, dinoCima, dinoBaixo, obs, margem)) {
        obs.pegada = true;
        mundo.moedasPegadas++;
        emitir(mundo, 'moeda');
        // corrida: moeda acelera o dino por um tempo
        if (mundo.config.corrida) mundo.impulsos.push({ px: CORRIDA.moedaPx, ticks: CORRIDA.moedaTicks });
      }
      continue;
    }
    if (obs.tipo === TIPO.ESCUDO) {
      // Escudo: item de uma carga. Pegar outro com um ativo não acumula
      // (o segundo é só descartado; o spawn já evita duplicar).
      if (!obs.pegada && sobrepoeDino(dinoEsq, dinoDir, dinoCima, dinoBaixo, obs, margem)) {
        obs.pegada = true;
        if (!mundo.escudo) {
          mundo.escudo = { desdeTick: mundo.tick };
          emitir(mundo, 'escudo');
        }
        mundo.escudoPopTick = -1;
      }
      continue;
    }
    if (obs.tipo === TIPO.IMA) {
      // Ímã: ativa por IMA.duracaoSegundos (o prazo é checado no início do passo).
      if (!obs.pegada && sobrepoeDino(dinoEsq, dinoDir, dinoCima, dinoBaixo, obs, margem)) {
        obs.pegada = true;
        mundo.ima = { desdeTick: mundo.tick };
        emitir(mundo, 'ima');
      }
      continue;
    }
    if (obs.tipo === TIPO.OBJETO) {
      // Arremessável do modo chefe: encostou, voou no chefão (dano + recuo).
      // Coletável mesmo pulando — o voo é automático, não depende de ação.
      if (!obs.pegada && sobrepoeDino(dinoEsq, dinoDir, dinoCima, dinoBaixo, obs, margem)) {
        obs.pegada = true;
        lancarObjeto(mundo, obs);
      }
      continue;
    }
    if (intocavel) continue;
    if (obs.tipo === TIPO.BURACO) {
      // Buraco não é caixa: o dino só começa a cair quando ele está DENTRO do
      // buraco de verdade — o centro do vão já passou do centro do dino (ou
      // seja, ele passou da metade do buraco). Antes disso anda na borda.
      // No ar (pulo) passa por cima; gravidade age no próximo tick.
      const centroX = dinoEsq + dinoLarguraHit / 2;
      const meioBuraco = obs.x + obs.largura / 2;
      if (!dino.caindo && dino.noChao && centroX >= meioBuraco && centroX <= obs.x + obs.largura) {
        dino.caindo = true;
        dino.noChao = false;
        dino.vy = 0;
        mundo.caverna.entradaArmadilha = obs.armadilha === true;
      }
      continue;
    }
    if (sobrepoeDino(dinoEsq, dinoDir, dinoCima, dinoBaixo, obs, margem)) {
      // Escudo ativo: absorve a batida (mata a morte no clássico, a
      // penalidade na corrida) e quebra. O `gracioso` evita o segundo dano
      // do MESMO obstáculo enquanto ele ainda sobrepõe o dino.
      if (mundo.escudo) {
        consumirEscudo(mundo, obs);
        emitir(mundo, 'escudo-pop');
        continue;
      }
      // Ímã é um "escudo com custo": a batida não mata, mas leva o ímã e
      // metade das moedas. O escudo, se existir, é consumido antes.
      if (mundo.ima) {
        consumirIma(mundo, obs);
        continue;
      }
      if (mundo.config.chefe) {
        // modo chefe: bater não mata na hora — conta batida (5 = devorado)
        // e o chefão avança. Uma vez por obstáculo (`atingido`).
        if (!obs.atingido) {
          obs.atingido = true;
          registrarBatida(mundo);
          emitir(mundo, 'batida');
        }
      } else if (mundo.config.corrida) {
        // corrida: bater não mata, só desacelera (uma vez por obstáculo)
        if (!obs.atingido) {
          obs.atingido = true;
          mundo.impulsos.push({ px: CORRIDA.obstaculoPx, ticks: CORRIDA.obstaculoTicks });
          emitir(mundo, 'batida');
        }
      } else {
        mundo.vivo = false;
        break;
      }
    }
  }

  // corrida: chegou na meta?
  if (mundo.config.corrida && !mundo.acabou && mundo.distancia >= CORRIDA.metaPx) {
    mundo.acabou = true;
    mundo.venceu = true;
  }

  // modo chefe: pressão constante (ele anda sozinho atrás; enfurecido abaixo
  // de metade da vida). Não pressiona durante a transição da caverna.
  if (mundo.chefao && !mundo.acabou && !congelado) {
    const enfurecido = mundo.chefao.vida <= CHEFE.limiarFuriaVida;
    const taxa = enfurecido ? CHEFE.avancoEnfurecidoPorSegundo : CHEFE.avancoPorSegundo;
    mundo.chefao.distanciaPx -= taxa * DT;
    if (mundo.chefao.distanciaPx <= 0) devorarChefe(mundo);
  }

  // voo visual dos arremessos: guarda só os dos últimos CHEFE.projetilTicks
  if (mundo.projeteis.length > 0) {
    let escrita = 0;
    for (let i = 0; i < mundo.projeteis.length; i++) {
      const p = mundo.projeteis[i];
      if (mundo.tick - p.desdeTick < CHEFE.projetilTicks) mundo.projeteis[escrita++] = p;
    }
    mundo.projeteis.length = escrita;
  }

  // 6) caverna: contagem do tempo, subida e invulnerabilidade da saída
  if (mundo.gracioso > 0) mundo.gracioso--;
  if (mundo.caverna.fade > 0) mundo.caverna.fade--; // escurecimento da saída
  // câmera desce suavemente ao entrar na caverna e volta ao sair
  const camAlvo = mundo.modo === 'caverna' ? CAVERNA.deslocCamera : 0;
  if (mundo.cameraY < camAlvo) mundo.cameraY = Math.min(camAlvo, mundo.cameraY + CAVERNA.cameraPxPorTick);
  else if (mundo.cameraY > camAlvo) mundo.cameraY = Math.max(camAlvo, mundo.cameraY - CAVERNA.cameraPxPorTick);
  if (mundo.modo === 'caverna') {
    const pisoCaverna = MUNDO.chaoY + CAVERNA.profundidade;
    const baseRampa = CAVERNA.rampaBaseX;
    if (mundo.caverna.subindo > 0) {
      // subindo pela rampa: ela fica FIXA e o dino anda por ela até a
      // superfície (x volta para dinoX, y sobe até chaoY).
      mundo.caverna.subindo--;
      dino.y -= CAVERNA.subidaPxPorTick;
      const q = limitar((pisoCaverna - dino.y) / CAVERNA.profundidade, 0, 1);
      dino.x = baseRampa + CAVERNA.rampaComprimento * q;
      if (dino.y <= MUNDO.chaoY) {
        dino.y = MUNDO.chaoY;
        dino.x = MUNDO.dinoX;
        dino.vy = 0;
        dino.noChao = true;
        mundo.modo = 'superficie';
        mundo.caverna.visivel = false; // some da tela ao voltar
        mundo.caverna.subindo = 0; // zera: senão o mundo fica congelado
        mundo.caverna.fade = 12; // escurece a troca de cena (ver render)
        mundo.gracioso = CAVERNA.graciosoTicks;
      }
    } else {
      if (mundo.caverna.ticksRestantes > 0) mundo.caverna.ticksRestantes--;
      // o dino CORRE até a base da rampa enquanto a caverna dura (a rampa
      // não se move): a posição dele avança de dinoX até rampaBaseX.
      const total = CAVERNA.duracaoSegundos * JOGO.ticksPorSegundo;
      const p = limitar(1 - mundo.caverna.ticksRestantes / total, 0, 1);
      const suave = p * p * (3 - 2 * p); // acelera e freia sem tranco
      dino.x = MUNDO.dinoX + (baseRampa - MUNDO.dinoX) * suave;
      if (mundo.caverna.ticksRestantes <= 0) {
        // chegou na rampa: começa a subir (velocidade fixa, independente da
        // física normal)
        dino.x = baseRampa;
        mundo.caverna.subindo = Math.ceil((dino.y - MUNDO.chaoY) / CAVERNA.subidaPxPorTick);
        dino.noChao = true;
        dino.vy = 0;
      }
    }
  }

  dino.acaoAnterior = acao; // o pulo duplo exige um TOQUE novo no botão
  return mundo;
}

/**
 * O escudo absorveu uma batida: quebra (animação de pop no render), dá um
 * curto período de invulnerabilidade e marca o obstáculo como já atingido
 * (sem tomar a penalidade da corrida de novo quando o `gracioso` acabar).
 */
function consumirEscudo(mundo, obs) {
  mundo.escudo = null;
  mundo.escudoPopTick = mundo.tick;
  mundo.gracioso = Math.max(mundo.gracioso, ESCUDO.graciosoTicks);
  if (obs) obs.atingido = true;
}

/**
 * O ímã absorveu uma batida, com custo: some e metade das moedas fica para
 * trás. Mesmo esquema de invulnerabilidade do escudo para não tomar o mesmo
 * obstáculo duas vezes.
 */
function consumirIma(mundo, obs) {
  mundo.ima = null;
  mundo.moedasPegadas = Math.floor(mundo.moedasPegadas * (1 - IMA.custoMoedas));
  mundo.gracioso = Math.max(mundo.gracioso, ESCUDO.graciosoTicks);
  if (obs) obs.atingido = true;
}

/**
 * O dino encostou num objeto arremessável: ele voa no chefão NA HORA (o dano
 * e o recuo valem já; o projétil guardado é só o desenho do voo). Cair a
 * vida a zero fecha o episódio como vitória.
 */
function lancarObjeto(mundo, obs) {
  const chefao = mundo.chefao;
  if (!chefao || mundo.acabou) return;
  const dano = CHEFE.dano[obs.variante] ?? CHEFE.dano.pedra;
  chefao.vida = Math.max(0, chefao.vida - dano);
  chefao.danoTotal += dano;
  chefao.ultimoDanoTick = mundo.tick;
  chefao.distanciaPx = Math.min(
    CHEFE.distanciaMaxPx,
    chefao.distanciaPx + CHEFE.recuoBasePx + dano * CHEFE.recuoPorDanoPx,
  );
  emitir(mundo, 'arremesso');
  emitir(mundo, 'dano-chefe');
  mundo.projeteis.push({
    variante: obs.variante,
    desdeTick: mundo.tick,
    x0: mundo.dino.x + MUNDO.dinoLargura / 2,
    y0: mundo.dino.y - 24,
    x1: Math.max(0, mundo.dino.x - chefao.distanciaPx),
    y1: MUNDO.chaoY - 48,
  });
  if (chefao.vida <= 0) {
    mundo.acabou = true;
    mundo.venceu = true;
    chefao.fimTick = mundo.tick;
  }
}

/**
 * Uma batida em obstáculo no modo chefe: desacelera (mesma penalidade da
 * corrida) e o chefão avança. Na 5ª batida (ou vão zerado) ele devora o dino.
 */
function registrarBatida(mundo) {
  const chefao = mundo.chefao;
  if (!chefao || mundo.acabou) return;
  chefao.batidas++;
  chefao.distanciaPx -= CHEFE.avancoPorBatidaPx;
  mundo.impulsos.push({ px: CORRIDA.obstaculoPx, ticks: CORRIDA.obstaculoTicks });
  if (chefao.batidas >= CHEFE.maxBatidas || chefao.distanciaPx <= 0) devorarChefe(mundo);
}

/** O chefão alcança e devora o dino: fim do episódio (derrota). */
function devorarChefe(mundo) {
  if (mundo.acabou) return;
  emitir(mundo, 'devorar');
  mundo.chefao.devorado = true;
  mundo.chefao.fimTick = mundo.tick;
  mundo.chefao.distanciaPx = 0;
  mundo.vivo = false;
  mundo.acabou = true;
  mundo.venceu = false;
}

/**
 * Caiu num buraco-armadilha: em vez de morrer, reaparece na superfície À FRENTE
 * do buraco (ele fica para trás), piscando e invulnerável por um tempo.
 * Na corrida, leva também a penalidade de velocidade de uma batida.
 */
function respawnarDoBuraco(mundo) {
  const dino = mundo.dino;
  dino.y = MUNDO.chaoY;
  dino.vy = 0;
  dino.noChao = true;
  dino.caindo = false;
  mundo.caverna.entradaArmadilha = false;
  mundo.gracioso = CAVERNA.graciosoTicks;
  dino.pulos = 0;

  if (mundo.config.chefe) {
    // no modo chefe a armadilha conta como batida (o chefão avança)
    registrarBatida(mundo);
  } else if (mundo.config.corrida) {
    mundo.impulsos.push({ px: CORRIDA.obstaculoPx, ticks: CORRIDA.obstaculoTicks });
  }

  // empurra o buraco para trás do dino: ele renasce do outro lado
  for (const obs of mundo.obstaculos) {
    if (obs.tipo === TIPO.BURACO && obs.armadilha && obs.x + obs.largura > dino.x) {
      obs.x = dino.x - obs.largura - 10;
      obs.armadilha = false; // já cumpriu o papel; não volta a prender
      break;
    }
  }
}

/**
 * O dino afundou até o piso da caverna: entra na caverna.
 * Coloca as moedas do trecho à frente, em alturas alternadas.
 */
function entrarNaCaverna(mundo) {
  const dino = mundo.dino;
  mundo.modo = 'caverna';
  mundo.caverna.visivel = true;
  mundo.caverna.ticksRestantes = Math.round(CAVERNA.duracaoSegundos * JOGO.ticksPorSegundo);
  mundo.caverna.subindo = 0;
  dino.y = MUNDO.chaoY + CAVERNA.profundidade;
  dino.x = MUNDO.dinoX;
  dino.vy = 0;
  dino.noChao = true;
  dino.pulos = 0;
  dino.caindo = false;

  for (let i = 0; i < CAVERNA.moedas; i++) {
    mundo.obstaculos.push({
      tipo: TIPO.MOEDA,
      x: MUNDO.dinoX + 150 + i * CAVERNA.espacoMoedas,
      // alturas dentro da hitbox do dino correndo (235..278): todas coletáveis
      // andando; alterna 3 níveis para variar o visual
      y: dino.y - 40 + (i % 3) * 15,
      largura: 16,
      altura: 16,
      pegada: false,
    });
  }
}

/** Pontuação estilo jogo (distância / 10). */
function pontos(mundo) {
  return Math.floor(mundo.distancia / PONTUACAO.divisaoDistancia);
}

/** Fitness = o que a evolução tenta maximizar. */
function fitness(mundo) {
  if (mundo.config.chefe) {
    // modo chefe: dano no chefão domina; batida penaliza; vencer cedo rende.
    // (o bônus de vitória só existe com teto finito — no humano é infinito)
    const bonusVitoria =
      mundo.venceu && Number.isFinite(mundo.config.maxTicks) ? mundo.config.maxTicks - mundo.tick : 0;
    const chefao = mundo.chefao ?? { danoTotal: 0, batidas: 0 };
    return (
      pontos(mundo) +
      PONTUACAO.bonusObstaculo * mundo.obstaculosPassados +
      PONTUACAO.bonusMoeda * mundo.moedasPegadas +
      CHEFE.fitnessDano * chefao.danoTotal +
      CHEFE.fitnessBatida * chefao.batidas +
      bonusVitoria
    );
  }
  if (mundo.config.corrida) {
    // corrida: progresso + moedas; chegar na meta cedo vale muito
    const bonusVitoria = mundo.venceu ? mundo.config.maxTicks - mundo.tick : 0;
    return mundo.distancia + PONTUACAO.bonusMoeda * mundo.moedasPegadas + bonusVitoria;
  }
  const segundos = mundo.tick / JOGO.ticksPorSegundo;
  return (
    pontos(mundo) +
    PONTUACAO.bonusObstaculo * mundo.obstaculosPassados +
    PONTUACAO.bonusSegundo * segundos +
    PONTUACAO.bonusMoeda * (mundo.moedasPegadas || 0)
  );
}

/** Resumo do episódio. */
function estadoFinal(mundo) {
  return {
    vivo: mundo.vivo,
    acabou: mundo.acabou,
    venceu: mundo.venceu,
    ticks: mundo.tick,
    segundos: mundo.tick / JOGO.ticksPorSegundo,
    distancia: mundo.distancia,
    pontos: pontos(mundo),
    obstaculos: mundo.obstaculosPassados,
    moedas: mundo.moedasPegadas,
    fitness: fitness(mundo),
    // modo chefe (0 nos outros modos): vida restante, batidas e dano causado
    chefeVida: mundo.chefao ? mundo.chefao.vida : null,
    chefeBatidas: mundo.chefao ? mundo.chefao.batidas : 0,
    chefeDano: mundo.chefao ? mundo.chefao.danoTotal : 0,
    seed: mundo.seed,
  };
}

// ===== src/core/avaliar.js (empacotado; não editar aqui — editar no original) =====
// src/core/avaliar.js
// Roda um episódio completo. É a função "simular(genoma, seed) -> fitness"
// prometida na F0 do PLANOS.md.
//
// Separação importante:
//   rodarEpisodio(decidir, seed) -> recebe QUALQUER política (rede, script, humano)
//   simular(genoma, seed)        -> atalho: política = rede neural do genoma


/**
 * Executa um episódio headless.
 * @param {(sensores: Float64Array, mundo: object) => number} decidir ação a tomar
 * @param {number} seed
 * @param {object} [opcoes]
 */
function rodarEpisodio(decidir, seed, opcoes = {}) {
  // headless: ciclo dia/noite desligado por padrão (é só visual; quem chama
  // para desenhar pode religar com opcoes.ciclo === true)
  const mundo = criarMundo(seed, { ciclo: false, ...opcoes });
  const sensores = new Float64Array(SENSORES.quantidade);
  const maxTicks = mundo.config.maxTicks;

  while (mundo.vivo && !mundo.acabou && mundo.tick < maxTicks) {
    lerSensores(mundo, sensores);
    const acao = decidir(sensores, mundo);
    passo(mundo, acao);
  }

  return estadoFinal(mundo);
}

/**
 * O atalho principal: genoma entra, fitness sai.
 * @param {object} genoma
 * @param {number} seed
 * @param {object} [opcoes]
 */
function simular(genoma, seed, opcoes = {}) {
  const executar = criarExecutor(genoma);
  return rodarEpisodio((sensores) => escolherAcao(executar(sensores)), seed, opcoes);
}

/**
 * Avalia o mesmo genoma em várias seeds. Mede generalização, não decoreba.
 * @returns {{media:number, mediana:number, minimo:number, maximo:number, resultados:object[]}}
 */
function avaliarEmSeeds(genoma, seeds, opcoes = {}) {
  const resultados = seeds.map((s) => simular(genoma, s, opcoes));
  const valores = resultados.map((r) => r.fitness).sort((a, b) => a - b);
  const n = valores.length;
  const soma = valores.reduce((a, b) => a + b, 0);
  return {
    media: soma / n,
    mediana: n % 2 ? valores[(n - 1) / 2] : (valores[n / 2 - 1] + valores[n / 2]) / 2,
    minimo: valores[0],
    maximo: valores[n - 1],
    resultados,
  };
}


// ===== tools/edge-duelo-handler.js (handler Deno) =====
// tools/edge-duelo-handler.js
// Fonte do handler da Edge Function `validar-duelo` (F7b). Este arquivo NÃO é
// o que sobe no Supabase: o `tools/gerar_edge_duelo.mjs` concatena o core do
// jogo (config/sorteio/rede/genoma/mundo/avaliar, sem import/export) ANTES
// deste código e gera `supabase/functions/validar-duelo/index.js` — arquivo
// único, colável no editor do dashboard. As funções do core (simular etc.)
// ficam no mesmo escopo, por isso aqui não há import nenhum.
//
// Contrato (§5.1.1): melhor de 3 seeds no SERVIDOR; empate por seed não
// pontua; elo fixo por posição (1º +30, 2º −20); máx. 3 duelos ranqueados por
// par por dia (UTC). Service_role só aqui — o cliente nunca vê essa chave.

// Em node (testes do bundle) `Deno` não existe: por isso os reads de env são
// guardados; o Deno.serve lá embaixo também só liga no runtime do Supabase.
// Projetos novos (sistema de chaves de 2026) injetam SUPABASE_SECRET_KEY /
// SUPABASE_PUBLISHABLE_KEY; os antigos, ..._SERVICE_ROLE_KEY / ..._ANON_KEY.
// Aceita os dois nomes para o handler não mandar "Bearer null" e levar 401.
const env = (nome) => (typeof Deno !== 'undefined' ? Deno.env.get(nome) ?? null : null);
const KEY_SRV = env('SUPABASE_SERVICE_ROLE_KEY') ?? env('SUPABASE_SECRET_KEY') ?? env('SERVICE_ROLE_KEY');
const KEY_ANON = env('SUPABASE_ANON_KEY') ?? env('SUPABASE_PUBLISHABLE_KEY') ?? env('ANON_KEY');
const URL_BASE = env('SUPABASE_URL');
const ELO_VITORIA = 30;
const ELO_DERROTA = -20;
const DUELOS_POR_PAR_DIA = 3;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(corpo, status = 200) {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}

/** Quem está chamando? Valida o bearer do usuário no GoTrue. */
async function usuarioDe(authHeader) {
  if (!authHeader) return null;
  const r = await fetch(`${URL_BASE}/auth/v1/user`, {
    headers: { apikey: KEY_ANON, Authorization: authHeader },
  });
  if (!r.ok) return null;
  const j = await r.json();
  return j?.id ?? null;
}

/** REST do PostgREST com service_role (ignora RLS — só o servidor usa). */
async function db(caminho, opts = {}) {
  const r = await fetch(`${URL_BASE}/rest/v1/${caminho}`, {
    method: opts.method ?? 'GET',
    body: opts.body,
    headers: {
      // padrão documentado p/ chave de serviço (JWT legada ou sb_secret nova):
      // a mesma chave no apikey e no Bearer
      apikey: KEY_SRV,
      Authorization: `Bearer ${KEY_SRV}`,
      'Content-Type': 'application/json',
      Prefer: opts.prefer ?? 'return=representation',
    },
  });
  if (!r.ok) throw new Error(`db ${caminho}: HTTP ${r.status}`);
  const texto = await r.text();
  return texto ? JSON.parse(texto) : null;
}

/** Diagnóstico de chaves/ambiente (GET ?diag=1): só prefixos, nunca a chave. */
function diagnostico() {
  const prefixo = (k) => (k ? `${k.slice(0, 8)}…(${k.length} chars)` : null);
  return {
    url: Boolean(URL_BASE),
    anon: prefixo(KEY_ANON),
    srv: prefixo(KEY_SRV),
    varsPresentes: ['SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEY', 'SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEY'].filter((v) => env(v)),
  };
}

function resumoRound(r) {
  return { ticks: r.ticks, distancia: r.distancia, chegou: Boolean(r.acabou && r.venceu) };
}

/**
 * Vencedor do round pelas regras do contrato: os dois chegaram → menor tick;
 * um chegou → quem chegou; ninguém chegou → maior distância; igual → empate
 * (0), que não pontua para nenhum lado.
 */
function vencedorRound(a, b) {
  if (a.chegou && b.chegou) return a.ticks === b.ticks ? 0 : a.ticks < b.ticks ? 'A' : 'B';
  if (a.chegou !== b.chegou) return a.chegou ? 'A' : 'B';
  if (a.distancia === b.distancia) return 0;
  return a.distancia > b.distancia ? 'A' : 'B';
}

async function contarDuelosDoPar(uid, outro) {
  const inicioDia = new Date();
  inicioDia.setUTCHours(0, 0, 0, 0);
  const linhas =
    (await db(
      `duelos?select=jogador_a,jogador_b&criado_em=gte.${inicioDia.toISOString()}` +
        `&or=(jogador_a.eq.${uid},jogador_b.eq.${uid})`,
    )) ?? [];
  return linhas.filter(
    (l) => (l.jogador_a === uid && l.jogador_b === outro) || (l.jogador_a === outro && l.jogador_b === uid),
  ).length;
}

if (typeof Deno !== 'undefined' && Deno.serve) {
  Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
    if (req.method === 'GET') {
      // diagnóstico de deploy (chaves/ambiente); duelo é só POST
      if (new URL(req.url).searchParams.has('diag')) return json(diagnostico());
      return json({ erro: 'metodo-invalido' }, 405);
    }
    if (req.method !== 'POST') return json({ erro: 'metodo-invalido' }, 405);
    try {
      const uid = await usuarioDe(req.headers.get('authorization'));
      if (!uid) return json({ erro: 'nao-autenticado' }, 401);

      const corpo = await req.json();
      const { desafiado, slotA = 0 } = corpo ?? {};
      if (typeof desafiado !== 'string' || desafiado.length < 8) {
        return json({ erro: 'pedido-invalido' }, 400);
      }
      // seeds SORTEADAS NO SERVIDOR (contrato F7b): o cliente não escolhe as
      // pistas do próprio duelo (Deno traz crypto global)
      const seeds = [0, 0, 0].map(
        () => crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000,
      );
      if (desafiado === uid) return json({ erro: 'duelo-consigo-mesmo' }, 400);
      if ((await contarDuelosDoPar(uid, desafiado)) >= DUELOS_POR_PAR_DIA) {
        return json({ erro: 'limite-diario-do-par' }, 429);
      }

      const [botA] = (await db(`bots_nuvem?select=nome,genoma&dono=eq.${uid}&slot=eq.${slotA}`)) ?? [];
      // o bot do rival é o 1º slot dele na nuvem — quem desafia NÃO escolhe
      // qual bot do adversário enfrenta (senão dava para pegar o mais fraco)
      const [botB] = (await db(`bots_nuvem?select=nome,genoma&dono=eq.${desafiado}&order=slot.asc&limit=1`)) ?? [];
      if (!botA || !botB) return json({ erro: 'bot-nao-encontrado' }, 404);

      // As 3 corridas headless, no servidor, com o MESMO core do site.
      const rounds = seeds.map((seed) => {
        const ra = resumoRound(simular(botA.genoma, seed, { corrida: true }));
        const rb = resumoRound(simular(botB.genoma, seed, { corrida: true }));
        return { seed, A: ra, B: rb, vencedor: vencedorRound(ra, rb) };
      });
      const vA = rounds.filter((r) => r.vencedor === 'A').length;
      const vB = rounds.filter((r) => r.vencedor === 'B').length;
      const vencedor = vA === vB ? null : vA > vB ? uid : desafiado;

      const [pA] = (await db(`perfis_nuvem?select=elo&id=eq.${uid}`)) ?? [];
      const [pB] = (await db(`perfis_nuvem?select=elo&id=eq.${desafiado}`)) ?? [];
      const eloA0 = pA?.elo ?? 100;
      const eloB0 = pB?.elo ?? 100;
      let eloA = eloA0;
      let eloB = eloB0;
      if (vencedor) {
        // elo fixo por posição (não depende do elo do adversário)
        eloA = Math.max(0, eloA0 + (vencedor === uid ? ELO_VITORIA : ELO_DERROTA));
        eloB = Math.max(0, eloB0 + (vencedor === desafiado ? ELO_VITORIA : ELO_DERROTA));
        await db(`perfis_nuvem?id=eq.${uid}`, { method: 'PATCH', body: JSON.stringify({ elo: eloA }) });
        await db(`perfis_nuvem?id=eq.${desafiado}`, { method: 'PATCH', body: JSON.stringify({ elo: eloB }) });
      }

      const [duelo] =
        (await db('duelos', {
          method: 'POST',
          body: JSON.stringify({
            jogador_a: uid,
            jogador_b: desafiado,
            seeds,
            rounds,
            vencedor,
          }),
        })) ?? [];

      if (vencedor) {
        await db('elo_historico', {
          method: 'POST',
          prefer: 'return=minimal',
          body: JSON.stringify([
            { jogador: uid, duelo: duelo?.id ?? null, delta: eloA - eloA0, elo_depois: eloA },
            { jogador: desafiado, duelo: duelo?.id ?? null, delta: eloB - eloB0, elo_depois: eloB },
          ]),
        });
      }

      return json({
        rounds,
        vitorias: { A: vA, B: vB },
        vencedor, // null = empate no confronto (elo intacto)
        elo: { [uid]: eloA, [desafiado]: eloB },
        nomes: { A: botA.nome, B: botB.nome },
      });
    } catch (e) {
      return json({ erro: 'interno', detalhe: String(e?.message ?? e) }, 500);
    }
  });
}


// Cauda de exportação: só os testes node usam (no Deno é ignorável).
export { simular, rodarEpisodio, criarMundo, vencedorRound, resumoRound };

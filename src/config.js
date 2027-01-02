// src/config.js
// Todos os "botões" do experimento em um lugar só.
// Regra: se você for ajustar um número mágico, ele mora AQUI.

// ---------------------------------------------------------------------------
// Mundo (unidades: pixels, y cresce para BAIXO — como no canvas)
// ---------------------------------------------------------------------------
export const MUNDO = {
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
export const ASSETS_DIR = 'assets/sprites%201_0';

// Chroma key: fundo ciano dos sheets deve virar transparente.
// Regra efetiva (no render.js): pixel é "fundo" se G e B estão muito acima do R
// (família ciano), o que pega tanto o ciano cheio (64,202,201) quanto os pixels
// de borda anti-aliasados — sem deixar contorno teal em volta dos sprites.
export const CHROMA_KEY = {
  minVerde: 100, // G mínimo para o pixel ser considerado ciano
  folgaCiano: 40, // quanto G e B precisam superar R para ser ciano
};

export const ASSETS = {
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
export const ANIMACAO = {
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
export const JOGO = {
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
export const CICLO = {
  duracaoDiaSegundos: 20, // quanto tempo dura o dia
  duracaoNoiteSegundos: 20, // quanto tempo dura a noite
  transicaoSegundos: 2, // quanto tempo leva para anoitecer/amanhecer
};

// ---------------------------------------------------------------------------
// Caverna (buraco seguro: desce, coleta moedas e volta)
// ---------------------------------------------------------------------------
export const CAVERNA = {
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
export const CORRIDA = {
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
export const PAREDE = {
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
export const ESCUDO = {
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
export const IMA = {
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
export const ITENS = {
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
export const CHEFE = {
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
export const MOEDA = {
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
export const ECONOMIA = {
  moedasIniciais: 10, // conta nova (perfil novo no navegador)
  geracoesBoasVindas: 50, // primeiro treino de cada perfil: até 50 gerações grátis (decisão do dono, 01/01/2027)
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
export const LOJA = {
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
export const CAMPANHA = {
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
export const SENSORES = {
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
export const REDE = {
  camadas: [SENSORES.quantidade, 8, 3], // 7 sensores -> 8 ocultos -> 3 ações
  ativacao: 'tanh', // camadas ocultas; saída é linear (argmax)
};

// ---------------------------------------------------------------------------
// Teacher Mode ("aprende com você"): clonagem comportamental supervisionada.
// O humano joga PROFESSOR.partidas corridas clássicas; cada tick gera um par
// (sensores → ação). A MESMA rede 7→8→3 é treinada por backprop (Adam) para
// imitar as ações — sem GA. Tudo determinístico (seed fixa do peso inicial).
// ---------------------------------------------------------------------------
export const PROFESSOR = {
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
export const GENETICA = {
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
export const PONTUACAO = {
  divisaoDistancia: 10, // pontos = distância / 10 (parecido com o jogo)
  bonusObstaculo: 10,
  bonusSegundo: 0.01,
  bonusMoeda: 10, // cada moeda coletada vale 10 pontos (bônus de risco × recompensa)
};

// F7a — nuvem (Supabase). A chave publishable/anon É pública por design (vai
// no site); quem limita o acesso é o RLS do banco (docs/supabase/schema.sql).
// A service_role NUNCA vem para cá: fica só nas Edge Functions (F7b).
// Com anonKey vazia o módulo nuvem fica desligado e o jogo segue 100% local.
export const NUVEM = {
  url: 'https://ckvubztgnkxlcowxgaci.supabase.co',
  anonKey: 'sb_publishable_LxUvLxImChszlG5jD3jgGQ_KodI-VWO', // publishable (pública por design; RLS limita)
  chaveSessao: 'dino-ia-sessao-nuvem', // localStorage: tokens do login/convidado
};

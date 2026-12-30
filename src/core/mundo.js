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

import { MUNDO, JOGO, SENSORES, PONTUACAO, CICLO, CAVERNA, CORRIDA, PAREDE, ESCUDO, IMA, ITENS, MOEDA, CHEFE } from '../config.js';
import { criarSorteio, entre, inteiro } from './sorteio.js';

const DT = 1 / JOGO.ticksPorSegundo;
const FAIXA_VELOCIDADE = JOGO.velocidadeMaxima - JOGO.velocidadeInicial;

/** Ações possíveis (índices = saídas da rede). */
export const ACAO = { NADA: 0, PULAR: 1, AGACHAR: 2 };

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
export function drenarEventos(mundo) {
  const eventos = mundo.eventos;
  if (eventos.length === 0) return eventos;
  mundo.eventos = [];
  return eventos;
}

/** Tipos de obstáculo. MOEDA, ESCUDO, IMA e OBJETO são itens (não matam). */
export const TIPO = {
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
export function criarMundo(seed, opcoes = {}) {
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
export function proximoObstaculo(mundo) {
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
export function atualizarCiclo(mundo) {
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
export function estaNoite(mundo) {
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
export function lerSensores(mundo, buffer) {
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
export function passo(mundo, acao) {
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
export function pontos(mundo) {
  return Math.floor(mundo.distancia / PONTUACAO.divisaoDistancia);
}

/** Fitness = o que a evolução tenta maximizar. */
export function fitness(mundo) {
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
export function estadoFinal(mundo) {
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

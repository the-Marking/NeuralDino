// src/render.js
// Desenha o mundo no canvas. O dino SEMPRE aparece (retângulo cinza se não houver sprite).
// NÃO reimplementa física — só lê o estado de `mundo`.
//
// IMPORTANTE: todos os helpers de desenho ficam DENTRO de criarRender, fechados
// sobre o `ctx`. Nunca declare funções de desenho no escopo do módulo — elas não
// enxergam o ctx e dão "ctx is not defined" em tempo de execução.
//
// Os retângulos de recorte de cada sprite moram em ANIMACAO (config.js).

import { MUNDO, JOGO, ASSETS, ANIMACAO, CHROMA_KEY, CAVERNA, CORRIDA, IMA, CHEFE } from './config.js';
import { TIPO, estaNoite } from './core/mundo.js';
import { criarSorteio } from './core/sorteio.js';
// alias: desenhar() já tem um parâmetro chamado `t` (o tick), que sombrearia o t()
import { t as traduzir } from './idioma.js';

const CORES = {
  fundo: '#f7f7f7',
  chao: '#535353',
  texto: '#9a9a9a',
  textoGameOver: '#c0392b',
  dinoFallback: '#535353',
  dinoOlho: '#ffffff',
  dinoPupila: '#000000',
  cactoFallback: '#2a7e3f',
  cactoContorno: '#1d5b2c',
  passaroFallback: '#8e44ad',
  passaroContorno: '#5b2c6f',
  particula: '#888888',
  nuvem: '#d9d9d9',
  nuvemDestaque: '#f0f0f0',
  bot: '#f2c94c',
};

/**
 * Carrega uma imagem e retorna uma Promise<HTMLImageElement>.
 */
function carregarImagem(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Falha ao carregar ${src}`));
    img.src = src;
  });
}

/**
 * Aplica chroma key: qualquer pixel da "família ciano" (G e B muito acima do R)
 * vira transparente. Pega o fundo cheio (64,202,201) e as bordas anti-aliasadas,
 * sem erodir os sprites (que são cinza 83,83,83 ou branco).
 * Retorna um HTMLCanvasElement com a imagem processada.
 */
function aplicarChromaKey(img) {
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0);

  const imageData = ctx.getImageData(0, 0, img.width, img.height);
  const dados = imageData.data;
  const minVerde = CHROMA_KEY.minVerde;
  const folga = CHROMA_KEY.folgaCiano;

  for (let i = 0; i < dados.length; i += 4) {
    const r = dados[i];
    const g = dados[i + 1];
    const b = dados[i + 2];

    if (g > minVerde && g > r + folga && b > r + folga) {
      dados[i + 3] = 0; // transparente
    }
  }

  ctx.putImageData(imageData, 0, 0);
  return canvas;
}

/**
 * Reduz uma imagem por um fator inteiro com nearest-neighbor (sem borrar).
 * O ímã só existe como preview 10x; reduzir uma vez no carregamento deixa o
 * desenho no tamanho nativo (33x37) e o jogo segue leve.
 */
function reduzirImagem(img, fator) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width / fator);
  canvas.height = Math.round(img.height / fator);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** Recorta um pedaço de uma imagem para um canvas novo. */
function recortarImagem(img, rec) {
  const canvas = document.createElement('canvas');
  canvas.width = rec.w;
  canvas.height = rec.h;
  canvas.getContext('2d').drawImage(img, rec.x, rec.y, rec.w, rec.h, 0, 0, rec.w, rec.h);
  return canvas;
}

/**
 * Apaga retângulos de "lixo" (pedaços de sprites vizinhos que invadem um
 * recorte) no canvas já tratado. Definidos em ANIMACAO.lixoInimigos.
 * Precisa rodar DEPOIS do chroma key, senão o ciano voltaria a aparecer.
 */
function apagarLixo(canvas, retangulos) {
  if (!retangulos || retangulos.length === 0) return;
  const ctx = canvas.getContext('2d');
  for (const r of retangulos) ctx.clearRect(r.x, r.y, r.w, r.h);
}

// Cache de sprites tingidos: a população usa as MESMAS poses, então cada cor é
// rasterizada UMA vez. Sem cache, 200 dinos transformariam a folha inteira
// 200 vezes por frame.
const cacheTingidos = new Map();

/**
 * Menor retângulo da folha do dino que contém TODOS os recortes usados
 * (corrida, pulo, agachado), derivado do próprio ANIMACAO para não envelhecer.
 * O tingimento da multidão usa só esse pedaço: a folha inteira (1069x752)
 * por cor daria centenas de MB com 200 dinos.
 */
// corrida do modo chefe: os frames normais + o assustado UM deles no ciclo
const CORRIDA_CHEFE = [...ANIMACAO.dino.corrida, ANIMACAO.dino.assustado];

const RECORTE_DINO = (() => {
  const recs = [...ANIMACAO.dino.corrida, ANIMACAO.dino.pulo, ANIMACAO.dino.assustado, ...ANIMACAO.dino.agachado];
  const minX = Math.min(...recs.map((r) => r.x));
  const minY = Math.min(...recs.map((r) => r.y));
  const maxX = Math.max(...recs.map((r) => r.x + r.w));
  const maxY = Math.max(...recs.map((r) => r.y + r.h));
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
})();

/**
 * Devolve uma cópia da folha tingida com `cor` (para a multidão da F3).
 * 'source-atop' pinta só onde já tem pixel — o fundo (alpha 0 depois do
 * chroma key) continua transparente; alpha < 1 preserva olho e detalhes escuros.
 * `chave` separa caches da MESMA cor usada em folhas diferentes (dia/noite).
 */
function tingir(sheet, cor, chave = '') {
  const id = `${cor}|${chave}`;
  let canvas = cacheTingidos.get(id);
  if (canvas) return canvas;
  canvas = document.createElement('canvas');
  canvas.width = sheet.width;
  canvas.height = sheet.height;
  const cctx = canvas.getContext('2d');
  cctx.drawImage(sheet, 0, 0);
  cctx.globalCompositeOperation = 'source-atop';
  cctx.fillStyle = cor;
  cctx.globalAlpha = 0.7;
  cctx.fillRect(0, 0, canvas.width, canvas.height);
  cacheTingidos.set(id, canvas);
  return canvas;
}

/**
 * Mistura duas cores hex (#rrggbb) por t em [0,1]. Usado na transição
 * suave entre dia e noite (t = 0 dia, t = 1 noite).
 */
function misturar(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const canal = (desl) => {
    const ca = (pa >> desl) & 255;
    const cb = (pb >> desl) & 255;
    return Math.round(ca + (cb - ca) * t);
  };
  return `rgb(${canal(16)} ${canal(8)} ${canal(0)})`;
}

/**
 * Silhueta branca de uma sheet (para a noite): mantém o alpha e pinta tudo
 * de branco. Feita em canvas OFFLINE de propósito — operações de composição
 * como 'source-in' no canvas principal APAGAM o resto da tela (bug da noite
 * que deixava o cenário em branco).
 */
function silhuetaBranca(sheet) {
  const canvas = document.createElement('canvas');
  canvas.width = sheet.width;
  canvas.height = sheet.height;
  const cctx = canvas.getContext('2d');
  cctx.drawImage(sheet, 0, 0);
  cctx.globalCompositeOperation = 'source-in';
  cctx.fillStyle = '#ffffff';
  cctx.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

/**
 * Converte uma sheet para tons de cinza (luminância), preservando o alpha.
 * O muro de pedra usa isso: as pedras têm detalhes coloridos, e o jogo é
 * monocromático como o resto dos sprites.
 */
function emCinza(sheet) {
  const canvas = document.createElement('canvas');
  canvas.width = sheet.width;
  canvas.height = sheet.height;
  const cctx = canvas.getContext('2d');
  cctx.drawImage(sheet, 0, 0);
  const dados = cctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = dados.data;
  for (let i = 0; i < d.length; i += 4) {
    const lum = Math.round(0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]);
    d[i] = lum;
    d[i + 1] = lum;
    d[i + 2] = lum;
  }
  cctx.putImageData(dados, 0, 0);
  return canvas;
}

/**
 * Contorno superior de um sprite por coluna (coords locais ao retângulo).
 * A montanha é só um contorno: para esconder o que passa atrás dela, o
 * interior é preenchido com a cor do céu até esse contorno.
 */
function calcularContorno(sheet, rec) {
  const canvas = document.createElement('canvas');
  canvas.width = rec.w;
  canvas.height = rec.h;
  const cctx = canvas.getContext('2d');
  cctx.drawImage(sheet, rec.x, rec.y, rec.w, rec.h, 0, 0, rec.w, rec.h);
  const d = cctx.getImageData(0, 0, rec.w, rec.h).data;
  const pontos = [];
  let ultimoY = rec.h - 1;
  for (let x = 0; x < rec.w; x++) {
    let topo = -1;
    for (let y = 0; y < rec.h; y++) {
      if (d[(y * rec.w + x) * 4 + 3] > 10) {
        topo = y;
        break;
      }
    }
    if (topo >= 0) ultimoY = topo; // coluna vazia: segue a anterior
    pontos.push({ x, y: topo >= 0 ? topo : ultimoY });
  }
  return pontos;
}

/**
 * Compõe a montanha uma vez: interior preenchido com a cor do céu + contorno
 * por cima. Antes isso era refeito por coluna a cada frame (o maior custo de
 * JS do jogo); agora é só um drawImage.
 */
function montarMontanha(sheet, corCeu, contorno) {
  const m = ANIMACAO.montanha;
  const canvas = document.createElement('canvas');
  canvas.width = m.w;
  canvas.height = m.h;
  const c = canvas.getContext('2d');
  if (contorno) {
    c.beginPath();
    c.moveTo(0, m.h);
    for (const p of contorno) c.lineTo(p.x, p.y);
    c.lineTo(m.w, m.h);
    c.closePath();
    c.fillStyle = corCeu;
    c.fill();
  }
  c.drawImage(sheet, m.x, m.y, m.w, m.h, 0, 0, m.w, m.h);
  return canvas;
}

// ---------------------------------------------------------------------------
// Folhas PROCESSADAS compartilhadas entre instâncias de render. Antes, cada
// criarRender (solo VS = 2, debug = 3) rodava chroma/silhuetas/contorno de
// novo — o solo pagava 2× sendo a 2ª de um canvas escondido. As folhas são
// só-fonte (ninguém desenha SOBRE elas; tingir/silhueta copiam para canvas
// novo), então compartilhar o resultado processado é seguro. Duas levas:
// críticas (cenario/player/inimigos/moeda/pedra: a 1ª tela não abre sem
// elas) e itens raros (escudo/fx/ímã: chegam em segundo plano, com fallback
// de retângulo enquanto isso).
// ---------------------------------------------------------------------------
let promessaCriticas = null;
let promessaItens = null;
let assetsLogados = false;

async function carregarFolhasCriticas() {
  const [rawCenario, rawPlayer, rawInimigos, rawMoeda, rawPedra] = await Promise.all([
    carregarImagem(ASSETS.cenario),
    carregarImagem(ASSETS.player),
    carregarImagem(ASSETS.inimigos),
    carregarImagem(ASSETS.moeda),
    carregarImagem(ASSETS.pedra),
  ]);
  const cenario = aplicarChromaKey(rawCenario);
  const player = aplicarChromaKey(rawPlayer);
  const inimigos = aplicarChromaKey(rawInimigos);
  const moeda = aplicarChromaKey(rawMoeda);
  const pedra = emCinza(aplicarChromaKey(rawPedra));
  apagarLixo(inimigos, ANIMACAO.lixoInimigos);

  const cenarioNoite = silhuetaBranca(cenario);
  const playerNoite = silhuetaBranca(player);
  const inimigosNoite = silhuetaBranca(inimigos);
  const moedaNoite = silhuetaBranca(moeda);
  const pedraNoite = silhuetaBranca(pedra);
  // multidão da F3: tinge só o pedaço usado do dino (não a folha inteira)
  const playerTinta = recortarImagem(player, RECORTE_DINO);
  const playerTintaNoite = silhuetaBranca(playerTinta);

  const contorno = calcularContorno(cenario, ANIMACAO.montanha);
  return {
    cenario, player, inimigos, moeda, pedra,
    cenarioNoite, playerNoite, inimigosNoite, moedaNoite, pedraNoite,
    playerTinta, playerTintaNoite,
    contornoMontanha: contorno,
    montanhaDia: montarMontanha(cenario, CORES.fundo, contorno),
    montanhaNoite: montarMontanha(cenarioNoite, '#000000', contorno),
    montanhaChefe: montarMontanha(cenario, '#a83c08', contorno), // céu laranja do chefe
  };
}

function folhasCriticas() {
  // falha de rede não gruda para sempre: a próxima instância tenta de novo
  promessaCriticas ??= carregarFolhasCriticas().catch((e) => {
    promessaCriticas = null;
    throw e;
  });
  return promessaCriticas;
}

async function carregarFolhasItens() {
  const [escudoItem, escudoFx, rawIma, chefeMove, chefeHurt, chefeTongue, chefeIdle, objetoCaixa, objetoLata, objetoTronco] =
    await Promise.all([
      carregarImagem(ASSETS.escudoItem),
      carregarImagem(ASSETS.escudoFx),
      carregarImagem(ASSETS.ima),
      carregarImagem(ASSETS.chefeMove),
      carregarImagem(ASSETS.chefeHurt),
      carregarImagem(ASSETS.chefeTongue),
      carregarImagem(ASSETS.chefeIdle),
      carregarImagem(ASSETS.objetoCaixa),
      carregarImagem(ASSETS.objetoLata),
      carregarImagem(ASSETS.objetoTronco),
    ]);
  // escudo/ímã/chefão/objetos já vêm com alpha de verdade: nada de chroma
  return {
    escudoItem,
    escudoFx,
    ima: reduzirImagem(rawIma, 10), // preview 10x -> 33x37
    chefeMove,
    chefeHurt,
    chefeTongue,
    chefeIdle,
    objetoCaixa,
    objetoLata,
    objetoTronco,
  };
}

function folhasItens() {
  promessaItens ??= carregarFolhasItens().catch((e) => {
    promessaItens = null;
    throw e;
  });
  return promessaItens;
}

// Paleta da população pré-computada por tamanho de população: corDoIndividuo
// era chamada por indivíduo/frame montando a string hsl na hora.
const paletasCache = new Map();

/**
 * Cor de cada indivíduo da população: arco-íris pela posição na lista.
 * @param {number} i índice do indivíduo
 * @param {number} total tamanho da população
 */
function corDoIndividuo(i, total) {
  if (total <= 0) return 'hsl(0 85% 55%)';
  let paleta = paletasCache.get(total);
  if (!paleta) {
    paleta = Array.from({ length: total }, (_, k) => `hsl(${Math.round((k * 360) / total)} 85% 55%)`);
    paletasCache.set(total, paleta);
  }
  return paleta[i % total];
}

/**
 * Cria um renderer para um canvas.
 * Retorna { carregar(): Promise<void> (folhas críticas; itens raros vêm em
 *           segundo plano), carregarItens(), desenhar(mundo, info, frame,
 *           particulas, nuvens), desenharTreino(mundo, individuos, info) }
 *
 * @param {HTMLCanvasElement} canvas
 * @param {number} escala fator de zoom para o canvas
 */
export function criarRender(canvas, escala = 2) {
  const ctx = canvas.getContext('2d');

  let imgCenario = null;
  let imgPlayer = null;
  let imgInimigos = null;
  let imgMoeda = null;
  let imgPedra = null;
  let imgEscudoItem = null; // iron_kite (item no chão)
  let imgEscudoFx = null; // bolha mágica animada (equipado)
  let imgIma = null; // ímã reduzido para 33x37 (preview 10x)
  let imgChefeMove = null; // sapo correndo (modo chefe)
  let imgChefeHurt = null; // sapo ferido
  let imgChefeTongue = null; // sapo devorando (língua)
  let imgChefeIdle = null; // sapo parado
  let imgObjetoCaixa = null; // caixa arremessável
  let imgObjetoLata = null; // lata de lixo arremessável
  let imgObjetoTronco = null; // tronco arremessável
  // recorte mínimo do dino para tingir a multidão (ver RECORTE_DINO)
  let imgPlayerTinta = null;
  let imgPlayerTintaNoite = null;
  // montanha já composta (interior preenchido + contorno), dia e noite: o
  // preenchimento por coluna a cada frame custava mais que todo o resto do jogo
  let montanhaDia = null;
  let montanhaNoite = null;
  let montanhaChefe = null;
  // padrão do teto da caverna é fixo por seed: gera uma vez, não a cada frame
  let pedacosCaverna = null;
  let pedacosCavernaSeed = null;
  // versões noturnas (silhueta branca) — geradas uma vez no carregar()
  let imgCenarioNoite = null;
  let imgPlayerNoite = null;
  let imgInimigosNoite = null;
  let imgMoedaNoite = null;
  let imgPedraNoite = null;
  let contornoMontanha = null; // topo da montanha por coluna (para preencher o interior)
  let assetsCarregados = false;

  // ---------- helpers de desenho (fecham sobre ctx) ----------

  // recortes do dino deslocados para o sistema da folha recortada (RECORTE_DINO).
  // WeakMap: os recortes de ANIMACAO são objetos fixos, então cada um é
  // deslocado UMA vez (sem lixo por dino por frame).
  const recortesDeslocados = new WeakMap();
  function deslocarRecorte(rec) {
    let r = recortesDeslocados.get(rec);
    if (!r) {
      r = { x: rec.x - RECORTE_DINO.x, y: rec.y - RECORTE_DINO.y, w: rec.w, h: rec.h };
      recortesDeslocados.set(rec, r);
    }
    return r;
  }

  /** Roda `fn` com a opacidade global `alpha` (usado no crossfade dia→noite). */
  function comAlpha(alpha, fn) {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, alpha);
    fn();
    ctx.restore();
  }

  /** Fator da noite: 0 = dia cheio, 1 = noite cheia (transição suave). */
  function fatorNoite(mundo) {
    if (mundo.ciclo && typeof mundo.ciclo.t === 'number') return mundo.ciclo.t;
    return estaNoite(mundo) ? 1 : 0;
  }

  function retangulo(x, y, largura, altura, cor) {
    ctx.fillStyle = cor;
    ctx.fillRect(x, y, largura, altura);
  }

  function texto(str, x, y, cor = CORES.texto, tamanho = 10) {
    ctx.fillStyle = cor;
    ctx.font = `${tamanho}px monospace`;
    ctx.fillText(str, x, y);
  }

  /**
   * Barra de progresso da corrida (topo do canvas): trilho escuro com o
   * preenchimento na cor do corredor, rótulo à esquerda e % à direita.
   * fracao é 0..1 da meta (CORRIDA.metaPx).
   */
  function barraProgressoCorrida(x, y, largura, fracao, cor, rotulo) {
    const f = Math.max(0, Math.min(1, Number(fracao) || 0));
    texto(rotulo, x, y + 8, CORES.texto, 9);
    const trilhoX = x + 52;
    const trilhoLargura = largura - 52 - 34;
    retangulo(trilhoX - 1, y - 1, trilhoLargura + 2, 10, '#1a1a1a');
    retangulo(trilhoX, y, trilhoLargura, 8, '#6b6b6b');
    if (f > 0) retangulo(trilhoX, y, trilhoLargura * f, 8, cor);
    // risquinho da meta no fim do trilho
    retangulo(trilhoX + trilhoLargura - 2, y - 3, 2, 14, '#1a1a1a');
    texto(`${Math.round(f * 100)}%`, trilhoX + trilhoLargura + 6, y + 8, CORES.texto, 9);
  }

  /**
   * Desenha um retângulo do sheet dentro de uma hitbox, mantendo proporção
   * (escala mínima — o sprite nunca extrapola a caixa). Se falhar, retângulo.
   * ancoraBaixo = true: o sprite encosta na base da caixa (pés no chão) em
   * vez de ficar centralizado — essencial para o agachado, que flutuaria.
   */
  function desenharSprite(sheet, recorte, x, y, larguraHit, alturaHit, corFallback, ancoraBaixo = false) {
    if (!sheet || !recorte || recorte.w <= 0 || recorte.h <= 0) {
      retangulo(x, y, larguraHit, alturaHit, corFallback);
      return;
    }
    try {
      const escala = Math.min(larguraHit / recorte.w, alturaHit / recorte.h);
      const w = recorte.w * escala;
      const h = recorte.h * escala;
      const offsetX = x + (larguraHit - w) / 2;
      const offsetY = ancoraBaixo ? y + (alturaHit - h) : y + (alturaHit - h) / 2;
      ctx.drawImage(
        sheet,
        recorte.x, recorte.y, recorte.w, recorte.h,
        offsetX, offsetY, w, h,
      );
    } catch (e) {
      retangulo(x, y, larguraHit, alturaHit, corFallback);
    }
  }

  function ajustarTamanho() {
    // Escala efetiva: a pedida pelo chamador é o TETO, limitada pela tela
    // real × devicePixelRatio (máx. 2). Em celular sem retina o backing de
    // 1320px era ~3,7× desperdício de fill; em retina continua nítido.
    // Canvas escondido (clientWidth 0) mantém a escala pedida.
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let escalaEfetiva = escala;
    if (canvas.clientWidth > 0) {
      const ideal = Math.max(1, Math.ceil((canvas.clientWidth * dpr) / MUNDO.largura));
      escalaEfetiva = Math.min(escala, ideal);
    }
    canvas.width = MUNDO.largura * escalaEfetiva;
    canvas.height = MUNDO.altura * escalaEfetiva;
    ctx.scale(escalaEfetiva, escalaEfetiva);
    ctx.imageSmoothingEnabled = false;
  }

  ajustarTamanho();
  window.addEventListener('resize', ajustarTamanho);

  /**
   * Carrega as folhas críticas (compartilhadas, processadas 1× no módulo) e
   * dispara os itens raros em segundo plano — o jogo abre sem esperar o
   * escudo/ímã, que têm fallback de retângulo até chegarem.
   */
  async function carregar() {
    try {
      const f = await folhasCriticas();
      imgCenario = f.cenario;
      imgPlayer = f.player;
      imgInimigos = f.inimigos;
      imgMoeda = f.moeda;
      imgPedra = f.pedra;
      imgCenarioNoite = f.cenarioNoite;
      imgPlayerNoite = f.playerNoite;
      imgInimigosNoite = f.inimigosNoite;
      imgMoedaNoite = f.moedaNoite;
      imgPedraNoite = f.pedraNoite;
      imgPlayerTinta = f.playerTinta;
      imgPlayerTintaNoite = f.playerTintaNoite;
      contornoMontanha = f.contornoMontanha;
      montanhaDia = f.montanhaDia;
      montanhaNoite = f.montanhaNoite;
      montanhaChefe = f.montanhaChefe;

      assetsCarregados = true;
      void carregarItens(); // em segundo plano; falha deles é só visual
      if (!assetsLogados) {
        assetsLogados = true;
        console.log(
          `Assets OK ✓ (player ${imgPlayer.width}x${imgPlayer.height}, ` +
          `inimigos ${imgInimigos.width}x${imgInimigos.height}, ` +
          `moeda ${imgMoeda.width}x${imgMoeda.height}, ` +
          `pedra ${imgPedra.width}x${imgPedra.height}, ` +
          `cenario ${imgCenario.width}x${imgCenario.height})`,
        );
      }
    } catch (e) {
      console.warn(e.message);
      console.warn('Caindo para desenho com retângulos (sem assets).');
      assetsCarregados = false;
    }
  }

  /** Itens raros (escudo/fx/ímã) em segundo plano. Idempotente via cache do módulo. */
  async function carregarItens() {
    try {
      const it = await folhasItens();
      imgEscudoItem = it.escudoItem;
      imgEscudoFx = it.escudoFx;
      imgIma = it.ima;
      imgChefeMove = it.chefeMove;
      imgChefeHurt = it.chefeHurt;
      imgChefeTongue = it.chefeTongue;
      imgChefeIdle = it.chefeIdle;
      imgObjetoCaixa = it.objetoCaixa;
      imgObjetoLata = it.objetoLata;
      imgObjetoTronco = it.objetoTronco;
    } catch (e) {
      console.warn(`Itens (escudo/ímã) não carregaram — retângulos no lugar: ${e.message}`);
    }
  }

  // ---------- escudo: sequências de quadros em ticks (só visual) ----------
  // O atlas dá durações em ms; a simulação roda em ticks de 60 Hz. O mapa
  // abaixo é [quadro por tick], então desenhar é O(1) por dino por frame.
  const fxSequencias = {};
  for (const [nome, duracoes] of Object.entries(ANIMACAO.escudoFx.duracoesMs)) {
    const mapa = [];
    duracoes.forEach((ms, quadro) => {
      const ticks = Math.max(1, Math.round((ms * JOGO.ticksPorSegundo) / 1000));
      for (let i = 0; i < ticks; i++) mapa.push(quadro);
    });
    fxSequencias[nome] = mapa;
  }

  /**
   * Bolha do escudo em volta do dino. Estado sai só de mundo.tick:
   *   equipado: up (uma vez) e depois idle em loop;
   *   quebrado: pop (uma vez) — desenhado mesmo se o dino piscar.
   */
  function desenharEscudo(dino, mundo, deslocX = 0) {
    if (!assetsCarregados || !imgEscudoFx) return;

    let nome = null;
    let indice = 0;
    if (mundo.escudoPopTick >= 0) {
      const decorrido = mundo.tick - mundo.escudoPopTick;
      if (decorrido < fxSequencias.pop.length) {
        nome = 'pop';
        indice = decorrido;
      }
    }
    if (!nome && mundo.escudo) {
      const decorrido = Math.max(0, mundo.tick - mundo.escudo.desdeTick);
      const totalUp = fxSequencias.up.length;
      if (decorrido < totalUp) {
        nome = 'up';
        indice = decorrido;
      } else {
        nome = 'idle';
        indice = (decorrido - totalUp) % fxSequencias.idle.length;
      }
    }
    if (!nome) return;

    const quadro = fxSequencias[nome][indice];
    const idx = ANIMACAO.escudoFx.inicio[nome] + quadro;
    const cel = ANIMACAO.escudoFx.celula;
    const colunas = ANIMACAO.escudoFx.colunas;
    const sx = (idx % colunas) * cel;
    const sy = Math.floor(idx / colunas) * cel;

    const altura = dino.agachado ? MUNDO.dinoAlturaAgachado : MUNDO.dinoAltura;
    const cx = (dino.x ?? MUNDO.dinoX) + deslocX + MUNDO.dinoLargura / 2;
    const cy = dino.y - altura / 2;
    ctx.drawImage(imgEscudoFx, sx, sy, cel, cel, cx - cel / 2, cy - cel / 2, cel, cel);
  }

  /**
   * Ímã na mão do dino: o MESMO desenho do item, menor, colado no corpo.
   * A posição sai de IMA.mao (config) e muda quando o dino está agachado.
   */
  function desenharImaNaMao(dino, mundo, deslocX = 0) {
    if (!mundo.ima || !assetsCarregados || !imgIma) return;
    const m = IMA.mao;
    const x = (dino.x ?? MUNDO.dinoX) + deslocX + m.deslocX;
    const y = dino.y - (dino.agachado ? m.deslocYAgachado : m.deslocY);
    desenharSprite(imgIma, ANIMACAO.ima, x, y, m.largura, m.altura, '#c0392b');
  }

  /** Desenha um objeto arremessável (ou um projétil em voo) pela variante. */
  function desenharObjetoVariante(variante, x, y, largura, altura) {
    const cores = { pedra: '#8a8a8a', lata: '#9aa0a6', caixa: '#8a6d3b', tronco: '#6b4a2b' };
    let sheet = null;
    let recorte = null;
    if (variante === 'pedra') {
      sheet = imgPedra;
      recorte = ANIMACAO.objeto.pedra[0];
    } else if (variante === 'lata') {
      sheet = imgObjetoLata;
      recorte = ANIMACAO.objeto.lata;
    } else if (variante === 'caixa') {
      sheet = imgObjetoCaixa;
      recorte = ANIMACAO.objeto.caixa;
    } else if (variante === 'tronco') {
      sheet = imgObjetoTronco;
      recorte = ANIMACAO.objeto.tronco;
    }
    desenharSprite(sheet, recorte, x, y, largura, altura, cores[variante] ?? '#888888');
  }

  /**
   * Objetos em voo até o chefão: arco do dino à boca dele em CHEFE.projetilTicks
   * (o dano já aplicou na coleta; aqui é só o desenho, derivado de mundo.tick).
   */
  function desenharProjeteis(mundo, deslocX = 0) {
    if (!mundo.projeteis) return;
    for (const p of mundo.projeteis) {
      const prog = Math.min(1, Math.max(0, (mundo.tick - p.desdeTick) / CHEFE.projetilTicks));
      const x = p.x0 + deslocX + (p.x1 - p.x0) * prog;
      const y = p.y0 + (p.y1 - p.y0) * prog - Math.sin(Math.PI * prog) * 36;
      desenharObjetoVariante(p.variante, x - 14, y - 13, 28, 26);
    }
  }

  // Extensão da língua (px da folha além do corpo de 72px) nos ticks-chave da
  // devoração: sai da boca, agarra o dino (pico) e recolhe puxando ele junto.
  const CURVA_LINGUA = [[0, 0], [8, 13], [16, 47], [24, 117], [32, 94], [40, 71], [48, 24], [56, 8], [64, 0]];

  /** Extensão da língua no tick dt da devoração (interpolação linear da curva). */
  function extensaoLingua(dt) {
    const x = Math.max(0, Math.min(CHEFE.devorarAnimTicks, dt));
    for (let i = 1; i < CURVA_LINGUA.length; i++) {
      const [t1, e1] = CURVA_LINGUA[i];
      if (x <= t1) {
        const [t0, e0] = CURVA_LINGUA[i - 1];
        return e0 + ((e1 - e0) * (x - t0)) / (t1 - t0);
      }
    }
    return 0;
  }

  /**
   * Geometria da devoração (só visual, derivada de mundo.tick): a distanciaPx
   * zerou, então o sapo fica PARADO na tela (x/escala fixos de "colado") e a
   * língua é comprimida para a ponta tocar o dino; na recolhida, o centro do
   * dino é arrastado até dentro da boca. `deslocDino` é o deslocX que desenha
   * o dino na posição arrastada (== deslocamento do chefe antes da agarrada).
   */
  function geometriaDevoracao(mundo) {
    const c = mundo.chefao;
    const dt = Math.max(0, Math.min(CHEFE.devorarAnimTicks, mundo.tick - c.fimTick));
    const escala = 1.35 + 0.45; // vis=1 (colado), mesma conta de desenharChefe
    const frogX = 6 + 26;
    const mouthX = frogX + 72 * escala;
    const dinoX = mundo.dino.x ?? MUNDO.dinoX;
    const centroInicio = dinoX + CHEFE.deslocamentoDinoPx + MUNDO.dinoLargura / 2;
    const agarraX = centroInicio - MUNDO.dinoLargura * 0.25;
    const fator = Math.max(0.05, Math.min(1, (agarraX - mouthX) / (117 * escala)));
    const centroFim = mouthX - 6; // centro do dino já dentro da boca
    const retracao = 1 - extensaoLingua(dt) / 117;
    const centroDino = dt < 24 ? centroInicio : centroInicio + (centroFim - centroInicio) * retracao;
    return { dt, escala, frogX, mouthX, fator, deslocDino: centroDino - MUNDO.dinoLargura / 2 - dinoX };
  }

  /**
   * O sapo chefão: corre atrás do dino (move), pisca com os frames de hurt ao
   * levar dano, estende a língua se devorar, afunda ferido se morrer. Ele é
   * desenhado INTEIRO à esquerda (escala fixa sobre o corpo ≈72×60 da folha,
   * ancorado na esquerda); os frames de língua são mais largos e a língua
   * avança para a direita, sobre o dino deslocado. A barra de vida é grande,
   * no topo da tela.
   */
  function desenharChefe(mundo, mostrarBarra = true) {
    const c = mundo.chefao;
    if (!c || mundo.modo === 'caverna' || mundo.caverna?.visivel) return;
    const lag = ANIMACAO.chefe.ticksPorFrame;
    let sheet = imgChefeMove;
    let frames = ANIMACAO.chefe.move;
    let indice = Math.floor(mundo.tick / lag) % frames.length;
    let afunda = 0; // derrota: ele vai cedendo para baixo
    if (c.devorado) {
      // devoração: sapo PARADO na tela (sem avanço) — só a língua sai da boca,
      // agarra o dino e recolhe puxando ele para dentro (geometriaDevoracao)
      sheet = imgChefeTongue;
      frames = ANIMACAO.chefe.tongue;
      const dt = Math.max(0, mundo.tick - c.fimTick);
      indice = Math.min(frames.length - 1, Math.floor(dt / lag));
    } else if (c.vida <= 0) {
      sheet = imgChefeHurt;
      frames = ANIMACAO.chefe.hurt;
      indice = Math.floor(mundo.tick / (lag * 2)) % frames.length;
      afunda = Math.min(44, Math.max(0, mundo.tick - c.fimTick) * 1.2);
    } else if (mundo.tick - c.ultimoDanoTick < 18) {
      sheet = imgChefeHurt;
      frames = ANIMACAO.chefe.hurt;
      indice = Math.floor((mundo.tick - c.ultimoDanoTick) / 4) % frames.length;
    }

    const recorte = frames[indice];
    // Esquema do dono: o sapo INTEIRO à esquerda, o dino deslocado para a
    // direita dele (CHEFE.deslocamentoDinoPx, aplicado em desenhar()). A
    // escala cresce com a proximidade (vis) para ele "inchar" na tela
    // conforme o vão fecha — o sensor continua lendo o vão verdadeiro.
    const fracLonge = Math.min(1, Math.max(0, c.distanciaPx / CHEFE.distanciaMaxPx));
    const vis = Math.pow(1 - fracLonge, 0.35);
    const escalaFixa = 1.35 + vis * 0.45; // corpo ≈72×60 → ~97×81 (longe) a ~130×108 (colado)
    const w = recorte.w * escalaFixa;
    const h = recorte.h * escalaFixa;
    const x = 6 + vis * 26;
    const y = MUNDO.chaoY - h + afunda + 2;
    if (sheet && assetsCarregados) {
      try {
        if (c.devorado) {
          // Língua em duas partes: o corpo na escala cheia e o trecho da
          // língua comprimido para a ponta tocar o dino — a ponta acompanha
          // a recolhida (extensaoLingua), então a língua fica conectada ao
          // sapo e ao dino o tempo todo, puxando ele para a boca.
          const geo = geometriaDevoracao(mundo);
          const corpoSrc = Math.min(72, recorte.w);
          ctx.drawImage(sheet, recorte.x, recorte.y, corpoSrc, recorte.h, x, y, corpoSrc * escalaFixa, h);
          const linguaSrc = recorte.w - corpoSrc;
          const linguaDst = extensaoLingua(geo.dt) * escalaFixa * geo.fator;
          if (linguaSrc > 0 && linguaDst > 1) {
            ctx.drawImage(sheet, recorte.x + corpoSrc, recorte.y, linguaSrc, recorte.h, x + corpoSrc * escalaFixa, y, linguaDst, h);
          }
        } else {
          ctx.drawImage(sheet, recorte.x, recorte.y, recorte.w, recorte.h, x, y, w, h);
        }
      } catch {
        retangulo(x, y, w, h, '#2e7d32');
      }
    } else {
      retangulo(x, y, w, h, '#2e7d32'); // reserva visível sem sprite
    }

    // barra de vida grande no topo (esquema do dono: bloco vermelho com o
    // número ao lado). No treino o mundo é só o "representativo" e a barra
    // briga com o HUD da geração — lá ela fica desligada (mostrarBarra).
    if (mostrarBarra && c.vida > 0 && !c.devorado) {
      const bw = 420;
      const bh = 24;
      const bx = 10;
      const by = 10;
      retangulo(bx - 2, by - 2, bw + 4, bh + 4, '#1a1a1a');
      retangulo(bx, by, bw, bh, '#3a0d0d');
      const frac = Math.max(0, c.vida / CHEFE.vida);
      const enfurecido = c.vida <= CHEFE.limiarFuriaVida;
      const corBarra = enfurecido ? (Math.floor(mundo.tick / 15) % 2 === 0 ? '#ff5252' : '#ff9800') : '#e74c3c';
      retangulo(bx, by, bw * frac, bh, corBarra);
      texto(String(Math.ceil(c.vida)), bx + bw + 10, by + 17, '#ffffff', 14);
      if (enfurecido && Math.floor(mundo.tick / 20) % 2 === 0) {
        texto(traduzir('furioso'), bx + bw + 44, by + 17, '#ff5252', 12);
      }
    }
  }

  /**
   * Escolhe o sprite do cacto pela largura do hitbox
   * (VARIANTES_CACTO do core/mundo.js: 17, 25 e 56).
   */
  function recorteCacto(obs) {
    if (obs.largura <= 20) return ANIMACAO.cacto.pequeno;
    if (obs.largura <= 30) return ANIMACAO.cacto.medio;
    return ANIMACAO.cacto.grande;
  }

  /**
   * Desenha o dino. Sem sprite: retângulo cinza com olho (sempre visível).
   * Com sprite: animação derivada de mundo.tick (determinística).
   * @param {object} dino
   * @param {object} mundo
   * @param {string|null} [cor] tingimento (modo VS / multidão da F3); null = normal
   * @param {number} [deslocX] deslocamento cosmético no X (o "fantasma" do bot
   *   fica 4px atrás do humano — só visual, não toca na hitbox)
   */
  function desenharDino(dino, mundo, cor = null, deslocX = 0, t = 0) {
    // piscando enquanto invulnerável (logo depois de sair da caverna):
    // frames alternados apagados indicam que ele não pode tomar dano
    if (mundo.gracioso > 0 && Math.floor(mundo.tick / 5) % 2 === 0) return;

    const altura = dino.agachado ? MUNDO.dinoAlturaAgachado : MUNDO.dinoAltura;
    // dino.y são OS PÉS (guardado pela física em mundo.js) — é ele que sobe no
    // pulo. Usar chaoY aqui deixava o sprite colado no chão (só "piscava").
    const y = dino.y - altura;
    const dinoX = dino.x ?? MUNDO.dinoX;

    const corBase = cor ?? misturar(CORES.dinoFallback, '#ffffff', t);

    // Caindo no buraco: recorta na boca do tubo para o dino "sumir" dentro dele
    // conforme afunda (o tubo é desenhado depois, por cima).
    const caindo = dino.caindo === true;
    if (caindo) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, MUNDO.largura, MUNDO.chaoY + 8);
      ctx.clip();
    }

    if (!assetsCarregados || !imgPlayer) {
      // Fallback visível
      retangulo(dinoX + deslocX, y, MUNDO.dinoLargura, altura, corBase);
      retangulo(dinoX + deslocX + 28, y + 12, 5, 5, CORES.dinoOlho);
      retangulo(dinoX + deslocX + 31, y + 14, 2, 2, CORES.dinoPupila);
      if (caindo) ctx.restore();
      return;
    }

    const tick = ANIMACAO.dino.ticksPorFrame;
    let recorte;
    if (dino.agachado) {
      recorte = ANIMACAO.dino.agachado[Math.floor(mundo.tick / tick) % ANIMACAO.dino.agachado.length];
    } else if (!dino.noChao) {
      recorte = ANIMACAO.dino.pulo;
    } else if (mundo.config?.chefe) {
      // correndo do sapo: o frame assustado entra UM no ciclo (não é o único)
      recorte = CORRIDA_CHEFE[Math.floor(mundo.tick / tick) % CORRIDA_CHEFE.length];
    } else {
      recorte = ANIMACAO.dino.corrida[Math.floor(mundo.tick / tick) % ANIMACAO.dino.corrida.length];
    }

    // dia + noite em crossfade: à noite a folha vira a silhueta branca.
    // Tingido usa a folha RECORTADA (RECORTE_DINO) e o recorte deslocado.
    const rec = cor ? deslocarRecorte(recorte) : recorte;
    // noite cheia desenha SÓ a silhueta (o dia por baixo era fill em dobro)
    if (t >= 0.99) {
      const sheetNoite = cor ? tingir(imgPlayerTintaNoite, cor, 'noite') : imgPlayerNoite;
      desenharSprite(sheetNoite, rec, dinoX + deslocX, y, MUNDO.dinoLargura, altura, '#ffffff', true);
    } else {
      const sheetDia = cor ? tingir(imgPlayerTinta, cor, 'dia') : imgPlayer;
      desenharSprite(sheetDia, rec, dinoX + deslocX, y, MUNDO.dinoLargura, altura, corBase, true);
      comAlpha(t, () => {
        const sheetNoite = cor ? tingir(imgPlayerTintaNoite, cor, 'noite') : imgPlayerNoite;
        desenharSprite(sheetNoite, rec, dinoX + deslocX, y, MUNDO.dinoLargura, altura, '#ffffff', true);
      });
    }
    if (caindo) ctx.restore();
  }

  /**
   * Desenha um obstáculo (cacto, pássaro, moeda ou buraco).
   * @param {number} t fator da noite (0 dia … 1 noite), com crossfade
   */
  function desenharObstaculo(obs, mundo, t = 0, deslocX = 0) {
    // modo chefe: o mundo visual anda +deslocX (abre espaço p/ o sapo à esquerda)
    if (deslocX) obs = { ...obs, x: obs.x + deslocX };
    // buraco: tubo oval escuro no vão do chão (desenhado na camada de
    // entidades, ou seja, DEPOIS do dino — o dino que cai afunda dentro dele)
    if (obs.tipo === TIPO.BURACO) {
      desenharBuraco(obs, t);
      return;
    }

    // parede: muro alto feito com a textura de cerca do Cenario.png
    if (obs.tipo === TIPO.PAREDE) {
      desenharParede(obs, t);
      return;
    }

    // objeto arremessável do modo chefe: colorido sempre (como escudo/ímã)
    if (obs.tipo === TIPO.OBJETO) {
      desenharObjetoVariante(obs.variante, obs.x, obs.y ?? MUNDO.chaoY - obs.altura, obs.largura, obs.altura);
      return;
    }

    // escudo: item dourado-azulado flutuando. Fica colorido de dia e de noite
    // (é item raro; a silhueta branca o apagaria no fundo preto).
    if (obs.tipo === TIPO.ESCUDO) {
      const y = obs.y ?? MUNDO.chaoY - 55;
      const flutua = Math.sin(mundo.tick / 12) * 2; // só visual, deterministico
      if (!assetsCarregados || !imgEscudoItem) {
        retangulo(obs.x, y + flutua, obs.largura, obs.altura, '#4a90d9');
        return;
      }
      desenharSprite(imgEscudoItem, ANIMACAO.escudoItem, obs.x, y + flutua, obs.largura, obs.altura, '#4a90d9');
      return;
    }

    // ímã: item do tamanho de uma moeda; na mão fica menor (desenharImaNaMao)
    if (obs.tipo === TIPO.IMA) {
      const y = obs.y ?? MUNDO.chaoY - 50;
      const flutua = Math.sin(mundo.tick / 12 + 1) * 2;
      if (!assetsCarregados || !imgIma) {
        retangulo(obs.x, y + flutua, obs.largura, obs.altura, '#c0392b');
        return;
      }
      desenharSprite(imgIma, ANIMACAO.ima, obs.x, y + flutua, obs.largura, obs.altura, '#c0392b');
      return;
    }

    const y =
      obs.tipo === TIPO.PASSARO || obs.tipo === TIPO.MOEDA
        ? obs.y
        : MUNDO.chaoY - obs.altura;

    const corDia =
      obs.tipo === TIPO.MOEDA ? '#f1c40f' : obs.tipo === TIPO.PASSARO ? CORES.passaroFallback : CORES.cactoFallback;

    if (!assetsCarregados || !imgInimigos) {
      retangulo(obs.x, y, obs.largura, obs.altura, misturar(corDia, '#ffffff', t));
      ctx.strokeStyle = misturar(
        obs.tipo === TIPO.PASSARO ? CORES.passaroContorno : CORES.cactoContorno,
        '#ffffff',
        t,
      );
      ctx.lineWidth = 1;
      ctx.strokeRect(obs.x, y, obs.largura, obs.altura);
      return;
    }

    let recorte;
    if (obs.tipo === TIPO.MOEDA) {
      const idx = Math.floor(mundo.tick / ANIMACAO.moedaTicksPorFrame) % ANIMACAO.moeda.length;
      recorte = ANIMACAO.moeda[idx];
    } else if (obs.tipo === TIPO.PASSARO) {
      const idx = Math.floor(mundo.tick / ANIMACAO.passaroTicksPorFrame) % ANIMACAO.passaro.length;
      recorte = ANIMACAO.passaro[idx];
    } else {
      recorte = recorteCacto(obs);
    }

    if (t >= 0.99) {
      const sheetNoite = obs.tipo === TIPO.MOEDA ? imgMoedaNoite : imgInimigosNoite;
      desenharSprite(sheetNoite, recorte, obs.x, y, obs.largura, obs.altura, '#ffffff');
    } else {
      const sheetDia = obs.tipo === TIPO.MOEDA ? imgMoeda : imgInimigos;
      desenharSprite(sheetDia, recorte, obs.x, y, obs.largura, obs.altura, corDia);
      comAlpha(t, () => {
        const sheetNoite = obs.tipo === TIPO.MOEDA ? imgMoedaNoite : imgInimigosNoite;
        desenharSprite(sheetNoite, recorte, obs.x, y, obs.largura, obs.altura, '#ffffff');
      });
    }
  }

  /**
   * Parede: muro alto de pedra. Uma formação do sheet (stone pack) é esticada
   * sobre a hitbox inteira, em tons de cinza como o resto do jogo. Sem base
   * atrás: o desenho é a própria silhueta da pedra. À noite entra a silhueta
   * branca no crossfade.
   */
  function desenharParede(obs, t = 0) {
    const y = MUNDO.chaoY - obs.altura;
    if (!assetsCarregados || !imgPedra) {
      retangulo(obs.x, y, obs.largura, obs.altura, misturar('#8a8a8a', '#ffffff', t));
      ctx.strokeStyle = misturar('#4a4a4a', '#ffffff', t);
      ctx.lineWidth = 1;
      ctx.strokeRect(obs.x, y, obs.largura, obs.altura);
      return;
    }
    const rec = ANIMACAO.pedra[(obs.variante ?? 0) % ANIMACAO.pedra.length];
    const desenhar = (sheet) => {
      ctx.drawImage(sheet, rec.x, rec.y, rec.w, rec.h, obs.x, y, obs.largura, obs.altura);
    };
    if (t >= 0.99) desenhar(imgPedraNoite);
    else {
      desenhar(imgPedra);
      comAlpha(t, () => desenhar(imgPedraNoite));
    }
  }

  /**
   * Buraco: tubo oval escuro com borda, aberto no vão do chão.
   * À noite o fundo é preto, mas a borda clara mantém a boca visível.
   * Armadilha: borda avermelhada + `!` em cima (cair mata).
   */
  function desenharBuraco(obs, t = 0) {
    const raio = 8; // meia-altura da boca do tubo
    const armadilha = obs.armadilha === true;
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(obs.x + obs.largura / 2, MUNDO.chaoY, obs.largura / 2, raio, 0, 0, Math.PI * 2);
    ctx.fillStyle = misturar(armadilha ? '#2a0d0d' : '#1b1b1b', '#000000', t);
    ctx.fill();
    ctx.strokeStyle = armadilha
      ? misturar('#c0392b', '#ff6b6b', t)
      : misturar('#6f6f6f', '#e8e8e8', t);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // aviso de armadilha: `!` desenhado (sem sprite) acima da boca
    if (armadilha) {
      const cx = obs.x + obs.largura / 2;
      const cor = misturar('#c0392b', '#ff6b6b', t);
      retangulo(cx - 2, MUNDO.chaoY - 36, 4, 14, cor); // haste
      retangulo(cx - 2, MUNDO.chaoY - 19, 4, 4, cor); // ponto
    }
  }

  /**
   * Desenha uma faixa horizontal [inicio, fim) pulando os buracos: o que está
   * atrás (fundo/montanha) aparece no vão — é o "efeito de camadas".
   * @param {number} inicio
   * @param {number} fim
   * @param {{x:number, largura:number}[]} buracos
   * @param {(s:number, e:number) => void} desenharTrecho
   */
  function faixaComBuracos(inicio, fim, buracos, desenharTrecho) {
    // caso comum (sem buraco na tela): nem copia nem ordena
    if (!buracos || buracos.length === 0) {
      desenharTrecho(inicio, fim);
      return;
    }
    const ordenados = [...buracos].sort((a, b) => a.x - b.x);
    let cursor = inicio;
    for (const b of ordenados) {
      const a = Math.max(b.x, cursor);
      const z = Math.min(b.x + b.largura, fim);
      if (z <= a) continue;
      if (a > cursor) desenharTrecho(cursor, a);
      cursor = Math.max(cursor, z);
    }
    if (cursor < fim) desenharTrecho(cursor, fim);
  }

  /**
   * Pedaços do teto da caverna: fixos por seed. Antes eram regerados a cada
   * frame (criarSorteio + loop) mesmo com a caverna parada na tela.
   */
  function pedacosDaCaverna(seed) {
    if (pedacosCavernaSeed === seed) return pedacosCaverna;
    const rng = criarSorteio(seed + 7919);
    const pedacos = [];
    let x = 0;
    while (x < MUNDO.largura) {
      const w = 24 + Math.floor(rng() * 40);
      const h = 8 + Math.floor(rng() * 14);
      const pico = rng() < 0.45 ? 6 + Math.floor(rng() * 14) : 0;
      pedacos.push({ x, w, h, pico });
      x += w;
    }
    pedacosCaverna = pedacos;
    pedacosCavernaSeed = seed;
    return pedacos;
  }

  /**
   * Caverna abaixo do chão (só aparece depois que o dino entra).
   * Tudo procedural, gerado da seed do mundo — sem sprite.
   */
  function desenharCaverna(mundo) {
    const topo = MUNDO.chaoY + 3;
    const piso = MUNDO.chaoY + CAVERNA.profundidade;
    const baixo = MUNDO.altura + (mundo.cameraY ?? 0); // até onde a câmera mostra

    // interior escuro
    retangulo(0, topo, MUNDO.largura, baixo - topo, '#14141f');

    // luz fraca em volta do dino (para o dino escuro aparecer no escuro)
    const cx = (mundo.dino.x ?? MUNDO.dinoX) + MUNDO.dinoLargura / 2;
    const grad = ctx.createRadialGradient(cx, piso - 30, 10, cx, piso - 30, 220);
    grad.addColorStop(0, 'rgba(110, 110, 170, 0.30)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.save();
    ctx.fillStyle = grad;
    ctx.fillRect(0, topo, MUNDO.largura, baixo - topo);
    ctx.restore();

    // teto rochoso com estalactites (padrão fixo por seed, rola em parallax lento)
    const pedacos = pedacosDaCaverna(mundo.seed);
    const off = -((mundo.distancia * 0.5) % MUNDO.largura);
    for (const copia of [off, off + MUNDO.largura]) {
      for (const p of pedacos) {
        const px = copia + p.x;
        if (px > MUNDO.largura || px + p.w < 0) continue;
        retangulo(px, topo, p.w, p.h, '#2e2e42');
        if (p.pico > 0) {
          ctx.fillStyle = '#2e2e42';
          ctx.beginPath();
          ctx.moveTo(px + p.w * 0.3, topo + p.h - 1);
          ctx.lineTo(px + p.w * 0.5, topo + p.h + p.pico);
          ctx.lineTo(px + p.w * 0.7, topo + p.h - 1);
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    // piso rochoso da caverna
    retangulo(0, piso, MUNDO.largura, baixo - piso, '#3a3a52');
    retangulo(0, piso, MUNDO.largura, 2, '#5a5a78');

    // pedrinhas no piso (mesmo parallax do teto)
    for (const copia of [off, off + MUNDO.largura]) {
      for (let i = 0; i < 6; i++) {
        const px = copia + i * 110 + 20;
        if (px < -20 || px > MUNDO.largura) continue;
        retangulo(px, piso - 3, 10, 3, '#2e2e42');
      }
    }

    // rampa de saída: estrutura FIXA da caverna (não anda com o dino).
    // Fica à frente, subindo na diagonal para a direita: o dino corre até a
    // base dela e sobe pela borda esquerda.
    const base = CAVERNA.rampaBaseX;
    const comp = CAVERNA.rampaComprimento;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(base, piso);
    ctx.lineTo(base + comp, MUNDO.chaoY);
    ctx.lineTo(base + comp + 50, MUNDO.chaoY);
    ctx.lineTo(base + 50, piso);
    ctx.closePath();
    ctx.fillStyle = '#4a4a66';
    ctx.fill();
    ctx.strokeStyle = '#6a6a8a';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  // ---------- chuva de asteroides (noite) ----------
  let asteroides = null;
  let asteroidesSeed = null;

  /** Parâmetros fixos da chuva, derivados da seed do mundo (determinístico). */
  function prepararAsteroides(seed) {
    if (asteroidesSeed === seed) return;
    const rng = criarSorteio(seed + 4242);
    asteroides = [];
    for (let i = 0; i < 9; i++) {
      asteroides.push({
        x0: rng() * MUNDO.largura,
        deriva: (rng() - 0.5) * 220, // deriva lateral ao longo da queda
        ciclo: 150 + Math.floor(rng() * 170), // ticks para cruzar o céu
        fase: rng(), // defasa cada asteroide
        tamanho: 1.5 + rng() * 2,
      });
    }
    asteroidesSeed = seed;
  }

  /**
   * Chuva de asteroides: só de noite (alpha = fator da noite), decorativa e
   * determinística (posição = f(tick, seed do mundo)). Some perto do chão para
   * não encostar na linha e não aparece dentro da caverna.
   */
  function desenharAsteroides(mundo, t) {
    if (t <= 0.01) return;
    if (mundo.modo === 'caverna' || mundo.caverna?.visivel) return;
    prepararAsteroides(mundo.seed);
    const teto = MUNDO.chaoY - 30; // não desce até o chão
    for (const a of asteroides) {
      const p = ((mundo.tick / a.ciclo) + a.fase) % 1; // 0 (topo) .. 1 (perto do chão)
      const y = p * teto;
      const x = (((a.x0 + p * a.deriva) % MUNDO.largura) + MUNDO.largura) % MUNDO.largura;
      const alpha = t * Math.min(1, p * 6) * Math.min(1, (1 - p) * 4);
      if (alpha <= 0.02) continue;

      const tam = a.tamanho;
      ctx.save();
      ctx.globalAlpha = Math.min(1, alpha);
      // rastro
      const grad = ctx.createLinearGradient(x + tam * 5, y - tam * 7, x, y);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(1, 'rgba(255,255,255,0.9)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = Math.max(1, tam * 0.7);
      ctx.beginPath();
      ctx.moveTo(x + tam * 5, y - tam * 7);
      ctx.lineTo(x, y);
      ctx.stroke();
      // corpo
      ctx.fillStyle = '#e8e8e8';
      ctx.beginPath();
      ctx.arc(x, y, tam, 0, Math.PI * 2);
      ctx.fill();
      // cratera
      ctx.fillStyle = '#8a8a8a';
      ctx.fillRect(x - tam * 0.4, y - tam * 0.4, tam * 0.5, tam * 0.5);
      ctx.restore();
    }
  }

  /**
   * Cenário: fundo sólido + montanha em parallax + faixa de chão rolando
   * (a faixa acompanha mundo.distancia, então dá a sensação de movimento).
   * Buracos no chão são vãos: a faixa e a linha do chão são cortadas neles.
   * Nada de créditos/decorações da sheet.
   */
  function desenharCenario(mundo, nuvens = []) {
    // modo chefe: céu avermelhado/alaranjado o jogo todo (sem ciclo dia/noite
    // — as entidades lá de baixo usam t=0 em desenhar())
    const ceuChefe = mundo.config?.chefe === true;
    const t = ceuChefe ? 0 : fatorNoite(mundo);
    const cameraY = mundo.cameraY ?? 0;
    // fundo: branco de dia, preto de noite, misturado na transição.
    // A altura extra cobre a área descoberta quando a câmera desce.
    if (ceuChefe) {
      const grad = ctx.createLinearGradient(0, 0, 0, MUNDO.chaoY);
      grad.addColorStop(0, '#7a2410');
      grad.addColorStop(0.65, '#c1440e');
      grad.addColorStop(1, '#e8843c');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, MUNDO.largura, MUNDO.chaoY + cameraY);
      // abaixo do chão: basalto escuro (não o laranja do céu esticado)
      retangulo(0, MUNDO.chaoY + cameraY, MUNDO.largura, MUNDO.altura, '#571f0a');
    } else {
      retangulo(0, 0, MUNDO.largura, MUNDO.altura + cameraY, misturar(CORES.fundo, '#000000', t));
    }

    // Nuvens e asteroides são céu: desenham ANTES da montanha (logo abaixo)
    // para o contorno dela passar por cima, em vez de eles a atravessarem.
    // No modo chefe não tem nuvem: céu de cinza e brasa, só asteroides.
    for (const n of ceuChefe ? [] : nuvens) {
      const s = n.tamanho;
      const larg = 60 * s;
      const alt = 20 * s;
      if (assetsCarregados && imgCenario) {
        if (t >= 0.99) {
          desenharSprite(imgCenarioNoite, ANIMACAO.nuvem, n.x, n.y, larg, alt, '#ffffff');
        } else {
          desenharSprite(imgCenario, ANIMACAO.nuvem, n.x, n.y, larg, alt, CORES.nuvem);
          comAlpha(t, () => desenharSprite(imgCenarioNoite, ANIMACAO.nuvem, n.x, n.y, larg, alt, '#ffffff'));
        }
      } else {
        retangulo(n.x, n.y, larg, alt, misturar(CORES.nuvem, '#ffffff', t));
        retangulo(n.x + 10 * s, n.y - 8 * s, 40 * s, 14 * s, misturar(CORES.nuvemDestaque, '#ffffff', t));
      }
    }
    desenharAsteroides(mundo, ceuChefe ? 1 : t); // no chefe, chuva o tempo todo

    // caverna só depois que o dino entra (fica invisível antes)
    if (mundo.caverna && mundo.caverna.visivel) desenharCaverna(mundo);

    // vãos dos buracos, em coordenadas de tela (o mundo rola, o x já vem certo)
    const buracos = mundo.obstaculos
      .filter((o) => o.tipo === TIPO.BURACO)
      .map((o) => ({ x: o.x, largura: o.largura }));

    if (assetsCarregados && imgCenario) {
      // Montanha já composta (interior preenchido + contorno), parallax lento
      const m = ANIMACAO.montanha;
      const periodoM = 900;
      const offM = -(((mundo.distancia * 0.25) % periodoM));
      const desenharMontanha = (montanha) => {
        for (const dx of [offM, offM + periodoM]) {
          ctx.drawImage(montanha, dx, MUNDO.chaoY - m.h);
        }
      };
      if (ceuChefe) {
        if (montanhaChefe) desenharMontanha(montanhaChefe);
      } else if (t >= 0.99) {
        if (montanhaNoite) desenharMontanha(montanhaNoite);
      } else {
        if (montanhaDia) desenharMontanha(montanhaDia);
        comAlpha(t, () => {
          if (montanhaNoite) desenharMontanha(montanhaNoite);
        });
      }

      // Faixa do chão — rola na velocidade cheia, cortada nos buracos
      const g = ANIMACAO.chao;
      const offG = -(mundo.distancia % g.w);
      // linha do sheet está em y33-34 do retângulo (topo em y25) => desloca -8
      // para a linha cair exatamente em MUNDO.chaoY
      const desenharChao = (sheet) => {
        for (const copiaX of [offG, offG + g.w]) {
          faixaComBuracos(copiaX, copiaX + g.w, buracos, (s, e) => {
            const sx = (((s - copiaX) % g.w) + g.w) % g.w;
            ctx.drawImage(sheet, g.x + sx, g.y, e - s, g.h, s, MUNDO.chaoY - 8, e - s, g.h);
          });
        }
      };
      if (t >= 0.99) desenharChao(imgCenarioNoite);
      else {
        desenharChao(imgCenario);
        comAlpha(t, () => desenharChao(imgCenarioNoite));
      }
    }

    // Linha sólida do chão por cima da faixa — também cortada nos buracos
    const corLinha = misturar(CORES.chao, '#ffffff', t);
    faixaComBuracos(0, MUNDO.largura, buracos, (s, e) => {
      retangulo(s, MUNDO.chaoY, e - s, 2, corLinha);
    });

    // linha de chegada da corrida (xadrez), quando entra na tela
    if (mundo.config && mundo.config.corrida) {
      const xChegada = MUNDO.dinoX + (CORRIDA.metaPx - mundo.distancia);
      if (xChegada > -10 && xChegada < MUNDO.largura + 10) {
        for (let y = 0; y < MUNDO.altura; y += 16) {
          retangulo(xChegada, y, 5, 8, Math.floor(y / 8) % 2 === 0 ? '#222222' : '#ffffff');
        }
      }
    }

    // chuva de asteroides por cima de tudo (só de noite; não encosta no chão)
  }

  /**
   * Escurecimento curto na saída da caverna. O dino termina a subida lá na
   * direita e volta para a posição normal: o fade esconde essa troca de cena.
   */
  function desenharFadeSaida(mundo) {
    const fadeTicks = 12;
    let escuro = 0;
    if (mundo.modo === 'caverna' && mundo.caverna.subindo > 0) {
      escuro = Math.max(0, (fadeTicks - mundo.caverna.subindo) / fadeTicks);
    } else if (mundo.caverna.fade > 0) {
      escuro = mundo.caverna.fade / fadeTicks;
    }
    if (escuro <= 0) return;
    ctx.fillStyle = `rgba(0, 0, 0, ${escuro.toFixed(3)})`;
    ctx.fillRect(0, 0, MUNDO.largura, MUNDO.altura);
  }

  /**
   * Nick do jogador acima do dino (cosmético F6b). Só o dino humano recebe;
   * é puramente visual (não toca em hitbox/simulação). Pisca junto com o dino
   * quando invulnerável. fonte 'pixel' usa a Press Start 2P da página.
   */
  function desenharNick(mundo, nick, deslocX) {
    const dino = mundo.dino;
    if (mundo.gracioso > 0 && Math.floor(mundo.tick / 5) % 2 === 0) return;
    const altura = dino.agachado ? MUNDO.dinoAlturaAgachado : MUNDO.dinoAltura;
    const x = (dino.x ?? MUNDO.dinoX) + deslocX + MUNDO.dinoLargura / 2;
    const y = dino.y - altura - 6;
    ctx.save();
    ctx.font = nick.fonte === 'mono' ? '10px monospace' : '8px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    // contorno escuro: o nick precisa legir no céu claro (dia) e no escuro (noite)
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
    ctx.strokeText(nick.texto, x, y);
    ctx.fillStyle = nick.cor ?? '#ffffff';
    ctx.fillText(nick.texto, x, y);
    ctx.restore();
  }

  /**
   * Desenha um frame completo.
   * @param {object} mundo
   * @param {object} info { pontos, recorde, estado, cor?, mensagem?, vs? }
   * @param {number} [frame] (legado — a animação agora sai de mundo.tick)
   * @param {object[]} [particulas] partículas de poeira
   * @param {object[]} [nuvens] nuvens de fundo
   * @param {object|null} [dinoExtra] segundo dino (modo VS): { dino, mundo, cor, deslocX }
   *   — desenhado ANTES do principal, que fica por cima
   */
  function desenhar(mundo, info = {}, frame = 0, particulas = [], nuvens = [], dinoExtra = null) {
    const t = mundo.config?.chefe ? 0 : fatorNoite(mundo); // chefão: sprites a cores no céu laranja
    const cameraY = mundo.cameraY ?? 0;

    // a câmera desce para enquadrar a caverna; o HUD não se move
    if (cameraY > 0) {
      ctx.save();
      ctx.translate(0, -cameraY);
    }

    // 1) Cenário (inclui nuvens e asteroides, atrás da montanha)
    desenharCenario(mundo, nuvens);

    // 3) Entidades — DINO SEMPRE DESENHADO
    if (dinoExtra) {
      desenharDino(dinoExtra.dino, dinoExtra.mundo, dinoExtra.cor ?? null, dinoExtra.deslocX ?? 0, t);
    }
    // modo chefe: o sapo entra inteiro à esquerda e o dino (e o resto do
    // mundo visual) anda para a direita dele — esquema do dono na F8
    const deslocChefe = mundo.config?.chefe ? CHEFE.deslocamentoDinoPx : 0;
    // devorado pelo chefão: o dino é desenhado ANTES do sapo (o corpo dele
    // cobre o dino conforme ele entra na boca) e arrastado pela língua que
    // recolhe, até sumir dentro da boca; fora da devoração, a ordem é a de sempre
    const devoradoHa = mundo.chefao?.devorado ? mundo.tick - mundo.chefao.fimTick : -1;
    if (devoradoHa >= 0) {
      if (devoradoHa < CHEFE.devorarAnimTicks - 4) {
        const geo = geometriaDevoracao(mundo);
        desenharDino(mundo.dino, mundo, info.cor ?? null, geo.deslocDino, t);
      }
      desenharChefe(mundo);
    } else {
      desenharChefe(mundo);
      desenharDino(mundo.dino, mundo, info.cor ?? null, deslocChefe, t);
    }
    if (info.nick?.texto) desenharNick(mundo, info.nick, deslocChefe);
    for (const obs of mundo.obstaculos) {
      desenharObstaculo(obs, mundo, t, deslocChefe);
    }
    desenharProjeteis(mundo, deslocChefe);

    // escudo por cima das entidades: fica visível mesmo quando o dino pisca
    // (invulnerável) logo depois de a bolha quebrar
    if (dinoExtra) {
      desenharEscudo(dinoExtra.dino, dinoExtra.mundo, dinoExtra.deslocX ?? 0);
      desenharImaNaMao(dinoExtra.dino, dinoExtra.mundo, dinoExtra.deslocX ?? 0);
    }
    // na devoração o escudo/ímã não acompanham o dino arrastado: somem com ele
    if (devoradoHa < 0) {
      desenharEscudo(mundo.dino, mundo, deslocChefe);
      desenharImaNaMao(mundo.dino, mundo, deslocChefe);
    }

    // 5) Partículas de poeira
    for (const p of particulas) {
      const alpha = Math.max(0, p.vida / 0.7);
      ctx.globalAlpha = alpha;
      retangulo(p.x + deslocChefe, p.y, 3, 3, CORES.particula);
      ctx.globalAlpha = 1;
    }

    // fim do mundo "com câmera": HUD e PiP ficam fixos
    if (cameraY > 0) ctx.restore();

    // escurece a saída da caverna (a troca de cena fica escondida)
    desenharFadeSaida(mundo);

    // barra de progresso da corrida no topo: no VS, você e bot; nos outros
    // desenhos de corrida (campeão do treino), o mundo sozinho
    if (info.vs) {
      const larguraBarra = 440;
      const xBarra = (MUNDO.largura - larguraBarra) / 2;
      barraProgressoCorrida(xBarra, 8, larguraBarra, info.vs.humanoPx / info.vs.meta, '#535353', traduzir('voceMaiusc'));
      barraProgressoCorrida(xBarra, 24, larguraBarra, info.vs.botPx / info.vs.meta, '#b8860b', traduzir('botMaiusc'));
    } else if (mundo.config?.corrida) {
      barraProgressoCorrida((MUNDO.largura - 440) / 2, 8, 440, mundo.distancia / CORRIDA.metaPx, '#b8860b', traduzir('progressoCampeao'));
    }

    // 6) HUD — a página do jogo mostra as estatísticas num painel HTML externo
    // (info.semHud), para o canvas ficar limpo; sem a flag, desenha aqui mesmo
    // (compatibilidade com quem chamar desenhar() sem painel).
    if (!info.semHud) {
      const distTexto = mundo.config && mundo.config.corrida
        ? `${traduzir('hudDistancia')}${Math.floor(mundo.distancia)}/${CORRIDA.metaPx}px`
        : `${traduzir('hudDistancia')}${Math.floor(mundo.distancia)}px`;
      texto(distTexto, 10, 16);
      texto(`${traduzir('hudPontos')}${info.pontos ?? 0}`, 10, 30);
      texto(`${traduzir('recordeRotulo')}: ${info.recorde ?? 0}`, 10, 44);
      texto(`${traduzir('hudObstaculos')}${mundo.obstaculosPassados}`, 10, 58);
      texto(`${traduzir('hudMoedas')}${mundo.moedasPegadas || 0}`, 10, 72);
      texto(`${traduzir('rotVelocidade')}: ${Math.floor(mundo.velocidade)} px/s`, 10, 86);
      texto(`${traduzir('rotCiclo')}: ${mundo.ciclo.noite ? traduzir('cicloNoite') : traduzir('cicloDia')}`, 10, 100);
      if (mundo.chefao) {
        texto(`${traduzir('hudChefao')}${mundo.chefao.vida}/100 HP`, 10, 114, '#c0392b');
        texto(`${traduzir('hudBatidas')}${mundo.chefao.batidas}/${CHEFE.maxBatidas}`, 10, 128, '#c0392b');
      }
      if (mundo.modo === 'caverna') {
        const restante =
          mundo.caverna.subindo > 0 ? traduzir('saindoCaverna') : `${(mundo.caverna.ticksRestantes / 60).toFixed(1)}s`;
        texto(`${traduzir('hudCaverna')}${restante}`, 10, 114);
      }
    }

    // placar do modo VS (canto superior direito) — corrida até a meta
    if (info.vs && !info.semHud) {
      const v = info.vs;
      texto(`${traduzir('voceMaiusc')}: ${v.humanoPx}/${v.meta}px`, MUNDO.largura - 195, 16, CORES.texto);
      texto(`${traduzir('botMaiusc')}:  ${v.botPx}/${v.meta}px`, MUNDO.largura - 195, 30, '#b8860b');
      if (info.boost) {
        if (info.boost.ativo) texto(traduzir('boostAtivo'), MUNDO.largura - 195, 44, '#2a7e3f');
        else if (info.boost.disponivel) texto('BOOST: ↓↓↓', MUNDO.largura - 195, 44, '#c0392b');
      }
      // placar da campanha (melhor de 3): nível, round e placar você×bot
      if (info.campanha) {
        const c = info.campanha;
        texto(
          `${traduzir('campanhaNivel')} ${c.nivel} · ${traduzir('campanhaRound')} ${c.round}/${c.total} · ${c.placarVoce}×${c.placarBot}`,
          MUNDO.largura - 195,
          58,
          '#8e44ad',
        );
      }
    }

    // no céu laranja do chefe o vermelho padrão some: usa marrom bem escuro
    const corFim = mundo.config?.chefe ? '#3d0a00' : CORES.textoGameOver;
    if (info.estado === 'morreu') {
      texto('GAME OVER', MUNDO.largura / 2 - 24, MUNDO.altura / 2 - 10, corFim, 16);
      texto(traduzir('espacoReiniciar'), MUNDO.largura / 2 - 42, MUNDO.altura / 2 + 8, corFim, 10);
    }

    if (info.estado === 'venceu') {
      texto(traduzir('chegou'), MUNDO.largura / 2 - 24, MUNDO.altura / 2 - 10, corFim, 16);
      texto(traduzir('espacoReiniciar'), MUNDO.largura / 2 - 42, MUNDO.altura / 2 + 8, corFim, 10);
    }

    if (info.estado === 'iniciando') {
      texto(traduzir('espacoComecar'), MUNDO.largura / 2 - 38, MUNDO.altura / 2, CORES.texto, 12);
    }

    // banner central genérico (fases do modo VS)
    if (info.mensagem) {
      ctx.font = '12px monospace';
      const largura = ctx.measureText(info.mensagem).width;
      texto(info.mensagem, (MUNDO.largura - largura) / 2, MUNDO.altura / 2, corFim, 12);
    }

    // picture-in-picture do bot (modo corrida) — interno só sem painel externo
    if (info.pip && !info.semHud) desenharPip(info.pip.mundo, t);
  }

  /**
   * Mini-visão do mundo do bot (PiP) no canto superior direito.
   * O jogador é sempre a câmera principal; o bot aparece aqui.
   */
  function desenharPip(mundo, t, caixa = { x: MUNDO.largura - 200, y: 52, largura: 190, altura: 92 }) {
    // escala proporcional à caixa: 190px de largura mostram 380px de mundo
    const s = caixa.largura / 380;
    const tamanhoRotulo = Math.max(10, caixa.largura / 19);

    ctx.save();
    ctx.fillStyle = misturar('#f7f7f7', '#000000', t);
    ctx.fillRect(caixa.x, caixa.y, caixa.largura, caixa.altura);
    ctx.strokeStyle = '#b8860b';
    ctx.lineWidth = Math.max(1, caixa.largura / 190);
    ctx.strokeRect(caixa.x + 0.5, caixa.y + 0.5, caixa.largura - 1, caixa.altura - 1);

    ctx.beginPath();
    ctx.rect(caixa.x, caixa.y, caixa.largura, caixa.altura);
    ctx.clip();
    // desloca para o chão (chaoY) cair perto do rodapé da caixa: sobra mais
    // céu em cima, onde vêm os próximos obstáculos
    ctx.translate(caixa.x + 30 - (mundo.dino?.x ?? MUNDO.dinoX) * s, caixa.y + caixa.altura - 12 - MUNDO.chaoY * s);
    ctx.scale(s, s);

    // chão
    ctx.fillStyle = misturar(CORES.chao, '#ffffff', t);
    ctx.fillRect(-40, MUNDO.chaoY, caixa.largura / s + 80, 2);

    // obstáculos da janela
    for (const obs of mundo.obstaculos) {
      if (obs.x + obs.largura < -40 || obs.x > caixa.largura / s) continue;
      const y = obs.y !== undefined ? obs.y : MUNDO.chaoY - obs.altura;
      ctx.fillStyle =
        obs.tipo === TIPO.MOEDA
          ? '#f1c40f'
          : obs.tipo === TIPO.ESCUDO
          ? '#4a90d9'
          : obs.tipo === TIPO.IMA
          ? '#c0392b'
          : obs.tipo === TIPO.PASSARO
          ? CORES.passaroFallback
          : obs.tipo === TIPO.BURACO
          ? '#333333'
          : obs.tipo === TIPO.PAREDE
          ? '#8a8a8a'
          : CORES.cactoFallback;
      ctx.fillRect(obs.x, y, obs.largura, Math.max(2, obs.altura));
    }

    desenharDino(mundo.dino, mundo, CORES.bot, 0, t);
    ctx.restore();

    // rótulo + aviso se o bot estiver na caverna (fora da janela da superfície)
    if (mundo.modo !== 'superficie') {
      ctx.save();
      ctx.fillStyle = '#14141f';
      ctx.fillRect(caixa.x + 1, caixa.y + 1, caixa.largura - 2, caixa.altura - 2);
      ctx.restore();
      texto('BOT · CAVERNA', caixa.x + 8, caixa.y + caixa.altura / 2, '#e8e8e8', tamanhoRotulo);
    } else {
      texto('BOT', caixa.x + 6, caixa.y + Math.max(12, tamanhoRotulo * 1.2), '#b8860b', tamanhoRotulo);
    }
  }

  /**
   * PiP externo: desenha a mini-visão do bot ocupando o canvas inteiro deste
   * renderer (a página usa um canvas separado na barra lateral, em vez do
   * quadradinho dentro do canvas principal).
   */
  function desenharPipExterno(mundoBot) {
    desenharPip(mundoBot, fatorNoite(mundoBot), { x: 0, y: 0, largura: MUNDO.largura, altura: MUNDO.altura });
  }

  /**
   * Desenha a visualização de treino (F3): cenário + obstáculos UMA vez (todos
   * os mundos têm os mesmos, por construção do motor) + a população VIVA
   * tingida por indivíduo. Mortos somem da tela.
   *
   * @param {object} mundo mundo representativo (só cenário/obstáculos/tick)
   * @param {object[]} individuos indivíduos do motor (.mundo, .pronto)
   * @param {object} info { geracao, vivos, recorde, lider }
   */
  function desenharTreino(mundo, individuos, info = {}) {
    const t = mundo.config?.chefe ? 0 : fatorNoite(mundo);
    const cameraY = mundo.cameraY ?? 0;
    if (cameraY > 0) {
      ctx.save();
      ctx.translate(0, -cameraY);
    }

    desenharCenario(mundo);

    const baseChefe = mundo.config?.chefe ? CHEFE.deslocamentoDinoPx : 0;
    desenharChefe(mundo, false); // sapo do MUNDO REPRESENTATIVO (os outros têm o deles)
    for (const obs of mundo.obstaculos) desenharObstaculo(obs, mundo, t, baseChefe);
    desenharProjeteis(mundo, baseChefe);

    const total = individuos.length;
    const emCorrida = mundo.config && mundo.config.corrida;
    // Clássico: todos juntos no mesmo x (enxerga o cenário, sem colunas).
    // Corrida: o bando fica ancorado à ESQUERDA; quem está mais rápido avança
    // para a direita (posição relativa ao mais lento, que fica em x=30).
    const vivos = individuos.filter((ind) => !ind.pronto);
    const minProgresso = emCorrida
      ? Math.min(...vivos.map((ind) => ind.mundo.distancia))
      : 0;
    const deslocDeIndividual = (ind) => {
      if (mundo.config?.chefe) return CHEFE.deslocamentoDinoPx; // turma deslocada p/ caber o sapo
      if (!emCorrida) return 0;
      return Math.min(560, Math.max(0, (ind.mundo.distancia - minProgresso) * 0.4));
    };

    for (let i = 0; i < total; i++) {
      const ind = individuos[i];
      if (ind.pronto || ind === info.lider) continue; // mortos somem da tela
      desenharDino(ind.mundo.dino, ind.mundo, corDoIndividuo(i, total), deslocDeIndividual(ind), t);
    }

    const lider = info.lider;
    if (lider && !lider.pronto) {
      const deslocLider = deslocDeIndividual(lider);
      desenharDino(lider.mundo.dino, lider.mundo, '#f2c94c', deslocLider, t);
      // só o líder mostra a bolha/ímã: 200 sobrepostos virariam um borrão
      desenharEscudo(lider.mundo.dino, lider.mundo, deslocLider);
      desenharImaNaMao(lider.mundo.dino, lider.mundo, deslocLider);

      // marcador acima do líder (ele muda conforme quem sobrevive mais)
      const d = lider.mundo.dino;
      const alt = d.agachado ? MUNDO.dinoAlturaAgachado : MUNDO.dinoAltura;
      const cx = (d.x ?? MUNDO.dinoX) + deslocLider + MUNDO.dinoLargura / 2;
      const yTopo = d.y - alt;
      ctx.fillStyle = '#f2c94c';
      ctx.beginPath();
      ctx.moveTo(cx - 5, yTopo - 12);
      ctx.lineTo(cx + 5, yTopo - 12);
      ctx.lineTo(cx, yTopo - 5);
      ctx.closePath();
      ctx.fill();
    }

    if (cameraY > 0) ctx.restore();

    // barra de progresso da corrida do líder, no topo (só no modo corrida)
    if (mundo.config?.corrida && info.lider) {
      barraProgressoCorrida((MUNDO.largura - 440) / 2, 8, 440, info.lider.mundo.distancia / CORRIDA.metaPx, '#b8860b', traduzir('progressoLider'));
    }

    // HUD do treino
    texto(`${traduzir('geracaoRotulo')}: ${info.geracao ?? 1}`, 10, 16);
    texto(`${traduzir('vivosRotulo')}: ${info.vivos ?? 0}/${total}`, 10, 30);
    texto(`Tick: ${mundo.tick}`, 10, 44);
    texto(`${traduzir('recordeRotulo')}: ${info.recorde ?? 0}`, 10, 58);
    if (info.mensagem) {
      texto(info.mensagem, MUNDO.largura / 2 - 50, MUNDO.altura / 2, CORES.texto, 12);
    }
  }

  return { carregar, carregarItens, desenhar, desenharTreino, desenharPipExterno };
}

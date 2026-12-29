// src/painel.js
// Os painéis da visualização de treino (F3):
//   - gráfico de aptidão por geração (melhor / média / mediana) — canvas 2D puro
//   - inspetor de cérebro: nós, pesos e ativações da rede ao vivo
//
// Assim como render.js: todos os helpers de desenho vivem DENTRO de
// criarPainel, fechados sobre o ctx de cada canvas. Nada de física aqui —
// este módulo só recebe números prontos e desenha.

import { t } from './idioma.js';

const CORES = {
  fundo: '#ffffff',
  texto: '#9a9a9a',
  textoForte: '#535353',
  melhor: '#c0392b',
  media: '#2d7dd2',
  mediana: '#2a7e3f',
  eixo: '#d9d9d9',
  arestaPos: '#2a7e3f',
  arestaNeg: '#c0392b',
  noBorda: '#535353',
  noVazio: '#f0f0f0',
  escolhido: '#c0392b',
};

// rótulos do inspetor de cérebro: chaves do dicionário de idioma (a entrada
// tem 7 sensores desde o modo chefe; o 7º é a distância do chefão)
const CHAVES_ENTRADA = ['sensorDist', 'sensorLarg', 'sensorAlt', 'sensorVel', 'sensorTipo', 'sensorAr', 'sensorChefe'];
const CHAVES_SAIDA = ['saidaNada', 'saidaPular', 'saidaAgachar'];

/**
 * Cria o painel de gráficos.
 * @param {HTMLCanvasElement} canvasGrafico
 * @param {HTMLCanvasElement} canvasRede
 */
export function criarPainel(canvasGrafico, canvasRede) {
  const ctxG = canvasGrafico.getContext('2d');
  const ctxR = canvasRede.getContext('2d');

  // ---------------------------------------------------------------------------
  // Gráfico: aptidão por geração
  // ---------------------------------------------------------------------------

  /**
   * @param {{geracao:number, melhor:number, media:number, mediana:number}[]} historico
   */
  function desenharGrafico(historico) {
    const w = canvasGrafico.width;
    const h = canvasGrafico.height;
    ctxG.fillStyle = CORES.fundo;
    ctxG.fillRect(0, 0, w, h);

    if (!historico || historico.length === 0) {
      ctxG.fillStyle = CORES.texto;
      ctxG.font = '12px monospace';
      ctxG.fillText(t('aguardandoGeracao'), 16, h / 2);
      return;
    }

    const margem = { esq: 44, dir: 10, topo: 24, base: 20 };
    const larg = w - margem.esq - margem.dir;
    const alt = h - margem.topo - margem.base;

    // janela: últimas 80 gerações (o passado fica visível, o recente entra)
    const janela = historico.slice(-80);
    const inicio = janela[0].geracao;

    let maxY = 1;
    for (const l of janela) maxY = Math.max(maxY, l.melhor);
    maxY *= 1.1;

    const px = (ger) => margem.esq + ((ger - inicio) / Math.max(1, janela.length - 1)) * larg;
    const py = (v) => margem.topo + alt - (v / maxY) * alt;

    // grade + eixo Y
    ctxG.strokeStyle = CORES.eixo;
    ctxG.lineWidth = 1;
    ctxG.fillStyle = CORES.texto;
    ctxG.font = '9px monospace';
    for (let i = 0; i <= 4; i++) {
      const v = (maxY / 4) * i;
      const y = Math.round(py(v)) + 0.5;
      ctxG.beginPath();
      ctxG.moveTo(margem.esq, y);
      ctxG.lineTo(w - margem.dir, y);
      ctxG.stroke();
      ctxG.fillText(String(Math.round(v)), 4, y + 3);
    }

    // séries
    const series = [
      { chave: 'melhor', rotulo: t('rotMelhor'), cor: CORES.melhor },
      { chave: 'media', rotulo: t('rotMedia'), cor: CORES.media },
      { chave: 'mediana', rotulo: t('rotMediana'), cor: CORES.mediana },
    ];
    for (const s of series) {
      ctxG.strokeStyle = s.cor;
      ctxG.lineWidth = s.chave === 'melhor' ? 2 : 1.2;
      ctxG.beginPath();
      janela.forEach((l, i) => {
        const x = px(l.geracao);
        const y = py(l[s.chave]);
        if (i === 0) ctxG.moveTo(x, y);
        else ctxG.lineTo(x, y);
      });
      ctxG.stroke();
    }

    // legenda
    ctxG.font = '10px monospace';
    let lx = margem.esq;
    for (const s of series) {
      ctxG.fillStyle = s.cor;
      ctxG.fillRect(lx, 8, 10, 3);
      ctxG.fillStyle = CORES.textoForte;
      ctxG.fillText(s.rotulo, lx + 14, 12);
      lx += 14 + ctxG.measureText(s.rotulo).width + 12;
    }

    // rótulo da geração mais recente
    ctxG.fillStyle = CORES.texto;
    const ultima = janela[janela.length - 1];
    ctxG.fillText(`${t('geracaoMinuscula')} ${ultima.geracao}`, w - margem.dir - 90, h - 6);
  }

  // ---------------------------------------------------------------------------
  // Inspetor de cérebro: 6 -> 8 -> 3 com pesos e ativações
  // ---------------------------------------------------------------------------

  /**
   * @param {object} p
   * @param {object} p.genoma { arquitetura, pesos }
   * @param {Float64Array[]} p.buffers ativação por camada (entrada, oculta, saída)
   * @param {number} p.acao índice da ação escolhida (argmax)
   * @param {string} p.titulo
   */
  function desenharRede({ genoma, buffers, acao, titulo }) {
    const w = canvasRede.width;
    const h = canvasRede.height;
    ctxR.fillStyle = CORES.fundo;
    ctxR.fillRect(0, 0, w, h);

    if (!genoma || !buffers) {
      ctxR.fillStyle = CORES.texto;
      ctxR.font = '12px monospace';
      ctxR.fillText(t('semDados'), 16, h / 2);
      return;
    }

    const camadas = genoma.arquitetura;
    const raio = 9;
    const margemY = 34;

    // posição dos nós: uma coluna por camada
    const colunas = camadas.map((n, l) => {
      const x = 64 + (l * (w - 150)) / (camadas.length - 1);
      const passo = n > 1 ? (h - margemY * 2) / (n - 1) : 0;
      const nos = [];
      for (let j = 0; j < n; j++) {
        nos.push({ x, y: n === 1 ? h / 2 : margemY + j * passo });
      }
      return nos;
    });

    // arestas (atrás dos nós): espessura/opacidade = |peso|
    for (let l = 0; l < camadas.length - 1; l++) {
      const nEntrada = camadas[l];
      const pesos = genoma.pesos[l];
      for (let j = 0; j < camadas[l + 1]; j++) {
        const base = j * nEntrada;
        for (let i = 0; i < nEntrada; i++) {
          const peso = pesos[base + i];
          const forca = Math.min(1, Math.abs(peso) / 2);
          ctxR.strokeStyle = peso >= 0 ? CORES.arestaPos : CORES.arestaNeg;
          ctxR.globalAlpha = 0.12 + 0.8 * forca;
          ctxR.lineWidth = 0.5 + 2.5 * forca;
          ctxR.beginPath();
          ctxR.moveTo(colunas[l][i].x, colunas[l][i].y);
          ctxR.lineTo(colunas[l + 1][j].x, colunas[l + 1][j].y);
          ctxR.stroke();
        }
      }
    }
    ctxR.globalAlpha = 1;

    // nós: preenchimento = ativação (0..1), borda escura
    colunas.forEach((nos, l) => {
      nos.forEach((no, j) => {
        const bruto = buffers[l][j];
        // entrada já está em [0,1]; oculta é tanh; saída é logit -> tanh
        const v = l === 0 ? bruto : (Math.tanh(bruto) + 1) / 2;
        ctxR.beginPath();
        ctxR.arc(no.x, no.y, raio, 0, Math.PI * 2);
        ctxR.fillStyle = CORES.noVazio;
        ctxR.fill();
        ctxR.globalAlpha = 0.25 + 0.75 * Math.min(1, Math.max(0, v));
        ctxR.fillStyle = CORES.textoForte;
        ctxR.fill();
        ctxR.globalAlpha = 1;
        ctxR.strokeStyle = CORES.noBorda;
        ctxR.lineWidth = 1;
        ctxR.stroke();

        // ação escolhida ganha anel vermelho
        if (l === camadas.length - 1 && j === acao) {
          ctxR.strokeStyle = CORES.escolhido;
          ctxR.lineWidth = 2;
          ctxR.beginPath();
          ctxR.arc(no.x, no.y, raio + 3, 0, Math.PI * 2);
          ctxR.stroke();
        }
      });
    });

    // rótulos
    ctxR.font = '9px monospace';
    ctxR.fillStyle = CORES.texto;
    const rotulosEntrada = CHAVES_ENTRADA.map((chave) => t(chave));
    const rotulosSaida = CHAVES_SAIDA.map((chave) => t(chave));
    colunas[0].forEach((no, j) => {
      const rot = rotulosEntrada[j] ?? String(j);
      ctxR.fillText(rot, 6, no.y + 3);
    });
    const ultima = camadas.length - 1;
    colunas[ultima].forEach((no, j) => {
      const rot = rotulosSaida[j] ?? String(j);
      ctxR.fillStyle = j === acao ? CORES.escolhido : CORES.texto;
      ctxR.fillText(rot, no.x + raio + 5, no.y + 3);
    });

    // título
    ctxR.fillStyle = CORES.textoForte;
    ctxR.font = '10px monospace';
    ctxR.fillText(titulo ?? '', 6, 12);
  }

  return { desenharGrafico, desenharRede };
}

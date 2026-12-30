// src/core/clonagem.js
// Teacher Mode — "aprende com você" (behavioral cloning).
//
// O humano joga algumas partidas; cada tick vira um exemplo
// (sensores[7] -> ação {0=nada,1=pular,2=agachar}). Em vez de GA, aqui a
// MESMA rede do jogo (REDE.camadas, tanh oculta, saída linear) é treinada
// por DESCIDA DE GRADIENTE (Adam, lote inteiro) com entropia cruzada +
// pesos de classe inversos à frequência (quase todo tick é "nada").
//
// O genoma devolvido é o contrato do projeto (versao 2, pesos no layout
// [j * nEntrada + i]) e passa no deJson/paraJson — o professor vira um bot
// comum, salvo em slot/JSON e jogado no mesmo motor.
//
// Tudo determinístico: o peso inicial vem de uma seed fixa (PROFESSOR.seedPesos)
// e o treino é em lote completo, sem embaralhamento.

import { REDE, PROFESSOR } from '../config.js';
import { criarGenoma } from './genoma.js';
import { criarSorteio } from './sorteio.js';

/**
 * Treina um genoma por clonagem comportamental.
 * @param {{x: ArrayLike<number>, y: number}[]} amostras
 * @param {{epocas?: number, lr?: number, seed?: number}} [opcoes]
 * @returns {{genoma: object, amostras: number, acuracia: number,
 *            acuraciaBalanceada: number, perda: number, epocas: number,
 *            distribuicao: number[]}}
 */
export function treinarClonagem(amostras, opcoes = {}) {
  if (!Array.isArray(amostras) || amostras.length === 0) {
    throw new Error('Teacher: sem amostras de jogada para treinar.');
  }
  const epocas = opcoes.epocas ?? PROFESSOR.epocas;
  const lr = opcoes.lr ?? PROFESSOR.taxaAprendizado;
  const seed = opcoes.seed ?? PROFESSOR.seedPesos;

  const camadas = REDE.camadas; // [7, 8, 3]
  const n0 = camadas[0];
  const n1 = camadas[1];
  const n2 = camadas[2];

  // rede começa de um genoma válido (pesos no layout do projeto)
  const genoma = criarGenoma(camadas, criarSorteio(seed));
  const W1 = genoma.pesos[0]; // n1*n0
  const W2 = genoma.pesos[1]; // n2*n1
  const b1 = genoma.vieses[0]; // n1
  const b2 = genoma.vieses[1]; // n2

  const N = amostras.length;
  const C = n2;

  // contagem de classes -> peso inverso (ações raras pesam mais no gradiente)
  const contagem = new Array(C).fill(0);
  for (const a of amostras) contagem[a.y] = (contagem[a.y] ?? 0) + 1;
  const pesoClasse = contagem.map((c) => {
    if (c === 0) return 1;
    const w = N / (C * c);
    return Math.max(PROFESSOR.pesoClasseMin, Math.min(PROFESSOR.pesoClasseMax, w));
  });

  // estado do Adam (um m/v por parâmetro)
  const adam = (n) => ({ m: new Float64Array(n), v: new Float64Array(n) });
  const stW1 = adam(W1.length);
  const stW2 = adam(W2.length);
  const stb1 = adam(b1.length);
  const stb2 = adam(b2.length);
  const BETA1 = 0.9;
  const BETA2 = 0.999;
  const EPS = 1e-8;

  // buffers de forward/backward (uma alocação só)
  const a1 = new Float64Array(n1);
  const z1 = new Float64Array(n1);
  const p = new Float64Array(n2);
  const dz2 = new Float64Array(n2);
  const dz1 = new Float64Array(n1);
  const gW1 = new Float64Array(W1.length);
  const gW2 = new Float64Array(W2.length);
  const gb1 = new Float64Array(n1);
  const gb2 = new Float64Array(n2);

  let perdaFinal = 0;

  for (let epoca = 1; epoca <= epocas; epoca++) {
    gW1.fill(0);
    gW2.fill(0);
    gb1.fill(0);
    gb2.fill(0);
    let perdaAcum = 0;

    for (const amostra of amostras) {
      const x = amostra.x;
      const y = amostra.y;

      // ---- forward ----
      for (let j = 0; j < n1; j++) {
        let s = b1[j];
        const base = j * n0;
        for (let i = 0; i < n0; i++) s += W1[base + i] * x[i];
        z1[j] = s;
        a1[j] = Math.tanh(s);
      }
      let maxZ = -Infinity;
      for (let k = 0; k < n2; k++) {
        let s = b2[k];
        const base = k * n1;
        for (let j = 0; j < n1; j++) s += W2[base + j] * a1[j];
        p[k] = s; // logits temporários
        if (s > maxZ) maxZ = s;
      }
      let somaExp = 0;
      for (let k = 0; k < n2; k++) {
        p[k] = Math.exp(p[k] - maxZ);
        somaExp += p[k];
      }
      for (let k = 0; k < n2; k++) p[k] /= somaExp;

      // ---- perda (CE ponderada) ----
      const w = pesoClasse[y] ?? 1;
      perdaAcum += -w * Math.log(Math.max(p[y], 1e-12));

      // ---- backward ----
      for (let k = 0; k < n2; k++) {
        dz2[k] = (p[k] - (k === y ? 1 : 0)) * w;
      }
      for (let k = 0; k < n2; k++) {
        const base2 = k * n1;
        gb2[k] += dz2[k];
        for (let j = 0; j < n1; j++) {
          gW2[base2 + j] += dz2[k] * a1[j];
        }
      }
      for (let j = 0; j < n1; j++) {
        let da = 0;
        for (let k = 0; k < n2; k++) da += dz2[k] * W2[k * n1 + j];
        dz1[j] = da * (1 - a1[j] * a1[j]); // derivada da tanh
        gb1[j] += dz1[j];
        const base1 = j * n0;
        for (let i = 0; i < n0; i++) gW1[base1 + i] += dz1[j] * x[i];
      }
    }

    // média do lote
    for (let i = 0; i < gW1.length; i++) gW1[i] /= N;
    for (let i = 0; i < gW2.length; i++) gW2[i] /= N;
    for (let i = 0; i < gb1.length; i++) gb1[i] /= N;
    for (let i = 0; i < gb2.length; i++) gb2[i] /= N;
    perdaFinal = perdaAcum / N;

    // ---- Adam ----
    const t = epoca;
    const atualizar = (param, grad, st) => {
      for (let i = 0; i < param.length; i++) {
        st.m[i] = BETA1 * st.m[i] + (1 - BETA1) * grad[i];
        st.v[i] = BETA2 * st.v[i] + (1 - BETA2) * grad[i] * grad[i];
        const mChap = st.m[i] / (1 - BETA1 ** t);
        const vChap = st.v[i] / (1 - BETA2 ** t);
        param[i] -= (lr * mChap) / (Math.sqrt(vChap) + EPS);
      }
    };
    atualizar(W1, gW1, stW1);
    atualizar(W2, gW2, stW2);
    atualizar(b1, gb1, stb1);
    atualizar(b2, gb2, stb2);
  }

  const metricas = avaliarClonagem(genoma, amostras);
  return {
    genoma,
    amostras: N,
    epocas,
    perda: Number(perdaFinal.toFixed(4)),
    distribuicao: contagem,
    ...metricas,
  };
}

/** Acurácia geral e balanceada (média do recall por classe presente). */
export function avaliarClonagem(genoma, amostras) {
  const camadas = genoma.arquitetura;
  const W1 = genoma.pesos[0];
  const W2 = genoma.pesos[1];
  const b1 = genoma.vieses[0];
  const b2 = genoma.vieses[1];
  const n0 = camadas[0];
  const n1 = camadas[1];
  const n2 = camadas[2];
  const a1 = new Float64Array(n1);

  let corretas = 0;
  const acertosClasse = new Array(n2).fill(0);
  const totalClasse = new Array(n2).fill(0);

  for (const amostra of amostras) {
    const x = amostra.x;
    for (let j = 0; j < n1; j++) {
      let s = b1[j];
      const base = j * n0;
      for (let i = 0; i < n0; i++) s += W1[base + i] * x[i];
      a1[j] = Math.tanh(s);
    }
    let melhor = 0;
    let melhorZ = -Infinity;
    for (let k = 0; k < n2; k++) {
      let s = b2[k];
      const base = k * n1;
      for (let j = 0; j < n1; j++) s += W2[base + j] * a1[j];
      if (s > melhorZ) {
        melhorZ = s;
        melhor = k;
      }
    }
    totalClasse[amostra.y]++;
    if (melhor === amostra.y) {
      corretas++;
      acertosClasse[amostra.y]++;
    }
  }

  const recalls = [];
  for (let c = 0; c < n2; c++) if (totalClasse[c] > 0) recalls.push(acertosClasse[c] / totalClasse[c]);
  const acuraciaBalanceada = recalls.reduce((a, b) => a + b, 0) / Math.max(1, recalls.length);

  return {
    acuracia: Number((corretas / amostras.length).toFixed(4)),
    acuraciaBalanceada: Number(acuraciaBalanceada.toFixed(4)),
  };
}

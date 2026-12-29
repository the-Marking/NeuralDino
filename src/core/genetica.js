// src/core/genetica.js
// O algoritmo genético: população -> avaliação -> seleção -> cruzamento -> mutação.

import { GENETICA } from '../config.js';
import { criarGenoma, cruzarGenomas, mutarGenoma, clonarGenoma } from './genoma.js';

/**
 * Cria a população inicial.
 * @param {number} quantidade
 * @param {number[]} arquitetura
 * @param {() => number} rng
 */
export function criarPopulacao(quantidade, arquitetura, rng) {
  const populacao = [];
  for (let i = 0; i < quantidade; i++) populacao.push(criarGenoma(arquitetura, rng));
  return populacao;
}

/** Seleção por torneio: pega `k` aleatórios, devolve o melhor. */
export function selecionarPorTorneio(avaliados, rng, k = GENETICA.tamanhoTorneio) {
  let melhor = null;
  for (let i = 0; i < k; i++) {
    const candidato = avaliados[Math.floor(rng() * avaliados.length)];
    if (!melhor || candidato.fitness > melhor.fitness) melhor = candidato;
  }
  return melhor;
}

/** Estatísticas de uma geração. */
export function estatisticas(avaliados) {
  const valores = avaliados.map((a) => a.fitness).sort((a, b) => a - b);
  const n = valores.length;
  const soma = valores.reduce((x, y) => x + y, 0);
  return {
    melhor: valores[n - 1],
    pior: valores[0],
    media: soma / n,
    mediana: n % 2 ? valores[(n - 1) / 2] : (valores[n / 2 - 1] + valores[n / 2]) / 2,
  };
}

/**
 * Gera a próxima população a partir dos avaliados.
 * @param {{genoma:object, fitness:number}[]} avaliados
 * @param {() => number} rng
 * @param {object} [opcoes]
 * @param {object} [opcoes.semente] genoma-base (corrida: o vencedor). Se dado,
 *   a elite é clone dele e TODO filho cruza ele com um pai do torneio.
 * @returns {{genoma:object, fitness:number}[]}
 */
export function proximaGeracao(avaliados, rng, opcoes = {}) {
  const populacao = opcoes.populacao ?? avaliados.length;
  const elitismo = opcoes.elitismo ?? GENETICA.elitismo;
  const quantidadeElite = Math.max(1, Math.round(populacao * elitismo));
  const semente = opcoes.semente ?? null;

  const ordenados = [...avaliados].sort((a, b) => b.fitness - a.fitness);

  const nova = [];
  // elite passa intacta (fitness é reavaliado, não herdado)
  for (let i = 0; i < quantidadeElite && i < ordenados.length; i++) {
    const base = semente ?? ordenados[i].genoma;
    nova.push({ genoma: clonarGenoma(base), fitness: 0 });
  }

  // o resto nasce de dois pais
  while (nova.length < populacao) {
    const paiA = semente ? { genoma: semente } : selecionarPorTorneio(ordenados, rng, opcoes.tamanhoTorneio);
    const paiB = selecionarPorTorneio(ordenados, rng, opcoes.tamanhoTorneio);
    const filho = cruzarGenomas(paiA.genoma, paiB.genoma, rng);
    mutarGenoma(filho, rng, opcoes);
    nova.push({ genoma: filho, fitness: 0 });
  }

  return nova;
}

/** O melhor de uma lista avaliada. */
export function melhorDe(avaliados) {
  let melhor = avaliados[0];
  for (const a of avaliados) if (a.fitness > melhor.fitness) melhor = a;
  return melhor;
}

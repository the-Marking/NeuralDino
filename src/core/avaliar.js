// src/core/avaliar.js
// Roda um episódio completo. É a função "simular(genoma, seed) -> fitness"
// prometida na F0 do PLANOS.md.
//
// Separação importante:
//   rodarEpisodio(decidir, seed) -> recebe QUALQUER política (rede, script, humano)
//   simular(genoma, seed)        -> atalho: política = rede neural do genoma

import { SENSORES } from '../config.js';
import { criarExecutor, escolherAcao } from './rede.js';
import { criarMundo, lerSensores, passo, estadoFinal } from './mundo.js';

/**
 * Executa um episódio headless.
 * @param {(sensores: Float64Array, mundo: object) => number} decidir ação a tomar
 * @param {number} seed
 * @param {object} [opcoes]
 */
export function rodarEpisodio(decidir, seed, opcoes = {}) {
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
export function simular(genoma, seed, opcoes = {}) {
  const executar = criarExecutor(genoma);
  return rodarEpisodio((sensores) => escolherAcao(executar(sensores)), seed, opcoes);
}

/**
 * Avalia o mesmo genoma em várias seeds. Mede generalização, não decoreba.
 * @returns {{media:number, mediana:number, minimo:number, maximo:number, resultados:object[]}}
 */
export function avaliarEmSeeds(genoma, seeds, opcoes = {}) {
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

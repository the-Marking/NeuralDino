// src/core/genoma.js
// Criar, clonar, cruzar, mutar e (de)serializar genomas.
// Genoma = a "rede neural" + metadados. O formato é o contrato do projeto.

import { GENETICA, REDE } from '../config.js';
import { normal } from './sorteio.js';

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
export function criarGenoma(arquitetura, rng, ativacao = 'tanh') {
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
export function clonarGenoma(genoma) {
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
export function cruzarGenomas(paiA, paiB, rng) {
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
export function mutarGenoma(genoma, rng, opcoes = {}) {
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
export function paraJson(genoma, meta = {}) {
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
export function deJson(obj) {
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

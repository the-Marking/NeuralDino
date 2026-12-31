// tools/gerar_npc_campanha.mjs
// Gera os 8 NPCs da Campanha (F6c) em genomas/campanha/nivel-N.json com
// dificuldade CRESCENTE calibrada por MEDIÇÃO (não por chute):
//   1. monta um pool de candidatos: rede aleatória, Legend of Speed degradado
//      com vários sigmas e o Legend intacto;
//   2. mede o fitness médio de corrida de cada um em 8 seeds (quem termina
//      mais rápido pontua mais — é isso que torna o duelo difícil p/ humano);
//   3. ordena por fitness e amostra 8 pontos ESPAÇADOS do ranking, do mais
//      fraco (nível 1) ao mais forte (nível 8).
// Determinístico (rng com seed fixa). Uso: node tools/gerar_npc_campanha.mjs
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { REDE } from '../src/config.js';
import { deJson, paraJson, clonarGenoma, mutarGenoma, criarGenoma } from '../src/core/genoma.js';
import { simular } from '../src/core/avaliar.js';
import { criarSorteio } from '../src/core/sorteio.js';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const SEEDS_MEDICAO = [101, 102, 103, 104, 105, 106, 107, 108];
const SIGMAS = [2.0, 1.5, 0.95, 0.7, 0.52, 0.38, 0.26, 0.16, 0.08, 0];

const legendJson = JSON.parse(readFileSync(join(RAIZ, 'genomas/legend-of-speed.json'), 'utf8'));
const legend = deJson(legendJson);

function medir(genoma) {
  let soma = 0;
  let vitorias = 0;
  for (const s of SEEDS_MEDICAO) {
    const r = simular(genoma, s, { corrida: true, puloDuplo: true });
    soma += r.fitness;
    if (r.venceu) vitorias++;
  }
  return { fitness: soma / SEEDS_MEDICAO.length, vitorias };
}

const pool = [];
// candidato 0: rede aleatória (muito fraca — piso da escada)
pool.push({ rotulo: 'aleatoria', sigma: null, genoma: criarGenoma(REDE.camadas, criarSorteio(4242)) });
// candidatos 1..N: Legend degradado em sigmas decrescentes + Legend intacto
SIGMAS.forEach((sigma, i) => {
  const g = clonarGenoma(legend);
  if (sigma > 0) mutarGenoma(g, criarSorteio(9000 + i), { taxaMutacao: 1, sigmaMutacao: sigma, chanceReset: 0 });
  pool.push({ rotulo: sigma === 0 ? 'legend' : `legend-s${sigma}`, sigma, genoma: g });
});

for (const c of pool) Object.assign(c, medir(c.genoma));
pool.sort((a, b) => a.fitness - b.fitness);

// amostra 8 pontos espaçados do ranking (garante degraus, não aglomerado)
const escolhidos = [];
for (let nivel = 1; nivel <= 8; nivel++) {
  const idx = Math.round(((nivel - 1) * (pool.length - 1)) / 7);
  escolhidos.push(pool[idx]);
}

mkdirSync(join(RAIZ, 'genomas/campanha'), { recursive: true });
escolhidos.forEach((c, i) => {
  const nivel = i + 1;
  const json = paraJson(c.genoma, {
    ...legendJson.meta,
    modo: 'corrida',
    campanha: {
      nivel,
      origem: c.rotulo,
      sigmaDegradacao: c.sigma,
      fitnessMedido: Number(c.fitness.toFixed(1)),
      vitoriasMedicao: `${c.vitorias}/${SEEDS_MEDICAO.length}`,
      seedsMedicao: SEEDS_MEDICAO,
    },
  });
  writeFileSync(join(RAIZ, `genomas/campanha/nivel-${nivel}.json`), JSON.stringify(json, null, 2));
  console.log(`nivel-${nivel}: ${c.rotulo} fitness=${c.fitness.toFixed(1)} vitorias=${c.vitorias}/8`);
});
console.log('pool medido (crescente):', pool.map((p) => `${p.rotulo}=${p.fitness.toFixed(0)}`).join(' '));

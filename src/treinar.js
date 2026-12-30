// src/treinar.js
// Treino headless: roda o algoritmo genético SEM desenhar nada.
//
//   node src/treinar.js
//   node src/treinar.js --geracoes=50 --populacao=300
//   node src/treinar.js --seed=7
//
// Saídas:
//   genomas/melhor.json     -> o campeão de todos os tempos (o seu "troféu")
//   genomas/historico.csv   -> uma linha por geração (para gráficos na F3)

import { mkdirSync, writeFileSync, existsSync, readFileSync, renameSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { REDE, GENETICA, JOGO, CORRIDA, CHEFE } from './config.js';
import { avaliarEmSeeds } from './core/avaliar.js';
import { paraJson } from './core/genoma.js';
import { criarMotorTreino } from './core/treino.js';
import { jogarRoteirizado } from './core/baseline.js';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');

// --- argumentos -------------------------------------------------------------
function argumentos(argv) {
  const valores = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith('--')) continue;
    const [chave, inline] = arg.slice(2).split('=');
    if (inline !== undefined) valores[chave] = inline;
    else if (argv[i + 1] && !argv[i + 1].startsWith('--')) valores[chave] = argv[++i];
    else valores[chave] = 'true';
  }
  return valores;
}

const opcoes = argumentos(process.argv.slice(2));
const geracoes = Number(opcoes.geracoes ?? 30);
const tamanhoPopulacao = Number(opcoes.populacao ?? GENETICA.populacao);
const seedBase = Number(opcoes.seed ?? 1);
const corrida = opcoes.corrida !== undefined; // --corrida: regras da corrida (modo VS)
const chefe = opcoes.chefe !== undefined; // --chefe: modo chefe perseguidor
const maxTicks = Number(opcoes.maxTicks ?? (chefe ? CHEFE.maxTicks : corrida ? CORRIDA.maxTicks : JOGO.maxTicks));
// resolve (e não join): --saida aceita caminho absoluto (treino em pasta temp)
const pastaSaida = resolve(RAIZ, opcoes.saida ?? 'genomas');

// --- baseline (referência de "jogo ganhável") -------------------------------
const referencia = jogarRoteirizado(seedBase, { maxTicks, corrida, chefe });
const parametros = REDE.camadas
  .slice(0, -1)
  .reduce((soma, n, i) => soma + n * REDE.camadas[i + 1] + REDE.camadas[i + 1], 0);
console.log('Dino IA — treino headless');
console.log(`  rede: ${REDE.camadas.join(' -> ')}  (${parametros} parâmetros)`);
console.log(`  população: ${tamanhoPopulacao}  |  gerações: ${geracoes}  |  seed: ${seedBase}`);
console.log(
  `  baseline roteirizado: ${referencia.pontos} pontos, ${referencia.obstaculos} obstáculos\n`,
);

// --- treino -----------------------------------------------------------------
mkdirSync(pastaSaida, { recursive: true });

// Não deixa um treino curto sobrescrever um campeão melhor de um treino anterior.
// A nota de um campeão é a MÉDIA em seeds de validação (nunca a seed do treino):
// senão a rede que só decorou o cenário de uma geração vira "campeã".
const caminhoMelhor = join(pastaSaida, 'melhor.json');
let melhorSalvo = -Infinity;
if (existsSync(caminhoMelhor) && !opcoes.forcar) {
  try {
    const meta = JSON.parse(readFileSync(caminhoMelhor, 'utf8')).meta;
    const nota = Number(meta?.validacao?.media ?? meta?.fitness);
    const modoSalvo = meta?.modo;
    const modoAtual = chefe ? 'chefe' : corrida ? 'corrida' : 'classico';
    if (modoSalvo && modoSalvo !== modoAtual) {
      // fitness de corrida (~100 mil) e clássico (~5 mil) não se comparam
      console.log(`  aviso: campeão em disco é do modo "${modoSalvo}" — notas incomparáveis, ele pode ser substituído.`);
      melhorSalvo = -Infinity;
    } else {
      // Number.isFinite: antes, meta editada à mão virando NaN fazia
      // `media > NaN` ser sempre falso — o treino nunca mais salvava campeão.
      melhorSalvo = Number.isFinite(nota) ? nota : -Infinity;
      if (meta && !Number.isFinite(nota)) {
        console.log('  aviso: nota do campeão em disco inválida — ele pode ser substituído.');
      }
    }
  } catch {
    melhorSalvo = -Infinity; // arquivo corrompido: pode sobrescrever
  }
}
const seedsValidacao = [seedBase + 1000, seedBase + 2000, seedBase + 3000, seedBase + 4000, seedBase + 5000];
console.log(`  melhor salvo em disco: ${Number.isFinite(melhorSalvo) ? melhorSalvo.toFixed(1) : '—'}\n`);

// O MESMO motor da visualização no navegador (index.html?aba=treino) — o CLI só não desenha.
const motor = criarMotorTreino({ populacao: tamanhoPopulacao, seedBase, maxTicks, corrida, chefe });

const csv = ['geracao,melhor,media,mediana,obstaculos_melhor,segundos'];

for (let geracao = 1; geracao <= geracoes; geracao++) {
  const inicio = performance.now();

  // Todos os genomas da geração enfrentam o MESMO cenário (comparação justa).
  while (!motor.avancarTick()) {
    // roda a geração inteira, tick a tick, sem desenhar nada
  }
  const { stats, campeao, linha } = motor.fecharGeracao();
  const segundos = (performance.now() - inicio) / 1000;

  console.log(
    `geracao ${String(linha.geracao).padStart(3)} | ` +
      `melhor ${stats.melhor.toFixed(1).padStart(9)} | ` +
      `media ${stats.media.toFixed(1).padStart(9)} | ` +
      `mediana ${stats.mediana.toFixed(1).padStart(9)} | ` +
      `obst ${String(campeao.resultado.obstaculos).padStart(3)} | ` +
      `${segundos.toFixed(2)}s`,
  );

  csv.push(
    [linha.geracao, stats.melhor, stats.media, stats.mediana, campeao.resultado.obstaculos, segundos.toFixed(3)].join(
      ',',
    ),
  );

  // Salva o CAMPEÃO DA GERAÇÃO se ele for melhor em seeds de validação do que
  // o campeão que já está em disco (evita salvar rede que decorou a seed).
  if (campeao.genoma) {
    const validacao = avaliarEmSeeds(campeao.genoma, seedsValidacao, { maxTicks, corrida, chefe, puloDuplo: true });
    if (validacao.media > melhorSalvo) {
      melhorSalvo = validacao.media;
      const json = paraJson(campeao.genoma, {
        geracao: linha.geracao,
        fitness: Number(stats.melhor.toFixed(2)),
        // regime do treino: sem isto, meta de corrida e clássico se confundem
        modo: chefe ? 'chefe' : corrida ? 'corrida' : 'classico',
        maxTicks,
        seedTreino: seedBase + linha.geracao,
        validacao: {
          media: Number(validacao.media.toFixed(2)),
          mediana: Number(validacao.mediana.toFixed(2)),
        },
        criado: new Date().toISOString(),
      });
      // escrita atômica (tmp + rename): uma queda no meio não corrompe o troféu
      const caminhoTmp = `${caminhoMelhor}.tmp`;
      writeFileSync(caminhoTmp, JSON.stringify(json, null, 2), 'utf8');
      renameSync(caminhoTmp, caminhoMelhor);
    }
  }
}

writeFileSync(join(pastaSaida, 'historico.csv'), csv.join('\n') + '\n', 'utf8');

console.log(
  `\nmelhor validado: ${melhorSalvo.toFixed(1)} (seeds ${seedsValidacao.join(', ')}) -> ${join(
    pastaSaida,
    'melhor.json',
  )}`,
);

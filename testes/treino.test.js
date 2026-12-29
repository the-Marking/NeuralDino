// testes/treino.test.js
// O motor compartilhado (CLI + visualização). O teste que importa: o motor
// precisa dar EXATAMENTE o mesmo fitness de simular(genoma, seed) — senão a
// tela mostraria um treino diferente do que o CLI realmente roda.

import test from 'node:test';
import assert from 'node:assert/strict';

import { simular } from '../src/core/avaliar.js';
import { criarMotorTreino } from '../src/core/treino.js';
import { CORRIDA, GENETICA, REDE } from '../src/config.js';
import { criarGenoma } from '../src/core/genoma.js';
import { criarSorteio } from '../src/core/sorteio.js';

const POP = 6;
const SEED = 42;

test('motor = simular, bit a bit (mesma seed, mesmo fitness)', () => {
  const motor = criarMotorTreino({ populacao: POP, seedBase: SEED });
  // guarda os genomas ANTES de rodar (a avaliação não os muta)
  const genomas = motor.individuos.map((ind) => ind.genoma);

  while (!motor.avancarTick()) {
    // roda a geração inteira
  }

  motor.individuos.forEach((ind, i) => {
    const esperado = simular(genomas[i], SEED + 1, { puloDuplo: true }); // geração 1 => seedBase + 1
    assert.equal(ind.fitness, esperado.fitness, `indivíduo ${i}: fitness`);
    assert.equal(ind.resultado.obstaculos, esperado.obstaculos, `indivíduo ${i}: obstáculos`);
    assert.equal(ind.resultado.ticks, esperado.ticks, `indivíduo ${i}: ticks`);
    assert.equal(ind.resultado.pontos, esperado.pontos, `indivíduo ${i}: pontos`);
  });
});

test('mesmo seedBase => mesma geração (determinismo do motor)', () => {
  const a = criarMotorTreino({ populacao: POP, seedBase: 7 });
  const b = criarMotorTreino({ populacao: POP, seedBase: 7 });

  while (!a.avancarTick()) { /* roda */ }
  const ra = a.fecharGeracao();
  while (!b.avancarTick()) { /* roda */ }
  const rb = b.fecharGeracao();

  assert.equal(ra.stats.melhor, rb.stats.melhor);
  assert.equal(ra.stats.media, rb.stats.media);
  assert.equal(ra.campeao.resultado.obstaculos, rb.campeao.resultado.obstaculos);
  assert.notEqual(
    criarMotorTreino({ populacao: POP, seedBase: 8 }).individuos[0].genoma.pesos[0][0],
    a.individuos[0].genoma.pesos[0][0],
    'seed diferente deve dar população diferente',
  );
});

test('fecharGeracao avança geração, histórico e população', () => {
  const motor = criarMotorTreino({ populacao: POP, seedBase: 3 });

  while (!motor.avancarTick()) { /* roda */ }
  const { stats, campeao, linha } = motor.fecharGeracao();

  assert.equal(motor.geracao, 2, 'deve ir para a geração 2');
  assert.equal(motor.individuos.length, POP, 'população deve ser reposta');
  assert.equal(motor.historico.length, 1, 'histórico deve ter 1 linha');
  assert.equal(motor.tick, 0, 'tick deve zerar na nova geração');
  assert.ok(Number.isFinite(stats.melhor) && stats.melhor > 0, 'melhor deve ser positivo');
  assert.ok(campeao.resultado, 'campeão deve ter resultado');
  assert.equal(linha.geracao, 1, 'linha do histórico é da geração que fechou');

  // geração 2 usa outra seed => obstáculos diferentes do mesmo indivíduo
  const mundo = motor.mundoRepresentativo();
  assert.equal(mundo.seed, 3 + 2, 'mundo da geração 2 usa seedBase + 2');
});

test('recorde só melhora (monotonia)', () => {
  const motor = criarMotorTreino({ populacao: POP, seedBase: 5 });
  let anterior = -Infinity;
  for (let g = 0; g < 3; g++) {
    while (!motor.avancarTick()) { /* roda */ }
    motor.fecharGeracao();
    assert.ok(motor.recorde.fitness >= anterior, 'recorde não pode cair');
    anterior = motor.recorde.fitness;
  }
  assert.equal(motor.historico.length, 3);
  assert.equal(motor.recorde.geracao <= 3, true);
});

test('todos os indivíduos enfrentam o mesmo cenário (seed igual)', () => {
  const motor = criarMotorTreino({ populacao: POP, seedBase: 11 });
  const seeds = new Set(motor.individuos.map((ind) => ind.mundo.seed));
  assert.equal(seeds.size, 1, 'todos os mundos devem ter a mesma seed');
  assert.equal([...seeds][0], 11 + 1);

  // e os obstáculos batem entre mundos (spawn não depende da ação)
  while (!motor.avancarTick()) { /* roda */ }
  const referencias = motor.individuos.map((ind) =>
    ind.mundo.obstaculos.map((o) => `${o.tipo}:${o.x.toFixed(6)}:${o.largura}`).join('|'),
  );
  // mundos de indivíduos mortos congelaram no tick da morte — compara só os
  // que sobreviveram até o fim (tick igual => obstáculos idênticos)
  const vivos = motor.individuos.filter((ind) => ind.resultado.vivo);
  if (vivos.length > 1) {
    const base = referencias[motor.individuos.indexOf(vivos[0])];
    for (const ind of vivos) {
      assert.equal(referencias[motor.individuos.indexOf(ind)], base, 'obstáculos idênticos entre vivos');
    }
  }
});

test('corrida: o primeiro a chegar fecha a geração e semeia a próxima', () => {
  const pop = 12;
  const motor = criarMotorTreino({ populacao: pop, seedBase: 21, corrida: true });
  // um indivíduo já na linha de chegada
  motor.individuos[3].mundo.distancia = CORRIDA.metaPx;
  const vencedor = motor.individuos[3].genoma;

  assert.equal(motor.avancarTick(), true, 'a geração deveria fechar no mesmo tick');
  assert.equal(motor.individuos.filter((ind) => ind.pronto).length, pop);
  assert.equal(
    motor.individuos.filter((ind) => ind.resultado.acabou).length,
    1,
    'só quem chegou conta como vencedor',
  );
  const restantes = motor.individuos.filter((ind) => !ind.resultado.acabou);
  for (const ind of restantes) assert.ok(Number.isFinite(ind.fitness));

  motor.fecharGeracao();
  // a próxima população desce do vencedor: a elite é clone exato dele
  const elite = Math.max(1, Math.round(pop * GENETICA.elitismo));
  for (let i = 0; i < elite; i++) {
    assert.deepEqual(motor.individuos[i].genoma.pesos, vencedor.pesos, `elite ${i} = clone do vencedor`);
    assert.deepEqual(motor.individuos[i].genoma.vieses, vencedor.vieses, `elite ${i} = clone do vencedor`);
  }
});

test('parada em maxTicks bate com rodarEpisodio', () => {
  const maxTicks = 300; // episódio curto: todos provavelmente morrem antes,
  // mas o teto precisa ser respeitado do mesmo jeito
  const motor = criarMotorTreino({ populacao: 3, seedBase: 2, maxTicks });
  const genomas = motor.individuos.map((ind) => ind.genoma);
  while (!motor.avancarTick()) { /* roda */ }
  motor.individuos.forEach((ind, i) => {
    const esperado = simular(genomas[i], 2 + 1, { maxTicks, puloDuplo: true });
    assert.equal(ind.resultado.ticks, esperado.ticks);
    assert.equal(ind.fitness, esperado.fitness);
  });
});

// ---------------------------------------------------------------------------
// F6a: continuar de um slot — a população inicial desce de um genoma base
// ---------------------------------------------------------------------------

/** Genoma qualquer, determinístico (para os testes de genomaBase). */
function genomaBaseDeTeste() {
  return criarGenoma(REDE.camadas, criarSorteio(123));
}

test('genomaBase com mutação zero: população inteira é clone da origem', () => {
  const base = genomaBaseDeTeste();
  const motor = criarMotorTreino({
    populacao: 5,
    seedBase: 9,
    genomaBase: base,
    mutacao: { taxaMutacao: 0 },
  });
  for (const ind of motor.individuos) {
    assert.deepEqual(ind.genoma.pesos, base.pesos, 'clone exato com taxa 0');
    assert.deepEqual(ind.genoma.vieses, base.vieses);
  }
  assert.equal(motor.genomaBase, base, 'o motor expõe a origem');
});

test('genomaBase: fitness da geração bate com simular do clone (motor = simular)', () => {
  const base = genomaBaseDeTeste();
  const motor = criarMotorTreino({
    populacao: 4,
    seedBase: 42,
    genomaBase: base,
    mutacao: { taxaMutacao: 0 },
  });
  while (!motor.avancarTick()) { /* roda a geração */ }
  const esperado = simular(base, 42 + 1, { puloDuplo: true });
  for (const ind of motor.individuos) {
    assert.equal(ind.fitness, esperado.fitness);
  }
});

test('genomaBase com mutação: difere da origem, mas é determinístico', () => {
  const base = genomaBaseDeTeste();
  const opcoes = { populacao: 6, seedBase: 77, genomaBase: base, mutacao: { taxaMutacao: 0.3, sigmaMutacao: 0.4 } };
  const a = criarMotorTreino(opcoes);
  const b = criarMotorTreino(opcoes);

  // mesma seed + mesma origem + mesma mutação => populações idênticas
  for (let i = 0; i < a.individuos.length; i++) {
    assert.deepEqual(a.individuos[i].genoma.pesos, b.individuos[i].genoma.pesos, `ind ${i} determinístico`);
  }
  // com mutação real, a população NÃO é clone da origem
  let diferentes = 0;
  for (const ind of a.individuos) {
    const iguais = ind.genoma.pesos.every(
      (camada, l) => camada.every((v, k) => v === base.pesos[l][k]),
    );
    if (!iguais) diferentes++;
  }
  assert.ok(diferentes > 0, 'a mutação precisa variar a população');
});

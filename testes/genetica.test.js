// testes/genetica.test.js
// O algoritmo genético tem que manter o tamanho da população e não perder o campeão.

import test from 'node:test';
import assert from 'node:assert/strict';

import { criarSorteio } from '../src/core/sorteio.js';
import { criarGenoma, clonarGenoma, cruzarGenomas, mutarGenoma } from '../src/core/genoma.js';
import { proximaGeracao, criarPopulacao, estatisticas } from '../src/core/genetica.js';

test('clonar é cópia profunda', () => {
  const g = criarGenoma([3, 2], criarSorteio(1));
  const c = clonarGenoma(g);
  c.pesos[0][0] = 999;
  assert.notEqual(g.pesos[0][0], 999);
});

test('próxima geração mantém o tamanho da população', () => {
  const rng = criarSorteio(1);
  const populacao = criarPopulacao(20, [6, 8, 3], rng);
  const avaliados = populacao.map((genoma, i) => ({ genoma, fitness: i }));
  const nova = proximaGeracao(avaliados, rng, { populacao: 20 });
  assert.equal(nova.length, 20);
});

test('o elite passa com os pesos intactos', () => {
  const rng = criarSorteio(1);
  const populacao = criarPopulacao(10, [4, 3], rng);
  const avaliados = populacao.map((genoma, i) => ({ genoma, fitness: i }));
  const melhor = avaliados[9];

  const nova = proximaGeracao(avaliados, rng, { populacao: 10, elitismo: 0.1 });
  const clone = nova[0].genoma;

  assert.deepEqual(Array.from(clone.pesos[0]), Array.from(melhor.genoma.pesos[0]));
  assert.deepEqual(Array.from(clone.vieses[0]), Array.from(melhor.genoma.vieses[0]));
});

test('mutação altera alguns pesos, mas não todos', () => {
  const rng = criarSorteio(2);
  const g = criarGenoma([50, 50], rng);
  const antes = Float64Array.from(g.pesos[0]);
  mutarGenoma(g, rng, { taxaMutacao: 0.1 });

  let alterados = 0;
  for (let i = 0; i < antes.length; i++) if (antes[i] !== g.pesos[0][i]) alterados++;

  assert.ok(alterados > 0, 'nenhum peso mudou');
  assert.ok(alterados < antes.length, 'todos os pesos mudaram (taxa de mutação alta demais)');
});

test('crossover só usa pesos dos pais', () => {
  const rng = criarSorteio(3);
  const a = criarGenoma([4, 2], rng);
  const b = criarGenoma([4, 2], rng);
  const filho = cruzarGenomas(a, b, rng);

  for (let i = 0; i < a.pesos[0].length; i++) {
    const valor = filho.pesos[0][i];
    assert.ok(valor === a.pesos[0][i] || valor === b.pesos[0][i]);
  }
});

test('estatísticas batem com a média e a mediana simples', () => {
  const stats = estatisticas([{ fitness: 1 }, { fitness: 2 }, { fitness: 6 }]);
  assert.equal(stats.melhor, 6);
  assert.equal(stats.pior, 1);
  assert.equal(stats.media, 3);
  assert.equal(stats.mediana, 2);
});

// testes/rede.test.js
// O forward pass é o coração do projeto: se ele estiver errado, tudo está errado.

import test from 'node:test';
import assert from 'node:assert/strict';

import { criarExecutor, escolherAcao } from '../src/core/rede.js';
import { criarGenoma, paraJson, deJson } from '../src/core/genoma.js';
import { criarSorteio } from '../src/core/sorteio.js';

test('forward pass com pesos conhecidos', () => {
  // 2 entradas -> 1 saída, sem bias:  saida = 2*a - 1*b
  const genoma = {
    versao: 1,
    arquitetura: [2, 1],
    ativacao: 'tanh',
    pesos: [Float64Array.from([2, -1])],
    vieses: [Float64Array.from([0])],
  };
  const executar = criarExecutor(genoma);

  assert.equal(executar([1, 0])[0], 2);
  assert.equal(executar([0, 1])[0], -1);
  assert.equal(executar([3, 4])[0], 2);
});

test('camada oculta aplica tanh, saída fica linear', () => {
  // 1 -> 1 -> 1: oculta = tanh(10) ≈ 1; saída = 1 * oculta
  const genoma = {
    versao: 1,
    arquitetura: [1, 1, 1],
    ativacao: 'tanh',
    pesos: [Float64Array.from([10]), Float64Array.from([1])],
    vieses: [Float64Array.from([0]), Float64Array.from([0])],
  };
  const saida = criarExecutor(genoma)([1])[0];
  assert.ok(Math.abs(saida - Math.tanh(10)) < 1e-12);
});

test('escolherAcao devolve o índice do maior valor', () => {
  assert.equal(escolherAcao([0.1, 0.9, 0.3]), 1);
  assert.equal(escolherAcao([5, 1, 2]), 0);
  assert.equal(escolherAcao([-3, -1, -2]), 1);
});

test('a saída do executor tem só as ações reais (sem lixo da maior camada)', () => {
  // todos os logits negativos: sem limitar a saída, escolherAcao leria zeros
  // do buffer (índices 3+) e devolveria uma ação que não existe (3)
  const genoma = {
    versao: 1,
    arquitetura: [6, 8, 3],
    ativacao: 'tanh',
    pesos: [new Float64Array(8 * 6), new Float64Array(3 * 8)],
    vieses: [new Float64Array(8).fill(-1), new Float64Array(3).fill(-1)],
  };
  const saida = criarExecutor(genoma)(new Float64Array(6));
  assert.equal(saida.length, 3, 'a saída deve ter só as 3 ações');
  assert.equal(escolherAcao(saida), 0, 'empate de logits negativos => ação 0, nunca 3');
});

test('genoma sobrevive ao ciclo JSON (salvar e carregar)', () => {
  const rng = criarSorteio(123);
  const genoma = criarGenoma([6, 8, 3], rng);

  const json = JSON.parse(JSON.stringify(paraJson(genoma)));
  const voltou = deJson(json);

  const entrada = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6];
  const a = Array.from(criarExecutor(genoma)(entrada));
  const b = Array.from(criarExecutor(voltou)(entrada));
  assert.deepEqual(a, b);
});

test('deJson rejeita genoma corrompido', () => {
  const rng = criarSorteio(1);
  const genoma = criarGenoma([6, 8, 3], rng);
  const json = paraJson(genoma);
  json.pesos[0] = json.pesos[0].slice(0, 5); // tamanho errado
  assert.throws(() => deJson(json), /Genoma inválido/);
});

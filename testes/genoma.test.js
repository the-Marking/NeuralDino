// testes/genoma.test.js — validação de valores do deJson + ciclo headless.
// Editar o JSON do genoma à mão é permitido pelo projeto: o deJson é a rede
// de segurança, então peso inválido precisa falhar com erro claro em vez de
// virar NaN silencioso dentro da rede (bot "burro" sem explicação).

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { criarSorteio } from '../src/core/sorteio.js';
import { criarGenoma, paraJson, deJson } from '../src/core/genoma.js';
import { criarMundo, passo, ACAO } from '../src/core/mundo.js';
import { REDE } from '../src/config.js';

function genomaValido(arq = REDE.camadas) {
  return paraJson(criarGenoma(arq, criarSorteio(7)));
}

test('deJson aceita genoma válido (round-trip paraJson -> deJson)', () => {
  const g = deJson(genomaValido());
  assert.deepEqual(g.arquitetura, REDE.camadas);
  assert.equal(g.pesos.length, REDE.camadas.length - 1);
  assert.equal(g.pesos[0].length, REDE.camadas[0] * REDE.camadas[1]);
});

test('deJson aceita arquitetura diferente de [6,8,3] (uso em outro contexto)', () => {
  const g = deJson(genomaValido([4, 2]));
  assert.deepEqual(g.arquitetura, [4, 2]);
  assert.equal(g.pesos[0].length, 8);
});

test('deJson rejeita peso null, string, NaN ou infinito', () => {
  for (const valor of [null, '1.5', NaN, Infinity, undefined]) {
    const obj = genomaValido();
    obj.pesos[0][3] = valor;
    assert.throws(() => deJson(obj), /não é número finito/, `valor=${String(valor)}`);
  }
});

test('deJson rejeita viés inválido', () => {
  const obj = genomaValido();
  obj.vieses[1][0] = 'x';
  assert.throws(() => deJson(obj), /não é número finito/);
});

test('deJson rejeita arquitetura com zero, negativo ou não inteiro', () => {
  for (const arq of [[6, 0, 3], [6, -8, 3], [6, 2.5, 3], [6, '8', 3]]) {
    const obj = genomaValido();
    obj.arquitetura = arq;
    assert.throws(() => deJson(obj), /inteiro positivo/, `arq=${arq}`);
  }
});

test('deJson rejeita número errado de camadas de vieses', () => {
  const obj = genomaValido();
  obj.vieses.pop();
  assert.throws(() => deJson(obj), /vieses não bate/);
});

test('deJson rejeita ativação diferente de tanh', () => {
  const obj = genomaValido();
  obj.ativacao = 'relu';
  assert.throws(() => deJson(obj), /ativação não suportada/);
});

test('ciclo:false (headless) não atualiza o dia/noite no passo', () => {
  const mundo = criarMundo(1, { ciclo: false });
  for (let i = 0; i < 120; i++) passo(mundo, ACAO.NADA);
  assert.equal(mundo.ciclo.t, undefined);
});

test('ciclo ligado por padrão (jogo humano) atualiza o dia/noite no passo', () => {
  const mundo = criarMundo(1);
  for (let i = 0; i < 120; i++) passo(mundo, ACAO.NADA);
  assert.equal(typeof mundo.ciclo.t, 'number');
});

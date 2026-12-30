// testes/clonagem.test.js
// Teacher Mode: a clonagem comportamental (backprop) precisa (1) aprender uma
// regra simples a partir de exemplos, (2) devolver um genoma válido no contrato
// do projeto e (3) ser determinística.

import test from 'node:test';
import assert from 'node:assert/strict';

import { treinarClonagem } from '../src/core/clonagem.js';
import { paraJson, deJson } from '../src/core/genoma.js';
import { criarExecutor, escolherAcao } from '../src/core/rede.js';
import { simular } from '../src/core/avaliar.js';
import { criarSorteio } from '../src/core/sorteio.js';
import { REDE } from '../src/config.js';

/** Conjunto sintético balanceado e bem separado (regra que a rede aprende). */
function dadosSinteticos() {
  const rng = criarSorteio(123);
  const amostras = [];
  const empurrar = (y, preencher) => {
    const x = new Array(7).fill(0);
    for (let i = 2; i < 7; i++) x[i] = rng() * 0.1; // ruído nas outras entradas
    preencher(x);
    amostras.push({ x, y });
  };
  for (let i = 0; i < 90; i++) {
    empurrar(0, (x) => { x[0] = rng() * 0.3; x[1] = rng() * 0.3; });
    empurrar(1, (x) => { x[0] = 0.7 + rng() * 0.3; x[1] = rng() * 0.3; });
    empurrar(2, (x) => { x[0] = rng() * 0.3; x[1] = 0.7 + rng() * 0.3; });
  }
  return amostras;
}

test('clonagem aprende a regra dos exemplos (acurácia alta)', () => {
  const resultado = treinarClonagem(dadosSinteticos(), { epocas: 160 });
  assert.ok(resultado.acuracia >= 0.85, `acurácia ${resultado.acuracia} < 0.85`);
  assert.ok(resultado.acuraciaBalanceada >= 0.8, `balanceada ${resultado.acuraciaBalanceada}`);
  assert.equal(resultado.amostras, 270);
  assert.deepEqual(resultado.distribuicao, [90, 90, 90]);
});

test('genoma treinado é válido, executável e joga no motor', () => {
  const { genoma } = treinarClonagem(dadosSinteticos(), { epocas: 80 });
  assert.deepEqual(genoma.arquitetura, REDE.camadas);

  // vai e volta no contrato JSON (o que o slot/download salvam)
  const json = paraJson(genoma, { origem: 'teacher-mode' });
  const deVolta = deJson(json);
  assert.equal(deVolta.versao, 2);

  const executar = criarExecutor(deVolta);
  const saida = executar(new Float64Array([0.1, 0.1, 0, 0.5, 0, 1, 1]));
  assert.equal(saida.length, 3);
  assert.ok([0, 1, 2].includes(escolherAcao(saida)));

  // e o motor clássico aceita o genoma sem explodir
  const fim = simular(deVolta, 77, {});
  assert.ok(Number.isFinite(fim.fitness));
});

test('treino é determinístico (mesma seed → mesmos pesos e acurácia)', () => {
  const dados = dadosSinteticos();
  const a = treinarClonagem(dados, { epocas: 60, seed: 42 });
  const b = treinarClonagem(dados, { epocas: 60, seed: 42 });
  assert.equal(a.acuracia, b.acuracia);
  for (let l = 0; l < a.genoma.pesos.length; l++) {
    for (let i = 0; i < a.genoma.pesos[l].length; i++) {
      assert.equal(a.genoma.pesos[l][i], b.genoma.pesos[l][i], `peso ${l}/${i} divergiu`);
    }
  }
});

test('sem amostras, o treino recusa (não gera rede vazia)', () => {
  assert.throws(() => treinarClonagem([]), /sem amostras/);
});

// testes/escudo.test.js
// O escudo é um item de uma carga: coleta, absorve UMA batida e some.
// Se isso quebrar, o jogo fica injusto (morre com escudo) ou fácil demais
// (escudo infinito) — os dois extremos aparecem aqui.

import test from 'node:test';
import assert from 'node:assert/strict';

import { MUNDO, ESCUDO, SENSORES } from '../src/config.js';
import { criarMundo, passo, lerSensores, ACAO, TIPO } from '../src/core/mundo.js';

/** Mundo sem spawn automático: só o que o teste colocar na pista existe. */
function mundoVazio(opcoes = {}) {
  const mundo = criarMundo(1, opcoes);
  mundo.obstaculos = [];
  mundo.faltaSpawn = 1e9;
  return mundo;
}

function itemEscudo(x = MUNDO.dinoX + 4) {
  return {
    tipo: TIPO.ESCUDO,
    x,
    y: MUNDO.chaoY - ESCUDO.alturaSobreChao,
    largura: ESCUDO.largura,
    altura: ESCUDO.altura,
    pegada: false,
  };
}

test('escudo é coletado e absorve uma batida', () => {
  const mundo = mundoVazio();
  mundo.obstaculos.push(itemEscudo());

  passo(mundo, ACAO.NADA);
  assert.ok(mundo.escudo, 'encostar no item deveria equipar o escudo');
  assert.equal(mundo.vivo, true);

  // cacto em cima do dino: sem escudo morreria; com escudo, quebra
  mundo.obstaculos.push({ tipo: TIPO.CACTO, x: MUNDO.dinoX + 4, largura: 17, altura: 35 });
  passo(mundo, ACAO.NADA);
  assert.equal(mundo.vivo, true, 'o escudo deveria absorver a batida');
  assert.equal(mundo.escudo, null, 'o escudo é de uma batida só');
  assert.ok(mundo.escudoPopTick >= 0, 'deveria marcar o tick da quebra (animação de pop)');
  assert.ok(mundo.gracioso > 0, 'deveria dar invulnerabilidade curta depois da quebra');

  // acabou o gracioso e o escudo: a próxima batida mata de verdade
  mundo.gracioso = 0;
  mundo.obstaculos = [{ tipo: TIPO.CACTO, x: MUNDO.dinoX + 4, largura: 17, altura: 35 }];
  passo(mundo, ACAO.NADA);
  assert.equal(mundo.vivo, false, 'sem escudo (e sem gracioso) o cacto mata');
});

test('escudo não conta como obstáculo ultrapassado', () => {
  const mundo = mundoVazio();
  mundo.obstaculos.push(itemEscudo(-100)); // já saiu da tela
  const antes = mundo.obstaculosPassados;

  passo(mundo, ACAO.NADA);
  assert.equal(mundo.obstaculosPassados, antes, 'item não é obstáculo');
  assert.equal(mundo.obstaculos.length, 0, 'o item saiu da tela e foi removido');
});

test('escudo não é visto pelo sensor de próximo obstáculo', () => {
  const mundo = mundoVazio();
  mundo.obstaculos.push(itemEscudo(MUNDO.dinoX + 200));
  const buf = new Float64Array(SENSORES.quantidade);

  lerSensores(mundo, buf);
  assert.equal(buf[0], 1, 'sem obstáculo perigoso à frente, a distância satura em 1');
});

test('corrida: escudo absorve a penalidade de velocidade', () => {
  const mundo = mundoVazio({ corrida: true });
  mundo.escudo = { desdeTick: 0 };
  mundo.obstaculos = [{ tipo: TIPO.CACTO, x: MUNDO.dinoX + 4, largura: 17, altura: 35 }];

  passo(mundo, ACAO.NADA);
  assert.equal(mundo.vivo, true);
  assert.equal(mundo.impulsos.length, 0, 'a batida não deveria desacelerar');
  assert.equal(mundo.escudo, null, 'mas o escudo quebra');
});

test('dá para forçar o escudo no próximo spawn (gancho do debug)', () => {
  const mundo = criarMundo(1);
  mundo.faltaSpawn = 0; // spawna neste tick
  mundo.forcarProximo = TIPO.ESCUDO;

  passo(mundo, ACAO.NADA);
  assert.equal(mundo.obstaculos[0]?.tipo, TIPO.ESCUDO);
});

// testes/ima.test.js
// Ímã: atrai moedas, dura 8 s, acelera o spawn de moedas e, ao levar uma
// batida, some levando metade das moedas (escudo com custo). Também cobre o
// mergulho (agachar no ar) e o spawn independente de moedas.

import test from 'node:test';
import assert from 'node:assert/strict';

import { MUNDO, IMA, JOGO } from '../src/config.js';
import { criarMundo, passo, ACAO, TIPO } from '../src/core/mundo.js';

/** Mundo sem spawn automático: só o que o teste colocar na pista existe. */
function mundoVazio(opcoes = {}) {
  const mundo = criarMundo(1, opcoes);
  mundo.obstaculos = [];
  mundo.faltaSpawn = 1e9;
  mundo.faltaSpawnMoeda = 1e9;
  return mundo;
}

function itemIma(x = MUNDO.dinoX + 4) {
  return {
    tipo: TIPO.IMA,
    x,
    y: MUNDO.chaoY - IMA.alturaSobreChao,
    largura: IMA.largura,
    altura: IMA.altura,
    pegada: false,
  };
}

function moeda(x, y = MUNDO.chaoY - 40) {
  return { tipo: TIPO.MOEDA, x, y, largura: 16, altura: 16, pegada: false };
}

test('ímã é coletado e expira depois de 8 s', () => {
  const mundo = mundoVazio();
  mundo.obstaculos.push(itemIma());
  passo(mundo, ACAO.NADA);
  assert.ok(mundo.ima, 'encostar no item deveria ativar o ímã');

  const duracao = IMA.duracaoSegundos * JOGO.ticksPorSegundo;
  // um tick antes do prazo (o tick da coleta é o marco zero)
  for (let i = 0; i < duracao - 1; i++) passo(mundo, ACAO.NADA);
  assert.ok(mundo.ima, 'antes dos 8 s o ímã continua ativo');

  passo(mundo, ACAO.NADA);
  assert.equal(mundo.ima, null, 'depois de 8 s o ímã some');
});

test('ímã atrai moedas dentro do raio (e sem ele a moeda só rola)', () => {
  const rodar = (comIma) => {
    const mundo = mundoVazio();
    if (comIma) mundo.ima = { desdeTick: 0 };
    mundo.obstaculos.push(moeda(MUNDO.dinoX + 150));
    passo(mundo, ACAO.NADA);
    return mundo.obstaculos[0].x;
  };
  const sem = rodar(false);
  const com = rodar(true);
  assert.ok(com < sem - 1, `com ímã a moeda deveria vir mais perto (${com} < ${sem})`);

  // continuando, ela é puxada até ser coletada
  const mundo = mundoVazio();
  mundo.ima = { desdeTick: 0 };
  mundo.obstaculos.push(moeda(MUNDO.dinoX + 150));
  let ticks = 0;
  while (mundo.moedasPegadas === 0 && ticks < 120) {
    passo(mundo, ACAO.NADA);
    ticks++;
  }
  assert.equal(mundo.moedasPegadas, 1, 'a moeda atraída deveria ser coletada');
});

test('bater com ímã: perde o ímã e metade das moedas, mas não morre', () => {
  const mundo = mundoVazio();
  mundo.ima = { desdeTick: 0 };
  mundo.moedasPegadas = 10;
  mundo.obstaculos = [{ tipo: TIPO.CACTO, x: MUNDO.dinoX + 4, largura: 17, altura: 35 }];

  passo(mundo, ACAO.NADA);
  assert.equal(mundo.vivo, true, 'o ímã funciona como escudo');
  assert.equal(mundo.ima, null, 'mas é consumido');
  assert.equal(mundo.moedasPegadas, 5, 'metade das moedas fica para trás');
  assert.ok(mundo.gracioso > 0, 'ganha invulnerabilidade curta como o escudo');
});

test('escudo tem prioridade sobre o ímã na batida', () => {
  const mundo = mundoVazio();
  mundo.escudo = { desdeTick: 0 };
  mundo.ima = { desdeTick: 0 };
  mundo.moedasPegadas = 10;
  mundo.obstaculos = [{ tipo: TIPO.CACTO, x: MUNDO.dinoX + 4, largura: 17, altura: 35 }];

  passo(mundo, ACAO.NADA);
  assert.equal(mundo.escudo, null, 'o escudo é gasto primeiro');
  assert.ok(mundo.ima, 'o ímã continua');
  assert.equal(mundo.moedasPegadas, 10, 'sem custo de moedas');
});

test('não aparece outro ímã (nem escudo) enquanto o dino já tem um', () => {
  // stream próprio dos itens (rngItem): escudo [0, 0.07), ímã [0.07, 0.12)
  const comRng = (r, preparar) => {
    const mundo = criarMundo(1);
    mundo.obstaculos = [];
    mundo.faltaSpawn = 1e9; // sem obstáculo/moeda neste tick
    mundo.faltaSpawnMoeda = 1e9;
    mundo.faltaSpawnItem = 0; // o sorteio de item acontece agora
    mundo.rngItem = () => r; // constante: cai sempre na mesma faixa
    preparar(mundo);
    passo(mundo, ACAO.NADA);
    return mundo.obstaculos[0]?.tipo;
  };
  const semItem = (r) => comRng(r, () => {});
  const comItem = (r, chave) => comRng(r, (m) => { m[chave] = { desdeTick: 0 }; });

  assert.equal(semItem(0.03), TIPO.ESCUDO);
  assert.equal(comItem(0.03, 'escudo'), undefined, 'escudo ativo => sem novo escudo');

  assert.equal(semItem(0.09), TIPO.IMA);
  assert.equal(comItem(0.09, 'ima'), undefined, 'ímã ativo => sem novo ímã');
});

test('moedas nascem num stream próprio, independente dos obstáculos', () => {
  const mundo = criarMundo(1);
  mundo.gracioso = 1e9; // imortal: só interessa o que nasce
  const moedas = new Set();
  const obstaculos = new Set();
  for (let i = 0; i < 600; i++) {
    passo(mundo, ACAO.NADA);
    for (const o of mundo.obstaculos) {
      if (o.tipo === TIPO.MOEDA) moedas.add(o);
      else obstaculos.add(o);
    }
  }
  assert.ok(moedas.size > 0, 'em 10 s deveria nascer moeda');
  assert.ok(obstaculos.size > 0, 'e o spawn normal de obstáculos não pode parar');
});

test('com o ímã nascem mais moedas no mesmo tempo', () => {
  const contarMoedas = (comIma) => {
    const mundo = criarMundo(1);
    mundo.gracioso = 1e9;
    const vistas = new Set();
    for (let i = 0; i < 1200; i++) {
      if (comIma) mundo.ima = { desdeTick: mundo.tick }; // mantém ativo
      passo(mundo, ACAO.NADA);
      for (const o of mundo.obstaculos) if (o.tipo === TIPO.MOEDA) vistas.add(o);
    }
    return vistas.size;
  };
  const sem = contarMoedas(false);
  const com = contarMoedas(true);
  assert.ok(com > sem, `ímã deveria aumentar as moedas (${com} > ${sem})`);
});

test('agachar no ar mergulha mais rápido', () => {
  const tempoParaPousar = (mergulhar) => {
    const mundo = mundoVazio();
    passo(mundo, ACAO.PULAR); // sai do chão
    while (mundo.dino.vy > 0) passo(mundo, ACAO.NADA); // sobe até o ápice
    let ticks = 0;
    while (!mundo.dino.noChao && ticks < 300) {
      passo(mundo, mergulhar ? ACAO.AGACHAR : ACAO.NADA);
      ticks++;
    }
    return ticks;
  };
  const normal = tempoParaPousar(false);
  const mergulho = tempoParaPousar(true);
  assert.ok(mergulho < normal, `mergulho ${mergulho} deveria pousar antes de ${normal}`);
});

test('agachar no ar encurta a hitbox do dino', () => {
  const mundo = mundoVazio();
  passo(mundo, ACAO.PULAR);
  passo(mundo, ACAO.AGACHAR);
  assert.equal(mundo.dino.agachado, true);
  assert.equal(mundo.dino.noChao, false);
});

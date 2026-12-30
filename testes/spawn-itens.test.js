// testes/spawn-itens.test.js
// Itens (moeda/escudo/ímã/objeto) nunca nascem dentro de um obstáculo sólido:
// a realocação empurra o item para a direita do obstáculo. Isso permite que
// escudo/ímã tenham stream próprio (seed + 303), como as moedas.

import test from 'node:test';
import assert from 'node:assert/strict';

import { criarMundo, passo, TIPO } from '../src/core/mundo.js';
import { MUNDO, JOGO, ITENS } from '../src/config.js';

function ehItem(tipo) {
  return tipo === TIPO.MOEDA || tipo === TIPO.ESCUDO || tipo === TIPO.IMA || tipo === TIPO.OBJETO;
}

/** Mesma conta da realocação do mundo.js (buraco: só a horizontal). */
function sobrepoe(item, obs) {
  if (!(item.x < obs.x + obs.largura && item.x + item.largura > obs.x)) return false;
  if (obs.tipo === TIPO.BURACO) return true;
  const obsCima = obs.y !== undefined ? obs.y : MUNDO.chaoY - obs.altura;
  const itemCima = item.y !== undefined ? item.y : MUNDO.chaoY - item.altura;
  return itemCima < obsCima + obs.altura && itemCima + item.altura > obsCima;
}

test('moeda que nasceria dentro de um obstáculo é realocada para fora', () => {
  const mundo = criarMundo(42);
  const obs = { tipo: TIPO.CACTO, x: MUNDO.largura + JOGO.margemSpawnPx - 5, largura: 56, altura: 65 };
  mundo.obstaculos.push(obs);
  mundo.faltaSpawn = 1e9; // sem obstáculo novo neste tick
  mundo.faltaSpawnItem = 1e9;
  mundo.faltaSpawnMoeda = 0; // moeda nasce agora
  passo(mundo, 0);
  const moeda = mundo.obstaculos.find((o) => o.tipo === TIPO.MOEDA);
  assert.ok(moeda, 'a moeda deveria ter nascido');
  assert.ok(moeda.x >= obs.x + obs.largura, 'a moeda deveria estar à direita do obstáculo');
  assert.ok(!sobrepoe(moeda, obs), 'a moeda não pode sobrepor o obstáculo');
});

test('obstáculo que nasce sobre um item empurra o item para fora', () => {
  const mundo = criarMundo(7);
  const moeda = {
    tipo: TIPO.MOEDA,
    x: MUNDO.largura + JOGO.margemSpawnPx - 3,
    y: MUNDO.chaoY - 50,
    largura: 16,
    altura: 16,
    pegada: false,
  };
  mundo.obstaculos.push(moeda);
  mundo.faltaSpawn = 0; // obstáculo nasce agora, em cima da moeda
  mundo.faltaSpawnMoeda = 1e9;
  mundo.faltaSpawnItem = 1e9;
  passo(mundo, 0);
  const obs = mundo.obstaculos.find((o) => !ehItem(o.tipo));
  assert.ok(obs, 'o obstáculo deveria ter nascido');
  assert.ok(moeda.x >= obs.x + obs.largura, 'a moeda deveria ter sido empurrada para a direita');
  assert.ok(!sobrepoe(moeda, obs));
});

test('escudo e ímã nascem do stream próprio, sem ocupar o slot do obstáculo', () => {
  let viuEscudo = false;
  let viuIma = false;
  for (const seed of [1, 2, 3, 4, 5]) {
    const mundo = criarMundo(seed);
    for (let t = 0; t < 3600; t++) {
      mundo.gracioso = 1e9; // dino parado morre cedo; aqui só interessa o spawn
      passo(mundo, 0);
      for (const obs of mundo.obstaculos) {
        if (obs.tipo === TIPO.ESCUDO) viuEscudo = true;
        if (obs.tipo === TIPO.IMA) viuIma = true;
      }
    }
  }
  assert.ok(viuEscudo, 'escudo deveria aparecer em 60 s de alguma seed');
  assert.ok(viuIma, 'ímã deveria aparecer em 60 s de alguma seed');
});

test('no máximo um escudo e um ímã não coletados na pista por vez', () => {
  for (const seed of [1, 2, 3]) {
    const mundo = criarMundo(seed);
    for (let t = 0; t < 3600; t++) {
      mundo.gracioso = 1e9;
      passo(mundo, 0);
      let escudos = 0;
      let imas = 0;
      for (const obs of mundo.obstaculos) {
        if (obs.pegada) continue;
        if (obs.tipo === TIPO.ESCUDO) escudos++;
        if (obs.tipo === TIPO.IMA) imas++;
      }
      assert.ok(escudos <= 1, `seed ${seed}: dois escudos na pista no tick ${t}`);
      assert.ok(imas <= 1, `seed ${seed}: dois ímãs na pista no tick ${t}`);
    }
  }
});

test('sem ímã ativo, nenhum item sobrepõe obstáculo sólido em nenhum tick', () => {
  for (const seed of [3, 11, 27]) {
    const mundo = criarMundo(seed);
    for (let t = 0; t < 1800; t++) {
      mundo.gracioso = 1e9;
      passo(mundo, 0);
      mundo.ima = null; // sem atração: a sobreposição só poderia vir do spawn
      for (const item of mundo.obstaculos) {
        if (!ehItem(item.tipo) || item.pegada) continue;
        for (const obs of mundo.obstaculos) {
          if (ehItem(obs.tipo)) continue;
          assert.ok(!sobrepoe(item, obs), `seed ${seed}, tick ${t}: ${item.tipo} sobre ${obs.tipo}`);
        }
      }
    }
  }
});

test('realocação é determinística (mesma seed, mesmas posições)', () => {
  function posicoes(seed) {
    const mundo = criarMundo(seed);
    const vistas = [];
    for (let t = 0; t < 1200 && mundo.vivo; t++) {
      passo(mundo, 0);
      for (const obs of mundo.obstaculos) {
        if (ehItem(obs.tipo) && !obs.pegada) vistas.push(`${obs.tipo}:${obs.x.toFixed(2)}`);
      }
    }
    return vistas.join('|');
  }
  assert.equal(posicoes(9), posicoes(9));
});

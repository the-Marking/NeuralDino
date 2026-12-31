// testes/campanha.test.js
// F6c: progresso/recompensa da campanha no perfil (paga 1x por nível),
// migração de perfil v1 → v2, e integridade dos NPCs + handicap da escada.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  criarPerfilNovo,
  importarPerfilTexto,
  migrarPerfil,
  registrarVitoriaCampanha,
  progressoCampanha,
  nivelAtualCampanha,
  nivelVencido,
} from '../src/core/perfil.js';
import { deJson } from '../src/core/genoma.js';
import { CAMPANHA, REDE } from '../src/config.js';

function perfilV1() {
  return {
    versao: 1,
    nome: 'Vet',
    moedas: 100,
    criadoEm: '2026-12-01T00:00:00.000Z',
    slots: [null, null, null, null, null],
    slotsComprados: 0,
    treinoBoasVindasUsado: true,
    estatisticas: { partidas: 1, moedasGanhas: 2, treinos: 0 },
  };
}

test('migração v1 → v2 acrescenta o bloco da campanha sem perder nada', () => {
  const mig = migrarPerfil(perfilV1());
  assert.equal(mig.versao, 2);
  assert.deepEqual(mig.campanha, { vencidos: [] });
  // e o import normalizado aceita o v1 direto
  const p = importarPerfilTexto(JSON.stringify(perfilV1()));
  assert.equal(p.versao, 2);
  assert.equal(p.moedas, 100);
  assert.deepEqual(p.campanha.vencidos, []);
  assert.equal(progressoCampanha(p), 0);
  assert.equal(nivelAtualCampanha(p), 1);
});

test('vitória paga +20 UMA vez por nível; rejogar não paga', () => {
  const p = criarPerfilNovo();
  p.moedas = 0;
  const primeira = registrarVitoriaCampanha(p, 1);
  assert.ok(primeira.ok);
  assert.equal(primeira.recompensa, CAMPANHA.recompensa);
  assert.equal(p.moedas, CAMPANHA.recompensa);
  assert.ok(nivelVencido(p, 1));
  assert.equal(progressoCampanha(p), 1);
  assert.equal(nivelAtualCampanha(p), 2);

  const deNovo = registrarVitoriaCampanha(p, 1);
  assert.equal(deNovo.ok, false);
  assert.equal(deNovo.motivo, 'repetido');
  assert.equal(deNovo.recompensa, 0);
  assert.equal(p.moedas, CAMPANHA.recompensa, 'rejogar nível vencido não paga de novo');
});

test('nível fora da escada é rejeitado e não paga', () => {
  const p = criarPerfilNovo();
  p.moedas = 0;
  assert.equal(registrarVitoriaCampanha(p, 0).ok, false);
  assert.equal(registrarVitoriaCampanha(p, 9).ok, false);
  assert.equal(registrarVitoriaCampanha(p, 2.5).ok, false);
  assert.equal(p.moedas, 0);
  assert.equal(progressoCampanha(p), 0);
});

test('vencidos são limpos na normalização (dedupe, fora da faixa some)', () => {
  const bruto = perfilV1();
  bruto.campanha = { vencidos: [3, 3, 1, 99, -2, 'x', 2] };
  const p = importarPerfilTexto(JSON.stringify(bruto));
  assert.deepEqual(p.campanha.vencidos, [1, 2, 3]);
  assert.equal(progressoCampanha(p), 3);
  assert.equal(nivelAtualCampanha(p), 4);
});

test('zerar a campanha: nivelAtual vira null e progresso = niveis', () => {
  const p = criarPerfilNovo();
  for (let n = 1; n <= CAMPANHA.niveis; n++) assert.ok(registrarVitoriaCampanha(p, n).ok);
  assert.equal(progressoCampanha(p), CAMPANHA.niveis);
  assert.equal(nivelAtualCampanha(p), null);
  assert.equal(p.moedas, 10 + CAMPANHA.niveis * CAMPANHA.recompensa);
});

test('os 8 NPCs existem, são genomas válidos e o meta confere com o nível', () => {
  for (let n = 1; n <= CAMPANHA.niveis; n++) {
    const url = new URL(`../genomas/campanha/nivel-${n}.json`, import.meta.url);
    const json = JSON.parse(readFileSync(url, 'utf8'));
    const g = deJson(json); // lança se corrompido
    assert.deepEqual(g.arquitetura, REDE.camadas, `nivel ${n}: arquitetura`);
    assert.equal(json.meta?.campanha?.nivel, n, `nivel ${n}: meta.campanha.nivel`);
    assert.equal(json.meta?.modo, 'corrida', `nivel ${n}: duelo é corrida`);
  }
});

test('handicap da escada é crescente e tem um valor por nível', () => {
  assert.equal(CAMPANHA.handicapVelocidade.length, CAMPANHA.niveis);
  for (let i = 1; i < CAMPANHA.handicapVelocidade.length; i++) {
    assert.ok(
      CAMPANHA.handicapVelocidade[i] > CAMPANHA.handicapVelocidade[i - 1],
      `handicap do nível ${i + 1} deve superar o do nível ${i}`,
    );
  }
});

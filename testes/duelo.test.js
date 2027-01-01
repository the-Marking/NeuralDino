// testes/duelo.test.js — F7b cliente: lógica pura do duelo ranqueado.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  gerarSeeds,
  resumirConfronto,
  codigoErroDuelo,
  urlDuelo,
  desafiarNuvem,
} from '../src/core/duelo.js';

test('gerarSeeds: 3 inteiras no intervalo, reproduzível com rng injetado', () => {
  const s = gerarSeeds(() => 0.5);
  assert.deepEqual(s, [500000, 500000, 500000]);
  const aleatorias = gerarSeeds();
  assert.equal(aleatorias.length, 3);
  assert.ok(aleatorias.every((x) => Number.isInteger(x) && x >= 0 && x < 1_000_000));
});

test('urlDuelo aponta para a Edge Function do projeto configurado', () => {
  assert.match(urlDuelo(), /\/functions\/v1\/validar-duelo$/);
});

const respostaVitoria = {
  rounds: [
    { seed: 1, A: { ticks: 100, distancia: 65000, chegou: true }, B: { ticks: 200, distancia: 65000, chegou: true }, vencedor: 'A' },
    { seed: 2, A: { ticks: 90, distancia: 40000, chegou: false }, B: { ticks: 80, distancia: 30000, chegou: false }, vencedor: 'A' },
    { seed: 3, A: { ticks: 70, distancia: 20000, chegou: false }, B: { ticks: 60, distancia: 25000, chegou: false }, vencedor: 'B' },
  ],
  vitorias: { A: 2, B: 1 },
  vencedor: 'eu-id',
  elo: { 'eu-id': 130, 'rival-id': 80 },
  nomes: { A: 'Meu', B: 'Rival' },
};

test('resumirConfronto: vitória 2×1 traduz rounds, placar e deltas de elo', () => {
  const r = resumirConfronto(respostaVitoria, { idEu: 'eu-id', idRival: 'rival-id', eloAntesEu: 100, eloAntesRival: 100 });
  assert.equal(r.resultado, 'vitoria');
  assert.equal(r.vitoriasEu, 2);
  assert.equal(r.vitoriasRival, 1);
  assert.deepEqual(r.rounds.map((x) => x.vencedor), ['eu', 'eu', 'rival']);
  assert.equal(r.rounds[0].distEu, 65000);
  assert.equal(r.deltaEloEu, +30);
  assert.equal(r.deltaEloRival, -20);
  assert.equal(r.eloNovoEu, 130);
});

test('resumirConfronto: empate no confronto não mexe no elo', () => {
  const r = resumirConfronto(
    { rounds: [], vitorias: { A: 1, B: 1 }, vencedor: null, elo: { 'eu-id': 100, 'rival-id': 100 } },
    { idEu: 'eu-id', idRival: 'rival-id', eloAntesEu: 100, eloAntesRival: 100 },
  );
  assert.equal(r.resultado, 'empate');
  assert.equal(r.deltaEloEu, 0);
});

test('codigoErroDuelo: códigos do contrato passam; resto vira genérico', () => {
  assert.equal(codigoErroDuelo('limite-diario-do-par'), 'limite-diario-do-par');
  assert.equal(codigoErroDuelo('bot-nao-encontrado'), 'bot-nao-encontrado');
  assert.equal(codigoErroDuelo('blah blah'), 'erro-generico');
});

test('desafiarNuvem: erro da função vira Error com o código do contrato', async () => {
  const fetchAntigo = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: false,
    status: 429,
    json: async () => ({ erro: 'limite-diario-do-par' }),
  });
  try {
    await assert.rejects(
      () => desafiarNuvem({ access_token: 't' }, { desafiado: 'x', seeds: [1, 2, 3] }),
      /limite-diario-do-par/,
    );
  } finally {
    globalThis.fetch = fetchAntigo;
  }
});

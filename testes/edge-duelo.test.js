// testes/edge-duelo.test.js — F7b: o bundle da Edge Function tem que simular
// BIT A BIT igual aos módulos originais (determinismo é lei) e o desempate de
// round tem que seguir o contrato §5.1.1.
// Se o bundle não existir/atualizar: node tools/gerar_edge_duelo.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { simular as simularModulo } from '../src/core/avaliar.js';
import {
  simular as simularBundle,
  vencedorRound,
  resumoRound,
} from '../supabase/functions/validar-duelo/index.js';

const genoma = JSON.parse(readFileSync(new URL('../genomas/campanha/nivel-3.json', import.meta.url)));
const SEEDS = [1, 7, 42, 1234];

test('bundle simula idêntico aos módulos (clássico e corrida)', () => {
  for (const seed of SEEDS) {
    for (const opcoes of [{}, { corrida: true }]) {
      const a = simularModulo(genoma, seed, opcoes);
      const b = simularBundle(genoma, seed, opcoes);
      assert.equal(JSON.stringify(b), JSON.stringify(a), `seed ${seed} ${JSON.stringify(opcoes)}`);
    }
  }
});

test('vencedorRound: chegou primeiro ganha de quem chegou depois', () => {
  const a = resumoRound({ ticks: 900, distancia: 65000, acabou: true, venceu: true });
  const b = resumoRound({ ticks: 950, distancia: 65000, acabou: true, venceu: true });
  assert.equal(vencedorRound(a, b), 'A');
  assert.equal(vencedorRound(b, a), 'B');
});

test('vencedorRound: quem chega na meta bate quem morreu no caminho', () => {
  const chegou = resumoRound({ ticks: 1200, distancia: 65000, acabou: true, venceu: true });
  const morreu = resumoRound({ ticks: 300, distancia: 12000, acabou: false, venceu: false });
  assert.equal(vencedorRound(chegou, morreu), 'A');
  assert.equal(vencedorRound(morreu, chegou), 'B');
});

test('vencedorRound: ninguém chegou → maior distância; igual → empate sem ponto', () => {
  const longe = resumoRound({ ticks: 3600, distancia: 40000, acabou: false, venceu: false });
  const perto = resumoRound({ ticks: 2000, distancia: 21000, acabou: false, venceu: false });
  assert.equal(vencedorRound(longe, perto), 'A');
  assert.equal(vencedorRound(perto, longe), 'B');
  assert.equal(vencedorRound(longe, { ...longe }), 0);
});

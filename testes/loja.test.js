// testes/loja.test.js
// F6b lojinha: compra de slots extras e cosméticos é lógica pura sobre o
// perfil (sem dívida, sem duplicar, sem equipar o que não possui) e perfis
// antigos ganham o bloco de cosméticos ao importar/normalizar.

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  criarPerfilNovo,
  importarPerfilTexto,
  totalSlots,
  precoProximoSlot,
  comprarSlotExtra,
  itemLoja,
  possuiCosmetico,
  comprarCosmetico,
  equiparCosmetico,
  cosmeticoEquipado,
} from '../src/core/perfil.js';
import { ECONOMIA } from '../src/config.js';

function perfilRico(moedas) {
  const p = criarPerfilNovo();
  p.moedas = moedas;
  return p;
}

test('slots extras: preço cresce 100→1000 e para no teto de 15', () => {
  const p = perfilRico(100000);
  const precosVistos = [];
  for (let i = 0; i < ECONOMIA.precosSlotExtra.length; i++) {
    const antes = totalSlots(p);
    const r = comprarSlotExtra(p);
    assert.ok(r.ok, `compra ${i} deveria funcionar`);
    precosVistos.push(r.preco);
    assert.equal(totalSlots(p), antes + 1);
  }
  assert.deepEqual(precosVistos, [100, 200, 300, 400, 500, 600, 700, 800, 900, 1000]);
  assert.equal(totalSlots(p), 15);
  assert.equal(precoProximoSlot(p), null);
  assert.equal(comprarSlotExtra(p).ok, false, 'no teto não compra mais');
  assert.equal(comprarSlotExtra(p).motivo, 'maximo');
});

test('slot extra sem saldo não compra nem endivida', () => {
  const p = perfilRico(50);
  const r = comprarSlotExtra(p);
  assert.equal(r.ok, false);
  assert.equal(r.motivo, 'saldo');
  assert.equal(p.moedas, 50);
  assert.equal(p.slotsComprados, 0);
  assert.equal(totalSlots(p), 5);
});

test('cosmético: compra uma vez, debita o preço, não compra repetido', () => {
  const p = perfilRico(100);
  const item = itemLoja('cor-ouro');
  assert.equal(item.preco, 80);
  const r = comprarCosmetico(p, 'cor-ouro');
  assert.ok(r.ok);
  assert.equal(p.moedas, 20);
  assert.ok(possuiCosmetico(p, 'cor-ouro'));
  const deNovo = comprarCosmetico(p, 'cor-ouro');
  assert.equal(deNovo.ok, false);
  assert.equal(deNovo.motivo, 'repetido');
  assert.equal(p.moedas, 20, 'recompra não debita');
  assert.equal(comprarCosmetico(p, 'nao-existe').ok, false);
});

test('só equipa o que possui; tipo errado é rejeitado; null volta ao padrão', () => {
  const p = perfilRico(1000);
  // sem possuir: não equipa
  assert.equal(equiparCosmetico(p, 'cor', 'cor-ouro').ok, false);
  assert.equal(cosmeticoEquipado(p, 'cor'), null);

  comprarCosmetico(p, 'cor-ouro');
  assert.equal(equiparCosmetico(p, 'nickCor', 'cor-ouro').ok, false, 'tipo não bate');
  assert.ok(equiparCosmetico(p, 'cor', 'cor-ouro').ok);
  assert.equal(cosmeticoEquipado(p, 'cor').valor, '#f2c94c');

  assert.ok(equiparCosmetico(p, 'cor', null).ok);
  assert.equal(cosmeticoEquipado(p, 'cor'), null);
});

test('equipado inválido (perfil editado à mão) é ignorado, não quebra', () => {
  const p = perfilRico(0);
  p.cosmeticos.equipado.cor = 'cor-ouro'; // não possui
  assert.equal(cosmeticoEquipado(p, 'cor'), null);
});

test('perfil antigo (sem cosméticos) importa ganhando o bloco default', () => {
  const velho = {
    versao: 1,
    nome: 'Vet',
    moedas: 42,
    criadoEm: '2026-12-01T00:00:00.000Z',
    slots: [null, null, null, null, null],
    slotsComprados: 0,
    treinoBoasVindasUsado: true,
    estatisticas: { partidas: 3, moedasGanhas: 9, treinos: 1 },
  };
  const p = importarPerfilTexto(JSON.stringify(velho));
  assert.equal(p.moedas, 42);
  assert.deepEqual(p.cosmeticos.possui, []);
  assert.equal(p.cosmeticos.equipado.cor, null);
  // e a loja funciona nele
  p.moedas = 200;
  assert.ok(comprarCosmetico(p, 'av-dino').ok);
  assert.ok(equiparCosmetico(p, 'avatar', 'av-dino').ok);
  assert.equal(cosmeticoEquipado(p, 'avatar').valor, '🦖');
});

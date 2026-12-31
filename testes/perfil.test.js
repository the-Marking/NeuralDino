// testes/perfil.test.js
// Perfil local (F6a): carteira, recompensas de fim de episódio e slots de bot.
// O storage é injetável — aqui usamos um falso em memória (o mesmo contrato
// do localStorage).

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  criarPerfilNovo,
  carregarPerfil,
  salvarPerfil,
  exportarPerfilTexto,
  importarPerfilTexto,
  creditarMoedas,
  debitarMoedas,
  recompensaSolo,
  recompensaCorrida,
  totalSlots,
  slotLivre,
  salvarBotEmSlot,
  CHAVE_PERFIL,
  VERSAO_PERFIL,
} from '../src/core/perfil.js';
import { ECONOMIA } from '../src/config.js';
import { paraJson, deJson } from '../src/core/genoma.js';
import { criarGenoma } from '../src/core/genoma.js';
import { criarSorteio } from '../src/core/sorteio.js';

/** localStorage de mentira (mesmo contrato getItem/setItem). */
function criarStorageFalso() {
  const dados = new Map();
  return {
    getItem: (chave) => (dados.has(chave) ? dados.get(chave) : null),
    setItem: (chave, valor) => dados.set(chave, String(valor)),
    removeItem: (chave) => dados.delete(chave),
  };
}

test('perfil novo: 10 moedas, 5 slots vazios, boas-vindas pendentes', () => {
  const perfil = criarPerfilNovo();
  assert.equal(perfil.versao, VERSAO_PERFIL);
  assert.equal(perfil.moedas, ECONOMIA.moedasIniciais);
  assert.equal(perfil.slots.length, ECONOMIA.slotsIniciais);
  assert.ok(perfil.slots.every((s) => s === null), 'todos os slots nascem vazios');
  assert.equal(perfil.treinoBoasVindasUsado, false);
});

test('carteira: creditar soma, debitar respeita o saldo (sem dívida)', () => {
  const perfil = criarPerfilNovo(); // 10
  creditarMoedas(perfil, 25);
  assert.equal(perfil.moedas, 35);
  creditarMoedas(perfil, -3); // negativo é ignorado
  assert.equal(perfil.moedas, 35);

  assert.equal(debitarMoedas(perfil, 40), false, 'sem saldo: recusa');
  assert.equal(perfil.moedas, 35, 'saldo intacto após recusa');
  assert.equal(debitarMoedas(perfil, 35), true);
  assert.equal(perfil.moedas, 0);
  assert.equal(debitarMoedas(perfil, 1), false, 'não existe saldo negativo');
  assert.equal(perfil.moedas, 0);
});

test('recompensa solo: sobra + 5 moedas por bloco de 10 s, arredondando PARA CIMA', () => {
  // 7 moedas restantes, 12 s vividos => ceil(1,2) = 2 blocos => 7 + 10
  assert.equal(recompensaSolo(7, 12), 17);
  // 1 s já paga 1 bloco (decisão do dono)
  assert.equal(recompensaSolo(0, 1), 5);
  // 61 s => ceil(6,1) = 7 blocos
  assert.equal(recompensaSolo(5, 61), 5 + 35);
  // zero segundos vividos: nenhum bloco
  assert.equal(recompensaSolo(3, 0), 3);
  // morreu no primeiro tick (1/60 s): arredonda para 1 bloco
  assert.equal(recompensaSolo(0, 1 / 60), 5);
});

test('recompensa corrida: sobra + bônus por posição (1º 10, 2º 8, 3º 5)', () => {
  assert.equal(recompensaCorrida(12, 1), 22);
  assert.equal(recompensaCorrida(12, 2), 20);
  assert.equal(recompensaCorrida(12, 3), 17);
  // posição sem bônus na tabela (corridas futuras com mais corredores)
  assert.equal(recompensaCorrida(12, 4), 12);
  assert.equal(recompensaCorrida(0, 1), 10);
});

test('salvar/carregar: round-trip idêntico; sem perfil salvo, um novo', () => {
  const storage = criarStorageFalso();
  const perfil = criarPerfilNovo();
  creditarMoedas(perfil, 90);
  perfil.treinoBoasVindasUsado = true;
  assert.equal(salvarPerfil(perfil, storage), true);
  assert.ok(storage.getItem(CHAVE_PERFIL).includes('"moedas":100'));

  const carregado = carregarPerfil(storage);
  assert.equal(carregado.moedas, 100);
  assert.equal(carregado.treinoBoasVindasUsado, true);
  assert.deepEqual(carregado.slots, perfil.slots);

  // storage vazio => perfil novo (não erro)
  const vazio = criarStorageFalso();
  assert.equal(carregarPerfil(vazio).moedas, ECONOMIA.moedasIniciais);

  // sem storage (localStorage bloqueado): perfil novo, salvar é no-op
  assert.equal(carregarPerfil(null).moedas, ECONOMIA.moedasIniciais);
  assert.equal(salvarPerfil(criarPerfilNovo(), null), false);
});

test('carregar ignora JSON corrompido (o jogo nunca quebra por causa do perfil)', () => {
  const storage = criarStorageFalso();
  storage.setItem(CHAVE_PERFIL, '{isto não é json');
  const perfil = carregarPerfil(storage);
  assert.equal(perfil.moedas, ECONOMIA.moedasIniciais, 'recomeça um perfil novo');
});

test('exportar/importar: texto JSON valida versão e valores', () => {
  const perfil = criarPerfilNovo();
  creditarMoedas(perfil, 15);
  const texto = exportarPerfilTexto(perfil);
  const volta = importarPerfilTexto(texto);
  assert.equal(volta.moedas, 25);
  assert.deepEqual(volta.slots, perfil.slots);

  const semVersao = JSON.parse(texto);
  delete semVersao.versao;
  assert.throws(() => importarPerfilTexto(JSON.stringify(semVersao)), /versão/i);

  const moedasRuins = JSON.parse(texto);
  moedasRuins.moedas = 'muitas';
  assert.throws(() => importarPerfilTexto(JSON.stringify(moedasRuins)), /moedas/i);

  const semSlots = JSON.parse(texto);
  delete semSlots.slots;
  assert.throws(() => importarPerfilTexto(JSON.stringify(semSlots)), /slots/i);
});

test('normalizar: campos novos ganham default; slots acima do teto são cortados', () => {
  const perfil = criarPerfilNovo();
  const texto = exportarPerfilTexto(perfil);
  const objeto = JSON.parse(texto);
  delete objeto.estatisticas; // perfil antigo sem o campo
  objeto.slotsComprados = 99; // acima do máximo
  objeto.slots = []; // e sem slots preenchidos
  const normalizado = importarPerfilTexto(JSON.stringify(objeto));
  assert.equal(normalizado.estatisticas.partidas, 0, 'estatísticas renascem com default');
  assert.equal(normalizado.slots.length, ECONOMIA.slotsMaximos, 'corta no teto de slots');
  assert.equal(totalSlots(normalizado), ECONOMIA.slotsMaximos);
});

test('slots de bot: salva, acha livre, sobrescreve e valida limites', () => {
  const perfil = criarPerfilNovo();
  const rng = criarSorteio(7);
  const genoma = criarGenoma([7, 8, 3], rng);

  const i = slotLivre(perfil);
  assert.equal(i, 0, 'primeiro slot livre é o 0');
  salvarBotEmSlot(perfil, 0, { nome: 'Speedy', modo: 'corrida', genoma: paraJson(genoma, { geracao: 3 }) });

  assert.equal(perfil.slots[0].nome, 'Speedy');
  assert.equal(perfil.slots[0].modo, 'corrida');
  assert.equal(perfil.slots[0].genoma.meta.geracao, 3);
  assert.equal(slotLivre(perfil), 1, 'próximo livre é o 1');

  // o genoma salvo precisa voltar íntegro pelo deJson (contrato do genoma)
  const restaurado = deJson(perfil.slots[0].genoma);
  assert.deepEqual(restaurado.pesos, genoma.pesos);

  // sobrescrever é permitido (a UI avisa antes)
  salvarBotEmSlot(perfil, 0, { nome: 'Novo nome', modo: 'chefe', genoma: paraJson(genoma) });
  assert.equal(perfil.slots[0].nome, 'Novo nome');

  // nome ausente vira 'Bot'; nome comprido é truncado em 24
  salvarBotEmSlot(perfil, 1, { nome: '', genoma: paraJson(genoma) });
  assert.equal(perfil.slots[1].nome, 'Bot');
  salvarBotEmSlot(perfil, 2, { nome: 'N'.repeat(40), genoma: paraJson(genoma) });
  assert.equal(perfil.slots[2].nome.length, 24);

  // índice fora dos slots existentes: erro
  assert.throws(() => salvarBotEmSlot(perfil, 99, { nome: 'x', genoma: paraJson(genoma) }), /Slot inválido/);
  assert.throws(() => salvarBotEmSlot(perfil, 0, { nome: 'x' }), /Genoma ausente/);
});

test('total de slots: iniciais + comprados, limitado ao máximo', () => {
  const perfil = criarPerfilNovo();
  assert.equal(totalSlots(perfil), ECONOMIA.slotsIniciais);
  perfil.slotsComprados = 3;
  assert.equal(totalSlots(perfil), ECONOMIA.slotsIniciais + 3);
  perfil.slotsComprados = 99;
  assert.equal(totalSlots(perfil), ECONOMIA.slotsMaximos);
});

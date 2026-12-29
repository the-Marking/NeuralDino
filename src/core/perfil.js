// src/core/perfil.js
// Perfil local do jogador (F6a): carteira de moedas, slots de bot e contadores.
// Tudo mora no localStorage até o F7 (conta/nuvem); o formato é versionado
// como o genoma — mudou o layout, suba VERSAO_PERFIL e escreva a migração.
//
// As funções de storage são injetáveis: os testes passam um storage falso e
// o navegador usa o localStorage de verdade. Sem localStorage (navegador
// bloqueado), o jogo funciona com perfil novo que não persiste.

import { ECONOMIA } from '../config.js';

export const VERSAO_PERFIL = 1;
export const CHAVE_PERFIL = 'dino-ia-perfil';

/** Storage padrão: o localStorage do navegador (ou null se indisponível). */
function storagePadrao() {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {
    // SecurityError em alguns contexts: segue sem persistência
  }
  return null;
}

/** Perfil novo: 5 slots vazios + 10 moedas + treino de boas-vindas. */
export function criarPerfilNovo() {
  return {
    versao: VERSAO_PERFIL,
    nome: '',
    moedas: ECONOMIA.moedasIniciais,
    criadoEm: new Date().toISOString(),
    // slots de bot: null = vazio; { nome, modo, genoma (paraJson), criadoEm }
    slots: Array(ECONOMIA.slotsIniciais).fill(null),
    slotsComprados: 0, // F6b vende os extras (até ECONOMIA.slotsMaximos)
    treinoBoasVindasUsado: false,
    estatisticas: { partidas: 0, moedasGanhas: 0, treinos: 0 },
  };
}

/**
 * Valida a ESTRUTURA do perfil (JSON importado pode vir de qualquer lugar).
 * Corrige o que dá (campos faltando) e lança no que não dá (versão/moedas).
 */
function normalizarPerfil(obj) {
  if (!obj || typeof obj !== 'object') throw new Error('Perfil inválido: não é um objeto.');
  if (obj.versao !== VERSAO_PERFIL) {
    throw new Error(`Perfil inválido: versão ${obj.versao} não suportada (atual: ${VERSAO_PERFIL}).`);
  }
  const moedas = Number(obj.moedas);
  if (!Number.isFinite(moedas) || moedas < 0) {
    throw new Error('Perfil inválido: saldo de moedas não é um número ≥ 0.');
  }
  if (!Array.isArray(obj.slots)) throw new Error('Perfil inválido: slots ausentes.');

  // base = perfil novo + o que veio (campos novos nascem com o default certo)
  const base = criarPerfilNovo();
  const perfil = {
    ...base,
    ...obj,
    moedas: Math.floor(moedas),
    estatisticas: { ...base.estatisticas, ...(obj.estatisticas ?? {}) },
  };
  // slots a mais do que o máximo viram erro silencioso demais: corta no teto
  const total = totalSlots(perfil);
  perfil.slots = perfil.slots.slice(0, total);
  while (perfil.slots.length < total) perfil.slots.push(null);
  return perfil;
}

/** Carrega o perfil salvo (ou um novo, se não houver/estiver corrompido). */
export function carregarPerfil(storage = storagePadrao()) {
  if (!storage) return criarPerfilNovo();
  try {
    const bruto = storage.getItem(CHAVE_PERFIL);
    if (!bruto) return criarPerfilNovo();
    return normalizarPerfil(JSON.parse(bruto));
  } catch (e) {
    // perfil corrompido não pode quebrar o jogo: recomeça do zero (e avisa)
    console.warn(`Perfil local ignorado (${e.message}) — recomeçando um novo.`);
    return criarPerfilNovo();
  }
}

/** Salva o perfil. Sem storage disponível, é um no-op (jogo segue funcionando). */
export function salvarPerfil(perfil, storage = storagePadrao()) {
  if (!storage) return false;
  try {
    storage.setItem(CHAVE_PERFIL, JSON.stringify(perfil));
    return true;
  } catch (e) {
    console.warn(`Perfil não salvo: ${e.message}`);
    return false;
  }
}

/** Exporta o perfil como texto JSON (backup/troca de máquina). */
export function exportarPerfilTexto(perfil) {
  return JSON.stringify(perfil, null, 2);
}

/** Importa um perfil de texto JSON (valida a estrutura; lança se inválido). */
export function importarPerfilTexto(texto) {
  return normalizarPerfil(JSON.parse(texto));
}

// ---------------------------------------------------------------------------
// Carteira
// ---------------------------------------------------------------------------

/** Credita moedas no perfil (no lugar). */
export function creditarMoedas(perfil, quantidade) {
  const n = Math.max(0, Math.floor(quantidade) || 0);
  perfil.moedas += n;
  return perfil.moedas;
}

/**
 * Debita moedas do perfil (compra de treino/slot/cosmético).
 * @returns {boolean} true se havia saldo (e debitou); false se negado.
 *   Sem dívida: saldo negativo nunca existe.
 */
export function debitarMoedas(perfil, quantidade) {
  const n = Math.floor(quantidade);
  if (!Number.isFinite(n) || n <= 0) return false;
  if (perfil.moedas < n) return false;
  perfil.moedas -= n;
  return true;
}

// ---------------------------------------------------------------------------
// Recompensas de fim de episódio (funções puras — testadas direto)
// ---------------------------------------------------------------------------

/**
 * Solo (clássico/chefe): moedas que restaram no episódio + blocos de
 * sobrevivência (5 moedas a cada 10 s vividos, arredondando PARA CIMA —
 * 1 s já paga 1 bloco).
 * @param {number} moedasRestantes `mundo.moedasPegadas` no fim do episódio
 * @param {number} segundos vividos (`mundo.tick / 60`)
 */
export function recompensaSolo(moedasRestantes, segundos) {
  const blocos = Math.ceil(Math.max(0, segundos) / ECONOMIA.soloBlocoSegundos);
  return Math.max(0, Math.floor(moedasRestantes) || 0) + blocos * ECONOMIA.soloMoedasPorBloco;
}

/**
 * Corrida: moedas que restaram + bônus por posição (1º: 10, 2º: 8, 3º: 5).
 * No VS 1×1: venceu = 1, perdeu = 2, empate = 2 (bônus do 2º).
 */
export function recompensaCorrida(moedasRestantes, posicao) {
  const bonus = ECONOMIA.corridaBonusPosicao[posicao] ?? 0;
  return Math.max(0, Math.floor(moedasRestantes) || 0) + bonus;
}

// ---------------------------------------------------------------------------
// Slots de bot
// ---------------------------------------------------------------------------

/** Quantos slots o perfil tem no total (iniciais + comprados). */
export function totalSlots(perfil) {
  return Math.min(ECONOMIA.slotsMaximos, ECONOMIA.slotsIniciais + (perfil.slotsComprados || 0));
}

/** Índice do primeiro slot livre (ou -1 se todos ocupados). */
export function slotLivre(perfil) {
  return perfil.slots.findIndex((s) => s === null);
}

/**
 * Salva um bot num slot (sobrescreve se ocupado — a UI avisa antes).
 * @param {object} perfil
 * @param {number} indice índice do slot (0..totalSlots-1)
 * @param {{nome: string, modo: string, genoma: object}} dados genoma já
 *   serializado com paraJson() (o perfil guarda JSON puro)
 */
export function salvarBotEmSlot(perfil, indice, dados) {
  if (!Number.isInteger(indice) || indice < 0 || indice >= totalSlots(perfil)) {
    throw new Error(`Slot inválido: ${indice}.`);
  }
  const nome = String(dados.nome ?? '').trim() || 'Bot';
  if (!dados.genoma) throw new Error('Genoma ausente — nada para salvar.');
  perfil.slots[indice] = {
    nome: nome.slice(0, 24), // nome curto: aparece em selects e no ranking
    modo: dados.modo ?? 'classico',
    genoma: dados.genoma,
    criadoEm: new Date().toISOString(),
  };
  return perfil.slots[indice];
}

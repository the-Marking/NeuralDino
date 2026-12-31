// src/core/perfil.js
// Perfil local do jogador (F6a): carteira de moedas, slots de bot e contadores.
// Tudo mora no localStorage até o F7 (conta/nuvem); o formato é versionado
// como o genoma — mudou o layout, suba VERSAO_PERFIL e escreva a migração.
//
// As funções de storage são injetáveis: os testes passam um storage falso e
// o navegador usa o localStorage de verdade. Sem localStorage (navegador
// bloqueado), o jogo funciona com perfil novo que não persiste.

import { ECONOMIA, LOJA, CAMPANHA } from '../config.js';

export const VERSAO_PERFIL = 2; // v2 (31/12/2026): adiciona progresso da Campanha (F6c)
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
    // F6b lojinha: o que possui e o que está equipado por tipo de cosmético.
    // Perfis antigos (sem este campo) ganham o default no normalizarPerfil.
    cosmeticos: {
      possui: [],
      equipado: { cor: null, nickCor: null, nickFonte: null, avatar: null },
    },
    // F6c campanha: níveis vencidos (recompensa paga 1x por nível).
    campanha: { vencidos: [] },
  };
}

/**
 * Migração de versão do perfil. v1 → v2: acrescenta o bloco da Campanha.
 * Roda ANTES da validação de versão no normalizarPerfil, então perfis v1
 * exportados/importados continuam funcionando (não lança).
 */
export function migrarPerfil(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  if (obj.versao === 1) {
    return {
      ...obj,
      versao: 2,
      campanha: obj.campanha ?? { vencidos: [] },
    };
  }
  return obj;
}

/**
 * Valida a ESTRUTURA do perfil (JSON importado pode vir de qualquer lugar).
 * Corrige o que dá (campos faltando) e lança no que não dá (versão/moedas).
 */
function normalizarPerfil(objBruto) {
  if (!objBruto || typeof objBruto !== 'object') throw new Error('Perfil inválido: não é um objeto.');
  const obj = migrarPerfil(objBruto); // v1 → v2 antes de validar a versão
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
    // F6b: merge profundo (perfil antigo sem `cosmeticos` ganha o default)
    cosmeticos: {
      possui: Array.isArray(obj.cosmeticos?.possui) ? obj.cosmeticos.possui : base.cosmeticos.possui,
      equipado: { ...base.cosmeticos.equipado, ...(obj.cosmeticos?.equipado ?? {}) },
    },
    // F6c: merge do progresso da campanha (dedupe + só níveis válidos)
    campanha: {
      vencidos: normalizarVencidos(obj.campanha?.vencidos),
    },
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

// ---------------------------------------------------------------------------
// Lojinha (F6b): slots extras + cosméticos. Funções PURAS sobre o perfil
// (testáveis); a UI (home) só chama e salva. Sem dívida: saldo insuficiente
// não compra nada.
// ---------------------------------------------------------------------------

/** Garante o bloco de cosméticos (perfis antigos importados à mão). */
function garantirCosmeticos(perfil) {
  if (!perfil.cosmeticos || typeof perfil.cosmeticos !== 'object') {
    perfil.cosmeticos = { possui: [], equipado: { cor: null, nickCor: null, nickFonte: null, avatar: null } };
  }
  if (!Array.isArray(perfil.cosmeticos.possui)) perfil.cosmeticos.possui = [];
  if (!perfil.cosmeticos.equipado || typeof perfil.cosmeticos.equipado !== 'object') {
    perfil.cosmeticos.equipado = { cor: null, nickCor: null, nickFonte: null, avatar: null };
  }
  return perfil.cosmeticos;
}

/** Preço do próximo slot extra (6º ao 15º) ou null se já está no teto. */
export function precoProximoSlot(perfil) {
  const comprados = perfil.slotsComprados || 0;
  if (comprados >= ECONOMIA.precosSlotExtra.length) return null;
  return ECONOMIA.precosSlotExtra[comprados];
}

/** Compra o próximo slot extra. Mutates o perfil; chame salvarPerfil depois. */
export function comprarSlotExtra(perfil) {
  const preco = precoProximoSlot(perfil);
  if (preco === null) return { ok: false, motivo: 'maximo' };
  if (!debitarMoedas(perfil, preco)) return { ok: false, motivo: 'saldo', preco };
  perfil.slotsComprados = (perfil.slotsComprados || 0) + 1;
  while (perfil.slots.length < totalSlots(perfil)) perfil.slots.push(null);
  return { ok: true, preco };
}

/** Item do catálogo pelo id (ou null). */
export function itemLoja(id) {
  return LOJA.itens.find((i) => i.id === id) ?? null;
}

export function possuiCosmetico(perfil, id) {
  return garantirCosmeticos(perfil).possui.includes(id);
}

/** Compra um cosmético (uma vez). Não equipa automaticamente. */
export function comprarCosmetico(perfil, id) {
  const item = itemLoja(id);
  if (!item) return { ok: false, motivo: 'inexistente' };
  const cos = garantirCosmeticos(perfil);
  if (cos.possui.includes(id)) return { ok: false, motivo: 'repetido' };
  if (!debitarMoedas(perfil, item.preco)) return { ok: false, motivo: 'saldo', preco: item.preco };
  cos.possui.push(id);
  return { ok: true, preco: item.preco };
}

/** Equipa (ou desequipa com id null) um cosmético que o perfil possui. */
export function equiparCosmetico(perfil, tipo, id) {
  const cos = garantirCosmeticos(perfil);
  if (!(tipo in cos.equipado)) return { ok: false, motivo: 'tipo' };
  if (id === null || id === undefined) {
    cos.equipado[tipo] = null;
    return { ok: true };
  }
  const item = itemLoja(id);
  if (!item || item.tipo !== tipo) return { ok: false, motivo: 'tipo' };
  if (!cos.possui.includes(id)) return { ok: false, motivo: 'nao-possui' };
  cos.equipado[tipo] = id;
  return { ok: true };
}

/** O item equipado de um tipo (null se nenhum, ou se o id não é mais válido). */
export function cosmeticoEquipado(perfil, tipo) {
  const id = garantirCosmeticos(perfil).equipado[tipo];
  if (!id) return null;
  const item = itemLoja(id);
  if (!item || item.tipo !== tipo || !possuiCosmetico(perfil, id)) return null;
  return item;
}

// ---------------------------------------------------------------------------
// Campanha (F6c): escada de NPCs pré-treinados, melhor de 3 por nível,
// recompensa paga UMA vez por nível. Progresso em perfil.campanha.vencidos.
// ---------------------------------------------------------------------------

/** Limpa a lista de níveis vencidos: inteiros 1..niveis, sem repetição, ordenados. */
function normalizarVencidos(bruto) {
  if (!Array.isArray(bruto)) return [];
  const vistos = new Set();
  for (const v of bruto) {
    const n = Number(v);
    if (Number.isInteger(n) && n >= 1 && n <= CAMPANHA.niveis) vistos.add(n);
  }
  return [...vistos].sort((a, b) => a - b);
}

function garantirCampanha(perfil) {
  if (!perfil.campanha || typeof perfil.campanha !== 'object') perfil.campanha = { vencidos: [] };
  if (!Array.isArray(perfil.campanha.vencidos)) perfil.campanha.vencidos = [];
  perfil.campanha.vencidos = normalizarVencidos(perfil.campanha.vencidos);
  return perfil.campanha;
}

/** Quantos níveis já foram vencidos (o "X/8" da escada). */
export function progressoCampanha(perfil) {
  return garantirCampanha(perfil).vencidos.length;
}

export function nivelVencido(perfil, nivel) {
  return garantirCampanha(perfil).vencidos.includes(nivel);
}

/** O primeiro nível ainda não vencido (o clicável); null se zerou a campanha. */
export function nivelAtualCampanha(perfil) {
  const vencidos = garantirCampanha(perfil).vencidos;
  for (let n = 1; n <= CAMPANHA.niveis; n++) if (!vencidos.includes(n)) return n;
  return null;
}

/**
 * Registra a vitória num nível e paga a recompensa UMA vez. Rejogar um nível
 * já vencido não paga de novo (motivo 'repetido'); nível fora da escada é erro.
 * @returns {{ok: boolean, recompensa: number, motivo?: string}}
 */
export function registrarVitoriaCampanha(perfil, nivel) {
  if (!Number.isInteger(nivel) || nivel < 1 || nivel > CAMPANHA.niveis) {
    return { ok: false, recompensa: 0, motivo: 'nivel-invalido' };
  }
  const camp = garantirCampanha(perfil);
  if (camp.vencidos.includes(nivel)) return { ok: false, recompensa: 0, motivo: 'repetido' };
  camp.vencidos.push(nivel);
  camp.vencidos = normalizarVencidos(camp.vencidos);
  creditarMoedas(perfil, CAMPANHA.recompensa);
  return { ok: true, recompensa: CAMPANHA.recompensa };
}

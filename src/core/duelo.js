// src/core/duelo.js
// F7b lado do cliente: lógica PURA do duelo ranqueado (a tela mora em
// `src/home.js`). O servidor de verdade é a Edge Function `validar-duelo`
// (supabase/functions/), que roda as 3 corridas headless com o mesmo core e
// aplica o elo fixo do contrato §5.1.1 (1º +30, 2º −20; empate não mexe).
// Aqui só: gerar seeds, chamar a função com o bearer da sessão e traduzir a
// resposta para a tela (quem ganhou cada round, placar, delta de elo).

import { NUVEM } from '../config.js';

/** URL pública da Edge Function de duelo. */
export function urlDuelo() {
  return `${NUVEM.url}/functions/v1/validar-duelo`;
}

/** 3 seeds inteiras aleatórias DE TESTE (no duelo real quem sorteia é o
 * servidor, na Edge Function — contrato F7b). */
export function gerarSeeds(aleatorio = Math.random) {
  return [0, 0, 0].map(() => Math.floor(aleatorio() * 1_000_000));
}

/**
 * Chama a Edge Function. `sessao` é a sessão de convidado/social do nuvem.js;
 * erros da função viram Error com o código do contrato (limite-diario-do-par,
 * bot-nao-encontrado etc.) para a tela mostrar texto amigável. As seeds do
 * duelo são sorteadas no servidor — o cliente não manda nenhuma.
 */
export async function desafiarNuvem(sessao, { desafiado, slotA = 0 }) {
  const r = await fetch(urlDuelo(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessao.access_token}` },
    body: JSON.stringify({ desafiado, slotA }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.erro ?? `HTTP ${r.status}`);
  return j;
}

/**
 * Traduz a resposta da função para a perspectiva de quem desafiou.
 * `eloAntesEu`/`eloAntesRival` vêm do perfil local antes do duelo (a função
 * devolve só o elo novo), então o delta sai daqui.
 */
export function resumirConfronto(resposta, { idEu, idRival, eloAntesEu = 100, eloAntesRival = 100 } = {}) {
  const rounds = (resposta.rounds ?? []).map((r) => ({
    seed: r.seed,
    vencedor: r.vencedor === 'A' ? 'eu' : r.vencedor === 'B' ? 'rival' : 'empate',
    distEu: Math.round(r.A.distancia),
    distRival: Math.round(r.B.distancia),
    chegouEu: Boolean(r.A.chegou),
    chegouRival: Boolean(r.B.chegou),
  }));
  const vitoriasEu = resposta.vitorias?.A ?? 0;
  const vitoriasRival = resposta.vitorias?.B ?? 0;
  const eloNovoEu = resposta.elo?.[idEu] ?? eloAntesEu;
  return {
    rounds,
    vitoriasEu,
    vitoriasRival,
    resultado: resposta.vencedor === null ? 'empate' : resposta.vencedor === idEu ? 'vitoria' : 'derrota',
    eloNovoEu,
    deltaEloEu: eloNovoEu - eloAntesEu,
    deltaEloRival: (resposta.elo?.[idRival] ?? eloAntesRival) - eloAntesRival,
    nomes: resposta.nomes ?? null,
  };
}

/** Mensagem de erro amigável por código da função (PT/EN no idioma.js). */
export function codigoErroDuelo(mensagem) {
  const codigos = [
    'limite-diario-do-par',
    'bot-nao-encontrado',
    'duelo-consigo-mesmo',
    'nao-autenticado',
    'pedido-invalido',
  ];
  return codigos.includes(mensagem) ? mensagem : 'erro-generico';
}

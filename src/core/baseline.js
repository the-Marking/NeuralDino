// src/core/baseline.js
// "Jogador roteirizado": uma política escrita à mão, SEM rede neural.
//
// Para que serve? Duas coisas:
//   1) Provar que o jogo é ganhável antes de culpar a rede neural.
//   2) Servir de alvo: a rede só é "boa" quando bate este jogador.
//
// É o seu "professor" de referência. Se a rede não chega nem perto do
// baseline, o problema é o treino (ou o fitness), não a dificuldade do jogo.

import { JOGO, SENSORES, CORRIDA, CHEFE } from '../config.js';
import { ACAO, TIPO } from './mundo.js';
import { rodarEpisodio } from './avaliar.js';

/**
 * Política simples: pula cactos e agacha para pássaros quando o tempo até o
 * obstáculo é menor que X. Serve de referência (o jogo tem que ser ganhável
 * até por uma política escrita à mão).
 * @param {object} [opcoes] { tempoAntecedencia }
 */
export function criarJogadorRoteirizado(opcoes = {}) {
  const antecedencia = opcoes.tempoAntecedencia ?? 0.13;
  const faixaVelocidade = JOGO.velocidadeMaxima - JOGO.velocidadeInicial;
  let ultimaAcao = ACAO.NADA;
  let ticksNoAr = 0;
  let puloDuploUsado = false;

  return function decidir(sensores) {
    const noChao = sensores[5] === 0;
    if (noChao) {
      ticksNoAr = 0;
      puloDuploUsado = false;
    } else {
      ticksNoAr++;
    }

    const distanciaPx = sensores[0] * SENSORES.maxDistancia;
    const velocidade = JOGO.velocidadeInicial + sensores[3] * faixaVelocidade;
    const tempoAteContato = distanciaPx / velocidade;
    const alturaObs = sensores[2] * SENSORES.maxAltura;
    const muroAlto = alturaObs > 100; // parede: passa do apogeu do pulo simples

    if (!noChao) {
      // Muro alto no ar: dá um TOQUE NOVO para o 2º pulo. Alterna NADA →
      // PULAR porque o toque novo exige ação anterior ≠ PULAR. Perto do ápice
      // (≥16 ticks) rende mais altura; se o 1º pulo saiu tarde, dispara pelo
      // tempo até o muro (senão o muro chega antes do 2º pulo).
      if (muroAlto && !puloDuploUsado && ticksNoAr >= 8 && tempoAteContato < 0.15) {
        if (ultimaAcao === ACAO.PULAR) {
          ultimaAcao = ACAO.NADA;
          return ACAO.NADA;
        }
        puloDuploUsado = true;
        ultimaAcao = ACAO.PULAR;
        return ACAO.PULAR;
      }
      ultimaAcao = ACAO.NADA;
      return ACAO.NADA;
    }

    // Pássaro na altura da cabeça: agacha para passar por baixo. Não pula.
    if (sensores[4] === 1) {
      ultimaAcao = tempoAteContato < antecedencia ? ACAO.AGACHAR : ACAO.NADA;
      return ultimaAcao;
    }

    // Muro alto: pula cedo (0.38 s antes) para o ápice coincidir com o muro.
    const limite = muroAlto ? 0.38 : antecedencia;
    ultimaAcao = tempoAteContato < limite ? ACAO.PULAR : ACAO.NADA;
    return ultimaAcao;
  };
}

/** Roda o jogador roteirizado em uma seed. */
export function jogarRoteirizado(seed, opcoes = {}) {
  const decidir = criarJogadorRoteirizado(opcoes);
  const corrida = opcoes.corrida ?? false;
  const chefe = opcoes.chefe ?? false;
  return rodarEpisodio(decidir, seed, {
    maxTicks: opcoes.maxTicks ?? (chefe ? CHEFE.maxTicks : corrida ? CORRIDA.maxTicks : JOGO.maxTicks),
    corrida,
    chefe,
    puloDuplo: true, // todos os modos têm o 2º pulo (as paredes exigem)
  });
}

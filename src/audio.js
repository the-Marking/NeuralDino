// src/audio.js
// Efeitos sonoros do jogo (SFX). Os WAVs são SINTETIZADOS por
// tools/gerar_sfx.py (Python puro, estilo 8-bit) e vivem em assets/sfx/.
// O player usa WebAudio (AudioContext + buffers): o contexto só nasce no
// primeiro gesto do usuário (política de autoplay dos navegadores); antes
// disso, tocar() é no-op. Preferência de ligado/desligado no localStorage.

const CHAVE_SOM = 'dino-ia-som';
const NOMES = [
  'pulo', 'pulo-duplo', 'pouso', 'moeda', 'boost', 'batida', 'game-over',
  'vitoria', 'escudo', 'escudo-pop', 'ima', 'arremesso', 'dano-chefe',
  'devorar', 'clique',
];

let ctx = null;
let buffers = {};
let ligado = true;
let carregando = null;

function lerPreferencia() {
  try {
    ligado = typeof localStorage !== 'undefined' ? localStorage.getItem(CHAVE_SOM) !== '0' : true;
  } catch {
    ligado = true;
  }
}
lerPreferencia();

/** Cria/retoma o AudioContext e decodifica os WAVs (idempotente). */
export async function iniciarAudio() {
  if (typeof window === 'undefined') return;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      // navegador ainda não deixou retomar: o próximo gesto tenta de novo
    }
  }
  if (!carregando) {
    carregando = Promise.all(
      NOMES.map(async (nome) => {
        try {
          const r = await fetch(`assets/sfx/${nome}.wav`);
          if (!r.ok) return;
          buffers[nome] = await ctx.decodeAudioData(await r.arrayBuffer());
        } catch {
          // sem áudio não quebra o jogo: só fica mudo
        }
      }),
    );
  }
  await carregando;
}

/** Toca um efeito pelo nome (no-op se desligado/sem contexto/sem buffer). */
export function tocar(nome) {
  if (!ligado || !ctx || ctx.state !== 'running' || !buffers[nome]) return;
  const fonte = ctx.createBufferSource();
  fonte.buffer = buffers[nome];
  const ganho = ctx.createGain();
  ganho.gain.value = 0.5;
  fonte.connect(ganho).connect(ctx.destination);
  fonte.start();
}

export function somLigado() {
  return ligado;
}

export function definirSom(valor) {
  ligado = valor !== false;
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(CHAVE_SOM, ligado ? '1' : '0');
  } catch {
    // sem localStorage a preferência vale só nesta visita
  }
  return ligado;
}

/**
 * Liga o botão de som (#botao-som): alterna a preferência, atualiza o rótulo
 * e garante o contexto no clique. Devolve uma função de refresh do rótulo.
 */
export function instalarBotaoSom() {
  const botao = typeof document !== 'undefined' ? document.getElementById('botao-som') : null;
  if (!botao) return () => {};
  const atualizar = () => {
    botao.textContent = ligado ? '🔊' : '🔇';
    botao.setAttribute('aria-pressed', String(ligado));
  };
  atualizar();
  botao.addEventListener('click', async () => {
    definirSom(!ligado);
    atualizar();
    if (ligado) {
      await iniciarAudio();
      tocar('clique');
    }
  });
  return atualizar;
}

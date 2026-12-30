// src/main.js
// Ponto de entrada do navegador — casca do jogo em jogar.html (a home é o
// index.html, F6d):
//   jogar.html                    => aba Jogar (F1, jogo humano)
//   jogar.html?vs                 => aba Você × Bot (corrida contra o
//                                    Legend of Speed, genomas/legend-of-speed.json)
//   jogar.html?aba=treino         => aba Treino ao vivo (F3)
//   jogar.html?vs&seed=7          => mesmo curso sempre (reprodutível)
//   jogar.html?vs&genoma=x.json   => bot vindo de outro arquivo de genoma
//   jogar.html?seed=7             => F1 com curso fixo
//
// As abas são navegação normal (recarrega a página): cada modo carrega só o
// motor dele. Assim o loop do jogo e o do treino nunca disputam o Espaço,
// e o treino não fica rodando escondido enquanto você joga.

import { aplicarTextosEstaticos, instalarBotaoIdioma, t } from './idioma.js';
import { instalarBotaoSom } from './audio.js';
import {
  carregarPerfil,
  salvarPerfil,
  recompensaSolo,
  recompensaCorrida,
} from './core/perfil.js';

const params = new URLSearchParams(window.location.search);

// seed numérica => curso fixo; ausente/inválida => curso novo por corrida
const bruto = params.get('seed');
const seed = bruto !== null && Number.isFinite(Number(bruto)) ? Number(bruto) : undefined;

// VS liga com ?vs ou com ?genoma (apontar um genoma já implica querer o bot).
// O VS é a corrida: o bot padrão é o campeão da velocidade.
const querVS = params.has('vs') || params.has('genoma');
const urlGenoma = params.get('genoma') || 'genomas/legend-of-speed.json';
// Modo chefe perseguidor (sapo atrás do dino): ?chefe, humano ou treinando bots
const querChefe = params.has('chefe');

// idioma do site (PT/EN): aplica os textos estáticos e liga o botão de troca
aplicarTextosEstaticos();
instalarBotaoIdioma();
instalarBotaoSom();

// ?debug liga o handle mutante (moedas ∞, invulnerável…): sessão de teste não
// gera moedas de verdade (regra da F6a — "debug e treino não geram moedas").
const modoDebug = params.has('debug');
const modoTreino = params.get('aba') === 'treino';
const modo = modoTreino ? 'treino' : querVS ? 'vs' : querChefe ? 'chefe' : 'solo';
document.body.dataset.modo = modo;

// marca a aba atual (acessibilidade: tela leitora anuncia "página atual")
for (const aba of document.querySelectorAll('[data-aba]')) {
  if (aba.dataset.aba === modo) aba.setAttribute('aria-current', 'page');
  else aba.removeAttribute('aria-current');
}

/**
 * Botões de toque (mobile): reemitem o mesmo KeyboardEvent que o teclado
 * geraria — o jogo não precisa saber quem apertou. keydown E keyup, senão
 * o input fica preso (armadilha já conhecida do repo).
 */
function ligarBotoesDeToque(handleJogo) {
  for (const botao of document.querySelectorAll('[data-toque]')) {
    const codigo = botao.dataset.toque;
    const emitir = (tipo) =>
      window.dispatchEvent(new KeyboardEvent(tipo, { code: codigo, bubbles: true }));
    botao.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try {
        botao.setPointerCapture(e.pointerId); // segurar fora do botão não solta o keyup
      } catch {
        // sem captura, pointerleave abaixo continua soltando a tecla
      }
      emitir('keydown');
    });
    for (const tipo of ['pointerup', 'pointercancel', 'pointerleave']) {
      botao.addEventListener(tipo, () => emitir('keyup'));
    }
  }
  // BOOST dedicado: chama o jogo direto, sem passar pelo ↓↓↓ (que briga com
  // o gesto "segurar = agachar" da tela).
  const botaoBoost = document.getElementById('toque-boost');
  botaoBoost?.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    handleJogo?.usarBoost?.();
  });
  // barra de boost do modo gestual (uma barra só, no lugar dos botões)
  const barraBoost = document.getElementById('barra-boost-gestual');
  barraBoost?.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    handleJogo?.usarBoost?.();
  });
}

/** Aba Treino ao vivo: carrega o motor F3 sob demanda (só nesta aba). */
async function iniciarTreino() {
  document.getElementById('secao-jogo').hidden = true;
  document.getElementById('secao-treino').hidden = false;

  const { criarTreinoVisual } = await import('./treino-ui.js');
  const handle = await criarTreinoVisual({
    tela: document.getElementById('tela'),
    grafico: document.getElementById('grafico'),
    rede: document.getElementById('rede'),
    stats: document.getElementById('stats'),
    botaoPausar: document.getElementById('pausar'),
    botoesVelocidade: [...document.querySelectorAll('[data-vel]')],
    botaoProxima: document.getElementById('proxima'),
    botaoCampeao: document.getElementById('campeao'),
    botaoReiniciar: document.getElementById('reiniciar'),
    botaoTurbo: document.getElementById('turbo'),
    botaoModo: document.getElementById('modo'),
    seedBase: 1,
  });
  // expõe para depuração (console do navegador / testes manuais)
  window.__treino = handle;
  console.log('Dino IA — F3: treino ao vivo. Espaço pausa, botões acima do gráfico.');
}

// ---------------------------------------------------------------------------
// Carteira (F6a): saldo de moedas do perfil no painel lateral + crédito de
// fim de episódio. Moram aqui (e não no jogo.js) porque o dono da carteira é
// o PERFIL, não a partida.
// ---------------------------------------------------------------------------
function atualizarCarteira(ganhoRecente = 0) {
  const el = document.getElementById('stat-carteira');
  if (!el) return;
  const perfil = carregarPerfil();
  el.textContent =
    ganhoRecente > 0 ? `${perfil.moedas} (+${ganhoRecente})` : String(perfil.moedas);
}

/** Credita a recompensa do episódio no perfil (solo: sobra + 5/10 s; corrida: sobra + posição). */
function creditarFimEpisodio({ tipo, moedas, segundos, posicao, venceu }) {
  let ganho;
  if (tipo === 'corrida') ganho = recompensaCorrida(moedas, posicao ?? (venceu ? 1 : 2));
  else ganho = recompensaSolo(moedas, segundos);
  const perfil = carregarPerfil();
  perfil.moedas += ganho;
  perfil.estatisticas.partidas++;
  perfil.estatisticas.moedasGanhas += ganho;
  salvarPerfil(perfil);
  atualizarCarteira(ganho);
  console.log(`Dino IA — fim do episódio: +${ganho} moedas (carteira: ${perfil.moedas}).`);
}

/** Popula o seletor de bot do VS com os bots salvos nos slots do perfil. */
function montarSeletorBots(handleJogo) {
  const seletor = document.getElementById('seletor-bot');
  if (!seletor || !handleJogo?.temBot?.()) return;
  const perfil = carregarPerfil();
  for (const [i, slot] of perfil.slots.entries()) {
    if (!slot) continue;
    const opcao = document.createElement('option');
    opcao.value = String(i);
    opcao.textContent = `${slot.nome} (${t('slotRotulo')} ${i + 1})`;
    seletor.appendChild(opcao);
  }
  seletor.addEventListener('change', () => {
    const slot = carregarPerfil().slots[Number(seletor.value)];
    if (!slot) return;
    try {
      // troca o cérebro do bot na hora (mesmo mecanismo do debug); a corrida
      // em andamento segue — para valer 100%, é espaço para a revanche
      handleJogo.trocarBot(slot.genoma);
      console.log(`Dino IA — bot trocado pelo ${seletor.options[seletor.selectedIndex].textContent}.`);
    } catch (e) {
      console.warn(`Bot do slot não carregou: ${e.message}`);
    }
  });
}

/** Abas Jogar / Você × Bot: o jogo humano (com ou sem genoma do bot). */
async function iniciarJogo() {
  const { criarJogoHumano } = await import('./jogo.js');
  const canvas = document.getElementById('tela-jogo');

  let watchdog = null;
  if (querChefe && !querVS) {
    try {
      const r = await fetch('genomas/legend-of-beasts.json');
      if (r.ok) watchdog = await r.json();
    } catch {
      // sem o Legend of Beasts o modo chefe segue humano, sem assist
    }
  }

  let vs = null;
  if (querVS) {
    try {
      const resposta = await fetch(urlGenoma);
      if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
      vs = await resposta.json();
    } catch (e) {
      // sem genoma não tem bot: cai no F1 puro em vez de quebrar a página
      console.warn(`Genoma do bot não carregou (${urlGenoma}): ${e.message} — seguindo sem VS.`);
      vs = null;
    }
  }

  // modo de controle no toque (mobile): gestual (segurar/soltar na tela) ou
  // botões grandes — botão alternador ⟳ (sketch do dono, 29/12/2026) no lugar
  // da checkbox antiga; a preferência continua na mesma chave do localStorage.
  let handleJogo = null;
  // padrão inicial = botões (descoberta no 1º toque); quem salvou '1' antes
  // (checkbox antiga) continua no gestual — a chave é a mesma
  let gestoToque = localStorage.getItem('dino-ia-gesto-toque') === '1';
  function aplicarModoControles() {
    document.body.dataset.controles = gestoToque ? 'gestual' : 'botoes';
    const textoBotao = document.getElementById('alternar-controles-texto');
    if (textoBotao) textoBotao.textContent = t(gestoToque ? 'alternarControlesBotoes' : 'alternarControlesGestual');
  }
  aplicarModoControles();
  document.getElementById('alternar-controles')?.addEventListener('click', () => {
    gestoToque = !gestoToque;
    localStorage.setItem('dino-ia-gesto-toque', gestoToque ? '1' : '0');
    aplicarModoControles();
    handleJogo?.gestoToque?.(gestoToque);
  });

  handleJogo = await criarJogoHumano(canvas, {
    seed,
    vs,
    chefe: querChefe && !querVS,
    watchdog,
    pipCanvas: document.getElementById('pip'),
    gestoToque,
    // F6a: crédito de moedas no fim do episódio (sessões de debug não credita)
    aoFinalizar: modoDebug ? null : creditarFimEpisodio,
  });
  ligarBotoesDeToque(handleJogo);
  montarSeletorBots(handleJogo);
  atualizarCarteira();
  // assist do Legend of Beasts no chefe: mostra o PiP lateral quando carregou
  if (handleJogo?.temWatch?.()) document.body.dataset.watch = '1';

  // O modo marcado no <body> é chute pela URL; quem decide de verdade é o
  // jogo (genoma inválido/ausente cai para solo). Se caiu, corrige a casca
  // para os painéis/abas não mentirem sobre a aba aberta.
  if (querVS && !handleJogo?.temBot?.()) {
    document.body.dataset.modo = 'solo';
    for (const aba of document.querySelectorAll('[data-aba]')) {
      if (aba.dataset.aba === 'solo') aba.setAttribute('aria-current', 'page');
      else aba.removeAttribute('aria-current');
    }
  }

  if (vs) {
    console.log(
      `Dino IA — MODO VS: bot dourado vs você · ` +
        `Espaço = começar/revanche · ↑/↓ pula/agacha` +
        (seed !== undefined ? ` · seed fixa ${seed}` : ' · curso novo a cada corrida')
    );
  } else if (querChefe) {
    console.log('Dino IA — MODO CHEFE: o sapo vem atrás. Objetos no caminho voam nele sozinhos; 5 batidas = devorado.');
  } else {
    console.log('Dino IA — F1: jogo humano. Espaço/↑ para pular, ↓ para agachar.');
  }
}

(modoTreino ? iniciarTreino() : iniciarJogo()).catch((e) => console.error(e));

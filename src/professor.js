// src/professor.js
// Teacher Mode ("aprende com você") dentro da aba de treino ao vivo.
//
// Fluxo: abrir o painel → pagar 300 moedas (uma vez pelo lote) → JOGAR 5
// partidas clássicas no MESMO canvas do treino (teclado/toque) → cada tick
// grava (sensores[7], ação) → treinarClonagem() (backprop) → mostrar precisão
// → salvar no slot do perfil e/ou baixar o JSON.
//
// O professor é um controlador à parte do GA: tem seu próprio loop rAF e o
// treino-ui pausa o loop genético enquanto professor.ativo(). Tudo de jogo
// vem do core (criarMundo/passo/lerSensores) e do render — sem reimplementar
// física. As partidas do professor NÃO creditam moedas (evita farm; o modo
// já é pago).

import { PROFESSOR, ECONOMIA, MUNDO, JOGO } from './config.js';
import { criarMundo, passo, lerSensores, pontos } from './core/mundo.js';
import { treinarClonagem } from './core/clonagem.js';
import { paraJson } from './core/genoma.js';
import {
  carregarPerfil,
  salvarPerfil,
  debitarMoedas,
  totalSlots,
  salvarBotEmSlot,
} from './core/perfil.js';
import { criarRender } from './render.js';
import { t } from './idioma.js';

const DT_MS = 1000 / 60;

/**
 * @param {{canvas: HTMLCanvasElement, onSessao?: (ativa:boolean)=>void}} opts
 */
export function criarProfessor({ canvas, onSessao } = {}) {
  // ---------- DOM (sub-bloco dentro do painel "Treino pago") ----------
  const $ = (id) => document.getElementById(id);
  const botaoIniciar = $('professor-iniciar');
  const botaoSair = $('professor-sair');
  const botaoSalvar = $('professor-salvar');
  const botaoBaixar = $('professor-baixar');
  const nomeInput = $('professor-nome');
  const slotSelect = $('professor-slot');
  const aviso = $('professor-aviso');
  const carteiraEl = $('professor-carteira');
  const statusEl = $('professor-status');
  const partidasEl = $('professor-partidas');
  const amostrasEl = $('professor-amostras');
  const salvarArea = $('professor-salvar-area');
  const btnPular = $('prof-pular');
  const btnAgachar = $('prof-agachar');

  const ctx = canvas.getContext('2d');
  const render = criarRender(canvas);
  const renderPronto = render.carregar();

  // ---------- estado da sessão ----------
  let ativo = false; // loop do professor tomando o canvas
  let fase = 'ocioso'; // ocioso | jogando | intervalo | treinando | pronto
  let mundo = null;
  let sensores = new Float64Array(7);
  let entrada = { pular: false, agachar: false };
  let amostras = [];
  let partidaAtual = 0;
  let acumulador = 0;
  let ultimoTempo = 0;
  let intervaloAte = 0;
  let resultado = null;
  let genomaJson = null;
  let rafId = 0;

  const acaoAtual = () => (entrada.pular ? 1 : entrada.agachar ? 2 : 0);

  function setStatus(texto) {
    if (statusEl) statusEl.textContent = texto;
  }

  function atualizarHud() {
    if (partidasEl) {
      const cheias = '●'.repeat(partidaAtual);
      const vazias = '○'.repeat(Math.max(0, PROFESSOR.partidas - partidaAtual));
      partidasEl.textContent = `${cheias}${vazias}  ${partidaAtual}/${PROFESSOR.partidas}`;
    }
    if (amostrasEl) amostrasEl.textContent = String(amostras.length);
    if (carteiraEl) carteiraEl.textContent = String(carregarPerfil().moedas);
  }

  function mostrarAviso(texto) {
    if (!aviso) return;
    aviso.hidden = false;
    aviso.textContent = texto;
  }

  // ---------- slots de destino ----------
  function popularSlots() {
    if (!slotSelect) return;
    const perfil = carregarPerfil();
    slotSelect.innerHTML = '';
    for (let i = 0; i < totalSlots(perfil); i++) {
      const slot = perfil.slots[i];
      const op = document.createElement('option');
      op.value = String(i);
      op.textContent = slot
        ? `${t('slotRotulo')} ${i + 1} — ${slot.nome} (${t('substituirRotulo')})`
        : `${t('slotRotulo')} ${i + 1} — ${t('slotLivreRotulo')}`;
      slotSelect.appendChild(op);
    }
    const livre = perfil.slots.findIndex((s) => s === null);
    slotSelect.value = String(livre === -1 ? totalSlots(perfil) - 1 : livre);
  }

  // ---------- fluxo das partidas ----------
  function iniciarLote() {
    const perfil = carregarPerfil();
    if (!debitarMoedas(perfil, ECONOMIA.professorCusto)) {
      mostrarAviso(t('professorSemSaldo'));
      setStatus(t('professorSemSaldo'));
      return;
    }
    salvarPerfil(perfil);
    if (aviso) aviso.hidden = true;

    amostras = [];
    partidaAtual = 0;
    resultado = null;
    genomaJson = null;
    if (salvarArea) salvarArea.hidden = true;
    if (nomeInput) nomeInput.value = t('professorNomeDefault');

    ativo = true;
    onSessao?.(true);
    iniciarPartida();
    if (!rafId) {
      ultimoTempo = performance.now();
      rafId = requestAnimationFrame(frame);
    }
  }

  function iniciarPartida() {
    partidaAtual++;
    // curso novo por partida (a semente só precisa ser finita)
    const seed = (Date.now() ^ (partidaAtual * 2654435761)) >>> 0;
    mundo = criarMundo(seed, { puloDuplo: true, paredeExigeMoedas: true });
    sensores = new Float64Array(7);
    entrada = { pular: false, agachar: false };
    acumulador = 0;
    fase = 'jogando';
    setStatus(t('professorStatusJogando').replace('{p}', String(partidaAtual)));
    atualizarHud();
  }

  function finalizarPartida() {
    entrada.pular = false;
    entrada.agachar = false;
    if (partidaAtual < PROFESSOR.partidas) {
      fase = 'intervalo';
      intervaloAte = performance.now() + 1600;
      setStatus(t('professorStatusIntervalo').replace('{p}', String(partidaAtual)));
    } else {
      iniciarTreino();
    }
    atualizarHud();
  }

  function iniciarTreino() {
    fase = 'treinando';
    setStatus(t('professorStatusTreinando'));
    // deixa o canvas pintar o "treinando…" antes do bloqueio síncrono
    setTimeout(() => {
      if (fase !== 'treinando') return; // fechou o painel no meio
      try {
        resultado = treinarClonagem(amostras);
        genomaJson = paraJson(resultado.genoma, {
          geracao: 0,
          fitness: resultado.acuracia,
          modo: 'classico',
          origem: 'teacher-mode',
          teacher: {
            partidas: PROFESSOR.partidas,
            amostras: resultado.amostras,
            acuracia: resultado.acuracia,
            acuraciaBalanceada: resultado.acuraciaBalanceada,
          },
          criado: new Date().toISOString(),
        });
        fase = 'pronto';
        popularSlots();
        if (salvarArea) salvarArea.hidden = false;
        setStatus(
          t('professorStatusConcluido')
            .replace('{acc}', String(Math.round(resultado.acuracia * 100)))
            .replace('{bal}', String(Math.round(resultado.acuraciaBalanceada * 100))),
        );
        atualizarHud();
      } catch (e) {
        fase = 'ocioso';
        ativo = false;
        setStatus(e.message);
        mostrarAviso(e.message);
      }
    }, 40);
  }

  function passoLogico() {
    lerSensores(mundo, sensores);
    const acao = acaoAtual();
    // cópia simples: a amostra é imutável para o treino (o buffer é reaproveitado)
    amostras.push({ x: Array.from(sensores), y: acao });
    passo(mundo, acao);
    if (!mundo.vivo || mundo.tick >= JOGO.maxTicks) finalizarPartida();
  }

  // ---------- loop ----------
  function frame(agora) {
    rafId = requestAnimationFrame(frame); // guarda o id atual p/ Fechar cancelar
    const delta = Math.min(100, agora - ultimoTempo);
    ultimoTempo = agora;

    if (fase === 'jogando') {
      acumulador += delta;
      let passos = 0;
      while (acumulador >= DT_MS && passos < 5) {
        acumulador -= DT_MS;
        passoLogico();
        passos++;
        if (fase !== 'jogando') break; // morreu: sai do while
      }
    } else if (fase === 'intervalo' && agora >= intervaloAte) {
      iniciarPartida();
    }

    desenharTela(agora);
  }

  // ---------- desenho + overlay de sensores ----------
  const NOMES_SENSOR = [
    'sensorDist', 'sensorLarg', 'sensorAlt', 'sensorVel', 'sensorTipo', 'sensorAr', 'sensorChefe',
  ];

  function desenharTela(agora) {
    if (!mundo) return;
    render.desenhar(mundo, {
      pontos: pontos(mundo),
      recorde: 0,
      estado: mundo.vivo ? 'jogando' : 'morreu',
    });

    // overlay em coordenadas lógicas 660×320 (o canvas pode estar em DPR/escala)
    const sx = canvas.width / MUNDO.largura;
    const sy = canvas.height / MUNDO.altura;
    ctx.save();
    ctx.setTransform(sx, 0, 0, sy, 0, 0);

    // painel de sensores (canto superior direito, abaixo do teto do canvas)
    const px = 398;
    const py = 6;
    const pw = 256;
    const ph = 168;
    ctx.fillStyle = 'rgba(10, 14, 24, 0.74)';
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = 'rgba(242, 201, 76, 0.9)';
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, pw - 1, ph - 1);

    ctx.fillStyle = '#f2c94c';
    ctx.font = '9px monospace';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(`● ${t('professorSensorTitulo')}`, px + 8, py + 14);

    ctx.fillStyle = '#e9ecf5';
    ctx.font = '8px monospace';
    const acaoNome = [t('saidaNada'), t('saidaPular'), t('saidaAgachar')][acaoAtual()] ?? '?';
    ctx.fillText(`${t('professorAcao')}: ${acaoNome}`, px + 8, py + 26);
    ctx.fillText(`${t('professorAmostras')}: ${amostras.length}`, px + 130, py + 26);

    for (let i = 0; i < 7; i++) {
      const y = py + 40 + i * 13;
      const valor = sensores[i] ?? 0;
      ctx.fillStyle = '#a7b0c8';
      ctx.fillText(t(NOMES_SENSOR[i]), px + 8, y);
      // barra 0..1
      const bx = px + 78;
      const bw = 120;
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(bx, y - 7, bw, 5);
      ctx.fillStyle = '#7ee081';
      ctx.fillRect(bx, y - 7, Math.max(0, Math.min(1, valor)) * bw, 5);
      ctx.fillStyle = '#e9ecf5';
      ctx.fillText(Number(valor).toFixed(2), px + pw - 34, y);
    }

    // banner central das fases
    if (fase === 'intervalo') {
      bannerCentral(t('professorStatusIntervalo').replace('{p}', String(partidaAtual)));
    } else if (fase === 'treinando') {
      bannerCentral(t('professorStatusTreinando'));
    } else if (fase === 'pronto' && resultado) {
      bannerCentral(
        t('professorStatusConcluido')
          .replace('{acc}', String(Math.round(resultado.acuracia * 100)))
          .replace('{bal}', String(Math.round(resultado.acuraciaBalanceada * 100))),
      );
    }
    ctx.restore();
  }

  function bannerCentral(texto) {
    ctx.font = '11px monospace';
    const w = ctx.measureText(texto).width + 28;
    const x = (MUNDO.largura - w) / 2;
    const y = MUNDO.altura / 2 - 16;
    ctx.fillStyle = 'rgba(10, 14, 24, 0.82)';
    ctx.fillRect(x, y, w, 30);
    ctx.strokeStyle = '#f2c94c';
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, 29);
    ctx.fillStyle = '#f2c94c';
    ctx.fillText(texto, x + 14, y + 19);
  }

  // ---------- input: teclado (captura antes do treino-ui) ----------
  const TECLAS_PULAR = new Set(['Space', 'ArrowUp', 'KeyW']);
  const TECLAS_AGACHAR = new Set(['ArrowDown', 'KeyS', 'ShiftLeft', 'ShiftRight']);

  function aoTeclaBaixo(e) {
    if (!ativo) return;
    if (TECLAS_PULAR.has(e.code) || TECLAS_AGACHAR.has(e.code)) {
      e.preventDefault();
      e.stopPropagation();
      if (e.repeat) return;
      if (TECLAS_PULAR.has(e.code)) entrada.pular = true;
      if (TECLAS_AGACHAR.has(e.code)) entrada.agachar = true;
    }
  }
  function aoTeclaCima(e) {
    if (!ativo) return;
    if (TECLAS_PULAR.has(e.code)) {
      e.preventDefault();
      e.stopPropagation();
      entrada.pular = false;
    }
    if (TECLAS_AGACHAR.has(e.code)) {
      e.preventDefault();
      e.stopPropagation();
      entrada.agachar = false;
    }
  }
  function aoPerderFoco() {
    entrada.pular = false;
    entrada.agachar = false;
  }
  window.addEventListener('keydown', aoTeclaBaixo, true);
  window.addEventListener('keyup', aoTeclaCima, true);
  window.addEventListener('blur', aoPerderFoco);

  // ---------- input: botões de toque ----------
  function ligarBotaoToque(botao, campo) {
    if (!botao) return;
    const ligar = (e) => {
      e.preventDefault();
      try {
        botao.setPointerCapture(e.pointerId);
      } catch {
        // sem captura, pointerup/leave abaixo resolvem
      }
      entrada[campo] = true;
    };
    const desligar = (e) => {
      e.preventDefault();
      entrada[campo] = false;
    };
    botao.addEventListener('pointerdown', ligar);
    botao.addEventListener('pointerup', desligar);
    botao.addEventListener('pointercancel', desligar);
    botao.addEventListener('pointerleave', desligar);
  }
  ligarBotaoToque(btnPular, 'pular');
  ligarBotaoToque(btnAgachar, 'agachar');

  // ---------- salvar / baixar ----------
  function salvarNoSlot() {
    if (!genomaJson) return;
    const perfil = carregarPerfil();
    const indice = Number(slotSelect.value);
    try {
      salvarBotEmSlot(perfil, indice, {
        nome: (nomeInput?.value || t('professorNomeDefault')).slice(0, 24),
        modo: 'classico',
        genoma: genomaJson,
      });
      salvarPerfil(perfil);
      popularSlots();
      if (aviso) {
        aviso.hidden = false;
        aviso.textContent = `${t('professorSalvo')} ${indice + 1} (${perfil.slots[indice].nome}).`;
      }
    } catch (e) {
      mostrarAviso(e.message);
    }
  }

  function baixarJson() {
    if (!genomaJson) return;
    const blob = new Blob([JSON.stringify(genomaJson, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'teacher-mode.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // ---------- refrescar / encerrar ----------
  /** Atualiza carteira, slots e status. Chamado ao abrir o setup e ao encerrar. */
  function refrescar() {
    const perfil = carregarPerfil();
    if (carteiraEl) carteiraEl.textContent = String(perfil.moedas);
    popularSlots();
    if (fase === 'ocioso') {
      if (salvarArea) salvarArea.hidden = true;
      if (aviso) aviso.hidden = true;
      setStatus(t('professorStatusPronto'));
    }
    atualizarHud();
  }

  function fechar() {
    ativo = false;
    fase = 'ocioso';
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    mundo = null;
    entrada = { pular: false, agachar: false };
    // limpa o canvas para o treino GA não ficar com o último frame do professor
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    refrescar(); // o sub-bloco volta ao estado "pronto" (fica visível no setup)
  }

  botaoIniciar?.addEventListener('click', () => {
    renderPronto.then(iniciarLote).catch((e) => mostrarAviso(e.message));
  });
  botaoSair?.addEventListener('click', fechar);
  botaoSalvar?.addEventListener('click', salvarNoSlot);
  botaoBaixar?.addEventListener('click', baixarJson);
  refrescar(); // números corretos já na abertura da aba

  return {
    /** O treino-ui pausa o loop genético enquanto o professor toma o canvas. */
    ativo: () => ativo,
    /** Estado resumido para debug/testes manuais no console. */
    estado: () => ({
      ativo,
      fase,
      partida: partidaAtual,
      amostras: amostras.length,
      acao: acaoAtual(),
    }),
    refrescar,
    fechar,
  };
}

// src/treino-ui.js
// Orquestra a visualização de treino (F3) + a ECONOMIA do treino (F6a).
// Nada de física própria aqui — tudo vem do motor (core/treino.js) e do render.
//
// Fluxo por frame:
//   1) acumulador de tempo -> N ticks lógicos a 60 Hz × velocidade (rAF de
//      monitor 144 Hz não pode acelerar a simulação)
//   2) a população treina quando há ORÇAMENTO pago (gerações do bloco);
//      o campeão pode ser assistido mesmo sem orçamento (não treina)
//   3) desenha o modo atual: multidão tingida OU campeão sozinho + cérebro
//
// Economia (F6a): 1 moeda por geração, paga em BLOCO adiantado (50/100/300,
// extensível). Sem saldo, o treino não começa. A conta nova tem um treino de
// boas-vindas de até 50 gerações grátis (ECONOMIA.geracoesBoasVindas). O CLI continua grátis (dev).

import { SENSORES, CHEFE, ECONOMIA } from './config.js';
import { criarMotorTreino } from './core/treino.js';
import { criarMundo, passo, lerSensores, pontos } from './core/mundo.js';
import { criarExecutorComCamadas, escolherAcao } from './core/rede.js';
import { paraJson, deJson } from './core/genoma.js';
import {
  carregarPerfil,
  salvarPerfil,
  debitarMoedas,
  totalSlots,
  salvarBotEmSlot,
} from './core/perfil.js';
import { criarRender } from './render.js';
import { t } from './idioma.js';
import { criarPainel } from './painel.js';
import { criarProfessor } from './professor.js';

const DT_MS = 1000 / 60; // passo lógico fixo de 60 Hz (regra do AGENTS.md)

/**
 * Cria a página de treino ao vivo.
 * @param {object} el referências dos elementos da página
 */
export async function criarTreinoVisual(el) {
  const { tela, grafico, rede, stats, botaoPausar, botoesVelocidade, botaoProxima, botaoCampeao, botaoReiniciar, botaoTurbo, botaoModo } =
    el;

  const render = criarRender(tela);
  await render.carregar(); // sprites antes de começar (mesmo caminho do F1)
  const painel = criarPainel(grafico, rede);

  // Teacher Mode: sessão própria que toma o canvas; o GA só volta quando fechar
  const professor = criarProfessor({
    canvas: tela,
    onSessao: (ativa) => {
      if (ativa) {
        rodando = false;
        if (botaoPausar) botaoPausar.textContent = t('pausarRotulo');
      }
    },
  });

  let corrida = false; // modo da simulação: clássico (sobreviver), corrida ou chefe
  let chefe = false;
  let motor = null; // criado ao PAGAR um bloco (ou usar as boas-vindas)
  let modoDoMotor = null; // { corrida, chefe } do motor criado (estender compara)
  let rodando = false; // população treinando agora
  let orcamento = 0; // gerações pagas restantes no bloco
  let velocidade = 1;
  let turbo = false; // F4: pula o render e só conta ticks (treino acelerado)
  let modo = 'populacao'; // 'populacao' | 'campeao'
  let pausaCampeao = 0; // ticks de "GAME OVER" antes de reiniciar o campeão
  let perfil = carregarPerfil();

  // --- cérebro do líder: reconstruído só quando o líder muda ---
  let liderAtual = null;
  let cerebroLider = null;

  // --- campeão (modo "assistir sozinho") ---
  let campeao = null;

  // ---------- setup do treino pago (F6a) ----------
  const setup = document.getElementById('setup-treino');
  const origemSelect = document.getElementById('treino-origem');
  const popInput = document.getElementById('treino-pop');
  const taxaInput = document.getElementById('treino-taxa');
  const sigmaInput = document.getElementById('treino-sigma');
  const blocoSelect = document.getElementById('treino-bloco');
  const resumoEl = document.getElementById('treino-resumo');
  const botaoComecar = document.getElementById('treino-comecar');
  const botaoContinuar = document.getElementById('treino-continuar');
  const botaoEstender = document.getElementById('treino-estender');
  const botaoBoasVindas = document.getElementById('treino-boas-vindas');
  const linhaMutacao = document.getElementById('linha-mutacao');
  const linhaSigma = document.getElementById('linha-sigma');
  const slotTreinoSelect = document.getElementById('treino-slot');
  const avisoAutoSave = document.getElementById('treino-salvo-aviso');
  let campeaoSalvoNaRodada = false; // auto-save uma vez por trecho pago

  /** Nome curto do modo atual (para salvar no slot e rotular a origem). */
  const nomeModoAtual = () => (chefe ? 'chefe' : corrida ? 'corrida' : 'classico');

  /** O bloco escolhido no select (número de gerações). */
  function blocoEscolhido() {
    return Number(blocoSelect.value) || ECONOMIA.blocosTreino[0];
  }

  /** Custo do bloco: 1 moeda por geração. */
  const custoBloco = (geracoes) => geracoes * ECONOMIA.custoPorGeracao;

  /** Popula o seletor de ORIGEM: população nova ou continuar de um slot. */
  function montarOrigem() {
    origemSelect.innerHTML = '';
    const opcaoNova = document.createElement('option');
    opcaoNova.value = 'novo';
    opcaoNova.textContent = t('origemNova');
    origemSelect.appendChild(opcaoNova);
    for (const [i, slot] of perfil.slots.entries()) {
      if (!slot) continue;
      const opcao = document.createElement('option');
      opcao.value = `slot:${i}`;
      opcao.textContent = `${t('slotRotulo')} ${i + 1} — ${slot.nome}`;
      origemSelect.appendChild(opcao);
    }
    origemSelect.value = 'novo';
  }

  /** Monta o select de bloco (50/100/300) mantendo a escolha atual. */
  function montarBlocos() {
    const atual = blocoSelect.value;
    blocoSelect.innerHTML = '';
    for (const bloco of ECONOMIA.blocosTreino) {
      const opcao = document.createElement('option');
      opcao.value = String(bloco);
      opcao.textContent = String(bloco);
      blocoSelect.appendChild(opcao);
    }
    blocoSelect.value = ECONOMIA.blocosTreino.includes(Number(atual))
      ? atual
      : String(ECONOMIA.blocosTreino[1] ?? ECONOMIA.blocosTreino[0]);
  }

  /**
   * Abre o painel de setup: mostra custo x carteira e o que dá para fazer
   * (começar novo / estender o atual / boas-vindas grátis).
   */
  function abrirSetup() {
    if (!setup) return;
    perfil = carregarPerfil(); // carteira sempre fresca
    montarOrigem();
    montarBlocos();
    montarSlotDestino();
    atualizarSetup();
    setup.hidden = false;
    professor.refrescar(); // carteira/slots do Teacher sempre frescos no setup
  }

  function fecharSetup() {
    if (setup) setup.hidden = true;
  }

  /** Atualiza resumo (custo/carteira) e a visibilidade dos botões. */
  function atualizarSetup() {
    if (!setup) return;
    const bloco = blocoEscolhido();
    const custo = custoBloco(bloco);
    const mesmoModo =
      modoDoMotor && modoDoMotor.corrida === corrida && modoDoMotor.chefe === chefe;
    const podeContinuar = motor !== null && orcamento > 0 && mesmoModo;
    const podeEstender = motor !== null && orcamento <= 0 && mesmoModo;
    const saldoOk = perfil.moedas >= custo;

    if (resumoEl) {
      resumoEl.textContent = `${t('rotCusto')}: ${custo} · ${t('rotCarteira')}: ${perfil.moedas}`;
      resumoEl.classList.toggle('sem-saldo', !saldoOk && !podeEstender);
    }
    if (botaoComecar) botaoComecar.disabled = !saldoOk;
    if (botaoContinuar) {
      botaoContinuar.hidden = !podeContinuar;
    }
    if (botaoEstender) {
      botaoEstender.hidden = !podeEstender;
      botaoEstender.disabled = !saldoOk;
    }
    if (botaoBoasVindas) {
      const disponivel = !perfil.treinoBoasVindasUsado;
      botaoBoasVindas.hidden = !disponivel;
    }
    // taxa/sigma só fazem sentido continuando de um slot
    const origemSlot = origemSelect.value.startsWith('slot:');
    if (linhaMutacao) linhaMutacao.hidden = !origemSlot;
    if (linhaSigma) linhaSigma.hidden = !origemSlot;
    // estender não mexe na população: origem/params travam quando só estende
    const travar = Boolean(podeEstender) && !saldoOk;
    origemSelect.disabled = travar;
    popInput.disabled = travar;
  }

  /** Lê o setup e cria um motor NOVO (população nova ou clones de um slot). */
  function criarMotorDoSetup() {
    const populacao = Math.max(10, Math.min(500, Math.floor(Number(popInput.value) || 200)));
    const opcoes = {
      populacao,
      seedBase: Math.floor(Math.random() * 900000) + 1000, // curso novo a cada treino
      corrida,
      chefe,
    };
    if (origemSelect.value.startsWith('slot:')) {
      const indice = Number(origemSelect.value.split(':')[1]);
      const slot = perfil.slots[indice];
      if (!slot) throw new Error(t('slotVazioErro'));
      const genomaBase = deJson(slot.genoma); // valida o JSON salvo
      const taxa = Math.max(1, Math.min(100, Number(taxaInput.value) || 10)) / 100;
      const sigma = Math.max(0.01, Math.min(1, Number(sigmaInput.value) || 0.2));
      opcoes.genomaBase = genomaBase;
      opcoes.mutacao = { taxaMutacao: taxa, sigmaMutacao: sigma };
    }
    motor = criarMotorTreino(opcoes);
    modoDoMotor = { corrida, chefe };
    liderAtual = null;
    campeao = null;
    pausaCampeao = 0;
    modo = 'populacao';
    botaoCampeao.textContent = t('assistirCampeao');
    painel.desenharGrafico([]);
    atualizarControles();
  }

  /** Paga o bloco escolhido e começa (motor novo). */
  function comecarTreino() {
    if (professor.ativo()) return; // o canvas é do Teacher agora
    const bloco = blocoEscolhido();
    perfil = carregarPerfil();
    // valida a origem ANTES de debitar: genoma de slot corrompido não pode cobrar
    if (origemSelect.value.startsWith('slot:')) {
      const indice = Number(origemSelect.value.split(':')[1]);
      deJson(perfil.slots[indice]?.genoma); // lança se inválido (storage ruim)
    }
    if (!debitarMoedas(perfil, custoBloco(bloco))) return; // sem saldo: nada acontece
    perfil.estatisticas.treinos++;
    salvarPerfil(perfil);
    criarMotorDoSetup();
    orcamento = bloco;
    retomar();
    console.log(
      `Dino IA — treino ${nomeModoAtual()} começou: bloco de ${bloco} gerações por ${custoBloco(bloco)} moedas (carteira: ${perfil.moedas}).`,
    );
  }

  /** Paga mais um bloco e CONTINUA o motor atual (mesma população). */
  function estenderTreino() {
    if (!motor || professor.ativo()) return;
    const bloco = blocoEscolhido();
    perfil = carregarPerfil();
    if (!debitarMoedas(perfil, custoBloco(bloco))) return;
    perfil.estatisticas.treinos++;
    salvarPerfil(perfil);
    orcamento += bloco;
    retomar();
    console.log(`Dino IA — treino estendido: +${bloco} gerações (carteira: ${perfil.moedas}).`);
  }

  /** Treino de boas-vindas: gerações grátis uma vez por perfil (config). */
  function usarBoasVindas() {
    if (perfil.treinoBoasVindasUsado) return;
    perfil.treinoBoasVindasUsado = true;
    salvarPerfil(perfil);
    criarMotorDoSetup();
    orcamento = ECONOMIA.geracoesBoasVindas;
    retomar();
    console.log(`Dino IA — treino de boas-vindas: ${ECONOMIA.geracoesBoasVindas} gerações grátis.`);
  }

  // ---------- campeão: slot escolhido ANTES, auto-save no fim (01/01/2027) ----------
  /** Popula o select de slot destino no setup (default: primeiro livre). */
  function montarSlotDestino() {
    if (!slotTreinoSelect) return;
    const atual = slotTreinoSelect.value;
    slotTreinoSelect.innerHTML = '';
    for (const [i, slot] of perfil.slots.entries()) {
      const opcao = document.createElement('option');
      opcao.value = String(i);
      opcao.textContent = slot
        ? `${t('slotRotulo')} ${i + 1} — ${slot.nome} (${t('substituirRotulo')})`
        : `${t('slotRotulo')} ${i + 1} — ${t('slotLivreRotulo')}`;
      slotTreinoSelect.appendChild(opcao);
    }
    const livre = perfil.slots.findIndex((s) => s === null);
    const padrao = String(livre === -1 ? perfil.slots.length - 1 : livre);
    slotTreinoSelect.value = [...slotTreinoSelect.options].some((o) => o.value === atual) ? atual : padrao;
  }

  /**
   * Auto-save do campeão no slot escolhido no setup. Dispara quando o bloco
   * de gerações acaba e quando o dono pede "novo treino" com campeão vivo —
   * uma vez por trecho (estender e melhorar rearma pelo `retomar()`).
   */
  function autoSalvarCampeao() {
    if (!motor?.recorde?.genoma || campeaoSalvoNaRodada) return;
    if (!slotTreinoSelect) return;
    perfil = carregarPerfil();
    const indice = Number(slotTreinoSelect.value);
    // slot ocupado mantém o nome (substituição); livre ganha nome do campeão
    const nome = perfil.slots[indice]?.nome || `Campeão g${motor.recorde.geracao}`;
    const meta = {
      geracao: motor.recorde.geracao,
      fitness: motor.recorde.fitness,
      modo: nomeModoAtual(),
      origem: 'treino-navegador',
    };
    try {
      salvarBotEmSlot(perfil, indice, {
        nome,
        modo: nomeModoAtual(),
        genoma: paraJson(motor.recorde.genoma, meta),
      });
      salvarPerfil(perfil);
      campeaoSalvoNaRodada = true;
      if (avisoAutoSave) {
        avisoAutoSave.hidden = false;
        avisoAutoSave.textContent = t('treinoSalvoAviso').replace('{n}', String(indice + 1));
      }
      // o bot novo já pode ser origem de um próximo treino / destino visível
      montarOrigem();
      montarSlotDestino();
      console.log(`Dino IA — campeão salvo automaticamente no slot ${indice + 1}.`);
    } catch (e) {
      if (avisoAutoSave) {
        avisoAutoSave.hidden = false;
        avisoAutoSave.textContent = e.message;
      }
    }
  }

  // ---------- campeão: assistir sem gastar ----------
  /** Mundo novo para o campeão: seeds giram, mostrando que ele generaliza. */
  function reiniciarCampeao() {
    if (!motor?.recorde?.genoma) return false;
    const tentativa = campeao ? campeao.tentativa + 1 : 0;
    campeao = {
      tentativa,
      mundo: criarMundo(seedBaseRotativa(tentativa), { corrida, chefe }),
      executor: criarExecutorComCamadas(motor.recorde.genoma),
      sensores: new Float64Array(SENSORES.quantidade),
    };
    pausaCampeao = 0;
    return true;
  }

  function seedBaseRotativa(tentativa) {
    return (el.seedBase ?? 1) + 500 + tentativa;
  }

  /** 1 tick do modo campeão (com pausa de game over). */
  function passoCampeaoUm() {
    if (!campeao && !reiniciarCampeao()) return;
    if (pausaCampeao > 0) return; // esperando reiniciar

    const m = campeao.mundo;
    // devorado pelo chefão: continua dirigindo ticks até a língua terminar
    const emDevoracao = () =>
      Boolean(m.chefao?.devorado) && m.tick - m.chefao.fimTick < CHEFE.devorarAnimTicks;
    if ((m.vivo && !m.acabou && m.tick < m.config.maxTicks) || emDevoracao()) {
      lerSensores(m, campeao.sensores);
      const acao = escolherAcao(campeao.executor.executar(campeao.sensores));
      passo(m, acao);
    }
    // só pausa depois da animação da língua (senão ela nunca toca no campeão)
    if ((!m.vivo || m.acabou || m.tick >= m.config.maxTicks) && !emDevoracao()) {
      pausaCampeao = 45; // ~0,75 s
    }
  }

  // ---------- estatísticas em HTML ----------
  stats.innerHTML = `
    <span>${t('geracaoRotulo')} <b data-s="geracao">—</b></span>
    <span>${t('vivosRotulo')} <b data-s="vivos">—</b></span>
    <span>${t('melhorGeracao')} <b data-s="parcial">—</b></span>
    <span>${t('recordeRotulo')} <b data-s="recorde">—</b></span>
    <span>Tick <b data-s="tick">0</b></span>
    <span>${t('rotVelocidade')} <b data-s="vel">1×</b></span>
    <span>${t('rotOrcamento')} <b data-s="orcamento">—</b></span>
  `;
  const campos = {};
  for (const item of stats.querySelectorAll('[data-s]')) campos[item.dataset.s] = item;

  function atualizarStats() {
    let parcial = 0;
    if (motor) for (const ind of motor.individuos) if (ind.pronto && ind.fitness > parcial) parcial = ind.fitness;
    campos.geracao.textContent = motor ? String(motor.geracao) : '—';
    campos.vivos.textContent = motor ? `${motor.vivos()}/${motor.individuos.length}` : '—';
    campos.parcial.textContent = parcial > 0 ? parcial.toFixed(0) : '—';
    campos.recorde.textContent =
      motor && Number.isFinite(motor.recorde.fitness) ? motor.recorde.fitness.toFixed(0) : '—';
    campos.tick.textContent = String(motor ? motor.tick : 0);
    campos.vel.textContent = `${velocidade}×${turbo ? ' turbo' : ''}`;
    campos.orcamento.textContent = motor ? `${Math.max(0, orcamento)}` : '—';
  }

  function atualizarControles() {
    botaoCampeao.disabled = !motor?.recorde?.genoma;
    botaoProxima.disabled = !motor || orcamento <= 0;
  }

  // ---------- desenho ----------
  function desenhar() {
    if (!motor) return; // sem motor (setup aberto): canvas limpo, painel manda
    const recorde = Number.isFinite(motor.recorde.fitness) ? motor.recorde.fitness.toFixed(0) : 0;

    if (modo === 'campeao' && campeao) {
      const m = campeao.mundo;
      // devorado: segura o estado "jogando" até a língua terminar (sem CHEGOU!)
      const degustando =
        Boolean(m.chefao?.devorado) && m.tick - m.chefao.fimTick < CHEFE.devorarAnimTicks;
      render.desenhar(m, {
        pontos: pontos(m),
        recorde,
        estado: degustando ? 'jogando' : m.acabou ? (m.venceu ? 'venceu' : 'morreu') : m.vivo ? 'jogando' : 'morreu',
      });
      const logits = campeao.executor.executar(campeao.sensores);
      painel.desenharRede({
        genoma: motor.recorde.genoma,
        buffers: campeao.executor.buffers,
        acao: escolherAcao(logits),
        titulo: `${t('cerebroCampeao')} — ${t('geracaoMinuscula')} ${motor.recorde.geracao} · seed ${m.seed}`,
      });
    } else {
      const lider = motor.lider();
      render.desenharTreino(motor.mundoRepresentativo(), motor.individuos, {
        geracao: motor.geracao,
        vivos: motor.vivos(),
        recorde,
        lider,
        mensagem: rodando ? null : t('pausado'),
      });

      if (lider) {
        if (lider !== liderAtual) {
          liderAtual = lider;
          cerebroLider = criarExecutorComCamadas(lider.genoma);
        }
        const logits = cerebroLider.executar(lider.sensores);
        painel.desenharRede({
          genoma: lider.genoma,
          buffers: cerebroLider.buffers,
          acao: escolherAcao(logits),
          titulo: `${t('cerebroLider')} — ${t('geracaoMinuscula')} ${motor.geracao} · ${t('obstAbrev')} ${lider.mundo.obstaculosPassados}`,
        });
      }
    }

    atualizarStats();
  }

  // ---------- loop ----------
  let ultimo = performance.now();
  let acumulado = 0;

  function frame(agora) {
    // Teacher Mode ativo: o professor tem o próprio loop e desenha no mesmo
    // canvas — o GA não pode stepar nem desenhar por cima.
    if (professor.ativo()) {
      requestAnimationFrame(frame);
      return;
    }
    const delta = Math.min(250, agora - ultimo); // aba em background não enlouquece
    ultimo = agora;

    // o campeão anima mesmo sem orçamento (assistir não treina, não gasta)
    const animaCampeao = modo === 'campeao' && motor;
    if (rodando || animaCampeao) {
      acumulado += delta * velocidade;
      let passos = 0;
      // turbo: sem teto de 600 passos — só orçamento de tempo (14 ms) para a
      // aba não travar; sem render, cada tick custa centavos de microssegundo
      const t0 = performance.now();
      while (
        acumulado >= DT_MS &&
        passos < (turbo ? 100000 : 600) &&
        (!turbo || performance.now() - t0 < 14)
      ) {
        acumulado -= DT_MS;
        passos++;

        // a população só treina com orçamento pago (F6a)
        if (rodando && motor) {
          if (motor.avancarTick()) {
            motor.fecharGeracao();
            painel.desenharGrafico(motor.historico);
            atualizarControles();
            orcamento--;
            if (orcamento <= 0) {
              rodando = false; // bloco acabou: pausa e oferece estender
              botaoPausar.textContent = t('pausarRotulo');
              autoSalvarCampeao(); // campeão vai sozinho pro slot escolhido
              abrirSetup();
            }
          }
        }
        if (modo === 'campeao') passoCampeaoUm();
      }

      if (pausaCampeao > 0) {
        pausaCampeao -= passos;
        if (pausaCampeao <= 0 && modo === 'campeao') reiniciarCampeao();
      }
    }

    // turbo: só o placar em HTML (barato); o canvas fica parado até desligar
    if (turbo && rodando) atualizarStats();
    else desenhar();
    requestAnimationFrame(frame);
  }

  // ---------- controles ----------
  /** Retoma o treino vindo dos fluxos do setup (rótulo do botão junto). */
  function retomar() {
    rodando = true;
    campeaoSalvoNaRodada = false; // trecho novo: o fim dele salva de novo
    botaoPausar.textContent = t('pausarRotulo');
    fecharSetup();
    acumulado = 0;
  }

  botaoPausar.addEventListener('click', () => {
    if (!motor || !setup.hidden) return; // sem treino pago: nada a pausar
    rodando = !rodando;
    botaoPausar.textContent = rodando ? t('pausarRotulo') : t('continuarRotulo');
  });

  for (const botao of botoesVelocidade) {
    botao.addEventListener('click', () => {
      velocidade = Number(botao.dataset.vel);
      for (const outro of botoesVelocidade) outro.classList.toggle('ativo', outro === botao);
      acumulado = 0;
    });
  }

  botaoTurbo.addEventListener('click', () => {
    turbo = !turbo;
    botaoTurbo.classList.toggle('ativo', turbo);
    botaoTurbo.textContent = turbo ? 'Turbo ON' : 'Turbo';
    acumulado = 0;
  });

  botaoModo.addEventListener('click', () => {
    // ciclo de 3 modos: clássico → corrida → chefe → clássico
    if (!corrida && !chefe) corrida = true;
    else if (corrida && !chefe) {
      corrida = false;
      chefe = true;
    } else chefe = false;
    botaoModo.textContent = chefe ? t('modoChefeRotulo') : corrida ? t('modoCorridaRotulo') : t('modoClassicoRotulo');
    botaoModo.classList.toggle('ativo', corrida || chefe);
    // trocar de modo exige treino novo (o motor só nasce ao pagar o bloco)
    abrirSetup();
  });

  botaoProxima.addEventListener('click', () => {
    // roda a geração atual até o fim sem esperar (mesmo código, só sem render)
    if (!motor || orcamento <= 0) return;
    for (;;) {
      if (motor.avancarTick()) break;
    }
    motor.fecharGeracao();
    painel.desenharGrafico(motor.historico);
    atualizarControles();
    orcamento--;
    if (orcamento <= 0) {
      rodando = false;
      botaoPausar.textContent = t('pausarRotulo');
      autoSalvarCampeao();
      abrirSetup();
    }
  });

  botaoCampeao.addEventListener('click', () => {
    if (modo === 'populacao') {
      if (!reiniciarCampeao()) return;
      modo = 'campeao';
      botaoCampeao.textContent = t('voltarPopulacao');
    } else {
      modo = 'populacao';
      campeao = null;
      pausaCampeao = 0;
      botaoCampeao.textContent = t('assistirCampeao');
    }
  });

  botaoReiniciar.addEventListener('click', () => {
    // "novo treino" agora é: abrir o setup e escolher origem/bloco
    rodando = false;
    autoSalvarCampeao(); // não joga fora o campeão da rodada que está morrendo
    perfil = carregarPerfil();
    abrirSetup();
  });

  // setup: botões e mudanças de campo
  if (botaoComecar) botaoComecar.addEventListener('click', comecarTreino);
  if (botaoContinuar) {
    botaoContinuar.addEventListener('click', () => {
      // retoma o treino atual sem pagar nada (orçamento ainda em aberto)
      if (motor && orcamento > 0 && !professor.ativo()) retomar();
    });
  }
  if (botaoEstender) botaoEstender.addEventListener('click', estenderTreino);
  if (botaoBoasVindas) botaoBoasVindas.addEventListener('click', usarBoasVindas);
  if (blocoSelect) blocoSelect.addEventListener('change', atualizarSetup);
  if (origemSelect) origemSelect.addEventListener('change', atualizarSetup);

  document.addEventListener('keydown', (e) => {
    if (professor.ativo()) return; // o professor captura o teclado da partida
    if (e.code === 'Space' && e.target === document.body) {
      e.preventDefault();
      botaoPausar.click();
    }
  });

  // ---------- começo ----------
  painel.desenharGrafico([]);
  atualizarControles();
  atualizarStats();
  abrirSetup(); // F6a: o treino começa no CAIXA — nada roda sem pagar
  requestAnimationFrame(frame);

  return {
    /** Controller do Teacher Mode (debug/testes manuais no console). */
    professor,
    /** Para depuração/tests: o estado atual do treino. */
    estado: () => {
      const alturas = motor
        ? motor.individuos
            .filter((ind) => !ind.pronto)
            .map((ind) => ({
              y: ind.mundo.dino.y,
              noChao: ind.mundo.dino.noChao,
              agachado: ind.mundo.dino.agachado,
            }))
        : [];
      return {
        geracao: motor ? motor.geracao : null,
        vivos: motor ? motor.vivos() : null,
        rodando,
        modo,
        velocidade,
        orcamento,
        carteira: perfil.moedas,
        recorde: motor ? motor.recorde.fitness : null,
        yMin: alturas.length ? Math.min(...alturas.map((a) => a.y)) : null,
        yMax: alturas.length ? Math.max(...alturas.map((a) => a.y)) : null,
        noChao: alturas.filter((a) => a.noChao).length,
        agachados: alturas.filter((a) => a.agachado).length,
        chaoY: null, // preenchido pelo chamador via config, se precisar
      };
    },
  };
}

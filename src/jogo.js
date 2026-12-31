// src/jogo.js
// O JOGO jogável por humano (F1) + MODO VS contra a rede neural (F4).
// Orquestra: input + mundo(s) + renderer. A física NUNCA é reimplementada:
// cada corredor tem seu próprio mundo, criado com a MESMO seed — os
// obstáculos são idênticos e a corrida é justa (mesmo curso, mesma régua).

import { criarMundo, passo, lerSensores, ACAO, proximoObstaculo, drenarEventos } from './core/mundo.js';
import { criarExecutor, escolherAcao } from './core/rede.js';
import { deJson } from './core/genoma.js';
import { JOGO, MUNDO, SENSORES, ANIMACAO, PONTUACAO, CORRIDA, IMA, REDE, CHEFE, CAMPANHA } from './config.js';
import { criarRender } from './render.js';
import { t } from './idioma.js';
import { tocar, iniciarAudio } from './audio.js';
import { carregarPerfil, cosmeticoEquipado } from './core/perfil.js';

/** Cor do bot no modo VS (o dourado do líder da F3). */
const COR_BOT = '#f2c94c';

/**
 * Código normalizado da tecla. `e.code` é o padrão, mas alguns
 * teclados/navegadores mandam só `key`/`keyCode`; sem esse fallback,
 * espaço e seta parecem "mortos".
 */
function codigoDaTecla(e) {
  if (e.code) return e.code;
  if (e.key === ' ' || e.key === 'Spacebar') return 'Space';
  if (e.key === 'Up' || e.key === 'ArrowUp') return 'ArrowUp';
  if (e.key === 'Down' || e.key === 'ArrowDown') return 'ArrowDown';
  if (e.key === 'Shift') return 'ShiftLeft';
  return { 32: 'Space', 38: 'ArrowUp', 40: 'ArrowDown', 16: 'ShiftLeft' }[e.keyCode] || '';
}

/**
 * Cria uma instância do jogo humano num canvas.
 * @param {HTMLCanvasElement} canvas
 * @param {object} [opcoes] { seed?: number, vs?: object (genoma JSON), pipCanvas?: HTMLCanvasElement }
 *   - seed fixa via ?seed= (corrida reprodutível); senão, uma nova por corrida
 *   - vs: se presente, ativa o modo bot vs jogador (o bot roda no MESMO curso)
 *   - pipCanvas: canvas separado (barra lateral) para a mini-visão do bot;
 *     as estatísticas vão para os elementos #stat-* da página, quando existem
 *   - aoFinalizar: callback de fim de episódio (F6a — a carteira mora no
 *     perfil, não no jogo). Recebe { tipo, moedas, segundos, venceu } e é
 *     chamado UMA vez por episódio; sem o callback, nada é creditado
 *     (debug.html não passa — debug não gera moedas).
 */
export async function criarJogoHumano(canvas, opcoes = {}) {
  // ---------- modo VS (F4) / Campanha (F6c): bot carregado de um genoma ----------
  // Valida ANTES de criar os renders: genoma ausente/inválido cai para o solo,
  // e o solo não precisa da 2ª instância de render (o canvas #pip fica
  // escondido e nunca é desenhado — era ~2× o custo de chroma no boot).
  // A Campanha reusa o MESMO motor do VS (corrida), só que com seeds sorteadas
  // por duelo e placar melhor-de-3; o genoma do bot vem do NPC do nível.
  const jsonBot = opcoes.vs ?? opcoes.campanha?.genoma ?? null;
  let genomaBot = null;
  if (jsonBot) {
    try {
      genomaBot = deJson(jsonBot); // valida o contrato (versão/pesos/valores)
      const arquiteturaOk =
        genomaBot.arquitetura.length === REDE.camadas.length &&
        genomaBot.arquitetura.every((n, i) => n === REDE.camadas[i]);
      if (!arquiteturaOk) {
        throw new Error(
          `arquitetura ${genomaBot.arquitetura.join('→')} incompatível com os ${SENSORES.quantidade} sensores (esperado ${REDE.camadas.join('→')})`,
        );
      }
    } catch (e) {
      console.warn(`Genoma do bot inválido — seguindo sem VS: ${e.message}`);
      genomaBot = null;
    }
  }
  const modoVS = genomaBot !== null;
  let modoCampanha = modoVS && Boolean(opcoes.campanha);
  const modoChefe = !modoVS && opcoes.chefe === true; // sapo perseguidor (humano, sem teto de ticks)

  // Campanha (F6c) é bot × bot: o "jogador" é um bot DELE (slot ou casa) dirigido
  // por um executor; o NPC do nível é o genomaBot (mundo adversário). Sem input
  // humano no duelo — o jogador assiste e escolhe o bot antes.
  let executorA = null;
  const bufA = new Float64Array(SENSORES.quantidade);
  if (modoCampanha && opcoes.campanha.botJson) {
    try {
      executorA = criarExecutor(deJson(opcoes.campanha.botJson));
    } catch (e) {
      console.warn(`Bot do jogador inválido na campanha — duelo cancelado: ${e.message}`);
      executorA = null;
    }
  }

  const { carregar, desenhar } = criarRender(canvas);
  await carregar(); // folhas críticas primeiro; escudo/ímã chegam em segundo plano
  const renderPip = modoVS && opcoes.pipCanvas ? criarRender(opcoes.pipCanvas, 1) : null;
  if (renderPip) await renderPip.carregar();

  let executorBot = modoVS ? criarExecutor(genomaBot) : null;
  const bufBot = new Float64Array(SENSORES.quantidade);

  // ---------- modo chefe: assist do Legend of Beasts ----------
  // (inicializado depois dos mundos, para usar a MESMA seed do mundo humano)
  let genomaWatch = null;
  let executorWatch = null;
  let mundoWatch = null;
  let renderWatchPip = null;
  const bufWatch = new Float64Array(SENSORES.quantidade);

  // seed fixa (?seed=) => mesma corrida sempre; senão, curso novo a cada corrida
  const seedFixa = Number.isFinite(opcoes.seed) ? opcoes.seed : null;

  // Campanha: 3 seeds sorteadas POR DUELO (melhor de 3). Placar e round vivem
  // aqui; o motor de corrida/VS abaixo é o mesmo de sempre.
  let camp = modoCampanha
    ? {
        nivel: Number(opcoes.campanha.nivel) || 1,
        seeds: Array.from({ length: CAMPANHA.sementesPorNivel }, () => Math.floor(Math.random() * 1e9) + 1),
        indice: 0,
        placar: { voce: 0, bot: 0 },
        encerrado: false,
        venceu: false,
        notificado: false,
        cancelado: false,
      }
    : null;

  const seedInicial = camp ? camp.seeds[0] : (seedFixa ?? Date.now());
  let mundo = criarMundo(
    seedInicial,
    modoChefe
      ? { chefe: true, maxTicks: Infinity, puloDuplo: true, paredeExigeMoedas: true }
      : { puloDuplo: true, paredeExigeMoedas: true },
  );
  // No VS o bot tem o MUNDO DELE: mesma seed => mesmos obstáculos, mas
  // decisões e velocidade independentes. O VS é uma CORRIDA: quem chega
  // primeiro em CORRIDA.metaPx vence; bater desacelera em vez de matar.
  let mundoBot = modoVS ? criarMundo(mundo.seed, { corrida: true, puloDuplo: true, paredeExigeMoedas: true }) : null;
  if (modoVS) mundo = criarMundo(mundo.seed, { corrida: true, puloDuplo: true, paredeExigeMoedas: true });
  aplicarHandicapBot(); // campanha: ritmo do NPC por nível (só o mundo do bot)

  // assist do Legend of Beasts: mesmo curso do mundo humano; PiP lateral mostra
  // a visão da rede (não interfere no seu mundo)
  if (modoChefe && opcoes.watchdog) {
    try {
      genomaWatch = deJson(opcoes.watchdog);
      executorWatch = criarExecutor(genomaWatch);
      mundoWatch = criarMundo(mundo.seed, { chefe: true, maxTicks: Infinity, puloDuplo: true, paredeExigeMoedas: true });
      if (opcoes.pipCanvas) {
        renderWatchPip = criarRender(opcoes.pipCanvas, 1);
        await renderWatchPip.carregar();
      }
    } catch (e) {
      console.warn(`Legend of Beasts não carregou — seguindo sem watchdog: ${e.message}`);
      genomaWatch = null;
      executorWatch = null;
      mundoWatch = null;
    }
  }

  /** estado: F1 = 'iniciando' | 'jogando' | 'morreu'
   *          VS  = 'vsPreparando' | 'vsCorrendo' | 'vsFim' */
  let estado = modoVS ? 'vsPreparando' : 'iniciando';
  let vsMensagem = ''; // banner final do VS ("VOCÊ VENCEU!...")

  // Recorde persistente (localStorage)
  const RECORDE_KEY = 'dino-ia-recorde';
  let recorde = Number(localStorage.getItem(RECORDE_KEY) || 0);

  // Cosméticos equipados (F6b): recolor do dino + nick acima dele. Só visual;
  // lidos do perfil uma vez por partida (não por frame) e refrescados no restart.
  function lerCosmeticos() {
    const perfil = carregarPerfil();
    const nome = String(perfil.nome ?? '').trim().slice(0, 12);
    return {
      cor: cosmeticoEquipado(perfil, 'cor')?.valor ?? null,
      nick: nome
        ? {
            texto: nome,
            cor: cosmeticoEquipado(perfil, 'nickCor')?.valor ?? '#ffffff',
            fonte: cosmeticoEquipado(perfil, 'nickFonte')?.valor ?? 'pixel',
          }
        : null,
    };
  }
  let cosmeticos = lerCosmeticos();

  // F6a: reporta o fim do episódio para fora (quem credita no perfil é o
  // main.js). `creditar` guarda para não chamar duas vezes no mesmo episódio.
  const aoFinalizar = opcoes.aoFinalizar ?? null;
  let episodioCreditado = false;

  /** Reporta um fim de episódio solo/corrida (uma vez por episódio). */
  function finalizarEpisodio(dados) {
    if (!aoFinalizar || episodioCreditado) return;
    episodioCreditado = true;
    aoFinalizar(dados);
  }

  function reiniciarCredito() {
    episodioCreditado = false; // nova corrida, novo crédito
  }

  const input = { pular: false, agachar: false };

  // Foco do teclado: em apps com webview (ex.: navegador do OpenCode desktop)
  // o foco pode ficar no campo de chat e as teclas nunca chegam na página.
  // O canvas é focável e puxa o foco quando você clica na área do jogo.
  canvas.tabIndex = 0;

  // ---------- gesto de toque (mobile, desligável na config do jogador) ----------
  // Segurar o dedo na tela = agachar (no ar, vira mergulho); soltar = pular
  // (no ar, toque rápido = 2º pulo, se houver moedas). O boost tem botão
  // próprio (main.js -> handle.usarBoost) para não brigar com o gesto.
  let gestoToque = opcoes.gestoToque ?? true;
  let dedoPointerId = null; // pointerId do dedo que está segurando a tela
  let soltarPuloTimer = null;

  function pulsoPulo() {
    // keydown de Espaço agora; o keyup vem em 80 ms para garantir ≥1 tick
    // lógico vendo PULAR (sem isto, down+up no mesmo frame somem antes do tick).
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', bubbles: true }));
    if (soltarPuloTimer !== null) clearTimeout(soltarPuloTimer);
    soltarPuloTimer = setTimeout(() => {
      soltarPuloTimer = null;
      window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', bubbles: true }));
    }, 80);
  }

  canvas.addEventListener('pointerdown', (e) => {
    canvas.focus();
    iniciarAudio(); // primeiro toque libera o áudio (autoplay)
    if (!gestoToque || e.pointerType !== 'touch' || dedoPointerId !== null) return;
    dedoPointerId = e.pointerId;
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // sem captura o gesto ainda funciona; só pode cancelar ao sair da tela
    }
    e.preventDefault();
    input.agachar = true; // segurar = agachar (no ar: mergulho)
  });

  function terminarGesto(e, pularAoSoltar) {
    if (dedoPointerId === null || e.pointerId !== dedoPointerId) return;
    dedoPointerId = null;
    input.agachar = false;
    // soltar = pular. No solo morto/vencido, soltar o dedo É o toque de
    // reiniciar (no mobile não há Espaço sob o dedo); no VS parado NÃO
    // dispara — levantar o dedo não pode reiniciar a corrida por acidente.
    if (!modoVS && (estado === 'morreu' || estado === 'venceu')) {
      if (pularAoSoltar) reiniciar();
      return;
    }
    const emJogo =
      estado === 'iniciando' || estado === 'jogando' || estado === 'vsPreparando' || estado === 'vsCorrendo';
    if (pularAoSoltar && emJogo) pulsoPulo();
  }
  canvas.addEventListener('pointerup', (e) => terminarGesto(e, true));
  canvas.addEventListener('pointercancel', (e) => terminarGesto(e, false));

  // ---------- painel lateral (estatísticas/PiP em HTML, fora do canvas) ----------
  const painelEls = {};
  for (const id of [
    'stat-tempo', 'stat-distancia', 'stat-pontos', 'stat-recorde', 'stat-obstaculos',
    'stat-moedas', 'stat-velocidade', 'stat-ciclo', 'linha-caverna', 'stat-caverna',
    'linha-escudo', 'stat-escudo', 'linha-ima', 'stat-ima', 'stat-voce', 'stat-bot', 'stat-boost',
    'linha-chefe', 'stat-chefe-vida', 'linha-chefe-batidas', 'stat-chefe-batidas',
    // HUD compacto do celular (mesma informação, faixa acima do canvas)
    'hud-tempo', 'hud-voce', 'hud-bot', 'hud-boost', 'hud-moedas',
  ]) {
    painelEls[id] = document.getElementById(id);
  }

  /** mm:ss do cronômetro (ticks de 60Hz do mundo do jogador). */
  function formatarTempo(tick) {
    const total = Math.floor(tick / JOGO.ticksPorSegundo);
    const mm = String(Math.floor(total / 60)).padStart(2, '0');
    const ss = String(total % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  }

  /** Atualiza os #stat-* da página (ausente = pagina sem painel, não quebra). */
  function atualizarPainel(pontosAtual) {
    if (!painelEls['stat-distancia']) return;
    const tempo = formatarTempo(mundo.tick);
    if (painelEls['stat-tempo']) painelEls['stat-tempo'].textContent = tempo;
    if (painelEls['hud-tempo']) painelEls['hud-tempo'].textContent = tempo;
    if (painelEls['hud-moedas']) painelEls['hud-moedas'].textContent = String(mundo.moedasPegadas || 0);
    painelEls['stat-distancia'].textContent =
      mundo.config.corrida
        ? `${Math.floor(mundo.distancia)}/${CORRIDA.metaPx}px`
        : `${Math.floor(mundo.distancia)}px`;
    painelEls['stat-pontos'].textContent = String(pontosAtual);
    painelEls['stat-recorde'].textContent = String(Math.max(recorde, pontosAtual));
    painelEls['stat-obstaculos'].textContent = String(mundo.obstaculosPassados);
    painelEls['stat-moedas'].textContent = String(mundo.moedasPegadas || 0);
    painelEls['stat-velocidade'].textContent = `${Math.floor(mundo.velocidade)} px/s`;
    painelEls['stat-ciclo'].textContent = mundo.ciclo.noite ? t('cicloNoite') : t('cicloDia');
    if (painelEls['linha-caverna']) {
      const naCaverna = mundo.modo === 'caverna';
      painelEls['linha-caverna'].hidden = !naCaverna;
      if (naCaverna && painelEls['stat-caverna']) {
        painelEls['stat-caverna'].textContent =
          mundo.caverna.subindo > 0 ? t('saindoCaverna') : `${(mundo.caverna.ticksRestantes / 60).toFixed(1)}s`;
      }
    }
    if (painelEls['linha-escudo']) {
      // só aparece quando o escudo está equipado (a bolha no canvas já mostra)
      painelEls['linha-escudo'].hidden = !mundo.escudo;
      if (mundo.escudo && painelEls['stat-escudo']) painelEls['stat-escudo'].textContent = t('umBatida');
    }
    if (painelEls['linha-ima']) {
      // o ímã tem prazo: mostra o tempo que falta
      painelEls['linha-ima'].hidden = !mundo.ima;
      if (mundo.ima && painelEls['stat-ima']) {
        const restante = Math.max(
          0,
          IMA.duracaoSegundos * JOGO.ticksPorSegundo - (mundo.tick - mundo.ima.desdeTick),
        );
        painelEls['stat-ima'].textContent = `${(restante / JOGO.ticksPorSegundo).toFixed(1)}s`;
      }
    }
    if (painelEls['linha-chefe']) {
      // modo chefe: vida do sapo e batidas acumuladas (5 = devorado)
      painelEls['linha-chefe'].hidden = !mundo.chefao;
      if (mundo.chefao && painelEls['stat-chefe-vida']) {
        painelEls['stat-chefe-vida'].textContent = String(mundo.chefao.vida);
      }
      if (painelEls['linha-chefe-batidas']) {
        painelEls['linha-chefe-batidas'].hidden = !mundo.chefao;
        if (mundo.chefao && painelEls['stat-chefe-batidas']) {
          painelEls['stat-chefe-batidas'].textContent = `${mundo.chefao.batidas}/${CHEFE.maxBatidas}`;
        }
      }
    }
    if (modoVS && painelEls['stat-voce']) {
      const voce = `${t('vocePlacar')}${Math.floor(mundo.distancia)}/${CORRIDA.metaPx}px`;
      const bot = `Bot: ${Math.floor(mundoBot.distancia)}/${CORRIDA.metaPx}px`;
      painelEls['stat-voce'].textContent = voce;
      painelEls['stat-bot'].textContent = bot;
      if (painelEls['hud-voce']) painelEls['hud-voce'].textContent = voce;
      if (painelEls['hud-bot']) painelEls['hud-bot'].textContent = bot;
      // o mesmo texto/classe de boost vai para o painel lateral e para o HUD
      let boostTexto, boostClasse;
      if (mundo.tick - ultimoBoostTick < CORRIDA.boostTicks) {
        boostTexto = t('boostAtivo');
        boostClasse = 'boost ativoagora';
      } else if (podeBoost()) {
        boostTexto = 'BOOST: ↓↓↓';
        boostClasse = 'boost pronto';
      } else {
        // energia acumulada: 15 moedas liberam o boost
        boostTexto = `BOOST: ${mundo.moedasPegadas}/${CORRIDA.boostMoedas}`;
        boostClasse = 'boost';
      }
      for (const id of ['stat-boost', 'hud-boost']) {
        const boostEl = painelEls[id];
        if (!boostEl) continue;
        boostEl.textContent = boostTexto;
        boostEl.className = boostClasse;
      }
    }
  }

  // ---------- boost da corrida (↓↓↓) ----------
  let toquesBaixo = 0; // quantas vezes o ↓ foi apertado em sequência
  let ultimoBaixoMs = 0; // tempo do último ↓ (para a janela de 3 toques)
  let ultimoBoostTick = -100000; // tick do último boost usado (cooldown)

  /** Pode usar o boost? Precisa estar na corrida, ter 15 moedas e sem cooldown. */
  function podeBoost() {
    if (!modoVS || estado !== 'vsCorrendo') return false;
    if (mundo.moedasPegadas < CORRIDA.boostMoedas) return false;
    return mundo.tick - ultimoBoostTick >= CORRIDA.boostCooldownSegundos * JOGO.ticksPorSegundo;
  }

  function tentarBoost() {
    if (!podeBoost()) return;
    tocar('boost');
    ultimoBoostTick = mundo.tick;
    mundo.moedasPegadas -= CORRIDA.boostMoedas; // as moedas são a energia do boost
    mundo.impulsos.push({ px: CORRIDA.boostPx, ticks: CORRIDA.boostTicks });
    // sobe o teto de velocidade por um tempo (senão o boost some no limite)
    mundo.limiteExtraAte = mundo.tick + CORRIDA.boostLimiteTicks;
  }

  // ---------- input ----------
  function teclaParaAcao(codigo, pressionado) {
    if (codigo === 'Space' || codigo === 'ArrowUp') input.pular = pressionado;
    // agachar: ↓ ou qualquer Shift (esquerdo/direito)
    if (codigo === 'ArrowDown' || codigo === 'ShiftLeft' || codigo === 'ShiftRight') {
      input.agachar = pressionado;
    }
  }

  window.addEventListener('keydown', (e) => {
    const codigo = codigoDaTecla(e);
    if (codigo === 'Space' || codigo === 'ArrowUp') {
      e.preventDefault();
      iniciarAudio(); // primeiro gesto do teclado libera o áudio (autoplay)

      if (modoVS) {
        // Revanche: antes de marcar o input, para não pular no primeiro tick.
        // Na campanha o fim do duelo NÃO pede revanche: o main volta pra escada.
        if (estado === 'vsFim') {
          if (modoCampanha) return;
          reiniciarVS();
          return;
        }
        if (estado === 'vsPreparando') estado = 'vsCorrendo';
        input.pular = true;
      } else {
        // Reiniciar se estiver morto (ou venceu o chefão) — antes de marcar o
        // input, para não pular no primeiro tick
        if (estado === 'morreu' || estado === 'venceu') {
          reiniciar();
          return;
        }
        if (estado === 'iniciando') {
          estado = 'jogando';
        }
        input.pular = true;
      }
    }
    if (codigo === 'ArrowDown') {
      e.preventDefault(); // sem isto, agachar rolava a página junto
    }
    if (codigo === 'ArrowDown' && !e.repeat) {
      // ↓↓↓ em sequência = boost (com 15 moedas de energia)
      const agora = performance.now();
      toquesBaixo = agora - ultimoBaixoMs < 600 ? toquesBaixo + 1 : 1;
      ultimoBaixoMs = agora;
      if (toquesBaixo >= 3) {
        toquesBaixo = 0;
        tentarBoost();
      }
    }
    teclaParaAcao(codigo, true);
  });

  window.addEventListener('keyup', (e) => teclaParaAcao(codigoDaTecla(e), false));
  // solta as teclas se mudar de janela (e cancela o gesto de toque pendurado)
  window.addEventListener('blur', () => {
    input.pular = false;
    input.agachar = false;
    dedoPointerId = null;
    if (soltarPuloTimer !== null) {
      clearTimeout(soltarPuloTimer);
      soltarPuloTimer = null;
    }
  });

  function reiniciar() {
    mundo = criarMundo(
      seedFixa ?? Date.now(),
      modoChefe
        ? { chefe: true, maxTicks: Infinity, puloDuplo: true, paredeExigeMoedas: true }
        : { puloDuplo: true, paredeExigeMoedas: true },
    );
    estado = 'jogando';
    // Reset inputs para não começar pulando/morto
    input.pular = false;
    input.agachar = false;
    ticksNoAr = 0;
    acumulador = 0; // sem isso, esperar no GAME OVER acumula ticks e a
    // reiniciada dava uma "rajada" que matava o dino na hora
    cosmeticos = lerCosmeticos(); // pega skin/nick comprados sem recarregar
    reiniciarCredito(); // novo episódio: o próximo fim credita de novo
    // watchdog: mesmo curso do novo mundo humano
    if (mundoWatch) {
      mundoWatch = criarMundo(mundo.seed, { chefe: true, maxTicks: Infinity, puloDuplo: true, paredeExigeMoedas: true });
    }
  }

  /** Revanche do VS: mesmo curso se ?seed= estiver fixo, senão curso novo.
   *  Na Campanha, `seedOverride` é a seed do round atual (sorteada no duelo). */
  function reiniciarVS(seedOverride) {
    const seed = seedOverride ?? (seedFixa ?? Date.now());
    mundo = criarMundo(seed, { corrida: true, puloDuplo: true, paredeExigeMoedas: true });
    mundoBot = criarMundo(seed, { corrida: true, puloDuplo: true, paredeExigeMoedas: true }); // MESMO curso para os dois
    aplicarHandicapBot();
    vsMensagem = '';
    input.pular = false;
    input.agachar = false;
    acumulador = 0;
    estado = 'vsCorrendo';
    cosmeticos = lerCosmeticos();
    reiniciarCredito(); // nova corrida: o próximo fim credita de novo
  }

  // ---------- animação de pulo ----------
  // Conta ticks desde que o dino saiu do chão; alterna frame a cada puloTrocaTick ticks.
  let ticksNoAr = 0;

  // ---------- partículas simples (poeira ao pousar) ----------
  let particulas = []; // { x, y, vx, vy, vida }

  function criarParticulas(x, y, quantidade = 3) {
    for (let i = 0; i < quantidade; i++) {
      particulas.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 60,
        vy: -20 - Math.random() * 40,
        vida: 0.4 + Math.random() * 0.3, // segundos
      });
    }
  }

  function atualizarParticulas(dt) {
    for (let i = particulas.length - 1; i >= 0; i--) {
      const p = particulas[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 400 * dt; // gravidade leve nas partículas
      p.vida -= dt;
      if (p.vida <= 0) particulas.splice(i, 1);
    }
  }

  // ---------- nuvens de fundo ----------
  let nuvens = [];
  const NUVEM_MAX = 6;
  function criarNuvem() {
    if (nuvens.length >= NUVEM_MAX) return; // teto: céu cheio de bloco feio
    nuvens.push({
      x: MUNDO.largura + 20 + Math.random() * 100,
      y: 20 + Math.random() * 60,
      velocidade: 20 + Math.random() * 30,
      tamanho: 0.6 + Math.random() * 0.8,
    });
  }
  // inicia com algumas nuvens
  for (let i = 0; i < 3; i++) {
    nuvens.push({
      x: Math.random() * MUNDO.largura,
      y: 20 + Math.random() * 60,
      velocidade: 20 + Math.random() * 30,
      tamanho: 0.6 + Math.random() * 0.8,
    });
  }

  function atualizarNuvens(dt) {
    for (const n of nuvens) {
      n.x -= n.velocidade * dt;
      if (n.x + 60 * n.tamanho < 0) {
        n.x = MUNDO.largura + 20 + Math.random() * 100;
        n.y = 20 + Math.random() * 60;
      }
    }
    // adiciona nuvem nova de vez em quando (raras — 0.12/s)
    if (Math.random() < dt * 0.12) criarNuvem();
  }

  // ---------- modo VS: passos e apuração ----------

  /** Fecha a aposta do recorde com os pontos atuais do humano (idempotente). */
  function registrarRecordHumano() {
    const pontos = Math.floor(mundo.distancia / 10);
    if (pontos > recorde) {
      recorde = pontos;
      localStorage.setItem(RECORDE_KEY, String(recorde));
    }
  }

  /**
   * Campanha: aplica o ritmo (handicap) do NPC no mundo do BOT, por nível.
   * Só mexe no mundo do oponente — o humano corre com a física normal.
   * Determinístico: o multiplicador vem de CAMPANHA.handicapVelocidade.
   */
  function aplicarHandicapBot() {
    if (!modoCampanha || !camp || !mundoBot) return;
    const m = CAMPANHA.handicapVelocidade[camp.nivel - 1] ?? 1;
    mundoBot.config.velocidadeMaxima = JOGO.velocidadeMaxima * m;
    mundoBot.velocidadeBase = JOGO.velocidadeInicial * m;
    mundoBot.velocidade = JOGO.velocidadeInicial * m;
  }

  /** Um tick do bot: sensores do MUNDO DELE -> rede -> passo do MUNDO DELE. */
  function passoBot() {
    if (mundoBot.acabou) return;
    lerSensores(mundoBot, bufBot);
    const acao = escolherAcao(executorBot(bufBot));
    const noChaoAntes = mundoBot.dino.noChao;
    passo(mundoBot, acao);
    // o mundo do bot também acumula eventos: drena para não crescer sem limite
    drenarEventos(mundoBot);
    if (!noChaoAntes && mundoBot.dino.noChao) {
      criarParticulas(mundo.dino.x + MUNDO.dinoLargura / 2, MUNDO.chaoY, 3);
    }
  }

  /** Um tick do watchdog (Legend of Beasts): mesmo tick do humano, mundo próprio. */
  function passoWatch() {
    if (!mundoWatch || mundoWatch.acabou) return;
    lerSensores(mundoWatch, bufWatch);
    const acao = escolherAcao(executorWatch(bufWatch));
    passo(mundoWatch, acao);
    drenarEventos(mundoWatch); // não deixa a lista de eventos crescer
  }

  /**
   * Decide o fim da corrida: quem chegar primeiro em CORRIDA.metaPx vence.
   * Se os dois cruzarem no mesmo tick, decide a distância.
   */
  function checarFimVS() {
    if (estado !== 'vsCorrendo') return;
    const hFim = mundo.acabou || mundo.tick >= mundo.config.maxTicks;
    const bFim = mundoBot.acabou || mundoBot.tick >= mundoBot.config.maxTicks;
    if (!hFim && !bFim) return;

    const dH = mundo.distancia;
    const dB = mundoBot.distancia;
    if (modoCampanha) {
      registrarRoundCampanha(dH, dB);
      return;
    }
    if (Math.abs(dH - dB) < 1) {
      tocar('vitoria');
      finalizarVS(t('empate'), 2); // empate: bônus do 2º
    } else if (dH > dB) {
      tocar('vitoria');
      finalizarVS(t('voceVenceu'), 1);
    } else {
      tocar('game-over');
      finalizarVS(t('botVenceu'), 2);
    }
  }

  // ---------- Campanha (F6c): placar melhor-de-3 (bot × bot) ----------
  let campAutoAte = performance.now() + 1500; // 1º round também auto-começa
  let campFf = false; // ⏩ acelera o duelo (8×) p/ não esperar 3 corridas

  /** Fecha o duelo da campanha e avisa o main (que credita a recompensa). */
  function encerrarDueloCampanha(venceu, cancelado = false) {
    camp.encerrado = true;
    camp.venceu = venceu;
    camp.cancelado = Boolean(cancelado);
    estado = 'vsFim';
    vsMensagem = cancelado
      ? t('campanhaCancelado')
      : venceu
        ? t('campanhaVitoria').replace('{n}', String(camp.nivel))
        : t('campanhaDerrota').replace('{n}', String(camp.nivel));
    if (!cancelado) {
      tocar(venceu ? 'vitoria' : 'game-over');
      registrarRecordHumano();
    }
    if (!camp.notificado) {
      camp.notificado = true;
      opcoes.aoFimCampanha?.({ nivel: camp.nivel, venceu, cancelado: Boolean(cancelado) });
    }
  }

  /**
   * Um round (seed) terminou: pontua, avança para a próxima seed ou encerra o
   * duelo. Empate por seed não pontua ninguém; se após as 3 seeds ninguém fez
   * 2, leva quem tem mais rounds (igualdade = nível NÃO vencido).
   */
  function registrarRoundCampanha(dH, dB) {
    if (Math.abs(dH - dB) < 1) {
      // empate na seed: ninguém pontua
    } else if (dH > dB) {
      camp.placar.voce++;
      tocar('vitoria');
    } else {
      camp.placar.bot++;
      tocar('game-over');
    }
    camp.indice++;

    if (camp.placar.voce >= 2) return encerrarDueloCampanha(true);
    if (camp.placar.bot >= 2) return encerrarDueloCampanha(false);
    if (camp.indice >= camp.seeds.length) {
      return encerrarDueloCampanha(camp.placar.voce > camp.placar.bot);
    }
    // próxima seed: pausa curta mostrando o placar e auto-começa (bot × bot)
    reiniciarVS(camp.seeds[camp.indice]);
    estado = 'vsPreparando';
    campAutoAte = performance.now() + 1500;
  }

  /** Botão "Voltar": cancela o duelo sem registrar derrota nem recompensa. */
  function cancelarCampanha() {
    if (!modoCampanha || !camp || camp.encerrado) return false;
    encerrarDueloCampanha(false, true);
    return true;
  }

  /**
   * Fecha a corrida VS. `posicao` é a do JOGADOR na corrida (1 ou 2) —
   * alimenta o bônus de posição da economia (§5.1.1).
   */
  function finalizarVS(msg, posicao) {
    vsMensagem = msg;
    estado = 'vsFim';
    registrarRecordHumano(); // fecha a aposta do recorde
    finalizarEpisodio({ tipo: 'corrida', moedas: mundo.moedasPegadas, segundos: mundo.tick / 60, posicao });
  }

  /** Banner central do VS (string vazia = nada). Na campanha mostra o placar. */
  function mensagemVS() {
    if (modoCampanha && camp && !camp.encerrado && estado === 'vsPreparando') {
      return (
        `${t('campanhaRound')} ${Math.min(camp.indice + 1, camp.seeds.length)}/${camp.seeds.length} · ` +
        `${t('campanhaPlacar')} ${camp.placar.voce}×${camp.placar.bot} · ${t('campanhaProximoRound')}`
      );
    }
    if (estado === 'vsPreparando') return t('espacoCorrida');
    if (estado === 'vsFim') return vsMensagem;
    return '';
  }

  // ---------- loop com passo lógico fixo (60 Hz) ----------
  let ultimoTempo = performance.now();
  let acumulador = 0;
  let pausado = false; // debug: congela a simulação (o desenho continua)
  let rodando = true; // debug: permite encerrar o loop
  const DT = 1 / JOGO.ticksPorSegundo;

  /** Ação que o input humano pede agora (pular tem prioridade sobre agachar). */
  function acaoAtual() {
    if (input.pular) return ACAO.PULAR;
    if (input.agachar) return ACAO.AGACHAR;
    return ACAO.NADA;
  }

  /**
   * Um tick lógico do modo solo. Extraído do loop para o debug dar passo a
   * passo EXATAMENTE o mesmo tick da simulação normal.
   */
  function tickJogando(acao) {
    const noChaoAntes = mundo.dino.noChao;
    const pulosAntes = mundo.dino.pulos;
    passo(mundo, acao);
    // SFX: pulo/2º pulo pelo contador de pulos; eventos do passo (moeda, itens...)
    if (mundo.dino.pulos > pulosAntes) tocar(mundo.dino.pulos >= 2 ? 'pulo-duplo' : 'pulo');
    for (const nome of drenarEventos(mundo)) tocar(nome);

    // contagem de ticks no ar para animação
    if (!mundo.dino.noChao) ticksNoAr++;
    else ticksNoAr = 0;

    // partícula ao pousar (saiu do ar e voltou ao chão)
    if (!noChaoAntes && mundo.dino.noChao) {
      tocar('pouso');
      criarParticulas(mundo.dino.x + MUNDO.dinoLargura / 2, MUNDO.chaoY, 4);
    }

    if (mundo.acabou && mundo.venceu) {
      // modo chefe: vida do sapo zerou
      tocar('vitoria');
      estado = 'venceu';
      registrarRecordHumano();
      finalizarEpisodio({ tipo: 'solo', moedas: mundo.moedasPegadas, segundos: mundo.tick / 60, venceu: true });
      return false;
    }
    // devorado: deixa a animação da língua tocar ANTES do GAME OVER
    if (
      mundo.chefao?.devorado &&
      mundo.tick - mundo.chefao.fimTick < CHEFE.devorarAnimTicks
    ) {
      return true;
    }
    if (!mundo.vivo) {
      // devorado já tocou o growl da língua; o jingle triste vem depois
      if (!mundo.chefao?.devorado) tocar('game-over');
      estado = 'morreu';
      registrarRecordHumano();
      finalizarEpisodio({ tipo: 'solo', moedas: mundo.moedasPegadas, segundos: mundo.tick / 60, venceu: false });
      return false;
    }
    return true;
  }

  /** Um tick lógico do VS: lado A (humano OU bot do jogador na campanha) + bot B. */
  function tickVS() {
    // lado A: na campanha bot×bot quem dirige é o executor do bot escolhido;
    // no VS normal é o input humano.
    if (!mundo.acabou) {
      let acao;
      if (executorA) {
        lerSensores(mundo, bufA);
        acao = escolherAcao(executorA(bufA));
      } else {
        acao = acaoAtual();
      }
      const noChaoAntes = mundo.dino.noChao;
      const pulosAntes = mundo.dino.pulos;
      passo(mundo, acao);
      if (mundo.dino.pulos > pulosAntes) tocar(mundo.dino.pulos >= 2 ? 'pulo-duplo' : 'pulo');
      for (const nome of drenarEventos(mundo)) tocar(nome);
      if (!noChaoAntes && mundo.dino.noChao) {
        tocar('pouso');
        criarParticulas(mundo.dino.x + MUNDO.dinoLargura / 2, MUNDO.chaoY, 4);
      }
    }
    // bot: mesma régua (1 tick por tick lógico)
    passoBot();
    checarFimVS();
  }

  /** Avança exatamente 1 tick do modo atual (debug: pausa + step). */
  function avancarUmTick() {
    if (estado === 'jogando') {
      tickJogando(acaoAtual());
      passoWatch();
    } else if (estado === 'vsCorrendo') tickVS();
  }

  function loop(tempo) {
    // clamp: aba escondida/ voltou do sleep não pode gerar uma rajada de
    // centenas de ticks de uma vez (mataria o dino ao voltar)
    const delta = Math.min((tempo - ultimoTempo) / 1000, 0.25);
    ultimoTempo = tempo;
    // pausado no debug: zera o acumulador (senão o retorno vem com rajada)
    if (pausado) acumulador = 0;
    else if (estado === 'jogando' || estado === 'vsCorrendo') acumulador += delta * (modoCampanha && campFf ? 8 : 1);
    else acumulador = 0;

    // campanha bot×bot: o próximo round começa sozinho após a pausa do placar
    if (modoCampanha && estado === 'vsPreparando' && performance.now() >= campAutoAte) {
      estado = 'vsCorrendo';
    }

    if (estado === 'jogando') {
      const acao = acaoAtual();
      while (acumulador >= DT) {
        acumulador -= DT;
        if (!tickJogando(acao)) break;
        passoWatch();
      }
    } else if (estado === 'vsCorrendo') {
      while (acumulador >= DT && estado === 'vsCorrendo') {
        acumulador -= DT;
        tickVS();
      }
    }

    atualizarParticulas(delta);
    atualizarNuvens(delta);

    if (modoVS) {
      // A câmera segue SEMPRE o jogador (nunca o bot): o bot vira um "fantasma"
      // deslocado pela diferença de progresso + um PiP no canto.
      const diferenca = mundoBot.distancia - mundo.distancia;
      const deslocBot = Math.max(-30, Math.min(620, diferenca));
      const dinoExtra = {
        dino: mundoBot.dino,
        mundo: mundoBot,
        cor: COR_BOT,
        deslocX: deslocBot,
      };

      const pontosAtual = Math.floor(mundo.distancia / 10) + mundo.moedasPegadas * PONTUACAO.bonusMoeda;
      const info = {
        pontos: pontosAtual,
        semHud: true, // estatísticas e placar moram no painel HTML lateral
        recorde,
        estado,
        cor: cosmeticos.cor,
        nick: cosmeticos.nick,
        mensagem: mensagemVS(),
        vs: {
          humanoPx: Math.floor(mundo.distancia),
          botPx: Math.floor(mundoBot.distancia),
          meta: CORRIDA.metaPx,
        },
        boost: {
          disponivel: podeBoost(),
          ativo: mundo.tick - ultimoBoostTick < CORRIDA.boostTicks,
          moedas: mundo.moedasPegadas,
          custo: CORRIDA.boostMoedas,
        },
        campanha: camp
          ? {
              nivel: camp.nivel,
              placarVoce: camp.placar.voce,
              placarBot: camp.placar.bot,
              round: Math.min(camp.indice + 1, camp.seeds.length),
              total: camp.seeds.length,
            }
          : null,
        pip: { mundo: mundoBot },
      };
      desenhar(mundo, info, 0, particulas, nuvens, dinoExtra);
      if (renderPip) renderPip.desenharPipExterno(mundoBot);
      atualizarPainel(pontosAtual);
    } else {
      // frame de animação: no chão = 0; no ar = alterna 0/1
      // (legado: o render atual anima por mundo.tick; mantido por compat)
      const frame = mundo.dino.noChao ? 0 : (Math.floor(ticksNoAr / ANIMACAO.dino.ticksPorFrame) % 2);

      const pontosAtual = Math.floor(mundo.distancia / 10) + mundo.moedasPegadas * PONTUACAO.bonusMoeda;
      desenhar(mundo, {
        pontos: pontosAtual,
        semHud: true, // estatísticas moram no painel HTML lateral
        recorde,
        estado,
        cor: cosmeticos.cor,
        nick: cosmeticos.nick,
        mensagem: modoChefe && estado === 'venceu' ? t('chefeDerrotado') : undefined,
      }, frame, particulas, nuvens);
      if (renderWatchPip && mundoWatch) renderWatchPip.desenharPipExterno(mundoWatch);
      atualizarPainel(pontosAtual);
    }

    if (rodando) requestAnimationFrame(loop);
  }

  // Depuração (mesmo precedente do window.__treino da F3): estado do modo VS
  // de fora — testes de navegador sem adivinhar pelo placar.
  window.__jogo = () => ({
    estado,
    agachado: mundo.dino.agachado,
    tempo: formatarTempo(mundo.tick),
    vsMensagem,
    tickHumano: mundo.tick,
    tickBot: mundoBot ? mundoBot.tick : null,
    humanoPx: Math.floor(mundo.distancia),
    botPx: mundoBot ? Math.floor(mundoBot.distancia) : null,
    acabouHumano: mundo.acabou,
    acabouBot: mundoBot ? mundoBot.acabou : null,
    escudo: mundo.escudo !== null,
    ima: mundo.ima !== null,
    chefeVida: mundo.chefao ? mundo.chefao.vida : null,
    chefeBatidas: mundo.chefao ? mundo.chefao.batidas : null,
    pontos: Math.floor(mundo.distancia / 10) + mundo.moedasPegadas * PONTUACAO.bonusMoeda,
  });

  // ---------- handle da tela de depuração (debug.html) ----------
  // Métodos para mexer no jogo por fora (o main-debug.js liga nos controles).
  const debug = {
    /** Congela/descongela a simulação (o desenho continua). */
    pausar(valor) {
      pausado = valor ?? !pausado;
      return pausado;
    },
    pausado: () => pausado,
    /** Avança exatamente 1 tick lógico (usar pausado para ver o efeito). */
    step: () => avancarUmTick(),
    /** Sobe o teto e a base de velocidade do jogador (e do bot, no VS). */
    velocidade(px) {
      mundo.config.velocidadeMaxima = px;
      mundo.velocidadeBase = px;
      if (mundoBot) {
        mundoBot.config.velocidadeMaxima = px;
        mundoBot.velocidadeBase = px;
      }
    },
    /** Só o bot (debug de duelo da campanha: deixa o round terminar rápido). */
    velocidadeBot(px) {
      if (!mundoBot) return false;
      mundoBot.config.velocidadeMaxima = px;
      mundoBot.velocidadeBase = px;
      mundoBot.velocidade = px;
      return true;
    },
    moedas(n) {
      mundo.moedasPegadas = n;
      if (mundoBot) mundoBot.moedasPegadas = n;
    },
    invulneravel(ligado) {
      mundo.gracioso = ligado ? 1e9 : 0;
    },
    cicloFixo(v) {
      mundo.cicloFixo = v;
      if (mundoBot) mundoBot.cicloFixo = v;
    },
    pulosInfinitos(ligado) {
      mundo.pulosInfinitos = ligado;
      if (mundoBot) mundoBot.pulosInfinitos = ligado;
    },
    /** Dá (ou tira) o escudo na hora, para ver a bolha sem esperar o sorteio. */
    escudo(ligado) {
      for (const m of [mundo, mundoBot]) {
        if (!m) continue;
        m.escudo = ligado ? { desdeTick: m.tick } : null;
        m.escudoPopTick = -1;
      }
    },
    /** Dá (ou tira) o ímã na hora (8 s, atraindo moedas). */
    ima(ligado) {
      for (const m of [mundo, mundoBot]) {
        if (!m) continue;
        m.ima = ligado ? { desdeTick: m.tick } : null;
      }
    },
    forcarProximo(tipo) {
      mundo.forcarProximo = tipo;
      if (mundoBot) mundoBot.forcarProximo = tipo;
    },
    limparPista() {
      mundo.obstaculos = [];
      if (mundoBot) mundoBot.obstaculos = [];
    },
    /** Troca o genoma do bot no meio da corrida. Só no modo VS. */
    trocarBot(json) {
      if (!executorBot) return false;
      genomaBot = deJson(json);
      executorBot = criarExecutor(genomaBot);
      return true;
    },
    temBot: () => executorBot !== null,
    temWatch: () => executorWatch !== null,
    /** Campanha: cancela o duelo (sem derrota registrada, sem recompensa). */
    cancelarCampanha,
    /** Campanha: liga/desliga o ⏩ (8×) do duelo bot×bot. */
    campanhaFf(ligado) {
      campFf = ligado !== false;
      return campFf;
    },
    /**
     * Campanha: começa UM duelo novo num nível. `botJson` troca o bot do
     * jogador (slot/casa) e `trocarBot` antes troca o NPC. Re-sorteia as 3
     * seeds, zera o placar e auto-começa após a pausa do placar.
     */
    novoDueloCampanha(nivel, botJson) {
      if (!modoVS) return false;
      if (botJson) {
        try {
          executorA = criarExecutor(deJson(botJson));
        } catch (e) {
          console.warn(`Bot do jogador inválido: ${e.message}`);
          return false;
        }
      }
      modoCampanha = true;
      camp = {
        nivel: Number(nivel) || 1,
        seeds: Array.from({ length: CAMPANHA.sementesPorNivel }, () => Math.floor(Math.random() * 1e9) + 1),
        indice: 0,
        placar: { voce: 0, bot: 0 },
        encerrado: false,
        venceu: false,
        notificado: false,
        cancelado: false,
      };
      reiniciarVS(camp.seeds[0]);
      aplicarHandicapBot();
      estado = 'vsPreparando';
      campAutoAte = performance.now() + 1500;
      vsMensagem = '';
      return true;
    },
    /** Campanha: snapshot do duelo p/ UI/debug (null fora da campanha). */
    campanhaEstado: () =>
      camp
        ? {
            nivel: camp.nivel,
            seeds: [...camp.seeds],
            indice: camp.indice,
            placar: { ...camp.placar },
            encerrado: camp.encerrado,
            venceu: camp.venceu,
            estado,
          }
        : null,
    /** Botão BOOST dedicado (mobile): usa o boost sem passar pelo ↓↓↓/gesto. */
    usarBoost() {
      tentarBoost();
    },
    /** Liga/desliga o gesto "segurar = agachar, soltar = pula" (config do jogador). */
    gestoToque(ligado) {
      gestoToque = ligado !== false;
      if (!gestoToque && dedoPointerId !== null) {
        dedoPointerId = null;
        input.agachar = false;
      }
      return gestoToque;
    },
    matar() {
      mundo.vivo = false;
    },
    reiniciar() {
      if (modoVS) reiniciarVS();
      else reiniciar();
    },
    /** Estado ao vivo para o inspetor (sensores do bot, ação escolhida...). */
    info() {
      const alvoBot = mundoBot ?? mundo;
      const sensores = new Float64Array(SENSORES.quantidade);
      lerSensores(alvoBot, sensores);
      const acaoBot = mundoBot && executorBot ? escolherAcao(executorBot(sensores)) : null;
      const prox = proximoObstaculo(mundo);
      return {
        estado,
        pausado,
        tick: mundo.tick,
        tickBot: mundoBot ? mundoBot.tick : null,
        distancia: Math.floor(mundo.distancia),
        distanciaBot: mundoBot ? Math.floor(mundoBot.distancia) : null,
        velocidade: Math.floor(mundo.velocidade),
        moedas: mundo.moedasPegadas,
        escudo: mundo.escudo !== null,
        ima: mundo.ima !== null,
        imaRestante: mundo.ima
          ? Number(
              Math.max(
                0,
                IMA.duracaoSegundos * JOGO.ticksPorSegundo - (mundo.tick - mundo.ima.desdeTick),
              ) / JOGO.ticksPorSegundo,
            ).toFixed(1)
          : null,
        dinoY: Math.round(mundo.dino.y),
        noChao: mundo.dino.noChao,
        pulos: mundo.dino.pulos,
        modo: mundo.modo,
        ciclo: mundo.ciclo.noite ? 'noite' : 'dia',
        proximo: prox ? { tipo: prox.tipo, x: Math.round(prox.x), altura: prox.altura } : null,
        sensores: Array.from(sensores, (v) => Number(v.toFixed(3))),
        acaoBot,
        bot: mundoBot
          ? { y: Math.round(mundoBot.dino.y), noChao: mundoBot.dino.noChao, moedas: mundoBot.moedasPegadas }
          : null,
      };
    },
    parar() {
      rodando = false;
    },
  };
  // O handle mutante (moedas ∞, invulnerável...) só vai para o window com
  // ?debug na URL: a tela debug.html já recebe o retorno de criarJogoHumano,
  // e visitante do site publicado não precisa (nem deve) ter esse poder.
  if (new URLSearchParams(window.location.search).has('debug')) {
    window.__jogoDebug = debug;
  }

  requestAnimationFrame(loop);
  return debug;
}

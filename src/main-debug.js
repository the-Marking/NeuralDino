// src/main-debug.js
// Entrada da tela de depuração (debug.html): controles ao vivo no JOGO e no
// TREINO. Nada aqui é regra de jogo: só lê o estado e chama o handle de debug
// que o jogo/motor expõem (window.__jogoDebug / window.__debugTreino).

import { criarJogoHumano } from './jogo.js';
import { criarMotorTreino } from './core/treino.js';
import { criarRender } from './render.js';

const params = new URLSearchParams(location.search);
const modoVS = params.get('modo') !== 'solo'; // padrão: VS (existe um bot)
const seedBruta = params.get('seed');
const seed = seedBruta !== null && Number.isFinite(Number(seedBruta)) ? Number(seedBruta) : undefined;

const el = (id) => document.getElementById(id);

/** Busca e valida um genoma pelo caminho (o "ID" é o nome do arquivo). */
async function carregarGenoma(caminho) {
  const resposta = await fetch(caminho);
  if (!resposta.ok) throw new Error(`HTTP ${resposta.status} em ${caminho}`);
  return resposta.json();
}

// ---------------------------------------------------------------------------
// Jogo
// ---------------------------------------------------------------------------
async function iniciarJogo() {
  el('modo-atual').textContent = modoVS ? '· VS (você + bot)' : '· solo';
  el('link-modo').textContent = modoVS ? 'trocar para solo' : 'trocar para VS';
  el('link-modo').href = modoVS ? 'debug.html?modo=solo' : 'debug.html';

  let vs = null;
  if (modoVS) {
    try {
      vs = await carregarGenoma(params.get('genoma') || el('genoma-bot').value);
    } catch (e) {
      console.warn(`Genoma do bot não carregou: ${e.message} — seguindo sem VS.`);
    }
  }

  const jogo = await criarJogoHumano(el('tela-jogo'), { seed, vs, pipCanvas: el('pip') });

  // ---------- ajustes do jogador (ao vivo) ----------
  el('vel').addEventListener('input', () => {
    el('vel-out').textContent = el('vel').value;
    jogo.velocidade(Number(el('vel').value));
  });
  el('moedas').addEventListener('input', () => jogo.moedas(Math.max(0, Number(el('moedas').value) || 0)));
  el('invulneravel').addEventListener('change', () => jogo.invulneravel(el('invulneravel').checked));
  el('ciclo').addEventListener('change', () => {
    const v = el('ciclo').value;
    jogo.cicloFixo(v === 'auto' ? null : Number(v));
  });
  el('pulos-infinitos').addEventListener('change', () => jogo.pulosInfinitos(el('pulos-infinitos').checked));
  el('escudo').addEventListener('change', () => jogo.escudo(el('escudo').checked));
  el('ima').addEventListener('change', () => jogo.ima(el('ima').checked));

  // ---------- próximo obstáculo ----------
  el('forcar').addEventListener('click', () => jogo.forcarProximo(el('tipo-proximo').value));
  el('limpar').addEventListener('click', () => jogo.limparPista());

  // ---------- pausa + step ----------
  el('pausar').addEventListener('click', () => {
    const pausado = jogo.pausar();
    el('pausar').textContent = pausado ? '▶ Retomar' : '⏸ Pausar';
  });
  el('step').addEventListener('click', () => jogo.step());

  // ---------- bot por ID (arquivo do genoma) ----------
  async function aplicarBot() {
    if (!jogo.temBot()) {
      el('bot-status').textContent = 'Modo solo: sem bot. Abra debug.html (sem ?modo=solo) para o VS.';
      return;
    }
    const caminho = el('genoma-livre').value.trim() || el('genoma-bot').value;
    try {
      jogo.trocarBot(await carregarGenoma(caminho));
      el('bot-status').textContent = `bot atual: ${caminho}`;
    } catch (e) {
      el('bot-status').textContent = `falhou: ${e.message}`;
    }
  }
  el('aplicar-bot').addEventListener('click', aplicarBot);
  el('bot-status').textContent = modoVS
    ? `bot atual: ${params.get('genoma') || el('genoma-bot').value}`
    : 'Modo solo: sem bot.';

  // ---------- ações ----------
  el('matar').addEventListener('click', () => jogo.matar());
  el('reiniciar').addEventListener('click', () => jogo.reiniciar());

  // ---------- inspetor ao vivo ----------
  const rotulosSensores = ['distância', 'largura', 'altura', 'velocidade', 'tipo', 'no ar'];
  const nomesAcao = ['nada', 'pular', 'agachar'];
  setInterval(() => {
    const i = jogo.info();
    const linhas = [
      `estado      ${i.estado}${i.pausado ? '  (pausado)' : ''}`,
      `tick        ${i.tick}${i.tickBot !== null ? `  (bot ${i.tickBot})` : ''}`,
      `distância   ${i.distancia}px${i.distanciaBot !== null ? `  (bot ${i.distanciaBot}px)` : ''}`,
      `velocidade  ${i.velocidade} px/s`,
      `moedas      ${i.moedas}`,
      `escudo      ${i.escudo ? 'ATIVO (1 batida)' : '—'}`,
      `ímã         ${i.ima ? `ATIVO (${i.imaRestante}s)` : '—'}`,
      `dino        y=${i.dinoY}  ${i.noChao ? 'chão' : 'ar'}  pulos=${i.pulos}  ${i.modo}`,
      `ciclo       ${i.ciclo}`,
      `próximo     ${i.proximo ? `${i.proximo.tipo} x=${i.proximo.x} alt=${i.proximo.altura}` : '—'}`,
      '',
      'sensores (bot)',
      ...rotulosSensores.map((r, k) => `  ${k} ${r.padEnd(10)} ${i.sensores[k]}`),
      `ação do bot ${i.acaoBot !== null ? nomesAcao[i.acaoBot] : '—'}`,
    ];
    el('inspetor').textContent = linhas.join('\n');
  }, 200);
}

// ---------------------------------------------------------------------------
// Treino (motor headless + render da população)
// ---------------------------------------------------------------------------
async function iniciarTreino() {
  const render = criarRender(el('tela-treino'), 1);
  await render.carregar();

  let motor = null;
  let rodando = true;
  let velocidade = 1;
  let acumulador = 0;
  let ultimo = performance.now();
  const DT = 1 / 60;
  const seedBase = 1;

  function novoMotor(corrida) {
    motor = criarMotorTreino({ seedBase, corrida });
    acumulador = 0;
    desenhar();
    atualizar();
  }

  /** 1 tick de todos os indivíduos; fecha a geração quando ela acaba. */
  function umTick() {
    if (motor.avancarTick()) motor.fecharGeracao();
  }

  function desenhar() {
    render.desenharTreino(motor.mundoRepresentativo(), motor.individuos, {
      geracao: motor.geracao,
      vivos: motor.vivos(),
      recorde: Number.isFinite(motor.recorde.fitness) ? Math.round(motor.recorde.fitness) : 0,
      lider: motor.lider(),
    });
  }

  function atualizar() {
    const linha = motor.historico[motor.historico.length - 1];
    el('tr-inspetor').textContent = [
      `geração    ${motor.geracao}`,
      `vivos      ${motor.vivos()}/${motor.individuos.length}`,
      `tick       ${motor.tick}`,
      `recorde    ${Number.isFinite(motor.recorde.fitness) ? motor.recorde.fitness.toFixed(1) : '—'}  (geração ${motor.recorde.geracao})`,
      linha
        ? `última ger melhor ${linha.melhor.toFixed(1)} · média ${linha.media.toFixed(1)} · mediana ${linha.mediana.toFixed(1)}`
        : 'última ger —',
      `modo       ${motor.individuos[0]?.mundo.config.corrida ? 'corrida' : 'clássico'}`,
      `velocidade ${velocidade}×${rodando ? '' : '  (pausado)'}`,
    ].join('\n');
  }

  function frame(agora) {
    const delta = Math.min((agora - ultimo) / 1000, 0.25);
    ultimo = agora;
    if (rodando) {
      acumulador += delta * velocidade;
      let passos = 0;
      while (acumulador >= DT && passos < 5000) {
        acumulador -= DT;
        passos++;
        umTick();
      }
      desenhar();
      atualizar();
    }
    requestAnimationFrame(frame);
  }

  // ---------- controles ----------
  el('tr-pausar').addEventListener('click', () => {
    rodando = !rodando;
    el('tr-pausar').textContent = rodando ? '⏸ Pausar' : '▶ Retomar';
    atualizar();
  });
  el('tr-step').addEventListener('click', () => {
    umTick();
    desenhar();
    atualizar();
  });
  el('tr-geracao').addEventListener('click', () => {
    let guarda = 0;
    while (!motor.avancarTick() && guarda++ < 100000) {
      /* roda a geração inteira */
    }
    motor.fecharGeracao();
    desenhar();
    atualizar();
  });
  el('tr-vel').addEventListener('input', () => {
    velocidade = Number(el('tr-vel').value);
    el('tr-vel-out').textContent = `${velocidade}×`;
    atualizar();
  });
  el('tr-corrida').addEventListener('change', () => novoMotor(el('tr-corrida').checked));
  el('tr-reiniciar').addEventListener('click', () => novoMotor(el('tr-corrida').checked));

  novoMotor(false);
  requestAnimationFrame(frame);
  // exposto para inspeção pelo console
  window.__debugTreino = { motor: () => motor };
}

iniciarJogo().catch((e) => console.error(e));
iniciarTreino().catch((e) => console.error(e));

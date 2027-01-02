// src/main.js
// Ponto de entrada do navegador — casca do jogo em jogar.html (a home é o
// index.html, F6d):
//   jogar.html                    => aba Jogar (F1, jogo humano)
//   jogar.html?vs                 => aba Você × Bot (corrida contra o
//                                    Legend of Speed, genomas/legend-of-speed.json)
//   jogar.html?aba=treino         => aba Treino ao vivo (F3)
//   jogar.html?aba=campanha       => aba Campanha (F6c — ESQUELETO: escada de
//                                    níveis; o duelo melhor de 3 é do chat do modo)
//   jogar.html?vs&seed=7          => mesmo curso sempre (reprodutível)
//   jogar.html?vs&genoma=x.json   => bot vindo de outro arquivo de genoma
//   jogar.html?seed=7             => F1 com curso fixo
//
// As abas são navegação normal (recarrega a página): cada modo carrega só o
// motor dele. Assim o loop do jogo e o do treino nunca disputam o Espaço,
// e o treino não fica rodando escondido enquanto você joga.

import { aplicarTextosEstaticos, instalarBotaoIdioma, instalarMenuIdioma, t } from './idioma.js';
import { CAMPANHA } from './config.js';
import { instalarBotaoSom } from './audio.js';
import { instalarAbaDuelos } from './duelo-ui.js';
import {
  carregarPerfil,
  salvarPerfil,
  recompensaSolo,
  recompensaCorrida,
  registrarVitoriaCampanha,
  progressoCampanha,
  nivelAtualCampanha,
  nivelVencido,
  cosmeticoEquipado,
} from './core/perfil.js';

const params = new URLSearchParams(window.location.search);

// seed numérica => curso fixo; ausente/inválida => curso novo por corrida
const bruto = params.get('seed');
const seed = bruto !== null && Number.isFinite(Number(bruto)) ? Number(bruto) : undefined;

// VS liga com ?vs ou com ?genoma (apontar um genoma já implica querer o bot).
// O bot padrão NÃO é mais um Legend embutido: é o 1º bot dos slots do jogador.
// Os Legends (legend-of-speed/beasts) ficam só para ?debug — não vão no dist.
const querVS = params.has('vs') || params.has('genoma');
const urlGenoma = params.get('genoma'); // genoma explícito por URL (dev/VS)
// Modo chefe perseguidor (sapo atrás do dino): ?chefe, humano ou treinando bots
const querChefe = params.has('chefe');

// idioma do site (PT/EN): aplica os textos estáticos e liga o botão de troca
aplicarTextosEstaticos();
instalarBotaoIdioma(); // home/legado: botão simples (na jogar.html quem manda é o dropdown)
instalarMenuIdioma();
instalarBotaoSom();

// ?debug liga o handle mutante (moedas ∞, invulnerável…): sessão de teste não
// gera moedas de verdade (regra da F6a — "debug e treino não geram moedas").
const modoDebug = params.has('debug');
const modoTreino = params.get('aba') === 'treino';
const modoCampanha = params.get('aba') === 'campanha';
const modoDuelos = params.get('aba') === 'duelos';
const modo = modoTreino
  ? 'treino'
  : modoCampanha
    ? 'campanha'
    : modoDuelos
      ? 'duelos'
      : querVS
        ? 'vs'
        : querChefe
          ? 'chefe'
          : 'solo';
document.body.dataset.modo = modo;

// marca a aba atual (acessibilidade: tela leitora anuncia "página atual")
for (const aba of document.querySelectorAll('[data-aba]')) {
  if (aba.dataset.aba === modo) aba.setAttribute('aria-current', 'page');
  else aba.removeAttribute('aria-current');
}

// ---------------------------------------------------------------------------
// Switch Solo × Com bots (cabeçalho novo, 31/12/2026): as abas ficam
// agrupadas em duas fileiras no HTML (#abas-solo / #abas-bots). O grupo
// atual é deduzido do modo pela URL; trocar de grupo navega para a primeira
// aba dele (a casca é multipágina por decisão do projeto — ver topo).
// ---------------------------------------------------------------------------
const GRUPOS_MODO = {
  solo: { modos: ['solo', 'vs', 'chefe'], primeiraUrl: 'jogar.html' },
  bots: { modos: ['treino', 'campanha', 'duelos'], primeiraUrl: 'jogar.html?aba=treino' },
};
const grupoAtual = GRUPOS_MODO.bots.modos.includes(modo) ? 'bots' : 'solo';

function sincronizarSwitchGrupo(grupo) {
  document.getElementById('abas-solo').hidden = grupo !== 'solo';
  document.getElementById('abas-bots').hidden = grupo !== 'bots';
  for (const g of ['solo', 'bots']) {
    const botao = document.getElementById(`grupo-${g}`);
    if (botao) botao.setAttribute('aria-pressed', String(g === grupo));
  }
}
sincronizarSwitchGrupo(grupoAtual);
for (const g of ['solo', 'bots']) {
  document.getElementById(`grupo-${g}`)?.addEventListener('click', () => {
    // clicar no grupo já ativo não recarrega a página à toa
    if (g === grupoAtual) return;
    window.location.href = GRUPOS_MODO[g].primeiraUrl;
  });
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
  const perfil = carregarPerfil();
  const texto =
    ganhoRecente > 0 ? `${perfil.moedas} (+${ganhoRecente})` : String(perfil.moedas);
  // painel lateral (dentro do jogo) e chip do cabeçalho novo
  const el = document.getElementById('stat-carteira');
  if (el) el.textContent = texto;
  const elTopo = document.getElementById('topo-carteira');
  if (elTopo) elTopo.textContent = String(perfil.moedas);
}

/** Chip de perfil do cabeçalho: avatar equipado ou inicial do nome + cor estável. */
function inicializarChipPerfil() {
  const chip = document.getElementById('topo-perfil');
  if (!chip) return;
  const perfil = carregarPerfil();
  const nome = perfil.nome?.trim() || '';
  const avatar = cosmeticoEquipado(perfil, 'avatar');
  chip.textContent = avatar ? avatar.valor : (nome[0] ?? '?').toUpperCase();
  let soma = 0;
  for (const ch of nome || '?') soma += ch.charCodeAt(0);
  chip.style.background = `hsl(${soma % 360} 60% 45%)`;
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

/**
 * Genoma do oponente do VS: (1) ?genoma= explícito; (2) o 1º bot dos slots do
 * jogador; (3) só em ?debug, o Legend of Speed da casa. Sem nenhum, volta null
 * e o jogo cai no solo (com aviso), porque os Legends não vão no dist.
 */
async function resolverGenomaVs() {
  if (urlGenoma) {
    try {
      const r = await fetch(urlGenoma);
      if (r.ok) return await r.json();
      console.warn(`?genoma= não carregou (${urlGenoma}): HTTP ${r.status}`);
    } catch (e) {
      console.warn(`?genoma= falhou (${urlGenoma}): ${e.message}`);
    }
  }
  const slot = carregarPerfil().slots.find((s) => s?.genoma);
  if (slot) return slot.genoma;
  if (modoDebug) {
    try {
      const r = await fetch('genomas/legend-of-speed.json');
      if (r.ok) return await r.json();
    } catch {
      // debug sem legend: segue sem bot
    }
  }
  console.info('VS sem bot: salve um bot num slot (aba Treino) ou use ?genoma=. Indo para o modo solo.');
  return null;
}

/** Popula o seletor de bot do VS com os bots salvos nos slots do perfil. */
function montarSeletorBots(handleJogo) {
  const seletor = document.getElementById('seletor-bot');
  if (!seletor) return;
  const linha = seletor.closest('.seletor-bot');
  const perfil = carregarPerfil();
  let tem = false;
  for (const [i, slot] of perfil.slots.entries()) {
    if (!slot) continue;
    tem = true;
    const opcao = document.createElement('option');
    opcao.value = String(i);
    opcao.textContent = `${slot.nome} (${t('slotRotulo')} ${i + 1})`;
    seletor.appendChild(opcao);
  }
  // sem bots próprios não há o que trocar (nem no solo): esconde a linha
  if (linha) linha.hidden = !tem;
  if (!tem || !handleJogo?.temBot?.()) return;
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
  // assist do Legend of Beasts é ferramenta de DEBUG (não shipped no dist)
  if (querChefe && !querVS && modoDebug) {
    try {
      const r = await fetch('genomas/legend-of-beasts.json');
      if (r.ok) watchdog = await r.json();
    } catch {
      // sem o Legend of Beasts o modo chefe segue humano, sem assist
    }
  }

  let vs = null;
  if (querVS) {
    vs = await resolverGenomaVs();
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

/**
 * Aba Campanha (F6c): escada de NPCs pré-treinados (genomas/campanha/nivel-N.json),
 * duelo melhor de 3 reusando o motor do VS, progresso e recompensa (+20/nível,
 * 1x) no perfil. Perder ou desistir volta pra escada sem pagar nada.
 */
let jogoCampanha = null; // handle do jogo criado no 1º duelo (reuse nos seguintes)
let ultimoResultadoCampanha = null;

async function buscarNpc(nivel) {
  try {
    const r = await fetch(`genomas/campanha/nivel-${nivel}.json`);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } catch (e) {
    console.warn(`NPC do nível ${nivel} não carregou: ${e.message}`);
    return null;
  }
}

/** Fim de duelo: credita +20 uma vez se venceu e volta pra escada. */
function fimDueloCampanha({ nivel, venceu, cancelado }) {
  ultimoResultadoCampanha = { nivel, venceu, cancelado: Boolean(cancelado) };
  if (venceu) {
    const perfil = carregarPerfil();
    const r = registrarVitoriaCampanha(perfil, nivel);
    salvarPerfil(perfil);
    if (r.ok) atualizarCarteira(r.recompensa);
  }
  // cancelou: volta quase na hora; perdeu/venceu: deixa o banner respirar
  setTimeout(
    () => {
      document.getElementById('secao-jogo').hidden = true;
      document.getElementById('secao-campanha').hidden = false;
      document.body.dataset.campanha = '0';
      renderizarEscada();
    },
    cancelado ? 500 : 2200,
  );
}

/** Opções do seletor: bots dos slots do jogador (+ casa só em ?debug). */
function popularSeletorBotCampanha() {
  const sel = document.getElementById('campanha-bot');
  if (!sel) return;
  const perfil = carregarPerfil();
  const atual = sel.value;
  sel.innerHTML = '';
  let temSlot = false;
  for (const [i, slot] of perfil.slots.entries()) {
    if (!slot?.genoma) continue;
    temSlot = true;
    const op = document.createElement('option');
    op.value = `slot:${i}`;
    op.textContent = `${slot.nome} (${t('slotRotulo')} ${i + 1})`;
    sel.appendChild(op);
  }
  // o Legend da casa é só ferramenta de debug (não vai no dist)
  if (modoDebug) {
    const opCasa = document.createElement('option');
    opCasa.value = 'casa';
    opCasa.textContent = t('campanhaCasaBot');
    sel.appendChild(opCasa);
  }
  sel.disabled = !temSlot && !modoDebug;
  // default: o primeiro bot do jogador; sem bots (e sem debug) fica vazio
  sel.value = atual && [...sel.options].some((o) => o.value === atual) ? atual : (temSlot ? `slot:0` : modoDebug ? 'casa' : '');
}

/** Resolve o JSON do bot escolhido no seletor (slot do perfil; casa só debug). */
async function jsonDoBotEscolhido() {
  const sel = document.getElementById('campanha-bot');
  const valor = sel?.value || '';
  if (valor === 'casa') {
    if (!modoDebug) return null;
    try {
      const r = await fetch('genomas/legend-of-speed.json');
      return r.ok ? await r.json() : null;
    } catch {
      return null;
    }
  }
  if (!valor.startsWith('slot:')) return null;
  const i = Number(valor.split(':')[1]);
  return carregarPerfil().slots[i]?.genoma ?? null;
}

/** Abre o duelo do nível: esconde a escada, mostra o jogo, (re)usa o handle. */
async function abrirDuelo(nivel) {
  const aviso = document.getElementById('campanha-aviso');
  const botJson = await jsonDoBotEscolhido();
  if (!botJson) {
    if (aviso) {
      aviso.hidden = false;
      aviso.textContent = t('campanhaSemBot');
    }
    return;
  }
  const json = await buscarNpc(nivel);
  if (!json) {
    if (aviso) {
      aviso.hidden = false;
      aviso.textContent = `NPC do nível ${nivel} indisponível.`;
    }
    return;
  }
  if (aviso) aviso.hidden = true;
  document.getElementById('secao-campanha').hidden = true;
  document.getElementById('secao-jogo').hidden = false;
  document.body.dataset.modo = 'vs'; // o duelo é uma corrida você × bot
  document.body.dataset.campanha = '1';

  const gestoToque = localStorage.getItem('dino-ia-gesto-toque') === '1';
  if (!jogoCampanha) {
    const { criarJogoHumano } = await import('./jogo.js');
    jogoCampanha = await criarJogoHumano(document.getElementById('tela-jogo'), {
      campanha: { nivel, genoma: json, botJson },
      pipCanvas: document.getElementById('pip'),
      gestoToque,
      aoFimCampanha: fimDueloCampanha,
    });
    ligarBotoesDeToque(jogoCampanha);
  } else {
    jogoCampanha.trocarBot(json); // NPC do nível
    jogoCampanha.novoDueloCampanha(nivel, botJson); // bot do jogador + seeds novas
  }
}

/** Monta a escada a partir do perfil: vencidos ✓, atual ▶ clicável, resto 🔒. */
function renderizarEscada() {
  const perfil = carregarPerfil();
  popularSeletorBotCampanha();
  const lista = document.getElementById('campanha-niveis');
  const atual = nivelAtualCampanha(perfil);
  lista.innerHTML = '';
  for (let n = 1; n <= CAMPANHA.niveis; n++) {
    const li = document.createElement('li');
    const vencido = nivelVencido(perfil, n);
    const ehAtual = n === atual;
    li.className = 'campanha-nivel' + (ehAtual ? ' atual' : '');
    const icone = vencido ? '✓' : ehAtual ? '▶' : '🔒';
    li.textContent = `${icone} ${t('campanhaNivel')} ${n} · 🪙 ${CAMPANHA.recompensa}`;
    if (vencido) li.textContent += ` · ${t('campanhaVencido')}`;
    else if (ehAtual) li.textContent += ` · ${t('campanhaClique')}`;
    else li.textContent += ` · ${t('campanhaTravado')}`;
    if (ehAtual) {
      const botao = document.createElement('button');
      botao.type = 'button';
      botao.textContent = t('campanhaClique');
      botao.addEventListener('click', () => abrirDuelo(n));
      li.appendChild(botao);
      li.tabIndex = 0;
      li.addEventListener('click', () => abrirDuelo(n));
      li.addEventListener('keydown', (e) => {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          abrirDuelo(n);
        }
      });
    }
    lista.appendChild(li);
  }
  const progresso = document.getElementById('campanha-progresso');
  if (progresso) {
    progresso.textContent =
      atual === null
        ? `${t('campanhaProgresso')}: ${CAMPANHA.niveis}/${CAMPANHA.niveis} · ${t('campanhaCompleta')}`
        : `${t('campanhaProgresso')}: ${progressoCampanha(perfil)}/${CAMPANHA.niveis}`;
  }
}

async function iniciarDuelos() {
  document.getElementById('secao-jogo').hidden = true;
  document.getElementById('secao-duelos').hidden = false;
  instalarAbaDuelos();
  console.log('Dino IA — F7b: duelos ranqueados na nuvem. Liste rivais ou gere um link de desafio.');
}

async function iniciarCampanha() {
  document.getElementById('secao-jogo').hidden = true;
  document.getElementById('secao-campanha').hidden = false;
  document.body.dataset.campanha = '0';
  renderizarEscada();

  document.getElementById('campanha-desistir')?.addEventListener('click', () => {
    jogoCampanha?.cancelarCampanha();
  });
  const ff = document.getElementById('campanha-ff');
  ff?.addEventListener('click', () => {
    if (!jogoCampanha) return;
    const ligado = ff.classList.toggle('ativo');
    jogoCampanha.campanhaFf(ligado);
  });

  // depuração/verificação (console do navegador)
  window.__campanha = () => ({
    niveis: CAMPANHA.niveis,
    recompensa: CAMPANHA.recompensa,
    sementesPorNivel: CAMPANHA.sementesPorNivel,
    progresso: progressoCampanha(carregarPerfil()),
    nivelAtual: nivelAtualCampanha(carregarPerfil()),
    vencidos: carregarPerfil().campanha?.vencidos ?? [],
    ultimoResultado: ultimoResultadoCampanha,
    emDuelo: Boolean(jogoCampanha?.campanhaEstado()),
  });
  console.log('Dino IA — F6c: Campanha. Clique no nível atual para duelar (melhor de 3).');
}

// cabeçalho novo: moedas e perfil valem em qualquer aba (inclusive treino/campanha)
atualizarCarteira();
inicializarChipPerfil();

(modoTreino
  ? iniciarTreino()
  : modoCampanha
    ? iniciarCampanha()
    : modoDuelos
      ? iniciarDuelos()
      : iniciarJogo()
).catch((e) => console.error(e));

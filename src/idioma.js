// src/idioma.js
// Textos visíveis do site em PT/EN. O idioma escolhido fica no localStorage
// ('dino-ia-idioma'); sem preferência vale o idioma do navegador (en → EN,
// qualquer outro → PT). Trocar de idioma recarrega a página de propósito:
// assim jogo, treino e painéis renascem já no idioma novo, sem string velha
// ficando em lugar nenhum. Identificadores/comentários seguem em português
// (regra do projeto) — aqui só mora o texto que o jogador lê.

const CHAVE_IDIOMA = 'dino-ia-idioma';

const TEXTOS = {
  pt: {
    tituloPagina: 'Dino IA — a rede que aprende a jogar',
    metaDescricao: 'Dino IA — uma rede neural que aprende sozinha a jogar o jogo do dinossauro. Jogue você mesmo, desafie o bot ou assista à evolução ao vivo.',
    tagline: 'Uma rede neural que aprendeu sozinha a jogar o jogo do dinossauro — jogue você mesmo, desafie o bot dourado ou assista à evolução ao vivo.',
    navModos: 'Modos do Dino IA',
    abaJogar: 'Jogar',
    abaVs: 'Você × Bot',
    abaChefe: 'Chefão',
    abaTreino: 'Treino ao vivo',
    trocarIdioma: 'Trocar idioma',
    secaoJogo: 'Jogo',
    secaoTreino: 'Treino ao vivo',
    canvasJogo: 'Jogo do dino',
    canvasTreino: 'População de dinos treinando',
    lateral: 'Bot e estatísticas',
    botAoVivo: 'Bot — ao vivo',
    watchAoVivo: 'Legend of Beasts — ao vivo',
    tempoCorrida: 'Tempo de corrida',
    visaoBot: 'Visão do bot',
    legendaCronometro: 'o relógio para quando você cai',
    voceInicial: 'Você: 0',
    estatisticas: 'Estatísticas',
    rotDistancia: 'Distância',
    rotPontos: 'Pontos',
    rotRecorde: 'Recorde',
    rotObstaculos: 'Obstáculos',
    rotMoedas: 'Moedas',
    rotEscudo: 'Escudo',
    rotIma: 'Ímã',
    rotVidaChefe: 'Vida do chefão',
    rotBatidas: 'Batidas',
    rotVelocidade: 'Velocidade',
    rotCiclo: 'Ciclo',
    rotCaverna: 'Caverna',
    teclasHtml: '<kbd>Espaço</kbd> ou <kbd>↑</kbd> pular · <kbd>↓</kbd> ou <kbd>Shift</kbd> agachar · <kbd>↓</kbd> no ar = mergulhar\n          <span class="so-teclado-fisico">· se o teclado não responder, clique na tela do jogo antes</span>\n          <span class="so-vs">· <kbd>↓</kbd><kbd>↓</kbd><kbd>↓</kbd> em sequência = <b>boost</b> (custa 15 moedas)</span>\n          <span class="so-toque-info">· no toque: segure na tela para agachar (no ar, mergulhar) e solte para pular — toque rápido no ar = 2º pulo</span>',
    botoesToque: 'Botões de toque',
    toquePular: '▲ Pular',
    toqueAgachar: '▼ Agachar',
    gestoToque: 'Gesto na tela: segurar agacha (no ar, mergulha) · soltar pula',
    boostBarra: 'BOOST',
    alternarControlesBotoes: 'Usar botões',
    alternarControlesGestual: 'Usar gestual',
    cartaoSoloHtml: '<b>Como joga:</b> aperte o espaço para começar. Cactos pedem pulo, pássaros pedem agachar — e os buracos? Pule por cima deles. Alguns buracos escondem uma caverna cheia de moedas. O escudo azul absorve uma batida; o ímã vermelho atrai moedas por 8 s. O recorde fica salvo no navegador.',
    cartaoVsHtml: '<b>Como joga:</b> você (cinza) e o bot dourado (Legend of Speed) correm no mesmo curso até 65.000 px. Moedas e cavernas aceleram; bater num obstáculo só desacelera — ninguém morre. O escudo azul absorve uma batida; o ímã vermelho atrai moedas, mas uma batida com ele custa metade das moedas. Apertar <kbd>Espaço</kbd> começa a corrida e pede revanche. Com 15 moedas, <kbd>↓</kbd><kbd>↓</kbd><kbd>↓</kbd> em sequência dispara o boost (no celular, o botão ⚡ Boost).',
    cartaoChefeHtml: '<b>Como joga:</b> um sapo gigante está atrás de você. Bater em obstáculo não mata na hora — mas deixa ele mais perto, e na <b>5ª batida ele te devora</b>. Pegue pedras, latas, caixas e troncos no caminho: encostar já arremessa no chefão, tirando vida dele (100 no total) e empurrando ele para trás. Abaixo de 50 de vida ele enfurece e avança mais rápido. Zere a vida dele para vencer.',
    pausarRotulo: 'Pausar',
    continuarRotulo: 'Continuar',
    velSimples: 'velocidade:',
    turboTitulo: 'Pula o desenho e roda o máximo de ticks possível por frame',
    modoTitulo: 'Alterna entre treino clássico (sobreviver), corrida (65k px) e chefe (sapo perseguidor)',
    modoClassicoRotulo: 'Modo: clássico',
    modoCorridaRotulo: 'Modo: corrida',
    modoChefeRotulo: 'Modo: chefe',
    fecharGeracao: 'Fechar geração agora',
    assistirCampeao: 'Assistir o campeão',
    voltarPopulacao: 'Voltar à população',
    novoTreino: 'Novo treino',
    aptidaoTitulo: 'Aptidão por geração — melhor / média / mediana',
    cerebroTitulo: 'Cérebro — pesos e ativações ao vivo',
    canvasGrafico: 'Gráfico de aptidão',
    canvasRede: 'Rede neural',
    cartaoTreinoHtml: 'Cada cor é um indivíduo da população; o triângulo dourado marca o líder. Os obstáculos são idênticos para todos — comparação justa, mesma seed. Aperte <kbd>Espaço</kbd> para pausar. O <b>Turbo</b> pula o desenho e treina no máximo que o navegador aguentar.',
    rodapeHtml: 'Bot padrão: <a href="genomas/legend-of-speed.json" download>Legend of Speed (JSON)</a> ·\n      curso fixo: <a href="jogar.html?vs&amp;seed=7">corrida com seed 7</a> ·\n      genoma próprio: <code>?vs&amp;genoma=caminho.json</code>',
    // textos gerados em JS (jogo / treino-ui / painel / render)
    cicloDia: 'dia',
    cicloNoite: 'NOITE',
    saindoCaverna: 'saindo',
    umBatida: '1 batida',
    vocePlacar: 'Você: ',
    voceMaiusc: 'VOCÊ',
    botMaiusc: 'BOT',
    boostAtivo: 'BOOST ATIVO!',
    empate: 'EMPATE! (ESPAÇO para revanche)',
    voceVenceu: 'VOCÊ VENCEU! (ESPAÇO para revanche)',
    botVenceu: 'BOT VENCEU! (ESPAÇO para revanche)',
    espacoCorrida: 'ESPAÇO para começar a corrida',
    chefeDerrotado: 'CHEFÃO DERROTADO! ESPAÇO para jogar de novo',
    geracaoRotulo: 'Geração',
    geracaoMinuscula: 'geração',
    vivosRotulo: 'Vivos',
    melhorGeracao: 'Melhor da geração',
    recordeRotulo: 'Recorde',
    cerebroCampeao: 'CÉREBRO DO CAMPEÃO',
    cerebroLider: 'CÉREBRO DO LÍDER',
    obstAbrev: 'obst',
    pausado: 'PAUSADO (espaço)',
    aguardandoGeracao: 'aguardando a 1ª geração…',
    rotMelhor: 'melhor',
    rotMedia: 'média',
    rotMediana: 'mediana',
    semDados: 'sem dados',
    sensorDist: 'dist',
    sensorLarg: 'larg',
    sensorAlt: 'alt',
    sensorVel: 'vel',
    sensorTipo: 'tipo',
    sensorAr: 'ar',
    sensorChefe: 'chefe',
    saidaNada: 'nada',
    saidaPular: 'pular',
    saidaAgachar: 'agachar',
    hudDistancia: 'Distância: ',
    hudPontos: 'Pontos: ',
    hudObstaculos: 'Obstáculos: ',
    hudMoedas: 'Moedas: ',
    hudChefao: 'Chefão: ',
    hudBatidas: 'Batidas: ',
    hudCaverna: 'Caverna: ',
    furioso: 'FURIOSO!',
    espacoReiniciar: 'ESPACO para reiniciar',
    espacoComecar: 'ESPACO para começar',
    chegou: 'CHEGOU!',
    progressoLider: 'LÍDER',
    progressoCampeao: 'CAMPEÃO',
    // F6a: economia (carteira, treino pago, slots)
    rotCarteira: 'Carteira',
    rotBotCorrida: 'Bot da corrida',
    botPadrao: 'Legend of Speed (padrão)',
    slotRotulo: 'Slot',
    setupTreinoTitulo: 'Treino pago — 1 moeda por geração',
    rotOrigem: 'População inicial',
    origemNova: 'Aleatória (do zero)',
    rotPopulacao: 'População',
    ajudaPopulacao: 'Quantos dinos competem por geração. Mais dinos = evolução mais rápida (mas mais lenta de rodar). 200 é um bom equilíbrio.',
    rotTaxaMutacao: 'Taxa de mutação (%)',
    ajudaTaxaMutacao: 'Chance de cada peso mudar ao nascer um filho (ou um clone do bot). Baixa = ajustes finos; alta = exploração, pode piorar o que já funciona.',
    rotSigma: 'Sigma da mutação',
    ajudaSigma: 'Tamanho médio da mudança quando um peso muta. Sigma pequeno = ajustes delicados; grande = saltos grandes no "cérebro".',
    rotBloco: 'Bloco de gerações',
    rotCusto: 'Custo',
    comecarTreino: 'Começar treino',
    continuarTreino: 'Continuar o treino atual (já pago)',
    estenderTreino: 'Estender treino (+bloco)',
    boasVindasTreino: 'Treino de boas-vindas — 5 gerações grátis',
    salvarCampeaoTitulo: 'Salvar campeão num slot',
    rotNomeBot: 'Nome do bot',
    rotSlotDestino: 'Slot de destino',
    salvarSlotBotao: 'Salvar',
    substituirRotulo: 'substituir',
    slotLivreRotulo: 'livre',
    slotSalvoAviso: 'Salvo no slot',
    rotOrcamento: 'Bloco',
    slotVazioErro: 'Slot vazio ou removido — escolha a origem de novo.',
    // F6d: página inicial (estrutura; visual final no chat de UI/publicação)
    abaInicio: 'Início',
    heroJogar: '▶ Jogar agora',
    heroTreinar: 'Treinar meu bot',
    modosTitulo: 'Modos de jogo',
    cardSoloDesc: 'O clássico: pule cactos, agache dos pássaros e junte moedas.',
    cardVsDesc: 'Corrida até 65.000 px contra o bot dourado — ou contra um bot dos seus slots.',
    cardChefeDesc: 'Um sapo gigante atrás de você. Arremesse objetos nele antes que ele devore você.',
    cardTreinoDesc: 'Veja a evolução ao vivo (1 moeda por geração; comece com 5 gerações grátis).',
    emBreve: 'em breve',
    cardCampanhaDesc: 'Enfrente NPCs pré-treinados em dificuldade crescente. (F6c)',
    cardDueloDesc: 'Desafie um amigo por link, melhor de 3, com pontuação permanente. (F7)',
    comoFuncionaTitulo: 'Como funciona',
    passo1Titulo: '1 · Sensores',
    passo1Texto: 'A rede não vê pixels: ela lê distância, altura e tipo do próximo obstáculo.',
    passo2Titulo: '2 · Rede neural',
    passo2Texto: 'Uma redezinha 7→8→3 decide pular, agachar ou não fazer nada — a cada tick.',
    passo3Titulo: '3 · Evolução',
    passo3Texto: 'O algoritmo genético cruza os melhores e muta os pesos. Quem sobrevive, ensina.',
    rankingTitulo: 'Top ranking',
    rankingVazio: 'O ranking chega na F7, quando os duelos rodarem no servidor. Por enquanto, treine seu bot e desafie os amigos no VS.',
    perfilTitulo: 'Seu perfil',
    rotNomeJogador: 'Nome',
    salvarNome: 'Salvar nome',
    exportarPerfil: 'Exportar perfil (JSON)',
    importarPerfil: 'Importar perfil',
    perfilAvisoImportado: 'Perfil importado.',
    perfilAvisoErro: 'Arquivo inválido — nada foi alterado.',
    nenhumBot: 'Nenhum bot salvo ainda — treine o primeiro na aba Treino.',
  },
  en: {
    tituloPagina: 'Dino IA — the network that learns to play',
    metaDescricao: 'Dino IA — a neural network that teaches itself to play the dinosaur game. Play it yourself, challenge the bot, or watch evolution live.',
    tagline: 'A neural network that taught itself to play the dinosaur game — play it yourself, challenge the golden bot, or watch evolution live.',
    navModos: 'Dino IA modes',
    abaJogar: 'Play',
    abaVs: 'You × Bot',
    abaChefe: 'Boss',
    abaTreino: 'Live training',
    trocarIdioma: 'Switch language',
    secaoJogo: 'Game',
    secaoTreino: 'Live training',
    canvasJogo: 'Dino game',
    canvasTreino: 'Population of dinos training',
    lateral: 'Bot and statistics',
    botAoVivo: 'Bot — live',
    watchAoVivo: 'Legend of Beasts — live',
    tempoCorrida: 'Race time',
    visaoBot: "Bot's view",
    legendaCronometro: 'the clock stops when you fall',
    voceInicial: 'You: 0',
    estatisticas: 'Statistics',
    rotDistancia: 'Distance',
    rotPontos: 'Score',
    rotRecorde: 'Record',
    rotObstaculos: 'Obstacles',
    rotMoedas: 'Coins',
    rotEscudo: 'Shield',
    rotIma: 'Magnet',
    rotVidaChefe: 'Boss health',
    rotBatidas: 'Hits taken',
    rotVelocidade: 'Speed',
    rotCiclo: 'Cycle',
    rotCaverna: 'Cave',
    teclasHtml: '<kbd>Space</kbd> or <kbd>↑</kbd> to jump · <kbd>↓</kbd> or <kbd>Shift</kbd> to duck · <kbd>↓</kbd> in mid-air = dive\n          <span class="so-teclado-fisico">· if the keyboard doesn\'t respond, click the game screen first</span>\n          <span class="so-vs">· <kbd>↓</kbd><kbd>↓</kbd><kbd>↓</kbd> in a row = <b>boost</b> (costs 15 coins)</span>\n          <span class="so-toque-info">· on touch: hold the screen to duck (in mid-air, dive) and release to jump — quick tap in mid-air = 2nd jump</span>',
    botoesToque: 'Touch buttons',
    toquePular: '▲ Jump',
    toqueAgachar: '▼ Duck',
    gestoToque: 'Touch gesture: hold to duck (in mid-air, dive) · release to jump',
    boostBarra: 'BOOST',
    alternarControlesBotoes: 'Use buttons',
    alternarControlesGestual: 'Use gesture',
    cartaoSoloHtml: '<b>How to play:</b> press space to start. Cacti call for a jump, birds call for a duck — and the holes? Jump over them. Some holes hide a cave full of coins. The blue shield absorbs one hit; the red magnet attracts coins for 8 s. Your record is saved in the browser.',
    cartaoVsHtml: '<b>How to play:</b> you (gray) and the golden bot (Legend of Speed) race the same course up to 65,000 px. Coins and caves speed you up; hitting an obstacle only slows you down — nobody dies. The blue shield absorbs one hit; the red magnet attracts coins, but a hit while holding it costs half your coins. Pressing <kbd>Space</kbd> starts the race and calls a rematch. With 15 coins, <kbd>↓</kbd><kbd>↓</kbd><kbd>↓</kbd> in a row fires the boost (on mobile, the ⚡ Boost button).',
    cartaoChefeHtml: '<b>How to play:</b> a giant frog is right behind you. Hitting an obstacle doesn\'t kill you on the spot — but it brings it closer, and on the <b>5th hit it devours you</b>. Grab rocks, cans, crates and logs along the way: touching one hurls it at the boss, draining its health (100 total) and pushing it back. Below 50 health it flies into a rage and charges faster. Drain its health to win.',
    pausarRotulo: 'Pause',
    continuarRotulo: 'Resume',
    velSimples: 'speed:',
    turboTitulo: 'Skips drawing and runs as many ticks per frame as possible',
    modoTitulo: 'Switches between classic training (survive), race (65k px) and boss (chasing frog)',
    modoClassicoRotulo: 'Mode: classic',
    modoCorridaRotulo: 'Mode: race',
    modoChefeRotulo: 'Mode: boss',
    fecharGeracao: 'Close generation now',
    assistirCampeao: 'Watch the champion',
    voltarPopulacao: 'Back to population',
    novoTreino: 'New training',
    aptidaoTitulo: 'Fitness per generation — best / average / median',
    cerebroTitulo: 'Brain — live weights and activations',
    canvasGrafico: 'Fitness chart',
    canvasRede: 'Neural network',
    cartaoTreinoHtml: 'Each color is one individual in the population; the golden triangle marks the leader. Obstacles are identical for everyone — a fair comparison, same seed. Press <kbd>Space</kbd> to pause. <b>Turbo</b> skips drawing and trains as fast as the browser can go.',
    rodapeHtml: 'Default bot: <a href="genomas/legend-of-speed.json" download>Legend of Speed (JSON)</a> ·\n      fixed course: <a href="jogar.html?vs&amp;seed=7">race with seed 7</a> ·\n      your own genome: <code>?vs&amp;genoma=path.json</code>',
    cicloDia: 'day',
    cicloNoite: 'NIGHT',
    saindoCaverna: 'exiting',
    umBatida: '1 hit',
    vocePlacar: 'You: ',
    voceMaiusc: 'YOU',
    botMaiusc: 'BOT',
    boostAtivo: 'BOOST ACTIVE!',
    empate: 'DRAW! (SPACE for rematch)',
    voceVenceu: 'YOU WIN! (SPACE for rematch)',
    botVenceu: 'BOT WINS! (SPACE for rematch)',
    espacoCorrida: 'SPACE to start the race',
    chefeDerrotado: 'BOSS DEFEATED! SPACE to play again',
    geracaoRotulo: 'Generation',
    geracaoMinuscula: 'generation',
    vivosRotulo: 'Alive',
    melhorGeracao: 'Best of generation',
    recordeRotulo: 'Record',
    cerebroCampeao: "CHAMPION'S BRAIN",
    cerebroLider: "LEADER'S BRAIN",
    obstAbrev: 'obst',
    pausado: 'PAUSED (space)',
    aguardandoGeracao: 'waiting for generation 1…',
    rotMelhor: 'best',
    rotMedia: 'average',
    rotMediana: 'median',
    semDados: 'no data',
    sensorDist: 'dist',
    sensorLarg: 'width',
    sensorAlt: 'height',
    sensorVel: 'speed',
    sensorTipo: 'type',
    sensorAr: 'air',
    sensorChefe: 'boss',
    saidaNada: 'none',
    saidaPular: 'jump',
    saidaAgachar: 'duck',
    hudDistancia: 'Distance: ',
    hudPontos: 'Score: ',
    hudObstaculos: 'Obstacles: ',
    hudMoedas: 'Coins: ',
    hudChefao: 'Boss: ',
    hudBatidas: 'Hits: ',
    hudCaverna: 'Cave: ',
    furioso: 'FURIOUS!',
    espacoReiniciar: 'SPACE to restart',
    espacoComecar: 'SPACE to start',
    chegou: 'FINISH!',
    progressoLider: 'LEADER',
    progressoCampeao: 'CHAMPION',
    // F6a: economy (wallet, paid training, slots)
    rotCarteira: 'Wallet',
    rotBotCorrida: 'Racing bot',
    botPadrao: 'Legend of Speed (default)',
    slotRotulo: 'Slot',
    setupTreinoTitulo: 'Paid training — 1 coin per generation',
    rotOrigem: 'Starting population',
    origemNova: 'Random (from scratch)',
    rotPopulacao: 'Population',
    ajudaPopulacao: 'How many dinos compete each generation. More dinos = faster evolution (but slower to run). 200 is a good balance.',
    rotTaxaMutacao: 'Mutation rate (%)',
    ajudaTaxaMutacao: 'Chance of each weight changing when a child (or a clone of the bot) is born. Low = fine-tuning; high = exploration, may worsen what already works.',
    rotSigma: 'Mutation sigma',
    ajudaSigma: 'Average size of the change when a weight mutates. Small sigma = gentle tweaks; large = big jumps in the "brain".',
    rotBloco: 'Generation block',
    rotCusto: 'Cost',
    comecarTreino: 'Start training',
    continuarTreino: 'Continue current training (already paid)',
    estenderTreino: 'Extend training (+block)',
    boasVindasTreino: 'Welcome training — 5 free generations',
    salvarCampeaoTitulo: 'Save champion to a slot',
    rotNomeBot: 'Bot name',
    rotSlotDestino: 'Destination slot',
    salvarSlotBotao: 'Save',
    substituirRotulo: 'replace',
    slotLivreRotulo: 'free',
    slotSalvoAviso: 'Saved to slot',
    rotOrcamento: 'Block',
    slotVazioErro: 'Empty or removed slot — pick the origin again.',
    // F6d: home page (structure; final visuals in the UI/publishing chat)
    abaInicio: 'Home',
    heroJogar: '▶ Play now',
    heroTreinar: 'Train my bot',
    modosTitulo: 'Game modes',
    cardSoloDesc: 'The classic: jump cacti, duck under birds and grab coins.',
    cardVsDesc: 'Race to 65,000 px against the golden bot — or one from your slots.',
    cardChefeDesc: 'A giant frog is right behind you. Hurl objects at it before it devours you.',
    cardTreinoDesc: 'Watch evolution live (1 coin per generation; start with 5 free generations).',
    emBreve: 'coming soon',
    cardCampanhaDesc: 'Face pre-trained NPCs in rising difficulty. (F6c)',
    cardDueloDesc: 'Challenge a friend by link, best of 3, permanent score. (F7)',
    comoFuncionaTitulo: 'How it works',
    passo1Titulo: '1 · Sensors',
    passo1Texto: 'The network does not see pixels: it reads distance, height and type of the next obstacle.',
    passo2Titulo: '2 · Neural network',
    passo2Texto: 'A tiny 7→8→3 network decides to jump, duck or do nothing — every tick.',
    passo3Titulo: '3 · Evolution',
    passo3Texto: 'The genetic algorithm crosses the best and mutates the weights. Survivors teach.',
    rankingTitulo: 'Top ranking',
    rankingVazio: 'The ranking arrives in F7, when duels run on the server. For now, train your bot and challenge friends in VS.',
    perfilTitulo: 'Your profile',
    rotNomeJogador: 'Name',
    salvarNome: 'Save name',
    exportarPerfil: 'Export profile (JSON)',
    importarPerfil: 'Import profile',
    perfilAvisoImportado: 'Profile imported.',
    perfilAvisoErro: 'Invalid file — nothing changed.',
    nenhumBot: 'No bot saved yet — train your first one in the Training tab.',
  },
};

let idiomaEmCache = null;

/** Idioma atual: preferência salva; senão o do navegador (en → EN, resto → PT). */
export function idiomaAtual() {
  if (idiomaEmCache) return idiomaEmCache;
  let salvo = null;
  try {
    salvo = typeof localStorage !== 'undefined' ? localStorage.getItem(CHAVE_IDIOMA) : null;
  } catch {
    salvo = null; // localStorage bloqueado: segue com o idioma do navegador
  }
  if (salvo === 'pt' || salvo === 'en') idiomaEmCache = salvo;
  else {
    const navegador = typeof navigator !== 'undefined' ? String(navigator.language || '') : '';
    idiomaEmCache = navegador.toLowerCase().startsWith('en') ? 'en' : 'pt';
  }
  return idiomaEmCache;
}

/** Texto da chave no idioma atual (fallback: PT, depois a própria chave). */
export function t(chave) {
  const idioma = idiomaAtual();
  return TEXTOS[idioma][chave] ?? TEXTOS.pt[chave] ?? chave;
}

/** Grava a preferência e devolve o idioma novo (o chamador recarrega a página). */
export function definirIdioma(idioma) {
  idiomaEmCache = idioma === 'en' ? 'en' : 'pt';
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(CHAVE_IDIOMA, idiomaEmCache);
  } catch {
    // sem localStorage a preferência vale só nesta visita
  }
  return idiomaEmCache;
}

/**
 * Aplica os textos estáticos do HTML (data-i18n / data-i18n-html /
 * data-i18n-aria / data-i18n-title), o <title>, as metas e o rótulo do
 * botão de idioma (que mostra o OUTRO idioma, o destino do clique).
 */
export function aplicarTextosEstaticos() {
  if (typeof document === 'undefined') return;
  const idioma = idiomaAtual();
  document.documentElement.lang = idioma === 'pt' ? 'pt-BR' : 'en';
  document.title = t('tituloPagina');
  for (const meta of document.querySelectorAll('meta[name="description"], meta[property="og:description"]')) {
    meta.setAttribute('content', t('metaDescricao'));
  }
  for (const el of document.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of document.querySelectorAll('[data-i18n-html]')) el.innerHTML = t(el.dataset.i18nHtml);
  for (const el of document.querySelectorAll('[data-i18n-aria]')) el.setAttribute('aria-label', t(el.dataset.i18nAria));
  for (const el of document.querySelectorAll('[data-i18n-title]')) el.title = t(el.dataset.i18nTitle);
  const botao = document.getElementById('botao-idioma');
  if (botao) botao.textContent = idioma === 'pt' ? 'English' : 'Português';
}

/** Liga o botão de idioma: alterna a preferência e recarrega a página. */
export function instalarBotaoIdioma() {
  const botao = typeof document !== 'undefined' ? document.getElementById('botao-idioma') : null;
  if (!botao) return;
  botao.addEventListener('click', () => {
    definirIdioma(idiomaAtual() === 'pt' ? 'en' : 'pt');
    window.location.reload();
  });
}

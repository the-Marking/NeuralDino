// testes/ambiente.test.js
// Determinismo + física. Se esses dois falharem, o treino não significa nada.

import test from 'node:test';
import assert from 'node:assert/strict';

import { MUNDO, JOGO, PONTUACAO, CAVERNA, CICLO, CORRIDA, PAREDE, SENSORES } from '../src/config.js';
import { criarSorteio } from '../src/core/sorteio.js';
import { simular } from '../src/core/avaliar.js';
import { criarGenoma } from '../src/core/genoma.js';
import { criarMundo, passo, ACAO, TIPO, fitness, atualizarCiclo, lerSensores } from '../src/core/mundo.js';
import { jogarRoteirizado } from '../src/core/baseline.js';

function mundoVazio(opcoes = {}) {
  const mundo = criarMundo(1, opcoes);
  mundo.obstaculos = [];
  mundo.faltaSpawn = 1e9; // desliga o spawn
  return mundo;
}

test('o sorteio é determinístico (mesma seed, mesma sequência)', () => {
  const a = criarSorteio(42);
  const b = criarSorteio(42);
  for (let i = 0; i < 100; i++) assert.equal(a(), b());

  const c = criarSorteio(43);
  assert.notEqual(criarSorteio(42)(), c());
});

test('mesmo genoma + mesma seed = mesmo resultado', () => {
  const genoma = criarGenoma([6, 8, 3], criarSorteio(7));
  const a = simular(genoma, 99);
  const b = simular(genoma, 99);
  assert.equal(a.fitness, b.fitness);
  assert.equal(a.ticks, b.ticks);
  assert.equal(a.obstaculos, b.obstaculos);
});

test('pulo duplo: toque novo no ar custa 5 moedas e reinicia a subida', () => {
  const mundo = mundoVazio({ puloDuplo: true });
  mundo.moedasPegadas = 12;

  passo(mundo, ACAO.PULAR); // 1º pulo, no chão
  assert.equal(mundo.dino.pulos, 1);

  // segurar o botão não gasta moedas
  for (let i = 0; i < 8; i++) passo(mundo, ACAO.PULAR);
  assert.equal(mundo.moedasPegadas, 12, 'segurar não deve gastar moedas');
  assert.equal(mundo.dino.pulos, 1);

  passo(mundo, ACAO.NADA); // solta
  const vyAntes = mundo.dino.vy;
  passo(mundo, ACAO.PULAR); // toque novo no ar
  assert.equal(mundo.moedasPegadas, 7, 'o pulo duplo custa 5 moedas');
  assert.equal(mundo.dino.pulos, 2);
  assert.ok(mundo.dino.vy > vyAntes, 'o pulo duplo reinicia a subida');

  // não existe 3º pulo
  passo(mundo, ACAO.NADA);
  passo(mundo, ACAO.PULAR);
  assert.equal(mundo.moedasPegadas, 7, 'sem 3º pulo');
});

test('pulo duplo: sem moedas não acontece', () => {
  const mundo = mundoVazio({ puloDuplo: true });
  mundo.moedasPegadas = 0;
  passo(mundo, ACAO.PULAR);
  passo(mundo, ACAO.NADA);
  passo(mundo, ACAO.PULAR);
  assert.equal(mundo.dino.pulos, 1, 'continua com um pulo só');
  assert.equal(mundo.moedasPegadas, 0);
});

test('pulo duplo é opção do mundo: sem ela, um pulo só', () => {
  const mundo = mundoVazio();
  passo(mundo, ACAO.PULAR);
  passo(mundo, ACAO.NADA);
  passo(mundo, ACAO.PULAR);
  assert.equal(mundo.dino.pulos, 1);
});

test('altura do pulo bate com a física (v²/2g)', () => {
  const mundo = mundoVazio();
  passo(mundo, ACAO.PULAR);

  let menorY = mundo.dino.y;
  while (!mundo.dino.noChao && mundo.tick < 200) {
    passo(mundo, ACAO.NADA);
    if (mundo.dino.y < menorY) menorY = mundo.dino.y;
  }

  const altura = MUNDO.chaoY - menorY;
  const esperado = (MUNDO.impulsoPulo ** 2) / (2 * MUNDO.gravidade); // ≈ 100 px
  assert.ok(Math.abs(altura - esperado) < 4, `altura ${altura.toFixed(1)} != ${esperado.toFixed(1)}`);
});

test('não dá para pular duas vezes no ar', () => {
  const mundo = mundoVazio();
  passo(mundo, ACAO.PULAR);
  passo(mundo, ACAO.PULAR);
  const vyDepoisDeDoisPulos = mundo.dino.vy;

  // se o segundo pulo tivesse valido, vy seria igual ao impulso
  assert.ok(vyDepoisDeDoisPulos < MUNDO.impulsoPulo);
});

test('bater no cacto sem pular termina o episódio', () => {
  const mundo = mundoVazio();
  mundo.obstaculos.push({ tipo: 'cacto', x: MUNDO.dinoX + MUNDO.dinoLargura + 4, largura: 17, altura: 35 });

  for (let i = 0; i < 60 && mundo.vivo; i++) passo(mundo, ACAO.NADA);
  assert.equal(mundo.vivo, false);
});

test('pássaro na altura da cabeça: em pé morre, agachado passa', () => {
  const criarPassaro = () => ({
    tipo: TIPO.PASSARO,
    x: MUNDO.dinoX + 4,
    y: JOGO.passaroY,
    largura: JOGO.passaroLargura,
    altura: JOGO.passaroAltura,
  });

  const emPe = mundoVazio();
  emPe.obstaculos.push(criarPassaro());
  passo(emPe, ACAO.NADA);
  assert.equal(emPe.vivo, false, 'o pássaro deveria atingir o dino em pé');

  const agachado = mundoVazio();
  agachado.obstaculos.push(criarPassaro());
  passo(agachado, ACAO.AGACHAR);
  assert.equal(agachado.vivo, true, 'o pássaro deveria passar por cima do dino agachado');
});

test('moeda é coletada quando o dino encosta', () => {
  const mundo = mundoVazio();
  mundo.moedasPegadas = 0;
  mundo.obstaculos.push({
    tipo: TIPO.MOEDA,
    x: MUNDO.dinoX + 4,
    y: MUNDO.chaoY - 40,
    largura: 16,
    altura: 16,
    pegada: false,
  });
  passo(mundo, ACAO.NADA);
  assert.equal(mundo.moedasPegadas, 1, 'o dino deveria coletar a moeda ao encostar');
  // A remoção acontece no loop de movimento do próximo tick (roda antes da colisão)
  passo(mundo, ACAO.NADA);
  const restante = mundo.obstaculos.filter((o) => o.tipo === TIPO.MOEDA);
  assert.equal(restante.length, 0, 'a moeda coletada deve ser removida do mundo');
});

test('moeda coletada soma bônus no fitness', () => {
  const mundo = mundoVazio();
  mundo.obstaculos.push({
    tipo: TIPO.MOEDA,
    x: MUNDO.dinoX + 4,
    y: MUNDO.chaoY - 40,
    largura: 16,
    altura: 16,
    pegada: false,
  });
  const antes = fitness(mundo);
  passo(mundo, ACAO.NADA);
  assert.equal(mundo.moedasPegadas, 1);
  assert.ok(
    fitness(mundo) - antes >= PONTUACAO.bonusMoeda,
    'o fitness deveria subir pelo menos o bônus da moeda',
  );
});

test('cair no buraco leva à caverna (não mata), com 8 moedas, e volta à superfície', () => {
  const mundo = mundoVazio();
  const largura = Math.round(MUNDO.dinoLargura * 1.5); // buraco = 1.5x o dino
  mundo.obstaculos.push({ tipo: TIPO.BURACO, x: MUNDO.dinoX + 100, largura, altura: 0 });

  let ticksAteCair = 0;
  while (!mundo.dino.caindo && ticksAteCair < 300) {
    passo(mundo, ACAO.NADA);
    ticksAteCair++;
  }
  assert.equal(mundo.dino.caindo, true, 'o dino deveria cair dentro do buraco');

  // só cai depois da metade do buraco (o centro do vão passou do centro do dino)
  const b = mundo.obstaculos.find((o) => o.tipo === TIPO.BURACO);
  const centroDino = MUNDO.dinoX + MUNDO.margemColisao + (MUNDO.dinoLargura - 2 * MUNDO.margemColisao) / 2;
  assert.ok(centroDino >= b.x + b.largura / 2, 'deveria cair só depois da metade do buraco');

  let ticks = 0;
  while (mundo.modo !== 'caverna' && ticks < 120) {
    passo(mundo, ACAO.NADA);
    ticks++;
  }
  assert.equal(mundo.modo, 'caverna', 'ao afundar deveria entrar na caverna');
  assert.equal(mundo.vivo, true, 'cair no buraco não deveria matar');
  assert.equal(mundo.dino.y, MUNDO.chaoY + CAVERNA.profundidade);
  assert.ok(ticks >= 5, `a queda deveria durar alguns ticks, durou ${ticks}`);

  const moedas = mundo.obstaculos.filter((o) => o.tipo === TIPO.MOEDA).length;
  assert.equal(moedas, CAVERNA.moedas, `a caverna deveria ter ${CAVERNA.moedas} moedas`);

  // a câmera desce para enquadrar a caverna
  for (let i = 0; i < 20; i++) passo(mundo, ACAO.NADA);
  assert.equal(mundo.cameraY, CAVERNA.deslocCamera, 'a câmera deveria descer na caverna');

  // a rampa fica FIXA: o dino é que corre até ela
  for (let i = 0; i < 100; i++) passo(mundo, ACAO.NADA);
  assert.ok(
    mundo.dino.x > MUNDO.dinoX + 20,
    `o dino deveria correr até a rampa (x=${mundo.dino.x})`,
  );

  let saida = 0;
  while (mundo.modo !== 'superficie' && saida < 600) {
    passo(mundo, ACAO.NADA);
    saida++;
  }
  assert.equal(mundo.modo, 'superficie', 'deveria voltar à superfície');
  assert.equal(mundo.dino.y, MUNDO.chaoY);
  assert.equal(mundo.dino.x, MUNDO.dinoX, 'deveria terminar a subida na posição normal');
  assert.ok(mundo.caverna.fade > 0, 'a saída deveria escurecer a troca de cena');
  assert.equal(mundo.caverna.visivel, false, 'a caverna deveria sumir ao voltar');
  assert.equal(mundo.gracioso, CAVERNA.graciosoTicks, 'deveria sair com invulnerabilidade cheia (3 s)');

  // e a câmera volta para a superfície
  for (let i = 0; i < 20; i++) passo(mundo, ACAO.NADA);
  assert.equal(mundo.cameraY, 0, 'a câmera deveria voltar ao sair da caverna');
});

test('na caverna o pulo não atravessa o teto', () => {
  const mundo = mundoVazio();
  mundo.modo = 'caverna';
  mundo.caverna.visivel = true;
  mundo.caverna.ticksRestantes = 240;
  mundo.dino.y = MUNDO.chaoY + CAVERNA.profundidade;

  passo(mundo, ACAO.PULAR);
  let menorTopo = Infinity;
  for (let i = 0; i < 120; i++) {
    passo(mundo, ACAO.NADA);
    menorTopo = Math.min(menorTopo, mundo.dino.y - MUNDO.dinoAltura);
  }
  assert.ok(
    menorTopo >= MUNDO.chaoY + CAVERNA.teto - 0.001,
    `o dino passou do teto da caverna (topo ${menorTopo.toFixed(1)})`,
  );
});

test('pulando o buraco o dino passa', () => {
  const mundo = mundoVazio();
  mundo.obstaculos.push({ tipo: TIPO.BURACO, x: MUNDO.dinoX + 150, largura: 34, altura: 0 });

  for (let i = 0; i < 200 && mundo.vivo; i++) {
    const b = mundo.obstaculos[0];
    const dist = b ? b.x - (MUNDO.dinoX + MUNDO.dinoLargura) : Infinity;
    const acao = dist < 70 && mundo.dino.noChao ? ACAO.PULAR : ACAO.NADA;
    passo(mundo, acao);
  }
  assert.equal(mundo.vivo, true, 'o pulo deveria passar por cima do buraco');
});

test('o ciclo dia/noite transiciona suavemente (20 s + 20 s)', () => {
  const mundo = criarMundo(1);
  const total = (CICLO.duracaoDiaSegundos + CICLO.duracaoNoiteSegundos) * JOGO.ticksPorSegundo;

  let anterior = 0;
  let maiorSalto = 0;
  let viuDia = false;
  let viuNoite = false;
  for (let tick = 0; tick <= total; tick++) {
    mundo.tick = tick;
    atualizarCiclo(mundo);
    const t = mundo.ciclo.t;
    maiorSalto = Math.max(maiorSalto, Math.abs(t - anterior));
    anterior = t;
    if (t === 1) viuNoite = true;
    if (t === 0 && tick > 60) viuDia = true;
  }

  // transição linear em CICLO.transicaoSegundos: nada de salto brusco 0→1
  const saltoMaximo = 1 / (CICLO.transicaoSegundos * JOGO.ticksPorSegundo) + 0.001;
  assert.ok(maiorSalto <= saltoMaximo, `o ciclo deu um salto de ${maiorSalto.toFixed(3)} por tick`);
  assert.ok(viuDia && viuNoite, 'o ciclo deveria passar pelo dia e pela noite');
});

test('não trava ao sair da caverna mesmo segurando o pulo', () => {
  const mundo = mundoVazio();
  mundo.obstaculos.push({
    tipo: TIPO.BURACO,
    x: MUNDO.dinoX + 100,
    largura: Math.round(MUNDO.dinoLargura * 1.5),
    altura: 0,
  });

  // cai no buraco primeiro; depois segura o pulo o tempo todo (pior caso do bug)
  let entrou = false;
  for (let i = 0; i < 1200 && !(entrou && mundo.modo === 'superficie'); i++) {
    passo(mundo, entrou ? ACAO.PULAR : ACAO.NADA);
    if (mundo.modo === 'caverna') entrou = true;
  }
  assert.equal(entrou, true, 'deveria ter entrado na caverna');
  assert.equal(mundo.modo, 'superficie', 'deveria voltar à superfície');
  assert.equal(mundo.caverna.subindo, 0, 'a subida deveria estar zerada');

  const antes = mundo.distancia;
  passo(mundo, ACAO.NADA);
  assert.ok(mundo.distancia > antes, 'o mundo deveria voltar a rolar depois da caverna');
});

test('buraco-armadilha: respawna à frente do buraco em vez de morrer', () => {
  const mundo = mundoVazio();
  mundo.obstaculos.push({
    tipo: TIPO.BURACO,
    x: MUNDO.dinoX + 100,
    largura: Math.round(MUNDO.dinoLargura * 1.5),
    altura: 0,
    armadilha: true,
  });

  let ticks = 0;
  while (mundo.dino.caindo === false && ticks < 400) {
    passo(mundo, ACAO.NADA);
    ticks++;
  }
  // deixa a queda terminar
  while (mundo.dino.caindo && ticks < 500) {
    passo(mundo, ACAO.NADA);
    ticks++;
  }

  assert.equal(mundo.vivo, true, 'armadilha não deveria matar');
  assert.equal(mundo.dino.y, MUNDO.chaoY, 'deveria voltar para o chão');
  assert.equal(mundo.dino.noChao, true);
  assert.ok(mundo.gracioso > 0, 'deveria reaparecer com invulnerabilidade');
  const b = mundo.obstaculos.find((o) => o.tipo === TIPO.BURACO);
  assert.ok(b && b.x + b.largura <= MUNDO.dinoX, 'o buraco deveria ficar para trás do dino');
});

test('sensor distingue armadilha (0.5) de caverna (0)', () => {
  const buf = new Float64Array(6);
  const tipoDoBuraco = (armadilha) => {
    const mundo = mundoVazio();
    mundo.obstaculos.push({ tipo: TIPO.BURACO, x: MUNDO.dinoX + 200, largura: 66, altura: 0, armadilha });
    lerSensores(mundo, buf);
    return buf[4];
  };
  assert.equal(tipoDoBuraco(true), 0.5, 'armadilha deveria ser 0.5');
  assert.equal(tipoDoBuraco(false), 0, 'caverna deveria ser 0');
});

test('parede alta: o pulo simples bate, o pulo duplo passa', () => {
  const criarMuro = (mundo) => {
    mundo.obstaculos.push({
      tipo: TIPO.PAREDE,
      x: MUNDO.dinoX + 300,
      largura: PAREDE.largura,
      altura: PAREDE.altura,
    });
  };
  const distanciaAteMuro = (mundo) => {
    const o = mundo.obstaculos.find((x) => x.tipo === TIPO.PAREDE);
    return o ? o.x - (mundo.dino.x + MUNDO.dinoLargura) : Infinity;
  };

  // pulo simples: um toque no chão perto do muro, nada no ar
  const simples = mundoVazio({ puloDuplo: true });
  criarMuro(simples);
  for (let i = 0; i < 300 && simples.vivo; i++) {
    passo(simples, distanciaAteMuro(simples) < 60 && simples.dino.noChao ? ACAO.PULAR : ACAO.NADA);
  }
  assert.equal(simples.vivo, false, 'o pulo simples deveria bater no muro');

  // pulo duplo: pula cedo + toque novo no ápice do 1º pulo (com moedas)
  const duplo = mundoVazio({ puloDuplo: true });
  duplo.moedasPegadas = 10; // o 2º pulo custa 5
  criarMuro(duplo);
  let ultima = ACAO.NADA;
  let ticksNoAr = 0;
  for (let i = 0; i < 300 && duplo.vivo; i++) {
    const d = distanciaAteMuro(duplo);
    let acao = ACAO.NADA;
    if (duplo.dino.noChao) {
      ticksNoAr = 0;
      if (d < 0.38 * duplo.velocidade) acao = ACAO.PULAR;
    } else {
      ticksNoAr++;
      if (ticksNoAr >= 16 && duplo.dino.pulos === 1 && d < 80 && ultima !== ACAO.PULAR) acao = ACAO.PULAR;    }
    ultima = acao;
    passo(duplo, acao);
  }
  assert.equal(duplo.vivo, true, 'o pulo duplo deveria passar do muro');
  assert.ok(duplo.obstaculosPassados >= 1, 'o muro deveria ter ficado para trás');
});

test('sensor de altura distingue a parede do cacto', () => {
  const buf = new Float64Array(6);
  const mundo = mundoVazio();

  mundo.obstaculos = [{ tipo: TIPO.PAREDE, x: MUNDO.dinoX + 200, largura: PAREDE.largura, altura: PAREDE.altura }];
  lerSensores(mundo, buf);
  const alturaMuro = buf[2];

  mundo.obstaculos = [{ tipo: TIPO.CACTO, x: MUNDO.dinoX + 200, largura: 56, altura: 65 }];
  lerSensores(mundo, buf);
  const alturaCacto = buf[2];

  assert.ok(Math.abs(alturaMuro - PAREDE.altura / SENSORES.maxAltura) < 1e-9, 'a parede não deveria saturar o sensor');
  assert.ok(
    alturaMuro > alturaCacto + 0.3,
    `muro ${alturaMuro.toFixed(2)} deveria ser bem maior que cacto ${alturaCacto.toFixed(2)}`,
  );
});

test('a parede entra no sorteio de obstáculos', () => {
  let paredes = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const mundo = criarMundo(seed);
    mundo.gracioso = 1e9; // imortal para observar o sorteio sem morrer
    for (let i = 0; i < 3600; i++) {
      passo(mundo, ACAO.NADA);
      for (const o of mundo.obstaculos) if (o.tipo === TIPO.PAREDE) paredes++;
    }
  }
  assert.ok(paredes > 0, 'em 10 episódios de 60 s deveria aparecer parede');
});

test('no jogo, a parede só nasce se o dino tiver moedas para o pulo duplo', () => {
  // Não depende de uma seed específica: roda 60 s com o saldo fixo e conta as
  // paredes únicas que apareceram.
  const contarParedes = (moedas) => {
    const mundo = criarMundo(1, { paredeExigeMoedas: true });
    mundo.gracioso = 1e9; // imortal: só interessa o sorteio
    const vistas = new Set();
    for (let i = 0; i < 3600; i++) {
      mundo.moedasPegadas = moedas; // coleta/gasto não podem mudar o cenário
      passo(mundo, ACAO.NADA);
      for (const o of mundo.obstaculos) if (o.tipo === TIPO.PAREDE) vistas.add(o);
    }
    return vistas.size;
  };
  assert.equal(contarParedes(0), 0, 'sem moedas a parede vira cacto');
  assert.ok(contarParedes(10) > 0, 'com moedas a parede aparece');
});

test('o jogo é ganhável: o jogador roteirizado vai longe', () => {
  const resultado = jogarRoteirizado(1);
  assert.ok(
    resultado.obstaculos >= 15,
    `baseline passou só ${resultado.obstaculos} obstáculos — o jogo está injusto ou a física quebrou`,
  );
});

test('corrida: bater no obstáculo não mata, só desacelera', () => {
  const mundo = criarMundo(1, { corrida: true });
  mundo.obstaculos = [{ tipo: TIPO.CACTO, x: MUNDO.dinoX + 4, largura: 17, altura: 35 }];
  mundo.faltaSpawn = 1e9;

  passo(mundo, ACAO.NADA);
  assert.equal(mundo.vivo, true, 'na corrida bater não mata');
  assert.equal(mundo.impulsos.length, 1, 'deveria ganhar uma penalidade');
  passo(mundo, ACAO.NADA); // o impulso entra na velocidade no tick seguinte
  assert.ok(mundo.velocidade < mundo.velocidadeBase, 'deveria ficar mais lento que a base');
});

test('corrida: moeda acelera o dino', () => {
  const mundo = criarMundo(1, { corrida: true });
  mundo.obstaculos = [
    { tipo: TIPO.MOEDA, x: MUNDO.dinoX + 4, y: MUNDO.chaoY - 20, largura: 16, altura: 16, pegada: false },
  ];
  mundo.faltaSpawn = 1e9;

  passo(mundo, ACAO.NADA);
  assert.equal(mundo.moedasPegadas, 1);
  assert.equal(mundo.impulsos.length, 1, 'a moeda deveria dar um impulso');
  assert.ok(mundo.impulsos[0].px > 0, 'o impulso da moeda é positivo');
});

test('corrida: boost sobe a velocidade acima do limite normal', () => {
  const mundo = criarMundo(1, { corrida: true });
  mundo.faltaSpawn = 1e9;
  mundo.velocidadeBase = JOGO.velocidadeMaxima; // já no teto normal
  mundo.velocidade = JOGO.velocidadeMaxima;
  mundo.limiteExtraAte = mundo.tick + CORRIDA.boostLimiteTicks;
  mundo.impulsos.push({ px: CORRIDA.boostPx, ticks: CORRIDA.boostTicks });

  passo(mundo, ACAO.NADA);
  assert.ok(mundo.velocidade > JOGO.velocidadeMaxima, 'o boost deveria furar o teto normal');
  assert.ok(mundo.velocidade <= CORRIDA.boostLimiteVelocidade, 'e respeitar o teto do boost');
});

test('corrida: chegar na meta termina o episódio como vitória', () => {
  const mundo = criarMundo(1, { corrida: true });
  mundo.faltaSpawn = 1e9;

  while (!mundo.acabou && mundo.tick < CORRIDA.maxTicks) passo(mundo, ACAO.NADA);
  assert.equal(mundo.acabou, true, 'deveria terminar na meta');
  assert.equal(mundo.venceu, true);
  assert.ok(mundo.distancia >= CORRIDA.metaPx);
});

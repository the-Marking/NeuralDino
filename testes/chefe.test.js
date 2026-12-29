// testes/chefe.test.js
// Modo chefe perseguidor: objeto arremessa (dano + recuo), batida não mata na
// hora (5 = devorado), pressão constante, e o 7º sensor. Se algo aqui quebrar,
// o modo fica impossível (chefão nunca morre) ou injusto (devora sem chance).

import test from 'node:test';
import assert from 'node:assert/strict';

import { MUNDO, SENSORES, CHEFE, ANIMACAO } from '../src/config.js';
import { criarMundo, passo, lerSensores, ACAO, TIPO, estadoFinal } from '../src/core/mundo.js';
import { simular } from '../src/core/avaliar.js';
import { criarGenoma, paraJson, deJson } from '../src/core/genoma.js';
import { criarSorteio } from '../src/core/sorteio.js';
import { REDE } from '../src/config.js';

/** Mundo chefe sem spawn automático: só o que o teste colocar na pista existe. */
function mundoChefe(opcoes = {}) {
  const mundo = criarMundo(1, { chefe: true, ciclo: false, ...opcoes });
  mundo.obstaculos = [];
  mundo.faltaSpawn = 1e9;
  mundo.faltaSpawnMoeda = 1e9;
  return mundo;
}

function objeto(variante, x = MUNDO.dinoX + 4) {
  return { tipo: TIPO.OBJETO, variante, x, y: MUNDO.chaoY - 30, largura: 28, altura: 28, pegada: false };
}

function cactoEmCima() {
  return { tipo: TIPO.CACTO, x: MUNDO.dinoX + 4, largura: 17, altura: 35 };
}

test('objeto encostado voa no chefão: dano da tabela + recuo + projétil', () => {
  const mundo = mundoChefe();
  const vidaAntes = mundo.chefao.vida;
  const gapAntes = mundo.chefao.distanciaPx;
  mundo.obstaculos.push(objeto('caixa'));

  passo(mundo, ACAO.NADA);

  assert.equal(mundo.chefao.vida, vidaAntes - CHEFE.dano.caixa, 'caixa tira 20 de vida');
  assert.equal(mundo.chefao.danoTotal, CHEFE.dano.caixa);
  assert.ok(mundo.chefao.distanciaPx > gapAntes, 'o chefão recua com o impacto');
  assert.equal(mundo.projeteis.length, 1, 'o voo do objeto fica registrado para o render');
  assert.equal(mundo.vivo, true);
});

test('dano por variante segue a tabela do dono (pedra 5, tronco 10, lata 15, caixa 20)', () => {
  assert.deepEqual({ ...CHEFE.dano }, { pedra: 5, tronco: 10, lata: 15, caixa: 20 });
  const mundo = mundoChefe();
  for (const variante of ['pedra', 'tronco', 'lata']) {
    const antes = mundo.chefao.vida;
    mundo.obstaculos.push(objeto(variante));
    passo(mundo, ACAO.NADA);
    mundo.obstaculos = mundo.obstaculos.filter((o) => !o.pegada);
    assert.equal(mundo.chefao.vida, antes - CHEFE.dano[variante], `${variante} deveria tirar ${CHEFE.dano[variante]}`);
  }
});

test('vida do chefão a zero é vitória (episódio fecha)', () => {
  const mundo = mundoChefe();
  mundo.chefao.vida = CHEFE.dano.caixa; // uma caixa basta
  mundo.obstaculos.push(objeto('caixa'));

  passo(mundo, ACAO.NADA);

  assert.equal(mundo.chefao.vida, 0);
  assert.equal(mundo.acabou, true);
  assert.equal(mundo.venceu, true);
  assert.equal(estadoFinal(mundo).chefeVida, 0);
});

test('bater não mata na hora; a 5ª batida devora o dino', () => {
  const mundo = mundoChefe();
  for (let i = 1; i <= CHEFE.maxBatidas; i++) {
    mundo.obstaculos = [cactoEmCima()];
    passo(mundo, ACAO.NADA);
    assert.equal(mundo.chefao.batidas, i, `batida ${i} deveria contar`);
    if (i < CHEFE.maxBatidas) {
      assert.equal(mundo.vivo, true, `batida ${i} não deveria matar ainda`);
      mundo.chefao.distanciaPx = CHEFE.distanciaInicialPx; // isola a contagem da pressão
    }
  }
  assert.equal(mundo.vivo, false);
  assert.equal(mundo.chefao.devorado, true);
  assert.equal(mundo.acabou, true);
  assert.equal(mundo.venceu, false);
});

test('escudo absorve a batida no modo chefe (sem contar batida)', () => {
  const mundo = mundoChefe();
  mundo.escudo = { desdeTick: 0 };
  mundo.obstaculos = [cactoEmCima()];

  passo(mundo, ACAO.NADA);

  assert.equal(mundo.chefao.batidas, 0, 'batida absorvida não conta para a devoração');
  assert.equal(mundo.vivo, true);
});

test('pressão constante: o chefão avança sozinho com o tempo', () => {
  const mundo = mundoChefe();
  const gap0 = mundo.chefao.distanciaPx;
  for (let i = 0; i < 60; i++) passo(mundo, ACAO.NADA); // 1 segundo
  const esperado = CHEFE.avancoPorSegundo * 1;
  assert.ok(
    Math.abs(gap0 - mundo.chefao.distanciaPx - esperado) < 1,
    `em 1s o vão deveria fechar ~${esperado}px (fechou ${gap0 - mundo.chefao.distanciaPx})`,
  );
});

test('chefão enfurecido abaixo de 50 HP avança mais rápido', () => {
  const lento = mundoChefe();
  const rapido = mundoChefe();
  rapido.chefao.vida = CHEFE.limiarFuriaVida; // no limiar já é fúria (<=)
  for (let i = 0; i < 60; i++) {
    passo(lento, ACAO.NADA);
    passo(rapido, ACAO.NADA);
  }
  const andouLento = CHEFE.distanciaInicialPx - lento.chefao.distanciaPx;
  const andouRapido = CHEFE.distanciaInicialPx - rapido.chefao.distanciaPx;
  assert.ok(andouRapido > andouLento * 1.5, `fúria (${andouRapido}px) deveria passar bem do ritmo normal (${andouLento}px)`);
});

test('sensor 7: distância do chefão no modo chefe; constante 1 fora dele', () => {
  const buf = new Float64Array(SENSORES.quantidade);
  const chefe = mundoChefe();
  lerSensores(chefe, buf);
  assert.ok(Math.abs(buf[6] - CHEFE.distanciaInicialPx / CHEFE.distanciaMaxPx) < 0.01);

  const classico = criarMundo(1, { ciclo: false });
  lerSensores(classico, buf);
  assert.equal(buf[6], 1, 'sem chefão, o sensor satura em "longe"');
});

test('objeto não é visto como obstáculo perigoso pelo sensor de distância', () => {
  const mundo = mundoChefe();
  mundo.obstaculos.push(objeto('pedra', MUNDO.dinoX + 200));
  const buf = new Float64Array(SENSORES.quantidade);
  lerSensores(mundo, buf);
  assert.equal(buf[0], 1);
});

test('determinismo no modo chefe: mesma seed + genoma = mesmo fitness', () => {
  const genoma = criarGenoma(REDE.camadas, criarSorteio(7));
  const a = simular(genoma, 42, { chefe: true });
  const b = simular(genoma, 42, { chefe: true });
  assert.equal(a.fitness, b.fitness);
  assert.equal(a.ticks, b.ticks);
});

test('modo chefe não tem buraco nem caverna (o slot vira cacto)', () => {
  const mundo = criarMundo(5, { chefe: true, ciclo: false });
  let objetos = 0;
  for (let i = 0; i < 3000 && mundo.vivo; i++) {
    passo(mundo, ACAO.NADA);
    for (const obs of mundo.obstaculos) {
      assert.notEqual(obs.tipo, TIPO.BURACO, 'buraco não pode nascer no modo chefe');
      if (obs.tipo === TIPO.OBJETO) objetos++;
    }
    assert.equal(mundo.modo, 'superficie', 'nunca entra na caverna');
  }
  assert.ok(objetos > 0, 'arremessáveis deveriam aparecer no slot do obstáculo');
});

test('arremessável nunca nasce sobreposto a um obstáculo (slot compartilhado)', () => {
  const mundo = criarMundo(9, { chefe: true, ciclo: false });
  mundo.gracioso = 1e9; // não morre: só queremos ver o tráfego de spawns
  let apanhados = 0;
  for (let i = 0; i < 4000 && mundo.vivo; i++) {
    passo(mundo, ACAO.NADA);
    const itens = mundo.obstaculos.filter((o) => o.tipo !== TIPO.MOEDA);
    for (const o of itens) {
      if (o.tipo !== TIPO.OBJETO) continue;
      apanhados++;
      for (const outro of itens) {
        if (outro === o) continue;
        const sobrepoe = o.x < outro.x + outro.largura && outro.x < o.x + o.largura;
        assert.equal(sobrepoe, false, `objeto sobre "${outro.tipo}" em x=${outro.x}`);
      }
    }
  }
  assert.ok(apanhados > 0, 'precisa ter aparecido objeto para o teste valer');
});

test('devorar: o relógio continua por devorarAnimTicks e para depois disso', () => {
  const mundo = mundoChefe();
  for (let i = 1; i <= CHEFE.maxBatidas; i++) {
    mundo.obstaculos = [cactoEmCima()];
    passo(mundo, ACAO.NADA);
    if (i < CHEFE.maxBatidas) mundo.chefao.distanciaPx = CHEFE.distanciaInicialPx;
  }
  assert.equal(mundo.chefao.devorado, true);
  const tickMorte = mundo.tick;
  for (let i = 0; i < 10; i++) passo(mundo, ACAO.NADA);
  assert.equal(mundo.tick, tickMorte + 10, 'a animação da língua precisa do relógio andando');
  for (let i = 0; i < CHEFE.devorarAnimTicks + 10; i++) passo(mundo, ACAO.NADA);
  assert.equal(mundo.tick, tickMorte + CHEFE.devorarAnimTicks, 'passada a animação, o mundo para de vez');
});

test('frame assustado do dino existe no config (olho arregalado x251)', () => {
  assert.deepEqual({ ...ANIMACAO.dino.assustado }, { x: 251, y: 3, w: 44, h: 47 });
});

test('migração v1→v2: genoma [6,8,3] ganha coluna zerada e joga igual no clássico', () => {
  const antigo = criarGenoma([6, 8, 3], criarSorteio(11));
  const jsonV1 = paraJson(antigo);
  jsonV1.versao = 1; // como os arquivos salvos antes do modo chefe

  const migrado = deJson(jsonV1);
  assert.equal(migrado.versao, 2);
  assert.deepEqual(migrado.arquitetura, [7, 8, 3]);
  assert.equal(migrado.pesos[0].length, 8 * 7);
  // a coluna do sensor novo (índice 6 de cada linha) é toda zero
  for (let j = 0; j < 8; j++) assert.equal(migrado.pesos[0][j * 7 + 6], 0);

  // no clássico (sensor 7 constante), migrado e antigo dão o MESMO fitness
  const fitnessAntigo = simular(antigo, 3);
  const fitnessMigrado = simular(migrado, 3);
  assert.equal(fitnessMigrado.fitness, fitnessAntigo.fitness);
  assert.equal(fitnessMigrado.ticks, fitnessAntigo.ticks);
});

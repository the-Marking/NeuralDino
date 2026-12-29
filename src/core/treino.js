// src/core/treino.js
// Motor de treino COMPARTILHADO entre o CLI headless (src/treinar.js) e a
// visualização no navegador (index.html?aba=treino). É o "mesmo código nos dois lugares"
// prometido no PLANOS.md: o que você vê na tela é exatamente o que o CLI roda.
//
// Headless de verdade: nada de desenhar aqui (regra do AGENTS.md).
//
// Contrato:
//   criarMotorTreino({ populacao, seedBase, maxTicks }) -> motor
//   motor.avancarTick()            -> avança 1 tick lógico de TODOS os
//                                     indivíduos vivos; devolve true quando a
//                                     geração terminou (todos morreram/teto)
//   motor.fecharGeracao()          -> estatísticas + próxima geração
//                                     (retorna as stats e reinicia os mundos)
//   motor.mundoRepresentativo()    -> um mundo para o render desenhar cenário
//                                     e obstáculos
//
// Por que UM MUNDO POR INDIVÍDUO e não um mundo só:
//   todos os indivíduos da geração usam a MESMA seed (seedBase + geração) e o
//   spawn de obstáculos não depende das ações do dino — logo TODOS os mundos
//   têm exatamente os MESMOS obstáculos em todos os ticks. Cada indivíduo só
//   diverge no próprio dino (pulou/agachou/morreu). É isso que permite
//   desenhar a população inteira num cenário só, com comparação justa — e é o
//   que o vídeo de referência mostra.
//
// Equivalência com o headless: cada mundo roda a mesma sequência
// lerSensores/passo de `rodarEpisodio`, na mesma ordem de condições de parada
// (morto ou tick >= maxTicks). Como tudo é determinístico, o fitness bate
// BIT A BIT com `simular(genoma, seed)` — garantido por teste em
// testes/treino.test.js.

import { REDE, GENETICA, JOGO, SENSORES, CORRIDA, CHEFE } from '../config.js';
import { criarSorteio } from './sorteio.js';
import { criarMundo, passo, lerSensores, estadoFinal, atualizarCiclo } from './mundo.js';
import { criarExecutor, escolherAcao } from './rede.js';
import { criarPopulacao, proximaGeracao, estatisticas, melhorDe } from './genetica.js';
import { clonarGenoma, mutarGenoma } from './genoma.js';

/**
 * Cria o motor de treino.
 * @param {object} [opcoes]
 * @param {number} [opcoes.populacao] tamanho da população
 * @param {number} [opcoes.seedBase] seed do treino (geração g usa seedBase + g)
 * @param {number} [opcoes.maxTicks] teto de ticks por episódio
 * @param {object} [opcoes.genomaBase] genoma de origem (F6a: continuar de um
 *   bot do slot). A população inicial vira clones DELE com mutação — em vez
 *   de aleatórios do zero. As gerações seguintes seguem o GA normal.
 * @param {object} [opcoes.mutacao] parâmetros da mutação da população inicial
 *   ({ taxaMutacao, sigmaMutacao, chanceReset, sigmaInicial } — o jogador
 *   escolhe na UI ao continuar de um slot; default = GENETICA)
 */
export function criarMotorTreino(opcoes = {}) {
  const tamanhoPopulacao = opcoes.populacao ?? GENETICA.populacao;
  const seedBase = opcoes.seedBase ?? 1;
  const corrida = opcoes.corrida ?? false; // regras da corrida (modo VS)
  const chefe = opcoes.chefe ?? false; // modo chefe perseguidor
  const genomaBase = opcoes.genomaBase ?? null; // F6a: população desce de um bot
  const maxTicks =
    opcoes.maxTicks ?? (chefe ? CHEFE.maxTicks : corrida ? CORRIDA.maxTicks : JOGO.maxTicks);

  const rng = criarSorteio(seedBase);

  const motor = {
    geracao: 1,
    tick: 0, // tick lógico dentro da geração atual
    individuos: [],
    historico: [], // uma linha por geração fechada (para o gráfico)
    recorde: { fitness: -Infinity, genoma: null, geracao: 0 },
    seedBase,
    maxTicks,
    chefe,
    populacao: tamanhoPopulacao,
    genomaBase,
    ultimoResultado: null,
  };

  // Contadores da geração: substituem every/filter por tick (alocavam
  // array+closure a cada avancarTick). Zeros a cada montarGeracao.
  let prontos = 0;
  let vencedores = 0;
  const vencedoresNecessarios = Math.min(CORRIDA.vencedoresParaFechar, tamanhoPopulacao);

  /** Seed justa da geração atual: mesmo cenário para todos. */
  function seedDaGeracao() {
    return seedBase + motor.geracao;
  }

  /** Monta os mundos/executores de uma lista de genomas e zera o tick. */
  function montarGeracao(genomas) {
    const seed = seedDaGeracao();
    motor.individuos = genomas.map((genoma) => ({
      genoma,
      executor: criarExecutor(genoma),
      sensores: new Float64Array(SENSORES.quantidade),
      // pulo duplo também na IA: as paredes altas exigem o 2º pulo (é grátis)
      // ciclo:false = headless de verdade (dia/noite é só visual; o render
      // força a atualização no mundoRepresentativo, 1× por frame).
      mundo: criarMundo(seed, { maxTicks, corrida, chefe, puloDuplo: true, ciclo: false }),
      pronto: false,
      fitness: 0,
      resultado: null,
    }));
    motor.tick = 0;
    prontos = 0;
    vencedores = 0;
  }

  // população inicial: aleatória (padrão) ou clones do genomaBase mutados
  // (F6a "continuar de um slot": o jogador varia um bot que já tem — a elite
  // preserva a política dele e a mutação explora em volta)
  let genomasIniciais;
  if (genomaBase) {
    genomasIniciais = [];
    for (let i = 0; i < tamanhoPopulacao; i++) {
      const clone = clonarGenoma(genomaBase);
      mutarGenoma(clone, rng, opcoes.mutacao ?? {});
      genomasIniciais.push(clone);
    }
  } else {
    genomasIniciais = criarPopulacao(tamanhoPopulacao, REDE.camadas, rng);
  }
  montarGeracao(genomasIniciais);

  /**
   * Avança 1 tick lógico de todos os indivíduos ainda em avaliação.
   * @returns {boolean} true quando a geração acabou
   */
  function avancarTick() {
    for (const ind of motor.individuos) {
      if (ind.pronto) continue;
      const mundo = ind.mundo;

      // Mesma condição de parada de rodarEpisodio: vivo, não acabou E abaixo do teto.
      if (mundo.vivo && !mundo.acabou && mundo.tick < maxTicks) {
        lerSensores(mundo, ind.sensores);
        const acao = escolherAcao(ind.executor(ind.sensores));
        passo(mundo, acao);
      }

      if (!mundo.vivo || mundo.acabou || mundo.tick >= maxTicks) {
        ind.pronto = true;
        ind.resultado = estadoFinal(mundo);
        ind.fitness = ind.resultado.fitness;
        prontos++;
        // só VITÓRIA conta (na corrida acabar = vencer; no chefe, ser
        // devorado também fecha o episódio, mas não é vitória)
        if (ind.resultado.venceu) vencedores++;
      }
    }

    motor.tick++;

    // Corrida/chefe: não espera quem ficou para trás. Quando os N primeiros
    // vencem (meta da corrida ou chefão morto), a geração acaba e o resto é
    // avaliado onde está, em vez de rodar até o teto de ticks.
    if ((corrida || chefe) && vencedores >= vencedoresNecessarios) {
      for (const ind of motor.individuos) {
        if (ind.pronto) continue;
        ind.resultado = estadoFinal(ind.mundo);
        ind.fitness = ind.resultado.fitness;
        ind.pronto = true;
        prontos++;
        if (ind.resultado.venceu) vencedores++;
      }
    }

    return prontos >= motor.individuos.length;
  }

  /**
   * Fecha a geração: estatísticas, recorde, histórico e próxima população.
   * Só chame depois de avancarTick() devolver true.
   * @returns {{stats: object, campeao: object, linha: object}}
   */
  function fecharGeracao() {
    const avaliados = motor.individuos.map((ind) => ({
      genoma: ind.genoma,
      fitness: ind.fitness,
      resultado: ind.resultado,
    }));

    const stats = estatisticas(avaliados);
    const campeao = melhorDe(avaliados);

    if (stats.melhor > motor.recorde.fitness) {
      motor.recorde = { fitness: stats.melhor, genoma: campeao.genoma, geracao: motor.geracao };
    }

    const linha = {
      geracao: motor.geracao,
      melhor: stats.melhor,
      media: stats.media,
      mediana: stats.mediana,
      pior: stats.pior,
      obstaculos: campeao.resultado.obstaculos,
      vivos: motor.individuos.filter((ind) => ind.resultado.vivo).length,
    };
    motor.historico.push(linha);

    // Corrida/chefe: quem venceu primeiro vira a "semente" da próxima geração
    // (a população desce dele: elite clonada + filhos do cruzamento com os demais).
    let semente = null;
    if (corrida || chefe) {
      const vencedores = avaliados.filter((a) => a.resultado?.venceu);
      if (vencedores.length > 0) {
        semente = vencedores.reduce((a, b) => (b.resultado.ticks < a.resultado.ticks ? b : a)).genoma;
      }
    }

    // próxima geração (elitismo + torneio + cruzamento + mutação)
    const proximos = proximaGeracao(avaliados, rng, { populacao: tamanhoPopulacao, semente });
    motor.geracao++;
    montarGeracao(proximos.map((a) => a.genoma));

    motor.ultimoResultado = { stats, campeao, linha };
    return motor.ultimoResultado;
  }

  /**
   * Um mundo para o render desenhar cenário/obstáculos. Os obstáculos são
   * idênticos em todos os mundos (mesma seed), então qualquer um serve —
   * preferimos um que ainda está vivo, para o estado bater com a tela.
   */
  function mundoRepresentativo() {
    const vivo = motor.individuos.find((ind) => !ind.pronto);
    const mundo = (vivo ?? motor.individuos[0]).mundo;
    atualizarCiclo(mundo); // 1× por frame do render (no tick headless está desligado)
    return mundo;
  }

  /** Quantos indivíduos ainda estão vivos/avaliando. */
  function vivos() {
    return motor.individuos.reduce((n, ind) => n + (ind.pronto ? 0 : 1), 0);
  }

  /**
   * O líder da geração atual: quem chegou mais longe entre os que ainda estão
   * rodando (mais obstáculos; empate por distância). É ele que aparece no
   * inspetor de cérebro.
   */
  function lider() {
    const rodando = motor.individuos.filter((ind) => !ind.pronto);
    const lista = rodando.length > 0 ? rodando : motor.individuos;
    let melhor = lista[0];
    for (const ind of lista) {
      const a = ind.mundo.obstaculosPassados;
      const b = melhor.mundo.obstaculosPassados;
      if (a > b || (a === b && ind.mundo.distancia > melhor.mundo.distancia)) melhor = ind;
    }
    return melhor;
  }

  // Devolve o PRÓPRIO objeto motor (não uma cópia): as mutações internas
  // (geracao, individuos novos) precisam ser visíveis para quem segura ele.
  Object.assign(motor, { avancarTick, fecharGeracao, mundoRepresentativo, vivos, lider });
  return motor;
}

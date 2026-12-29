// src/core/rede.js
// Forward pass de uma rede feedforward densa, escrita à mão.
//
// Formato do genoma (congelado na F0 — ver docs/ESPECIFICACAO-AMBIENTE.md):
//   {
//     versao: 1,
//     arquitetura: [6, 8, 3],
//     ativacao: 'tanh',
//     pesos:   [ Float64Array(8*6), Float64Array(3*8) ],  // por camada, "aplanado"
//     vieses:  [ Float64Array(8),   Float64Array(3)   ]
//   }
//
// Convenção dos pesos: pesos[l][j * entradaN + i] liga o neurônio i da camada l
// ao neurônio j da camada l+1. Ou seja: linha = neurônio de destino.

/**
 * Compila o genoma em uma função de execução com buffers reaproveitados.
 * Chame UMA vez por genoma e reuse em todos os ticks (evita lixo no GC).
 *
 * @param {{arquitetura: number[], pesos: Float64Array[], vieses: Float64Array[]}} genoma
 * @returns {(entrada: ArrayLike<number>) => Float64Array} saídas (logits, sem ativação)
 */
export function criarExecutor(genoma) {
  const camadas = genoma.arquitetura;
  const quantidadeCamadas = camadas.length;
  const maiorCamada = Math.max(...camadas);
  // capturados na closure: nada de reler genoma.pesos[l]/vieses[l] por tick
  const pesos = genoma.pesos;
  const vieses = genoma.vieses;
  const entradaN = camadas[0];

  let atual = new Float64Array(maiorCamada);
  let proximo = new Float64Array(maiorCamada);
  const bufferA = atual;
  const bufferB = proximo;

  // Os buffers têm o tamanho da MAIOR camada (8), mas a saída tem só
  // camadas[última] valores (3). Sem limitar, escolherAcao leria lixo depois
  // do índice 2. As visões são criadas uma vez (nada de lixo por tick).
  const nSaida = camadas[quantidadeCamadas - 1];
  const visaoA = bufferA.subarray(0, nSaida);
  const visaoB = bufferB.subarray(0, nSaida);

  return function executar(entrada) {
    for (let i = 0; i < entradaN; i++) atual[i] = entrada[i];

    for (let l = 0; l < quantidadeCamadas - 1; l++) {
      const nEntrada = camadas[l];
      const nSaida = camadas[l + 1];
      const pesosL = pesos[l];
      const viesesL = vieses[l];
      const ultima = l === quantidadeCamadas - 2;

      for (let j = 0; j < nSaida; j++) {
        let soma = viesesL[j];
        const base = j * nEntrada;
        for (let i = 0; i < nEntrada; i++) soma += pesosL[base + i] * atual[i];
        // camada oculta ativa; camada de saída fica linear para o argmax
        proximo[j] = ultima ? soma : Math.tanh(soma);
      }

      const troca = atual;
      atual = proximo;
      proximo = troca;
    }

    return atual === bufferA ? visaoA : visaoB;
  };
}

/**
 * Índice do maior valor (a ação escolhida).
 * @param {ArrayLike<number>} valores
 */
export function escolherAcao(valores) {
  let melhor = 0;
  for (let i = 1; i < valores.length; i++) {
    if (valores[i] > valores[melhor]) melhor = i;
  }
  return melhor;
}

/**
 * Como criarExecutor, mas expõe a ATIVAÇÃO DE CADA CAMADA — o inspetor de
 * cérebro da F3 precisa ver as camadas escondidas, não só a saída.
 *
 * A aritmética é idêntica a criarExecutor (mesma ordem de operações), então os
 * resultados batem bit a bit — garantido pelo teste de equivalência em
 * testes/treino.test.js.
 *
 * Buffers são reaproveitados: passe os seus (um Float64Array por camada) e
 * leia depois; sem argumento, o executor cria e guarda os dele.
 *
 * @param {{arquitetura: number[], pesos: Float64Array[], vieses: Float64Array[]}} genoma
 * @param {Float64Array[]} [buffers]
 * @returns {{executar: (entrada: ArrayLike<number>) => Float64Array, buffers: Float64Array[]}}
 */
export function criarExecutorComCamadas(genoma, buffers) {
  const camadas = genoma.arquitetura;
  const camadasBuffers = buffers ?? camadas.map((n) => new Float64Array(n));
  const maiorCamada = Math.max(...camadas);
  const pesos = genoma.pesos;
  const vieses = genoma.vieses;
  const entradaN = camadas[0];

  let atual = new Float64Array(maiorCamada);
  let proximo = new Float64Array(maiorCamada);

  function executar(entrada) {
    for (let i = 0; i < entradaN; i++) atual[i] = entrada[i];
    for (let i = 0; i < entradaN; i++) camadasBuffers[0][i] = atual[i];

    for (let l = 0; l < camadas.length - 1; l++) {
      const nEntrada = camadas[l];
      const nSaida = camadas[l + 1];
      const pesosL = pesos[l];
      const viesesL = vieses[l];
      const ultima = l === camadas.length - 2;

      for (let j = 0; j < nSaida; j++) {
        let soma = viesesL[j];
        const base = j * nEntrada;
        for (let i = 0; i < nEntrada; i++) soma += pesosL[base + i] * atual[i];
        proximo[j] = ultima ? soma : Math.tanh(soma);
      }

      for (let i = 0; i < nSaida; i++) camadasBuffers[l + 1][i] = proximo[i];

      const troca = atual;
      atual = proximo;
      proximo = troca;
    }

    return camadasBuffers[camadas.length - 1];
  }

  return { executar, buffers: camadasBuffers };
}

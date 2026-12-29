// src/core/sorteio.js
// Gerador de números aleatórios com SEMENTE (seed).
//
// POR QUE ISSO IMPORTA: se o sorteio não for determinístico, dois genomas
// nunca enfrentam o mesmo cenário e o treino aprende ruído. Comparar fitness
// passa a ser injusto. Aqui usamos mulberry32: rápido, simples e reproduzível.

/**
 * Cria uma função `sortear()` determinística.
 * Mesma seed -> mesma sequência, sempre.
 * @param {number} seed
 * @returns {() => number} valores em [0, 1)
 */
export function criarSorteio(seed) {
  let a = seed >>> 0;
  return function sortear() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Número real entre min e max. */
export function entre(rng, min, max) {
  return min + rng() * (max - min);
}

/** Inteiro entre min e max (inclusive). */
export function inteiro(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/**
 * Distribuição normal (Box-Muller). Usada para mutar pesos.
 * Chamamos rng() duas vezes por valor; a ordem fixa mantém o determinismo.
 */
export function normal(rng) {
  let u1 = rng();
  if (u1 < 1e-12) u1 = 1e-12;
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

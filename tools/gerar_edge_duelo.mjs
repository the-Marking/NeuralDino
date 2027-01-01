// tools/gerar_edge_duelo.mjs
// Empacota o core determinístico + o handler da F7b num ARQUIVO ÚNICO
// (`supabase/functions/validar-duelo/index.js`) para colar no editor de Edge
// Functions do Supabase (Via Editor) — sem CLI, sem bundler externo, sem
// dependência nova (regra 6).
//
// Como: concatena config/sorteio/rede/genoma/mundo/avaliar tirando as linhas
// de `import` e o prefixo `export ` (tudo vira um escopo só) e cola o handler
// de `tools/edge-duelo-handler.js` atrás. A lei do determinismo vale aqui:
// `testes/edge-duelo.test.js` compara o bundle contra os módulos originais
// (mesma seed + mesmo genoma = mesmo resultado, bit a bit).
//
// Rodar sempre que o core mudar:  node tools/gerar_edge_duelo.mjs

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');

const MODULOS = [
  'src/config.js',
  'src/core/sorteio.js',
  'src/core/rede.js',
  'src/core/genoma.js',
  'src/core/mundo.js',
  'src/core/avaliar.js',
];

/** Tira imports e o prefixo export; o resto vai inteiro (comentários inclusos). */
function semModularidade(codigo) {
  const linhas = codigo.split('\n');
  const saida = [];
  let dentroImport = false;
  for (const linha of linhas) {
    if (dentroImport) {
      if (linha.includes(';')) dentroImport = false;
      continue;
    }
    if (/^import\s/.test(linha)) {
      if (!linha.includes(';')) dentroImport = true; // import quebrado em várias linhas
      continue;
    }
    saida.push(linha.replace(/^export\s+(function|const|let|async)/, '$1'));
  }
  return saida.join('\n');
}

const partes = MODULOS.map((m) => {
  const codigo = semModularidade(readFileSync(join(raiz, m), 'utf8'));
  return `// ===== ${m} (empacotado; não editar aqui — editar no original) =====\n${codigo}`;
});

const handler = readFileSync(join(raiz, 'tools/edge-duelo-handler.js'), 'utf8');

const bundle = [
  '// GERADO por tools/gerar_edge_duelo.mjs — NÃO EDITAR À MÃO.',
  '// Core determinístico do NeuralDino + handler F7b (duelo melhor-de-3 no',
  '// servidor). Cole este arquivo inteiro na Edge Function `validar-duelo`.',
  '',
  ...partes,
  '',
  '// ===== tools/edge-duelo-handler.js (handler Deno) =====',
  handler,
  '',
  '// Cauda de exportação: só os testes node usam (no Deno é ignorável).',
  'export { simular, rodarEpisodio, criarMundo, vencedorRound, resumoRound };',
  '',
].join('\n');

const destino = join(raiz, 'supabase/functions/validar-duelo');
mkdirSync(destino, { recursive: true });
writeFileSync(join(destino, 'index.js'), bundle);
console.log(`bundle gerado: ${join(destino, 'index.js')} (${bundle.length} bytes)`);

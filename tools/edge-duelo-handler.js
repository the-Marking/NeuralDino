// tools/edge-duelo-handler.js
// Fonte do handler da Edge Function `validar-duelo` (F7b). Este arquivo NÃO é
// o que sobe no Supabase: o `tools/gerar_edge_duelo.mjs` concatena o core do
// jogo (config/sorteio/rede/genoma/mundo/avaliar, sem import/export) ANTES
// deste código e gera `supabase/functions/validar-duelo/index.js` — arquivo
// único, colável no editor do dashboard. As funções do core (simular etc.)
// ficam no mesmo escopo, por isso aqui não há import nenhum.
//
// Contrato (§5.1.1): melhor de 3 seeds no SERVIDOR; empate por seed não
// pontua; elo fixo por posição (1º +30, 2º −20); máx. 3 duelos ranqueados por
// par por dia (UTC). Service_role só aqui — o cliente nunca vê essa chave.

// Em node (testes do bundle) `Deno` não existe: por isso os reads de env são
// guardados; o Deno.serve lá embaixo também só liga no runtime do Supabase.
// Projetos novos (sistema de chaves de 2026) injetam SUPABASE_SECRET_KEY /
// SUPABASE_PUBLISHABLE_KEY; os antigos, ..._SERVICE_ROLE_KEY / ..._ANON_KEY.
// Aceita os dois nomes para o handler não mandar "Bearer null" e levar 401.
const env = (nome) => (typeof Deno !== 'undefined' ? Deno.env.get(nome) ?? null : null);
const KEY_SRV = env('SUPABASE_SERVICE_ROLE_KEY') ?? env('SUPABASE_SECRET_KEY') ?? env('SERVICE_ROLE_KEY');
const KEY_ANON = env('SUPABASE_ANON_KEY') ?? env('SUPABASE_PUBLISHABLE_KEY') ?? env('ANON_KEY');
const URL_BASE = env('SUPABASE_URL');
const ELO_VITORIA = 30;
const ELO_DERROTA = -20;
const DUELOS_POR_PAR_DIA = 3;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(corpo, status = 200) {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
}

/** Quem está chamando? Valida o bearer do usuário no GoTrue. */
async function usuarioDe(authHeader) {
  if (!authHeader) return null;
  const r = await fetch(`${URL_BASE}/auth/v1/user`, {
    headers: { apikey: KEY_ANON, Authorization: authHeader },
  });
  if (!r.ok) return null;
  const j = await r.json();
  return j?.id ?? null;
}

/** REST do PostgREST com service_role (ignora RLS — só o servidor usa). */
async function db(caminho, opts = {}) {
  const r = await fetch(`${URL_BASE}/rest/v1/${caminho}`, {
    method: opts.method ?? 'GET',
    body: opts.body,
    headers: {
      // padrão documentado p/ chave de serviço (JWT legada ou sb_secret nova):
      // a mesma chave no apikey e no Bearer
      apikey: KEY_SRV,
      Authorization: `Bearer ${KEY_SRV}`,
      'Content-Type': 'application/json',
      Prefer: opts.prefer ?? 'return=representation',
    },
  });
  if (!r.ok) throw new Error(`db ${caminho}: HTTP ${r.status}`);
  const texto = await r.text();
  return texto ? JSON.parse(texto) : null;
}

/** Diagnóstico de chaves/ambiente (GET ?diag=1): só prefixos, nunca a chave. */
function diagnostico() {
  const prefixo = (k) => (k ? `${k.slice(0, 8)}…(${k.length} chars)` : null);
  return {
    url: Boolean(URL_BASE),
    anon: prefixo(KEY_ANON),
    srv: prefixo(KEY_SRV),
    varsPresentes: ['SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEY', 'SUPABASE_ANON_KEY', 'SUPABASE_PUBLISHABLE_KEY'].filter((v) => env(v)),
  };
}

function resumoRound(r) {
  return { ticks: r.ticks, distancia: r.distancia, chegou: Boolean(r.acabou && r.venceu) };
}

/**
 * Vencedor do round pelas regras do contrato: os dois chegaram → menor tick;
 * um chegou → quem chegou; ninguém chegou → maior distância; igual → empate
 * (0), que não pontua para nenhum lado.
 */
function vencedorRound(a, b) {
  if (a.chegou && b.chegou) return a.ticks === b.ticks ? 0 : a.ticks < b.ticks ? 'A' : 'B';
  if (a.chegou !== b.chegou) return a.chegou ? 'A' : 'B';
  if (a.distancia === b.distancia) return 0;
  return a.distancia > b.distancia ? 'A' : 'B';
}

async function contarDuelosDoPar(uid, outro) {
  const inicioDia = new Date();
  inicioDia.setUTCHours(0, 0, 0, 0);
  const linhas =
    (await db(
      `duelos?select=jogador_a,jogador_b&criado_em=gte.${inicioDia.toISOString()}` +
        `&or=(jogador_a.eq.${uid},jogador_b.eq.${uid})`,
    )) ?? [];
  return linhas.filter(
    (l) => (l.jogador_a === uid && l.jogador_b === outro) || (l.jogador_a === outro && l.jogador_b === uid),
  ).length;
}

if (typeof Deno !== 'undefined' && Deno.serve) {
  Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
    if (req.method === 'GET') {
      // diagnóstico de deploy (chaves/ambiente); duelo é só POST
      if (new URL(req.url).searchParams.has('diag')) return json(diagnostico());
      return json({ erro: 'metodo-invalido' }, 405);
    }
    if (req.method !== 'POST') return json({ erro: 'metodo-invalido' }, 405);
    try {
      const uid = await usuarioDe(req.headers.get('authorization'));
      if (!uid) return json({ erro: 'nao-autenticado' }, 401);

      const corpo = await req.json();
      const { desafiado, slotA = 0 } = corpo ?? {};
      if (typeof desafiado !== 'string' || desafiado.length < 8) {
        return json({ erro: 'pedido-invalido' }, 400);
      }
      // seeds SORTEADAS NO SERVIDOR (contrato F7b): o cliente não escolhe as
      // pistas do próprio duelo (Deno traz crypto global)
      const seeds = [0, 0, 0].map(
        () => crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000,
      );
      if (desafiado === uid) return json({ erro: 'duelo-consigo-mesmo' }, 400);
      if ((await contarDuelosDoPar(uid, desafiado)) >= DUELOS_POR_PAR_DIA) {
        return json({ erro: 'limite-diario-do-par' }, 429);
      }

      const [botA] = (await db(`bots_nuvem?select=nome,genoma&dono=eq.${uid}&slot=eq.${slotA}`)) ?? [];
      // o bot do rival é o 1º slot dele na nuvem — quem desafia NÃO escolhe
      // qual bot do adversário enfrenta (senão dava para pegar o mais fraco)
      const [botB] = (await db(`bots_nuvem?select=nome,genoma&dono=eq.${desafiado}&order=slot.asc&limit=1`)) ?? [];
      if (!botA || !botB) return json({ erro: 'bot-nao-encontrado' }, 404);

      // As 3 corridas headless, no servidor, com o MESMO core do site.
      const rounds = seeds.map((seed) => {
        const ra = resumoRound(simular(botA.genoma, seed, { corrida: true }));
        const rb = resumoRound(simular(botB.genoma, seed, { corrida: true }));
        return { seed, A: ra, B: rb, vencedor: vencedorRound(ra, rb) };
      });
      const vA = rounds.filter((r) => r.vencedor === 'A').length;
      const vB = rounds.filter((r) => r.vencedor === 'B').length;
      const vencedor = vA === vB ? null : vA > vB ? uid : desafiado;

      const [pA] = (await db(`perfis_nuvem?select=elo&id=eq.${uid}`)) ?? [];
      const [pB] = (await db(`perfis_nuvem?select=elo&id=eq.${desafiado}`)) ?? [];
      const eloA0 = pA?.elo ?? 100;
      const eloB0 = pB?.elo ?? 100;
      let eloA = eloA0;
      let eloB = eloB0;
      if (vencedor) {
        // elo fixo por posição (não depende do elo do adversário)
        eloA = Math.max(0, eloA0 + (vencedor === uid ? ELO_VITORIA : ELO_DERROTA));
        eloB = Math.max(0, eloB0 + (vencedor === desafiado ? ELO_VITORIA : ELO_DERROTA));
        await db(`perfis_nuvem?id=eq.${uid}`, { method: 'PATCH', body: JSON.stringify({ elo: eloA }) });
        await db(`perfis_nuvem?id=eq.${desafiado}`, { method: 'PATCH', body: JSON.stringify({ elo: eloB }) });
      }

      const [duelo] =
        (await db('duelos', {
          method: 'POST',
          body: JSON.stringify({
            jogador_a: uid,
            jogador_b: desafiado,
            seeds,
            rounds,
            vencedor,
          }),
        })) ?? [];

      if (vencedor) {
        await db('elo_historico', {
          method: 'POST',
          prefer: 'return=minimal',
          body: JSON.stringify([
            { jogador: uid, duelo: duelo?.id ?? null, delta: eloA - eloA0, elo_depois: eloA },
            { jogador: desafiado, duelo: duelo?.id ?? null, delta: eloB - eloB0, elo_depois: eloB },
          ]),
        });
      }

      return json({
        rounds,
        vitorias: { A: vA, B: vB },
        vencedor, // null = empate no confronto (elo intacto)
        elo: { [uid]: eloA, [desafiado]: eloB },
        nomes: { A: botA.nome, B: botB.nome },
      });
    } catch (e) {
      return json({ erro: 'interno', detalhe: String(e?.message ?? e) }, 500);
    }
  });
}

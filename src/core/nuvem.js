// src/core/nuvem.js
// F7a — cliente da nuvem (Supabase) com **fetch puro**: sem supabase-js,
// porque a regra 6 do projeto proíbe dependência nova. Falamos direto com o
// PostgREST (`/rest/v1`) e o GoTrue (`/auth/v1`) por HTTP.
// Segurança: a anon/publishable key vai no site por design; quem limita cada
// logado às próprias linhas é o RLS do banco (docs/supabase/schema.sql).
// Sem `NUVEM.anonKey` preenchida, `habilitada()` é falso e nada chama a rede.

import { NUVEM } from '../config.js';

/** localStorage quando existe; senão (testes/node) um Map com a mesma cara. */
function armazenamentoPadrao() {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {
    // ambiente sem storage (node): cai no fallback abaixo
  }
  const mapa = new Map();
  return {
    getItem: (k) => (mapa.has(k) ? mapa.get(k) : null),
    setItem: (k, v) => mapa.set(k, String(v)),
    removeItem: (k) => mapa.delete(k),
  };
}

function normalizarSessao(s) {
  return {
    access_token: s.access_token,
    refresh_token: s.refresh_token,
    // GoTrue manda expires_at em segundos; sem ele, deriva de expires_in
    expires_at: s.expires_at ?? Math.floor(Date.now() / 1000) + (s.expires_in ?? 3600),
    usuario: s.user?.id ?? null,
  };
}

/**
 * Fábrica do cliente (testes injetam url/fetch/armazenamento; o site usa o
 * `nuvem` singleton lá embaixo, ligado ao `src/config.js`).
 */
export function criarClienteNuvem({ url, anonKey, fetchImpl, armazenamento } = {}) {
  const base = url ?? NUVEM.url;
  const chave = anonKey ?? NUVEM.anonKey;
  const pegar = fetchImpl ?? ((...args) => fetch(...args));
  const store = armazenamento ?? armazenamentoPadrao();

  function habilitada() {
    return Boolean(base && chave);
  }

  async function auth(caminho, corpo) {
    const r = await pegar(`${base}/auth/v1/${caminho}`, {
      method: 'POST',
      headers: { apikey: chave, 'Content-Type': 'application/json' },
      body: JSON.stringify(corpo),
    });
    if (!r.ok) throw new Error(`nuvem auth ${caminho}: HTTP ${r.status}`);
    return r.json();
  }

  async function rest(tabela, { metodo = 'GET', consulta = '', corpo, sessao, prefer } = {}) {
    const headers = { apikey: chave, 'Content-Type': 'application/json' };
    if (sessao?.access_token) headers.Authorization = `Bearer ${sessao.access_token}`;
    if (prefer) headers.Prefer = prefer;
    const r = await pegar(`${base}/rest/v1/${tabela}${consulta}`, {
      method: metodo,
      headers,
      body: corpo === undefined ? undefined : JSON.stringify(corpo),
    });
    if (!r.ok) throw new Error(`nuvem ${tabela}: HTTP ${r.status}`);
    const texto = await r.text();
    return texto ? JSON.parse(texto) : null;
  }

  // ------------------------------------------------------------ sessão ----
  const salvarSessao = (s) => {
    store.setItem(NUVEM.chaveSessao, JSON.stringify(s));
    return s;
  };
  function lerSessao() {
    try {
      const bruto = store.getItem(NUVEM.chaveSessao);
      return bruto ? JSON.parse(bruto) : null;
    } catch {
      return null;
    }
  }
  // renova 30 s antes de expirar para não mandar token morto no request
  const expirada = (s) => !s?.expires_at || Date.now() >= (s.expires_at - 30) * 1000;

  /** Convidado anônimo (Anonymous sign-in ligado no dashboard): cria usuário. */
  async function entrarConvidado() {
    return salvarSessao(normalizarSessao(await auth('signup', {})));
  }

  async function renovar(s) {
    return salvarSessao(
      normalizarSessao(await auth('token?grant_type=refresh_token', { refresh_token: s.refresh_token })),
    );
  }

  /** Sessão válida salva (renovando se preciso); null se nunca entrou. */
  async function sessaoAtiva() {
    if (!habilitada()) return null;
    let s = lerSessao();
    if (!s) return null;
    if (expirada(s)) {
      try {
        s = await renovar(s);
      } catch {
        store.removeItem(NUVEM.chaveSessao);
        return null;
      }
    }
    return s;
  }

  /** Sessão ativa ou convidado novo de uma vez (o caminho normal da UI). */
  async function entrar() {
    return (await sessaoAtiva()) ?? entrarConvidado();
  }

  function sair() {
    store.removeItem(NUVEM.chaveSessao);
  }

  // ------------------------------------------------------------ perfil ----
  /** Sobe o perfil local inteiro (carteira, cosméticos, slots com bot). */
  async function subirPerfil(perfil, sessao) {
    const id = sessao.usuario;
    await rest('perfis_nuvem', {
      metodo: 'POST',
      sessao,
      prefer: 'return=minimal,resolution=merge-duplicates',
      corpo: {
        id,
        nome_exibicao: perfil.nome ?? '',
        avatar: perfil.cosmeticos?.equipado ?? {},
        moedas: perfil.moedas ?? 0,
        slots_comprados: perfil.slotsComprados ?? 0,
        cosmeticos: perfil.cosmeticos ?? { possui: [], equipado: {} },
        versao_perfil: perfil.versao ?? 2,
      },
    });
    const bots = [];
    perfil.slots.forEach((slot, i) => {
      if (!slot?.genoma) return;
      bots.push({ dono: id, slot: i, nome: slot.nome ?? '', modo: slot.modo ?? 'classico', genoma: slot.genoma });
    });
    if (bots.length) {
      await rest('bots_nuvem', {
        metodo: 'POST',
        sessao,
        consulta: '?on_conflict=dono,slot',
        prefer: 'return=minimal,resolution=merge-duplicates',
        corpo: bots,
      });
    }
    // slot esvaziado no dispositivo some da nuvem (não fica órfão lá)
    await rest('bots_nuvem', {
      metodo: 'DELETE',
      sessao,
      prefer: 'return=minimal',
      consulta: `?dono=eq.${id}&slot=not.in.(${bots.map((b) => b.slot).join(',')})`,
    });
  }

  /** Baixa o que a nuvem tem deste usuário: { perfil, bots } (vazio se novo). */
  async function puxarPerfil(sessao) {
    const id = sessao.usuario;
    const linhas = (await rest('perfis_nuvem', { sessao, consulta: `?select=*&id=eq.${id}` })) ?? [];
    const bots = (await rest('bots_nuvem', { sessao, consulta: `?select=*&dono=eq.${id}&order=slot.asc` })) ?? [];
    return { perfil: linhas[0] ?? null, bots };
  }

  return {
    habilitada,
    entrar,
    entrarConvidado,
    sessaoAtiva,
    sair,
    lerSessao,
    subirPerfil,
    puxarPerfil,
    rest, // escape hatch p/ F7b (duelos) e debug
  };
}

/**
 * Merge nuvem × local (regra de 29/12, §5.1.1): o servidor é a fonte da
 * verdade de moedas/identidade/cosméticos; bots LOCAIS que a nuvem não tem
 * ocupam slots vazios (cópia, não soma de moedas). Sem linha na nuvem
 * (primeiro acesso) retorna null — quem chama sobe o local inteiro.
 */
export function mesclarNuvemComLocal(local, { perfil, bots }) {
  if (!perfil) return null;
  const slots = Array.from({ length: Math.max(local.slots.length, 5 + (perfil.slots_comprados ?? 0)) }, () => null);
  for (const b of bots) {
    if (b.slot >= 0 && b.slot < slots.length) slots[b.slot] = { nome: b.nome, modo: b.modo, genoma: b.genoma };
  }
  // bot local em slot que a nuvem deixou vazio sobrevive (será re-sincronizado)
  local.slots.forEach((slot, i) => {
    if (slot?.genoma && !slots[i]) slots[i] = slot;
  });
  return {
    ...local,
    versao: perfil.versao_perfil ?? local.versao,
    moedas: perfil.moedas ?? local.moedas,
    nome: perfil.nome_exibicao || local.nome,
    slotsComprados: perfil.slots_comprados ?? local.slotsComprados,
    cosmeticos: perfil.cosmeticos?.possui ? perfil.cosmeticos : local.cosmeticos,
    slots,
    elo: perfil.elo ?? local.elo ?? 100,
    nuvem: true,
  };
}

/**
 * Fluxo de sincronização da home (F7a): entra (convidado), baixa o que a
 * nuvem tem e aplica a regra do §5.1.1 — sem linha na nuvem, sobe o local
 * inteiro (1ª migração); com linha, o merge dá razão à nuvem em moedas/
 * identidade e copia bots locais para slots vazios, re-subindo o resultado.
 * `carregar`/`salvar` são injetados para o fluxo ser testável sem DOM.
 */
export async function sincronizarPerfil(cliente, { carregar, salvar }) {
  const sessao = await cliente.entrar();
  const dados = await cliente.puxarPerfil(sessao);
  const local = carregar();
  if (!dados.perfil) {
    await cliente.subirPerfil(local, sessao);
    return { sessao, perfil: local, origem: 'subiu-local' };
  }
  const fundido = mesclarNuvemComLocal(local, dados);
  salvar(fundido);
  await cliente.subirPerfil(fundido, sessao); // leva os bots copiados p/ nuvem
  return { sessao, perfil: fundido, origem: 'mesclou' };
}

/** Singleton do site, ligado ao config (chave vazia = desligado). */
export const nuvem = criarClienteNuvem();

// testes/nuvem.test.js — F7a: cliente de nuvem (Supabase) com fetch mockado.
// Nada aqui toca a rede: o "servidor" é um roteador em memória que imita o
// PostgREST/GoTrue o bastante para validar sessão, upsert e merge.
import test from 'node:test';
import assert from 'node:assert/strict';
import { criarClienteNuvem, mesclarNuvemComLocal } from '../src/core/nuvem.js';

function armazenamento() {
  const m = new Map();
  return {
    mapa: m,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
}

/** Imita auth/v1 + rest/v1 do Supabase guardando tudo em `estado`. */
function servidorFalso(estado = { perfis: new Map(), bots: new Map() }) {
  const chamadas = [];
  const json = (c) => ({ ok: true, status: 200, json: async () => c, text: async () => JSON.stringify(c) });
  const vazio = { ok: true, status: 200, json: async () => null, text: async () => '' };
  async function fetchImpl(url, opts = {}) {
    chamadas.push({ url, metodo: opts.method ?? 'GET', body: opts.body });
    const u = new URL(url);
    if (u.pathname === '/auth/v1/signup') {
      return json({ access_token: 'A1', refresh_token: 'R1', expires_in: 3600, user: { id: 'u-1' } });
    }
    if (u.pathname === '/auth/v1/token') {
      return json({ access_token: 'A2', refresh_token: 'R2', expires_in: 3600, user: { id: 'u-1' } });
    }
    if (u.pathname === '/rest/v1/perfis_nuvem') {
      if (opts.method === 'POST') {
        const linha = JSON.parse(opts.body);
        estado.perfis.set(linha.id, linha);
        return vazio;
      }
      return json([...estado.perfis.values()]);
    }
    if (u.pathname === '/rest/v1/bots_nuvem') {
      if (opts.method === 'POST') {
        for (const b of JSON.parse(opts.body)) estado.bots.set(`${b.dono}:${b.slot}`, b);
        return vazio;
      }
      if (opts.method === 'DELETE') {
        const nao = u.searchParams.get('slot') ?? '';
        const vivos = new Set((nao.match(/not\.in\.\(([^)]*)\)/)?.[1] ?? '').split(',').filter(Boolean));
        for (const k of [...estado.bots.keys()]) {
          const slot = k.split(':')[1];
          if (!vivos.has(slot)) estado.bots.delete(k);
        }
        return vazio;
      }
      return json([...estado.bots.values()].sort((a, b) => a.slot - b.slot));
    }
    return { ok: false, status: 404, json: async () => ({}), text: async () => 'rota inexistente' };
  }
  return { fetchImpl, chamadas, estado };
}

function perfilLocal({ moedas = 100, slots = [] } = {}) {
  return {
    versao: 2,
    moedas,
    nome: 'Local',
    slotsComprados: 0,
    cosmeticos: { possui: ['cor-ouro'], equipado: { cor: 'cor-ouro' } },
    slots,
    estatisticas: { partidas: 3, moedasGanhas: 100 },
  };
}
const bot = (nome) => ({ nome, modo: 'classico', genoma: { versao: 2, pesos: [1, 2, 3] } });

test('sem anonKey o cliente fica desligado e não toca a rede', async () => {
  const c = criarClienteNuvem({ url: 'http://x', anonKey: '', fetchImpl: () => assert.fail('chamou fetch') });
  assert.equal(c.habilitada(), false);
  assert.equal(await c.sessaoAtiva(), null);
});

test('convidado entra, sessão persiste e sessaoAtiva não re-loga', async () => {
  const store = armazenamento();
  const srv = servidorFalso();
  const c = criarClienteNuvem({ url: 'http://x', anonKey: 'k', fetchImpl: srv.fetchImpl, armazenamento: store });
  const s = await c.entrarConvidado();
  assert.equal(s.usuario, 'u-1');
  assert.ok(store.getItem('dino-ia-sessao-nuvem'));
  const antes = srv.chamadas.length;
  const ativa = await c.sessaoAtiva();
  assert.equal(ativa.usuario, 'u-1');
  assert.equal(srv.chamadas.length, antes); // token vivo: zero chamadas novas
});

test('sessão expirada renova pelo refresh_token em vez de cair', async () => {
  const store = armazenamento();
  const srv = servidorFalso();
  const c = criarClienteNuvem({ url: 'http://x', anonKey: 'k', fetchImpl: srv.fetchImpl, armazenamento: store });
  await c.entrarConvidado();
  const s = JSON.parse(store.getItem('dino-ia-sessao-nuvem'));
  s.expires_at = Math.floor(Date.now() / 1000) - 10; // morreu ontem
  store.setItem('dino-ia-sessao-nuvem', JSON.stringify(s));
  const ativa = await c.sessaoAtiva();
  assert.equal(ativa.access_token, 'A2');
  assert.ok(srv.chamadas.some((ch) => ch.url.includes('/auth/v1/token')));
});

test('subirPerfil faz upsert do perfil, dos bots e poda slot esvaziado', async () => {
  const srv = servidorFalso();
  const c = criarClienteNuvem({ url: 'http://x', anonKey: 'k', fetchImpl: srv.fetchImpl, armazenamento: armazenamento() });
  const s = await c.entrarConvidado();
  await c.subirPerfil(perfilLocal({ slots: [bot('A'), bot('B'), null] }), s);
  assert.equal(srv.estado.perfis.get('u-1').moedas, 100);
  assert.equal(srv.estado.bots.size, 2);
  // esvaziou o slot 1 no dispositivo → some da nuvem, slot 0 fica
  await c.subirPerfil(perfilLocal({ slots: [bot('A'), null, null] }), s);
  assert.deepEqual([...srv.estado.bots.keys()], ['u-1:0']);
});

test('puxarPerfil devolve o que a nuvem guarda', async () => {
  const srv = servidorFalso();
  const c = criarClienteNuvem({ url: 'http://x', anonKey: 'k', fetchImpl: srv.fetchImpl, armazenamento: armazenamento() });
  const s = await c.entrarConvidado();
  await c.subirPerfil(perfilLocal({ moedas: 42, slots: [bot('Z')] }), s);
  const { perfil, bots } = await c.puxarPerfil(s);
  assert.equal(perfil.moedas, 42);
  assert.equal(bots.length, 1);
  assert.equal(bots[0].nome, 'Z');
});

test('merge: sem linha na nuvem retorna null (1º acesso sobe o local)', () => {
  assert.equal(mesclarNuvemComLocal(perfilLocal(), { perfil: null, bots: [] }), null);
});

test('merge: nuvem manda em moedas/cosméticos; bot local sobrevive em slot vazio', () => {
  const local = perfilLocal({ moedas: 999, slots: [null, bot('Meu'), null] });
  const fundido = mesclarNuvemComLocal(local, {
    perfil: { moedas: 7, slots_comprados: 1, nome_exibicao: 'Nuvem', versao_perfil: 2, elo: 120, cosmeticos: { possui: [], equipado: {} } },
    bots: [{ dono: 'u-1', slot: 0, nome: 'DaNuvem', modo: 'classico', genoma: { versao: 2 } }],
  });
  assert.equal(fundido.moedas, 7); // servidor é a fonte da verdade
  assert.equal(fundido.nome, 'Nuvem');
  assert.equal(fundido.elo, 120);
  assert.equal(fundido.slots.length, 6); // 5 + 1 comprado
  assert.equal(fundido.slots[0].nome, 'DaNuvem');
  assert.equal(fundido.slots[1].nome, 'Meu'); // cópia local em slot vazio, sem soma de moedas
  assert.equal(fundido.nuvem, true);
});

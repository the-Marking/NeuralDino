// src/duelo-ui.js
// F7b — aba "Duelos" do jogar.html: ranking ao vivo (view `ranking_publico`),
// desafio com bot próprio, resultado com rounds/elo e desafio por link
// (`?aba=duelos&duelo=<id>` mostra o banner de aceite). A lógica pura mora em
// `src/core/duelo.js`; o servidor de verdade é a Edge Function `validar-duelo`.
// Este módulo só existe na aba de duelos (carregado sob demanda pelo main.js).

import { t } from './idioma.js';
import { carregarPerfil, salvarPerfil } from './core/perfil.js';
import { nuvem } from './core/nuvem.js';
import { desafiarNuvem, resumirConfronto, codigoErroDuelo } from './core/duelo.js';

const ERRO_DUELO_I18N = {
  'limite-diario-do-par': 'duelErrLimite',
  'bot-nao-encontrado': 'duelErrBot',
  'duelo-consigo-mesmo': 'duelErrSiMesmo',
  'nao-autenticado': 'duelErrAuth',
  'pedido-invalido': 'duelErrPedido',
  'erro-generico': 'duelErrGenerico',
};

export function instalarAbaDuelos() {
  const elRanking = document.getElementById('duelos-ranking');
  const elSelBot = document.getElementById('duelos-bot');
  const elStatus = document.getElementById('duelos-status');
  const elResultado = document.getElementById('duelos-resultado');
  const elLinkBar = document.getElementById('duelos-link-bar');

  function status(texto) {
    if (!elStatus) return;
    elStatus.hidden = !texto;
    elStatus.textContent = texto || '';
  }

  function popularMeusBots() {
    if (!elSelBot) return;
    const perfil = carregarPerfil();
    elSelBot.innerHTML = '';
    perfil.slots.forEach((slot, i) => {
      if (!slot?.genoma) return;
      const op = document.createElement('option');
      op.value = String(i);
      op.textContent = `${slot.nome} (${t('slotRotulo')} ${i + 1})`;
      elSelBot.appendChild(op);
    });
    elSelBot.disabled = elSelBot.options.length === 0;
  }

  let sessao = null;
  async function garantirSessao() {
    sessao = sessao ?? (await nuvem.entrar());
    return sessao;
  }

  async function listarRivais() {
    const s = await garantirSessao();
    const linhas =
      (await nuvem.rest('ranking_publico', {
        sessao: s,
        consulta: '?select=id,nome_exibicao,avatar,elo&limit=20',
      })) ?? [];
    if (!elRanking) return;
    elRanking.innerHTML = '';
    if (linhas.length === 0) {
      status(t('duelosVazio'));
      return;
    }
    status('');
    const cab = document.createElement('tr');
    cab.innerHTML = `<th>#</th><th></th><th>${t('duelosElo')}</th><th></th>`;
    elRanking.appendChild(cab);
    linhas.forEach((l, i) => {
      const tr = document.createElement('tr');
      const tdPos = document.createElement('td');
      tdPos.textContent = String(i + 1);
      const tdNome = document.createElement('td');
      tdNome.textContent = l.nome_exibicao || t('duelosSemNome');
      const tdElo = document.createElement('td');
      tdElo.textContent = String(l.elo);
      const tdAcao = document.createElement('td');
      if (l.id !== s.usuario) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = t('duelosDesafiar');
        btn.addEventListener('click', () => desafiarRival(l));
        tdAcao.appendChild(btn);
      }
      tr.append(tdPos, tdNome, tdElo, tdAcao);
      elRanking.appendChild(tr);
    });
  }

  function mostrarResultado(r) {
    if (!elResultado) return;
    elResultado.hidden = false;
    elResultado.innerHTML = '';
    const titulo = document.createElement('p');
    titulo.innerHTML =
      `<b>${t(r.resultado === 'vitoria' ? 'dueloVenceu' : r.resultado === 'derrota' ? 'dueloPerdeu' : 'dueloEmpatou')}</b> ` +
      `${r.vitoriasEu}×${r.vitoriasRival} · ${t('duelosElo')} ${r.eloNovoEu} (${r.deltaEloEu >= 0 ? '+' : ''}${r.deltaEloEu})`;
    elResultado.appendChild(titulo);
    const tabela = document.createElement('table');
    const cab = document.createElement('tr');
    cab.innerHTML = `<th>${t('duelosRound')}</th><th>seed</th><th></th><th></th>`;
    tabela.appendChild(cab);
    r.rounds.forEach((rd, i) => {
      const tr = document.createElement('tr');
      const c1 = document.createElement('td');
      c1.textContent = String(i + 1);
      const c2 = document.createElement('td');
      c2.textContent = String(rd.seed);
      const c3 = document.createElement('td');
      c3.textContent = `${rd.distEu}px${rd.chegouEu ? ' ✓' : ''}`;
      const c4 = document.createElement('td');
      c4.textContent = `${rd.distRival}px${rd.chegouRival ? ' ✓' : ''}`;
      const c5 = document.createElement('td');
      c5.textContent = rd.vencedor === 'eu' ? '🏁' : rd.vencedor === 'rival' ? '—' : '=';
      tr.append(c1, c2, c3, c4, c5);
      tabela.appendChild(tr);
    });
    elResultado.appendChild(tabela);
  }

  async function desafiarRival(rival) {
    try {
      if (!elSelBot || elSelBot.options.length === 0) {
        status(t('duelosSemBot'));
        return;
      }
      const s = await garantirSessao();
      status(t('duelosSync'));
      // o servidor lê os genomas da nuvem: garante que o slot escolhido subiu
      await nuvem.subirPerfil(carregarPerfil(), s);
      status(t('duelosRodando'));
      const eloAntes = carregarPerfil().elo ?? 100;
      const resposta = await desafiarNuvem(s, {
        desafiado: rival.id,
        slotA: Number(elSelBot.value || 0),
      });
      const r = resumirConfronto(resposta, { idEu: s.usuario, idRival: rival.id, eloAntesEu: eloAntes });
      const perfil = carregarPerfil();
      perfil.elo = r.eloNovoEu;
      salvarPerfil(perfil);
      mostrarResultado(r);
      status('');
      await listarRivais(); // elo novo na lista
    } catch (e) {
      console.warn(`Duelo: ${e.message}`);
      status(t('duelosErro') + t(ERRO_DUELO_I18N[codigoErroDuelo(e.message)] ?? 'duelErrGenerico'));
    }
  }

  document.getElementById('duelos-atualizar')?.addEventListener('click', () => {
    popularMeusBots();
    listarRivais().catch(() => status(t('duelosErro') + t('duelErrGenerico')));
  });

  // link de desafio: a URL da própria aba + o id de quem gerou
  document.getElementById('duelos-link')?.addEventListener('click', async () => {
    try {
      const s = await garantirSessao();
      await navigator.clipboard.writeText(`${location.origin}/jogar.html?aba=duelos&duelo=${s.usuario}`);
      status(t('dueloLinkCopiado'));
    } catch (e) {
      console.warn(`Link de desafio: ${e.message}`);
      status(t('duelosErro') + t('duelErrGenerico'));
    }
  });

  // abriu com ?duelo=<id>: banner de aceite (aceitar = desafiar de volta)
  const idLink = new URLSearchParams(window.location.search).get('duelo');
  if (idLink) {
    garantirSessao()
      .then((s) =>
        nuvem.rest('ranking_publico', {
          sessao: s,
          consulta: `?select=id,nome_exibicao,elo&id=eq.${idLink}`,
        }),
      )
      .then((linhas) => {
        if (!elLinkBar) return;
        const rival = linhas?.[0];
        elLinkBar.hidden = false;
        elLinkBar.textContent = '';
        if (!rival) {
          elLinkBar.textContent = t('dueloLinkInvalido');
          return;
        }
        const span = document.createElement('span');
        span.textContent = `${t('dueloLinkAlvo')} ${rival.nome_exibicao || t('duelosSemNome')} (${t('duelosElo')} ${rival.elo})`;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = t('dueloLinkAceitar');
        btn.addEventListener('click', () => {
          elLinkBar.hidden = true;
          desafiarRival(rival);
        });
        elLinkBar.append(span, btn);
      })
      .catch(() => {
        // sem nuvem/sessão: aba segue usável, o banner some
      });
  }

  popularMeusBots();

  // depuração/verificação (console do navegador)
  window.__duelos = () => ({
    rivais: elRanking ? elRanking.querySelectorAll('tr').length - 1 : 0,
    status: elStatus?.hidden ? null : elStatus.textContent,
    resultado: elResultado?.hidden ? null : elResultado.textContent.slice(0, 120),
    linkBar: elLinkBar?.hidden ? null : elLinkBar.textContent,
  });
}

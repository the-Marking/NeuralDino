// src/home.js
// Página inicial (F6d, antecipada por decisão do dono em 29/12/2026):
// hero + cards de modos + como funciona + perfil (carteira, nome, slots,
// export/import) + ranking placeholder. Só ESTRUTURA e dados — o visual
// final (identidade, layout refinado) mora no chat de UI/publicação.
//
// Os cards de modo linkam para o que existe: campanha (F6c) e duelo online
// (F7b, âncora na seção #duelos da própria home). Nada de "em breve" vivo.

import { aplicarTextosEstaticos, instalarBotaoIdioma, t } from './idioma.js';
import {
  carregarPerfil,
  salvarPerfil,
  exportarPerfilTexto,
  importarPerfilTexto,
  cosmeticoEquipado,
} from './core/perfil.js';
import { nuvem, sincronizarPerfil } from './core/nuvem.js';
import { desafiarNuvem, resumirConfronto, codigoErroDuelo } from './core/duelo.js';

aplicarTextosEstaticos();
instalarBotaoIdioma();

let perfil = carregarPerfil();

const elCarteira = document.getElementById('home-carteira');
const elAvatar = document.getElementById('home-avatar');
const elNome = document.getElementById('home-nome');
const elSlots = document.getElementById('home-slots');
const elAviso = document.getElementById('home-perfil-aviso');
const elStats = document.getElementById('home-stats');

/** Cor estável do avatar a partir do nome (inicial + cor, sem upload — F6). */
function corDoNome(nome) {
  let soma = 0;
  for (const ch of nome) soma += ch.charCodeAt(0);
  return `hsl(${soma % 360} 60% 45%)`;
}

function mostrarAviso(texto) {
  if (!elAviso) return;
  elAviso.hidden = false;
  elAviso.textContent = texto;
}

/** Re-renderiza carteira, avatar, nome e lista de slots a partir do perfil. */
function atualizarHome() {
  if (elCarteira) elCarteira.textContent = String(perfil.moedas);
  const carteiraPerfil = document.getElementById('home-carteira-perfil');
  if (carteiraPerfil) carteiraPerfil.textContent = String(perfil.moedas);

  const nome = perfil.nome?.trim() || '';
  if (elAvatar) {
    const av = cosmeticoEquipado(perfil, 'avatar');
    elAvatar.textContent = av ? av.valor : (nome[0] ?? '?').toUpperCase();
    elAvatar.style.background = corDoNome(nome || '?');
  }
  if (elNome && document.activeElement !== elNome) elNome.value = nome;

  if (elStats) {
    elStats.textContent =
      `${perfil.estatisticas?.partidas ?? 0} · +${perfil.estatisticas?.moedasGanhas ?? 0}`;
  }

  if (!elSlots) return;
  elSlots.innerHTML = '';
  let ocupados = 0;
  for (const [i, slot] of perfil.slots.entries()) {
    const li = document.createElement('li');
    if (slot) {
      ocupados++;
      const rotulo = document.createElement('b');
      rotulo.textContent = slot.nome;
      li.appendChild(rotulo);
      const meta = document.createElement('span');
      meta.textContent =
        ` — ${t('slotRotulo')} ${i + 1} · ${slot.modo}` +
        (Number.isFinite(slot.genoma?.meta?.fitness)
          ? ` · ${t('rotRecorde')} ${Math.round(slot.genoma.meta.fitness)}`
          : '');
      li.appendChild(meta);
    } else {
      li.textContent = `${t('slotRotulo')} ${i + 1} — ${t('slotLivreRotulo')}`;
      li.className = 'slot-vazio';
    }
    elSlots.appendChild(li);
  }
  if (ocupados === 0) {
    const li = document.createElement('li');
    li.textContent = t('nenhumBot');
    li.className = 'slot-vazio';
    elSlots.appendChild(li);
  }
}

// salvar nome do jogador (perfil local; username único é F7)
document.getElementById('home-nome-salvar')?.addEventListener('click', () => {
  perfil.nome = String(elNome?.value ?? '').trim().slice(0, 24);
  salvarPerfil(perfil);
  atualizarHome();
});

// exportar perfil como arquivo JSON (backup/troca de máquina)
document.getElementById('home-exportar')?.addEventListener('click', () => {
  const blob = new Blob([exportarPerfilTexto(perfil)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'dino-ia-perfil.json';
  a.click();
  URL.revokeObjectURL(url);
});

// importar perfil de um arquivo JSON (valida antes de trocar qualquer coisa)
const inputImportar = document.getElementById('home-importar');
inputImportar?.addEventListener('change', async () => {
  const arquivo = inputImportar.files?.[0];
  if (!arquivo) return;
  try {
    perfil = importarPerfilTexto(await arquivo.text());
    salvarPerfil(perfil);
    atualizarHome();
    mostrarAviso(t('perfilAvisoImportado'));
  } catch (e) {
    console.warn(`Perfil não importado: ${e.message}`);
    mostrarAviso(t('perfilAvisoErro'));
  } finally {
    inputImportar.value = ''; // permite reimportar o mesmo arquivo depois
  }
});

atualizarHome();

// ------------------------------------------------------------- nuvem F7a --
// Sync convidado: 1º acesso sobe o local inteiro; depois a nuvem é a fonte
// da verdade (moedas/identidade) e bots locais copiam p/ slots vazios.
const elNuvemStatus = document.getElementById('home-nuvem-status');
function statusNuvem(texto) {
  if (!elNuvemStatus) return;
  elNuvemStatus.hidden = !texto;
  elNuvemStatus.textContent = texto || '';
}

document.getElementById('home-nuvem-sync')?.addEventListener('click', async (ev) => {
  const btn = ev.currentTarget;
  if (!nuvem.habilitada()) {
    statusNuvem(t('nuvemDesligada'));
    return;
  }
  btn.disabled = true;
  try {
    const r = await sincronizarPerfil(nuvem, {
      carregar: () => carregarPerfil(),
      salvar: (p) => {
        perfil = p;
        salvarPerfil(p);
      },
    });
    perfil = r.perfil;
    salvarPerfil(perfil); // grava o flag `nuvem`/merge também no 1º acesso
    atualizarHome();
    popularMeusBots(); // slots podem ter mudado após o merge
    statusNuvem(r.origem === 'subiu-local' ? t('nuvemSubiu') : t('nuvemMesclou'));
  } catch (e) {
    console.warn(`Nuvem: ${e.message}`);
    statusNuvem(t('nuvemErro') + e.message);
  } finally {
    btn.disabled = false;
  }
});

// já sincronizou antes nesta máquina? mostra o estado ao abrir a home
nuvem.sessaoAtiva().then((s) => {
  if (s) statusNuvem(t('nuvemConectado'));
});

// ------------------------------------------------------ duelos ranqueados --
// F7b: a lista de rivais é a view `ranking_publico` (id/nome/avatar/elo); o
// duelo em si roda NA Edge Function `validar-duelo` (3 corridas headless no
// servidor, elo fixo +30/−20). Aqui só orquestra sessão, upload dos bots e a
// tradução do resultado para a tela.
const elRanking = document.getElementById('duelos-ranking');
const elSelBotDuelo = document.getElementById('duelos-bot');
const elDuelosStatus = document.getElementById('duelos-status');
const elResultado = document.getElementById('duelos-resultado');
const ERRO_DUELO_I18N = {
  'limite-diario-do-par': 'duelErrLimite',
  'bot-nao-encontrado': 'duelErrBot',
  'duelo-consigo-mesmo': 'duelErrSiMesmo',
  'nao-autenticado': 'duelErrAuth',
  'pedido-invalido': 'duelErrPedido',
  'erro-generico': 'duelErrGenerico',
};

function statusDuelos(texto) {
  if (!elDuelosStatus) return;
  elDuelosStatus.hidden = !texto;
  elDuelosStatus.textContent = texto || '';
}

function popularMeusBots() {
  if (!elSelBotDuelo) return;
  elSelBotDuelo.innerHTML = '';
  perfil.slots.forEach((slot, i) => {
    if (!slot?.genoma) return;
    const op = document.createElement('option');
    op.value = String(i);
    op.textContent = `${slot.nome} (${t('slotRotulo')} ${i + 1})`;
    elSelBotDuelo.appendChild(op);
  });
  elSelBotDuelo.disabled = elSelBotDuelo.options.length === 0;
}

let sessaoDuelos = null;
async function garantirSessao() {
  sessaoDuelos = sessaoDuelos ?? (await nuvem.entrar());
  return sessaoDuelos;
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
    statusDuelos(t('duelosVazio'));
    return;
  }
  const cab = document.createElement('tr');
  cab.innerHTML = `<th>#</th><th></th><th></th><th>${t('duelosElo')}</th><th></th>`;
  elRanking.appendChild(cab);
  linhas.forEach((l, i) => {
    const tr = document.createElement('tr');
    const tdPos = document.createElement('td');
    tdPos.textContent = String(i + 1);
    const tdNome = document.createElement('td');
    tdNome.textContent = l.nome_exibicao || t('duelosSemNome');
    const tdAvatar = document.createElement('td');
    tdAvatar.textContent = l.avatar?.avatar?.valor ?? '';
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
    tr.append(tdPos, tdNome, tdAvatar, tdElo, tdAcao);
    elRanking.appendChild(tr);
  });
}

function mostrarResultado(r) {
  if (!elResultado) return;
  elResultado.hidden = false;
  elResultado.innerHTML = '';
  const titulo = document.createElement('p');
  titulo.innerHTML = `<b>${t(r.resultado === 'vitoria' ? 'dueloVenceu' : r.resultado === 'derrota' ? 'dueloPerdeu' : 'dueloEmpatou')}</b> ` +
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
    if (!elSelBotDuelo || elSelBotDuelo.options.length === 0) {
      statusDuelos(t('duelosSemBot'));
      return;
    }
    const s = await garantirSessao();
    statusDuelos(t('duelosSync'));
    // o servidor lê os genomas da nuvem: garante que o slot escolhido subiu
    await nuvem.subirPerfil(carregarPerfil(), s);
    statusDuelos(t('duelosRodando'));
    const eloAntes = perfil.elo ?? 100;
    const resposta = await desafiarNuvem(s, {
      desafiado: rival.id,
      slotA: Number(elSelBotDuelo.value || 0),
    });
    const r = resumirConfronto(resposta, { idEu: s.usuario, idRival: rival.id, eloAntesEu: eloAntes });
    perfil.elo = r.eloNovoEu;
    salvarPerfil(perfil);
    mostrarResultado(r);
    statusDuelos('');
    await listarRivais(); // elo novo na lista
  } catch (e) {
    console.warn(`Duelo: ${e.message}`);
    statusDuelos(t('duelosErro') + t(ERRO_DUELO_I18N[codigoErroDuelo(e.message)] ?? 'duelErrGenerico'));
  }
}

document.getElementById('duelos-atualizar')?.addEventListener('click', () => {
  popularMeusBots();
  listarRivais().catch((e) => statusDuelos(t('duelosErro') + t('duelErrGenerico')));
});
popularMeusBots();

// ------------------------------------------------- desafio por link (F7b) --
// O contrato pede link/código em vez de fila automática: quem gera copia
// `index.html?duelo=<id>`; quem abre vê o banner e **aceita** — aceitar é só
// chamar a mesma função contra o id do link (o aceitante vira o jogador A).
const paramsHome = new URLSearchParams(window.location.search);
const idDesafioLink = paramsHome.get('duelo');
const elLinkBar = document.getElementById('duelos-link-bar');

document.getElementById('duelos-link')?.addEventListener('click', async () => {
  try {
    const s = await garantirSessao();
    await navigator.clipboard.writeText(`${location.origin}${location.pathname}?duelo=${s.usuario}`);
    statusDuelos(t('dueloLinkCopiado'));
  } catch (e) {
    console.warn(`Link de desafio: ${e.message}`);
    statusDuelos(t('duelosErro') + t('duelErrGenerico'));
  }
});

if (idDesafioLink) {
  garantirSessao()
    .then((s) =>
      nuvem.rest('ranking_publico', {
        sessao: s,
        consulta: `?select=id,nome_exibicao,elo&id=eq.${idDesafioLink}`,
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
      // sem nuvem/sem sessão: a home segue normal, o banner some
    });
}

// depuração/verificação (console do navegador)
window.__home = () => ({
  nome: perfil.nome,
  moedas: perfil.moedas,
  slotsOcupados: perfil.slots.filter(Boolean).length,
  slotsTotal: perfil.slots.length,
  nuvem: elNuvemStatus?.hidden ? null : elNuvemStatus?.textContent,
  duelos: elDuelosStatus?.hidden ? null : elDuelosStatus?.textContent,
  rivais: elRanking ? elRanking.querySelectorAll('tr').length - 1 : 0,
});

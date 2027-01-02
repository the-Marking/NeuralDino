// src/home.js
// Página inicial (F6d, antecipada por decisão do dono em 29/12/2026):
// hero + cards de modos + como funciona + perfil (carteira, nome, slots,
// export/import, sync com a nuvem) + créditos. Só ESTRUTURA e dados — o
// visual final (identidade, layout refinado) mora no chat de UI/publicação.
//
// Os duelos ranqueados (F7b) NÃO vivem aqui: têm aba própria no jogar.html
// (`?aba=duelos`, módulo `src/duelo-ui.js`). A home só linka o card.

import { aplicarTextosEstaticos, instalarBotaoIdioma, t } from './idioma.js';
import {
  carregarPerfil,
  salvarPerfil,
  exportarPerfilTexto,
  importarPerfilTexto,
  cosmeticoEquipado,
} from './core/perfil.js';
import { nuvem, sincronizarPerfil } from './core/nuvem.js';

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
// A aba de duelos (jogar.html?aba=duelos) também sobe os bots ao desafiar,
// então sincronizar aqui é opcional — é o botão "mostrar estado da nuvem".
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

// depuração/verificação (console do navegador)
window.__home = () => ({
  nome: perfil.nome,
  moedas: perfil.moedas,
  slotsOcupados: perfil.slots.filter(Boolean).length,
  slotsTotal: perfil.slots.length,
  nuvem: elNuvemStatus?.hidden ? null : elNuvemStatus?.textContent,
});

// src/loja.js
// Página da lojinha (F6b, separada da home a pedido do dono em 30/12/2026):
// slots extras + cosméticos, acessada pelo botão 🛒 ao lado da carteira na
// home (index.html). A lógica morava em home.js; foi movida para cá quando a
// loja virou página própria (loja.html) — a home só linka para ela.

import { aplicarTextosEstaticos, instalarBotaoIdioma, t } from './idioma.js';
import { LOJA } from './config.js';
import {
  carregarPerfil,
  salvarPerfil,
  totalSlots,
  precoProximoSlot,
  comprarSlotExtra,
  itemLoja,
  possuiCosmetico,
  comprarCosmetico,
  equiparCosmetico,
  cosmeticoEquipado,
} from './core/perfil.js';

aplicarTextosEstaticos();
instalarBotaoIdioma();

let perfil = carregarPerfil();

const elCarteira = document.getElementById('home-carteira');
const elLojaSlotsInfo = document.getElementById('loja-slots-info');
const elLojaComprarSlot = document.getElementById('loja-comprar-slot');
const elLojaCosmeticos = document.getElementById('loja-cosmeticos');
const elLojaAviso = document.getElementById('loja-aviso');

const GRUPOS_LOJA = [
  ['cor', 'lojaGrupoCor'],
  ['nickCor', 'lojaGrupoNickCor'],
  ['nickFonte', 'lojaGrupoNickFonte'],
  ['avatar', 'lojaGrupoAvatar'],
];

function avisoLoja(texto) {
  if (!elLojaAviso) return;
  elLojaAviso.hidden = false;
  elLojaAviso.textContent = texto;
}

function rotuloItemLoja(item) {
  const equipado = cosmeticoEquipado(perfil, item.tipo)?.id === item.id;
  if (equipado) return t('lojaEquipado');
  if (possuiCosmetico(perfil, item.id)) return t('lojaEquipar');
  return `🪙 ${item.preco}`;
}

function atualizarLoja() {
  if (elLojaSlotsInfo) {
    const preco = precoProximoSlot(perfil);
    elLojaSlotsInfo.textContent =
      preco === null
        ? `${t('lojaSlotsRotulo')}: ${totalSlots(perfil)}/${15} · ${t('lojaSlotMaximo')}`
        : `${t('lojaSlotsRotulo')}: ${totalSlots(perfil)}/${15} · ${t('lojaProximoSlot')}: 🪙 ${preco}`;
  }
  if (elLojaComprarSlot) elLojaComprarSlot.disabled = precoProximoSlot(perfil) === null;

  if (!elLojaCosmeticos) return;
  elLojaCosmeticos.innerHTML = '';
  for (const [tipo, chave] of GRUPOS_LOJA) {
    const grupo = document.createElement('div');
    grupo.className = 'loja-grupo';
    const h = document.createElement('h3');
    h.textContent = t(chave);
    grupo.appendChild(h);
    const linha = document.createElement('div');
    linha.className = 'loja-itens';
    for (const item of LOJA.itens.filter((i) => i.tipo === tipo)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'loja-item';
      btn.dataset.id = item.id;
      if (cosmeticoEquipado(perfil, tipo)?.id === item.id) btn.classList.add('equipado');
      // amostra visual: cor = swatch; fonte = "Aa"; avatar = emoji
      if (tipo === 'cor' || tipo === 'nickCor') {
        const sw = document.createElement('span');
        sw.className = 'loja-swatch';
        sw.style.background = item.valor;
        btn.appendChild(sw);
      } else if (tipo === 'nickFonte') {
        const am = document.createElement('span');
        am.className = 'loja-emoji';
        am.textContent = 'Aa';
        am.style.fontFamily = item.valor === 'mono' ? 'monospace' : "'Press Start 2P', monospace";
        am.style.fontSize = item.valor === 'mono' ? '14px' : '10px';
        btn.appendChild(am);
      } else {
        const em = document.createElement('span');
        em.className = 'loja-emoji';
        em.textContent = item.valor;
        btn.appendChild(em);
      }
      const rot = document.createElement('span');
      rot.textContent = rotuloItemLoja(item);
      btn.appendChild(rot);
      linha.appendChild(btn);
    }
    grupo.appendChild(linha);
    elLojaCosmeticos.appendChild(grupo);
  }
}

/** Carteira do topo + loja, a partir do perfil (chamada após cada compra). */
function atualizarPagina() {
  if (elCarteira) elCarteira.textContent = String(perfil.moedas);
  atualizarLoja();
}

elLojaComprarSlot?.addEventListener('click', () => {
  const r = comprarSlotExtra(perfil);
  if (!r.ok) {
    avisoLoja(r.motivo === 'saldo' ? t('lojaSemSaldo') : t('lojaSlotMaximo'));
    return;
  }
  salvarPerfil(perfil);
  atualizarPagina();
  avisoLoja(t('lojaSlotComprado'));
});

elLojaCosmeticos?.addEventListener('click', (e) => {
  const btn = e.target.closest('.loja-item');
  if (!btn) return;
  const item = itemLoja(btn.dataset.id);
  if (!item) return;
  if (!possuiCosmetico(perfil, item.id)) {
    const r = comprarCosmetico(perfil, item.id);
    if (!r.ok) {
      avisoLoja(r.motivo === 'saldo' ? t('lojaSemSaldo') : t('lojaErro'));
      return;
    }
    avisoLoja(t('lojaComprado'));
  } else if (cosmeticoEquipado(perfil, item.tipo)?.id === item.id) {
    equiparCosmetico(perfil, item.tipo, null);
    avisoLoja(t('lojaRemovido'));
  } else {
    equiparCosmetico(perfil, item.tipo, item.id);
    avisoLoja(t('lojaEquipadoAviso'));
  }
  salvarPerfil(perfil);
  atualizarPagina();
});

atualizarPagina();

// depuração/verificação (console do navegador)
window.__loja = () => ({
  moedas: perfil.moedas,
  slotsTotal: perfil.slots.length,
});

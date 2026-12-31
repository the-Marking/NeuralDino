// src/admin.js
// Painel de ADMIN (desenvolvimento): edita o perfil local à mão — carteira,
// cosméticos da loja, slots de bot, progresso da campanha e export/import.
//
// ⚠️ NÃO entra no build público: admin.html não é referenciada por
// index.html/jogar.html, então o grafo do tools/publicar.py a exclui do dist.
// A senha vive aqui (arquivo não-shippado) e o desbloqueio é por aba
// (sessionStorage). Em produção não há como abrir esta página pelo site.

import {
  carregarPerfil,
  salvarPerfil,
  criarPerfilNovo,
  exportarPerfilTexto,
  importarPerfilTexto,
  totalSlots,
  salvarBotEmSlot,
} from './core/perfil.js';
import { LOJA, CAMPANHA } from './config.js';

const SENHA_ADMIN = 'dino-admin-2026'; // dev-only; troque se quiser
const CHAVE_SESSAO = 'dino-admin-ok';

const $ = (id) => document.getElementById(id);
const elAviso = $('admin-aviso');

function aviso(texto) {
  if (elAviso) elAviso.textContent = texto || '';
}

let perfil = carregarPerfil();

function commitar() {
  salvarPerfil(perfil);
  render();
}

// ---------------------------------------------------------------- login ----
function destravado() {
  try {
    return sessionStorage.getItem(CHAVE_SESSAO) === '1';
  } catch {
    return false;
  }
}
function travar() {
  try {
    sessionStorage.removeItem(CHAVE_SESSAO);
  } catch {
    // sem sessionStorage, só recarrega
  }
  location.reload();
}

$('admin-entrar')?.addEventListener('click', () => {
  if ($('admin-senha').value === SENHA_ADMIN) {
    try {
      sessionStorage.setItem(CHAVE_SESSAO, '1');
    } catch {
      // segue sem persistir o desbloqueio
    }
    mostrarCorpo();
  } else {
    aviso('Senha incorreta.');
  }
});
$('admin-senha')?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') $('admin-entrar').click();
});

function mostrarCorpo() {
  $('admin-login').hidden = true;
  $('admin-corpo').hidden = false;
  aviso('');
  render();
}

// ------------------------------------------------------------- carteira ----
for (const btn of document.querySelectorAll('[data-moeda]')) {
  btn.addEventListener('click', () => {
    const n = Math.max(0, Math.floor(Number($('adm-moedas-valor').value) || 0));
    const modo = btn.dataset.moeda;
    if (modo === 'set') perfil.moedas = n;
    if (modo === 'add') perfil.moedas += n;
    if (modo === 'sub') perfil.moedas = Math.max(0, perfil.moedas - n);
    commitar();
    aviso(`Carteira: ${perfil.moedas} moedas.`);
  });
}

// ---------------------------------------------------------------- loja ----
function renderLoja() {
  const tabela = $('adm-loja');
  if (!tabela) return;
  const possui = perfil.cosmeticos?.possui ?? [];
  tabela.innerHTML = '';
  const cab = document.createElement('tr');
  cab.innerHTML = '<th>Item</th><th>Tipo</th><th>Preço</th><th>Possui</th>';
  tabela.appendChild(cab);
  for (const item of LOJA.itens) {
    const tr = document.createElement('tr');
    const tdNome = document.createElement('td');
    tdNome.textContent = `${item.id} (${item.valor})`;
    const tdTipo = document.createElement('td');
    tdTipo.textContent = item.tipo;
    const tdPreco = document.createElement('td');
    tdPreco.textContent = String(item.preco);
    const tdPossui = document.createElement('td');
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = possui.includes(item.id);
    cb.addEventListener('change', () => {
      const cos = (perfil.cosmeticos ??= { possui: [], equipado: {} });
      cos.possui ??= [];
      if (cb.checked) {
        if (!cos.possui.includes(item.id)) cos.possui.push(item.id);
      } else {
        cos.possui = cos.possui.filter((x) => x !== item.id);
        // se estava equipado, desequipa
        for (const tipo of Object.keys(cos.equipado ?? {})) {
          if (cos.equipado[tipo] === item.id) cos.equipado[tipo] = null;
        }
      }
      commitar();
    });
    tdPossui.appendChild(cb);
    tr.append(tdNome, tdTipo, tdPreco, tdPossui);
    tabela.appendChild(tr);
  }
}

$('adm-loja-tudo')?.addEventListener('click', () => {
  perfil.cosmeticos ??= { possui: [], equipado: {} };
  perfil.cosmeticos.possui = LOJA.itens.map((i) => i.id);
  commitar();
  aviso('Todos os cosméticos concedidos.');
});
$('adm-loja-nada')?.addEventListener('click', () => {
  perfil.cosmeticos = { possui: [], equipado: { cor: null, nickCor: null, nickFonte: null, avatar: null } };
  commitar();
  aviso('Cosméticos removidos.');
});

function renderEquipados() {
  const caixa = $('adm-equipados');
  if (!caixa) return;
  caixa.innerHTML = '';
  const tipos = ['cor', 'nickCor', 'nickFonte', 'avatar'];
  for (const tipo of tipos) {
    const sel = document.createElement('select');
    sel.dataset.tipo = tipo;
    const vazio = document.createElement('option');
    vazio.value = '';
    vazio.textContent = `${tipo}: (padrão)`;
    sel.appendChild(vazio);
    for (const item of LOJA.itens.filter((i) => i.tipo === tipo)) {
      const op = document.createElement('option');
      op.value = item.id;
      op.textContent = `${item.id}${(perfil.cosmeticos?.possui ?? []).includes(item.id) ? '' : ' (não possui)'}`;
      sel.appendChild(op);
    }
    sel.value = perfil.cosmeticos?.equipado?.[tipo] ?? '';
    sel.addEventListener('change', () => {
      perfil.cosmeticos ??= { possui: [], equipado: {} };
      perfil.cosmeticos.equipado ??= {};
      perfil.cosmeticos.equipado[tipo] = sel.value || null;
      commitar();
    });
    caixa.appendChild(sel);
  }
}

// --------------------------------------------------------------- slots ----
function renderSlots() {
  const tabela = $('adm-slots');
  if (!tabela) return;
  tabela.innerHTML = '';
  const cab = document.createElement('tr');
  cab.innerHTML = '<th>#</th><th>Nome</th><th>Modo</th><th>Ações</th>';
  tabela.appendChild(cab);
  for (let i = 0; i < totalSlots(perfil); i++) {
    const slot = perfil.slots[i];
    const tr = document.createElement('tr');
    const tdN = document.createElement('td');
    tdN.textContent = String(i + 1);
    const tdNome = document.createElement('td');
    tdNome.textContent = slot ? slot.nome : '(vazio)';
    const tdModo = document.createElement('td');
    tdModo.textContent = slot ? slot.modo : '—';
    const tdAcoes = document.createElement('td');

    const btnLimpar = document.createElement('button');
    btnLimpar.type = 'button';
    btnLimpar.textContent = 'Limpar';
    btnLimpar.disabled = !slot;
    btnLimpar.addEventListener('click', () => {
      perfil.slots[i] = null;
      commitar();
      aviso(`Slot ${i + 1} limpo.`);
    });

    const btnExport = document.createElement('button');
    btnExport.type = 'button';
    btnExport.textContent = 'Exportar';
    btnExport.disabled = !slot;
    btnExport.addEventListener('click', () => {
      if (!slot) return;
      const blob = new Blob([JSON.stringify(slot.genoma, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `slot-${i + 1}-${slot.nome || 'bot'}.json`;
      a.click();
      URL.revokeObjectURL(url);
    });

    const inpImport = document.createElement('input');
    inpImport.type = 'file';
    inpImport.accept = 'application/json,.json';
    inpImport.addEventListener('change', async () => {
      const f = inpImport.files?.[0];
      if (!f) return;
      try {
        const genoma = JSON.parse(await f.text());
        salvarBotEmSlot(perfil, i, { nome: slot?.nome || `Bot ${i + 1}`, modo: slot?.modo || 'classico', genoma });
        commitar();
        aviso(`Genoma importado no slot ${i + 1}.`);
      } catch (e) {
        aviso(`Import falhou: ${e.message}`);
      } finally {
        inpImport.value = '';
      }
    });

    tdAcoes.append(btnLimpar, btnExport, inpImport);
    tr.append(tdN, tdNome, tdModo, tdAcoes);
    tabela.appendChild(tr);
  }
}

// ------------------------------------------------------------- campanha ----
function renderCampanha() {
  const caixa = $('adm-campanha');
  if (!caixa) return;
  caixa.innerHTML = '';
  const vencidos = perfil.campanha?.vencidos ?? [];
  for (let n = 1; n <= CAMPANHA.niveis; n++) {
    const lab = document.createElement('label');
    lab.style.margin = '0 8px 0 0';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = vencidos.includes(n);
    cb.addEventListener('change', () => {
      perfil.campanha ??= { vencidos: [] };
      perfil.campanha.vencidos ??= [];
      if (cb.checked) {
        if (!perfil.campanha.vencidos.includes(n)) perfil.campanha.vencidos.push(n);
      } else {
        perfil.campanha.vencidos = perfil.campanha.vencidos.filter((x) => x !== n);
      }
      perfil.campanha.vencidos.sort((a, b) => a - b);
      commitar();
    });
    lab.appendChild(cb);
    lab.appendChild(document.createTextNode(` N${n}`));
    caixa.appendChild(lab);
  }
}
$('adm-campanha-zera')?.addEventListener('click', () => {
  perfil.campanha = { vencidos: [] };
  commitar();
  aviso('Campanha zerada.');
});

// ---------------------------------------------------------------- perfil ----
$('adm-perfil-exportar')?.addEventListener('click', () => {
  const blob = new Blob([exportarPerfilTexto(perfil)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'dino-ia-perfil.json';
  a.click();
  URL.revokeObjectURL(url);
});
$('adm-perfil-importar')?.addEventListener('change', async () => {
  const f = $('adm-perfil-importar').files?.[0];
  if (!f) return;
  try {
    perfil = importarPerfilTexto(await f.text());
    commitar();
    aviso('Perfil importado.');
  } catch (e) {
    aviso(`Import falhou: ${e.message}`);
  } finally {
    $('adm-perfil-importar').value = '';
  }
});
$('adm-perfil-novo')?.addEventListener('click', () => {
  perfil = criarPerfilNovo();
  commitar();
  aviso('Perfil recriado do zero.');
});
$('adm-sair')?.addEventListener('click', travar);

// ---------------------------------------------------------------- render ----
function render() {
  $('adm-moedas').textContent = String(perfil.moedas);
  renderLoja();
  renderEquipados();
  renderSlots();
  renderCampanha();
}

if (destravado()) mostrarCorpo();
else aviso('');

// FreeHell — Inicio, Catálogo, Vender, Mercadería, Gastos, Préstamos,
// Frascos y Resumen, sincronizado entre Axel y Mel con Dexie Cloud
// (un realm compartido; ver sección de sincronización más abajo).
import {
  db, newId, seedIfEmpty, getSettings, saveSetting,
  BUSINESS_TABLES, getActiveRealmId, setActiveRealmId, setActiveSyncUserId,
  sharedSettingRows, seedSharedIfEmpty, getLocalMeta, setLocalMeta,
  JARS, PAYMENT_METHODS,
} from './db.js';
import {
  $, $$, esc, money, parseMoney, todayKey, monthKey, weekStart,
  fmtDate, fmtDateTime, totalQty, sizesLabel, stockState, grossUp,
  compressPhoto, blobUrl, forgetBlobUrl, blobToBase64, base64ToBlob, download,
} from './utils.js';

/* ---------------- Íconos de línea (sin emojis) ---------------- */
const PATHS = {
  menu: '<line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/>',
  x: '<line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z"/>',
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/><path d="M9.5 21v-6h5v6"/>',
  shirt: '<path d="M8 4 3 8l2.5 3L8 9.5V20h8V9.5L18.5 11 21 8l-5-4a4 4 0 0 1-8 0z"/>',
  bag: '<path d="M5 8h14l-1.2 12.2a1.8 1.8 0 0 1-1.8 1.6H8a1.8 1.8 0 0 1-1.8-1.6L5 8z"/><path d="M8.5 10V6.5a3.5 3.5 0 0 1 7 0V10"/>',
  box: '<path d="M3 8l9-4.5L21 8v8l-9 4.5L3 16z"/><path d="M3 8l9 4.5L21 8"/><path d="M12 12.5V21"/>',
  chart: '<line x1="5" y1="20" x2="5" y2="12"/><line x1="12" y1="20" x2="12" y2="5"/><line x1="19" y1="20" x2="19" y2="9"/>',
  wallet: '<rect x="3" y="6" width="18" height="14" rx="3"/><path d="M3 10h18"/><circle cx="16.5" cy="15" r="1" fill="currentColor"/>',
  receipt: '<path d="M6 3h12v18l-2-1.5L14 21l-2-1.5L10 21l-2-1.5L6 21z"/><path d="M9 8h6M9 12h6"/>',
  hand: '<path d="M12 3v13"/><path d="M7 11l5 5 5-5"/><path d="M4 21h16"/>',
  calc: '<rect x="6" y="3" width="12" height="18" rx="2"/><line x1="9" y1="7.5" x2="15" y2="7.5"/><path d="M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01"/>',
  share: '<path d="M12 15V4"/><path d="M7.5 8 12 3.5 16.5 8"/><path d="M5 13v7h14v-7"/>',
  edit: '<path d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17z"/><path d="M13.5 6.5l3 3"/>',
  trash: '<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6.5 7l1 13h9l1-13"/>',
  plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  check: '<path d="M4.5 12.5 9.5 17.5 19.5 6.5"/>',
  gift: '<rect x="4" y="10" width="16" height="4"/><path d="M6 14v7h12v-7"/><path d="M12 10v11"/><path d="M12 10a3 3 0 1 1 3-3c0 2-3 3-3 3zM12 10a3 3 0 1 0-3-3c0 2 3 3 3 3z"/>',
  camera: '<path d="M4 8h3l2-2.5h6L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  cash: '<rect x="3" y="7" width="18" height="11" rx="2"/><circle cx="12" cy="12.5" r="2.8"/>',
  sync: '<path d="M20 12a8 8 0 1 1-2.3-5.6"/><path d="M20 3v4h-4"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 5-6 8-6s6.5 2 8 6"/>',
};
const icon = (name) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name] || ''}</svg>`;

/* ---------------- Estado ---------------- */
const state = {
  view: 'inicio',
  garments: [], categories: [], sales: [], movements: [], expenses: [], loans: [],
  orders: [], expenseCategories: [], settings: null, returnTo: 'inicio',
  gastos: { kind: 'todos', categoryId: 'todas', month: monthKey() },
  mercaderia: { tab: 'pendientes' },
  resumen: { period: 'mes', balanceCost: false, balanceLoans: false },
  seller: localStorage.getItem('freehell-seller') || 'Axel',
  catalog: { q: '', cat: 'todas', size: '', onlyAvailable: false },
  sell: { q: '', cat: 'todas', size: '' },
  cart: [],
  pay: { split: false, sena: false, paidNow: '', rows: [{ method: 'efectivo', net: '' }] },
  customer: { name: '', phone: '' },
};

async function loadData() {
  const realmId = syncState.realmId || getActiveRealmId();
  const inRealm = (rows) => realmId
    ? rows.filter((r) => r.realmId === realmId)
    : rows;
  const [garments, categories, sales, movements, expenses, loans, orders, expenseCategories, settings] =
    await Promise.all([
      db.garments.toArray().then(inRealm), db.categories.toArray().then(inRealm),
      db.sales.toArray().then(inRealm), db.jarMovements.toArray().then(inRealm),
      db.expenses.toArray().then(inRealm), db.loans.toArray().then(inRealm),
      db.orders.toArray().then(inRealm), db.expenseCategories.toArray().then(inRealm),
      getSettings(realmId),
    ]);
  Object.assign(state, { garments, categories, sales, movements, expenses, loans, orders, expenseCategories, settings });
  state.categories.sort((a, b) => (a.sort ?? 99) - (b.sort ?? 99) || a.name.localeCompare(b.name));
  state.sales.sort((a, b) => b.date.localeCompare(a.date));
  state.orders.sort((a, b) => b.date.localeCompare(a.date));
  state.expenses.sort((a, b) => b.date.localeCompare(a.date));
  state.movements.sort((a, b) => b.date.localeCompare(a.date));
  state.expenseCategories.sort((a, b) => a.kind.localeCompare(b.kind) || a.name.localeCompare(b.name));
}

const catName = (id) => state.categories.find((c) => c.id === id)?.name || 'sin categoría';
const methodById = (id) => PAYMENT_METHODS.find((m) => m.id === id);
const commissionPct = (method) =>
  method.commissionKey ? Number(state.settings.commissions[method.commissionKey]) || 0 : 0;

function jarBalances() {
  const bal = { ...state.settings.initialBalances };
  for (const m of state.movements) bal[m.jar] = (bal[m.jar] || 0) + m.amount;
  return bal;
}

/* ---------------- Toast / errores visibles ---------------- */
let toastTimer = null;
function toast(msg, { actionLabel = null, onAction = null, error = false, ms = 6000 } = {}) {
  const root = $('#toast-root');
  root.innerHTML = `<div class="toast${error ? ' error' : ''}"><span class="grow">${esc(msg)}</span>${
    actionLabel ? `<button type="button" id="toast-action">${esc(actionLabel)}</button>` : ''}</div>`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { root.innerHTML = ''; }, ms);
  if (actionLabel) $('#toast-action').onclick = () => { root.innerHTML = ''; onAction?.(); };
}
function showError(err, context = 'Algo salió mal') {
  console.error(context, err?.stack || err);
  const detail = typeof formatSyncError === 'function'
    ? formatSyncError(err)
    : (err?.message || String(err));
  toast(`${context}: ${detail}`, { error: true, ms: 12000 });
}

/* ---------------- Hojas (sheets) ---------------- */
function openSheet(html, onMount) {
  const root = $('#sheet-root');
  root.innerHTML = `<div class="sheet-scrim" data-close-sheet></div>
    <section class="sheet" role="dialog" aria-modal="true"><div class="sheet-grab"></div>${html}</section>`;
  root.querySelector('[data-close-sheet]').onclick = closeSheet;
  onMount?.(root.querySelector('.sheet'));
}
function closeSheet() {
  $('#sheet-root').innerHTML = '';
  if (syncState.pendingRemoteRefresh && syncReady()) {
    syncState.pendingRemoteRefresh = false;
    refreshFromRemote();
  }
}


/* ---------------- Menú lateral ---------------- */
function openDrawer() {
  const root = $('#drawer-root');
  const item = (action, ic, label) =>
    `<button class="drawer-item" data-drawer="${action}">${icon(ic)}${label}</button>`;
  root.innerHTML = `
    <div class="scrim" id="drawer-scrim"></div>
    <aside class="drawer" id="drawer" aria-label="Menú FreeHell">
      <div class="drawer-head">
        <div><div class="name">FreeHell</div><div class="sub">Cargando como ${esc(state.seller)}</div></div>
        <button class="drawer-close" id="drawer-close" aria-label="Cerrar menú">${icon('x')}</button>
      </div>
      ${item('frascos', 'wallet', 'Frascos')}
      ${item('prestamos', 'hand', 'Préstamos')}
      ${item('gastos', 'receipt', 'Gastos')}
      ${item('calculadora', 'calc', 'Calculadora')}
      ${item('exportar', 'share', 'Exportar')}
      ${item('cuenta', 'sync', 'Cuenta y sincronización')}
      <div class="drawer-foot">${esc(syncStatusInfo().label)}<br>
      Sesión: ${esc(userEmail() || 'sin sesión')} · cargando como ${esc(state.seller)}</div>
    </aside>`;
  requestAnimationFrame(() => {
    $('#drawer').classList.add('open');
    $('#drawer-scrim').classList.add('open');
  });
  const close = () => {
    $('#drawer')?.classList.remove('open');
    $('#drawer-scrim')?.classList.remove('open');
    setTimeout(() => { root.innerHTML = ''; }, 300);
  };
  $('#drawer-scrim').onclick = close;
  $('#drawer-close').onclick = close;
  $$('[data-drawer]', root).forEach((btn) => {
    btn.onclick = () => {
      const a = btn.dataset.drawer;
      close();
      setTimeout(() => {
        if (a === 'calculadora') openCalculator();
        else if (a === 'exportar') openExport();
        else if (a === 'cuenta') openAccount();
        else { state.returnTo = 'inicio'; go(a); }
      }, 220);
    };
  });
}

/* ---------------- Cálculos de inicio ---------------- */
function salesStats() {
  const now = new Date();
  const today = todayKey(now);
  const month = monthKey(now);
  const ws = weekStart(now);
  const we = new Date(ws); we.setDate(we.getDate() + 7);
  const inRange = (s, from, to) => { const d = new Date(s.date); return d >= from && d < to; };
  const monthSales = state.sales.filter((s) => s.date.slice(0, 7) === month);
  // Marca del círculo: 100, o el máximo de meses anteriores si se superó.
  const byMonth = {};
  for (const s of state.sales) {
    const k = s.date.slice(0, 7);
    if (k !== month) byMonth[k] = (byMonth[k] || 0) + (s.articles || 0);
  }
  const goal = Math.max(state.settings.ringGoalFloor || 100, ...Object.values(byMonth), 0);
  const sum = (list) => ({
    ops: list.length,
    articles: list.reduce((a, s) => a + (s.articles || 0), 0),
    total: list.reduce((a, s) => a + (s.total || 0), 0),
    profit: list.reduce((a, s) => a + (s.netProfit || 0), 0),
  });
  return {
    month: sum(monthSales), goal,
    today: sum(state.sales.filter((s) => s.date.slice(0, 10) === today)),
    week: sum(state.sales.filter((s) => inRange(s, ws, we))),
  };
}

function photoHtml(g, cls = 'photo') {
  const url = g.photo ? blobUrl(g.id, g.photo) : null;
  if (url) return `<img class="${cls}" src="${url}" alt="${esc(g.name)} ${esc(g.color)}">`;
  const initial = esc((g.name || 'F').trim().charAt(0).toUpperCase() || 'F');
  return `<div class="${cls === 'photo' ? 'photo-placeholder' : cls}">${initial}</div>`;
}

/* ---------------- Vista: Inicio ---------------- */
function viewInicio() {
  const st = salesStats();
  const bal = jarBalances();
  const disponibles = state.garments.filter((g) => totalQty(g) > 0).length;
  const sinStock = state.garments.length - disponibles;
  const gastosMesList = allExpenses().filter((e) => e.date.slice(0, 7) === monthKey());
  const gastosMes = gastosMesList.filter((e) => e.kind === 'negocio')
    .reduce((a, e) => a + e.amount, 0);
  const retirosMes = gastosMesList.filter((e) => e.kind === 'personal')
    .reduce((a, e) => a + e.amount, 0);
  const deudaPrestamos = state.loans.reduce(
    (a, l) => a + Math.max(0, (l.installments - (l.paidCount || 0)) * l.installmentValue), 0);
  const pct = Math.min(1, st.goal ? st.month.articles / st.goal : 0);
  const R = 84, C = 2 * Math.PI * R;
  const dark = document.documentElement.dataset.theme === 'dark';
  const jarLine = (id, label) =>
    `<div class="jar-line"><span>${label}</span><b>${money(bal[id] || 0)}</b></div>`;
  const last = state.sales.slice(0, 3);

  return `<main>
    <div class="topbar">
      <button class="brand-btn" data-action="drawer" aria-label="Abrir menú">${icon('menu')}FreeHell</button>
      <button class="icon-btn" data-action="theme" aria-label="Cambiar tema claro u oscuro">${icon(dark ? 'sun' : 'moon')}</button>
    </div>
    <div class="row" style="flex-wrap:wrap">
      <button class="seller-chip" data-action="seller">Cargando como <b>${esc(state.seller)}</b> · cambiar</button>
      ${syncChipHtml()}
    </div>
    ${alertsHtml()}

    <div class="ring-wrap"><div class="ring">
      <svg viewBox="0 0 200 200">
        <circle class="track" cx="100" cy="100" r="${R}" fill="none" stroke-width="15"/>
        <circle class="bar" cx="100" cy="100" r="${R}" fill="none" stroke-width="15"
          stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct)}"/>
      </svg>
      <div class="ring-center">
        <div class="ring-count">${st.month.articles}</div>
        <div class="ring-goal">de ${st.goal} artículos este mes</div>
        <div class="ring-money">vendido <b>${money(st.month.total)}</b><br>
        ganancia neta <b>${money(st.month.profit)}</b></div>
      </div>
    </div></div>

    <button class="btn primary block" data-action="go-vender">${icon('bag')}Registrar venta</button>

    <div class="cards-2">
      <div class="card"><div class="label">${icon('bag')}Ventas hoy</div>
        <div class="value">${st.today.ops}</div>
        <div class="small muted">${st.today.articles} artículos · ${money(st.today.total)}</div></div>
      <div class="card"><div class="label">${icon('chart')}Ventas esta semana</div>
        <div class="value">${st.week.ops}</div>
        <div class="small muted">${st.week.articles} artículos · ${money(st.week.total)}</div></div>
      <button class="card" data-action="go-gastos">
        <div class="label">${icon('receipt')}Gastos del mes</div>
        <div class="value">${money(gastosMes)}</div>
        <div class="small muted">negocio incl. cuotas de préstamos · retiros ${money(retirosMes)}</div></button>
      <button class="card" data-action="go-prestamos">
        <div class="label">${icon('hand')}Préstamos</div>
        <div class="value">${money(deudaPrestamos)}</div>
        <div class="small muted">total adeudado · tocá para ver</div></button>
    </div>

    <button class="card wide" data-action="go-catalogo">
      <div class="label">${icon('shirt')}Catálogo</div>
      <div class="value">${disponibles} disponibles</div>
      <div class="small muted">${sinStock} sin stock · tocá para ver y cargar prendas</div>
    </button>

    <button class="card wide" data-action="go-frascos">
      <div class="label" style="margin-bottom:6px">${icon('wallet')}Frascos</div>
      ${jarLine('mercadopago', 'Mercado Pago')}
      ${jarLine('efectivo', 'Efectivo')}
      ${jarLine('gocuotas', 'Go Cuotas por cobrar')}
      ${jarLine('prestamos', 'Préstamos')}
      ${(bal.mel || 0) !== 0 ? `<div class="jar-line"><span>Mel</span><b>${personDebtText('mel', bal.mel)}</b></div>` : ''}
      ${(bal.axel || 0) !== 0 ? `<div class="jar-line"><span>Axel</span><b>${personDebtText('axel', bal.axel)}</b></div>` : ''}
    </button>

    <h2>Últimas ventas</h2>
    <div class="card">
      ${last.length ? last.map((s) => `<div class="sale-line">
          <div class="grow"><b>${esc(s.items.map((i) => `${i.name} ${i.color} ${i.size}`).join(', '))}</b>
          <div class="small muted">${fmtDateTime(s.date)} · ${esc(s.payments.map((p) => methodById(p.method)?.label || p.method).join(' + '))} · cargó ${esc(s.seller)}${s.balanceDue > 0 ? ` · saldo ${money(s.balanceDue)}` : ''}</div></div>
          <b>${money(s.total)}</b></div>`).join('')
        : '<div class="empty">Todavía no hay ventas.<br>Cargá prendas en Catálogo y registrá la primera venta.</div>'}
    </div>
  </main>`;
}

/* ---------------- Catálogo ---------------- */
function filterGarments(list, f, { onlyAvailable = false } = {}) {
  const q = f.q.trim().toLowerCase();
  return list.filter((g) => {
    if (onlyAvailable && totalQty(g) === 0) return false;
    if (f.cat === 'sin' && g.categoryId) return false;
    if (f.cat !== 'todas' && f.cat !== 'sin' && g.categoryId !== f.cat) return false;
    if (f.size && !(g.sizes || []).some((s) => s.size === f.size && s.qty > 0)) return false;
    if (q && !`${g.name} ${g.color} ${catName(g.categoryId)}`.toLowerCase().includes(q)) return false;
    return true;
  });
}
function sortGarments(list) {
  return [...list].sort((a, b) => {
    const oa = totalQty(a) === 0 ? 1 : 0, ob = totalQty(b) === 0 ? 1 : 0;
    if (oa !== ob) return oa - ob;
    return catName(a.categoryId).localeCompare(catName(b.categoryId))
      || a.name.localeCompare(b.name) || a.color.localeCompare(b.color);
  });
}
function allSizes() {
  const set = new Set();
  for (const g of state.garments) for (const s of g.sizes || []) if (s.qty > 0) set.add(s.size);
  return [...set].sort((a, b) => (parseFloat(a) || 0) - (parseFloat(b) || 0) || a.localeCompare(b));
}
function chipsHtml(f, action) {
  const chip = (id, label) =>
    `<button class="chip${f.cat === id ? ' active' : ''}" data-action="${action}" data-cat="${esc(id)}">${esc(label)}</button>`;
  return `<div class="chips">${chip('todas', 'Todas')}${
    state.categories.map((c) => chip(c.id, c.name)).join('')}${chip('sin', 'sin categoría')}</div>`;
}
function sizeFilterHtml(f, action) {
  return `<select class="select" data-action-change="${action}" aria-label="Filtrar por talle">
    <option value="">Todos los talles</option>
    ${allSizes().map((s) => `<option value="${esc(s)}"${f.size === s ? ' selected' : ''}>Talle ${esc(s)}</option>`).join('')}
  </select>`;
}
function garmentCard(g, { sell = false } = {}) {
  const st = stockState(g);
  const inCart = sell ? state.cart.filter((i) => i.garmentId === g.id).reduce((a, i) => a + i.qty, 0) : 0;
  return `<div class="garment${st.id === 'sin' ? ' out' : ''}${inCart ? ' in-cart' : ''}" data-garment="${g.id}">
    ${photoHtml(g)}
    <button class="info" data-action="${sell ? 'sell-pick' : 'garment-detail'}" data-id="${g.id}" style="text-align:left">
      <span class="name">${esc(g.name)} · ${esc(g.color)}</span>
      <span class="small muted">${esc(catName(g.categoryId))}</span>
      <span class="price">${money(g.price)}</span>
      <span class="sizes">${esc(sizesLabel(g) || 'sin talles')}</span>
      ${inCart ? `<span class="tag in-cart-tag">En el carrito · ${inCart}</span>`
                : `<span class="tag ${st.id}">${st.label}</span>`}
    </button>
    ${sell ? '' : `<div class="actions">
      <button class="mini-btn" data-action="garment-edit" data-id="${g.id}" aria-label="Editar">${icon('edit')}</button>
      <button class="mini-btn danger" data-action="garment-delete" data-id="${g.id}" aria-label="Borrar">${icon('trash')}</button>
    </div>`}
  </div>`;
}

function viewCatalogo() {
  const f = state.catalog;
  const list = sortGarments(filterGarments(state.garments, f, { onlyAvailable: f.onlyAvailable }));
  const disponibles = state.garments.filter((g) => totalQty(g) > 0).length;
  return `<main>
    <h1>Catálogo</h1>
    ${typeof syncState !== 'undefined' && syncState.recovery ? `<div class="alert-card" style="margin-bottom:12px">
      <div class="grow"><b>Prenda por recuperar</b>
      <div class="small muted">${esc(syncState.recovery.name)} · ${esc(syncState.recovery.color)}
      no quedó confirmada en la nube. La copia local sigue guardada.</div></div>
      <div class="alert-actions"><button class="btn primary small-btn" data-action="garment-recover">Restaurar</button>
      <button class="btn small-btn" data-action="garment-recover-discard">Descartar</button></div></div>` : ''}
    <p class="muted" style="margin-top:-8px">${disponibles} disponibles · ${state.garments.length - disponibles} sin stock</p>
    <input class="search" type="search" placeholder="Buscar por nombre o color" value="${esc(f.q)}"
      data-action-input="catalog-q" aria-label="Buscar prenda">
    ${chipsHtml(f, 'catalog-cat')}
    <div class="filters-row">
      ${sizeFilterHtml(f, 'catalog-size')}
      <span class="switch-row"><button class="switch${f.onlyAvailable ? ' on' : ''}"
        data-action="catalog-only" role="switch" aria-checked="${f.onlyAvailable}" aria-label="Solo disponibles"></button>
        Solo disponibles</span>
    </div>
    <div class="row" style="margin-top:14px">
      <button class="btn primary grow" data-action="garment-new">${icon('plus')}Nueva prenda</button>
      <button class="btn" data-action="categories">Categorías</button>
    </div>
    <div class="garment-list">
      ${list.length ? list.map((g) => garmentCard(g)).join('')
        : `<div class="empty">${state.garments.length
            ? 'Ninguna prenda coincide con esos filtros.'
            : 'El catálogo está vacío.<br>Tocá <b>+ Nueva prenda</b> para cargar el stock que ya tienen, con talles, costo y precio.'}</div>`}
    </div>
  </main>`;
}

/* Formulario de prenda (nueva / editar) */
function openGarmentForm(garment = null) {
  const g = garment || { name: '', color: '', categoryId: '', price: '', cost: '', sizes: [{ size: '', qty: 1 }], photo: null };
  let photoBlob = g.photo || null;
  let photoChanged = false;
  const sizeRow = (s = { size: '', qty: 1 }) => `<div class="size-row">
      <input class="input" data-size-name placeholder="Talle (90, M…)" value="${esc(s.size)}">
      <input class="input" data-size-qty type="number" min="0" step="1" inputmode="numeric" placeholder="Cant." value="${s.qty}">
      <button type="button" class="mini-btn danger" data-remove-size aria-label="Quitar talle">${icon('trash')}</button>
    </div>`;
  openSheet(`<h2>${garment ? 'Editar prenda' : 'Nueva prenda'}</h2>
    <div class="error-box" data-error hidden></div>
    <form id="garment-form">
      <div class="field"><label>Foto</label>
        <button type="button" class="photo-pick" id="photo-pick">
          <span id="photo-preview">${photoBlob ? `<img src="${blobUrl(g.id, photoBlob)}" alt="">` : '<span class="photo-placeholder">F</span>'}</span>
          <span><b>${photoBlob ? 'Cambiar foto' : 'Agregar foto'}</b><br>
          <span class="small muted">Se comprime sola antes de guardar.</span></span>
        </button>
        <input type="file" id="photo-input" accept="image/*" hidden>
      </div>
      <div class="grid-2">
        <div class="field"><label>Nombre / modelo</label>
          <input class="input" name="name" required placeholder="Conjunto Aurora" value="${esc(g.name)}"></div>
        <div class="field"><label>Color</label>
          <input class="input" name="color" required placeholder="negro" value="${esc(g.color)}"></div>
      </div>
      <div class="field"><label>Categoría (opcional)</label>
        <select class="input" name="categoryId">
          <option value="">sin categoría</option>
          ${state.categories.map((c) => `<option value="${c.id}"${g.categoryId === c.id ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}
        </select></div>
      <div class="grid-2">
        <div class="field"><label>Precio de venta</label>
          <input class="input" name="price" inputmode="numeric" placeholder="12000" value="${g.price || ''}"></div>
        <div class="field"><label>Costo</label>
          <input class="input" name="cost" inputmode="numeric" placeholder="6000" value="${g.cost || ''}"></div>
      </div>
      <div class="field"><label>Talles y cantidades</label>
        <div id="size-rows">${(g.sizes?.length ? g.sizes : [{ size: '', qty: 1 }]).map(sizeRow).join('')}</div>
        <button type="button" class="btn small-btn" id="add-size">${icon('plus')}Agregar talle</button>
      </div>
      <button class="btn primary block" type="submit">${garment ? 'Guardar cambios' : 'Guardar prenda'}</button>
      <button class="btn block" type="button" data-close style="margin-top:10px">Cancelar</button>
    </form>`, (sheet) => {
    const err = (msg) => { const b = sheet.querySelector('[data-error]'); b.hidden = false; b.textContent = msg; b.scrollIntoView({ behavior: 'smooth' }); };
    sheet.querySelector('[data-close]').onclick = closeSheet;
    sheet.querySelector('#add-size').onclick = () => {
      sheet.querySelector('#size-rows').insertAdjacentHTML('beforeend', sizeRow());
      bindSizeRows();
    };
    const bindSizeRows = () => $$('[data-remove-size]', sheet).forEach((b) => {
      b.onclick = () => { if ($$('.size-row', sheet).length > 1) b.closest('.size-row').remove(); };
    });
    bindSizeRows();
    const fileInput = sheet.querySelector('#photo-input');
    sheet.querySelector('#photo-pick').onclick = () => fileInput.click();
    fileInput.onchange = async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      try {
        photoBlob = await compressPhoto(file);
        photoChanged = true;
        sheet.querySelector('#photo-preview').innerHTML =
          `<img src="${URL.createObjectURL(photoBlob)}" alt="">`;
      } catch (e) { err(e.message); }
    };
    sheet.querySelector('#garment-form').onsubmit = async (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      const name = String(fd.get('name')).trim();
      const color = String(fd.get('color')).trim();
      const price = parseMoney(fd.get('price'));
      const cost = parseMoney(fd.get('cost'));
      const sizes = $$('.size-row', sheet).map((row) => ({
        size: row.querySelector('[data-size-name]').value.trim(),
        qty: Math.max(0, parseInt(row.querySelector('[data-size-qty]').value, 10) || 0),
      })).filter((s) => s.size);
      if (!name || !color) return err('Falta el nombre o el color de la prenda.');
      if (price <= 0) return err('Cargá el precio de venta (mayor a $0).');
      if (!sizes.length) return err('Cargá al menos un talle con su cantidad.');
      const dup = sizes.map((s) => s.size).filter((s, i, a) => a.indexOf(s) !== i);
      if (dup.length) return err(`El talle ${dup[0]} está repetido: dejá una sola fila por talle.`);
      try {
        if (!syncReady()) throw new Error('La sincronización todavía no está verificada. Esperá a que diga Sincronizado o revisá Cuenta y sincronización.');
        const record = {
          id: garment?.id || newId('g'), name, color,
          categoryId: fd.get('categoryId') || null,
          price, cost, sizes,
          photo: photoBlob, demo: garment?.demo || false,
          realmId: syncState.realmId,
          owner: garment?.owner || syncState.user.userId,
          createdAt: garment?.createdAt || new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        // Copia local de recuperación (no sincroniza): si el servidor
        // revierte la prenda, no desaparece en silencio.
        await setLocalMeta('pendingGarment', {
          record, savedAt: new Date().toISOString(), realmId: syncState.realmId,
        });
        syncState.recovery = record;
        await db.garments.put(record);
        if (photoChanged) forgetBlobUrl(record.id);
        closeSheet();
        await refresh();
        if (!navigator.onLine) {
          toast('Prenda guardada en este celular. Se sincroniza al volver internet; quedó una copia de recuperación hasta confirmarla.');
          return;
        }
        try {
          await syncNow();
          const saved = await db.garments.get(record.id);
          if (!saved || saved.realmId !== syncState.realmId) {
            throw new Error('El servidor no aceptó la prenda y la quitó de la copia sincronizada.');
          }
          await setLocalMeta('pendingGarment', null);
          syncState.recovery = null;
          await refresh();
          toast(garment ? 'Prenda actualizada y sincronizada.' : 'Prenda guardada y sincronizada.');
        } catch (syncErr) {
          syncState.lastSyncError = formatSyncError(syncErr);
          await refresh().catch(() => {});
          toast(`La prenda no quedó sincronizada: ${formatSyncError(syncErr)} Quedó guardada una copia de recuperación en Inicio/Cuenta para restaurarla.`,
            { error: true, ms: 14000, actionLabel: 'Ver recuperación', onAction: openAccount });
        }
      } catch (e) { err(`No se pudo guardar: ${e.message}`); }
    };
  });
}

function openGarmentDetail(id) {
  const g = state.garments.find((x) => x.id === id);
  if (!g) return;
  const st = stockState(g);
  openSheet(`
    ${g.photo ? `<img class="detail-photo" src="${blobUrl(g.id, g.photo)}" alt="">`
      : `<div class="detail-placeholder">${esc((g.name || 'F').charAt(0).toUpperCase())}</div>`}
    <h2 style="margin-top:16px">${esc(g.name)} · ${esc(g.color)}</h2>
    <p class="muted" style="margin-top:-8px">${esc(catName(g.categoryId))} · <span class="tag ${st.id}">${st.label}</span></p>
    <div class="kv"><span>Precio de venta</span><b>${money(g.price)}</b></div>
    <div class="kv"><span>Costo</span><b>${money(g.cost)}</b></div>
    <div class="kv"><span>Ganancia por unidad</span><b>${money(g.price - g.cost)}</b></div>
    <h2>Talles</h2>
    <div id="detail-sizes">
      ${(g.sizes || []).map((s) => `<div class="kv"><span>Talle <b>${esc(s.size)}</b></span>
        <span class="stepper">
          <button data-step="-1" data-size="${esc(s.size)}" aria-label="Quitar uno">−</button>
          <span class="n">${s.qty}</span>
          <button data-step="1" data-size="${esc(s.size)}" aria-label="Agregar uno">+</button>
        </span></div>`).join('') || '<p class="muted">Sin talles cargados.</p>'}
    </div>
    <div class="row" style="margin-top:18px">
      <button class="btn primary grow" id="detail-sell" ${totalQty(g) === 0 ? 'disabled' : ''}>${icon('bag')}Vender</button>
      <button class="btn" id="detail-edit">${icon('edit')}Editar</button>
    </div>
    <button class="btn block" data-close style="margin-top:10px">Cerrar</button>`, (sheet) => {
    sheet.querySelector('[data-close]').onclick = closeSheet;
    sheet.querySelector('#detail-edit').onclick = () => openGarmentForm(g);
    sheet.querySelector('#detail-sell').onclick = () => { closeSheet(); go('vender'); openSellPick(g.id); };
    $$('[data-step]', sheet).forEach((b) => {
      b.onclick = async () => {
        try {
          const fresh = await db.garments.get(id);
          const row = fresh.sizes.find((s) => s.size === b.dataset.size);
          row.qty = Math.max(0, row.qty + Number(b.dataset.step));
          fresh.updatedAt = new Date().toISOString();
          await db.garments.put(fresh);
          await loadData();
          openGarmentDetail(id);
          render();
        } catch (e) { showError(e, 'No se pudo ajustar el stock'); }
      };
    });
  });
}

async function deleteGarment(id) {
  const g = state.garments.find((x) => x.id === id);
  if (!g) return;
  openSheet(`<h2>¿Borrar esta prenda?</h2>
    <p><b>${esc(g.name)} · ${esc(g.color)}</b></p>
    <p class="muted">Borrar es para errores de carga. Si simplemente se agotó, mejor dejala
    sin stock: cuando vuelva a ingresar es más fácil recargarla.</p>
    <button class="btn primary block" id="del-yes">Sí, borrar</button>
    <button class="btn block" data-close style="margin-top:10px">Cancelar</button>`, (sheet) => {
    sheet.querySelector('[data-close]').onclick = closeSheet;
    sheet.querySelector('#del-yes').onclick = async () => {
      try {
        await db.garments.delete(id);
        forgetBlobUrl(id);
        closeSheet(); await refresh();
        toast('Prenda borrada del catálogo.');
      } catch (e) { showError(e, 'No se pudo borrar'); }
    };
  });
}

function openCategories() {
  const renderList = () => state.categories.map((c) => {
    const count = state.garments.filter((g) => g.categoryId === c.id).length;
    return `<div class="list-row"><span class="grow">${esc(c.name)}
        <span class="small muted">· ${count} prenda${count === 1 ? '' : 's'}</span></span>
      <button class="mini-btn" data-cat-edit="${c.id}" aria-label="Editar categoría">${icon('edit')}</button>
      <button class="mini-btn danger" data-cat-del="${c.id}" aria-label="Borrar categoría">${icon('trash')}</button>
    </div>`;
  }).join('');
  openSheet(`<h2>Categorías</h2>
    <p class="muted small">Si borrás una categoría, sus prendas quedan <b>sin categoría</b> (no se borran).</p>
    <div id="cat-list">${renderList()}</div>
    <form id="cat-add" class="row" style="margin-top:16px">
      <input class="input grow" name="name" placeholder="Nueva categoría" required>
      <button class="btn primary" type="submit">Crear</button>
    </form>
    <button class="btn block" data-close style="margin-top:14px">Cerrar</button>`, (sheet) => {
    sheet.querySelector('[data-close]').onclick = closeSheet;
    const bind = () => {
      $$('[data-cat-edit]', sheet).forEach((b) => { b.onclick = () => editCategory(b.dataset.catEdit); });
      $$('[data-cat-del]', sheet).forEach((b) => { b.onclick = () => deleteCategory(b.dataset.catDel); });
    };
    bind();
    sheet.querySelector('#cat-add').onsubmit = async (ev) => {
      ev.preventDefault();
      const name = new FormData(ev.target).get('name').trim();
      if (!name) return;
      try {
        await db.categories.add({ id: newId('cat'), name, sort: state.categories.length });
        await loadData(); openCategories(); render();
      } catch (e) { showError(e, 'No se pudo crear la categoría'); }
    };
    function editCategory(id) {
      const c = state.categories.find((x) => x.id === id);
      openSheet(`<h2>Editar categoría</h2>
        <form id="cat-edit"><div class="field"><label>Nombre</label>
          <input class="input" name="name" value="${esc(c.name)}" required></div>
          <button class="btn primary block" type="submit">Guardar</button>
          <button class="btn block" type="button" id="cat-back" style="margin-top:10px">Volver</button></form>`,
      (s2) => {
        s2.querySelector('#cat-back').onclick = openCategories;
        s2.querySelector('#cat-edit').onsubmit = async (ev) => {
          ev.preventDefault();
          try {
            await db.categories.update(id, { name: new FormData(ev.target).get('name').trim() });
            await loadData(); openCategories(); render();
          } catch (e) { showError(e, 'No se pudo editar la categoría'); }
        };
      });
    }
    function deleteCategory(id) {
      const c = state.categories.find((x) => x.id === id);
      openSheet(`<h2>¿Borrar “${esc(c.name)}”?</h2>
        <p class="muted">Sus prendas quedan sin categoría y siguen en el catálogo.</p>
        <button class="btn primary block" id="cat-del-yes">Sí, borrar categoría</button>
        <button class="btn block" id="cat-back" style="margin-top:10px">Cancelar</button>`, (s2) => {
        s2.querySelector('#cat-back').onclick = openCategories;
        s2.querySelector('#cat-del-yes').onclick = async () => {
          try {
            await db.transaction('rw', db.categories, db.garments, async () => {
              const affected = await db.garments.where('categoryId').equals(id).toArray();
              for (const g of affected) await db.garments.update(g.id, { categoryId: null });
              await db.categories.delete(id);
            });
            await loadData(); openCategories(); render();
            toast('Categoría borrada. Sus prendas quedaron sin categoría.');
          } catch (e) { showError(e, 'No se pudo borrar la categoría'); }
        };
      });
    }
  });
}

/* ---------------- Vender ---------------- */
const cartTotal = () => state.cart.reduce((a, i) => a + i.price * i.qty, 0);
const cartProfit = () => state.cart.reduce((a, i) => a + (i.price - i.cost) * i.qty, 0);
const cartArticles = () => state.cart.filter((i) => !i.gift).reduce((a, i) => a + i.qty, 0);
const dueNow = () => (state.pay.sena ? Math.min(parseMoney(state.pay.paidNow), cartTotal()) : cartTotal());
const inCartQty = (garmentId, size) =>
  state.cart.filter((i) => i.garmentId === garmentId && i.size === size).reduce((a, i) => a + i.qty, 0);

function viewVender() {
  const f = state.sell;
  const list = sortGarments(filterGarments(state.garments, f, { onlyAvailable: true }));
  const total = cartTotal();
  const pay = state.pay;
  const due = dueNow();
  const rowsNet = pay.split ? pay.rows.reduce((a, r) => a + parseMoney(r.net), 0) : due;

  const payRowHtml = (r, idx) => {
    const m = methodById(r.method);
    const net = pay.split ? parseMoney(r.net) : due;
    const pct = commissionPct(m);
    const charged = grossUp(net, pct);
    return `<div style="margin-top:12px">
      ${pay.split ? `<div class="row">
          <select class="input grow" data-pay-method="${idx}">
            ${PAYMENT_METHODS.map((mm) => `<option value="${mm.id}"${mm.id === r.method ? ' selected' : ''}>${mm.label}</option>`).join('')}
          </select>
          <input class="input" style="width:130px" data-pay-net="${idx}" inputmode="numeric"
            placeholder="Neto" value="${esc(r.net)}">
          <button class="mini-btn danger" data-pay-remove="${idx}" aria-label="Quitar pago">${icon('trash')}</button>
        </div>` : ''}
      <div class="small muted" style="margin-top:4px">
        ${pct ? `${m.label}: comisión ${pct}% → cobrar <b>${money(charged)}</b> para recibir ${money(net)} netos`
              : `${m.label}: entra ${money(net)} al frasco ${JARS.find((j) => j.id === m.jar).label}`}
      </div>
    </div>`;
  };

  return `<main>
    <h1>Vender</h1>
    <input class="search" type="search" placeholder="Buscar prenda disponible" value="${esc(f.q)}"
      data-action-input="sell-q" aria-label="Buscar prenda">
    ${chipsHtml(f, 'sell-cat')}
    <div class="filters-row">${sizeFilterHtml(f, 'sell-size')}
      <span class="small muted">Solo se muestran prendas con stock.</span></div>
    <div class="garment-list">
      ${list.length ? list.map((g) => garmentCard(g, { sell: true })).join('')
        : `<div class="empty">${state.garments.length
            ? 'No hay prendas disponibles con esos filtros.'
            : 'Todavía no hay prendas cargadas.<br>Primero cargá el stock en <b>Catálogo</b>.'}</div>`}
    </div>

    <h2>Carrito ${state.cart.length ? `· ${cartArticles()} artículo${cartArticles() === 1 ? '' : 's'}` : ''}</h2>
    <div class="card">
      ${state.cart.length ? state.cart.map((i, idx) => {
        const g = state.garments.find((x) => x.id === i.garmentId);
        return `<div class="cart-item">
          ${g ? photoHtml(g, 'photo') : '<div class="photo-placeholder">F</div>'}
          <div class="grow"><b>${esc(i.name)} · ${esc(i.color)}</b>
            <div class="small muted">Talle ${esc(i.size)}${i.gift ? ' · regalito' : ''} · ${money(i.price)} c/u</div>
            <button class="link-btn" data-action="cart-edit" data-idx="${idx}">Editar precio / regalito</button></div>
          <span class="stepper">
            <button data-action="cart-step" data-idx="${idx}" data-step="-1" aria-label="Quitar uno">−</button>
            <span class="n">${i.qty}</span>
            <button data-action="cart-step" data-idx="${idx}" data-step="1" aria-label="Agregar uno">+</button>
          </span>
          <b style="min-width:74px;text-align:right">${money(i.price * i.qty)}</b>
        </div>`;
      }).join('') : '<div class="empty">Tocá una prenda de arriba para agregarla al carrito.</div>'}
      ${total > 50000 && !state.cart.some((i) => i.gift)
        ? `<p class="small muted" style="margin:12px 0 0">La compra supera $50.000: si quieren, pueden sumar un regalito agregando una prenda y tocando “Editar” en el carrito.</p>` : ''}
      <div class="total-line" style="margin-top:10px"><span>Total</span><b>${money(total)}</b></div>
      <div class="total-line small muted"><span>Ganancia neta de esta venta</span><span>${money(cartProfit())}</span></div>
    </div>

    <h2>Clienta (opcional)</h2>
    <div class="grid-2">
      <input class="input" placeholder="Nombre" value="${esc(state.customer.name)}" data-action-input="cust-name">
      <input class="input" placeholder="Teléfono" inputmode="tel" value="${esc(state.customer.phone)}" data-action-input="cust-phone">
    </div>

    <h2>Pago</h2>
    <div class="filters-row" style="margin-bottom:12px">
      <span class="switch-row"><button class="switch${pay.split ? ' on' : ''}" data-action="pay-split"
        role="switch" aria-checked="${pay.split}" aria-label="Pago dividido"></button>Pago dividido</span>
      <span class="switch-row"><button class="switch${pay.sena ? ' on' : ''}" data-action="pay-sena"
        role="switch" aria-checked="${pay.sena}" aria-label="Seña"></button>Seña</span>
      <button class="seller-chip" data-action="seller">Carga <b>${esc(state.seller)}</b></button>
    </div>
    ${pay.sena ? `<div class="field"><label>Cuánto paga ahora (seña)</label>
      <input class="input" inputmode="numeric" placeholder="Ej: 6000" value="${esc(pay.paidNow)}" data-action-input="pay-paidnow">
      <p class="small muted">Saldo que queda debiendo: <b>${money(Math.max(0, total - due))}</b>.
      La prenda ya cuenta como vendida y sale del stock.</p></div>` : ''}
    ${pay.split ? '' : `<div class="pay-methods">
      ${PAYMENT_METHODS.map((m) => {
        const pct = commissionPct(m);
        return `<button class="pay-btn${pay.rows[0].method === m.id ? ' active' : ''}"
          data-action="pay-method" data-method="${m.id}">${m.label}
          <small>${pct ? `comisión ${pct}% · cobrar ${money(grossUp(due, pct))}` : `cobrar ${money(due)}`}</small></button>`;
      }).join('')}
    </div>`}
    ${pay.rows.map(payRowHtml).join('')}
    ${pay.split ? `<button class="btn small-btn" data-action="pay-add" style="margin-top:12px">${icon('plus')}Agregar parte del pago</button>
      <p class="small ${Math.abs(rowsNet - due) < 1 ? 'muted' : ''}" style="${Math.abs(rowsNet - due) < 1 ? '' : 'color:var(--danger);font-weight:700'}">
        Partes cargadas: ${money(rowsNet)} de ${money(due)} a cobrar ahora.</p>` : ''}

    <button class="btn primary block" data-action="finalize" style="margin-top:20px"
      ${state.cart.length ? '' : 'disabled'}>${icon('check')}Finalizar venta · ${money(total)}</button>
  </main>`;
}

function addToCart(g, size, { qty = 1, price = g.price, gift = false } = {}) {
  const existing = state.cart.find((i) =>
    i.garmentId === g.id && i.size === size && i.gift === gift && i.price === price);
  if (existing) existing.qty += qty;
  else state.cart.push({
    garmentId: g.id, name: g.name, color: g.color, size,
    qty, price, cost: g.cost, gift,
  });
  render();
  toast(`${g.name} ${g.color} talle ${size} agregado al carrito.`);
}

function openSellPick(garmentId) {
  const g = state.garments.find((x) => x.id === garmentId);
  if (!g) return;
  const availableSizes = (g.sizes || [])
    .map((s) => ({ ...s, available: s.qty - inCartQty(g.id, s.size) }))
    .filter((s) => s.available > 0);

  if (!availableSizes.length) {
    toast('Esa prenda ya está toda en el carrito.', { error: true });
    return;
  }
  // Un solo talle disponible: se carga directo, sin elegir nada.
  if (availableSizes.length === 1) {
    addToCart(g, availableSizes[0].size);
    return;
  }
  // Varios talles: hoja chica solo para elegir el talle, como en el mockup.
  openSheet(`
    <h2 style="margin-bottom:4px">${esc(g.name)}</h2>
    <p class="muted" style="margin:0 0 16px">${esc(g.color)} · ${money(g.price)} · elegí el talle</p>
    <div class="size-pick">
      ${availableSizes.map((s) => `<button class="size-btn" data-pick-size="${esc(s.size)}">
        Talle ${esc(s.size)}<small>${s.available} disponible${s.available === 1 ? '' : 's'}</small></button>`).join('')}
    </div>
    <button class="btn block" data-close style="margin-top:16px">Cancelar</button>`, (sheet) => {
    sheet.querySelector('[data-close]').onclick = closeSheet;
    $$('[data-pick-size]', sheet).forEach((b) => {
      b.onclick = () => { closeSheet(); addToCart(g, b.dataset.pickSize); };
    });
  });
}

/* Editar un ítem ya en el carrito: cantidad, precio/descuento y regalito */
function openCartEdit(idx) {
  const item = state.cart[idx];
  if (!item) return;
  const g = state.garments.find((x) => x.id === item.garmentId);
  const stock = g?.sizes.find((s) => s.size === item.size)?.qty ?? item.qty;
  const othersQty = state.cart.reduce((a, i, j) =>
    a + (j !== idx && i.garmentId === item.garmentId && i.size === item.size ? i.qty : 0), 0);
  const maxQty = Math.max(1, stock - othersQty);
  let qty = item.qty;
  let gift = item.gift;
  const renderSheet = () => {
    openSheet(`
      <h2 style="margin-bottom:4px">${esc(item.name)}</h2>
      <p class="muted" style="margin:0 0 16px">${esc(item.color)} · Talle ${esc(item.size)}</p>
      <div class="grid-2">
        <div class="field"><label>Cantidad</label>
          <span class="stepper">
            <button type="button" id="edit-minus" aria-label="Menos">−</button>
            <span class="n">${qty}</span>
            <button type="button" id="edit-plus" aria-label="Más">+</button>
          </span></div>
        <div class="field"><label>Precio (editable, para descuento)</label>
          <input class="input" id="edit-price" inputmode="numeric" value="${gift ? 0 : item.price}" ${gift ? 'disabled' : ''}></div>
      </div>
      <span class="switch-row" style="margin-bottom:16px">
        <button class="switch${gift ? ' on' : ''}" id="edit-gift" role="switch" aria-checked="${gift}" aria-label="Regalito"></button>
        Regalito ($0, descuenta stock y no cuenta en el círculo)</span>
      <div class="error-box" data-error hidden></div>
      <button class="btn primary block" id="edit-save">Guardar</button>
      <button class="btn block" data-close style="margin-top:10px">Cancelar</button>`, (sheet) => {
      sheet.querySelector('[data-close]').onclick = closeSheet;
      sheet.querySelector('#edit-minus').onclick = () => { qty = Math.max(1, qty - 1); renderSheet(); };
      sheet.querySelector('#edit-plus').onclick = () => { qty = Math.min(maxQty, qty + 1); renderSheet(); };
      sheet.querySelector('#edit-gift').onclick = () => { gift = !gift; renderSheet(); };
      sheet.querySelector('#edit-save').onclick = () => {
        const price = gift ? 0 : parseMoney(sheet.querySelector('#edit-price').value);
        if (!gift && price < 0) {
          const b = sheet.querySelector('[data-error]');
          b.hidden = false; b.textContent = 'El precio no puede ser negativo.'; return;
        }
        item.qty = qty; item.price = price; item.gift = gift;
        closeSheet(); render();
      };
    });
  };
  renderSheet();
}

/* Mini calculadora de vuelto al tocar Efectivo */
function openChangeCalc(cashDue) {
  let paid = '';
  const renderSheet = () => {
    const paidN = parseMoney(paid);
    const diff = paidN - cashDue;
    const quick = [1000, 2000, 5000, 10000, 20000, 50000, 100000]
      .map((bill) => Math.ceil(cashDue / bill) * bill)
      .filter((v, i, a) => v > cashDue && a.indexOf(v) === i).slice(0, 4);
    openSheet(`<h2>Vuelto en efectivo</h2>
      <div class="total-line"><span>Total a cobrar en efectivo</span><b>${money(cashDue)}</b></div>
      <div class="field" style="margin-top:12px"><label>¿Con cuánto te pagan?</label>
        <input class="input" id="change-paid" inputmode="numeric" placeholder="Ej: 40000" value="${esc(paid)}">
        <div class="quick-amounts">
          <button class="chip" data-quick="${cashDue}">Justo ${money(cashDue)}</button>
          ${quick.map((v) => `<button class="chip" data-quick="${v}">${money(v)}</button>`).join('')}
        </div></div>
      <div class="change-result">
        ${paid === '' ? '<div class="muted">Cargá con cuánto te pagan y te digo el vuelto.</div>'
          : diff >= 0 ? `<div class="small muted">Vuelto a dar</div><div class="amount">${money(diff)}</div>`
          : `<div class="small muted">Todavía falta</div><div class="amount">${money(-diff)}</div>`}
      </div>
      <button class="btn primary block" data-close>Listo</button>`, (sheet) => {
      const input = sheet.querySelector('#change-paid');
      input.focus();
      input.oninput = () => {
        paid = input.value;
        const pos = input.selectionStart;
        renderSheet();
        const again = $('#change-paid');
        again.focus(); again.setSelectionRange(pos, pos);
      };
      $$('[data-quick]', sheet).forEach((b) => {
        b.onclick = () => { paid = b.dataset.quick; renderSheet(); };
      });
      sheet.querySelector('[data-close]').onclick = closeSheet;
    });
  };
  renderSheet();
}

async function finalizeSale() {
  const total = cartTotal();
  const due = dueNow();
  const pay = state.pay;
  if (!state.cart.length) return toast('El carrito está vacío.', { error: true });
  if (pay.sena && (due <= 0 || due >= total))
    return toast('La seña tiene que ser mayor a $0 y menor que el total. Si paga todo, apagá Seña.', { error: true });
  const rows = pay.split
    ? pay.rows.map((r) => ({ method: r.method, net: parseMoney(r.net) })).filter((r) => r.net > 0)
    : [{ method: pay.rows[0].method, net: due }];
  if (!rows.length) return toast('Cargá cómo pagan.', { error: true });
  const rowsSum = rows.reduce((a, r) => a + r.net, 0);
  if (Math.abs(rowsSum - due) >= 1)
    return toast(`Las partes del pago suman ${money(rowsSum)} y hay que cobrar ${money(due)} ahora. Ajustá los montos.`, { error: true });

  const sale = {
    id: newId('s'),
    date: new Date().toISOString(),
    seller: state.seller,
    items: state.cart.map((i) => ({ ...i })),
    payments: rows.map((r) => {
      const m = methodById(r.method);
      const pct = commissionPct(m);
      return { method: r.method, net: r.net, commissionPct: pct, charged: grossUp(r.net, pct), jar: m.jar };
    }),
    total, netProfit: cartProfit(), articles: cartArticles(),
    balanceDue: Math.max(0, total - due),
    status: pay.sena ? 'seña' : 'completa',
    customer: { name: state.customer.name.trim(), phone: state.customer.phone.trim() },
    demo: false,
  };

  try {
    await db.transaction('rw', db.garments, db.sales, db.jarMovements, async () => {
      for (const item of sale.items) {
        const g = await db.garments.get(item.garmentId);
        if (!g) throw new Error(`La prenda ${item.name} ya no existe en el catálogo.`);
        const row = g.sizes.find((s) => s.size === item.size);
        if (!row || row.qty < item.qty)
          throw new Error(`No hay stock suficiente de ${item.name} ${item.color} talle ${item.size}.`);
        row.qty -= item.qty;
        g.updatedAt = new Date().toISOString();
        await db.garments.put(g);
      }
      await db.sales.add(sale);
      for (const p of sale.payments) {
        await db.jarMovements.add({
          id: newId('m'), date: sale.date, jar: p.jar, amount: p.net,
          reason: `Venta ${methodById(p.method).label}`, refType: 'sale', refId: sale.id, demo: false,
        });
      }
    });
  } catch (e) {
    return showError(e, 'No se pudo registrar la venta');
  }

  state.cart = [];
  state.pay = { split: false, sena: false, paidNow: '', rows: [{ method: 'efectivo', net: '' }] };
  state.customer = { name: '', phone: '' };
  await loadData();
  go('inicio');
  openSheet(`<div class="success-mark">${icon('check')}</div>
    <h2 style="text-align:center">Venta registrada</h2>
    <div class="kv"><span>Total</span><b>${money(sale.total)}</b></div>
    <div class="kv"><span>Ganancia neta</span><b>${money(sale.netProfit)}</b></div>
    <div class="kv"><span>Artículos</span><b>${sale.articles}</b></div>
    ${sale.balanceDue > 0 ? `<div class="kv"><span>Saldo de seña</span><b>${money(sale.balanceDue)}</b></div>` : ''}
    <p class="small muted">El stock ya se descontó y la plata entró a su frasco.</p>
    <button class="btn primary block" data-close>Listo</button>
    <button class="btn block" id="undo-sale" style="margin-top:10px">Deshacer esta venta</button>`, (sheet) => {
    sheet.querySelector('[data-close]').onclick = closeSheet;
    sheet.querySelector('#undo-sale').onclick = async () => { closeSheet(); await undoSale(sale.id); };
  });
}

async function undoSale(saleId) {
  try {
    await db.transaction('rw', db.garments, db.sales, db.jarMovements, async () => {
      const sale = await db.sales.get(saleId);
      if (!sale) throw new Error('Esa venta ya no existe.');
      for (const item of sale.items) {
        const g = await db.garments.get(item.garmentId);
        if (!g) continue;
        const row = g.sizes.find((s) => s.size === item.size);
        if (row) row.qty += item.qty;
        else g.sizes.push({ size: item.size, qty: item.qty });
        g.updatedAt = new Date().toISOString();
        await db.garments.put(g);
      }
      await db.jarMovements.where('refId').equals(saleId).delete();
      await db.sales.delete(saleId);
    });
    await refresh();
    toast('Venta deshecha: stock y frascos restaurados.');
  } catch (e) { showError(e, 'No se pudo deshacer la venta'); }
}


/* ---------------- Fase 2: helpers comunes ---------------- */
const jarLabel = (id) => JARS.find((j) => j.id === id)?.label || id;
const isPersonJar = (id) => id === 'mel' || id === 'axel';
const personName = (id) => (id === 'mel' ? 'Mel' : 'Axel');
const dateOnly = (iso) => String(iso || '').slice(0, 10);
function addMonths(dateStr, months) {
  const [y, m, d] = dateOnly(dateStr).split('-').map(Number);
  const base = new Date(y, m - 1 + months, 1);
  const last = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
  return todayKey(new Date(base.getFullYear(), base.getMonth(), Math.min(d, last)));
}
function daysUntil(dateStr) {
  const a = new Date(`${todayKey()}T12:00:00`);
  const b = new Date(`${dateOnly(dateStr)}T12:00:00`);
  return Math.round((b - a) / 86400000);
}
function subHeader(title, subtitle = '') {
  return `<div class="row" style="align-items:flex-start">
      <button class="icon-btn" data-action="back" aria-label="Volver">‹</button>
      <div class="grow"><h1 style="margin-bottom:2px">${esc(title)}</h1>
      ${subtitle ? `<p class="muted" style="margin:0">${subtitle}</p>` : ''}</div>
    </div>`;
}
function jarOptions(selected = 'mercadopago', { includePerson = true, includeGoCuotas = false } = {}) {
  return JARS.filter((j) => (includePerson || !isPersonJar(j.id)) && (includeGoCuotas || j.id !== 'gocuotas'))
    .map((j) => `<option value="${j.id}"${j.id === selected ? ' selected' : ''}>${j.label}</option>`).join('');
}
function movementRecord(jar, amount, reason, refType, refId, date = new Date().toISOString(), demo = false) {
  return { id: newId('m'), date, jar, amount, reason, refType, refId, demo };
}
/**
 * Salida de plata para mercadería / gasto del negocio / cuota.
 * Frasco común: resta. Frasco Mel/Axel (plata propia): suma deuda de
 * FreeHell hacia esa persona (saldo positivo del frasco personal).
 */
function outflowMovements({ jar, amount, reason, refType, refId, date, demo = false }) {
  if (!amount) return [];
  if (isPersonJar(jar)) {
    return [movementRecord(jar, amount, `${reason} · pagó ${personName(jar)} de su bolsillo`,
      refType, refId, date, demo)];
  }
  return [movementRecord(jar, -amount, reason, refType, refId, date, demo)];
}
function expenseMovements(exp) {
  const date = `${dateOnly(exp.date)}T12:00:00.000Z`;
  const cat = state.expenseCategories.find((c) => c.id === exp.categoryId);
  const catNameLower = (exp.categoryName || cat?.name || '').trim().toLowerCase();
  const target = catNameLower === 'gastos mel' ? 'mel'
    : catNameLower === 'gastos axel' ? 'axel' : null;
  const reason = `Gasto ${exp.categoryName || cat?.name || ''}${exp.note ? ` · ${exp.note}` : ''}`;
  const out = [];
  if (isPersonJar(exp.jar)) {
    if (exp.kind === 'negocio') {
      out.push(movementRecord(exp.jar, exp.amount,
        `${reason} · pagó ${personName(exp.jar)} de su bolsillo`, 'expense', exp.id, date, exp.demo));
    } else if (target && target !== exp.jar) {
      out.push(movementRecord(exp.jar, exp.amount,
        `${reason} · pagó ${personName(exp.jar)}`, 'expense', exp.id, date, exp.demo));
      out.push(movementRecord(target, -exp.amount,
        `${reason} · debe a FreeHell`, 'expense', exp.id, date, exp.demo));
    }
    // Gasto personal pagado por la misma persona: no genera deuda.
  } else {
    out.push(movementRecord(exp.jar, -exp.amount, reason, 'expense', exp.id, date, exp.demo));
    if (target) {
      out.push(movementRecord(target, -exp.amount,
        `${reason} · ${personName(target)} debe a FreeHell`, 'expense', exp.id, date, exp.demo));
    }
  }
  return out;
}

/* Acreditación Go Cuotas a los 24 días -> Mercado Pago */
async function processGoCuotas() {
  const cutoff = Date.now() - 24 * 86400000;
  const creditedRefs = new Set(state.movements
    .filter((m) => m.refType === 'gocuotas-credit').map((m) => m.refId));
  const due = state.movements.filter((m) =>
    m.jar === 'gocuotas' && m.amount > 0 && m.refType === 'sale'
    && new Date(m.date).getTime() <= cutoff && !creditedRefs.has(m.id));
  if (!due.length) return [];
  const now = new Date().toISOString();
  const records = [];
  for (const m of due) {
    // Ids deterministas: si Axel y Mel abren la app a la vez, la acreditación
    // es la misma fila y no se duplica el dinero al sincronizar.
    records.push({ ...movementRecord('gocuotas', -m.amount,
      'Go Cuotas acreditado a Mercado Pago (24 días)', 'gocuotas-credit', m.id, now, m.demo),
      id: `m_gc_${m.id}_out`, realmId: m.realmId, owner: m.owner });
    records.push({ ...movementRecord('mercadopago', m.amount,
      'Acreditación Go Cuotas (24 días)', 'gocuotas-credit', m.id, now, m.demo),
      id: `m_gc_${m.id}_in`, realmId: m.realmId, owner: m.owner });
  }
  await db.jarMovements.bulkPut(records);
  await loadData();
  return due;
}

/* Avisos dentro de la app: monotributo, cuotas, Go Cuotas acreditado */
function monotributoPending() {
  const now = new Date();
  if (now.getDate() < 15) return false;
  if (localStorage.getItem('freehell-mono-dismiss') === todayKey()) return false;
  const cat = state.expenseCategories.find((c) => c.name.trim().toLowerCase() === 'monotributo');
  const paid = state.expenses.some((e) =>
    e.date.slice(0, 7) === monthKey()
    && (e.categoryId === cat?.id || (e.categoryName || '').trim().toLowerCase() === 'monotributo'));
  return !paid;
}
function loanDueDate(loan, idx) { return addMonths(loan.firstDue, idx); }

/* Cuotas pagadas como gastos derivados (opción A, 2026-12-22).
   No se guardan como registros aparte: se calculan desde el préstamo, así
   marcar/deshacer/borrar una cuota se refleja solo en Gastos, sin duplicar
   y sin ensuciar el backup. La cuota completa suma como gasto-caja del
   negocio; para el resultado solo cuenta el interés (ver resumenData). */
function loanInterestPerInstallment(loan, n) {
  const totalInterest = Math.max(0, loan.installments * loan.installmentValue - loan.borrowed);
  if (!totalInterest || !loan.installments) return 0;
  // Redondeo acumulativo: la suma de cuotas da exactamente el interés total.
  return Math.round(totalInterest * n / loan.installments)
    - Math.round(totalInterest * (n - 1) / loan.installments);
}
function loanExpenseEntries() {
  const out = [];
  for (const loan of state.loans) {
    const paid = Math.min(loan.paidCount || 0, loan.installments || 0);
    for (let n = 1; n <= paid; n++) {
      const record = (loan.paidInstallments || []).find((x) => x.n === n);
      const historical = !record || record.historical || !record.jar;
      const date = record?.date || loanDueDate(loan, n - 1);
      const interest = loanInterestPerInstallment(loan, n);
      out.push({
        id: `loan-exp-${loan.id}-${n}`, source: 'loan', loanId: loan.id,
        installment: n, amount: loan.installmentValue,
        categoryId: 'prestamos-auto', categoryName: 'Préstamos', kind: 'negocio',
        date: `${dateOnly(date)}T12:00:00.000Z`, jar: record?.jar || null,
        note: `${loan.tag} · cuota ${n} de ${loan.installments}`,
        interest, capital: loan.installmentValue - interest,
        historical, demo: !!loan.demo,
      });
    }
  }
  return out;
}
function allExpenses() {
  return [...state.expenses, ...loanExpenseEntries()]
    .sort((a, b) => b.date.localeCompare(a.date));
}
function shiftMonthKey(key, delta) {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return monthKey(d);
}
function monthLabel(key) {
  const [y, m] = key.split('-').map(Number);
  const label = new Date(y, m - 1, 1)
    .toLocaleDateString('es-AR', { month: 'long', year: 'numeric' });
  return label.charAt(0).toUpperCase() + label.slice(1);
}
function businessExpensesByMonth(monthsBack = 6) {
  const all = allExpenses().filter((e) => e.kind === 'negocio');
  return Array.from({ length: monthsBack }, (_, i) => {
    const key = shiftMonthKey(monthKey(), i - (monthsBack - 1));
    const list = all.filter((e) => e.date.slice(0, 7) === key);
    return {
      key, label: monthLabel(key).split(' ')[0].slice(0, 3),
      total: list.reduce((a, e) => a + e.amount, 0),
      cuotas: list.filter((e) => e.source === 'loan').reduce((a, e) => a + e.amount, 0),
    };
  });
}
function loanRemaining(loan) {
  return Math.max(0, loan.installments - (loan.paidCount || 0)) * loan.installmentValue;
}
function nextLoanDue() {
  let best = null;
  for (const loan of state.loans) {
    if ((loan.paidCount || 0) >= loan.installments) continue;
    const due = loanDueDate(loan, loan.paidCount || 0);
    if (!best || due < best.due) best = { loan, due, days: daysUntil(due) };
  }
  return best;
}
function alertsHtml() {
  const alerts = [];
  if (syncState.recovery) {
    const r = syncState.recovery;
    alerts.push(`<div class="alert-card"><div class="grow"><b>Prenda por recuperar</b>
      <div class="small muted">${esc(r.name)} · ${esc(r.color)} no quedó confirmada en la nube.
      La copia local sigue guardada en este celular.</div></div>
      <div class="alert-actions"><button class="btn primary small-btn" data-action="garment-recover">Restaurar</button>
      <button class="btn small-btn" data-action="garment-recover-discard">Descartar</button></div></div>`);
  }
  if (syncState.lastSyncError) {
    alerts.push(`<div class="alert-card"><div class="grow"><b>Error de sincronización</b>
      <div class="small muted">${esc(syncState.lastSyncError)}</div></div>
      <div class="alert-actions"><button class="btn primary small-btn" data-action="account">Ver detalle</button></div></div>`);
  }
  if (monotributoPending()) {
    alerts.push(`<div class="alert-card"><div class="grow"><b>Monotributo</b>
      <div class="small muted">Desde el 15 hay que pagarlo. Cuando lo paguen, marcalo acá con monto y frasco.</div></div>
      <div class="alert-actions"><button class="btn primary small-btn" data-action="mono-pay">Marcar pagado</button>
      <button class="btn small-btn" data-action="mono-later">Todavía no</button></div></div>`);
  }
  for (const loan of state.loans) {
    if ((loan.paidCount || 0) >= loan.installments) continue;
    const due = loanDueDate(loan, loan.paidCount || 0);
    const days = daysUntil(due);
    if (days <= 2) {
      const when = days < 0 ? `venció hace ${-days} día${days === -1 ? '' : 's'}`
        : days === 0 ? 'vence hoy' : days === 1 ? 'vence mañana' : 'vence en 2 días';
      alerts.push(`<div class="alert-card"><div class="grow"><b>Cuota de préstamo</b>
        <div class="small muted">${esc(loan.tag)} · cuota ${(loan.paidCount || 0) + 1} de ${loan.installments} · ${money(loan.installmentValue)} · ${when} (${fmtDate(due)})</div></div>
        <div class="alert-actions"><button class="btn primary small-btn" data-action="loan-open" data-id="${loan.id}">Ver préstamo</button></div></div>`);
    }
  }
  const trackDismissed = new Set(JSON.parse(localStorage.getItem('freehell-tracking-dismissed') || '[]'));
  for (const o of state.orders) {
    if (o.status !== 'pendiente') continue;
    const est = trackingEstimate(o);
    if (!est || est > todayKey() || trackDismissed.has(`${o.id}:${est}`)) continue;
    alerts.push(`<div class="alert-card"><div class="grow"><b>Pedido por llegar</b>
      <div class="small muted">El pedido a ${esc(o.supplier)} (${esc(o.carrier || 'envío')} ·
      seguimiento ${esc(o.trackingNumber)}) cumplió 5 días hábiles el ${fmtDate(est)}:
      puede haber llegado.</div></div>
      <div class="alert-actions"><button class="btn primary small-btn" data-action="order-open" data-id="${o.id}">Ver pedido</button>
      <button class="btn small-btn" data-action="tracking-dismiss" data-id="${o.id}" data-est="${est}">Entendido</button></div></div>`);
  }
  const dismissed = new Set(JSON.parse(localStorage.getItem('freehell-gc-dismissed') || '[]'));
  const credits = state.movements.filter((m) =>
    m.refType === 'gocuotas-credit' && m.jar === 'mercadopago' && m.amount > 0
    && Date.now() - new Date(m.date).getTime() < 7 * 86400000 && !dismissed.has(m.id));
  for (const m of credits) {
    alerts.push(`<div class="alert-card"><div class="grow"><b>Go Cuotas acreditado</b>
      <div class="small muted">Entraron ${money(m.amount)} a Mercado Pago.</div></div>
      <div class="alert-actions"><button class="btn small-btn" data-action="gc-dismiss" data-id="${m.id}">Entendido</button></div></div>`);
  }
  return alerts.length ? `<div class="alerts">${alerts.join('')}</div>` : '';
}

/* ---------------- Mercadería (dos partes, 2026-12-22) ----------------
   Parte 1: pedido pendiente por artículos/paquetes (categoría, unidades
   6/12/otro, valor del paquete -> costo individual = valor ÷ unidades),
   sin talles/colores/precio de venta/factura; stock todavía no entra.
   Parte 2: recepción artículo por artículo (color/talle/foto por unidad,
   precio sugerido costo ×2 editable), una tarjeta por modelo+color;
   factura al final, antes de finalizar. Pedidos del formato anterior
   (items con garmentId/sizes) siguen visibles y recibibles como antes. */
const CARRIERS = ['Correo Argentino', 'Andreani', 'Otro'];
const isNewOrder = (o) => o.format === 2
  || (o.items || []).some((i) => i.packValue !== undefined || i.units !== undefined);
const orderAmount = (o) => (o.amount !== undefined ? o.amount : (o.total || 0) - (o.shipping || 0));
const itemDisplayName = (i) => (i.name || '').trim() || i.categoryName || catName(i.categoryId);
const itemUnitCost = (i) => (i.unitCost !== undefined ? i.unitCost
  : (i.units ? (i.packValue || 0) / i.units : 0));
function orderUnits(o) {
  if (isNewOrder(o)) return (o.items || []).reduce((a, i) => a + (Number(i.units) || 0), 0);
  return (o.receivedItems || o.items || [])
    .reduce((a, i) => a + (i.sizes || []).reduce((x, s) => x + (Number(s.qty) || 0), 0), 0);
}
function orderProgress(o) {
  const items = o.items || [];
  const done = items.filter((i) => i.received).length;
  return { done, total: items.length };
}
/** Suma días hábiles (lun–vie) a una fecha YYYY-MM-DD. */
function addBusinessDays(dateStr, n) {
  const d = new Date(`${dateOnly(dateStr)}T12:00:00`);
  let added = 0;
  while (added < n) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() !== 0 && d.getDay() !== 6) added += 1;
  }
  return todayKey(d);
}
const trackingEstimate = (o) => (o.trackingNumber && o.trackingLoadedAt
  ? addBusinessDays(o.trackingLoadedAt, 5) : null);
const finalItemsForget = (items) => (items || []).forEach((i) => forgetBlobUrl(`oi-${i.id}`));

function viewMercaderia() {
  const month = monthKey();
  const inversionMes = state.orders.filter((o) => o.date.slice(0, 7) === month)
    .reduce((a, o) => a + (o.total || 0), 0);
  const pendientes = state.orders.filter((o) => o.status === 'pendiente');
  const recibidos = state.orders.filter((o) => o.status === 'recibido');
  const tab = state.mercaderia.tab === 'recibidos' ? 'recibidos' : 'pendientes';
  const list = tab === 'pendientes' ? pendientes : recibidos;
  const tabBtn = (id, label, n) =>
    `<button class="chip${tab === id ? ' active' : ''}" data-action="merc-tab" data-tab="${id}">${label} (${n})</button>`;
  const card = (o) => {
    const est = trackingEstimate(o);
    const prog = isNewOrder(o) && o.status === 'pendiente' ? orderProgress(o) : null;
    const sub = [
      fmtDate(o.date), `${orderUnits(o)} prendas`,
      `pagado desde ${jarLabel(o.jar)}`,
      o.carrier ? o.carrier : '',
      o.trackingNumber ? `seguimiento ${o.trackingNumber}` : '',
      est && o.status === 'pendiente' ? `puede llegar el ${fmtDate(est)}` : '',
      prog && prog.done ? `recepción ${prog.done} de ${prog.total} artículos` : '',
      o.invoice ? 'con factura' : '',
    ].filter(Boolean).join(' · ');
    return `<button class="card wide order-card" data-action="order-open" data-id="${o.id}">
      <span class="row"><span class="grow"><b>${esc(o.supplier)}</b>
        <span class="small muted" style="display:block">${esc(sub)}</span></span>
        <span style="text-align:right"><b>${money(o.total)}</b>
        <span class="tag ${o.status === 'recibido' ? 'ok' : 'poco'}" style="display:inline-flex;margin-top:4px">${o.status === 'recibido' ? 'Recibido' : 'Pendiente'}</span></span></span>
    </button>`;
  };
  return `<main>
    <h1>Mercadería</h1>
    ${alertsHtml()}
    <div class="cards-2" style="margin-top:0">
      <div class="card"><div class="label">${icon('box')}Inversión del mes</div>
        <div class="value">${money(inversionMes)}</div>
        <div class="small muted">pedidos cargados este mes, con envío</div></div>
      <div class="card"><div class="label">${icon('receipt')}Pedidos pendientes</div>
        <div class="value">${pendientes.length}</div>
        <div class="small muted">todavía no llegaron</div></div>
    </div>
    <button class="btn primary block" data-action="order-new" style="margin-top:14px">${icon('plus')}Cargar pedido</button>
    <div class="chips" style="margin-top:8px">
      ${tabBtn('pendientes', 'Pedidos pendientes', pendientes.length)}
      ${tabBtn('recibidos', 'Pedidos recibidos', recibidos.length)}
    </div>
    <div class="garment-list" style="margin-top:2px">
      ${list.length ? list.map(card).join('')
        : `<div class="empty">${tab === 'pendientes'
          ? 'No hay pedidos pendientes.<br>Tocá <b>+ Cargar pedido</b> cuando hagan una compra a un proveedor.'
          : 'Todavía no hay pedidos recibidos en el historial.'}</div>`}
    </div>
  </main>`;
}

/* ---- Parte 1: cargar / editar pedido pendiente ---- */
function openOrderForm(existing = null) {
  const suppliers = [...new Set(state.orders.map((o) => o.supplier).filter(Boolean))].sort();
  const photos = new Map();
  let itemSeq = 0;
  const qtyModeOf = (units) => (units === 6 ? '6' : units === 12 ? '12' : 'otro');
  const itemBlock = (item = null) => {
    const uid = ++itemSeq;
    const locked = !!item?.received;
    if (locked) {
      return `<div class="order-item" data-uid="${uid}" data-locked="${esc(item.id)}">
        <div class="spread"><b>${esc(itemDisplayName(item))}</b>
          <span class="tag ok">Ya recibido</span></div>
        <p class="small muted" style="margin:8px 0 0">${esc(item.categoryName || catName(item.categoryId))}
          · ${item.units} unidades · valor ${money(item.packValue)}
          · costo individual ${money(itemUnitCost(item))}.<br>
          Este artículo ya entró al Catálogo: no se edita desde el pedido.</p>
      </div>`;
    }
    const units = item?.units || 6;
    const mode = qtyModeOf(units);
    const catId = item?.categoryId || '';
    return `<div class="order-item" data-uid="${uid}" ${item ? `data-item-id="${esc(item.id)}"` : ''}>
      <div class="spread"><b>Artículo del pedido</b>
        <button type="button" class="mini-btn danger" data-o-remove-item aria-label="Quitar artículo">${icon('trash')}</button></div>
      <div class="field" style="margin-top:10px"><label>Imagen (opcional)</label>
        <input class="input" type="file" accept="image/*" data-o-photo>
        ${item?.photo ? '<p class="small muted">Ya tiene imagen: subí otra solo si querés reemplazarla.</p>' : ''}</div>
      <div class="field"><label>Categoría que ingresa</label>
        <select class="input" data-o-category>
          <option value="">Elegir categoría…</option>
          ${state.categories.map((c) =>
            `<option value="${c.id}"${c.id === catId ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}
          <option value="__new">+ Agregar categoría nueva</option>
        </select>
        <input class="input" data-o-category-new placeholder="Nombre de la categoría nueva"
          style="margin-top:8px" hidden></div>
      <div class="grid-2">
        <div class="field"><label>¿Cuántas unidades ingresan?</label>
          <select class="input" data-o-qtymode>
            <option value="6"${mode === '6' ? ' selected' : ''}>Media docena (6)</option>
            <option value="12"${mode === '12' ? ' selected' : ''}>Una docena (12)</option>
            <option value="otro"${mode === 'otro' ? ' selected' : ''}>Otro</option>
          </select>
          <input class="input" data-o-qtyother type="number" min="1" step="1" inputmode="numeric"
            placeholder="Cantidad" value="${mode === 'otro' ? units : ''}"
            style="margin-top:8px" ${mode === 'otro' ? '' : 'hidden'}></div>
        <div class="field"><label>Nombre (opcional)</label>
          <input class="input" data-o-name placeholder="Triangulito tul" value="${esc(item?.name || '')}"></div>
      </div>
      <div class="field"><label>Valor del artículo (total del paquete)</label>
        <input class="input" data-o-pack inputmode="numeric" placeholder="50000"
          value="${item?.packValue ?? ''}">
        <p class="small muted" data-o-unitcost>Costo individual: —</p></div>
    </div>`;
  };

  const o = existing;
  openSheet(`<h2>${o ? 'Editar pedido pendiente' : 'Cargar pedido'}</h2>
    <div class="error-box" data-error hidden></div>
    <form id="order-form">
      <div class="field"><label>Proveedor</label>
        <input class="input" name="supplier" list="suppliers" placeholder="Madizon"
          value="${esc(o?.supplier || '')}" required>
        <datalist id="suppliers">${suppliers.map((s) => `<option value="${esc(s)}">`).join('')}</datalist>
        <p class="small muted">Elegí uno ya usado o escribí uno nuevo.</p></div>
      <div class="grid-2">
        <div class="field"><label>Fecha del pedido</label>
          <input class="input" type="date" name="date" value="${o ? dateOnly(o.date) : todayKey()}" required></div>
        <div class="field"><label>Monto del pedido</label>
          <input class="input" name="amount" inputmode="numeric" placeholder="200000"
            value="${o ? orderAmount(o) : ''}" required>
          <p class="small muted">Sin el envío. Al poner el monto definís de qué frasco se pagó, abajo.</p></div>
      </div>
      <div class="grid-2">
        <div class="field"><label>Valor del envío</label>
          <input class="input" name="shipping" inputmode="numeric" placeholder="0"
            value="${o?.shipping ?? ''}">
          <p class="small muted">Suma solo al total, no se reparte en el costo de cada prenda.</p></div>
        <div class="field"><label>Se pagó desde (frasco)</label>
          <select class="input" name="jar">${jarOptions(o?.jar || 'mercadopago')}</select></div>
      </div>
      <div class="grid-2">
        <div class="field"><label>Empresa de envío</label>
          <select class="input" name="carrier">
            ${CARRIERS.map((c) => `<option${(o?.carrier || 'Correo Argentino') === c ? ' selected' : ''}>${c}</option>`).join('')}
          </select></div>
        <div class="field"><label>Número de seguimiento (opcional)</label>
          <input class="input" name="tracking" placeholder="Se puede cargar después"
            value="${esc(o?.trackingNumber || '')}">
          <p class="small muted">Muchas veces lo mandan luego: se puede agregar después desde el pedido.
          Al cargarlo, a los 5 días hábiles la app avisa que puede haber llegado.</p></div>
      </div>
      <div id="order-items">${o ? o.items.map(itemBlock).join('') : itemBlock()}</div>
      <button type="button" class="btn block" id="order-add-item">${icon('plus')}Agregar otro artículo</button>
      <div class="error-box" data-mismatch hidden style="margin-top:14px"></div>
      <label class="switch-row" data-mismatch-confirm hidden style="margin-bottom:14px">
        <input type="checkbox" id="order-mismatch-ok" style="width:22px;height:22px">
        Guardar igual aunque no cuadre</label>
      <div class="total-line"><span>Suma de artículos</span><b id="order-items-total">$0</b></div>
      <div class="total-line big"><span>Total a pagar (monto + envío)</span><b id="order-total">$0</b></div>
      <p class="small muted">El pedido queda <b>pendiente</b>: todavía no se piden talles, colores,
      precio de venta ni factura, y el stock no entra. Todo eso va al recibirlo.</p>
      <button class="btn primary block" type="submit">Guardar pedido pendiente</button>
      <button class="btn block" type="button" data-close style="margin-top:10px">Cancelar</button>
    </form>`, (sheet) => {
    const err = (msg) => {
      const b = sheet.querySelector('[data-error]');
      b.hidden = false; b.textContent = msg; b.scrollIntoView({ behavior: 'smooth' });
    };
    sheet.querySelector('[data-close]').onclick = () => (o ? openOrderDetail(o.id) : closeSheet());

    const readItems = () => $$('.order-item', sheet).map((block) => {
      if (block.dataset.locked) {
        const orig = o.items.find((i) => i.id === block.dataset.locked);
        return { ...orig, locked: true };
      }
      const mode = block.querySelector('[data-o-qtymode]').value;
      const units = mode === 'otro'
        ? Math.max(0, parseInt(block.querySelector('[data-o-qtyother]').value, 10) || 0)
        : Number(mode);
      const packValue = parseMoney(block.querySelector('[data-o-pack]').value);
      const catSel = block.querySelector('[data-o-category]').value;
      const orig = block.dataset.itemId
        ? o?.items.find((i) => i.id === block.dataset.itemId) : null;
      return {
        id: orig?.id || newId('oi'),
        categoryId: catSel && catSel !== '__new' ? catSel : null,
        categoryNew: catSel === '__new'
          ? block.querySelector('[data-o-category-new]').value.trim() : '',
        name: block.querySelector('[data-o-name]').value.trim(),
        units, packValue,
        unitCost: units ? packValue / units : 0,
        photo: photos.get(block.dataset.uid) || orig?.photo || null,
        received: orig?.received || null,
      };
    });
    const updateTotals = () => {
      const items = readItems();
      $$('.order-item', sheet).forEach((block, idx) => {
        const label = block.querySelector('[data-o-unitcost]');
        if (!label) return;
        const i = items[idx];
        label.textContent = i.units && i.packValue
          ? `Costo individual: ${money(i.packValue)} ÷ ${i.units} = ${money(i.unitCost)}`
          : 'Costo individual: cargá cantidad y valor del paquete';
      });
      const itemsTotal = items.reduce((a, i) => a + (i.packValue || 0), 0);
      const amount = parseMoney(sheet.querySelector('[name=amount]').value);
      const shipping = parseMoney(sheet.querySelector('[name=shipping]').value);
      sheet.querySelector('#order-items-total').textContent = money(itemsTotal);
      sheet.querySelector('#order-total').textContent = money(amount + shipping);
      const mismatch = amount > 0 && Math.round(itemsTotal) !== Math.round(amount);
      const box = sheet.querySelector('[data-mismatch]');
      box.hidden = !mismatch;
      sheet.querySelector('[data-mismatch-confirm]').hidden = !mismatch;
      if (mismatch) {
        box.textContent = `Ojo: los artículos suman ${money(itemsTotal)} y el monto del pedido es `
          + `${money(amount)} (diferencia ${money(Math.abs(amount - itemsTotal))}). `
          + 'Revisá los valores o marcá "Guardar igual aunque no cuadre".';
      }
      return { items, itemsTotal, amount, shipping, mismatch };
    };
    const bindBlock = (block) => {
      if (block.dataset.locked) return;
      const catSel = block.querySelector('[data-o-category]');
      catSel.onchange = () => {
        block.querySelector('[data-o-category-new]').hidden = catSel.value !== '__new';
      };
      const qtyMode = block.querySelector('[data-o-qtymode]');
      qtyMode.onchange = () => {
        block.querySelector('[data-o-qtyother]').hidden = qtyMode.value !== 'otro';
        updateTotals();
      };
      block.querySelector('[data-o-remove-item]').onclick = () => {
        if ($$('.order-item', sheet).length > 1) { block.remove(); updateTotals(); }
        else err('El pedido necesita al menos un artículo.');
      };
      const photoInput = block.querySelector('[data-o-photo]');
      photoInput.onchange = async () => {
        const file = photoInput.files?.[0];
        if (!file) return;
        try { photos.set(block.dataset.uid, await compressPhoto(file)); }
        catch (e) { err(e.message); }
      };
    };
    $$('.order-item', sheet).forEach(bindBlock);
    sheet.querySelector('#order-add-item').onclick = () => {
      sheet.querySelector('#order-items').insertAdjacentHTML('beforeend', itemBlock());
      bindBlock(sheet.querySelector('.order-item:last-child'));
      updateTotals();
    };
    sheet.addEventListener('input', updateTotals);
    sheet.addEventListener('change', updateTotals);
    updateTotals();

    sheet.querySelector('#order-form').onsubmit = async (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      const supplier = String(fd.get('supplier')).trim();
      const date = String(fd.get('date'));
      const jar = String(fd.get('jar'));
      const carrier = String(fd.get('carrier'));
      const trackingNumber = String(fd.get('tracking') || '').trim();
      const { items, amount, shipping, mismatch } = updateTotals();
      if (!supplier) return err('Falta el proveedor.');
      if (!date) return err('Falta la fecha del pedido.');
      if (amount <= 0) return err('Cargá el monto del pedido.');
      if (shipping < 0) return err('El envío no puede ser negativo.');
      for (const i of items) {
        if (i.locked) continue;
        if (!i.categoryId && !i.categoryNew)
          return err('Cada artículo necesita una categoría: elegí una o agregá una nueva.');
        if (!i.units || i.units < 1)
          return err('Cada artículo necesita cuántas unidades ingresan (media docena, una docena u otro número).');
        if (i.packValue <= 0)
          return err(`Cargá el valor del paquete de ${i.name || 'cada artículo'} para sacar el costo individual.`);
      }
      if (mismatch && !sheet.querySelector('#order-mismatch-ok').checked) {
        return err('La suma de artículos no cuadra con el monto del pedido. '
          + 'Corregila o marcá "Guardar igual aunque no cuadre".');
      }
      const total = amount + shipping;
      const orderId = o?.id || newId('o');
      const orderDate = `${date}T12:00:00.000Z`;
      const trackingChanged = trackingNumber !== (o?.trackingNumber || '');
      let finalItemsCache = [];
      try {
        await db.transaction('rw', db.categories, db.orders, db.jarMovements, async () => {
          const finalItems = [];
          for (const i of items) {
            if (i.locked) { finalItems.push(i); continue; }
            let categoryId = i.categoryId;
            let categoryName = state.categories.find((c) => c.id === categoryId)?.name || '';
            if (i.categoryNew) {
              const found = (await db.categories.toArray())
                .find((c) => c.name.trim().toLowerCase() === i.categoryNew.toLowerCase());
              if (found) { categoryId = found.id; categoryName = found.name; }
              else {
                categoryId = newId('cat');
                categoryName = i.categoryNew;
                await db.categories.add({
                  id: categoryId, name: categoryName,
                  sort: state.categories.length + finalItems.length,
                });
              }
            }
            finalItems.push({
              id: i.id, categoryId, categoryName, name: i.name,
              units: i.units, packValue: i.packValue, unitCost: i.unitCost,
              photo: i.photo || null, received: i.received || null,
            });
          }
          finalItemsCache = finalItems;
          const record = {
            ...(o || {}),
            id: orderId, format: 2, date: orderDate, supplier,
            amount, shipping, total, jar, carrier,
            trackingNumber: trackingNumber || null,
            trackingLoadedAt: trackingNumber
              ? (trackingChanged || !o?.trackingLoadedAt
                ? new Date().toISOString() : o.trackingLoadedAt)
              : null,
            items: finalItems,
            status: o?.status || 'pendiente', paid: true, demo: !!o?.demo,
          };
          await db.orders.put(record);
          // Corregir el movimiento del frasco (alta o edición).
          await db.jarMovements.where('refId').equals(orderId)
            .filter((m) => m.refType === 'order').delete();
          for (const m of outflowMovements({
            jar, amount: total, reason: `Pedido a ${supplier}`,
            refType: 'order', refId: orderId, date: orderDate, demo: !!o?.demo,
          })) await db.jarMovements.add(m);
        });
        finalItemsForget(finalItemsCache);
        closeSheet(); await refresh();
        toast(o ? 'Pedido pendiente actualizado.'
          : `Pedido a ${supplier} guardado como pendiente por ${money(total)}.`);
      } catch (e) { err(`No se pudo guardar el pedido: ${e.message}`); }
    };
  });
}

/* ---- Previsualización / detalle (nuevo y formato anterior) ---- */
function receivedUnitsLabel(item) {
  const groups = new Map();
  for (const u of item.received?.units || []) {
    const key = `${u.color}|${u.size}`;
    groups.set(key, (groups.get(key) || 0) + 1);
  }
  return [...groups.entries()].map(([key, qty]) => {
    const [color, size] = key.split('|');
    return `${color} ${size}${qty > 1 ? ` ×${qty}` : ''}`;
  }).join(' · ');
}
function orderItemsHtml(o) {
  if (isNewOrder(o)) {
    return (o.items || []).map((i) => {
      const img = i.photo ? blobUrl(`oi-${i.id}`, i.photo) : null;
      return `<div class="kv"><span class="row" style="align-items:flex-start">
        ${img ? `<img src="${img}" alt="" style="width:44px;height:52px;border-radius:8px;object-fit:cover">` : ''}
        <span><b>${esc(itemDisplayName(i))}</b>
        ${i.received ? '<span class="tag ok">Recibido</span>' : ''}
        <br><span class="small muted">${esc(i.categoryName || catName(i.categoryId))}
        · ${i.units} unidades · valor paquete ${money(i.packValue)}
        · costo individual ${money(itemUnitCost(i))}
        ${i.received ? `<br>llegaron ${(i.received.units || []).length}: ${esc(receivedUnitsLabel(i))}
          · precio de venta ${money(i.received.price)}` : ''}</span></span></span>
        <b>${money(i.packValue)}</b></div>`;
    }).join('');
  }
  const items = o.receivedItems || o.items || [];
  return items.map((i) => `<div class="kv"><span><b>${esc(i.name)} · ${esc(i.color)}</b><br>
      <span class="small muted">${esc((i.sizes || []).map((s) => s.qty > 1 ? `${s.size} ×${s.qty}` : s.size).join(' · '))}
      · costo ${money(i.cost)}</span></span>
      <b>${money(i.cost * (i.sizes || []).reduce((a, s) => a + s.qty, 0))}</b></div>`).join('');
}

function openOrderDetail(id) {
  const o = state.orders.find((x) => x.id === id);
  if (!o) return;
  const est = trackingEstimate(o);
  const prog = isNewOrder(o) ? orderProgress(o) : null;
  const receptionStarted = prog && prog.done > 0;
  openSheet(`<h2>${esc(o.supplier)}</h2>
    <p class="muted" style="margin-top:-8px">${fmtDate(o.date)} ·
      <span class="tag ${o.status === 'recibido' ? 'ok' : 'poco'}">${o.status === 'recibido' ? 'Recibido' : 'Pendiente'}</span>
      ${o.receivedDate ? ` · llegó el ${fmtDate(o.receivedDate)}` : ''}
      ${prog && o.status === 'pendiente' ? ` · recepción ${prog.done} de ${prog.total} artículos` : ''}</p>
    ${orderItemsHtml(o)}
    <div class="kv"><span>Monto del pedido</span><b>${money(orderAmount(o))}</b></div>
    <div class="kv"><span>Envío del proveedor</span><b>${money(o.shipping || 0)}</b></div>
    <div class="kv"><span>Total pagado desde ${esc(jarLabel(o.jar))}</span><b>${money(o.total)}</b></div>
    ${o.carrier ? `<div class="kv"><span>Empresa de envío</span><b>${esc(o.carrier)}</b></div>` : ''}
    ${o.trackingNumber ? `<div class="kv"><span>Número de seguimiento</span><b>${esc(o.trackingNumber)}</b></div>
      ${est && o.status === 'pendiente'
        ? `<p class="small muted">Cargado el ${fmtDate(o.trackingLoadedAt)}: a los 5 días hábiles
           (<b>${fmtDate(est)}</b>) la app avisa que el pedido puede haber llegado.</p>` : ''}`
      : (o.status === 'pendiente'
        ? '<p class="small muted">Todavía sin número de seguimiento: se puede cargar cuando lo manden.</p>' : '')}
    ${o.invoice ? `<button class="btn block" id="order-invoice" style="margin-top:14px">${icon('receipt')}Descargar factura</button>` : ''}
    ${o.status === 'pendiente' ? `
      <button class="btn primary block" id="order-receive" style="margin-top:10px">${icon('check')}${receptionStarted ? 'Continuar recepción' : 'Recibido'}</button>
      ${isNewOrder(o) ? `<button class="btn block" id="order-edit" style="margin-top:10px">${icon('edit')}Editar pedido</button>` : ''}
      <button class="btn block" id="order-tracking" style="margin-top:10px">${o.trackingNumber ? 'Editar número de seguimiento' : 'Cargar número de seguimiento'}</button>
      ${receptionStarted
        ? '<p class="small muted">La recepción ya empezó y parte del stock entró al Catálogo: este pedido ya no se borra desde acá.</p>'
        : '<button class="btn danger block" id="order-delete" style="margin-top:10px">Borrar pedido (error de carga)</button>'}
    ` : ''}
    <button class="btn block" data-close style="margin-top:10px">Cerrar</button>`, (sheet) => {
    sheet.querySelector('[data-close]').onclick = closeSheet;
    sheet.querySelector('#order-invoice')?.addEventListener('click', () => {
      download(o.invoiceName || `factura-${o.supplier}.pdf`, o.invoice);
    });
    sheet.querySelector('#order-receive')?.addEventListener('click', () => openReceiveOrder(o.id));
    sheet.querySelector('#order-edit')?.addEventListener('click', () => openOrderForm(o));
    sheet.querySelector('#order-tracking')?.addEventListener('click', () => openTrackingForm(o.id));
    sheet.querySelector('#order-delete')?.addEventListener('click', () => deletePendingOrder(o.id));
  });
}

function openTrackingForm(id) {
  const o = state.orders.find((x) => x.id === id);
  if (!o) return;
  openSheet(`<h2>Número de seguimiento</h2>
    <p class="muted small">Pedido a ${esc(o.supplier)}. Al guardar el número, la app cuenta
    5 días hábiles y avisa que el pedido puede haber llegado.</p>
    <div class="error-box" data-error hidden></div>
    <form id="tracking-form">
      <div class="field"><label>Empresa de envío</label>
        <select class="input" name="carrier">
          ${CARRIERS.map((c) => `<option${(o.carrier || 'Correo Argentino') === c ? ' selected' : ''}>${c}</option>`).join('')}
        </select></div>
      <div class="field"><label>Número de seguimiento</label>
        <input class="input" name="tracking" value="${esc(o.trackingNumber || '')}"
          placeholder="Ej.: AB123456789AR"></div>
      <button class="btn primary block" type="submit">Guardar seguimiento</button>
      <button class="btn block" type="button" data-back style="margin-top:10px">Volver</button>
    </form>`, (sheet) => {
    sheet.querySelector('[data-back]').onclick = () => openOrderDetail(id);
    sheet.querySelector('#tracking-form').onsubmit = async (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      const trackingNumber = String(fd.get('tracking') || '').trim();
      const carrier = String(fd.get('carrier'));
      try {
        await db.orders.update(id, {
          carrier,
          trackingNumber: trackingNumber || null,
          trackingLoadedAt: trackingNumber
            ? (trackingNumber !== o.trackingNumber || !o.trackingLoadedAt
              ? new Date().toISOString() : o.trackingLoadedAt)
            : null,
        });
        await loadData();
        const fresh = state.orders.find((x) => x.id === id);
        const est = trackingEstimate(fresh);
        openOrderDetail(id); render();
        toast(trackingNumber
          ? `Seguimiento guardado. Aviso a los 5 días hábiles: ${fmtDate(est)}.`
          : 'Seguimiento borrado.');
      } catch (e) { showError(e, 'No se pudo guardar el seguimiento'); }
    };
  });
}

async function deletePendingOrder(id) {
  const o = state.orders.find((x) => x.id === id);
  if (!o) return;
  if (isNewOrder(o) && orderProgress(o).done > 0) {
    toast('La recepción ya empezó: este pedido no se borra para no descuadrar el stock.', { error: true });
    return;
  }
  openSheet(`<h2>¿Borrar este pedido pendiente?</h2>
    <p class="muted">Se devuelve ${money(o.total)} al frasco ${esc(jarLabel(o.jar))}
    y se borra el pedido.${isNewOrder(o) ? '' : ' Las prendas nuevas creadas para este pedido, si siguen sin stock, también se borran.'}</p>
    <button class="btn primary block" id="odel-yes">Sí, borrar pedido</button>
    <button class="btn block" id="odel-no" style="margin-top:10px">Cancelar</button>`, (sheet) => {
    sheet.querySelector('#odel-no').onclick = () => openOrderDetail(id);
    sheet.querySelector('#odel-yes').onclick = async () => {
      try {
        await db.transaction('rw', db.orders, db.jarMovements, db.garments, async () => {
          await db.jarMovements.where('refId').equals(id).delete();
          if (!isNewOrder(o)) {
            for (const i of o.items || []) {
              if (!i.createdNew) continue;
              const g = await db.garments.get(i.garmentId);
              if (g && totalQty(g) === 0) await db.garments.delete(g.id);
            }
          }
          await db.orders.delete(id);
        });
        closeSheet(); await refresh();
        toast('Pedido pendiente borrado y plata devuelta al frasco.');
      } catch (e) { showError(e, 'No se pudo borrar el pedido'); }
    };
  });
}

/* ---- Parte 2: recepción ---- */
function openReceiveOrder(id) {
  const o = state.orders.find((x) => x.id === id);
  if (!o) return;
  if (!isNewOrder(o)) return openReceiveLegacyOrder(id);
  const prog = orderProgress(o);
  const allDone = prog.done === prog.total;
  openSheet(`<h2>Recibido · ${esc(o.supplier)}</h2>
    <p class="muted small">Tocá un artículo y cargá las unidades que llegaron (color y talle).
    Lo guardado queda en el Catálogo y podés salir y retomar cuando quieras:
    van <b>${prog.done} de ${prog.total}</b> artículos.</p>
    <div class="garment-list" style="margin-top:6px">
      ${(o.items || []).map((i) => {
        const img = i.photo ? blobUrl(`oi-${i.id}`, i.photo) : null;
        return `<button class="card wide order-card" data-receive-item="${esc(i.id)}"
            ${i.received ? 'disabled style="opacity:.75"' : ''}>
          <span class="row">${img ? `<img src="${img}" alt="" style="width:44px;height:52px;border-radius:8px;object-fit:cover">` : ''}
          <span class="grow"><b>${esc(itemDisplayName(i))}</b>
            <span class="small muted" style="display:block">${esc(i.categoryName || catName(i.categoryId))}
            · ${i.units} unidades · costo individual ${money(itemUnitCost(i))}
            ${i.received ? `<br>llegaron ${(i.received.units || []).length}: ${esc(receivedUnitsLabel(i))}` : ''}</span></span>
          <span class="tag ${i.received ? 'ok' : 'poco'}">${i.received ? 'Cargado' : 'Tocar para cargar'}</span></span>
        </button>`;
      }).join('')}
    </div>
    ${allDone ? `<button class="btn primary block" id="receive-finalize" style="margin-top:16px">
        ${icon('check')}Cargar factura y finalizar pedido</button>`
      : '<p class="small muted">Cuando estén todos los artículos, acá aparece la opción de cargar la factura y finalizar.</p>'}
    <button class="btn block" data-back style="margin-top:10px">Salir y retomar después</button>`, (sheet) => {
    sheet.querySelector('[data-back]').onclick = () => openOrderDetail(id);
    $$('[data-receive-item]', sheet).forEach((b) => {
      b.onclick = () => openReceiveArticle(id, b.dataset.receiveItem);
    });
    sheet.querySelector('#receive-finalize')?.addEventListener('click', () => openFinalizeOrder(id));
  });
}

function openReceiveArticle(orderId, itemId) {
  const o = state.orders.find((x) => x.id === orderId);
  const item = o?.items.find((i) => i.id === itemId);
  if (!o || !item || item.received) return;
  const cost = itemUnitCost(item);
  const suggested = Math.round(cost * 2);
  const photos = new Map();
  let unitSeq = 0;
  const unitRow = () => {
    const uid = ++unitSeq;
    return `<div class="unit-row" data-uid="${uid}">
      <div class="unit-head"><b data-unit-label>Unidad</b>
        <button type="button" class="mini-btn danger" data-u-remove aria-label="Quitar unidad">${icon('trash')}</button></div>
      <div class="grid-2">
        <div class="field"><label>Color</label><input class="input" data-u-color placeholder="negro"></div>
        <div class="field"><label>Talle</label><input class="input" data-u-size placeholder="85, M…"></div>
      </div>
      <div class="field"><label>Foto (opcional)</label>
        <input class="input" type="file" accept="image/*" data-u-photo></div>
    </div>`;
  };
  openSheet(`<h2>${esc(itemDisplayName(item))}</h2>
    <p class="muted small">${esc(item.categoryName || catName(item.categoryId))}
      · pedidas ${item.units} unidades · valor paquete ${money(item.packValue)}
      · costo individual ${money(cost)}.</p>
    <div class="error-box" data-error hidden></div>
    <form id="receive-article-form">
      <div class="field"><label>Nombre (se sigue usando o se puede cambiar)</label>
        <input class="input" name="name" value="${esc(item.name || itemDisplayName(item))}"></div>
      <div id="unit-rows">${Array.from({ length: item.units }, unitRow).join('')}</div>
      <button type="button" class="btn block" id="unit-add">${icon('plus')}Agregar una unidad más</button>
      <div class="error-box" data-count-warn hidden style="margin-top:14px"></div>
      <label class="switch-row" data-count-confirm hidden style="margin-bottom:14px">
        <input type="checkbox" id="count-ok" style="width:22px;height:22px">
        Sí, guardar con esa cantidad</label>
      <div class="card wide" style="margin-top:14px">
        <div class="kv"><span>Precio de costo individual</span><b>${money(cost)}</b></div>
        <div class="field" style="margin-top:10px"><label>Precio de venta (sugerido costo ×2, editable)</label>
          <input class="input" name="price" inputmode="numeric" value="${suggested}">
          <p class="small muted">Sugerido: ${money(cost)} × 2 = ${money(suggested)}.
          Podés editarlo, por ejemplo 11900 o 12500.</p></div>
      </div>
      <button class="btn primary block" type="submit" style="margin-top:14px">
        ${icon('check')}Guardar artículo en el Catálogo</button>
      <button class="btn block" type="button" data-back style="margin-top:10px">Volver a los artículos</button>
    </form>`, (sheet) => {
    const err = (msg) => {
      const b = sheet.querySelector('[data-error]');
      b.hidden = false; b.textContent = msg; b.scrollIntoView({ behavior: 'smooth' });
    };
    sheet.querySelector('[data-back]').onclick = () => openReceiveOrder(orderId);
    const renumber = () => {
      $$('.unit-row', sheet).forEach((row, idx) => {
        row.querySelector('[data-unit-label]').textContent = `Unidad ${idx + 1} de ${item.units}`;
      });
      const n = $$('.unit-row', sheet).length;
      const warn = sheet.querySelector('[data-count-warn]');
      const confirmRow = sheet.querySelector('[data-count-confirm]');
      const diff = n !== item.units;
      warn.hidden = !diff;
      confirmRow.hidden = !diff;
      if (diff) {
        warn.textContent = n < item.units
          ? `Ojo: se pidieron ${item.units} unidades y estás cargando ${n}. Si llegó menos, marcá la confirmación y guardá.`
          : `Ojo: se pidieron ${item.units} unidades y estás cargando ${n}. Si llegó de más, marcá la confirmación y guardá.`;
      }
    };
    const bindRow = (row) => {
      row.querySelector('[data-u-remove]').onclick = () => {
        if ($$('.unit-row', sheet).length > 1) { row.remove(); renumber(); }
        else err('Tiene que quedar al menos una unidad. Si no llegó nada de este artículo, volvé y dejalo pendiente.');
      };
      const photoInput = row.querySelector('[data-u-photo]');
      photoInput.onchange = async () => {
        const file = photoInput.files?.[0];
        if (!file) return;
        try { photos.set(row.dataset.uid, await compressPhoto(file)); }
        catch (e) { err(e.message); }
      };
    };
    $$('.unit-row', sheet).forEach(bindRow);
    sheet.querySelector('#unit-add').onclick = () => {
      sheet.querySelector('#unit-rows').insertAdjacentHTML('beforeend', unitRow());
      bindRow(sheet.querySelector('.unit-row:last-child'));
      renumber();
    };
    renumber();

    sheet.querySelector('#receive-article-form').onsubmit = async (ev) => {
      ev.preventDefault();
      const name = String(new FormData(ev.target).get('name')).trim();
      const price = parseMoney(new FormData(ev.target).get('price'));
      const units = $$('.unit-row', sheet).map((row) => ({
        color: row.querySelector('[data-u-color]').value.trim(),
        size: row.querySelector('[data-u-size]').value.trim(),
        photo: photos.get(row.dataset.uid) || null,
      }));
      if (!name) return err('Falta el nombre del artículo.');
      if (units.some((u) => !u.color || !u.size))
        return err('Cada unidad necesita color y talle.');
      if (units.length !== item.units && !sheet.querySelector('#count-ok').checked)
        return err(`Se pidieron ${item.units} unidades y cargaste ${units.length}. `
          + 'Si es correcto, marcá "Sí, guardar con esa cantidad".');
      if (price <= 0) return err('Cargá el precio de venta.');
      try {
        await db.transaction('rw', db.garments, db.orders, async () => {
          const freshOrder = await db.orders.get(orderId);
          const freshItem = freshOrder.items.find((i) => i.id === itemId);
          if (!freshItem || freshItem.received)
            throw new Error('Este artículo ya fue cargado.');
          // Agrupar por color: una tarjeta por modelo+color con sus talles.
          const byColor = new Map();
          for (const u of units) {
            const key = u.color.trim().toLowerCase();
            if (!byColor.has(key)) byColor.set(key, { color: u.color.trim(), units: [] });
            byColor.get(key).units.push(u);
          }
          const garmentIds = [];
          for (const group of byColor.values()) {
            const all = await db.garments.toArray();
            let g = all.find((x) =>
              x.name.trim().toLowerCase() === name.toLowerCase()
              && x.color.trim().toLowerCase() === group.color.toLowerCase());
            const colorPhoto = group.units.find((u) => u.photo)?.photo || null;
            if (!g) {
              g = {
                id: newId('g'), name, color: group.color,
                categoryId: freshItem.categoryId || null,
                price, cost, sizes: [],
                photo: colorPhoto || freshItem.photo || null,
                demo: !!freshOrder.demo,
                createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
              };
            } else {
              // Ya existe (con o sin stock): se suman los talles a su tarjeta.
              g.name = name; g.color = group.color;
              if (freshItem.categoryId) g.categoryId = freshItem.categoryId;
              if (colorPhoto) g.photo = colorPhoto;
              else if (!g.photo && freshItem.photo) g.photo = freshItem.photo;
            }
            g.price = price;
            g.cost = cost; // último costo para todas las unidades
            g.sizes = g.sizes || [];
            for (const u of group.units) {
              const row = g.sizes.find((x) => x.size === u.size);
              if (row) row.qty += 1;
              else g.sizes.push({ size: u.size, qty: 1 });
            }
            g.updatedAt = new Date().toISOString();
            await db.garments.put(g);
            garmentIds.push(g.id);
            for (const u of group.units) u.garmentId = g.id;
          }
          freshItem.name = name;
          freshItem.received = {
            name, price, cost,
            units: units.map((u) => ({
              color: u.color, size: u.size, photo: u.photo || null, garmentId: u.garmentId,
            })),
            garmentIds, receivedAt: new Date().toISOString(),
          };
          await db.orders.put(freshOrder);
        });
        await loadData(); render();
        openReceiveOrder(orderId);
        toast(`${name} quedó cargado en el Catálogo, listo para vender.`);
      } catch (e) { err(`No se pudo guardar el artículo: ${e.message}`); }
    };
  });
}

function openFinalizeOrder(id) {
  const o = state.orders.find((x) => x.id === id);
  if (!o) return;
  openSheet(`<h2>Finalizar pedido de ${esc(o.supplier)}</h2>
    <p class="muted small">Ya se cargaron todos los artículos al Catálogo.
    Antes de finalizar, podés cargar la factura: queda guardada en el historial
    y se puede descargar cuando haga falta.</p>
    <div class="error-box" data-error hidden></div>
    <form id="finalize-form">
      <div class="field"><label>Factura (opcional)</label>
        <input class="input" type="file" name="invoice" accept="image/*,.pdf">
        ${o.invoice ? '<p class="small muted">Este pedido ya tiene factura: subí otra solo si querés reemplazarla.</p>' : ''}</div>
      <button class="btn primary block" type="submit">${icon('check')}Finalizar y pasar a Pedidos recibidos</button>
      <button class="btn block" type="button" data-back style="margin-top:10px">Volver</button>
    </form>`, (sheet) => {
    sheet.querySelector('[data-back]').onclick = () => openReceiveOrder(id);
    sheet.querySelector('#finalize-form').onsubmit = async (ev) => {
      ev.preventDefault();
      const invoiceFile = ev.target.querySelector('[name=invoice]').files?.[0];
      try {
        const patch = { status: 'recibido', receivedDate: new Date().toISOString() };
        if (invoiceFile) {
          patch.invoice = invoiceFile;
          patch.invoiceName = invoiceFile.name;
          patch.invoiceType = invoiceFile.type;
        }
        await db.orders.update(id, patch);
        state.mercaderia.tab = 'recibidos';
        closeSheet(); await refresh();
        toast('Pedido finalizado: quedó en Pedidos recibidos.');
      } catch (e) { showError(e, 'No se pudo finalizar el pedido'); }
    };
  });
}

/* Recepción de pedidos del formato anterior (sin cambios de comportamiento). */
function openReceiveLegacyOrder(id) {
  const o = state.orders.find((x) => x.id === id);
  if (!o) return;
  const sizeRow = (s) => `<div class="size-row">
      <input class="input" data-r-size placeholder="Talle" value="${esc(s.size)}">
      <input class="input" data-r-qty type="number" min="0" step="1" inputmode="numeric" value="${s.qty}">
      <button type="button" class="mini-btn danger" data-r-remove-size aria-label="Quitar talle">${icon('trash')}</button>
    </div>`;
  openSheet(`<h2>Recibir pedido de ${esc(o.supplier)}</h2>
    <p class="muted small">Ajustá los talles, cantidades y colores que <b>realmente llegaron</b>.
    Recién al confirmar entra el stock. Si una prenda vino con costo nuevo, ese costo
    queda para todas sus unidades.</p>
    <div class="error-box" data-error hidden></div>
    <form id="receive-form">
      ${(o.items || []).map((i, idx) => `<div class="order-item" data-idx="${idx}">
        <div class="grid-2">
          <div class="field"><label>Nombre</label><input class="input" data-r-name value="${esc(i.name)}"></div>
          <div class="field"><label>Color que llegó</label><input class="input" data-r-color value="${esc(i.color)}"></div>
        </div>
        <div class="grid-2">
          <div class="field"><label>Precio de venta</label><input class="input" data-r-price inputmode="numeric" value="${i.price}"></div>
          <div class="field"><label>Costo unitario</label><input class="input" data-r-cost inputmode="numeric" value="${i.cost}"></div>
        </div>
        <div class="field"><label>Talles que llegaron</label>
          <div data-r-sizes>${(i.sizes || []).map(sizeRow).join('')}</div>
          <button type="button" class="btn small-btn" data-r-add-size>${icon('plus')}Agregar talle</button>
        </div>
      </div>`).join('')}
      <button class="btn primary block" type="submit">${icon('check')}Confirmar recepción y cargar stock</button>
      <button class="btn block" type="button" id="receive-back" style="margin-top:10px">Volver</button>
    </form>`, (sheet) => {
    const err = (msg) => {
      const b = sheet.querySelector('[data-error]');
      b.hidden = false; b.textContent = msg; b.scrollIntoView({ behavior: 'smooth' });
    };
    sheet.querySelector('#receive-back').onclick = () => openOrderDetail(id);
    const bindSizes = (block) => $$('[data-r-remove-size]', block).forEach((b) => {
      b.onclick = () => { if ($$('.size-row', block).length > 1) b.closest('.size-row').remove(); };
    });
    $$('.order-item', sheet).forEach((block) => {
      bindSizes(block);
      block.querySelector('[data-r-add-size]').onclick = () => {
        block.querySelector('[data-r-sizes]').insertAdjacentHTML('beforeend', sizeRow({ size: '', qty: 1 }));
        bindSizes(block);
      };
    });
    sheet.querySelector('#receive-form').onsubmit = async (ev) => {
      ev.preventDefault();
      const received = $$('.order-item', sheet).map((block) => {
        const orig = o.items[Number(block.dataset.idx)];
        return {
          ...orig,
          name: block.querySelector('[data-r-name]').value.trim(),
          color: block.querySelector('[data-r-color]').value.trim(),
          price: parseMoney(block.querySelector('[data-r-price]').value),
          cost: parseMoney(block.querySelector('[data-r-cost]').value),
          sizes: $$('.size-row', block).map((row) => ({
            size: row.querySelector('[data-r-size]').value.trim(),
            qty: Math.max(0, parseInt(row.querySelector('[data-r-qty]').value, 10) || 0),
          })).filter((s) => s.size),
        };
      });
      for (const i of received) {
        if (!i.name || !i.color) return err('Cada prenda necesita nombre y color.');
        if (i.price <= 0) return err(`Cargá el precio de venta de ${i.name}.`);
        if (!i.sizes.length) return err(`Cargá los talles que llegaron de ${i.name}.`);
      }
      try {
        await db.transaction('rw', db.garments, db.orders, async () => {
          const finalItems = [];
          for (const i of received) {
            const all = await db.garments.toArray();
            let g = all.find((x) =>
              x.name.trim().toLowerCase() === i.name.toLowerCase()
              && x.color.trim().toLowerCase() === i.color.toLowerCase());
            if (!g) {
              const orig = await db.garments.get(i.garmentId);
              if (orig && i.createdNew && totalQty(orig) === 0) g = orig;
            }
            if (!g) {
              g = {
                id: newId('g'), name: i.name, color: i.color, categoryId: i.categoryId || null,
                price: i.price, cost: i.cost, sizes: [], photo: null, demo: !!o.demo,
                createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
              };
            }
            g.name = i.name; g.color = i.color;
            g.price = i.price;
            g.cost = i.cost; // último costo para todas las unidades
            g.sizes = g.sizes || [];
            for (const s of i.sizes) {
              if (!s.qty) continue;
              const row = g.sizes.find((x) => x.size === s.size);
              if (row) row.qty += s.qty;
              else g.sizes.push({ size: s.size, qty: s.qty });
            }
            g.updatedAt = new Date().toISOString();
            await db.garments.put(g);
            finalItems.push({ ...i, garmentId: g.id });
          }
          await db.orders.update(id, {
            status: 'recibido', receivedDate: new Date().toISOString(),
            receivedItems: finalItems,
          });
        });
        state.mercaderia.tab = 'recibidos';
        closeSheet(); await refresh();
        toast('Pedido recibido: el stock ya entró al catálogo.');
      } catch (e) { err(`No se pudo recibir el pedido: ${e.message}`); }
    };
  });
}

/* ---------------- Gastos ---------------- */
function viewGastos() {
  const f = state.gastos;
  if (!f.month) f.month = monthKey();
  const all = allExpenses();
  const monthExpenses = all.filter((e) => e.date.slice(0, 7) === f.month);
  const negocioList = monthExpenses.filter((e) => e.kind === 'negocio');
  const negocio = negocioList.reduce((a, e) => a + e.amount, 0);
  const personales = monthExpenses.filter((e) => e.kind === 'personal')
    .reduce((a, e) => a + e.amount, 0);
  const cuotasMes = negocioList.filter((e) => e.source === 'loan')
    .reduce((a, e) => a + e.amount, 0);
  // Intereses de préstamos: del mes elegido y acumulado hasta fin de ese mes.
  const loanEntries = all.filter((e) => e.source === 'loan');
  const interesMes = loanEntries.filter((e) => e.date.slice(0, 7) === f.month)
    .reduce((a, e) => a + e.interest, 0);
  const interesAcumulado = loanEntries.filter((e) => e.date.slice(0, 7) <= f.month)
    .reduce((a, e) => a + e.interest, 0);
  const list = monthExpenses.filter((e) =>
    (f.kind === 'todos' || e.kind === f.kind)
    && (f.categoryId === 'todas' || e.categoryId === f.categoryId));
  const kindChip = (id, label) =>
    `<button class="chip${f.kind === id ? ' active' : ''}" data-action="gastos-kind" data-kind="${id}">${label}</button>`;

  // Gráfico del mes por categoría (solo negocio, incluidas cuotas).
  const byCat = new Map();
  for (const e of negocioList) {
    const name = e.categoryName || 'Gasto';
    byCat.set(name, (byCat.get(name) || 0) + e.amount);
  }
  const catRows = [...byCat].map(([name, total]) => ({ name, total }))
    .sort((a, b) => b.total - a.total);
  const maxCat = Math.max(1, ...catRows.map((r) => r.total));

  const rowHtml = (e) => {
    if (e.source === 'loan') {
      return `<div class="sale-line">
          <div class="grow"><b>Préstamos</b> · ${money(e.amount)}
            <div class="small muted">${fmtDate(e.date)} · negocio · ${esc(e.note)}
            · capital ${money(e.capital)} + interés ${money(e.interest)}
            · ${e.jar ? `salió de ${esc(jarLabel(e.jar))}` : 'cuota anterior a la carga: frasco no registrado'}
            · automático</div></div>
          <button class="mini-btn" data-action="loan-open" data-id="${e.loanId}" aria-label="Ver préstamo">${icon('hand')}</button>
        </div>`;
    }
    return `<div class="sale-line">
          <div class="grow"><b>${esc(e.categoryName || 'Gasto')}</b> · ${money(e.amount)}
            <div class="small muted">${fmtDate(e.date)} · ${e.kind === 'negocio' ? 'negocio' : 'personal / retiro'} · salió de ${esc(jarLabel(e.jar))}${e.note ? ` · ${esc(e.note)}` : ''}</div></div>
          <button class="mini-btn" data-action="expense-edit" data-id="${e.id}" aria-label="Editar gasto">${icon('edit')}</button>
          <button class="mini-btn danger" data-action="expense-delete" data-id="${e.id}" aria-label="Borrar gasto">${icon('trash')}</button>
        </div>`;
  };

  return `<main>
    ${subHeader('Gastos', 'La cuota completa de préstamos suma acá; en el resultado solo resta el interés.')}
    ${alertsHtml()}
    <div class="month-nav">
      <button class="icon-btn" data-action="gastos-month" data-delta="-1" aria-label="Mes anterior">‹</button>
      <div class="grow" style="text-align:center"><b>${monthLabel(f.month)}</b>
        ${f.month !== monthKey() ? '<div><button class="link-btn" data-action="gastos-month-today">volver a este mes</button></div>' : ''}</div>
      <button class="icon-btn" data-action="gastos-month" data-delta="1" aria-label="Mes siguiente"
        ${f.month >= monthKey() ? 'disabled' : ''}>›</button>
    </div>
    <div class="cards-2">
      <div class="card"><div class="label">${icon('receipt')}Negocio en el mes</div>
        <div class="value">${money(negocio)}</div>
        <div class="small muted">incluye cuotas de préstamos ${money(cuotasMes)}</div></div>
      <div class="card"><div class="label">${icon('wallet')}Personales / retiros</div>
        <div class="value">${money(personales)}</div></div>
    </div>
    <div class="card wide">
      <div class="label">${icon('hand')}Intereses de préstamos</div>
      <div class="value">${money(interesMes)}</div>
      <div class="small muted">interés gastado en ${monthLabel(f.month).toLowerCase()}
        · acumulado hasta este mes <b>${money(interesAcumulado)}</b>
        · solo informativo, no suma de nuevo al total</div>
    </div>

    <h2>Gastos del negocio por categoría</h2>
    <div class="card">
      ${catRows.length ? catRows.map((r) => `<div class="cat-bar-row">
          <span class="cat-bar-name">${esc(r.name)}</span>
          <span class="cat-bar-track"><span class="cat-bar-fill${r.name === 'Préstamos' ? ' prestamos' : ''}"
            style="width:${Math.max(2, (r.total / maxCat) * 100)}%"></span></span>
          <b class="cat-bar-amount">${money(r.total)}</b>
        </div>`).join('')
        : '<div class="empty">Sin gastos del negocio en este mes.</div>'}
      ${catRows.length ? `<div class="total-line" style="margin-top:8px"><span>Total negocio del mes</span><b>${money(negocio)}</b></div>` : ''}
    </div>

    <div class="row" style="margin-top:14px">
      <button class="btn primary grow" data-action="expense-new">${icon('plus')}Nuevo gasto</button>
      <button class="btn" data-action="expense-categories">Categorías</button>
    </div>
    <div class="chips">${kindChip('todos', 'Todos')}${kindChip('negocio', 'Negocio')}${kindChip('personal', 'Personales')}</div>
    <select class="select" data-action-change="gastos-cat" aria-label="Filtrar por categoría">
      <option value="todas">Todas las categorías</option>
      <option value="prestamos-auto"${f.categoryId === 'prestamos-auto' ? ' selected' : ''}>Préstamos (cuotas, automático)</option>
      ${state.expenseCategories.map((c) =>
        `<option value="${c.id}"${f.categoryId === c.id ? ' selected' : ''}>${esc(c.name)} (${c.kind})</option>`).join('')}
    </select>
    <h2>Detalle de ${monthLabel(f.month).toLowerCase()}</h2>
    <div class="card">
      ${list.length ? list.map(rowHtml).join('')
        : '<div class="empty">No hay gastos con esos filtros en este mes.</div>'}
    </div>
  </main>`;
}

function openExpenseForm(expense = null, preset = {}) {
  const presetCat = preset.categoryName
    ? state.expenseCategories.find((c) => c.name.trim().toLowerCase() === preset.categoryName)
    : null;
  const e = expense || {
    amount: '', categoryId: presetCat?.id || state.expenseCategories[0]?.id || '',
    date: todayKey(), jar: 'mercadopago', note: '',
  };
  openSheet(`<h2>${expense ? 'Editar gasto' : 'Nuevo gasto'}</h2>
    <div class="error-box" data-error hidden></div>
    <form id="expense-form">
      <div class="field"><label>Monto</label>
        <input class="input" name="amount" inputmode="numeric" placeholder="10000" value="${e.amount || ''}" required></div>
      <div class="field"><label>Categoría</label>
        <select class="input" name="categoryId" id="expense-category">
          ${state.expenseCategories.map((c) =>
            `<option value="${c.id}"${e.categoryId === c.id ? ' selected' : ''}>${esc(c.name)} · ${c.kind}</option>`).join('')}
        </select>
        <p class="small muted" id="expense-kind-note"></p></div>
      <div class="grid-2">
        <div class="field"><label>Fecha</label>
          <input class="input" type="date" name="date" value="${dateOnly(e.date)}" required></div>
        <div class="field"><label>Salió del frasco</label>
          <select class="input" name="jar">${jarOptions(e.jar)}</select></div>
      </div>
      <div class="field"><label>Nota (opcional)</label>
        <input class="input" name="note" placeholder="Detalle" value="${esc(e.note || '')}"></div>
      <button class="btn primary block" type="submit">${expense ? 'Guardar cambios' : 'Guardar gasto'}</button>
      <button class="btn block" type="button" data-close style="margin-top:10px">Cancelar</button>
    </form>`, (sheet) => {
    const err = (msg) => {
      const b = sheet.querySelector('[data-error]');
      b.hidden = false; b.textContent = msg; b.scrollIntoView({ behavior: 'smooth' });
    };
    sheet.querySelector('[data-close]').onclick = closeSheet;
    const catSel = sheet.querySelector('#expense-category');
    const syncNote = () => {
      const c = state.expenseCategories.find((x) => x.id === catSel.value);
      sheet.querySelector('#expense-kind-note').textContent = !c ? ''
        : c.kind === 'negocio' ? 'Gasto del negocio: resta del resultado.'
        : 'Gasto personal: cuenta como retiro, no resta del resultado del negocio.';
    };
    catSel.onchange = syncNote; syncNote();
    sheet.querySelector('#expense-form').onsubmit = async (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      const cat = state.expenseCategories.find((c) => c.id === fd.get('categoryId'));
      const record = {
        id: expense?.id || newId('e'),
        amount: parseMoney(fd.get('amount')),
        categoryId: cat?.id || null, categoryName: cat?.name || 'Gasto',
        kind: cat?.kind || 'negocio',
        date: `${String(fd.get('date'))}T12:00:00.000Z`,
        jar: String(fd.get('jar')), note: String(fd.get('note') || '').trim(),
        demo: expense?.demo || false,
      };
      if (record.amount <= 0) return err('Cargá un monto mayor a $0.');
      if (!cat) return err('Elegí una categoría.');
      if (!fd.get('date')) return err('Falta la fecha.');
      try {
        await db.transaction('rw', db.expenses, db.jarMovements, async () => {
          await db.jarMovements.where('refId').equals(record.id).delete();
          await db.expenses.put(record);
          for (const m of expenseMovements(record)) await db.jarMovements.add(m);
        });
        closeSheet(); await refresh();
        toast(expense ? 'Gasto actualizado y frasco corregido.' : 'Gasto guardado.');
      } catch (ex) { err(`No se pudo guardar el gasto: ${ex.message}`); }
    };
  });
}

async function deleteExpense(id) {
  const e = state.expenses.find((x) => x.id === id);
  if (!e) return;
  openSheet(`<h2>¿Borrar este gasto?</h2>
    <p class="muted">${esc(e.categoryName)} · ${money(e.amount)} · ${fmtDate(e.date)}.
    El frasco se corrige solo.</p>
    <button class="btn primary block" id="exp-del-yes">Sí, borrar</button>
    <button class="btn block" data-close style="margin-top:10px">Cancelar</button>`, (sheet) => {
    sheet.querySelector('[data-close]').onclick = closeSheet;
    sheet.querySelector('#exp-del-yes').onclick = async () => {
      try {
        await db.transaction('rw', db.expenses, db.jarMovements, async () => {
          await db.jarMovements.where('refId').equals(id).delete();
          await db.expenses.delete(id);
        });
        closeSheet(); await refresh();
        toast('Gasto borrado y frasco corregido.');
      } catch (ex) { showError(ex, 'No se pudo borrar el gasto'); }
    };
  });
}

function openExpenseCategories() {
  openSheet(`<h2>Categorías de gastos</h2>
    <p class="muted small">La categoría decide si el gasto es del negocio o personal/retiro.</p>
    <div>${state.expenseCategories.map((c) => `<div class="list-row">
        <span class="grow">${esc(c.name)} <span class="small muted">· ${c.kind}</span></span>
        <button class="mini-btn" data-ecat-edit="${c.id}" aria-label="Editar categoría">${icon('edit')}</button>
        <button class="mini-btn danger" data-ecat-del="${c.id}" aria-label="Borrar categoría">${icon('trash')}</button>
      </div>`).join('')}</div>
    <form id="ecat-add" style="margin-top:16px">
      <div class="field"><label>Nueva categoría</label>
        <input class="input" name="name" placeholder="Ej: flete" required></div>
      <div class="field"><label>Tipo</label>
        <select class="input" name="kind">
          <option value="negocio">Negocio</option><option value="personal">Personal / retiro</option>
        </select></div>
      <button class="btn primary block" type="submit">Crear categoría</button>
    </form>
    <button class="btn block" data-close style="margin-top:14px">Cerrar</button>`, (sheet) => {
    sheet.querySelector('[data-close]').onclick = closeSheet;
    $$('[data-ecat-edit]', sheet).forEach((b) => {
      b.onclick = () => {
        const c = state.expenseCategories.find((x) => x.id === b.dataset.ecatEdit);
        openSheet(`<h2>Editar categoría</h2>
          <form id="ecat-edit-form">
            <div class="field"><label>Nombre</label><input class="input" name="name" value="${esc(c.name)}" required></div>
            <div class="field"><label>Tipo</label><select class="input" name="kind">
              <option value="negocio"${c.kind === 'negocio' ? ' selected' : ''}>Negocio</option>
              <option value="personal"${c.kind === 'personal' ? ' selected' : ''}>Personal / retiro</option></select></div>
            <button class="btn primary block" type="submit">Guardar</button>
            <button class="btn block" type="button" id="ecat-back" style="margin-top:10px">Volver</button>
          </form>`, (s2) => {
          s2.querySelector('#ecat-back').onclick = openExpenseCategories;
          s2.querySelector('#ecat-edit-form').onsubmit = async (ev) => {
            ev.preventDefault();
            const fd = new FormData(ev.target);
            try {
              await db.expenseCategories.update(c.id, {
                name: String(fd.get('name')).trim(), kind: String(fd.get('kind')),
              });
              await loadData(); openExpenseCategories(); render();
            } catch (ex) { showError(ex, 'No se pudo editar la categoría'); }
          };
        });
      };
    });
    $$('[data-ecat-del]', sheet).forEach((b) => {
      b.onclick = async () => {
        const c = state.expenseCategories.find((x) => x.id === b.dataset.ecatDel);
        openSheet(`<h2>¿Borrar “${esc(c.name)}”?</h2>
          <p class="muted">Los gastos ya cargados con esta categoría quedan como están.</p>
          <button class="btn primary block" id="ecat-del-yes">Sí, borrar</button>
          <button class="btn block" id="ecat-back" style="margin-top:10px">Cancelar</button>`, (s2) => {
          s2.querySelector('#ecat-back').onclick = openExpenseCategories;
          s2.querySelector('#ecat-del-yes').onclick = async () => {
            try {
              await db.expenseCategories.delete(c.id);
              await loadData(); openExpenseCategories(); render();
            } catch (ex) { showError(ex, 'No se pudo borrar la categoría'); }
          };
        });
      };
    });
    sheet.querySelector('#ecat-add').onsubmit = async (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      const name = String(fd.get('name')).trim();
      if (!name) return;
      try {
        await db.expenseCategories.add({ id: newId('ecat'), name, kind: String(fd.get('kind')) });
        await loadData(); openExpenseCategories(); render();
      } catch (ex) { showError(ex, 'No se pudo crear la categoría'); }
    };
  });
}

/* ---------------- Préstamos ---------------- */
function viewPrestamos() {
  const total = state.loans.reduce((a, l) => a + loanRemaining(l), 0);
  const next = nextLoanDue();
  return `<main>
    ${subHeader('Préstamos', 'La plata pedida entra al frasco Préstamos.')}
    ${alertsHtml()}
    <div class="cards-2">
      <div class="card"><div class="label">${icon('hand')}Total adeudado</div>
        <div class="value">${money(total)}</div></div>
      <div class="card"><div class="label">${icon('receipt')}Próxima cuota</div>
        <div class="value">${next ? money(next.loan.installmentValue) : '$0'}</div>
        <div class="small muted">${next ? `${esc(next.loan.tag)} · ${fmtDate(next.due)}` : 'sin préstamos activos'}</div></div>
    </div>
    <button class="btn primary block" data-action="loan-new" style="margin-top:14px">${icon('plus')}Nuevo préstamo</button>
    <div class="garment-list">
      ${state.loans.length ? state.loans.map((l) => {
        const paid = l.paidCount || 0;
        const done = paid >= l.installments;
        const pct = l.installments ? Math.round((paid / l.installments) * 100) : 0;
        return `<button class="card wide" data-action="loan-open" data-id="${l.id}">
          <span class="row"><span class="grow"><b>${esc(l.tag)}</b>
            <span class="small muted" style="display:block">pidieron ${money(l.borrowed)} · ${paid} de ${l.installments} cuotas · cuota ${money(l.installmentValue)}</span></span>
            <span style="text-align:right"><b>${money(loanRemaining(l))}</b>
            <span class="small muted" style="display:block">${done ? 'terminado' : `vence ${fmtDate(loanDueDate(l, paid))}`}</span></span></span>
          <span class="progress"><span style="width:${pct}%"></span></span>
        </button>`;
      }).join('') : `<div class="empty">Todavía no hay préstamos cargados.<br>
        Si ya tienen uno activo, cargalo con las cuotas que ya pagaron.</div>`}
    </div>
  </main>`;
}

function openLoanForm() {
  openSheet(`<h2>Nuevo préstamo</h2>
    <div class="error-box" data-error hidden></div>
    <form id="loan-form">
      <div class="field"><label>¿Para qué fue? (etiqueta)</label>
        <input class="input" name="tag" placeholder="Mercadería" required></div>
      <div class="grid-2">
        <div class="field"><label>Monto pedido</label>
          <input class="input" name="borrowed" inputmode="numeric" placeholder="150000" required></div>
        <div class="field"><label>Valor de cada cuota</label>
          <input class="input" name="installmentValue" inputmode="numeric" placeholder="15000" required></div>
      </div>
      <div class="grid-2">
        <div class="field"><label>Cantidad de cuotas</label>
          <input class="input" name="installments" type="number" min="1" step="1" inputmode="numeric" placeholder="12" required></div>
        <div class="field"><label>Cuotas ya pagadas</label>
          <input class="input" name="paidCount" type="number" min="0" step="1" inputmode="numeric" value="0"></div>
      </div>
      <div class="field"><label>Vencimiento de la primera cuota</label>
        <input class="input" type="date" name="firstDue" value="${todayKey()}" required>
        <p class="small muted">Las demás vencen el mismo día de cada mes. La plata pedida entra al frasco Préstamos.</p></div>
      <div id="loan-summary" class="small muted"></div>
      <button class="btn primary block" type="submit" style="margin-top:12px">Guardar préstamo</button>
      <button class="btn block" type="button" data-close style="margin-top:10px">Cancelar</button>
    </form>`, (sheet) => {
    const err = (msg) => {
      const b = sheet.querySelector('[data-error]');
      b.hidden = false; b.textContent = msg; b.scrollIntoView({ behavior: 'smooth' });
    };
    sheet.querySelector('[data-close]').onclick = closeSheet;
    const form = sheet.querySelector('#loan-form');
    const sync = () => {
      const fd = new FormData(form);
      const borrowed = parseMoney(fd.get('borrowed'));
      const value = parseMoney(fd.get('installmentValue'));
      const count = parseInt(fd.get('installments'), 10) || 0;
      const paid = parseInt(fd.get('paidCount'), 10) || 0;
      sheet.querySelector('#loan-summary').textContent = borrowed && value && count
        ? `Devuelven ${money(value * count)} en total · interés ${money(Math.max(0, value * count - borrowed))} · quedan ${money(Math.max(0, count - paid) * value)}.`
        : '';
    };
    form.addEventListener('input', sync);
    form.onsubmit = async (ev) => {
      ev.preventDefault();
      const fd = new FormData(form);
      const loan = {
        id: newId('l'), tag: String(fd.get('tag')).trim(),
        borrowed: parseMoney(fd.get('borrowed')),
        installmentValue: parseMoney(fd.get('installmentValue')),
        installments: parseInt(fd.get('installments'), 10) || 0,
        paidCount: parseInt(fd.get('paidCount'), 10) || 0,
        firstDue: String(fd.get('firstDue')),
        date: new Date().toISOString(), paidInstallments: [], demo: false,
      };
      if (!loan.tag) return err('Falta la etiqueta del préstamo.');
      if (loan.borrowed <= 0 || loan.installmentValue <= 0 || loan.installments <= 0)
        return err('Revisá monto pedido, valor de cuota y cantidad de cuotas.');
      if (loan.paidCount < 0 || loan.paidCount > loan.installments)
        return err('Las cuotas ya pagadas no pueden superar el total de cuotas.');
      if (!loan.firstDue) return err('Falta el vencimiento de la primera cuota.');
      for (let i = 0; i < loan.paidCount; i++) {
        loan.paidInstallments.push({ n: i + 1, date: loanDueDate(loan, i), jar: null, historical: true });
      }
      try {
        await db.transaction('rw', db.loans, db.jarMovements, async () => {
          await db.loans.add(loan);
          await db.jarMovements.add(movementRecord('prestamos', loan.borrowed,
            `Préstamo ${loan.tag}`, 'loan', loan.id, loan.date));
        });
        closeSheet(); await refresh();
        toast(`Préstamo guardado. Entraron ${money(loan.borrowed)} al frasco Préstamos.`);
      } catch (ex) { err(`No se pudo guardar el préstamo: ${ex.message}`); }
    };
  });
}

function openLoanDetail(id) {
  const l = state.loans.find((x) => x.id === id);
  if (!l) return;
  const paid = l.paidCount || 0;
  const interest = Math.max(0, l.installments * l.installmentValue - l.borrowed);
  openSheet(`<h2>${esc(l.tag)}</h2>
    <div class="kv"><span>Pidieron</span><b>${money(l.borrowed)}</b></div>
    <div class="kv"><span>Devuelven en total</span><b>${money(l.installments * l.installmentValue)}</b></div>
    <div class="kv"><span>Interés</span><b>${money(interest)}</b></div>
    <div class="kv"><span>Quedan por pagar</span><b>${money(loanRemaining(l))}</b></div>
    <h2>Cuotas</h2>
    <div class="installments">
      ${Array.from({ length: l.installments }, (_, i) => {
        const isPaid = i < paid;
        const due = loanDueDate(l, i);
        const record = (l.paidInstallments || []).find((p) => p.n === i + 1);
        return `<div class="kv"><span>Cuota ${i + 1} · ${fmtDate(due)}
          ${isPaid && record?.jar ? `<span class="small muted">· salió de ${esc(jarLabel(record.jar))}</span>` : ''}</span>
          <span><b>${money(l.installmentValue)}</b>
          <span class="tag ${isPaid ? 'ok' : daysUntil(due) <= 2 ? 'poco' : 'sin'}" style="margin-left:6px">${isPaid ? 'Pagada' : 'Pendiente'}</span></span></div>`;
      }).join('')}
    </div>
    ${paid < l.installments
      ? `<button class="btn primary block" id="loan-pay" style="margin-top:16px">${icon('check')}Marcar cuota ${paid + 1} pagada</button>`
      : '<p class="muted" style="margin-top:16px">Préstamo terminado.</p>'}
    ${paid > 0 ? '<button class="btn block" id="loan-undo" style="margin-top:10px">Deshacer última cuota</button>' : ''}
    <button class="btn danger block" id="loan-delete" style="margin-top:10px">Borrar préstamo (error de carga)</button>
    <button class="btn block" data-close style="margin-top:10px">Cerrar</button>`, (sheet) => {
    sheet.querySelector('[data-close]').onclick = closeSheet;
    sheet.querySelector('#loan-pay')?.addEventListener('click', () => openPayInstallment(id));
    sheet.querySelector('#loan-undo')?.addEventListener('click', async () => {
      try {
        await db.transaction('rw', db.loans, db.jarMovements, async () => {
          const fresh = await db.loans.get(id);
          const lastPaid = (fresh.paidInstallments || []).pop();
          fresh.paidCount = Math.max(0, (fresh.paidCount || 0) - 1);
          await db.loans.put(fresh);
          if (lastPaid && !lastPaid.historical) {
            const movs = await db.jarMovements.where('refId').equals(id).toArray();
            const target = movs.filter((m) => m.refType === 'loan-installment')
              .sort((a, b) => b.date.localeCompare(a.date))[0];
            if (target) await db.jarMovements.delete(target.id);
          }
        });
        await loadData(); render(); openLoanDetail(id);
        toast('Última cuota deshecha.');
      } catch (ex) { showError(ex, 'No se pudo deshacer la cuota'); }
    });
    sheet.querySelector('#loan-delete').onclick = () => {
      openSheet(`<h2>¿Borrar este préstamo?</h2>
        <p class="muted">Se borra el préstamo y sus movimientos de frasco. Usalo solo si fue un error de carga.</p>
        <button class="btn primary block" id="loan-del-yes">Sí, borrar</button>
        <button class="btn block" id="loan-del-no" style="margin-top:10px">Cancelar</button>`, (s2) => {
        s2.querySelector('#loan-del-no').onclick = () => openLoanDetail(id);
        s2.querySelector('#loan-del-yes').onclick = async () => {
          try {
            await db.transaction('rw', db.loans, db.jarMovements, async () => {
              await db.jarMovements.where('refId').equals(id).delete();
              await db.loans.delete(id);
            });
            closeSheet(); await refresh();
            toast('Préstamo borrado.');
          } catch (ex) { showError(ex, 'No se pudo borrar el préstamo'); }
        };
      });
    };
  });
}

function openPayInstallment(id) {
  const l = state.loans.find((x) => x.id === id);
  if (!l) return;
  const n = (l.paidCount || 0) + 1;
  openSheet(`<h2>Pagar cuota ${n} de ${l.installments}</h2>
    <p class="muted">${esc(l.tag)} · ${money(l.installmentValue)} · vencía el ${fmtDate(loanDueDate(l, n - 1))}</p>
    <form id="pay-installment">
      <div class="field"><label>Salió del frasco</label>
        <select class="input" name="jar">${jarOptions('mercadopago')}</select></div>
      <button class="btn primary block" type="submit">${icon('check')}Marcar pagada</button>
      <button class="btn block" type="button" id="pay-back" style="margin-top:10px">Volver</button>
    </form>`, (sheet) => {
    sheet.querySelector('#pay-back').onclick = () => openLoanDetail(id);
    sheet.querySelector('#pay-installment').onsubmit = async (ev) => {
      ev.preventDefault();
      const jar = String(new FormData(ev.target).get('jar'));
      try {
        await db.transaction('rw', db.loans, db.jarMovements, async () => {
          const fresh = await db.loans.get(id);
          if ((fresh.paidCount || 0) >= fresh.installments) throw new Error('Este préstamo ya está terminado.');
          fresh.paidCount = (fresh.paidCount || 0) + 1;
          fresh.paidInstallments = [...(fresh.paidInstallments || []),
            { n: fresh.paidCount, date: todayKey(), jar }];
          await db.loans.put(fresh);
          for (const m of outflowMovements({
            jar, amount: fresh.installmentValue,
            reason: `Cuota ${fresh.paidCount} préstamo ${fresh.tag}`,
            refType: 'loan-installment', refId: id,
          })) await db.jarMovements.add(m);
        });
        await loadData(); render(); openLoanDetail(id);
        toast(`Cuota ${n} marcada pagada desde ${jarLabel(jar)}.`);
      } catch (ex) { showError(ex, 'No se pudo marcar la cuota'); }
    };
  });
}

/* ---------------- Frascos ---------------- */
function personDebtText(id, balance) {
  if (balance > 0) return `FreeHell le debe ${money(balance)} a ${personName(id)}`;
  if (balance < 0) return `${personName(id)} debe ${money(-balance)} a FreeHell`;
  return 'Sin deuda pendiente';
}
function viewFrascos() {
  const bal = jarBalances();
  return `<main>
    ${subHeader('Frascos', 'Cuánta plata hay en cada lugar. Tocá un frasco para ver su historial.')}
    ${alertsHtml()}
    <div class="row" style="margin:14px 0">
      <button class="btn primary grow" data-action="jar-transfer">${icon('wallet')}Transferir entre frascos</button>
    </div>
    <div class="garment-list">
      ${JARS.map((j) => `<button class="card wide" data-action="jar-open" data-id="${j.id}">
        <span class="row"><span class="grow"><b>${j.label}</b>
          <span class="small muted" style="display:block">${isPersonJar(j.id)
            ? personDebtText(j.id, bal[j.id] || 0)
            : j.id === 'gocuotas' ? 'se acredita a Mercado Pago a los 24 días'
            : j.id === 'prestamos' ? 'plata prestada todavía sin usar'
            : 'tocá para ver el historial'}</span></span>
          <b>${isPersonJar(j.id) ? money(Math.abs(bal[j.id] || 0)) : money(bal[j.id] || 0)}</b></span>
      </button>`).join('')}
    </div>
    <p class="small muted" style="margin-top:14px">Los saldos iniciales se editan en
      <b>Exportar</b> (menú tocando FreeHell). En Mel/Axel, saldo inicial positivo
      significa que FreeHell le debe; negativo, que debe a FreeHell.</p>
  </main>`;
}

function openJarDetail(id) {
  const bal = jarBalances();
  const movements = state.movements.filter((m) => m.jar === id);
  const initial = state.settings.initialBalances[id] || 0;
  openSheet(`<h2>${esc(jarLabel(id))}</h2>
    <div class="kv"><span>${isPersonJar(id) ? 'Deuda actual' : 'Saldo actual'}</span>
      <b>${isPersonJar(id) ? personDebtText(id, bal[id] || 0) : money(bal[id] || 0)}</b></div>
    <div class="kv"><span>Saldo inicial</span><b>${money(initial)}</b></div>
    ${isPersonJar(id) ? `<div class="row" style="margin-top:14px">
        <button class="btn primary grow" id="person-manual">Movimiento manual</button>
        <button class="btn grow" id="person-settle">Saldar</button>
      </div>` : ''}
    <h2>Historial</h2>
    <div class="installments">
      ${movements.length ? movements.map((m) => `<div class="kv">
          <span>${esc(m.reason)}<br><span class="small muted">${fmtDateTime(m.date)}</span></span>
          <b style="color:${m.amount >= 0 ? 'var(--ok)' : 'var(--danger)'}">${m.amount >= 0 ? '+' : '−'}${money(Math.abs(m.amount)).slice(0)}</b>
        </div>`).join('')
        : '<p class="muted">Todavía no hay movimientos en este frasco.</p>'}
    </div>
    <button class="btn block" data-close style="margin-top:14px">Cerrar</button>`, (sheet) => {
    sheet.querySelector('[data-close]').onclick = closeSheet;
    sheet.querySelector('#person-manual')?.addEventListener('click', () => openPersonManual(id));
    sheet.querySelector('#person-settle')?.addEventListener('click', () => openPersonSettle(id));
  });
}

function openJarTransfer() {
  const options = (selected) => JARS
    .filter((j) => !isPersonJar(j.id) && j.id !== 'gocuotas')
    .map((j) => `<option value="${j.id}"${j.id === selected ? ' selected' : ''}>${j.label}</option>`).join('');
  openSheet(`<h2>Transferir entre frascos</h2>
    <p class="muted small">Para cuando cambian efectivo por transferencia o mueven plata
    prestada. No cuenta como ingreso ni como gasto.</p>
    <div class="error-box" data-error hidden></div>
    <form id="transfer-form">
      <div class="grid-2">
        <div class="field"><label>Desde</label><select class="input" name="from">${options('efectivo')}</select></div>
        <div class="field"><label>Hacia</label><select class="input" name="to">${options('mercadopago')}</select></div>
      </div>
      <div class="field"><label>Monto</label>
        <input class="input" name="amount" inputmode="numeric" placeholder="20000" required></div>
      <div class="field"><label>Nota (opcional)</label>
        <input class="input" name="note" placeholder="Cambio de efectivo"></div>
      <button class="btn primary block" type="submit">Transferir</button>
      <button class="btn block" type="button" data-close style="margin-top:10px">Cancelar</button>
    </form>`, (sheet) => {
    const err = (msg) => { const b = sheet.querySelector('[data-error]'); b.hidden = false; b.textContent = msg; };
    sheet.querySelector('[data-close]').onclick = closeSheet;
    sheet.querySelector('#transfer-form').onsubmit = async (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      const from = String(fd.get('from')), to = String(fd.get('to'));
      const amount = parseMoney(fd.get('amount'));
      const note = String(fd.get('note') || '').trim();
      if (from === to) return err('Elegí dos frascos distintos.');
      if (amount <= 0) return err('Cargá un monto mayor a $0.');
      const refId = newId('t');
      const reason = `Transferencia ${jarLabel(from)} → ${jarLabel(to)}${note ? ` · ${note}` : ''}`;
      try {
        await db.jarMovements.bulkAdd([
          movementRecord(from, -amount, reason, 'transfer', refId),
          movementRecord(to, amount, reason, 'transfer', refId),
        ]);
        closeSheet(); await refresh();
        toast(`Transferidos ${money(amount)} de ${jarLabel(from)} a ${jarLabel(to)}.`);
      } catch (ex) { err(`No se pudo transferir: ${ex.message}`); }
    };
  });
}

function openPersonManual(id) {
  openSheet(`<h2>Movimiento manual · ${personName(id)}</h2>
    <div class="error-box" data-error hidden></div>
    <form id="person-manual-form">
      <div class="field"><label>Tipo</label>
        <select class="input" name="direction">
          <option value="owes">${personName(id)} debe a FreeHell</option>
          <option value="owed">FreeHell le debe a ${personName(id)}</option>
        </select></div>
      <div class="field"><label>Monto</label>
        <input class="input" name="amount" inputmode="numeric" placeholder="10000" required></div>
      <div class="field"><label>Motivo</label>
        <input class="input" name="reason" placeholder="Ej: pagó bolsas de su bolsillo" required></div>
      <div class="field"><label>¿La plata salió/entró de un frasco?</label>
        <select class="input" name="cashJar">
          <option value="">No, solo registrar la deuda</option>
          ${jarOptions('efectivo', { includePerson: false })}
        </select>
        <p class="small muted">Ejemplo: si ${personName(id)} sacó efectivo del negocio,
        elegí Efectivo y baja ese frasco también.</p></div>
      <button class="btn primary block" type="submit">Guardar movimiento</button>
      <button class="btn block" type="button" id="person-back" style="margin-top:10px">Volver</button>
    </form>`, (sheet) => {
    const err = (msg) => { const b = sheet.querySelector('[data-error]'); b.hidden = false; b.textContent = msg; };
    sheet.querySelector('#person-back').onclick = () => openJarDetail(id);
    sheet.querySelector('#person-manual-form').onsubmit = async (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      const amount = parseMoney(fd.get('amount'));
      const reason = String(fd.get('reason')).trim();
      const direction = String(fd.get('direction'));
      const cashJar = String(fd.get('cashJar'));
      if (amount <= 0) return err('Cargá un monto mayor a $0.');
      if (!reason) return err('Falta el motivo.');
      const refId = newId('p');
      const records = [movementRecord(id, direction === 'owes' ? -amount : amount,
        `${reason} · manual`, 'person-manual', refId)];
      if (cashJar) {
        records.push(movementRecord(cashJar, direction === 'owes' ? -amount : amount,
          `${reason} · ${personName(id)}`, 'person-manual', refId));
      }
      try {
        await db.jarMovements.bulkAdd(records);
        await loadData(); render(); openJarDetail(id);
        toast('Movimiento guardado.');
      } catch (ex) { err(`No se pudo guardar: ${ex.message}`); }
    };
  });
}

function openPersonSettle(id) {
  const balance = jarBalances()[id] || 0;
  if (!balance) {
    openSheet(`<h2>${personName(id)}</h2><p class="muted">No hay deuda pendiente para saldar.</p>
      <button class="btn primary block" id="settle-back">Volver</button>`, (sheet) => {
      sheet.querySelector('#settle-back').onclick = () => openJarDetail(id);
    });
    return;
  }
  const personOwes = balance < 0;
  openSheet(`<h2>Saldar con ${personName(id)}</h2>
    <p class="muted">${personDebtText(id, balance)}.</p>
    <div class="error-box" data-error hidden></div>
    <form id="person-settle-form">
      <div class="field"><label>Monto a saldar</label>
        <input class="input" name="amount" inputmode="numeric" value="${Math.abs(balance)}" required></div>
      <div class="field"><label>${personOwes ? 'La plata entra al frasco' : 'La plata sale del frasco'}</label>
        <select class="input" name="cashJar">${jarOptions('mercadopago', { includePerson: false })}</select></div>
      <button class="btn primary block" type="submit">Saldar</button>
      <button class="btn block" type="button" id="person-back" style="margin-top:10px">Volver</button>
    </form>`, (sheet) => {
    const err = (msg) => { const b = sheet.querySelector('[data-error]'); b.hidden = false; b.textContent = msg; };
    sheet.querySelector('#person-back').onclick = () => openJarDetail(id);
    sheet.querySelector('#person-settle-form').onsubmit = async (ev) => {
      ev.preventDefault();
      const fd = new FormData(ev.target);
      const amount = parseMoney(fd.get('amount'));
      const cashJar = String(fd.get('cashJar'));
      if (amount <= 0) return err('Cargá un monto mayor a $0.');
      if (amount > Math.abs(balance)) return err(`El monto supera la deuda de ${money(Math.abs(balance))}.`);
      const refId = newId('p');
      const records = personOwes
        ? [movementRecord(id, amount, `${personName(id)} saldó su deuda`, 'person-settle', refId),
           movementRecord(cashJar, amount, `Saldo de deuda de ${personName(id)}`, 'person-settle', refId)]
        : [movementRecord(id, -amount, `FreeHell saldó su deuda con ${personName(id)}`, 'person-settle', refId),
           movementRecord(cashJar, -amount, `Pago de deuda a ${personName(id)}`, 'person-settle', refId)];
      try {
        await db.jarMovements.bulkAdd(records);
        await loadData(); render(); openJarDetail(id);
        toast('Deuda saldada.');
      } catch (ex) { err(`No se pudo saldar: ${ex.message}`); }
    };
  });
}

/* ---------------- Resumen ---------------- */
function periodRange(period) {
  const now = new Date();
  if (period === 'semana') {
    const from = weekStart(now);
    const to = new Date(from); to.setDate(to.getDate() + 7);
    return { from, to, label: 'esta semana' };
  }
  if (period === 'mes') {
    return { from: new Date(now.getFullYear(), now.getMonth(), 1),
      to: new Date(now.getFullYear(), now.getMonth() + 1, 1), label: 'este mes' };
  }
  if (period === '6meses') {
    return { from: new Date(now.getFullYear(), now.getMonth() - 5, 1),
      to: new Date(now.getFullYear(), now.getMonth() + 1, 1), label: 'últimos 6 meses' };
  }
  return { from: new Date(now.getFullYear(), 0, 1),
    to: new Date(now.getFullYear() + 1, 0, 1), label: 'este año' };
}
const inPeriod = (iso, range) => {
  const d = new Date(iso);
  return d >= range.from && d < range.to;
};
function resumenData(period) {
  const range = periodRange(period);
  const sales = state.sales.filter((s) => inPeriod(s.date, range));
  const expenses = allExpenses().filter((e) => inPeriod(e.date, range));
  const orders = state.orders.filter((o) => inPeriod(o.date, range));
  const totalVendido = sales.reduce((a, s) => a + s.total, 0);
  const costoVendido = sales.reduce((a, s) =>
    a + s.items.reduce((x, i) => x + i.cost * i.qty, 0), 0);
  const ganancia = sales.reduce((a, s) => a + s.netProfit, 0);
  // Gasto-caja del negocio: incluye la cuota completa de préstamos.
  const gastosNegocio = expenses.filter((e) => e.kind === 'negocio')
    .reduce((a, e) => a + e.amount, 0);
  const cuotasPrestamos = expenses.filter((e) => e.source === 'loan')
    .reduce((a, e) => a + e.amount, 0);
  // Para el resultado: gastos sin cuotas; del préstamo solo resta el interés.
  const gastosResultado = gastosNegocio - cuotasPrestamos;
  const retiros = expenses.filter((e) => e.kind === 'personal')
    .reduce((a, e) => a + e.amount, 0);
  const envios = orders.reduce((a, o) => a + (o.shipping || 0), 0);
  const interes = expenses.filter((e) => e.source === 'loan')
    .reduce((a, e) => a + e.interest, 0);
  const resultado = ganancia - gastosResultado - envios - interes;
  const articles = sales.reduce((a, s) => a + (s.articles || 0), 0);
  const inversionPeriodo = orders.reduce((a, o) => a + (o.total || 0), 0);
  const stockUnits = state.garments.reduce((a, g) => a + totalQty(g), 0);
  const stockValue = state.garments.reduce((a, g) => a + totalQty(g) * (g.cost || 0), 0);
  // Balance del negocio (2026-12-22): invertido = todo el stock de hoy,
  // a precio de catálogo o a costo según el botoncito; líquido = Mercado
  // Pago + Efectivo + Go Cuotas por cobrar, aunque falte acreditar.
  const bal = jarBalances();
  const balance = {
    stockCatalog: state.garments.reduce((a, g) => a + totalQty(g) * (g.price || 0), 0),
    stockCost: stockValue,
    mercadopago: bal.mercadopago || 0,
    efectivo: bal.efectivo || 0,
    gocuotas: bal.gocuotas || 0,
    deudaPrestamos: state.loans.reduce((a, l) => a + loanRemaining(l), 0),
  };
  balance.liquido = balance.mercadopago + balance.efectivo + balance.gocuotas;

  // Gráfico: por día en semana/mes, por mes en 6 meses/año.
  const buckets = [];
  if (period === 'semana' || period === 'mes') {
    for (let d = new Date(range.from); d < range.to; d.setDate(d.getDate() + 1)) {
      const key = todayKey(d);
      const daySales = sales.filter((s) => s.date.slice(0, 10) === key);
      buckets.push({
        label: period === 'semana'
          ? d.toLocaleDateString('es-AR', { weekday: 'short' }).replace('.', '')
          : String(d.getDate()),
        ventas: daySales.reduce((a, s) => a + s.total, 0),
        ganancia: daySales.reduce((a, s) => a + s.netProfit, 0),
      });
    }
  } else {
    for (let d = new Date(range.from); d < range.to; d.setMonth(d.getMonth() + 1)) {
      const key = monthKey(d);
      const monthSales = sales.filter((s) => s.date.slice(0, 7) === key);
      buckets.push({
        label: d.toLocaleDateString('es-AR', { month: 'short' }).replace('.', ''),
        ventas: monthSales.reduce((a, s) => a + s.total, 0),
        ganancia: monthSales.reduce((a, s) => a + s.netProfit, 0),
      });
    }
  }

  const rank = (entries) => [...entries].sort((a, b) => b.value - a.value).slice(0, 5);
  const byGarment = new Map(), byCategory = new Map(), bySize = new Map(), byMethod = new Map();
  for (const s of sales) {
    for (const i of s.items) {
      if (i.gift) continue;
      const gKey = `${i.name} · ${i.color}`;
      byGarment.set(gKey, (byGarment.get(gKey) || 0) + i.qty);
      const garment = state.garments.find((g) => g.id === i.garmentId);
      const cKey = garment ? catName(garment.categoryId) : 'sin categoría';
      byCategory.set(cKey, (byCategory.get(cKey) || 0) + i.qty);
      bySize.set(i.size, (bySize.get(i.size) || 0) + i.qty);
    }
    for (const p of s.payments) {
      const label = methodById(p.method)?.label || p.method;
      const cur = byMethod.get(label) || { count: 0, net: 0 };
      cur.count += 1; cur.net += p.net;
      byMethod.set(label, cur);
    }
  }
  return {
    range, sales, totalVendido, costoVendido, ganancia, gastosNegocio,
    gastosResultado, cuotasPrestamos, gastosPorMes: businessExpensesByMonth(6), retiros,
    envios, interes, resultado, articles,
    inversionPeriodo, balance,
    stockUnits, stockValue, buckets,
    rankings: {
      prendas: rank([...byGarment].map(([label, value]) => ({ label, value }))),
      categorias: rank([...byCategory].map(([label, value]) => ({ label, value }))),
      talles: rank([...bySize].map(([label, value]) => ({ label: `Talle ${label}`, value }))),
      metodos: rank([...byMethod].map(([label, v]) => ({
        label, value: v.count, extra: `${v.count} pagos · ${money(v.net)}`,
      }))),
    },
  };
}

function balanceCardHtml(d) {
  const b = d.balance;
  const atCost = state.resumen.balanceCost;
  const deductLoans = state.resumen.balanceLoans;
  const invertido = atCost ? b.stockCost : b.stockCatalog;
  const total = invertido + b.liquido - (deductLoans ? b.deudaPrestamos : 0);
  const toggle = (action, on, label) => `<button class="switch-row" data-action="${action}"
      aria-pressed="${on}"><span class="switch${on ? ' on' : ''}"></span>${label}</button>`;
  return `<div class="card wide balance-card">
    <div class="label">${icon('wallet')}Balance del negocio · hoy</div>
    <div class="jar-line"><span>Total invertido
      <span class="small muted">(${d.stockUnits} prendas en stock, a ${atCost ? 'precio de costo' : 'precio de catálogo'})</span></span>
      <b>${money(invertido)}</b></div>
    <div class="jar-line"><span>Dinero líquido
      <span class="small muted">(Mercado Pago ${money(b.mercadopago)} + Efectivo ${money(b.efectivo)}
      + Go Cuotas por cobrar ${money(b.gocuotas)})</span></span>
      <b>${money(b.liquido)}</b></div>
    ${deductLoans ? `<div class="jar-line"><span>Deuda de préstamos</span>
      <b>−${money(b.deudaPrestamos)}</b></div>` : ''}
    <div class="total-line big"><span>Total</span><b>${money(total)}</b></div>
    <div class="balance-toggles">
      ${toggle('balance-cost', atCost, 'A precio de costo')}
      ${toggle('balance-loans', deductLoans, 'Descontar préstamos')}
    </div>
    <p class="small muted" style="margin:8px 0 0">Sin el botoncito, el invertido se valúa a precio
    de catálogo; activado, a precio de costo. El líquido suma Go Cuotas aunque todavía falte acreditar.</p>
  </div>`;
}

function viewResumen() {
  const period = state.resumen.period;
  const d = resumenData(period);
  const bal = jarBalances();
  const next = nextLoanDue();
  const periodBtn = (id, label) =>
    `<button class="chip${period === id ? ' active' : ''}" data-action="resumen-period" data-period="${id}">${label}</button>`;
  const stat = (label, value, sub = '') => `<div class="card"><div class="label">${label}</div>
    <div class="value" style="font-size:21px">${value}</div>
    ${sub ? `<div class="small muted">${sub}</div>` : ''}</div>`;
  const maxBar = Math.max(1, ...d.buckets.flatMap((b) => [b.ventas, Math.max(0, b.ganancia)]));
  const maxGastosMes = Math.max(1, ...d.gastosPorMes.map((m) => m.total));
  const rankingHtml = (title, rows, unit) => `<div class="card">
      <div class="label" style="margin-bottom:6px">${title}</div>
      ${rows.length ? rows.map((r, i) => `<div class="jar-line">
          <span>${i + 1}. ${esc(r.label)}</span><b>${esc(r.extra || `${r.value} ${unit}`)}</b></div>`).join('')
        : '<div class="small muted">Sin ventas en este período.</div>'}
    </div>`;

  return `<main>
    <h1>Resumen</h1>
    <div class="chips" style="padding-top:0">
      ${periodBtn('semana', 'Semana')}${periodBtn('mes', 'Mes')}
      ${periodBtn('6meses', '6 meses')}${periodBtn('anio', 'Año')}
    </div>
    ${alertsHtml()}
    <div class="cards-2" style="margin-top:0">
      ${stat('Total vendido', money(d.totalVendido), `${d.sales.length} ventas · ${d.articles} artículos`)}
      ${stat('Ganancia neta de ventas', money(d.ganancia), 'precio − costo')}
      ${stat('Costo de lo vendido', money(d.costoVendido))}
      ${stat('Gastos del negocio', money(d.gastosNegocio), `incluye cuotas de préstamos ${money(d.cuotasPrestamos)}`)}
      ${stat('Retiros personales', money(d.retiros))}
    </div>
    ${balanceCardHtml(d)}
    <div class="card wide">
      <div class="label">Resultado del negocio · ${esc(d.range.label)}</div>
      <div class="value" style="color:${d.resultado >= 0 ? 'var(--ok)' : 'var(--danger)'}">${money(d.resultado)}</div>
      <div class="small muted">ganancia neta ${money(d.ganancia)} − gastos negocio sin cuotas ${money(d.gastosResultado)}
        − envíos de proveedor ${money(d.envios)} − interés de préstamos ${money(d.interes)}
        <br>Las cuotas completas (${money(d.cuotasPrestamos)}) ya están en Gastos como plata que salió;
        acá no se restan enteras para no contar dos veces: del préstamo solo resta el interés.</div>
    </div>

    <h2>Ventas y ganancia</h2>
    <div class="card">
      <div class="chart-legend"><span><i class="dot ventas"></i>Ventas</span>
        <span><i class="dot ganancia"></i>Ganancia neta</span></div>
      <div class="chart">
        ${d.buckets.map((b) => `<div class="chart-col" title="${esc(b.label)}: ventas ${money(b.ventas)}, ganancia ${money(b.ganancia)}">
            <div class="chart-bars">
              <span class="bar ventas" style="height:${Math.max(2, (b.ventas / maxBar) * 100)}%"></span>
              <span class="bar ganancia" style="height:${Math.max(2, (Math.max(0, b.ganancia) / maxBar) * 100)}%"></span>
            </div><span class="chart-label">${esc(b.label)}</span>
          </div>`).join('')}
      </div>
    </div>

    <h2>Gastos del negocio por mes</h2>
    <div class="card">
      <div class="chart-legend"><span><i class="dot gastos"></i>Gastos del negocio (con cuotas)</span></div>
      <div class="chart monthly-expenses">
        ${d.gastosPorMes.map((m) => `<button class="chart-col chart-col-btn" data-action="resumen-gastos-mes" data-month="${m.key}"
            title="${monthLabel(m.key)}: gastos ${money(m.total)}${m.cuotas ? `, cuotas ${money(m.cuotas)}` : ''}. Tocá para ver el detalle.">
            <span class="chart-amount">${m.total ? money(m.total) : ''}</span>
            <span class="chart-bars"><span class="bar gastos"
              style="height:${Math.max(2, (m.total / maxGastosMes) * 100)}%"></span></span>
            <span class="chart-label">${esc(m.label)}</span>
          </button>`).join('')}
      </div>
      <p class="small muted" style="margin:8px 0 0">Últimos 6 meses, sin gastos personales.
        Tocá un mes para ver el detalle en Gastos.</p>
    </div>

    <h2>Inversión y stock</h2>
    <div class="cards-2" style="margin-top:0">
      ${stat('Inversión en mercadería', money(d.inversionPeriodo), `en ${d.range.label}, con envíos`)}
      ${stat('Valor del stock actual', money(d.stockValue), `${d.stockUnits} prendas a costo`)}
    </div>
    <h2>Rankings · ${esc(d.range.label)}</h2>
    <div class="garment-list">
      ${rankingHtml('Prendas más vendidas', d.rankings.prendas, 'art.')}
      ${rankingHtml('Categorías', d.rankings.categorias, 'art.')}
      ${rankingHtml('Talles', d.rankings.talles, 'art.')}
      ${rankingHtml('Medios de pago más usados', d.rankings.metodos, '')}
    </div>

    <h2>Frascos y deudas hoy</h2>
    <button class="card wide" data-action="go-frascos" style="margin-top:0">
      ${JARS.map((j) => `<div class="jar-line"><span>${j.label}</span>
        <b>${isPersonJar(j.id) ? personDebtText(j.id, bal[j.id] || 0) : money(bal[j.id] || 0)}</b></div>`).join('')}
    </button>
    <div class="card wide">
      <div class="jar-line"><span>Deuda total en préstamos</span>
        <b>${money(state.loans.reduce((a, l) => a + loanRemaining(l), 0))}</b></div>
      <div class="jar-line"><span>Próxima cuota</span>
        <b>${next ? `${money(next.loan.installmentValue)} · ${fmtDate(next.due)}` : 'sin cuotas'}</b></div>
    </div>

    <h2>Secciones</h2>
    <div class="cards-2" style="margin-top:0">
      <button class="card" data-action="go-gastos"><div class="label">${icon('receipt')}Gastos</div>
        <div class="small muted" style="margin-top:6px">negocio y retiros</div></button>
      <button class="card" data-action="go-prestamos"><div class="label">${icon('hand')}Préstamos</div>
        <div class="small muted" style="margin-top:6px">cuotas y vencimientos</div></button>
      <button class="card" data-action="go-frascos"><div class="label">${icon('wallet')}Frascos</div>
        <div class="small muted" style="margin-top:6px">saldos e historiales</div></button>
      <button class="card" data-action="calculator"><div class="label">${icon('calc')}Calculadora</div>
        <div class="small muted" style="margin-top:6px">comisiones</div></button>
    </div>

    <h2>Exportar resumen</h2>
    <div class="row">
      <button class="btn primary grow" data-action="resumen-share">${icon('share')}Compartir</button>
      <button class="btn grow" data-action="resumen-download">Descargar texto</button>
    </div>
  </main>`;
}

function balanceTextLines(d) {
  const b = d.balance;
  const atCost = state.resumen.balanceCost;
  const deductLoans = state.resumen.balanceLoans;
  const invertido = atCost ? b.stockCost : b.stockCatalog;
  const total = invertido + b.liquido - (deductLoans ? b.deudaPrestamos : 0);
  return [
    `Balance del negocio: total invertido ${money(invertido)} (stock a ${atCost ? 'precio de costo' : 'precio de catálogo'})`
      + ` + dinero líquido ${money(b.liquido)} (Mercado Pago ${money(b.mercadopago)}`
      + ` + Efectivo ${money(b.efectivo)} + Go Cuotas por cobrar ${money(b.gocuotas)})`
      + (deductLoans ? ` − deuda de préstamos ${money(b.deudaPrestamos)}` : '')
      + ` = ${money(total)}`,
  ];
}
function resumenText() {
  const d = resumenData(state.resumen.period);
  const bal = jarBalances();
  const lines = [
    `FreeHell — Resumen ${d.range.label}`,
    `Total vendido: ${money(d.totalVendido)} (${d.sales.length} ventas · ${d.articles} artículos)`,
    `Costo de lo vendido: ${money(d.costoVendido)}`,
    `Ganancia neta de ventas: ${money(d.ganancia)}`,
    `Gastos del negocio (con cuotas de préstamos): ${money(d.gastosNegocio)}`,
    `Cuotas de préstamos pagadas: ${money(d.cuotasPrestamos)} (en el resultado solo resta el interés)`, 
    `Envíos de proveedor: ${money(d.envios)}`,
    `Interés de préstamos: ${money(d.interes)}`,
    `Resultado del negocio: ${money(d.resultado)}`,
    `Retiros personales: ${money(d.retiros)}`,
    `Inversión en mercadería del período: ${money(d.inversionPeriodo)}`,
    `Valor del stock actual a costo: ${money(d.stockValue)} (${d.stockUnits} prendas)`,
    ...balanceTextLines(d),
    '',
    'Frascos hoy:',
    ...JARS.map((j) => `- ${j.label}: ${isPersonJar(j.id)
      ? personDebtText(j.id, bal[j.id] || 0) : money(bal[j.id] || 0)}`),
    `Deuda en préstamos: ${money(state.loans.reduce((a, l) => a + loanRemaining(l), 0))}`,
  ];
  return lines.join('\n');
}
async function shareResumen() {
  const text = resumenText();
  if (navigator.share) {
    try { await navigator.share({ title: 'Resumen FreeHell', text }); return; }
    catch (e) { if (e?.name === 'AbortError') return; }
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
}


/* ---------------- Calculadora de comisiones ---------------- */
function openCalculator() {
  let net = '12000';
  const renderSheet = () => {
    const netN = parseMoney(net);
    const comm = state.settings.commissions;
    const row = (label, key) => `<div class="kv"><span>${label}
        <span class="muted small">(${comm[key]}%)</span></span>
        <b>cobrar ${money(grossUp(netN, Number(comm[key]) || 0))}</b></div>`;
    openSheet(`<h2>Calculadora de comisiones</h2>
      <div class="field"><label>Quiero recibir neto</label>
        <input class="input" id="calc-net" inputmode="numeric" value="${esc(net)}"></div>
      ${row('Go Cuotas', 'gocuotas')}
      ${row('Mercado Pago débito', 'mpDebito')}
      ${row('Mercado Pago crédito', 'mpCredito')}
      ${row('Link Naranja X', 'naranja')}
      <h2>Comisiones (%)</h2>
      <p class="small muted">Si cambian, editalas acá: quedan guardadas como nuevo valor por defecto.</p>
      <div class="grid-2">
        ${[['gocuotas', 'Go Cuotas'], ['mpDebito', 'MP débito'], ['mpCredito', 'MP crédito'], ['naranja', 'Naranja X']]
          .map(([k, label]) => `<div class="field"><label>${label}</label>
            <input class="input" data-comm="${k}" inputmode="decimal" value="${comm[k]}"></div>`).join('')}
      </div>
      <button class="btn primary block" id="calc-save">Guardar comisiones</button>
      <button class="btn block" data-close style="margin-top:10px">Cerrar</button>`, (sheet) => {
      const input = sheet.querySelector('#calc-net');
      input.oninput = () => {
        net = input.value;
        const pos = input.selectionStart;
        renderSheet();
        const again = $('#calc-net');
        again.focus(); again.setSelectionRange(pos, pos);
      };
      sheet.querySelector('[data-close]').onclick = closeSheet;
      sheet.querySelector('#calc-save').onclick = async () => {
        const next = { ...state.settings.commissions };
        $$('[data-comm]', sheet).forEach((i) => { next[i.dataset.comm] = parseMoney(i.value); });
        try {
          await saveSetting('commissions', next);
          await loadData(); renderSheet(); render();
          toast('Comisiones guardadas.');
        } catch (e) { showError(e, 'No se pudieron guardar las comisiones'); }
      };
    });
  };
  renderSheet();
}

/* ---------------- Sincronización con Mel (Dexie Cloud) ----------------
   Modelo corregido tras el bug del 2026-12-23:
   - Un único realm compartido "FreeHell"; Axel y Mel con manage '*'.
   - Nadie entra a cargar por tener un realm guardado en el navegador:
     ready exige member aceptado del usuario actual, verificado tras sync
     (o verificación previa del mismo usuario+realm si está offline).
   - Axel es el dueño (su email personal). Si el realm existe pero su
     member está pendiente/mal formado, se autorepara por etapas:
     realm/member -> sync -> aceptar invitación propia -> sync -> migrar
     filas -> sync. Nunca una transacción gigante sin confirmar.
   - Mel sin invitación queda esperando; no puede crear un espacio paralelo.
   - IDs de realm/member los genera Dexie Cloud (omitir id), owner explícito
     en el realm y sin owner:null en filas.
   - Datos locales de otro realm quedan en cuarentena: no se mezclan ni se
     muestran en el espacio activo.
   Los avisos siguen dentro de la app; push real requiere servidor. */
const OWNER_EMAIL = 'medina.axel668@gmail.com';
const MEL_EMAIL = 'freehell.ok@gmail.com';
const REALM_NAME = 'FreeHell';
const REALM_REPRESENTS = 'los datos compartidos de FreeHell (stock, ventas, pedidos, gastos, préstamos y frascos)';

const syncState = {
  phase: 'checking', // checking|login|setup|waiting|invite|downloading|repair|conflict|blocked|error|ready
  user: null,
  cloud: null,
  invites: [],
  realmId: null,
  realm: null,
  members: [],
  ownMember: null,
  access: 'none', // accepted|owner-pending|invite|none
  local: { total: 0, demo: 0, unassigned: 0, otherRealm: 0, candidateRows: 0 },
  error: null,
  lastSyncError: null,
  lastSyncAt: null,
  recovery: null,
  busy: false,
  evaluating: null,
  pendingEvaluate: false,
  syncing: null,
  pendingRemoteRefresh: false,
};
// No heredar realm activo de una cuenta anterior en este navegador.
setActiveRealmId(null);

const isLoggedIn = (u = syncState.user) => !!(u && u.isLoggedIn && u.userId);
const userEmail = (u = syncState.user) => (u?.email || '').trim().toLowerCase();
const isOwnerEmail = () => userEmail() === OWNER_EMAIL;
const hasFullManage = (m) => m?.permissions?.manage === '*'
  || (Array.isArray(m?.permissions?.manage) && m.permissions.manage.includes('*'));
const isAcceptedMember = (m, u = syncState.user) => !!(
  m && u?.userId && m.userId === u.userId && m.accepted && !m.rejected);
const isPendingOwnMember = (m, u = syncState.user) => !!(
  m && !m.accepted && !m.rejected && u?.userId
  && (m.userId === u.userId || (m.email || '').trim().toLowerCase() === userEmail(u)));
function syncReady() {
  return syncState.phase === 'ready'
    && !!syncState.realmId
    && syncState.access === 'accepted'
    && isAcceptedMember(syncState.ownMember)
    && syncState.ownMember.realmId === syncState.realmId;
}

function formatSyncError(err) {
  const raw = String(err?.message || err || 'error desconocido').trim();
  const low = raw.toLowerCase();
  let friendly = 'La sincronización no se confirmó en el servidor.';
  if (/permission|unauthorized|forbidden|not authorized|access denied|realm/.test(low)) {
    friendly = 'El servidor rechazó el cambio por permisos/membresía del espacio FreeHell.';
  } else if (/license|limit/.test(low)) {
    friendly = 'Dexie Cloud rechazó la sincronización por límite de licencia/usuarios.';
  } else if (/fetch|network|offline|connection|timeout|timed out/.test(low)) {
    friendly = 'No hubo conexión estable con Dexie Cloud.';
  } else if (/invalid|constraint|primary key|schema/.test(low)) {
    friendly = 'Dexie Cloud rechazó un dato por formato/clave inválida.';
  } else if (/rollback|revert|canonical/.test(low)) {
    friendly = 'El servidor revirtió el cambio y dejó la copia canónica de la nube.';
  }
  return raw && !friendly.includes(raw) ? `${friendly} Detalle: ${raw}` : friendly;
}

function syncStatusInfo() {
  if (!isLoggedIn()) return { id: 'login', label: 'Sin sesión' };
  if (!navigator.onLine || syncState.cloud?.phase === 'offline' || syncState.cloud?.status === 'offline')
    return { id: 'offline', label: 'Sin conexión · se sincroniza al volver internet' };
  if (syncState.cloud?.phase === 'error' || syncState.cloud?.status === 'error' || syncState.lastSyncError)
    return { id: 'error', label: 'Error de sincronización · tocá para ver' };
  if (['pushing', 'pulling', 'not-in-sync', 'initial'].includes(syncState.cloud?.phase)
    || syncState.cloud?.status === 'connecting' || syncState.syncing)
    return { id: 'syncing', label: 'Sincronizando…' };
  if (syncState.cloud?.phase === 'in-sync' || syncState.cloud?.status === 'connected')
    return { id: 'ok', label: 'Sincronizado' };
  return { id: 'syncing', label: 'Sincronizando…' };
}
function syncChipHtml() {
  const s = syncStatusInfo();
  return `<button class="sync-chip ${s.id}" id="sync-chip" data-action="account"
    aria-label="Cuenta y sincronización"><span class="sync-dot"></span>${esc(s.label)}</button>`;
}
function updateSyncChipDom() {
  const el = document.getElementById('sync-chip');
  if (el) el.outerHTML = syncChipHtml(), bindEvents();
}

async function syncNow({ pullOnly = false } = {}) {
  if (!isLoggedIn()) throw new Error('No hay sesión iniciada.');
  if (!navigator.onLine) throw new Error('Sin conexión a internet.');
  if (syncState.syncing) return syncState.syncing;
  syncState.syncing = (async () => {
    try {
      if (!pullOnly) await db.cloud.sync({ purpose: 'push', wait: true });
      await db.cloud.sync({ purpose: 'pull', wait: true });
      if (syncState.cloud?.phase === 'error' && syncState.cloud?.error) {
        throw syncState.cloud.error instanceof Error
          ? syncState.cloud.error
          : new Error(String(syncState.cloud.error.message || syncState.cloud.error));
      }
      syncState.lastSyncError = null;
      syncState.lastSyncAt = new Date().toISOString();
      updateSyncChipDom();
      return true;
    } catch (e) {
      syncState.lastSyncError = formatSyncError(e);
      updateSyncChipDom();
      throw e;
    } finally {
      syncState.syncing = null;
      updateSyncChipDom();
    }
  })();
  return syncState.syncing;
}

async function inventorySync() {
  const [realms, members] = await Promise.all([db.realms.toArray(), db.members.toArray()]);
  const rowsByRealm = new Map();
  let total = 0, demo = 0, unassigned = 0;
  for (const t of BUSINESS_TABLES) {
    const rows = await db[t].toArray();
    total += rows.length;
    demo += rows.filter((r) => r.demo).length;
    for (const r of rows) {
      if (r.demo) continue;
      if (!r.realmId || r.realmId === syncState.user?.userId) unassigned += 1;
      else rowsByRealm.set(r.realmId, (rowsByRealm.get(r.realmId) || 0) + 1);
    }
  }
  return { realms, members, rowsByRealm, total, demo, unassigned };
}

function realmCandidateScore(realm, members, rowsByRealm, metaRealm) {
  const own = members.filter((m) => m.realmId === realm.realmId);
  const accepted = own.find((m) => isAcceptedMember(m));
  const pending = own.find((m) => isPendingOwnMember(m));
  const isOwner = realm.owner && realm.owner === syncState.user?.userId;
  if (!accepted && !pending && !isOwner) return null;
  // Un realm creado por Mel (o cualquier cuenta que no sea Axel) sin Axel
  // como member es un espacio paralelo: no habilita FreeHell.
  const hasAxelMember = own.some((m) => (m.email || '').toLowerCase() === OWNER_EMAIL);
  if (!isOwnerEmail() && isOwner && !hasAxelMember) return null;
  if (!isOwnerEmail() && !accepted && !pending) return null;
  let score = 0;
  if (accepted) score += 100;
  if (isOwner) score += 45;
  if (pending) score += 25;
  if ((realm.name || '').trim().toLowerCase() === 'freehell') score += 12;
  if (own.some((m) => (m.email || '').toLowerCase() === MEL_EMAIL)) score += 18;
  if (realm.realmId === metaRealm) score += 6;
  score += Math.min(20, rowsByRealm.get(realm.realmId) || 0);
  return { realm, members: own, accepted, pending, isOwner, score };
}

async function chooseRealmCandidate(inv = null) {
  const inventory = inv || await inventorySync();
  const metaRealm = await getLocalMeta('verifiedRealmId') || await getLocalMeta('realmId');
  const candidates = inventory.realms
    .map((r) => realmCandidateScore(r, inventory.members, inventory.rowsByRealm, metaRealm))
    .filter(Boolean)
    .sort((a, b) => b.score - a.score);
  return { inventory, candidate: candidates[0] || null, candidates };
}

function setSyncContext(candidate) {
  if (!candidate) {
    syncState.realmId = null;
    syncState.realm = null;
    syncState.members = [];
    syncState.ownMember = null;
    syncState.access = 'none';
    setActiveRealmId(null);
    return;
  }
  syncState.realm = candidate.realm;
  syncState.realmId = candidate.realm.realmId;
  syncState.members = candidate.members;
  syncState.ownMember = candidate.accepted || candidate.pending || null;
  syncState.access = candidate.accepted ? 'accepted'
    : candidate.isOwner ? 'owner-pending' : 'invite';
  // El realm activo para hooks solo se habilita con membresía aceptada.
  setActiveRealmId(candidate.accepted ? candidate.realm.realmId : null);
}

async function refreshLocalSyncInfo(inv = null) {
  const inventory = inv || await inventorySync();
  const realmId = syncState.realmId;
  const candidateRows = realmId ? (inventory.rowsByRealm.get(realmId) || 0) : 0;
  let otherRealm = 0;
  for (const [rid, count] of inventory.rowsByRealm.entries()) {
    if (rid !== realmId) otherRealm += count;
  }
  syncState.local = {
    total: inventory.total,
    demo: inventory.demo,
    unassigned: inventory.unassigned,
    otherRealm,
    candidateRows,
  };
  return syncState.local;
}

// Compatibilidad interna: descubre SOLO un realm al que esta cuenta tiene
// acceso real (dueño, member aceptado o invitación propia pendiente).
async function discoverRealm() {
  const { inventory, candidate } = await chooseRealmCandidate();
  setSyncContext(candidate);
  await refreshLocalSyncInfo(inventory);
  return candidate?.realm || null;
}

async function rememberSellerForEmail(email, name) {
  if (!email || !['Axel', 'Mel'].includes(name)) return;
  const map = await getLocalMeta('sellerByEmail', {});
  map[email] = name;
  await setLocalMeta('sellerByEmail', map);
}
async function applySellerForUser() {
  const email = userEmail();
  let name = null;
  if (email === OWNER_EMAIL) name = 'Axel';
  else if (email === MEL_EMAIL) name = 'Mel';
  else if (['Axel', 'Mel'].includes(syncState.ownMember?.name)) name = syncState.ownMember.name;
  else {
    const inv = syncState.invites.find((i) => ['Axel', 'Mel'].includes(i.name));
    if (inv) name = inv.name;
  }
  if (!name) {
    const map = await getLocalMeta('sellerByEmail', {});
    if (['Axel', 'Mel'].includes(map[email])) name = map[email];
  }
  if (name) {
    state.seller = name;
    localStorage.setItem('freehell-seller', name);
    await rememberSellerForEmail(email, name);
  }
}

async function loadRecovery() {
  const pending = await getLocalMeta('pendingGarment', null);
  if (!pending?.record) {
    syncState.recovery = null;
    return null;
  }
  const existing = await db.garments.get(pending.record.id).catch(() => null);
  if (existing && existing.realmId === syncState.realmId && !syncState.lastSyncError) {
    await setLocalMeta('pendingGarment', null);
    syncState.recovery = null;
    return null;
  }
  syncState.recovery = pending.record;
  return pending.record;
}
async function restorePendingGarment() {
  if (!syncReady()) throw new Error('Primero tiene que quedar verificada la sincronización.');
  const pending = await getLocalMeta('pendingGarment', null);
  const record = pending?.record || syncState.recovery;
  if (!record) { toast('No hay prenda por recuperar.'); return; }
  const restored = {
    ...record,
    realmId: syncState.realmId,
    owner: record.owner || syncState.user.userId,
    updatedAt: new Date().toISOString(),
  };
  await db.garments.put(restored);
  await refresh();
  if (!navigator.onLine) {
    toast('Prenda restaurada en este celular. Se confirma al volver internet.');
    return;
  }
  await syncNow();
  const saved = await db.garments.get(restored.id);
  if (!saved || saved.realmId !== syncState.realmId) {
    throw new Error('El servidor volvió a rechazar la prenda. La copia de recuperación sigue guardada; revisá Cuenta y sincronización.');
  }
  await setLocalMeta('pendingGarment', null);
  syncState.recovery = null;
  await refresh();
  toast('Prenda recuperada y sincronizada.');
}
async function discardPendingGarment() {
  await setLocalMeta('pendingGarment', null);
  syncState.recovery = null;
  render();
  toast('Copia de recuperación descartada.');
}

async function finalizeRealmReady({ verifiedOnline = false } = {}) {
  const { inventory, candidate } = await chooseRealmCandidate();
  setSyncContext(candidate);
  await refreshLocalSyncInfo(inventory);
  if (!candidate?.accepted) return false;
  if (syncState.local.demo > 0) {
    syncState.phase = 'conflict';
    syncState.error = 'Hay datos de prueba en este celular. Borralos antes de usar la sincronización para que no se mezclen con los datos reales compartidos.';
    render();
    return false;
  }
  setActiveRealmId(candidate.realm.realmId);
  setActiveSyncUserId(syncState.user.userId);
  await setLocalMeta('realmId', candidate.realm.realmId);
  await setLocalMeta('realmUserId', syncState.user.userId);
  if (verifiedOnline) {
    await setLocalMeta('verifiedRealmId', candidate.realm.realmId);
    await setLocalMeta('verifiedUserId', syncState.user.userId);
    await setLocalMeta('verifiedAt', new Date().toISOString());
  }
  await applySellerForUser();
  syncState.phase = 'ready';
  syncState.error = null;
  await loadRecovery();
  await loadData();
  const credited = await processGoCuotas();
  render();
  if (credited.length) {
    toast(`Go Cuotas acreditado: entraron ${money(credited.reduce((a, m) => a + m.amount, 0))} a Mercado Pago.`);
  }
  return true;
}

async function migrateRowsIntoRealm(realmId) {
  const inventory = await inventorySync();
  const accessibleRealmIds = new Set();
  for (const realm of inventory.realms) {
    const cand = realmCandidateScore(realm, inventory.members, inventory.rowsByRealm, null);
    if (cand) accessibleRealmIds.add(realm.realmId);
  }
  const canMoveForeign = isOwnerEmail() || inventory.realms.some(
    (r) => r.realmId === realmId && r.owner === syncState.user.userId);
  const movedIds = [];
  const tables = [...BUSINESS_TABLES.map((t) => db[t]), db.sharedSettings, db.settings];
  await db.transaction('rw', tables, async () => {
    for (const t of BUSINESS_TABLES) {
      const rows = await db[t].toArray();
      const candidateIds = new Set(rows.filter((r) => r.realmId === realmId).map((r) => r.id));
      for (const row of rows) {
        if (row.demo) continue;
        const deterministicCategory = ['categories', 'expenseCategories'].includes(t)
          && /^(cat|ecat)_\d+$/.test(row.id) && !candidateIds.has(row.id);
        const unassigned = !row.realmId || row.realmId === syncState.user.userId;
        const inaccessible = row.realmId && row.realmId !== realmId
          && !accessibleRealmIds.has(row.realmId);
        if (row.realmId === realmId) {
          if (row.owner === null || row.owner === undefined) {
            await db[t].update(row.id, { owner: syncState.user.userId });
          }
        } else if (deterministicCategory || (canMoveForeign && (unassigned || inaccessible))) {
          await db[t].update(row.id, {
            realmId,
            owner: row.owner || syncState.user.userId,
          });
          movedIds.push(`${t}:${row.id}`);
        }
      }
    }
    const shared = await db.sharedSettings.toArray();
    const candidateSharedIds = new Set(shared.filter((r) => r.realmId === realmId).map((r) => r.id));
    for (const row of shared) {
      if (row.realmId === realmId) {
        if (row.owner === null || row.owner === undefined) {
          await db.sharedSettings.update(row.id, { owner: syncState.user.userId });
        }
      } else if (canMoveForeign && !candidateSharedIds.has(row.id)
        && (!row.realmId || !accessibleRealmIds.has(row.realmId))) {
        await db.sharedSettings.update(row.id, {
          realmId, owner: row.owner || syncState.user.userId,
        });
        movedIds.push(`sharedSettings:${row.id}`);
      }
    }
    if (!candidateSharedIds.size) {
      const old = await db.settings.toArray();
      const values = Object.fromEntries(old.map((r) => [r.key, r.value]));
      const rows = sharedSettingRows(values, realmId, syncState.user.userId)
        .filter((r) => !shared.some((x) => x.id === r.id));
      if (rows.length) await db.sharedSettings.bulkAdd(rows);
    }
  });
  await seedSharedIfEmpty(realmId, syncState.user.userId);
  return movedIds;
}

async function findOwnInvite(realmId, memberId = null) {
  const invites = syncState.invites || [];
  return invites.find((i) => i.realmId === realmId && (!memberId || i.id === memberId))
    || invites.find((i) => i.realmId === realmId)
    || null;
}

async function ensureOwnMembershipAccepted(realm) {
  const realmId = realm.realmId;
  let { candidate } = await chooseRealmCandidate();
  if (candidate?.realm.realmId !== realmId) {
    throw new Error('El espacio FreeHell no quedó visible para esta cuenta después de sincronizar.');
  }
  if (candidate.accepted) {
    if (!hasFullManage(candidate.accepted) && candidate.isOwner) {
      await db.members.update(candidate.accepted.id, {
        email: userEmail(), name: state.seller, permissions: { manage: '*' },
      });
      await syncNow();
      ({ candidate } = await chooseRealmCandidate());
    }
    if (!candidate?.accepted || !hasFullManage(candidate.accepted)) {
      throw new Error('Tu membresía existe, pero no tiene permisos completos (manage *).');
    }
    setSyncContext(candidate);
    return candidate;
  }
  if (!candidate.isOwner) {
    throw new Error('Esta cuenta todavía no aceptó la invitación al espacio FreeHell.');
  }

  // Dueño sin member aceptado: invitación propia correcta, sin userId ni
  // accepted cargados a mano. El servidor la convierte en membresía al
  // aceptarla desde db.cloud.invites.
  let pending = candidate.pending;
  const malformed = pending && (pending.invite !== true || !hasFullManage(pending)
    || (pending.email || '').toLowerCase() !== userEmail());
  if (pending && malformed) {
    await db.members.delete(pending.id);
    await syncNow();
    pending = null;
  }
  if (!pending) {
    await db.members.add({
      realmId,
      email: userEmail(),
      name: isOwnerEmail() ? 'Axel' : state.seller,
      invite: true,
      permissions: { manage: '*' },
    });
    await syncNow();
    ({ candidate } = await chooseRealmCandidate());
    pending = candidate?.pending || null;
    if (!pending && !candidate?.accepted) {
      throw new Error('La invitación propia no quedó guardada en el servidor.');
    }
    if (candidate?.accepted) {
      setSyncContext(candidate);
      return candidate;
    }
  }

  let invite = await findOwnInvite(realmId, pending?.id);
  if (!invite) {
    await syncNow({ pullOnly: true });
    invite = await findOwnInvite(realmId, pending?.id);
  }
  if (!invite) {
    throw new Error('La invitación propia está creada, pero Dexie Cloud todavía no la muestra para aceptarla. Tocá Reintentar.');
  }
  await invite.accept();
  await syncNow();
  ({ candidate } = await chooseRealmCandidate());
  if (!candidate?.accepted) {
    throw new Error('La aceptación de la membresía no quedó confirmada en el servidor.');
  }
  if (!hasFullManage(candidate.accepted)) {
    await db.members.update(candidate.accepted.id, { permissions: { manage: '*' } });
    await syncNow();
    ({ candidate } = await chooseRealmCandidate());
  }
  if (!candidate?.accepted || !hasFullManage(candidate.accepted)) {
    throw new Error('La membresía quedó aceptada, pero sin permisos completos.');
  }
  setSyncContext(candidate);
  return candidate;
}

async function repairRealmCandidate(candidate) {
  if (!candidate?.isOwner || !isOwnerEmail()) {
    throw new Error(`Solo Axel (${OWNER_EMAIL}) puede autoreparar el espacio FreeHell.`);
  }
  syncState.phase = 'repair';
  syncState.error = null;
  render();
  let realm = candidate.realm;
  const realmPatch = {};
  if (!realm.owner) realmPatch.owner = syncState.user.userId;
  if ((realm.name || '').trim().toLowerCase() !== 'freehell') realmPatch.name = REALM_NAME;
  if (!realm.represents) realmPatch.represents = REALM_REPRESENTS;
  if (Object.keys(realmPatch).length) {
    await db.realms.update(realm.realmId, realmPatch);
    await syncNow();
    const after = await chooseRealmCandidate();
    if (!after.candidate || after.candidate.realm.realmId !== realm.realmId) {
      throw new Error('La reparación del espacio no quedó confirmada en el servidor.');
    }
    realm = after.candidate.realm;
  }
  await ensureOwnMembershipAccepted(realm);
  await migrateRowsIntoRealm(realm.realmId);
  await syncNow();
  const ok = await finalizeRealmReady({ verifiedOnline: true });
  if (!ok) throw new Error('El espacio se reparó, pero todavía no quedó listo para cargar.');
  toast('Espacio FreeHell reparado y sincronizado.');
}

async function createRealmAndMigrate() {
  if (!isLoggedIn()) throw new Error('Primero iniciá sesión con tu email.');
  if (!isOwnerEmail()) {
    throw new Error(`Solo Axel (${OWNER_EMAIL}) puede crear el espacio FreeHell. Esta cuenta tiene que esperar la invitación.`);
  }
  await refreshLocalSyncInfo();
  if (syncState.local.demo > 0)
    throw new Error('Hay datos de prueba cargados. Borralos antes de crear el espacio compartido.');
  syncState.phase = 'repair';
  syncState.error = null;
  render();

  // Etapa 1: realm + invitación propia. IDs generados por Dexie Cloud.
  const realmId = await db.realms.add({
    name: REALM_NAME,
    represents: REALM_REPRESENTS,
    owner: syncState.user.userId,
  });
  if (!realmId || typeof realmId !== 'string') {
    throw new Error('Dexie Cloud no devolvió el ID del espacio creado.');
  }
  await db.members.add({
    realmId,
    email: userEmail(),
    name: 'Axel',
    invite: true,
    permissions: { manage: '*' },
  });
  await syncNow();
  let { candidate } = await chooseRealmCandidate();
  if (!candidate || candidate.realm.realmId !== realmId) {
    throw new Error('El espacio creado no quedó confirmado en el servidor; no se migró ningún dato.');
  }

  // Etapa 2: aceptar membresía propia y recién después migrar filas.
  await ensureOwnMembershipAccepted(candidate.realm);
  await migrateRowsIntoRealm(realmId);
  await syncNow();
  const ok = await finalizeRealmReady({ verifiedOnline: true });
  if (!ok) throw new Error('El espacio se creó, pero todavía no quedó listo para cargar.');
  toast('Espacio FreeHell creado, verificado y sincronizado.');
}

async function evaluateSyncAccess({ forcePull = false } = {}) {
  if (syncState.evaluating) {
    syncState.pendingEvaluate = true;
    return syncState.evaluating;
  }
  syncState.evaluating = (async () => {
    try {
      if (!isLoggedIn()) {
        setSyncContext(null);
        setActiveSyncUserId(null);
        syncState.phase = 'login';
        await refreshLocalSyncInfo().catch(() => {});
        render();
        return;
      }
      setActiveSyncUserId(syncState.user.userId);
      await applySellerForUser();
      const wasReady = syncReady();
      let pulled = false;
      if (navigator.onLine && (!wasReady || forcePull)) {
        if (!wasReady) {
          syncState.phase = syncState.phase === 'repair' ? 'repair' : 'downloading';
          render();
        }
        try {
          await syncNow({ pullOnly: true });
          pulled = true;
        } catch (e) {
          const verifiedRealm = await getLocalMeta('verifiedRealmId');
          const verifiedUser = await getLocalMeta('verifiedUserId');
          const { candidate } = await chooseRealmCandidate();
          if (candidate?.accepted && verifiedRealm === candidate.realm.realmId
            && verifiedUser === syncState.user.userId) {
            setSyncContext(candidate);
            await finalizeRealmReady({ verifiedOnline: false });
            toast(`No se pudo verificar contra la nube: ${formatSyncError(e)} Podés seguir con la copia local verificada.`,
              { error: true, ms: 12000 });
            return;
          }
          syncState.phase = 'error';
          syncState.error = formatSyncError(e);
          render();
          return;
        }
      }

      const { inventory, candidate } = await chooseRealmCandidate();
      setSyncContext(candidate);
      await refreshLocalSyncInfo(inventory);
      await loadRecovery();

      if (candidate?.accepted) {
        if (!hasFullManage(candidate.accepted)) {
          if (candidate.isOwner && navigator.onLine) {
            await repairRealmCandidate(candidate);
            return;
          }
          syncState.phase = 'error';
          syncState.error = 'Tu membresía al espacio FreeHell no tiene permisos completos (manage *). Axel tiene que corregir la invitación.';
          render();
          return;
        }
        if (isOwnerEmail() && navigator.onLine && candidate.realm.owner !== syncState.user.userId) {
          await db.realms.update(candidate.realm.realmId, {
            owner: syncState.user.userId, name: REALM_NAME, represents: REALM_REPRESENTS,
          });
          await syncNow();
        }
        if (isOwnerEmail() && navigator.onLine
          && (syncState.local.unassigned > 0 || syncState.local.otherRealm > 0)) {
          // Filas locales viejas/inaccesibles de Axel se suman al realm real;
          // filas de otro realm accesible quedan en cuarentena.
          await migrateRowsIntoRealm(candidate.realm.realmId);
          await syncNow();
        }
        await finalizeRealmReady({ verifiedOnline: pulled });
        return;
      }

      if (candidate?.isOwner) {
        if (!navigator.onLine) {
          syncState.phase = 'error';
          syncState.error = 'El espacio existe en este celular, pero tu membresía todavía no está aceptada/verificada. Conectate a internet para autorepararla.';
          render();
          return;
        }
        await repairRealmCandidate(candidate);
        return;
      }

      // Member propio pendiente en realm ajeno = invitación para aceptar,
      // no un realm heredado listo para cargar. Invitaciones a un realm
      // paralelo propio sin Axel se ignoran/quedan en cuarentena.
      const validInvites = (syncState.invites || []).filter((inv) => {
        if (isOwnerEmail()) return true;
        const realm = inventory.realms.find((r) => r.realmId === inv.realmId);
        const hasAxel = inventory.members.some((m) => m.realmId === inv.realmId
          && (m.email || '').toLowerCase() === OWNER_EMAIL);
        return realm?.owner !== syncState.user.userId || hasAxel;
      });
      if (validInvites.length || candidate?.pending) {
        syncState.invites = validInvites;
        syncState.phase = 'invite';
        syncState.error = null;
        render();
        return;
      }

      setSyncContext(null);
      await refreshLocalSyncInfo(inventory);
      if (isOwnerEmail()) {
        const metaRealm = await getLocalMeta('realmId');
        const hasLocalTrace = !!metaRealm || syncState.local.total > 0
          || inventory.realms.length > 0;
        if (hasLocalTrace && navigator.onLine && pulled) {
          // Había un espacio local que el servidor no reconoce para Axel:
          // se crea uno válido y se migran las filas locales, sin tocar la
          // base ni mezclar datos de Mel.
          await createRealmAndMigrate();
          return;
        }
        syncState.phase = 'setup';
        syncState.error = null;
        render();
        return;
      }

      syncState.phase = 'waiting';
      syncState.error = null;
      render();
    } catch (e) {
      syncState.phase = 'error';
      syncState.error = formatSyncError(e);
      render();
    } finally {
      syncState.evaluating = null;
      if (syncState.pendingEvaluate) {
        syncState.pendingEvaluate = false;
        evaluateSyncAccess().catch(() => {});
      }
    }
  })();
  return syncState.evaluating;
}

async function mergeLocalIntoRealm() {
  if (!syncReady()) throw new Error('Todavía no hay un espacio compartido verificado.');
  if (!isOwnerEmail()) throw new Error('Solo Axel puede sumar datos locales viejos al espacio FreeHell.');
  await refreshLocalSyncInfo();
  if (syncState.local.demo > 0) throw new Error('Primero borrá los datos de prueba.');
  await migrateRowsIntoRealm(syncState.realmId);
  await syncNow();
  await finalizeRealmReady({ verifiedOnline: true });
  toast('Datos locales sumados al espacio compartido y sincronizados.');
}

async function deleteLocalUnassigned() {
  if (!syncReady()) throw new Error('Todavía no hay un espacio compartido verificado.');
  const realmId = syncState.realmId;
  await db.transaction('rw', BUSINESS_TABLES.map((t) => db[t]), async () => {
    for (const t of BUSINESS_TABLES) {
      const rows = (await db[t].toArray())
        .filter((r) => r.demo || r.realmId !== realmId);
      if (rows.length) await db[t].bulkDelete(rows.map((r) => r.id));
    }
  });
  if (navigator.onLine) await syncNow();
  await finalizeRealmReady({ verifiedOnline: navigator.onLine });
  toast('Copia local fuera del espacio FreeHell borrada.');
}

async function inviteToRealm(emailRaw, nameRaw) {
  if (!syncReady()) throw new Error('Primero tiene que quedar verificado el espacio FreeHell.');
  const realmId = syncState.realmId;
  const email = String(emailRaw || '').trim().toLowerCase();
  const name = String(nameRaw || '').trim() || 'Mel';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    throw new Error('Ese email no parece válido. Revisalo y probá de nuevo.');
  if (email === userEmail()) throw new Error('Ese es tu propio email: ya tenés acceso.');
  await discoverRealm();
  let existing = syncState.members.find((m) => (m.email || '').toLowerCase() === email);
  if (existing && !existing.rejected) {
    if (existing.accepted || existing.userId) {
      throw new Error(`${name} ya aceptó la invitación y tiene acceso completo.`);
    }
    if (existing.invite === true && hasFullManage(existing)) {
      await syncNow();
      await discoverRealm();
      existing = syncState.members.find((m) => (m.email || '').toLowerCase() === email);
      if (existing && !existing.accepted) {
        throw new Error(`Ya hay una invitación pendiente y verificada para ${email}.`);
      }
    } else {
      // Invitación mal formada: se reemplaza por una correcta.
      await db.members.delete(existing.id);
      await syncNow();
      existing = null;
    }
  }
  if (existing?.rejected) {
    await db.members.delete(existing.id);
    await syncNow();
  }
  const memberId = await db.members.add({
    realmId, email, name, invite: true,
    permissions: { manage: '*' },
  });
  await syncNow();
  await discoverRealm();
  const saved = syncState.members.find((m) => m.id === memberId
    || (m.email || '').toLowerCase() === email);
  if (!saved) {
    throw new Error('La invitación no quedó guardada en el servidor. No se envió todavía.');
  }
  toast(`Invitación verificada para ${email}. Le va a llegar un email y también la va a ver al entrar a la app.`);
}

function memberStatus(m) {
  if (m.rejected) return 'rechazada';
  if (m.accepted) return 'aceptada · acceso completo';
  if (m.userId) return 'pendiente de aceptación/verificación';
  return 'pendiente de aceptar';
}

function openAccount() {
  const s = syncStatusInfo();
  const email = userEmail();
  const others = syncState.members.filter((m) => (m.email || '').toLowerCase() !== email);
  const own = syncState.ownMember;
  openSheet(`<h2>Cuenta y sincronización</h2>
    <div class="kv"><span>Estado</span><b>${esc(s.label)}</b></div>
    <div class="kv"><span>Sesión</span><b>${esc(email || 'sin sesión')}</b></div>
    <div class="kv"><span>Cargando como</span><b>${esc(state.seller)}</b></div>
    <div class="kv"><span>Espacio compartido</span><b>${syncState.realmId ? `FreeHell · ${esc(syncState.realmId.slice(0, 12))}…` : 'todavía no verificado'}</b></div>
    <div class="kv"><span>Tu membresía</span><b>${own ? esc(memberStatus(own)) : 'sin membresía aceptada'}</b></div>
    <div class="kv"><span>Permisos</span><b>${own && hasFullManage(own) ? 'completos (manage *)' : 'sin verificar'}</b></div>
    ${syncState.lastSyncAt ? `<div class="kv"><span>Última sync confirmada</span><b>${esc(fmtDateTime(syncState.lastSyncAt))}</b></div>` : ''}
    ${syncState.lastSyncError ? `<div class="error-box" style="margin-top:12px"><b>Último error:</b> ${esc(syncState.lastSyncError)}<br>
      No cargues datos nuevos hasta que diga Sincronizado o hasta restaurar la copia de recuperación.</div>` : ''}
    ${syncState.local.otherRealm ? `<div class="error-box" style="margin-top:12px">
      Hay ${syncState.local.otherRealm} registros locales de otro espacio en cuarentena.
      No se mezclaron con FreeHell ni se muestran en el catálogo.</div>
      <button class="btn danger block" id="acc-delete-local" style="margin-top:10px">Borrar copia local en cuarentena</button>` : ''}
    ${syncState.recovery ? `<h2>Prenda por recuperar</h2>
      <p class="small muted">${esc(syncState.recovery.name)} · ${esc(syncState.recovery.color)}
      quedó en copia local porque la nube no la confirmó.</p>
      <button class="btn primary block" id="acc-recover">Restaurar prenda</button>
      <button class="btn block" id="acc-recover-discard" style="margin-top:10px">Descartar copia</button>` : ''}
    <button class="btn block" id="acc-sync" style="margin-top:14px">Sincronizar ahora</button>
    ${isOwnerEmail() ? '<button class="btn block" id="acc-repair" style="margin-top:10px">Revisar / autoreparar espacio</button>' : ''}

    <h2>Quién tiene acceso</h2>
    <div class="kv"><span>${esc(state.seller)} (vos) · ${esc(email)}</span><b>${own ? esc(memberStatus(own)) : 'sin acceso verificado'}</b></div>
    ${others.length ? others.map((m) => `<div class="kv"><span>${esc(m.name || 'Invitada')} · ${esc(m.email || '')}</span><b>${esc(memberStatus(m))}</b></div>`).join('')
      : '<p class="small muted">Todavía no invitaste a nadie más.</p>'}

    <h2>Invitar a Mel</h2>
    <p class="small muted">Con su email va a poder entrar desde su celular, aceptar la
    invitación y ver/cargar todo igual que vos. Sin permisos recortados.</p>
    <div class="field"><label>Nombre</label><input class="input" id="acc-invite-name" value="Mel"></div>
    <div class="field"><label>Email de Mel</label>
      <input class="input" id="acc-invite-email" type="email" inputmode="email"
        autocomplete="email" value="${MEL_EMAIL}"></div>
    <button class="btn primary block" id="acc-invite" ${syncReady() ? '' : 'disabled'}>Enviar invitación</button>

    <h2>Sesión en este celular</h2>
    <p class="small muted">Cerrar sesión bloquea la app en este celular hasta volver a entrar.
    No se hereda el espacio ni el nombre a la próxima cuenta que use este navegador.</p>
    <button class="btn danger block" id="acc-logout">Cerrar sesión</button>
    <button class="btn block" data-close style="margin-top:10px">Cerrar</button>`, (sheet) => {
    sheet.querySelector('[data-close]').onclick = closeSheet;
    sheet.querySelector('#acc-sync').onclick = async () => {
      try {
        await syncNow();
        await evaluateSyncAccess({ forcePull: true });
        if (syncReady()) toast('Sincronización confirmada con el servidor.');
        openAccount();
      } catch (e) { showError(e, 'No se pudo sincronizar'); openAccount(); }
    };
    const repairBtn = sheet.querySelector('#acc-repair');
    if (repairBtn) repairBtn.onclick = async () => {
      closeSheet();
      await evaluateSyncAccess({ forcePull: true });
      if (syncReady()) toast('Espacio FreeHell verificado.');
    };
    const recoverBtn = sheet.querySelector('#acc-recover');
    if (recoverBtn) recoverBtn.onclick = async () => {
      try { closeSheet(); await restorePendingGarment(); }
      catch (e) { showError(e, 'No se pudo recuperar la prenda'); }
    };
    const discardBtn = sheet.querySelector('#acc-recover-discard');
    if (discardBtn) discardBtn.onclick = async () => { await discardPendingGarment(); openAccount(); };
    const deleteLocalBtn = sheet.querySelector('#acc-delete-local');
    if (deleteLocalBtn) deleteLocalBtn.onclick = async () => {
      try { closeSheet(); await deleteLocalUnassigned(); }
      catch (e) { showError(e, 'No se pudo borrar la copia local'); }
    };
    sheet.querySelector('#acc-invite').onclick = async () => {
      try {
        await inviteToRealm(sheet.querySelector('#acc-invite-email').value,
          sheet.querySelector('#acc-invite-name').value);
        openAccount();
      } catch (e) { showError(e, 'No se pudo invitar'); }
    };
    sheet.querySelector('#acc-logout').onclick = () => confirmLogout();
  });
}

async function clearSessionContext() {
  setSyncContext(null);
  setActiveSyncUserId(null);
  syncState.user = null;
  syncState.invites = [];
  syncState.lastSyncError = null;
  syncState.recovery = null;
  localStorage.removeItem('freehell-seller');
  await setLocalMeta('realmId', null).catch(() => {});
  await setLocalMeta('realmUserId', null).catch(() => {});
  await setLocalMeta('verifiedRealmId', null).catch(() => {});
  await setLocalMeta('verifiedUserId', null).catch(() => {});
  await setLocalMeta('verifiedAt', null).catch(() => {});
}

function confirmLogout() {
  openSheet(`<h2>¿Cerrar sesión en este celular?</h2>
    <p class="muted">La app va a quedar bloqueada hasta que vuelvas a entrar con tu email
    y el código que te llega por correo. Primero se intenta sincronizar; si el servidor
    rechaza cambios, te lo va a decir antes de cerrar.</p>
    <button class="btn primary block" id="logout-yes">Sí, sincronizar y cerrar sesión</button>
    <button class="btn block" id="logout-no" style="margin-top:10px">Cancelar</button>`, (sheet) => {
    sheet.querySelector('#logout-no').onclick = openAccount;
    sheet.querySelector('#logout-yes').onclick = async () => {
      try {
        if (navigator.onLine && isLoggedIn()) await syncNow();
        await db.cloud.logout();
        closeSheet();
        await clearSessionContext();
        syncState.phase = 'login';
        render();
        toast('Sesión cerrada en este celular.');
      } catch (e) {
        showError(e, 'No se cerró la sesión porque la sincronización falló');
        openSheet(`<h2>La sincronización falló</h2>
          <div class="error-box">${esc(formatSyncError(e))}</div>
          <p class="muted">Si cerrás igual, los cambios no confirmados quedan solo en este
          navegador y la próxima cuenta no los va a heredar. La copia de recuperación de
          prenda, si existe, tampoco se borra.</p>
          <button class="btn danger block" id="logout-force">Cerrar sesión igual</button>
          <button class="btn block" data-close style="margin-top:10px">Cancelar</button>`, (s2) => {
          s2.querySelector('[data-close]').onclick = closeSheet;
          s2.querySelector('#logout-force').onclick = async () => {
            try {
              await db.cloud.logout({ force: true }).catch(() => db.cloud.logout());
              closeSheet();
              await clearSessionContext();
              syncState.phase = 'login';
              render();
              toast('Sesión cerrada. La próxima cuenta no hereda este espacio.');
            } catch (e2) { showError(e2, 'No se pudo cerrar la sesión'); }
          };
        });
      }
    };
  });
}

/* Pantalla de acceso: sin sesión / esperando invitación / reparación. */
function viewSyncGate() {
  const local = syncState.local;
  let body = '';
  if (syncState.phase === 'checking' || syncState.phase === 'downloading') {
    body = `<p class="muted">Revisando la sesión y verificando el espacio FreeHell contra la nube…</p>
      ${syncState.error ? `<div class="error-box">${esc(syncState.error)}</div>` : ''}
      <button class="btn primary block" id="gate-retry">Reintentar sincronización</button>`;
  } else if (syncState.phase === 'repair') {
    body = `<p class="muted">Reparando el espacio FreeHell por etapas y confirmando cada paso
      con el servidor. No cierres la app hasta que diga Sincronizado.</p>
      ${syncState.error ? `<div class="error-box">${esc(syncState.error)}</div>` : ''}`;
  } else if (syncState.phase === 'login') {
    body = `<p class="muted">Entrá con tu email: te llega un código por correo, sin contraseña.</p>
      <div class="card wide"><div class="label">Axel</div>
        <div class="small muted">Usá tu email personal <b>${OWNER_EMAIL}</b>. Sos el dueño del espacio.</div></div>
      <div class="card wide"><div class="label">Mel</div>
        <div class="small muted">Usá el email invitado <b>${MEL_EMAIL}</b> y aceptá la invitación.
        Sin invitación no se puede cargar nada.</div></div>
      ${local.total ? `<p class="small muted">En este celular hay ${local.total} registros locales.
        No se mezclan con la nube hasta verificar de qué espacio son.</p>` : ''}
      ${local.demo ? `<div class="error-box">Hay datos de prueba cargados en este celular.
        Borralos antes de entrar, así no se mezclan con los datos reales compartidos.</div>
        <button class="btn danger block" id="gate-clear-demo">Borrar datos de prueba</button>` : ''}
      <button class="btn primary block" id="gate-login" ${local.demo ? 'disabled' : ''}>Iniciar sesión con mi email</button>
      ${local.total ? `<button class="btn block" id="gate-backup" style="margin-top:10px">Descargar respaldo antes de entrar</button>` : ''}`;
  } else if (syncState.phase === 'invite') {
    body = `<p class="muted">Entraste como <b>${esc(userEmail())}</b> y tenés una invitación
      al espacio compartido de FreeHell, con acceso completo.</p>
      ${local.otherRealm ? `<div class="error-box">Este navegador tiene ${local.otherRealm}
        registros de otro espacio. Quedan en cuarentena: no se mezclan con FreeHell.</div>` : ''}
      ${syncState.invites.map((inv, i) => `<div class="card wide">
        <div class="label">Invitación</div>
        <div class="value" style="font-size:19px">${esc(inv.realm?.name || 'FreeHell')}</div>
        <div class="small muted">${esc(inv.realm?.represents || 'Datos compartidos de FreeHell')}</div>
        <div class="row" style="margin-top:12px">
          <button class="btn primary grow" data-gate-accept="${i}">Aceptar y descargar datos</button>
          <button class="btn danger" data-gate-reject="${i}">Rechazar</button>
        </div></div>`).join('')}
      <button class="btn block" id="gate-logout" style="margin-top:12px">Cerrar sesión</button>`;
  } else if (syncState.phase === 'waiting') {
    body = `<div class="card wide"><div class="label">Esperando invitación</div>
      <div class="small muted" style="margin-top:6px">Entraste como <b>${esc(userEmail())}</b>,
      pero esta cuenta todavía no es miembro aceptado del espacio FreeHell.
      Pedile a Axel que te invite desde su app (menú FreeHell → Cuenta y sincronización)
      a este email. Sin invitación aceptada no se puede ver ni cargar nada.</div></div>
      ${local.otherRealm || local.unassigned ? `<div class="error-box" style="margin-top:12px">
        Hay registros locales de otro espacio en cuarentena. No se mezclaron ni se van a subir como FreeHell.</div>` : ''}
      <button class="btn primary block" id="gate-retry" style="margin-top:12px">Ya me invitaron · revisar de nuevo</button>
      <button class="btn block" id="gate-logout" style="margin-top:10px">Cerrar sesión y entrar con otro email</button>`;
  } else if (syncState.phase === 'conflict') {
    body = `${syncState.error ? `<div class="error-box">${esc(syncState.error)}</div>` : ''}
      ${local.demo ? `<button class="btn danger block" id="gate-clear-demo">Borrar datos de prueba</button>` : ''}
      <button class="btn block" id="gate-retry" style="margin-top:10px">Revisar de nuevo</button>
      <button class="btn block" id="gate-logout" style="margin-top:10px">Cerrar sesión</button>`;
  } else if (syncState.phase === 'blocked' || syncState.phase === 'error') {
    body = `<div class="error-box"><b>No se pudo verificar la sincronización.</b><br>
      ${esc(syncState.error || syncState.lastSyncError || 'Error desconocido.')}</div>
      <p class="muted">No se habilitó la carga para que ninguna prenda desaparezca en silencio.
      Revisá internet y reintentá. Si sigue igual, pasá este texto exacto antes de tocar datos.</p>
      <button class="btn primary block" id="gate-retry">Reintentar verificación</button>
      ${local.total ? `<button class="btn block" id="gate-backup" style="margin-top:10px">Descargar respaldo local</button>` : ''}
      <button class="btn block" id="gate-logout" style="margin-top:10px">Cerrar sesión y entrar con otro email</button>`;
  } else { // setup, solo Axel
    body = `<p class="muted">Entraste como <b>${esc(userEmail())}</b>. Todavía no hay un espacio
      FreeHell verificado para esta cuenta en la nube.</p>
      <p class="muted">Si ya lo creaste desde otro celular, cerrá sesión acá y abrí primero
      ese celular para autorepararlo. Si este es el celular principal, creá el espacio:
      se confirma por etapas con el servidor antes de migrar datos.</p>
      ${local.demo ? `<div class="error-box">Primero borrá los datos de prueba para que no se suban.</div>
        <button class="btn danger block" id="gate-clear-demo">Borrar datos de prueba</button>` : ''}
      <button class="btn primary block" id="gate-create" ${local.demo ? 'disabled' : ''}>Crear espacio FreeHell y subir mis datos</button>
      ${local.total ? `<button class="btn block" id="gate-backup" style="margin-top:10px">Descargar respaldo antes</button>` : ''}
      <button class="btn block" id="gate-logout" style="margin-top:10px">Cerrar sesión</button>`;
  }
  return `<main class="gate">
    <div class="gate-brand">FreeHell</div>
    <div class="gate-sub">Stock, ventas y balance · sincronizado entre Axel y Mel</div>
    <div class="card wide gate-card">
      <h1 style="font-size:22px">Cuenta y sincronización</h1>
      ${body}
    </div>
    <p class="small muted" style="text-align:center">Sin conexión, una vez verificada tu
    membresía, la app sigue funcionando y sincroniza al volver internet.</p>
  </main>`;
}

function bindSyncGate() {
  const app = $('#app');
  const on = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = () => fn().catch((e) => showError(e)); };
  on('gate-login', async () => {
    await refreshLocalSyncInfo();
    if (syncState.local.demo > 0) throw new Error('Primero borrá los datos de prueba.');
    try { await db.cloud.login(); }
    catch (e) {
      if (/cancel|abort/i.test(e?.message || String(e))) {
        toast('Inicio de sesión cancelado. Podés entrar cuando quieras.');
        return;
      }
      throw e;
    }
  });
  on('gate-backup', async () => { await exportBackup(); });
  on('gate-clear-demo', async () => {
    await clearDemo();
    await refreshLocalSyncInfo();
    if (isLoggedIn()) await evaluateSyncAccess({ forcePull: true });
    else render();
    toast('Datos de prueba borrados. Tus datos reales quedaron intactos.');
  });
  on('gate-create', async () => {
    if (syncState.busy) return;
    syncState.busy = true;
    try { await createRealmAndMigrate(); }
    catch (e) {
      syncState.phase = 'error';
      syncState.error = formatSyncError(e);
      render();
      showError(e, 'No se pudo crear el espacio');
    } finally { syncState.busy = false; }
  });
  on('gate-retry', async () => {
    syncState.error = null;
    await evaluateSyncAccess({ forcePull: true });
  });
  on('gate-logout', async () => {
    await db.cloud.logout().catch(() => {});
    await clearSessionContext();
    syncState.phase = 'login';
    render();
  });
  $$('[data-gate-accept]', app).forEach((b) => {
    b.onclick = async () => {
      const inv = syncState.invites[Number(b.dataset.gateAccept)];
      if (!inv) return;
      try {
        syncState.phase = 'downloading';
        render();
        if (['Axel', 'Mel'].includes(inv.name)) {
          state.seller = inv.name;
          localStorage.setItem('freehell-seller', inv.name);
          await rememberSellerForEmail(userEmail(), inv.name);
        }
        await inv.accept();
        await syncNow();
        await evaluateSyncAccess({ forcePull: true });
        if (!syncReady()) throw new Error('La invitación se aceptó, pero la membresía todavía no quedó verificada.');
        toast('Invitación aceptada. Datos de FreeHell descargados y sincronizados.');
      } catch (e) {
        syncState.phase = 'error';
        syncState.error = formatSyncError(e);
        render();
        showError(e, 'No se pudo aceptar la invitación');
      }
    };
  });
  $$('[data-gate-reject]', app).forEach((b) => {
    b.onclick = async () => {
      const inv = syncState.invites[Number(b.dataset.gateReject)];
      if (!inv) return;
      try {
        await inv.reject();
        await syncNow().catch(() => {});
        toast('Invitación rechazada.');
        await evaluateSyncAccess({ forcePull: true });
      } catch (e) { showError(e, 'No se pudo rechazar la invitación'); }
    };
  });
}

/* Login OTP con la interfaz de FreeHell (customLoginGui). */
function renderLoginInteraction(ui) {
  let root = document.getElementById('sync-root');
  if (!root) {
    root = document.createElement('div');
    root.id = 'sync-root';
    document.body.appendChild(root);
  }
  if (!ui) { root.innerHTML = ''; return; }
  const alerts = (ui.alerts || []).map((a) => {
    const known = {
      INVALID_OTP: 'Ese código no es correcto o ya venció. Revisá el email y probá de nuevo.',
      INVALID_EMAIL: 'Ese email no parece válido. Revisalo y probá de nuevo.',
      LICENSE_LIMIT_REACHED: 'Se alcanzó el límite de usuarios de la base. Avisá antes de seguir.',
      GENERIC_ERROR: 'Algo falló al iniciar sesión. Probá de nuevo.',
      LOGOUT_CONFIRMATION: 'Hay cambios sin sincronizar. Si cerrás sesión pueden quedar solo en este navegador.',
    };
    const msg = known[a.messageCode] || a.message || 'Algo falló al iniciar sesión. Probá de nuevo.';
    return `<div class="error-box">${esc(msg)}</div>`;
  }).join('');
  const fields = Object.entries(ui.fields || {});
  const title = ui.type === 'otp' ? 'Ingresá el código'
    : ui.type === 'email' ? 'Iniciar sesión'
    : ui.type === 'logout-confirmation' ? 'Cerrar sesión' : 'FreeHell';
  const intro = ui.type === 'otp'
    ? '<p class="muted">Te enviamos un código por email. Copialo acá para entrar.</p>'
    : ui.type === 'email'
      ? '<p class="muted">Escribí tu email y te enviamos un código para entrar, sin contraseña.</p>'
      : '';
  root.innerHTML = `<div class="sheet-scrim"></div>
    <section class="sheet" role="dialog" aria-modal="true"><div class="sheet-grab"></div>
      <h2>${esc(title)}</h2>${intro}${alerts}
      ${fields.map(([name, f]) => `<div class="field">
        <label>${esc(name === 'email' ? 'Email' : name === 'otp' ? 'Código del email' : (f.label || name))}</label>
        <input class="input" data-login-field="${esc(name)}"
          type="${name === 'email' ? 'email' : 'text'}"
          inputmode="${name === 'email' ? 'email' : 'text'}"
          autocomplete="${name === 'email' ? 'email' : 'one-time-code'}"
          placeholder="${esc(f.placeholder || '')}"></div>`).join('')}
      ${(ui.options || []).map((o, i) => `<button class="btn block" data-login-option="${i}"
        style="margin-bottom:10px">${esc(o.styleHint === 'otp' || o.name === 'otp'
          ? 'Continuar con mi email' : (o.displayName || 'Continuar'))}</button>`).join('')}
      ${fields.length || !(ui.options || []).length
        ? `<button class="btn primary block" id="login-submit">${esc(
          ui.type === 'otp' ? 'Entrar' : ui.type === 'email' ? 'Enviarme el código' : 'Aceptar')}</button>` : ''}
      ${ui.cancelLabel ? '<button class="btn block" id="login-cancel" style="margin-top:10px">Cancelar</button>' : ''}
    </section>`;
  const submit = () => {
    const params = {};
    $$('[data-login-field]', root).forEach((i) => {
      params[i.dataset.loginField] = i.dataset.loginField === 'email'
        ? i.value.trim().toLowerCase() : i.value.trim();
    });
    ui.onSubmit(params);
  };
  const submitBtn = root.querySelector('#login-submit');
  if (submitBtn) submitBtn.onclick = submit;
  $$('[data-login-option]', root).forEach((b) => {
    b.onclick = () => {
      const o = (ui.options || [])[Number(b.dataset.loginOption)];
      if (o) ui.onSubmit({ [o.name]: o.value });
    };
  });
  $$('[data-login-field]', root).forEach((i) => {
    i.onkeydown = (ev) => { if (ev.key === 'Enter') submit(); };
  });
  const cancel = root.querySelector('#login-cancel');
  if (cancel) cancel.onclick = () => ui.onCancel();
  root.querySelector('[data-login-field]')?.focus();
}

let syncInitDone = false;
function initSync() {
  if (syncInitDone) return;
  syncInitDone = true;
  db.cloud.userInteraction.subscribe({
    next: (ui) => renderLoginInteraction(ui),
    error: (e) => showError(e, 'Error en la pantalla de inicio de sesión'),
  });
  db.cloud.currentUser.subscribe({
    next: (user) => {
      const prevUserId = syncState.user?.userId || null;
      const nextUserId = user?.userId || null;
      syncState.user = user || null;
      if (prevUserId !== nextUserId) {
        // Cambio de cuenta en el mismo navegador: nada se hereda.
        setSyncContext(null);
        syncState.phase = isLoggedIn() ? 'checking' : 'login';
        syncState.error = null;
        syncState.lastSyncError = null;
        render();
      }
      if (isLoggedIn() && prevUserId !== nextUserId) {
        evaluateSyncAccess().catch((e) => showError(e, 'No se pudo revisar la sincronización'));
      } else if (!isLoggedIn() && syncState.phase !== 'checking') {
        syncState.phase = 'login';
        render();
      }
    },
    error: (e) => showError(e, 'No se pudo leer la sesión'),
  });
  db.cloud.syncState.subscribe({
    next: (cloud) => {
      const prevPhase = syncState.cloud?.phase;
      syncState.cloud = cloud || null;
      if (cloud?.phase === 'error' && cloud?.error) {
        syncState.lastSyncError = formatSyncError(cloud.error);
        if (prevPhase !== 'error' && syncReady()) {
          toast(`La sincronización falló: ${syncState.lastSyncError}`,
            { error: true, ms: 12000, actionLabel: 'Ver detalle', onAction: openAccount });
          render();
        }
      }
      updateSyncChipDom();
      if (cloud?.phase === 'in-sync' && syncState.phase === 'downloading' && !syncState.evaluating) {
        evaluateSyncAccess().catch((e) => showError(e, 'No se pudo terminar de descargar'));
      }
    },
    error: () => {},
  });
  db.cloud.invites.subscribe({
    next: (invites) => {
      const prevCount = syncState.invites.length;
      syncState.invites = invites || [];
      if (syncState.invites.length && isLoggedIn() && !syncReady() && !syncState.evaluating) {
        evaluateSyncAccess().catch(() => {});
      } else if (syncState.invites.length > prevCount && syncReady()) {
        toast('Tenés una invitación pendiente en Cuenta y sincronización.');
      }
    },
    error: () => {},
  });
  db.cloud.events.syncComplete.subscribe({
    next: () => {
      if (!syncReady() || syncState.evaluating || syncState.syncing) return;
      const sheetOpen = !!document.querySelector('#sheet-root .sheet');
      const drawerOpen = !!document.querySelector('#drawer-root .drawer');
      const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
      if (sheetOpen || drawerOpen || typing) {
        syncState.pendingRemoteRefresh = true;
        return;
      }
      refreshFromRemote();
    },
    error: () => {},
  });
  window.addEventListener('online', () => {
    updateSyncChipDom();
    if (isLoggedIn() && !syncReady()) evaluateSyncAccess({ forcePull: true }).catch(() => {});
    else if (isLoggedIn()) syncNow().then(() => refreshFromRemote()).catch(() => {});
  });
  window.addEventListener('offline', updateSyncChipDom);
}

async function refreshFromRemote() {
  try {
    const { inventory, candidate } = await chooseRealmCandidate();
    if (!candidate?.accepted || candidate.realm.realmId !== syncState.realmId) {
      syncState.phase = 'error';
      syncState.error = 'Después de sincronizar, tu membresía al espacio FreeHell ya no aparece aceptada. Se bloqueó la carga para que nada desaparezca en silencio.';
      setSyncContext(candidate);
      render();
      return;
    }
    setSyncContext(candidate);
    await refreshLocalSyncInfo(inventory);
    await loadRecovery();
    await loadData();
    await processGoCuotas();
    render();
  } catch (e) {
    showError(e, 'Llegaron datos nuevos pero no se pudieron mostrar');
  }
}


/* ---------------- Exportar: respaldo, saldos iniciales, demo ---------------- */
const ALL_TABLES = ['garments', 'categories', 'sales', 'jarMovements', 'settings',
  'orders', 'expenses', 'expenseCategories', 'loans'];

/* Blobs anidados (foto del artículo, fotos por unidad, factura):
   se codifican recursivamente para que el respaldo incluya todo. */
async function encodeBlobs(value) {
  if (value instanceof Blob) {
    return { __blob: true, type: value.type, base64: await blobToBase64(value) };
  }
  if (Array.isArray(value)) {
    const out = [];
    for (const v of value) out.push(await encodeBlobs(v));
    return out;
  }
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = await encodeBlobs(v);
    return out;
  }
  return value;
}
function decodeBlobs(value) {
  if (value?.__blob) return base64ToBlob(value.base64, value.type);
  if (Array.isArray(value)) return value.map(decodeBlobs);
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = decodeBlobs(v);
    return out;
  }
  return value;
}

async function exportBackup() {
  const data = { app: 'freehell', version: 4, exportedAt: new Date().toISOString(), tables: {} };
  const realmId = syncState.realmId;
  for (const t of ALL_TABLES) {
    if (t === 'settings') {
      const allShared = await db.sharedSettings.toArray();
      const shared = realmId ? allShared.filter((r) => r.realmId === realmId) : allShared;
      data.tables.settings = shared.length
        ? shared.map((r) => ({ key: r.key, value: r.value }))
        : await db.settings.toArray();
    } else {
      const rows = await db[t].toArray();
      data.tables[t] = await encodeBlobs(realmId ? rows.filter((r) => r.realmId === realmId) : rows);
    }
  }
  download(`freehell-respaldo-${todayKey()}.json`,
    new Blob([JSON.stringify(data)], { type: 'application/json' }));
  toast('Respaldo descargado. Guardalo en un lugar seguro.');
}

async function importBackup(file) {
  let data;
  try { data = JSON.parse(await file.text()); }
  catch { throw new Error('Ese archivo no es un respaldo válido de FreeHell.'); }
  if (data.app !== 'freehell' || !data.tables) throw new Error('Ese archivo no es un respaldo de FreeHell.');
  const realmId = syncReady() ? syncState.realmId : null;
  if (isLoggedIn() && !realmId)
    throw new Error('Primero terminá de conectar el espacio FreeHell; después importá el respaldo.');
  const decoded = {};
  for (const t of ALL_TABLES) decoded[t] = decodeBlobs(data.tables[t] || []);
  const hasDemo = BUSINESS_TABLES.some((t) => decoded[t].some((r) => r.demo));
  if (hasDemo && (realmId || isLoggedIn()))
    throw new Error('Ese respaldo contiene datos de prueba y no se puede importar con la sincronización activa.');
  const tables = [...BUSINESS_TABLES.map((t) => db[t]), db.settings, db.sharedSettings];
  await db.transaction('rw', tables, async () => {
    for (const t of BUSINESS_TABLES) {
      await db[t].clear();
      const rows = decoded[t].map((r) => {
        const row = { ...r };
        delete row.realmId; delete row.owner;
        if (realmId) { row.realmId = realmId; row.owner = syncState.user.userId; }
        return row;
      });
      if (rows.length) await db[t].bulkAdd(rows);
    }
    const settingValues = Object.fromEntries(
      (decoded.settings || []).map((r) => [r.key, r.value]));
    if (realmId) {
      await db.sharedSettings.clear();
      await db.sharedSettings.bulkAdd(sharedSettingRows(settingValues, realmId, syncState.user.userId));
      await db.settings.clear();
    } else {
      await db.settings.clear();
      const rows = Object.entries(settingValues).map(([key, value]) => ({ key, value }));
      if (rows.length) await db.settings.bulkAdd(rows);
    }
  });
  if (realmId) {
    await seedSharedIfEmpty(realmId, syncState.user.userId);
    if (navigator.onLine) {
      await syncNow();
      await evaluateSyncAccess({ forcePull: true });
      if (!syncReady()) throw new Error('El respaldo se importó localmente, pero la sincronización no quedó verificada.');
    }
  } else await seedIfEmpty();
}

async function loadDemo() {
  const cat = (name) => state.categories.find((c) => c.name === name)?.id || null;
  const ecat = (name) => state.expenseCategories.find((c) => c.name === name);
  const now = new Date();
  const iso = (daysAgo, h = 12) => {
    const d = new Date(now); d.setDate(d.getDate() - daysAgo); d.setHours(h, 15, 0, 0);
    return d.toISOString();
  };
  const datePlus = (days) => {
    const d = new Date(now); d.setDate(d.getDate() + days);
    return todayKey(d);
  };
  const demoGarments = [
    { name: 'Conjunto Aurora', color: 'negro', categoryId: cat('bralettes con aro'), price: 18500, cost: 9000, sizes: [{ size: '90', qty: 2 }, { size: '95', qty: 1 }] },
    { name: 'Conjunto Aurora', color: 'marrón', categoryId: cat('bralettes con aro'), price: 18500, cost: 9000, sizes: [{ size: '85', qty: 1 }, { size: '95', qty: 1 }] },
    { name: 'Bikini Mar', color: 'negro', categoryId: cat('bikinis'), price: 14000, cost: 6500, sizes: [{ size: '90', qty: 2 }, { size: '95', qty: 1 }] },
    { name: 'Pijama Luna', color: 'rosa', categoryId: cat('pijamas'), price: 22000, cost: 11000, sizes: [{ size: 'M', qty: 3 }, { size: 'L', qty: 2 }] },
    { name: 'Bombi Encaje', color: 'blanco', categoryId: cat('bombis'), price: 6500, cost: 2800, sizes: [{ size: 'M', qty: 1 }] },
    { name: 'Triangulito Sol', color: 'rojo', categoryId: cat('triangulitos'), price: 12000, cost: 5500, sizes: [{ size: '90', qty: 0 }] },
    { name: 'Conjunto Brisa', color: 'celeste', categoryId: cat('armados'), price: 20000, cost: 10000, sizes: [{ size: '90', qty: 2 }, { size: '95', qty: 2 }] },
  ].map((g) => ({
    ...g, id: newId('g'), photo: null, demo: true,
    createdAt: iso(20), updatedAt: iso(20),
  }));
  const g0 = demoGarments[0], g2 = demoGarments[2], g3 = demoGarments[3], g6 = demoGarments[6];
  const demoSales = [
    { date: iso(0, 11), seller: 'Axel', items: [{ garmentId: g0.id, name: g0.name, color: g0.color, size: '90', qty: 2, price: 18500, cost: 9000, gift: false }],
      payments: [{ method: 'efectivo', net: 37000, commissionPct: 0, charged: 37000, jar: 'efectivo' }] },
    { date: iso(1, 17), seller: 'Mel', items: [{ garmentId: g2.id, name: g2.name, color: g2.color, size: '95', qty: 1, price: 14000, cost: 6500, gift: false }],
      payments: [{ method: 'transferencia', net: 14000, commissionPct: 0, charged: 14000, jar: 'mercadopago' }] },
    { date: iso(3, 16), seller: 'Axel', items: [{ garmentId: g3.id, name: g3.name, color: g3.color, size: 'M', qty: 1, price: 22000, cost: 11000, gift: false }],
      payments: [{ method: 'gocuotas', net: 22000, commissionPct: 12, charged: grossUp(22000, 12), jar: 'gocuotas' }] },
    // Go Cuotas de hace 25 días: al cargar el demo se acredita a Mercado Pago.
    { date: iso(25, 16), seller: 'Mel', items: [{ garmentId: g6.id, name: g6.name, color: g6.color, size: '90', qty: 1, price: 20000, cost: 10000, gift: false }],
      payments: [{ method: 'gocuotas', net: 20000, commissionPct: 12, charged: grossUp(20000, 12), jar: 'gocuotas' }] },
  ].map((s) => ({
    ...s, id: newId('s'), demo: true, balanceDue: 0, status: 'completa',
    customer: { name: '', phone: '' },
    total: s.items.reduce((a, i) => a + i.price * i.qty, 0),
    netProfit: s.items.reduce((a, i) => a + (i.price - i.cost) * i.qty, 0),
    articles: s.items.reduce((a, i) => a + i.qty, 0),
  }));

  const demoInvoice = (supplier) => new Blob(
    [`Factura de prueba — ${supplier}\nDatos ficticios de FreeHell.`], { type: 'text/plain' });
  // Pedidos en el formato nuevo (dos partes): uno recibido en el historial
  // y uno pendiente con seguimiento cargado hace 2 días.
  const demoUnits = (specs, garmentId) => specs.flatMap(([color, size, qty]) =>
    Array.from({ length: qty }, () => ({ color, size, photo: null, garmentId })));
  const demoOrders = [
    {
      id: newId('o'), format: 2, date: iso(18), supplier: 'Madizon', status: 'recibido',
      receivedDate: iso(15), amount: 200000, shipping: 8000, total: 208000,
      jar: 'prestamos', carrier: 'Correo Argentino',
      trackingNumber: 'DEMO123456AR', trackingLoadedAt: iso(17),
      paid: true, demo: true, invoice: demoInvoice('Madizon'),
      invoiceName: 'factura-madizon-demo.txt', invoiceType: 'text/plain',
      items: [
        { id: newId('oi'), categoryId: cat('armados'), categoryName: 'armados',
          name: 'Conjunto Brisa', units: 12, packValue: 120000, unitCost: 10000, photo: null,
          received: { name: 'Conjunto Brisa', price: 20000, cost: 10000,
            units: demoUnits([['celeste', '90', 6], ['celeste', '95', 6]], g6.id),
            garmentIds: [g6.id], receivedAt: iso(15) } },
        { id: newId('oi'), categoryId: cat('triangulitos'), categoryName: 'triangulitos',
          name: 'Triangulito Sol', units: 12, packValue: 80000, unitCost: 80000 / 12, photo: null,
          received: { name: 'Triangulito Sol', price: 12000, cost: 80000 / 12,
            units: demoUnits([['rojo', '85', 4], ['rojo', '90', 4], ['negro', '90', 4]], null),
            garmentIds: [], receivedAt: iso(15) } },
      ],
    },
    {
      id: newId('o'), format: 2, date: iso(2), supplier: 'Luna Íntima', status: 'pendiente',
      amount: 46000, shipping: 3000, total: 49000, jar: 'efectivo',
      carrier: 'Andreani', trackingNumber: 'DEMO789AR', trackingLoadedAt: iso(2),
      paid: true, demo: true, invoice: null,
      items: [
        { id: newId('oi'), categoryId: cat('pijamas'), categoryName: 'pijamas',
          name: 'Pijama Luna', units: 6, packValue: 30000, unitCost: 5000,
          photo: null, received: null },
        { id: newId('oi'), categoryId: cat('bombis'), categoryName: 'bombis',
          name: '', units: 12, packValue: 16000, unitCost: 16000 / 12,
          photo: null, received: null },
      ],
    },
  ];

  const monoDate = new Date(now.getFullYear(), now.getMonth(), Math.min(15, now.getDate()), 12);
  const demoExpenses = [
    { name: 'bolsas', amount: 12000, jar: 'mercadopago', date: iso(2), note: 'bolsas con logo (demo)' },
    { name: 'stickers', amount: 8000, jar: 'efectivo', date: iso(5), note: '' },
    { name: 'monotributo', amount: 35000, jar: 'mercadopago', date: monoDate.toISOString(), note: '' },
    { name: 'comida', amount: 15000, jar: 'efectivo', date: iso(1), note: '' },
    { name: 'gastos Mel', amount: 10000, jar: 'mercadopago', date: iso(3), note: 'demo: suma deuda de Mel' },
    { name: 'bolsas', amount: 9000, jar: 'mercadopago', date: `${addMonths(todayKey(), -1)}T12:00:00.000Z`, note: 'demo mes anterior' },
    { name: 'monotributo', amount: 35000, jar: 'mercadopago', date: `${addMonths(todayKey(), -1)}T12:00:00.000Z`, note: '' },
    { name: 'stickers', amount: 6000, jar: 'efectivo', date: `${addMonths(todayKey(), -2)}T12:00:00.000Z`, note: 'demo hace dos meses' },
    { name: 'perchas', amount: 18000, jar: 'efectivo', date: `${addMonths(todayKey(), -2)}T12:00:00.000Z`, note: '' },
  ].map((e) => {
    const c = ecat(e.name);
    return {
      id: newId('e'), amount: e.amount, categoryId: c?.id || null,
      categoryName: e.name, kind: c?.kind || 'negocio',
      date: e.date, jar: e.jar, note: e.note, demo: true,
    };
  });

  const loan1FirstDue = addMonths(datePlus(2), -4); // próxima cuota en 2 días
  const loan2FirstDue = addMonths(datePlus(10), -2);
  const demoLoans = [
    { id: newId('l'), tag: 'Mercadería', borrowed: 150000, installments: 12,
      installmentValue: 15000, firstDue: loan1FirstDue, paidCount: 4, demo: true,
      date: iso(125), paidInstallments: [1, 2, 3, 4].map((n) => ({ n, historical: true })) },
    { id: newId('l'), tag: 'Perchero y perchas', borrowed: 70000, installments: 6,
      installmentValue: 13000, firstDue: loan2FirstDue, paidCount: 2, demo: true,
      date: iso(65), paidInstallments: [1, 2].map((n) => ({ n, historical: true })) },
  ];

  await db.transaction('rw',
    [db.garments, db.sales, db.jarMovements, db.orders, db.expenses, db.loans], async () => {
      await db.garments.bulkAdd(demoGarments);
      await db.sales.bulkAdd(demoSales);
      await db.orders.bulkAdd(demoOrders);
      await db.expenses.bulkAdd(demoExpenses);
      await db.loans.bulkAdd(demoLoans);
      const movements = [
        movementRecord('mercadopago', 300000, 'Saldo inicial (demo)', 'demo-initial', 'demo', iso(30), true),
        movementRecord('efectivo', 80000, 'Saldo inicial (demo)', 'demo-initial', 'demo', iso(30), true),
      ];
      for (const s of demoSales) for (const p of s.payments) {
        movements.push(movementRecord(p.jar, p.net,
          `Venta ${methodById(p.method).label} (demo)`, 'sale', s.id, s.date, true));
      }
      for (const o of demoOrders) {
        movements.push(...outflowMovements({
          jar: o.jar, amount: o.total, reason: `Pedido a ${o.supplier} (demo)`,
          refType: 'order', refId: o.id, date: o.date, demo: true,
        }));
      }
      for (const e of demoExpenses) movements.push(...expenseMovements(e));
      for (const l of demoLoans) {
        movements.push(movementRecord('prestamos', l.borrowed,
          `Préstamo ${l.tag} (demo)`, 'loan', l.id, l.date, true));
      }
      await db.jarMovements.bulkAdd(movements);
    });
}

async function clearDemo() {
  await db.transaction('rw',
    [db.garments, db.sales, db.jarMovements, db.orders, db.expenses, db.loans], async () => {
      const demoIds = new Set();
      for (const table of [db.sales, db.orders, db.expenses, db.loans]) {
        const rows = (await table.toArray()).filter((r) => r.demo);
        rows.forEach((r) => demoIds.add(r.id));
        await table.bulkDelete(rows.map((r) => r.id));
      }
      const demoGarments = (await db.garments.toArray()).filter((g) => g.demo);
      await db.garments.bulkDelete(demoGarments.map((g) => g.id));
      const demoMovs = (await db.jarMovements.toArray())
        .filter((m) => m.demo || demoIds.has(m.refId));
      await db.jarMovements.bulkDelete(demoMovs.map((m) => m.id));
    });
}


function openExport() {
  const bal = state.settings.initialBalances;
  openSheet(`<h2>Exportar y respaldo</h2>
    <p class="small muted">Los datos se sincronizan entre Axel y Mel. Igual descargá un
    respaldo cada tanto: es una copia extra por si algo sale mal.</p>
    <button class="btn primary block" id="exp-download">${icon('share')}Descargar respaldo (JSON)</button>
    <button class="btn block" id="exp-import" style="margin-top:10px">Importar respaldo…</button>
    <input type="file" id="exp-file" accept="application/json,.json" hidden>

    <h2>Saldos iniciales de frascos</h2>
    <p class="small muted">La plata que ya hay en cada frasco al empezar a usar la app.</p>
    <div class="grid-2">
      ${JARS.map((j) => `<div class="field"><label>${j.label}</label>
        <input class="input" data-initial="${j.id}" inputmode="numeric" value="${bal[j.id] || 0}"></div>`).join('')}
    </div>
    <button class="btn block" id="exp-save-balances">Guardar saldos iniciales</button>

    <h2>Datos de prueba</h2>
    <p class="small muted">Con la sincronización activa los datos de prueba están bloqueados
    para que nunca se mezclen con los reales compartidos. Solo se pueden borrar si quedaron
    de antes.</p>
    <div class="row">
      <button class="btn grow" id="exp-demo">Cargar datos de prueba</button>
      <button class="btn danger grow" id="exp-demo-clear">Borrar datos de prueba</button>
    </div>
    <button class="btn block" data-close style="margin-top:16px">Cerrar</button>`, (sheet) => {
    sheet.querySelector('[data-close]').onclick = closeSheet;
    sheet.querySelector('#exp-download').onclick = () =>
      exportBackup().catch((e) => showError(e, 'No se pudo exportar'));
    const fileInput = sheet.querySelector('#exp-file');
    sheet.querySelector('#exp-import').onclick = () => fileInput.click();
    fileInput.onchange = async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      openSheet(`<h2>¿Importar este respaldo?</h2>
        <p class="muted">Reemplaza <b>todos</b> los datos por los del archivo.
        ${syncReady() ? 'Como la app está sincronizada, el reemplazo se va a ver también en el otro celular.' : ''}
        Si tenés datos reales, descargá primero un respaldo.</p>
        <button class="btn primary block" id="imp-yes">Sí, importar y reemplazar</button>
        <button class="btn block" id="imp-no" style="margin-top:10px">Cancelar</button>`, (s2) => {
        s2.querySelector('#imp-no').onclick = openExport;
        s2.querySelector('#imp-yes').onclick = async () => {
          try {
            await importBackup(file);
            closeSheet(); await refresh();
            toast('Respaldo importado. Datos restaurados.');
          } catch (e) { showError(e, 'No se pudo importar'); }
        };
      });
    };
    sheet.querySelector('#exp-save-balances').onclick = async () => {
      const next = { ...state.settings.initialBalances };
      $$('[data-initial]', sheet).forEach((i) => { next[i.dataset.initial] = parseMoney(i.value); });
      try {
        await saveSetting('initialBalances', next);
        await loadData(); render();
        toast('Saldos iniciales guardados.');
      } catch (e) { showError(e, 'No se pudieron guardar los saldos'); }
    };
    sheet.querySelector('#exp-demo').onclick = async () => {
      if (isLoggedIn() || syncState.realmId) {
        toast('Datos de prueba bloqueados con la sincronización activa: no se mezclan con los datos reales de Axel y Mel.', { error: true });
        return;
      }
      if (state.garments.some((g) => g.demo) || state.orders.some((o) => o.demo)) {
        toast('Los datos de prueba ya están cargados. Borralos antes de volver a cargarlos.', { error: true });
        return;
      }
      try {
        await loadDemo(); await loadData(); await processGoCuotas();
        closeSheet(); await refresh(); toast('Datos de prueba cargados.');
      }
      catch (e) { showError(e, 'No se pudieron cargar los datos de prueba'); }
    };
    sheet.querySelector('#exp-demo-clear').onclick = async () => {
      try { await clearDemo(); closeSheet(); await refresh(); toast('Datos de prueba borrados.'); }
      catch (e) { showError(e, 'No se pudieron borrar los datos de prueba'); }
    };
  });
}

/* ---------------- Quién carga / tema ---------------- */
function openSeller() {
  const fixed = userEmail() === OWNER_EMAIL ? 'Axel'
    : userEmail() === MEL_EMAIL ? 'Mel' : null;
  openSheet(`<h2>Quién está cargando</h2>
    <p class="muted small">${fixed
      ? `Esta sesión es de <b>${fixed}</b> (${esc(userEmail())}). El nombre sale de la cuenta
         sincronizada, así no se hereda ni se mezcla entre Axel y Mel en el mismo navegador.`
      : 'Queda guardado en este celular y se registra en cada venta.'}</p>
    ${fixed ? '' : ['Axel', 'Mel'].map((name) =>
      `<button class="list-row" data-seller="${name}"><span class="grow">${name}</span>
       ${state.seller === name ? icon('check') : ''}</button>`).join('')}
    <button class="btn block" data-close style="margin-top:14px">Cerrar</button>`, (sheet) => {
    sheet.querySelector('[data-close]').onclick = closeSheet;
    $$('[data-seller]', sheet).forEach((b) => {
      b.onclick = async () => {
        state.seller = b.dataset.seller;
        localStorage.setItem('freehell-seller', state.seller);
        await rememberSellerForEmail(userEmail(), state.seller);
        closeSheet(); render();
      };
    });
  });
}
function toggleTheme() {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  localStorage.setItem('freehell-theme', next);
  render();
}

/* ---------------- Navegación y render ---------------- */
function bottomNav() {
  const item = (view, ic, label) =>
    `<button class="nav-item${state.view === view ? ' active' : ''}" data-action="nav" data-view="${view}">${icon(ic)}${label}</button>`;
  const cartCount = state.cart.reduce((a, i) => a + i.qty, 0);
  return `<nav class="bottom-nav">
    ${item('inicio', 'home', 'Inicio')}
    ${item('catalogo', 'shirt', 'Catálogo')}
    <span style="position:relative">
      <button class="nav-center" data-action="nav" data-view="vender">${icon('bag')}Vender</button>
      ${cartCount ? `<span class="cart-badge">${cartCount}</span>` : ''}
    </span>
    ${item('mercaderia', 'box', 'Mercadería')}
    ${item('resumen', 'chart', 'Resumen')}
  </nav>`;
}
function render() {
  if (!syncReady()) {
    $('#app').innerHTML = viewSyncGate();
    bindSyncGate();
    return;
  }
  const views = {
    inicio: viewInicio,
    catalogo: viewCatalogo,
    vender: viewVender,
    mercaderia: viewMercaderia,
    resumen: viewResumen,
    gastos: viewGastos,
    prestamos: viewPrestamos,
    frascos: viewFrascos,
  };
  $('#app').innerHTML = views[state.view]() + bottomNav();
  bindEvents();
}
async function refresh() { await loadData(); render(); }
function go(view) { state.view = view; render(); window.scrollTo(0, 0); }

function bindEvents() {
  const app = $('#app');
  $$('[data-action]', app).forEach((el) => {
    el.onclick = () => handleAction(el.dataset.action, el).catch((e) => showError(e));
  });
  $$('[data-action-input]', app).forEach((el) => {
    el.oninput = () => handleInput(el.dataset.actionInput, el);
  });
  $$('[data-action-change]', app).forEach((el) => {
    el.onchange = () => handleInput(el.dataset.actionChange, el);
  });
  // Pago dividido: selects e inputs de cada parte
  $$('[data-pay-method]', app).forEach((el) => {
    el.onchange = () => { state.pay.rows[Number(el.dataset.payMethod)].method = el.value; render(); };
  });
  $$('[data-pay-net]', app).forEach((el) => {
    el.oninput = () => {
      state.pay.rows[Number(el.dataset.payNet)].net = el.value;
      const pos = el.selectionStart;
      render();
      const again = $(`[data-pay-net="${el.dataset.payNet}"]`);
      again?.focus(); again?.setSelectionRange(pos, pos);
    };
  });
  $$('[data-pay-remove]', app).forEach((el) => {
    el.onclick = () => {
      state.pay.rows.splice(Number(el.dataset.payRemove), 1);
      if (!state.pay.rows.length) state.pay.rows = [{ method: 'efectivo', net: '' }];
      render();
    };
  });
}

function handleInput(action, el) {
  const v = el.value;
  const keepFocus = () => {
    const pos = el.selectionStart;
    render();
    const again = $(`[data-action-input="${action}"]`);
    again?.focus();
    try { again?.setSelectionRange(pos, pos); } catch { /* select */ }
  };
  switch (action) {
    case 'catalog-q': state.catalog.q = v; keepFocus(); break;
    case 'sell-q': state.sell.q = v; keepFocus(); break;
    case 'catalog-size': state.catalog.size = v; render(); break;
    case 'sell-size': state.sell.size = v; render(); break;
    case 'cust-name': state.customer.name = v; break;
    case 'cust-phone': state.customer.phone = v; break;
    case 'pay-paidnow': state.pay.paidNow = v; keepFocus(); break;
    case 'gastos-cat': state.gastos.categoryId = v; render(); break;
  }
}

async function handleAction(action, el) {
  switch (action) {
    case 'drawer': openDrawer(); break;
    case 'theme': toggleTheme(); break;
    case 'seller': openSeller(); break;
    case 'account': openAccount(); break;
    case 'nav': go(el.dataset.view); break;
    case 'go-vender': go('vender'); break;
    case 'go-catalogo': go('catalogo'); break;
    case 'back': go(state.returnTo || 'inicio'); break;
    case 'go-gastos': state.returnTo = state.view === 'resumen' ? 'resumen' : 'inicio'; go('gastos'); break;
    case 'go-prestamos': state.returnTo = state.view === 'resumen' ? 'resumen' : 'inicio'; go('prestamos'); break;
    case 'go-frascos': state.returnTo = state.view === 'resumen' ? 'resumen' : 'inicio'; go('frascos'); break;
    case 'calculator': openCalculator(); break;
    case 'order-new': openOrderForm(); break;
    case 'merc-tab': state.mercaderia.tab = el.dataset.tab; render(); break;
    case 'balance-cost': state.resumen.balanceCost = !state.resumen.balanceCost; render(); break;
    case 'balance-loans': state.resumen.balanceLoans = !state.resumen.balanceLoans; render(); break;
    case 'tracking-dismiss': {
      const dismissed = new Set(JSON.parse(localStorage.getItem('freehell-tracking-dismissed') || '[]'));
      dismissed.add(`${el.dataset.id}:${el.dataset.est}`);
      localStorage.setItem('freehell-tracking-dismissed', JSON.stringify([...dismissed]));
      render();
      break;
    }
    case 'order-open': openOrderDetail(el.dataset.id); break;
    case 'expense-new': openExpenseForm(); break;
    case 'expense-edit': openExpenseForm(state.expenses.find((e) => e.id === el.dataset.id)); break;
    case 'expense-delete': deleteExpense(el.dataset.id); break;
    case 'expense-categories': openExpenseCategories(); break;
    case 'gastos-kind': state.gastos.kind = el.dataset.kind; render(); break;
    case 'gastos-month':
      state.gastos.month = shiftMonthKey(state.gastos.month || monthKey(), Number(el.dataset.delta));
      if (state.gastos.month > monthKey()) state.gastos.month = monthKey();
      render(); break;
    case 'gastos-month-today': state.gastos.month = monthKey(); render(); break;
    case 'resumen-gastos-mes':
      state.gastos.month = el.dataset.month;
      state.gastos.kind = 'negocio';
      state.gastos.categoryId = 'todas';
      state.returnTo = 'resumen';
      go('gastos'); break;
    case 'loan-new': openLoanForm(); break;
    case 'loan-open': openLoanDetail(el.dataset.id); break;
    case 'jar-open': openJarDetail(el.dataset.id); break;
    case 'jar-transfer': openJarTransfer(); break;
    case 'resumen-period': state.resumen.period = el.dataset.period; render(); break;
    case 'resumen-share': await shareResumen(); break;
    case 'resumen-download':
      download(`freehell-resumen-${state.resumen.period}-${todayKey()}.txt`,
        new Blob([resumenText()], { type: 'text/plain;charset=utf-8' }));
      toast('Resumen descargado.');
      break;
    case 'mono-pay': openExpenseForm(null, { categoryName: 'monotributo' }); break;
    case 'mono-later':
      localStorage.setItem('freehell-mono-dismiss', todayKey());
      render();
      toast('Monotributo queda pendiente: el aviso vuelve mañana.');
      break;
    case 'gc-dismiss': {
      const dismissed = new Set(JSON.parse(localStorage.getItem('freehell-gc-dismissed') || '[]'));
      dismissed.add(el.dataset.id);
      localStorage.setItem('freehell-gc-dismissed', JSON.stringify([...dismissed]));
      render();
      break;
    }
    case 'catalog-cat': state.catalog.cat = el.dataset.cat; render(); break;
    case 'sell-cat': state.sell.cat = el.dataset.cat; render(); break;
    case 'catalog-only': state.catalog.onlyAvailable = !state.catalog.onlyAvailable; render(); break;
    case 'garment-recover': await restorePendingGarment(); break;
    case 'garment-recover-discard': await discardPendingGarment(); break;
    case 'garment-new': openGarmentForm(); break;
    case 'garment-edit': openGarmentForm(state.garments.find((g) => g.id === el.dataset.id)); break;
    case 'garment-detail': openGarmentDetail(el.dataset.id); break;
    case 'garment-delete': deleteGarment(el.dataset.id); break;
    case 'categories': openCategories(); break;
    case 'sell-pick': openSellPick(el.dataset.id); break;
    case 'cart-edit': openCartEdit(Number(el.dataset.idx)); break;
    case 'cart-step': {
      const idx = Number(el.dataset.idx);
      const item = state.cart[idx];
      const g = state.garments.find((x) => x.id === item.garmentId);
      const stock = g?.sizes.find((s) => s.size === item.size)?.qty ?? 0;
      const next = item.qty + Number(el.dataset.step);
      if (next > stock) { toast(`Solo quedan ${stock} de ese talle.`, { error: true }); break; }
      if (next <= 0) state.cart.splice(idx, 1);
      else item.qty = next;
      render();
      break;
    }
    case 'pay-method': {
      state.pay.rows[0].method = el.dataset.method;
      render();
      if (el.dataset.method === 'efectivo' && state.cart.length) openChangeCalc(dueNow());
      break;
    }
    case 'pay-split':
      state.pay.split = !state.pay.split;
      if (state.pay.split && state.pay.rows.length === 1)
        state.pay.rows = [{ method: 'efectivo', net: '' }, { method: 'transferencia', net: '' }];
      if (!state.pay.split) state.pay.rows = [state.pay.rows[0]];
      render();
      break;
    case 'pay-sena': state.pay.sena = !state.pay.sena; render(); break;
    case 'pay-add': state.pay.rows.push({ method: 'transferencia', net: '' }); render(); break;
    case 'finalize': await finalizeSale(); break;
  }
}

/* ---------------- Arranque ---------------- */
async function boot() {
  initSync();
  try {
    // No se siembra nada en un celular nuevo: las categorías/ajustes bajan
    // del espacio compartido al aceptar la invitación. Los datos locales
    // previos se leen tal cual para respaldarlos o migrarlos al entrar.
    await loadData();
    await refreshLocalSyncInfo();
    render(); // pantalla de acceso mientras se confirma la sesión
    // Dar tiempo a que Dexie Cloud emita la sesión guardada (también offline).
    await new Promise((resolve) => setTimeout(resolve, 600));
    await evaluateSyncAccess();
  } catch (e) {
    $('#app').innerHTML = `<main><div class="error-box" style="margin-top:32px">
      <b>No se pudo abrir la base de datos de FreeHell.</b><br>
      ${esc(e.message || e)}<br><br>
      Probá cerrar y volver a abrir la app. Si sigue igual, no borres los datos
      del sitio: avisá antes de tocar nada.</div></main>`;
    console.error(e);
  }
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch((e) =>
      console.warn('Service worker no registrado (la app igual funciona):', e));
  }
}
// Acceso de diagnóstico (consola): no se usa en la interfaz.
window.__freehell = { db, syncState, evaluateSyncAccess, createRealmAndMigrate, inviteToRealm, syncNow, restorePendingGarment };
boot();

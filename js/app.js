// FreeHell — app fase 1: Inicio, Catálogo y Vender con datos locales.
// Mercadería, Gastos, Préstamos, Frascos completos y Resumen: fase 2.
import {
  db, newId, seedIfEmpty, getSettings, saveSetting,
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
};
const icon = (name) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name] || ''}</svg>`;

/* ---------------- Estado ---------------- */
const state = {
  view: 'inicio',
  garments: [], categories: [], sales: [], movements: [], expenses: [], loans: [],
  settings: null,
  seller: localStorage.getItem('freehell-seller') || 'Axel',
  catalog: { q: '', cat: 'todas', size: '', onlyAvailable: false },
  sell: { q: '', cat: 'todas', size: '' },
  cart: [],
  pay: { split: false, sena: false, paidNow: '', rows: [{ method: 'efectivo', net: '' }] },
  customer: { name: '', phone: '' },
};

async function loadData() {
  const [garments, categories, sales, movements, expenses, loans, settings] = await Promise.all([
    db.garments.toArray(), db.categories.toArray(), db.sales.toArray(),
    db.jarMovements.toArray(), db.expenses.toArray(), db.loans.toArray(), getSettings(),
  ]);
  Object.assign(state, { garments, categories, sales, movements, expenses, loans, settings });
  state.categories.sort((a, b) => (a.sort ?? 99) - (b.sort ?? 99) || a.name.localeCompare(b.name));
  state.sales.sort((a, b) => b.date.localeCompare(a.date));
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
  console.error(context, err);
  toast(`${context}: ${err?.message || err}. No se perdió ningún dato guardado.`, { error: true, ms: 9000 });
}

/* ---------------- Hojas (sheets) ---------------- */
function openSheet(html, onMount) {
  const root = $('#sheet-root');
  root.innerHTML = `<div class="sheet-scrim" data-close-sheet></div>
    <section class="sheet" role="dialog" aria-modal="true"><div class="sheet-grab"></div>${html}</section>`;
  root.querySelector('[data-close-sheet]').onclick = closeSheet;
  onMount?.(root.querySelector('.sheet'));
}
function closeSheet() { $('#sheet-root').innerHTML = ''; }

function comingSoon(section) {
  openSheet(`<div class="placeholder-view">${icon('box')}
    <h2>${esc(section)}</h2>
    <p>Esta sección viene en la <b>próxima fase</b>.<br>
    En esta primera versión ya funcionan Inicio, Catálogo y Vender con datos reales.</p>
    <button class="btn primary block" data-close>Entendido</button></div>`,
  (sheet) => { sheet.querySelector('[data-close]').onclick = closeSheet; });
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
      <div class="drawer-foot">Fase 1 · datos guardados en este celular.<br>La sincronización con Mel viene en la próxima fase.</div>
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
        else comingSoon({ frascos: 'Frascos', prestamos: 'Préstamos', gastos: 'Gastos' }[a]);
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
  const gastosMes = state.expenses
    .filter((e) => e.date.slice(0, 7) === monthKey())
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
    <button class="seller-chip" data-action="seller">Cargando como <b>${esc(state.seller)}</b> · cambiar</button>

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
      <button class="card" data-action="soon" data-section="Gastos">
        <div class="label">${icon('receipt')}Gastos del mes</div>
        <div class="value">${money(gastosMes)}</div>
        <div class="small muted">próxima fase</div></button>
      <button class="card" data-action="soon" data-section="Préstamos">
        <div class="label">${icon('hand')}Préstamos</div>
        <div class="value">${money(deudaPrestamos)}</div>
        <div class="small muted">total adeudado · próxima fase</div></button>
    </div>

    <button class="card wide" data-action="go-catalogo">
      <div class="label">${icon('shirt')}Catálogo</div>
      <div class="value">${disponibles} disponibles</div>
      <div class="small muted">${sinStock} sin stock · tocá para ver y cargar prendas</div>
    </button>

    <button class="card wide" data-action="soon" data-section="Frascos">
      <div class="label" style="margin-bottom:6px">${icon('wallet')}Frascos</div>
      ${jarLine('mercadopago', 'Mercado Pago')}
      ${jarLine('efectivo', 'Efectivo')}
      ${jarLine('gocuotas', 'Go Cuotas por cobrar')}
      ${jarLine('prestamos', 'Préstamos')}
      ${(bal.mel || 0) !== 0 ? jarLine('mel', 'Mel') : ''}
      ${(bal.axel || 0) !== 0 ? jarLine('axel', 'Axel') : ''}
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
        const record = {
          id: garment?.id || newId('g'), name, color,
          categoryId: fd.get('categoryId') || null,
          price, cost, sizes,
          photo: photoBlob, demo: garment?.demo || false,
          createdAt: garment?.createdAt || new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        await db.garments.put(record);
        if (photoChanged) forgetBlobUrl(record.id);
        closeSheet();
        await refresh();
        toast(garment ? 'Prenda actualizada.' : 'Prenda guardada en el catálogo.');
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

/* ---------------- Exportar: respaldo, saldos iniciales, demo ---------------- */
const ALL_TABLES = ['garments', 'categories', 'sales', 'jarMovements', 'settings',
  'orders', 'expenses', 'expenseCategories', 'loans'];

async function exportBackup() {
  const data = { app: 'freehell', version: 1, exportedAt: new Date().toISOString(), tables: {} };
  for (const t of ALL_TABLES) {
    const rows = await db[t].toArray();
    for (const row of rows) {
      for (const field of ['photo', 'invoice']) {
        if (row[field] instanceof Blob) {
          row[field] = { __blob: true, type: row[field].type, base64: await blobToBase64(row[field]) };
        }
      }
    }
    data.tables[t] = rows;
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
  await db.transaction('rw', ALL_TABLES.map((t) => db[t]), async () => {
    for (const t of ALL_TABLES) {
      await db[t].clear();
      const rows = (data.tables[t] || []).map((row) => {
        for (const field of ['photo', 'invoice']) {
          if (row[field]?.__blob) row[field] = base64ToBlob(row[field].base64, row[field].type);
        }
        return row;
      });
      if (rows.length) await db[t].bulkAdd(rows);
    }
  });
  await seedIfEmpty();
}

async function loadDemo() {
  const cat = (name) => state.categories.find((c) => c.name === name)?.id || null;
  const now = new Date();
  const iso = (daysAgo, h = 12) => {
    const d = new Date(now); d.setDate(d.getDate() - daysAgo); d.setHours(h, 15, 0, 0);
    return d.toISOString();
  };
  const demoGarments = [
    { name: 'Conjunto Aurora', color: 'negro', categoryId: cat('bralettes con aro'), price: 18500, cost: 9000, sizes: [{ size: '90', qty: 2 }, { size: '95', qty: 1 }] },
    { name: 'Conjunto Aurora', color: 'marrón', categoryId: cat('bralettes con aro'), price: 18500, cost: 9000, sizes: [{ size: '85', qty: 1 }, { size: '95', qty: 1 }] },
    { name: 'Bikini Mar', color: 'negro', categoryId: cat('bikinis'), price: 14000, cost: 6500, sizes: [{ size: '90', qty: 2 }, { size: '95', qty: 1 }] },
    { name: 'Pijama Luna', color: 'rosa', categoryId: cat('pijamas'), price: 22000, cost: 11000, sizes: [{ size: 'M', qty: 3 }, { size: 'L', qty: 2 }] },
    { name: 'Bombi Encaje', color: 'blanco', categoryId: cat('bombis'), price: 6500, cost: 2800, sizes: [{ size: 'M', qty: 1 }] },
    { name: 'Triangulito Sol', color: 'rojo', categoryId: cat('triangulitos'), price: 12000, cost: 5500, sizes: [{ size: '90', qty: 0 }] },
  ].map((g) => ({
    ...g, id: newId('g'), photo: null, demo: true,
    createdAt: iso(20), updatedAt: iso(20),
  }));
  const g0 = demoGarments[0], g2 = demoGarments[2], g3 = demoGarments[3];
  const demoSales = [
    { date: iso(0, 11), seller: 'Axel', items: [{ garmentId: g0.id, name: g0.name, color: g0.color, size: '90', qty: 2, price: 18500, cost: 9000, gift: false }],
      payments: [{ method: 'efectivo', net: 37000, commissionPct: 0, charged: 37000, jar: 'efectivo' }] },
    { date: iso(1, 17), seller: 'Mel', items: [{ garmentId: g2.id, name: g2.name, color: g2.color, size: '95', qty: 1, price: 14000, cost: 6500, gift: false }],
      payments: [{ method: 'transferencia', net: 14000, commissionPct: 0, charged: 14000, jar: 'mercadopago' }] },
    { date: iso(3, 16), seller: 'Axel', items: [{ garmentId: g3.id, name: g3.name, color: g3.color, size: 'M', qty: 1, price: 22000, cost: 11000, gift: false }],
      payments: [{ method: 'gocuotas', net: 22000, commissionPct: 12, charged: grossUp(22000, 12), jar: 'gocuotas' }] },
  ].map((s) => ({
    ...s, id: newId('s'), demo: true, balanceDue: 0, status: 'completa',
    customer: { name: '', phone: '' },
    total: s.items.reduce((a, i) => a + i.price * i.qty, 0),
    netProfit: s.items.reduce((a, i) => a + (i.price - i.cost) * i.qty, 0),
    articles: s.items.reduce((a, i) => a + i.qty, 0),
  }));
  await db.transaction('rw', db.garments, db.sales, db.jarMovements, async () => {
    await db.garments.bulkAdd(demoGarments);
    await db.sales.bulkAdd(demoSales);
    for (const s of demoSales) for (const p of s.payments) {
      await db.jarMovements.add({
        id: newId('m'), date: s.date, jar: p.jar, amount: p.net,
        reason: `Venta ${methodById(p.method).label} (demo)`, refType: 'sale', refId: s.id, demo: true,
      });
    }
  });
}

async function clearDemo() {
  await db.transaction('rw', db.garments, db.sales, db.jarMovements, async () => {
    const demoSales = (await db.sales.toArray()).filter((s) => s.demo);
    for (const s of demoSales) await db.jarMovements.where('refId').equals(s.id).delete();
    await db.sales.bulkDelete(demoSales.map((s) => s.id));
    const demoGarments = (await db.garments.toArray()).filter((g) => g.demo);
    await db.garments.bulkDelete(demoGarments.map((g) => g.id));
    const demoMovs = (await db.jarMovements.toArray()).filter((m) => m.demo);
    await db.jarMovements.bulkDelete(demoMovs.map((m) => m.id));
  });
}

function openExport() {
  const bal = state.settings.initialBalances;
  openSheet(`<h2>Exportar y respaldo</h2>
    <p class="small muted">En esta fase los datos viven en este celular. Descargá un respaldo
    cada tanto: si se pierde el celular, con ese archivo se recupera todo.</p>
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
    <p class="small muted">Prendas y ventas ficticias para probar la app. Se borran sin tocar tus datos reales.</p>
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
        <p class="muted">Reemplaza <b>todos</b> los datos actuales de este celular por los del archivo.
        Si tenés datos reales acá, descargá primero un respaldo.</p>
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
      try { await loadDemo(); closeSheet(); await refresh(); toast('Datos de prueba cargados.'); }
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
  openSheet(`<h2>¿Quién está cargando?</h2>
    <p class="muted small">Queda guardado en este celular y se registra en cada venta.</p>
    ${['Axel', 'Mel'].map((name) =>
      `<button class="list-row" data-seller="${name}"><span class="grow">${name}</span>
       ${state.seller === name ? icon('check') : ''}</button>`).join('')}
    <button class="btn block" data-close style="margin-top:14px">Cerrar</button>`, (sheet) => {
    sheet.querySelector('[data-close]').onclick = closeSheet;
    $$('[data-seller]', sheet).forEach((b) => {
      b.onclick = () => {
        state.seller = b.dataset.seller;
        localStorage.setItem('freehell-seller', state.seller);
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
function placeholderView(section, ic) {
  return `<main><h1>${section}</h1>
    <div class="placeholder-view">${icon(ic)}
      <p><b>${section}</b> viene en la próxima fase.</p>
      <p>En esta primera versión ya funcionan Inicio, Catálogo y Vender con datos reales.</p>
    </div></main>`;
}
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
  const views = {
    inicio: viewInicio,
    catalogo: viewCatalogo,
    vender: viewVender,
    mercaderia: () => placeholderView('Mercadería', 'box'),
    resumen: () => placeholderView('Resumen', 'chart'),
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
  }
}

async function handleAction(action, el) {
  switch (action) {
    case 'drawer': openDrawer(); break;
    case 'theme': toggleTheme(); break;
    case 'seller': openSeller(); break;
    case 'nav': go(el.dataset.view); break;
    case 'go-vender': go('vender'); break;
    case 'go-catalogo': go('catalogo'); break;
    case 'soon': comingSoon(el.dataset.section); break;
    case 'catalog-cat': state.catalog.cat = el.dataset.cat; render(); break;
    case 'sell-cat': state.sell.cat = el.dataset.cat; render(); break;
    case 'catalog-only': state.catalog.onlyAvailable = !state.catalog.onlyAvailable; render(); break;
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
  try {
    await seedIfEmpty();
    await loadData();
    render();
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
boot();

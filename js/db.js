// FreeHell — base de datos local (Dexie / IndexedDB)
//
// FASE 1: solo local, sin sincronización.
// SINCRONIZACIÓN (Dexie Cloud): cuando exista la base de FreeHell en Dexie Cloud,
// se agrega el addon y la URL acá abajo (ver bloque comentado al final del
// constructor). Las tablas ya están pensadas para sincronizar: ids propios
// con prefijo + timestamp (no autoincrementales de un solo dispositivo) y
// fotos/facturas como Blob, que Dexie Cloud sube con blob offloading.
// No cambiar el nombre de la base ni borrar tablas: los datos viven acá.
//
// IMPORTANTE (lección trading-journal): imports de esm.sh SIEMPRE pineados
// con versión exacta, y Dexie + addon deben resolver una sola copia.
import Dexie from 'https://esm.sh/dexie@^4.4.5?target=es2022';
// import dexieCloud from 'https://esm.sh/dexie-cloud-addon@4.4.15?deps=dexie@^4.4.5&target=es2022';

export const db = new Dexie('freehell', {
  // addons: [dexieCloud], // <- sincronización
});

db.version(1).stores({
  // Prendas: una tarjeta por modelo+color. sizes = [{ size:'90', qty:2 }]
  // photo = Blob comprimido (o null). categoryId puede ser null (sin categoría).
  garments: 'id, categoryId, name, updatedAt',
  // Categorías de prendas (pijamas, bombis, …)
  categories: 'id, name',
  // Ventas: items [{garmentId,name,color,size,qty,price,cost,gift}]
  // payments [{method, net, charged, commissionPct}]  (net = lo que entra)
  // total, netProfit, articles (sin regalitos), seller, customer {name,phone},
  // balanceDue (saldo de seña), status: 'completa' | 'seña'
  sales: 'id, date, seller',
  // Movimientos de frascos: jar, amount (+entra / −sale), reason,
  // refType/refId (venta, gasto, préstamo…), date
  jarMovements: 'id, jar, date, refId',
  // Clave/valor: comisiones, saldos iniciales de frascos, marca del círculo…
  settings: 'key',
  // ---- Mercadería, gastos y préstamos ----
  // Pedidos a proveedores (formato 2, dos partes): supplier, date, amount,
  // shipping, total, jar, carrier, trackingNumber/trackingLoadedAt,
  // items [{categoryId, name?, units, packValue, unitCost, photo Blob,
  // received {name, price, units[{color,size,photo,garmentId}]}}],
  // status (pendiente/recibido), invoice Blob al finalizar.
  // Pedidos del formato anterior (items con garmentId/sizes) siguen
  // legibles. Sin "quién lo cargó".
  orders: 'id, date, status, supplier',
  // Gastos: amount, categoryId, kind (negocio/personal), jar, date, note
  expenses: 'id, date, kind, categoryId',
  expenseCategories: 'id, name, kind',
  // Préstamos: tag, borrowed, installments, installmentValue, firstDue,
  // paidCount, jar de ingreso
  loans: 'id, firstDue',
});

// Sincronización (NO activar hasta crear la base FreeHell):
// db.cloud.configure({
//   databaseUrl: 'https://XXXX.dexie.cloud', // URL de la base FreeHell
//   requireAuth: true,
// });

let counter = 0;
/** Id único entre dispositivos: prefijo + tiempo + azar. */
export function newId(prefix) {
  counter = (counter + 1) % 1000;
  return `${prefix}_${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export const INITIAL_CATEGORIES = [
  'pijamas', 'bralettes simples', 'bralettes con aro', 'triangulitos',
  'armados', 'erótico', 'bombis', 'bikinis',
];

export const INITIAL_EXPENSE_CATEGORIES = [
  { name: 'bolsas', kind: 'negocio' }, { name: 'stickers', kind: 'negocio' },
  { name: 'etiquetas', kind: 'negocio' }, { name: 'perchas', kind: 'negocio' },
  { name: 'percheros', kind: 'negocio' }, { name: 'monotributo', kind: 'negocio' },
  { name: 'comida', kind: 'personal' }, { name: 'gastos Mel', kind: 'personal' },
  { name: 'gastos Axel', kind: 'personal' },
];

export const JARS = [
  { id: 'mercadopago', label: 'Mercado Pago' },
  { id: 'efectivo', label: 'Efectivo' },
  { id: 'gocuotas', label: 'Go Cuotas por cobrar' },
  { id: 'prestamos', label: 'Préstamos' },
  { id: 'mel', label: 'Mel' },
  { id: 'axel', label: 'Axel' },
];

export const PAYMENT_METHODS = [
  { id: 'efectivo', label: 'Efectivo', jar: 'efectivo', commissionKey: null },
  { id: 'transferencia', label: 'Transferencia', jar: 'mercadopago', commissionKey: null },
  { id: 'gocuotas', label: 'Go Cuotas', jar: 'gocuotas', commissionKey: 'gocuotas' },
  { id: 'mp-debito', label: 'Mercado Pago débito', jar: 'mercadopago', commissionKey: 'mpDebito' },
  { id: 'mp-credito', label: 'Mercado Pago crédito', jar: 'mercadopago', commissionKey: 'mpCredito' },
  { id: 'naranja', label: 'Link Naranja X', jar: 'mercadopago', commissionKey: 'naranja' },
];

export const DEFAULT_SETTINGS = {
  commissions: { gocuotas: 12, mpDebito: 14, mpCredito: 16, naranja: 12 },
  initialBalances: { mercadopago: 0, efectivo: 0, gocuotas: 0, prestamos: 0, mel: 0, axel: 0 },
  ringGoalFloor: 100,
};

export async function getSettings() {
  const rows = await db.settings.toArray();
  const stored = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    commissions: { ...DEFAULT_SETTINGS.commissions, ...(stored.commissions || {}) },
    initialBalances: { ...DEFAULT_SETTINGS.initialBalances, ...(stored.initialBalances || {}) },
    ringGoalFloor: stored.ringGoalFloor ?? DEFAULT_SETTINGS.ringGoalFloor,
  };
}

export async function saveSetting(key, value) {
  await db.settings.put({ key, value });
}

/** Siembra inicial idempotente: categorías y ajustes por defecto. */
export async function seedIfEmpty() {
  if ((await db.categories.count()) === 0) {
    await db.categories.bulkAdd(INITIAL_CATEGORIES.map((name, i) => ({
      id: `cat_${i}`, name, sort: i,
    })));
  }
  if ((await db.expenseCategories.count()) === 0) {
    await db.expenseCategories.bulkAdd(INITIAL_EXPENSE_CATEGORIES.map((c, i) => ({
      id: `ecat_${i}`, ...c,
    })));
  }
  if ((await db.settings.count()) === 0) {
    await db.settings.bulkAdd([
      { key: 'commissions', value: { ...DEFAULT_SETTINGS.commissions } },
      { key: 'initialBalances', value: { ...DEFAULT_SETTINGS.initialBalances } },
      { key: 'ringGoalFloor', value: DEFAULT_SETTINGS.ringGoalFloor },
    ]);
  }
}

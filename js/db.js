// FreeHell — base de datos (Dexie / IndexedDB + Dexie Cloud)
//
// SINCRONIZACIÓN: base Dexie Cloud separada de FreeHell (no es la del
// trading-journal). Todos los datos de negocio viven en un único realm
// compartido entre Axel y Mel, ambos con permisos completos (manage '*').
// Ver la sección de sincronización en js/app.js: el realm activo solo se
// habilita después de verificar membresía aceptada contra el servidor; no
// se hereda entre cuentas que usan el mismo navegador.
//
// IMPORTANTE (lección trading-journal): imports de esm.sh SIEMPRE pineados
// con versión exacta, y Dexie + addon deben resolver una sola copia.
// nameSuffix:false es CRÍTICO: sin eso el addon abriría una base local
// nueva (freehell-ztyv035s2) vacía y los datos ya cargados en este celular
// quedarían en la base vieja sin sincronizar.
import Dexie from 'https://esm.sh/dexie@^4.4.5?target=es2022';
import dexieCloud from 'https://esm.sh/dexie-cloud-addon@4.4.15?deps=dexie@^4.4.5&target=es2022';

export const CLOUD_URL = 'https://ztyv035s2.dexie.cloud';

/** Tablas de negocio: todo lo que se comparte en el realm FreeHell. */
export const BUSINESS_TABLES = [
  'garments', 'categories', 'sales', 'jarMovements',
  'orders', 'expenses', 'expenseCategories', 'loans',
];

export const db = new Dexie('freehell', { addons: [dexieCloud] });

db.version(1).stores({
  garments: 'id, categoryId, name, updatedAt',
  categories: 'id, name',
  sales: 'id, date, seller',
  jarMovements: 'id, jar, date, refId',
  settings: 'key',
  orders: 'id, date, status, supplier',
  expenses: 'id, date, kind, categoryId',
  expenseCategories: 'id, name, kind',
  loans: 'id, firstDue',
});

// Versión 2 (sincronización): se agregan las tablas de control de acceso de
// Dexie Cloud, los ajustes compartidos y los metadatos locales. No se cambia
// ninguna clave primaria existente: los ids ya son strings únicos entre
// dispositivos (prefijo + tiempo + azar, o deterministas para la siembra).
db.version(2).stores({
  garments: 'id, categoryId, name, updatedAt',
  categories: 'id, name',
  sales: 'id, date, seller',
  jarMovements: 'id, jar, date, refId',
  // Ajustes viejos (pre-sincronización): quedan locales, no se sincronizan.
  // Al crear el realm se copian a sharedSettings y esta tabla se vacía.
  settings: 'key',
  orders: 'id, date, status, supplier',
  expenses: 'id, date, kind, categoryId',
  expenseCategories: 'id, name, kind',
  loans: 'id, firstDue',
  // Control de acceso Dexie Cloud (nombres y claves exactos según docs).
  realms: '@realmId',
  members: '@id, realmId, email, [realmId+email]',
  roles: '[realmId+name]',
  // Ajustes compartidos (comisiones, saldos iniciales, marca del círculo):
  // id determinista setting_<clave> para que Axel y Mel no dupliquen filas.
  sharedSettings: 'id, key',
  // Metadatos de este celular (realm activo, asociación email→nombre):
  // local, nunca se sincroniza.
  localMeta: 'key',
});

db.cloud.configure({
  databaseUrl: CLOUD_URL,
  // La app muestra su propia pantalla de inicio de sesión y bloquea el uso
  // hasta entrar y tener el realm listo; requireAuth:false permite leer los
  // datos locales previos para respaldarlos/migrarlos sin mezclarlos antes
  // de tiempo con la nube.
  requireAuth: false,
  customLoginGui: true,
  nameSuffix: false,
  unsyncedTables: ['settings', 'localMeta'],
});

/* ---------------- Realm activo y hooks de creación ---------------- */
// El realm activo se espeja en localStorage SOLO como pista para los hooks
// síncronos. Nunca alcanza para habilitar la app: js/app.js lo limpia al
// cambiar de cuenta y vuelve a verificar membresía aceptada en cada login.
let activeRealmId = null;
let activeSyncUserId = null;
try { activeRealmId = localStorage.getItem('freehell-realm-id') || null; } catch { /* sin storage */ }

export function getActiveRealmId() { return activeRealmId; }
export function setActiveRealmId(realmId) {
  activeRealmId = realmId || null;
  try {
    if (activeRealmId) localStorage.setItem('freehell-realm-id', activeRealmId);
    else localStorage.removeItem('freehell-realm-id');
  } catch { /* sin storage: queda en memoria */ }
}
export function getActiveSyncUserId() { return activeSyncUserId; }
export function setActiveSyncUserId(userId) {
  activeSyncUserId = userId || null;
}

// Toda fila de negocio nueva nace en el realm compartido verificado y con
// dueño = quien la creó. No se usa owner:null: el addon lo reemplaza en
// add/put, pero en modify/update puede viajar como cambio reservado y
// hacer que el servidor revierta toda la transacción. Con manage '*',
// Axel y Mel igual pueden editar/borrar lo cargado por el otro.
for (const tableName of [...BUSINESS_TABLES, 'sharedSettings']) {
  db[tableName].hook('creating', (primKey, obj) => {
    if (!activeRealmId || obj.demo) return;
    if (!obj.realmId) obj.realmId = activeRealmId;
    if ((obj.owner === undefined || obj.owner === null) && activeSyncUserId) {
      obj.owner = activeSyncUserId;
    }
  });
  db[tableName].hook('updating', (modifications) => {
    if (!activeRealmId) return;
    const patch = {};
    // put() de una prenda editada puede venir sin realmId: se conserva el
    // realm verificado en vez de dejar que caiga al realm privado.
    if (modifications.realmId === undefined) patch.realmId = activeRealmId;
    if (modifications.owner === null && activeSyncUserId) patch.owner = activeSyncUserId;
    return patch;
  });
}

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

function mergeSettings(stored) {
  return {
    commissions: { ...DEFAULT_SETTINGS.commissions, ...(stored.commissions || {}) },
    initialBalances: { ...DEFAULT_SETTINGS.initialBalances, ...(stored.initialBalances || {}) },
    ringGoalFloor: stored.ringGoalFloor ?? DEFAULT_SETTINGS.ringGoalFloor,
  };
}

/** Ajustes efectivos: compartidos si ya existen; si no, los locales viejos. */
export async function getSettings(realmId = activeRealmId) {
  const allShared = await db.sharedSettings.toArray();
  const shared = realmId
    ? allShared.filter((r) => r.realmId === realmId)
    : allShared;
  if (shared.length) {
    return mergeSettings(Object.fromEntries(shared.map((r) => [r.key, r.value])));
  }
  const rows = await db.settings.toArray();
  return mergeSettings(Object.fromEntries(rows.map((r) => [r.key, r.value])));
}

export async function saveSetting(key, value) {
  if (activeRealmId) {
    await db.sharedSettings.put({
      id: `setting_${key}`, key, value, realmId: activeRealmId,
      ...(activeSyncUserId ? { owner: activeSyncUserId } : {}),
    });
  } else {
    await db.settings.put({ key, value });
  }
}

/** Filas de ajustes compartidos a partir de valores (para migración/siembra). */
export function sharedSettingRows(values, realmId, owner = activeSyncUserId) {
  const merged = mergeSettings(values || {});
  return Object.entries(merged).map(([key, value]) => ({
    id: `setting_${key}`, key, value, realmId,
    ...(owner ? { owner } : {}),
  }));
}

/**
 * Siembra local pre-sincronización. SOLO para importar un respaldo viejo sin
 * sesión o datos locales previos: en un celular nuevo no se siembra nada
 * hasta tener el realm, para no duplicar categorías/ajustes al aceptar la
 * invitación (los datos compartidos bajan de la nube).
 */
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
  if ((await db.settings.count()) === 0 && (await db.sharedSettings.count()) === 0) {
    await db.settings.bulkAdd([
      { key: 'commissions', value: { ...DEFAULT_SETTINGS.commissions } },
      { key: 'initialBalances', value: { ...DEFAULT_SETTINGS.initialBalances } },
      { key: 'ringGoalFloor', value: DEFAULT_SETTINGS.ringGoalFloor },
    ]);
  }
}

/** Siembra categorías/ajustes dentro del realm si todavía no existen. */
export async function seedSharedIfEmpty(realmId, owner = activeSyncUserId) {
  // Completar por id determinista dentro de ESTE realm. Si el id existe en
  // otro realm local, js/app.js decide si moverlo; acá no se pisa nada.
  const own = owner ? { owner } : {};
  const cats = await db.categories.toArray();
  const catIds = new Set(cats.filter((c) => c.realmId === realmId).map((c) => c.id));
  const existingCatIds = new Set(cats.map((c) => c.id));
  const missingCats = INITIAL_CATEGORIES
    .map((name, i) => ({ id: `cat_${i}`, name, sort: i, realmId, ...own }))
    .filter((c) => !catIds.has(c.id) && !existingCatIds.has(c.id));
  if (missingCats.length) await db.categories.bulkAdd(missingCats);

  const ecats = await db.expenseCategories.toArray();
  const ecatIds = new Set(ecats.filter((c) => c.realmId === realmId).map((c) => c.id));
  const existingEcatIds = new Set(ecats.map((c) => c.id));
  const missingEcats = INITIAL_EXPENSE_CATEGORIES
    .map((c, i) => ({ id: `ecat_${i}`, ...c, realmId, ...own }))
    .filter((c) => !ecatIds.has(c.id) && !existingEcatIds.has(c.id));
  if (missingEcats.length) await db.expenseCategories.bulkAdd(missingEcats);

  const shared = await db.sharedSettings.toArray();
  if (!shared.some((r) => r.realmId === realmId)) {
    const old = await db.settings.toArray();
    const values = Object.fromEntries(old.map((r) => [r.key, r.value]));
    const rows = sharedSettingRows(values, realmId, owner)
      .filter((r) => !shared.some((x) => x.id === r.id));
    if (rows.length) await db.sharedSettings.bulkAdd(rows);
  }
}

/* ---------------- Metadatos locales (no sincronizan) ---------------- */
export async function getLocalMeta(key, fallback = null) {
  const row = await db.localMeta.get(key);
  return row ? row.value : fallback;
}
export async function setLocalMeta(key, value) {
  if (value === null || value === undefined) await db.localMeta.delete(key);
  else await db.localMeta.put({ key, value });
}

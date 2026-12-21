// FreeHell — utilidades compartidas

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

/** $37.000 — pesos sin decimales. */
export function money(n) {
  const v = Math.round(Number(n) || 0);
  return (v < 0 ? '−$' : '$') + Math.abs(v).toLocaleString('es-AR');
}

/** Lee un input de monto: acepta 37000, 37.000, $37.000, 37,5 */
export function parseMoney(str) {
  if (typeof str === 'number') return str;
  const clean = String(str ?? '').replace(/[^0-9.,-]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');
  const v = parseFloat(clean);
  return Number.isFinite(v) ? v : 0;
}

export const todayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const monthKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

/** Lunes de la semana de una fecha (semana calendario lun–dom). */
export function weekStart(d = new Date()) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const dow = (x.getDay() + 6) % 7; // lunes = 0
  x.setDate(x.getDate() - dow);
  return x;
}

export function fmtDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString('es-AR', { day: 'numeric', month: 'short' });
}
export function fmtDateTime(iso) {
  const d = new Date(iso);
  return `${d.toLocaleDateString('es-AR', { day: 'numeric', month: 'short' })} · ${d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}`;
}

export const totalQty = (g) => (g.sizes || []).reduce((a, s) => a + (Number(s.qty) || 0), 0);

/** "90 ×2 · 95" — sin sufijo cuando hay 1; talles agotados no se muestran. */
export function sizesLabel(g) {
  return (g.sizes || []).filter((s) => s.qty > 0)
    .map((s) => (s.qty > 1 ? `${s.size} ×${s.qty}` : `${s.size}`)).join(' · ');
}

export function stockState(g) {
  const q = totalQty(g);
  if (q === 0) return { id: 'sin', label: 'Sin stock' };
  if (q <= 2) return { id: 'poco', label: 'Poco stock' };
  return { id: 'ok', label: 'Disponible' };
}

/** Cuánto cobrar para recibir `net` con comisión pct: net / (1 − pct/100). */
export function grossUp(net, pct) {
  if (!pct) return Math.round(net);
  return Math.round(net / (1 - pct / 100));
}

/**
 * Comprime una foto antes de guardarla: máx 900px de lado, JPEG 0.82.
 * Devuelve Blob. Si algo falla, tira error visible (nunca silencioso).
 */
export async function compressPhoto(file) {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) throw new Error('No se pudo abrir esa imagen. Probá con otra foto.');
  const MAX = 900;
  const scale = Math.min(1, MAX / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  canvas.getContext('2d').drawImage(bitmap, 0, 0, w, h);
  bitmap.close?.();
  const blob = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', 0.82));
  if (!blob) throw new Error('No se pudo procesar la foto. Probá de nuevo.');
  return blob;
}

const objectUrls = new Map();
/** URL temporal para mostrar un Blob guardado (se reutiliza por id). */
export function blobUrl(id, blob) {
  if (!blob) return null;
  if (!objectUrls.has(id)) objectUrls.set(id, URL.createObjectURL(blob));
  return objectUrls.get(id);
}
export function forgetBlobUrl(id) {
  const u = objectUrls.get(id);
  if (u) { URL.revokeObjectURL(u); objectUrls.delete(id); }
}

export function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] || '');
    r.onerror = () => reject(new Error('No se pudo leer un archivo del respaldo.'));
    r.readAsDataURL(blob);
  });
}
export function base64ToBlob(b64, type = 'image/jpeg') {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type });
}

export function download(filename, blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

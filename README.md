# FreeHell — app web (fase 2)

App web instalable (PWA) para FreeHell: stock, ventas y balance.
Vanilla HTML/CSS/JS + Dexie (IndexedDB), igual que trading-journal.

## Qué funciona en esta fase

- **Inicio**: círculo de artículos vendidos del mes (marca 100, sube al máximo
  histórico), total vendido y ganancia neta del mes, ventas hoy/semana,
  catálogo disponibles/sin stock, saldos de frascos y últimas ventas.
  Menú lateral al tocar **FreeHell** (Frascos, Préstamos, Gastos, Calculadora,
  Exportar) y tema claro/oscuro guardado en cada celular.
- **Catálogo**: lista por modelo+color, buscador, categorías (crear/editar/
  borrar; al borrar, las prendas quedan sin categoría), filtro por talle,
  solo disponibles, foto comprimida, talles con cantidades, etiquetas
  Disponible / Poco stock / Sin stock, detalle con +/− por talle.
- **Vender**: carrito multiprenda, precio editable, regalito $0, pago dividido,
  seña con saldo, clienta opcional, comisiones con gross-up (Go Cuotas 12%,
  MP débito 14%, MP crédito 16%, Naranja X 12%, editables), mini calculadora
  de vuelto al tocar Efectivo, descuento de stock, movimientos de frasco y
  deshacer venta.
- **Mercadería**: pedidos a proveedores (existentes o nuevos), prendas del
  catálogo o nuevas creadas ahí, envío que suma solo al total, factura
  guardada y descargable, pedido pendiente hasta recibirlo (al recibir se
  definen talles/colores reales y recién ahí entra el stock; el último costo
  queda para todas las unidades). Sin "quién lo cargó".
- **Gastos**: negocio vs personales/retiros, categorías administrables,
  filtros, editar/borrar corrige el frasco, aviso de monotributo desde el 15
  hasta marcarlo pagado.
- **Préstamos**: cuotas ya pagadas para préstamos activos, detalle cuota por
  cuota, marcar pagada desde un frasco, avisos de vencimiento (2 días, 1 día,
  hoy) dentro de la app.
- **Frascos**: Mercado Pago, Efectivo, Go Cuotas (acredita a Mercado Pago a
  los 24 días con aviso), Préstamos, Mel y Axel automáticos (debe a FreeHell /
  FreeHell le debe) con movimientos manuales y saldar; historial por frasco y
  transferencias entre frascos.
- **Resumen**: semana/mes/6 meses/año, resultado del negocio (resta gastos,
  envíos e interés de préstamos), inversión por recuperar, valor del stock,
  gráfico ventas/ganancia, rankings y exportar/compartir el resumen.
- **Calculadora** de comisiones y **Exportar**: respaldo JSON completo
  descargable e importable, saldos iniciales de frascos y datos de prueba
  cargables/borrables sin tocar los reales.

## Qué viene después

**Sincronización entre los dos celulares con Dexie Cloud** (base separada de
FreeHell; `js/db.js` ya está preparado, no tocar la base del trading-journal)
y notificaciones push reales. Por ahora los avisos (monotributo, cuotas,
Go Cuotas acreditado) se ven dentro de la app al abrirla.

> En esta fase los datos viven **en cada celular por separado**. Descargá un
> respaldo desde el menú Exportar cada tanto.

## Probarla en la compu

Desde la carpeta del proyecto:

```bash
python3 -m http.server 8000
```

y abrir <http://localhost:8000>. (Hace falta servirla por HTTP: abrir el
`index.html` como archivo no funciona por los módulos JS.)

## Publicarla e instalarla en el iPhone

1. Crear un repo en GitHub (por ejemplo `freehell-app`) y subir estos archivos.
2. En el repo: **Settings → Pages → Branch: main / (root)** y guardar.
3. Esperar un minuto y abrir la URL de GitHub Pages en **Safari** del iPhone.
4. Botón **Compartir → Agregar a pantalla de inicio**. Queda como una app más.
5. Repetir en el celular de Mel.

## Actualizar la app

Al publicar cambios, subir la versión de caché en `sw.js`
(`freehell-v1` → `freehell-v2`, etc.) para que los celulares tomen lo nuevo.

## Estructura

```
index.html            pantalla única (SPA)
css/styles.css        estilos, bordó #872840, claro/oscuro
js/db.js              Dexie: tablas, categorías iniciales, comisiones
js/utils.js           formato $, fechas, compresión de fotos, respaldo
js/app.js             vistas y lógica de todas las secciones
manifest.webmanifest  datos de instalación PWA
sw.js                 service worker (caché versionada)
icons/                íconos de la app
```

Importante: los imports de Dexie desde esm.sh están **pineados con versión**
(`dexie@^4.4.5?target=es2022`). No pasar a imports sin versión: en
trading-journal eso rompió la app por copias duplicadas del módulo.

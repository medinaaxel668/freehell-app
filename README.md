# FreeHell — app web (sincronización Axel/Mel)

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
- **Mercadería en dos partes**, con apartados **Pedidos pendientes** y
  **Pedidos recibidos** (historial). Parte 1: cargar el pedido pendiente con
  proveedor, fecha, monto, envío (suma solo al total), empresa (Correo
  Argentino/Andreani/otro), número de seguimiento opcional (se puede cargar
  después; a los 5 días hábiles avisa que puede haber llegado), frasco de
  pago y artículos por paquete: imagen opcional, categoría (elegir o agregar),
  unidades media docena/docena/otro, nombre opcional y valor del paquete, del
  que sale el costo individual (valor ÷ unidades, por artículo). Sin talles,
  colores, precio de venta ni factura todavía, y el stock no entra.
  Parte 2: tocar el pendiente → **Recibido** → artículo por artículo se cargan
  las unidades que llegaron (color, talle, foto opcional), con precio de venta
  sugerido costo ×2 editable; queda en el Catálogo una tarjeta por
  modelo+color con sus talles (si la tarjeta ya existe, se suman los talles y
  el último costo queda para todas las unidades). Se puede salir y retomar.
  Al final, antes de finalizar, se puede cargar la factura (guardada y
  descargable) y el pedido pasa a Pedidos recibidos. Sin "quién lo cargó".
  Los pedidos cargados con el formato anterior siguen visibles en el historial.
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
  envíos e interés de préstamos), **balance del negocio** (total invertido =
  todo el stock de hoy, con botoncito a precio de costo o de catálogo; dinero
  líquido = Mercado Pago + Efectivo + Go Cuotas por cobrar; total con
  botoncito para descontar o no la deuda de préstamos), valor del stock,
  gráfico ventas/ganancia, gráfico mensual de gastos, rankings y
  exportar/compartir el resumen.
- **Calculadora** de comisiones y **Exportar**: respaldo JSON completo
  descargable e importable y saldos iniciales de frascos. Los datos de prueba
  quedan bloqueados con la sincronización activa para que nunca se mezclen
  con los reales compartidos (solo se pueden borrar si quedaron de antes).
- **Sincronización Axel/Mel (Dexie Cloud)**: base separada de FreeHell
  (`ztyv035s2.dexie.cloud`, no tocar las bases del trading-journal) y un
  único espacio compartido (realm) con acceso completo para ambos
  (`manage '*'`). Axel entra con su email personal y es el dueño; Mel entra
  con el email invitado y acepta la invitación. Nadie puede cargar por tener
  un realm guardado en el navegador: la app verifica membresía aceptada
  contra el servidor antes de habilitarse, no hereda cuenta/espacio al
  cambiar de usuario y Mel sin invitación queda esperando. Si el espacio o
  la membresía de Axel quedaron mal formados, se autoreparan por etapas
  confirmando cada paso con la nube. Fotos y facturas sincronizan como
  blobs. Sin conexión, una vez verificada la membresía, la app sigue
  funcionando y sincroniza al volver internet; el estado y el detalle de
  errores se ven en Inicio y en **Cuenta y sincronización**. Una prenda que
  la nube no confirma queda en copia local de recuperación, no desaparece
  en silencio.

## Primer uso sincronizado / reparación

1. **Axel primero**, en el dispositivo donde creó el espacio: abrir la app
   actualizada e iniciar sesión con `medina.axel668@gmail.com`. Si el
   espacio/membresía estaban mal, la app los autorepara y confirma contra
   el servidor; esperar a ver Inicio con **Sincronizado**.
2. En **Cuenta y sincronización → Invitar a Mel**, enviar la invitación a
   `freehell.ok@gmail.com` y esperar el mensaje de invitación verificada.
3. **Mel** (compu o celular): si estaba adentro sin invitación, cerrar
   sesión, volver a entrar con `freehell.ok@gmail.com`, **Aceptar** la
   invitación y esperar la descarga hasta ver Inicio sincronizado.
4. Prueba: Axel carga una prenda de prueba y Mel la ve; Mel carga otra y
   Axel la ve; después borrar ambas desde cualquiera y confirmar que
   desaparecen del otro lado.

## Qué viene después

**Notificaciones push reales** (requieren un servidor que las envíe). Por
ahora los avisos (monotributo, cuotas, Go Cuotas acreditado, pedido por
llegar) se ven dentro de la app al abrirla.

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
(`dexie@^4.4.5?target=es2022` + `dexie-cloud-addon@4.4.15`). No pasar a imports sin versión: en
trading-journal eso rompió la app por copias duplicadas del módulo.

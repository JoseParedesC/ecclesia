# Changelog

## 1.7.0

- Navegación: el menú y la barra superior quedan fijos; en Ingresos, Egresos y reportes de ingresos/egresos solo se desplaza la tabla (encabezados de columna fijos, paginación y totales siempre visibles).
- Ingresos: el reporte muestra Fecha, Tipo, Categoría, Responsable y Valor; el listado ya no muestra la descripción.
- Consecutivo de comprobantes: opción «Desde el primer ingreso» para renumerar todos los ingresos sin buscar la fecha.
- Maestros: los valores sugeridos se ven en la tabla y se definen juntos con «Definir valores».
- Corregido: no se podía definir el valor de los tipos con monto fijo.
- UX y accesibilidad: contraste del tema claro, foco en diálogos, teclado en pestañas, salto al contenido, estado de carga en listados, foco en el primer error y tabla de movimientos de 6 columnas.

## 1.6.0

### Nuevo
- Maestro **Forma de pago** (Configuración → Maestros → Formas de pago), común a ingresos y egresos. Valores iniciales: Efectivo, Transferencia bancaria, Consignación, Tarjeta y Cheque.
- El formulario de ingresos y egresos pide la forma de pago (obligatoria); el listado y el detalle la muestran.
- API: `/payment-methods`. `POST` y `PATCH` de `/incomes` y `/expenses` exigen `paymentMethodId`.

### Notas de actualización
- La migración corre sola. Los registros anteriores quedan sin forma de pago y se pide al editarlos.
- Despliega backend y frontend juntos.

## 1.5.1

### Nuevo
- Componente `ReceiptNumbering` (Parroquia → «Consecutivo de comprobantes»): define el consecutivo inicial; si ya hay ingresos pide la fecha desde la que se actualizan, muestra un resumen (cuántos, rango actual y nuevo, cuántos en períodos cerrados) y exige confirmar antes de renumerar.

### Mejorado
- **Responsive**: encabezados de página, filtros y botones se adaptan al ancho; la paginación se compacta en móvil; las pestañas hacen scroll horizontal; los modales aprovechan mejor la pantalla.
- **Ingresos y egresos** se muestran como tarjetas en móvil (tabla desde `md`).
- **Columna de acciones fija** a la derecha (`ThActions`/`TdActions`) en Ingresos/Egresos, Usuarios, Períodos y Valores sugeridos.

### Cambiado
- `api.ts`: `send` acepta `PUT`.

## 1.5.0

### Nuevo
- **Consecutivo de comprobantes configurable** (Parroquia → «Consecutivo de comprobantes», solo sacerdote y administrador). Se define el consecutivo inicial; el siguiente comprobante es el mayor entre ese inicial y el último emitido + 1.
- Si ya existen ingresos, se pide la **fecha desde la que se actualizan** y, antes de renumerar, un resumen para **confirmar** (cuántos ingresos, de qué rango a qué rango, cuántos en períodos cerrados). Los anteriores a la fecha conservan su número; el inicial debe superar el último de ellos.
- API: `GET /receipts/settings`, `POST /receipts/preview`, `PUT /receipts/settings` (exige `confirm: true` si hay ingresos que renumerar).

### Cambiado
- El número del comprobante deja de ser el `id` de la base de datos: ahora es `incomes.receipt_no` (índice único). La migración conserva los números actuales (receipt_no = id).

## 1.4.3

### Mejorado
- **Ingresos y egresos**: la descripción se acorta a 2 líneas en la tabla; el botón del ojo (y «Ver completo» en descripciones largas) abre un modal con todo el detalle del registro, incluida la descripción completa, con opción de imprimir.
- **Paginación** en el listado (10/25/50/100 filas, anterior/siguiente y números de página). El total del período sigue sumando todos los registros, no solo los de la página.
- Nuevos componentes reutilizables `Modal` y `Pagination` en `components/ui`.

## 1.4.2

### Cambiado
- **Comprobante de estipendio rediseñado** según el modelo entregado (imagen): encabezado con logo circular, nombre de la parroquia, «Comprobante de estipendio», dirección y contacto, y número `EST-000000` en recuadro; bloque «Responsable / Cliente» con iconos (nombre, identificación, teléfono, dirección, fecha de registro); bloque con tipo de estipendio, fecha en que se realizará y «Mención o petición» resaltada; pie con «Registrado por … | fecha y hora», línea «Recibido por» y recuadro «Valor recibido».
- Sigue ocupando como máximo media hoja carta (dos por hoja) y se imprime con colores en el listado de ingresos y en el reporte de estipendios (mismo componente `StipendReceipt`).

## 1.2.0

### Agregado
- **Comprobante de estipendio**: formato de impresión propio de los ingresos de categoría Estipendio, con la información de la parroquia (logo, nombre, dirección, contacto) y de la intención (tipo, fecha de registro, fecha de realización, mención o petición, responsable, identificación, dirección, teléfono, correo, valor, quién lo registró y espacio para «Recibido por»). Ocupa **como máximo media hoja carta**: al imprimir varios salen dos por hoja, con guía de corte.
- Botón **Imprimir** en cada estipendio del listado de ingresos (también en períodos cerrados).
- El **reporte de estipendios** del reporteador usa ese mismo formato: un comprobante por estipendio; «Imprimir» saca todos los del filtro. Es el mismo componente (`StipendReceipt`) y el mismo mecanismo de impresión (`printStipendReceipts`) en ambos lugares.
- `GET /api/reports/stipends`, `GET /api/incomes` y `GET /api/incomes/:id` devuelven además `createdAt` y `registeredBy`; el reporte trae responsable, dirección, identificación, teléfono y correo.

### Cambiado
- **Ingresos: la fecha de registro es la fecha actual y no es editable.** El backend la fija al crear (zona horaria `APP_TIMEZONE`, por defecto `America/Bogota`) y la conserva al editar; ignora cualquier fecha enviada. La **fecha en que se realizará la intención** sigue siendo editable. Los egresos mantienen su fecha editable.
- La impresión de comprobantes usa hoja carta (`@page`) solo mientras se imprimen; el resto de los reportes conserva su tamaño.

### Notas de actualización
- Sin cambios de esquema. Opcional: definir `APP_TIMEZONE` en el backend (ver `.env.example`).
- Despliega backend y frontend juntos (el formulario de ingresos ya no envía `date`).

## 1.1.0

### Cambiado
- La categoría de ingreso **Intención** pasa a llamarse **Estipendio** (código `ESTIPENDIO`). La migración corre sola al arrancar el backend, conserva los ids (tipos y movimientos existentes quedan intactos) y renombra el tipo de ejemplo «Intención de misa» a «Estipendio de misa» solo si no fue modificado.
- Reportes, resumen y consolidado hablan de **Estipendios**. El endpoint `GET /api/reports/intentions` ahora es `GET /api/reports/stipends`; el total del resumen pasa de `intencion` a `estipendio`.
- Los montos se muestran con el símbolo `$` y separadores de miles; los centavos solo aparecen si existen.

### Agregado
- **Valor sugerido** para los tipos de la categoría Estipendio (`income_types.default_amount`): se configura en Maestros → Ingresos y se propone como monto al crear un ingreso de ese tipo (se puede modificar). Endpoint `PATCH /api/income-types/:id/default-amount`.
- Campo de valor `MoneyInput`: símbolo `$`, miles con punto, coma decimal (el punto del teclado numérico también cuenta como decimal), alineado a la derecha.
- La versión de la aplicación aparece en la barra lateral.

### Notas de actualización
- No requiere pasos manuales: al desplegar el backend, el esquema se actualiza solo (`AUTO_MIGRATE`). Despliega backend y frontend juntos (cambió una ruta y un campo del API).

## 1.0.0
- Versión base: períodos, ingresos y egresos con datos del responsable, maestros, usuarios por rol, reportes imprimibles, manual de usuario y datos de la parroquia.


## v1.3 — cierre de categorías configurables

- Formularios de ingresos/egresos respetan valor sugerido, valor fijo y fecha configurable.
- Panel de valores sugeridos generalizado para ingresos y egresos.
- Reportes y consolidado usan fecha asociada para ambos tipos de movimiento, marcan valores fijos y agrupan categorías dinámicamente.
- Campo de fecha renombrado a `event_date` / `eventDate` con migración de datos existentes.
- Al hacer obligatoria una fecha, se informa el número de movimientos históricos que no tienen fecha.

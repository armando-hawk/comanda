# Comanda · Gestión de restaurante

Aplicación de gestión operativa para un restaurante pequeño usando React con JSX, Vite, Express y SQLite. La interfaz está completamente en español, mantiene el sistema visual indigo existente y consume la API autenticada del servidor.

## Requisitos

- Node.js 20 o superior
- npm 10 o superior
- `argon2` 0.45.2; en Windows se requiere una instalación de npm capaz de usar su binario precompilado o las herramientas nativas de compilación indicadas por npm.

## Instalación y ejecución

```bash
npm install
npm run db:init
$env:SEED_ADMIN_PASSWORD='elige-una-clave-local-de-12-caracteres-o-mas'; npm run db:seed
npm run server
npm run dev
```

En desarrollo, Vite sirve el frontend en `http://localhost:5173` y Express sirve la API en `http://localhost:3000`. Ejecuta `npm run server` y `npm run dev` en terminales separadas.

La base se crea en `server/data/comanda.sqlite`, que está excluida de Git. `npm run db:init` aplica migraciones idempotentes; `npm run db:seed` sólo agrega datos iniciales cuando no existen usuarios y requiere `SEED_ADMIN_PASSWORD`. El servidor normal no ejecuta seed ni borra datos. La dependencia `argon2` usa una implementación mantenida y no implementa criptografía dentro del proyecto.

Abre la URL local que muestre Vite, normalmente `http://localhost:5173`.

Para recuperar la cuenta existente `admin@comanda.local` en desarrollo, ejecuta `npm run admin:reset-password` y escribe el correo, una contraseña de 12 a 1024 caracteres y su confirmación cuando el comando lo solicite. El comando usa el mismo `SQLITE_FILE` que el servidor, guarda Argon2id, invalida las sesiones de esa cuenta, no crea usuarios duplicados y no debe ejecutarse contra una base de producción.

```bash
npm test       # pruebas frontend y backend
npm run build  # compilación de producción
```

## Exportación administrativa a PDF

Desde **Administración**, una cuenta con rol **Administrador** puede usar **Exportar datos a PDF**. El servidor genera el archivo en ese momento a partir de SQLite y descarga `comanda-reporte-datos-YYYY-MM-DD.pdf`. El reporte incluye usuarios (sin correos ni credenciales), catálogo, inventario con el stock calculado en su unidad base, recetas, pedidos, pagos, turnos y movimientos históricos.

La ruta es `GET /api/reports/database.pdf` y requiere la sesión autenticada de administrador. Responde con `application/pdf`, `Cache-Control: no-store` y no crea archivos públicos en el servidor. Cajero, cocina y sesiones anónimas reciben un rechazo de autorización. La generación es de sólo lectura; no reinicia, resembra ni cambia la base.

Para una comprobación manual en PowerShell, inicia `npm run server`, inicia sesión en `http://localhost:5173`, abre **Administración** y pulsa el botón. La prueba HTTP equivalente requiere reutilizar la cookie de sesión; no debe copiarse una contraseña ni un token a scripts versionados.

## Flujo de demostración

1. Revisa o crea un producto en **Catálogo**.
2. Define sus ingredientes en **Recetas**.
3. Registra una entrada en **Inventario** si hace falta.
4. Crea una orden desde **Caja y pedidos**.
5. Confírmala para descontar el consumo una sola vez y enviarla a **Cocina**.
6. Cambia el estado a listo, registra un pago simulado y cierra la orden.
7. Consulta los movimientos generados en **Inventario**.

### Operación V1.3

- Cocina entra directamente a **Cocina** y no puede abrir **Resumen/Dashboard**; sus datos iniciales sólo incluyen lo necesario para la cola y Recetas.
- Los descuentos nuevos se capturan como porcentaje de 0 a 100 y se muestran junto con su equivalente monetario. Las órdenes antiguas conservan su descuento monetario en `discount_minor`.
- Las entradas pueden tener una fecha opcional `AAAA-MM-DD`. El consumo usa FEFO: lotes fechados más próximos, después lotes sin fecha por antigüedad; los lotes vencidos no se consumen.
- Un servicio idempotente expira lotes al iniciar Express, cada 15 minutos y antes de operaciones sensibles. Registra movimientos de salida con motivo de expiración y nunca borra movimientos históricos.
- Una orden en estado **listo** se considera despachada: no permite modificación ni cancelación. La confirmación sigue siendo transaccional e idempotente.

La aplicación usa React Router con `HashRouter` (`#/caja`, `#/cocina`, etc.) para cambiar de módulo sin recargar. El navegador conserva historial, back/forward y una ruta desconocida vuelve al dashboard.

## Arquitectura

- `src/main.jsx`: punto de entrada React y montaje de `HashRouter`.
- `src/app/App.jsx`: rutas protegidas por rol y composición de módulos.
- `src/app/AppContext.jsx`: sesión, datos operativos y acciones disponibles para React.
- `src/app/apiStore.js`: adaptador API autenticado que normaliza respuestas para el contexto React.
- `src/components/`: shell, modal, iconos y controles visuales reutilizables.
- `src/pages/`: páginas React por módulo.
- `src/services/api.js`: cliente frontend de la API Express.
- `server/`: API, sesiones, autorización, servicios de negocio, migraciones y seed explícito.
- `server/services/reportPdf.js`: extracción de datos SQLite y generación paginada del reporte PDF administrativo.
- `server/services/inventoryService.js`: stock en unidad base, stock utilizable, asignación FEFO y movimientos enlazados a lotes.
- `server/services/expirationService.js`: caducidad automática idempotente y scheduler de startup.
- `server/db/`: SQLite, esquema versionado y acceso a datos.
- `src/utils/`: conversiones, consumo, inventario y formato, sin dependencias de UI.
- `src/styles/`: variables CSS, responsive layout y estados visuales.

Las páginas usan JSX controlado, formularios accesibles y componentes compartidos. Los iconos se mantienen como rutas SVG estáticas; no se descargan recursos externos ni se usa `innerHTML` con datos del usuario.

## Persistencia y política de inventario

Los datos operativos se almacenan en SQLite detrás de la API. LocalStorage se reserva para preferencias visuales no sensibles. La confirmación de una orden valida recetas y stock dentro de una transacción, crea movimientos de salida una sola vez y conserva el snapshot de receta de la orden. El error de inventario insuficiente incluye el producto, la cantidad solicitada, el máximo preparable y el insumo limitante.

La confirmación de una orden calcula y agrupa los ingredientes de su receta, valida existencias y crea movimientos de salida una sola vez. Las unidades compatibles son kg/g, L/ml y pieza; no se convierten masa y volumen. Cocina sólo cambia estados. Cancelaciones y devoluciones requieren una política de auditoría para una fase posterior.

### Inventario V1.2/V1.3

En **Inventario**, Administración puede crear o editar artículos como **Ingrediente** o **Suministro**. La familia de medición define la unidad base: `g` para peso, `ml` para volumen y `pza` para conteo. Los artículos de conteo pueden mostrar etiquetas propias, por ejemplo **rebanadas**, sin cambiar la aritmética interna.

Cada artículo puede tener una presentación de compra opcional, como un saco de 25 kg, una botella de 900 ml o un paquete de 20 rebanadas. La equivalencia se valida y se guarda normalizada a la unidad base. Una entrada puede capturarse directamente en una unidad compatible o por número de presentaciones; el historial conserva el nombre, la equivalencia y las unidades recibidas. Las recetas siempre consumen cantidades reales, no presentaciones.

Los controles de cantidad suben y bajan de uno en uno. El personal todavía puede escribir decimales válidos para peso y volumen; las unidades de conteo y sus presentaciones sólo aceptan enteros. Los movimientos y el stock inicial se validan en el servidor, y un fallo en el stock inicial revierte la creación completa del artículo.

Las migraciones `005_v13_discounts.sql` y `006_v13_lot_allocations.sql` son aditivas. El porcentaje sólo se guarda para órdenes nuevas o editadas explícitamente; una orden legacy con `discount_percent` nulo continúa interpretándose con su importe histórico. `inventory_lots.remaining_quantity` y `inventory_movement_lots` agregan control FEFO sin reconstruir `inventory_movements`; el stock legacy sin lote se trata conservadoramente como no fechado.

Administración opera como superusuario operativo: puede crear pedidos sin turno y sus órdenes conservan `shift_id` nulo; los cajeros continúan requiriendo un turno activo. Administración también puede desactivar cuentas de cajero, cocina u otro administrador sin borrar su historial; el servidor invalida las sesiones de la cuenta desactivada y protege la última cuenta administrativa activa. Cocina consulta recetas en modo lectura y caja no solicita recetas durante el inicio de sesión del cajero.

## Estado de migración

La API SQLite, autenticación, autorización y servicios transaccionales están implementados y probados. Todas las pantallas operativas consumen el contexto React conectado al adaptador API; LocalStorage no contiene usuarios, pedidos, inventario, recetas, turnos ni configuración.

## Alcance

No incluye pasarelas de pago, facturación, proveedores avanzados, múltiples sucursales, PWA, modo offline, cancelaciones o devoluciones. La autenticación usa Argon2id para nuevas credenciales con `memoryCost=65536 KiB`, `timeCost=3`, `parallelism=1`, `hashLength=32` y `saltLength=16`. Los hashes bcrypt existentes se verifican durante una migración progresiva y se reemplazan por Argon2id sólo después de un login correcto; una contraseña bcrypt cuya longitud UTF-8 supera 72 bytes no se migra automáticamente porque bcrypt tiene ese límite efectivo y requiere un reset explícito. Argon2id genera hashes con salt único; esto es hashing de contraseñas, no cifrado de la base de datos.

El servidor limita los intentos fallidos de login por origen durante una ventana corta, responde con mensajes genéricos y no bloquea permanentemente cuentas. Las sesiones siguen siendo server-side en SQLite, con cookie HttpOnly/SameSite y `secure` en producción; el logout, CSRF y la autorización por rol permanecen activos. La autenticación incluida es para el servidor local/de desarrollo y debe desplegarse detrás de HTTPS con un `SESSION_SECRET` fuerte en producción.

Para respaldar la base local, detén el servidor y copia `server/data/comanda.sqlite` junto con sus archivos auxiliares `-wal`/`-shm` si existen. No se ejecuta una migración destructiva ni un seed automático al iniciar. Antes de un cambio de versión, conserva una copia restaurable; volver a una versión bcrypt-only después de que existan hashes Argon2id puede requerir restaurar una base compatible o ejecutar resets explícitos, porque una versión antigua no podrá verificar esos hashes.

La migración `003_inventory_item_metadata.sql` agrega etiquetas de conteo y metadatos de presentaciones con valores predeterminados compatibles. Antes de aplicarla a una base operativa, detén Express, realiza una copia consistente de `comanda.sqlite` y conserva también `comanda.sqlite-wal` y `comanda.sqlite-shm` si existen. La migración es versionada e idempotente; no reinicia, resembra ni modifica cantidades existentes.

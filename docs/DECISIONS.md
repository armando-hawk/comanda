# Decisiones técnicas

## Migración controlada a React

La interfaz se migró a React, React DOM y React Router con `HashRouter`, manteniendo Vite, Express, SQLite, la hoja CSS indigo y los servicios de negocio existentes. La migración elimina el runtime vanilla activo y conserva el adaptador API sólo como frontera de datos para React.

## Vite y ES Modules

Vite se mantiene como servidor y empaquetador. Las páginas se cargan como módulos ES y se organizan por responsabilidades; no se agregó un framework ni un sistema de componentes externo.

## Navegación hash

`HashRouter` ofrece navegación interna, historial y enlaces normales sin configuración adicional del servidor. Es suficiente para esta fase y evita cambios en Express.

## Persistencia temporal

No se usa LocalStorage para datos operativos. La sesión, usuarios, pedidos, inventario, recetas, turnos y configuración permanecen en la API Express y SQLite.

## Política de consumo

El inventario se descuenta al confirmar una orden, una sola vez. Enviar a cocina, marcar como listo o cerrar no genera otra salida. Las cancelaciones y devoluciones quedan para una fase con reglas de auditoría.

## Proxy de API en desarrollo

El frontend usa una URL relativa `/api` y Vite la envía al Express local. Así se evita un preflight CORS innecesario y se conservan las cookies HttpOnly y el token CSRF durante el login. La API no relaja CORS ni autenticación.

## Recuperación de administrador

`npm run admin:reset-password` actualiza únicamente una cuenta existente con rol `administrador`, usando el mismo archivo configurado por `SQLITE_FILE`. Solicita la nueva contraseña por entrada interactiva, exige 12 caracteres y no crea usuarios ni modifica otros datos.

## Permisos operativos y desactivación

El administrador es un superusuario operativo y no necesita turno para crear pedidos; la relación de turno queda nula para no inventar un turno administrativo. El cajero sí requiere un turno activo. Las cuentas se desactivan de forma lógica (`active = 0`) y se invalidan sus sesiones, sin borrar datos históricos ni permitir que el último administrador activo sea desactivado.
# Persistencia SQLite y autenticación

SQLite es la base definida para esta fase. Las migraciones son idempotentes y el seed sólo se ejecuta mediante un comando explícito. El archivo de runtime y las credenciales quedan fuera de Git.

La autenticación usa hashes Argon2id para nuevas credenciales, verifica bcrypt sólo como compatibilidad de migración progresiva, y mantiene sesiones server-side persistidas en SQLite, cookies HttpOnly/SameSite y autorización por rol en cada ruta protegida. La pantalla de acceso no guarda credenciales en LocalStorage. Argon2id es hashing, no cifrado de SQLite.

Los descuentos se almacenan en la orden para mostrar el total de caja, pero no participan en el cálculo de consumo de recetas.

## Artículos, unidades y presentaciones V1.2

Se conservan los tipos `Ingrediente` y `Suministro` en el mismo inventario. Cada artículo elige una familia: peso (`g`), volumen (`ml`) o unidades (`pza`). Las etiquetas como “rebanadas” y “tiras” son sólo presentación humana de la unidad de conteo específica del artículo; no se convierten entre artículos ni se inventan densidades.

Se permite una sola presentación de compra predeterminada por artículo. Su equivalencia se valida dentro de la familia y se normaliza a la unidad base. Los movimientos guardan el nombre, factor y número de presentaciones recibidas para conservar el significado histórico. La receta sigue expresando el consumo real y `confirmOrder` continúa siendo el único punto transaccional de deducción.

La migración de metadatos es aditiva y usa defaults compatibles. No se modifican cantidades, recetas, pedidos, usuarios ni movimientos existentes. La copia de seguridad operativa debe hacerse con Express detenido, copiando SQLite y sus archivos auxiliares antes de ejecutar la migración.
# Decisiones V1.3

- No se reconstruye `inventory_movements` para eliminar su unicidad histórica. La distribución FEFO se guarda en `inventory_movement_lots`.
- No se reinterpreta ningún descuento existente: sólo las órdenes con `discount_percent` no nulo se muestran como porcentuales.
- `listo` es el estado real de despacho de cocina en el esquema actual; por eso amendment/cancelación se bloquean desde ese estado.
- Un lote antiguo sin metadata completa no se inventa ni se convierte: se conserva como stock legacy no fechado y las unidades inválidas producen error controlado.
- La expiración no elimina registros ni crea usuarios ficticios; deja `created_by` nulo y un motivo explícito de sistema, preservando la FK de usuarios y el histórico.

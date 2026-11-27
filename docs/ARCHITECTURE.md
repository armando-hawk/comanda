# Arquitectura React

## Capas

- `src/main.jsx`: monta React, `HashRouter` y la hoja global.
- `src/app/App.jsx`: declara rutas, acceso por rol y composición del shell.
- `src/app/router.jsx`: rutas iniciales por rol y títulos de navegación.
- `src/app/AppContext.jsx`: expone sesión, datos operativos y acciones a las páginas.
- `src/app/apiStore.js`: adapta la API autenticada al estado consumido por React.
- `src/components/layout/AppShell.jsx`: sidebar, cabecera, footer, reloj, toast y navegación.
- `src/components/ui/`: iconos, modal, botones, encabezados y estados compartidos.
- `src/pages/`: páginas React independientes para cada módulo.
- `src/services/api.js`: cliente frontend de la API.
- `server/admin/resetPassword.js`: recuperación local explícita de la contraseña de un administrador existente.
- `server/`: Express, autenticación, autorización, servicios de dominio y rutas.
- `server/db/`: SQLite, migraciones, seed explícito y repositorios.
- `src/utils/`: funciones puras para unidades, consumo, inventario y formato.
- `src/utils/orders.js` y `src/utils/alerts.js`: reglas puras para caja, alertas, categorías y validación de recetas.

## Renderizado

Cada página usa JSX y hooks de React; el estado operativo se obtiene desde `AppContext`, que se suscribe a un adaptador API por instancia. El renderizado de la shell y las páginas se actualiza al cambiar la ruta o después de una mutación exitosa.

Los SVG de iconos están definidos como rutas estáticas en `src/ui/icons.js`; no se descargan recursos externos.

## Navegación

La aplicación utiliza `HashRouter`: `#/`, `#/caja`, `#/cocina`, `#/catalogo`, `#/inventario`, `#/recetas` y `#/administracion`. Los enlaces React admiten historial del navegador. La ruta raíz redirige al dashboard y las rutas desconocidas vuelven al dashboard.

## Estado y persistencia

`createApiStore()` devuelve un API pequeño con `subscribe`, `getState`, carga de sesión y acciones de dominio. `AppContext` lo conecta con `useSyncExternalStore`; cada actualización operacional se confirma en SQLite mediante Express. La interfaz no guarda datos operativos en LocalStorage.

## Flujo de inventario

SQLite es la fuente autorizada de datos operativos. El navegador nunca abre el archivo; todas las operaciones pasan por la API Express. La migración 001 define usuarios, roles, settings, turnos, catálogo, inventario, recetas, órdenes, pagos, historial de estados y solicitudes de reposición.

Las páginas React consumen `src/services/api.js` a través de `src/app/apiStore.js`. La cookie de sesión es HttpOnly y las mutaciones requieren el token CSRF cargado desde el servidor; el navegador no abre SQLite ni guarda datos operativos.

La autenticación centraliza hashing y verificación en `server/services/passwordService.js`. Las nuevas contraseñas usan Argon2id (`m=65536`, `t=3`, `p=1`, 32 bytes de hash y salt de 16 bytes); los hashes bcrypt existentes sólo se verifican como compatibilidad y se migran condicionalmente después de un login correcto. El servicio no trunca contraseñas: acepta de 12 a 1024 caracteres y evita migrar automáticamente credenciales bcrypt cuyo valor UTF-8 supera el límite efectivo de 72 bytes. El hash identifica el algoritmo, por lo que no se añadió una columna de algoritmo ni una migración de esquema.

En desarrollo, el cliente usa `/api` relativo y Vite proxifica esa ruta hacia Express en `http://localhost:3000`. Esto mantiene login, cookies y CSRF en el mismo origen del frontend. La recuperación de contraseña se ejecuta sólo mediante `npm run admin:reset-password`, usa Argon2id, invalida las sesiones del administrador actualizado y nunca recibe la contraseña como argumento. El login limita intentos fallidos por origen en memoria para reducir la presión de verificaciones costosas; no es un sistema distribuido de bloqueo permanente.

`confirmOrder` calcula el consumo con `calculateOrderConsumption`, agrupa ingredientes repetidos, valida el stock y crea salidas con `orderId`. `hasConsumptionBeenApplied` evita repetir una deducción aunque la orden se confirme más de una vez. Los estados de Cocina, el pago y el cierre no generan nuevas salidas.

La gestión de artículos pasa por `server/services/inventoryItems.js`, que centraliza familias de medición, unidades base, validación de etiquetas de conteo y equivalencias de compra. Peso usa `g`, volumen usa `ml` y conteo usa `pza`; las conversiones sólo ocurren dentro de la familia. Las presentaciones se normalizan antes de insertar el movimiento y sus datos históricos se guardan en `inventory_movements`, sin reinterpretar movimientos anteriores.

La migración 003 agrega `count_label_singular`, `count_label_plural`, `purchase_presentation_name` y `purchase_presentation_quantity` a los artículos, además de los metadatos históricos de presentación en movimientos. Los defaults mantienen operativos los artículos existentes. Antes de migrar una base operativa se debe detener el servidor y hacer una copia consistente del archivo SQLite y sus archivos WAL/SHM.

## Roles operativos

La carga inicial es consciente del rol: un cajero no solicita la ruta de recetas, que está reservada a administración y cocina. Administración puede crear órdenes sin turno; las órdenes guardan `shift_id = NULL`, mientras que un cajero conserva la validación de turno activo. La pantalla de Administración lista todos los roles y ofrece desactivación lógica; las sesiones asociadas se eliminan y las órdenes, pagos, recetas y movimientos históricos permanecen intactos.
# V1.3 — decisiones operativas

## Roles y Dashboard

El guard de React restringe `/dashboard` a `administrador` y `cajero`. Cocina aterriza en `/cocina`, no recibe el enlace Resumen y no solicita categorías, movimientos, turnos o recursos administrativos durante el arranque. La cola y Recetas siguen disponibles con sus permisos existentes.

## Descuentos

`orders.discount_minor` sigue siendo la fuente monetaria histórica. `orders.discount_percent` es nullable: `NULL` significa descuento legacy monetario; un valor, incluido cero, identifica una orden creada/editada con porcentaje. El servidor valida 0–100 y calcula el importe en centavos.

## Lotes y expiración

Las entradas con fecha crean un lote. `remaining_quantity` se actualiza dentro de la misma operación que el movimiento y `inventory_movement_lots` permite representar una salida FEFO repartida entre varios lotes sin modificar la restricción histórica de unicidad por orden/artículo. Lotes fechados se ordenan por caducidad, luego los no fechados por recepción. La expiración genera una salida automática por la cantidad restante, con `order_id` nulo y motivo auditable; repetir el proceso no genera duplicados.

Las operaciones que consumen stock usan el stock utilizable (excluye lotes vencidos), mientras el stock histórico agregado continúa disponible para auditoría. El scheduler captura errores y el middleware Express devuelve errores estructurados sin detener el proceso.

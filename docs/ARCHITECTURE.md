# Arquitectura vanilla

## Capas

- `src/main.js`: crea el store, inicia el router y monta la shell.
- `src/app/router.js`: mantiene la ruta en `location.hash`, escucha `hashchange` y resuelve rutas desconocidas.
- `src/app/apiStore.js`: encapsula el estado autenticado, las suscripciones y las acciones HTTP.
- `src/components/layout.js`: renderiza sidebar, cabecera, selector de vista, footer y toast.
- `src/components/ui.js` y `src/components/modal.js`: controles visuales reutilizables.
- `src/pages/`: funciones `Page(root, store)` independientes para cada módulo.
- `src/services/api.js`: cliente frontend de la API.
- `server/`: Express, autenticación, autorización, servicios de dominio y rutas.
- `server/db/`: SQLite, migraciones, seed explícito y repositorios.
- `src/utils/`: funciones puras para unidades, consumo, inventario y formato.
- `src/utils/orders.js` y `src/utils/alerts.js`: reglas puras para caja, alertas, categorías y validación de recetas.

## Renderizado

Cada página usa APIs DOM nativas (`createElement`, `append`, `textContent`) y registra sus propios listeners sobre nodos nuevos. El renderizado de la shell ocurre al cambiar la ruta o cuando el store emite una actualización. No hay JSX, Virtual DOM, React Context ni router externo.

Los SVG de iconos están definidos como rutas estáticas en `src/ui/icons.js`; no se descargan recursos externos.

## Navegación

La aplicación utiliza hash routing: `#/`, `#/caja`, `#/cocina`, `#/catalogo`, `#/inventario`, `#/recetas` y `#/administracion`. Los enlaces son elementos `<a>`, por lo que admiten historial del navegador. `currentRoute()` valida la ruta y usa `/` como fallback.

## Estado y persistencia

`createApiStore()` devuelve un API pequeño con `subscribe`, `getState`, carga de sesión y acciones de dominio. Cada actualización operacional se confirma en SQLite mediante Express; la interfaz sólo conserva preferencias visuales locales si se agregan en el futuro.

## Flujo de inventario

SQLite es la fuente autorizada de datos operativos. El navegador nunca abre el archivo; todas las operaciones pasan por la API Express. La migración 001 define usuarios, roles, settings, turnos, catálogo, inventario, recetas, órdenes, pagos, historial de estados y solicitudes de reposición.

Las páginas vanilla consumen `src/services/api.js` a través de `src/app/apiStore.js`. La cookie de sesión es HttpOnly y las mutaciones requieren el token CSRF cargado desde el servidor; el navegador no abre SQLite ni guarda datos operativos.

`confirmOrder` calcula el consumo con `calculateOrderConsumption`, agrupa ingredientes repetidos, valida el stock y crea salidas con `orderId`. `hasConsumptionBeenApplied` evita repetir una deducción aunque la orden se confirme más de una vez. Los estados de Cocina, el pago y el cierre no generan nuevas salidas.

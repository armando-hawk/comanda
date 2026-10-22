# Arquitectura vanilla

## Capas

- `src/main.js`: crea el store, inicia el router y monta la shell.
- `src/app/router.js`: mantiene la ruta en `location.hash`, escucha `hashchange` y resuelve rutas desconocidas.
- `src/app/store.js`: encapsula el estado, las suscripciones y las operaciones de negocio.
- `src/components/layout.js`: renderiza sidebar, cabecera, selector de vista, footer y toast.
- `src/components/ui.js` y `src/components/modal.js`: controles visuales reutilizables.
- `src/pages/`: funciones `Page(root, store)` independientes para cada módulo.
- `src/services/repository.js`: carga, guarda y restaura el estado temporal.
- `src/utils/`: funciones puras para unidades, consumo, inventario y formato.
- `src/mocks/`: datos simulados centralizados.

## Renderizado

Cada página usa APIs DOM nativas (`createElement`, `append`, `textContent`) y registra sus propios listeners sobre nodos nuevos. El renderizado de la shell ocurre al cambiar la ruta o cuando el store emite una actualización. No hay JSX, Virtual DOM, React Context ni router externo.

Los SVG de iconos están definidos como rutas estáticas en `src/ui/icons.js`; no se descargan recursos externos.

## Navegación

La aplicación utiliza hash routing: `#/`, `#/caja`, `#/cocina`, `#/catalogo`, `#/inventario`, `#/recetas` y `#/administracion`. Los enlaces son elementos `<a>`, por lo que admiten historial del navegador. `currentRoute()` valida la ruta y usa `/` como fallback.

## Estado y persistencia

`createStore()` devuelve un API pequeño con `subscribe`, `getState`, setters de vista y acciones de dominio. Cada actualización de datos pasa por `updateData`, que persiste en `repository.js` y notifica a los suscriptores. Ninguna página accede directamente a `localStorage`.

## Flujo de inventario

`confirmOrder` calcula el consumo con `calculateOrderConsumption`, agrupa ingredientes repetidos, valida el stock y crea salidas con `orderId`. `hasConsumptionBeenApplied` evita repetir una deducción aunque la orden se confirme más de una vez. Los estados de Cocina, el pago y el cierre no generan nuevas salidas.

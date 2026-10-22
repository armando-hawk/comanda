# Arquitectura

## Capas

- `src/app/`: composición de la aplicación, rutas y estado compartido de demostración.
- `src/layouts/`: shell persistente, navegación lateral y cabecera.
- `src/pages/`: pantallas de cada módulo operativo.
- `src/components/`: piezas visuales reutilizables como modales, estados e indicadores.
- `src/mocks/`: datos iniciales centralizados.
- `src/services/`: acceso abstracto a datos temporales; los componentes no acceden directamente a `localStorage`.
- `src/utils/`: funciones puras de conversión, consumo, inventario y formato.
- `src/styles/`: variables CSS, layout responsive y estilos de componentes.

## Flujo de pedidos e inventario

`CajaPedidos` crea una orden con estado pendiente. `confirmOrder` calcula el consumo con `calculateOrderConsumption`, valida existencias y crea movimientos de salida asociados a la orden. La propiedad `consumptionApplied` y el identificador de cada movimiento evitan descontar dos veces. Cocina sólo actualiza estados; no altera inventario.

La implementación actual conserva el estado global en `AppContext` y delega la persistencia a `repository.js`. Para una API futura, las acciones del contexto pueden reemplazarse por llamadas a un repositorio remoto sin cambiar las páginas.

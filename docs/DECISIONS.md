# Decisiones técnicas

## React + Vite + JavaScript

Se eligió React con Vite y JSX para entregar una base rápida y fácil de mantener en el plazo académico disponible. Se evitó TypeScript y se conservaron HTML, CSS y JavaScript como tecnologías fundamentales.

## CSS convencional

La identidad índigo vive en variables CSS para permitir ajustes posteriores sin depender de una biblioteca visual. Los componentes comparten clases pequeñas y estados de foco, hover, deshabilitado y vacío.

## Estado y persistencia

El contexto de aplicación contiene el estado de demo y `src/services/repository.js` encapsula `localStorage`. No se introdujo un backend ni Supabase. La estructura de datos mantiene recetas y movimientos independientes para preparar una futura integración.

## Política de consumo

El inventario se descuenta al confirmar una orden, una sola vez. Enviar a cocina, marcar como listo o cerrar no genera otra salida. Las cancelaciones y devoluciones quedan documentadas como trabajo posterior porque requieren reglas de auditoría y autorización.

## Navegación demostrativa

El selector de vista permite revisar los módulos visibles para Administrador, Cajero y Cocina, pero no implementa autenticación ni autorización real.

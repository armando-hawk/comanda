# Roadmap

## Implementado en esta fase

- Integración de Dashboard, Caja, Cocina, Catálogo, Inventario, Recetas y Administración con la API SQLite autenticada.
- Migración controlada del frontend vanilla a React con `HashRouter`, contexto de aplicación y páginas protegidas por rol.
- Login/logout con sesiones server-side, Argon2id con migración progresiva de bcrypt legado, CSRF y navegación por rol.
- Turnos autorizados por Administración, política de pago y capacidad FIFO de Cocina.
- Movimientos de inventario idempotentes al confirmar pedidos, snapshots de receta y cierre condicionado a orden lista y pagada.

## Próxima fase

### Prioridad alta: backend y cuentas

- Añadir respaldo/restauración operativa de SQLite y rotación documentada de `SESSION_SECRET`.
- Completar auditoría detallada de actividad y gestión avanzada de permisos.

### Prioridad media: administración operativa

- Perfil del restaurante, horarios y preferencias.
- Políticas de turnos y cierres de caja.
- Historial de actividad y auditoría de inventario.

- Diseñar cancelaciones, devoluciones y auditoría de inventario.

## Calidad y operación

- Añadir pruebas de navegador para los flujos completos cuando exista una herramienta browser disponible.
- Validar cantidades y unidades desde el servidor.
- Agregar impresión o ticket digital si el restaurante lo requiere.
- Incorporar proveedores sólo después de validar el alcance.

## Fuera de alcance inmediato

Facturación, contabilidad, pagos reales, múltiples sucursales, PWA, modo offline y administración avanzada de permisos.

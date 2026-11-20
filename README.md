# Comanda · Gestión de restaurante

Aplicación de gestión operativa para un restaurante pequeño usando HTML5, CSS3, JavaScript vanilla con ES Modules, Vite, Express y SQLite. La interfaz está completamente en español y no utiliza React ni un framework de componentes.

## Requisitos

- Node.js 20 o superior
- npm 10 o superior

## Instalación y ejecución

```bash
npm install
npm run db:init
$env:SEED_ADMIN_PASSWORD='elige-una-clave-local-de-12-caracteres-o-mas'; npm run db:seed
npm run server
npm run dev
```

En desarrollo, Vite sirve el frontend en `http://localhost:5173` y Express sirve la API en `http://localhost:3000`. Ejecuta `npm run server` y `npm run dev` en terminales separadas.

La base se crea en `server/data/comanda.sqlite`, que está excluida de Git. `npm run db:init` aplica migraciones idempotentes; `npm run db:seed` sólo agrega datos iniciales cuando no existen usuarios y requiere `SEED_ADMIN_PASSWORD`. El servidor normal no ejecuta seed ni borra datos.

Abre la URL local que muestre Vite, normalmente `http://localhost:5173`.

```bash
npm test       # pruebas frontend y backend
npm run build  # compilación de producción
```

## Flujo de demostración

1. Revisa o crea un producto en **Catálogo**.
2. Define sus ingredientes en **Recetas**.
3. Registra una entrada en **Inventario** si hace falta.
4. Crea una orden desde **Caja y pedidos**.
5. Confírmala para descontar el consumo una sola vez y enviarla a **Cocina**.
6. Cambia el estado a listo, registra un pago simulado y cierra la orden.
7. Consulta los movimientos generados en **Inventario**.

La aplicación usa navegación hash (`#/caja`, `#/cocina`, etc.) para cambiar de módulo sin recargar. El navegador conserva historial, back/forward y una ruta desconocida vuelve al dashboard.

## Arquitectura

- `src/main.js`: punto de entrada y renderizado de la shell.
- `src/app/router.js`: navegación hash y títulos de página.
- `src/app/apiStore.js`: estado autenticado, carga de datos y acciones contra la API.
- `src/components/`: layout, modal y controles visuales reutilizables.
- `src/pages/`: renderizadores DOM por módulo.
- `src/services/api.js`: cliente frontend de la API Express.
- `server/`: API, sesiones, autorización, servicios de negocio, migraciones y seed explícito.
- `server/db/`: SQLite, esquema versionado y acceso a datos.
- `src/utils/`: conversiones, consumo, inventario y formato, sin dependencias de UI.
- `src/styles/`: variables CSS, responsive layout y estados visuales.

Los renderizadores usan `document.createElement`, `textContent`, listeners explícitos y SVG nativo para iconos. Los datos introducidos por el usuario no se interpolan como HTML.

## Persistencia y política de inventario

Los datos operativos se almacenan en SQLite detrás de la API. LocalStorage se reserva para preferencias visuales no sensibles. La confirmación de una orden valida recetas y stock dentro de una transacción, crea movimientos de salida una sola vez y conserva el snapshot de receta de la orden.

La confirmación de una orden calcula y agrupa los ingredientes de su receta, valida existencias y crea movimientos de salida una sola vez. Las unidades compatibles son kg/g, L/ml y pieza; no se convierten masa y volumen. Cocina sólo cambia estados. Cancelaciones y devoluciones requieren una política de auditoría para una fase posterior.

## Estado de migración

La API SQLite, autenticación, autorización y servicios transaccionales están implementados y probados. Todas las pantallas operativas consumen `apiStore`; LocalStorage no contiene usuarios, pedidos, inventario, recetas, turnos ni configuración.

## Alcance

No incluye pasarelas de pago, facturación, proveedores avanzados, múltiples sucursales, PWA, modo offline, cancelaciones o devoluciones. La autenticación incluida es para el servidor local/de desarrollo y debe desplegarse detrás de HTTPS con un `SESSION_SECRET` fuerte en producción.

Para respaldar la base local, detén el servidor y copia `server/data/comanda.sqlite` junto con sus archivos auxiliares `-wal`/`-shm` si existen. No se ejecuta una migración destructiva ni un seed automático al iniciar.

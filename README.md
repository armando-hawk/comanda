# Comanda · Gestión de restaurante

Aplicación frontend académica para administrar las operaciones de un restaurante pequeño usando HTML5, CSS3, JavaScript vanilla con ES Modules, Vite y Vitest. La interfaz está completamente en español y no utiliza React ni un framework de componentes.

## Requisitos

- Node.js 20 o superior
- npm 10 o superior

## Instalación y ejecución

```bash
npm install
npm run dev
```

Abre la URL local que muestre Vite, normalmente `http://localhost:5173`.

```bash
npm test       # pruebas del motor y flujos del store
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

## Arquitectura vanilla

- `src/main.js`: punto de entrada y renderizado de la shell.
- `src/app/router.js`: navegación hash y títulos de página.
- `src/app/store.js`: estado centralizado y acciones explícitas.
- `src/components/`: layout, modal y controles visuales reutilizables.
- `src/pages/`: renderizadores DOM por módulo.
- `src/services/repository.js`: única capa que conoce `localStorage`.
- `src/utils/`: conversiones, consumo, inventario y formato, sin dependencias de UI.
- `src/mocks/`: datos iniciales de demostración.
- `src/styles/`: variables CSS, responsive layout y estados visuales.

Los renderizadores usan `document.createElement`, `textContent`, listeners explícitos y SVG nativo para iconos. Los datos introducidos por el usuario no se interpolan como HTML.

## Persistencia y política de inventario

Los cambios se almacenan detrás de `src/services/repository.js` usando `localStorage`. Esto no es persistencia segura, no sincroniza usuarios y no sustituye una API o base de datos. Administración permite restaurar los datos iniciales.

La confirmación de una orden calcula y agrupa los ingredientes de su receta, valida existencias y crea movimientos de salida una sola vez. Las unidades compatibles son kg/g, L/ml y pieza; no se convierten masa y volumen. Cocina sólo cambia estados. Cancelaciones y devoluciones requieren una política de auditoría para una fase posterior.

## Alcance

No incluye backend, Supabase, autenticación real, permisos reales, pagos reales, facturación, proveedores avanzados, múltiples sucursales, PWA ni modo offline.

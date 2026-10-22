# Comanda · Gestión de restaurante

Prototipo frontend navegable para administrar las operaciones de un restaurante pequeño. La interfaz está en español y está construido con React, Vite, React Router y Lucide React.

## Requisitos

- Node.js 20 o superior
- npm 10 o superior

## Instalación y ejecución

```bash
npm install
npm run dev
```

Después abre la URL local que muestre Vite (normalmente `http://localhost:5173`).

Otros comandos disponibles:

```bash
npm test       # pruebas del motor de conversiones y consumo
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

La confirmación usa los datos de receta para agrupar consumos repetidos. Las unidades compatibles se convierten dentro de su grupo: kg/g, L/ml y pieza. No se convierten unidades incompatibles.

## Persistencia temporal

Los cambios se almacenan detrás de `src/services/repository.js` usando `localStorage` para facilitar las pruebas. Esto no es persistencia segura, no sincroniza usuarios y no sustituye una API o base de datos. La vista de Administración permite restaurar los datos iniciales.

## Alcance y limitaciones

Esta fase no incluye backend, Supabase, autenticación, permisos reales, pagos reales, facturación, proveedores avanzados, múltiples sucursales, PWA ni modo offline. La selección de perfil en la cabecera sólo cambia la navegación demostrativa.

La política actual descuenta inventario una sola vez al confirmar la orden; los cambios posteriores de estado no vuelven a descontar. En una fase posterior, una cancelación debería crear un movimiento de devolución controlado y conservar una bitácora de auditoría.

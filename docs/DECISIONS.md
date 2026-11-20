# Decisiones técnicas

## Migración de React a vanilla JavaScript

Se eliminó React, React DOM, React Router, Lucide React y JSX para cumplir el requisito académico de demostrar HTML5, CSS3 y JavaScript nativo. La migración conserva las funciones de negocio y la identidad visual, pero reemplaza componentes y hooks por renderizadores DOM y un store pequeño.

## Vite y ES Modules

Vite se mantiene como servidor y empaquetador. Las páginas se cargan como módulos ES y se organizan por responsabilidades; no se agregó un framework ni un sistema de componentes externo.

## Navegación hash

Hash routing ofrece navegación interna, historial y enlaces normales sin backend. Es suficiente para esta fase y evita introducir una dependencia de routing.

## Persistencia temporal

El repositorio de `localStorage` permanece aislado. La interfaz puede restaurar los datos demo, pero la persistencia no es segura ni multiusuario.

## Política de consumo

El inventario se descuenta al confirmar una orden, una sola vez. Enviar a cocina, marcar como listo o cerrar no genera otra salida. Las cancelaciones y devoluciones quedan para una fase con reglas de auditoría.
# Persistencia SQLite y autenticación

SQLite es la base definida para esta fase. Las migraciones son idempotentes y el seed sólo se ejecuta mediante un comando explícito. El archivo de runtime y las credenciales quedan fuera de Git.

La autenticación usa hashes bcrypt, sesiones server-side persistidas en SQLite, cookies HttpOnly/SameSite y autorización por rol en cada ruta protegida. La pantalla de acceso no guarda credenciales en LocalStorage.

Los descuentos se almacenan en la orden para mostrar el total de caja, pero no participan en el cálculo de consumo de recetas.

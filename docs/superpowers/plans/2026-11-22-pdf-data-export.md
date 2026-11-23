# Plan V1.1 — Exportación administrativa de datos a PDF

## Objetivo

Agregar una exportación PDF autenticada y exclusiva para administradores, generada desde las consultas SQLite actuales, sin modificar datos operativos ni alterar la política transaccional de inventario.

## Orden de ejecución

1. Añadir la dependencia mantenida `pdfkit` y cubrir primero la extracción de datos y el endpoint con una base SQLite aislada. Validar roles, respuesta PDF, ausencia de secretos, tablas vacías, datos reales y que una petición fallida no derribe Express.
2. Extraer el cálculo de stock a un servicio compartido para que el reporte use exactamente la misma conversión y validación que inventario y consumo de órdenes.
3. Implementar el generador PDF en memoria/stream con título y fecha, resumen, secciones de usuarios, catálogo, inventario, recetas, pedidos, pagos, turnos y movimientos. Incluir encabezados de tabla repetidos, paginación y texto explícito para tablas vacías. No incluir hashes, sesiones, tokens, contraseñas ni secretos.
4. Montar `GET /api/reports/database.pdf` después de autenticación por rol, con `Content-Type`, `Content-Disposition` fechado y `Cache-Control: no-store`; dejar los errores en el middleware Express existente.
5. Añadir el cliente binario dedicado, acción de store y sección/botón accesible en Administración con estado de carga, error y bloqueo de duplicados. Mantener el diseño actual y todos los textos en español.
6. Documentar uso, seguridad y limitaciones en README. Ejecutar pruebas focalizadas por tarea, suite completa, build, `git diff --check`, extracción/inspección visual del PDF y prueba HTTP autenticada. Intentar verificación de navegador si Chromium está disponible.
7. Sólo con toda la verificación aprobada, crear el commit y la etiqueta local `comanda-v1.1`. No publicar ni fusionar.

## Criterios de aceptación

- Sólo una sesión con rol `administrador` puede descargar el PDF.
- Los datos provienen de SQLite actual y el cálculo de inventario conserva unidades compatibles e incompatibles tal como están validadas hoy.
- El PDF es válido, paginado, contiene las secciones requeridas y omite información sensible.
- Un error de consulta o generación se entrega mediante el manejador Express y el proceso permanece disponible.
- La interfaz no dispara descargas duplicadas y comunica carga/errores en español.
- Las operaciones de generación son de sólo lectura y no cambian el estado de la base.

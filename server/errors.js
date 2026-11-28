export class AppError extends Error {
  constructor(status, message, code = 'APP_ERROR', details = undefined) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}

export function errorHandler(error, _request, response, _next) {
  // Los errores internos se registran en el servidor, pero la respuesta no expone detalles sensibles.
  const status = error.status || 500
  const message = status >= 500 ? 'Ocurrió un error interno.' : error.message
  if (status >= 500) console.error(error)
  response.status(status).json({ error: { code: error.code || 'INTERNAL_ERROR', message, details: error.details } })
}

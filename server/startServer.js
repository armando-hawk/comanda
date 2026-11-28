export function startServer({ app, port, logger = console, onStartupError = () => {} }) {
  // La promesa distingue un arranque exitoso de un fallo de puerto y permite limpiar recursos.
  return new Promise((resolve, reject) => {
    const server = app.listen(port)
    const handleListening = () => {
      server.removeListener?.('error', handleError)
      logger.log(`Comanda API escuchando en http://localhost:${port}`)
      resolve(server)
    }
    const handleError = (error) => {
      server.removeListener?.('listening', handleListening)
      const startupError = error.code === 'EADDRINUSE' ? Object.assign(new Error(`El puerto ${port} ya está en uso.`), { code: 'EADDRINUSE', cause: error }) : error
      try { onStartupError(startupError) } catch (cleanupError) { startupError.cleanupError = cleanupError }
      reject(startupError)
    }
    server.once('listening', handleListening)
    server.once('error', handleError)
  })
}

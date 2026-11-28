import { Router } from 'express'
import { requireRole } from '../auth/middleware.js'
import { createDatabaseReportPdf } from '../services/reportPdf.js'

export function createReportsRouter(database) {
  const router = Router()
  // El PDF se genera bajo autorización administrativa y se entrega sin guardar archivos temporales.
  router.get('/database.pdf', requireRole('administrador'), (request, response, next) => {
    try {
      const document = createDatabaseReportPdf(database)
      const date = new Date().toISOString().slice(0, 10)
      response.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="comanda-reporte-datos-${date}.pdf"`, 'Cache-Control': 'no-store' })
      document.on('error', next)
      document.pipe(response)
      document.end()
    } catch (error) { next(error) }
  })
  return router
}

import { AppError } from '../errors.js'

export function requireAuth(request, _response, next) {
  if (!request.session.user) return next(new AppError(401, 'Inicia sesión para continuar.', 'AUTH_REQUIRED'))
  next()
}

export function requireRole(...roles) {
  return (request, _response, next) => {
    if (!request.session.user) return next(new AppError(401, 'Inicia sesión para continuar.', 'AUTH_REQUIRED'))
    if (!roles.includes(request.session.user.role)) return next(new AppError(403, 'No tienes permisos para esta acción.', 'FORBIDDEN'))
    next()
  }
}

export function requireCsrf(request, _response, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return next()
  if (!request.session.csrfToken || request.get('x-csrf-token') !== request.session.csrfToken) return next(new AppError(403, 'La sesión no autorizó esta acción.', 'CSRF_INVALID'))
  next()
}

import argon2 from 'argon2'
import bcrypt from 'bcryptjs'

export const PASSWORD_MIN_LENGTH = 12
export const PASSWORD_MAX_LENGTH = 1024
// Argon2id concentra los parámetros de seguridad en un solo lugar para altas y migraciones.
export const ARGON2_OPTIONS = Object.freeze({
  type: argon2.argon2id,
  memoryCost: 65536,
  timeCost: 3,
  parallelism: 1,
  hashLength: 32,
  saltLength: 16,
})

export function assertValidPassword(password) {
  if (typeof password !== 'string' || password.length < PASSWORD_MIN_LENGTH) throw new Error(`La contraseña debe tener al menos ${PASSWORD_MIN_LENGTH} caracteres.`)
  if (password.length > PASSWORD_MAX_LENGTH) throw new Error(`La contraseña no puede superar ${PASSWORD_MAX_LENGTH} caracteres.`)
  return password
}

export function identifyPasswordHash(storedHash) {
  // Identificar el formato permite verificar credenciales antiguas sin debilitarlas.
  if (typeof storedHash !== 'string') return 'unknown'
  if (storedHash.startsWith('$argon2id$')) return 'argon2id'
  if (/^\$2[aby]\$\d{2}\$/.test(storedHash)) return 'bcrypt'
  return 'unknown'
}

export function canUpgradeLegacyPassword(password) {
  return typeof password === 'string' && Buffer.byteLength(password, 'utf8') <= 72
}

export async function hashPassword(password) {
  // Las nuevas credenciales siempre se almacenan con Argon2id y sal aleatoria.
  assertValidPassword(password)
  return argon2.hash(password, ARGON2_OPTIONS)
}

export async function upgradeLegacyPassword(database, { userId, currentHash, password } = {}) {
  // La migración de bcrypt ocurre después de una autenticación válida y sólo afecta a esa cuenta.
  if (!database || !userId || !currentHash || !canUpgradeLegacyPassword(password)) return false
  const nextHash = await hashPassword(password)
  const result = database.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ? AND active = 1 AND password_hash = ?').run(nextHash, new Date().toISOString(), userId, currentHash)
  return result.changes === 1
}

export async function verifyPassword(password, storedHash) {
  // Durante la transición se aceptan Argon2id y bcrypt, pero sólo el segundo puede actualizarse.
  const format = identifyPasswordHash(storedHash)
  if (typeof password !== 'string' || !storedHash || format === 'unknown') return { valid: false, format, canUpgrade: false }
  try {
    const valid = format === 'argon2id'
      ? await argon2.verify(storedHash, password)
      : await bcrypt.compare(password, storedHash)
    return { valid, format, canUpgrade: valid && format === 'bcrypt' && canUpgradeLegacyPassword(password) }
  } catch (_error) {
    return { valid: false, format, canUpgrade: false }
  }
}

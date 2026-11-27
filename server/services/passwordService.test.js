import bcrypt from 'bcryptjs'
import { describe, expect, it } from 'vitest'
import {
  ARGON2_OPTIONS,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  assertValidPassword,
  hashPassword,
  identifyPasswordHash,
  verifyPassword,
} from './passwordService.js'

describe('servicio central de contraseñas', () => {
  it('genera hashes Argon2id con los parámetros de producción', async () => {
    const first = await hashPassword('Clave-segura-2026!')
    const second = await hashPassword('Clave-segura-2026!')

    expect(first).toMatch(/^\$argon2id\$v=19\$m=65536,t=3,p=1\$/)
    expect(first).not.toBe(second)
    expect(ARGON2_OPTIONS).toMatchObject({ memoryCost: 65536, timeCost: 3, parallelism: 1, hashLength: 32, saltLength: 16 })
    await expect(verifyPassword('Clave-segura-2026!', first)).resolves.toMatchObject({ valid: true, format: 'argon2id', canUpgrade: false })
    await expect(verifyPassword('Clave-incorrecta-2026!', first)).resolves.toMatchObject({ valid: false, format: 'argon2id', canUpgrade: false })
  })

  it('verifica bcrypt legado y marca sólo los casos migrables', async () => {
    const legacy = bcrypt.hashSync('Clave-legada-2026!', 12)
    const result = await verifyPassword('Clave-legada-2026!', legacy)

    expect(result).toEqual({ valid: true, format: 'bcrypt', canUpgrade: true })
    await expect(verifyPassword('Clave-equivocada-2026!', legacy)).resolves.toMatchObject({ valid: false, format: 'bcrypt', canUpgrade: false })
  })

  it('no migra silenciosamente contraseñas bcrypt que superan 72 bytes', async () => {
    const legacyPassword = `${'a'.repeat(72)}-sufijo-no-efectivo`
    const legacy = bcrypt.hashSync(legacyPassword, 12)
    const result = await verifyPassword(legacyPassword, legacy)

    expect(result).toEqual({ valid: true, format: 'bcrypt', canUpgrade: false })
  })

  it('rechaza de forma segura hashes malformados o no soportados', async () => {
    expect(identifyPasswordHash('$argon2id$malformado')).toBe('argon2id')
    expect(identifyPasswordHash('sha256:algo')).toBe('unknown')
    await expect(verifyPassword('Clave-segura-2026!', '$argon2id$malformado')).resolves.toMatchObject({ valid: false, format: 'argon2id', canUpgrade: false })
    await expect(verifyPassword('Clave-segura-2026!', 'sha256:algo')).resolves.toEqual({ valid: false, format: 'unknown', canUpgrade: false })
  })

  it('valida longitud mínima y máxima sin truncar', () => {
    expect(() => assertValidPassword('corta')).toThrow('12 caracteres')
    expect(() => assertValidPassword('a'.repeat(PASSWORD_MAX_LENGTH + 1))).toThrow(`${PASSWORD_MAX_LENGTH}`)
    expect(assertValidPassword('a'.repeat(PASSWORD_MIN_LENGTH))).toBe('a'.repeat(PASSWORD_MIN_LENGTH))
  })
})

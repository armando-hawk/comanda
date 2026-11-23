import path from 'node:path'
import { fileURLToPath } from 'node:url'
import readline from 'node:readline'
import { getConfig } from '../config.js'
import { openDatabase } from '../db/connection.js'
import { hashPassword } from '../auth/passwords.js'

const defaultAdminEmail = 'admin@comanda.local'

export function resetAdministratorPassword(database, { email, password } = {}) {
  const normalizedEmail = String(email || '').trim().toLowerCase()
  if (!normalizedEmail) throw new Error('El correo del administrador es obligatorio.')
  if (typeof password !== 'string' || password.length < 12) throw new Error('La contraseña debe tener al menos 12 caracteres.')

  const user = database.prepare('SELECT id, email, role_id AS role, active FROM users WHERE lower(email) = ?').get(normalizedEmail)
  if (!user || user.role !== 'administrador' || !user.active) throw new Error('No se encontró un administrador activo con ese correo.')

  const result = database.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ? AND role_id = ? AND active = 1').run(hashPassword(password), new Date().toISOString(), user.id, 'administrador')
  if (result.changes !== 1) throw new Error('No se pudo actualizar el administrador existente.')
  return { email: user.email, userId: user.id }
}

function readLine(prompt) {
  const input = readline.createInterface({ input: process.stdin, output: process.stdout })
  return new Promise((resolve) => input.question(prompt, (answer) => { input.close(); resolve(answer) }))
}

function readSecret(prompt) {
  if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== 'function') return readLine(prompt)
  return new Promise((resolve, reject) => {
    let value = ''
    const cleanup = () => { process.stdin.setRawMode(false); process.stdin.pause(); process.stdin.removeListener('data', onData) }
    const onData = (chunk) => {
      for (const character of String(chunk)) {
        if (character === '\u0003') { cleanup(); process.stdout.write('\n'); reject(new Error('Operación cancelada.')); return }
        if (character === '\r' || character === '\n') { cleanup(); process.stdout.write('\n'); resolve(value); return }
        if (character === '\u007f') { value = value.slice(0, -1); continue }
        value += character
      }
    }
    process.stdout.write(prompt)
    process.stdin.setRawMode(true); process.stdin.resume(); process.stdin.on('data', onData)
  })
}

async function runCli() {
  const email = (await readLine(`Correo del administrador [${defaultAdminEmail}]: `)).trim() || defaultAdminEmail
  const password = await readSecret('Nueva contraseña (12+ caracteres): ')
  const confirmation = await readSecret('Repite la contraseña: ')
  if (password !== confirmation) throw new Error('Las contraseñas no coinciden.')

  const config = getConfig()
  const database = openDatabase(config.databaseFile)
  try {
    const result = resetAdministratorPassword(database, { email, password })
    console.log(`Administrador actualizado: ${result.email}`)
  } finally {
    database.close()
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  runCli().catch((error) => { console.error(`No se pudo recuperar el administrador: ${error.message}`); process.exitCode = 1 })
}

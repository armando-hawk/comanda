import path from 'node:path'
import { fileURLToPath } from 'node:url'
import readline from 'node:readline'
import { getConfig } from '../config.js'
import { openDatabase } from '../db/connection.js'
import { assertValidPassword, hashPassword } from '../services/passwordService.js'

const defaultAdminEmail = 'admin@comanda.local'

export function parseNonInteractiveInput(input) {
  // El modo no interactivo permite automatizar el restablecimiento sin imprimir la contraseña.
  const [email = '', password = '', confirmation = ''] = String(input).split(/\r?\n/)
  return { email: email.trim() || defaultAdminEmail, password, confirmation }
}

export async function resetAdministratorPassword(database, { email, password } = {}) {
  // El cambio busca una cuenta administrativa activa y actualiza sólo su hash Argon2id.
  const normalizedEmail = String(email || '').trim().toLowerCase()
  if (!normalizedEmail) throw new Error('El correo del administrador es obligatorio.')
  assertValidPassword(password)

  const user = database.prepare('SELECT id, email, role_id AS role, active FROM users WHERE lower(email) = ?').get(normalizedEmail)
  if (!user || user.role !== 'administrador' || !user.active) throw new Error('No se encontró un administrador activo con ese correo.')

  const nextHash = await hashPassword(password)
  database.exec('BEGIN IMMEDIATE')
  try {
    const result = database.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ? AND role_id = ? AND active = 1').run(nextHash, new Date().toISOString(), user.id, 'administrador')
    if (result.changes !== 1) throw new Error('No se pudo actualizar el administrador existente.')
    database.prepare('DELETE FROM sessions WHERE user_id = ?').run(user.id)
    database.exec('COMMIT')
    return { email: user.email, userId: user.id }
  } catch (error) {
    database.exec('ROLLBACK')
    throw error
  }
}

function readLine(prompt) {
  const input = readline.createInterface({ input: process.stdin, output: process.stdout })
  return new Promise((resolve) => input.question(prompt, (answer) => { input.close(); resolve(answer) }))
}

function readSecret(prompt) {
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

async function readAllStdin() {
  let input = ''
  for await (const chunk of process.stdin) input += String(chunk)
  return input
}

async function runCli() {
  let email; let password; let confirmation
  if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== 'function') {
    ({ email, password, confirmation } = parseNonInteractiveInput(await readAllStdin()))
  } else {
    email = (await readLine(`Correo del administrador [${defaultAdminEmail}]: `)).trim() || defaultAdminEmail
    password = await readSecret('Nueva contraseña (12+ caracteres): ')
    confirmation = await readSecret('Repite la contraseña: ')
  }
  if (password !== confirmation) throw new Error('Las contraseñas no coinciden.')

  const config = getConfig()
  const database = openDatabase(config.databaseFile)
  try {
    const result = await resetAdministratorPassword(database, { email, password })
    console.log(`Administrador actualizado: ${result.email}`)
  } finally {
    database.close()
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  runCli().catch((error) => { console.error(`No se pudo recuperar el administrador: ${error.message}`); process.exitCode = 1 })
}

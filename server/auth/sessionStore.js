import session from 'express-session'

export function createSqliteSessionStore(database) {
  // El adaptador traduce las operaciones de express-session a filas persistentes en SQLite.
  return new class SqliteSessionStore extends session.Store {
    get(sid, callback) {
      try {
        const row = database.prepare('SELECT data, expires_at FROM sessions WHERE sid = ?').get(sid)
        if (!row || row.expires_at <= Date.now()) return callback(null, null)
        callback(null, JSON.parse(row.data))
      } catch (error) { callback(error) }
    }
    set(sid, session, callback) {
      try {
        const userId = session.user?.id
        const csrfToken = session.csrfToken || ''
        const expiresAt = session.cookie?.expires ? new Date(session.cookie.expires).getTime() : Date.now() + 8 * 60 * 60 * 1000
        database.prepare('INSERT INTO sessions (sid, user_id, csrf_token, expires_at, data) VALUES (?, ?, ?, ?, ?) ON CONFLICT(sid) DO UPDATE SET csrf_token = excluded.csrf_token, expires_at = excluded.expires_at, data = excluded.data').run(sid, userId ?? null, csrfToken, expiresAt, JSON.stringify(session))
        callback(null)
      } catch (error) { callback(error) }
    }
    destroy(sid, callback) { try { database.prepare('DELETE FROM sessions WHERE sid = ?').run(sid); callback(null) } catch (error) { callback(error) } }
    touch(sid, session, callback) { this.set(sid, session, callback) }
  }()
}

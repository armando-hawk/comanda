const STORAGE_KEY = 'comanda-demo-data-v1'

export function loadData(fallback) {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    return stored ? JSON.parse(stored) : structuredClone(fallback)
  } catch {
    return structuredClone(fallback)
  }
}

export function saveData(data) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  } catch {
    // La app sigue siendo funcional aunque el navegador no permita almacenamiento.
  }
}

export function clearData(fallback) {
  try { window.localStorage.removeItem(STORAGE_KEY) } catch { /* no-op */ }
  return structuredClone(fallback)
}

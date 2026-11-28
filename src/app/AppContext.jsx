import { createContext, useContext, useEffect, useMemo, useRef, useSyncExternalStore } from 'react'
import { api } from '../services/api'
import { createApiStore } from './apiStore'

const AppContext = createContext(null)

export function AppProvider({ children, apiClient = api }) {
  // El store externo centraliza sesión y datos operativos para que las páginas compartan estado.
  const store = useMemo(() => createApiStore(apiClient), [apiClient])
  const state = useSyncExternalStore(store.subscribe, store.getState, store.getState)
  const started = useRef(false)

  useEffect(() => {
    // La carga inicial se ejecuta una sola vez por instancia del proveedor.
    if (!started.current) {
      started.current = true
      store.refresh()
    }
  }, [store])

  const value = useMemo(() => ({ ...state, actions: store, refresh: store.refresh }), [state, store])
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useAppContext() {
  const context = useContext(AppContext)
  if (!context) throw new Error('useAppContext debe usarse dentro de AppProvider.')
  return context
}

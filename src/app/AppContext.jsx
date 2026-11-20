import { createContext, useContext, useEffect, useMemo, useRef, useSyncExternalStore } from 'react'
import { api } from '../services/api'
import { createApiStore } from './apiStore'

const AppContext = createContext(null)

export function AppProvider({ children, apiClient = api }) {
  const store = useMemo(() => createApiStore(apiClient), [apiClient])
  const state = useSyncExternalStore(store.subscribe, store.getState, store.getState)
  const started = useRef(false)

  useEffect(() => {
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

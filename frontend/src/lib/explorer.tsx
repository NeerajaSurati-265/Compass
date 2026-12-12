import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'

// Features that count toward the "Explorer" badge. Kept in memory only: nothing is stored.
export const FEATURES = ['quiz', 'chat', 'product', 'timeline', 'mode', 'share', 'tour', 'about'] as const
export type Feature = (typeof FEATURES)[number]

interface ExplorerState {
  tried: Set<Feature>
  mark: (f: Feature) => void
  isExplorer: boolean
}

const ExplorerContext = createContext<ExplorerState | null>(null)

export function ExplorerProvider({ children }: { children: ReactNode }) {
  const [tried, setTried] = useState<Set<Feature>>(new Set())
  const mark = useCallback((f: Feature) => {
    setTried((prev) => (prev.has(f) ? prev : new Set(prev).add(f)))
  }, [])
  const value = useMemo(() => ({ tried, mark, isExplorer: FEATURES.every((f) => tried.has(f)) }), [tried, mark])
  return <ExplorerContext.Provider value={value}>{children}</ExplorerContext.Provider>
}

export function useExplorer(): ExplorerState {
  const ctx = useContext(ExplorerContext)
  if (!ctx) throw new Error('useExplorer must be used inside ExplorerProvider')
  return ctx
}

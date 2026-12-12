import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'

export interface MenuItem { label: string; onSelect: () => void }

/** Sticky header: wordmark, the Explorer badge once earned, and a menu. */
export function Header({ items, explorer, onHome }: { items: MenuItem[]; explorer: boolean; onHome: () => void }) {
  const [open, setOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !menuRef.current?.contains(e.target as Node)) setOpen(false)
    }
    window.addEventListener('mousedown', close)
    window.addEventListener('keydown', close)
    return () => { window.removeEventListener('mousedown', close); window.removeEventListener('keydown', close) }
  }, [open])

  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-ink/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-3">
        <button onClick={onHome} className="flex min-h-11 items-center gap-2 text-left" title="Compass home">
          <img src="/favicon.svg" alt="" className="size-8" />
          <span className="leading-tight">
            <span className="display block text-xl">Compass</span>
            <span className="block text-xs text-muted">a routine finder concept for Pilgrim</span>
          </span>
        </button>
        <div className="flex items-center gap-2">
          <AnimatePresence>
            {explorer && (
              <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} title="Explorer: you tried every feature"
                className="rounded-full border border-accent px-2 py-1 text-xs font-semibold text-accent-ink">🧭 Explorer</motion.span>
            )}
          </AnimatePresence>
          <div className="relative" ref={menuRef}>
            <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu"
              className="min-h-11 rounded-full border border-line px-4 text-sm font-semibold hover:border-accent/60">
              Menu
            </button>
            <AnimatePresence>
              {open && (
                <motion.ul role="menu" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}
                  className="absolute right-0 top-14 w-56 overflow-hidden rounded-2xl border border-line bg-surface py-2 shadow-soft">
                  {items.map((item) => (
                    <li key={item.label} role="none">
                      <button role="menuitem" onClick={() => { setOpen(false); item.onSelect() }}
                        className="min-h-11 w-full px-4 text-left hover:bg-raised">{item.label}</button>
                    </li>
                  ))}
                </motion.ul>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </header>
  )
}

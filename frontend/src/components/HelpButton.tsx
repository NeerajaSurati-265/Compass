import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'

/**
 * Floating "?" in the corner: replay the tour or open About.
 * It slides away while you scroll down (so it never sits on top of what you're reading)
 * and comes back when you scroll up, reach the top or bottom, or a tour is running.
 */
export function HelpButton({ onTour, onAbout, forceShow }: { onTour: () => void; onAbout: () => void; forceShow?: boolean }) {
  const [open, setOpen] = useState(false)
  const [hidden, setHidden] = useState(false)
  const lastY = useRef(0)

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY
      const nearBottom = window.innerHeight + y >= document.documentElement.scrollHeight - 140
      if (y < 80 || nearBottom) setHidden(false)
      else if (y > lastY.current + 6) setHidden(true)
      else if (y < lastY.current - 6) setHidden(false)
      lastY.current = y
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const show = forceShow || open || !hidden
  return (
    <motion.div className="fixed z-50" animate={{ y: show ? 0 : 120, opacity: show ? 1 : 0 }}
      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
      style={{ right: 'max(1rem, env(safe-area-inset-right))', bottom: 'max(1rem, env(safe-area-inset-bottom))' }}>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}
            className="absolute bottom-16 right-0 flex w-48 flex-col overflow-hidden rounded-2xl border border-line bg-surface py-2 shadow-soft">
            <button className="min-h-11 px-4 text-left hover:bg-raised" onClick={() => { setOpen(false); onTour() }}>🧭 Replay tour</button>
            <button className="min-h-11 px-4 text-left hover:bg-raised" onClick={() => { setOpen(false); onAbout() }}>📖 About Compass</button>
          </motion.div>
        )}
      </AnimatePresence>
      <motion.button data-tour="help" onClick={() => setOpen((o) => !o)} aria-label="Help" aria-expanded={open}
        tabIndex={show ? 0 : -1} whileHover={{ y: -3 }} whileTap={{ scale: 0.92 }}
        className="grid size-14 place-items-center rounded-full bg-peach font-serif text-2xl text-ink shadow-glow">
        ?
      </motion.button>
    </motion.div>
  )
}

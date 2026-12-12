import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { useHideOnScroll } from '../lib/useHideOnScroll'

/**
 * Floating "?" in the corner: replay the tour or open About.
 * It slides away while you scroll down (so it never sits on top of what you're reading)
 * and comes back when you scroll up, reach the top or bottom, or a tour is running.
 */
export function HelpButton({ onTour, onAbout, forceShow }: { onTour: () => void; onAbout: () => void; forceShow?: boolean }) {
  const [open, setOpen] = useState(false)
  const hidden = useHideOnScroll()

  const show = forceShow || open || !hidden
  return (
    <motion.div data-floating className="fixed z-50" animate={{ y: show ? 0 : 120, opacity: show ? 1 : 0 }}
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
        className="grid size-14 place-items-center rounded-full bg-accent font-serif text-2xl text-on-accent shadow-glow">
        ?
      </motion.button>
    </motion.div>
  )
}

import { AnimatePresence, motion } from 'motion/react'
import { useRef, useState } from 'react'

/** Compass's original mascot: a little compass with a face. Tap it 5 times for a surprise. */
export function Mascot({ offerTour, onShowMe, onExplore, onFound }: {
  offerTour: boolean
  onShowMe: () => void
  onExplore: () => void
  onFound?: () => void
}) {
  const [spins, setSpins] = useState(0)
  const [found, setFound] = useState(false)
  const taps = useRef<number[]>([])

  function tap() {
    const now = Date.now()
    taps.current = [...taps.current.filter((t) => now - t < 3000), now]
    if (taps.current.length >= 5) {
      taps.current = []
      setSpins((n) => n + 1)
      setFound(true)
      onFound?.()
      setTimeout(() => setFound(false), 2600)
    }
  }

  return (
    <div className="relative flex flex-col items-center">
      <motion.button onClick={tap} aria-label="Compass mascot" className="relative grid size-24 place-items-center rounded-full"
        animate={{ rotate: spins * 720 }} transition={{ duration: 1.1, ease: 'easeInOut' }}
        whileHover={{ y: -3 }} whileTap={{ scale: 0.92 }}>
        <svg viewBox="0 0 64 64" className="size-24" aria-hidden="true">
          <circle cx="32" cy="32" r="28" fill="#1C1C1F" stroke="#FF9F6E" strokeWidth="2.5" />
          {[0, 90, 180, 270].map((a) => (
            <line key={a} x1="32" y1="7" x2="32" y2="11" stroke="#A39E98" strokeWidth="2" transform={`rotate(${a} 32 32)`} />
          ))}
          <path d="M32 12 L35.5 28 L32 31 L28.5 28 Z" fill="#FF9F6E" />
          <path d="M32 52 L28.5 36 L32 33 L35.5 36 Z" fill="#F4EFE9" opacity="0.85" />
          <g className="blink"><circle cx="23" cy="31" r="2.6" fill="#F4EFE9" /><circle cx="41" cy="31" r="2.6" fill="#F4EFE9" /></g>
          <circle cx="19" cy="37" r="2.4" fill="#FF9F6E" opacity="0.45" />
          <circle cx="45" cy="37" r="2.4" fill="#FF9F6E" opacity="0.45" />
          <path d="M27 39 Q32 43 37 39" fill="none" stroke="#F4EFE9" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      </motion.button>

      <AnimatePresence>
        {found && (
          <motion.p initial={{ opacity: 0, y: 6, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }}
            className="mt-2 rounded-full bg-accent px-4 py-1 font-semibold text-on-accent" role="status">
            You found me! ✨
          </motion.p>
        )}
        {offerTour && !found && (
          <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}
            className="mt-3 flex flex-col items-center gap-3 rounded-3xl border border-line bg-surface px-5 py-4">
            <p className="font-medium">Hi, I'm Compass! Want a quick tour?</p>
            <div className="flex gap-2">
              <button onClick={onShowMe} className="min-h-11 rounded-full bg-accent px-5 font-semibold text-on-accent">Show me</button>
              <button onClick={onExplore} className="min-h-11 rounded-full border border-line px-5 font-semibold">I'll explore</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

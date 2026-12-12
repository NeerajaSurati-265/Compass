import { motion, AnimatePresence } from 'motion/react'
import { useEffect, useState } from 'react'

const LINES = [
  'Asking your pores nicely…',
  'Consulting the serum council…',
  'Politely negotiating with your T-zone…',
  'Shaking the sunscreen bottle…',
  'Reading every ingredient label twice…',
  'Lining up the jars on your shelf…',
]

export function LoadingLines({ waking }: { waking: boolean }) {
  const [i, setI] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % LINES.length), 1800)
    return () => clearInterval(t)
  }, [])
  return (
    <div className="flex flex-col items-center gap-4 py-12 text-center" role="status" aria-live="polite">
      <motion.div className="text-5xl" animate={{ rotate: [0, 20, -20, 0] }}
        transition={{ repeat: Infinity, duration: 1.6 }} aria-hidden="true">🧭</motion.div>
      <div className="h-8">
        <AnimatePresence mode="wait">
          <motion.p key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
            className="text-lg font-semibold">{LINES[i]}</motion.p>
        </AnimatePresence>
      </div>
      {waking && <WakingNote />}
    </div>
  )
}

export function WakingNote() {
  return (
    <p className="rounded-2xl bg-lavender px-4 py-2 text-sm font-semibold" role="status">
      ☕ Waking up the server… the free tier naps, this can take up to a minute.
    </p>
  )
}

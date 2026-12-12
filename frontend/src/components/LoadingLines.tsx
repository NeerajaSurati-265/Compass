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
      <div className="min-h-16 px-5">
        <AnimatePresence mode="wait">
          <motion.p key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
            className="display text-2xl italic">{LINES[i]}</motion.p>
        </AnimatePresence>
      </div>
      {waking && <WakingNote />}
    </div>
  )
}

export function WakingNote() {
  return (
    <p className="rounded-full border border-line bg-raised px-4 py-2 text-sm text-paper" role="status">
      ☕ Waking up the server… the free tier naps, this can take up to a minute.
    </p>
  )
}

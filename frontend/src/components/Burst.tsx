import { motion } from 'motion/react'

/** A quick burst of emoji particles, e.g. ✨ for "that's me" and 🙅 for "not me". */
export function Burst({ emoji, side }: { emoji: string; side: 'left' | 'right' }) {
  const dir = side === 'right' ? 1 : -1
  return (
    <div className="pointer-events-none absolute inset-0 z-20 overflow-visible" aria-hidden="true">
      {Array.from({ length: 8 }, (_, i) => {
        const angle = (-60 + i * 17) * (Math.PI / 180)
        return (
          <motion.span key={i} className="absolute top-1/2 text-2xl" style={{ [side]: '-0.5rem' }}
            initial={{ x: 0, y: 0, opacity: 1, scale: 0.6 }}
            animate={{ x: dir * Math.cos(angle) * 110, y: Math.sin(angle) * 110, opacity: 0, scale: 1.3 }}
            transition={{ duration: 0.7, ease: 'easeOut' }}>
            {emoji}
          </motion.span>
        )
      })}
    </div>
  )
}

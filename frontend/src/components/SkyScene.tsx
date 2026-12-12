import { AnimatePresence, motion } from 'motion/react'
import { useMemo } from 'react'
import { seeded } from '../lib/motion'

/**
 * Full-screen background for the routine page: a sunrise for AM and a starry night for PM.
 * Kept dark where text sits (the top), so contrast stays AA; cards sit on solid surfaces anyway.
 */
export function SkyScene({ time }: { time: 'am' | 'pm' }) {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10" aria-hidden="true">
      <AnimatePresence initial={false}>
        <motion.div key={time} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          exit={{ opacity: 0 }} transition={{ duration: 0.9 }}>
          {time === 'am' ? <Sunrise /> : <Night />}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

function Sunrise() {
  return (
    <div className="absolute inset-0"
      style={{
        background:
          'radial-gradient(120% 55% at 50% 108%, rgb(255 159 110 / 0.30), transparent 60%),' +
          'linear-gradient(180deg, #0A0A0B 0%, #160E17 40%, #2A1420 72%, #3A1A1E 100%)',
      }}>
      <div className="absolute bottom-[-12vh] left-1/2 size-[46vh] -translate-x-1/2 rounded-full"
        style={{ background: 'radial-gradient(circle, rgb(255 159 110 / 0.35), transparent 65%)' }} />
    </div>
  )
}

function Night() {
  const stars = useMemo(() => {
    const rand = seeded(7)
    return Array.from({ length: 42 }, () => ({
      left: rand() * 100, top: rand() * 85, size: 1 + rand() * 2.2, delay: rand() * 4, dur: 2.5 + rand() * 3,
    }))
  }, [])
  return (
    <div className="absolute inset-0" style={{ background: 'linear-gradient(180deg, #04050C 0%, #080C22 55%, #0E1430 100%)' }}>
      {stars.map((s, i) => (
        <span key={i} className="absolute rounded-full bg-paper"
          style={{ left: `${s.left}%`, top: `${s.top}%`, width: s.size, height: s.size,
            animation: `twinkle ${s.dur}s ${-s.delay}s ease-in-out infinite` }} />
      ))}
      <div className="absolute right-[12%] top-[10%] size-16 rounded-full bg-paper/90 shadow-[0_0_60px_12px_rgb(244_239_233/0.18)]" />
    </div>
  )
}

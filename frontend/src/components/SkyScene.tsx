import { AnimatePresence, motion } from 'motion/react'
import { useMemo } from 'react'
import { seeded } from '../lib/motion'

/**
 * Full-screen background for the routine page: a light dawn for AM and a starry night for PM
 * (the page itself switches to the dark theme at night). Cards sit on solid surfaces, so contrast stays AA.
 */
export function SkyScene({ time }: { time: 'am' | 'pm' }) {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10" aria-hidden="true">
      <AnimatePresence initial={false}>
        <motion.div key={time} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          exit={{ opacity: 0 }} transition={{ duration: 0.9 }}>
          {time === 'am' ? <Dawn /> : <Night />}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

function Dawn() {
  return (
    <div className="absolute inset-0"
      style={{
        background:
          'radial-gradient(120% 50% at 50% 110%, rgb(255 159 110 / 0.32), transparent 62%),' +
          'linear-gradient(180deg, #FBF8F3 0%, #EEF7F5 45%, #E4F2F0 70%, #FCE9DD 100%)',
      }}>
      <div className="absolute bottom-[-14vh] left-1/2 size-[44vh] -translate-x-1/2 rounded-full"
        style={{ background: 'radial-gradient(circle, rgb(255 190 150 / 0.55), rgb(255 159 110 / 0.18) 45%, transparent 68%)' }} />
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

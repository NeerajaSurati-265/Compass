import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { seeded } from '../lib/motion'

const COLORS = ['#FF9F6E', '#3CC2BC', '#9CC4A4', '#FFD2BA', '#C9A7E0']

/** A one-off confetti shower when a routine lands. Removes itself; hidden for reduced motion. */
export function Confetti({ seed = 1 }: { seed?: number }) {
  const [alive, setAlive] = useState(true)
  useEffect(() => { const t = setTimeout(() => setAlive(false), 3200); return () => clearTimeout(t) }, [])
  const pieces = useMemo(() => {
    const rand = seeded(seed)
    return Array.from({ length: 40 }, (_, i) => ({
      left: rand() * 100, delay: rand() * 0.5, dur: 1.8 + rand() * 1.2, cx: (rand() - 0.5) * 160,
      cr: (rand() - 0.5) * 900, w: 6 + rand() * 6, h: 8 + rand() * 8, color: COLORS[i % COLORS.length],
    }))
  }, [seed])
  if (!alive) return null
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-0" aria-hidden="true">
      {pieces.map((p, i) => (
        <span key={i} className="confetti-piece absolute -top-4 rounded-[2px]"
          style={{ left: `${p.left}%`, width: p.w, height: p.h, background: p.color, '--cx': `${p.cx}px`, '--cr': `${p.cr}deg`,
            animation: `confetti ${p.dur}s ${p.delay}s cubic-bezier(.2,.6,.4,1) forwards` } as CSSProperties} />
      ))}
    </div>
  )
}

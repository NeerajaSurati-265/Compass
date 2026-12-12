import { useMemo, type CSSProperties } from 'react'
import { seeded } from '../lib/motion'
import type { Mode } from '../types'

/**
 * Light weather particles behind the routine for the chosen mood.
 * CSS transforms only, capped counts, hidden for reduced motion (see index.css).
 */
export function MoodEffects({ mode }: { mode: Mode }) {
  const particles = useMemo(() => {
    const rand = seeded(mode.length * 13 + 1)
    const count = mode === 'humid' ? 18 : mode === 'dry_cold' ? 20 : mode === 'travel' ? 5 : 0
    return Array.from({ length: count }, (_, i) => ({
      left: rand() * 100, delay: rand() * 10, dur: mode === 'travel' ? 14 + rand() * 8 : 7 + rand() * 6,
      sway: (rand() - 0.5) * 80, size: 0.8 + rand() * 0.8, top: 8 + rand() * 70, i,
    }))
  }, [mode])

  if (mode === 'default' || mode === 'lazy') return null   // lazy shows a sleepy mascot by the chips instead
  return (
    <div className="pointer-events-none fixed inset-0 -z-[5] overflow-hidden" aria-hidden="true" data-mood={mode}>
      {particles.map((p) => {
        if (mode === 'travel') {
          return (
            <span key={p.i} className="weather-particle absolute -left-[10vw] text-3xl opacity-70"
              style={{ top: `${p.top}%`, animation: `fly ${p.dur}s ${-p.delay}s linear infinite` }}>
              {p.i % 2 ? '✈️' : '🧳'}
            </span>
          )
        }
        const style = { left: `${p.left}%`, '--sway': `${p.sway}px`, fontSize: `${p.size}rem`,
          animation: `${mode === 'dry_cold' ? 'fall-spin' : 'fall'} ${p.dur}s ${-p.delay}s linear infinite` } as CSSProperties
        return mode === 'humid'
          ? <span key={p.i} className="weather-particle absolute -top-8 opacity-60" style={style}>💧</span>
          : <span key={p.i} className="weather-particle absolute -top-8 text-[color:var(--fx-snow)]" style={style}>❄</span>
      })}
    </div>
  )
}

/** Shown next to the mood chips on a lazy day: the mascot, asleep. */
export function SleepyMascot() {
  return (
    <div className="flex items-center gap-2" role="img" aria-label="Sleepy compass mascot">
      <svg viewBox="0 0 64 64" className="size-12">
        <circle cx="32" cy="32" r="28" fill="#1C1C1F" stroke="#FF9F6E" strokeWidth="2.5" />
        <path d="M19 31 Q23 34 27 31 M37 31 Q41 34 45 31" fill="none" stroke="#F4EFE9" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M28 41 Q32 43 36 41" fill="none" stroke="#F4EFE9" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <span className="relative h-8 w-8 font-serif text-accent-ink" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <span key={i} className="weather-particle absolute bottom-0 left-0 italic"
            style={{ animation: `zzz 2.4s ${i * 0.8}s ease-out infinite`, fontSize: `${0.8 + i * 0.2}rem` }}>z</span>
        ))}
      </span>
      <span className="text-sm text-muted">Lazy mode: 3 steps max</span>
    </div>
  )
}

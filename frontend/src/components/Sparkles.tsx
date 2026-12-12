import type { CSSProperties } from 'react'

/** A one-off sparkle burst, used when a routine is ready. Hidden for reduced motion (see index.css). */
export function Sparkles({ count = 14 }: { count?: number }) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => {
        const angle = (i / count) * Math.PI * 2
        const dist = 70 + (i % 3) * 30
        return (
          <span key={i} className="sparkle absolute left-1/2 top-10 text-xl"
            style={{
              '--dx': `${Math.cos(angle) * dist}px`, '--dy': `${Math.sin(angle) * dist}px`,
              animationDelay: `${(i % 4) * 60}ms`,
            } as CSSProperties}>
            {i % 2 ? '✨' : '✦'}
          </span>
        )
      })}
    </div>
  )
}

import { motion } from 'motion/react'

/** A little jar that fills with glowing cream as the quiz progresses. */
export function JarProgress({ done, total }: { done: number; total: number }) {
  const pct = total ? done / total : 0
  const fillTop = 18 + (1 - pct) * 52   // jar body runs from y=18 to y=70
  return (
    <div className="flex items-center gap-3" role="progressbar" aria-valuemin={0} aria-valuemax={total}
      aria-valuenow={done} aria-label="Quiz progress">
      <svg viewBox="0 0 60 76" className={`h-16 w-12 ${pct > 0 ? 'animate-glow' : ''}`} aria-hidden="true">
        <defs>
          <clipPath id="jar-body"><rect x="6" y="18" width="48" height="52" rx="12" /></clipPath>
          <linearGradient id="jar-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#FFD2BA" />
            <stop offset="1" stopColor="#FF9F6E" />
          </linearGradient>
        </defs>
        <rect x="12" y="4" width="36" height="12" rx="4" fill="#1C1C1F" stroke="var(--color-paper)" strokeWidth="2" />
        <g clipPath="url(#jar-body)">
          <motion.rect x="6" width="48" height="60" fill="url(#jar-fill)"
            initial={false} animate={{ y: fillTop }} transition={{ type: 'spring', stiffness: 120, damping: 18 }} />
        </g>
        <rect x="6" y="18" width="48" height="52" rx="12" fill="none" stroke="var(--color-paper)" strokeWidth="2.5" />
        <path d="M14 28 Q14 24 18 24" stroke="white" strokeWidth="3" fill="none" strokeLinecap="round" />
      </svg>
      <span className="label-num">{String(done).padStart(2, '0')} / {String(total).padStart(2, '0')}</span>
    </div>
  )
}

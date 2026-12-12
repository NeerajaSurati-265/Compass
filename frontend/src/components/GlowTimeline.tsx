import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import type { TimelineStop } from '../types'

const WEEKS = [1, 2, 4, 8] as const

/** A 4-stop slider: what to expect in week 1 → 2 → 4 → 8, plus one tip each. */
export function GlowTimeline({ stops, onUse }: { stops: TimelineStop[]; onUse?: () => void }) {
  const [i, setI] = useState(0)
  const stop = stops.find((s) => s.week === WEEKS[i])

  return (
    <section data-tour="timeline" id="timeline" className="rounded-3xl border border-line bg-surface p-5">
      <p className="label-num">Glow-up timeline</p>
      <h2 className="display mt-2 text-3xl">What to <em>expect</em></h2>

      <label htmlFor="week-slider" className="sr-only">Week</label>
      <input id="week-slider" type="range" min={0} max={WEEKS.length - 1} step={1} value={i}
        onChange={(e) => { setI(Number(e.target.value)); onUse?.() }}
        aria-valuetext={`Week ${WEEKS[i]}`}
        className="mt-5 h-11 w-full cursor-pointer accent-[var(--color-accent-ink)]" />
      <div className="flex justify-between text-sm" aria-hidden="true">
        {WEEKS.map((w, n) => (
          <button key={w} tabIndex={-1} onClick={() => { setI(n); onUse?.() }}
            className={`min-h-11 min-w-11 ${n === i ? 'font-semibold text-accent-ink' : 'text-muted'}`}>
            Wk {w}
          </button>
        ))}
      </div>

      <div className="mt-2 min-h-32">
        <AnimatePresence mode="wait">
          <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}>
            {stop ? (
              <>
                <p className="text-lg">{stop.expectation}</p>
                <p className="mt-3 rounded-2xl bg-raised px-4 py-3 text-muted">
                  <span className="font-semibold text-sage-ink">Tip · </span>{stop.tip}
                </p>
              </>
            ) : (
              <p className="text-muted">Nothing for this week yet. Keep going gently ✨</p>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
      <p className="mt-3 text-xs text-muted">Everyone's skin is different. These are gentle expectations, not promises.</p>
    </section>
  )
}

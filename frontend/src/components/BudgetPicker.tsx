import { motion } from 'motion/react'
import { rupees } from '../lib/steps'

export const BUDGET_MIN = 500
export const BUDGET_MAX = 5000
export const BUDGET_STEP = 100
// ₹800, not ₹700: the cheapest clash-free core set (cleanser + moisturiser + SPF) is ₹773.
const PRESETS: (number | null)[] = [800, 1500, 3000, null]

export const BUDGET_QUESTION = 'How much do you want to spend on your routine?'

/** One-time spend for the whole routine. null = no limit. */
export function BudgetPicker({ value, onChange, id = 'budget' }: {
  value: number | null
  onChange: (v: number | null) => void
  id?: string
}) {
  const slider = value ?? BUDGET_MAX
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="font-semibold">{BUDGET_QUESTION}</label>
        <span className="shrink-0 text-2xl font-semibold tabular-nums text-accent-ink" aria-live="polite">
          {value === null ? 'No limit' : rupees(value)}
        </span>
      </div>
      <input id={id} type="range" min={BUDGET_MIN} max={BUDGET_MAX} step={BUDGET_STEP} value={slider}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-valuetext={value === null ? 'No limit' : rupees(value)}
        className="h-11 w-full cursor-pointer accent-[var(--color-accent-ink)]" />
      <div className="flex flex-wrap gap-2" role="group" aria-label="Budget presets">
        {PRESETS.map((p) => {
          const active = value === p
          return (
            <motion.button key={p ?? 'none'} type="button" whileTap={{ scale: 0.94 }} aria-pressed={active}
              onClick={() => onChange(p)}
              className={`min-h-11 rounded-full border px-4 text-sm font-semibold transition-colors ${
                active ? 'border-accent bg-accent text-on-accent' : 'border-line bg-raised text-paper hover:border-accent/60'}`}>
              {p === null ? 'No limit' : rupees(p)}
            </motion.button>
          )
        })}
      </div>
      <p className="text-sm text-muted">A one-time total for all the products. Same product AM and PM counts once.</p>
    </div>
  )
}

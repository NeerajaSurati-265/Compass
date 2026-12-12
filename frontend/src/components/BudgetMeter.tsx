import { motion } from 'motion/react'
import { rupees } from '../lib/steps'
import type { RoutineOut } from '../types'

/** "Total ₹X of ₹Y budget" with a peach fill; just the total when there is no budget. */
export function BudgetMeter({ routine }: { routine: RoutineOut }) {
  const total = routine.total_price_inr
  const budget = routine.budget_inr ?? null
  if (budget === null) {
    return (
      <p className="text-center text-sm text-muted">
        Whole routine: <span className="font-semibold text-paper">{rupees(total)}</span> · each product counted once
      </p>
    )
  }
  const within = routine.within_budget ?? total <= budget
  const pct = Math.min(100, Math.round((total / budget) * 100))
  return (
    <div className="rounded-3xl border border-line bg-surface p-4" id="budget">
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-semibold">
          Total <span className="text-peach">{rupees(total)}</span> of {rupees(budget)} budget
        </p>
        {within && <span className="text-sage" aria-label="Within budget">✓ within</span>}
      </div>
      <div className="mt-3 h-3 overflow-hidden rounded-full bg-raised" role="meter" aria-valuemin={0}
        aria-valuemax={budget} aria-valuenow={total} aria-label="Routine cost against budget">
        <motion.div className="h-full rounded-full bg-peach" initial={{ width: 0 }} animate={{ width: `${pct}%` }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} />
      </div>
      <p className="mt-2 text-sm text-muted">
        {within
          ? `₹${(budget - total).toLocaleString('en-IN')} left over. Each product counted once.`
          : `This is the leanest routine Compass could build: cleanser, moisturiser and SPF are the essentials, so it's a little over. Try a higher budget for a serum.`}
      </p>
    </div>
  )
}

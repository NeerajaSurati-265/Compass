import { motion } from 'motion/react'
import { rupees } from '../lib/steps'
import type { RoutineOut, Tier } from '../types'

export const TIER_LABEL: Record<Tier, string> = {
  essentials: 'Essentials', standard: 'Standard', complete: 'Complete', gentle: 'Gentle',
}

/**
 * "Complete routine · ₹2,640 of ₹3,000" with a peach meter. The tier says how full the routine is
 * (the budget shapes it); the note says why, e.g. "you don't need to spend more".
 */
export function BudgetMeter({ routine }: { routine: RoutineOut }) {
  const total = routine.total_price_inr
  const budget = routine.budget_inr ?? null
  const tier = routine.tier ? `${TIER_LABEL[routine.tier]} routine` : 'Whole routine'
  const note = routine.tier_note
  const within = budget === null ? null : (routine.within_budget ?? total <= budget)
  const pct = budget ? Math.min(100, Math.round((total / budget) * 100)) : 0

  return (
    <div className="rounded-3xl border border-line bg-surface p-4" id="budget">
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-semibold" data-testid="tier-title">
          {tier} · <span className="text-accent-ink">{rupees(total)}</span>{budget !== null && <> of {rupees(budget)}</>}
        </p>
        {within && <span className="shrink-0 text-sage-ink" aria-label="Within budget">✓ within</span>}
      </div>
      {budget !== null && (
        <div className="mt-3 h-3 overflow-hidden rounded-full bg-raised" role="meter" aria-valuemin={0}
          aria-valuemax={budget} aria-valuenow={total} aria-label={`Total ${rupees(total)} of ${rupees(budget)} budget`}>
          <motion.div className="h-full rounded-full bg-peach" initial={{ width: 0 }} animate={{ width: `${pct}%` }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} />
        </div>
      )}
      <p className="mt-2 text-sm text-muted">
        {budget === null
          ? 'No budget limit. Each product counted once.'
          : within
            ? `Total ${rupees(total)} of ${rupees(budget)} budget · ${rupees(budget - total)} left over. Each product counted once.`
            : `This is the leanest routine Compass could build: cleanser, moisturiser and SPF are the essentials, so it's a little over. Try a higher budget for a serum.`}
      </p>
      {note && <p className="mt-1 text-sm font-medium text-paper">{note}</p>}
    </div>
  )
}

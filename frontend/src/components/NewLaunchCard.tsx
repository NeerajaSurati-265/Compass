import { motion } from 'motion/react'
import { rupees, thumb } from '../lib/steps'
import type { NewLaunch } from '../types'

/** "Try something new ✨": one new launch picked for you. An optional extra, not in the routine or its total. */
export function NewLaunchCard({ pick }: { pick: NewLaunch }) {
  return (
    <motion.section id="new" data-tour="new-launch" aria-labelledby="new-launch-title"
      initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6, duration: 0.5 }}
      className="relative rounded-3xl border-2 border-dashed border-accent/60 bg-accent-soft p-4">
      <span aria-hidden="true"
        className="absolute -right-2 -top-3 rotate-6 rounded-full bg-peach px-3 py-1 text-xs font-bold tracking-wider text-on-accent
          shadow-[0_0_0_3px_var(--color-surface)]">
        NEW
      </span>
      <p className="label-num">Optional extra · not in your total</p>
      <h2 id="new-launch-title" className="display mt-1 text-2xl">Try something <em>new</em> ✨</h2>
      <div className="mt-3 flex items-center gap-4">
        {pick.image && (
          <img src={thumb(pick.image)} alt="" loading="lazy" width={80} height={80}
            className="size-20 shrink-0 rounded-2xl bg-tile object-cover shadow-soft" />
        )}
        <div className="min-w-0">
          <p className="font-semibold leading-snug">{pick.name}</p>
          <p className="mt-1 text-sm text-muted">{pick.reason}</p>
          <p className="mt-1 font-semibold text-accent-ink">+{rupees(pick.price_inr)}</p>
        </div>
      </div>
      <a href={pick.url} target="_blank" rel="noopener noreferrer"
        className="mt-3 inline-flex min-h-11 items-center rounded-full border border-accent/70 bg-surface px-4 font-semibold
          text-accent-ink hover:bg-accent hover:text-on-accent">
        View on Pilgrim ↗<span className="sr-only"> (opens in a new tab)</span>
      </a>
    </motion.section>
  )
}

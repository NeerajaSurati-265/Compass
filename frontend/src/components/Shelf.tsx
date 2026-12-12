import { motion } from 'motion/react'
import { STEP_EMOJI, STEP_LABEL, rupees, thumb } from '../lib/steps'
import type { StepOut } from '../types'

const PER_ROW = 4

/** Products drop onto a wooden bathroom shelf, in step order. Remount (new key) to replay. */
export function Shelf({ steps, onOpen }: { steps: StepOut[]; onOpen: (s: StepOut) => void }) {
  if (!steps.length) {
    return (
      <div className="rounded-3xl border border-dashed border-line px-4 py-10 text-center">
        <p className="text-4xl" aria-hidden="true">🪞</p>
        <p className="mt-2 font-semibold">Your shelf is waiting ✨</p>
      </div>
    )
  }
  const rows: StepOut[][] = []
  for (let i = 0; i < steps.length; i += PER_ROW) rows.push(steps.slice(i, i + PER_ROW))

  return (
    <div className="flex flex-col gap-2">
      <div className="rounded-3xl border border-line bg-gradient-to-b from-surface to-raised px-3 pt-6">
        {rows.map((row, r) => (
          <div key={r} className="mb-4">
            <ol className="grid grid-cols-4 gap-2 px-1" start={r * PER_ROW + 1}>
              {row.map((s, i) => {
                const n = r * PER_ROW + i
                return (
                  <li key={s.product_id + s.step} className="flex justify-center">
                    <motion.button
                      data-tour={n === 0 ? 'product' : undefined}
                      onClick={() => onOpen(s)}
                      initial={{ y: -180, opacity: 0, rotate: -6 }}
                      animate={{ y: 0, opacity: 1, rotate: 0 }}
                      transition={{ type: 'spring', stiffness: 260, damping: 14, delay: 0.15 + n * 0.2 }}
                      whileHover={{ y: -6 }} whileTap={{ scale: 0.94 }}
                      className="flex w-full flex-col items-center gap-1 rounded-2xl p-1"
                      aria-label={`Step ${n + 1}, ${STEP_LABEL[s.category]}: ${s.name}. Tap for details.`}
                    >
                      <span className="relative">
                        <span className="absolute -left-1 -top-1 z-10 grid size-6 place-items-center rounded-full bg-accent text-xs font-bold text-on-accent">
                          {n + 1}
                        </span>
                        {s.image ? (
                          <img src={thumb(s.image)} alt="" loading="lazy" width={72} height={72}
                            className="size-[68px] rounded-2xl bg-tile object-cover shadow-soft sm:size-20" />
                        ) : (
                          <span className="grid size-[68px] place-items-center rounded-2xl bg-tile text-3xl shadow-soft sm:size-20">
                            {STEP_EMOJI[s.category]}
                          </span>
                        )}
                      </span>
                      <span className="text-sm font-medium">{STEP_LABEL[s.category]}</span>
                      {s.optional && <span className="text-xs font-semibold text-warm-ink">optional</span>}
                    </motion.button>
                  </li>
                )
              })}
            </ol>
            {/* the plank */}
            <div className="-mx-1 mt-1 h-3 rounded-full bg-wood shadow-[0_6px_0_-1px_var(--color-wood-dark)]" aria-hidden="true" />
          </div>
        ))}
      </div>

      <ol className="flex flex-col gap-2">
        {steps.map((s, n) => (
          <li key={s.product_id + s.step}>
            <motion.button onClick={() => onOpen(s)} whileHover={{ x: 3 }} whileTap={{ scale: 0.98 }}
              className="flex min-h-12 w-full items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-left hover:border-accent/50">
              <span className="display w-8 shrink-0 text-xl text-accent-ink">{String(n + 1).padStart(2, '0')}</span>
              <span className="flex-1">
                <span className="label-num block">
                  {STEP_LABEL[s.category]}
                  {s.optional && <span className="ml-2 rounded-full border border-line px-2 py-0.5 normal-case tracking-normal text-warm-ink">optional · weekly</span>}
                </span>
                <span className="block font-semibold leading-snug">{s.name}</span>
                <span className="mt-0.5 block text-accent-ink">{rupees(s.price_inr)}</span>
              </span>
              <span className="shrink-0 text-muted" aria-hidden="true">→</span>
            </motion.button>
          </li>
        ))}
      </ol>
    </div>
  )
}

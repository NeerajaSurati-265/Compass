import { AnimatePresence, motion } from 'motion/react'
import { rupees } from '../lib/steps'
import { CONCERN_LABELS, SKIN_TYPE_LABELS, type Concern, type SkinProfile } from '../types'

const STICKER_TILT = [-3, 2, -1.5, 3, -2.5, 1.5]

/** The AI's reading of your skin as chips you can remove. */
export function ConcernChips({ profile, onChange }: {
  profile: SkinProfile
  onChange: (p: SkinProfile) => void
}) {
  const removeConcern = (c: Concern) => onChange({ ...profile, concerns: profile.concerns.filter((x) => x !== c) })
  const chips: { key: string; label: string; tone: string; remove: () => void }[] = [
    ...(profile.skin_type ? [{
      key: 'type', label: SKIN_TYPE_LABELS[profile.skin_type], tone: 'border-sage/50 text-sage-ink',
      remove: () => onChange({ ...profile, skin_type: null }),
    }] : []),
    ...profile.concerns.map((c) => ({ key: c, label: CONCERN_LABELS[c], tone: 'border-accent/50 text-paper', remove: () => removeConcern(c) })),
    ...(profile.budget_inr != null ? [{
      key: 'budget', label: `≤ ${rupees(profile.budget_inr)}`, tone: 'border-accent text-accent-ink',
      remove: () => onChange({ ...profile, budget_inr: null }),   // removing it = no limit
    }] : []),
    ...(profile.sensitivity !== 'low' ? [{
      key: 'sens', label: `${profile.sensitivity} sensitivity`, tone: 'border-line text-muted',
      remove: () => onChange({ ...profile, sensitivity: 'low' as const }),
    }] : []),
  ]

  if (!chips.length) {
    return <p className="text-muted">No skin notes yet. Tell Compass a little about your skin ✨</p>
  }
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Your skin profile">
      <AnimatePresence initial={false}>
        {chips.map((chip, i) => (
          // Die-cut sticker look: a light outline, a small tilt, and you can drag it a little (it snaps back).
          <motion.li key={chip.key} layout initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1, rotate: STICKER_TILT[i % STICKER_TILT.length] }}
            exit={{ scale: 0.6, opacity: 0 }} transition={{ type: 'spring', stiffness: 400, damping: 22 }}
            drag="x" dragSnapToOrigin dragElastic={0.35} whileDrag={{ scale: 1.08, rotate: 0, zIndex: 10 }}
            className="cursor-grab touch-pan-y active:cursor-grabbing">
            <span className={`inline-flex min-h-11 items-center gap-1 rounded-full border bg-raised ${chip.tone} py-1 pl-4 pr-1 font-medium
              shadow-[0_0_0_3px_var(--color-paper),0_8px_18px_-8px_rgb(0_0_0/0.8)]`}>
              {chip.label}
              <button onClick={chip.remove} aria-label={`Remove ${chip.label}`}
                className="grid size-9 place-items-center rounded-full text-lg hover:bg-line">×</button>
            </span>
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  )
}

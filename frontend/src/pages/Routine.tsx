import { motion } from 'motion/react'
import { useState, type ReactNode } from 'react'
import { BudgetMeter } from '../components/BudgetMeter'
import { Button } from '../components/Button'
import { Confetti } from '../components/Confetti'
import { DermNotice } from '../components/DermNotice'
import { NewLaunchCard } from '../components/NewLaunchCard'
import { ProductCard } from '../components/ProductCard'
import { Shelf } from '../components/Shelf'
import type { RoutineOut, StepOut } from '../types'

export type TimeOfDay = 'am' | 'pm'

export function Routine({ routine, shelfKey, time, onTime, busy, celebrate = true, showNewLaunch = true, children, onEdit, onRestart, onOpenProduct }: {
  routine: RoutineOut
  shelfKey: string          // change it to replay the drop animation (and the confetti)
  time: TimeOfDay           // lifted up so the page background can follow it
  onTime: (t: TimeOfDay) => void
  busy?: ReactNode          // shown instead of the shelf while a new routine loads
  celebrate?: boolean       // confetti when a routine lands (off during the tour)
  showNewLaunch?: boolean   // the 'Try something new' card (hidden on lazy days)
  children?: ReactNode      // timeline, modes and share card go in the second column
  onEdit: () => void
  onRestart: () => void
  onOpenProduct?: () => void
}) {
  const [open, setOpen] = useState<StepOut | null>(null)
  const steps = time === 'am' ? routine.am : routine.pm

  return (
    <section className="relative mx-auto max-w-6xl px-5 pt-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-8">
      {celebrate && <Confetti key={shelfKey} seed={shelfKey.length + Number(shelfKey.slice(-3) || 1)} />}

      <div className="flex flex-col gap-5 lg:sticky lg:top-24">
        <div className="text-center lg:text-left">
          <p className="label-num">Your routine</p>
          <h1 className="display mt-2 text-[clamp(3rem,10vw,5rem)]">Ready to <em>glow</em></h1>
          <p className="mt-3 text-muted">{routine.summary}</p>
          <span className={`mt-3 inline-block rounded-full border bg-ink/60 px-3 py-1 text-sm font-medium ${
            routine.source === 'ai' ? 'border-accent/60 text-accent-ink' : 'border-sage/60 text-sage-ink'}`}
            title={routine.source === 'ai' ? 'Picked by the AI from Pilgrim products, then checked in code'
              : 'A rule-based routine used when the AI is unavailable'}>
            {routine.source === 'ai' ? '✨ Picked by AI' : '🧰 Backup routine'}
          </span>
        </div>

        {routine.needs_dermatologist && <DermNotice />}

        <div data-tour="ampm" role="tablist" aria-label="Morning or night routine"
          className="mx-auto flex rounded-full border border-line bg-surface p-1 lg:mx-0 lg:self-start">
          {(['am', 'pm'] as const).map((t) => (
            <button key={t} role="tab" aria-selected={time === t} onClick={() => onTime(t)}
              className={`relative min-h-11 rounded-full px-6 font-semibold ${time === t ? 'text-on-accent' : 'text-paper'}`}>
              {time === t && (
                <motion.span layoutId="ampm-pill" className="absolute inset-0 rounded-full bg-accent"
                  transition={{ type: 'spring', stiffness: 400, damping: 30 }} />
              )}
              <span className="relative">{t === 'am' ? '☀️ Morning' : '🌙 Night'}</span>
            </button>
          ))}
        </div>

        <div id="shelf">{busy ?? <Shelf key={shelfKey + time} steps={steps}
          onOpen={(s) => { setOpen(s); onOpenProduct?.() }} />}</div>

        {!busy && showNewLaunch && routine.new_launch && <NewLaunchCard pick={routine.new_launch} />}

        <BudgetMeter key={shelfKey} routine={routine} />

        <div className="flex flex-wrap justify-center gap-3 lg:justify-start">
          <Button variant="secondary" onClick={onEdit}>✏️ Edit my skin profile</Button>
          <Button variant="ghost" onClick={onRestart}>Start over</Button>
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-5 lg:mt-0">{children}</div>

      <ProductCard step={open} onClose={() => setOpen(null)} />
    </section>
  )
}

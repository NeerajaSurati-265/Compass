import { motion } from 'motion/react'
import { useState, type ReactNode } from 'react'
import { Button } from '../components/Button'
import { DermNotice } from '../components/DermNotice'
import { ProductCard } from '../components/ProductCard'
import { Shelf } from '../components/Shelf'
import { Sparkles } from '../components/Sparkles'
import { rupees } from '../lib/steps'
import type { RoutineOut, StepOut } from '../types'

export function Routine({ routine, shelfKey, busy, children, onEdit, onRestart, onOpenProduct }: {
  routine: RoutineOut
  shelfKey: string          // change it to replay the drop animation
  busy?: ReactNode          // shown instead of the shelf while a new routine loads
  children?: ReactNode      // timeline, modes and share card go below the shelf
  onEdit: () => void
  onRestart: () => void
  onOpenProduct?: () => void
}) {
  const [time, setTime] = useState<'am' | 'pm'>('am')
  const [open, setOpen] = useState<StepOut | null>(null)
  const steps = time === 'am' ? routine.am : routine.pm

  return (
    <section className="mx-auto flex max-w-xl flex-col gap-5 px-5 pt-4">
      <div className="relative text-center">
        <Sparkles key={shelfKey} />
        <p className="label-num">Your routine</p>
        <h1 className="display mt-2 text-5xl">Ready to <em>glow</em></h1>
        <p className="mt-3 text-muted">{routine.summary}</p>
        <span className={`mt-3 inline-block rounded-full border px-3 py-1 text-sm font-medium ${
          routine.source === 'ai' ? 'border-peach/60 text-peach' : 'border-sage/60 text-sage'}`}
          title={routine.source === 'ai' ? 'Picked by the AI from Pilgrim products, then checked in code'
            : 'A rule-based routine used when the AI is unavailable'}>
          {routine.source === 'ai' ? '✨ Picked by AI' : '🧰 Backup routine'}
        </span>
      </div>

      {routine.needs_dermatologist && <DermNotice />}

      <div data-tour="ampm" role="tablist" aria-label="Morning or night routine"
        className="mx-auto flex rounded-full border border-line bg-surface p-1">
        {(['am', 'pm'] as const).map((t) => (
          <button key={t} role="tab" aria-selected={time === t} onClick={() => setTime(t)}
            className={`relative min-h-11 rounded-full px-6 font-semibold ${time === t ? 'text-ink' : 'text-paper'}`}>
            {time === t && (
              <motion.span layoutId="ampm-pill" className="absolute inset-0 rounded-full bg-peach"
                transition={{ type: 'spring', stiffness: 400, damping: 30 }} />
            )}
            <span className="relative">{t === 'am' ? '☀️ Morning' : '🌙 Night'}</span>
          </button>
        ))}
      </div>

      <div id="shelf">{busy ?? <Shelf key={shelfKey + time} steps={steps}
        onOpen={(s) => { setOpen(s); onOpenProduct?.() }} />}</div>

      <p className="text-center text-sm text-muted">
        Whole routine: <span className="font-semibold text-paper">{rupees(routine.total_price_inr)}</span> · each product counted once
      </p>

      {children}

      <div className="flex flex-wrap justify-center gap-3">
        <Button variant="secondary" onClick={onEdit}>✏️ Edit my skin profile</Button>
        <Button variant="ghost" onClick={onRestart}>Start over</Button>
      </div>

      <ProductCard step={open} onClose={() => setOpen(null)} />
    </section>
  )
}

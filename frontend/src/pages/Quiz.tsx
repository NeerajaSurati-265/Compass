import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useState } from 'react'
import { BudgetPicker } from '../components/BudgetPicker'
import { Blobs } from '../components/Blobs'
import { Burst } from '../components/Burst'
import { Button } from '../components/Button'
import { JarProgress } from '../components/JarProgress'
import { SwipeCard } from '../components/SwipeCard'
import { vibrate } from '../lib/motion'
import { QUIZ_CARDS, quizToProfile } from '../lib/quiz'
import type { SkinProfile } from '../types'

// 8 swipe cards + 1 budget card at the end.
const TOTAL = QUIZ_CARDS.length + 1
const pad = (n: number) => String(n).padStart(2, '0')

// The exiting card reads the latest direction through AnimatePresence's `custom`.
const flyOut = {
  exit: (dir: number) => ({ x: dir * 420, opacity: 0, rotate: dir * 18, transition: { duration: 0.3 } }),
}

export function Quiz({ onDone, onSkip }: { onDone: (p: SkinProfile) => void; onSkip: () => void }) {
  const [index, setIndex] = useState(0)
  const [yes, setYes] = useState<Set<string>>(new Set())
  const [direction, setDirection] = useState(1)
  const [budget, setBudget] = useState<number | null>(1500)
  const [burst, setBurst] = useState<{ id: number; yes: boolean } | null>(null)
  const card = QUIZ_CARDS[index]          // undefined on the budget card

  const answer = useCallback((isMe: boolean) => {
    if (!card) return
    const next = new Set(yes)
    if (isMe) next.add(card.id); else next.delete(card.id)
    setYes(next)
    setDirection(isMe ? 1 : -1)
    setBurst({ id: Date.now(), yes: isMe })
    vibrate(15)
    setIndex(index + 1)
  }, [card, index, yes])

  const back = () => { if (index > 0) { setDirection(-1); setIndex(index - 1) } }
  const finish = () => onDone({ ...quizToProfile(yes), budget_inr: budget })

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return   // arrows move the budget slider
      if (e.key === 'ArrowRight') answer(true)
      if (e.key === 'ArrowLeft') answer(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [answer])

  return (
    <section className="relative isolate mx-auto flex max-w-md flex-col items-center gap-5 px-5 pt-4 lg:max-w-lg">
      <Blobs />
      <GiantBackdrop word={card ? 'SWIPE' : 'BUDGET'} />
      <div className="flex w-full items-center justify-between">
        <JarProgress done={index} total={TOTAL} />
        <Button variant="ghost" onClick={onSkip}>Skip to chat →</Button>
      </div>
      <h1 className="display self-start text-4xl">{card ? <>Is this <em>you</em>?</> : <>Last one, <em>promise</em></>}</h1>
      <p className="-mt-3 self-start text-muted">
        {card ? "Swipe right if it's you, left if not. Arrow keys work too." : 'Compass will keep the whole routine within it.'}
      </p>

      <div className="relative h-80 w-full">
        <AnimatePresence custom={direction}>
          {card ? (
            <motion.div key={card.id} className="absolute inset-0" custom={direction} variants={flyOut} exit="exit">
              <SwipeCard card={card} onAnswer={answer} label={`${pad(index + 1)} / ${pad(TOTAL)}`} />
            </motion.div>
          ) : (
            <motion.div key="budget" initial={{ scale: 0.9, opacity: 0, y: 20 }} animate={{ scale: 1, opacity: 1, y: 0 }}
              className="absolute inset-0 flex flex-col justify-center rounded-3xl border border-line bg-surface p-5 shadow-glow">
              <span className="label-num mb-3">{pad(TOTAL)} / {pad(TOTAL)} · 💸</span>
              <BudgetPicker id="quiz-budget" value={budget} onChange={setBudget} />
            </motion.div>
          )}
        </AnimatePresence>
        {burst && <Burst key={burst.id} emoji={burst.yes ? '✨' : '🙅'} side={burst.yes ? 'right' : 'left'} />}
      </div>

      {card ? (
        <div className="flex w-full gap-3">
          <Button variant="secondary" className="flex-1" onClick={() => answer(false)} aria-label="Not me">✗ Not me</Button>
          <Button className="flex-1" onClick={() => answer(true)} aria-label="That's me">✓ That's me</Button>
        </div>
      ) : (
        <Button className="w-full text-lg" onClick={finish}>Done, show my skin profile →</Button>
      )}
      <Button variant="ghost" onClick={back} disabled={index === 0}>↩ Previous card</Button>
    </section>
  )
}

/** A huge outlined word behind the quiz on wide screens, so the page never feels empty. */
function GiantBackdrop({ word }: { word: string }) {
  return (
    <span aria-hidden="true"
      className="outline-word pointer-events-none fixed left-1/2 top-1/2 -z-10 hidden -translate-x-1/2 -translate-y-1/2 select-none
        font-serif text-[22vw] leading-none opacity-40 lg:block">
      {word}
    </span>
  )
}

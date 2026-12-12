import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useState } from 'react'
import { Button } from '../components/Button'
import { JarProgress } from '../components/JarProgress'
import { SwipeCard } from '../components/SwipeCard'
import { QUIZ_CARDS, quizToProfile } from '../lib/quiz'
import type { SkinProfile } from '../types'

// The exiting card reads the latest direction through AnimatePresence's `custom`.
const flyOut = {
  exit: (dir: number) => ({ x: dir * 420, opacity: 0, rotate: dir * 18, transition: { duration: 0.3 } }),
}

export function Quiz({ onDone, onSkip }: { onDone: (p: SkinProfile) => void; onSkip: () => void }) {
  const [index, setIndex] = useState(0)
  const [yes, setYes] = useState<Set<string>>(new Set())
  const [direction, setDirection] = useState(1)
  const card = QUIZ_CARDS[index]

  const answer = useCallback((isMe: boolean) => {
    if (!card) return
    const next = new Set(yes)
    if (isMe) next.add(card.id); else next.delete(card.id)
    setYes(next)
    setDirection(isMe ? 1 : -1)
    if (index + 1 >= QUIZ_CARDS.length) onDone(quizToProfile(next))
    else setIndex(index + 1)
  }, [card, index, yes, onDone])

  const back = () => { if (index > 0) { setDirection(-1); setIndex(index - 1) } }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') answer(true)
      if (e.key === 'ArrowLeft') answer(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [answer])

  return (
    <section className="mx-auto flex max-w-md flex-col items-center gap-6 px-5 pt-4">
      <div className="flex w-full items-center justify-between">
        <JarProgress done={index} total={QUIZ_CARDS.length} />
        <Button variant="ghost" onClick={onSkip}>Skip to chat →</Button>
      </div>
      <h1 className="display self-start text-4xl">Is this <em>you</em>?</h1>
      <p className="-mt-3 self-start text-muted">Swipe right if it's you, left if not. Arrow keys work too.</p>

      <div className="relative h-80 w-full">
        <AnimatePresence custom={direction}>
          {card && (
            <motion.div key={card.id} className="absolute inset-0" custom={direction}
              variants={flyOut} exit="exit">
              <SwipeCard card={card} onAnswer={answer}
                label={`${String(index + 1).padStart(2, '0')} / ${String(QUIZ_CARDS.length).padStart(2, '0')}`} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="flex w-full gap-3">
        <Button variant="secondary" className="flex-1" onClick={() => answer(false)} aria-label="Not me">✗ Not me</Button>
        <Button className="flex-1" onClick={() => answer(true)} aria-label="That's me">✓ That's me</Button>
      </div>
      <Button variant="ghost" onClick={back} disabled={index === 0}>↩ Previous card</Button>
    </section>
  )
}

import { motion, useMotionValue, useTransform, type PanInfo } from 'motion/react'
import type { QuizCard } from '../lib/quiz'

const SWIPE_DISTANCE = 100
const SWIPE_VELOCITY = 500

/** Drag right for "that's me", left for "not me". Buttons and arrow keys live in the Quiz page. */
export function SwipeCard({ card, label, onAnswer }: { card: QuizCard; label: string; onAnswer: (yes: boolean) => void }) {
  const x = useMotionValue(0)
  const rotate = useTransform(x, [-200, 200], [-14, 14])
  const yesOpacity = useTransform(x, [20, 100], [0, 1])
  const noOpacity = useTransform(x, [-100, -20], [1, 0])

  function handleDragEnd(_: unknown, info: PanInfo) {
    if (info.offset.x > SWIPE_DISTANCE || info.velocity.x > SWIPE_VELOCITY) onAnswer(true)
    else if (info.offset.x < -SWIPE_DISTANCE || info.velocity.x < -SWIPE_VELOCITY) onAnswer(false)
  }

  return (
    <motion.div
      className="absolute inset-0 flex cursor-grab touch-pan-y select-none flex-col items-center justify-center
        rounded-3xl border border-line bg-surface p-6 text-center shadow-glow active:cursor-grabbing"
      style={{ x, rotate }}
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.9}
      onDragEnd={handleDragEnd}
      initial={{ scale: 0.9, opacity: 0, y: 20 }}
      animate={{ scale: 1, opacity: 1, y: 0 }}
      aria-live="polite"
    >
      <motion.span style={{ opacity: yesOpacity }}
        className="absolute left-4 top-4 rotate-[-10deg] rounded-xl border-2 border-sage px-3 py-1 text-sm font-bold tracking-widest text-sage-ink">
        THAT'S ME
      </motion.span>
      <motion.span style={{ opacity: noOpacity }}
        className="absolute right-4 top-4 rotate-[10deg] rounded-xl border-2 border-accent px-3 py-1 text-sm font-bold tracking-widest text-accent-ink">
        NOT ME
      </motion.span>
      <span className="label-num absolute bottom-5">{label}</span>
      <span className="mb-4 text-6xl" aria-hidden="true">{card.emoji}</span>
      <h2 className="display text-3xl">{card.title}</h2>
      <p className="mt-2 text-muted">{card.hint}</p>
    </motion.div>
  )
}

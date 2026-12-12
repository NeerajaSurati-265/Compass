import { motion } from 'motion/react'
import type { ReactNode } from 'react'
import { Button } from '../components/Button'

export function Landing({ onQuiz, onChat, mascot }: { onQuiz: () => void; onChat: () => void; mascot?: ReactNode }) {
  return (
    <section className="mx-auto flex max-w-md flex-col items-center gap-6 px-5 pt-6 text-center">
      {mascot}
      <motion.h1 initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}
        className="text-4xl font-extrabold leading-tight">
        Find your skin's compass in <span className="text-blush-deep">60 seconds</span>
      </motion.h1>
      <p className="text-lg text-muted">
        Swipe through a quick quiz or just tell us how your skin feels. Compass builds an AM/PM routine
        from Pilgrim's catalog and explains every pick.
      </p>
      <div className="flex w-full flex-col gap-3">
        <Button data-tour="quiz" onClick={onQuiz} className="w-full text-lg">👆 Swipe quiz</Button>
        <Button data-tour="chat-entry" variant="secondary" onClick={onChat} className="w-full text-lg">
          💬 Just tell me about your skin
        </Button>
      </div>
    </section>
  )
}

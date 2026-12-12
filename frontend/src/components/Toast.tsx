import { AnimatePresence, motion } from 'motion/react'

export function Toast({ message }: { message: string | null }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[70] flex justify-center px-5" role="status" aria-live="polite">
      <AnimatePresence>
        {message && (
          <motion.p initial={{ opacity: 0, y: 12, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12 }}
            className="rounded-full bg-paper px-5 py-3 font-semibold text-ink shadow-soft">
            {message}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  )
}

import { motion, useScroll, useTransform } from 'motion/react'
import { useRef } from 'react'

/** A huge outlined word that fills with peach as you scroll past it. Decorative. */
export function GiantWord({ word, align = 'left' }: { word: string; align?: 'left' | 'right' }) {
  const ref = useRef<HTMLDivElement>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 90%', 'end 35%'] })
  const clip = useTransform(scrollYProgress, [0, 1], ['inset(0 100% 0 0)', 'inset(0 0% 0 0)'])
  return (
    <div ref={ref} aria-hidden="true"
      className={`relative select-none overflow-hidden whitespace-nowrap px-3 font-serif leading-[0.85] tracking-tight
        text-[clamp(4.5rem,21vw,17rem)] ${align === 'right' ? 'text-right' : 'text-left'}`}>
      <span className="outline-word block">{word}</span>
      <motion.span className="absolute inset-0 block px-3 text-accent-ink" style={{ clipPath: clip }}>{word}</motion.span>
    </div>
  )
}
